import { structures } from './structures';
import type {
  BottleneckInfo,
  CatalogMachine,
  CatalogRecipe,
  InstalledNodeBaseline,
  MachineNodeConfig,
  PinnedTarget,
  PlanSolveResult,
  SavedPlan,
  SolvedNodeResult,
} from '../types/gtl';
import type { GtlDataset } from './dataset';
import {
  AMP_PRESETS,
  computeMachinePhysics,
  fixedTier,
  formatAmpsBadge,
  formatNumber,
  getTierName,
  getTierVoltage,
  GTL_COILS,
  laser,
  machineRules,
  maxParallel,
  PARALLEL_PRESETS,
} from './gtlPhysics';
import {
  defaultCoilCount,
  getConfiguredHatches,
  getHatchCatalog,
  linkedPower,
  parallelHatch,
  parseHatchOption,
  sameHatchSlots,
  hatchRules, validParts, suggestDefaultHatches,
} from './hatches';
import { parseResourceKey, resourceKey, solveProductionPlan, type SolverContext } from './lpSolver';
import { resolveInputs } from './materials';

const EPS = 1e-6;

export type CandidateFilterMode = 'balanced' | 'fewer_machines' | 'low_power';
export type OperatingConditionKind = 'target' | 'current_cap' | 'post_cap';
export type ExpansionCandidateKind =
  | 'full_balance'
  | 'add_machine'
  | 'upgrade_voltage'
  | 'upgrade_parallel'
  | 'upgrade_coil';

export interface ExpansionPreviewDraft {
  planId: string;
  targets: PinnedTarget[];
  builtOverrides: Record<string, number | null>;
  selectedCandidateId: string | null;
  candidateFilter: CandidateFilterMode;
  focusNodeId: string | null;
  confirmReuseRemoved: boolean;
  operatingView: OperatingConditionKind;
}

export interface BomTraceSource {
  nodeId: string;
  stepName: string;
  recipeId: string;
  machineDelta: number;
  count: number;
  note?: string;
}

export interface TraceableBomItem {
  id: string;
  name: string;
  category: 'machine' | 'energy' | 'laser' | 'maintenance' | 'coil' | 'parallel';
  count: number;
  sources: BomTraceSource[];
  traceText: string;
}

export interface NodeUtilizationDetail {
  condition: OperatingConditionKind;
  conditionLabel: string;
  hasPercent: boolean;
  utilization: number;
  activeMachines: number;
  availableMachines: number | null;
  idleMachines: number;
  isBottleneck: boolean;
  statusText: string;
  reason: string;
}

export interface ExpansionNodeRow {
  nodeId: string;
  stepIndex: number;
  stepName: string;
  machineId: string;
  machineName: string;
  recipeId: string;
  multi: boolean;
  builtKnown: boolean;
  builtCount: number | null;
  requiredExact: number;
  requiredCount: number;
  addedCount: number;
  expandedCount: number;
  surplusCount: number;
  minAddedCount: number;
  maxAddedCount: number;
  pinnedCount: number | null;
  upgraded: boolean;
  upgradeSummary?: string;
  singleParallel: number;
  parallelLimit: number;
  voltageTier: number;
  tierName: string;
  amps: number;
  actualDuration: number;
  actualEUt: number;
  coilName?: string;
  validPhysics: boolean;
  physicsError?: string;
  badgeText: string;
  deltaText: string;
  currentCapUtil: NodeUtilizationDetail;
  targetRunUtil: NodeUtilizationDetail;
  postCapUtil: NodeUtilizationDetail;
  activeUtil: NodeUtilizationDetail;
  missingHatchWarning?: string;
}

export interface ExpansionTargetCheck {
  key: string;
  resourceKind: 'item' | 'fluid';
  resourceId: string;
  name: string;
  targetRate: number;
  currentMaxRate: number;
  currentDeficit: number;
  currentMet: boolean;
  postMaxRate: number;
  postDeficit: number;
  postMet: boolean;
}

export interface ExpansionStepTrial {
  nodeIds: string[];
  stepNames: string[];
  addedMachines: number;
  isCombo: boolean;
  label: string;
  beforeMaxRate: number;
  afterMaxRate: number;
  gainPerSec: number;
  deficitReduction: number;
  remainingDeficit: number;
  meetsAllTargets: boolean;
  nextBottlenecks: BottleneckInfo[];
}

export interface ExpansionSequenceStep {
  stepNumber: number;
  nodeIds: string[];
  stepNames: string[];
  fromCounts: number[];
  toCounts: number[];
  addedMachines: number;
  isCombo: boolean;
  beforeMaxRate: number;
  afterMaxRate: number;
  gainPerSec: number;
  remainingDeficit: number;
  meetsAllTargets: boolean;
  nextBottlenecks: BottleneckInfo[];
  note?: string;
}

export interface ExternalSupplyShortfall {
  key: string;
  resourceKind: 'item' | 'fluid';
  resourceId: string;
  name: string;
  currentCap: number;
  requiredRate: number;
  shortfall: number;
}

export interface LockConflictInfo {
  nodeId: string;
  stepName: string;
  pinnedCount: number;
  builtCount: number | null;
  reason: string;
}

export interface CandidateInputChange {
  key: string;
  name: string;
  resourceKind: 'item' | 'fluid';
  beforeRate: number;
  afterRate: number;
  deltaRate: number;
}

export interface ExpansionCandidate {
  id: string;
  kind: ExpansionCandidateKind;
  kindLabel: string;
  nodeId: string | null;
  stepName: string;
  title: string;
  supported: boolean;
  incompatibleReason?: string;
  requiredCondition: string;
  meetsAllTargets: boolean;
  postVerified: boolean;
  beforeMaxRate: number;
  afterMaxRate: number;
  netGainPerSec: number;
  remainingDeficit: number;
  addedMachinesCount: number;
  operatingEUt: number;
  deltaOperatingEUt: number;
  peakEUt: number;
  deltaPeakEUt: number;
  inputChanges: CandidateInputChange[];
  partsToCraft: TraceableBomItem[];
  partsReusable: TraceableBomItem[];
  partsRemoved: TraceableBomItem[];
  nextBottlenecks: BottleneckInfo[];
  recommended: boolean;
  recommendationTag?: string;
  // Internal patch details for applying/saving
  nodeConfigPatches?: Record<string, Partial<MachineNodeConfig>>;
  nodeExpandedCounts?: Record<string, number>;
}

export interface IncrementalBomSummary {
  partsToCraft: TraceableBomItem[];
  partsReusable: TraceableBomItem[];
  partsRemoved: TraceableBomItem[];
  potentialCrossReuseCount: number;
  confirmReuseRemoved: boolean;
  orderItemTypes: number;
  orderTotalPieces: number;
  uncoveredNotes: string[];
}

export interface FullBomSummary {
  items: TraceableBomItem[];
  orderItemTypes: number;
  orderTotalPieces: number;
  uncoveredNotes: string[];
}

export interface ExpansionAnalysis {
  active: boolean;
  isPreview: boolean;
  pendingBuild: boolean;
  operatingView: OperatingConditionKind;
  operatingConditionLabel: string;
  operatingConditionDetail: string;
  hasAnyBuilt: boolean;
  hasUnknownBuilt: boolean;
  unknownBuiltNodeIds: string[];
  unknownActiveNodeIds: string[];
  totalBuiltKnown: number;
  totalRequired: number;
  totalAdded: number;
  totalExpanded: number;
  estimatedAddedMin: number;
  estimatedAddedMax: number;
  targets: ExpansionTargetCheck[];
  allCurrentTargetsMet: boolean;
  allPostTargetsMet: boolean;
  postVerified: boolean;
  canConfirmOrder: boolean;
  orderBlockReason?: string;
  currentOperatingEUt: number;
  currentPeakEUt: number;
  postOperatingEUt: number;
  postPeakEUt: number;
  nodes: Record<string, ExpansionNodeRow>;
  trialRanking: ExpansionStepTrial[];
  comboTrials: ExpansionStepTrial[];
  recommendedSequence: ExpansionSequenceStep[];
  externalShortfalls: ExternalSupplyShortfall[];
  blockedByExternalSupply: boolean;
  lockConflicts: LockConflictInfo[];
  focusNodeId: string | null;
  focusStepName: string;
  candidateFilter: CandidateFilterMode;
  selectedCandidateId: string;
  selectedCandidateTitle: string;
  recommendationBasis: string;
  candidates: ExpansionCandidate[];
  incrementalBom: IncrementalBomSummary;
  fullBom: FullBomSummary;
  previewSolvedNodes: Record<string, SolvedNodeResult>;
}

const CAT_ORDER: Record<TraceableBomItem['category'], number> = {
  machine: 0,
  energy: 1,
  laser: 2,
  maintenance: 3,
  coil: 4,
  parallel: 5,
};

export function snapshotInstalledBaseline(cfg: MachineNodeConfig): InstalledNodeBaseline {
  return {
    machineId: cfg.machineId,
    voltageTier: cfg.voltageTier,
    amps: cfg.amps,
    hatchCount: cfg.hatchCount,
    parallelLimit: cfg.parallelLimit,
    coilIndex: cfg.coilIndex,
    coilCount: cfg.coilCount,
    energyHatchId: cfg.energyHatchId ?? null,
    energyHatchCount: cfg.energyHatchCount ?? 0,
    energyHatches: cfg.energyHatches ? cfg.energyHatches.map((s) => ({ ...s })) : null,
    laserHatchId: cfg.laserHatchId ?? null,
    laserHatchCount: cfg.laserHatchCount ?? 0,
    laserHatches: cfg.laserHatches ? cfg.laserHatches.map((s) => ({ ...s })) : null,
    maintenanceHatchId: cfg.maintenanceHatchId ?? null,
    maintenanceHatchCount: cfg.maintenanceHatchCount ?? 0,
    maintenanceDurationMultiplier: cfg.maintenanceDurationMultiplier,
    energyLinked: cfg.energyLinked ? { ...cfg.energyLinked } : null,
    energyLinkedHatches: cfg.energyLinkedHatches ? cfg.energyLinkedHatches.map((s) => ({ ...s })) : null,
    laserLinked: cfg.laserLinked ? { ...cfg.laserLinked } : null,
    laserLinkedHatches: cfg.laserLinkedHatches ? cfg.laserLinkedHatches.map((s) => ({ ...s })) : null,
  };
}

export function applyBaselineToConfig(
  cfg: MachineNodeConfig,
  base: InstalledNodeBaseline,
): MachineNodeConfig {
  return {
    ...cfg,
    machineId: base.machineId,
    voltageTier: base.voltageTier,
    amps: base.amps,
    hatchCount: base.hatchCount ?? 1,
    parallelLimit: base.parallelLimit,
    coilIndex: base.coilIndex,
    coilCount: base.coilCount,
    energyHatchId: base.energyHatchId ?? null,
    energyHatchCount: base.energyHatchCount ?? 0,
    energyHatches: base.energyHatches ? base.energyHatches.map((s) => ({ ...s })) : null,
    laserHatchId: base.laserHatchId ?? null,
    laserHatchCount: base.laserHatchCount ?? 0,
    laserHatches: base.laserHatches ? base.laserHatches.map((s) => ({ ...s })) : null,
    maintenanceHatchId: base.maintenanceHatchId ?? null,
    maintenanceHatchCount: base.maintenanceHatchCount ?? 0,
    maintenanceDurationMultiplier: base.maintenanceDurationMultiplier,
    energyLinked: base.energyLinked ? { ...base.energyLinked } : null,
    energyLinkedHatches: base.energyLinkedHatches ? base.energyLinkedHatches.map((s) => ({ ...s })) : null,
    laserLinked: base.laserLinked ? { ...base.laserLinked } : null,
    laserLinkedHatches: base.laserLinkedHatches ? base.laserLinkedHatches.map((s) => ({ ...s })) : null,
  };
}

interface RawPartSpec {
  id: string;
  category: TraceableBomItem['category'];
  perMachine: number;
}

function getMachinePartsSpec(
  cfg: MachineNodeConfig | InstalledNodeBaseline,
  machine: CatalogMachine | undefined,
  dataset: GtlDataset,
): RawPartSpec[] {
  const parts: RawPartSpec[] = [];
  if (cfg.machineId) {
    parts.push({ id: cfg.machineId, category: 'machine', perMachine: 1 });
  }
  const m = machine ? machineRules(machine) : undefined;
  if (!m?.multi) return parts;

  if (m.supportsParallelHatch && structures[m.id]?.[5] && cfg.parallelLimit > 1) {
    const ph = parallelHatch(cfg.parallelLimit);
    if (ph && dataset.catalog.items[ph]) {
      parts.push({ id: ph, category: 'parallel', perMachine: 1 });
    }
  }
  for (const s of getConfiguredHatches(cfg, 'energy')) {
    parts.push({ id: s.id, category: 'energy', perMachine: s.count });
  }
  for (const s of getConfiguredHatches(cfg, 'laser')) {
    parts.push({ id: s.id, category: 'laser', perMachine: s.count });
  }
  if (cfg.maintenanceHatchId && (cfg.maintenanceHatchCount ?? 0) > 0) {
    parts.push({
      id: cfg.maintenanceHatchId,
      category: 'maintenance',
      perMachine: cfg.maintenanceHatchCount!,
    });
  }
  const coilObj = GTL_COILS[cfg.coilIndex] ?? GTL_COILS[0];
  const coilBlocks =
    cfg.coilCount != null ? cfg.coilCount : m.supportsCoil ? defaultCoilCount(m) : 0;
  if (m.supportsCoil && coilBlocks > 0 && coilObj) {
    parts.push({ id: coilObj.itemId, category: 'coil', perMachine: coilBlocks });
  }
  return parts;
}

function isConfigHardwareChanged(
  oldCfg: InstalledNodeBaseline | MachineNodeConfig,
  newCfg: MachineNodeConfig,
): boolean {
  return (
    oldCfg.machineId !== newCfg.machineId ||
    oldCfg.voltageTier !== newCfg.voltageTier ||
    oldCfg.amps !== newCfg.amps ||
    (oldCfg.hatchCount ?? 1) !== (newCfg.hatchCount ?? 1) ||
    oldCfg.parallelLimit !== newCfg.parallelLimit ||
    oldCfg.coilIndex !== newCfg.coilIndex ||
    (oldCfg.coilCount ?? 0) !== (newCfg.coilCount ?? 0) ||
    !sameHatchSlots(getConfiguredHatches(oldCfg, 'energy'), getConfiguredHatches(newCfg, 'energy')) ||
    !sameHatchSlots(getConfiguredHatches(oldCfg, 'laser'), getConfiguredHatches(newCfg, 'laser')) ||
    (oldCfg.maintenanceHatchId ?? null) !== (newCfg.maintenanceHatchId ?? null) ||
    (oldCfg.maintenanceHatchCount ?? 0) !== (newCfg.maintenanceHatchCount ?? 0) ||
    Math.abs((oldCfg.maintenanceDurationMultiplier ?? 1) - (newCfg.maintenanceDurationMultiplier ?? 1)) > 1e-6
  );
}

