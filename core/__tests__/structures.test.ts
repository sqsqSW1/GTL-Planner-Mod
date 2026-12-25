import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {getHatchCatalog,hatchRules,linkedPower,suggestDefaultHatches} from '../engine/hatches';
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
});
