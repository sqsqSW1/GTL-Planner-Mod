import { beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { GtlDataset } from '../engine/dataset';
import {
  applyConfirmExpansionBuilt,
  buildSavedExpansionPlan,
  computeExpansionAnalysis,
  createExpansionReader,
  type ExpansionPreviewDraft,
} from '../engine/expansion';
import { solveProductionPlan } from '../engine/lpSolver';
import { buildMachineConfig } from '../store/plannerStore';
import { validatePlan } from '../store/validation';
import { linkedPower, suggestDefaultHatches } from '../engine/hatches';
import type { GtlCatalog, CatalogRecipe, SavedPlan, MachineNodeConfig } from '../types/gtl';

let ds: GtlDataset;

function buildRadox7StepPlan(targetRate = 1000, builtCounts?: Array<number | null>): SavedPlan {
  const nodes: SavedPlan['nodes'] = [];
  const specs: Array<[string, string, number, number, number, number, number]> = [
    ['electrolyzer/purified_xenoxene', 'large_electrolyzer', 12, 2, 8192, 1, 0],
    ['mixer/enriched_xenoxene', 'large_mixer', 12, 2, 1024, 1, 0],
    ['pyrolyse_oven/rawradox1', 'large_pyrolyse_oven', 12, 16, 1024, 2, 13],
    ['distillation_tower/rawradox', 'large_distillery', 12, 16, 16384, 2, 0],
    ['cracker/crackedradox', 'large_cracker', 12, 16, 16384, 2, 13],
    ['distillation_tower/radox_gas', 'large_distillery', 12, 4, 4096, 1, 0],
    ['gtladditions:qft/radox_easy', 'qft', 14, 16384, 18, 1, 0],
  ];
  specs.forEach(([rec, mach, tier, amps, lim, cnt, coil], idx) => {
    const rid = rec.includes(':') ? rec : 'gtceu:' + rec;
    const r = ds.recipesById.get(rid)!;
    const m = ds.machinesById.get('gtceu:' + mach)!;
    const cfg = buildMachineConfig(ds, r, m.id);
    Object.assign(cfg, { voltageTier: tier, amps: amps * cnt, parallelLimit: lim, coilIndex: coil, hatchCount: cnt });
    Object.assign(cfg, suggestDefaultHatches(ds.catalog, m, cfg));
    if (cfg.energyHatchId) cfg.energyLinked = { id: cfg.energyHatchId, count: cfg.energyHatchCount! };
    if (cfg.laserHatchId) cfg.laserLinked = { id: cfg.laserHatchId, count: cfg.laserHatchCount! };
    const sup = linkedPower(cfg);
    if (sup) Object.assign(cfg, { voltageTier: sup.tier, amps: sup.amps, hatchCount: sup.count });
    if (builtCounts !== undefined) cfg.builtCount = builtCounts[idx];
    nodes.push({ id: `n_${idx}`, type: 'machineNode', position: { x: idx * 400, y: 0 }, data: cfg });
  });

  // Wire matching ports
  const edges: SavedPlan['edges'] = [
    { id: 'e0', source: 'n_0', target: 'n_1', data: { resourceKind: 'fluid', resourceId: 'gtceu:purified_xenoxene' } },
    { id: 'e1', source: 'n_1', target: 'n_2', data: { resourceKind: 'fluid', resourceId: 'gtceu:enriched_xenoxene' } },
    { id: 'e2', source: 'n_2', target: 'n_3', data: { resourceKind: 'fluid', resourceId: 'gtceu:rawradox' } },
    { id: 'e3', source: 'n_3', target: 'n_0', data: { resourceKind: 'fluid', resourceId: 'gtceu:oil', isCycle: true } },
    { id: 'e4', source: 'n_3', target: 'n_4', data: { resourceKind: 'fluid', resourceId: 'gtceu:superlightradox' } },
    { id: 'e5', source: 'n_4', target: 'n_5', data: { resourceKind: 'fluid', resourceId: 'gtceu:crackedradox' } },
    { id: 'e6', source: 'n_5', target: 'n_1', data: { resourceKind: 'fluid', resourceId: 'gtceu:radox_gas', isCycle: true } },
    { id: 'e7', source: 'n_5', target: 'n_6', data: { resourceKind: 'fluid', resourceId: 'gtceu:radox_gas' } },
  ];

  return validatePlan(
    {
      id: 'radox_base',
      name: '拉多 X 七步测试线',
      version: 3,
      updatedAt: 1,
      supply: {
        'fluid:gtceu:oil': 'external',
        'fluid:gtceu:purified_xenoxene': 'internal',
        'fluid:gtceu:enriched_xenoxene': 'internal',
        'fluid:gtceu:rawradox': 'internal',
        'fluid:gtceu:superlightradox': 'internal',
        'fluid:gtceu:crackedradox': 'internal',
        'fluid:gtceu:radox_gas': 'internal',
      },
      nodes,
      edges,
      targets: [{ key: 'fluid:gtceu:radox', resourceKind: 'fluid', resourceId: 'gtceu:radox', ratePerSec: targetRate, mode: 'output' }],
      voidedResources: [],
    },
    ds,
  );
}

beforeAll(() => {
  const root = path.resolve(__dirname, '../..');
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'resources/data/gtl-catalog.json'), 'utf8')) as GtlCatalog;
  const recipes = JSON.parse(fs.readFileSync(path.join(root, 'resources/data/gtl-recipes.json'), 'utf8')) as CatalogRecipe[];
  ds = new GtlDataset(catalog, recipes);
});