function describeHardwareUpgrade(
  oldCfg: InstalledNodeBaseline | MachineNodeConfig,
  newCfg: MachineNodeConfig,
): string | undefined {
  const parts: string[] = [];
  if (oldCfg.voltageTier !== newCfg.voltageTier || oldCfg.amps !== newCfg.amps) {
    parts.push(
      `${getTierName(oldCfg.voltageTier)} ${formatAmpsBadge(oldCfg.amps)} → ${getTierName(newCfg.voltageTier)} ${formatAmpsBadge(newCfg.amps)}`,
    );
  }
  if (oldCfg.parallelLimit !== newCfg.parallelLimit) {
    parts.push(`并行上限 ${oldCfg.parallelLimit} → ${newCfg.parallelLimit}`);
  }
  if (oldCfg.coilIndex !== newCfg.coilIndex) {
    const oc = GTL_COILS[oldCfg.coilIndex]?.name ?? String(oldCfg.coilIndex);
    const nc = GTL_COILS[newCfg.coilIndex]?.name ?? String(newCfg.coilIndex);
    parts.push(`${oc} → ${nc}`);
  }
  if (Math.abs((oldCfg.maintenanceDurationMultiplier ?? 1) - (newCfg.maintenanceDurationMultiplier ?? 1)) > 1e-6) {
    parts.push(`维护耗时 ${oldCfg.maintenanceDurationMultiplier ?? 1}× → ${newCfg.maintenanceDurationMultiplier ?? 1}×`);
  }
  if (
    !parts.length &&
    (!sameHatchSlots(getConfiguredHatches(oldCfg, 'energy'), getConfiguredHatches(newCfg, 'energy')) ||
      !sameHatchSlots(getConfiguredHatches(oldCfg, 'laser'), getConfiguredHatches(newCfg, 'laser')))
  ) {
    parts.push('更换供电仓室');
  }
  return parts.length ? parts.join(' · ') : undefined;
}

interface StepBomInput {
  nodeId: string;
  stepName: string;
  recipeId: string;
  oldCount: number;
  newCount: number;
  oldCfg: InstalledNodeBaseline | MachineNodeConfig;
  newCfg: MachineNodeConfig;
}

