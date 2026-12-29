import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {buildHatchPatch,buildLinkedPatch,getConfiguredHatches,getHatchCatalog,hatchRules,linkedPower,suggestDefaultHatches} from '../engine/hatches';
import {computeMachinePhysics} from '../engine/gtlPhysics';
import {structures,pools} from '../engine/structures';
import type {CatalogRecipe,GtlCatalog,MachineNodeConfig} from '../types/gtl';

const catalog:GtlCatalog=JSON.parse(readFileSync('resources/data/gtl-catalog.json','utf8'));
const hc=getHatchCatalog(catalog);
const machine=(id:string)=>catalog.machines.find(m=>m.id==='gtceu:'+id)!;
const recipe=(tip='',tier=7)=>({eu:8*4**tier,cond:[{tip}]}) as CatalogRecipe;

describe('GTL 1.4.5.5 multiblock hatch predicates',()=>{
  it('covers every multiblock and resolves every audited item',()=>{
    expect(Object.keys(structures).sort()).toEqual(catalog.machines.filter(m=>m.multi).map(m=>m.id).sort());
    const unknown=[...new Set(pools.flatMap(p=>[...p]))].filter(id=>!hc.byId.has(id) && !(id.endsWith("_parallel_hatch") && catalog.items[id]));
    expect(unknown).toEqual([]);
  });
  it('requires two LuV laser targets on ZPM chemical distort, no ordinary energy',()=>{
    const m=machine('chemical_distort'), r=recipe(), rules=hatchRules(m,r);
    expect(rules.energyMax).toBe(0);
    expect(rules.laserMax).toBe(2);
    expect(hc.energy.some(o=>rules.allows(o))).toBe(false);
    expect(Math.min(...hc.laser.filter(o=>rules.allows(o)).map(o=>o.tier))).toBe(6);
    const h=hc.byId.get('gtceu:luv_256a_laser_target_hatch')!;
    expect(rules.allows(h,1)).toBe(false);
    expect(rules.allows(h,2)).toBe(true);
    expect(rules.allows(h,3)).toBe(false);
    const cfg={voltageTier:6,amps:512,hatchCount:2} as MachineNodeConfig;
    expect(suggestDefaultHatches(catalog,m,cfg,undefined,r)).toMatchObject({energyHatchId:null,laserHatchId:h.id,laserHatchCount:2});
    expect(linkedPower({...cfg,laserLinked:{id:h.id,count:2}})).toMatchObject({tier:6,count:2,amps:512});
  });
  it('distinguishes one-slot machines and excludes substation-only wired 64A parts',()=>{
    const single=hatchRules(machine('large_circuit_assembler'),recipe());
    const pair=hatchRules(machine('cracker'),recipe());
    expect(Math.min(...hc.energy.filter(h=>single.allows(h)).map(h=>h.tier))).toBe(7);
    expect(Math.min(...hc.energy.filter(h=>pair.allows(h)).map(h=>h.tier))).toBe(6);
    expect(single.allows(hc.byId.get('gtceu:zpm_energy_input_hatch')!,2)).toBe(false);
    expect(pair.allows(hc.byId.get('gtceu:zpm_substation_input_hatch_64a')!)).toBe(false);
    expect(hatchRules(machine('qft')).maintenanceMax).toBe(0);
    expect(hatchRules(machine('space_cosmic_probe_receivers')).laserMax).toBe(4);
    expect(hatchRules(machine('aggregation_device')).energyMax).toBe(32);
  });
  it.each([['需要超净间',9],['需要无菌超净间',6],['需要绝对超净间',3],
           ['需要无重力环境',3],['需要强重力环境',3],['需要无菌超净间 需要无重力环境',2],
           ['需要绝对超净间 需要强重力环境',1]] as const)('filters and autofills %s',(tip,n)=>{
    const m=machine('cracker'),r=recipe(tip),rules=hatchRules(m,r);
    const options=hc.maintenance.filter(h=>rules.allows(h));
    expect(options.length).toBe(n);
    const patch=suggestDefaultHatches(catalog,m,{voltageTier:7,amps:4} as MachineNodeConfig,undefined,r);
    expect(patch.maintenanceHatchId).toBe(options[0].id);
  });
  it('supports mixing two different laser or energy hatches with exact power sum and tier rules',()=>{
    const m=machine('chemical_distort'), r=recipe('',7), rules=hatchRules(m,r);
    const luv256=hc.byId.get('gtceu:luv_256a_laser_target_hatch')!;
    const luv1024=hc.byId.get('gtceu:luv_1024a_laser_target_hatch')!;
    const zpm256=hc.byId.get('gtceu:zpm_256a_laser_target_hatch')!;
    const iv256=hc.byId.get('gtceu:iv_256a_laser_target_hatch')!;
    // Two different amps at LuV -> tier-up to ZPM allowed
    expect(rules.allowsSet('laser',[{opt:luv256,count:1},{opt:luv1024,count:1}])).toBe(true);
    // ZPM + IV -> maxTier is ZPM >= 7, structurally allowed -> valid
    expect(rules.allowsSet('laser',[{opt:zpm256,count:1},{opt:iv256,count:1}])).toBe(true);
    // LuV + IV -> maxTier LuV with only 1 hatch at maxTier -> tier 6 < 7 -> rejected
    expect(rules.allowsSet('laser',[{opt:luv256,count:1},{opt:iv256,count:1}])).toBe(false);
    // Exceeding max=2 -> rejected
    expect(rules.allowsSet('laser',[{opt:zpm256,count:2},{opt:luv256,count:1}])).toBe(false);
    const cfg={
      voltageTier:7,amps:1,hatchCount:1,parallelLimit:1,coilIndex:0,subtickEnabled:true,nodeType:'machine',recipeId:'',machineId:m.id,
      ...buildHatchPatch('laser',[{id:zpm256.id,count:1},{id:luv1024.id,count:1}]),
      ...buildLinkedPatch('laser',[{id:zpm256.id,count:1},{id:luv1024.id,count:1}]),
    } as MachineNodeConfig;
    expect(getConfiguredHatches(cfg,'laser')).toEqual([{id:zpm256.id,count:1},{id:luv1024.id,count:1}]);
    const sup=linkedPower(cfg)!;
    expect(sup.tier).toBe(7);
    expect(sup.count).toBe(1);
    expect(sup.amps).toBe(1280);
    expect(sup.power).toBe(8*4**7*256 + 8*4**6*1024);
  });
  it('applies maintenance duration multiplier before overclocking on multiblocks',()=>{
    const m=machine('chemical_distort');
    const r={id:'test:r',t:'gtceu:distort',eu:8*4**7,d:1000,data:{ebf_temp:3600}} as unknown as CatalogRecipe;
    const baseCfg={nodeType:'machine',recipeId:r.id,machineId:m.id,voltageTier:7,amps:256,parallelLimit:1,coilIndex:10,subtickEnabled:true} as MachineNodeConfig;
    const p1=computeMachinePhysics(r,m,baseCfg);
    const p5=computeMachinePhysics(r,m,{...baseCfg,maintenanceDurationMultiplier:0.2});
    const p10=computeMachinePhysics(r,m,{...baseCfg,maintenanceDurationMultiplier:0.1});
    expect(p1.valid && p5.valid && p10.valid).toBe(true);
    expect(p1.baseDuration).toBe(1000);
    expect(p5.baseDuration).toBe(1000);
    expect(p5.adjustedBaseDuration).toBe(200);
    expect(p10.adjustedBaseDuration).toBe(100);
    expect(p5.craftsPerSec).toBeCloseTo(p1.craftsPerSec*5, 6);
    expect(p10.craftsPerSec).toBeCloseTo(p1.craftsPerSec*10, 6);
    expect(p10.steps.some(st=>st.label==='维护仓耗时')).toBe(true);
  });
});
