const fs=require('fs'),vm=require('vm'),assert=require('assert');
const read=p=>fs.readFileSync(p,'utf8');
const ctx={console,structuredClone};vm.createContext(ctx);
vm.runInContext(read('resources/planner.js'),ctx);
ctx.GTL.init(read('resources/data/gtl-catalog.json'),read('resources/data/gtl-recipes.json'),'','');
const call=(...a)=>JSON.parse(ctx.GTL.call(JSON.stringify(a)));
function compare(id,v){
 const expected=v.solve,actual=JSON.parse(read('work/'+id+'.json'));
 let total=0;
 function cmp(a,b,path){
   if(typeof a==='number'){
      assert(typeof b==='number'&&Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(a)),path+' '+a+' '+b);total++;
   }else if(a && typeof a==='object'){
      assert.equal(Object.keys(a).length,Object.keys(b).length,path);
      if(path==='solve.nodes'||path==='solve.edges'){a=Object.values(a);b=Object.values(b)}
      for(let k in a){
        if(['edgeId','nodeId','steps','previewNodeId'].includes(k))continue;
        if(['cappedNodeIds','pinnedNodeIds'].includes(k)){assert.equal(a[k].length,b[k].length,path+'.'+k);continue;}
        if(k==='id'&&path.startsWith('solve.capacity.bottlenecks.')&&a.kind==='machine')continue;
        cmp(a[k],b[k],path+'.'+k);
      }
   }else assert.strictEqual(a,b,path);
 }
 cmp(expected,actual,'solve');
 console.log(id, total+' numeric fields agree',actual.status);
}
setImmediate(()=>{
 compare('ptfe',call('view'));
 for(let id of ['platinum','radox','radoxClassic','radoxQft'])compare(id,call('loadPresetPlan',id));
 const radoxCap=call('loadPresetPlan','radox');
 call('setSolveMode','capacity',true);
 const pyroId=radoxCap.plan.nodes[2].id;
 compare('radox_cap',call('updateMachineConfig',pyroId,{builtCount:3}));
 compare('full',call('import',read('resources/data/platinum_line_full.json')));
 compare('full_cap',call('setSolveMode','capacity',true));
 // Compare 0.4.0 expansion output between JVM and Node
 call('loadPresetPlan','radox');
 call('setTargetRate','fluid','gtceu:radox',1000,'output');
 call('openExpansionPreview');
 call('fillPreviewBuiltCounts','from_current_balance');
 const nodeExp=call('setPreviewTarget','fluid','gtceu:radox',1440).expansion;
 const jvmExp=JSON.parse(read('work/radox_exp.json'));
 assert.equal(nodeExp.totalBuiltKnown,jvmExp.totalBuiltKnown);
 assert.equal(nodeExp.totalAdded,jvmExp.totalAdded);
 assert.equal(nodeExp.totalExpanded,jvmExp.totalExpanded);
 assert.equal(nodeExp.allPostTargetsMet,jvmExp.allPostTargetsMet);
 assert(Math.abs(nodeExp.targets[0].currentMaxRate-jvmExp.targets[0].currentMaxRate)<=1e-8);
 assert(Math.abs(nodeExp.targets[0].postMaxRate-jvmExp.targets[0].postMaxRate)<=1e-8);
 assert.equal(nodeExp.incrementalBom.orderItemTypes,jvmExp.incrementalBom.orderItemTypes);
 assert.equal(nodeExp.candidates.length,jvmExp.candidates.length);
 console.log('radox_exp expansion & incremental BOM fields agree optimal');
});
