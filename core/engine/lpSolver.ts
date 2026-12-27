import { solve as yalpsSolve, type Constraint } from './fastSimplex';
import type {
  BottleneckInfo,
  CapacityOutputRow,
  CapacitySummary,
  CatalogMachine,
  CatalogRecipe,
  MachineNodeConfig,
  PinnedTarget,
  PlanSolveResult,
  ResourceSummaryRow,
  SavedPlan,
  SolveBasisInfo,
  SolveBasisTarget,
  SolveMode,
  SolvedEdgeResult,
  SolvedNodeResult,
  UtilityNodeConfig,
} from '../types/gtl';
import { resolveInputs } from './materials';
import { computeMachinePhysics, effectiveIngredientAmount } from './gtlPhysics';

const EPS = 1e-7;

export function resourceKey(kind: 'item' | 'fluid', id: string): string {
  return `${kind}:${id}`;
}

export function parseResourceKey(key: string): { kind: 'item' | 'fluid'; id: string } {
  if (key.startsWith('fluid:')) {
    return { kind: 'fluid', id: key.slice(6) };
  }
  return { kind: 'item', id: key.startsWith('item:') ? key.slice(5) : key };
}

export interface SolverContext {
  recipesById: Map<string, CatalogRecipe>;
  machinesById: Map<string, CatalogMachine>;
  getResourceName?: (kind: 'item' | 'fluid' | 'power', id: string) => string;
}

/**
 * Solves an entire GTL production graph (including arbitrary feedback cycles,
 * multi-output byproducts, non-consumed catalysts, pinned machine counts,
 * pinned output targets, and pinned input supply caps) using Linear Programming.
 */
export interface SolveOptions {
  respectBuiltCaps?: boolean;
}

