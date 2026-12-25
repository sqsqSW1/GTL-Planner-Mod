import type { CatalogRecipe, CatalogMachine, GtlCatalog, HatchSlotSpec, InstalledNodeBaseline, MachineNodeConfig } from '../types/gtl';
import { structures, pools } from './structures';
import { VOLTAGE_TIERS, getTierForVoltage, fusion } from './gtlPhysics';

export type HatchCategory = 'energy' | 'laser' | 'maintenance';

export interface HatchOption {
  id: string;
  name: string;
  category: HatchCategory;
  tier: number;
  tierName: string;
  amps: number;
  wireless: boolean;
}

const TIER_MAP: Record<string, number> = {
  ulv: 0,
  lv: 1,
  mv: 2,
  hv: 3,
  ev: 4,
  iv: 5,
  luv: 6,
  zpm: 7,
  uv: 8,
  uhv: 9,
  uev: 10,
  uiv: 11,
  uxv: 12,
  opv: 13,
  max: 14,
};

const TIER_KEYS = [
  'ulv', 'lv', 'mv', 'hv', 'ev', 'iv', 'luv', 'zpm', 'uv', 'uhv', 'uev', 'uiv', 'uxv', 'opv', 'max',
];

const MAINT_ORDER = [
  'gtceu:maintenance_hatch',
  'gtceu:configurable_maintenance_hatch',
  'gtceu:auto_maintenance_hatch',
  'gtceu:auto_configuration_maintenance_hatch',
  'gtceu:cleaning_maintenance_hatch',
  'gtceu:cleaning_configuration_maintenance_hatch',
  'gtceu:cleaning_gravity_configuration_maintenance_hatch',
  'gtceu:sterile_cleaning_maintenance_hatch',
  'gtceu:sterile_configuration_cleaning_maintenance_hatch',
  'gtceu:sterile_cleaning_gravity_configuration_maintenance_hatch',
  'gtceu:law_cleaning_maintenance_hatch',
  'gtceu:law_configuration_cleaning_maintenance_hatch',
  'gtceu:law_cleaning_gravity_configuration_maintenance_hatch',
];

export interface HatchCatalog {
  energy: HatchOption[];
  laser: HatchOption[];
  maintenance: HatchOption[];
  byId: Map<string, HatchOption>;
}

const cache = new WeakMap<GtlCatalog, HatchCatalog>();

export function parseHatchOption(id: string, name: string): HatchOption | null {
  const local = id.includes(':') ? id.slice(id.indexOf(':') + 1) : id;
  if (local.includes('maintenance_hatch')) {
    const orderIdx = MAINT_ORDER.indexOf(id);
    return {
      id,
      name,
      category: 'maintenance',
      tier: orderIdx >= 0 ? orderIdx : 99,
      tierName: '',
      amps: 0,
      wireless: false,
    };
  }
  if (local.includes('laser_target_hatch')) {
    const m = local.match(/^([a-z]+)_(\d+)a_(?:wireless_)?laser_target_hatch$/);
    if (!m || !(m[1] in TIER_MAP)) return null;
    const tier = TIER_MAP[m[1]];
    return {
      id,
      name,
      category: 'laser',
      tier,
      tierName: VOLTAGE_TIERS[tier]?.name ?? m[1].toUpperCase(),
      amps: Number(m[2]),
      wireless: local.includes('wireless') || id.startsWith('gtmthings:'),
    };
  }
  if (local.includes('energy_input_hatch') || local.includes('substation_input_hatch')) {
    let tierStr = '';
    let amps = 2;
    let m = local.match(/^([a-z]+)_energy_input_hatch(?:_(\d+)a)?$/);
    if (m) {
      tierStr = m[1];
      amps = m[2] ? Number(m[2]) : 2;
    } else if ((m = local.match(/^([a-z]+)_substation_input_hatch_(\d+)a$/))) {
      tierStr = m[1];
      amps = Number(m[2]);
    } else if ((m = local.match(/^([a-z]+)_(\d+)a_wireless_energy_input_hatch$/))) {
      tierStr = m[1];
      amps = Number(m[2]);
    } else {
      return null;
    }
    if (!(tierStr in TIER_MAP)) return null;
    const tier = TIER_MAP[tierStr];
    return {
      id,
      name,
      category: 'energy',
      tier,
      tierName: VOLTAGE_TIERS[tier]?.name ?? tierStr.toUpperCase(),
      amps,
      wireless: local.includes('wireless') || id.startsWith('gtmthings:'),
    };
  }
  return null;
}