describe('v0.4.0 Smart Expansion Engine', () => {
  it('reproduces all 5 Radox 7-step scenarios within 0.001 L/s across AE-shared and strict-edges modes, plus reverse 11->1000', () => {
    const scenarios: Array<{ built: number[]; total: number; maxOut: number; deficit: number; bnIdx: number }> = [
      { built: [1, 1, 3, 1, 1, 1, 1], total: 9, maxOut: 1137.708, deficit: 302.292, bnIdx: 3 },
      { built: [1, 1, 4, 1, 1, 1, 1], total: 10, maxOut: 1137.708, deficit: 302.292, bnIdx: 3 },
      { built: [1, 1, 3, 2, 1, 1, 1], total: 10, maxOut: 1365.0, deficit: 75.0, bnIdx: 2 },
      { built: [1, 1, 4, 2, 1, 1, 1], total: 11, maxOut: 1456.333, deficit: 0.0, bnIdx: 4 },
      { built: [1, 1, 4, 2, 2, 1, 1], total: 12, maxOut: 1517.037, deficit: 0.0, bnIdx: 0 },
    ];

    for (const strictEdges of [false, true]) {
      for (const sc of scenarios) {
        const plan = buildRadox7StepPlan(1440, sc.built);
        plan.strictEdges = strictEdges;
        const capRes = solveProductionPlan(
          { ...plan, solveMode: 'capacity' },
          { recipesById: ds.recipesById, machinesById: ds.machinesById },
        );
        expect(capRes.capacity?.totalBuiltMachines).toBe(sc.total);
        expect(Math.abs((capRes.capacity?.primaryOutputs[0]?.ratePerSec ?? 0) - sc.maxOut)).toBeLessThanOrEqual(0.001);
        expect(Math.abs((capRes.capacity?.primaryOutputs[0]?.deficit ?? 0) - sc.deficit)).toBeLessThanOrEqual(0.001);
        expect(capRes.capacity?.bottlenecks[0]?.id).toBe(`n_${sc.bnIdx}`);
        // Internal intermediates must NEVER be imported
        for (const intId of ['purified_xenoxene', 'enriched_xenoxene', 'rawradox', 'superlightradox', 'crackedradox', 'radox_gas']) {
          const r = capRes.resources.find((x) => x.key === `fluid:gtceu:${intId}`);
          expect(r?.imported ?? 0).toBeLessThan(1e-8);
        }
      }

      // Expansion order & incremental BOM from 9 built [1,1,3,1,1,1,1] -> 1440 L/s
      const base9 = buildRadox7StepPlan(1000, [1, 1, 3, 1, 1, 1, 1]);
      base9.strictEdges = strictEdges;
      const draft: ExpansionPreviewDraft = {
        planId: base9.id,
        targets: [{ key: 'fluid:gtceu:radox', resourceKind: 'fluid', resourceId: 'gtceu:radox', ratePerSec: 1440, mode: 'output' }],
        builtOverrides: Object.fromEntries(base9.nodes.map((n, i) => [n.id, [1, 1, 3, 1, 1, 1, 1][i]])),
        selectedCandidateId: null,
        candidateFilter: 'balanced',
        focusNodeId: null,
        confirmReuseRemoved: false,
        operatingView: 'target',
      };
      const exp = computeExpansionAnalysis(base9, ds, draft)!;
      expect(exp).not.toBeNull();
      expect(exp.totalBuiltKnown).toBe(9);
      expect(exp.totalRequired).toBe(11);
      expect(exp.totalAdded).toBe(2);
      expect(exp.totalExpanded).toBe(11);
      expect(exp.allPostTargetsMet).toBe(true);
      expect(exp.canConfirmOrder).toBe(true);

      // Step 1 MUST be first distillation (n_3), Step 2 MUST be pyrolyse (n_2); cracker (n_4) is NOT added!
      expect(exp.recommendedSequence).toHaveLength(2);
      expect(exp.recommendedSequence[0].nodeIds).toEqual(['n_3']);
      expect(exp.recommendedSequence[0].afterMaxRate).toBeCloseTo(1365.0, 3);
      expect(exp.recommendedSequence[1].nodeIds).toEqual(['n_2']);
      expect(exp.recommendedSequence[1].afterMaxRate).toBeCloseTo(1456.333, 3);
      expect(exp.nodes['n_4'].addedCount).toBe(0);
      expect(exp.nodes['n_3'].addedCount).toBe(1);
      expect(exp.nodes['n_5'].addedCount).toBe(0); // Second distillery (same machineId!) kept separate at +0

      // Trial +1 on pyrolyse first gives +0 gain
      const pyroTrial = exp.trialRanking.find((t) => t.nodeIds[0] === 'n_2')!;
      expect(pyroTrial.gainPerSec).toBe(0);

      // Incremental BOM only lists the +2 machines and their 7 component item types (not 11 machines)
      const craft = exp.incrementalBom.partsToCraft;
      expect(exp.incrementalBom.orderItemTypes).toBe(7);
      expect(craft.find((x) => x.id === 'gtceu:large_pyrolyse_oven')?.count).toBe(1);
      expect(craft.find((x) => x.id === 'gtceu:large_distillery')?.count).toBe(1);
      expect(craft.find((x) => x.id === 'gtceu:uxv_energy_input_hatch_16a')?.count).toBe(4);
      expect(craft.find((x) => x.id === 'gtceu:auto_maintenance_hatch')?.count).toBe(2);
      expect(craft.find((x) => x.id === 'kubejs:infinity_coil_block')?.count).toBe(72);
      expect(craft.find((x) => x.id === 'gtceu:zpm_parallel_hatch')?.count).toBe(1);
      expect(craft.find((x) => x.id === 'gtceu:uhv_parallel_hatch')?.count).toBe(1);

      // Reverse: 11 built machines, target lowered to 1000 L/s -> 0 added, retains 11 surplus, blocks empty order
      const rev11 = buildRadox7StepPlan(1000, [1, 1, 4, 2, 1, 1, 1]);
      rev11.strictEdges = strictEdges;
      const revExp = computeExpansionAnalysis(rev11, ds, null)!;
      expect(revExp.totalAdded).toBe(0);
      expect(revExp.totalExpanded).toBe(11);
      expect(revExp.nodes['n_2'].surplusCount).toBe(1);
      expect(revExp.nodes['n_3'].surplusCount).toBe(1);
      expect(revExp.incrementalBom.partsToCraft).toHaveLength(0);
      expect(revExp.canConfirmOrder).toBe(false);
    }
  });

  it('distinguishes empty (unknown) vs 0 (unbuilt) builtCount, blocks estimated orders, and avoids fake percentages', () => {
    // Unknown builtCount on pyrolyse (null)
    const planUnk = buildRadox7StepPlan(1440, [1, 1, null, 2, 1, 1, 1]);
    const expUnk = computeExpansionAnalysis(planUnk, ds, null)!;
    expect(expUnk.hasUnknownBuilt).toBe(true);
    expect(expUnk.unknownBuiltNodeIds).toEqual(['n_2']);
    expect(expUnk.estimatedAddedMin).toBe(0);
    expect(expUnk.estimatedAddedMax).toBe(4);
    expect(expUnk.canConfirmOrder).toBe(false);
    expect(expUnk.nodes['n_2'].currentCapUtil.hasPercent).toBe(false);
    expect(expUnk.nodes['n_2'].currentCapUtil.statusText).toContain('未填');

    // Explicit 0 builtCount on pyrolyse (confirmed unbuilt)
    const planZero = buildRadox7StepPlan(1440, [1, 1, 0, 2, 1, 1, 1]);
    const expZero = computeExpansionAnalysis(planZero, ds, null)!;
    expect(expZero.hasUnknownBuilt).toBe(false);
    expect(expZero.targets[0].currentMaxRate).toBe(0);
    expect(expZero.nodes['n_2'].addedCount).toBe(4);
    expect(expZero.nodes['n_2'].currentCapUtil.hasPercent).toBe(false);
    expect(expZero.nodes['n_2'].currentCapUtil.statusText).toContain('未建');
    expect(expZero.canConfirmOrder).toBe(true);
  });

  it('handles dual bottlenecks (combo +1), external supply caps, multi-target checks, and lock conflicts', () => {
    // Dual bottleneck: both n_2 (0 built) and n_3 (0 built) block output simultaneously -> single +1 gives 0, combo +1 gives > 0
    const dualZero = buildRadox7StepPlan(1440, [1, 1, 0, 0, 1, 1, 1]);
    const expDual = computeExpansionAnalysis(dualZero, ds, null)!;
    expect(expDual.trialRanking.every((t) => t.gainPerSec === 0)).toBe(true);
    expect(expDual.comboTrials.length).toBeGreaterThan(0);
    expect(expDual.comboTrials[0].nodeIds.sort()).toEqual(['n_2', 'n_3']);
    expect(expDual.comboTrials[0].gainPerSec).toBeGreaterThan(300);

    // External supply cap: oil capped at 100,000 L/s (1440 Radox needs 115,200 L/s oil -> shortfall 15,200 L/s)
    const oilCapped = buildRadox7StepPlan(1440, [1, 1, 4, 2, 1, 1, 1]);
    oilCapped.targets.push({
      key: 'fluid:gtceu:oil',
      resourceKind: 'fluid',
      resourceId: 'gtceu:oil',
      ratePerSec: 100000,
      mode: 'input',
    });
    const expCap = computeExpansionAnalysis(oilCapped, ds, null)!;
    expect(expCap.blockedByExternalSupply).toBe(true);
    expect(expCap.allPostTargetsMet).toBe(false);
    const oilSf = expCap.externalShortfalls.find((s) => s.key === 'fluid:gtceu:oil')!;
    expect(oilSf).toBeDefined();
    expect(oilSf.shortfall).toBeCloseTo(15200, 2);

    // Lock conflict: n_6 (QFT) locked to pinnedCount = 2 while builtCount = 1
    const lockPlan = buildRadox7StepPlan(1440, [1, 1, 4, 2, 1, 1, 1]);
    (lockPlan.nodes[6].data as MachineNodeConfig).pinnedCount = 2;
    const expLock = computeExpansionAnalysis(lockPlan, ds, null)!;
    expect(expLock.lockConflicts.some((c) => c.nodeId === 'n_6')).toBe(true);

    // Multi-target verification: add an independent second machine producing PTFE (met) while Radox is short (unmet)
    const multiPlan = buildRadox7StepPlan(1440, [1, 1, 3, 1, 1, 1, 1]);
    const ptfeRec = ds.recipesById.get('gtceu:chemical_reactor/ptfe_from_oxygen')!;
    const ptfeCfg = buildMachineConfig(ds, ptfeRec, 'gtceu:large_chemical_reactor');
    ptfeCfg.builtCount = 2;
    multiPlan.nodes.push({ id: 'n_ptfe', type: 'machineNode', position: { x: 0, y: 500 }, data: ptfeCfg });
    multiPlan.targets.push({
      key: 'fluid:gtceu:polytetrafluoroethylene',
      resourceKind: 'fluid',
      resourceId: 'gtceu:polytetrafluoroethylene',
      ratePerSec: 144,
      mode: 'output',
    });
    const expMulti = computeExpansionAnalysis(multiPlan, ds, null)!;
    const radoxCheck = expMulti.targets.find((t) => t.key === 'fluid:gtceu:radox')!;
    const ptfeCheck = expMulti.targets.find((t) => t.key === 'fluid:gtceu:polytetrafluoroethylene')!;
    expect(radoxCheck.currentMet).toBe(false);
    expect(ptfeCheck.currentMet).toBe(true);
    expect(expMulti.allCurrentTargetsMet).toBe(false);
    expect(expMulti.allPostTargetsMet).toBe(true);
  });

  it('compares P1 equipment upgrades, filters by fewer_machines / low_power, separates reusable & removed parts, and completes save-as -> confirm-built lifecycle', () => {
    // 10 built [1,1,3,2,1,1,1]: pyrolyse (n_2, built=3) is the sole remaining bottleneck (1365 vs 1440 L/s)
    const base10 = buildRadox7StepPlan(1440, [1, 1, 3, 2, 1, 1, 1]);
    const origSnapshot = JSON.stringify(base10);

    const draftFewer: ExpansionPreviewDraft = {
      planId: base10.id,
      targets: base10.targets,
      builtOverrides: Object.fromEntries(base10.nodes.map((n) => [n.id, (n.data as MachineNodeConfig).builtCount ?? null])),
      selectedCandidateId: null,
      candidateFilter: 'fewer_machines',
      focusNodeId: 'n_2',
      confirmReuseRemoved: false,
      operatingView: 'target',
    };
    const expFewer = computeExpansionAnalysis(base10, ds, draftFewer)!;
    // Top candidate under fewer_machines should upgrade power/voltage on the 3 existing pyrolyse ovens (+0 new machines, meets 1440!)
    const topUpgrade = expFewer.candidates[0];
    expect(topUpgrade.supported).toBe(true);
    expect(topUpgrade.meetsAllTargets).toBe(true);
    expect(topUpgrade.addedMachinesCount).toBe(0);
    expect(expFewer.recommendationBasis).toContain('少建机器优先');
    // Reusable parts must retain 3 controllers, 3 maintenance hatches, 3 ZPM parallel hatches, and 216 infinity coils; removed parts list 6 old UXV 16A energy hatches!
    expect(topUpgrade.partsReusable.find((x) => x.id === 'gtceu:large_pyrolyse_oven')?.count).toBe(3);
    expect(topUpgrade.partsReusable.find((x) => x.id === 'kubejs:infinity_coil_block')?.count).toBe(216);
    expect(topUpgrade.partsRemoved.find((x) => x.id === 'gtceu:uxv_energy_input_hatch_16a')?.count).toBe(6);
    expect(topUpgrade.partsToCraft.some((x) => x.id === 'gtceu:large_pyrolyse_oven')).toBe(false);

    // Original plan remains completely unmutated
    expect(JSON.stringify(base10)).toBe(origSnapshot);

    // Save as expansion plan with this selected upgrade candidate, then confirm built -> 0 remaining order
    const selectedDraft: ExpansionPreviewDraft = { ...draftFewer, selectedCandidateId: topUpgrade.id };
    const savedExp = buildSavedExpansionPlan(base10, ds, selectedDraft, '拉多X 零加机升压扩建');
    expect(JSON.stringify(base10)).toBe(origSnapshot);
    expect(savedExp.expansionMeta?.pendingBuild).toBe(true);
    const reloadedAnalysis = computeExpansionAnalysis(savedExp, ds, null)!;
    expect(reloadedAnalysis.incrementalBom.orderItemTypes).toBeGreaterThan(0);
    expect(reloadedAnalysis.canConfirmOrder).toBe(true);

    const afterBuilt = applyConfirmExpansionBuilt(savedExp, ds);
    expect(afterBuilt.expansionMeta?.pendingBuild).toBe(false);
    const postBuiltAnalysis = computeExpansionAnalysis(afterBuilt, ds, null)!;
    expect(postBuiltAnalysis.totalAdded).toBe(0);
    expect(postBuiltAnalysis.incrementalBom.orderItemTypes).toBe(0);
    expect(postBuiltAnalysis.canConfirmOrder).toBe(false);
  });
});

