const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const code=require('esbuild').buildSync({entryPoints:['core/engine/fastSimplex.ts'],bundle:true,write:false,format:'iife',globalName:'LP'}).outputFiles[0].text;
const ctx={console};vm.createContext(ctx);vm.runInContext(code,ctx);
const lp=ctx.LP;
let seed=481516;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const cases=[],requests=[];
for(let i=0;i<160;i++){
 const direction=i%2?'minimize':'maximize', sign=i%2?-1:1;
 const constraints=new Map(),variables=new Map();
 for(let c=0;c<65;c++){
  const name='x'+c;
  constraints.set(name,{max:1+rand()*100});
  const col=new Map([[name,1],['obj',sign*(1+rand()*5)]]);
  for(let r=0;r<10;r++)if(rand()<0.24)col.set('b'+r,rand()*4-1);
  variables.set(name,col);
 }
 for(let r=0;r<10;r++)constraints.set('b'+r,{max:8+rand()*50});
 constraints.set('x2',{equal:0.75});
 constraints.set('x3',{min:0.1,max:3});
 switch(i%8){
  case 0:constraints.set('x0',{max:-1});break;
  case 1:variables.set('free',new Map([['obj',sign]]));break;
 }
 const model={direction,objective:'obj',constraints,variables};
 const options={precision:[1e-7,1e-8,1e-9,1e-10][i%4],includeZeroVariables:!!(i%3),maxPivots:i%8===2?1:8192};
 lp.installKernel(undefined);
 const expected=lp.solve(model,options);
 lp.installKernel(payload=>{requests.push(payload);return 'cycled'});
 lp.solve(model,options);
 cases.push({model,options,expected});
}
assert.equal(requests.length,cases.length);
const result=require('child_process').spawnSync('java',['-cp',process.argv[2],'gtl.planner.KernelTest'],{input:requests.join('\n')+'\n',encoding:'utf8',maxBuffer:8*1024*1024});
assert.equal(result.status,0,result.stderr);
const replies=result.stdout.trim().split(/\r?\n/);
assert.equal(replies.length,cases.length);
const counts={};
for(let i=0;i<cases.length;i++){
 const {model,options,expected}=cases[i];
 lp.installKernel(()=>replies[i]);
 const actual=lp.solve(model,options);
 assert.deepEqual(actual,expected,'LP '+i);
 counts[actual.status]=(counts[actual.status]||0)+1;
}
assert.equal(Object.keys(counts).length,4);
console.log('KERNEL PASS JS vs Java',counts);
