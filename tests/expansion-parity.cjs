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
  function compare(...args) {
    const a = old.call(...args);
    const b = next.call(...args);
    assert.deepStrictEqual(b.expansion, a.expansion, JSON.stringify(args));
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
  assert.deepStrictEqual(actual.expansion, baseline.call('view').expansion);
  assert.deepStrictEqual(loaded.call('export'), baseline.call('export'));
  assert(actual.expansion.pendingBuild && actual.expansion.canConfirmOrder);
  const built = loaded.call('confirmExpansionBuilt');
  assert.equal(built.expansion.totalAdded, 0);
  assert.equal(built.expansion.incrementalBom.orderItemTypes, 0);
  const rollback = await open(oldBundle, loaded.snapshot());
  assert.deepStrictEqual(rollback.call('view').expansion, built.expansion);
  console.log('PASS complete expansion payload parity across', checks, 'preview operations');
  console.log('PASS prior version saved upgrade with installedBaseline -> current reload and export identical -> confirm -> prior version reload, no duplicate order');
  if (process.argv[3]) fs.writeFileSync(process.argv[3], baseline.call('export').text, {flag:'wx'});
})().catch(error => { console.error(error); process.exitCode = 1; });
