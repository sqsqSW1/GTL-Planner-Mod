import { solve as yalpsSolve, type Constraint } from './fastSimplex';
import type {
  CatalogMachine,
  CatalogRecipe,
  MachineNodeConfig,
  PinnedTarget,
  PlanSolveResult,
  ResourceSummaryRow,
  SavedPlan,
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
export function solveProductionPlan(
  plan: Pick<
    SavedPlan,
    'nodes' | 'edges' | 'targets' | 'voidedResources' | 'supply' | 'strictEdges' | 'maxTier'
  >,
  ctx: SolverContext,
): PlanSolveResult {
  const warnings: string[] = [];
  const voidedSet = new Set(plan.voidedResources ?? []);

  const machineNodes = plan.nodes.filter(
    (n): n is typeof n & { data: MachineNodeConfig } => n.data.nodeType === 'machine',
  );
  const utilityNodes = plan.nodes.filter(
    (n): n is typeof n & { data: UtilityNodeConfig } => n.data.nodeType === 'utility',
  );

  if (!machineNodes.length && !utilityNodes.length && !plan.targets?.length) {
    return {
      status: 'empty',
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
  const preview = !targetOutMap.size && !valid.some((n) => n.config.pinnedCount != null);
  const anchors = [...valid].reverse();
  const anchor =
    anchors.find((n) => [...n.outPerMachine.keys()].some((k) => !consumersOf.has(k))) ?? anchors[0];
  const autoPreviewNodeId = preview ? anchor?.nodeId : undefined;
  const strict = !!plan.strictEdges;
  const routedIds = new Set<string>();
  // The solver variable is crafts/s. Using fractional machine counts directly loses tiny loads on fast machines.
  // Scale fluid balance rows to buckets (1000 mB = 1.0) so item and fluid coefficients share O(1) magnitude.
  const rates = new Map<string, number>();
  const rowScale = (k: string) => (k.startsWith('fluid:') ? 0.001 : 1);
  const balance = (k: string, id: string, side: string) =>
    strict ? JSON.stringify([side, id, k]) : 'bal_' + k;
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
    if (!speed) continue;
    for (const [k, v] of nr.inPerMachine) sum(col, balance(k, id, 'in'), (-v / speed) * rowScale(k));
    for (const [k, v] of nr.outPerMachine) sum(col, balance(k, id, 'out'), (v / speed) * rowScale(k));
    for (const [k, v] of nr.netPerMachine)
      if (targetOutMap.has(k)) col.set('goal_' + k, (v / speed) * rowScale(k));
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
    if (target != null) {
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
      policy !== 'internal' &&
      (!strict || !plannedOutputs.has(k) || policy === 'external' || cap != null);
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
        constraints.set('sink_' + sink, { equal: demand });
        variable('short_' + sink).set('sink_' + sink, 1);
        variables.get('short_' + sink)!.set('missing', 1 / Math.max(1e-6, demand));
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

  const solveWithFallback = (objective: string) => {
    for (const precision of [1e-9, 1e-8, 1e-7]) {
      const sol = yalpsSolve({ direction: 'minimize', objective, constraints, variables }, { precision });
      if (sol.status === 'optimal' && Number.isFinite(sol.result)) return sol;
      if (sol.status !== 'infeasible' && sol.status !== 'cycled') return sol;
    }
    return yalpsSolve(
      { direction: 'minimize', objective, constraints, variables },
      { precision: 1e-7, checkCycles: true },
    );
  };

  const stages = ['missing', 'preview', 'makeup', 'cost'];
  let solMap = new Map<string, number>();
  let failed = false;
  for (const objective of stages) {
    if (![...variables.values()].some((v) => v.has(objective))) continue;
    let objKey = objective;
    if (objective !== 'cost') {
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
    if (sol.status !== 'optimal' || !Number.isFinite(sol.result)) {
      warnings.push('约束冲突或求解失败（' + sol.status + '），请检查锁定台数、外供上限和连线');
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
  let hasDeficit = false;
  let peakEUt = 0;
  // 3. Extract solved node results
  const solvedNodes: Record<string, SolvedNodeResult> = {};
  let totalEUtConsumed = 0;
  let totalEUtGenerated = utilityGeneratedEUt;
  let totalCwu = 0;
  let totalMachineCount = 0;

  const grossProduced = new Map<string, number>();
  const grossConsumed = new Map<string, number>();

  for (const nr of nodeRatesMap.values()) {
    const count = Math.max(0, (solMap.get('m_' + nr.nodeId) ?? 0) / rates.get(nr.nodeId)!);
    const ceilCount = count > 0 ? Math.max(1, Math.ceil(count - 1e-8)) : 0;
    peakEUt += ceilCount * nr.physics.actualEUt;
    const nodeEUt = nr.physics.actualEUt * count;
    const nodeGenEUt = nr.physics.generatedEUt * count;
    const nodeCwu = nr.physics.cwuPerSec * ceilCount;

    totalEUtConsumed += nodeEUt;
    totalEUtGenerated += nodeGenEUt;
    totalCwu += nodeCwu;
    totalMachineCount += ceilCount;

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
    } else if (nr.config.pinnedCount !== null && nr.config.pinnedCount !== undefined) {
      status = 'pinned';
      statusMessage = `已锁定 ×${nr.config.pinnedCount}`;
    } else if (count === 0) {
      status = 'idle';
      statusMessage = '当前无下游需求';
    }

    solvedNodes[nr.nodeId] = {
      nodeId: nr.nodeId,
      physics: nr.physics,
      machineCount: count,
      ceilMachineCount: ceilCount,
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

  for (const rKey of allResourceKeys) {
    const prod = grossProduced.get(rKey) ?? 0;
    const cons = grossConsumed.get(rKey) ?? 0;
    const net = prod - cons;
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
    const rs = rowScale(rKey);
    const imported = (importIds.get(rKey) ?? []).reduce((n, id) => n + (solMap.get(id) ?? 0) / rs, 0);
    const undelivered = (sinks.get(rKey) ?? []).reduce((a, n) => a + (solMap.get('short_' + n) ?? 0) / rs, 0);
    const deficit = Math.max(undelivered, (targetRate ?? 0) - net);
    if (targetRate != null && deficit > Math.max(1e-8, targetRate * 1e-7)) {
      hasDeficit = true;
      const label = ctx.getResourceName?.(kind, id) ?? id;
      warnings.push(
        label + ' 目标未达，缺口 ' + Number(deficit.toPrecision(6)) + (kind === 'fluid' ? ' L/s' : ' /s'),
      );
    }
    const row: ResourceSummaryRow = {
      imported,
      targetRate,
      deficit: targetRate == null ? undefined : deficit,
      limit: targetInMap.get(rKey),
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
  const status: PlanSolveResult['status'] = failed
    ? 'infeasible'
    : hasDeficit || warnings.length
      ? 'feasible'
      : 'optimal';
  const message = autoPreviewNodeId
    ? '自动预览模式（末端最多 1 台，受供给上限约束）· 点击左侧总览栏「设定」或锁定机器数即可按需配平'
    : undefined;

  return {
    status,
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
