const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const read = file => fs.readFileSync(file, 'utf8');
const catalog = read('resources/data/gtl-catalog.json');
const recipes = read('resources/data/gtl-recipes.json');
const oldBundle = process.argv[2];
if (!oldBundle) throw new Error('Pass the previous version resources/planner.js path');
const newBundle = 'resources/planner.js';

async function open(bundle, snapshot = '') {
  const ctx = vm.createContext({ console, structuredClone });
  vm.runInContext(read(bundle), ctx);
  ctx.GTL.init(catalog, recipes, snapshot, '');
  await new Promise(resolve => setImmediate(resolve));
  return {
    call: (...args) => {
      const data = JSON.parse(ctx.GTL.call(JSON.stringify(args)));
      assert(!data.error, data.error);
      return data;
    },
    snapshot: () => ctx.GTL.snapshot(),
  };
}

(async () => {
  const old = await open(oldBundle);
  old.call('loadPresetPlan', 'radox');
  old.call('setTargetRate', 'fluid', 'gtceu:radox', 1000, 'output');
  const orig = old.snapshot();
  const next = await open(newBundle, orig);
  let checks = 0;
  // This fixture uses large_distillery. Its ENERGY_IN predicate excludes wired SUBSTATION_INPUT.
  const priorParts = value => JSON.parse(JSON.stringify(value)
    .replaceAll('gtceu:uxv_substation_input_hatch_64a','gtmthings:uxv_64a_wireless_energy_input_hatch')
    .replaceAll('64安UXV变电能源仓','64安UXV无线能源仓'));
  function compare(...args) {
    const a = old.call(...args);
    const b = next.call(...args);
    assert.deepStrictEqual(b.expansion, priorParts(a.expansion), JSON.stringify(args));
    checks++;
    return b.expansion;
  }
  compare('openExpansionPreview');
  compare('fillPreviewBuiltCounts', 'from_current_balance');
  compare('setPreviewTarget', 'fluid', 'gtceu:radox', 1440);
  for (const view of ['current_cap', 'post_cap', 'target']) {
    compare('setExpansionOperatingView', view);
    for (const filter of ['balanced', 'low_power', 'fewer_machines']) {
      compare('setExpansionFilter', filter);
    }
  }
  const exp = compare('view');
  const ids = Object.keys(exp.nodes);
  for (const candidate of exp.candidates.filter(c => c.supported)) {
    compare('selectExpansionCandidate', candidate.id);
  }
  compare('selectExpansionCandidate', 'full_balance');
  compare('setPreviewBuiltCount', ids[2], 0);
  compare('setPreviewBuiltCount', ids[3], 0);
  compare('setPreviewBuiltCount', ids[2], null);
  compare('fillPreviewBuiltCounts', 'from_current_balance');
  compare('setExpansionFocusNode', ids[3]);
  const selected = compare('setExpansionFilter', 'fewer_machines').candidates[0];
  assert.equal(selected.addedMachinesCount, 1);
  compare('selectExpansionCandidate', selected.id);
  compare('setExpansionConfirmReuse', true);
  compare('setExpansionConfirmReuse', false);
  assert.equal(old.snapshot(), orig);
  const saved = old.call('saveExpansionAsNewPlan', 'prior version upgrade');
  assert(saved.plan.nodes.some(n => n.data.installedBaseline));
  const oldDisk = old.snapshot();
  const loaded = await open(newBundle, oldDisk);
  const baseline = await open(oldBundle, oldDisk);
  const actual = loaded.call('view');
  const prior = baseline.call('view').expansion;
  const wired = 'gtceu:uxv_substation_input_hatch_64a';
  if(prior.incrementalBom.partsToCraft.some(p=>p.id===wired)){
    // Old disk remains untouched. Exclude exactly the two impossible parts from new orders.
    for (const [key,list] of [['fullBom','items'],['incrementalBom','partsToCraft']]){
      const before=prior[key],after=actual.expansion[key];
      assert.deepStrictEqual(after[list],before[list].filter(p=>p.id!==wired));
      assert.equal(after.orderTotalPieces,before.orderTotalPieces-2);
      assert.equal(after.orderItemTypes,before.orderItemTypes-1);
      assert.match(after.uncoveredNotes.at(-1),/1 道多方块工序/);
    }
    assert.equal(Object.values(actual.detail).filter(n=>n.invalidHatches).length,1);
    console.log('PASS legacy invalid wired 64A x2 excluded and warned, other parts unchanged');
  }else assert.deepStrictEqual(actual.expansion,priorParts(prior));
  assert.deepStrictEqual(loaded.call('export'), baseline.call('export'));
  assert(actual.expansion.pendingBuild && actual.expansion.canConfirmOrder);
  const current = next.call('saveExpansionAsNewPlan','current upgrade');
  assert(current.expansion.incrementalBom.partsToCraft.some(p=>p.id==='gtmthings:uxv_64a_wireless_energy_input_hatch'));
  const reopened = await open(newBundle,next.snapshot());
  const built = reopened.call('confirmExpansionBuilt');
  assert.equal(built.expansion.totalAdded, 0);
  assert.equal(built.expansion.incrementalBom.orderItemTypes, 0);
  const rollback = await open(oldBundle, reopened.snapshot());
  assert.deepStrictEqual(priorParts(rollback.call('view').expansion), built.expansion);
  console.log('PASS expansion parity after audited UXV 64A part substitution across', checks, 'preview operations');
  console.log('PASS prior version saved upgrade with installedBaseline -> current reload and export identical, new upgrade -> confirm -> prior version reload, no duplicate order');
  if (process.argv[3]) fs.writeFileSync(process.argv[3], baseline.call('export').text, {flag:'wx'});
})().catch(error => { console.error(error); process.exitCode = 1; });
