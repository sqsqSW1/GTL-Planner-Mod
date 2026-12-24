import type { CatalogMachine, GtlCatalog, MachineNodeConfig } from '../types/gtl';
import { VOLTAGE_TIERS } from './gtlPhysics';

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

// Only explicitly synchronized hatches affect physics. Legacy amps is a total.
export function linkedPower(cfg: MachineNodeConfig) {
  let tier = -1, count = 0, amps = 0, power = 0;
  const terms: string[] = [];
  for (const cat of ['energy', 'laser'] as const) {
    const src = cat === 'energy' ? cfg.energyLinked : cfg.laserLinked;
    if (!src) continue;
    const {id, count:qty} = src;
    const opt = parseHatchOption(id, '');
    if (!opt || opt.category !== cat) continue;
    if (opt.tier > tier) { tier = opt.tier; count = 0; }
    if (opt.tier === tier) count += qty;
    amps += opt.amps * qty;
    power += VOLTAGE_TIERS[opt.tier].voltage * opt.amps * qty;
    terms.push(qty + '×' + opt.tierName + ' ' + opt.amps + 'A');
  }
  return tier < 0 ? null : {tier, count:Math.min(2,count), amps, power, terms:terms.join(' + ')};
}

export function parallelHatch(limit:number) {
  for(let i=5;i<TIER_KEYS.length;i++) if(limit<=4**(i-2)) return 'gtceu:'+TIER_KEYS[i]+'_parallel_hatch';
}

export function suggestDefaultHatches(
  catalog: GtlCatalog,
  machine: CatalogMachine | undefined,
  cfg: MachineNodeConfig,
  liveCoilCount?: number,
): Partial<MachineNodeConfig> {
  if (!machine || !machine.multi) return {};
  const hc = getHatchCatalog(catalog);
  const tier = Math.max(0, Math.min(14, Math.floor(cfg.voltageTier ?? machine.tier ?? 1)));
  const tk = TIER_KEYS[tier] ?? 'iv';
  const amps = cfg.amps / (cfg.hatchCount ?? 1);
  const patch: Partial<MachineNodeConfig> = {};

  if ((cfg.amps ?? 4) >= 256) {
    const exactLaser =
      hc.byId.get(`gtceu:${tk}_${cfg.amps}a_laser_target_hatch`) ??
      hc.laser.find((h) => !h.wireless && h.tier === tier && h.amps >= (cfg.amps ?? 256)) ??
      hc.laser.find((h) => !h.wireless && h.tier === tier) ??
      hc.laser[0];
    if (exactLaser) {
      patch.laserHatchId = exactLaser.id;
      patch.laserHatchCount = 1;
      patch.energyHatchId = null;
      patch.energyHatchCount = 0;
    }
  } else {
    const targetAmps = amps >= 64 ? 64 : amps >= 16 ? 16 : amps >= 4 ? 4 : 2;
    const candidateId =
      targetAmps === 64
        ? `gtceu:${tk}_substation_input_hatch_64a`
        : targetAmps === 2
          ? `gtceu:${tk}_energy_input_hatch`
          : `gtceu:${tk}_energy_input_hatch_${targetAmps}a`;
    const exactEnergy =
      hc.byId.get(candidateId) ??
      hc.energy.find((h) => !h.wireless && h.tier === tier && h.amps === targetAmps) ??
      hc.energy.find((h) => !h.wireless && h.tier === tier) ??
      hc.energy[0];
    if (exactEnergy) {
      patch.energyHatchId = exactEnergy.id;
      patch.energyHatchCount = Math.max(1, Math.min(2, cfg.hatchCount ?? 1));
      patch.laserHatchId = null;
      patch.laserHatchCount = 0;
    }
  }

  const maint =
    hc.byId.get('gtceu:auto_maintenance_hatch') ??
    hc.byId.get('gtceu:maintenance_hatch') ??
    hc.maintenance[0];
  if (machine.id === 'gtceu:qft') {
    // QFT's casing accepts a laser in addition to the normal energy input.
    if (patch.laserHatchCount) {
      patch.energyHatchId = 'gtceu:' + tk + '_energy_input_hatch';
      patch.energyHatchCount = 1;
    }
    patch.maintenanceHatchId = null;
    patch.maintenanceHatchCount = 0;
  } else if (maint) {
    patch.maintenanceHatchId = maint.id;
    patch.maintenanceHatchCount = 1;
  }
  if (machine.supportsCoil && !(cfg.coilCount && cfg.coilCount > 0)) {
    const cnt = liveCoilCount && liveCoilCount > 0 ? liveCoilCount : defaultCoilCount(machine);
    if (cnt > 0) patch.coilCount = cnt;
  }
  return patch;
}
