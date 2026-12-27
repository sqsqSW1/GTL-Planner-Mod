import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { getActivePlan, usePlannerStore as store, buildMachineConfig } from '../store/plannerStore';
import { solveProductionPlan } from '../engine/lpSolver';
import { computeMachinePhysics as run, getTierVoltage } from '../engine/gtlPhysics';
import { resolveInputs } from '../engine/materials';
import type { MachineNodeConfig, SavedPlan } from '../types/gtl';

const mem = new Map<string, string>();
const storage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => {
    mem.set(k, v);
  },
};
const state = store.getState,
  active = () => getActivePlan(state())!;
const data = () => state().dataset!;
const solve = (plan: SavedPlan) => solveProductionPlan(plan, data());
const result = () => state().solveResult;
const preset = (name: 'ptfe' | 'platinum' | 'radox') => state().loadPresetPlan(name);
const product = (id: string) => result().resources.find((r) => r.resourceId === 'gtceu:' + id)!;
beforeAll(async () => {
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('fetch', async (path: string) => ({
    ok: true,
    json: async () => JSON.parse(readFileSync('resources' + path, 'utf8')),
  }));
  await state().init();
  expect(state().loadError).toBeNull();
});
beforeEach(() => preset('ptfe'));

describe('GTL 1.4.5.5 · 本地导出数据', () => {
  it('does not choose discontinued machines and resolves common tag inputs', () => {
    const ds = data();
    expect(ds.catalog.meta.pack).toContain('1.4.5.5');
    expect(ds.recipesById.size).toBe(59132);
    expect(
      ds.recipes.filter((r) => ds.getDefaultMachineForRecipe(r)?.tips?.some((t) => t.includes('已废弃'))),
    ).toHaveLength(0);
    expect(ds.searchResources('H2SO4')[0].id).toBe('gtceu:sulfuric_acid');
    expect(ds.searchResources('PTFE').some((i) => i.id === 'gtceu:polytetrafluoroethylene')).toBe(true);
    expect(ds.recipesById.get('minecraft:chest')?.ii?.[0].alts).toContain('minecraft:birch_planks');
    expect(ds.getRecipesUsing('item', 'gtceu:flawed_ruby_gem').length).toBeGreaterThan(0);
  });
  it('filters before paging and can reach the complete item and fluid indexes', () => {
    const ds = data();
    for (const kind of ['all', 'fluid', 'item'] as const) {
      const expected = ds.searchableEntries.filter(e => kind === 'all' || e.kind === kind);
      const keys = [];
      for (let page = 0; page * 96 < expected.length; page++) {
        const part = ds.searchPage('', kind, page, 96);
        expect(part.total).toBe(expected.length);
        expect(part.page).toBe(page);
        keys.push(...part.rows.map(e => e.kind + ':' + e.id));
      }
      expect(keys).toEqual(expected.map(e => e.kind + ':' + e.id));
    }
  });
  it('clamps page bounds and refreshes the last search on a new query', () => {
    const ds = data();
    const all = ds.searchPage('@gtceu', 'all', -1, 96);
    expect(all.page).toBe(0);
    const last = ds.searchPage('@gtceu', 'fluid', 9999, 96);
    expect(last.page).toBe(Math.ceil(last.total / 96) - 1);
    expect(last.rows.every(e => e.kind === 'fluid' && e.mod.includes('gtceu'))).toBe(true);
    expect(ds.searchPage('=gtceu:sulfuric_acid', 'fluid', 2, 96).rows[0].id).toBe('gtceu:sulfuric_acid');
    expect(ds.searchPage('=gtceu:sulfuric_acid', 'item', 2, 96)).toEqual({total: 0, page: 0, rows: []});
    expect(ds.searchPage('H₂SO₄', 'fluid', 0, 96).rows[0].id).toBe('gtceu:sulfuric_acid');
  });
  it('closes PTFE and balances both hydrochloric acid edges', () => {
    expect(product('polytetrafluoroethylene').netPerSec).toBeCloseTo(144, 5);
    expect(product('chlorine').netPerSec).toBeCloseTo(0, 6);
    const flows = active()
      .edges.filter((e) => e.data.resourceId === 'gtceu:hydrochloric_acid')
      .map((e) => result().edges[e.id].flowPerSec);
    expect(flows).toEqual([576, 576]);
    expect(result().peakEUt).toBeGreaterThan(result().totalEUtConsumed);
  });
  it('never imports a missing product, even after the last node is deleted', () => {
    const node = active().nodes.find(
      (n) => n.data.nodeType === 'machine' && n.data.recipeId.endsWith('ptfe_from_oxygen'),
    )!;
    state().updateMachineConfig(node.id, { pinnedCount: 1 });
    state().setTargetRate('fluid', 'gtceu:polytetrafluoroethylene', 3456, 'output');
    expect(product('polytetrafluoroethylene').deficit).toBeCloseTo(3240);
    expect(result().status).toBe('feasible');
    expect(product('polytetrafluoroethylene').imported).toBe(0);
    const empty = solve({ ...active(), nodes: [], edges: [] });
    expect(empty.netOutputs[0].deficit).toBe(3456);
  });
  it('honors a supply cap and a forbidden import', () => {
    state().setTargetRate('fluid', 'gtceu:methane', 96, 'input');
    expect(product('polytetrafluoroethylene').netPerSec).toBeCloseTo(72);
    state().options({ supply: { ...active().supply, 'fluid:gtceu:methane': 'internal' } });
    expect(product('polytetrafluoroethylene').netPerSec).toBe(0);
  });
  it('only uses connected intermediate routes in strict mode', () => {
    const p = active();
    expect(solve({ ...p, strictEdges: true }).status).toBe('optimal');
    expect(
      solve({ ...p, edges: [], strictEdges: true }).netOutputs.find((r) => r.isPinnedTarget)?.deficit,
    ).toBe(144);
    expect(solve({ ...p, edges: [] }).status).toBe('optimal');
  });
  it('sums parallel sources, handles one-to-many without losing flow', () => {
    state().createPlan('test');
    const r = data().recipesById.get('minecraft:chest')!;
    state().addRecipeNode(r);
    state().addRecipeNode(r);
    for (const n of active().nodes) state().updateMachineConfig(n.id, { pinnedCount: 1 });
    const source = {
      utilityKind: 'source',
      resourceKind: 'item',
      resourceId: 'minecraft:oak_planks',
      ratePerSec: 320,
    } as const;
    state().addUtilityNode(source);
    const p = active();
    const edges = p.nodes
      .slice(0, 2)
      .map((n, i) => ({ id: 'e' + i, source: p.nodes[2].id, target: n.id, data: source }));
    for (const strictEdges of [false, true]) {
      const sol = solve({ ...p, edges, strictEdges });
      expect(sol.edges.e0.flowPerSec).toBe(160);
      expect(sol.edges.e1.flowPerSec).toBe(160);
    }
    state().addUtilityNode(source);
    expect(result().resources.find((r) => r.resourceId === source.resourceId)?.limit).toBe(640);
  });
  it('recovers calcium and runs every Radox step', () => {
    preset('platinum');
    expect(product('calcium_dust').netPerSec).toBeCloseTo(0);
    expect(product('platinum_dust').netPerSec).toBeCloseTo(1);
    preset('radox');
    expect(result().warnings).toEqual([]);
    expect(Object.values(result().nodes).filter((n) => n.machineCount > 0)).toHaveLength(7);
    expect(product('radox').netPerSec).toBeCloseTo(1440, 4);
    expect(product('radox_gas').producedPerSec).toBeCloseTo(5760, 4);
    expect(product('oil').netPerSec).toBeCloseTo(-115200);
    expect(product('superlightradox').imported).toBe(0);
  });
  it('limits current on power edges and rejects incompatible handles', () => {
    state().addUtilityNode({
      utilityKind: 'generator',
      resourceKind: 'power',
      resourceId: 'gtceu:eu',
      ratePerSec: 2,
    });
    const p = active(),
      source = p.nodes.at(-1)!.id,
      target = p.nodes[0].id;
    state().onConnect({ source, target, sourceHandle: 'out:power', targetHandle: 'in:fluid:gtceu:chlorine' });
    expect(active().edges).toHaveLength(p.edges.length);
    state().onConnect({ source, target, sourceHandle: 'out:power', targetHandle: 'in:power' });
    expect(result().edges[active().edges.at(-1)!.id].flowPerSec).toBe(2);
  });
  it('reloads after failed import and isolated storage failure', async () => {
    const id = active().id;
    const before = JSON.stringify([...mem]);
    expect(state().importPlanJson('{"nodes":[{"id":"bad"}],"edges":[]}').ok).toBe(false);
    expect(JSON.stringify([...mem])).toBe(before);
    const fail = vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw Error('quota');
    });
    expect(state().importPlanJson(state().exportActivePlanJson()).ok).toBe(false);
    expect(state().storageNotice).toContain('未保存');
    fail.mockRestore();
    await state().init();
    expect(active().id).toBe(id);
    expect(state().loadError).toBeNull();
    preset('radox');
    expect(state().importPlanJson(state().exportActivePlanJson()).ok).toBe(true);
  });
});
function calc(mid: string, rid: string, patch: Partial<MachineNodeConfig> = {}) {
  const ds = data(),
    m = ds.machinesById.get('gtceu:' + mid)!,
    r = ds.recipesById.get('gtceu:' + rid)!;
  return run(r, m, { ...buildMachineConfig(ds, r, m.id), ...patch });
}
describe('GTLCore rules', () => {
  it('separates voltage tier admission from aggregate power', () => {
    expect(getTierVoltage(14)).toBe(2147483648);
    const p = { voltageTier: 7, amps: 4 };
    expect(calc('cracker', 'cracker/crackedradox', p).valid).toBe(false);
    expect(calc('cracker', 'cracker/crackedradox', { ...p, hatchCount: 2 }).valid).toBe(true);
  });
  it('applies GCyM 0.8 EU and 0.6 duration before parallel', () => {
    const p = calc('large_mixer', 'mixer/enriched_xenoxene');
    expect(p.adjustedBaseEUt).toBe(393216);
    expect(p.adjustedBaseDuration).toBe(360);
  });
  it('uses real generator amperage and truncates fuel ticks', () => {
    const r = 'combustion_generator/biodiesel';
    expect(calc('lv_combustion', r, { amps: 1, parallelLimit: 16 }).valid).toBe(false);
    expect(calc('lv_combustion', r).generatedEUt).toBe(256);
    expect(calc('mv_combustion', r).actualDuration).toBe(15);
    expect(calc('mv_combustion', r).generatedEUt).toBe(768);
    const boost = calc('large_combustion_engine', r, { voltageTier: 6, amps: 1, oxygenBoost: true });
    expect(boost.generatedEUt).toBe(24576);
    expect(boost.auxiliary?.['gtceu:oxygen']).toBe(20);
  });
  it('requires research throughput and uses total work, not raw ticks', () => {
    const r = 'research_station/1_x_gtceu_uiv_field_generator';
    expect(calc('research_station', r).actualDuration).toBe(4000);
    expect(calc('research_station', r, { availableCwu: 767 }).valid).toBe(false);
    expect(calc('research_station', r, { availableCwu: 1536 }).actualDuration).toBe(2000);
  });
  it('enforces startup EU and applies 2x fusion overclock', () => {
    const r = 'fusion_reactor/neodymium_and_hydrogen_to_europium_plasma';
    expect(calc('luv_fusion_reactor', r, { fusionHatches: 14 }).valid).toBe(false);
    expect(calc('luv_fusion_reactor', r, { fusionHatches: 15 }).valid).toBe(true);
    expect(calc('zpm_fusion_reactor', r).actualEUt).toBe(49152);
    expect(calc('zpm_fusion_reactor', r).actualDuration).toBe(32);
  });
});

