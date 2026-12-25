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
 // 0.2.0 P0 + P1 benchmark verification on 7-step Radox (9 / 11 / 13 machines + capacity bottlenecks & utilizations)
 {
   const r1440=call('loadPresetPlan','radox');
   const mNodes=r1440.plan.nodes.filter(n=>n.data.nodeType==='machine');
   const counts=v=>mNodes.map(n=>v.solve.nodes[n.id].ceilMachineCount);
   assert.equal(r1440.solve.basis.kind,'target');
   assert.equal(r1440.solve.totalMachineCount,11);
   assert.deepEqual(counts(r1440),[1,1,4,2,1,1,1]);
   const r1000=call('setTargetRate','fluid','gtceu:radox',1000,'output');
   assert.equal(r1000.solve.basis.kind,'target');
   assert.equal(r1000.solve.totalMachineCount,9);
   assert.deepEqual(counts(r1000),[1,1,3,1,1,1,1]);
   const rPrev=call('setTargetRate','fluid','gtceu:radox',0,'output');
   assert.equal(rPrev.solve.basis.kind,'preview');
   assert.equal(rPrev.solve.basis.previewNodeId,mNodes[6].id);
   const rPin=call('updateMachineConfig',mNodes[6].id,{pinnedCount:1});
   assert.equal(rPin.solve.basis.kind,'pinned');
   assert.equal(rPin.solve.totalMachineCount,13);
   assert.deepEqual(counts(rPin),[2,1,4,2,2,1,1]);
   near(fluid(rPin,'radox').netPerSec,1518.75);
   // Restore target 1440 & unpin QFT, verify P1 capacity mode across strictEdges=false/true
   call('updateMachineConfig',mNodes[6].id,{pinnedCount:null});
   call('setTargetRate','fluid','gtceu:radox',1440,'output');
   const capCases=[
     [[1,1,4,2,1,1,1], 1456.3333333333333, 0, mNodes[4].id, 'optimal'],
     [[1,1,3,2,1,1,1], 1365.0, 75.0, mNodes[2].id, 'feasible'],
     [[1,1,4,2,2,1,1], 1517.037037037037, 0, mNodes[0].id, 'optimal'],
     [[2,1,4,2,2,1,1], 1518.75, 0, mNodes[6].id, 'optimal'],
   ];
   for(const [built,expOut,expDef,bnId,expStatus] of capCases){
     for(const strictEdges of [false,true]){
       call('options',{strictEdges});
       mNodes.forEach((n,i)=>call('updateMachineConfig',n.id,{builtCount:built[i]}));
       const vc=call('setSolveMode','capacity',false);
       assert.equal(vc.solve.basis.kind,'capacity');
       assert.equal(vc.solve.status,expStatus);
       near(vc.solve.capacity.primaryOutputs[0].ratePerSec,expOut);
       assert(Math.abs(vc.solve.capacity.primaryOutputs[0].deficit-expDef)<=1e-4,vc.solve.capacity.primaryOutputs[0].deficit+' vs '+expDef);
       assert.equal(vc.solve.nodes[bnId].isBottleneck,true);
       assert.equal(vc.solve.nodes[bnId].status,'bottleneck');
       near(vc.solve.nodes[bnId].utilization,1);
       assert(vc.solve.capacity.bottlenecks.some(b=>b.kind==='machine'&&b.id===bnId));
     }
   }
   console.log('P0 (9/11/13 + preview) and P1 capacity (4 built configs x 2 modes) PASS');
 }
 const v=call('loadPresetPlan','radoxClassic'),node=v.plan.nodes.find(n=>n.data.machineId==='gtceu:cracker').id;
 const phys=v=>v.solve.nodes[node].physics;
 const set=(qty,sync)=>call('setHatch',node,'energy','gtceu:zpm_energy_input_hatch_4a',qty,sync);
 assert.throws(()=>set(1,true),/仓室/);
 const p1=phys(call('updateMachineConfig',node,{voltageTier:7,amps:4,hatchCount:1}));assert(!p1.valid);assert.deepEqual(phys(set(2,false)),p1);
 const p2=phys(set(2,true));assert(p2.valid);assert.equal(p2.supplyEUt,2*p1.supplyEUt);
 assert.throws(()=>set(1,false),/仓室/);
 assert.deepEqual(phys(call('setHatch',node,'energy','gtceu:uv_energy_input_hatch_4a',1,false)),p2);
 const v2=call('loadPresetPlan','radox'),q=v2.plan.nodes.find(n=>n.data.machineId==='gtceu:qft').id;
 const mixed=call('setHatch',q,'energy','gtceu:opv_energy_input_hatch_4a',2,true);
 assert.equal(mixed.solve.nodes[q].physics.supplyEUt,2**31*16384+2**29*8);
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