function computeBomDiffAndFull(
  steps: StepBomInput[],
  dataset: GtlDataset,
  confirmReuseRemoved: boolean,
): { incremental: IncrementalBomSummary; full: FullBomSummary; missingWarnings: Record<string, string> } {
  const craftMap = new Map<string, TraceableBomItem>();
  const reuseMap = new Map<string, TraceableBomItem>();
  const removedMap = new Map<string, TraceableBomItem>();
  const fullMap = new Map<string, TraceableBomItem>();
  const missingWarnings: Record<string, string> = {};
  const uncoveredNotes: string[] = [
    '未覆盖结构件：多方块外壳方块、框架、输入/输出总线、输入/输出仓、消声仓及外部管道线缆未计入，请在游戏内结合多方块预览准备。',
  ];

  const pushEntry = (
    map: Map<string, TraceableBomItem>,
    category: TraceableBomItem['category'],
    id: string,
    count: number,
    src: BomTraceSource,
  ) => {
    if (!id || count <= 0) return;
    const key = `${category}|${id}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += count;
      existing.sources.push(src);
    } else {
      map.set(key, {
        id,
        name: dataset.getResourceName('item', id),
        category,
        count,
        sources: [src],
        traceText: '',
      });
    }
  };

  for (const st of steps) {
    const oldM = dataset.machinesById.get(st.oldCfg.machineId);
    const newM = dataset.machinesById.get(st.newCfg.machineId);
    const mRules = newM ? machineRules(newM) : undefined;
    const oldCount = Math.max(0, Math.round(st.oldCount));
    const newCount = Math.max(0, Math.round(st.newCount));
    const machineDelta = Math.max(0, newCount - oldCount);
    const upgraded = isConfigHardwareChanged(st.oldCfg, st.newCfg);

    const cleanCfg={...st.newCfg,...validParts(dataset.catalog,newM,st.newCfg,dataset.recipesById.get(st.newCfg.recipeId))};
    if (mRules?.multi && (newCount > 0 || machineDelta > 0)) {
      const missingParts: string[] = [];
      const hasPowerHatch =
        getConfiguredHatches(cleanCfg, 'energy').length > 0 ||
        getConfiguredHatches(cleanCfg, 'laser').length > 0;
      if (!hasPowerHatch && (structures[mRules.id]?.[0]||structures[mRules.id]?.[1])) missingParts.push('适配的供电仓');
      if (mRules.supportsCoil && !(st.newCfg.coilCount && st.newCfg.coilCount > 0)) {
        missingParts.push('单机线圈块数（已按推荐结构数核算或可一键配仓）');
      }
      if (missingParts.length > 0) {
        missingWarnings[st.nodeId] = `未显式配置 ${missingParts.join('、')}`;
      }
    }

    const oldSpecs = oldCount > 0 ? getMachinePartsSpec(st.oldCfg, oldM, dataset) : [];
    const newSpecs = newCount > 0 ? getMachinePartsSpec(cleanCfg, newM, dataset) : [];

    // Full line BOM
    for (const sp of newSpecs) {
      const qty = newCount * sp.perMachine;
      pushEntry(fullMap, sp.category, sp.id, qty, {
        nodeId: st.nodeId,
        stepName: st.stepName,
        recipeId: st.recipeId,
        machineDelta: newCount,
        count: qty,
      });
    }

    // Per-step in-place diff
    const oldByKey = new Map<string, { spec: RawPartSpec; qty: number }>();
    for (const sp of oldSpecs) {
      const k = `${sp.category}|${sp.id}`;
      const prev = oldByKey.get(k);
      oldByKey.set(k, { spec: sp, qty: (prev?.qty ?? 0) + oldCount * sp.perMachine });
    }
    const newByKey = new Map<string, { spec: RawPartSpec; qty: number }>();
    for (const sp of newSpecs) {
      const k = `${sp.category}|${sp.id}`;
      const prev = newByKey.get(k);
      newByKey.set(k, { spec: sp, qty: (prev?.qty ?? 0) + newCount * sp.perMachine });
    }

    const allKeys = new Set<string>([...oldByKey.keys(), ...newByKey.keys()]);
    for (const k of allKeys) {
      const oEntry = oldByKey.get(k);
      const nEntry = newByKey.get(k);
      const sp = (nEntry?.spec ?? oEntry?.spec)!;
      const oldQty = oEntry?.qty ?? 0;
      const newQty = nEntry?.qty ?? 0;
      const retained = Math.min(oldQty, newQty);
      const toCraft = Math.max(0, newQty - oldQty);
      const removed = Math.max(0, oldQty - newQty);

      if (toCraft > 0) {
        pushEntry(craftMap, sp.category, sp.id, toCraft, {
          nodeId: st.nodeId,
          stepName: st.stepName,
          recipeId: st.recipeId,
          machineDelta,
          count: toCraft,
          note: upgraded && machineDelta === 0 ? '升级补造' : undefined,
        });
      }
      if (removed > 0) {
        pushEntry(removedMap, sp.category, sp.id, removed, {
          nodeId: st.nodeId,
          stepName: st.stepName,
          recipeId: st.recipeId,
          machineDelta: 0,
          count: removed,
          note: '升级换下',
        });
      }
      if (retained > 0 && upgraded) {
        pushEntry(reuseMap, sp.category, sp.id, retained, {
          nodeId: st.nodeId,
          stepName: st.stepName,
          recipeId: st.recipeId,
          machineDelta: 0,
          count: retained,
          note: '原机保留复用',
        });
      }
    }
  }

  // Check cross-step reuse between removed parts and newly needed parts (only deducted if confirmReuseRemoved is true!)
  let potentialCrossReuseCount = 0;
  const removedByItemId = new Map<string, TraceableBomItem[]>();
  for (const rItem of removedMap.values()) {
    const arr = removedByItemId.get(rItem.id) ?? [];
    arr.push(rItem);
    removedByItemId.set(rItem.id, arr);
  }
  for (const [cKey, cItem] of [...craftMap.entries()]) {
    const matchingRemoved = removedByItemId.get(cItem.id);
    if (!matchingRemoved?.length) continue;
    const availRemoved = matchingRemoved.reduce((acc, x) => acc + x.count, 0);
    const overlap = Math.min(cItem.count, availRemoved);
    if (overlap <= 0) continue;
    potentialCrossReuseCount += overlap;
    if (confirmReuseRemoved) {
      cItem.count -= overlap;
      cItem.sources.push({
        nodeId: '',
        stepName: '换下部件抵扣',
        recipeId: '',
        machineDelta: 0,
        count: -overlap,
        note: '已确认跨工序复用抵扣',
      });
      if (cItem.count <= 0) craftMap.delete(cKey);
      let remToDeduct = overlap;
      for (const rEntry of matchingRemoved) {
        const take = Math.min(rEntry.count, remToDeduct);
        rEntry.count -= take;
        remToDeduct -= take;
      }
      pushEntry(reuseMap, cItem.category, cItem.id, overlap, {
        nodeId: '',
        stepName: '跨工序换下复用',
        recipeId: '',
        machineDelta: 0,
        count: overlap,
        note: '已确认复用抵扣',
      });
    }
  }
  for (const [rk, rv] of [...removedMap.entries()]) {
    if (rv.count <= 0) removedMap.delete(rk);
  }

  const finalizeList = (map: Map<string, TraceableBomItem>): TraceableBomItem[] => {
    const list = [...map.values()].filter((x) => x.count > 0);
    for (const item of list) {
      item.traceText = item.sources
        .map((s) =>
          s.count < 0
            ? `${s.stepName} (${s.count})`
            : `${s.stepName} +${s.count}${s.note ? ` [${s.note}]` : ''}`,
        )
        .join('、');
    }
    list.sort(
      (a, b) =>
        (CAT_ORDER[a.category] ?? 9) - (CAT_ORDER[b.category] ?? 9) ||
        b.count - a.count ||
        (a.id < b.id ? -1 : 1),
    );
    return list;
  };

  const partsToCraft = finalizeList(craftMap);
  const partsReusable = finalizeList(reuseMap);
  const partsRemoved = finalizeList(removedMap);
  const fullItems = finalizeList(fullMap);

  const missingSteps = Object.values(missingWarnings);
  if (missingSteps.length > 0) {
    uncoveredNotes.push(
      `有 ${missingSteps.length} 道多方块工序尚未完整配置仓室（可在清单页点击「一键补全默认仓室与线圈」自动补齐）。`,
    );
  }

  const countDistinctItemIds = (items: TraceableBomItem[]) => new Set(items.map((x) => x.id)).size;
  const countTotalPieces = (items: TraceableBomItem[]) => items.reduce((a, x) => a + x.count, 0);

  return {
    incremental: {
      partsToCraft,
      partsReusable,
      partsRemoved,
      potentialCrossReuseCount,
      confirmReuseRemoved,
      orderItemTypes: countDistinctItemIds(partsToCraft),
      orderTotalPieces: countTotalPieces(partsToCraft),
      uncoveredNotes,
    },
    full: {
      items: fullItems,
      orderItemTypes: countDistinctItemIds(fullItems),
      orderTotalPieces: countTotalPieces(fullItems),
      uncoveredNotes,
    },
    missingWarnings,
  };
}

function collectEffectiveOutputTargets(
  plan: Pick<SavedPlan, 'nodes' | 'targets'>,
  overrideOutputTargets?: PinnedTarget[],
): Map<string, number> {
  const out = new Map<string, number>();
  const add = (k: string, v: number) => {
    if (v > 0) out.set(k, (out.get(k) ?? 0) + v);
  };
  const srcTargets = overrideOutputTargets ?? (plan.targets ?? []).filter((t) => t.mode === 'output');
  for (const t of srcTargets) {
    if (t.mode === 'output') add(t.key, t.ratePerSec);
  }
  for (const n of plan.nodes) {
    if (n.data.nodeType === 'utility' && n.data.utilityKind === 'target' && n.data.resourceKind !== 'power') {
      add(resourceKey(n.data.resourceKind, n.data.resourceId), n.data.ratePerSec);
    }
  }
  return out;
}

function mergeTargetsWithOutputOverrides(
  planTargets: PinnedTarget[],
  overrideOutputs?: PinnedTarget[],
): PinnedTarget[] {
  if (!overrideOutputs) return planTargets;
  const inputs = (planTargets ?? []).filter((t) => t.mode === 'input');
  return [...inputs, ...overrideOutputs.filter((t) => t.mode === 'output' && t.ratePerSec > 0)];
}

function evaluateTargetsUnderBuiltCaps(
  planWithBuilt: SavedPlan,
  outputTargetsMap: Map<string, number>,
  ctx: SolverContext,
): {
  capSolve: PlanSolveResult;
  cappedBalanceSolve: PlanSolveResult | null;
  maxByTarget: Map<string, number>;
  deficitByTarget: Map<string, number>;
  metByTarget: Map<string, boolean>;
  allMet: boolean;
  verified: boolean;
} {
  const capSolve = solveProductionPlan({ ...planWithBuilt, solveMode: 'capacity' }, ctx);
  const verified =
    capSolve.status !== 'infeasible' &&
    capSolve.status !== 'unbounded' &&
    capSolve.status !== 'empty';

  const maxByTarget = new Map<string, number>();
  const deficitByTarget = new Map<string, number>();
  const metByTarget = new Map<string, boolean>();

  if (outputTargetsMap.size === 0) {
    // Fallback to primaryOutputs from capacity summary when no explicit output targets exist
    for (const po of capSolve.capacity?.primaryOutputs ?? []) {
      maxByTarget.set(po.key, po.ratePerSec);
      deficitByTarget.set(po.key, 0);
      metByTarget.set(po.key, verified);
    }
    return {
      capSolve,
      cappedBalanceSolve: null,
      maxByTarget,
      deficitByTarget,
      metByTarget,
      allMet: verified && (capSolve.capacity?.primaryOutputs.length ?? 0) > 0,
      verified,
    };
  }

  let cappedBalanceSolve: PlanSolveResult | null = null;
  const capScale = capSolve.capacity?.maxScale ?? 0;

  if (outputTargetsMap.size === 1 || !verified || capScale >= 1 - 1e-6) {
    for (const [k, tRate] of outputTargetsMap) {
      const po = capSolve.capacity?.primaryOutputs.find((x) => x.key === k);
      const resRow = capSolve.resources.find((x) => x.key === k);
      const net = verified ? Math.max(0, po?.ratePerSec ?? resRow?.netPerSec ?? 0) : 0;
      const def = Math.max(0, tRate - net);
      const tol = Math.max(1e-8, tRate * 1e-6);
      maxByTarget.set(k, net);
      deficitByTarget.set(k, def <= tol ? 0 : def);
      metByTarget.set(k, verified && def <= tol);
    }
  } else {
    // Multiple targets where proportional min-ratio < 1: evaluate joint capped fulfillment so independent met targets are not under-reported!
    cappedBalanceSolve = solveProductionPlan(
      { ...planWithBuilt, solveMode: 'balance' },
      ctx,
      { respectBuiltCaps: true },
    );
    const balOk =
      cappedBalanceSolve.status !== 'infeasible' &&
      cappedBalanceSolve.status !== 'unbounded' &&
      cappedBalanceSolve.status !== 'empty';

    for (const [k, tRate] of outputTargetsMap) {
      const balRow = balOk ? cappedBalanceSolve.resources.find((x) => x.key === k) : undefined;
      const po = capSolve.capacity?.primaryOutputs.find((x) => x.key === k);
      let achieved = Math.max(0, balRow?.netPerSec ?? po?.ratePerSec ?? 0);
      // Also probe single-target capacity ceiling when <= 8 targets so upper bound display is exact
      if (outputTargetsMap.size <= 8) {
        const { kind, id } = parseResourceKey(k);
        const singleInputs = (planWithBuilt.targets ?? []).filter((t) => t.mode === 'input');
        const singleCap = solveProductionPlan(
          {
            ...planWithBuilt,
            solveMode: 'capacity',
            nodes: planWithBuilt.nodes.filter(
              (n) => !(n.data.nodeType === 'utility' && n.data.utilityKind === 'target'),
            ),
            targets: [...singleInputs, { key: k, resourceKind: kind, resourceId: id, ratePerSec: tRate, mode: 'output' }],
          },
          ctx,
        );
        if (singleCap.status === 'optimal' || singleCap.status === 'feasible') {
          const singleMax = singleCap.capacity?.primaryOutputs[0]?.ratePerSec ?? 0;
          if (achieved >= tRate - Math.max(1e-8, tRate * 1e-6)) {
            achieved = Math.max(achieved, singleMax);
          }
        }
      }
      const def = Math.max(0, (balRow ? tRate - Math.max(0, balRow.netPerSec) : tRate - achieved));
      const tol = Math.max(1e-8, tRate * 1e-6);
      maxByTarget.set(k, achieved);
      deficitByTarget.set(k, def <= tol ? 0 : def);
      metByTarget.set(k, balOk && def <= tol);
    }
  }

  const allMet = verified && [...metByTarget.values()].every(Boolean);
  return {
    capSolve,
    cappedBalanceSolve,
    maxByTarget,
    deficitByTarget,
    metByTarget,
    allMet,
    verified,
  };
}

function buildUpgradedVoltageConfigs(
  cfg: MachineNodeConfig,
  machine: CatalogMachine,
  recipe: CatalogRecipe,
  dataset: GtlDataset,
  maxTier: number,
): Array<{ label: string; condition: string; patch: Partial<MachineNodeConfig> }> {
  const m = machineRules(machine);
  const results: Array<{ label: string; condition: string; patch: Partial<MachineNodeConfig> }> = [];
  if (fixedTier(m)) return results;
  const curPhys = computeMachinePhysics(recipe, m, cfg);
  if (!curPhys.valid) return results;

  const hc = getHatchCatalog(dataset.catalog);

  const allowed=hatchRules(m,recipe);
  // Option A: Same-tier higher-amperage hatch upgrade (e.g., 2x16A -> 2x64A substation hatch, or laser hatch if supported)
  const curTier = cfg.voltageTier;
  if (curTier <= maxTier) {
    const curCount = Math.max(1, Math.min(2, cfg.hatchCount ?? cfg.energyHatchCount ?? 1));
    const ampCandidates = m.multi
      ? [16, 64, ...(laser(m) ? [256, 1024, 4096] : [])]
      : [];
    for (const perHatchAmps of ampCandidates) {
      const isLaser = perHatchAmps >= 256;
      const qty = isLaser ? Math.min(curCount,allowed.laserMax) : curCount;
      const totalAmps = perHatchAmps * qty;
      if (totalAmps <= cfg.amps) continue;
      const hatchOpt = (isLaser ? hc.laser : hc.energy).find(h=>
        h.tier===curTier && h.amps===perHatchAmps && allowed.allows(h,qty));
      if (!hatchOpt) continue;
      const patch: Partial<MachineNodeConfig> = isLaser
        ? {
            voltageTier: curTier,
            amps: totalAmps,
            hatchCount: qty,
            laserHatchId: hatchOpt.id,
            laserHatchCount: qty,
            laserHatches: null,
            laserLinked: { id: hatchOpt.id, count: qty },
            laserLinkedHatches: null,
            energyHatchId: m.id === 'gtceu:qft' ? cfg.energyHatchId : null,
            energyHatchCount: m.id === 'gtceu:qft' ? (cfg.energyHatchCount ?? 1) : 0,
            energyHatches: m.id === 'gtceu:qft' ? cfg.energyHatches : null,
            energyLinked: m.id === 'gtceu:qft' ? cfg.energyLinked : null,
            energyLinkedHatches: m.id === 'gtceu:qft' ? cfg.energyLinkedHatches : null,
          }
        : {
            voltageTier: curTier,
            amps: totalAmps,
            hatchCount: qty,
            energyHatchId: hatchOpt.id,
            energyHatchCount: qty,
            energyHatches: null,
            energyLinked: { id: hatchOpt.id, count: qty },
            energyLinkedHatches: null,
            laserHatchId: null,
            laserHatchCount: 0,
            laserHatches: null,
            laserLinked: null,
            laserLinkedHatches: null,
          };
      const testPhys = computeMachinePhysics(recipe, m, { ...cfg, ...patch });
      if (testPhys.valid && testPhys.craftsPerSec > curPhys.craftsPerSec * (1 + EPS)) {
        results.push({
          label: `扩容供电至 ${getTierName(curTier)} ${formatAmpsBadge(totalAmps)}（${qty}×${hatchOpt.name}）`,
          condition: `保持 ${getTierName(curTier)} 电压等级，将供电仓更换为 ${qty}×${hatchOpt.name} 并接入足额电流`,
          patch,
        });
        break; // Take the most practical first effective same-tier power upgrade
      }
    }
  }

  // Option B: Next voltage tier (+1 tier, and +2 tier if within maxTier and further improves speed)
  let prevSpeed = curPhys.craftsPerSec;
  for (let nextTier = curTier + 1; nextTier <= Math.min(maxTier, curTier + 2); nextTier++) {
    const curCount = Math.max(1, Math.min(2, cfg.hatchCount ?? cfg.energyHatchCount ?? 1));
    const baseNext: MachineNodeConfig = {
      ...cfg,
      voltageTier: nextTier,
      energyLinked: null,
      energyLinkedHatches: null,
      laserLinked: null,
      laserLinkedHatches: null,
    };
    const suggested = suggestDefaultHatches(dataset.catalog, m, baseNext, undefined, recipe);
    if(!suggested.laserHatchId && !suggested.energyHatchId)continue;
    const patch: Partial<MachineNodeConfig> = {
      voltageTier: nextTier,
      amps: cfg.amps,
      hatchCount: curCount,
      ...suggested,
      // Preserve maintenance & coil count from existing config
      maintenanceHatchId: cfg.maintenanceHatchId,
      maintenanceHatchCount: cfg.maintenanceHatchCount,
      maintenanceDurationMultiplier: cfg.maintenanceDurationMultiplier,
      coilCount: cfg.coilCount,
      energyLinkedHatches: null,
      laserLinkedHatches: null,
    };
    if (patch.energyHatchId && (patch.energyHatchCount ?? 0) > 0) {
      patch.energyLinked = { id: patch.energyHatchId, count: patch.energyHatchCount! };
      patch.laserLinked = null;
    } else if (patch.laserHatchId && (patch.laserHatchCount ?? 0) > 0) {
      patch.laserLinked = { id: patch.laserHatchId, count: patch.laserHatchCount! };
      patch.energyLinked = null;
    }
    const sup = linkedPower({ ...cfg, ...patch });
    if (sup) {
      patch.voltageTier = sup.tier;
      patch.amps = sup.amps;
      patch.hatchCount = sup.count;
    }
    const testPhys = computeMachinePhysics(recipe, m, { ...cfg, ...patch });
    if (testPhys.valid && testPhys.craftsPerSec > prevSpeed * (1 + EPS)) {
      const hatchDesc =
        patch.laserHatchId && (patch.laserHatchCount ?? 0) > 0
          ? `${patch.laserHatchCount}×${dataset.getResourceName('item', patch.laserHatchId)}`
          : patch.energyHatchId && (patch.energyHatchCount ?? 0) > 0
            ? `${patch.energyHatchCount}×${dataset.getResourceName('item', patch.energyHatchId)}`
            : `${getTierName(nextTier)} 供电`;
      results.push({
        label: `升压至 ${getTierName(nextTier)} ${formatAmpsBadge(patch.amps ?? cfg.amps)}`,
        condition: `需提供 ${getTierName(nextTier)} 电网供电并更换已建设备的供电仓为 ${hatchDesc}`,
        patch,
      });
      prevSpeed = testPhys.craftsPerSec;
    }
  }

  return results;
}

type ExpansionPrefs = Partial<Pick<ExpansionPreviewDraft, 'operatingView' | 'candidateFilter' | 'focusNodeId'>>;
type ExpansionRenderer = (view: OperatingConditionKind, filter: CandidateFilterMode) => ExpansionAnalysis;

function hasExpansionData(plan: SavedPlan): boolean {
  const pendingBuild = !!plan.expansionMeta?.pendingBuild;
  const planHasBuilt = plan.nodes.some(
    (n) =>
      n.data.nodeType === 'machine' &&
      (n.data.builtCount != null || n.data.installedBaseline != null || n.data.plannedCount != null),
  );

  return pendingBuild || planHasBuilt;
}

// The native bridge holds one prepared analysis. The store's save/confirm paths
// deliberately use a fresh analysis. No cache survives dataset replacement.
export function createExpansionReader() {
  let previous: { dataset: GtlDataset; key: string; render: ExpansionRenderer } | undefined;
  return (plan: SavedPlan, dataset: GtlDataset | null, draft: ExpansionPreviewDraft | null, prefs: ExpansionPrefs) => {
    if (draft?.planId !== plan.id) draft = null;
    if (!draft && !hasExpansionData(plan)) {
      previous = undefined;
      return null;
    }
    const focus = draft ? draft.focusNodeId : prefs.focusNodeId;
    // Include actual data, not timestamps or identity: validation can normalize edges in place.
    const key = JSON.stringify([plan, draft && { ...draft, operatingView: undefined, candidateFilter: undefined }, focus]);
    if (!previous || previous.dataset !== dataset || previous.key !== key) {
      const render = prepareExpansion(plan, dataset, draft, focus);
      previous = render && dataset ? { dataset, key, render } : undefined;
    }
    const ui = draft ?? prefs;
    return previous?.render(ui.operatingView ?? 'target', ui.candidateFilter ?? 'balanced') ?? null;
  };
}

export function computeExpansionAnalysis(
  plan: SavedPlan,
  dataset: GtlDataset | null,
  draft: ExpansionPreviewDraft | null = null,
  uiPrefs?: ExpansionPrefs,
): ExpansionAnalysis | null {
  const ui = draft && draft.planId === plan?.id ? draft : uiPrefs;
  const render = prepareExpansion(plan, dataset, draft, ui?.focusNodeId);
  return render?.(ui?.operatingView ?? 'target', ui?.candidateFilter ?? 'balanced') ?? null;
}

function prepareExpansion(
  plan: SavedPlan,
  dataset: GtlDataset | null,
  draft: ExpansionPreviewDraft | null,
  focus?: string | null,
): ExpansionRenderer | null {
  if (!plan || !dataset) return null;

  const isPreview = !!draft && draft.planId === plan.id;
  if (!isPreview && !hasExpansionData(plan)) return null;
  const pendingBuild = !!plan.expansionMeta?.pendingBuild;
  const ctx: SolverContext = {
    recipesById: dataset.recipesById,
    machinesById: dataset.machinesById,
    getResourceName: (kind, id) => dataset.getResourceName(kind, id),
  };

  const confirmReuseRemoved =
    (isPreview ? draft?.confirmReuseRemoved : plan.expansionMeta?.confirmReuseRemoved) ?? false;

  // 1. Construct the "installed baseline plan" (what is currently physically built in the world)
  const effectiveTargets = isPreview
    ? mergeTargetsWithOutputOverrides(plan.targets ?? [], draft!.targets)
    : (plan.targets ?? []);
  const outputTargetsMap = collectEffectiveOutputTargets(plan, isPreview ? draft!.targets : undefined);

  const machineNodes = plan.nodes.filter(
    (n): n is typeof n & { data: MachineNodeConfig } => n.data.nodeType === 'machine',
  );

  const unknownBuiltNodeIds: string[] = [];
  const installedNodes: SavedPlan['nodes'] = plan.nodes.map((n) => {
    if (n.data.nodeType !== 'machine') return n;
    const rawBuilt =
      isPreview && Object.prototype.hasOwnProperty.call(draft!.builtOverrides, n.id)
        ? draft!.builtOverrides[n.id]
        : (n.data.builtCount ?? null);
    if (rawBuilt == null) unknownBuiltNodeIds.push(n.id);
    const baseCfg = n.data.installedBaseline
      ? applyBaselineToConfig(n.data, n.data.installedBaseline)
      : n.data;
    return {
      ...n,
      data: {
        ...baseCfg,
        builtCount: rawBuilt,
        installedBaseline: null,
        plannedCount: null,
      },
    };
  });

  const installedById = new Map(installedNodes.map(n => [n.id, n]));
  const machineCounts = new Map<string, number>();
  for (const n of machineNodes) {
    const id = n.data.machineId;
    machineCounts.set(id, (machineCounts.get(id) ?? 0) + 1);
  }
  const installedPlanForTargetBalance: SavedPlan = {
    ...plan,
    solveMode: 'balance',
    targets: effectiveTargets,
    nodes: installedNodes,
  };

  // Baseline balance solve on installed hardware configs at the requested target rates
  const baselineBalanceSolve = solveProductionPlan(installedPlanForTargetBalance, ctx);

  // Current capacity solve on installed hardware & known builtCount
  // Note: If some nodes have builtCount == null, lpSolver leaves them uncapped (or unbounded if all on path are null).
  const currentEval = evaluateTargetsUnderBuiltCaps(
    { ...installedPlanForTargetBalance, solveMode: 'capacity' },
    outputTargetsMap,
    ctx,
  );
  const currentCapSolve = currentEval.capSolve;

  const stepLabelOf = (nodeId: string, cfg: MachineNodeConfig, idx: number): string => {
    const baseName = cfg.customLabel || dataset.machinesById.get(cfg.machineId)?.n || cfg.machineId;
    // Differentiate identical machine types running different recipes
    const sameMachineCount = machineCounts.get(cfg.machineId) ?? 0;
    if (!cfg.customLabel && sameMachineCount > 1) {
      const rShort = cfg.recipeId.includes('/')
        ? cfg.recipeId.slice(cfg.recipeId.lastIndexOf('/') + 1)
        : cfg.recipeId;
      return `${baseName} (#${idx + 1} ${rShort})`;
    }
    return baseName;
  };

  const stepNamesById = new Map<string, string>();
  machineNodes.forEach((n, idx) => {
    const instNode = installedById.get(n.id);
    const cfg = (instNode?.data as MachineNodeConfig) ?? n.data;
    stepNamesById.set(n.id, stepLabelOf(n.id, cfg, idx));
  });

  // 2. Detect external supply shortfalls (relaxing ONLY external input caps, strictly keeping 'internal' rules!)
  const externalShortfalls: ExternalSupplyShortfall[] = [];
  const hasCappedInputs =
    effectiveTargets.some((t) => t.mode === 'input') ||
    plan.nodes.some((n) => n.data.nodeType === 'utility' && n.data.utilityKind === 'source');
  if (hasCappedInputs && outputTargetsMap.size > 0) {
    const uncappedTargets = effectiveTargets.filter((t) => t.mode !== 'input');
    const uncappedNodes = installedPlanForTargetBalance.nodes.map((n) =>
      n.data.nodeType === 'utility' && n.data.utilityKind === 'source'
        ? { ...n, data: { ...n.data, ratePerSec: 1e15 } }
        : n,
    );
    const refBal = solveProductionPlan(
      { ...installedPlanForTargetBalance, targets: uncappedTargets, nodes: uncappedNodes, solveMode: 'balance' },
      ctx,
    );
    const capByKey = new Map<string, number>();
    for (const t of effectiveTargets) {
      if (t.mode === 'input') capByKey.set(t.key, (capByKey.get(t.key) ?? 0) + t.ratePerSec);
    }
    for (const n of plan.nodes) {
      if (n.data.nodeType === 'utility' && n.data.utilityKind === 'source' && n.data.resourceKind !== 'power') {
        const k = resourceKey(n.data.resourceKind, n.data.resourceId);
        capByKey.set(k, (capByKey.get(k) ?? 0) + n.data.ratePerSec);
      }
    }
    for (const [k, capVal] of capByKey) {
      const rRow = refBal.resources.find((r) => r.key === k);
      const reqImport = rRow?.imported ?? Math.max(0, -(rRow?.netPerSec ?? 0));
      const tol = Math.max(1e-7, capVal * 1e-6);
      if (reqImport > capVal + tol) {
        const { kind, id } = parseResourceKey(k);
        externalShortfalls.push({
          key: k,
          resourceKind: kind,
          resourceId: id,
          name: dataset.getResourceName(kind, id),
          currentCap: capVal,
          requiredRate: reqImport,
          shortfall: reqImport - capVal,
        });
      }
    }
  }

  // 3. Detect locked machine count conflicts (pinnedCount)
  const lockConflicts: LockConflictInfo[] = [];
  const pinnedMachineNodes = installedNodes.filter(
    (n): n is typeof n & { data: MachineNodeConfig } =>
      n.data.nodeType === 'machine' && n.data.pinnedCount != null,
  );
  for (const pn of pinnedMachineNodes) {
    const pin = pn.data.pinnedCount!;
    const built = pn.data.builtCount;
    const sName = stepNamesById.get(pn.id) ?? pn.id;
    if (built != null && built < pin - EPS) {
      lockConflicts.push({
        nodeId: pn.id,
        stepName: sName,
        pinnedCount: pin,
        builtCount: built,
        reason: `已锁定满载 ×${formatNumber(pin)} 台，但当前已建仅 ${formatNumber(built)} 台（等式约束与当前已建上限冲突，需补建或由玩家解锁）`,
      });
    }
  }
  if (pinnedMachineNodes.length > 0) {
    const balHasDeficit = baselineBalanceSolve.resources.some(
      (r) => r.targetRate != null && (r.deficit ?? 0) > Math.max(1e-8, r.targetRate * 1e-6),
    );
    if (baselineBalanceSolve.status === 'infeasible' || balHasDeficit) {
      for (const pn of pinnedMachineNodes) {
        if (lockConflicts.some((c) => c.nodeId === pn.id)) continue;
        const unpinnedNodes = installedPlanForTargetBalance.nodes.map((n) =>
          n.id === pn.id && n.data.nodeType === 'machine'
            ? { ...n, data: { ...n.data, pinnedCount: null } }
            : n,
        );
        const testSolve = solveProductionPlan(
          { ...installedPlanForTargetBalance, nodes: unpinnedNodes, solveMode: 'balance' },
          ctx,
        );
        const prevTotalDef = baselineBalanceSolve.resources.reduce((a, r) => a + (r.deficit ?? 0), 0);
        const nextTotalDef = testSolve.resources.reduce((a, r) => a + (r.deficit ?? 0), 0);
        if (
          (baselineBalanceSolve.status === 'infeasible' && testSolve.status !== 'infeasible') ||
          (balHasDeficit && nextTotalDef < prevTotalDef - 1e-5)
        ) {
          lockConflicts.push({
            nodeId: pn.id,
            stepName: stepNamesById.get(pn.id) ?? pn.id,
            pinnedCount: pn.data.pinnedCount!,
            builtCount: pn.data.builtCount ?? null,
            reason:
              baselineBalanceSolve.status === 'infeasible'
                ? `工序锁定满载 ×${formatNumber(pn.data.pinnedCount!)} 台与其他锁定/自产物料守恒冲突，请定位卡片并决定是否解锁`
                : `工序锁定满载 ×${formatNumber(pn.data.pinnedCount!)} 台限制了整线产量上限，导致新目标无法达成，是否解锁由玩家决定`,
          });
        }
      }
      if (baselineBalanceSolve.status === 'infeasible' && lockConflicts.length === 0) {
        // Multi-lock simultaneous conflict
        const allUnpinned = installedPlanForTargetBalance.nodes.map((n) =>
          n.data.nodeType === 'machine' ? { ...n, data: { ...n.data, pinnedCount: null } } : n,
        );
        const testAll = solveProductionPlan(
          { ...installedPlanForTargetBalance, nodes: allUnpinned, solveMode: 'balance' },
          ctx,
        );
        if (testAll.status !== 'infeasible') {
          for (const pn of pinnedMachineNodes) {
            lockConflicts.push({
              nodeId: pn.id,
              stepName: stepNamesById.get(pn.id) ?? pn.id,
              pinnedCount: pn.data.pinnedCount!,
              builtCount: pn.data.builtCount ?? null,
              reason: `多张锁定卡片（含本工序 ×${formatNumber(pn.data.pinnedCount!)} 台）的满载速率互不兼容，请由玩家决定解锁哪张卡片`,
            });
          }
        }
      }
    }
  }

  // Primary target helper for scalar gain sorting
  const primaryTargetKey =
    [...outputTargetsMap.keys()][0] ??
    currentCapSolve.capacity?.primaryOutputs[0]?.key ??
    '';
  const getPrimaryMax = (ev: { maxByTarget: Map<string, number> }) =>
    primaryTargetKey ? (ev.maxByTarget.get(primaryTargetKey) ?? 0) : 0;
  const getTotalDeficit = (ev: { deficitByTarget: Map<string, number> }) =>
    [...ev.deficitByTarget.values()].reduce((a, b) => a + b, 0);

  const curPrimaryMax = getPrimaryMax(currentEval);
  const curTotalDef = getTotalDeficit(currentEval);

  // 4. Single-step +1 trials & Multi-constraint combo detection (when all builtCounts are known, or treating known builtCounts)
  // Ranking and step 1 try the same +1 changes. Keep only scalar results
  // and bottlenecks, not a copy of the entire solved graph for every trial.
  const summarize = (ev: ReturnType<typeof evaluateTargetsUnderBuiltCaps>) => ({
    maxByTarget: ev.maxByTarget, deficitByTarget: ev.deficitByTarget, allMet: ev.allMet,
    verified: ev.verified, bottlenecks: ev.capSolve.capacity?.bottlenecks ?? [],
  });
  const firstTrials = new Map<string, ReturnType<typeof summarize>>();
  const trialRanking: ExpansionStepTrial[] = [];
  const comboTrials: ExpansionStepTrial[] = [];

  const runTrialIncrement = (incNodeIds: string[], isCombo: boolean): ExpansionStepTrial | null => {
    const incSet = new Set(incNodeIds);
    const trialNodes = installedNodes.map((n) => {
      if (n.data.nodeType !== 'machine' || !incSet.has(n.id)) return n;
      if (n.data.builtCount == null || n.data.pinnedCount != null) return null;
      return { ...n, data: { ...n.data, builtCount: n.data.builtCount + 1 } };
    });
    if (trialNodes.some((x) => x === null)) return null;
    const ev = evaluateTargetsUnderBuiltCaps(
      { ...installedPlanForTargetBalance, nodes: trialNodes as SavedPlan['nodes'], solveMode: 'capacity' },
      outputTargetsMap,
      ctx,
    );
    firstTrials.set(JSON.stringify(incNodeIds), summarize(ev));
    if (!ev.verified) return null;
    const afterMax = getPrimaryMax(ev);
    const afterDef = getTotalDeficit(ev);
    const gain = afterMax - curPrimaryMax;
    const defRed = Math.max(0, curTotalDef - afterDef);
    const names = incNodeIds.map((id) => stepNamesById.get(id) ?? id);
    return {
      nodeIds: incNodeIds,
      stepNames: names,
      addedMachines: incNodeIds.length,
      isCombo,
      label: isCombo ? `组合扩建：${names.map((x) => `${x}+1`).join('、')}` : `${names[0]} +1 台`,
      beforeMaxRate: curPrimaryMax,
      afterMaxRate: afterMax,
      gainPerSec: Math.abs(gain) <= 1e-7 ? 0 : gain,
      deficitReduction: defRed <= 1e-7 ? 0 : defRed,
      remainingDeficit: primaryTargetKey
        ? (ev.deficitByTarget.get(primaryTargetKey) ?? afterDef)
        : afterDef,
      meetsAllTargets: ev.allMet,
      nextBottlenecks: ev.capSolve.capacity?.bottlenecks ?? [],
    };
  };

  if (currentEval.verified) {
    const curBnIds = new Set(
      (currentCapSolve.capacity?.bottlenecks ?? [])
        .filter((b) => b.kind === 'machine')
        .map((b) => b.id),
    );
    for (const n of installedNodes) {
      if (n.data.nodeType !== 'machine') continue;
      if (n.data.builtCount == null || n.data.pinnedCount != null) continue;
      const sn = baselineBalanceSolve.nodes[n.id];
      if (sn && !sn.physics.valid) continue;
      const tr = runTrialIncrement([n.id], false);
      if (tr) trialRanking.push(tr);
    }
    trialRanking.sort((a, b) => {
      if (Math.abs(b.deficitReduction - a.deficitReduction) > 1e-6) {
        return b.deficitReduction - a.deficitReduction;
      }
      if (Math.abs(b.gainPerSec - a.gainPerSec) > 1e-6) {
        return b.gainPerSec - a.gainPerSec;
      }
      const aBn = curBnIds.has(a.nodeIds[0]) ? 1 : 0;
      const bBn = curBnIds.has(b.nodeIds[0]) ? 1 : 0;
      if (bBn !== aBn) return bBn - aBn;
      return 0;
    });

    // Check multi-constraint combinations if target is not met and best single-step trial has 0 gain
    const bestSingleGain = trialRanking[0]
      ? Math.max(trialRanking[0].gainPerSec, trialRanking[0].deficitReduction)
      : 0;
    if (!currentEval.allMet && bestSingleGain <= 1e-6) {
      const candidateBnIds = installedNodes
        .filter(
          (n): n is typeof n & { data: MachineNodeConfig } =>
            n.data.nodeType === 'machine' &&
            n.data.builtCount != null &&
            n.data.pinnedCount == null &&
            (curBnIds.has(n.id) || (currentCapSolve.nodes[n.id]?.utilization ?? 0) >= 0.9999),
        )
        .map((n) => n.id);

      // Test pairs first
      for (let i = 0; i < Math.min(candidateBnIds.length, 8); i++) {
        for (let j = i + 1; j < Math.min(candidateBnIds.length, 8); j++) {
          const combo = runTrialIncrement([candidateBnIds[i], candidateBnIds[j]], true);
          if (combo && (combo.gainPerSec > 1e-6 || combo.deficitReduction > 1e-6)) {
            comboTrials.push(combo);
          }
        }
      }
      // Test all simultaneous machine bottlenecks if > 2 and no pair worked
      if (comboTrials.length === 0 && candidateBnIds.length > 2) {
        const allCombo = runTrialIncrement(candidateBnIds, true);
        if (allCombo && (allCombo.gainPerSec > 1e-6 || allCombo.deficitReduction > 1e-6)) {
          comboTrials.push(allCombo);
        }
      }
      comboTrials.sort(
        (a, b) =>
          b.deficitReduction / b.addedMachines - a.deficitReduction / a.addedMachines ||
          b.gainPerSec - a.gainPerSec,
      );
    }
  }

  const hasActiveInputBottleneck = (currentCapSolve.capacity?.bottlenecks ?? []).some(
    (b) => b.kind === 'input',
  );
  const anyPositiveMachineTrial =
    trialRanking.some((t) => t.gainPerSec > 1e-6 || t.deficitReduction > 1e-6) ||
    comboTrials.length > 0;
  const blockedByExternalSupply =
    !currentEval.allMet &&
    !anyPositiveMachineTrial &&
    (hasActiveInputBottleneck || externalShortfalls.length > 0);

  // 5. Compute step-by-step recommended expansion sequence from current state up to target
  const recommendedSequence: ExpansionSequenceStep[] = [];
  if (currentEval.verified && !currentEval.allMet && !blockedByExternalSupply) {
    const workCounts = new Map<string, number>();
    for (const n of installedNodes) {
      if (n.data.nodeType === 'machine' && n.data.builtCount != null) {
        workCounts.set(n.id, n.data.builtCount);
      }
    }
    let workEval = summarize(currentEval);
    for (let stepNum = 1; stepNum <= 24 && !workEval.allMet; stepNum++) {
      const workMax = getPrimaryMax(workEval);
      const workDef = getTotalDeficit(workEval);
      let bestIds: string[] | null = null;
      let bestEv: ReturnType<typeof summarize> | null = null;
      let bestScore = 0;
      let bestIsCombo = false;

      const tryIncrement = (ids: string[]) => {
        const cached = stepNum === 1 ? firstTrials.get(JSON.stringify(ids)) : undefined;
        if (cached) return cached;
        const added = new Set(ids);
        const nodes = installedNodes.map(n => {
          const built = workCounts.get(n.id);
          if (n.data.nodeType !== 'machine' || built == null) return n;
          const builtCount = built + (added.has(n.id) ? 1 : 0);
          return builtCount === n.data.builtCount ? n : { ...n, data: { ...n.data, builtCount } };
        });
        return summarize(evaluateTargetsUnderBuiltCaps(
          { ...installedPlanForTargetBalance, nodes, solveMode: 'capacity' }, outputTargetsMap, ctx,
        ));
      };

      // Single +1 trials from working state
      for (const n of installedNodes) {
        if (n.data.nodeType !== 'machine' || n.data.pinnedCount != null) continue;
        const curC = workCounts.get(n.id);
        if (curC == null) continue;
        const ev = tryIncrement([n.id]);
        if (!ev.verified) continue;
        const defRed = Math.max(0, workDef - getTotalDeficit(ev));
        const gain = Math.max(0, getPrimaryMax(ev) - workMax);
        const needMore = curC < (baselineBalanceSolve.nodes[n.id]?.ceilMachineCount ?? 0) ? 1e-4 : 0;
        const score = (outputTargetsMap.size > 1 ? defRed : gain) + needMore;
        if ((defRed > 1e-6 || gain > 1e-6) && score > bestScore) {
          bestScore = score;
          bestIds = [n.id];
          bestEv = ev;
          bestIsCombo = false;
        }
      }

      // Multi-bottleneck combo fallback at working state
      if (!bestIds) {
        const wBns = workEval.bottlenecks
          .filter((b) => b.kind === 'machine')
          .map((b) => b.id)
          .filter((id) => {
            const nd = installedById.get(id);
            return nd?.data.nodeType === 'machine' && nd.data.pinnedCount == null;
          });
        const combosToTry: string[][] = [];
        for (let i = 0; i < Math.min(wBns.length, 6); i++) {
          for (let j = i + 1; j < Math.min(wBns.length, 6); j++) {
            combosToTry.push([wBns[i], wBns[j]]);
          }
        }
        if (wBns.length > 2) combosToTry.push(wBns);
        for (const cIds of combosToTry) {
          const ev = tryIncrement(cIds);
          if (!ev.verified) continue;
          const defRed = Math.max(0, workDef - getTotalDeficit(ev));
          const gain = Math.max(0, getPrimaryMax(ev) - workMax);
          const score = (outputTargetsMap.size > 1 ? defRed : gain) / cIds.length;
          if ((defRed > 1e-6 || gain > 1e-6) && score > bestScore) {
            bestScore = score;
            bestIds = cIds;
            bestEv = ev;
            bestIsCombo = true;
          }
        }
      }

      if (!bestIds || !bestEv) break;

      const fromCounts = bestIds.map((id) => workCounts.get(id) ?? 0);
      const toCounts = fromCounts.map((c) => c + 1);
      bestIds.forEach((id, idx) => workCounts.set(id, toCounts[idx]));
      const afterMax = getPrimaryMax(bestEv);
      const remDef = primaryTargetKey
        ? (bestEv.deficitByTarget.get(primaryTargetKey) ?? getTotalDeficit(bestEv))
        : getTotalDeficit(bestEv);

      recommendedSequence.push({
        stepNumber: stepNum,
        nodeIds: bestIds,
        stepNames: bestIds.map((id) => stepNamesById.get(id) ?? id),
        fromCounts,
        toCounts,
        addedMachines: bestIds.length,
        isCombo: bestIsCombo,
        beforeMaxRate: workMax,
        afterMaxRate: afterMax,
        gainPerSec: afterMax - workMax,
        remainingDeficit: remDef,
        meetsAllTargets: bestEv.allMet,
        nextBottlenecks: bestEv.bottlenecks,
        note: bestEv.allMet ? '已达标，后续瓶颈无需加入本次订单' : undefined,
      });
      workEval = bestEv;
    }
  }

  // 6. P1 Candidate Generation & Full-Line Comparison on Focused Restricted Step
  const curMachineBns = (currentCapSolve.capacity?.bottlenecks ?? []).filter(
    (b) => b.kind === 'machine',
  );
  let focusNodeId = focus ?? null;
  if (!focusNodeId || !machineNodes.some((n) => n.id === focusNodeId)) {
    focusNodeId =
      curMachineBns[0]?.id ??
      trialRanking.find((t) => t.gainPerSec > 0)?.nodeIds[0] ??
      machineNodes.find((n) => {
        const inst = installedById.get(n.id)?.data as MachineNodeConfig | undefined;
        const req = baselineBalanceSolve.nodes[n.id]?.ceilMachineCount ?? 0;
        return inst?.builtCount != null && req > inst.builtCount;
      })?.id ??
      machineNodes[0]?.id ??
      null;
  }
  const focusStepName = focusNodeId ? (stepNamesById.get(focusNodeId) ?? focusNodeId) : '';

  const curOperatingEUt = currentCapSolve.totalEUtConsumed;
  const curPeakEUt = currentCapSolve.peakEUt;
  const curInputsByKey = new Map<string, number>();
  for (const r of currentCapSolve.netInputs) {
    curInputsByKey.set(r.key, Math.abs(r.netPerSec));
  }

  // Patches are immutable and shared by the pure upgrade and its paired variant.
  const balances = new Map<object, PlanSolveResult>();
  const balanceFor = (patches: object, nodes: SavedPlan['nodes']) => {
    if (!Object.keys(patches).length) return baselineBalanceSolve;
    let result = balances.get(patches);
    if (!result) {
      result = solveProductionPlan({ ...installedPlanForTargetBalance, nodes }, ctx);
      balances.set(patches, result);
    }
    return result;
  };

  const makeCandidate = (
    id: string,
    kind: ExpansionCandidateKind,
    kindLabel: string,
    nodeId: string | null,
    stepName: string,
    title: string,
    requiredCondition: string,
    nodeConfigPatches: Record<string, Partial<MachineNodeConfig>>,
    explicitCounts?: Record<string, number>,
  ): ExpansionCandidate => {
    // Build candidate plan nodes
    const candNodesForBal: SavedPlan['nodes'] = installedNodes.map((n) => {
      if (n.data.nodeType !== 'machine') return n;
      const p = nodeConfigPatches[n.id];
      return p ? { ...n, data: { ...n.data, ...p } } : n;
    });
    const candBal = balanceFor(nodeConfigPatches, candNodesForBal);
    const candidateById = new Map(candNodesForBal.map(n => [n.id, n]));
    const expandedCounts: Record<string, number> = {};
    let addedMachinesCount = 0;
    const candNodesWithCaps: SavedPlan['nodes'] = candNodesForBal.map((n) => {
      if (n.data.nodeType !== 'machine') return n;
      const instNode = installedById.get(n.id)!;
      const built = (instNode.data as MachineNodeConfig).builtCount;
      let expCount: number;
      if (explicitCounts && Object.prototype.hasOwnProperty.call(explicitCounts, n.id)) {
        expCount = explicitCounts[n.id];
      } else if (kind === 'full_balance') {
        const req = candBal.nodes[n.id]?.ceilMachineCount ?? 0;
        expCount = built != null ? built + Math.max(0, req - built) : req;
      } else {
        expCount = built ?? (candBal.nodes[n.id]?.ceilMachineCount ?? 0);
      }
      expandedCounts[n.id] = expCount;
      if (built != null) addedMachinesCount += Math.max(0, expCount - built);
      return {
        ...n,
        data: {
          ...n.data,
          builtCount: built == null && kind !== 'full_balance' ? null : expCount,
        },
      };
    });

    const ev = evaluateTargetsUnderBuiltCaps(
      { ...installedPlanForTargetBalance, nodes: candNodesWithCaps, solveMode: 'capacity' },
      outputTargetsMap,
      ctx,
    );
    // Operating EU/t & raw material consumption: if target is met, measure at target steady-state operation; otherwise at max achievable output
    const opSolve = ev.allMet
      ? solveProductionPlan(
          { ...installedPlanForTargetBalance, nodes: candNodesWithCaps, solveMode: 'balance' },
          ctx,
          { respectBuiltCaps: true },
        )
      : (ev.cappedBalanceSolve ?? ev.capSolve);
    const operatingEUt = opSolve.totalEUtConsumed;
    const peakEUt = ev.capSolve.peakEUt;

    const inputChanges: CandidateInputChange[] = [];
    const seenInKeys = new Set<string>([
      ...curInputsByKey.keys(),
      ...opSolve.netInputs.map((r) => r.key),
    ]);
    for (const ik of seenInKeys) {
      const beforeR = curInputsByKey.get(ik) ?? 0;
      const afterRow = opSolve.netInputs.find((r) => r.key === ik);
      const afterR = afterRow ? Math.abs(afterRow.netPerSec) : 0;
      if (Math.abs(afterR - beforeR) > Math.max(1e-6, beforeR * 1e-5)) {
        const { kind: rk, id: rid } = parseResourceKey(ik);
        inputChanges.push({
          key: ik,
          name: dataset.getResourceName(rk, rid),
          resourceKind: rk,
          beforeRate: beforeR,
          afterRate: afterR,
          deltaRate: afterR - beforeR,
        });
      }
    }

    const bomSteps: StepBomInput[] = machineNodes.map((origN) => {
      const inst = installedById.get(origN.id)!.data as MachineNodeConfig;
      const cand = candidateById.get(origN.id)!.data as MachineNodeConfig;
      return {
        nodeId: origN.id,
        stepName: stepNamesById.get(origN.id) ?? origN.id,
        recipeId: cand.recipeId,
        oldCount: inst.builtCount ?? 0,
        newCount: expandedCounts[origN.id] ?? 0,
        oldCfg: inst,
        newCfg: cand,
      };
    });
    const bomDiff = computeBomDiffAndFull(bomSteps, dataset, confirmReuseRemoved);
    const afterMax = getPrimaryMax(ev);
    const remDef = primaryTargetKey
      ? (ev.deficitByTarget.get(primaryTargetKey) ?? getTotalDeficit(ev))
      : getTotalDeficit(ev);

    return {
      id,
      kind,
      kindLabel,
      nodeId,
      stepName,
      title,
      supported: true,
      requiredCondition,
      meetsAllTargets: ev.allMet,
      postVerified: ev.verified,
      beforeMaxRate: curPrimaryMax,
      afterMaxRate: afterMax,
      netGainPerSec: Math.abs(afterMax - curPrimaryMax) <= 1e-7 ? 0 : afterMax - curPrimaryMax,
      remainingDeficit: remDef,
      addedMachinesCount,
      operatingEUt,
      deltaOperatingEUt: operatingEUt - curOperatingEUt,
      peakEUt,
      deltaPeakEUt: peakEUt - curPeakEUt,
      inputChanges,
      partsToCraft: bomDiff.incremental.partsToCraft,
      partsReusable: bomDiff.incremental.partsReusable,
      partsRemoved: bomDiff.incremental.partsRemoved,
      nextBottlenecks: ev.capSolve.capacity?.bottlenecks ?? [],
      recommended: false,
      nodeConfigPatches,
      nodeExpandedCounts: expandedCounts,
    };
  };

  const makeUnsupported = (
    id: string,
    kind: ExpansionCandidateKind,
    kindLabel: string,
    nodeId: string | null,
    stepName: string,
    title: string,
    incompatibleReason: string,
  ): ExpansionCandidate => ({
    id,
    kind,
    kindLabel,
    nodeId,
    stepName,
    title,
    supported: false,
    incompatibleReason,
    requiredCondition: incompatibleReason,
    meetsAllTargets: false,
    postVerified: false,
    beforeMaxRate: curPrimaryMax,
    afterMaxRate: curPrimaryMax,
    netGainPerSec: 0,
    remainingDeficit: curTotalDef,
    addedMachinesCount: 0,
    operatingEUt: curOperatingEUt,
    deltaOperatingEUt: 0,
    peakEUt: curPeakEUt,
    deltaPeakEUt: 0,
    inputChanges: [],
    partsToCraft: [],
    partsReusable: [],
    partsRemoved: [],
    nextBottlenecks: [],
    recommended: false,
  });

  const supportedCandidates: ExpansionCandidate[] = [];
  const unsupportedCandidates: ExpansionCandidate[] = [];

  // Candidate 0: Standard whole-line balance machine addition ('full_balance')
  // Note: If the saved plan already carries a pre-saved upgrade (installedBaseline / plannedCount) and we are NOT in preview, include a 'saved_plan' baseline or 'full_balance' accurately.
  if (!isPreview && plan.nodes.some((n) => n.data.nodeType === 'machine' && (n.data.installedBaseline != null || n.data.plannedCount != null))) {
    const savedPatches: Record<string, Partial<MachineNodeConfig>> = {};
    const savedCounts: Record<string, number> = {};
    const savedBalance = solveProductionPlan({ ...plan, solveMode: 'balance' }, ctx);
    for (const n of plan.nodes) {
      if (n.data.nodeType !== 'machine') continue;
      if (n.data.installedBaseline) {
        const { installedBaseline: _ib, builtCount: _bc, plannedCount: _pc, ...rest } = n.data;
        savedPatches[n.id] = rest;
      }
      const req = savedBalance.nodes[n.id]?.ceilMachineCount ?? 0;
      const b = n.data.builtCount ?? 0;
      savedCounts[n.id] = n.data.plannedCount != null ? Math.max(b, n.data.plannedCount) : b + Math.max(0, req - b);
    }
    supportedCandidates.push(
      makeCandidate(
        'saved_plan',
        'full_balance',
        '已选扩建方案',
        null,
        '整线扩建',
        plan.expansionMeta?.selectedCandidateLabel || '当前已保存扩建方案',
        '按另存的扩建方案配置与新增台数执行',
        savedPatches,
        savedCounts,
      ),
    );
  }

  supportedCandidates.push(
    makeCandidate(
      'full_balance',
      'full_balance',
      '整线配平加机',
      null,
      '整线配平',
      '按目标配平补齐全部缺口机器（保留原机配置）',
      '无需改动现有设备电压/并行/线圈，仅新建缺口机器及配套仓室',
      {},
    ),
  );

  // Focused step P1 candidates: Add Machine, Upgrade Voltage/Power, Upgrade Parallel, Upgrade Coil
  if (focusNodeId) {
    const focusInst = installedById.get(focusNodeId);
    if (focusInst && focusInst.data.nodeType === 'machine') {
      const cfg = focusInst.data;
      const r = resolveInputs(dataset.recipesById.get(cfg.recipeId), cfg);
      const rawM = dataset.machinesById.get(cfg.machineId);
      const m = rawM ? machineRules(rawM) : undefined;
      const curPhys = r && m ? computeMachinePhysics(r, m, cfg) : null;
      const maxTier = plan.maxTier ?? 14;
      const built = cfg.builtCount;

      // (a) Add machine on focused step
      if (cfg.pinnedCount != null) {
        unsupportedCandidates.push(
          makeUnsupported(
            `add_machine:${focusNodeId}:locked`,
            'add_machine',
            '加机器',
            focusNodeId,
            focusStepName,
            `${focusStepName} +1 台`,
            `该工序已设置满载锁定 ×${formatNumber(cfg.pinnedCount)} 台，需由玩家先解锁后才能增加台数`,
          ),
        );
      } else if (built == null) {
        unsupportedCandidates.push(
          makeUnsupported(
            `add_machine:${focusNodeId}:unknown`,
            'add_machine',
            '加机器',
            focusNodeId,
            focusStepName,
            `${focusStepName} +1 台`,
            '该工序尚未填写已建台数（空值未知），请先填入已建台数后再试算单步加机',
          ),
        );
      } else {
        const countsPlus1: Record<string, number> = {};
        for (const mn of installedNodes) {
          if (mn.data.nodeType === 'machine' && mn.data.builtCount != null) {
            countsPlus1[mn.id] = mn.data.builtCount + (mn.id === focusNodeId ? 1 : 0);
          }
        }
        supportedCandidates.push(
          makeCandidate(
            `step_add:${focusNodeId}:1`,
            'add_machine',
            '加机器',
            focusNodeId,
            focusStepName,
            `${focusStepName} 单步 +1 台（${formatNumber(built)} → ${formatNumber(built + 1)} 台）`,
            `新增 1 台 ${m?.n ?? cfg.machineId} 及其配套仓室/线圈，其余工序保持当前已建台数`,
            {},
            countsPlus1,
          ),
        );
      }

      // (b) Upgrade voltage / power supply on focused step
      if (!m || !r || !curPhys?.valid) {
        unsupportedCandidates.push(
          makeUnsupported(
            `upgrade_voltage:${focusNodeId}:invalid`,
            'upgrade_voltage',
            '升压/扩容供电',
            focusNodeId,
            focusStepName,
            `${focusStepName} 升压`,
            curPhys?.error || '当前设备配方或物理参数无效',
          ),
        );
      } else if (fixedTier(m)) {
        unsupportedCandidates.push(
          makeUnsupported(
            `upgrade_voltage:${focusNodeId}:fixed`,
            'upgrade_voltage',
            '升压/扩容供电',
            focusNodeId,
            focusStepName,
            `${focusStepName} 升压`,
            `单方块或固定等级机型（固定 ${getTierName(m.tier)}），不支持原位升压，需更换高阶机型或加机器`,
          ),
        );
      } else if (built === 0) {
        unsupportedCandidates.push(
          makeUnsupported(
            `upgrade_voltage:${focusNodeId}:zero`,
            'upgrade_voltage',
            '升压/扩容供电',
            focusNodeId,
            focusStepName,
            `${focusStepName} 升压`,
            '该工序当前已建 0 台（未建），无已装设备可原位升压，请先建造设备',
          ),
        );
      } else {
        const voltOpts = buildUpgradedVoltageConfigs(cfg, m, r, dataset, maxTier);
        if (voltOpts.length === 0) {
          const reason =
            cfg.voltageTier >= 14
              ? '已达最高电压等级 MAX 且当前供电已跑满单机耗时/并行上限'
              : cfg.voltageTier >= maxTier
                ? `已达本方案科技上限 ${getTierName(maxTier)}（调高方案科技上限后可继续升压）`
                : '当前单机已达 1 tick 最短耗时且无亚刻并行或受并行仓限制，单纯升压无法提高产率';
          unsupportedCandidates.push(
            makeUnsupported(
              `upgrade_voltage:${focusNodeId}:maxed`,
              'upgrade_voltage',
              '升压/扩容供电',
              focusNodeId,
              focusStepName,
              `${focusStepName} 升压`,
              reason,
            ),
          );
        } else {
          voltOpts.forEach((vo, idx) => {
            const cand = makeCandidate(
              `upgrade_voltage:${focusNodeId}:${idx}`,
              'upgrade_voltage',
              '升压/扩容供电',
              focusNodeId,
              focusStepName,
              `${focusStepName} ${vo.label}`,
              vo.condition,
              { [focusNodeId!]: vo.patch },
            );
            // Skip higher-tier voltage candidate if a lower-tier voltage candidate already achieved the exact same whole-line output and target status
            const redundant = supportedCandidates.some(
              (prev) =>
                prev.kind === 'upgrade_voltage' &&
                prev.nodeId === focusNodeId &&
                prev.meetsAllTargets === cand.meetsAllTargets &&
                Math.abs(prev.afterMaxRate - cand.afterMaxRate) <= 1e-4 &&
                prev.operatingEUt <= cand.operatingEUt + 1,
            );
            if (!redundant) supportedCandidates.push(cand);
          });
        }
      }

      // (c) Upgrade single-machine parallel hatch on focused step
      if (!m || !r || !curPhys?.valid) {
        unsupportedCandidates.push(
          makeUnsupported(
            `upgrade_parallel:${focusNodeId}:invalid`,
            'upgrade_parallel',
            '提高单机并行',
            focusNodeId,
            focusStepName,
            `${focusStepName} 提高单机并行`,
            '当前设备配置无效',
          ),
        );
      } else if (!m.multi || !m.supportsParallelHatch) {
        unsupportedCandidates.push(
          makeUnsupported(
            `upgrade_parallel:${focusNodeId}:unsupported`,
            'upgrade_parallel',
            '提高单机并行',
            focusNodeId,
            focusStepName,
            `${focusStepName} 提高单机并行`,
            '该机型不支持外接并行控制仓（并行度由机型/线圈/配方固定）',
          ),
        );
      } else if (built === 0) {
        unsupportedCandidates.push(
          makeUnsupported(
            `upgrade_parallel:${focusNodeId}:zero`,
            'upgrade_parallel',
            '提高单机并行',
            focusNodeId,
            focusStepName,
            `${focusStepName} 提高单机并行`,
            '该工序当前已建 0 台（未建），无已装设备可升级并行仓',
          ),
        );
      } else {
        const maxAllowedPar = maxParallel(maxTier);
        const nextPresets = PARALLEL_PRESETS.filter(
          (p) => p > cfg.parallelLimit && p <= maxAllowedPar,
        );
        if (nextPresets.length === 0) {
          unsupportedCandidates.push(
            makeUnsupported(
              `upgrade_parallel:${focusNodeId}:maxed`,
              'upgrade_parallel',
              '提高单机并行',
              focusNodeId,
              focusStepName,
              `${focusStepName} 提高单机并行`,
              `单机并行上限已达当前科技上限允许的最大值（${cfg.parallelLimit}）`,
            ),
          );
        } else {
          let addedParCand = 0;
          let lastParReason = '';
          for (const nextPar of nextPresets) {
            const testPhys = computeMachinePhysics(r, m, { ...cfg, parallelLimit: nextPar });
            if (testPhys.valid && testPhys.craftsPerSec > curPhys.craftsPerSec * (1 + EPS)) {
              const phId = parallelHatch(nextPar);
              const phName = phId ? dataset.getResourceName('item', phId) : `并行 ${nextPar}`;
              supportedCandidates.push(
                makeCandidate(
                  `upgrade_parallel:${focusNodeId}:${nextPar}`,
                  'upgrade_parallel',
                  '提高单机并行',
                  focusNodeId,
                  focusStepName,
                  `${focusStepName} 并行上限 ${cfg.parallelLimit} → ${nextPar}（${phName}）`,
                  `需为已建设备更换为 ${phName}，并确保输入/输出仓单批容量足以容纳 ${testPhys.totalParallel} 并行吞吐`,
                  { [focusNodeId!]: { parallelLimit: nextPar } },
                ),
              );
              addedParCand++;
              if (addedParCand >= 2) break;
            } else {
              if ((cfg.availableCrafts ?? 0) > 0 && cfg.availableCrafts! <= cfg.parallelLimit) {
                lastParReason = `受「每批可用配方套数」（${cfg.availableCrafts} 套）限制，需先放宽每批套数限制`;
              } else {
                lastParReason = `当前供电预算（${getTierName(cfg.voltageTier)} ${formatAmpsBadge(cfg.amps)}）仅够驱动 ${curPhys.hatchParallel} 路并行（未跑满现有上限 ${cfg.parallelLimit}），单换更大并行仓不提速，需先升压或扩容供电`;
              }
            }
          }
          if (addedParCand === 0) {
            unsupportedCandidates.push(
              makeUnsupported(
                `upgrade_parallel:${focusNodeId}:power_capped`,
                'upgrade_parallel',
                '提高单机并行',
                focusNodeId,
                focusStepName,
                `${focusStepName} 提高单机并行`,
                lastParReason || '提高并行仓上限未带来单机产率提升',
              ),
            );
          }
        }
      }

      // (d) Upgrade heating coil on focused step
      if (!m || !r || !curPhys?.valid) {
        unsupportedCandidates.push(
          makeUnsupported(
            `upgrade_coil:${focusNodeId}:invalid`,
            'upgrade_coil',
            '换线圈',
            focusNodeId,
            focusStepName,
            `${focusStepName} 换线圈`,
            '当前设备配置无效',
          ),
        );
      } else if (!m.multi || !m.supportsCoil) {
        unsupportedCandidates.push(
          makeUnsupported(
            `upgrade_coil:${focusNodeId}:unsupported`,
            'upgrade_coil',
            '换线圈',
            focusNodeId,
            focusStepName,
            `${focusStepName} 换线圈`,
            '该机型无加热线圈结构，不支持通过更换线圈提速或节能',
          ),
        );
      } else if (built === 0) {
        unsupportedCandidates.push(
          makeUnsupported(
            `upgrade_coil:${focusNodeId}:zero`,
            'upgrade_coil',
            '换线圈',
            focusNodeId,
            focusStepName,
            `${focusStepName} 换线圈`,
            '该工序当前已建 0 台（未建），无已装设备可更换线圈',
          ),
        );
      } else if (
        m.id === 'gtceu:dimensionally_transcendent_plasma_forge' &&
        r.t === 'gtceu:stellar_forge'
      ) {
        unsupportedCandidates.push(
          makeUnsupported(
            `upgrade_coil:${focusNodeId}:uruium_only`,
            'upgrade_coil',
            '换线圈',
            focusNodeId,
            focusStepName,
            `${focusStepName} 换线圈`,
            '超维度等离子锻炉运行恒星热能熔炼配方时固定要求超级热容线圈 (273K)',
          ),
        );
      } else {
        const coilBlocks = cfg.coilCount && cfg.coilCount > 0 ? cfg.coilCount : defaultCoilCount(m);
        const seenPerf = new Set<string>();
        const fasterCoils: Array<{ coil: (typeof GTL_COILS)[number]; speed: number; eut: number }> = [];
        const greenerCoils: Array<{ coil: (typeof GTL_COILS)[number]; speed: number; eut: number }> = [];

        for (const c of GTL_COILS) {
          if (c.index === cfg.coilIndex) continue;
          const ph = computeMachinePhysics(r, m, { ...cfg, coilIndex: c.index });
          if (!ph.valid) continue;
          const perfKey = `${ph.craftsPerSec.toPrecision(8)}|${ph.actualEUt}`;
          if (seenPerf.has(perfKey)) continue;
          seenPerf.add(perfKey);
          if (ph.craftsPerSec > curPhys.craftsPerSec * (1 + EPS)) {
            fasterCoils.push({ coil: c, speed: ph.craftsPerSec, eut: ph.actualEUt });
          } else if (
            ph.craftsPerSec >= curPhys.craftsPerSec * (1 - EPS) &&
            ph.actualEUt < curPhys.actualEUt * (1 - EPS)
          ) {
            greenerCoils.push({ coil: c, speed: ph.craftsPerSec, eut: ph.actualEUt });
          }
        }

        const pickedCoils: (typeof GTL_COILS)[number][] = [];
        if (fasterCoils.length > 0) {
          pickedCoils.push(fasterCoils[0].coil);
          if (fasterCoils.length > 1) pickedCoils.push(fasterCoils[fasterCoils.length - 1].coil);
        }
        if (greenerCoils.length > 0) {
          greenerCoils.sort((a, b) => a.eut - b.eut);
          if (!pickedCoils.some((x) => x.index === greenerCoils[0].coil.index)) {
            pickedCoils.push(greenerCoils[0].coil);
          }
        }

        if (pickedCoils.length === 0) {
          const curCoilName = GTL_COILS[cfg.coilIndex]?.name ?? '当前线圈';
          unsupportedCandidates.push(
            makeUnsupported(
              `upgrade_coil:${focusNodeId}:maxed`,
              'upgrade_coil',
              '换线圈',
              focusNodeId,
              focusStepName,
              `${focusStepName} 换线圈`,
              `当前「${curCoilName}」已达该机型/配方的最高有效线圈提速与节能档位，换其他线圈无额外收益`,
            ),
          );
        } else {
          for (const c of pickedCoils) {
            supportedCandidates.push(
              makeCandidate(
                `upgrade_coil:${focusNodeId}:${c.index}`,
                'upgrade_coil',
                '换线圈',
                focusNodeId,
                focusStepName,
                `${focusStepName} 换为 ${c.name} (${c.temperature}K)`,
                `需将已建设备线圈替换为 ${c.name}（单机 ×${coilBlocks} 块）`,
                { [focusNodeId!]: { coilIndex: c.index, coilCount: coilBlocks } },
              ),
            );
          }
        }
      }
    }
  }

  // For any single-step equipment upgrade that yields positive gain but leaves other steps short of target,
  // also offer a target-meeting paired candidate (upgrade this step + balance remaining steps) if it saves machines vs full_balance.
  const fullBalCand = supportedCandidates.find((c) => c.id === 'full_balance');
  if (fullBalCand && unknownBuiltNodeIds.length === 0) {
    const pureUpgrades = supportedCandidates.filter(
      (c) =>
        (c.kind === 'upgrade_voltage' || c.kind === 'upgrade_parallel' || c.kind === 'upgrade_coil') &&
        c.netGainPerSec > 1e-6 &&
        !c.meetsAllTargets &&
        c.nodeConfigPatches,
    );
    for (const up of pureUpgrades.slice(0, 2)) {
      const patches = up.nodeConfigPatches!;
      const bSolve = balances.get(patches)!; // already solved by makeCandidate
      const hybridCounts: Record<string, number> = {};
      let hybridAdded = 0;
      for (const n of installedNodes) {
        if (n.data.nodeType !== 'machine') continue;
        const b = n.data.builtCount ?? 0;
        const req = bSolve.nodes[n.id]?.ceilMachineCount ?? 0;
        const exp = n.id === up.nodeId ? Math.max(b, req) : b + Math.max(0, req - b);
        hybridCounts[n.id] = exp;
        hybridAdded += Math.max(0, exp - b);
      }
      if (hybridAdded < fullBalCand.addedMachinesCount) {
        const hybrid = makeCandidate(
          `${up.id}:with_balance`,
          up.kind,
          `${up.kindLabel}+补齐`,
          up.nodeId,
          up.stepName,
          `${up.title} + 其余缺口配平（少建 ${fullBalCand.addedMachinesCount - hybridAdded} 台）`,
          `${up.requiredCondition}，并按配平补齐其余缺口机器（共新增 +${hybridAdded} 台）`,
          patches,
          hybridCounts,
        );
        if (hybrid.meetsAllTargets) {
          supportedCandidates.push(hybrid);
        }
      }
    }
  }

  // 7. Determine active selected candidate (defaulting to 'saved_plan' if persisted, else 'full_balance')
  const defaultCandId = supportedCandidates.some((c) => c.id === 'saved_plan')
    ? 'saved_plan'
    : 'full_balance';
  const requestedCandId =
    (isPreview ? draft!.selectedCandidateId : plan.expansionMeta?.selectedCandidateId) ??
    defaultCandId;
  const activeCand =
    supportedCandidates.find((c) => c.id === requestedCandId) ??
    supportedCandidates.find((c) => c.id === defaultCandId) ??
    supportedCandidates[0];

  // 8. Full post-expansion evaluation & per-node rows under activeCand
  const activePatches = activeCand?.nodeConfigPatches ?? {};
  const postNodesForBalance: SavedPlan['nodes'] = installedNodes.map((n) => {
    if (n.data.nodeType !== 'machine') return n;
    const p = activePatches[n.id];
    return p ? { ...n, data: { ...n.data, ...p } } : n;
  });

  const postBalanceSolve = balanceFor(activePatches, postNodesForBalance);
  const postById = new Map(postNodesForBalance.map(n => [n.id, n]));
  const postNodesWithBuiltCaps: SavedPlan['nodes'] = postNodesForBalance.map((n) => {
    if (n.data.nodeType !== 'machine') return n;
    const inst = installedById.get(n.id)!.data as MachineNodeConfig;
    const built = inst.builtCount;
    const req = postBalanceSolve.nodes[n.id]?.ceilMachineCount ?? 0;
    const explicitExp = activeCand?.nodeExpandedCounts?.[n.id];
    const expCount =
      explicitExp != null ? explicitExp : built != null ? built + Math.max(0, req - built) : req;
    return {
      ...n,
      data: {
        ...n.data,
        // Keep null if built is unknown AND candidate wasn't explicitly pinned, wait:
        // For post-expansion ceiling verification ("扩产后上限"), if unknown built is assumed upgraded to at least req (built>=0 -> max(built, req) >= req), expCount = req is the lower bound of post-expansion machines!
        builtCount: expCount,
      },
    };
  });

  const postEval = evaluateTargetsUnderBuiltCaps(
    { ...installedPlanForTargetBalance, nodes: postNodesWithBuiltCaps, solveMode: 'capacity' },
    outputTargetsMap,
    ctx,
  );
  const postCapSolve = postEval.capSolve;

  // Steady-state target run on expanded equipment (bounded by expanded counts)
  const postTargetRunSolve = solveProductionPlan(
    { ...installedPlanForTargetBalance, nodes: postNodesWithBuiltCaps, solveMode: 'balance' },
    ctx,
    { respectBuiltCaps: true },
  );

  // Target checks summary
  const targetChecks: ExpansionTargetCheck[] = [];
  if (outputTargetsMap.size > 0) {
    for (const [k, tRate] of outputTargetsMap) {
      const { kind, id } = parseResourceKey(k);
      targetChecks.push({
        key: k,
        resourceKind: kind,
        resourceId: id,
        name: dataset.getResourceName(kind, id),
        targetRate: tRate,
        currentMaxRate: currentEval.maxByTarget.get(k) ?? 0,
        currentDeficit: currentEval.deficitByTarget.get(k) ?? tRate,
        currentMet: currentEval.metByTarget.get(k) ?? false,
        postMaxRate: postEval.maxByTarget.get(k) ?? 0,
        postDeficit: postEval.deficitByTarget.get(k) ?? tRate,
        postMet: postEval.metByTarget.get(k) ?? false,
      });
    }
  } else {
    for (const po of postCapSolve.capacity?.primaryOutputs ?? []) {
      const curPo = currentCapSolve.capacity?.primaryOutputs.find((x) => x.key === po.key);
      targetChecks.push({
        key: po.key,
        resourceKind: po.resourceKind,
        resourceId: po.resourceId,
        name: dataset.getResourceName(po.resourceKind, po.resourceId),
        targetRate: 0,
        currentMaxRate: curPo?.ratePerSec ?? 0,
        currentDeficit: 0,
        currentMet: currentEval.verified,
        postMaxRate: po.ratePerSec,
        postDeficit: 0,
        postMet: postEval.verified,
      });
    }
  }

  // Build BOM for active selected candidate
  const activeBomSteps: StepBomInput[] = [];
  let totalBuiltKnown = 0;
  let totalRequired = 0;
  let totalAdded = 0;
  let totalExpanded = 0;
  let estimatedAddedMin = 0;
  let estimatedAddedMax = 0;
  const unknownActiveNodeIds: string[] = [];
  let hasInvalidRequiredMachine = false;

  for (const origN of machineNodes) {
    const inst = installedById.get(origN.id)!.data as MachineNodeConfig;
    const postCfg = postById.get(origN.id)!.data as MachineNodeConfig;
    const postBalNode = postBalanceSolve.nodes[origN.id];
    const reqCeil = postBalNode?.ceilMachineCount ?? 0;
    const built = inst.builtCount;

    if (postBalNode && !postBalNode.physics.valid && (reqCeil > 0 || (built ?? 0) > 0)) {
      hasInvalidRequiredMachine = true;
    }

    const explicitExp = activeCand?.nodeExpandedCounts?.[origN.id];
    let added = 0;
    let expanded = 0;
    if (built != null) {
      totalBuiltKnown += built;
      if (explicitExp != null) {
        expanded = Math.max(built, explicitExp);
        added = Math.max(0, expanded - built);
      } else {
        added = Math.max(0, reqCeil - built);
        expanded = built + added;
      }
      estimatedAddedMin += added;
      estimatedAddedMax += added;
    } else {
      if (reqCeil > 0) unknownActiveNodeIds.push(origN.id);
      added = reqCeil; // Upper-bound estimate for previewing parts
      expanded = reqCeil;
      estimatedAddedMin += 0;
      estimatedAddedMax += reqCeil;
    }
    totalRequired += reqCeil;
    totalAdded += built != null ? added : 0;
    totalExpanded += expanded;

    activeBomSteps.push({
      nodeId: origN.id,
      stepName: stepNamesById.get(origN.id) ?? origN.id,
      recipeId: postCfg.recipeId,
      oldCount: built ?? 0,
      newCount: expanded,
      oldCfg: inst,
      newCfg: postCfg,
    });
  }

  const activeBom = computeBomDiffAndFull(activeBomSteps, dataset, confirmReuseRemoved);

  // Per-node rows & 3 operating-condition utilization explanations
  const curBnSummary =
    (currentCapSolve.capacity?.bottlenecks ?? []).map((b) => b.label).join('、') || '下游或供料约束';
  const postBnSummary =
    (postCapSolve.capacity?.bottlenecks ?? []).map((b) => b.label).join('、') || '下游或供料约束';

  const nodeRows: Record<string, Omit<ExpansionNodeRow, 'activeUtil'>> = {};
  machineNodes.forEach((origN, idx) => {
    const inst = installedById.get(origN.id)!.data as MachineNodeConfig;
    const postCfg = postById.get(origN.id)!.data as MachineNodeConfig;
    const m = dataset.machinesById.get(postCfg.machineId);
    const stepName = stepNamesById.get(origN.id) ?? origN.id;

    const postBalNode = postBalanceSolve.nodes[origN.id];
    const curCapNode = currentCapSolve.nodes[origN.id];
    const postCapNode = postCapSolve.nodes[origN.id];
    const targetRunNode = postTargetRunSolve.nodes[origN.id];

    const ph = postBalNode?.physics;
    const validPhysics = !!ph?.valid;
    const reqExact = postBalNode?.machineCount ?? 0;
    const reqCeil = postBalNode?.ceilMachineCount ?? 0;
    const built = inst.builtCount ?? null;
    const builtKnown = built != null;

    const explicitExp = activeCand?.nodeExpandedCounts?.[origN.id];
    const expandedCount =
      built != null
        ? explicitExp != null
          ? Math.max(built, explicitExp)
          : built + Math.max(0, reqCeil - built)
        : reqCeil;
    const addedCount = built != null ? Math.max(0, expandedCount - built) : 0;
    const surplusCount = built != null ? Math.max(0, built - reqCeil) : 0;
    const minAddedCount = built != null ? addedCount : 0;
    const maxAddedCount = built != null ? addedCount : reqCeil;

    const upgraded = isConfigHardwareChanged(inst, postCfg);
    const upgradeSummary = upgraded ? describeHardwareUpgrade(inst, postCfg) : undefined;

    // Badge & delta text
    let badgeText: string;
    let deltaText: string;
    if (!validPhysics) {
      badgeText = '配置无效';
      deltaText = `配置无效（${ph?.error || '请检查供电/线圈'}）`;
    } else if (!builtKnown) {
      badgeText = `?→${formatNumber(reqCeil)}台`;
      deltaText = `已建未填 → 所需 ${formatNumber(reqCeil)} 台（估算新增 0~${formatNumber(reqCeil)} 台）`;
    } else if (addedCount > 0) {
      badgeText = `${formatNumber(built)}→${formatNumber(expandedCount)}台(+${formatNumber(addedCount)})`;
      deltaText = `${formatNumber(built)} → ${formatNumber(expandedCount)} 台（+${formatNumber(addedCount)}${built === 0 ? ' · 原未建' : ''}）`;
    } else if (upgraded) {
      badgeText = `升 ${formatNumber(built)}台`;
      deltaText = `${formatNumber(built)} → ${formatNumber(expandedCount)} 台（+0 · 原位升级：${upgradeSummary}）`;
    } else if (surplusCount > 0) {
      badgeText = `${formatNumber(built)}→${formatNumber(reqCeil)}台(余${formatNumber(surplusCount)})`;
      deltaText = `已建 ${formatNumber(built)} 台 / 所需 ${formatNumber(reqCeil)} 台（+0 · 保留富余 ${formatNumber(surplusCount)} 台）`;
    } else if (postCfg.pinnedCount != null) {
      badgeText = `锁×${formatNumber(postCfg.pinnedCount)}台`;
      deltaText = `${formatNumber(built)} → ${formatNumber(expandedCount)} 台（+0 · 满载锁定）`;
    } else {
      badgeText = `${formatNumber(built)}→${formatNumber(expandedCount)}台`;
      deltaText = `${formatNumber(built)} → ${formatNumber(expandedCount)} 台（+0）`;
    }

    // (1) Current-equipment Max Capacity utilization
    let currentCapUtil: NodeUtilizationDetail;
    if (!validPhysics) {
      currentCapUtil = {
        condition: 'current_cap',
        conditionLabel: '现有设备最大产能试算',
        hasPercent: false,
        utilization: 0,
        activeMachines: 0,
        availableMachines: built,
        idleMachines: 0,
        isBottleneck: false,
        statusText: '配置无效',
        reason: ph?.error || '设备供电或参数无效',
      };
    } else if (!builtKnown) {
      currentCapUtil = {
        condition: 'current_cap',
        conditionLabel: '现有设备最大产能试算',
        hasPercent: false,
        utilization: 0,
        activeMachines: curCapNode?.machineCount ?? 0,
        availableMachines: null,
        idleMachines: 0,
        isBottleneck: false,
        statusText: '未填已建台数（未知）',
        reason: `尚未填写已建台数，按目标估算约需 ${formatNumber(reqCeil)} 台`,
      };
    } else if (built === 0) {
      const isBn = !!curCapNode?.isBottleneck || reqCeil > 0;
      currentCapUtil = {
        condition: 'current_cap',
        conditionLabel: '现有设备最大产能试算',
        hasPercent: false,
        utilization: 0,
        activeMachines: 0,
        availableMachines: 0,
        idleMachines: 0,
        isBottleneck: isBn,
        statusText: isBn ? '未建（0 台 · 限制产出）' : '未建（0 台 · 当前无需运行）',
        reason: isBn ? '当前工序已建 0 台，阻断该工艺路径产出' : '当前目标无需此工序参与',
      };
    } else {
      const act = curCapNode?.machineCount ?? 0;
      const util = Math.min(1, act / built);
      const idle = Math.max(0, built - act);
      const isBn = !!curCapNode?.isBottleneck;
      const pctStr = `${Math.round(util * 1000) / 10}%`;
      currentCapUtil = {
        condition: 'current_cap',
        conditionLabel: '现有设备最大产能试算',
        hasPercent: true,
        utilization: util,
        activeMachines: act,
        availableMachines: built,
        idleMachines: idle,
        isBottleneck: isBn,
        statusText: isBn
          ? `满载 ${pctStr}（${formatNumber(act)}/${formatNumber(built)} 台）[瓶颈]`
          : `负载 ${pctStr}（运行 ${formatNumber(act)}/${formatNumber(built)} 台 · 闲置 ${formatNumber(idle)} 台）`,
        reason: isBn
          ? `已建 ${formatNumber(built)} 台全部满载，直接限制当前整线最高产能`
          : postCfg.pinnedCount != null
            ? `受满载锁定 ×${formatNumber(postCfg.pinnedCount)} 台等式约束`
            : act <= EPS
              ? '当前无下游流量或受零产能瓶颈阻断'
              : `受限制约束（${curBnSummary}）封顶，剩余 ${formatNumber(idle)} 台闲置余量`,
      };
    }

    // (2) Target-rate steady-state operating utilization (after expansion)
    let targetRunUtil: NodeUtilizationDetail;
    if (!validPhysics) {
      targetRunUtil = {
        condition: 'target',
        conditionLabel: '扩产后按目标产量运行',
        hasPercent: false,
        utilization: 0,
        activeMachines: 0,
        availableMachines: expandedCount,
        idleMachines: 0,
        isBottleneck: false,
        statusText: '配置无效',
        reason: ph?.error || '设备供电或参数无效',
      };
    } else if (expandedCount === 0) {
      targetRunUtil = {
        condition: 'target',
        conditionLabel: '扩产后按目标产量运行',
        hasPercent: false,
        utilization: 0,
        activeMachines: 0,
        availableMachines: 0,
        idleMachines: 0,
        isBottleneck: reqCeil > 0,
        statusText: reqCeil > 0 ? '未建（0 台 · 未补齐）' : '未建（0 台 · 无需运行）',
        reason: reqCeil > 0 ? '候选方案尚未为该工序配置机器' : '当前目标无需此工序运行',
      };
    } else {
      const act = targetRunNode?.machineCount ?? reqExact;
      const util = Math.min(1, act / expandedCount);
      const idle = Math.max(0, expandedCount - act);
      const pctStr = `${Math.round(util * 1000) / 10}%`;
      const unknownTag = !builtKnown ? ' [按补齐估算]' : '';
      targetRunUtil = {
        condition: 'target',
        conditionLabel: '扩产后按目标产量运行',
        hasPercent: true,
        utilization: util,
        activeMachines: act,
        availableMachines: expandedCount,
        idleMachines: idle,
        isBottleneck: !postEval.allMet && util >= 0.9999,
        statusText: `目标负载 ${pctStr}（运行 ${formatNumber(act)}/${formatNumber(expandedCount)} 台 · 余量 ${formatNumber(idle)} 台）${unknownTag}`,
        reason: !builtKnown
          ? `已建台数未填，按扩产后 ${formatNumber(expandedCount)} 台稳态运行估算`
          : surplusCount > 0
            ? `保留原有富余 ${formatNumber(surplusCount)} 台，按目标运行闲置 ${formatNumber(idle)} 台`
            : !postEval.allMet && util >= 0.9999
              ? `该候选下本工序满载仍未达目标（理论需 ${formatNumber(reqExact)} 台）`
              : `满足目标稳态运行，取整闲置余量 ${formatNumber(idle)} 台`,
      };
    }

    // (3) Post-expansion Max Capacity utilization
    let postCapUtil: NodeUtilizationDetail;
    if (!validPhysics) {
      postCapUtil = {
        condition: 'post_cap',
        conditionLabel: '扩产后最大产能试算',
        hasPercent: false,
        utilization: 0,
        activeMachines: 0,
        availableMachines: expandedCount,
        idleMachines: 0,
        isBottleneck: false,
        statusText: '配置无效',
        reason: ph?.error || '设备供电或参数无效',
      };
    } else if (expandedCount === 0) {
      postCapUtil = {
        condition: 'post_cap',
        conditionLabel: '扩产后最大产能试算',
        hasPercent: false,
        utilization: 0,
        activeMachines: 0,
        availableMachines: 0,
        idleMachines: 0,
        isBottleneck: !!postCapNode?.isBottleneck,
        statusText: postCapNode?.isBottleneck ? '未建（0 台 · 瓶颈）' : '未建（0 台）',
        reason: postCapNode?.isBottleneck ? '未建工序限制整线最大产能为 0' : '未参与当前产出路径',
      };
    } else {
      const act = postCapNode?.machineCount ?? 0;
      const util = Math.min(1, act / expandedCount);
      const idle = Math.max(0, expandedCount - act);
      const isBn = !!postCapNode?.isBottleneck;
      const pctStr = `${Math.round(util * 1000) / 10}%`;
      postCapUtil = {
        condition: 'post_cap',
        conditionLabel: '扩产后最大产能试算',
        hasPercent: true,
        utilization: util,
        activeMachines: act,
        availableMachines: expandedCount,
        idleMachines: idle,
        isBottleneck: isBn,
        statusText: isBn
          ? `满载 ${pctStr}（${formatNumber(act)}/${formatNumber(expandedCount)} 台）[下一瓶颈]`
          : `最大试算 ${pctStr}（运行 ${formatNumber(act)}/${formatNumber(expandedCount)} 台 · 余量 ${formatNumber(idle)} 台）`,
        reason: isBn
          ? postEval.allMet
            ? '本次扩产达标后的下一处上限瓶颈（无需加入本次订单）'
            : '扩产后仍满载受限，需继续扩建才能达标'
          : `受下一处限制约束（${postBnSummary}）封顶，闲置余量 ${formatNumber(idle)} 台`,
      };
    }

    nodeRows[origN.id] = {
      nodeId: origN.id,
      stepIndex: idx,
      stepName,
      machineId: postCfg.machineId,
      machineName: m?.n ?? postCfg.machineId,
      recipeId: postCfg.recipeId,
      multi: !!m?.multi,
      builtKnown,
      builtCount: built,
      requiredExact: reqExact,
      requiredCount: reqCeil,
      addedCount,
      expandedCount,
      surplusCount,
      minAddedCount,
      maxAddedCount,
      pinnedCount: postCfg.pinnedCount ?? null,
      upgraded,
      upgradeSummary,
      singleParallel: ph?.totalParallel ?? 1,
      parallelLimit: postCfg.parallelLimit,
      voltageTier: postCfg.voltageTier,
      tierName: getTierName(postCfg.voltageTier),
      amps: postCfg.amps,
      actualDuration: ph?.actualDuration ?? 0,
      actualEUt: ph?.actualEUt ?? 0,
      coilName: m && machineRules(m).supportsCoil ? GTL_COILS[postCfg.coilIndex]?.name : undefined,
      validPhysics,
      physicsError: ph?.error,
      badgeText,
      deltaText,
      currentCapUtil,
      targetRunUtil,
      postCapUtil,
      missingHatchWarning: activeBom.missingWarnings[origN.id],
    };
  });

  const postVerified =
    postEval.verified &&
    !hasInvalidRequiredMachine &&
    postBalanceSolve.status !== 'infeasible' &&
    (lockConflicts.length === 0 || postEval.allMet);
  const allCurrentTargetsMet =
    unknownBuiltNodeIds.length === 0 && currentEval.verified && currentEval.allMet;
  const allPostTargetsMet = postVerified && postEval.allMet;

  const hasUnknownBuilt = unknownBuiltNodeIds.length > 0;
  let canConfirmOrder = true;
  let orderBlockReason: string | undefined;
  if (!postVerified) {
    canConfirmOrder = false;
    orderBlockReason =
      lockConflicts[0]?.reason ||
      '扩建后整线复算未通过（存在约束冲突或无效设备配置），无法直接生成确定订单';
  } else if (hasUnknownBuilt) {
    canConfirmOrder = false;
    orderBlockReason = `有 ${unknownBuiltNodeIds.length} 道工序未填写已建台数（空值表示未知，估算新增 ${estimatedAddedMin}~${estimatedAddedMax} 台）；请补填已建台数（未建请填 0）后再生成确定订单`;
  } else if (activeBom.incremental.orderItemTypes === 0) {
    canConfirmOrder = false;
    orderBlockReason = '本次扩产新增机器与补造部件均为 0，不生成空订单';
  }

  // Presentation changes never rerun the LP. Sort a fresh copy in generation
  // order so ties and recommendation flags are independent of prior clicks.
  return (operatingView, candidateFilter) => {
    const ranked = supportedCandidates.map(c => ({ ...c }));
    const nodes: ExpansionAnalysis['nodes'] = {};
    for (const [id, row] of Object.entries(nodeRows)) {
      const activeUtil = operatingView === 'current_cap' ? row.currentCapUtil
        : operatingView === 'post_cap' ? row.postCapUtil : row.targetRunUtil;
      nodes[id] = { ...row, activeUtil };
    }
    // Sort supported candidates according to candidateFilter and compute recommendationBasis
    const positiveOrMet = (c: ExpansionCandidate) =>
      c.meetsAllTargets || c.netGainPerSec > 1e-6 || (candidateFilter === 'low_power' && c.deltaOperatingEUt < -1);

    ranked.sort((a, b) => {
      const aUseful = positiveOrMet(a) ? 1 : 0;
      const bUseful = positiveOrMet(b) ? 1 : 0;
      if (bUseful !== aUseful) return bUseful - aUseful;

      if (candidateFilter === 'fewer_machines') {
        // Prioritize fewer new machines among target-meeting (or gain-producing) candidates
        if (a.meetsAllTargets !== b.meetsAllTargets) return a.meetsAllTargets ? -1 : 1;
        if (a.addedMachinesCount !== b.addedMachinesCount) {
          return a.addedMachinesCount - b.addedMachinesCount;
        }
        if (Math.abs(b.netGainPerSec - a.netGainPerSec) > 1e-6) {
          return b.netGainPerSec - a.netGainPerSec;
        }
        return a.operatingEUt - b.operatingEUt;
      }

      if (candidateFilter === 'low_power') {
        if (a.meetsAllTargets !== b.meetsAllTargets) return a.meetsAllTargets ? -1 : 1;
        if (Math.abs(a.operatingEUt - b.operatingEUt) > 1) {
          return a.operatingEUt - b.operatingEUt;
        }
        if (Math.abs(a.peakEUt - b.peakEUt) > 1) {
          return a.peakEUt - b.peakEUt;
        }
        return a.addedMachinesCount - b.addedMachinesCount;
      }

      // Default 'balanced': meetsAllTargets first, then preserves existing installed configs (no retrofit teardown) before highest gain
      if (a.meetsAllTargets !== b.meetsAllTargets) return a.meetsAllTargets ? -1 : 1;
      const aNoRetrofit = a.kind === 'full_balance' || a.kind === 'add_machine' ? 1 : 0;
      const bNoRetrofit = b.kind === 'full_balance' || b.kind === 'add_machine' ? 1 : 0;
      if (a.meetsAllTargets && aNoRetrofit !== bNoRetrofit) return bNoRetrofit - aNoRetrofit;
      if (Math.abs(b.netGainPerSec - a.netGainPerSec) > 1e-6) {
        return b.netGainPerSec - a.netGainPerSec;
      }
      if (a.addedMachinesCount !== b.addedMachinesCount) {
        return a.addedMachinesCount - b.addedMachinesCount;
      }
      return a.operatingEUt - b.operatingEUt;
    });

    let recommendationBasis = '候选比较限定在当前配方路线内（不自动改换工艺路线）。';
    const topCand = ranked[0];
    if (blockedByExternalSupply && externalShortfalls.length > 0) {
      const sf = externalShortfalls[0];
      recommendationBasis = `受外供原料上限限制：缺少「${sf.name}」（当前上限 ${formatNumber(sf.currentCap)}，达标需 ${formatNumber(sf.requiredRate)}，还差 ${formatNumber(sf.shortfall)}），请先放宽外供上限，避免盲目新增无效设备。`;
    } else if (topCand && positiveOrMet(topCand)) {
      topCand.recommended = true;
      if (candidateFilter === 'fewer_machines') {
        topCand.recommendationTag = '少建机器推荐';
        recommendationBasis = `推荐依据 [少建机器优先]：「${topCand.title}」新增主机 +${topCand.addedMachinesCount} 台${topCand.meetsAllTargets ? '即可达标' : `（净增 +${formatNumber(topCand.netGainPerSec)}）`}，最大限度节省场地与多方块外壳。`;
      } else if (candidateFilter === 'low_power') {
        topCand.recommendationTag = '低功耗推荐';
        recommendationBasis = `推荐依据 [低功耗优先]：「${topCand.title}」在有效扩产方案中运行功耗最低（运行 ${formatNumber(topCand.operatingEUt)} EU/t，峰值 ${formatNumber(topCand.peakEUt)} EU/t）。`;
      } else {
        topCand.recommendationTag = '综合推荐';
        const seqHint =
          recommendedSequence.length > 1
            ? `；按增产顺序建议先改「${recommendedSequence[0].stepNames.join('+')}」（+${formatNumber(recommendedSequence[0].gainPerSec)}），再改「${recommendedSequence[1].stepNames.join('+')}」`
            : '';
        recommendationBasis = `推荐依据 [综合达标优先]：「${topCand.title}」${topCand.meetsAllTargets ? '整线复算已达标' : `单步净增 +${formatNumber(topCand.netGainPerSec)}`}（新增 +${topCand.addedMachinesCount} 台）${seqHint}。`;
      }
    }

    const allCandidates = [...ranked, ...unsupportedCandidates];

    const operatingConditionLabel =
      operatingView === 'current_cap'
        ? '工况：现有设备最大产能试算'
        : operatingView === 'post_cap'
          ? '工况：扩产后最大产能试算'
          : '工况：扩产后按目标产量稳态运行';
    const operatingConditionDetail =
      operatingView === 'current_cap'
        ? '按当前已建台数放开求解整线理论上限，满载 100% 的工序即为当前瓶颈'
        : operatingView === 'post_cap'
          ? '按扩建后台数求解整线新上限，标出达标后的下一处瓶颈（不自动加入本次订单）'
          : '按设定目标净产量稳态运行，展示每道工序实际负载与向上取整/富余闲置余量';

    const postOpSolve = allPostTargetsMet ? postTargetRunSolve : postCapSolve;
    const previewSolvedNodes =
      operatingView === 'current_cap'
        ? currentCapSolve.nodes
        : operatingView === 'post_cap'
          ? postCapSolve.nodes
          : postTargetRunSolve.nodes;

    return {
      active: true,
      isPreview,
      pendingBuild,
      operatingView,
      operatingConditionLabel,
      operatingConditionDetail,
      hasAnyBuilt: machineNodes.length > unknownBuiltNodeIds.length,
      hasUnknownBuilt,
      unknownBuiltNodeIds,
      unknownActiveNodeIds,
      totalBuiltKnown,
      totalRequired,
      totalAdded,
      totalExpanded,
      estimatedAddedMin,
      estimatedAddedMax,
      targets: targetChecks,
      allCurrentTargetsMet,
      allPostTargetsMet,
      postVerified,
      canConfirmOrder,
      orderBlockReason,
      currentOperatingEUt: curOperatingEUt,
      currentPeakEUt: curPeakEUt,
      postOperatingEUt: postOpSolve.totalEUtConsumed,
      postPeakEUt: postCapSolve.peakEUt,
      nodes,
      trialRanking,
      comboTrials,
      recommendedSequence,
      externalShortfalls,
      blockedByExternalSupply,
      lockConflicts,
      focusNodeId,
      focusStepName,
      candidateFilter,
      selectedCandidateId: activeCand?.id ?? 'full_balance',
      selectedCandidateTitle: activeCand?.title ?? '整线配平扩产',
      recommendationBasis,
      candidates: allCandidates,
      incrementalBom: activeBom.incremental,
      fullBom: activeBom.full,
      previewSolvedNodes,
    };
  };
}

