import type { GtlDataset } from './dataset';
import type { SavedPlan, PlanSolveResult, MachineNodeConfig } from '../types/gtl';
import { computeMachinePhysics, effectiveIngredientAmount, fixedTier, PARALLEL_PRESETS, spaceModule } from './gtlPhysics';
import { buildHatchPatch, buildLinkedPatch, getConfiguredHatches, getLinkedHatches,
  getHatchCatalog, hatchRules, linkedPower, parallelHatch, sameHatchSlots, validParts, type HatchOption } from './hatches';
import { resolveInputs } from './materials';
import { solveProductionPlan } from './lpSolver';
import { structures } from './structures';

const close = (a:number,b:number) => Math.abs(a-b) <= 1e-7 * Math.max(1,Math.abs(a),Math.abs(b));
const feasible = (s:PlanSolveResult) => s.status==='optimal'||s.status==='feasible';

// Do not let the LP replace local output with imports or redirect work to another branch.
export function preservesLine(base:PlanSolveResult, next:PlanSolveResult) {
  if (!feasible(next)||next.resources.some(x=>(x.deficit??0)>1e-7)) return false;
  for (const [id,old] of Object.entries(base.nodes)) {
    const now=next.nodes[id];
    if (!now || !close(old.machineCount*old.physics.craftsPerSec,now.machineCount*now.physics.craftsPerSec)) return false;
    for(const side of ['inputRates','outputRates'] as const) {
      for(const k of new Set([...Object.keys(old[side]),...Object.keys(now[side])]))
        if(k!=='power'&&!close(old[side][k]??0,now[side][k]??0)) return false;
    }
  }
  return base.basis.pinnedNodeIds.every(id=>close(next.nodes[id].utilization,1));
}

