import { describe, expect, it } from 'vitest';
import { computeMachinePhysics, GTL_COILS } from '../engine/gtlPhysics';
import type { CatalogMachine, CatalogRecipe, MachineNodeConfig } from '../types/gtl';

const baseMachine = (overrides: Partial<CatalogMachine> = {}): CatalogMachine => ({
  id: 'gtceu:large_chemical_reactor',
  n: '大型化学反应釜',
  tier: 4,
  multi: true,
  types: ['gtceu:large_chemical_reactor'],
  ocProfile: 'perfect_subtick',
  defaultParallel: 1,
  supportsParallelHatch: false,
  supportsCoil: false,
  durationMul: 1,
  euMul: 1,
  ...overrides,
});

const baseConfig = (overrides: Partial<MachineNodeConfig> = {}): MachineNodeConfig => ({
  nodeType: 'machine',
  recipeId: 'test:r1',
  machineId: 'gtceu:large_chemical_reactor',
  voltageTier: 4, // EV = 2048
  amps: 4, // 8192 EU/t
  parallelLimit: 1,
  coilIndex: 0,
  subtickEnabled: true,
  ...overrides,
});

describe('GTL 1.4.5.4 Physics & Overclocking Engine', () => {
  it('computes perfect overclocking accurately (LCR 30 EU/t at 4A EV = 8192 EU/t)', () => {
    const recipe: CatalogRecipe = {
      id: 'test:lcr',
      t: 'gtceu:large_chemical_reactor',
      d: 2250,
      eu: 30,
      ii: [{ id: 'gtceu:platinum_dust', n: 1 }],
      io: [{ id: 'gtceu:palladium_dust', n: 1 }],
    };
    const res = computeMachinePhysics(recipe, baseMachine(), baseConfig({ voltageTier: 4, amps: 4 }));
    expect(res.valid).toBe(true);
    // 30 * 4^4 = 7680 <= 8192, 30 * 4^5 = 30720 > 8192 => 4 perfect OCs!
    expect(res.ocCount).toBe(4);
    expect(res.perfectOcCount).toBe(4);
    expect(res.actualEUt).toBe(7680);
    // 2250 / 256 = 8.789 => floor = 8 ticks
    expect(res.actualDuration).toBe(8);
    expect(res.craftsPerSec).toBeCloseTo(20 / 8, 5);
  });

  it('converts excess overclock below 1 tick into GTL subtick parallel', () => {
    const recipe: CatalogRecipe = {
      id: 'test:fast',
      t: 'gtceu:large_chemical_reactor',
      d: 10,
      eu: 32,
    };
    // 1A IV = 8192 EU/t => 4 perfect OCs from 32 EU/t:
    // OC1: 10->2.5t (128 EU/t)
    // OC2: 2.5*0.25=0.625 < 1 => subtick! parallel=4, dur stays 2.5t (512 EU/t)
    // OC3: parallel=16 (2048 EU/t)
    // OC4: parallel=64 (8192 EU/t)
    const res = computeMachinePhysics(recipe, baseMachine(), baseConfig({ voltageTier: 5, amps: 1 }));
    expect(res.valid).toBe(true);
    expect(res.ocCount).toBe(4);
    expect(res.subtickParallel).toBe(64);
    expect(res.actualDuration).toBe(2);
    expect(res.actualEUt).toBe(8192);
    expect(res.craftsPerSec).toBeCloseTo((64 * 20) / 2, 3);
  });

  it('applies GTL Chemical Plant coil discount + hatch parallel + perfect subtick', () => {
    const chemPlant = baseMachine({
      id: 'gtceu:chemical_plant',
      n: '化工厂',
      ocProfile: 'chemical_plant',
      supportsCoil: true,
      supportsParallelHatch: true,
    });
    const recipe: CatalogRecipe = {
      id: 'test:cp',
      t: 'gtceu:chemical_plant',
      d: 200,
      eu: 1000,
    };
    // Coil index 4 (HSS-G, tier 4): factor = 1 - 4*0.05 = 0.8
    // euMul = 0.8 * 0.8 = 0.64 => adjEUt = 640
    // durMul = 0.8 * 0.6 = 0.48 => adjDur = 96
    const res = computeMachinePhysics(
      recipe,
      chemPlant,
      baseConfig({ voltageTier: 6, amps: 4, parallelLimit: 16, coilIndex: 4 }),
    );
    expect(res.valid).toBe(true);
    expect(res.adjustedBaseEUt).toBe(640);
    expect(res.adjustedBaseDuration).toBe(96);
    expect(res.hatchParallel).toBe(16);
    // 640 * 16 = 10240 EU/t; supply = 32768 * 4 = 131072 EU/t => 1 perfect OC (40960 EU/t, 24t)
    expect(res.ocCount).toBe(1);
    expect(res.actualDuration).toBe(24);
    expect(res.actualEUt).toBe(40960);
  });

  it('enforces EBF coil temperature and applies GTLCore heatingCoilOC then energy discount', () => {
    const ebf = baseMachine({
      id: 'gtceu:electric_blast_furnace',
      n: '电力高炉',
      ocProfile: 'ebf_coil',
      supportsCoil: true,
    });
    const recipe: CatalogRecipe = {
      id: 'test:ebf',
      t: 'gtceu:electric_blast_furnace',
      d: 400,
      eu: 120,
      data: { ebf_temp: 2700 },
    };
    // White copper (1800K) at HV (tier 3 => +100K = 1900K < 2700K) -> invalid!
    const failRes = computeMachinePhysics(recipe, ebf, baseConfig({ voltageTier: 3, amps: 1, coilIndex: 0 }));
    expect(failRes.valid).toBe(false);

    // HSS-G (5400K) at EV (tier 4 => +200K = 5600K); delta = 2900K => floor(2900/900)=3 discounts, floor(2900/1800)=all OCs perfect
    const okRes = computeMachinePhysics(recipe, ebf, baseConfig({ voltageTier: 4, amps: 1, coilIndex: 4 }));
    expect(okRes.valid).toBe(true);
    expect(okRes.perfectOcCount).toBe(2);
    expect(okRes.ocCount).toBe(2);
    expect(okRes.adjustedBaseDuration).toBe(200);
    expect(okRes.actualDuration).toBe(12);
    expect(okRes.adjustedBaseEUt).toBe(120);
    expect(okRes.actualEUt).toBe(1646);
    expect(GTL_COILS[15].temperature).toBe(96000);
  });
});
