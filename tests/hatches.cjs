const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const read=p=>fs.readFileSync(p,'utf8');
const compiled=read('resources/planner.js');
const catalog=read('resources/data/gtl-catalog.json'),recipes=read('resources/data/gtl-recipes.json');
const full=read('resources/data/platinum_line_full.json');
const open=async (current='',backup='')=>{
 const ctx={console,structuredClone};vm.createContext(ctx);vm.runInContext(compiled,ctx);
 ctx.GTL.init(catalog,recipes,current,backup);
 await new Promise(resolve=>setImmediate(resolve));
 return {call:(...args)=>{const result=JSON.parse(ctx.GTL.call(JSON.stringify(args)));assert(!result.error,result.error);return result},raw:(...a)=>JSON.parse(ctx.GTL.call(JSON.stringify(a))),save:()=>ctx.GTL.snapshot()};
};
(async()=>{
 const ctx=await open();
 const {buildSync}=require('esbuild');
 const lib={exports:{}};
 new Function('module','exports',buildSync({
   stdin:{resolveDir:process.cwd(),contents:"export * from './core/engine/hatches';"},
   platform:'node',format:'cjs',bundle:true,write:false
 }).outputFiles[0].text)(lib,lib.exports);
 const {hatchRules,getHatchCatalog,suggestDefaultHatches}=lib.exports;
 const data=JSON.parse(catalog),hc=getHatchCatalog(data);
 let cases=0,reqs=0;
 for(const r of JSON.parse(recipes)){
   const text=(r.cond||[]).map(c=>c.tip).join();
   if(!/重力|超净|无菌/.test(text))continue;
   reqs++;
   for(const m of data.machines.filter(m=>m.multi&&m.types.includes(r.t))){
     const rules=hatchRules(m,r);
     const options=hc.maintenance.filter(h=>rules.allows(h));
     for(const o of options){
       if(text.includes('重力'))assert(o.id.includes('gravity_'));
       if(text.includes('超净'))assert(o.id.includes('cleaning_'));
       if(text.includes('无菌'))assert(/sterile_|law_/.test(o.id));
       if(text.includes('绝对'))assert(o.id.includes('law_'));
     }
     const choice=suggestDefaultHatches(data,m,{voltageTier:14,amps:4},undefined,r);
     assert(options.length?options.some(h=>h.id===choice.maintenanceHatchId):!choice.maintenanceHatchId);
     cases++;
   }
 }
 console.log('PASS environment recipes',reqs,'matching multiblock recipe pairs',cases);
 const {call,raw}=ctx;
 call('createPlan','仓室测试');
 const add=(id,machineId)=>call('add',id,{machineId}).plan.nodes.at(-1).id;
 const rows=(id,cat)=>call('hatches',cat,null,id).rows;
 const chem=add('gtceu:distort/polytetrafluoroethylene','gtceu:chemical_distort');
 assert.equal(rows(chem,'energy').length,0);
 const options=rows(chem,'laser');
 assert.equal(options.length,180);
 assert.equal(Math.min(...options.map(o=>o.tier)),6);
 const id='gtceu:luv_256a_laser_target_hatch';
 assert(raw('setHatch',chem,'laser',id,1,true).error);
 assert(raw('setHatch',chem,'energy','gtceu:zpm_energy_input_hatch',2,true).error);
 let view=call('setHatch',chem,'laser',id,2,true);
 assert.equal(view.plan.nodes.at(-1).data.amps,512);
 assert.equal(view.solve.nodes[chem].physics.valid,true);
 assert.equal(view.bomItems.find(x=>x.id===id).count,2*view.solve.nodes[chem].ceilMachineCount);
 const restored=(await open(ctx.save())).call('view');
 assert.equal(restored.plan.nodes.at(-1).data.laserHatchCount,2);
 assert(restored.detail[chem].laserSync);
 const single=add('kubejs:circuit_assembler/circuit_resonatic_luv_soldering_alloy','gtceu:large_circuit_assembler');
 assert.equal(Math.min(...rows(single,'energy').map(h=>h.tier)),7);
 assert(raw('setHatch',single,'energy','gtceu:zpm_energy_input_hatch',2,true).error);
 const pair=add('kubejs:circuit_assembler/circuit_resonatic_luv_soldering_alloy','gtceu:mage_assembler');
 assert.equal(Math.min(...rows(pair,'energy').map(h=>h.tier)),6);
 call('setHatch',pair,'energy','gtceu:luv_energy_input_hatch',2,true);
 view=call('updateMachineConfig',pair,{machineId:'gtceu:large_circuit_assembler'});
 assert(!view.plan.nodes.at(-1).data.energyHatchId);
 assert(!view.plan.nodes.at(-1).data.energyLinked);
 const q=add('gtceu:qft/radox_gas','gtceu:qft');
 assert.equal(rows(q,'maintenance').length,0);
 console.log('PASS chemical distort ZPM / 180 laser choices / LuV x2 / BOM / persistence / single-slot / QFT');
})().catch(e=>{console.error(e);process.exitCode=1;});
