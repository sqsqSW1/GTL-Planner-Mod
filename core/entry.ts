import { structures } from './engine/structures';
import { installKernel } from './engine/fastSimplex';
import { createExpansionReader } from './engine/expansion';
import {usePlannerStore as store} from './store/plannerStore';
import {validatePlan} from './store/validation';
import {resolveInputs} from './engine/materials';
import {GTL_COILS, VOLTAGE_TIERS, AMP_PRESETS, PARALLEL_PRESETS,fixedTier,laser,spaceModule,advSpaceModule,computeMachinePhysics,getTierForVoltage} from './engine/gtlPhysics';
import {hatchRules,validParts,linkedPower,parallelHatch,parseHatchOption,getHatchCatalog, suggestDefaultHatches, defaultCoilCount, getConfiguredHatches, getLinkedHatches, buildHatchPatch, buildLinkedPatch, sameHatchSlots, isConfigurableMaintenance, type HatchCategory} from './engine/hatches';

import { optimizeMachine } from './engine/optimize';
import { startLine } from './engine/lineOptimizer';
let lineJob:{plan:object,token:number,job:ReturnType<typeof startLine>}|undefined;

let optimization: { plan:object, id:string, token:number, result:ReturnType<typeof optimizeMachine> }|undefined;
let serial=0;
let readExpansion=createExpansionReader();
// Read-only overlay for the current world. Never remove catalog recipes from
// solver inputs or from a saved plan when moving between servers.
let missingIds=new Set<string>();
const worldCounts=new Map<string,{make:number,use:number,hidden:number}>();
function resetWorldRecipes(ids:string[]){
  optimization=undefined;
  lineJob=undefined;
  missingIds=new Set(ids);
  worldCounts.clear();
}
const mem=new Map(), key='gtl_planner_snapshot_v3';
let lastSnapPlans:unknown, lastSnapActive:unknown, lastSnapStr='';
globalThis.localStorage={
  getItem:k=>mem.get(k),
  setItem:(k,v)=>{
    mem.set(k,v);
    if(k===key){lastSnapStr=v;lastSnapPlans=null;lastSnapActive=null;}
  }
};
export function init(catalog,recipes,current,backup,kernel?){
  installKernel(kernel);
  resetWorldRecipes([]);
  readExpansion=createExpansionReader();
  mem.clear();lastSnapStr='';lastSnapPlans=null;lastSnapActive=null;
  if(current)mem.set(key,current);
  if(backup)mem.set(key+'_previous',backup);
  const payload=[catalog,recipes];
  globalThis.fetch=()=>({ok:true,json:()=>JSON.parse(payload.shift())});
  store.getState().init();
}
const active=()=>{const s=store.getState();return s.plans.find(p=>p.id===s.activePlanId)};
const split=k=>[k.split(':')[0],k.slice(k.indexOf(':')+1)];
export function snapshot(){
 const s=store.getState();
 if(s.plans===lastSnapPlans&&s.activePlanId===lastSnapActive&&lastSnapStr)return lastSnapStr;
 const cached=mem.get(key);
 if(cached&&lastSnapStr===cached&&lastSnapPlans===null){
   lastSnapPlans=s.plans;lastSnapActive=s.activePlanId;
   return cached;
 }
 lastSnapStr=JSON.stringify({plans:s.plans,activeId:s.activePlanId});
 lastSnapPlans=s.plans;lastSnapActive=s.activePlanId;
 return lastSnapStr;
}
function planItemIds(p,ds){
 const set=new Set<string>();
 if(!p)return set;
 for(const n of p.nodes){
  const d=n.data;
  if(d.nodeType==='machine'){
   const r=resolveInputs(ds.recipesById.get(d.recipeId),d);
   if(!r)continue;
   for(const x of r.ii||[])set.add(x.id);
   for(const x of r.io||[])set.add(x.id);
  }else if(d.nodeType==='utility'&&d.resourceKind==='item'&&d.resourceId){
   set.add(d.resourceId);
  }
 }
 for(const t of p.targets||[]){
  if(t.kind==='item'&&t.resourceId)set.add(t.resourceId);
 }
 return set;
}
function buildAltOptions(alts:string[],ds,planItems:Set<string>){
 return alts.map(id=>({
  id,
  name:ds.getResourceName('item',id),
  inPlan:planItems.has(id),
  hasRecipe:(ds.recipesByOutput.get('item:'+id)?.length??0)>0,
 }));
}
function view(){
 const s=store.getState(),p=active(),ds=s.dataset,sol=s.solveResult;
 if(!p)throw Error(s.loadError||'数据仍在加载');
 const planItems=planItemIds(p,ds);
 const name=k=>ds.getResourceName(...split(k));
 const names={},detail={},bom={};
 const bomItemMap=new Map<string,{id:string,name:string,count:number,category:string}>();
 const addBomItem=(category:string,id:string,count:number)=>{
   if(!id||count<=0)return;
   const key=category+'|'+id;
   const prev=bomItemMap.get(key);
   if(prev)prev.count+=count;
   else bomItemMap.set(key,{id,name:ds.getResourceName('item',id),count,category});
 };
 for(const row of sol.resources)names[row.key]=name(row.key);
 for(const n of p.nodes){
   const d=n.data,z=sol.nodes[n.id],input=[],output=[];
   const info=detail[n.id]={input,output};
   const port=(a,k)=>{if(!a.includes(k))a.push(k);names[k]=k==='power'?'电力':name(k)};
   if(d.nodeType==='utility'){
     port(['generator','source'].includes(d.utilityKind)?output:input,d.resourceKind==='power'?'power':d.resourceKind+':'+d.resourceId);
     info.name=d.label||({source:'供应源',sink:'溢出销毁',target:'产出目标',generator:'发电'}[d.utilityKind]);continue;
   }
   if(d.nodeType==='note'){info.name=d.title;continue}
   const r=resolveInputs(ds.recipesById.get(d.recipeId),d),m=ds.machinesById.get(d.machineId);
   info.name=d.customLabel||m?.n||d.machineId;
   const rules=hatchRules(m,r);
   const hc=getHatchCatalog(ds.catalog);
   info.parallel=!!m?.supportsParallelHatch && !!structures[m.id]?.[5];
   info.recipeTier=rules.recipeTier;
   info.energyMax=rules.energyMax && hc.energy.some(h=>rules.allows(h))?rules.energyMax:0;
   info.laserMax=rules.laserMax && hc.laser.some(h=>rules.allows(h))?rules.laserMax:0;
   info.maintenanceMax=rules.maintenanceMax && hc.maintenance.some(h=>rules.allows(h))?1:0;
   info.environment=rules.env;
   const invalid=validParts(ds.catalog,m,d,r);
   info.invalidHatches=Object.keys(invalid).length>0;
   const eSlots=getConfiguredHatches(d,'energy'), lSlots=getConfiguredHatches(d,'laser');
   const eLinked=getLinkedHatches(d,'energy'), lLinked=getLinkedHatches(d,'laser');
   info.energySync=eSlots.length>0&&sameHatchSlots(eLinked,eSlots);
   info.laserSync=lSlots.length>0&&sameHatchSlots(lLinked,lSlots);
   const mapSlotsInfo=(slots:{id:string;count:number}[])=>slots.map(sl=>{
     const hname=ds.getResourceName('item',sl.id);
     const opt=parseHatchOption(sl.id,hname);
     return {
       id:sl.id,
       name:hname,
       count:sl.count,
       tier:opt?.tier??0,
       tierName:opt?.tierName??'',
       amps:opt?.amps??0,
       eut:opt?(VOLTAGE_TIERS[opt.tier]?.voltage??0)*opt.amps:0,
       wireless:!!opt?.wireless,
     };
   });
   info.energySlots=mapSlotsInfo(eSlots);
   info.laserSlots=mapSlotsInfo(lSlots);
   info.energyTotalCount=eSlots.reduce((acc,x)=>acc+x.count,0);
   info.laserTotalCount=lSlots.reduce((acc,x)=>acc+x.count,0);
   info.energyTotalEUt=info.energySlots.reduce((acc,x)=>acc+x.eut*x.count,0);
   info.laserTotalEUt=info.laserSlots.reduce((acc,x)=>acc+x.eut*x.count,0);
   info.maintenanceDurationMultiplier=d.maintenanceDurationMultiplier??1;
   info.maintenanceConfigurable=isConfigurableMaintenance(d.maintenanceHatchId);
   info.fixed=fixedTier(m);info.multi=!!m?.multi;info.supportsLaser=!!m&&laser(m);info.supportsCoil=!!m?.supportsCoil;info.spaceModule=spaceModule(m);info.advSpaceModule=advSpaceModule(m);info.circuit=r.cir;
   const coilObj=GTL_COILS[d.coilIndex]??GTL_COILS[0];
   if(m?.supportsCoil&&coilObj){
     info.coilItemId=coilObj.itemId;
     info.coilName=coilObj.name;
     info.coilTemp=coilObj.temperature;
     info.defaultCoilCount=defaultCoilCount(m);
   }
   if(d.energyHatchId){
     info.energyHatchName=ds.getResourceName('item',d.energyHatchId);
     const eh=parseHatchOption(d.energyHatchId,info.energyHatchName);
     if(eh){
       info.energyHatchTierName=eh.tierName;
       info.energyHatchAmps=eh.amps;
       info.energyHatchEUt=(VOLTAGE_TIERS[eh.tier]?.voltage??0)*eh.amps;
       info.energyHatchWireless=eh.wireless;
     }
   }
   if(d.laserHatchId){
     info.laserHatchName=ds.getResourceName('item',d.laserHatchId);
     const lh=parseHatchOption(d.laserHatchId,info.laserHatchName);
     if(lh){
       info.laserHatchTierName=lh.tierName;
       info.laserHatchAmps=lh.amps;
       info.laserHatchEUt=(VOLTAGE_TIERS[lh.tier]?.voltage??0)*lh.amps;
       info.laserHatchWireless=lh.wireless;
     }
   }
   if(d.maintenanceHatchId)info.maintenanceHatchName=ds.getResourceName('item',d.maintenanceHatchId);
   info.recipeTypeId=r.t;
   info.recipeTypeName=ds.getRecipeTypeName(r.t);
   if(info.parallel&&d.parallelLimit>1){
     const phId=parallelHatch(d.parallelLimit);
     if(phId&&ds.catalog.items[phId]){
       info.parallelHatchId=phId;
       info.parallelHatchName=ds.getResourceName('item',phId);
     }
   }
   info.tools=[];info.alternatives=[];
   for(const [a,kind,ings] of [[input,'item',r.ii],[input,'fluid',r.fi],[output,'item',r.io],[output,'fluid',r.fo]]){
     (ings||[]).forEach((i,index)=>{
       const k=kind+':'+i.id;
       if(i.ch===0){info.tools.push(name(k))}else port(a,k);
       if(i.alts?.length&&ings===r.ii)info.alternatives.push({index,key:k,tag:i.tag||'',options:buildAltOptions(i.alts,ds,planItems)})
     });
   }
   for(const k in z?.inputRates)port(input,k);
   for(const k in z?.outputRates)port(output,k);
   port(r.eup&&!r.eu?output:input,'power');
   const label=[m?.n||d.machineId,VOLTAGE_TIERS[d.voltageTier]?.name,d.amps+'A','并行 '+d.parallelLimit,m?.supportsCoil?GTL_COILS[d.coilIndex]?.name:''].join('  ');
   if(z?.ceilMachineCount){
     bom[label]=(bom[label]||0)+z.ceilMachineCount;
     addBomItem('machine',d.machineId,z.ceilMachineCount);
     if(m?.multi){
       const ph=info.parallel&&d.parallelLimit>1?parallelHatch(d.parallelLimit):null;
       if(ph&&ds.catalog.items[ph])addBomItem('parallel',ph,z.ceilMachineCount);
       if(invalid.energyHatchId!==null)for(const sl of eSlots)addBomItem('energy',sl.id,z.ceilMachineCount*sl.count);
       if(invalid.laserHatchId!==null)for(const sl of lSlots)addBomItem('laser',sl.id,z.ceilMachineCount*sl.count);
       if(invalid.maintenanceHatchId!==null&&d.maintenanceHatchId&&(d.maintenanceHatchCount??0)>0)addBomItem('maintenance',d.maintenanceHatchId,z.ceilMachineCount*d.maintenanceHatchCount);
       if(m.supportsCoil&&(d.coilCount??0)>0&&coilObj)addBomItem('coil',coilObj.itemId,z.ceilMachineCount*d.coilCount);
     }
   }
 }
 const catOrder:Record<string,number>={machine:0,energy:1,laser:2,maintenance:3,coil:4,parallel:5};
 const bomItems=[...bomItemMap.values()].sort((a,b)=>(catOrder[a.category]??9)-(catOrder[b.category]??9)||b.count-a.count||(a.id<b.id?-1:1));
 const rawExp=readExpansion(
   p,
   ds,
   s.expansionPreview&&s.expansionPreview.planId===p.id?s.expansionPreview:null,
   {candidateFilter:s.expansionFilter,focusNodeId:s.expansionFocusNodeId,operatingView:s.expansionOperatingView},
 );
 if(rawExp){
   rawExp.candidates=rawExp.candidates.map(({nodeConfigPatches,nodeExpandedCounts,...card})=>card);
 }
 return {plan:p,solve:sol,expansion:rawExp,detail,names,bom,bomItems,notice:s.storageNotice,plans:s.plans.map(x=>({id:x.id,name:x.name,size:x.nodes.length})),
 tiers:VOLTAGE_TIERS.map(v=>v.name),coils:GTL_COILS.map(c=>c.name+' '+c.temperature+'K'),amps:AMP_PRESETS,parallel:PARALLEL_PRESETS};
}
function dispatch(op,a){
 const s=store.getState(),p=active(),ds=s.dataset;
 if(op==='view')return view();
 if(op==='startLine'){
   lineJob=undefined;optimization=undefined;
   if(s.expansionPreview)throw Error('请先取消扩产预览，再优化原方案');
   const job=startLine(p,ds,s.solveResult,a[0]!==false,missingIds,a[1]===true);
   lineJob={plan:p,token:++serial,job};
   return {token:serial,total:job.total,finished:0,done:false};
 }
 if(op==='stepLine'||op==='applyLine'){
   if(!lineJob||lineJob.plan!==p||lineJob.token!==a[0]||s.expansionPreview)
     throw Error('方案或配方已变化，请重新优化整线');
   if(op==='stepLine')return {token:lineJob.token,...lineJob.job.step()};
   const patches=lineJob.job.edits();
   lineJob=undefined;
   s.applyHatches(patches);
   return view();
 }
 if(op==='optimizeMachine'){
   lineJob=undefined;
   optimization=undefined;
   if(s.expansionPreview)throw Error('请先取消扩产预览，再优化原方案');
   const [id,count,exact]=a;
   const node=p.nodes.find(n=>n.id===id);
   if(missingIds.has(node?.data.recipeId))throw Error('当前世界未加载此配方');
   const result=optimizeMachine(p,ds,s.solveResult,id,count,!!exact);
   optimization={plan:p,id,token:++serial,result};
   return {...result,token:serial,choices:result.choices.map(({patch,...info})=>info)};
 }
 if(op==='applyOptimization'){
   const [token,index]=a;
   if(!optimization||optimization.plan!==p||optimization.token!==token||s.expansionPreview||
      !Number.isInteger(index)||!optimization.result.choices[index])throw Error('方案或配方已变化，请重新优化');
   const {id,result}=optimization;
   optimization=undefined;
   s.updateMachineConfig(id,result.choices[index].patch);
   return view();
 }
 if(op==='worldRecipes'){
   resetWorldRecipes(a[0].filter(id=>ds.recipesById.has(id)));
   const addedTags=a[1]&&typeof a[1]==='object'?ds.applyLiveTags(a[1]):0;
   if(addedTags>0)worldCounts.clear();
   return {missing:missingIds.size,addedTags};
 }
 if(op==='recipeAlts'){
   const r=ds.recipesById.get(a[0]);
   const idx=Number(a[1]);
   const ing=r?.ii?.[idx];
   if(!r||!ing||!ing.alts?.length)return {recipeId:a[0],index:idx,tag:'',currentId:ing?.id||'',options:[]};
   const planItems=planItemIds(p,ds);
   return {recipeId:r.id,index:idx,tag:ing.tag||'',currentId:ing.id,options:buildAltOptions(ing.alts,ds,planItems)};
 }
 if(op==='search'){
   const kind=a[1]==='item'||a[1]==='fluid'?a[1]:'all';
   const {total,page,rows}=ds.searchPage(a[0],kind,a[2]??0,Math.min(300,a[3]??300));
   return {total,page,rows:rows.map(e=>{
     const key=e.kind+':'+e.id;
     const card={key,name:e.name,formula:e.formula,make:e.recipeCount,use:e.usageCount};
     if(!missingIds.size)return card;
     // Use the same deduplicated input (including alternatives) and output
     // lists as recipeIndex. A material is counted only once per world.
     let counts=worldCounts.get(key);
     if(!counts){
       const count=rs=>rs.reduce((n,r)=>n+(missingIds.has(r.id)?0:1),0);
       const make=count(ds.getRecipesProducing(e.kind,e.id));
       const use=count(ds.getRecipesUsing(e.kind,e.id));
       counts={make,use,hidden:e.recipeCount+e.usageCount-make-use};
       worldCounts.set(key,counts);
     }
     return counts.hidden?{...card,...counts}:card;
   })};
 }
 if(op==='recipeIndex'||op==='recipes'||op==='recipePage'||op==='recipeDetail'){
   const full=op==='recipeDetail';
   const [kind,id]=split(a[0]);
   // Only the client knows which recipe IDs are actually loaded in this world.
   // Send a compact index first, then render only the requested visible IDs.
   const source=full ? [ds.recipesById.get(a[1])] : op==='recipePage'
     ? a[1].slice(0,64).map(rid=>ds.recipesById.get(rid))
     : a[1]?ds.getRecipesUsing(kind,id):ds.getRecipesProducing(kind,id);
   const rs=missingIds.size?source.filter(r=>r&&!missingIds.has(r.id)):source;
   // Short lists already fit on one page. Return the original card payload in one call.
   if(op==='recipeIndex' && rs.length>Math.min(64,a[2]??0)){
     const types=new Map();
     const rows=rs.map(r=>{
       if(!types.has(r.t))types.set(r.t,{name:ds.getRecipeTypeName(r.t),machineId:ds.getDefaultMachineForRecipe(r,p.maxTier)?.id||''});
       return [r.id,r.t];
     });
     return {resourceName:ds.getResourceName(kind,id),types:Object.fromEntries(types),rows};
   }
   const extra=x=>full ? {boost:x.b,tag:x.tag,alternatives:x.alts?.map(id=>ds.getResourceName('item',id))} : {};
   const mapSlots=(items,fluids,isInput)=>[
     ...(items||[]).map((x,idx)=>{
       const effId=(isInput&&kind==='item'&&x.alts?.includes(id))?id:x.id;
       return {key:'item:'+effId,name:ds.getResourceName('item',effId),amount:x.n,fluid:false,chance:x.ch??10000,catalyst:x.ch===0,...(isInput&&x.alts&&x.alts.length>1?{slotIndex:idx,altCount:x.alts.length,tag:x.tag||''}:undefined),...(full?extra(x):undefined)};
     }),
     ...(fluids||[]).map(x=>({key:'fluid:'+x.id,name:ds.getResourceName('fluid',x.id),amount:x.n,fluid:true,chance:x.ch??10000,catalyst:x.ch===0,...(full?extra(x):undefined)})),
   ];
   return {
     resourceName:ds.getResourceName(kind,id),
     rows:rs.map(r=>{
       const list=(i,f)=>[...(i||[]).map(x=>ds.getResourceName('item',x.id)+'×'+x.n),...(f||[]).map(x=>ds.getResourceName('fluid',x.id)+' '+x.n+'L')].join(' + ');
       const defM=ds.getDefaultMachineForRecipe(r,p.maxTier);
       const pwr=r.eu||r.eup||0;
       return {
         id:r.id,
         ...(full?{cwu:r.cwu,conditions:r.cond?.map(c=>c.tip),data:r.data}:undefined),
         typeId:r.t,
         machineId:defM?.id||'',
         name:ds.getRecipeTypeName(r.t),
         tierName:VOLTAGE_TIERS[getTierForVoltage(pwr)]?.name||'ULV',
         eu:r.eu||-r.eup||0,
         t:r.d,
         cir:r.cir,
         io:list(r.ii,r.fi)+' → '+list(r.io,r.fo),
         inputs:mapSlots(r.ii,r.fi,true),
         outputs:mapSlots(r.io,r.fo,false),
       };
     }),
   };
 }
 if(op==='machines')return {rows:ds.candidates(ds.recipesById.get(a[0]),p.maxTier).map(m=>({name:m.n,id:m.id,multi:!!m.multi,tier:m.tier,tierName:VOLTAGE_TIERS[m.tier]?.name||''}))};
 if(op==='hatches'){
   const cat=a[0] as HatchCategory, tierFilter=a[1], allowLower=!!a[3];
   const hc=getHatchCatalog(ds.catalog);
   const list=cat==='energy'?hc.energy:cat==='laser'?hc.laser:hc.maintenance;
   const node=a[2] && p.nodes.find(n=>n.id===a[2]);
   if(a[2] && !node)throw Error('节点已移除');
   const rules=node && hatchRules(ds.machinesById.get(node.data.machineId),ds.recipesById.get(node.data.recipeId));
   const filtered=list.filter(h=>(!rules || (allowLower && cat!=='maintenance' ? rules.allowsPart(h) : rules.allows(h))) &&
     (typeof tierFilter!=='number'||cat==='maintenance'||h.tier===tierFilter));
   return {rows:filtered.map(h=>({...h,eut:cat==='maintenance'?0:(VOLTAGE_TIERS[h.tier]?.voltage??0)*h.amps}))};
 }
 if(op==='coils'){
   const node=p.nodes.find(n=>n.id===a[0]);
   if(!node||node.data.nodeType!=='machine')throw Error('无效的机器节点');
   const cfg=node.data;
   const r=resolveInputs(ds.recipesById.get(cfg.recipeId),cfg);
   const m=ds.machinesById.get(cfg.machineId);
   const curPhys=r?computeMachinePhysics(r,m,cfg):null;
   const rows=GTL_COILS.map(c=>{
     const ph=r?computeMachinePhysics(r,m,{...cfg,coilIndex:c.index}):null;
     const speedPct=curPhys?.valid&&curPhys.craftsPerSec>0&&ph?.valid?Math.round((ph.craftsPerSec/curPhys.craftsPerSec-1)*100):0;
     const euPct=curPhys?.valid&&curPhys.actualEUt>0&&ph?.valid?Math.round((ph.actualEUt/curPhys.actualEUt-1)*100):0;
     return {
       index:c.index,
       itemId:c.itemId,
       name:c.name,
       temperature:c.temperature,
       valid:!!ph?.valid,
       error:ph?.error||'',
       actualDuration:ph?.actualDuration??0,
       actualEUt:ph?.actualEUt??0,
       totalParallel:ph?.totalParallel??1,
       craftsPerSec:ph?.craftsPerSec??0,
       speedPct,
       euPct,
       current:c.index===cfg.coilIndex,
     };
   });
   return {rows,defaultCoilCount:defaultCoilCount(m)};
 }
 if(op==='export')return {text:s.exportActivePlanJson()};
 if(op==='setCoil'){
   const [nodeId,coilIndex,coilCount]=a;
   const node=p.nodes.find(n=>n.id===nodeId);
   if(!node||node.data.nodeType!=='machine')throw Error('无效的机器节点');
   const patch:Record<string,unknown>={coilIndex:Math.max(0,Math.min(GTL_COILS.length-1,Number(coilIndex)||0))};
   if(coilCount!==undefined&&coilCount!==null)patch.coilCount=Math.max(0,Math.min(65536,Math.floor(Number(coilCount)||0)));
   s.updateMachineConfig(nodeId,patch);
 }else if(op==='setHatch'){
   const [nodeId,cat,hatchId,count,syncPower]=a;
   const node=p.nodes.find(n=>n.id===nodeId);
   if(!node||node.data.nodeType!=='machine')throw Error('无效的机器节点');
   const m=ds.machinesById.get(node.data.machineId);
   if(!['energy','laser','maintenance'].includes(cat))throw Error('未知仓室类型');
   const rules=hatchRules(m,ds.recipesById.get(node.data.recipeId));
   const opt=getHatchCatalog(ds.catalog).byId.get(hatchId);
   if(!Number.isInteger(count)||count<0||count>0&&
       (!opt||opt.category!==cat||!rules.allows(opt,count)))throw Error('仓室型号、数量或电压不符合结构和配方要求');
   const patch:Record<string,unknown>=cat==='maintenance'
     ? {maintenanceHatchId:count?hatchId:null,maintenanceHatchCount:count}
     : buildHatchPatch(cat,count>0?[{id:hatchId,count}]:[]);
   if((cat==='energy'||cat==='laser')&&!fixedTier(m)){
     const d=node.data;
     const hadLinked=getLinkedHatches(d,cat).length>0;
     if((syncPower&&count>0)||(!count&&hadLinked)){
       patch.energyLinked=d.energyLinked??null;
       patch.energyLinkedHatches=d.energyLinkedHatches??null;
       patch.laserLinked=d.laserLinked??null;
       patch.laserLinkedHatches=d.laserLinkedHatches??null;
       Object.assign(patch, buildLinkedPatch(cat, syncPower&&count>0?[{id:hatchId,count}]:null));
       const supply=linkedPower({...d,...patch});
       if(supply)Object.assign(patch,{voltageTier:supply.tier,amps:supply.amps,hatchCount:supply.count});
       else if(!count)patch.hatchCount=1;
     }
   }
   s.updateMachineConfig(nodeId,patch);
 }else if(op==='setHatchSlots'){
   const [nodeId,cat,rawSlots,syncPower,explicitUnsync]=a;
   const node=p.nodes.find(n=>n.id===nodeId);
   if(!node||node.data.nodeType!=='machine')throw Error('无效的机器节点');
   const m=ds.machinesById.get(node.data.machineId);
   if(cat!=='energy'&&cat!=='laser')throw Error('仅能源仓与激光靶仓支持多仓位配置');
   if(!Array.isArray(rawSlots))throw Error('仓室列表无效');
   const hc=getHatchCatalog(ds.catalog);
   const rules=hatchRules(m,ds.recipesById.get(node.data.recipeId));
   const items:{opt:ReturnType<typeof hc.byId.get>;count:number}[]=[];
   const cleanSlots:{id:string;count:number}[]=[];
   for(const entry of rawSlots){
     if(!entry||typeof entry.id!=='string'||!entry.id)continue;
     const count=Number(entry.count);
     if(!Number.isInteger(count)||count<1)throw Error('仓室数量必须为正整数');
     const opt=hc.byId.get(entry.id);
     if(!opt||opt.category!==cat)throw Error('仓室型号无效：'+entry.id);
     items.push({opt,count});
     cleanSlots.push({id:entry.id,count});
   }
   if(!rules.allowsSet(cat,items as {opt:NonNullable<typeof items[number]['opt']>;count:number}[]))
     throw Error('所选仓室组合不符合结构上限或配方最低电压要求');
   const patch:Record<string,unknown>=buildHatchPatch(cat,cleanSlots);
   if(!fixedTier(m)){
     const d=node.data;
     const hadLinked=getLinkedHatches(d,cat).length>0;
     if((syncPower&&cleanSlots.length>0)||(!cleanSlots.length&&hadLinked)||(explicitUnsync&&!syncPower&&hadLinked)){
       patch.energyLinked=d.energyLinked??null;
       patch.energyLinkedHatches=d.energyLinkedHatches??null;
       patch.laserLinked=d.laserLinked??null;
       patch.laserLinkedHatches=d.laserLinkedHatches??null;
       Object.assign(patch, buildLinkedPatch(cat, syncPower&&cleanSlots.length>0?cleanSlots:null));
       const supply=linkedPower({...d,...patch});
       if(supply)Object.assign(patch,{voltageTier:supply.tier,amps:supply.amps,hatchCount:supply.count});
       else if(!cleanSlots.length)patch.hatchCount=1;
     }
   }
   s.updateMachineConfig(nodeId,patch);
 }else if(op==='setMaintenanceDuration'){
   const [nodeId,rawMul]=a;
   const node=p.nodes.find(n=>n.id===nodeId);
   if(!node||node.data.nodeType!=='machine')throw Error('无效的机器节点');
   if(rawMul==null){
     s.updateMachineConfig(nodeId,{maintenanceDurationMultiplier:undefined});
   }else{
     const n=Number(rawMul);
     if(!Number.isFinite(n)||n<0.01||n>15)throw Error('维护仓处理耗时倍率须在 0.01 ~ 15 之间');
     const rounded=Math.round(n*10000)/10000;
     s.updateMachineConfig(nodeId,{maintenanceDurationMultiplier:Math.abs(rounded-1)<1e-6?undefined:rounded});
   }
 }else if(op==='autoFillHatches'){
   const targetId=a[0];
   const liveCoils=(a[1]&&typeof a[1]==='object'?a[1]:{}) as Record<string,number>;
   const patches=new Map<string,Record<string,unknown>>();
   for(const n of p.nodes){
     if(n.data.nodeType!=='machine')continue;
     if(targetId&&n.id!==targetId)continue;
     const m=ds.machinesById.get(n.data.machineId);
     if(!m?.multi)continue;
     const hasAny=getConfiguredHatches(n.data,'energy').length>0||getConfiguredHatches(n.data,'laser').length>0||(n.data.maintenanceHatchCount??0)>0;
     const needsCoil=m.supportsCoil&&!(n.data.coilCount&&n.data.coilCount>0);
     if(!targetId&&hasAny&&!needsCoil)continue;
     const liveCnt=Number(liveCoils[n.data.machineId]||0);
     if(!targetId&&hasAny&&needsCoil){
       const cnt=liveCnt>0?liveCnt:defaultCoilCount(m);
       if(cnt>0)patches.set(n.id,{coilCount:cnt});
       continue;
     }
     const patch=suggestDefaultHatches(ds.catalog,m,n.data,liveCnt,ds.recipesById.get(n.data.recipeId));
     const invalid=validParts(ds.catalog,m,n.data,ds.recipesById.get(n.data.recipeId));
     if(invalid.energyHatchId===null||invalid.laserHatchId===null){
       patch.energyLinked=null;patch.energyLinkedHatches=null;patch.laserLinked=null;patch.laserLinkedHatches=null;
     }else if(n.data.energyLinked||n.data.energyLinkedHatches?.length||n.data.laserLinked||n.data.laserLinkedHatches?.length){
       // A parts-list refresh must not replace the physical supply being modelled.
       for(const k of ['energyHatchId','energyHatchCount','energyHatches','laserHatchId','laserHatchCount','laserHatches'])delete patch[k];
     }
     if(Object.keys(patch).length)patches.set(n.id,patch);
   }
   if(patches.size)s.applyHatches(patches);
 }else if(op==='add'){
   const r=ds.recipesById.get(a[0]);if(!r)throw Error('当前 GTL 数据库未收录此配方：'+a[0]);
   s.addRecipeNode(r,a[1]||{});
 }else if(op==='import'){
   const data=JSON.parse(a[0]);
   if(!Array.isArray(data.nodes)||data.nodes.length>600||data.edges?.length>4000)throw Error('方案无效或超过 600 节点 / 4000 条连线');
   for(const n of data.nodes)if(Math.abs(n.position?.x)>1000000||Math.abs(n.position?.y)>1000000||['__proto__','constructor','prototype'].includes(n.id))throw Error('节点位置或标识无效');
   const res=s.importPlanJson(a[0]);if(!res.ok)throw Error(res.error);
 }else if(op==='move'){
   for(const n of a[0])if(!Number.isFinite(n?.position?.x)||!Number.isFinite(n?.position?.y)||Math.abs(n.position.x)>1000000||Math.abs(n.position.y)>1000000)throw Error('节点位置无效');
   s.onNodesChange(a[0].map(n=>({...n,type:'position',dragging:false})));
   return view();
 }else if(op==='removeNodes')s.onNodesChange(a[0].map(id=>({type:'remove',id})));
 else if(op==='supply')s.options({supply:{...p.supply,[a[0]]:a[1]}});
 else if(op==='setExpansionConfirmReuse'&&s.expansionPreview){s.setExpansionConfirmReuse(!!a[0]);return view();}
 else if(['openExpansionPreview','closeExpansionPreview','setPreviewTarget','setPreviewBuiltCount','fillPreviewBuiltCounts','selectExpansionCandidate','setExpansionFilter','setExpansionFocusNode','setExpansionOperatingView'].includes(op)){s[op](...a);return view();}
 else if(['setAllMachinesCollapsed','renamePlan','switchPlan'].includes(op)){s[op](...a);return view();}
 else if(['autoWireAll','autoArrange','options','setSolveMode','fillBuiltFromSolved','clearBuiltCounts','setExpansionConfirmReuse','saveExpansionAsNewPlan','confirmExpansionBuilt','undo','redo','createPlan','duplicatePlan','deletePlan','loadPresetPlan','addStickyNote','addUtilityNode','deleteNode','deleteEdge','onConnect','updateMachineConfig','updateNodeData','setTargetRate','toggleVoidResource','removeTarget'].includes(op))s[op](...a);
 else throw Error('未知操作');
 if(op!=='import'){
   const cur=active(),prevEdges=cur?.edges;
   validatePlan(cur,ds);
   if(cur&&cur.edges!==prevEdges){lastSnapStr='';lastSnapPlans=null;}
 }
 return view();
}
export function call(str){
 const [op,...args]=JSON.parse(str),before=store.getState(),prevMem=mem.get(key),prevBak=mem.get(key+'_previous');
 try{return JSON.stringify(dispatch(op,args))}
 catch(e){
   store.setState(before);
   if(prevMem===undefined)mem.delete(key);else mem.set(key,prevMem);
   if(prevBak===undefined)mem.delete(key+'_previous');else mem.set(key+'_previous',prevBak);
   lastSnapStr='';lastSnapPlans=null;lastSnapActive=null;
   return JSON.stringify({error:e.message||String(e)});
 }
}

