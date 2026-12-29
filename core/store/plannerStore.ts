import {
  applyConfirmExpansionBuilt,
  buildSavedExpansionPlan,
  type CandidateFilterMode,
  type ExpansionPreviewDraft,
  type OperatingConditionKind,
} from '../engine/expansion';
import { linkedPower, validParts, suggestDefaultHatches } from '../engine/hatches';
import { resolveInputs } from '../engine/materials';
import { validatePlan } from './validation';
import { create } from 'zustand';
import type { Connection, EdgeChange, NodeChange } from '@xyflow/react';
import { applyEdgeChanges, applyNodeChanges } from '@xyflow/react';
import type {
  CatalogRecipe,
  MachineNodeConfig,
  PinnedTarget,
  PlanSolveResult,
  RateUnit,
  ResourceKind,
  SavedPlan,
  SolveMode,
  StickyNoteConfig,
  UtilityNodeConfig,
} from '../types/gtl';
import { GtlDataset, loadGtlDataset } from '../engine/dataset';
import {
  getTierForVoltage,
  GTL_COILS,
  VOLTAGE_TIERS,
  fixedTier,
  nativeAmps,
  multiOnlyLaser,
  laser,
  spaceModule,
  AMP_PRESETS,
  baselinePower,
} from '../engine/gtlPhysics';
import { parseResourceKey, resourceKey, solveProductionPlan } from '../engine/lpSolver';
import { autoLayoutPlan, markFeedback } from '../engine/layout';

const STORAGE_KEY = 'gtl_planner_plans_v2';
const ACTIVE_PLAN_KEY = 'gtl_planner_active_v2';

