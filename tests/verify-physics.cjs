// Compare the native planner against the independent Forge harness dump.
const assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const load=entry=>{
 const code=require('esbuild').buildSync({entryPoints:[entry],bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text;
 const mod={exports:{}};
 new Function('module','exports',code)(mod,mod.exports);
 return mod.exports;
};
const {computeMachinePhysics:calc,GTL_COILS}=load('core/engine/gtlPhysics.ts');
const cat=read('resources/data/gtl-catalog.json');
const recipes=new Map(read('resources/data/gtl-recipes.json').map(r=>[r.id,r]));
const machines=new Map(cat.machines.map(m=>[m.id,m]));
const root=process.argv[2]||'docs/v0.1.3-';
const rows=read(root+'machine-probe.json'),cooking=read(root+'cooking.json');
let failed=0,valid=0,ticks=0;
const stacks=(a=[])=>a.map(x=>x.id+'='+x.n).sort();
for(const [i,x] of rows.entries())try{
 const m=machines.get(x.machine),r=recipes.get(x.recipe);
 assert(m.types.includes(r.t));
 assert.equal(x.baseEU,r.eu);assert.equal(x.baseTicks,r.d);
 if(x.coilTier>=0){
   assert.equal(x.coilTier,GTL_COILS[x.coil].tier);
   assert.equal(x.heat,GTL_COILS[x.coil].temperature);
 }
 assert(x.hatchMax>=x.limit);
 assert.deepEqual(stacks(r.fi),[...x.fluidIn].sort());assert.deepEqual(stacks(r.fo),[...x.fluidOut].sort());
 if(x.recipe.includes('radox')||x.recipe.includes('xenoxene')||x.recipe.includes('glass_lens')){
   assert.deepEqual(stacks(r.ii),x.itemIn.filter(a=>!a.startsWith('gtceu:programmed_circuit=')).sort());
   assert(x.outputChance.every(a=>a===10000));
   if(x.itemChance)assert.deepEqual(stacks((r.ii||[]).filter(a=>a.ch===0)),x.itemIn.filter((a,i)=>x.itemChance[i]===0&&!a.startsWith('gtceu:programmed_circuit=')).sort());
 }
 const availableCrafts=Math.min(2147483647,...(r.ii||[]).filter(a=>a.ch!==0).map(a=>Math.floor(1e8/a.n)),...(r.fi||[]).map(a=>Math.floor((x.fluidStock||1e9)/a.n)));
 const p=calc(r,m,{machineId:m.id,voltageTier:x.tier,amps:x.amps*x.count+(x.extraAmps||0),
    hatchCount:Math.min(2,x.count+(x.extraAmps?1:0)),coilIndex:x.coil,parallelLimit:x.limit,availableCrafts});
 assert.equal(p.supplyEUt,x.budget);
 assert.equal(p.valid,x.parallel>0,p.error||'should reject');
 if(!p.valid)continue;
 assert.deepEqual([p.totalParallel,p.actualDuration,p.actualEUt],[x.parallel,x.ticks,x.eu]);
 assert.equal(x.progress,x.ticks);assert.equal(x.drained,x.eu*x.ticks);
 for(const k of ['In','Out']) assert.deepEqual(x['batch'+k],x['fluid'+k].map(a=>Number(a.split('=')[1])*x.parallel));
 valid++;ticks+=x.ticks;
}catch(e){console.error(i,x.recipe,x.machine,e.message.slice(0,320)); failed++;}
for(const [id,[t,d,inputs,out,n]] of Object.entries(cooking)){
 const r=recipes.get(id),ms=cat.machines.filter(m=>m.types.includes(t));
 assert.equal(ms.length,1);assert.equal(t,r.t);assert.equal(d,r.d);assert.deepEqual(r.io,[{id:out,n}]);
 assert.equal(r.ii[0].n,1);assert(inputs.includes(r.ii[0].id));
 assert.deepEqual(r.ii[0].alts||[r.ii[0].id],inputs);
 const p=calc(r,ms[0],{voltageTier:0,amps:1,parallelLimit:1,coilIndex:0});
 assert.equal(p.craftsPerSec,20*(t==='minecraft:campfire_cooking'?4:1)/d);
}
console.log('Cooking',Object.keys(cooking).length,'machine samples',rows.length,'valid',valid,'working ticks',ticks,'mismatches',failed);
assert(rows.length>=96&&Object.keys(cooking).length===961);assert.equal(failed,0);