describe('v0.4.1 expansion presentation and confirmation', () => {
  it('reuses solves for all nine view/filter pairs and matches a fresh solve, including tie order', () => {
    const read = createExpansionReader();
    const plan = buildRadox7StepPlan(1440, [1, 1, 3, 1, 1, 1, 1]);
    const first = read(plan, ds, null, {})!;
    for (const operatingView of ['current_cap', 'post_cap', 'target'] as const) {
      for (const candidateFilter of ['fewer_machines', 'low_power', 'balanced'] as const) {
        const prefs = { operatingView, candidateFilter };
        const view = read(plan, ds, null, prefs)!;
        expect(view.trialRanking).toBe(first.trialRanking);
        expect(view).toEqual(computeExpansionAnalysis(plan, ds, null, prefs));
        expect(view.candidates.filter(c => c.recommended)).toHaveLength(1);
        expect(view.nodes.n_2.activeUtil.condition).toBe(operatingView);
      }
    }
    expect(first.candidates[0].recommendationTag).toBe('综合推荐');
  });

  it('invalidates on draft and in-place changes even with identical plan ID and timestamp', () => {
    const read = createExpansionReader();
    const plan = buildRadox7StepPlan(1440, [1, 1, 3, 1, 1, 1, 1]);
    const draft: ExpansionPreviewDraft = {
      planId: plan.id, targets: plan.targets, builtOverrides: {},
      selectedCandidateId: null, focusNodeId: 'n_3', candidateFilter: 'balanced',
      confirmReuseRemoved: false, operatingView: 'target',
    };
    let last = read(plan, ds, null, {})!;
    const verify = () => {
      const view = read(plan, ds, draft, {})!;
      expect(view.trialRanking).not.toBe(last.trialRanking);
      expect(view).toEqual(computeExpansionAnalysis(plan, ds, draft));
      last = view;
    };
    verify();
    draft.selectedCandidateId = 'step_add:n_3:1'; verify();
    draft.confirmReuseRemoved = true; verify();
    draft.focusNodeId = 'n_2'; verify();
    draft.targets[0].ratePerSec = 1000; verify();
    draft.builtOverrides.n_2 = 0; verify();
    (plan.nodes[3].data as MachineNodeConfig).builtCount = 2; verify();
    plan.strictEdges = !plan.strictEdges; verify();
    plan.edges.pop(); verify();
    expect(read(plan, ds, null, {})).toEqual(computeExpansionAnalysis(plan, ds));
  });

  it('keeps unknown counts and unverified configurations out of built records', () => {
    const plan = buildRadox7StepPlan(1440, [1, 1, null, 1, 1, 1, 1]);
    const saved = buildSavedExpansionPlan(plan, ds, null);
    const before = JSON.stringify(saved);
    expect(() => applyConfirmExpansionBuilt(saved, ds)).toThrow(/已建台数/);
    expect(JSON.stringify(saved)).toBe(before);
    const bad = buildRadox7StepPlan(1440, [1, 1, 3, 1, 1, 1, 1]);
    Object.assign(bad.nodes[2].data, { voltageTier: 0, amps: 1, energyLinked: null });
    expect(computeExpansionAnalysis(bad, ds)!.postVerified).toBe(false);
    expect(() => applyConfirmExpansionBuilt(bad, ds)).toThrow();
  });
});
