import { structures } from './structures';
import { linkedPower } from './hatches';
import type {
  CatalogMachine,
  CatalogRecipe,
  FormulaStep,
  MachineNodeConfig,
  MachinePhysicsResult,
  RateUnit,
  RecipeIngredient,
} from '../types/gtl';

// ==========================================
// GTL 1.4.5.5 VOLTAGE TIERS (ULV ~ MAX)
// ==========================================

export interface VoltageTierInfo {
  tier: number;
  name: string;
  voltage: number; // EU/t per 1A (GTValues.V)
  color: string;
  bgClass: string;
}

export const VOLTAGE_TIERS: VoltageTierInfo[] = [
  {
    tier: 0,
    name: 'ULV',
    voltage: 8,
    color: '#94a3b8',
    bgClass: 'bg-slate-600/30 text-slate-200 border-slate-500/40',
  },
  {
    tier: 1,
    name: 'LV',
    voltage: 32,
    color: '#cbd5e1',
    bgClass: 'bg-zinc-500/25 text-zinc-200 border-zinc-400/40',
  },
  {
    tier: 2,
    name: 'MV',
    voltage: 128,
    color: '#38bdf8',
    bgClass: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
  },
  {
    tier: 3,
    name: 'HV',
    voltage: 512,
    color: '#facc15',
    bgClass: 'bg-yellow-500/20 text-yellow-300 border-yellow-400/40',
  },
  {
    tier: 4,
    name: 'EV',
    voltage: 2048,
    color: '#c084fc',
    bgClass: 'bg-purple-500/20 text-purple-300 border-purple-400/40',
  },
  {
    tier: 5,
    name: 'IV',
    voltage: 8192,
    color: '#818cf8',
    bgClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40',
  },
  {
    tier: 6,
    name: 'LuV',
    voltage: 32768,
    color: '#f472b6',
    bgClass: 'bg-pink-500/20 text-pink-300 border-pink-400/40',
  },
  {
    tier: 7,
    name: 'ZPM',
    voltage: 131072,
    color: '#f87171',
    bgClass: 'bg-red-500/20 text-red-300 border-red-400/40',
  },
  {
    tier: 8,
    name: 'UV',
    voltage: 524288,
    color: '#22d3ee',
    bgClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40',
  },
  {
    tier: 9,
    name: 'UHV',
    voltage: 2097152,
    color: '#ef4444',
    bgClass: 'bg-rose-600/25 text-rose-300 border-rose-500/40',
  },
  {
    tier: 10,
    name: 'UEV',
    voltage: 8388608,
    color: '#a855f7',
    bgClass: 'bg-fuchsia-500/25 text-fuchsia-300 border-fuchsia-400/40',
  },
  {
    tier: 11,
    name: 'UIV',
    voltage: 33554432,
    color: '#60a5fa',
    bgClass: 'bg-blue-500/25 text-blue-300 border-blue-400/40',
  },
  {
    tier: 12,
    name: 'UXV',
    voltage: 134217728,
    color: '#fbbf24',
    bgClass: 'bg-amber-500/25 text-amber-200 border-amber-400/40',
  },
  {
    tier: 13,
    name: 'OpV',
    voltage: 536870912,
    color: '#2dd4bf',
    bgClass: 'bg-teal-500/25 text-teal-200 border-teal-400/40',
  },
  {
    tier: 14,
    name: 'MAX',
    voltage: 2147483648,
    color: '#fb7185',
    bgClass: 'bg-rose-500/30 text-rose-100 border-rose-400/60',
  },
];

// ==========================================
// GTL 1.4.5.5 COILS (GTCEu 8 + GTL C2/KubeJS 9)
// Verified against gtlcore-1.2.3.4 C2Blocks.coil
// ==========================================

export interface CoilTierInfo {
  index: number;
  id: string;
  itemId: string;
  name: string;
  temperature: number; // K
  level: number; // Multi-smelter / coil parallel level
  tier: number; // Chemical plant & discount tier
}

export const GTL_COILS: CoilTierInfo[] = [
  { index: 0, id: 'cupronickel', itemId: 'gtceu:cupronickel_coil_block', name: '白铜线圈', temperature: 1800, level: 1, tier: 0 },
  { index: 1, id: 'kanthal', itemId: 'gtceu:kanthal_coil_block', name: '康铜线圈', temperature: 2700, level: 2, tier: 1 },
  { index: 2, id: 'nichrome', itemId: 'gtceu:nichrome_coil_block', name: '镍铬线圈', temperature: 3600, level: 2, tier: 2 },
  { index: 3, id: 'rtm_alloy', itemId: 'gtceu:rtm_alloy_coil_block', name: 'RTM合金线圈', temperature: 4500, level: 4, tier: 3 },
  { index: 4, id: 'hssg', itemId: 'gtceu:hssg_coil_block', name: '高速钢-G线圈', temperature: 5400, level: 4, tier: 4 },
  { index: 5, id: 'naquadah', itemId: 'gtceu:naquadah_coil_block', name: '硅岩线圈', temperature: 7200, level: 8, tier: 5 },
  { index: 6, id: 'trinium', itemId: 'gtceu:trinium_coil_block', name: '凯金线圈', temperature: 9001, level: 8, tier: 6 },
  { index: 7, id: 'tritanium', itemId: 'gtceu:tritanium_coil_block', name: '三钛线圈', temperature: 10800, level: 16, tier: 7 },
  { index: 8, id: 'abyssalalloy', itemId: 'kubejs:abyssalalloy_coil_block', name: '渊合金线圈', temperature: 12600, level: 16, tier: 8 },
  { index: 9, id: 'titansteel', itemId: 'kubejs:titansteel_coil_block', name: '泰坦钢线圈', temperature: 14400, level: 32, tier: 8 },
  { index: 10, id: 'adamantine', itemId: 'kubejs:adamantine_coil_block', name: '精金线圈', temperature: 16200, level: 32, tier: 9 },
  { index: 11, id: 'naquadriatictaranium', itemId: 'kubejs:naquadriatictaranium_coil_block', name: '硅岩塔兰线圈', temperature: 18900, level: 64, tier: 9 },
  { index: 12, id: 'starmetal', itemId: 'kubejs:starmetal_coil_block', name: '星体金属线圈', temperature: 21600, level: 64, tier: 9 },
  { index: 13, id: 'infinity', itemId: 'kubejs:infinity_coil_block', name: '无尽线圈', temperature: 36000, level: 128, tier: 9 },
  { index: 14, id: 'hypogen', itemId: 'kubejs:hypogen_coil_block', name: '海珀珍线圈', temperature: 62000, level: 256, tier: 9 },
  { index: 15, id: 'eternity', itemId: 'kubejs:eternity_coil_block', name: '永恒线圈', temperature: 96000, level: 512, tier: 9 },
  { index: 16, id: 'uruium', itemId: 'kubejs:uruium_coil_block', name: '超级热容线圈', temperature: 273, level: 1, tier: 1 },
];