describe('专用控制器与旧版迁移', () => {
  it('keeps chemical distortion heat independent of hatch voltage', () => {
    const r = 'distort/polyvinyl_chloride';
    const p = calc('chemical_distort', r, { coilIndex: 0, voltageTier: 7, amps: 256 });
    expect(p.hatchParallel).toBe(40);
    expect(calc('chemical_distort', r, { coilIndex: 16, voltageTier: 14, amps: 256 }).valid).toBe(false);
  });
  it('limits PCB reduction by swarm material and count', () => {
    const r = 'pcb_factory/epoxy_printed_circuit_board';
    const p = calc('pcb_factory', r, { pcbSwarm: 'vibranium', swarmCount: 64 });
    expect([p.adjustedBaseEUt, p.adjustedBaseDuration]).toEqual([30, 216]);
    expect(calc('pcb_factory', r, { pcbSwarm: 'gold', swarmCount: 64 }).adjustedBaseDuration).toBe(408);
  });
  it('checks nanoforge tier and space elevator parameters', () => {
    const r = 'nano_forge/transcendentmetal_nanoswarm';
    expect(calc('nano_forge_1', r).valid).toBe(false);
    expect(calc('nano_forge_3', r, { swarmCount: 13 }).hatchParallel).toBe(13);
    const p = calc('resource_collection', 'drilling_module/62_space_fluid_19', {
      moduleTier: 2,
      elevatorTier: 9,
    });
    expect(p.hatchParallel).toBe(4);
    expect(p.adjustedBaseDuration).toBe(14);
  });
  it('models wired batch fuel per cycle and applies thread limits', () => {
    const test = (mid: string, rid: string, batchSize: number) => {
      const ds = data(),
        m = ds.machinesById.get('gtladditions:' + mid)!,
        r = ds.recipesById.get(rid)!;
      return run(r, m, { ...buildMachineConfig(ds, r, m.id), batchSize, parallelLimit: 1 });
    };
    const p = test(
      'space_infinity_integrated_ore_processor',
      'gtceu:space_ore_processor/integrated_ore_processor_2_indium',
      2,
    );
    expect((p.auxiliary?.['gtceu:stellar_energy_rocket_fuel']! * p.actualDuration) / 20).toBe(100000);
    expect(
      test('quantum_syphon_matrix', 'gtladditions:voidflux_reaction/uxv_nether_air_collector_0', 129).valid,
    ).toBe(false);
  });
  it('applies laboratory upgrades to the entire parallel recipe without extra OC', () => {
    const ds = data(),
      m = ds.machinesById.get('gtladditions:biological_simulation_laboratory')!,
      r = ds.recipesById.get('gtladditions:biological_simulation/donkey_3')!;
    const p = run(r, m, { ...buildMachineConfig(ds, r, m.id), labUpgrade: 2, voltageTier: 9 });
    expect([p.actualDuration, p.hatchParallel, p.actualEUt]).toEqual([12, 16384, 1572864]);
  });
  it('isolates a malformed sibling and recovers v2 without overwriting it', async () => {
    const old = JSON.parse(JSON.stringify(active()));
    delete old.version;
    const raw = JSON.stringify([old, { id: 'bad' }]);
    mem.clear();
    mem.set('gtl_planner_plans_v2', raw);
    await state().init();
    expect(active().id).toBe(old.id);
    expect(state().plans.length).toBe(1);
    expect(state().storageNotice).toContain('隔离');
    expect(mem.get('gtl_planner_plans_v2')).toBe(raw);
    expect(product('polytetrafluoroethylene').netPerSec).toBeCloseTo(144);
  });
  it('keeps working if reads are denied by the storage provider', async () => {
    const deny = vi.spyOn(storage, 'getItem').mockImplementation(() => {
      throw Error('denied');
    });
    try {
      await state().init();
      expect(state().loadError).toBeNull();
      expect(state().storageNotice).toBeTruthy();
    } finally {
      deny.mockRestore();
    }
  });
  it('blocks unresolved materials and omits retired-only machines', () => {
    const ds = data(),
      r = ds.recipesById.get('gtceu:assembler/ulv_power_transformer')!;
    expect(run(r, ds.getDefaultMachineForRecipe(r), buildMachineConfig(ds, r)).valid).toBe(false);
    const convRecipe = ds.recipes.find((r) => r.t === 'gtceu:em_resonance_conversion_field')!;
    expect(ds.candidates(convRecipe).map((m) => m.id)).not.toContain('gtladditions:atomic_transmutation_core');
    expect(ds.getDefaultMachineForRecipe(convRecipe)?.id).toBe('gtladditions:subatomic_transmutatioon_core');
  });
});

