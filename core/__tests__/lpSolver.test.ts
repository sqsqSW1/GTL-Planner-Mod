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

  it('reports exact balancing basis across preview, target, pinned, and combined modes (P0)', () => {
    const r1: CatalogRecipe = {
      id: 'r:step1',
      t: 'gtceu:lcr',
      d: 20,
      eu: 32,
      ii: [{ id: 'gtceu:raw', n: 2 }],
      io: [{ id: 'gtceu:mid', n: 1 }],
    };
    const r2: CatalogRecipe = {
      id: 'r:step2',
      t: 'gtceu:lcr',
      d: 20,
      eu: 32,
      ii: [{ id: 'gtceu:mid', n: 2 }],
      io: [{ id: 'gtceu:out', n: 1 }],
    };
    const ctx = {
      recipesById: new Map([[r1.id, r1], [r2.id, r2]]),
      machinesById: new Map([[testMachine.id, testMachine]]),
    };
    const mkPlan = (targets: SavedPlan['targets'], pinnedCount: number | null): Pick<SavedPlan, 'nodes' | 'edges' | 'targets'> => ({
      nodes: [
        { id: 'n1', type: 'machineNode', position: { x: 0, y: 0 }, data: { nodeType: 'machine', recipeId: r1.id, machineId: testMachine.id, voltageTier: 1, amps: 1, parallelLimit: 1, coilIndex: 0, subtickEnabled: false } },
        { id: 'n2', type: 'machineNode', position: { x: 300, y: 0 }, data: { nodeType: 'machine', recipeId: r2.id, machineId: testMachine.id, voltageTier: 1, amps: 1, parallelLimit: 1, coilIndex: 0, subtickEnabled: false, pinnedCount } },
      ],
      edges: [{ id: 'e1', source: 'n1', target: 'n2', data: { resourceKind: 'item', resourceId: 'gtceu:mid' } }],
      targets,
    });

    const previewRes = solveProductionPlan(mkPlan([], null), ctx);
    expect(previewRes.basis.kind).toBe('preview');
    expect(previewRes.basis.previewNodeId).toBe('n2');
    expect(previewRes.nodes['n2'].ceilMachineCount).toBe(1);
    expect(previewRes.nodes['n1'].ceilMachineCount).toBe(2);

    const targetRes = solveProductionPlan(
      mkPlan([{ key: 'item:gtceu:out', resourceKind: 'item', resourceId: 'gtceu:out', ratePerSec: 3, mode: 'output' }], null),
      ctx,
    );
    expect(targetRes.basis.kind).toBe('target');
    expect(targetRes.basis.targetKeys).toEqual(['item:gtceu:out']);
    expect(targetRes.nodes['n2'].ceilMachineCount).toBe(3);

    const pinRes = solveProductionPlan(mkPlan([], 2), ctx);
    expect(pinRes.basis.kind).toBe('pinned');
    expect(pinRes.basis.pinnedNodeIds).toEqual(['n2']);
    expect(pinRes.nodes['n2'].machineCount).toBeCloseTo(2, 5);
    expect(pinRes.nodes['n1'].machineCount).toBeCloseTo(4, 5);

    const bothRes = solveProductionPlan(
      mkPlan([{ key: 'item:gtceu:out', resourceKind: 'item', resourceId: 'gtceu:out', ratePerSec: 1, mode: 'output' }], 2),
      ctx,
    );
    expect(bothRes.basis.kind).toBe('target_and_pinned');
  });

  it('computes max capacity, partial-load utilization, bottlenecks, and deficits from built machines (P1)', () => {
    const r1: CatalogRecipe = {
      id: 'r:ore_to_mid',
      t: 'gtceu:lcr',
      d: 20,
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
    const ctx = {
      recipesById: new Map([[r1.id, r1], [r2.id, r2]]),
      machinesById: new Map([[testMachine.id, testMachine]]),
    };
    const basePlan = (b1: number | null, b2: number | null, extraTargets: SavedPlan['targets'] = []): Pick<SavedPlan, 'nodes' | 'edges' | 'targets' | 'solveMode'> => ({
      solveMode: 'capacity',
      nodes: [
        { id: 'n1', type: 'machineNode', position: { x: 0, y: 0 }, data: { nodeType: 'machine', recipeId: r1.id, machineId: testMachine.id, voltageTier: 1, amps: 1, parallelLimit: 1, coilIndex: 0, subtickEnabled: false, builtCount: b1 } },
        { id: 'n2', type: 'machineNode', position: { x: 300, y: 0 }, data: { nodeType: 'machine', recipeId: r2.id, machineId: testMachine.id, voltageTier: 1, amps: 1, parallelLimit: 1, coilIndex: 0, subtickEnabled: false, builtCount: b2 } },
      ],
      edges: [{ id: 'e1', source: 'n1', target: 'n2', data: { resourceKind: 'item', resourceId: 'gtceu:mid_dust' } }],
      targets: [
        { key: 'item:gtceu:final_ingot', resourceKind: 'item', resourceId: 'gtceu:final_ingot', ratePerSec: 2, mode: 'output' },
        ...extraTargets,
      ],
    });

    // Built n1=3, n2=4: n1 caps final_ingot at 1/s (target 2/s -> deficit 1/s), n1=100% bottleneck, n2=25% partial load
    const res1 = solveProductionPlan(basePlan(3, 4), ctx);
    expect(res1.status).toBe('feasible');
    expect(res1.basis.kind).toBe('capacity');
    expect(res1.capacity?.primaryOutputs[0].ratePerSec).toBeCloseTo(1, 5);
    expect(res1.capacity?.primaryOutputs[0].deficit).toBeCloseTo(1, 5);
    expect(res1.nodes['n1'].utilization).toBeCloseTo(1, 5);
    expect(res1.nodes['n1'].isBottleneck).toBe(true);
    expect(res1.nodes['n1'].status).toBe('bottleneck');
    expect(res1.nodes['n2'].utilization).toBeCloseTo(0.25, 5);
    expect(res1.nodes['n2'].isBottleneck).toBe(false);
    expect(res1.capacity?.bottlenecks).toHaveLength(1);
    expect(res1.capacity?.bottlenecks[0].id).toBe('n1');

    // Built n1=9, n2=2: n2 caps final_ingot at 2/s (meets target), n2=100% bottleneck, n1=66.67%
    const res2 = solveProductionPlan(basePlan(9, 2), ctx);
    expect(res2.status).toBe('optimal');
    expect(res2.capacity?.primaryOutputs[0].ratePerSec).toBeCloseTo(2, 5);
    expect(res2.nodes['n2'].isBottleneck).toBe(true);
    expect(res2.nodes['n1'].utilization).toBeCloseTo(6 / 9, 5);

    // Built n1=0, n2=2: zero capacity bottleneck on n1
    const res0 = solveProductionPlan(basePlan(0, 2), ctx);
    expect(res0.capacity?.primaryOutputs[0].ratePerSec).toBeCloseTo(0, 5);
    expect(res0.nodes['n1'].isBottleneck).toBe(true);
    expect(res0.nodes['n1'].status).toBe('bottleneck');

    // Input supply cap bottleneck: raw_ore <= 3/s limits final_ingot to 0.5/s even when n1=9, n2=5
    const resIn = solveProductionPlan(basePlan(9, 5, [
      { key: 'item:gtceu:raw_ore', resourceKind: 'item', resourceId: 'gtceu:raw_ore', ratePerSec: 3, mode: 'input' },
    ]), ctx);
    expect(resIn.capacity?.primaryOutputs[0].ratePerSec).toBeCloseTo(0.5, 5);
    expect(resIn.capacity?.bottlenecks.some((b) => b.kind === 'input' && b.id === 'item:gtceu:raw_ore')).toBe(true);

    // Unbounded when neither machines nor input have caps
    const resUnb = solveProductionPlan(basePlan(null, null), ctx);
    expect(resUnb.status).toBe('unbounded');
    expect(resUnb.capacity?.unbounded).toBe(true);
  });
});