export const AMP_PRESETS = [
  1, 2, 4, 8, 16, 64, 256, 1024, 4096, 16384, 65536, 262144, 1048576, 4194304, 16777216, 67108864,
];
// Largest audited controller with an explicit cap accepts four MAX laser targets + energy.
export const MAX_HATCH_AMPS = 67108864;
export const MAX_VALID_AMPS = 4 * MAX_HATCH_AMPS + 128;

export function formatAmpsBadge(a: number): string {
  if (a >= 1048576 && a % 1048576 === 0) return `${a / 1048576}MA`;
  if (a >= 1024 && a % 1024 === 0) return `${a / 1024}kA`;
  return `${a}A`;
}
export const PARALLEL_PRESETS = [
  1, 4, 16, 64, 256, 1024, 4096, 16384, 65536, 262144, 1048576, 4194304, 16777216,
];

const INT_MAX = 2147483647;

export function getTierForVoltage(euPerTick: number): number {
  if (euPerTick <= 0) return 0;
  for (let i = 0; i < VOLTAGE_TIERS.length; i++) {
    if (euPerTick <= VOLTAGE_TIERS[i].voltage) return i;
  }
  return VOLTAGE_TIERS.length - 1;
}

export function getTierName(tier: number): string {
  const idx = Math.max(0, Math.min(VOLTAGE_TIERS.length - 1, Math.floor(tier)));
  return VOLTAGE_TIERS[idx].name;
}

export function getTierVoltage(tier: number): number {
  const idx = Math.max(0, Math.min(VOLTAGE_TIERS.length - 1, Math.floor(tier)));
  return VOLTAGE_TIERS[idx].voltage;
}

