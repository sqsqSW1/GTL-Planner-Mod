// Optional argument: path to the unchanged 0.3.0 planner.js for cross-version checks.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(p,'utf8');
const catalog=read('resources/data/gtl-catalog.json'),recipes=read('resources/data/gtl-recipes.json');
async function open(path){
  const ctx={console,structuredClone};vm.createContext(ctx);vm.runInContext(read(path),ctx);
  ctx.GTL.init(catalog,recipes,'','');
  await new Promise(r=>setImmediate(r));
  return {snapshot:()=>ctx.GTL.snapshot(),call:(...args)=>{
    const out=JSON.parse(ctx.GTL.call(JSON.stringify(args)));assert(!out.error,out.error);return out;
  }};
}
const bytes=x=>Buffer.byteLength(JSON.stringify(x));
(async()=>{
  const next=await open('resources/planner.js'), {call}=next;
  const old=process.argv[2]?await open(process.argv[2]):next;
  const snapshot=next.snapshot();
  for(const q of ['','@gtceu','酸','@gtceu 氧','H2SO4','PTFE','=铂粉','水','__not_a_gtl_resource__']){
    const legacy=old.call('search',q).rows;
    function pages(kind){
      const first=call('search',q,kind,0,96), rows=first.rows;
      for(let page=1;page*96<first.total;page++){
        const r=call('search',q,kind,page,96);
        assert.equal(r.page,page);assert.equal(r.total,first.total);rows.push(...r.rows);
      }
      assert.equal(rows.length,first.total);
      assert.equal(new Set(rows.map(x=>x.key)).size,rows.length);return rows;
    }
    const all=pages('all'), fluids=pages('fluid'),items=pages('item');
    assert.deepEqual(all.slice(0,300),legacy);
    assert.deepEqual(fluids,all.filter(x=>x.key.startsWith('fluid:')));
    assert.deepEqual(items,all.filter(x=>x.key.startsWith('item:')));
    console.log(JSON.stringify({q,legacy:legacy.length,legacyFluids:legacy.filter(x=>x.key.startsWith('fluid:')).length,total:all.length,fluids:fluids.length,items:items.length}));
  }
  for(const [key,use] of [['fluid:gtceu:oxygen',true],['fluid:minecraft:water',true],['item:minecraft:iron_ingot',true],['item:gtceu:meat_dust',false],['fluid:gtceu:polytetrafluoroethylene',false]]){
    const legacy=old.call('recipes',key,use),index=call('recipeIndex',key,use,48);
    if(legacy.rows.length<=48){
      assert.deepEqual(index,legacy);
      console.log(JSON.stringify({key,use,rows:index.rows.length,oldBytes:bytes(legacy),firstBytes:bytes(index),inline:true}));
      continue;
    }
    assert.deepEqual(index.rows,legacy.rows.map(r=>[r.id,r.typeId]));
    let firstBytes=bytes(index);
    for(let i=0;i<index.rows.length;i+=48){
      const card=call('recipePage',key,index.rows.slice(i,i+48).map(r=>r[0]));
      if(!i)firstBytes+=bytes(card);
      assert.deepEqual(card.rows,legacy.rows.slice(i,i+48));
    }
    if(index.rows.length>1000)assert(firstBytes<bytes(legacy)/4);
    console.log(JSON.stringify({key,use,rows:index.rows.length,types:Object.keys(index.types).length,oldBytes:bytes(legacy),firstBytes}));
  }
  assert.equal(snapshot,next.snapshot());console.log('PAGING PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
