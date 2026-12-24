import {usePlannerStore as store} from './store/plannerStore';
import {validatePlan} from './store/validation';
import {resolveInputs} from './engine/materials';
import {GTL_COILS, VOLTAGE_TIERS, AMP_PRESETS, PARALLEL_PRESETS,fixedTier} from './engine/gtlPhysics';

const mem=new Map(), key='gtl_planner_snapshot_v3';
globalThis.localStorage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)};
export function init(catalog,recipes,current,backup){
  if(current)mem.set(key,current);
  if(backup)mem.set(key+'_previous',backup);
  const payload=[catalog,recipes];
  globalThis.fetch=()=>({ok:true,json:()=>JSON.parse(payload.shift())});
  store.getState().init();
}
const active=()=>{const s=store.getState();return s.plans.find(p=>p.id===s.activePlanId)};
const split=k=>[k.split(':')[0],k.slice(k.indexOf(':')+1)];
export function snapshot(){
 const s=store.getState();return JSON.stringify({plans:s.plans,activeId:s.activePlanId});
}
function view(){
 const s=store.getState(),p=active(),ds=s.dataset,sol=s.solveResult;
 if(!p)throw Error(s.loadError||'数据仍在加载');
 const name=k=>ds.getResourceName(...split(k));
 const names={},detail={},bom={};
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
   info.fixed=fixedTier(m);info.circuit=r.cir;
   info.tools=[];info.alternatives=[];
   for(const [a,kind,ings] of [[input,'item',r.ii],[input,'fluid',r.fi],[output,'item',r.io],[output,'fluid',r.fo]]){
     (ings||[]).forEach((i,index)=>{
       const k=kind+':'+i.id;
       if(i.ch===0){info.tools.push(name(k))}else port(a,k);
       if(i.alts?.length&&ings===r.ii)info.alternatives.push({index,key:k,options:i.alts.map(id=>({id,name:ds.getResourceName(kind,id)}))})
     });
   }
   for(const k in z?.inputRates)port(input,k);
   for(const k in z?.outputRates)port(output,k);
   port(r.eup&&!r.eu?output:input,'power');
   const label=[m?.n||d.machineId,VOLTAGE_TIERS[d.voltageTier]?.name,d.amps+'A','并行 '+d.parallelLimit,m?.supportsCoil?GTL_COILS[d.coilIndex]?.name:''].join('  ');
   if(z?.ceilMachineCount)bom[label]=(bom[label]||0)+z.ceilMachineCount;
 }
 return {plan:p,solve:sol,detail,names,bom,notice:s.storageNotice,plans:s.plans.map(x=>({id:x.id,name:x.name,size:x.nodes.length})),
 tiers:VOLTAGE_TIERS.map(v=>v.name),coils:GTL_COILS.map(c=>c.name+' '+c.temperature+'K'),amps:AMP_PRESETS,parallel:PARALLEL_PRESETS};
}
function dispatch(op,a){
 const s=store.getState(),p=active(),ds=s.dataset;
 if(op==='view')return view();
 if(op==='search')return {rows:ds.searchResources(a[0],'all',300).map(e=>({key:e.kind+':'+e.id,name:e.name,formula:e.formula,make:e.recipeCount,use:e.usageCount}))};
 if(op==='recipes'){
   const [kind,id]=split(a[0]);
   const rs=a[1]?ds.getRecipesUsing(kind,id):ds.getRecipesProducing(kind,id);
   return {rows:rs.map(r=>{
     const list=(i,f)=>[...(i||[]).map(x=>ds.getResourceName('item',x.id)+'×'+x.n),...(f||[]).map(x=>ds.getResourceName('fluid',x.id)+' '+x.n+'L')].join(' + ');
     return {id:r.id,name:ds.getRecipeTypeName(r.t),eu:r.eu||-r.eup||0,t:r.d,cir:r.cir,io:list(r.ii,r.fi)+' → '+list(r.io,r.fo)}
   })};
 }
 if(op==='machines')return {rows:ds.candidates(ds.recipesById.get(a[0]),p.maxTier).map(m=>({name:m.n,id:m.id}))};
 if(op==='export')return {text:s.exportActivePlanJson()};
 if(op==='add'){
   const r=ds.recipesById.get(a[0]);if(!r)throw Error('当前 GTL 数据库未收录此配方：'+a[0]);
   s.addRecipeNode(r,a[1]||{});
 }else if(op==='import'){
   const data=JSON.parse(a[0]);
   if(!Array.isArray(data.nodes)||data.nodes.length>600||data.edges?.length>4000)throw Error('方案无效或超过 600 节点 / 4000 条连线');
   for(const n of data.nodes)if(Math.abs(n.position?.x)>1000000||Math.abs(n.position?.y)>1000000||['__proto__','constructor','prototype'].includes(n.id))throw Error('节点位置或标识无效');
   const res=s.importPlanJson(a[0]);if(!res.ok)throw Error(res.error);
 }else if(op==='move')s.onNodesChange(a[0].map(n=>({...n,type:'position',dragging:false})));
 else if(op==='removeNodes')s.onNodesChange(a[0].map(id=>({type:'remove',id})));
 else if(op==='supply')s.options({supply:{...p.supply,[a[0]]:a[1]}});
 else if(['autoWireAll','autoArrange','setAllMachinesCollapsed','options','undo','redo','createPlan','switchPlan','duplicatePlan','deletePlan','renamePlan','loadPresetPlan','addStickyNote','addUtilityNode','deleteNode','deleteEdge','onConnect','updateMachineConfig','updateNodeData','setTargetRate','toggleVoidResource','removeTarget'].includes(op))s[op](...a);
 else throw Error('未知操作');
 validatePlan(JSON.parse(JSON.stringify(active())),ds);
 return view();
}
export function call(str){
 const [op,...args]=JSON.parse(str),before=store.getState();
 try{return JSON.stringify(dispatch(op,args))}
 catch(e){store.setState(before);return JSON.stringify({error:e.message||String(e)})}
}

