const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const read=p=>fs.readFileSync(p,'utf8');
const compiled=read(process.argv[2]);
const catalog=read('resources/data/gtl-catalog.json'),recipes=read('resources/data/gtl-recipes.json');
const full=read('resources/data/platinum_line_full.json');
const open=async (current='',backup='')=>{
 const ctx={console,structuredClone};vm.createContext(ctx);vm.runInContext(compiled,ctx);
 ctx.GTL.init(catalog,recipes,current,backup);
 await new Promise(resolve=>setImmediate(resolve));
 return {call:(...args)=>{const result=JSON.parse(ctx.GTL.call(JSON.stringify(args)));assert(!result.error,result.error);return result},raw:(...a)=>JSON.parse(ctx.GTL.call(JSON.stringify(a))),save:()=>ctx.GTL.snapshot()};
};
(async()=>{
 const {call}=await open();
 call('import',full);
 const v=call('autoArrange');
 assert.equal(v.plan.edges.length,310);
 fs.writeFileSync('work/prior-arrange.json',JSON.stringify(v));
})().catch(e=>{console.error(e);process.exitCode=1;});
