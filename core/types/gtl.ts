export type ResourceKind = 'item' | 'fluid' | 'power';

export type RateUnit = 's' | 'm' | 'h' | 't';

export interface CatalogItem {
  id: string;
  n: string; // Chinese display name
  f?: string; // Chemical formula
  c?: string; // Primary material RGB hex
  c2?: string; // Secondary material RGB hex
  is?: string; // GTCEu MaterialIconSet name
  p?: string; // GTCEu TagPrefix name
  tex?: string; // Relative extracted texture path under /textures/
  bg?: string; // Optional untinted background layer (casing / stone / tool handle)
  ov?: string; // Optional untinted foreground overlay (hatch / insulation / frame)
  tint?: 1; // If 1, multiply `tex` by `c`
}

export interface CatalogFluid {
  id: string;
  n: string;
  f?: string;
  c?: string;
  t?: number; // Temperature (K)
  g?: number; // 1 if gas
  tex?: string;
}

export interface CatalogRecipeType {
  id: string;
  n: string; // Chinese name
  g?: string; // Group
  fuel?: boolean;
}

export type MachineOverclockProfile =
  | 'standard' // Standard 2x speed / 4x EU, no subtick
  | 'standard_subtick' // Standard 2x speed / 4x EU + GTL subtick parallel
  | 'perfect' // Perfect 4x speed / 4x EU
  | 'perfect_subtick' // Perfect 4x speed / 4x EU + GTL subtick parallel
  | 'ebf_coil' // Heating coil OC (5% EU/900K, perfect OC per 1800K, subtick)
  | 'gcym' // GCYM reduction (0.6x duration, 0.8x EU) + hatch parallel + standard subtick
  | 'chemical_plant' // GTL Chemical Plant: (1-0.05*coilTier)*0.8 EU, (1-0.05*coilTier)*0.6 dur, perfect subtick
  | 'processing_plant' // GTL Processing Plant: 0.9 EU, 0.6 dur, 4*tier-1 parallel, non-perfect subtick
  | 'steam' // Steam singleblock/multiblock
  | 'generator' // Power generator (no standard OC, scales by turbine/tier)
  | 'crafting'; // Crafting table / instant

export interface CatalogMachine {
  id: string;
  n: string;
  tier: number;
  multi: boolean;
  types: string[];
  mod?: string;
  tips?: string[];
  tex?: string;
  // Derived GTL physics defaults
  ocProfile: MachineOverclockProfile;
  defaultParallel: number;
  supportsParallelHatch: boolean;
  supportsCoil: boolean;
  durationMul: number;
  euMul: number;
}

export interface RecipeIngredient {
  id: string; // Item or Fluid resource ID (or #tag)
  n: number; // Amount (items or mB)
  ch?: number; // Chance out of 10000 (undefined = 10000, 0 = non-consumed catalyst)
  b?: number; // Tier chance boost per tier above recipe tier (out of 10000)
  tag?: string;
  alts?: string[];
  inferred?: boolean;
}

export interface RecipeConditionInfo {
  tip: string;
  raw?: string;
}

export interface CatalogRecipe {
  id: string;
  t: string; // RecipeType ID
  d: number; // Base duration in ticks
  eu?: number; // EU/t consumed
  eup?: number; // EU/t generated
  cwu?: number; // CWU/t consumed
  cir?: number; // Programmed circuit number
  ii?: RecipeIngredient[];
  io?: RecipeIngredient[];
  fi?: RecipeIngredient[];
  fo?: RecipeIngredient[];
  data?: Record<string, number | string>;
  cond?: RecipeConditionInfo[];
}

export interface GtlCatalog {
  meta: {
    pack: string;
    mcVersion: string;
    exportedAt: string;
    itemCount: number;
    fluidCount: number;
    machineCount: number;
    recipeCount: number;
  };
  items: Record<string, CatalogItem>;
  fluids: Record<string, CatalogFluid>;
  recipeTypes: Record<string, CatalogRecipeType>;
  machines: CatalogMachine[];
  // Map of material iconSet+prefix -> relative texture path
  materialSprites?: Record<string, string>;
}

// ==========================================
// PLANNER GRAPH & SOLVER TYPES
// ==========================================

export interface HatchSlotSpec {
  id: string;
  count: number;
}

export interface InstalledNodeBaseline {
  machineId: string;
  voltageTier: number;
  amps: number;
  hatchCount?: number;
  parallelLimit: number;
  coilIndex: number;
  coilCount?: number;
  energyHatchId?: string | null;
  energyHatchCount?: number;
  energyHatches?: HatchSlotSpec[] | null;
  laserHatchId?: string | null;
  laserHatchCount?: number;
  laserHatches?: HatchSlotSpec[] | null;
  maintenanceHatchId?: string | null;
  maintenanceHatchCount?: number;
  maintenanceDurationMultiplier?: number;
  energyLinked?: { id: string; count: number } | null;
  energyLinkedHatches?: HatchSlotSpec[] | null;
  laserLinked?: { id: string; count: number } | null;
  laserLinkedHatches?: HatchSlotSpec[] | null;
}