describe('严格供料和回流标注', () => {
  it('keeps a disabled upstream machine from turning into an implicit source', () => {
    const p = active();
    const nodes = p.nodes.map((n) =>
      n.data.nodeType === 'machine' && n.data.recipeId.includes('tetrafluoroethylene_from_chloroform')
        ? { ...n, data: { ...n.data, voltageTier: 0, amps: 1 } }
        : n,
    );
    expect(solve({ ...p, nodes, strictEdges: true }).netOutputs.find((r) => r.isPinnedTarget)?.deficit).toBe(
      144,
    );
  });
  it('removes stale return markers when the forward path disappears', async () => {
    const { markFeedback } = await import('../engine/layout');
    const edges = active().edges;
    expect(markFeedback(edges).filter((e) => e.data.isCycle)).toHaveLength(2);
    expect(markFeedback(edges.filter((e) => e.data.isCycle)).some((e) => e.data.isCycle)).toBe(false);
  });
});

describe('示例跨模式复核', () => {
  it.each(['ptfe', 'platinum', 'radox'] as const)(
    'preserves target and power with strict edges on %s',
    (name) => {
      preset(name);
      const p = active(),
        strict = solve({ ...p, strictEdges: true });
      expect(strict.status).toBe('optimal');
      expect(strict.totalEUtConsumed).toBeCloseTo(result().totalEUtConsumed, 2);
      expect(strict.netOutputs.find((x) => x.isPinnedTarget)?.deficit).toBeCloseTo(0, 4);
    },
  );
  it('reports a deficit when no makeup oil can enter the Radox loop', () => {
    preset('radox');
    const p = active(),
      strict = solve({ ...p, strictEdges: true, supply: { ...p.supply, 'fluid:gtceu:oil': 'internal' } });
    expect(strict.status).toBe('feasible');
    expect(strict.netOutputs.find((x) => x.isPinnedTarget)?.deficit).toBeCloseTo(1440);
    expect(strict.warnings.some((w) => w.includes('拉多X') || w.includes('目标未达'))).toBe(true);
  });
  it('models vacuum_drying_furnace coil parallel for dehydrator and EBF overclock for vacuum_drying', () => {
    const dehyd = calc('vacuum_drying_furnace', 'dehydrator/crude_rhodium_metallic_powder', {
      voltageTier: 5,
      amps: 4,
      coilIndex: 4, // HSS-G 5400K -> 2^(5400/900) = 64
    });
    expect(dehyd.valid).toBe(true);
    expect(dehyd.caution).toBeUndefined();
    expect(dehyd.hatchParallel).toBe(64);
    expect(
      calc('vacuum_drying_furnace', 'vacuum_drying/chalcopyrite_front_pro', {
        voltageTier: 5,
        amps: 4,
        coilIndex: 2, // Nichrome 3600 + 300 = 3900 < 4500
      }).valid,
    ).toBe(false);
    const dry = calc('vacuum_drying_furnace', 'vacuum_drying/chalcopyrite_front_pro', {
      voltageTier: 5,
      amps: 4,
      coilIndex: 4, // HSS-G 5400 + 300 = 5700 >= 4500
    });
    expect(dry.valid).toBe(true);
    expect(dry.adjustedBaseDuration).toBe(Math.floor((2400 * 4500) / 5700));
  });
  it('solves the 65-machine full closed-loop Platinum Line in both global and strict modes without cycling', () => {
    const planPath = existsSync('platinum_line_full.json')
      ? 'platinum_line_full.json'
      : 'resources/data/platinum_line_full.json';
    const raw = readFileSync(planPath, 'utf8');
    expect(state().importPlanJson(raw).ok).toBe(true);
    const plan = active();
    const globalRes = result();
    expect(globalRes.status).toBe('optimal');
    expect(globalRes.warnings).toEqual([]);
    expect(Object.values(globalRes.nodes).filter((n) => n.machineCount > 0)).toHaveLength(65);

    const strictRes = solve({ ...plan, strictEdges: true });
    expect(strictRes.status).toBe('optimal');
    expect(strictRes.warnings).toEqual([]);
    expect(strictRes.totalMachineCount).toBe(globalRes.totalMachineCount);
    expect(strictRes.totalEUtConsumed).toBeCloseTo(globalRes.totalEUtConsumed, 1);

    for (const res of [globalRes, strictRes]) {
      const byId = (id: string) => res.resources.find((r) => r.resourceId === id)!;
      // All 6 PGM dusts + Cu/Ni/Au/Fe byproducts hit exact targets with zero deficit
      for (const metal of [
        'gtceu:platinum_dust',
        'gtceu:palladium_dust',
        'gtceu:rhodium_dust',
        'gtceu:ruthenium_dust',
        'gtceu:iridium_dust',
        'gtceu:osmium_dust',
        'gtceu:copper_dust',
        'gtceu:nickel_dust',
        'gtceu:gold_dust',
        'gtceu:iron_dust',
      ]) {
        expect(byId(metal).netPerSec).toBeGreaterThan(0);
        expect(byId(metal).deficit ?? 0).toBeCloseTo(0, 5);
      }
      // Closed-loop reagents have zero net consumption and zero external import
      for (const loopId of [
        'gtceu:calcium_dust',
        'gtceu:zinc_dust',
        'gtceu:potassium_dust',
        'gtceu:salt_dust',
        'gtceu:diluted_hydrochloric_acid',
        'gtceu:sulfuric_acid',
        'gtceu:nitric_acid',
        'gtceu:formic_acid',
      ]) {
        expect(byId(loopId).netPerSec).toBeCloseTo(0, 4);
        expect(byId(loopId).imported ?? 0).toBeCloseTo(0, 4);
      }
      // Only 4 external inputs required
      expect(res.netInputs.map((x) => x.resourceId).sort()).toEqual([
        'gtceu:carbon_dust',
        'gtceu:raw_bornite',
        'gtceu:raw_cooperite',
        'minecraft:water',
      ]);
    }
  });
});

