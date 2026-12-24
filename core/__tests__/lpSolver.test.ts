import { describe, expect, it } from 'vitest';
import { solveProductionPlan } from '../engine/lpSolver';
import type { CatalogMachine, CatalogRecipe, SavedPlan } from '../types/gtl';

const testMachine: CatalogMachine = {
  id: 'gtceu:lcr',
  n: '大型化学反应釜',
  tier: 4,
  multi: true,
  types: ['gtceu:lcr'],
  ocProfile: 'standard',
  defaultParallel: 1,
  supportsParallelHatch: false,
  supportsCoil: false,
  durationMul: 1,
  euMul: 1,
};

describe('LP Auto-Balancing Solver', () => {
  it('solves a linear chain accurately for a pinned output target', () => {
    const r1: CatalogRecipe = {
      id: 'r:ore_to_mid',
      t: 'gtceu:lcr',
      d: 20, // 1 craft/s
      eu: 32,
      ii: [{ id: 'gtceu:raw_ore', n: 2 }],
      io: [{ id: 'gtceu:mid_dust', n: 1 }],
    };
    const r2: CatalogRecipe = {
      id: 'r:mid_to_final',
      t: 'gtceu:lcr',
      d: 20,
      eu: 32,
      ii: [{ id: 'gtceu:mid_dust', n: 3 }],
      io: [{ id: 'gtceu:final_ingot', n: 1 }],
    };

    const plan: Pick<SavedPlan, 'nodes' | 'edges' | 'targets'> = {
      nodes: [
        {
          id: 'n1',
          type: 'machineNode',
          position: { x: 0, y: 0 },
          data: {
            nodeType: 'machine',
            recipeId: r1.id,
            machineId: testMachine.id,
            voltageTier: 1,
            amps: 1,
            parallelLimit: 1,
            coilIndex: 0,
            subtickEnabled: false,
          },
        },
        {
          id: 'n2',
          type: 'machineNode',
          position: { x: 300, y: 0 },
          data: {
            nodeType: 'machine',
            recipeId: r2.id,
            machineId: testMachine.id,
            voltageTier: 1,
            amps: 1,
            parallelLimit: 1,
            coilIndex: 0,
            subtickEnabled: false,
          },
        },
      ],
      edges: [
        {
          id: 'e1',
          source: 'n1',
          target: 'n2',
          data: { resourceKind: 'item', resourceId: 'gtceu:mid_dust' },
        },
      ],
      targets: [
        {
          key: 'item:gtceu:final_ingot',
          resourceKind: 'item',
          resourceId: 'gtceu:final_ingot',
          ratePerSec: 2,
          mode: 'output',
        },
      ],
    };

    const result = solveProductionPlan(plan, {
      recipesById: new Map([[r1.id, r1], [r2.id, r2]]),
      machinesById: new Map([[testMachine.id, testMachine]]),
    });

    expect(result.status).toBe('optimal');
    expect(result.nodes['n2'].machineCount).toBeCloseTo(2, 5);
    expect(result.nodes['n1'].machineCount).toBeCloseTo(6, 5);
    expect(result.edges['e1'].flowPerSec).toBeCloseTo(6, 5);
    const rawIn = result.netInputs.find((r) => r.resourceId === 'gtceu:raw_ore');
    expect(rawIn?.netPerSec).toBeCloseTo(-12, 5);
  });

  it('closes a cyclic feedback loop (e.g., HCl / Enriched Xenoxene recycle) with exact net makeup', () => {
    // Reactor A: 1 Ore + 1000 mB Acid -> 1 Product + 1000 mB SpentAcid
    // Regenerator B: 1000 mB SpentAcid + 100 mB Makeup -> 900 mB Acid (90% recovery loop!)
    // For 1 Product/s: A runs at 1/s (needs 1000 Acid, produces 1000 SpentAcid),
    // B runs at 1/s (consumes 1000 SpentAcid, returns 900 Acid),
    // Net Acid makeup = 100 mB/s (NOT 1000 mB/s)!
    const rA: CatalogRecipe = {
      id: 'r:react',
      t: 'gtceu:lcr',
      d: 20,
      eu: 32,
      ii: [{ id: 'gtceu:ore', n: 1 }],
      fi: [{ id: 'gtceu:acid', n: 1000 }],
      io: [{ id: 'gtceu:product', n: 1 }],
      fo: [{ id: 'gtceu:spent_acid', n: 1000 }],
    };
    const rB: CatalogRecipe = {
      id: 'r:regen',
      t: 'gtceu:lcr',
      d: 20,
      eu: 32,
      fi: [
        { id: 'gtceu:spent_acid', n: 1000 },
        { id: 'gtceu:water', n: 100 },
      ],
      fo: [{ id: 'gtceu:acid', n: 900 }],
    };

    const plan: Pick<SavedPlan, 'nodes' | 'edges' | 'targets'> = {
      nodes: [
        {
          id: 'nA',
          type: 'machineNode',
          position: { x: 0, y: 0 },
          data: {
            nodeType: 'machine',
            recipeId: rA.id,
            machineId: testMachine.id,
            voltageTier: 1,
            amps: 1,
            parallelLimit: 1,
            coilIndex: 0,
            subtickEnabled: false,
          },
        },
        {
          id: 'nB',
          type: 'machineNode',
          position: { x: 300, y: 0 },
          data: {
            nodeType: 'machine',
            recipeId: rB.id,
            machineId: testMachine.id,
            voltageTier: 1,
            amps: 1,
            parallelLimit: 1,
            coilIndex: 0,
            subtickEnabled: false,
          },
        },
      ],
      edges: [
        { id: 'e1', source: 'nA', target: 'nB', data: { resourceKind: 'fluid', resourceId: 'gtceu:spent_acid' } },
        { id: 'e2', source: 'nB', target: 'nA', data: { resourceKind: 'fluid', resourceId: 'gtceu:acid', isCycle: true } },
      ],
      targets: [
        {
          key: 'item:gtceu:product',
          resourceKind: 'item',
          resourceId: 'gtceu:product',
          ratePerSec: 1,
          mode: 'output',
        },
      ],
    };

    const result = solveProductionPlan(plan, {
      recipesById: new Map([[rA.id, rA], [rB.id, rB]]),
      machinesById: new Map([[testMachine.id, testMachine]]),
    });

    expect(result.status).toBe('optimal');
    expect(result.nodes['nA'].machineCount).toBeCloseTo(1, 5);
    expect(result.nodes['nB'].machineCount).toBeCloseTo(1, 5);
    expect(result.edges['e1'].flowPerSec).toBeCloseTo(1000, 3);
    expect(result.edges['e2'].flowPerSec).toBeCloseTo(900, 3);
    const acidMakeup = result.netInputs.find((r) => r.resourceId === 'gtceu:acid');
    expect(acidMakeup?.netPerSec).toBeCloseTo(-100, 3);
  });

  it('ignores non-consumed catalysts (chance = 0)', () => {
    const rCat: CatalogRecipe = {
      id: 'r:cat',
      t: 'gtceu:lcr',
      d: 20,
      eu: 32,
      ii: [
        { id: 'gtceu:raw', n: 1 },
        { id: 'gtceu:catalyst_lens', n: 1, ch: 0 },
      ],
      io: [{ id: 'gtceu:wafer', n: 1 }],
    };

    const plan: Pick<SavedPlan, 'nodes' | 'edges' | 'targets'> = {
      nodes: [
        {
          id: 'n1',
          type: 'machineNode',
          position: { x: 0, y: 0 },
          data: {
            nodeType: 'machine',
            recipeId: rCat.id,
            machineId: testMachine.id,
            voltageTier: 1,
            amps: 1,
            parallelLimit: 1,
            coilIndex: 0,
            subtickEnabled: false,
          },
        },
      ],
      edges: [],
      targets: [
        { key: 'item:gtceu:wafer', resourceKind: 'item', resourceId: 'gtceu:wafer', ratePerSec: 5, mode: 'output' },
      ],
    };

    const result = solveProductionPlan(plan, {
      recipesById: new Map([[rCat.id, rCat]]),
      machinesById: new Map([[testMachine.id, testMachine]]),
    });

    expect(result.netInputs.some((r) => r.resourceId === 'gtceu:catalyst_lens')).toBe(false);
    expect(result.netInputs.find((r) => r.resourceId === 'gtceu:raw')?.netPerSec).toBeCloseTo(-5, 5);
  });
});
