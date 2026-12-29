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
 const v=call('import',read('data/platinum_line_full.json'));
 const orig=v.plan.nodes;
 const expected=orig.map((n,i)=>i%3===1?n:{...n,position:{x:n.position.x+65.25,y:n.position.y-102.5}});
 const edits=expected.filter((n,i)=>n!==orig[i]).map(({id,position})=>({id,position}));
 const changed=call('move',edits);
 assert.deepEqual(changed.plan.nodes,expected);
 assert.deepEqual(changed.plan.edges,v.plan.edges);
 assert.deepEqual(changed.solve,v.solve);
 const snap=save();
 assert.deepEqual(call('move',edits).plan.nodes,expected);
 assert.equal(save(),snap);
 assert.deepEqual(call('undo').plan.nodes,orig);
 assert.deepEqual(call('redo').plan.nodes,expected);
 assert(call('move',[edits[0],{id:edits[1].id,position:{x:1000001,y:0}}]).error);
 assert.deepEqual(call('view').plan.nodes,expected);
 const reopened=await start(snap);
 assert.deepEqual(reopened.call('view').plan.nodes,expected);
 call('undo');
 const single=call('move',[edits[0]]).plan.nodes;
 assert.deepEqual(call('redo').plan.nodes,single);
 assert.deepEqual(call('undo').plan.nodes,orig);
 console.log('GROUP MOVE PASS',edits.length,'of',orig.length,'cards, exact fractional positions, edges and solve identical, undo redo no-op invalid edit and reopen');
})();