export interface ExpansionPlanMeta {
  sourcePlanId?: string;
  sourcePlanName?: string;
  pendingBuild?: boolean;
  confirmReuseRemoved?: boolean;
  selectedCandidateId?: string;
  selectedCandidateLabel?: string;
}

export interface MachineNodeConfig {
  nodeType: 'machine';
  recipeId: string;
  machineId: string;
  voltageTier: number; // 0 (ULV) .. 14 (MAX)
  amps: number; // 1, 2, 4, 16, 64, 256, 1024, 4096...
  availableCrafts?: number; // Complete input/output sets per cycle, 0 means unlimited
  parallelLimit: number; // Hatch parallel limit (1, 4, 16, 64, 256, 1024, ...)
  coilIndex: number; // 0..16 index into GTL_COILS
  coilCount?: number; // Number of coil blocks per machine for BOM / AE2 ordering (0 = omit from BOM)
  ocModeOverride?: 'auto' | 'standard' | 'perfect' | 'none';
  subtickEnabled: boolean;
  pinnedCount?: number | null; // If set, fixes machine count to this exact value (full-load lock)
  builtCount?: number | null; // If set, upper bound of installed machines in capacity mode (allows partial load)
  plannedCount?: number | null; // Optional planned post-expansion machine count before confirming build completion
  inputChoices?: Record<number, string>;
  hatchCount?: number;
  // Manual mode stores total amps. Linked mode reads each fitted hatch at its own voltage.
  energyLinked?: {id:string; count:number} | null;
  energyLinkedHatches?: HatchSlotSpec[] | null;
  laserLinked?: {id:string; count:number} | null;
  laserLinkedHatches?: HatchSlotSpec[] | null;
  energyHatchId?: string | null;
  energyHatchCount?: number;
  energyHatches?: HatchSlotSpec[] | null;
  laserHatchId?: string | null;
  laserHatchCount?: number;
  laserHatches?: HatchSlotSpec[] | null;
  maintenanceHatchId?: string | null;
  maintenanceHatchCount?: number;
  maintenanceDurationMultiplier?: number;
  fusionHatches?: number;
  availableCwu?: number;
  oxygenBoost?: boolean;
  labUpgrade?: number;
  pcbSwarm?: 'gold' | 'vibranium';
  swarmCount?: number;
  steamOC?: number;
  elevatorTier?: number;
  elevatorMk2?: boolean;
  moduleTier?: number;
  robotCount?: number;
  batchSize?: number;
  minimumTicks?: number;
  extraThreads?: number;
  heatCapacitor?: boolean;
  astralArrays?: number;
  astralArrayCount?: number;
  allowEstimate?: boolean;
  rotorPower?: number;
  rotorEfficiency?: number;
  customLabel?: string;
  collapsed?: boolean;
  installedBaseline?: InstalledNodeBaseline | null;
}

export interface StickyNoteConfig {
  nodeType: 'note';
  title: string;
  body: string;
  color: 'amber' | 'cyan' | 'emerald' | 'rose' | 'violet';
  width?: number;
  height?: number;
}

export interface UtilityNodeConfig {
  nodeType: 'utility';
  utilityKind: 'source' | 'sink' | 'target' | 'generator';
  resourceKind: ResourceKind;
  resourceId: string; // item/fluid id or 'gtceu:eu'
  ratePerSec: number; // fixed rate or target rate (/s)
  label?: string;
  voltageTier?: number;
  amps?: number;
}

export type PlannerNodeData = MachineNodeConfig | StickyNoteConfig | UtilityNodeConfig;

export interface PlannerEdgeData {
  resourceKind: ResourceKind;
  resourceId: string; // itemId / fluidId / 'gtceu:eu'
  isCycle?: boolean;
  customLabel?: string;
}

export interface PinnedTarget {
  key: string; // `item:<id>` or `fluid:<id>`
  resourceKind: 'item' | 'fluid';
  resourceId: string;
  ratePerSec: number; // Net production target (+ = net output, - = fixed supply cap)
  mode: 'output' | 'input';
}

export type SupplyRule = 'internal' | 'external' | 'auto';
export type SolveMode = 'balance' | 'capacity';
export type SolveBasisKind = 'preview' | 'target' | 'pinned' | 'target_and_pinned' | 'capacity';

export interface SavedPlan {
  version?: number;
  solveMode?: SolveMode;
  supply?: Record<string, SupplyRule>;
  strictEdges?: boolean;
  maxTier?: number;
  id: string;
  name: string;
  description?: string;
  updatedAt: number;
  nodes: Array<{
    id: string;
    type: 'machineNode' | 'noteNode' | 'utilityNode';
    position: { x: number; y: number };
    data: PlannerNodeData;
    measured?: { width?: number; height?: number };
    selected?: boolean;
    dragging?: boolean;
  }>;
  edges: Array<{
    id: string;
    source: string;
    sourceHandle?: string | null;
    target: string;
    targetHandle?: string | null;
    data: PlannerEdgeData;
  }>;
  targets: PinnedTarget[];
  voidedResources?: string[]; // resource keys allowed to be dumped/voided without penalty
  expansionMeta?: ExpansionPlanMeta | null;
}