export function formatNumber(n: number, maxDecimals = 2): string {
  if (!Number.isFinite(n)) return '0';
  const abs = Math.abs(n);
  if (abs === 0) return '0';
  if (abs < 0.005 && abs >= 0.001 && maxDecimals > 0) return n.toFixed(4).replace(/0+$/, '');
  if (abs < 0.001) return (n < 0 ? '-' : '') + '<0.001';
  if (abs >= 1e15) return (n / 1e15).toFixed(2).replace(/\.?0+$/, '') + 'P';
  if (abs >= 1e12) return (n / 1e12).toFixed(2).replace(/\.?0+$/, '') + 'T';
  if (abs >= 1e9) return (n / 1e9).toFixed(2).replace(/\.?0+$/, '') + 'G';
  if (abs >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M';
  if (abs >= 1e4) return (n / 1e3).toFixed(2).replace(/\.?0+$/, '') + 'k';
  if (abs >= 100) return n.toFixed(1).replace(/\.0$/, '');
  if (abs >= 10)
    return maxDecimals === 0 ? n.toFixed(0) : n.toFixed(Math.min(2, maxDecimals)).replace(/\.?0+$/, '');
  return maxDecimals === 0 ? n.toFixed(0) : n.toFixed(maxDecimals).replace(/\.?0+$/, '');
}

export function formatExactInt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export function rateUnitMultiplier(unit: RateUnit): number {
  switch (unit) {
    case 't':
      return 1 / 20;
    case 's':
      return 1;
    case 'm':
      return 60;
    case 'h':
      return 3600;
  }
}

export function rateUnitSuffix(unit: RateUnit, isFluid = false): string {
  const prefix = isFluid ? ' L/' : ' /';
  return `${prefix}${unit}`;
}

export function formatRate(ratePerSec: number, unit: RateUnit, isFluid = false): string {
  const scaled = ratePerSec * rateUnitMultiplier(unit);
  return `${formatNumber(scaled)}${rateUnitSuffix(unit, isFluid)}`;
}

export function formatPowerAmps(euPerTick: number, refTier?: number): string {
  if (euPerTick === 0) return '0 EU/t';
  const abs = Math.abs(euPerTick);
  const sign = euPerTick < 0 ? '-' : '';
  const tier = refTier !== undefined ? refTier : getTierForVoltage(abs);
  const v = getTierVoltage(tier);
  const amps = abs / v;
  if (amps < 1000) {
    return `${sign}${formatNumber(amps, 2)} A ${getTierName(tier)}`;
  }
  const bestTier = getTierForVoltage(abs);
  const bestAmps = abs / getTierVoltage(bestTier);
  return `${sign}${formatNumber(bestAmps, 2)} A ${getTierName(bestTier)}`;
}

/**
 * Effective ingredient amount considering GTCEu chance + tierChanceBoost.
 * Note: chance === 0 means non-consumed catalyst (effective consumption = 0!).
 */
export function effectiveIngredientAmount(ing: RecipeIngredient, boostTiers: number): number {
  if (ing.ch === 0) return 0;
  const baseChance = ing.ch === undefined ? 10000 : ing.ch;
  const boost = (ing.b ?? 0) * Math.max(0, boostTiers);
  const effectiveChance = Math.min(10000, Math.max(0, baseChance + boost)) / 10000;
  return ing.n * effectiveChance;
}

export const retired = (m: CatalogMachine) => !!m.tips?.some((t) => /已废弃|不可合成/.test(t));
export const fusion = (m?: CatalogMachine) => !!m && /^gtceu:(luv|zpm|uv|uhv|uev)_fusion_reactor$/.test(m.id);
export const nanoTier = (m?: CatalogMachine) => Number(m?.id.match(/^gtceu:nano_forge_([123])$/)?.[1] || 0);
export const combustion = (m?: CatalogMachine) =>
  !!m && /^gtceu:(large|extreme)_combustion_engine$/.test(m.id);
export const turbine = (m?: CatalogMachine) => !!m && /_turbine$/.test(m.id) && m.multi;
export const fixedTier = (m?: CatalogMachine) => !!m && (!m.multi || fusion(m));
export const nativeAmps = (m: CatalogMachine) =>
  m.ocProfile === 'generator' && !m.multi ? (m.tier > 3 ? 16 : 10) - 2 * m.tier : 1;
export const laser = (m: CatalogMachine) =>
  structures[m.id] ? !!structures[m.id][1] : !!m.tips?.some((t) => t.includes('激光仓') && !t.includes('禁止'));
export const multiOnlyLaser = (m: CatalogMachine) =>
  structures[m.id] ? !!structures[m.id][1] && !structures[m.id][0] : m.multi && !!m.tips?.some((t) => t.includes('只能使用激光仓'));
export const maxParallel = (tier: number) => Math.max(1, 4 ** (tier - 2));
export const baselinePower = (m: CatalogMachine) =>
  Number(
    m.tips
      ?.join(' ')
      .match(/基础产能功率：([0-9,]+)/)?.[1]
      .replaceAll(',', '') || 0,
  );
// Registered by GTMachines, GTLCore GCyMMachines and MultiBlockMachineA/B.
// Use exact controller IDs. The exported profile labels are heuristic for some controllers.
const ids = (names: string) => new Set(names.split(' ').map((x) => 'gtceu:' + x));
export const advSpaceModule = (m?: CatalogMachine) =>
  m?.id === 'gtladditions:astral_convergence_nexus' || m?.id === 'gtladditions:nebula_reaper';
export const spaceModule = (m?: CatalogMachine) =>
  m?.id === 'gtceu:assembler_module' || m?.id === 'gtceu:resource_collection' || advSpaceModule(m);
export const batchMachine = (m?: CatalogMachine) =>
  !!m &&
  [
    'gtladditions:quantum_syphon_matrix',
    'gtladditions:space_infinity_integrated_ore_processor',
    'gtladditions:fuxi_bagua_heaven_forging_furnace',
    'gtladditions:lucid_etchdreamer',
    'gtladditions:antientropy_condensation_center',
    'gtladditions:macro_atomic_resonant_fragment_stripper',
    'gtceu:advanced_multi_smelter',
  ].includes(m.id);
const perfectSet = ids(
  'isa_mill large_chemical_reactor dimensional_focus_engraving_array plasma_condenser magic_manufacturer sps_crafting stellar_forge space_probe_surface_reception',
);
const standardSet = ids(
  'chemical_distort resource_collection assembler_module circuit_assembly_line implosion_compressor distillation_tower evaporation_plant vacuum_freezer assembly_line void_fluid_drilling_rig void_miner large_void_miner incubator lava_furnace disassembly bedrock_drilling_rig large_recycler large_gas_collector aggregation_device',
);
const parallelPerfect = ids(
  'pcb_factory dimensionally_transcendent_mixer suprachronal_assembly_line advanced_sps_crafting mass_fabricator precision_assembler dragon_egg_copier mage_assembler superconducting_electromagnetism crystalline_infinity flotation_cell_regulator gravitation_shockburst',
);
const parallelStandard = ids(
  'dissolving_tank rare_earth_centrifugal matter_fabricator decay_hastener fishing_ground large_incubator super_particle_collider qft integrated_ore_processor large_greenhouse element_copying atomic_energy_excitation_plant component_assembly_line digestion_tank',
);
const extraGcym = ids(
  'large_chemical_bath large_brewer mega_vacuum_freezer large_rock_crusher electric_implosion_compressor',
);
const fixedDurationMultiSet = ids(
  'door_of_create create_aggregation weather_control large_block_conversion_room',
);
export function arcanicOutputChance(embeddedCount = 0): number {
  const clamped = Math.min(42432, Math.max(0, embeddedCount));
  return Math.min(1, 0.3 + 0.7 * (clamped / 42432) ** 1.5);
}
export function arcanicAstroMaxParallel(embeddedCount = 0): number {
  if (embeddedCount <= 0) return 2048;
  return 2048 + 2 ** Math.floor(Math.log(8 * embeddedCount) / Math.log(1.7)) * 128;
}
export function machineRules(m: CatalogMachine): CatalogMachine {
  const id = m.id;
  if (/^gtceu:(ev|iv|luv)_rocket_engine$/.test(id))
    return { ...m, ocProfile: 'generator', supportsParallelHatch: false };
  if (id === 'gtceu:dimensionally_transcendent_plasma_forge')
    return { ...m, ocProfile: 'perfect_subtick', supportsCoil: true, supportsParallelHatch: true };
  if (id === 'gtceu:engraving_laser_plant')
    return { ...m, ocProfile: 'perfect_subtick', supportsParallelHatch: true };
  if (id === 'gtceu:wood_distillation')
    return { ...m, ocProfile: 'standard', supportsParallelHatch: true };
  if (id === 'gtladditions:subatomic_transmutatioon_core')
    return { ...m, ocProfile: 'standard', supportsCoil: true, supportsParallelHatch: false };
  if (advSpaceModule(m))
    return { ...m, ocProfile: 'standard', supportsParallelHatch: false };
  if (id === 'gtceu:block_conversion_room')
    return { ...m, ocProfile: 'standard', supportsParallelHatch: false };
  if (fixedDurationMultiSet.has(id))
    return { ...m, ocProfile: 'standard', supportsParallelHatch: false };
  if (id === 'gtladditions:arcanic_armillary')
    return { ...m, ocProfile: 'standard', defaultParallel: 2048, supportsParallelHatch: true };
  if (fusion(m) || id === 'gtceu:processing_plant' || id === 'gtceu:multi_smelter' || nanoTier(m))
    return { ...m, supportsParallelHatch: false };
  if (id === 'gtceu:greenhouse') return { ...m, ocProfile: 'standard', supportsParallelHatch: false };
  if (id === 'gtladditions:biological_simulation_laboratory') return { ...m, supportsParallelHatch: false };
  if (id === 'gtladditions:quantum_syphon_matrix')
    return { ...m, supportsCoil: false, supportsParallelHatch: true };
  if (batchMachine(m))
    return {
      ...m,
      supportsCoil: !id.includes('ore_processor') && !id.includes('antientropy'),
      supportsParallelHatch: id.includes('fuxi') || id.includes('antientropy'),
    };
  if (extraGcym.has(id)) return { ...m, ocProfile: 'gcym', supportsParallelHatch: true };
  if (standardSet.has(id) || parallelStandard.has(id))
    return { ...m, ocProfile: 'standard_subtick', supportsParallelHatch: parallelStandard.has(id) };
  if (perfectSet.has(id) || parallelPerfect.has(id))
    return { ...m, ocProfile: 'perfect_subtick', supportsParallelHatch: parallelPerfect.has(id) };
  if (id === 'gtceu:petrochemical_plant')
    return { ...m, ocProfile: 'ebf_coil', supportsCoil: true, supportsParallelHatch: true };
  if (id === 'gtceu:vacuum_drying_furnace')
    return { ...m, ocProfile: 'standard_subtick', supportsCoil: true, supportsParallelHatch: false };
  return m;
}
const fakeTier = (v: number) => (v < 32 ? 0 : 1 + Math.floor(Math.log2(Math.floor(v / 32)) / 2));

export function computeMachinePhysics(
  r: CatalogRecipe,
  m: CatalogMachine | undefined,
  c: MachineNodeConfig,
  explain = true,
): MachinePhysicsResult {
  if (m) m = machineRules(m);
  // Conversion is per machine. Never mutate the shared recipe or change its persisted ID.
  const smelting = r.t === 'minecraft:smelting';
  if (smelting && m?.types.includes('gtceu:electric_furnace'))
    r = { ...r, t: 'gtceu:electric_furnace', eu: 4 };
  const base = r.eu || 0,
    gen = r.eup || 0,
    rawD = Math.max(1, r.d || 1);
  const rawMaint = c.maintenanceDurationMultiplier;
  const maintMul =
    m?.multi &&
    structures[m.id]?.[4] &&
    !(gen && !base) &&
    !r.data?.duration_is_total_cwu &&
    typeof rawMaint === 'number' &&
    Number.isFinite(rawMaint) &&
    rawMaint > 0 &&
    Math.abs(rawMaint - 1) > 1e-9
      ? rawMaint
      : 1;
  const d = maintMul === 1 ? rawD : Math.max(1, Math.floor(rawD * maintMul));
  const supply = linkedPower(c);
  const tier = supply?.tier ?? Math.min(14, Math.max(0, c.voltageTier)),
    v = getTierVoltage(tier);
  const amps = supply?.amps ?? c.amps,
    power = supply?.power ?? v * amps,
    rt = getTierForVoltage(base || gen);
  const steps: FormulaStep[] = [];
  const step = (label: string, expr: string) => steps.push({ label, expr });
  const p: MachinePhysicsResult = {
    valid: true,
    recipeTier: rt,
    supplyVoltage: v,
    supplyAmps: amps,
    supplyEUt: power,
    baseEUt: base,
    baseDuration: rawD,
    adjustedBaseEUt: base,
    adjustedBaseDuration: d,
    actualEUt: 0,
    generatedEUt: 0,
    actualDuration: d,
    hatchParallel: 1,
    subtickParallel: 1,
    totalParallel: 1,
    ocCount: 0,
    perfectOcCount: 0,
    craftsPerSec: 0,
    cwuPerSec: r.cwu || 0,
    chanceBoostTiers: 0,
    steps,
  };
  const fail = (msg: string) => {
    explain && step('不可运行', msg);
    return { ...p, valid: false, error: msg, actualEUt: 0, generatedEUt: 0, craftsPerSec: 0 };
  };
  const finish = (ticks: number, parallel = 1, sub = 1) => {
    p.actualDuration = Math.max(1, Math.floor(ticks));
    p.hatchParallel = parallel;
    p.subtickParallel = sub;
    p.totalParallel = parallel * sub;
    p.craftsPerSec = (20 * p.totalParallel) / p.actualDuration;
    explain && step(
      '产率',
      p.totalParallel + ' × 20 ÷ ' + p.actualDuration + ' t = ' + formatNumber(p.craftsPerSec, 5) + ' 次/s',
    );
    return p;
  };
  if (!m || retired(m)) return fail('机型缺失或已废弃，请更换机器');
  // Voltage tiers are exact powers of 2 (2^3..2^31); integer amps <= 67,108,864 (2^26) remain 100% exact in IEEE-754 float64.
  if (
    !Number.isFinite(power) ||
    power <= 0 ||
    !Number.isSafeInteger(amps) ||
    amps < 1 ||
    amps > MAX_VALID_AMPS ||
    !Number.isInteger(tier)
  )
    return fail('供电参数无效');
  if (fixedTier(m) && m.ocProfile !== 'crafting' && m.ocProfile !== 'steam' && tier !== m.tier)
    return fail('机型固定为 ' + getTierName(m.tier) + '，请重新选机');
  const id = m.id,
    profile = m.ocProfile,
    steam = profile === 'steam';
  const coil = GTL_COILS[c.coilIndex] ?? GTL_COILS[0];
  const recipeTier = Math.max(Number(r.data?.euTier ?? rt), profile === 'gcym' ? rt : 0);
  const layout = structures[m.id];
  const dual = (supply?.count ?? c.hatchCount ?? 1) > 1 &&
    (!layout || (supply ? Math.max(layout[0],layout[1]) : layout[Number(amps>=256)])>=2);
  const mt = m.multi && !fusion(m) ? Math.min(14, tier + Number(dual)) : tier;
  p.chanceBoostTiers = Math.max(0, mt - Math.max(1, recipeTier));
  const required = Number(r.data?.ebf_temp || 0),
    temp = coil.temperature + 100 * Math.max(0, mt - 2);
  if ((r.ii ?? []).some((i) => i.id.startsWith('#'))) return fail('未解析原料标签，无法确认配方可用');
  if (r.ii?.some((i) => i.inferred)) p.caution = '部分标签按物品目录推断，请核对游戏内 JEI';
  if (maintMul !== 1) {
    explain && step(
      '维护仓耗时',
      rawD + ' t × ' + formatNumber(maintMul, 4) + ' (' + formatNumber(1 / maintMul, 2) + '×) → ' + d + ' t',
    );
  }
  if (smelting && r.t === 'gtceu:electric_furnace') {
    explain && step('烧炼转电炉', '基础 4 EU/t · 原配方 ' + rawD + ' t');
    if (id === 'gtladditions:helioflare_power_forge')
      return fail('需伪恒星主机与无线供电参数，暂不计算该模块的烧炼产能');
  }
  if (multiOnlyLaser(m) && amps < 256) return fail('需要激光仓，请设置对应总安培');
  if (profile === 'crafting' || r.t === 'minecraft:crafting' || r.t === 'minecraft:smelting') {
    if (r.t === 'minecraft:campfire_cooking') {
      explain && step('营火', '点燃时四个烹饪槽同时工作，未计人工补料');
      return finish(d, 4);
    }
    explain && step('无电力', '按数据库的单次时长估计，未计人工操作和燃料');
    return finish(d);
  }
  if (gen && !base) {
    let par = 1,
      out = gen,
      duration = d;
    if (!m.multi && profile === 'generator') {
      // SimpleGeneratorMachineMixin and GeneratorArrayMachine, including integer duration truncation.
      const a = nativeAmps(m);
      const eff =
        r.t === 'gtceu:steam_turbine'
          ? 125 - 25 * tier
          : r.t === 'gtceu:rocket_engine'
            ? 80 - 15 * (tier - 4)
            : r.t === 'gtceu:naquadah_reactor'
              ? 100 + 50 * (tier - 5)
              : 105 - 5 * tier;
      par = Math.floor((v * a) / gen);
      duration = Math.floor((d * eff) / 100);
      out = par * gen;
      explain && step('发电', a + ' A · ' + eff + '% · ' + d + ' → ' + duration + ' t');
    } else if (combustion(m)) {
      const extreme = id.includes('extreme'),
        boost = !!c.oxygenBoost;
      const nominal = extreme ? 32768 : 8192;
      par = Math.floor((nominal * (boost ? 2 : 1)) / gen);
      out = Math.floor(par * gen * (boost ? (extreme ? 2 : 1.5) : 1));
      p.auxiliary = { 'gtceu:lubricant': 20 / 72 };
      if (boost) p.auxiliary[extreme ? 'gtceu:liquid_oxygen' : 'gtceu:oxygen'] = extreme ? 80 : 20;
      explain && step('内燃', boost ? '增压 · 耗双倍燃料' : '常规 · 每 72 tick 耗 1 L 润滑油');
    } else if (turbine(m) && baselinePower(m)) {
      if (!c.rotorPower || !c.rotorEfficiency) return fail('请在调节器填写转子支架总功率和总效率');
      const max = Math.floor((baselinePower(m) * c.rotorPower) / 100);
      const per = (gen * c.rotorEfficiency) / 100;
      par = Math.max(1, Math.floor(max / per));
      out = Math.floor(per * par);
      explain && step('转子', '满转速，起始余量 0 · 上限 ' + max + ' EU/t');
      if (max !== out) p.caution = '涡轮按首轮满转速计算，余量会跨周期变化';
    } else if (id === 'gtceu:large_naquadah_reactor' || id === 'gtceu:annihilate_generator') {
      // GTLRecipeModifiers.standardOverclocking: up to 16 perfect generator OCs (out *= 4, duration /= 4 while >= 1t)
      let ocOut = gen,
        ocDur = d,
        ocs = 0;
      while (ocs < 16 && ocOut * 4 <= power && ocDur / 4 >= 1) {
        ocOut *= 4;
        ocDur /= 4;
        ocs++;
      }
      duration = Math.floor(ocDur);
      out = Math.floor(ocOut);
      p.ocCount = ocs;
      p.perfectOcCount = ocs;
      explain && step('发电超频', ocs + ' 次 · 输出 ×4^' + ocs + ' · 时长 ' + d + ' → ' + duration + ' t');
    } else return fail('此专用发电机尚无校验规则，未计发电量');
    if (!par || duration < 1 || out > power)
      return fail('输出需要 ' + out + ' EU/t，当前上限 ' + power + ' EU/t');
    p.generatedEUt = out;
    explain && step('输出', out + ' EU/t · 额定上限 ' + power + ' EU/t');
    return finish(duration, par);
  }
  if (steam) {
    const hp = id.includes(':hp_'),
      large = id.includes(':large_steam_');
    const oc = c.steamOC ?? -1,
      basic = ['gtceu:steam_grinder', 'gtceu:steam_oven'].includes(id);
    if (base > (m.multi && !basic && oc >= 0 ? 128 : 32)) return fail('超过蒸汽设备配方等级');
    if (id === 'gtceu:dimensionally_transcendent_steam_oven' && r.t === 'gtceu:electric_furnace') {
      const par = Math.min(524288, c.availableCrafts || 524288);
      const flow = Math.ceil(Math.max(1, Math.floor(base * 0.01)) * par * 0.5 * 3 ** Math.max(0, oc));
      p.auxiliary = { 'gtceu:steam': flow * 20 };
      explain && step('超维度蒸汽熔炉', par + ' 路 · 1 t · 蒸汽 ' + flow + ' L/t');
      return finish(1, par);
    }
    if (!base || id.includes('dimensionally')) return fail('未核实此蒸汽工艺，暂不估算');
    const par = m.multi ? (large ? 64 : 8) : 1;
    const ticks = !m.multi
      ? d * (hp ? 1 : 2)
      : basic
        ? d * 1.5
        : (d * (large ? 0.5 : 1)) / 2 ** Math.max(0, oc);
    const flow = !m.multi
      ? base * (hp ? 2 : 1)
      : basic
        ? Math.ceil(Math.min(32, Math.ceil(base * 1.33)) * 0.5)
        : Math.ceil(base * par * 0.5 * 3 ** Math.max(0, oc));
    p.auxiliary = { 'gtceu:steam': flow * 20 };
    explain && step('蒸汽', flow + ' L/t · 不占用电网');
    return finish(ticks, par);
  }
  if (!base) {
    if (id === 'gtladditions:arcanic_armillary' && r.t === 'gtceu:arcanic_astral_injection') {
      const embedded = Math.min(42432, Math.max(0, c.astralArrayCount ?? 0));
      const par = arcanicAstroMaxParallel(embedded);
      const chance = arcanicOutputChance(embedded);
      p.outputMultiplier = chance;
      p.caution = '无线电网直供 (单并行 Long.MAX EU/t)，需伴生运行中的奥术星图';
      explain && step(
        '奥法注入',
        `继承星图并行 ${formatExactInt(par)} · 嵌入星阵 ${formatExactInt(embedded)} → 产出概率 ${(chance * 100).toFixed(2)}%`,
      );
      return finish(d, par);
    }
    if (profile === 'generator' || r.t.includes('boiler')) return fail('缺少可核验的能量输出字段');
    p.caution = '数据库未提供 EU/t，仅按原始配方速率列料';
    return finish(d);
  }
  if (gen) return fail('暂未校验双向能量配方');
  explain && step(
    '供电',
    (supply?.terms ?? (formatExactInt(v) + ' V × ' + amps + ' A')) + ' = ' + formatExactInt(power) + ' EU/t · 准入 ' + getTierName(mt),
  );
  if (m.multi && m.supportsParallelHatch && c.parallelLimit > maxParallel(14))
    return fail('并行设置超过 MAX 并行仓上限');
  if (!m.multi && (amps !== 1 || c.parallelLimit > 1)) return fail('单方块不支持外接并行仓或调整电流');
  if (m.multi && amps >= 256 && !laser(m) && !c.energyLinked && !c.energyLinkedHatches?.length) return fail('此机器未标注激光仓支持');
  if (dual && amps < 2) return fail('双仓总电流不足');
  if (recipeTier > mt) return fail('配方需要 ' + getTierName(recipeTier) + '，当前准入 ' + getTierName(mt));
  if (id === 'gtladditions:subatomic_transmutatioon_core') {
    // ConversationMachine.kt: Titansteel+ coil (>=14400K), fixed GTValues.VA[UHV] = 1,966,080 EU/t, card 1..4.
    const UHV_EUT = 1966080;
    if (coil.temperature < 14400) return fail('只能使用泰坦钢或以上线圈（≥ 14,400 K）');
    if (mt < 9 || power < UHV_EUT) return fail('需要 UHV 电压能源输入仓（至少 1,966,080 EU/t）');
    const cardIdx = Math.max(1, Math.min(4, Math.round(c.moduleTier ?? 1)));
    const [cardName, exp, dur]: [string, number, number] = [
      ['转换卡', 2, 60],
      ['高速转换卡', 3.5, 40],
      ['极限转换卡', 4.2, 30],
      ['星阵', 6.35, 20],
    ][cardIdx - 1] as [string, number, number];
    const baseTemp = Math.floor(coil.temperature / 100);
    const par = Math.max(1, Math.trunc(Math.pow(baseTemp, exp)));
    p.actualEUt = UHV_EUT;
    explain && step(
      '亚原子置换',
      `${cardName} · (${baseTemp})^${exp} = ${formatExactInt(par)} 路 · 固定 UHV / ${dur} t`,
    );
    return finish(dur, par, 1);
  }
  if (
    (id === 'gtceu:block_conversion_room' || id === 'gtceu:large_block_conversion_room') &&
    r.t === 'gtceu:em_resonance_conversion_field'
  ) {
    // BlockConversionRoomMachine.java: converts every 20 ticks; standard = tier*am - 7, fast card = 15552.
    if (mt < 2) return fail('方块转换室需要 MV 或以上电压');
    const am = id === 'gtceu:large_block_conversion_room' ? 64 : 4;
    const fast = (c.moduleTier ?? 1) >= 2;
    const par = fast ? 15552 : Math.max(1, mt * am - 7);
    p.actualEUt = Math.min(power, Math.max(128, getTierVoltage(mt)));
    explain && step(
      '方块转换',
      `${fast ? '高速转换模拟卡' : '常规 / 转换模拟卡'} · 每次 ${formatExactInt(par)} 个 / 20 t`,
    );
    return finish(20, par, 1);
  }
  if (advSpaceModule(m)) {
    // AdvancedSpaceElevatorModuleMachine.kt + GTLAddMultipleRecipesLogic:
    // Host UV (8)..MAX (14) gives 0.8^(host-8) multiplier to BOTH duration and total EU.
    // Power module MK1..MK7 gives 8^(MK-1) per thread on MK1 host, or 12^(MK-1) on Space Elevator MK2.
    const host = c.elevatorTier ?? 8;
    const motor = c.moduleTier ?? 1;
    const mk2 = !!c.elevatorMk2;
    if (host < 8) return fail('太空电梯主机电压不足，至少需要 UV');
    const reqMotor = Number(r.data?.SEPMTier ?? 1);
    if (reqMotor > motor) return fail('太空电梯动力模块等级不足，配方需要 MK' + reqMotor);
    const durMul = 0.8 ** (host - 8);
    const perThreadPar = (mk2 ? 12 : 8) ** (motor - 1);
    const threads = 128 + (c.extraThreads ?? 0);
    const limit = Math.min(Number.MAX_SAFE_INTEGER, perThreadPar * threads);
    const minTicks = c.minimumTicks ?? 20;
    const euPerCraft = base * d * durMul;
    const autoBatch = Math.min(limit, Math.max(1, Math.floor((power * minTicks) / Math.max(1, euPerCraft))));
    const batch = c.batchSize && c.batchSize > 0 ? c.batchSize : autoBatch;
    if (batch > limit) return fail('本轮并行超过上限 ' + formatExactInt(limit));
    const total = euPerCraft * batch;
    const duration = Math.max(1, Math.round(Math.max(minTicks, total / power)));
    if (duration > INT_MAX) return fail('批次超出时长范围，请减少本轮份数');
    p.actualEUt = Math.max(1, Math.min(power, Math.floor(total / duration)));
    const pct = Math.round(durMul * 1000) / 10;
    explain && step(
      '太空电梯',
      `${mk2 ? '太空电梯 MK2' : '太空电梯'} ${getTierName(host)}（耗时/耗能 ×${pct}%） · 动力模块 MK${motor}`,
    );
    explain && step(
      '进阶并行',
      `${mk2 ? '12' : '8'}^${motor - 1} = ${formatExactInt(perThreadPar)}/线程 × ${threads} 线程 → 本轮 ${formatExactInt(batch)} 路 · ${duration} t`,
    );
    return finish(duration, batch, 1);
  }
  if (id === 'gtladditions:biological_simulation_laboratory') {
    // BiologicalSimulationLaboratoryLogic.getOneRecipe: parallel first, then reduction. No standard OC.
    const [max, multiplier, time] = [
      [64, 1, 1],
      [2048, 0.9, 0.9],
      [16384, 0.8, 0.6],
      [262144, 0.6, 0.4],
    ][c.labUpgrade ?? 0];
    const par = Math.min(max, Math.floor(power / base));
    if (par < 1) return fail('基础供电不足');
    p.actualEUt = Math.max(1, Math.floor(base * par * multiplier));
    explain && step('生物模拟', '普通单配方 · ' + par + ' 路 · 总功率 ×' + multiplier + ' · 时长 ×' + time);
    return finish(Math.floor(d * time), par);
  }
  if (batchMachine(m)) {
    // One recipe in normal wired mode. Concurrency and wireless mode use different schedulers.
    const core = id === 'gtceu:advanced_multi_smelter';
    const ore = id.includes('space_infinity'),
      strip = id.includes('macro_atomic');
    const ice = id.includes('antientropy'),
      fuxi = id.includes('fuxi');
    if (required > temp) return fail('炉温不足，需要 ' + required + ' K');
    const minTicks = core ? 20 : (c.minimumTicks ?? 20);
    const threads = core ? 64 : 128 + (c.extraThreads ?? 0);
    const coilPar = Math.min(INT_MAX, Math.floor(2 ** (coil.temperature / 900)));
    const n = c.astralArrays ?? 0;
    const stripMax = Math.round(
      (1536 + Math.floor(Math.max(coil.temperature - 21600, 0) / 1200) * 300) *
        (n ? 2 ** (6 + 10 * ((n - 1) / 184) ** 2) : 1),
    );
    const limit = ore
      ? Number.MAX_SAFE_INTEGER
      : strip
        ? stripMax
        : (fuxi || ice || id.includes('syphon') ? c.parallelLimit : coilPar) * threads;
    const batch = core
      ? Math.min(c.batchSize ?? limit, c.availableCrafts || Infinity)
      : c.batchSize ?? 1;
    if (core) explain && step('线圈并行', coil.temperature + ' K · ' + coilPar + ' × 64 = ' + formatExactInt(limit) + ' 份/批');
    if (batch > limit) return fail('本轮超过并行上限 ' + formatExactInt(limit));
    const total = base * (core ? rawD * maintMul : d) * batch * (strip ? 4 : ice && c.heatCapacitor ? 0.35 : 1);
    const duration = core
      ? Math.floor(Math.max(minTicks, total / power))
      : Math.round(Math.max(minTicks, total / power));
    if (duration > INT_MAX) return fail('批次超出时长范围，请减少本轮份数');
    p.actualEUt = Math.min(power, Math.floor(total / minTicks));
    if (!p.actualEUt) return fail('本轮能量低于整数 EU/t，请增加批量');
    if (ore) p.auxiliary = { 'gtceu:stellar_energy_rocket_fuel': (100000 * 20) / duration };
    if (ice) {
      const dust = c.heatCapacitor
        ? Number(batch > INT_MAX)
        : Math.min(INT_MAX, Math.floor((5 * (batch / 524288 + 51 * Math.log(batch))) / Math.max(1, mt - 9)));
      if (dust) p.extraItems = { 'kubejs:dust_cryotheum': (dust * 20) / duration };
    }
    explain && step(
      '批处理',
      '单配方 · 有线 · ' +
        batch +
        ' 份 / ' +
        (ore ? '库存限制' : formatExactInt(limit)) +
        ' · 最短 ' +
        minTicks +
        ' t',
    );
    explain && step('总能量', formatNumber(total) + ' EU · ' + formatNumber(p.actualEUt) + ' EU/t');
    return finish(duration, batch);
  }
  if (r.data?.duration_is_total_cwu) {
    const total = Number(r.data.gtlcore_total_cwu ?? d),
      draw = c.availableCwu ?? r.cwu ?? 0;
    if (!draw || draw < Math.min(total, r.cwu || 0) || base > power)
      return fail('研究站供电或每 tick 可用算力不足');
    p.actualEUt = base;
    p.cwuPerSec = Math.min(total, draw);
    explain && step('研究', total + ' CWU ÷ ' + draw + ' CWU/t · 向上取整');
    return finish(Math.ceil(total / draw));
  }
  const isFusion = fusion(m),
    nano = nanoTier(m),
    nt = Number(r.data?.nano_forge_tier ?? 1);
  if (isFusion) {
    const h = c.fusionHatches ?? 16,
      capacity = h * 10000000 * 2 ** (tier - 6);
    const start = Number(r.data?.eu_to_start);
    if (!start || h < 1 || h > 16 || start > capacity)
      return fail('启动需 ' + formatNumber(start) + ' EU · 缓存 ' + formatNumber(capacity) + ' EU');
    explain && step('启动', formatExactInt(start) + ' EU / ' + formatExactInt(capacity) + ' EU');
  }
  if (nano && nt > nano) return fail('需要 ' + nt + ' 阶纳米锻炉');
  if (nano) explain && step('蜂群', ['', '碳', '中子素', '龙'][nano] + '纳米蜂群 × ' + (c.swarmCount ?? 1));
  const vdf = id === 'gtceu:vacuum_drying_furnace';
  const dtpf = id === 'gtceu:dimensionally_transcendent_plasma_forge';
  const laserPlant = id === 'gtceu:engraving_laser_plant';
  const fixedDurMulti = fixedDurationMultiSet.has(id);
  const ebf =
    id === 'gtceu:electric_blast_furnace' ||
    id === 'gtceu:mega_blast_furnace' ||
    id === 'gtceu:alloy_blast_smelter' ||
    (id === 'gtceu:mega_alloy_blast_smelter' && r.t === 'gtceu:alloy_blast_smelter') ||
    (vdf && r.t === 'gtceu:vacuum_drying');
  const cracker = id === 'gtceu:petrochemical_plant' || /^gtceu:(large_)?cracker$/.test(id);
  const pyro = /^gtceu:(large_)?pyrolyse_oven$/.test(id);
  const chem = ['gtceu:chemical_plant', 'gtceu:large_chemical_plant'].includes(id);
  const gcym =
    profile === 'gcym' || id === 'gtceu:mega_blast_furnace' || id === 'gtceu:mega_alloy_blast_smelter';
  const processing = profile === 'processing_plant';
  const special = !!(ebf || cracker || pyro || nano || isFusion);
  if (dtpf) {
    const dtpfTemp = coil.temperature === 273 ? 32000 : coil.temperature;
    if (r.t === 'gtceu:stellar_forge' && dtpfTemp !== 32000)
      return fail('恒星热能熔炼模式必须使用超级热容线圈 (273K)');
    if (r.t !== 'gtceu:stellar_forge' && required > dtpfTemp)
      return fail('线圈温度不足，需要 ' + required + ' K，当前等效 ' + dtpfTemp + ' K');
    explain && step('超维炉温', coil.name + ' (等效 ' + dtpfTemp + ' K)');
  }
  if (ebf && (!required || temp < required))
    return fail('炉温不足，需要 ' + required + ' K，当前 ' + temp + ' K');
  if (
    m.multi &&
    profile !== 'standard' &&
    !special &&
    !vdf &&
    !dtpf &&
    !laserPlant &&
    !fixedDurMulti &&
    !gcym &&
    !chem &&
    !processing &&
    !standardSet.has(id) &&
    !parallelStandard.has(id) &&
    !perfectSet.has(id) &&
    !parallelPerfect.has(id)
  ) {
    if (id !== 'gtceu:multi_smelter' && !c.allowEstimate)
      return fail('专属机制未核实，已停算 · 调节器可选基础估算');
    if (id !== 'gtceu:multi_smelter') p.caution = '专属修正未核实 · 仅列基础工艺估算';
    if (required && temp < required) return fail('需要 ' + required + ' K');
  }
  let eu = base,
    ticks = d;
  if (id === 'gtceu:multi_smelter') {
    const par = 32 * coil.level;
    const discount = [1, 1, 2, 2, 4, 4, 8, 8][coil.index] ?? (coil.index === 16 ? 1 : 8);
    const start = 4 * Math.max(1, Math.floor(par / 8 / discount));
    if (start > power) return fail('多重熔炉供电不足');
    eu = start;
    ticks = Math.max(1, Math.floor(256 * maintMul));

    while (
      eu * 4 <= power &&
      ticks >= 2 &&
      p.ocCount < fakeTier(power) - Math.max(1, getTierForVoltage(start))
    ) {
      p.ocCount++;
      eu *= 4;
      ticks /= 2;
    }
    p.actualEUt = eu;
    p.adjustedBaseEUt = start;
    p.adjustedBaseDuration = Math.max(1, Math.floor(256 * maintMul));
    explain && step('多重熔炉', par + ' 路 · ' + eu + ' EU/t');
    return finish(ticks, par);
  }
  if (spaceModule(m)) {
    const host = c.elevatorTier ?? 8,
      motor = c.moduleTier ?? 1;
    if (host < 8) return fail('太空电梯主机电压不足，至少需要 UV');
    const reqMotor = Number(r.data?.SEPMTier ?? 1);
    if (reqMotor > motor) return fail('太空电梯动力模块等级不足，配方需要 MK' + reqMotor);
    const durMul = 0.8 ** (host - 8);
    ticks = Math.max(1, Math.floor(d * durMul));
    const pct = Math.round(durMul * 1000) / 10;
    explain && step(
      '太空电梯',
      `${getTierName(host)} 主机（耗时 ×${pct}%） · 动力模块 MK${motor}（上限 4^${motor - 1}） → ${ticks} t`,
    );
  }
  if (id === 'gtceu:chemical_distort' && coil.temperature < required)
    return fail('线圈温度不足，扭曲仪无电压加温');
  if (id === 'gtceu:dimensionally_transcendent_mixer' && r.t === 'gtceu:mixer')
    ticks = Math.max(1, Math.floor(d * 0.2));
  if (id === 'gtceu:pcb_factory' && c.pcbSwarm) {
    const vibranium = c.pcbSwarm === 'vibranium';
    const count = c.swarmCount ?? 1;
    const factor = Math.max((100 - count * (vibranium ? 1 : 0.5)) / 100, vibranium ? 0.36 : 0.68);
    ticks = Math.max(1, Math.floor(d * factor));
    if (vibranium) eu = Math.max(1, Math.floor(base * 0.25));
    explain && step(
      'PCB 工厂',
      (vibranium ? '振金' : '金') + '蜂群 × ' + count + ' · 时长 ×' + factor + ' · ' + eu + ' EU/t',
    );
  }
  if (id === 'gtceu:suprachronal_assembly_line') ticks = Math.max(1, Math.floor(d * 0.4));
  if (id === 'gtceu:isa_mill') explain && step('磨球', Number(r.data?.grindball) === 2 ? '铝磨球' : '皂石磨球');
  if (id === 'gtceu:dissolving_tank') explain && step('比例', '按配方比例配入两种流体，实际库存比例错误会丢产物');
  if (id === 'gtceu:greenhouse') explain && step('光照', '按露天光照 ≥ 13 计算');
  if (id === 'gtceu:large_arc_smelter' && r.t === 'gtceu:lightning_processor') ticks *= 4;
  if (chem || gcym || processing) {
    const factor = chem ? 1 - coil.tier * 0.05 : 1;
    eu = Math.max(1, Math.floor(base * (factor * (processing ? 0.9 : 0.8))));
    ticks = Math.max(1, Math.floor(ticks * (factor * 0.6)));
    explain && step('修正', base + ' → ' + eu + ' EU/t · ' + d + ' → ' + ticks + ' t');
  }
  if (ebf) {
    ticks = Math.max(1, Math.floor(ticks * Math.max(0.5, required / temp)));
    explain && step('炉温', temp + ' K · 需求 ' + required + ' K · 修正后 ' + ticks + ' t');
  }
  p.adjustedBaseDuration = ticks;
  p.adjustedBaseEUt = eu;
  const budget = isFusion ? v : power;
  if (eu > budget) return fail('至少需要 ' + formatExactInt(eu) + ' EU/t');
  let maxPar = 1;
  if (spaceModule(m)) maxPar = 4 ** ((c.moduleTier ?? 1) - 1);
  else if (id === 'gtceu:chemical_distort')
    maxPar = Math.max(1, Math.floor((coil.temperature - required) / 100) * 4);
  else if (id === 'gtceu:dimensional_focus_engraving_array')
    maxPar = Math.min(INT_MAX, Math.floor(2 ** (coil.temperature / 900)));
  else if (vdf && r.t === 'gtceu:dehydrator')
    maxPar = Math.min(INT_MAX, Math.floor(2 ** Math.floor(coil.temperature / 900)));
  else if (id === 'gtceu:large_recycler') maxPar = Math.max(1, 4 ** Math.max(0, mt - 4));
  else if (id === 'gtceu:large_gas_collector') maxPar = 100000;
  else if (id === 'gtceu:aggregation_device') maxPar = Math.max(1, 2 ** Math.max(0, mt - 10));
  else if (laserPlant && r.t !== 'gtceu:laser_engraver') maxPar = 1;
  else if (id === 'gtceu:circuit_assembly_line') {
    const mk = [491520, 1966080, 7864320, 31457280, 125829120].indexOf(base) + 1;
    if (mk > 0) {
      maxPar = Math.max(1, 2 * (c.robotCount ?? 0));
      explain && step('装配机器人', 'MK' + mk + ' × ' + (c.robotCount ?? 0));
    }
  } else if (nano) maxPar = Math.min(64, c.swarmCount ?? 1) * 2 ** (nano - nt);
  else if (processing) maxPar = Math.max(1, 4 * mt - 1);
  else if (!isFusion && m.multi && m.supportsParallelHatch) maxPar = c.parallelLimit;
  const stock = c.availableCrafts || Infinity;
  const powerCap = Math.floor(budget / eu);
  const par = Math.max(1, Math.min(maxPar, powerCap, stock));
  if (maxPar > 1 || stock < Infinity)
    explain && step('并行限制', '机器 ' + maxPar + ' · 供电 ' + powerCap + (stock < Infinity ? ' · 每批 ' + stock : '') + ' → ' + par);
  eu *= par;
  if (par > 1) explain && step('并行', par + ' 路 · 超频前 ' + formatExactInt(eu) + ' EU/t');
  if (fixedDurMulti) {
    p.actualEUt = eu;
    p.cwuPerSec *= par;
    explain && step('固定时长', '此机型超频不缩减耗时 · ' + formatExactInt(eu) + ' EU/t · ' + ticks + ' t');
    return finish(ticks, par, 1);
  }
  const recipeOC = getTierForVoltage(eu);
  const limit = special || eu <= 8 ? Math.max(0, fakeTier(budget) - Math.max(1, recipeOC)) : Infinity;
  const factor = isFusion ? 2 : 4;
  const speed = nano
    ? 2 ** (1 + nano - nt)
    : ebf || chem || profile === 'perfect_subtick' || profile === 'perfect'
      ? 4
      : 2;
  const subtick =
    !isFusion &&
    !nano &&
    !cracker &&
    !pyro &&
    !(laserPlant && r.t !== 'gtceu:laser_engraver') &&
    m.multi &&
    (ebf || (profile !== 'standard' && profile !== 'perfect'));
  let sub = 1, beforeSub = eu;
  while (p.ocCount < limit && eu * factor <= budget && sub < INT_MAX) {
    if (sub > 1 || ticks / speed < 1) {
      if (!subtick) break;
      if (sub === 1) beforeSub = eu;
      sub *= speed;
    } else ticks /= speed;
    eu *= factor;
    p.ocCount++;
    if (speed === factor) p.perfectOcCount++;
  }
  eu = Math.floor(eu * Math.min(1, INT_MAX / sub));
  sub = Math.min(sub, INT_MAX);
  ticks = Math.max(1, Math.floor(ticks));
  explain && step('超频', p.ocCount + ' 次 · 功率 ×' + factor + ' / 时间 ÷' + speed + ' · Subtick ×' + sub);
  if (ebf) {
    const reductions = Math.floor((temp - required) / 900);
    let mul = 1;
    for (let i = 0; i < reductions; i++) mul *= 0.95;
    eu = Math.max(1, Math.floor(eu * mul));
    beforeSub = Math.max(1, Math.floor(beforeSub * mul));
    explain && step('炉温节能', '超频后 × 0.95 ^ ' + reductions);
  }
  // GTLCore RecipeModifierListMixin recalculates energy when only part of
  // the requested sub-tick multiplier can fit in one inventory transaction.
  if (sub > 1 && par * sub > stock) {
    const applied = Math.floor(stock / par);
    const extra = Math.ceil(Math.log(applied) / Math.log(speed));
    eu = applied === 1 ? beforeSub : Math.round(factor ** extra * beforeSub * applied / sub);
    explain && step('每批限制', 'Subtick ×' + sub + ' → ×' + applied + ' · ' + stock + ' 套可用');
    sub = applied;
  }
  if (cracker) explain && step('裂化节能', '线圈等级 ' + coil.tier + ' · 超频后 EU/t × ' + Math.max(0, 100 - coil.tier * 10) + '% · 最少 1 EU/t');
  if (pyro) explain && step('热解耗时', '线圈等级 ' + coil.tier + (coil.tier ? ' · × 2 ÷ ' + (coil.tier + 1) : ' · × 4 ÷ 3'));
  if (cracker) eu = Math.max(1, Math.floor(eu * (1 - coil.tier * 0.1)));
  if (pyro)
    ticks = Math.max(1, Math.floor(coil.tier === 0 ? (ticks * 4) / 3 : (ticks * 2) / (coil.tier + 1)));
  p.actualEUt = eu;
  p.cwuPerSec *= par * sub;
  explain && step('单台', formatExactInt(eu) + ' EU/t · ' + ticks + ' t');
  return finish(ticks, par, sub);
}
