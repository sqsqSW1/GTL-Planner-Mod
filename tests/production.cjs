const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(p,'utf8');
const ctx={console,structuredClone};vm.createContext(ctx);vm.runInContext(read('resources/planner.js'),ctx);
ctx.GTL.init(read('resources/data/gtl-catalog.json'),read('resources/data/gtl-recipes.json'),'','');
const call=(...a)=>{const v=JSON.parse(ctx.GTL.call(JSON.stringify(a)));assert(!v.error,v.error);return v;};
const near=(a,b)=>assert(Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(b)),a+' vs '+b);
const fluid=(v,id)=>v.solve.resources.find(r=>r.key==='fluid:gtceu:'+id);
const rows=JSON.parse(read('docs/v0.1.3-machine-probe.json'));
const check=(v,target,machines,qft)=>{
 assert.equal(v.solve.status,'optimal');assert.deepEqual(v.solve.warnings,[]);
 if(machines)assert.equal(v.solve.totalMachineCount,machines);
 near(fluid(v,'radox').netPerSec,target);
 const gas=fluid(v,'radox_gas');
 near(gas.producedPerSec,target*(qft?2:4));near(gas.consumedPerSec,gas.producedPerSec);near(gas.imported,0);
 if(!qft){
   near(fluid(v,'oil').imported,target*80);near(fluid(v,'rawradox').producedPerSec,target*2000);
   near(fluid(v,'oil').producedPerSec,target*120);
 }else{
   assert(!v.solve.resources.some(r=>r.resourceId==='kubejs:quantum_anomaly'&&r.consumedPerSec));
   near(fluid(v,'oxygen_plasma').imported,target*75000/10800);
 }
 const gasEdges=v.plan.edges.filter(e=>e.data.resourceId==='gtceu:radox_gas');
 assert.equal(gasEdges.length,qft?1:2);
 for(const e of gasEdges)near(v.solve.edges[e.id].flowPerSec,target*2);
 for(const n of v.plan.nodes.filter(n=>n.data.nodeType==='machine')){
   const d=n.data,p=v.solve.nodes[n.id].physics;
   const x=rows.find(x=>!x.fluidStock&&x.recipe===d.recipeId&&x.machine===d.machineId&&x.tier===d.voltageTier&&
     x.amps*x.count+(x.extraAmps||0)===d.amps&&x.limit===d.parallelLimit&&x.coil===d.coilIndex);
   assert(x,'No measured controller '+d.recipeId+' '+d.amps);
   assert.deepEqual([p.supplyEUt,p.totalParallel,p.actualDuration,p.actualEUt],[x.budget,x.parallel,x.ticks,x.eu]);
 }
};
setImmediate(()=>{
 for(const [id,num] of [['radox',11],['radoxClassic',13096],['radoxQft',2]]){
   const qft=num===2;
   const v=call('loadPresetPlan',id);check(v,1440,num,qft);
   if(num===11){
     const sum=cat=>v.bomItems.filter(i=>i.category===cat).reduce((a,i)=>a+i.count,0);
     assert.deepEqual(['machine','energy','laser','parallel','maintenance','coil'].map(sum),[11,18,1,11,10,372]);
   }
   check(call('import',call('export').text),1440,num,qft);
   for(const strictEdges of [false,true]){
     call('options',{strictEdges});
     for(const rate of [144,1440,2880])check(call('setTargetRate','fluid','gtceu:radox',rate,'output'),rate,rate===1440?num:null,qft);
   }
   console.log(id,'both modes, gas balance, 3 rates, roundtrip and measured configs PASS');
 }
 const v=call('loadPresetPlan','radoxClassic'),node=v.plan.nodes.find(n=>n.data.machineId==='gtceu:cracker').id;
 const phys=v=>v.solve.nodes[node].physics;
 const set=(qty,sync)=>call('setHatch',node,'energy','gtceu:zpm_energy_input_hatch_4a',qty,sync);
 const p1=phys(set(1,true));assert(!p1.valid);assert.deepEqual(phys(set(2,false)),p1);
 const p2=phys(set(2,true));assert(p2.valid);assert.equal(p2.supplyEUt,2*p1.supplyEUt);
 assert.deepEqual(phys(set(1,false)),p2);
 const v2=call('loadPresetPlan','radox'),q=v2.plan.nodes.find(n=>n.data.machineId==='gtceu:qft').id;
 const mixed=call('setHatch',q,'energy','gtceu:uxv_energy_input_hatch_4a',2,true);
 assert.equal(mixed.solve.nodes[q].physics.supplyEUt,2**31*16384+2**27*8);
 const manual=call('updateMachineConfig',q,{amps:256,hatchCount:1});
 assert.equal(manual.solve.nodes[q].physics.supplyEUt,2**31*256);
 assert.equal(call('updateMachineConfig',q,{amps:16384,availableCrafts:10}).solve.nodes[q].physics.hatchParallel,10);
 console.log('manual, dual, BOM-only, mixed and stock limits PASS');
 call('createPlan','migration');
 for(const id of ['minecraft:baked_potato_from_campfire_cooking','ae2:blasting/silicon_from_certus_quartz_dust',
  Object.entries(JSON.parse(read('docs/v0.1.3-cooking.json'))).find(([,x])=>x[0]==='minecraft:smoking')[0]])call('add',id);
 const old=JSON.parse(call('export').text);
 const machines=old.nodes.map(n=>n.data.machineId);
 old.nodes.forEach(n=>n.data.machineId='minecraft:furnace');
 assert.deepEqual(call('import',JSON.stringify(old)).plan.nodes.map(n=>n.data.machineId),machines);
 assert.deepEqual(machines,['minecraft:campfire','minecraft:blast_furnace','minecraft:smoker']);
 const cook=Object.entries(JSON.parse(read('docs/v0.1.3-cooking.json')));
 const seed=old.nodes[0];
 const expected={smelting:'furnace',blasting:'blast_furnace',smoking:'smoker',campfire_cooking:'campfire'};
 for(let offset=0;offset<cook.length;offset+=100){
   const page=cook.slice(offset,offset+100);
   const legacy={...old,edges:[],nodes:page.map(([rid],i)=>({...seed,id:'old_'+i,data:{...seed.data,machineId:'minecraft:furnace',recipeId:rid}}))};
   const next=call('import',JSON.stringify(legacy));
   assert.deepEqual(next.plan.nodes.map(n=>n.data.machineId),page.map(([,v])=>'minecraft:'+expected[v[0].split(':')[1]]));
 }
 console.log('961 legacy cooking node assignments PASS');
 if(process.argv[2]){
   const prev=JSON.parse(read(process.argv[2])).plan;
   const imported=call('import',JSON.stringify(prev));
   check(imported,1440,13096,false);
   console.log('0.1.2 Radox import PASS');
 }
});
