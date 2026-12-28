import type { GtlDataset } from './dataset';
import type { SavedPlan, PlanSolveResult, MachineNodeConfig } from '../types/gtl';
import { solveProductionPlan } from './lpSolver';
import { optimizeMachine, preservesLine } from './optimize';
import { getConfiguredHatches } from './hatches';
import { spaceModule } from './gtlPhysics';

type Patch=Partial<MachineNodeConfig>;
type Row={id:string,name:string,product:string,reason:string,before:number,after:number,
  avgBefore:number,avgAfter:number,load:number,changed:boolean,pinned:boolean,
  energy:string,parallel:string,upgrade:string,oldParts:string};

function solve(plan:SavedPlan,ds:GtlDataset){
  return solveProductionPlan(plan,{recipesById:ds.recipesById,machinesById:ds.machinesById,
    getResourceName:(kind,id)=>ds.getResourceName(kind,id)});
}

// Each step runs on the solver worker. The UI requests another only while the preview is open.
// A step sees all previously accepted edits, but never mutates the stored plan.
export function startLine(plan:SavedPlan,ds:GtlDataset,base:PlanSolveResult,motors:boolean,missing:Set<string>,noIncrease=false){
  if(base.solveMode!=='balance')throw Error('请切回配平模式后再优化');
  if(base.basis.kind==='preview')throw Error('请先锁定末端机器满载台数或设置产量目标');
  if(!preservesLine(base,base))throw Error('原方案有配平缺口或锁定未满足，请先检查诊断');
  const machines=plan.nodes.filter(n=>n.data.nodeType==='machine');
  if(!machines.length)throw Error('当前方案没有机器');
  for(const n of machines){
    if(n.data.nodeType!=='machine')continue;
    const z=base.nodes[n.id];
    if(!z||missing.has(n.data.recipeId))throw Error('当前方案有缺失配方，请先检查诊断');
    if(n.data.pinnedCount!=null&&(!z.physics.valid||Math.abs(z.machineCount-n.data.pinnedCount)>1e-6))
      throw Error('原方案的满载锁定未满足');
  }
  const patches=new Map<string,Patch>();
  const rows:Row[]=[];
  let current=plan,sol=base,tested=0,checked=0,done=false;
  function step(){
    if(done)throw Error('本次试算已经完成');
    const n=machines[rows.length],d=n.data;
    if(d.nodeType!=='machine')throw Error('工序状态已变化');
    const z=base.nodes[n.id],m=ds.machinesById.get(d.machineId),recipe=ds.recipesById.get(d.recipeId);
    const linked=Object.keys(z.outputRates).filter(k=>k!=='power'&&base.resources.some(x=>x.key===k&&x.consumedPerSec>0));
    const product=linked.length?linked.map(k=>ds.getResourceName(k.startsWith('fluid:')?'fluid':'item',k.slice(k.indexOf(':')+1))).join(' / '):recipe?.io?.[0] ? ds.getResourceName('item',recipe.io[0].id) :
      recipe?.fo?.[0] ? ds.getResourceName('fluid',recipe.fo[0].id) : d.recipeId;
    const oldParts=(['energy','laser'] as const).flatMap(cat=>getConfiguredHatches(d,cat))
      .map(h=>ds.getResourceName('item',h.id)+(h.count>1?' ×'+h.count:'')).join(' + ');
    const row:Row={id:n.id,name:d.customLabel||m?.n||d.machineId,product,reason:'',
      before:z.ceilMachineCount,after:z.ceilMachineCount,avgBefore:z.totalEUt,avgAfter:z.totalEUt,
      load:z.utilization,changed:false,pinned:d.pinnedCount!=null,energy:'',parallel:'',upgrade:'',
      oldParts:(oldParts||'手动供电')+' · 并行 '+d.parallelLimit};
    if(row.pinned)row.reason='满载锁定，全部参数保留';
    else if(!z.physics.valid)row.reason='原配置无效，保留并检查诊断';
    else if(!z.ceilMachineCount)row.reason='未参与生产，保留原配置';
    else if(!z.physics.actualEUt||z.physics.generatedEUt)row.reason='非耗电工序，保留原配置';
    else {
      let result:ReturnType<typeof optimizeMachine>|undefined;
      try{result=optimizeMachine(current,ds,sol,n.id,z.ceilMachineCount,false,{motors,noIncrease});}
      catch(err){
        const msg=String((err as Error).message);
        if(!['仅支持可调能源仓的耗电多方块机器','请先修正维护仓配置'].includes(msg))throw err;
        row.reason=msg;
      }
      if(result){
        tested+=result.tested;checked+=result.checked;
        const best=result.choices[0];
        if(best){
          const proposal={...current,nodes:current.nodes.map(x=>x.id===n.id?{...x,data:{...d,...best.patch}}:x)};
          const trial=solve(proposal,ds);
          if(preservesLine(base,trial)){
            current=proposal;sol=trial;patches.set(n.id,best.patch);
            row.changed=true;row.energy=best.energy;
            row.parallel=spaceModule(m)?'动力模块 MK'+best.motor:best.parallel+' · '+best.limit;
            if(best.patch.moduleTier)row.upgrade='动力模块 MK'+(d.moduleTier??1)+' → MK'+best.motor;
            row.after=best.needed;
            row.reason=best.needed===1?'单台可满足产量':'可行组合至少需 '+best.needed+' 台';
          }else row.reason='联合配平改变了物料流量，保留原配置';
        }else if(result.checked>=64)row.reason='复核达到上限，保留原配置';
        else if(!Number.isFinite(result.minCount))row.reason='没有符合条件的供电组合，保留原配置';
        else row.reason=z.ceilMachineCount===1?'已为 1 台，未找到更省电的组合':'未找到可减台或省电的组合';
        if(row.after>1&&spaceModule(m)&&!motors)row.reason='保留现有动力模块，仍需 '+row.after+' 台';
        if(row.after>1&&noIncrease)row.reason='限制工序耗电不增加，仍需 '+row.after+' 台';
      }
    }
    rows.push(row);
    if(rows.length<machines.length)return {done:false,finished:rows.length,total:machines.length,tested,name:row.name};
    if(noIncrease&&sol.totalEUtConsumed>base.totalEUtConsumed*(1+1e-8)+1e-6)throw Error('整线耗电升高，已保留原方案');
    if(!preservesLine(base,sol))throw Error('整线复核未通过，已保留原方案');
    for(const r of rows){
      const after=sol.nodes[r.id];
      if(after.ceilMachineCount!==r.after)throw Error('工序台数发生变化，请复核连线');
      r.load=after.utilization;r.avgAfter=after.totalEUt;
    }
    done=true;
    return {done,rows,tested,checked,motors,noIncrease,changed:patches.size,basis:base.basis.detail,
      before:base.totalMachineCount,after:sol.totalMachineCount,avgBefore:base.totalEUtConsumed,
      avgAfter:sol.totalEUtConsumed,peakBefore:base.peakEUt,peakAfter:sol.peakEUt,
      single:rows.filter(r=>!r.pinned&&r.after===1).length,multi:rows.filter(r=>!r.pinned&&r.after>1).length,
      upgrades:rows.filter(r=>r.upgrade).length,raised:rows.filter(r=>r.avgAfter>r.avgBefore*1.000001+1e-6).length};
  }
  return {step,total:machines.length,edits(){
    if(!done||!patches.size)throw Error('暂无可以应用的整线推荐');
    return patches;
  }};
}