export function optimizeMachine(plan:SavedPlan, ds:GtlDataset, base:PlanSolveResult, id:string, count:number, exact:boolean, line?:{motors:boolean,noIncrease:boolean}) {
  if (!Number.isSafeInteger(count)||count<1) throw Error('请输入正整数台数');
  if (base.solveMode!=='balance') throw Error('请切回目标配平模式');
  if (base.basis.kind==='preview') throw Error('请先锁定末端机器满载台数，或设置目标产量');
  if (!feasible(base)||base.resources.some(x=>(x.deficit??0)>1e-7)) throw Error('请先解决原方案的配平缺口');
  const cfg=plan.nodes.find(n=>n.id===id)?.data, old=base.nodes[id];
  if (cfg?.nodeType!=='machine') throw Error('请选择机器工序');
  if (cfg.pinnedCount!=null) throw Error('此工序已满载锁定。请保留末端锁定，只优化未锁定的上游工序');
  if (!old?.physics.valid||!(old.machineCount>0)) throw Error('该工序未参与配平，请检查连线和机器配置');
  const m=ds.machinesById.get(cfg.machineId), r=resolveInputs(ds.recipesById.get(cfg.recipeId),cfg);
  const rules=hatchRules(m,r);
  if (!m||!r||fixedTier(m)||!rules.energyMax||!old.physics.actualEUt||old.physics.generatedEUt)
    throw Error('仅支持可调能源仓的耗电多方块机器');
  if(!line&&(getConfiguredHatches(cfg,'laser').length||getLinkedHatches(cfg,'laser').length))
    throw Error('已装激光靶仓，暂不支持混合供电优化');
  const demand=old.physics.craftsPerSec*old.machineCount;
  const tier=plan.maxTier??14, catalog=getHatchCatalog(ds.catalog);
  const options=catalog.energy.filter(h=>h.tier<=tier&&rules.allowsPart(h));
  const limits=m.supportsParallelHatch&&structures[m.id]?.[5]
    ? PARALLEL_PRESETS.filter(n=>n<=Math.max(1,4**(tier-2))&&(n===1||tier>=5))
    : [cfg.parallelLimit];
  if (Object.keys(validParts(ds.catalog,m,cfg,r)).some(k=>k.startsWith('maintenance')))throw Error('请先修正维护仓配置');
  const current=getConfiguredHatches(cfg,'energy');
  const laserSlots=getConfiguredHatches(cfg,'laser');
  const motor=cfg.moduleTier??1;
  const motors=line?.motors&&spaceModule(m)?Array.from({length:8-motor},(_,i)=>motor+i):[motor];
  const boosted=[...(r.ii??[]),...(r.fi??[]),...(r.io??[]),...(r.fo??[])].filter(x=>x.b);
  const original=old.physics;
  const laserOptions=catalog.laser.filter(h=>h.tier<=tier&&rules.allows(h,1));
  type Choice={patch:Partial<MachineNodeConfig>,energy:string,parallel:string,limit:number,
    power:number,tier:number,slots:number,changes:number,peak:number,speed:number,average:number,required:number,motor:number};
  const order=(a:Choice,b:Choice)=>(line?a.required-b.required:0)||(close(a.average,b.average)?0:a.average-b.average)||a.peak-b.peak||a.motor-b.motor||a.limit-b.limit||a.changes-b.changes||
    a.slots-b.slots||a.tier-b.tier||a.power-b.power||a.peak-b.peak;
  const candidates=new Map<string,Choice>();
  let tested=0,minCount=Infinity;
  type Supply={patch:Partial<MachineNodeConfig>,power:number,tier:number,energy:string,changed:number,slots:number};
  const supplies=new Map<string,Supply>();
  function register(parts:HatchOption[],laserParts:typeof laserSlots=[]) {
    const slots=parts.map(h=>({id:h.id,count:1}));
    const patch={...buildHatchPatch('energy',slots),...buildLinkedPatch('energy',slots),
      ...(line?{...buildHatchPatch('laser',laserParts),...buildLinkedPatch('laser',laserParts)}:{})};
    const supply=linkedPower({...cfg,...patch});
    if(!supply||supply.tier>tier)return;
    const key=[supply.tier,supply.count,supply.amps,supply.power].join('/');
    const changed=Number(!sameHatchSlots(current,slots))+Number(!sameHatchSlots(laserSlots,laserParts));
    const energy=[...parts.map(h=>h.name),...laserParts.map(h=>(h.count>1?h.count+'×':'')+catalog.byId.get(h.id)?.name)].join(' + ');
    const prev=supplies.get(key);
    if(prev&&prev.changed<=changed)return;
    supplies.set(key,{patch:{...patch,voltageTier:supply.tier,amps:supply.amps,hatchCount:supply.count},
      energy,power:supply.power,tier:supply.tier,changed,slots:parts.length+laserParts.reduce((n,h)=>n+h.count,0)});
  }
  const canKeepLaser=line&&laserSlots.length&&laserSlots.every(x=>(catalog.byId.get(x.id)?.tier??99)<=tier)
    &&!Object.keys(validParts(ds.catalog,m,cfg,r)).some(k=>k.startsWith('laser'));
  function registerEnergy(parts:HatchOption[]) {
    if(!rules.allowsSet('energy',parts.map(opt=>({opt,count:1}))))return;
    register(parts);
    if(canKeepLaser)register(parts,laserSlots);
  }
  function evaluate(supply:Supply) {
    for(const mk of motors)for(const limit of limits){
      const patch={...supply.patch,parallelLimit:limit,...(mk!==motor?{moduleTier:mk}:{})};
      const phys=computeMachinePhysics(r!,m,{...cfg,...patch},false);
      tested++;
      if(!phys.valid||!(phys.craftsPerSec>0)||!(phys.actualEUt>0)||phys.actualEUt>supply.power) continue;
      if(line&&((phys.outputMultiplier??1)!==(original.outputMultiplier??1)||
        boosted.some(x=>!close(effectiveIngredientAmount(x,phys.chanceBoostTiers),effectiveIngredientAmount(x,original.chanceBoostTiers)))))continue;
      const needed=Math.max(1,Math.ceil(demand/phys.craftsPerSec-1e-8));
      if(line?.noIncrease&&demand/phys.craftsPerSec*phys.actualEUt>old.totalEUt*(1+1e-9)+1e-7)continue;
      minCount=Math.min(minCount,needed);
      if(needed>count||(exact&&needed!==count))continue;
      const ph=limit>1?parallelHatch(limit):null;
      const choice={patch,energy:supply.energy,limit,motor:mk,required:needed,parallel:ph?ds.getResourceName('item',ph):'无需并行仓',
        power:supply.power,tier:supply.tier,slots:supply.slots,changes:supply.changed+Number(limit!==cfg.parallelLimit)+Number(mk!==motor),
        peak:phys.actualEUt,speed:phys.craftsPerSec,average:demand/phys.craftsPerSec*phys.actualEUt};
      // Keep the easiest swap per equivalent LP column at each parallel tier.
      const key=[limit,choice.speed,choice.peak,phys.chanceBoostTiers,phys.outputMultiplier,phys.cwuPerSec].join('/');
      const prev=candidates.get(key);
      if(!prev||order(choice,prev)<0)candidates.set(key,choice);
    }
  }
  for(const [i,h] of options.entries()){
    registerEnergy([h]);
    if(rules.energyMax>=2)for(let j=i;j<options.length;j++)registerEnergy([h,options[j]]);
  }
  if(line&&rules.laserMax){
    for(const h of laserOptions)register([],[{id:h.id,count:1}]);
    if(canKeepLaser)register([],laserSlots);
  }
  for(const supply of supplies.values())evaluate(supply);
  const choices: (Choice & {utilization:number,needed:number,line:number})[]=[], seen=new Set<number>();
  let checked=0;
  for(const c of [...candidates.values()].sort(order)){
    if(checked>=64)break; // Keep a pathological graph from monopolizing the solver queue.
    if(seen.has(c.limit)||choices.some(x=>x.limit<c.limit&&x.peak<=c.peak&&x.changes<=c.changes))continue;
    if(line&&c.required===old.ceilMachineCount&&c.average>=old.totalEUt-Math.max(1e-7,old.totalEUt*1e-10)
      &&(current.length||laserSlots.length||c.average>old.totalEUt+1e-7))break;
    const data={...cfg,...c.patch};
    if(Object.keys(validParts(ds.catalog,m,data,r)).length)continue;
    const nodes=plan.nodes.map(n=>n.id===id?{...n,data}:n);
    const next=solveProductionPlan({...plan,nodes},{recipesById:ds.recipesById,machinesById:ds.machinesById,getResourceName:(kind,key)=>ds.getResourceName(kind,key)});
    checked++;
    const z=next.nodes[id];
    if(!z||!preservesLine(base,next)||z.ceilMachineCount!==c.required||z.ceilMachineCount>count||(exact&&z.ceilMachineCount!==count))continue;
    choices.push({...c,average:z.totalEUt,utilization:z.utilization,needed:z.ceilMachineCount,line:next.totalEUtConsumed});
    seen.add(c.limit);
    if(line||choices.length===4)break;
  }
  return {choices,tested,checked,count,exact,demand,minCount,baseline:old.totalEUt,before:old.ceilMachineCount,
    basis:base.basis.detail,reason:choices.length?'':checked>=64?'整线复核达到 64 组，尚未找到保持各工序流量的组合':Number.isFinite(minCount)&&minCount>count?
      '当前科技上限下至少需要 '+minCount+' 台，请提高台数或科技上限':
      '没有保持整线产量的组合，请检查科技上限、维护仓和批处理限制，或改用台数上限'};
}