/**
 * Builds a brand-new SavedPlan representing the confirmed expansion plan ("另存为扩建方案"),
 * keeping already-installed builtCount & installedBaseline separate from planned additions/upgrades
 * until the player confirms physical build completion ("确认已建成").
 */
export function buildSavedExpansionPlan(
  sourcePlan: SavedPlan,
  dataset: GtlDataset,
  draft: ExpansionPreviewDraft | null,
  newName?: string,
): SavedPlan {
  const analysis = computeExpansionAnalysis(sourcePlan, dataset, draft);
  const clone: SavedPlan = JSON.parse(JSON.stringify(sourcePlan));
  const effectiveTargets = draft && draft.planId === sourcePlan.id
    ? mergeTargetsWithOutputOverrides(sourcePlan.targets ?? [], draft.targets)
    : (sourcePlan.targets ?? []);

  const activeCand = analysis?.candidates.find((c) => c.id === analysis.selectedCandidateId);
  const patches = activeCand?.nodeConfigPatches ?? {};
  const explicitCounts = activeCand?.nodeExpandedCounts;
  const isCustomCounts =
    activeCand && activeCand.kind !== 'full_balance' && explicitCounts != null;

  const nextNodes = clone.nodes.map((n) => {
    if (n.data.nodeType !== 'machine') return n;
    const origBuilt =
      draft && draft.planId === sourcePlan.id && Object.prototype.hasOwnProperty.call(draft.builtOverrides, n.id)
        ? draft.builtOverrides[n.id]
        : (n.data.builtCount ?? null);
    const baseCfg = n.data.installedBaseline
      ? applyBaselineToConfig(n.data, n.data.installedBaseline)
      : n.data;
    const patch = patches[n.id];
    const nextCfg: MachineNodeConfig = patch ? { ...baseCfg, ...patch } : { ...baseCfg };
    nextCfg.builtCount = origBuilt;
    nextCfg.installedBaseline = isConfigHardwareChanged(baseCfg, nextCfg)
      ? snapshotInstalledBaseline(baseCfg)
      : null;
    nextCfg.plannedCount = isCustomCounts ? (explicitCounts![n.id] ?? null) : null;
    return { ...n, data: nextCfg };
  });

  const targetSummary =
    effectiveTargets
      .filter((t) => t.mode === 'output')
      .slice(0, 1)
      .map((t) => `${dataset.getResourceName(t.resourceKind, t.resourceId)} ${formatNumber(t.ratePerSec)}/s`)
      .join('') || '扩建方案';
  const cleanTitle =
    newName && newName.trim().length > 0
      ? newName.trim()
      : `${sourcePlan.name} · 扩产 (${targetSummary})`;

  return {
    ...clone,
    version: 3,
    solveMode: 'balance',
    name: cleanTitle,
    updatedAt: Date.now(),
    targets: effectiveTargets,
    nodes: nextNodes,
    expansionMeta: {
      sourcePlanId: sourcePlan.id,
      sourcePlanName: sourcePlan.name,
      pendingBuild: true,
      confirmReuseRemoved: analysis?.incrementalBom.confirmReuseRemoved ?? false,
      selectedCandidateId: 'saved_plan',
      selectedCandidateLabel: activeCand?.title ?? '按目标配平扩建',
    },
  };
}

/**
 * Updates builtCount to the expanded machine counts and clears pending upgrade baselines
 * once the player confirms the expansion has been built in-game ("确认已建成").
 */
export function applyConfirmExpansionBuilt(plan: SavedPlan, dataset: GtlDataset): SavedPlan {
  const analysis = computeExpansionAnalysis(plan, dataset, null);
  if (analysis?.hasUnknownBuilt) throw new Error('请先补填已建台数，不能把估算台数确认为已建');
  if (!analysis || !analysis.postVerified) {
    throw new Error(analysis?.orderBlockReason || '没有可确认的扩建方案');
  }
  const nextNodes = plan.nodes.map((n) => {
    if (n.data.nodeType !== 'machine') return n;
    const row = analysis.nodes[n.id];
    return {
      ...n,
      data: {
        ...n.data,
        builtCount: row.expandedCount,
        plannedCount: null,
        installedBaseline: null,
      },
    };
  });

  return {
    ...plan,
    version: 3,
    updatedAt: Date.now(),
    nodes: nextNodes,
    expansionMeta: plan.expansionMeta
      ? { ...plan.expansionMeta, pendingBuild: false, selectedCandidateId: undefined }
      : null,
  };
}
