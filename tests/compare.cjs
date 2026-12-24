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
      for(let k in a)if(!['edgeId','nodeId','steps'].includes(k))cmp(a[k],b[k],path+'.'+k);
   }else assert.strictEqual(a,b,path);
 }
 cmp(expected,actual,'solve');
 console.log(id, total+' numeric fields agree',actual.status);
}
setImmediate(()=>{
 compare('ptfe',call('view'));
 for(let id of ['platinum','radox','radoxClassic','radoxQft'])compare(id,call('loadPresetPlan',id));
 compare('full',call('import',read('resources/data/platinum_line_full.json')));
});
