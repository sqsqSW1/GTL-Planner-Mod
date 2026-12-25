const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const read = path => fs.readFileSync(path, 'utf8');
const data = read('resources/data/gtl-recipes.json');
const worldFile = process.argv[2];
const ctx = vm.createContext({console, structuredClone});
vm.runInContext(read('resources/planner.js'), ctx);
ctx.GTL.init(read('resources/data/gtl-catalog.json'), data, '', '');
const call = (...args) => {
  const result = JSON.parse(ctx.GTL.call(JSON.stringify(args)));
  assert(!result.error, result.error);
  return result;
};
const card = key => call('search', '=' + key.slice(key.indexOf(':') + 1)).rows.find(row => row.key === key);
const ids = (key, use) => call('recipeIndex', key, use, 0).rows.map(row => row[0]);
const shard = 'item:minecraft:echo_shard', dust = 'item:gtceu:echo_shard_dust';
const unavailable = 'echodustminecraft:macerator/echo_shard';
const water = 'fluid:minecraft:water';

setImmediate(() => {
  call('createPlan', '跨世界保留旧节点');
  call('add', unavailable);
  const snapshot = ctx.GTL.snapshot();
  const original = call('export').text;
  assert(original.includes(unavailable));
  const shard0 = card(shard), dust0 = card(dust), water0 = card(water);
  const allWater = ids(water, true);
  assert.equal(allWater.length, water0.use);
  const offline = JSON.parse(data);
  const live = worldFile && new Set(read(worldFile).trim().split(/\r?\n/));
  const missing = live ? offline.filter(r => !live.has(r.id)).map(r => r.id) : [unavailable];
  assert(missing.includes(unavailable));
  assert.equal(call('worldRecipes', missing.concat(missing, 'unlisted:test')).missing, missing.length);
  for (const [key, use, before] of [[shard, true, shard0.use], [dust, false, dust0.make]]) {
    const row = card(key), matches = ids(key, use);
    assert.equal(row[use ? 'use' : 'make'], matches.length);
    assert.equal(matches.length, before - 1);
    assert.equal(row.hidden, 1);
    assert(!matches.includes(unavailable));
    assert.equal(call('recipeDetail', key, unavailable).rows.length, 0);
    assert.equal(call('recipeIndex', key, use, 48).rows.length, matches.length);
    console.log('PASS', key, use ? 'use' : 'make', before, '->', matches.length, 'hidden=1');
  }
  if (live) {
    // Independently verify the total page-by-page delta for every searchable resource.
    function allCards() {
      const page = i => call('search', '', 'all', i, 300);
      const {rows, total} = page(0);
      for (let i=1; rows.length<total; i++) rows.push(...page(i).rows);
      assert.equal(rows.length, total);
      return rows;
    }
    const current = allCards();
    call('worldRecipes', []);
    const base = allCards();
    assert.equal(base.length, current.length);
    let changes = 0;
    current.forEach((row, i) => {
      assert.equal(base[i].key, row.key);
      if (row.key === shard || row.key === dust) { changes++; return; }
      assert.deepStrictEqual(row, base[i]);
    });
    assert.equal(changes, 2);
    console.log('PASS', live.size, 'live IDs,', missing.length, 'missing,', current.length, 'material cards, 2 changed, order preserved');
  }

  // A different sync can hide thousands, or move a recipe list across the
  // compact-index threshold. Stale page and detail requests cannot revive IDs.
  for (const keep of [49, 48, 0, allWater.length]) {
    const hidden = allWater.slice(keep);
    call('worldRecipes', hidden);
    const expected = allWater.slice(0, keep);
    const page = call('recipeIndex', water, true, 48);
    assert.deepStrictEqual(page.rows.map(r => Array.isArray(r) ? r[0] : r.id), expected);
    assert.equal(card(water).use, keep);
    assert.equal(call('recipePage', water, allWater.slice(0, 64)).rows.length, Math.min(keep, 64));
    if (keep === 49) assert(page.rows.every(Array.isArray));
    if (keep === 48) assert(page.rows.every(row => row.typeId));
  }
  // Exercise item tag alternatives and duplicate ingredient references.
  const iron = 'item:minecraft:iron_ingot';
  const ironUses = ids(iron, true);
  call('worldRecipes', ironUses);
  assert.equal(card(iron).use, 0);
  assert.equal(ids(iron, true).length, 0);
  call('worldRecipes', []);
  assert.deepStrictEqual(card(shard), shard0);
  assert.deepStrictEqual(card(dust), dust0);
  assert.deepStrictEqual(card(water), water0);
  assert.deepStrictEqual(ids(iron, true), ironUses);
  assert.equal(call('export').text, original);
  assert.equal(ctx.GTL.snapshot(), snapshot);
  console.log('PASS simulated sync changes 49 / 48 / 0 /', allWater.length, 'water uses,', ironUses.length, 'iron uses, stale pages, offline restore, old plan unchanged');
});
