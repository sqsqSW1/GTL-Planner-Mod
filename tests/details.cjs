const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const recipes=read('resources/data/gtl-recipes.json');
const ctx=vm.createContext({console,structuredClone});
vm.runInContext(read('resources/planner.js'),ctx);
ctx.GTL.init(read('resources/data/gtl-catalog.json'),recipes,'','');
setImmediate(()=>{
  const before=ctx.GTL.snapshot();
  const data=JSON.parse(recipes);
  const catalogItems=JSON.parse(read('resources/data/gtl-catalog.json')).items;
  const form={'dense_plates':'dense_@_plate','double_plates':'double_@_plate','frames':'@_frame','gears':'@_gear','small_gears':'small_@_gear','rods/long':'long_@_rod','plates':'@_plate'};
  const client=process.argv[2]?new Set(read(process.argv[2]).split(/\r?\n/)):null;
  const totals={tagsResolved:0,recipes:0,slots:0,inputs:0,outputs:0,nonConsumed:0,chanced:0,boosted:0,lowest:10000,maxAmount:0};
  const sizes=['id,inputs,outputs'];
  const detail=id=>{
    const result=JSON.parse(ctx.GTL.call(JSON.stringify(['recipeDetail','item:minecraft:iron_ingot',id])));
    assert(!result.error,result.error);assert.equal(result.rows.length,1);
    return result.rows[0];
  };
  for(const r of data){
    const ii=r.ii??[],fi=r.fi??[],io=r.io??[],fo=r.fo??[];
    if(ii.length+fi.length<=12&&io.length+fo.length<=8)continue;
    if(client)assert(client.has(r.id),r.id);
    const row=detail(r.id);
    assert.equal(row.id,r.id);assert.equal(row.typeId,r.t);
    assert.equal(row.cir,r.cir);assert.equal(row.t,r.d);
    assert.equal(row.cwu,r.cwu);assert.deepEqual(row.data,r.data);
    assert.deepEqual(row.conditions,r.cond?.map(c=>c.tip));
    assert.equal(row.eu,r.eu||-r.eup||0);
    function verify(slots,items,fluids){
      const source=[...items,...fluids];
      assert.equal(slots.length,source.length);
      source.forEach((x,n)=>{
        const s=slots[n],fluid=n>=items.length;
        assert(s.name);
        if(x.id.startsWith('#')){
          assert.equal('#'+s.tag,x.id);
          const split=x.id.lastIndexOf('/'),pattern=form[x.id.slice(7,split)];
          assert(pattern,x.id);
          const id=s.key.slice(5);
          assert(catalogItems[id],id);
          assert.equal(id.split(':')[1],pattern.replace('@',x.id.slice(split+1)));
          totals.tagsResolved++;
        }else assert.equal(s.key,(fluid?'fluid:':'item:')+x.id);
        assert.equal(s.amount,x.n);assert.equal(s.fluid,fluid);assert.equal(s.tag,x.tag);
        assert.equal(s.catalyst,x.ch===0);assert.equal(s.chance,x.ch??10000);assert.equal(s.boost,x.b);
        totals.slots++;
        if(s.catalyst)totals.nonConsumed++;
        else if(s.chance<10000){totals.chanced++;totals.lowest=Math.min(totals.lowest,s.chance);}
        if(s.boost)totals.boosted++;
        totals.maxAmount=Math.max(totals.maxAmount,s.amount);
      });
    }
    verify(row.inputs,ii,fi);verify(row.outputs,io,fo);
    totals.recipes++;totals.inputs+=row.inputs.length;totals.outputs+=row.outputs.length;
    sizes.push([r.id,row.inputs.length,row.outputs.length].join(','));
  }
  assert.equal(totals.recipes,516);assert.equal(totals.slots,8033);
  assert.equal(totals.lowest,1);
  const chest=detail('minecraft:chest');
  assert(chest.inputs.some(s=>s.alternatives?.length>1));
  assert.equal(ctx.GTL.snapshot(),before);
  fs.mkdirSync('work',{recursive:true});
  fs.writeFileSync('work/slot-counts.csv',sizes.join('\n'));
  console.log('DETAILS PASS',JSON.stringify(totals),'live IDs verified:',!!client);
});