// ==========================================
// PHYSICS & SOLVER OUTPUT TYPES
// ==========================================

export interface FormulaStep {
  label: string;
  expr: string;
  detail?: string;
}

export interface MachinePhysicsResult {
  valid: boolean;
  caution?: string;
  auxiliary?: Record<string, number>;
  extraItems?: Record<string, number>;
  error?: string;
  recipeTier: number;
  supplyVoltage: number; // V
  supplyAmps: number; // A
  supplyEUt: number; // V * A (EU/t budget)
  baseEUt: number;
  baseDuration: number; // ticks
  adjustedBaseEUt: number; // after coil / multiblock discount
  adjustedBaseDuration: number;
  actualEUt: number; // EU/t per single machine running full parallel
  generatedEUt: number; // EU/t generated if fuel/generator
  actualDuration: number; // ticks (>= 1)
  hatchParallel: number;
  subtickParallel: number;
  totalParallel: number; // hatchParallel * subtickParallel
  ocCount: number;
  perfectOcCount: number;
  craftsPerSec: number; // total recipe executions per second per 1 machine
  cwuPerSec: number; // CWU/t required per 1 machine
  chanceBoostTiers: number;
  outputMultiplier?: number;
  steps: FormulaStep[]; // 5-step human-readable breakdown (like GTNH Planner gear tooltip)
}

export interface SolvedNodeResult {
  nodeId: string;
  physics: MachinePhysicsResult;
  machineCount: number; // exact fractional count (e.g., 0.286)
  ceilMachineCount: number; // integer count needed in-game
  builtCount?: number | null; // configured installed count (capacity mode cap)
  utilization: number; // 0..1 (in capacity mode: machineCount / builtCount; in balance mode: machineCount / ceilMachineCount)
  isBottleneck: boolean; // true if actively limiting capacity in capacity mode
  totalEUt: number; // machineCount * actualEUt
  totalGeneratedEUt: number; // machineCount * generatedEUt
  totalCwu: number; // ceil(machineCount) * cwuPerSec
  // Computed per-slot flow rates (/s)
  inputRates: Record<string, number>; // keyed by `item:<id>` or `fluid:<id>`
  outputRates: Record<string, number>;
  // Status diagnostics
  status: 'ok' | 'bottleneck' | 'underpowered' | 'idle' | 'pinned';
  statusMessage?: string;
}

export interface SolveBasisTarget {
  key: string;
  resourceKind: 'item' | 'fluid';
  resourceId: string;
  ratePerSec: number;
}

export interface SolveBasisInfo {
  kind: SolveBasisKind;
  label: string;
  detail: string;
  targetKeys: string[];
  targets: SolveBasisTarget[];
  pinnedNodeIds: string[];
  cappedNodeIds: string[];
  previewNodeId?: string;
}

export interface BottleneckInfo {
  kind: 'machine' | 'input';
  id: string;
  label: string;
  utilization: number;
  builtCount?: number;
  limit?: number;
}

export interface CapacityOutputRow {
  key: string;
  resourceKind: 'item' | 'fluid';
  resourceId: string;
  ratePerSec: number;
  targetRate?: number;
  deficit?: number;
}

export interface CapacitySummary {
  maxScale: number;
  totalBuiltMachines: number;
  totalEffectiveMachines: number;
  avgUtilization: number;
  primaryOutputs: CapacityOutputRow[];
  bottlenecks: BottleneckInfo[];
  unbounded?: boolean;
}

export interface ResourceSummaryRow {
  key: string; // `item:<id>` or `fluid:<id>`
  resourceKind: 'item' | 'fluid';
  resourceId: string;
  producedPerSec: number;
  consumedPerSec: number;
  netPerSec: number; // produced - consumed (>0 net output/surplus, <0 net input/deficit)
  euPerUnit?: number; // amortized EU cost per item/mB (for tooltip!)
  isPinnedTarget: boolean;
  isVoided: boolean;
  targetRate?: number;
  deficit?: number;
  imported?: number;
  limit?: number;
}

export interface SolvedEdgeResult {
  edgeId: string;
  flowPerSec: number; // actual calculated rate along this wire
  isBottleneck?: boolean;
}

export interface PlanSolveResult {
  status: 'optimal' | 'feasible' | 'infeasible' | 'unbounded' | 'empty';
  solveMode: SolveMode;
  basis: SolveBasisInfo;
  capacity?: CapacitySummary;
  message?: string;
  nodes: Record<string, SolvedNodeResult>;
  edges: Record<string, SolvedEdgeResult>;
  resources: ResourceSummaryRow[];
  netInputs: ResourceSummaryRow[];
  netOutputs: ResourceSummaryRow[];
  totalEUtConsumed: number;
  peakEUt: number;
  totalEUtGenerated: number;
  netEUt: number;
  totalCwu: number;
  totalMachineCount: number;
  warnings: string[];
}
