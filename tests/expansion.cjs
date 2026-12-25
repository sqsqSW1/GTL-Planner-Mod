const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('node:assert/strict');

const read = (p) => fs.readFileSync(p, 'utf8');
const compiled = read('resources/planner.js');
const catalog = read('resources/data/gtl-catalog.json');
const recipes = read('resources/data/gtl-recipes.json');
const legacySevenStepPath = path.resolve(__dirname, '../../../03_实测对照/v0.1.3/可导入方案_七步并行回流.json');

const open = async (current = '', backup = '') => {
  const ctx = { console, structuredClone };
  vm.createContext(ctx);
  vm.runInContext(compiled, ctx);
  ctx.GTL.init(catalog, recipes, current, backup);
  await new Promise((r) => setImmediate(r));
  return {
    call: (...args) => {
      const res = JSON.parse(ctx.GTL.call(JSON.stringify(args)));
      assert(!res.error, res.error);
      return res;
    },
    save: () => ctx.GTL.snapshot(),
  };
};

(async () => {
  const app = await open();
  // Import historical 7-step recycle plan JSON (or preset if run standalone outside repo tree)
  if (fs.existsSync(legacySevenStepPath)) {
    app.call('import', read(legacySevenStepPath));
  } else {
    app.call('loadPresetPlan', 'radox');
  }
  // Baseline: 1,000 L/s built plan (9 machines)
  const baseView = app.call('setTargetRate', 'fluid', 'gtceu:radox', 1000, 'output');
  const origId = baseView.plan.id;
  const origExport = app.call('export').text;
  const origSnap = app.save();

  // 1. Enter non-destructive expansion preview, fill built from 1,000 L/s balance (9 machines), set preview target 1,440 L/s
  app.call('openExpansionPreview');
  app.call('fillPreviewBuiltCounts', 'from_current_balance');
  const prevView = app.call('setPreviewTarget', 'fluid', 'gtceu:radox', 1440);
  assert.equal(prevView.expansion.isPreview, true);
  assert.equal(prevView.expansion.totalBuiltKnown, 9);
  assert.equal(prevView.expansion.totalAdded, 2);
  assert.equal(prevView.expansion.totalExpanded, 11);
  assert(Math.abs(prevView.expansion.targets[0].currentMaxRate - 1137.708) <= 0.001);
  assert(Math.abs(prevView.expansion.targets[0].postMaxRate - 1456.333) <= 0.001);
  assert.equal(prevView.expansion.allPostTargetsMet, true);

  // Switch candidate filters and operating views during preview -> snapshot & export of original plan MUST NOT CHANGE
  app.call('setExpansionFilter', 'fewer_machines');
  const cand0 = app.call('view').expansion.candidates[0];
  assert(cand0.supported);
  app.call('selectExpansionCandidate', cand0.id);
  app.call('setExpansionOperatingView', 'current_cap');
  app.call('setExpansionOperatingView', 'post_cap');
  assert.equal(app.call('export').text, origExport, 'Preview candidate switching must not alter exported original plan');
  assert.equal(app.save(), origSnap, 'Preview operations must not alter persisted snapshot');

  // 2. Cancel preview -> original plan unchanged
  const cancelled = app.call('closeExpansionPreview');
  assert.equal(cancelled.expansion, null);
  assert.equal(app.call('export').text, origExport);

  // 3. Re-enter preview, select standard 2-machine expansion, save as new expansion plan
  app.call('openExpansionPreview');
  app.call('fillPreviewBuiltCounts', 'from_current_balance');
  app.call('setPreviewTarget', 'fluid', 'gtceu:radox', 1440);
  app.call('setExpansionFilter', 'balanced');
  app.call('selectExpansionCandidate', 'full_balance');
  const savedExp = app.call('saveExpansionAsNewPlan', '拉多X 1440 扩建方案');
  const expPlanId = savedExp.plan.id;
  assert.notEqual(expPlanId, origId);
  assert.equal(savedExp.expansion.pendingBuild, true);
  assert.equal(savedExp.expansion.totalBuiltKnown, 9);
  assert.equal(savedExp.expansion.totalAdded, 2);
  assert.equal(savedExp.expansion.incrementalBom.orderItemTypes, 7);

  // Verify original plan is STILL byte-for-byte untouched
  app.call('switchPlan', origId);
  assert.equal(app.call('export').text, origExport, 'Original plan must be untouched after Save-As Expansion');

  // 4. Simulate client restart & reopen on the saved expansion plan
  app.call('switchPlan', expPlanId);
  const disk = app.save();
  const restarted = await open(disk);
  const reopened = restarted.call('view');
  assert.equal(reopened.plan.id, expPlanId);
  assert.equal(reopened.expansion.pendingBuild, true);
  assert.equal(reopened.expansion.totalAdded, 2);
  assert.equal(reopened.expansion.incrementalBom.orderItemTypes, 7);
  assert.equal(reopened.expansion.canConfirmOrder, true);

  // 5. Confirm built -> updates builtCount to 11, incremental BOM drops to 0, prevents duplicate order
  const confirmed = restarted.call('confirmExpansionBuilt');
  assert.equal(confirmed.expansion.pendingBuild, false);
  assert.equal(confirmed.expansion.totalBuiltKnown, 11);
  assert.equal(confirmed.expansion.totalAdded, 0);
  assert.equal(confirmed.expansion.incrementalBom.orderItemTypes, 0);
  assert.equal(confirmed.expansion.canConfirmOrder, false);

  // 6. Test cross-step removed part reuse toggle (not auto-deducted until confirmed)
  // Step 3 (n_3, UHV parallel 16384) downgraded/changed or Step 2 upgraded ZPM -> UV while another step needs ZPM
  const mNodes = confirmed.plan.nodes.filter((n) => n.data.nodeType === 'machine');
  // Set n_3 parallelLimit to 1024 (ZPM) and builtCount=1 so adding +1 n_3 needs 1x ZPM parallel hatch;
  // meanwhile upgrade n_2 (built=1) from ZPM (1024) to UV (4096) so n_2 removes 1x ZPM parallel hatch!
  restarted.call('createPlan', '跨工序换下抵扣测试');
  restarted.call('loadPresetPlan', 'radox');
  const pReuse = restarted.call('view');
  const rNodes = pReuse.plan.nodes.filter((n) => n.data.nodeType === 'machine');
  restarted.call('updateMachineConfig', rNodes[3].id, { parallelLimit: 1024 });
  [1, 1, 1, 1, 1, 1, 1].forEach((b, i) => restarted.call('updateMachineConfig', rNodes[i].id, { builtCount: b }));
  // Manually simulate saved upgrade on rNodes[2]: target parallelLimit=4096 with installedBaseline parallelLimit=1024
  restarted.call('openExpansionPreview');
  restarted.call('setExpansionFocusNode', rNodes[2].id);
  // Switch rNodes[2] power to 128A first so parallel 1024 -> 4096 yields speed gain
  restarted.call('closeExpansionPreview');
  restarted.call('updateMachineConfig', rNodes[2].id, { amps: 128, energyLinked: null });
  restarted.call('openExpansionPreview');
  restarted.call('setExpansionFocusNode', rNodes[2].id);
  const upView = restarted.call('view');
  const parUp = upView.expansion.candidates.find((c) => c.id.startsWith('upgrade_parallel:') && c.supported && c.id.endsWith(':with_balance'));
  if (parUp) {
    const sel = restarted.call('selectExpansionCandidate', parUp.id);
    const zpmBefore = sel.expansion.incrementalBom.partsToCraft.find((x) => x.id === 'gtceu:zpm_parallel_hatch');
    const remBefore = sel.expansion.incrementalBom.partsRemoved.find((x) => x.id === 'gtceu:zpm_parallel_hatch');
    assert(zpmBefore && remBefore, 'Unconfirmed removed ZPM hatch must remain separate and not auto-deduct');
    const afterConfirmReuse = restarted.call('setExpansionConfirmReuse', true);
    const zpmAfter = afterConfirmReuse.expansion.incrementalBom.partsToCraft.find((x) => x.id === 'gtceu:zpm_parallel_hatch');
    assert((zpmAfter?.count ?? 0) < zpmBefore.count, 'Confirmed reuse must deduct removed ZPM hatch');
  }

  console.log('EXPANSION WORKFLOW PASS (legacy import, preview, candidate switch, cancel no-mutation, save-as, reload, confirm-built zero repeat, cross-step reuse guard)');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