export function getHatchCatalog(catalog: GtlCatalog): HatchCatalog {
  const hit = cache.get(catalog);
  if (hit) return hit;

  const energy: HatchOption[] = [];
  const laser: HatchOption[] = [];
  const maintenance: HatchOption[] = [];
  const byId = new Map<string, HatchOption>();

  for (const id in catalog.items) {
    if (
      !id.includes('energy_input_hatch') &&
      !id.includes('substation_input_hatch') &&
      !id.includes('laser_target_hatch') &&
      !id.includes('maintenance_hatch')
    ) {
      continue;
    }
    const item = catalog.items[id];
    const opt = parseHatchOption(id, item.n || id);
    if (!opt) continue;
    byId.set(id, opt);
    if (opt.category === 'energy') energy.push(opt);
    else if (opt.category === 'laser') laser.push(opt);
    else maintenance.push(opt);
  }

  energy.sort((a, b) => {
    if (a.wireless !== b.wireless) return a.wireless ? 1 : -1;
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.amps !== b.amps) return a.amps - b.amps;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  laser.sort((a, b) => {
    if (a.wireless !== b.wireless) return a.wireless ? 1 : -1;
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.amps !== b.amps) return a.amps - b.amps;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  maintenance.sort((a, b) => a.tier - b.tier || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const res: HatchCatalog = { energy, laser, maintenance, byId };
  cache.set(catalog, res);
  return res;
}

const DEFAULT_COIL_COUNTS: Record<string, number> = {
  'gtceu:electric_blast_furnace': 16,
  'gtceu:cracker': 16,
  'gtceu:large_pyrolyse_oven': 72,
  'gtceu:large_cracker': 84,
  'gtceu:alloy_blast_smelter': 16,
  'gtceu:vacuum_drying_furnace': 16,
  'gtceu:pyrolyse_oven': 9,
  'gtceu:multi_smelter': 8,
  'gtceu:chemical_plant': 27,
  'gtceu:large_chemical_plant': 27,
  'gtceu:petrochemical_plant': 27,
  'gtceu:mega_blast_furnace': 192,
  'gtceu:mega_alloy_blast_smelter': 192,
  'gtceu:advanced_multi_smelter': 16,
};

export function defaultCoilCount(machine: CatalogMachine | undefined): number {
  if (!machine?.supportsCoil) return 0;
  return DEFAULT_COIL_COUNTS[machine.id] ?? 16;
}

export function isConfigurableMaintenance(id?: string | null): boolean {
  return !!id && (id.includes('configurable_') || id.includes('configuration_'));
}

export function normalizeHatchSlots(slots?: HatchSlotSpec[] | null): HatchSlotSpec[] {
  if (!Array.isArray(slots) || !slots.length) return [];
  const merged = new Map<string, number>();
  for (const s of slots) {
    if (!s || typeof s.id !== 'string' || !s.id) continue;
    const qty = Math.floor(Number(s.count) || 0);
    if (qty <= 0) continue;
    merged.set(s.id, (merged.get(s.id) ?? 0) + qty);
  }
  return [...merged.entries()].map(([id, count]) => ({ id, count }));
}

export function getConfiguredHatches(
  cfg: Pick<
    MachineNodeConfig | InstalledNodeBaseline,
    'energyHatchId' | 'energyHatchCount' | 'energyHatches' | 'laserHatchId' | 'laserHatchCount' | 'laserHatches'
  >,
  cat: 'energy' | 'laser',
): HatchSlotSpec[] {
  const arr = cat === 'energy' ? cfg.energyHatches : cfg.laserHatches;
  if (Array.isArray(arr) && arr.length > 0) return normalizeHatchSlots(arr);
  const id = cat === 'energy' ? cfg.energyHatchId : cfg.laserHatchId;
  const count = cat === 'energy' ? cfg.energyHatchCount : cfg.laserHatchCount;
  if (id && (count ?? 0) > 0) return [{ id, count: Math.floor(count!) }];
  return [];
}

export function getLinkedHatches(
  cfg: Pick<
    MachineNodeConfig | InstalledNodeBaseline,
    'energyLinked' | 'energyLinkedHatches' | 'laserLinked' | 'laserLinkedHatches'
  >,
  cat: 'energy' | 'laser',
): HatchSlotSpec[] {
  const arr = cat === 'energy' ? cfg.energyLinkedHatches : cfg.laserLinkedHatches;
  if (Array.isArray(arr) && arr.length > 0) return normalizeHatchSlots(arr);
  const src = cat === 'energy' ? cfg.energyLinked : cfg.laserLinked;
  if (src?.id && src.count > 0) return [{ id: src.id, count: Math.floor(src.count) }];
  return [];
}

export function buildHatchPatch(cat: 'energy' | 'laser', rawSlots: HatchSlotSpec[]): Partial<MachineNodeConfig> {
  const slots = normalizeHatchSlots(rawSlots);
  const total = slots.reduce((s, x) => s + x.count, 0);
  if (cat === 'energy') {
    if (!slots.length) return { energyHatchId: null, energyHatchCount: 0, energyHatches: null };
    if (slots.length === 1) return { energyHatchId: slots[0].id, energyHatchCount: slots[0].count, energyHatches: null };
    return { energyHatchId: slots[0].id, energyHatchCount: total, energyHatches: slots };
  }
  if (!slots.length) return { laserHatchId: null, laserHatchCount: 0, laserHatches: null };
  if (slots.length === 1) return { laserHatchId: slots[0].id, laserHatchCount: slots[0].count, laserHatches: null };
  return { laserHatchId: slots[0].id, laserHatchCount: total, laserHatches: slots };
}

export function buildLinkedPatch(cat: 'energy' | 'laser', rawSlots: HatchSlotSpec[] | null): Partial<MachineNodeConfig> {
  const slots = rawSlots ? normalizeHatchSlots(rawSlots) : [];
  if (cat === 'energy') {
    if (!slots.length) return { energyLinked: null, energyLinkedHatches: null };
    if (slots.length === 1) return { energyLinked: { id: slots[0].id, count: slots[0].count }, energyLinkedHatches: null };
    return { energyLinked: null, energyLinkedHatches: slots };
  }
  if (!slots.length) return { laserLinked: null, laserLinkedHatches: null };
  if (slots.length === 1) return { laserLinked: { id: slots[0].id, count: slots[0].count }, laserLinkedHatches: null };
  return { laserLinked: null, laserLinkedHatches: slots };
}

export function sameHatchSlots(a: HatchSlotSpec[], b: HatchSlotSpec[]): boolean {
  const na = normalizeHatchSlots(a);
  const nb = normalizeHatchSlots(b);
  if (na.length !== nb.length) return false;
  const mb = new Map(nb.map((x) => [x.id, x.count]));
  return na.every((x) => mb.get(x.id) === x.count);
}

// Only explicitly synchronized hatches affect physics. Legacy amps is a total.
export function linkedPower(cfg: MachineNodeConfig) {
  let tier = -1, count = 0, amps = 0, power = 0;
  const terms: string[] = [];
  for (const cat of ['energy', 'laser'] as const) {
    for (const { id, count: qty } of getLinkedHatches(cfg, cat)) {
      const opt = parseHatchOption(id, '');
      if (!opt || opt.category !== cat) continue;
      if (opt.tier > tier) { tier = opt.tier; count = 0; }
      if (opt.tier === tier) count += qty;
      amps += opt.amps * qty;
      power += VOLTAGE_TIERS[opt.tier].voltage * opt.amps * qty;
      terms.push(qty + '×' + opt.tierName + ' ' + opt.amps + 'A');
    }
  }
  return tier < 0 ? null : {tier, count:Math.min(2,count), amps, power, terms:terms.join(' + ')};
}

export function parallelHatch(limit:number) {
  for(let i=5;i<TIER_KEYS.length;i++) if(limit<=4**(i-2)) return 'gtceu:'+TIER_KEYS[i]+'_parallel_hatch';
}

export function hatchRules(m?: CatalogMachine, r?: CatalogRecipe) {
  const row = m?.multi ? structures[m.id] : undefined;
  const [energyMax,laserMax,e,l,h] = row || [0,0,0,0,0];
  const recipeTier = Math.max(getTierForVoltage(r?.eu || 0), Number(r?.data?.euTier || 0));
  const env = r?.cond?.map(c=>c.tip).join(' ') || '';
  const clean = env.includes('绝对超净') ? 3 : env.includes('无菌') ? 2 : env.includes('超净') ? 1 : 0;
  const gravity = /无重力|强重力/.test(env);
  const min = (tier:number) => tier >= recipeTier ? 1 : 2;
  const allowsPart = (opt:HatchOption) => {
    if (opt.category === 'maintenance') {
      const level = opt.id.includes('law_') ? 3 : opt.id.includes('sterile_') ? 2 : opt.id.includes('cleaning_') ? 1 : 0;
      return pools[h].has(opt.id) && level >= clean && (!gravity || opt.id.includes('gravity_'));
    }
    const energy = opt.category === 'energy';
    const max = energy ? energyMax : laserMax;
    return max > 0 && pools[energy?e:l].has(opt.id);
  };
  const allows = (opt:HatchOption, qty?:number) => {
    if (opt.category === 'maintenance') {
      return allowsPart(opt) && (qty ?? 1) === 1;
    }
    const energy = opt.category === 'energy';
    const max = energy ? energyMax : laserMax;
    const count = qty ?? min(opt.tier);
    return pools[energy?e:l].has(opt.id) && count <= max && count >= min(opt.tier)
      && opt.tier + Number(count>=2 && !fusion(m)) >= recipeTier;
  };
  const allowsSet = (cat:'energy'|'laser', items:{opt:HatchOption;count:number}[]) => {
    if (!items.length) return true;
    const energy = cat === 'energy';
    const max = energy ? energyMax : laserMax;
    if (max <= 0) return false;
    let total = 0, topTier = -1, topCount = 0;
    for (const {opt, count} of items) {
      if (!Number.isInteger(count) || count < 1 || opt.category !== cat || !pools[energy?e:l].has(opt.id)) return false;
      total += count;
      if (opt.tier > topTier) { topTier = opt.tier; topCount = count; }
      else if (opt.tier === topTier) topCount += count;
    }
    if (total > max) return false;
    return topTier + Number(topCount >= 2 && !fusion(m)) >= recipeTier;
  };
  return {energyMax,laserMax,maintenanceMax:Number(!!h),recipeTier,allows,allowsPart,allowsSet,min,env};
}

export function validParts(catalog:GtlCatalog,m:CatalogMachine|undefined,cfg:MachineNodeConfig,r?:CatalogRecipe){
  const hc=getHatchCatalog(catalog), rules=hatchRules(m,r);
  const clear:Partial<MachineNodeConfig>={};
  for(const cat of ['energy','laser'] as const){
    const slots=getConfiguredHatches(cfg,cat);
    if(!slots.length)continue;
    const resolved=slots.map(s=>({opt:hc.byId.get(s.id),count:s.count}));
    if(resolved.some(x=>!x.opt) || !rules.allowsSet(cat, resolved as {opt:HatchOption;count:number}[])){
      Object.assign(clear, buildHatchPatch(cat, []), buildLinkedPatch(cat, null));
    }
  }
  const mid=cfg.maintenanceHatchId, mqty=cfg.maintenanceHatchCount;
  const mopt=mid && hc.byId.get(mid);
  if(mid && (!mopt || mopt.category!=='maintenance' || !rules.allows(mopt,mqty))){
    clear.maintenanceHatchId=null;
    clear.maintenanceHatchCount=0;
  }
  return clear;
}

export function suggestDefaultHatches(
  catalog: GtlCatalog,
  machine: CatalogMachine | undefined,
  cfg: MachineNodeConfig,
  liveCoilCount?: number,
  recipe?: CatalogRecipe,
): Partial<MachineNodeConfig> {
  if (!machine || !machine.multi) return {};
  const hc = getHatchCatalog(catalog);
  const tier = Math.max(0, Math.min(14, Math.floor(cfg.voltageTier ?? machine.tier ?? 1)));
  const rules=hatchRules(machine,recipe);
  const patch: Partial<MachineNodeConfig> = {
    energyHatchId:null,energyHatchCount:0,energyHatches:null,
    laserHatchId:null,laserHatchCount:0,laserHatches:null,
    maintenanceHatchId:null,maintenanceHatchCount:0,
  };
  const useLaser = rules.laserMax>0 && (!rules.energyMax || cfg.amps>=256);
  const max = useLaser ? rules.laserMax : rules.energyMax;
  const qty = Math.min(max,Math.max(rules.min(tier),cfg.hatchCount ?? 1));
  const find = (cat:'laser'|'energy',count:number,amps:number) => {
    const rows=hc[cat].filter(o=>o.tier===tier && rules.allows(o,count));
    return rows.find(o=>o.amps===amps) || rows.find(o=>o.amps>=amps) || rows[0];
  };
  const opt = find(useLaser?'laser':'energy',qty,cfg.amps/qty);
  if(opt && useLaser){
    patch.laserHatchId=opt.id;
    patch.laserHatchCount=qty;
    if(machine.id==='gtceu:qft'){
      const extra=find('energy',1,2);
      if(extra){patch.energyHatchId=extra.id;patch.energyHatchCount=1;}
    }
  }else if(opt){
    patch.energyHatchId=opt.id;
    patch.energyHatchCount=qty;
  }
  const maint = hc.maintenance.find(o=>o.id==='gtceu:auto_maintenance_hatch' && rules.allows(o))
    ?? hc.maintenance.find(o=>rules.allows(o));
  if(maint){patch.maintenanceHatchId=maint.id;patch.maintenanceHatchCount=1;}
  if (machine.supportsCoil && !(cfg.coilCount && cfg.coilCount > 0)) {
    const cnt = liveCoilCount && liveCoilCount > 0 ? liveCoilCount : defaultCoilCount(machine);
    if (cnt > 0) patch.coilCount = cnt;
  }
  return patch;
}
