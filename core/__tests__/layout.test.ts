import {expect,it} from 'vitest';
import {autoLayoutPlan} from '../engine/layout';
import type {SavedPlan} from '../types/gtl';

const nodes=Array.from({length:12},(_,i)=>({
  id:'n'+i,type:'machineNode',data:{nodeType:'machine'},position:{x:0,y:0}
})) as SavedPlan['nodes'];
const edges=nodes.slice(1).map((n,i)=>({
  source:'n0',target:n.id,id:'e'+i,data:{resourceKind:'fluid',resourceId:'water'}
})) as SavedPlan['edges'];
const heights=Object.fromEntries(nodes.map((n,i)=>[n.id,240+i*40]));

it('keeps a shared source left of independent consumers and reserves row space',()=>{
  const result=autoLayoutPlan(nodes,edges,heights);
  for(const n of result.slice(1))expect(n.position.x-result[0].position.x).toBeGreaterThan(480);
  for(const a of result)for(const b of result){
    if(a===b||a.position.x!==b.position.x)continue;
    expect(a.position.y+heights[a.id]+80<=b.position.y||
      b.position.y+heights[b.id]+80<=a.position.y).toBe(true);
  }
  expect(autoLayoutPlan(result,edges,heights)).toEqual(result);
  expect(nodes.every(n=>n.position.x===0&&n.position.y===0)).toBe(true);
});

it('keeps notes fixed and moves the grid clear of their footprint',()=>{
  const note={...nodes[1],id:'note',type:'noteNode',position:{x:80,y:80}};
  const result=autoLayoutPlan([nodes[0],note],[],heights);
  expect(result[1]).toEqual(note);
  expect(result[0].position.y).toBeGreaterThan(80+126);
});
