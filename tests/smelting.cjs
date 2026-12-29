const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync('resources/'+p,'utf8');
const code=read('planner.js'),catalog=read('data/gtl-catalog.json'),recipes=read('data/gtl-recipes.json');
async function start(snapshot=''){
  const ctx={console,structuredClone};
  vm.createContext(ctx);vm.runInContext(code,ctx);
  ctx.GTL.init(catalog,recipes,snapshot,'');
  await new Promise(resolve=>setImmediate(resolve));
  return {call:(...args)=>JSON.parse(ctx.GTL.call(JSON.stringify(args))),save:()=>ctx.GTL.snapshot()};
}
(async()=>{
 const {call,save}=await start();
 const rid='gtceu:smelting/dust_calcium__demagnetize_from_dust';
 const all=JSON.parse(recipes).filter(r=>r.t==='minecraft:smelting');
 assert.equal(all.length,660);
 for(const r of all)assert.equal(call('machines',r.id).rows.length,21,r.id);
 const machines=call('machines',rid).rows;
 call('createPlan','Smelting test');
 const v=call('add',rid,{}), n=v.plan.nodes.at(-1);
 assert.equal(n.data.machineId,'minecraft:furnace');
 const ph=v=>v.solve.nodes[n.id].physics;
 const patch=cfg=>call('updateMachineConfig',n.id,cfg);
 const change=machineId=>ph(patch({machineId}));
 const check=(p,eu,t,par)=>{assert(p.valid,p.error);assert.deepEqual([p.actualEUt,p.actualDuration,p.totalParallel],[eu,t,par]);};
 check(ph(v),0,200,1);
 for(const m of machines){
  const p=change(m.id);
  if(m.id.includes('helioflare'))assert(!p.valid && p.error.includes('主机'));
  else assert(p.valid,m.id);
 }
 check(change('gtceu:lv_electric_furnace'),4,200,1);
 check(change('gtceu:mv_electric_furnace'),16,100,1);
 check(change('gtceu:multi_smelter'),4096,16,32);
 check(change('gtceu:advanced_multi_smelter'),8192,25,256);
 check(ph(patch({batchSize:16})),640,20,16);
 check(ph(patch({batchSize:0,coilIndex:1})),8192,50,512);
 check(ph(patch({amps:16})),20480,20,512);
 assert(!ph(patch({batchSize:513})).valid);
 check(ph(patch({batchSize:0})),20480,20,512);
 const reloaded=await start(save());check(ph(reloaded.call('view')),20480,20,512);
 const steam=change('gtceu:lp_steam_furnace');check(steam,0,400,1);assert.equal(steam.auxiliary['gtceu:steam'],80);
 check(change('gtceu:steam_oven'),0,300,8);
 check(change('gtceu:dimensionally_transcendent_steam_oven'),0,1,524288);
 check(change('minecraft:furnace'),0,200,1);
 const blast=JSON.parse(recipes).find(r=>r.t==='minecraft:blasting');
 if(blast)assert(!call('machines',blast.id).rows.some(m=>m.id==='gtceu:advanced_multi_smelter'));
 console.log('SMELTING PASS 660 recipes x 21 machines, calcium, switch, coil, amps, batch, steam, reload, blasting');
})().catch(e=>{console.error(e);process.exitCode=1});