export function solveProductionPlan(
  plan: Pick<
    SavedPlan,
    'nodes' | 'edges' | 'targets' | 'voidedResources' | 'supply' | 'strictEdges' | 'maxTier' | 'solveMode'
  >,
  ctx: SolverContext,
  opts?: SolveOptions,
): PlanSolveResult {
  const warnings: string[] = [];
  const voidedSet = new Set(plan.voidedResources ?? []);
  const solveMode: SolveMode = plan.solveMode === 'capacity' ? 'capacity' : 'balance';
  const capacityMode = solveMode === 'capacity';
  const enforceBuiltCaps = capacityMode || !!opts?.respectBuiltCaps;

  const machineNodes = plan.nodes.filter(
    (n): n is typeof n & { data: MachineNodeConfig } => n.data.nodeType === 'machine',
  );
  const utilityNodes = plan.nodes.filter(
    (n): n is typeof n & { data: UtilityNodeConfig } => n.data.nodeType === 'utility',
  );

  if (!machineNodes.length && !utilityNodes.length && !plan.targets?.length) {
    return {
      status: 'empty',
      solveMode,
      basis: {
        kind: capacityMode ? 'capacity' : 'preview',
        label: capacityMode ? '按已建算产能' : '无目标预览',
        detail: '画布暂无工序',
        targetKeys: [],
        targets: [],
        pinnedNodeIds: [],
        cappedNodeIds: [],
      },
      nodes: {},
      edges: {},
      resources: [],
      netInputs: [],
      netOutputs: [],
      peakEUt: 0,
      totalEUtConsumed: 0,
      totalEUtGenerated: 0,
      netEUt: 0,
      totalCwu: 0,
      totalMachineCount: 0,
      warnings: [],
    };
  }

  // 1. Compute single-machine physics and per-machine resource coefficients (/s)
  interface NodeRates {
    nodeId: string;
    config: MachineNodeConfig;
    recipe: CatalogRecipe;
    physics: ReturnType<typeof computeMachinePhysics>;
    inPerMachine: Map<string, number>;
    outPerMachine: Map<string, number>;
    netPerMachine: Map<string, number>;
  }

  const nodeRatesMap = new Map<string, NodeRates>();
  const allResourceKeys = new Set<string>();
  const plannedOutputs = new Set<string>();
  const producersOf = new Map<string, Set<string>>();
  const consumersOf = new Map<string, Set<string>>();

  const addResTracker = (map: Map<string, Set<string>>, rKey: string, nodeId: string) => {
    let set = map.get(rKey);
    if (!set) {
      set = new Set();
      map.set(rKey, set);
    }
    set.add(nodeId);
  };

  for (const node of machineNodes) {
    const cfg = node.data;
    const recipe = resolveInputs(ctx.recipesById.get(cfg.recipeId), cfg);
    if (!recipe) {
      warnings.push(`节点 ${node.id} 引用的配方 ${cfg.recipeId} 未找到`);
      continue;
    }
    for (const o of recipe.io ?? []) plannedOutputs.add(resourceKey('item', o.id));
    for (const o of recipe.fo ?? []) plannedOutputs.add(resourceKey('fluid', o.id));
    const machine = ctx.machinesById.get(cfg.machineId);
    const physics = computeMachinePhysics(recipe, machine, cfg);

    if (
      cfg.voltageTier > (plan.maxTier ?? 14) ||
      (machine?.supportsParallelHatch &&
        machine.ocProfile !== 'processing_plant' &&
        !machine.id.includes('nano_forge') &&
        cfg.parallelLimit > Math.max(1, 4 ** ((plan.maxTier ?? 14) - 2)))
    ) {
      physics.valid = false;
      physics.error = '超过本方案科技上限';
    }
    if (physics.caution) warnings.push((machine?.n || cfg.machineId) + ' · ' + physics.caution);
    const inPerMachine = new Map<string, number>();
    const outPerMachine = new Map<string, number>();
    const netPerMachine = new Map<string, number>();

    if (physics.valid && physics.craftsPerSec > 0) {
      const rate = physics.craftsPerSec;
      const outMul = physics.outputMultiplier ?? 1;
      for (const ing of recipe.ii ?? []) {
        const eff = effectiveIngredientAmount(ing, physics.chanceBoostTiers);
        if (eff <= 0) continue; // chance=0 catalyst (non-consumed)
        const k = resourceKey('item', ing.id);
        const amt = eff * rate;
        inPerMachine.set(k, (inPerMachine.get(k) ?? 0) + amt);
        netPerMachine.set(k, (netPerMachine.get(k) ?? 0) - amt);
        allResourceKeys.add(k);
        addResTracker(consumersOf, k, node.id);
      }
      for (const ing of recipe.fi ?? []) {
        const eff = effectiveIngredientAmount(ing, physics.chanceBoostTiers);
        if (eff <= 0) continue;
        const k = resourceKey('fluid', ing.id);
        const amt = eff * rate;
        inPerMachine.set(k, (inPerMachine.get(k) ?? 0) + amt);
        netPerMachine.set(k, (netPerMachine.get(k) ?? 0) - amt);
        allResourceKeys.add(k);
        addResTracker(consumersOf, k, node.id);
      }
      for (const [id, amt] of Object.entries(physics.extraItems ?? {})) {
        const k = resourceKey('item', id);
        inPerMachine.set(k, (inPerMachine.get(k) ?? 0) + amt);
        netPerMachine.set(k, (netPerMachine.get(k) ?? 0) - amt);
        allResourceKeys.add(k);
        addResTracker(consumersOf, k, node.id);
      }
      for (const [id, amt] of Object.entries(physics.auxiliary ?? {})) {
        const k = resourceKey('fluid', id);
        inPerMachine.set(k, (inPerMachine.get(k) ?? 0) + amt);
        netPerMachine.set(k, (netPerMachine.get(k) ?? 0) - amt);
        allResourceKeys.add(k);
        addResTracker(consumersOf, k, node.id);
      }
      for (const out of recipe.io ?? []) {
        const eff = effectiveIngredientAmount(out, physics.chanceBoostTiers) * outMul;
        if (eff <= 0) continue;
        const k = resourceKey('item', out.id);
        const amt = eff * rate;
        outPerMachine.set(k, (outPerMachine.get(k) ?? 0) + amt);
        netPerMachine.set(k, (netPerMachine.get(k) ?? 0) + amt);
        allResourceKeys.add(k);
        addResTracker(producersOf, k, node.id);
      }
      for (const out of recipe.fo ?? []) {
        const eff = effectiveIngredientAmount(out, physics.chanceBoostTiers) * outMul;
        if (eff <= 0) continue;
        const k = resourceKey('fluid', out.id);
        const amt = eff * rate;
        outPerMachine.set(k, (outPerMachine.get(k) ?? 0) + amt);
        netPerMachine.set(k, (netPerMachine.get(k) ?? 0) + amt);
        allResourceKeys.add(k);
        addResTracker(producersOf, k, node.id);
      }
    } else if (!physics.valid && physics.error) {
      warnings.push(`${machine?.n ?? cfg.machineId}: ${physics.error}`);
    }

    nodeRatesMap.set(node.id, {
      nodeId: node.id,
      config: cfg,
      recipe,
      physics,
      inPerMachine,
      outPerMachine,
      netPerMachine,
    });
  }

  const targetOutMap = new Map<string, number>();
  const targetInMap = new Map<string, number>();
  const sum = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
  for (const t of plan.targets ?? []) {
    allResourceKeys.add(t.key);
    sum(t.mode === 'output' ? targetOutMap : targetInMap, t.key, t.ratePerSec);
  }
  let utilityGeneratedEUt = 0;
  const sources = new Map<string, string[]>();
  const sinks = new Map<string, string[]>();
  const utilities = new Map(utilityNodes.map((n) => [n.id, n.data]));
  for (const { id, data: d } of utilityNodes) {
    if (d.resourceKind === 'power') {
      if (d.utilityKind === 'generator') utilityGeneratedEUt += d.ratePerSec;
      continue;
    }
    const k = resourceKey(d.resourceKind, d.resourceId);
    allResourceKeys.add(k);
    if (d.utilityKind === 'sink') voidedSet.add(k);
    if (d.utilityKind === 'target') {
      sum(targetOutMap, k, d.ratePerSec);
      sinks.set(k, [...(sinks.get(k) ?? []), id]);
    }
    if (d.utilityKind === 'source') sources.set(k, [...(sources.get(k) ?? []), id]);
    if (d.utilityKind === 'source') sum(targetInMap, k, d.ratePerSec);
  }
  const constraints = new Map<string, Constraint>();
  const variables = new Map<string, Map<string, number>>();
  function variable(id: string, cost = 0) {
    const column = new Map([['cost', cost]]);
    variables.set(id, column);
    return column;
  }
  const valid = [...nodeRatesMap.values()].filter((n) => n.physics.valid);
  const pinnedNodes = valid.filter((n) => n.config.pinnedCount != null);
  const cappedNodes = valid.filter((n) => n.config.builtCount != null);
  const preview = !capacityMode && !targetOutMap.size && !pinnedNodes.length;
  const anchors = [...valid].reverse();
  const anchor =
    anchors.find((n) => n.outPerMachine.size > 0 && [...n.outPerMachine.keys()].every((k) => !consumersOf.has(k))) ??
    anchors.find((n) => [...n.outPerMachine.keys()].some((k) => !consumersOf.has(k))) ??
    anchors[0];
  const autoPreviewNodeId = preview ? anchor?.nodeId : undefined;
  const strict = !!plan.strictEdges;
  const routedIds = new Set<string>();
  // The solver variable is crafts/s. Using fractional machine counts directly loses tiny loads on fast machines.
  // Scale fluid balance rows to buckets (1000 mB = 1.0) so item and fluid coefficients share O(1) magnitude.
  const rates = new Map<string, number>();
  const rowScale = (k: string) => (k.startsWith('fluid:') ? 0.001 : 1);
  const balance = (k: string, id: string, side: string) =>
    strict ? JSON.stringify([side, id, k]) : 'bal_' + k;

  // Capacity mode maximizes proportional throughput of target outputs (or anchor terminal outputs when no targets exist).
  const capTargets = new Map<string, number>();
  if (capacityMode) {
    if (targetOutMap.size > 0) {
      for (const [k, v] of targetOutMap) capTargets.set(k, v);
    } else if (anchor) {
      const terminalOuts = [...anchor.outPerMachine.entries()].filter(([k]) => !consumersOf.has(k));
      const chosen = terminalOuts.length ? terminalOuts : [...anchor.outPerMachine.entries()];
      for (const [k, v] of chosen) {
        if (v > EPS) capTargets.set(k, v);
      }
    }
  }
  let capNorm = 0;
  for (const [k, v] of capTargets) {
    capNorm = Math.max(capNorm, v * rowScale(k));
  }
  if (capNorm <= EPS) capNorm = 1;
  const capScaleCol = capacityMode && capTargets.size > 0 ? variable('cap_scale', 0) : null;
  if (capScaleCol) capScaleCol.set('cap_scale', -1);

  for (const nr of nodeRatesMap.values()) {
    const { nodeId: id, physics: p, config: cfg } = nr;
    const speed = p.valid ? p.craftsPerSec : 0;
    rates.set(id, speed || 1);
    const col = variable('m_' + id, Math.max(1e-8, (1 + Math.log1p(p.actualEUt) * 0.01) / (speed || 1)));
    const pin = !speed ? 0 : cfg.pinnedCount;
    if (pin != null || id === autoPreviewNodeId) {
      const key = 'pin_' + id;
      constraints.set(key, pin != null ? { equal: pin * speed } : { max: speed });
      col.set(key, 1);
      if (pin == null && speed > 0) col.set('preview', -1 / speed);
    }
    if (enforceBuiltCaps && speed > 0 && cfg.builtCount != null) {
      const capKey = 'cap_m_' + id;
      constraints.set(capKey, { max: cfg.builtCount * speed });
      col.set(capKey, 1);
    }
    if (!speed) continue;
    for (const [k, v] of nr.inPerMachine) sum(col, balance(k, id, 'in'), (-v / speed) * rowScale(k));
    for (const [k, v] of nr.outPerMachine) sum(col, balance(k, id, 'out'), (v / speed) * rowScale(k));
    if (capacityMode) {
      for (const [k, v] of nr.netPerMachine)
        if (capTargets.has(k)) col.set('goal_' + k, (v / speed) * rowScale(k));
    } else {
      for (const [k, v] of nr.netPerMachine)
        if (targetOutMap.has(k)) col.set('goal_' + k, (v / speed) * rowScale(k));
    }
  }
  const importIds = new Map<string, string[]>();
  const grouped = new Map<string, SavedPlan['edges']>();
  for (const e of plan.edges) {
    const k = e.data.resourceKind === 'power' ? 'power' : resourceKey(e.data.resourceKind, e.data.resourceId);
    const list = grouped.get(k) ?? [];
    list.push(e);
    grouped.set(k, list);
  }
  for (const k of allResourceKeys) {
    const producers = producersOf.get(k) ?? new Set<string>();
    const consumers = consumersOf.get(k) ?? new Set<string>();
    const target = targetOutMap.get(k);
    const cap = targetInMap.get(k);
    const policy = plan.supply?.[k] ?? 'auto';
    const rs = rowScale(k);
    const unit = k.startsWith('fluid:') ? 0.001 : 1;
    const costPerScaled = unit / rs;
    if (capacityMode) {
      if (capTargets.has(k) && capScaleCol) {
        const ref = capTargets.get(k)! * rs;
        constraints.set('goal_' + k, { min: 0 });
        capScaleCol.set('goal_' + k, -(ref / capNorm));
      }
    } else if (target != null) {
      const scaledTarget = target * rs;
      constraints.set('goal_' + k, { min: scaledTarget });
      const slack = variable('def_' + k);
      slack.set('goal_' + k, 1);
      slack.set('missing', 1 / Math.max(scaledTarget, 1e-6));
    }
    if (cap != null) constraints.set('cap_' + k, { max: cap * rs });
    if (!strict) constraints.set('bal_' + k, { equal: 0 });
    const canImport =
      target == null &&
      !(capacityMode && capTargets.has(k)) &&
      policy !== 'internal' &&
      (!(strict || capacityMode) || !plannedOutputs.has(k) || policy === 'external' || cap != null);
    const imports: string[] = [];
    importIds.set(k, imports);
    for (const id of strict ? consumers : ['']) {
      const bal = balance(k, id, 'in');
      constraints.set(bal, { equal: 0 });
      if (!canImport || !consumers.size || (strict && sources.has(k))) continue;
      const name = 'imp_' + JSON.stringify([k, id]);
      const col = variable(name, costPerScaled);
      imports.push(name);
      col.set(bal, 1);
      if (cap != null) col.set('cap_' + k, 1);
      if (producers.size && policy === 'auto' && cap == null) col.set('makeup', costPerScaled);
    }
    for (const id of strict ? producers : ['']) {
      const bal = balance(k, id, 'out');
      constraints.set(bal, { equal: 0 });
      const col = variable(
        'exp_' + JSON.stringify([k, id]),
        costPerScaled * (voidedSet.has(k) ? 0.001 : 0.01),
      );
      col.set(bal, -1);
    }
    if (strict) {
      const endpoints = grouped.get(k) ?? [];
      for (const src of sources.get(k) ?? [])
        constraints.set('src_' + src, { max: utilities.get(src)!.ratePerSec * rs });
      for (const sink of sinks.get(k) ?? []) {
        const demand = utilities.get(sink)!.ratePerSec * rs;
        if (capacityMode && capScaleCol) {
          constraints.set('sink_' + sink, { min: 0 });
          capScaleCol.set('sink_' + sink, -(demand / capNorm));
        } else {
          constraints.set('sink_' + sink, { equal: demand });
          variable('short_' + sink).set('sink_' + sink, 1);
          variables.get('short_' + sink)!.set('missing', 1 / Math.max(1e-6, demand));
        }
      }
      for (const e of endpoints) {
        const fromMachine = producers.has(e.source),
          toMachine = consumers.has(e.target);
        if (utilities.get(e.target)?.utilityKind === 'sink') continue;
        routedIds.add(e.id);
        if (!fromMachine && toMachine && canImport && sources.get(k)?.includes(e.source)) {
          const col = variable('wire_' + e.id, costPerScaled);
          col.set('src_' + e.source, 1);
          col.set(balance(k, e.target, 'in'), 1);
          imports.push('wire_' + e.id);
        } else if (fromMachine && (toMachine || sinks.get(k)?.includes(e.target))) {
          // Tiny transport tie-breaker prevents zero-cost multi-wire circulation cycling in simplex.
          const col = variable('wire_' + e.id, 1e-6);
          col.set(balance(k, e.source, 'out'), -1);
          col.set(toMachine ? balance(k, e.target, 'in') : 'sink_' + e.target, 1);
        }
      }
    }
  }
  // Lexicographic optimization. No amount of saved power or raw material can pay for a missing product.
  // Adding a tiny scale-aware cost tie-breaker on pre-cost stages eliminates zero-cost simplex cycling
  // on heavily coupled cyclic graphs (e.g. full Platinum Line) while preserving strict stage priority.
  let maxCost = 1;
  for (const col of variables.values()) {
    const c = Math.abs(col.get('cost') ?? 0);
    if (c > maxCost) maxCost = c;
  }
  let scaleRef = 1;
  for (const [k, v] of targetOutMap) scaleRef = Math.max(scaleRef, v * rowScale(k));
  for (const [k, v] of targetInMap) scaleRef = Math.max(scaleRef, v * rowScale(k));
  const tieWeight = Math.max(1e-8, Math.min(1e-6, 1e-5 / (scaleRef * maxCost)));

  const isSolutionFeasible = (solVars: [string, number][]) => {
    const lhsMap = new Map<string, number>();
    for (const [vk, vv] of solVars) {
      if (!Number.isFinite(vv) || vv < -1e-6) return false;
      const col = variables.get(vk);
      if (!col) continue;
      for (const [ck, coef] of col) {
        if (constraints.has(ck)) lhsMap.set(ck, (lhsMap.get(ck) ?? 0) + vv * coef);
      }
    }
    for (const [ck, con] of constraints) {
      const lhs = lhsMap.get(ck) ?? 0;
      if (con.equal != null) {
        const tol = Math.max(1e-5, Math.abs(con.equal) * 1e-5);
        if (Math.abs(lhs - con.equal) > tol) return false;
      }
      if (con.max != null) {
        const tol = Math.max(1e-5, Math.abs(con.max) * 1e-5);
        if (lhs > con.max + tol) return false;
      }
      if (con.min != null) {
        const tol = Math.max(1e-5, Math.abs(con.min) * 1e-5);
        if (lhs < con.min - tol) return false;
      }
    }
    return true;
  };

  const solveWithFallback = (objective: string) => {
    for (const precision of [1e-9, 1e-8, 1e-7]) {
      const sol = yalpsSolve({ direction: 'minimize', objective, constraints, variables }, { precision });
      if (sol.status === 'optimal' && Number.isFinite(sol.result)) {
        if (!capacityMode || isSolutionFeasible(sol.variables)) return sol;
        continue;
      }
      if (sol.status !== 'infeasible' && sol.status !== 'cycled') return sol;
    }
    return yalpsSolve(
      { direction: 'minimize', objective, constraints, variables },
      { precision: 1e-7, checkCycles: true },
    );
  };

  const stages = capacityMode ? ['cap_scale', 'makeup', 'cost'] : ['missing', 'preview', 'makeup', 'cost'];
  let solMap = new Map<string, number>();
  let failed = false;
  let unbounded = false;
  for (const objective of stages) {
    if (![...variables.values()].some((v) => v.has(objective))) continue;
    let objKey = objective;
    if (objective !== 'cost' && objective !== 'cap_scale') {
      objKey = 'reg_' + objective;
      for (const col of variables.values()) {
        const main = col.get(objective) ?? 0;
        const tie = (col.get('cost') ?? 0) * tieWeight;
        if (main || tie) col.set(objKey, main + tie);
      }
    }
    let sol = solveWithFallback(objKey);
    if ((sol.status !== 'optimal' || !Number.isFinite(sol.result)) && objKey !== objective) {
      sol = solveWithFallback(objective);
    }
    if (sol.status === 'unbounded') {
      unbounded = true;
      warnings.push(
        capacityMode
          ? '产能未受上限约束：请为关键工序设置已建台数（或一键填入当前建议台数），或设定原料供给上限'
          : '求解无界，请检查产线配置与约束',
      );
      break;
    }
    if (sol.status !== 'optimal' || !Number.isFinite(sol.result)) {
      warnings.push('约束冲突或求解失败（' + sol.status + '），请检查锁定台数、已建上限、外供上限和连线');
      failed = true;
      break;
    }
    solMap = new Map(sol.variables);
    if (objective !== 'cost') {
      const trueObj = sol.variables.reduce(
        (acc, [vk, vv]) => acc + vv * (variables.get(vk)?.get(objective) ?? 0),
        0,
      );
      const bound = Math.abs(trueObj) <= 1e-11 ? 0 : trueObj + Math.abs(trueObj) * 1e-8;
      constraints.set(objective, { max: bound });
    }
  }
  const rawCapScale = capacityMode && capScaleCol && !failed && !unbounded ? Math.max(0, solMap.get('cap_scale') ?? 0) : 0;
  const maxScale = capacityMode && capTargets.size > 0 ? rawCapScale / capNorm : 0;

  // Backwards reachability from maximized outputs for detecting 0-built bottlenecks when max output is 0.
  const reachableFromTarget = new Set<string>();
  if (capacityMode && !failed && !unbounded && maxScale <= 1e-9 && capTargets.size > 0) {
    const visitedRes = new Set<string>();
    const queue = [...capTargets.keys()];
    while (queue.length > 0) {
      const rKey = queue.shift()!;
      if (visitedRes.has(rKey)) continue;
      visitedRes.add(rKey);
      for (const pNodeId of producersOf.get(rKey) ?? []) {
        if (reachableFromTarget.has(pNodeId)) continue;
        reachableFromTarget.add(pNodeId);
        const pNr = nodeRatesMap.get(pNodeId);
        if (pNr) {
          for (const inKey of pNr.inPerMachine.keys()) {
            if (!visitedRes.has(inKey)) queue.push(inKey);
          }
        }
      }
    }
  }

  let hasDeficit = false;
  let peakEUt = 0;
  // 3. Extract solved node results
  const solvedNodes: Record<string, SolvedNodeResult> = {};
  let totalEUtConsumed = 0;
  let totalEUtGenerated = utilityGeneratedEUt;
  let totalCwu = 0;
  let totalMachineCount = 0;
  let totalBuiltMachines = 0;
  let totalEffectiveMachines = 0;
  let totalEffectiveOnBuilt = 0;
  const bottlenecks: BottleneckInfo[] = [];

  const grossProduced = new Map<string, number>();
  const grossConsumed = new Map<string, number>();
  const nodeLabel = (nr: NodeRates) =>
    nr.config.customLabel || ctx.machinesById.get(nr.config.machineId)?.n || nr.config.machineId;

  for (const nr of nodeRatesMap.values()) {
    const count = Math.max(0, (solMap.get('m_' + nr.nodeId) ?? 0) / rates.get(nr.nodeId)!);
    const ceilCount = count > 0 ? Math.max(1, Math.ceil(count - 1e-8)) : 0;
    const builtCount = nr.config.builtCount ?? null;
    const activeSlots = capacityMode && builtCount != null ? builtCount : ceilCount;
    peakEUt += activeSlots * nr.physics.actualEUt;
    const nodeEUt = nr.physics.actualEUt * count;
    const nodeGenEUt = nr.physics.generatedEUt * count;
    const nodeCwu = nr.physics.cwuPerSec * activeSlots;

    totalEUtConsumed += nodeEUt;
    totalEUtGenerated += nodeGenEUt;
    totalCwu += nodeCwu;
    totalMachineCount += ceilCount;
    if (nr.physics.valid) {
      totalEffectiveMachines += count;
      if (builtCount != null) {
        totalBuiltMachines += builtCount;
        totalEffectiveOnBuilt += count;
      }
    }

    let utilization = 0;
    if (capacityMode && builtCount != null) {
      utilization = builtCount > 0 ? Math.min(1, count / builtCount) : 0;
    } else if (ceilCount > 0) {
      utilization = Math.min(1, count / ceilCount);
    }

    let isBottleneck = false;
    if (capacityMode && nr.physics.valid && !failed && !unbounded && builtCount != null) {
      if (builtCount > 0 && count >= builtCount * (1 - 1e-5)) {
        isBottleneck = true;
      } else if (builtCount === 0 && maxScale <= 1e-9 && reachableFromTarget.has(nr.nodeId)) {
        isBottleneck = true;
      }
    }

    if (isBottleneck) {
      bottlenecks.push({
        kind: 'machine',
        id: nr.nodeId,
        label: nodeLabel(nr),
        utilization,
        builtCount: builtCount ?? 0,
      });
    }

    const inputRates: Record<string, number> = {};
    const outputRates: Record<string, number> = {};

    for (const [rKey, perM] of nr.inPerMachine.entries()) {
      const flow = perM * count;
      inputRates[rKey] = flow;
      grossConsumed.set(rKey, (grossConsumed.get(rKey) ?? 0) + flow);
    }
    for (const [rKey, perM] of nr.outPerMachine.entries()) {
      const flow = perM * count;
      outputRates[rKey] = flow;
      grossProduced.set(rKey, (grossProduced.get(rKey) ?? 0) + flow);
    }

    let status: SolvedNodeResult['status'] = 'ok';
    let statusMessage: string | undefined;
    if (!nr.physics.valid) {
      status = 'underpowered';
      statusMessage = nr.physics.error;
    } else if (isBottleneck) {
      status = 'bottleneck';
      statusMessage =
        builtCount === 0
          ? '瓶颈 · 已建 0 台'
          : `瓶颈 · 满载 100%（已建 ${Number((builtCount ?? 0).toPrecision(6))} 台）`;
    } else if (nr.config.pinnedCount !== null && nr.config.pinnedCount !== undefined) {
      status = 'pinned';
      statusMessage = `已锁定 ×${nr.config.pinnedCount}（满载）`;
    } else if (count === 0) {
      status = 'idle';
      statusMessage = capacityMode && builtCount === 0 ? '已建 0 台' : '当前无下游需求';
    } else if (capacityMode && builtCount != null) {
      statusMessage = `利用率 ${Math.round(utilization * 1000) / 10}%（已建 ${Number(builtCount.toPrecision(6))} 台）`;
    }

    solvedNodes[nr.nodeId] = {
      nodeId: nr.nodeId,
      physics: nr.physics,
      machineCount: count,
      ceilMachineCount: ceilCount,
      builtCount,
      utilization,
      isBottleneck,
      totalEUt: nodeEUt,
      totalGeneratedEUt: nodeGenEUt,
      totalCwu: nodeCwu,
      inputRates,
      outputRates,
      status,
      statusMessage,
    };
  }

  // 4. Build resource summary rows + per-unit EU estimation
  const resources: ResourceSummaryRow[] = [];
  const netInputs: ResourceSummaryRow[] = [];
  const netOutputs: ResourceSummaryRow[] = [];
  const netByKey = new Map<string, number>();

  for (const rKey of allResourceKeys) {
    const prod = grossProduced.get(rKey) ?? 0;
    const cons = grossConsumed.get(rKey) ?? 0;
    const net = prod - cons;
    netByKey.set(rKey, net);
    const { kind, id } = parseResourceKey(rKey);

    // Estimate direct EU per unit produced (from producers of this resource)
    let euPerUnit: number | undefined;
    if (prod > 1e-7) {
      let weightedEuPerSec = 0;
      for (const pNodeId of producersOf.get(rKey) ?? []) {
        const sn = solvedNodes[pNodeId];
        if (sn && sn.outputRates[rKey] > 1e-7) {
          weightedEuPerSec += sn.totalEUt * 20; // EU/s
        }
      }
      if (weightedEuPerSec > 0) {
        euPerUnit = weightedEuPerSec / prod;
      }
    }

    const targetRate = targetOutMap.get(rKey);
    const cap = targetInMap.get(rKey);
    const rs = rowScale(rKey);
    const imported = (importIds.get(rKey) ?? []).reduce((n, id) => n + (solMap.get(id) ?? 0) / rs, 0);
    const undelivered = (sinks.get(rKey) ?? []).reduce((a, n) => a + (solMap.get('short_' + n) ?? 0) / rs, 0);
    const deficit = Math.max(0, undelivered, (targetRate ?? 0) - net);
    if (targetRate != null && deficit > Math.max(1e-8, targetRate * 1e-7)) {
      hasDeficit = true;
      const label = ctx.getResourceName?.(kind, id) ?? id;
      const unitStr = kind === 'fluid' ? ' L/s' : ' /s';
      if (capacityMode) {
        warnings.push(
          label +
            ' 最高净产 ' +
            Number(Math.max(0, net).toPrecision(6)) +
            unitStr +
            '，距目标 ' +
            Number(targetRate.toPrecision(6)) +
            unitStr +
            ' 缺口 ' +
            Number(deficit.toPrecision(6)) +
            unitStr,
        );
      } else {
        warnings.push(label + ' 目标未达，缺口 ' + Number(deficit.toPrecision(6)) + unitStr);
      }
    }
    if (capacityMode && cap != null && !failed && !unbounded) {
      if ((cap > 0 && imported >= cap * (1 - 1e-5)) || (cap === 0 && maxScale <= 1e-9 && consumersOf.has(rKey))) {
        bottlenecks.push({
          kind: 'input',
          id: rKey,
          label: ctx.getResourceName?.(kind, id) ?? id,
          utilization: cap > 0 ? Math.min(1, imported / cap) : 0,
          limit: cap,
        });
      }
    }
    const row: ResourceSummaryRow = {
      imported,
      targetRate,
      deficit: targetRate == null ? undefined : deficit,
      limit: cap,
      key: rKey,
      resourceKind: kind,
      resourceId: id,
      producedPerSec: prod,
      consumedPerSec: cons,
      netPerSec: net,
      euPerUnit,
      isPinnedTarget: targetOutMap.has(rKey) || targetInMap.has(rKey),
      isVoided: voidedSet.has(rKey),
    };
    resources.push(row);

    const tol = Math.max(1e-9, Math.max(prod, cons) * 1e-8);
    if (targetRate != null) netOutputs.push(row);
    else if (net < -tol || imported > tol || targetInMap.has(rKey)) {
      netInputs.push(row);
    } else if (net > tol) {
      netOutputs.push(row);
    }
  }

  if (capacityMode && !failed && !unbounded && capTargets.size > 0 && maxScale <= 1e-9 && bottlenecks.length === 0) {
    warnings.push('最高产能为 0：请检查连线、已建台数，或将需要外部补料的循环资源供料策略设为「允许外供」');
  }

  netInputs.sort((a, b) => a.netPerSec - b.netPerSec); // largest consumption first
  netOutputs.sort((a, b) => b.netPerSec - a.netPerSec); // largest production first

  // Capacitated bipartite flows. Process external supply/sinks only after internal transport.
  const solvedEdges: Record<string, SolvedEdgeResult> = {};
  for (const [k, list] of grouped) {
    const power = k === 'power';
    const supply = new Map<string, number>(),
      demand = new Map<string, number>();
    for (const e of list) {
      const a = solvedNodes[e.source],
        b = solvedNodes[e.target];
      const u = utilities.get(e.source),
        v = utilities.get(e.target);
      supply.set(
        e.source,
        a ? (power ? a.totalGeneratedEUt : (a.outputRates[k] ?? 0)) : (u?.ratePerSec ?? 0),
      );
      demand.set(
        e.target,
        b
          ? power
            ? b.totalEUt
            : (b.inputRates[k] ?? 0)
          : v?.utilityKind === 'sink'
            ? (grossProduced.get(k) ?? 0)
            : (v?.ratePerSec ?? 0),
      );
      solvedEdges[e.id] = { edgeId: e.id, flowPerSec: 0 };
    }
    const apply = (e: SavedPlan['edges'][number], flow: number) => {
      solvedEdges[e.id].flowPerSec = flow;
      supply.set(e.source, Math.max(0, supply.get(e.source)! - flow));
      demand.set(e.target, Math.max(0, demand.get(e.target)! - flow));
    };
    const group = (e: SavedPlan['edges'][number]) =>
      power || routedIds.has(e.id)
        ? 0
        : utilities.get(e.target)?.utilityKind === 'sink'
          ? 2
          : utilities.has(e.target) || utilities.has(e.source)
            ? 1
            : 0;
    for (const priority of [0, 1, 2]) {
      const batch = list.filter((e) => group(e) === priority).sort((a, b) => a.id.localeCompare(b.id));
      if (!batch.length) continue;
      if (strict && !power && !priority) {
        const rs = rowScale(k);
        for (const e of batch) apply(e, (solMap.get('wire_' + e.id) ?? 0) / rs);
        continue;
      }
      const bounds = new Map<string, Constraint>(),
        links = new Map<string, Map<string, number>>();
      for (const e of batch) {
        const a = 's_' + e.source,
          b = 'd_' + e.target;
        bounds.set(a, { max: supply.get(e.source)! });
        bounds.set(b, { max: demand.get(e.target)! });
        links.set(
          e.id,
          new Map([
            ['flow', 1],
            [a, 1],
            [b, 1],
          ]),
        );
      }
      const routing = yalpsSolve(
        { direction: 'maximize', objective: 'flow', constraints: bounds, variables: links },
        { precision: 1e-10 },
      );
      const routed = new Map(routing.variables);
      for (const e of batch) apply(e, routed.get(e.id) ?? 0);
    }
    for (const e of list)
      solvedEdges[e.id].isBottleneck = (demand.get(e.target) ?? 0) > 1e-5 && !!solvedNodes[e.target];
  }

  const fmtRate = (k: string, v: number) =>
    Number(v.toPrecision(6)) + (k.startsWith('fluid:') ? ' L/s' : ' /s');

  const basisTargets: SolveBasisTarget[] = [...targetOutMap.entries()].map(([k, ratePerSec]) => {
    const { kind, id } = parseResourceKey(k);
    return { key: k, resourceKind: kind, resourceId: id, ratePerSec };
  });
  const pinnedNodeIds = pinnedNodes.map((n) => n.nodeId);
  const cappedNodeIds = cappedNodes.map((n) => n.nodeId);

  let capacitySummary: CapacitySummary | undefined;
  if (capacityMode) {
    const primaryOutputs: CapacityOutputRow[] = [...capTargets.keys()].map((k) => {
      const { kind, id } = parseResourceKey(k);
      const net = Math.max(0, netByKey.get(k) ?? 0);
      const targetRate = targetOutMap.get(k);
      const deficit = targetRate == null ? undefined : Math.max(0, targetRate - net);
      return { key: k, resourceKind: kind, resourceId: id, ratePerSec: net, targetRate, deficit };
    });
    capacitySummary = {
      maxScale,
      totalBuiltMachines,
      totalEffectiveMachines,
      avgUtilization: totalBuiltMachines > 0 ? Math.min(1, totalEffectiveOnBuilt / totalBuiltMachines) : 0,
      primaryOutputs,
      bottlenecks,
      unbounded: unbounded || undefined,
    };
  }

  let basis: SolveBasisInfo;
  if (capacityMode) {
    const primaryDesc = capacitySummary?.primaryOutputs.length
      ? capacitySummary.primaryOutputs
          .slice(0, 2)
          .map((o) => (ctx.getResourceName?.(o.resourceKind, o.resourceId) ?? o.resourceId) + ' ' + fmtRate(o.key, o.ratePerSec))
          .join('，') + (capacitySummary.primaryOutputs.length > 2 ? ` 等 ${capacitySummary.primaryOutputs.length} 项` : '')
      : '无可最大化产物';
    const bDesc = unbounded
      ? '产能未设上限'
      : bottlenecks.length
        ? '瓶颈: ' + bottlenecks.slice(0, 2).map((b) => b.label).join('、') + (bottlenecks.length > 2 ? ` 等${bottlenecks.length}处` : '')
        : '无明显瓶颈';
    basis = {
      kind: 'capacity',
      label: '按已建算产能',
      detail: `已建 ${Number(totalBuiltMachines.toPrecision(6))} 台 · 最高 ${primaryDesc} · ${bDesc}`,
      targetKeys: [...capTargets.keys()],
      targets: basisTargets,
      pinnedNodeIds,
      cappedNodeIds,
    };
  } else if (basisTargets.length > 0 && pinnedNodeIds.length > 0) {
    const firstT = basisTargets[0];
    const firstP = pinnedNodes[0];
    basis = {
      kind: 'target_and_pinned',
      label: '目标+满载锁定',
      detail:
        `目标 ${ctx.getResourceName?.(firstT.resourceKind, firstT.resourceId) ?? firstT.resourceId} ${fmtRate(firstT.key, firstT.ratePerSec)}` +
        ` + 锁定 ${nodeLabel(firstP)} ×${firstP.config.pinnedCount}`,
      targetKeys: basisTargets.map((t) => t.key),
      targets: basisTargets,
      pinnedNodeIds,
      cappedNodeIds,
    };
  } else if (basisTargets.length > 0) {
    const tDesc =
      basisTargets
        .slice(0, 2)
        .map((t) => `${ctx.getResourceName?.(t.resourceKind, t.resourceId) ?? t.resourceId} ${fmtRate(t.key, t.ratePerSec)}`)
        .join('，') + (basisTargets.length > 2 ? ` 等 ${basisTargets.length} 项` : '');
    basis = {
      kind: 'target',
      label: '按目标产量',
      detail: '目标产量: ' + tDesc,
      targetKeys: basisTargets.map((t) => t.key),
      targets: basisTargets,
      pinnedNodeIds,
      cappedNodeIds,
    };
  } else if (pinnedNodeIds.length > 0) {
    const pDesc =
      pinnedNodes
        .slice(0, 2)
        .map((n) => `${nodeLabel(n)} ×${n.config.pinnedCount}`)
        .join('，') + (pinnedNodes.length > 2 ? ` 等 ${pinnedNodes.length} 台` : '');
    basis = {
      kind: 'pinned',
      label: '按满载锁定',
      detail: '满载锁定: ' + pDesc,
      targetKeys: [],
      targets: [],
      pinnedNodeIds,
      cappedNodeIds,
    };
  } else {
    const anchorName = anchor ? nodeLabel(anchor) : '末端工序';
    basis = {
      kind: 'preview',
      label: '无目标预览',
      detail: `无目标预览（末端 ${anchorName} 最多 1 台）`,
      targetKeys: [],
      targets: [],
      pinnedNodeIds,
      cappedNodeIds,
      previewNodeId: autoPreviewNodeId,
    };
  }

  const status: PlanSolveResult['status'] = unbounded
    ? 'unbounded'
    : failed
      ? 'infeasible'
      : hasDeficit || warnings.length
        ? 'feasible'
        : 'optimal';
  const message = capacityMode
    ? basis.detail
    : autoPreviewNodeId
      ? '自动预览模式（末端最多 1 台，受供给上限约束）· 点击左侧总览栏「设定」或锁定机器数即可按需配平'
      : undefined;

  return {
    status,
    solveMode,
    basis,
    capacity: capacitySummary,
    message,
    nodes: solvedNodes,
    edges: solvedEdges,
    resources,
    netInputs,
    netOutputs,
    peakEUt,
    totalEUtConsumed,
    totalEUtGenerated,
    netEUt: totalEUtConsumed - totalEUtGenerated,
    totalCwu,
    totalMachineCount,
    warnings,
  };
}