const EMPTY_SOLVE: PlanSolveResult = {
  status: 'empty',
  solveMode: 'balance',
  basis: {
    kind: 'preview',
    label: '无目标预览',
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

let idCounter = 1;
function uid(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}`;
}

export interface RecipePickerState {
  open: boolean;
  kind: 'item' | 'fluid';
  resourceId: string;
  mode: 'recipe' | 'usage';
  connectTo?: {
    nodeId: string;
    side: 'input' | 'output';
  };
}

export interface PlannerStore {
  // Dataset
  dataset: GtlDataset | null;
  loading: boolean;
  loadError: string | null;
  storageNotice?: string;
  options: (patch: Pick<SavedPlan, 'supply' | 'strictEdges' | 'maxTier' | 'solveMode'>) => void;
  setSolveMode: (mode: SolveMode, autoFillBuilt?: boolean) => void;
  fillBuiltFromSolved: () => void;
  clearBuiltCounts: () => void;

  // Expansion Preview & Lifecycle (v0.4.0 non-destructive preview)
  expansionPreview: ExpansionPreviewDraft | null;
  expansionOperatingView: OperatingConditionKind;
  expansionFilter: CandidateFilterMode;
  expansionFocusNodeId: string | null;
  openExpansionPreview: () => void;
  closeExpansionPreview: () => void;
  setPreviewTarget: (kind: 'item' | 'fluid', resourceId: string, ratePerSec: number) => void;
  setPreviewBuiltCount: (nodeId: string, builtCount: number | null) => void;
  fillPreviewBuiltCounts: (mode: 'from_current_balance' | 'zero_unknown' | 'clear') => void;
  selectExpansionCandidate: (candidateId: string | null) => void;
  setExpansionFilter: (filter: CandidateFilterMode) => void;
  setExpansionFocusNode: (nodeId: string | null) => void;
  setExpansionConfirmReuse: (confirm: boolean) => void;
  setExpansionOperatingView: (view: OperatingConditionKind) => void;
  saveExpansionAsNewPlan: (newName?: string) => void;
  confirmExpansionBuilt: () => void;

  // Plans & History
  plans: SavedPlan[];
  activePlanId: string;
  solveResult: PlanSolveResult;
  past: SavedPlan[];
  future: SavedPlan[];

  // UI Preferences
  rateUnit: RateUnit;
  overviewOpen: boolean;
  jeiOpen: boolean;
  recipePicker: RecipePickerState | null;
  planLibraryOpen: boolean;
  utilityModalOpen: boolean;
  helpOpen: boolean;
  canvasSearchOpen: boolean;
  fitViewTrigger: number;
  focusRequest: { nodeIds: string[]; seq: number } | null;

  // Init
  init: () => Promise<void>;

  // Graph interactions
  onNodesChange: (changes: NodeChange[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect: (connection: Connection) => void;
  addRecipeNode: (
    recipe: CatalogRecipe,
    opts?: {
      machineId?: string;
      position?: { x: number; y: number };
      connectTo?: { nodeId: string; side: 'input' | 'output'; kind: 'item' | 'fluid'; resourceId: string };
      autoWire?: boolean;
      inputChoices?: Record<number, string>;
      preferInputId?: string;
    },
  ) => void;
  addStickyNote: (position?: { x: number; y: number }, init?: Partial<StickyNoteConfig>) => void;
  addUtilityNode: (config: Omit<UtilityNodeConfig, 'nodeType'>, position?: { x: number; y: number }) => void;
  applyHatches: (patches: Map<string, Partial<MachineNodeConfig>>) => void;
  updateMachineConfig: (nodeId: string, patch: Partial<MachineNodeConfig>) => void;
  updateNodeData: (nodeId: string, patch: Record<string, unknown>) => void;
  deleteNode: (nodeId: string) => void;
  deleteEdge: (edgeId: string) => void;
  autoWireAll: () => void;
  autoArrange: (heights?:Record<string,number>) => void;

  // Targets & Voiding
  setTargetRate: (
    kind: 'item' | 'fluid',
    resourceId: string,
    ratePerSec: number,
    mode: 'output' | 'input',
  ) => void;
  removeTarget: (key: string) => void;
  toggleVoidResource: (key: string) => void;

  // Undo / Redo
  undo: () => void;
  redo: () => void;

  // Plan management
  createPlan: (name: string) => void;
  switchPlan: (id: string) => void;
  renamePlan: (id: string, name: string) => void;
  duplicatePlan: (id: string) => void;
  deletePlan: (id: string) => void;
  importPlanJson: (jsonText: string) => { ok: boolean; error?: string };
  exportActivePlanJson: () => string;
  loadPresetPlan: (preset: 'ptfe' | 'platinum' | 'radox' | 'radoxClassic' | 'radoxQft') => void;

  // UI controls
  setRateUnit: (unit: RateUnit) => void;
  toggleOverview: () => void;
  toggleJei: () => void;
  openRecipePicker: (state: Omit<RecipePickerState, 'open'>) => void;
  closeRecipePicker: () => void;
  setPlanLibraryOpen: (open: boolean) => void;
  setUtilityModalOpen: (open: boolean) => void;
  setHelpOpen: (open: boolean) => void;
  setCanvasSearchOpen: (open: boolean) => void;
  focusNodes: (nodeIds: string[]) => void;
  setAllMachinesCollapsed: (collapsed: boolean) => void;
  triggerFitView: () => void;
}

const CURRENT = 'gtl_planner_snapshot_v3',
  BACKUP = CURRENT + '_previous';
let lastGood: string | undefined;
function persistPlans(plans: SavedPlan[], activeId: string) {
  try {
    const next = JSON.stringify({ plans, activeId });
    if (lastGood) localStorage.setItem(BACKUP, lastGood);
    localStorage.setItem(CURRENT, next);
    lastGood = next;
    usePlannerStore.setState({ storageNotice: undefined });
    return true;
  } catch {
    usePlannerStore.setState({
      storageNotice: '存储空间不足或不可用，修改未保存，请立即从规划库导出 JSON。',
    });
    return false;
  }
}

function solveForPlan(plan: SavedPlan | undefined, dataset: GtlDataset | null): PlanSolveResult {
  if (!plan || !dataset) return EMPTY_SOLVE;
  return solveProductionPlan(plan, {
    recipesById: dataset.recipesById,
    machinesById: dataset.machinesById,
    getResourceName: (kind, id) => dataset.getResourceName(kind, id),
  });
}

function defaultCoilIndexForRecipe(recipe: CatalogRecipe, machineId?: string): number {
  if (
    machineId === 'gtceu:dimensionally_transcendent_plasma_forge' &&
    recipe.t === 'gtceu:stellar_forge'
  ) {
    return 16; // 超维度等离子锻炉执行恒星锻炉配方必须使用乌鲁线圈 (273K)
  }
  if (machineId === 'gtladditions:subatomic_transmutatioon_core') {
    return 9; // 亚原子置换核心要求泰坦钢及以上线圈 (14,400K)
  }
  const reqTemp = typeof recipe.data?.ebf_temp === 'number' ? recipe.data.ebf_temp : 0;
  if (reqTemp <= 0) return 0;
  const idx = GTL_COILS.findIndex((c) => c.temperature >= reqTemp);
  return idx >= 0 ? idx : GTL_COILS.reduce((a, b) => (a.temperature > b.temperature ? a : b)).index;
}

export function buildMachineConfig(
  dataset: GtlDataset,
  recipe: CatalogRecipe,
  machineIdOverride?: string,
  maxTier = 14,
): MachineNodeConfig {
  const machine =
    (machineIdOverride ? dataset.machinesById.get(machineIdOverride) : undefined) ??
    dataset.getDefaultMachineForRecipe(recipe, maxTier);
  if (!machine) throw Error('没有可用机型');
  const power = recipe.eu || recipe.eup || 0;
  // GCyM checks the incoming tier before applying its 20% EU reduction.
  const neededPower = power;
  const rt = getTierForVoltage(neededPower);
  const minMachineTier =
    machine.id === 'gtladditions:subatomic_transmutatioon_core'
      ? 9
      : machine.id === 'gtceu:block_conversion_room' || machine.id === 'gtceu:large_block_conversion_room'
        ? 2
        : machine.tier;
  const voltageTier = fixedTier(machine)
    ? machine.tier
    : Math.min(maxTier, Math.max(minMachineTier, rt, 4, getTierForVoltage(baselinePower(machine))));
  const tierVolt = VOLTAGE_TIERS[voltageTier]?.voltage ?? 2147483648;
  const amps = fixedTier(machine)
    ? nativeAmps(machine)
    : (AMP_PRESETS.find(
        (a) =>
          a >= (multiOnlyLaser(machine) ? 256 : 4) &&
          a * tierVolt >= neededPower &&
          (a < 256 || laser(machine)),
      ) ?? 4);
  return {
    nodeType: 'machine',
    ...(spaceModule(machine)
      ? {
          elevatorTier: Math.max(8, Math.min(14, Math.max(8, rt))),
          moduleTier: Math.max(1, Number(recipe.data?.SEPMTier ?? 1)),
        }
      : { moduleTier: Number(recipe.data?.SEPMTier ?? 1) }),
    recipeId: recipe.id,
    machineId: machine.id,
    voltageTier,
    amps,
    parallelLimit: machine.supportsParallelHatch
      ? Math.min(machine.defaultParallel, Math.max(1, 4 ** (maxTier - 2)))
      : 1,
    coilIndex: defaultCoilIndexForRecipe(recipe, machine.id),
    subtickEnabled: true,
    ocModeOverride: 'auto',
    pinnedCount: null,
  };
}

function autoWireNodes(
  dataset: GtlDataset,
  nodes: SavedPlan['nodes'],
  existingEdges: SavedPlan['edges'],
): SavedPlan['edges'] {
  const edges = [...existingEdges];
  const edgeKeySet = new Set(
    edges.map((e) => `${e.source}|${e.target}|${e.data.resourceKind}|${e.data.resourceId}`),
  );

  // Build maps of machine outputs and inputs
  const producers: Array<{ nodeId: string; kind: 'item' | 'fluid'; id: string }> = [];
  const consumers: Array<{ nodeId: string; kind: 'item' | 'fluid'; id: string }> = [];

  for (const n of nodes) {
    if (n.data.nodeType !== 'machine') continue;
    const r = resolveInputs(dataset.recipesById.get(n.data.recipeId), n.data);
    if (!r) continue;
    for (const o of r.io ?? []) producers.push({ nodeId: n.id, kind: 'item', id: o.id });
    for (const o of r.fo ?? []) producers.push({ nodeId: n.id, kind: 'fluid', id: o.id });
    for (const i of r.ii ?? []) {
      if (i.ch === 0) continue;
      consumers.push({ nodeId: n.id, kind: 'item', id: i.id });
    }
    for (const i of r.fi ?? []) {
      if (i.ch === 0) continue;
      consumers.push({ nodeId: n.id, kind: 'fluid', id: i.id });
    }
  }

  for (const p of producers) {
    for (const c of consumers) {
      if (p.nodeId === c.nodeId) continue;
      if (p.kind !== c.kind || p.id !== c.id) continue;
      const key = `${p.nodeId}|${c.nodeId}|${p.kind}|${p.id}`;
      if (edgeKeySet.has(key)) continue;
      edgeKeySet.add(key);

      edges.push({
        id: uid('edge'),
        source: p.nodeId,
        sourceHandle: `out:${p.kind}:${p.id}`,
        target: c.nodeId,
        targetHandle: `in:${c.kind}:${c.id}`,
        data: {
          resourceKind: p.kind,
          resourceId: p.id,
        },
      });
    }
  }
  return markFeedback(edges);
}

/**
 * Dynamically builds a real GTL 1.4.5.5 sample plan by searching actual recipes from the dataset.
 */
function buildRealSamplePlan(dataset: GtlDataset, preset: 'ptfe' | 'platinum' | 'radox' | 'radoxClassic' | 'radoxQft'): SavedPlan {
  const byIdOrSearch = (
    preferredIds: string[],
    fallback?: () => CatalogRecipe | undefined,
  ): CatalogRecipe | undefined => {
    for (const id of preferredIds) {
      const exact = dataset.recipesById.get(id);
      if (exact) return exact;
    }
    return fallback?.();
  };

  const nodes: SavedPlan['nodes'] = [];
  const targets: PinnedTarget[] = [];
  let name = '新建 GTL 产线';
  let description = '';

  const pushRecipe = (
    r: CatalogRecipe | undefined,
    x: number,
    y: number,
    tierOverride?: number,
    ampsOverride?: number,
  ) => {
    if (!r) return null;
    const machineIds: Record<string, string> = {
      'gtceu:large_chemical_reactor': 'gtceu:large_chemical_reactor',
      'gtceu:chemical_reactor': 'gtceu:ev_chemical_reactor',
      'gtceu:electrolyzer': 'gtceu:large_electrolyzer',
      'gtceu:centrifuge': 'gtceu:large_centrifuge',
      'gtceu:mixer': 'gtceu:large_mixer',
      'gtceu:cracker': 'gtceu:cracker',
      'gtceu:pyrolyse_oven': 'gtceu:pyrolyse_oven',
      'gtceu:distillation_tower': 'gtceu:distillation_tower',
      'gtceu:qft': 'gtceu:qft',
    };
    const cfg = buildMachineConfig(dataset, r, machineIds[r.t]);
    if (tierOverride !== undefined) cfg.voltageTier = Math.max(cfg.voltageTier, tierOverride);
    if (ampsOverride !== undefined) cfg.amps = ampsOverride;
    const id = uid('node');
    nodes.push({ id, type: 'machineNode', position: { x, y }, data: cfg });
    return id;
  };

  if (preset === 'ptfe') {
    name = '示例 · 聚四氟乙烯 (PTFE) 闭环化工线';
    description =
      '基于 GTL 1.4.5.5 真实配方：氯仿 + 氢氟酸 → 四氟乙烯 → 聚四氟乙烯，带盐酸电解回收氯气/氢气闭环！';
    const rChloroform = byIdOrSearch([
      'gtceu:large_chemical_reactor/chloroform',
      'gtceu:chemical_reactor/chloroform',
    ]);
    const rHf = byIdOrSearch(['gtceu:large_chemical_reactor/hydrofluoric_acid_from_elements']);
    const rTfe = byIdOrSearch(['gtceu:large_chemical_reactor/tetrafluoroethylene_from_chloroform']);
    const rPtfe = byIdOrSearch(['gtceu:chemical_reactor/ptfe_from_oxygen']);
    const rHclElec = byIdOrSearch(['gtceu:electrolyzer/decomposition_electrolyzing_hydrochloric_acid']);

    pushRecipe(rChloroform, 0, 0, 4);
    pushRecipe(rHf, 0, 270, 4);
    pushRecipe(rTfe, 430, 110, 4);
    pushRecipe(rPtfe, 860, 110, 4);
    pushRecipe(rHclElec, 430, 390, 4);

    nodes.push({
      id: uid('note'),
      type: 'noteNode',
      position: { x: 860, y: -120 },
      data: {
        nodeType: 'note',
        title: 'PTFE 全闭环说明',
        body: '设定目标：144 L/s 聚四氟乙烯（= 1 锭/秒）。\n下方「电解盐酸」将副产 HCl 全部回收为 H₂ + Cl₂ 送回上游，净耗氯气归零！悬停齿轮可查看 GTL 超频算式。',
        color: 'amber',
      },
    });

    targets.push({
      key: 'fluid:gtceu:polytetrafluoroethylene',
      resourceKind: 'fluid',
      resourceId: 'gtceu:polytetrafluoroethylene',
      ratePerSec: 144,
      mode: 'output',
    });
  } else if (preset === 'platinum') {
    name = '示例 · 铂系金属处理核心线 (Pt-Line)';
    description = '基于 GTL 1.4.5.5 真实配方：王水离心铂泥 → 粗铂粉钙还原 → 铂粉 + 氯化钙电解闭环回收钙！';
    const rAqua = byIdOrSearch(['gtceu:mixer/aqua_regia']);
    const rPgs = byIdOrSearch(['gtceu:centrifuge/pgs_separation']);
    const rPt = byIdOrSearch([
      'gtceu:large_chemical_reactor/raw_platinum_separation',
      'gtceu:chemical_reactor/raw_platinum_separation',
    ]);
    const rCaCl2 = byIdOrSearch(['gtceu:electrolyzer/decomposition_electrolyzing_calcium_chloride']);

    pushRecipe(rAqua, 0, 120, 4);
    pushRecipe(rPgs, 420, 120, 4);
    pushRecipe(rPt, 840, 120, 4);
    pushRecipe(rCaCl2, 840, 390, 4);

    nodes.push({
      id: uid('note'),
      type: 'noteNode',
      position: { x: 420, y: -115 },
      data: {
        nodeType: 'note',
        title: '铂系闭环提示',
        body: '氯化钙电解把钙粉完整回流，净耗钙 = 0！\n点击离心机右侧「粗钯粉 / 惰性金属混合物」槽位可按 U 继续展开完整铂系！',
        color: 'cyan',
      },
    });

    targets.push({
      key: 'item:gtceu:platinum_dust',
      resourceKind: 'item',
      resourceId: 'gtceu:platinum_dust',
      ratePerSec: 1,
      mode: 'output',
    });
  } else {
    const classic = preset === 'radoxClassic';
    const direct = preset === 'radoxQft';
    name = classic ? '拉多 X · 旧版设备对照' : direct ? '拉多 X · 双量子操纵者' : '拉多 X · 并行回流线';
    description = direct
      ? '外供异氙、不明液体、富快子时间流体、氧等离子体及氧化物等。制气需量子反常，不消耗。'
      : '拉多 X 气分给富集工序和量子操纵者。启动需预存拉多 X 气，稳态需补充原油。';
    // Each row specifies the controller and physical supply, never an assumed throughput.
    // The LP derives every machine count from current recipe data, including the recycle.
    const add = (recipe: string, machine: string, tier: number, amps: number,
                 limit: number, count = 1, coil = 0) => {
      const rid = recipe.includes(':') ? recipe : 'gtceu:' + recipe;
      const r = dataset.recipesById.get(rid);
      const m = dataset.machinesById.get('gtceu:' + machine);
      if (!r || !m?.types.includes(r.t)) throw Error('拉多 X 示例缺少匹配机型或配方 ' + rid);
      const cfg = buildMachineConfig(dataset, r, m.id);
      Object.assign(cfg, {voltageTier: tier, amps, parallelLimit: limit, coilIndex: coil});
      if (!classic) {
        cfg.hatchCount = count;
        cfg.amps = amps * count;
        Object.assign(cfg, suggestDefaultHatches(dataset.catalog, m, cfg, undefined, r));
        if (cfg.energyHatchId) cfg.energyLinked = {id:cfg.energyHatchId, count:cfg.energyHatchCount!};
        if (cfg.laserHatchId) cfg.laserLinked = {id:cfg.laserHatchId, count:cfg.laserHatchCount!};
        const supply = linkedPower(cfg);
        if (supply) Object.assign(cfg,{voltageTier:supply.tier,amps:supply.amps,hatchCount:supply.count});
      }
      nodes.push({id: uid('node'), type:'machineNode',position:{x:nodes.length*420,y:300},data:cfg});
    };
    if (direct) {
      add('qft/radox_gas','qft',14,2,1);
      add('qft/radox','qft',14,16,64);
    } else if (classic) {
      add('electrolyzer/purified_xenoxene','large_electrolyzer',8,4,16);
      add('mixer/enriched_xenoxene','large_mixer',9,4,16);
      add('pyrolyse_oven/rawradox1','pyrolyse_oven',10,4,1);
      add('distillation_tower/rawradox','distillation_tower',9,4,1);
      add('cracker/crackedradox','cracker',9,16,1);
      add('distillation_tower/radox_gas','distillation_tower',9,16,1);
      add('gtladditions:qft/radox_easy','qft',14,256,16);
    } else {
      add('electrolyzer/purified_xenoxene','large_electrolyzer',12,2,8192);
      add('mixer/enriched_xenoxene','large_mixer',12,2,1024);
      add('pyrolyse_oven/rawradox1','large_pyrolyse_oven',12,16,1024,2,13);
      add('distillation_tower/rawradox','large_distillery',12,16,16384,2);
      add('cracker/crackedradox','large_cracker',12,16,16384,2,13);
      add('distillation_tower/radox_gas','large_distillery',12,4,4096);
      add('gtladditions:qft/radox_easy','qft',14,16384,18);
    }

    targets.push({
      key: 'fluid:gtceu:radox',
      resourceKind: 'fluid',
      resourceId: 'gtceu:radox',
      ratePerSec: 1440,
      mode: 'output',
    });

    nodes.push({
      id: uid('note'),
      type: 'noteNode',
      position: { x: 420, y: -135 },
      data: {
        nodeType: 'note',
        title: name,
        body: description + (classic ? ' 原始档位与普通单路机型，用于对照。' :
          direct ? ' 两台主机不含上游制料设备。' : ' 先回流供搅拌，再供量子操纵者。每批满并行搅拌需 68,200 L 气。'),
        color: 'violet',
      },
    });
  }

  const edges = autoWireNodes(dataset, nodes, []);
  const laidOut = autoLayoutPlan(nodes, edges);

  return {
    id: uid('plan'),
    name,
    description,
    updatedAt: Date.now(),
    version: 3,
    supply: {
      ...(preset.startsWith('radox') && preset !== 'radoxQft' ? { 'fluid:gtceu:oil': 'external' as const } : {}),
      ...Object.fromEntries(
        (preset === 'radoxQft' ? ['fluid:gtceu:radox_gas'] : preset.startsWith('radox')
          ? [
              'purified_xenoxene',
              'enriched_xenoxene',
              'rawradox',
              'superlightradox',
              'crackedradox',
              'radox_gas',
            ].map((x) => 'fluid:gtceu:' + x)
          : preset === 'ptfe'
            ? ['chlorine', 'chloroform', 'hydrochloric_acid', 'hydrofluoric_acid', 'tetrafluoroethylene'].map(
                (x) => 'fluid:gtceu:' + x,
              )
            : [
                'fluid:gtceu:aqua_regia',
                'item:gtceu:platinum_raw_dust',
                'item:gtceu:calcium_chloride_dust',
                'item:gtceu:calcium_dust',
              ]
        ).map((k) => [k, 'internal' as const]),
      ),
    },
    nodes: laidOut,
    edges,
    targets,
    voidedResources: [],
  };
}

export const usePlannerStore = create<PlannerStore>((set, get) => {
  const mutateActivePlan = (updater: (plan: SavedPlan) => SavedPlan, recordHistory = true) => {
    const { plans, activePlanId, dataset, past } = get();
    const cur = plans.find((p) => p.id === activePlanId);
    if (!cur) return;
    const nextPlan = { ...updater(cur), version: 3, updatedAt: Date.now() };
    if (nextPlan.edges !== cur.edges) nextPlan.edges = markFeedback(nextPlan.edges);
    const nextPlans = plans.map((p) => (p.id === activePlanId ? nextPlan : p));
    const nextSolve = solveForPlan(nextPlan, dataset);
    persistPlans(nextPlans, activePlanId);
    set({
      plans: nextPlans,
      solveResult: nextSolve,
      ...(recordHistory ? { past: [...past.slice(-39), cur], future: [] } : {}),
    });
  };

  return {
    options: (patch) => mutateActivePlan((plan) => ({ ...plan, ...patch })),
    setSolveMode: (mode, autoFillBuilt = false) => {
      const { plans, activePlanId, dataset } = get();
      const cur = plans.find((p) => p.id === activePlanId);
      if (!cur || !dataset) return;
      const nextMode: SolveMode = mode === 'capacity' ? 'capacity' : 'balance';
      const hasAnyBuilt = cur.nodes.some(
        (n) => n.data.nodeType === 'machine' && n.data.builtCount != null,
      );
      if ((cur.solveMode ?? 'balance') === nextMode && (!autoFillBuilt || nextMode !== 'capacity' || hasAnyBuilt)) {
        return;
      }
      const baseline =
        nextMode === 'capacity' && autoFillBuilt && !hasAnyBuilt
          ? solveForPlan({ ...cur, solveMode: 'balance' }, dataset)
          : null;
      mutateActivePlan((plan) => ({
        ...plan,
        solveMode: nextMode,
        nodes: baseline
          ? plan.nodes.map((n) => {
              if (n.data.nodeType !== 'machine') return n;
              const sn = baseline.nodes[n.id];
              if (!sn?.physics.valid) return n;
              return { ...n, data: { ...n.data, builtCount: sn.ceilMachineCount } };
            })
          : plan.nodes,
      }));
    },
    fillBuiltFromSolved: () => {
      const { plans, activePlanId, dataset } = get();
      const cur = plans.find((p) => p.id === activePlanId);
      if (!cur || !dataset) return;
      const baseline = solveForPlan({ ...cur, solveMode: 'balance' }, dataset);
      let changed = false;
      const nextNodes = cur.nodes.map((n) => {
        if (n.data.nodeType !== 'machine') return n;
        const sn = baseline.nodes[n.id];
        if (!sn?.physics.valid) return n;
        if (n.data.builtCount === sn.ceilMachineCount) return n;
        changed = true;
        return { ...n, data: { ...n.data, builtCount: sn.ceilMachineCount } };
      });
      if (!changed) return;
      mutateActivePlan((plan) => ({ ...plan, nodes: nextNodes }));
    },
    clearBuiltCounts: () => {
      const { plans, activePlanId } = get();
      const cur = plans.find((p) => p.id === activePlanId);
      if (!cur) return;
      if (!cur.nodes.some((n) => n.data.nodeType === 'machine' && n.data.builtCount != null)) return;
      mutateActivePlan((plan) => ({
        ...plan,
        nodes: plan.nodes.map((n) =>
          n.data.nodeType === 'machine' && n.data.builtCount != null
            ? { ...n, data: { ...n.data, builtCount: null } }
            : n,
        ),
      }));
    },
    dataset: null,
    loading: true,
    loadError: null,
    expansionPreview: null,
    expansionOperatingView: 'target',
    expansionFilter: 'balanced',
    expansionFocusNodeId: null,

    openExpansionPreview: () => {
      const { plans, activePlanId, expansionPreview, expansionFilter, expansionOperatingView, expansionFocusNodeId } = get();
      const cur = plans.find((p) => p.id === activePlanId);
      if (!cur) return;
      if (expansionPreview && expansionPreview.planId === cur.id) return;
      const builtOverrides: Record<string, number | null> = {};
      for (const n of cur.nodes) {
        if (n.data.nodeType === 'machine') {
          builtOverrides[n.id] = n.data.builtCount ?? null;
        }
      }
      set({
        expansionPreview: {
          planId: cur.id,
          targets: JSON.parse(JSON.stringify((cur.targets ?? []).filter((t) => t.mode === 'output'))),
          builtOverrides,
          selectedCandidateId: null,
          candidateFilter: expansionFilter,
          focusNodeId: expansionFocusNodeId,
          confirmReuseRemoved: cur.expansionMeta?.confirmReuseRemoved ?? false,
          operatingView: expansionOperatingView,
        },
      });
    },

    closeExpansionPreview: () => {
      set({ expansionPreview: null });
    },

    setPreviewTarget: (kind, resourceId, ratePerSec) => {
      const { plans, activePlanId } = get();
      const cur = plans.find((p) => p.id === activePlanId);
      if (!cur) return;
      if (!get().expansionPreview || get().expansionPreview!.planId !== cur.id) {
        get().openExpansionPreview();
      }
      const draft = get().expansionPreview;
      if (!draft) return;
      const key = resourceKey(kind, resourceId);
      const nextTargets = draft.targets.filter((t) => !(t.key === key && t.mode === 'output'));
      if (ratePerSec > 0) {
        nextTargets.push({ key, resourceKind: kind, resourceId, ratePerSec, mode: 'output' });
      }
      set({
        expansionPreview: {
          ...draft,
          targets: nextTargets,
        },
      });
    },

    setPreviewBuiltCount: (nodeId, builtCount) => {
      const { plans, activePlanId } = get();
      const cur = plans.find((p) => p.id === activePlanId);
      if (!cur) return;
      if (!get().expansionPreview || get().expansionPreview!.planId !== cur.id) {
        get().openExpansionPreview();
      }
      const draft = get().expansionPreview;
      if (!draft) return;
      set({
        expansionPreview: {
          ...draft,
          builtOverrides: {
            ...draft.builtOverrides,
            [nodeId]: builtCount == null ? null : Math.max(0, builtCount),
          },
        },
      });
    },

    fillPreviewBuiltCounts: (mode) => {
      const { plans, activePlanId, dataset } = get();
      const cur = plans.find((p) => p.id === activePlanId);
      if (!cur || !dataset) return;
      if (!get().expansionPreview || get().expansionPreview!.planId !== cur.id) {
        get().openExpansionPreview();
      }
      const draft = get().expansionPreview;
      if (!draft) return;
      const nextOverrides: Record<string, number | null> = { ...draft.builtOverrides };
      if (mode === 'clear') {
        for (const n of cur.nodes) {
          if (n.data.nodeType === 'machine') nextOverrides[n.id] = null;
        }
      } else if (mode === 'zero_unknown') {
        for (const n of cur.nodes) {
          if (n.data.nodeType === 'machine' && nextOverrides[n.id] == null) {
            nextOverrides[n.id] = 0;
          }
        }
      } else {
        // 'from_current_balance': solve original plan's balance counts without modifying original plan
        const baseSolve = solveForPlan({ ...cur, solveMode: 'balance' }, dataset);
        for (const n of cur.nodes) {
          if (n.data.nodeType !== 'machine') continue;
          const sn = baseSolve.nodes[n.id];
          if (sn?.physics.valid) nextOverrides[n.id] = sn.ceilMachineCount;
        }
      }
      set({
        expansionPreview: {
          ...draft,
          builtOverrides: nextOverrides,
        },
      });
    },

    selectExpansionCandidate: (candidateId) => {
      const { plans, activePlanId } = get();
      const cur = plans.find((p) => p.id === activePlanId);
      if (!cur) return;
      if (!get().expansionPreview || get().expansionPreview!.planId !== cur.id) {
        get().openExpansionPreview();
      }
      const draft = get().expansionPreview;
      if (!draft) return;
      set({
        expansionPreview: {
          ...draft,
          selectedCandidateId: candidateId,
        },
      });
    },

    setExpansionFilter: (filter) => {
      const draft = get().expansionPreview;
      set({
        expansionFilter: filter,
        ...(draft ? { expansionPreview: { ...draft, candidateFilter: filter } } : {}),
      });
    },

    setExpansionFocusNode: (nodeId) => {
      const draft = get().expansionPreview;
      set({
        expansionFocusNodeId: nodeId,
        ...(draft ? { expansionPreview: { ...draft, focusNodeId: nodeId } } : {}),
      });
    },

    setExpansionConfirmReuse: (confirm) => {
      const draft = get().expansionPreview;
      if (draft) {
        set({ expansionPreview: { ...draft, confirmReuseRemoved: !!confirm } });
        return;
      }
      mutateActivePlan((plan) => ({
        ...plan,
        expansionMeta: {
          ...(plan.expansionMeta ?? {}),
          confirmReuseRemoved: !!confirm,
        },
      }));
    },

    setExpansionOperatingView: (view) => {
      const draft = get().expansionPreview;
      set({
        expansionOperatingView: view,
        ...(draft ? { expansionPreview: { ...draft, operatingView: view } } : {}),
      });
    },

    saveExpansionAsNewPlan: (newName) => {
      const { plans, activePlanId, dataset, expansionPreview } = get();
      const cur = plans.find((p) => p.id === activePlanId);
      if (!cur || !dataset) return;
      const savedExp = validatePlan(
        {
          ...buildSavedExpansionPlan(cur, dataset, expansionPreview, newName),
          id: uid('plan'),
        },
        dataset,
        false,
      );
      const nextPlans = [savedExp, ...plans];
      persistPlans(nextPlans, savedExp.id);
      set({
        plans: nextPlans,
        activePlanId: savedExp.id,
        solveResult: solveForPlan(savedExp, dataset),
        expansionPreview: null,
        past: [],
        future: [],
      });
    },

    confirmExpansionBuilt: () => {
      if (get().expansionPreview) throw new Error('预览不能直接确认建成，请先另存方案或取消预览');
      const { plans, activePlanId, dataset } = get();
      const cur = plans.find((p) => p.id === activePlanId);
      if (!cur || !dataset) return;
      const confirmed = applyConfirmExpansionBuilt(cur, dataset);
      mutateActivePlan(() => confirmed, true);
    },

    plans: [],
    activePlanId: '',
    solveResult: EMPTY_SOLVE,
    past: [],
    future: [],

    rateUnit: 's',
    overviewOpen: true,
    jeiOpen: true,
    recipePicker: null,
    planLibraryOpen: false,
    utilityModalOpen: false,
    helpOpen: false,
    canvasSearchOpen: false,
    fitViewTrigger: 0,
    focusRequest: null,

    init: async () => {
      set({ loading: true, loadError: null });
      try {
        const dataset = await loadGtlDataset();
        let plans: SavedPlan[] = [];
        let activeId = '';

        let storageNotice: string | undefined;
        lastGood = undefined;
        let found = false;
        for (const key of [CURRENT, BACKUP, STORAGE_KEY]) {
          let raw: string | null;
          try {
            raw = localStorage.getItem(key);
          } catch {
            storageNotice = '无法读取本地存储，请从规划库导出备份。';
            found = true;
            break;
          }
          if (!raw) continue;
          found = true;
          try {
            const decoded = JSON.parse(raw);
            const list = key === STORAGE_KEY ? decoded : decoded.plans;
            if (!Array.isArray(list)) continue;
            const checked: SavedPlan[] = [];
            for (const p of list) {
              try {
                const plan = validatePlan(p, dataset, p.version !== 3);
                if (!checked.some((x) => x.id === plan.id)) checked.push(plan);
              } catch {
                /* isolate only the invalid entry */
              }
            }
            if (!checked.length) continue;
            if (checked.length !== list.length) {
              try {
                localStorage.setItem(CURRENT + '_isolated_' + Date.now(), raw);
              } catch {
                /* original remains in place */
              }
              storageNotice = '已隔离 ' + (list.length - checked.length) + ' 个异常方案，原始数据已保留。';
            } else if (key === BACKUP) storageNotice = '已从上一次有效快照恢复。';
            else if (key === STORAGE_KEY)
              storageNotice =
                '已读取旧版方案，保留旧存档。单方块规格和超频按整合包重算，废弃设备请手动替换。';
            plans = checked;
            activeId = (key === STORAGE_KEY ? localStorage.getItem(ACTIVE_PLAN_KEY) : decoded.activeId) || '';
            lastGood = JSON.stringify({ plans, activeId });
            break;
          } catch {
            continue;
          }
        }
        if (!plans.length) {
          const sample = buildRealSamplePlan(dataset, 'ptfe');
          plans = [sample];
          activeId = sample.id;
          if (found) {
            try {
              const raw = localStorage.getItem(CURRENT);
              if (raw) localStorage.setItem(CURRENT + '_isolated_' + Date.now(), raw);
            } catch {
              storageNotice = '本地存储不可用，暂时载入示例，请从规划库导出修改。';
            }
            storageNotice ??= '存档异常，原数据已保留，暂时载入示例。';
          } else if (!persistPlans(plans, activeId)) storageNotice = get().storageNotice;
        }

        if (!plans.some((p) => p.id === activeId)) {
          activeId = plans[0].id;
        }

        const activePlan = plans.find((p) => p.id === activeId);
        const solveResult = solveForPlan(activePlan, dataset);

        set({
          dataset,
          storageNotice,
          loading: false,
          plans,
          activePlanId: activeId,
          solveResult,
          fitViewTrigger: get().fitViewTrigger + 1,
        });
      } catch (err) {
        set({
          loading: false,
          loadError: err instanceof Error ? err.message : String(err),
        });
      }
    },

    onNodesChange: (changes) => {
      const hasRemove = changes.some((c) => c.type === 'remove');
      const hasDragEnd = changes.some((c) => c.type === 'position' && c.dragging === false);
      if (hasRemove) {
        mutateActivePlan((plan) => {
          const nextNodes = applyNodeChanges(changes, plan.nodes as never[]) as unknown as SavedPlan['nodes'];
          const remainingIds = new Set(nextNodes.map((n) => n.id));
          const nextEdges = plan.edges.filter(
            (e) => remainingIds.has(e.source) && remainingIds.has(e.target),
          );
          return { ...plan, nodes: nextNodes, edges: nextEdges };
        }, true);
        return;
      }

      // Lightweight in-memory update for dimensions / dragging / select (zero LP re-solve!)
      const { plans, activePlanId } = get();
      const cur = plans.find((p) => p.id === activePlanId);
      if (!cur) return;
      // A whole group is one drag. Preserve exact coordinates and skip unchanged history.
      const positions = new Map<string, {x:number, y:number}>();
      for (const change of changes) {
        if (change.type === 'position' && change.position) positions.set(change.id, change.position);
      }
      let changed = false;
      const nextNodes = cur.nodes.map(node => {
        const pos = positions.get(node.id);
        if (!pos || (node.position.x === pos.x && node.position.y === pos.y)) return node;
        changed = true;
        return { ...node, position: pos };
      });
      if (!changed) return;
      const nextPlan = { ...cur, nodes: nextNodes, updatedAt: Date.now() };
      const nextPlans = plans.map((p) => (p.id === activePlanId ? nextPlan : p));
      if (hasDragEnd) persistPlans(nextPlans, activePlanId);
      set({ plans: nextPlans, ...(hasDragEnd ? {past:[...get().past.slice(-39),cur],future:[]} : {}) });
    },

    onEdgesChange: (changes) => {
      const hasRemove = changes.some((c) => c.type === 'remove');
      if (hasRemove) {
        mutateActivePlan((plan) => {
          const nextEdges = applyEdgeChanges(changes, plan.edges as never[]) as unknown as SavedPlan['edges'];
          return { ...plan, edges: nextEdges };
        }, true);
        return;
      }
      const { plans, activePlanId } = get();
      const cur = plans.find((p) => p.id === activePlanId);
      if (!cur) return;
      const nextEdges = applyEdgeChanges(changes, cur.edges as never[]) as unknown as SavedPlan['edges'];
      const nextPlans = plans.map((p) => (p.id === activePlanId ? { ...p, edges: nextEdges } : p));
      set({ plans: nextPlans });
    },

    onConnect: (connection) => {
      if (!connection.source || !connection.target || connection.source === connection.target) return;
      const srcHandle = connection.sourceHandle || '';
      const tgtHandle = connection.targetHandle || '';

      let resourceKind: ResourceKind = 'item';
      let resourceId = 'unknown';

      const parseHandle = (h: string): { kind: ResourceKind; id: string } | null => {
        if (h.startsWith('out:item:') || h.startsWith('in:item:')) {
          return { kind: 'item', id: h.slice(h.indexOf(':item:') + 6) };
        }
        if (h.startsWith('out:fluid:') || h.startsWith('in:fluid:')) {
          return { kind: 'fluid', id: h.slice(h.indexOf(':fluid:') + 7) };
        }
        if (h === 'out:power' || h === 'in:power') {
          return { kind: 'power', id: 'gtceu:eu' };
        }
        return null;
      };

      const a = parseHandle(srcHandle),
        b = parseHandle(tgtHandle);
      if (
        !a ||
        !b ||
        a.kind !== b.kind ||
        a.id !== b.id ||
        !srcHandle.startsWith('out:') ||
        !tgtHandle.startsWith('in:')
      )
        return;
      const parsed = a;
      if (parsed) {
        resourceKind = parsed.kind;
        resourceId = parsed.id;
      }

      mutateActivePlan((plan) => {
        const dup = plan.edges.some(
          (e) =>
            e.source === connection.source &&
            e.target === connection.target &&
            e.data.resourceKind === resourceKind &&
            e.data.resourceId === resourceId,
        );
        if (dup) return plan;

        return {
          ...plan,
          edges: [
            ...plan.edges,
            {
              id: uid('edge'),
              source: connection.source!,
              sourceHandle: connection.sourceHandle,
              target: connection.target!,
              targetHandle: connection.targetHandle,
              data: { resourceKind, resourceId },
            },
          ],
        };
      }, true);
    },

    addRecipeNode: (recipe, opts) => {
      const { dataset } = get();
      if (!dataset) return;

      mutateActivePlan((plan) => {
        const cfg = buildMachineConfig(dataset, recipe, opts?.machineId, plan.maxTier);
        const picked: Record<number, string> = {};
        if (opts?.inputChoices) {
          for (const [k, id] of Object.entries(opts.inputChoices)) {
            const idx = Number(k);
            if (Number.isInteger(idx) && typeof id === 'string' && recipe.ii?.[idx]?.alts?.includes(id)) {
              picked[idx] = id;
            }
          }
        }
        const follow = opts?.connectTo;
        if (follow?.side === 'output' && follow.kind === 'item') {
          const idx = recipe.ii?.findIndex((i, slot) => !(slot in picked) && i.alts?.includes(follow.resourceId)) ?? -1;
          if (idx >= 0) picked[idx] = follow.resourceId;
        }
        if (opts?.preferInputId) {
          const idx = recipe.ii?.findIndex((i, slot) => !(slot in picked) && i.alts?.includes(opts.preferInputId!)) ?? -1;
          if (idx >= 0) picked[idx] = opts.preferInputId;
        }
        if (Object.keys(picked).length > 0) cfg.inputChoices = picked;
        let position = opts?.position;

        if (!position && opts?.connectTo) {
          const anchor = plan.nodes.find((n) => n.id === opts.connectTo!.nodeId);
          if (anchor) {
            const dx = opts.connectTo.side === 'input' ? -420 : 420;
            // Offset vertically if another node is nearby
            const sameColCount = plan.nodes.filter(
              (n) => Math.abs(n.position.x - (anchor.position.x + dx)) < 160,
            ).length;
            position = {
              x: anchor.position.x + dx,
              y: anchor.position.y + sameColCount * 240 - (sameColCount > 0 ? 120 : 0),
            };
          }
        }
        if (!position) {
          const maxX = plan.nodes.reduce((m, n) => Math.max(m, n.position.x), -200);
          position = { x: plan.nodes.length === 0 ? 120 : maxX + 390, y: 120 };
        }

        const newId = uid('node');
        const nextNodes: SavedPlan['nodes'] = [
          ...plan.nodes,
          { id: newId, type: 'machineNode', position, data: cfg },
        ];

        let nextEdges = [...plan.edges];
        if (opts?.connectTo) {
          const ct = opts.connectTo;
          const isUpstream = ct.side === 'input';
          const source = isUpstream ? newId : ct.nodeId;
          const target = isUpstream ? ct.nodeId : newId;
          const receiver = isUpstream ? plan.nodes.find((n) => n.id === target)?.data : cfg;
          const inputs =
            receiver?.nodeType === 'machine'
              ? resolveInputs(dataset.recipesById.get(receiver.recipeId), receiver)
              : undefined;
          const isTool = (ct.kind === 'item' ? inputs?.ii : inputs?.fi)?.some(
            (i) => i.id === ct.resourceId && i.ch === 0,
          );
          if (!isTool)
            nextEdges.push({
              id: uid('edge'),
              source,
              sourceHandle: `out:${ct.kind}:${ct.resourceId}`,
              target,
              targetHandle: `in:${ct.kind}:${ct.resourceId}`,
              data: { resourceKind: ct.kind, resourceId: ct.resourceId },
            });
        }

        if (!plan.strictEdges && opts?.autoWire !== false) {
          nextEdges = autoWireNodes(dataset, nextNodes, nextEdges);
        }

        return { ...plan, nodes: nextNodes, edges: nextEdges };
      }, true);
    },

    addStickyNote: (position, init) => {
      mutateActivePlan((plan) => {
        const pos = position ?? {
          x: 160 + (plan.nodes.length % 4) * 60,
          y: -120 + (plan.nodes.length % 3) * 40,
        };
        const data: StickyNoteConfig = {
          nodeType: 'note',
          title: init?.title ?? '工艺便签',
          body: init?.body ?? '在此记录闭环回流、溢出销毁或 AE2 样板提示…',
          color: init?.color ?? 'amber',
        };
        return {
          ...plan,
          nodes: [...plan.nodes, { id: uid('note'), type: 'noteNode', position: pos, data }],
        };
      }, true);
    },

    addUtilityNode: (config, position) => {
      mutateActivePlan((plan) => {
        const pos = position ?? { x: 100, y: 360 };
        const data: UtilityNodeConfig = { nodeType: 'utility', ...config };
        return {
          ...plan,
          nodes: [...plan.nodes, { id: uid('util'), type: 'utilityNode', position: pos, data }],
        };
      }, true);
    },

    // A whole-factory fill is one edit. Keep undo/redo and durable snapshots in sync.
    applyHatches: (patches) => {
      mutateActivePlan(plan => ({
        ...plan,
        nodes: plan.nodes.map(n => {
          const patch = patches.get(n.id);
          return patch && n.data.nodeType === 'machine' ? { ...n, data: { ...n.data, ...patch } } : n;
        }),
      }));
    },

    updateMachineConfig: (nodeId, patch) => {
      const ds = get().dataset;
      if (!ds) return;
      mutateActivePlan((plan) => {
        const nodes = plan.nodes.map((n) => {
          if (n.id !== nodeId || n.data.nodeType !== 'machine') return n;
          const cfg = n.data;
          const r = ds.recipesById.get(cfg.recipeId);
          const defaults =
            patch.machineId && r ? buildMachineConfig(ds, r, patch.machineId, plan.maxTier) : cfg;
          return {
            ...n,
            data: {
              ...defaults,
              pinnedCount: cfg.pinnedCount,
              builtCount: cfg.builtCount,
              customLabel: cfg.customLabel,
              collapsed: cfg.collapsed,
              inputChoices: cfg.inputChoices,
              ...(cfg.elevatorTier != null ? { elevatorTier: cfg.elevatorTier } : {}),
              ...(cfg.elevatorMk2 != null ? { elevatorMk2: cfg.elevatorMk2 } : {}),
              ...(cfg.moduleTier != null ? { moduleTier: cfg.moduleTier } : {}),
              energyHatchId: cfg.energyHatchId,
              energyHatchCount: cfg.energyHatchCount,
              energyHatches: cfg.energyHatches,
              laserHatchId: cfg.laserHatchId,
              laserHatchCount: cfg.laserHatchCount,
              laserHatches: cfg.laserHatches,
              maintenanceHatchId: cfg.maintenanceHatchId,
              maintenanceHatchCount: cfg.maintenanceHatchCount,
              maintenanceDurationMultiplier: cfg.maintenanceDurationMultiplier,
              coilCount: cfg.coilCount,
              ...(patch.machineId ? validParts(ds.catalog,ds.machinesById.get(patch.machineId),cfg,r) : {}),
              ...((patch.amps != null || patch.voltageTier != null || patch.hatchCount != null)
                ? {energyLinked:null, energyLinkedHatches:null, laserLinked:null, laserLinkedHatches:null} : {}),
              ...patch,
              ...(patch.batchSize === 0 && cfg.machineId === 'gtceu:advanced_multi_smelter' ? {batchSize: undefined} : {}),
            },
          };
        });
        if (!patch.inputChoices) {
          const before = plan.nodes.find((n) => n.id === nodeId)?.data as MachineNodeConfig;
          const changed = patch.machineId && patch.machineId !== before.machineId;
          const edges = plan.edges.filter(
            (e) =>
              e.target !== nodeId ||
              e.data.resourceKind !== 'fluid' ||
              !['gtceu:steam', 'gtceu:lubricant', 'gtceu:liquid_oxygen', 'gtceu:oxygen'].includes(
                e.data.resourceId,
              ) ||
              ds.recipesById.get(before.recipeId)?.fi?.some((i) => i.id === e.data.resourceId) ||
              (!changed && !(patch.oxygenBoost === false && e.data.resourceId.endsWith('oxygen'))),
          );
          return { ...plan, nodes, edges };
        }
        const cfg = nodes.find((n) => n.id === nodeId)!.data as MachineNodeConfig;
        const inputs = resolveInputs(ds.recipesById.get(cfg.recipeId), cfg)?.ii ?? [];
        const edges = plan.edges.filter(
          (e) =>
            e.target !== nodeId ||
            e.data.resourceKind !== 'item' ||
            inputs.some((i) => i.id === e.data.resourceId && i.ch !== 0),
        );
        return { ...plan, nodes, edges: plan.strictEdges ? edges : autoWireNodes(ds, nodes, edges) };
      });
    },

    updateNodeData: (nodeId, patch) => {
      mutateActivePlan(
        (plan) => ({
          ...plan,
          nodes: plan.nodes.map((n) =>
            n.id === nodeId ? { ...n, data: { ...n.data, ...patch } as never } : n,
          ),
        }),
        false,
      );
    },

    deleteNode: (nodeId) => {
      mutateActivePlan(
        (plan) => ({
          ...plan,
          nodes: plan.nodes.filter((n) => n.id !== nodeId),
          edges: plan.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
        }),
        true,
      );
    },

    deleteEdge: (edgeId) => {
      mutateActivePlan(
        (plan) => ({
          ...plan,
          edges: plan.edges.filter((e) => e.id !== edgeId),
        }),
        true,
      );
    },

    autoWireAll: () => {
      const { dataset } = get();
      if (!dataset) return;
      mutateActivePlan(
        (plan) => ({
          ...plan,
          edges: autoWireNodes(dataset, plan.nodes, plan.edges),
        }),
        true,
      );
    },

    autoArrange: (heights) => {
      mutateActivePlan(
        (plan) => ({
          ...plan,
          nodes: autoLayoutPlan(plan.nodes, plan.edges, heights ?? {}),
        }),
        true,
      );
      set({ fitViewTrigger: get().fitViewTrigger + 1 });
    },

    setTargetRate: (kind, resourceId, ratePerSec, mode) => {
      const key = resourceKey(kind, resourceId);
      mutateActivePlan((plan) => {
        const filtered = plan.targets.filter((t) => !(t.key === key && t.mode === mode));
        if (ratePerSec > 0) {
          filtered.push({ key, resourceKind: kind, resourceId, ratePerSec, mode });
        }
        const supply = { ...plan.supply };
        if (mode === 'input') delete supply[key];
        return { ...plan, targets: filtered, supply };
      }, true);
    },

    removeTarget: (key) => {
      mutateActivePlan(
        (plan) => ({
          ...plan,
          targets: plan.targets.filter((t) => t.key !== key),
        }),
        true,
      );
    },

    toggleVoidResource: (key) => {
      mutateActivePlan((plan) => {
        const cur = new Set(plan.voidedResources ?? []);
        if (cur.has(key)) cur.delete(key);
        else cur.add(key);
        return { ...plan, voidedResources: Array.from(cur) };
      }, true);
    },

    undo: () => {
      const { past, future, plans, activePlanId, dataset } = get();
      if (past.length === 0) return;
      const prev = past[past.length - 1];
      const cur = plans.find((p) => p.id === activePlanId);
      const nextPlans = plans.map((p) => (p.id === activePlanId ? prev : p));
      persistPlans(nextPlans, activePlanId);
      set({
        plans: nextPlans,
        solveResult: solveForPlan(prev, dataset),
        past: past.slice(0, -1),
        future: cur ? [cur, ...future.slice(0, 39)] : future,
      });
    },

    redo: () => {
      const { past, future, plans, activePlanId, dataset } = get();
      if (future.length === 0) return;
      const next = future[0];
      const cur = plans.find((p) => p.id === activePlanId);
      const nextPlans = plans.map((p) => (p.id === activePlanId ? next : p));
      persistPlans(nextPlans, activePlanId);
      set({
        plans: nextPlans,
        solveResult: solveForPlan(next, dataset),
        past: cur ? [...past.slice(-39), cur] : past,
        future: future.slice(1),
      });
    },

    createPlan: (name) => {
      const { plans, dataset } = get();
      const np: SavedPlan = {
        version: 3,
        id: uid('plan'),
        name: name.trim() || `新产线 ${plans.length + 1}`,
        updatedAt: Date.now(),
        nodes: [],
        edges: [],
        targets: [],
        voidedResources: [],
      };
      const nextPlans = [np, ...plans];
      persistPlans(nextPlans, np.id);
      set({
        plans: nextPlans,
        activePlanId: np.id,
        solveResult: solveForPlan(np, dataset),
        expansionPreview: null,
        past: [],
        future: [],
      });
    },

    switchPlan: (id) => {
      const { plans, dataset } = get();
      const target = plans.find((p) => p.id === id);
      if (!target) return;
      persistPlans(plans, id);
      set({
        activePlanId: id,
        solveResult: solveForPlan(target, dataset),
        expansionPreview: null,
        past: [],
        future: [],
        fitViewTrigger: get().fitViewTrigger + 1,
      });
    },

    renamePlan: (id, name) => {
      const { plans, activePlanId } = get();
      const nextPlans = plans.map((p) => (p.id === id ? { ...p, name, updatedAt: Date.now() } : p));
      persistPlans(nextPlans, activePlanId);
      set({ plans: nextPlans });
    },

    duplicatePlan: (id) => {
      const { plans, dataset } = get();
      const src = plans.find((p) => p.id === id);
      if (!src) return;
      const copy: SavedPlan = {
        ...JSON.parse(JSON.stringify(src)),
        id: uid('plan'),
        name: `${src.name} (副本)`,
        updatedAt: Date.now(),
      };
      const nextPlans = [copy, ...plans];
      persistPlans(nextPlans, copy.id);
      set({
        plans: nextPlans,
        activePlanId: copy.id,
        solveResult: solveForPlan(copy, dataset),
        expansionPreview: null,
        past: [],
        future: [],
      });
    },

    deletePlan: (id) => {
      const { plans, activePlanId, dataset } = get();
      if (plans.length <= 1) return;
      const nextPlans = plans.filter((p) => p.id !== id);
      const nextActive = id === activePlanId ? nextPlans[0].id : activePlanId;
      const activeObj = nextPlans.find((p) => p.id === nextActive);
      persistPlans(nextPlans, nextActive);
      set({
        plans: nextPlans,
        activePlanId: nextActive,
        solveResult: solveForPlan(activeObj, dataset),
        expansionPreview: null,
        past: [],
        future: [],
      });
    },

    importPlanJson: (jsonText) => {
      const { plans, dataset } = get();
      try {
        const parsed = JSON.parse(jsonText) as SavedPlan;
        if (!parsed || !Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
          return { ok: false, error: 'JSON 格式无效：缺少 nodes 或 edges 字段' };
        }
        if (!dataset) throw Error('数据尚未就绪');
        const imported = validatePlan(
          { ...parsed, id: uid('plan'), name: parsed.name ?? '导入的产线方案', updatedAt: Date.now() },
          dataset,
          parsed.version !== 3,
        );
        const solveResult = solveForPlan(imported, dataset);
        const nextPlans = [imported, ...plans];
        if (!persistPlans(nextPlans, imported.id)) throw Error('空间不足，导入未保存');
        set({
          plans: nextPlans,
          activePlanId: imported.id,
          solveResult,
          expansionPreview: null,
          past: [],
          future: [],
          fitViewTrigger: get().fitViewTrigger + 1,
        });
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : '解析 JSON 失败' };
      }
    },

    exportActivePlanJson: () => {
      const { plans, activePlanId } = get();
      const cur = plans.find((p) => p.id === activePlanId);
      return JSON.stringify(cur ?? {}, null, 2);
    },

    loadPresetPlan: (preset) => {
      const { plans, dataset } = get();
      if (!dataset) return;
      const sample = buildRealSamplePlan(dataset, preset);
      const nextPlans = [sample, ...plans];
      persistPlans(nextPlans, sample.id);
      set({
        plans: nextPlans,
        activePlanId: sample.id,
        solveResult: solveForPlan(sample, dataset),
        expansionPreview: null,
        past: [],
        future: [],
        planLibraryOpen: false,
        fitViewTrigger: get().fitViewTrigger + 1,
      });
    },

    setRateUnit: (rateUnit) => set({ rateUnit }),
    toggleOverview: () => set((s) => ({ overviewOpen: !s.overviewOpen })),
    toggleJei: () => set((s) => ({ jeiOpen: !s.jeiOpen })),
    openRecipePicker: (st) => set({ recipePicker: { ...st, open: true } }),
    closeRecipePicker: () => set({ recipePicker: null }),
    setPlanLibraryOpen: (planLibraryOpen) => set({ planLibraryOpen }),
    setUtilityModalOpen: (utilityModalOpen) => set({ utilityModalOpen }),
    setHelpOpen: (helpOpen) => set({ helpOpen }),
    setCanvasSearchOpen: (canvasSearchOpen) => set({ canvasSearchOpen }),
    focusNodes: (nodeIds) => {
      if (!nodeIds.length) return;
      const idSet = new Set(nodeIds);
      const { plans, activePlanId, focusRequest } = get();
      const cur = plans.find((p) => p.id === activePlanId);
      if (!cur) return;
      const nextNodes = cur.nodes.map((n) => ({
        ...n,
        selected: idSet.has(n.id),
      })) as SavedPlan['nodes'];
      const nextPlans = plans.map((p) => (p.id === activePlanId ? { ...cur, nodes: nextNodes } : p));
      set({
        plans: nextPlans,
        focusRequest: { nodeIds, seq: (focusRequest?.seq ?? 0) + 1 },
      });
    },
    setAllMachinesCollapsed: (collapsed) => {
      const { plans, activePlanId } = get();
      const cur = plans.find((p) => p.id === activePlanId);
      if (!cur) return;
      const nextPlan: SavedPlan = {
        ...cur,
        updatedAt: Date.now(),
        nodes: cur.nodes.map((n) =>
          n.data.nodeType === 'machine' ? { ...n, data: { ...n.data, collapsed } } : n,
        ),
      };
      const nextPlans = plans.map((p) => (p.id === activePlanId ? nextPlan : p));
      persistPlans(nextPlans, activePlanId);
      set({ plans: nextPlans });
    },
    triggerFitView: () => set((s) => ({ fitViewTrigger: s.fitViewTrigger + 1 })),
  };
});

export function getActivePlan(state: Pick<PlannerStore, 'plans' | 'activePlanId'>): SavedPlan | undefined {
  return state.plans.find((p) => p.id === state.activePlanId);
}

export { parseResourceKey, resourceKey };