describe('GTL 1.4.5.5 同步与新增机制验证', () => {
  it('includes 1.4.5.5 pattern_tape, packed_pattern_buffer, create_data injection, and reordered assembly slots', () => {
    const ds = data();
    expect(ds.catalog.items['gtlcore:pattern_tape']?.n).toBe('样板打包胶带');
    expect(ds.catalog.items['gtlcore:packed_pattern_buffer']?.n).toBe('已打包的样板包裹');
    expect(ds.recipesById.get('gtlcore:pattern_tape')?.io?.[0]).toMatchObject({
      id: 'gtlcore:pattern_tape',
      n: 1,
    });
    const createData = ds.recipesById.get('gtladditions:arcanic_astral_injection/create_data')!;
    expect(createData.t).toBe('gtceu:arcanic_astral_injection');
    expect(createData.d).toBe(200);
    expect(createData.io?.[0]).toMatchObject({ id: 'gtladditions:create_data', n: 1 });

    const shielding = ds.recipesById.get('gtladditions:assembly_line/shielding_machine_casing')!;
    expect(shielding.ii?.map((x) => x.id)).toEqual([
      'gtladditions:temporal_anchor_field_casing',
      'kubejs:force_field_glass',
      'gtladditions:extreme_density_casing',
      'gtceu:astraltitanium_frame',
      'gtceu:dense_hypogen_plate',
      'gtceu:dense_attuned_tengam_plate',
      'gtceu:neutron_reflector',
      'kubejs:quantumchromodynamic_protective_plating',
      'gtceu:long_spacetime_rod',
      'gtceu:eternity_foil',
      'gtceu:attuned_tengam_ring',
      'gtceu:long_white_dwarf_mtter_rod',
      'gtceu:echoite_hex_wire',
      'gtceu:infinity_hex_wire',
    ]);
    const armillary = ds.recipesById.get('gtladditions:suprachronal_assembly_line/arcanic_armillary')!;
    expect(armillary.ii?.[0].id).toBe('gtladditions:arcanic_astrograph');
    expect(armillary.fi?.map((x) => x.id)).toEqual([
      'gtladditions:phonon_medium',
      'gtceu:cosmic',
      'gtceu:magnetohydrodynamicallyconstrainedstarmatter',
      'gtladditions:proto_matter',
    ]);
  });

  it('supports =exact terminal search and @mod namespace filtering', () => {
    const ds = data();
    const exactPt = ds.searchResources('=铂粉');
    expect(exactPt).toHaveLength(1);
    expect(exactPt[0].id).toBe('gtceu:platinum_dust');
    const gtlcoreTape = ds.searchResources('@gtlcore 打包');
    expect(gtlcoreTape.map((x) => x.id)).toContain('gtlcore:pattern_tape');
    expect(gtlcoreTape.every((x) => x.id.startsWith('gtlcore:'))).toBe(true);
    expect(ds.searchResources('=样板打包胶带').map((x) => x.id)).toEqual(['gtlcore:pattern_tape']);
  });

  it('models arcanic_armillary astral array parallel + output probability and high-amp laser recipes', () => {
    const ds = data();
    const mArm = ds.machinesById.get('gtladditions:arcanic_armillary')!;
    const rCreate = ds.recipesById.get('gtladditions:arcanic_astral_injection/create_data')!;
    const p0 = run(rCreate, mArm, { ...buildMachineConfig(ds, rCreate, mArm.id), astralArrayCount: 0 });
    expect(p0.valid).toBe(true);
    expect(p0.hatchParallel).toBe(2048);
    expect(p0.outputMultiplier).toBeCloseTo(0.3, 6);

    const pFull = run(rCreate, mArm, {
      ...buildMachineConfig(ds, rCreate, mArm.id),
      astralArrayCount: 42432,
    });
    expect(pFull.valid).toBe(true);
    expect(pFull.outputMultiplier).toBeCloseTo(1.0, 6);
    expect(pFull.hatchParallel).toBeGreaterThan(2048);

    // High-amp (>2^53 EU/t capable) suprachronal_assembly_line recipe auto-picks 1MA MAX
    const rMakeArm = ds.recipesById.get('gtladditions:suprachronal_assembly_line/arcanic_armillary')!;
    const cfgMakeArm = buildMachineConfig(ds, rMakeArm);
    expect(cfgMakeArm.amps).toBe(1048576);
    expect(run(rMakeArm, ds.machinesById.get(cfgMakeArm.machineId), cfgMakeArm).valid).toBe(true);

    // >64A MAX assembler recipe routes to laser-capable mage_assembler instead of non-laser large_assembler
    const rFishbig = ds.recipesById.get('kubejs:assembler/fishbig_body')!;
    const cfgFishbig = buildMachineConfig(ds, rFishbig);
    expect(cfgFishbig.machineId).toBe('gtceu:mage_assembler');
    expect(cfgFishbig.amps).toBe(65536);
    expect(run(rFishbig, ds.machinesById.get(cfgFishbig.machineId), cfgFishbig).valid).toBe(true);
  });

  it('validates DTPF Uruium 273K stellar_forge rule, rocket engines, and chanced-input negative tier boost', () => {
    const ds = data();
    // DTPF stellar_forge requires Uruium coil (index 16, 273K)
    const rStellar = ds.recipes.find((r) => r.t === 'gtceu:stellar_forge')!;
    const cfgStellar = buildMachineConfig(
      ds,
      rStellar,
      'gtceu:dimensionally_transcendent_plasma_forge',
    );
    expect(cfgStellar.coilIndex).toBe(16);
    const mDtpf = ds.machinesById.get('gtceu:dimensionally_transcendent_plasma_forge')!;
    expect(run(rStellar, mDtpf, cfgStellar).valid).toBe(true);
    expect(run(rStellar, mDtpf, { ...cfgStellar, coilIndex: 15 }).valid).toBe(false);

    // Singleblock rocket engine generator
    const rRocket = ds.recipes.find((r) => r.t === 'gtceu:rocket_engine')!;
    const cfgRocket = buildMachineConfig(ds, rRocket);
    const pRocket = run(rRocket, ds.machinesById.get(cfgRocket.machineId), cfgRocket);
    expect(pRocket.valid).toBe(true);
    expect(pRocket.generatedEUt).toBeGreaterThan(0);

    // Negative tierChanceBoost (-100/tier) on glacio_spirit in gtceu:distort/stem_cells
    state().createPlan('stem-cell-boost');
    const rStem = ds.recipesById.get('gtceu:distort/stem_cells')!;
    state().addRecipeNode(rStem, { machineId: 'gtceu:chemical_distort' });
    const node = active().nodes[0];
    state().updateMachineConfig(node.id, { voltageTier: 14, amps: 256, pinnedCount: 1 });
    const solvedNode = result().nodes[node.id];
    const spiritRate = solvedNode.inputRates['item:kubejs:glacio_spirit'];
    // Base recipe tier is LuV (6), ch=8300 (83%), b=-100 (-1%/tier); at MAX (14) -> 8 boost tiers -> 83% - 8% = 75% per craft
    expect(spiritRate / solvedNode.physics.craftsPerSec).toBeCloseTo(0.75, 6);
  });

  it('supports full multi-ingredient selection for space_essence vein essences, preferInputId, inputChoices, and live tags', () => {
    const ds = data();
    const rSpace = ds.recipesById.get('kubejs:incubator/space_essence')!;
    expect(rSpace).toBeDefined();
    const slot0 = rSpace.ii![0];
    expect(slot0.tag).toBe('kubjes:vein_essence');
    expect(slot0.alts?.length).toBe(40);
    expect(slot0.alts).toContain('kubejs:oilsands_vein_essence');
    expect(slot0.alts).toContain('kubejs:magnetite_vein_ow_essence');
    expect(slot0.alts).toContain('kubejs:certus_quartz_essence');
    expect(slot0.alts).not.toContain('kubejs:space_essence');
    // Usage lookup from oilsands_vein_essence finds space_essence
    expect(ds.getRecipesUsing('item', 'kubejs:oilsands_vein_essence').some((r) => r.id === rSpace.id)).toBe(true);

    // 1. Explicit inputChoices on addRecipeNode selects oilsands_vein_essence
    state().createPlan('space-essence-explicit');
    state().addRecipeNode(rSpace, { inputChoices: { 0: 'kubejs:oilsands_vein_essence' } });
    state().setTargetRate('item', 'kubejs:space_essence', 1);
    let sol = result();
    expect(sol.netInputs.some((x) => x.resourceId === 'kubejs:oilsands_vein_essence')).toBe(true);
    expect(sol.nodes[active().nodes[0].id].inputRates['item:kubejs:oilsands_vein_essence']).toBeGreaterThan(0);

    // 2. Switching choice via updateMachineConfig updates solver inputs immediately
    state().updateMachineConfig(active().nodes[0].id, {
      inputChoices: { 0: 'kubejs:magnetite_vein_ow_essence' },
    });
    sol = result();
    expect(sol.netInputs.some((x) => x.resourceId === 'kubejs:magnetite_vein_ow_essence')).toBe(true);
    expect(sol.netInputs.some((x) => x.resourceId === 'kubejs:oilsands_vein_essence')).toBe(false);

    // 3. preferInputId (Usage-mode add) binds slot 0 automatically
    state().createPlan('space-essence-prefer');
    state().addRecipeNode(rSpace, { preferInputId: 'kubejs:oilsands_vein_essence' });
    state().setTargetRate('item', 'kubejs:space_essence', 1);
    sol = result();
    expect(sol.netInputs.some((x) => x.resourceId === 'kubejs:oilsands_vein_essence')).toBe(true);

    // 4. applyLiveTags augments tag-based circuit alternatives & usage index
    const circuitRecipe = ds.recipes.find((r) => r.ii?.some((x) => x.tag === 'gtceu:circuits/iv'));
    expect(circuitRecipe).toBeDefined();
    const added = ds.applyLiveTags({
      'gtceu:circuits/iv': [
        'gtceu:micro_processor_mainframe',
        'gtceu:nano_processor_computer',
        'gtceu:quantum_processor_assembly',
        'gtceu:crystal_processor',
      ],
    });
    expect(added).toBeGreaterThan(0);
    const cSlot = circuitRecipe!.ii!.find((x) => x.tag === 'gtceu:circuits/iv')!;
    expect(cSlot.alts).toContain('gtceu:crystal_processor');
    expect(ds.getRecipesUsing('item', 'gtceu:crystal_processor').includes(circuitRecipe!)).toBe(true);
    // Explicit inputChoices clears inferred-tag caution on space_essence
    const spaceCfg = buildMachineConfig(ds, rSpace);
    const spacePicked = { ...spaceCfg, inputChoices: { 0: 'kubejs:oilsands_vein_essence' } };
    const spacePhys = run(resolveInputs(rSpace, spacePicked)!, ds.machinesById.get(spacePicked.machineId), spacePicked);
    expect(spacePhys.valid).toBe(true);
    expect(spacePhys.caution).toBeUndefined();
  });

  it('supports em_resonance_conversion_field recipes with Subatomic Transmutation Core and Block Conversion Rooms', () => {
    const ds = data();
    const rEssenceBlock = ds.recipesById.get('gtladditions:em_resonance_conversion_field/block.kubejs.essence_block')!;
    expect(rEssenceBlock).toBeDefined();

    // UHV+ defaults to Subatomic Transmutation Core (Titansteel 14400K, UHV 1,966,080 EU/t)
    const candsMax = ds.candidates(rEssenceBlock, 14).map((m) => m.id);
    expect(candsMax).toContain('gtladditions:subatomic_transmutatioon_core');
    expect(candsMax).toContain('gtceu:large_block_conversion_room');
    expect(candsMax).toContain('gtceu:block_conversion_room');
    const cfgSub = buildMachineConfig(ds, rEssenceBlock, undefined, 14);
    expect(cfgSub.machineId).toBe('gtladditions:subatomic_transmutatioon_core');
    expect(cfgSub.coilIndex).toBe(9);
    expect(cfgSub.voltageTier).toBe(9);
    const mSub = ds.machinesById.get(cfgSub.machineId)!;
    const pCard1 = run(rEssenceBlock, mSub, cfgSub);
    expect(pCard1.valid).toBe(true);
    expect(pCard1.actualDuration).toBe(60);
    expect(pCard1.totalParallel).toBe(144 * 144);
    expect(pCard1.actualEUt).toBe(1966080);
    // Card 2 (高速转换卡): 40t, floor(144^3.5)
    const pCard2 = run(rEssenceBlock, mSub, { ...cfgSub, moduleTier: 2 });
    expect(pCard2.actualDuration).toBe(40);
    expect(pCard2.totalParallel).toBe(Math.trunc(Math.pow(144, 3.5)));
    // Coil below Titansteel fails
    expect(run(rEssenceBlock, mSub, { ...cfgSub, coilIndex: 8 }).valid).toBe(false);

    // EV (tier 4) defaults to Large Block Conversion Room
    const cfgRoom = buildMachineConfig(ds, rEssenceBlock, undefined, 4);
    expect(cfgRoom.machineId).toBe('gtceu:large_block_conversion_room');
    const mRoom = ds.machinesById.get(cfgRoom.machineId)!;
    const pRoomStd = run(rEssenceBlock, mRoom, cfgRoom);
    expect(pRoomStd.valid).toBe(true);
    expect(pRoomStd.actualDuration).toBe(20);
    expect(pRoomStd.totalParallel).toBe(4 * 64 - 7);
    const pRoomFast = run(rEssenceBlock, mRoom, { ...cfgRoom, moduleTier: 2 });
    expect(pRoomFast.totalParallel).toBe(15552);

    // Adding essence_block conversion to a plan succeeds, passes validatePlan, and solves cleanly
    state().createPlan('essence-block-conv');
    state().addRecipeNode(rEssenceBlock);
    expect(ds.machinesById.get('gtladditions:subatomic_transmutatioon_core')?.types).toContain(
      'gtceu:em_resonance_conversion_field',
    );
    state().setTargetRate('item', 'kubejs:essence_block', 100);
    const sol = result();
    expect(sol.status).toBe('optimal');
    expect(sol.netInputs.some((x) => x.resourceId === 'minecraft:bone_block')).toBe(true);
  });

  it('models standard and advanced Space Elevator modules with host voltage reduction and MK1/MK2 power modules', () => {
    const ds = data();
    // Standard assembler_module: UV(8)->100%, UIV(11)->0.8^3=51.2%, MK5 -> 4^4=256 parallel
    const rAsm = ds.recipesById.get('kubejs:assembler_module/space_drone_mk3')!;
    expect(rAsm).toBeDefined();
    const cfgStd = buildMachineConfig(ds, rAsm, 'gtceu:assembler_module', 14);
    expect(cfgStd.elevatorTier).toBeGreaterThanOrEqual(8);
    expect(cfgStd.moduleTier).toBeGreaterThanOrEqual(Number(rAsm.data?.SEPMTier ?? 1));
    const mStd = ds.machinesById.get('gtceu:assembler_module')!;
    const pUv = run(rAsm, mStd, { ...cfgStd, elevatorTier: 8, moduleTier: 5, voltageTier: 11, amps: 16 });
    const pUiv = run(rAsm, mStd, { ...cfgStd, elevatorTier: 11, moduleTier: 5, voltageTier: 11, amps: 16 });
    expect(pUv.valid && pUiv.valid).toBe(true);
    expect(pUiv.adjustedBaseDuration).toBe(Math.max(1, Math.floor(rAsm.d * 0.8 ** 3)));
    expect(pUiv.craftsPerSec).toBeGreaterThan(pUv.craftsPerSec);
    // Below required SEPMTier fails
    expect(run(rAsm, mStd, { ...cfgStd, elevatorTier: 8, moduleTier: 1 }).valid).toBe(false);

    // Advanced astral_convergence_nexus: host voltage scales BOTH duration & EU (0.8^(host-8)),
    // MK1 host = 8^(MK-1) per thread, MK2 host = 12^(MK-1) per thread
    const mAdv = ds.machinesById.get('gtladditions:astral_convergence_nexus')!;
    const cfgAdv = buildMachineConfig(ds, rAsm, 'gtladditions:astral_convergence_nexus', 14);
    const pAdvUv = run(rAsm, mAdv, { ...cfgAdv, elevatorTier: 8, moduleTier: 3, elevatorMk2: false, voltageTier: 11, amps: 256, batchSize: 100 });
    const pAdvMax = run(rAsm, mAdv, { ...cfgAdv, elevatorTier: 14, moduleTier: 3, elevatorMk2: false, voltageTier: 11, amps: 256, batchSize: 100 });
    expect(pAdvUv.valid && pAdvMax.valid).toBe(true);
    expect(pAdvMax.actualEUt * pAdvMax.actualDuration).toBeLessThan(pAdvUv.actualEUt * pAdvUv.actualDuration);
    // MK1 max parallel at MK3 = 8^2 * 128 = 8192; MK2 max parallel at MK3 = 12^2 * 128 = 18432
    expect(run(rAsm, mAdv, { ...cfgAdv, elevatorTier: 10, moduleTier: 3, elevatorMk2: false, voltageTier: 14, amps: 1024, batchSize: 10000 }).valid).toBe(false);
    expect(run(rAsm, mAdv, { ...cfgAdv, elevatorTier: 10, moduleTier: 3, elevatorMk2: true, voltageTier: 14, amps: 1024, batchSize: 10000 }).valid).toBe(true);

    // Advanced nebula_reaper on drilling_module
    const rDrill = ds.recipesById.get('gtceu:drilling_module/62_space_fluid_19')!;
    const mReaper = ds.machinesById.get('gtladditions:nebula_reaper')!;
    const cfgReaper = buildMachineConfig(ds, rDrill, 'gtladditions:nebula_reaper', 14);
    const pReaper = run(rDrill, mReaper, { ...cfgReaper, elevatorTier: 13, moduleTier: 4, elevatorMk2: true, voltageTier: 13, amps: 256 });
    expect(pReaper.valid).toBe(true);
    expect(pReaper.totalParallel).toBeGreaterThan(1);
  });
});

