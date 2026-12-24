const fs=require('fs'),vm=require('vm');
const read=p=>fs.readFileSync(p,'utf8');
const root=process.argv[2]||'.';
const ctx={console,structuredClone};vm.createContext(ctx);vm.runInContext(read(root+'/resources/planner.js'),ctx);
ctx.GTL.init(read(root+'/resources/data/gtl-catalog.json'),read(root+'/resources/data/gtl-recipes.json'),'','');
const call=(...a)=>JSON.parse(ctx.GTL.call(JSON.stringify(a)));
setImmediate(()=>{
for(let preset of process.argv.slice(3)){
 const v=call('loadPresetPlan',preset);
 if(v.error)throw Error(v.error);
 console.log(preset,v.solve.status,v.solve.totalMachineCount,v.solve.totalEUtConsumed,v.solve.warnings);
 for(let n of v.plan.nodes){
  if(n.data.nodeType!=='machine')continue;
  const d=n.data,s=v.solve.nodes[n.id],p=s.physics;
  console.log(d.machineId,d.voltageTier,d.amps,d.coilIndex,d.parallelLimit,'->',p.totalParallel,p.actualDuration,p.actualEUt,s.ceilMachineCount);
 }
 fs.writeFileSync('work/'+(root==='.'?'after-':'before-')+preset+'.json',JSON.stringify(v,null,2));
}
});
