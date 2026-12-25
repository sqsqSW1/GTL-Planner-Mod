import dagre from '@dagrejs/dagre';
import type { SavedPlan } from '../types/gtl';

// Add edges in plan order. Only mark an edge when the target already reaches the source.
// Removing a link also removes obsolete feedback markers, regardless of node positions.
export function markFeedback(edges: SavedPlan['edges']): SavedPlan['edges'] {
  const graph = new Map<string, string[]>();
  return edges.map((e) => {
    if (e.data.resourceKind === 'power') return e;
    const pending = [e.target],
      seen = new Set<string>();
    while (pending.length) {
      const id = pending.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      if (id === e.source) break;
      for (const to of graph.get(id) ?? []) pending.push(to);
    }
    const isCycle = seen.has(e.source);
    if (!isCycle) {
      if (!graph.has(e.source)) graph.set(e.source, []);
      graph.get(e.source)!.push(e.target);
    }
    return isCycle === !!e.data.isCycle ? e : { ...e, data: { ...e.data, isCycle } };
  });
}

export function autoLayoutPlan(nodes: SavedPlan['nodes'], edges: SavedPlan['edges'], heights?:Record<string,number>): SavedPlan['nodes'] {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: 'LR',
    nodesep: 68,
    ranksep: 130,
    edgesep: 30,
    marginx: 40,
    marginy: 40,
  });

  const layoutNodes = nodes.filter((n) => n.type !== 'noteNode');
  const noteNodes = nodes.filter((n) => n.type === 'noteNode');

  for (const n of layoutNodes) {
    const isCollapsedMachine = n.data.nodeType === 'machine' && n.data.collapsed;
    g.setNode(n.id, {
      width: n.measured?.width || (n.type === 'machineNode' ? 360 : 220),
      height:
        n.measured?.height || (n.type === 'machineNode' ? (isCollapsedMachine ? 92 : 220) : 100),
    });
  }

  const material = (e:SavedPlan['edges'][number]) => e.data.resourceKind+':'+e.data.resourceId;
  const counts = new Map<string,number>();
  for(const e of edges)counts.set(material(e),(counts.get(material(e))??0)+1);
  for (const e of edges) {
    // Skip explicit back-edges for cleaner left-to-right rank assignment
    if (e.data?.isCycle) continue;
    if (g.hasNode(e.source) && g.hasNode(e.target) && e.source !== e.target) {
      // Shared utilities should not turn a many-to-many bus into a chain of ranks.
      if(!heights)g.setEdge(e.source,e.target);
      else if((counts.get(material(e)) ?? 0) <= 6)
        g.setEdge(e.source,e.target,{weight:Math.ceil(6/counts.get(material(e))!)});

    }
  }

  // An isolated fan-out still needs a source rank and a consumer rank.
  if(heights){
    const isolated=new Set(layoutNodes.filter(n=>!g.nodeEdges(n.id)?.length).map(n=>n.id));
    for(const e of edges){
      if(e.data.isCycle||e.source===e.target||!g.hasNode(e.source)||!g.hasNode(e.target))continue;
      if(!isolated.has(e.source)&&!isolated.has(e.target))continue;
      g.setEdge(e.source,e.target,{weight:1});
      isolated.delete(e.source);isolated.delete(e.target);
    }
  }
  dagre.layout(g);

  if(heights && layoutNodes.length){
    const ranks=new Map<number,typeof layoutNodes>();
    for(const n of layoutNodes){
      const x=g.node(n.id).x;
      if(!ranks.has(x))ranks.set(x,[]);
      ranks.get(x)!.push(n);
    }
    // Pack independent columns on a common row grid. Leave full-width horizontal
    // corridors even where adjacent machines have very different port counts.
    const cols=Array.from(ranks.keys()).sort((a,b)=>a-b).map(x=>ranks.get(x)!);
    for(const col of cols)col.sort((a,b)=>g.node(a.id).y-g.node(b.id).y);
    const rank=new Map<string,number>(), order=new Map<string,number>();
    const neighbors=new Map<string,Array<[string,number]>>();
    const channels=cols.map(()=>new Set<string>());
    const touch=(a:string,b:string,weight:number)=>{
      if(!neighbors.has(a))neighbors.set(a,[]);
      neighbors.get(a)!.push([b,weight]);
    };
    cols.forEach((col,i)=>col.forEach((n,j)=>{rank.set(n.id,i);order.set(n.id,(j+.5)/col.length);}));
    for(const e of edges){
      const a=rank.get(e.source),b=rank.get(e.target);
      if(a==null||b==null)continue;
      const k=material(e),weight=1/counts.get(k)!;
      touch(e.source,e.target,weight);touch(e.target,e.source,weight);
      for(let i=Math.min(a,b);i<=Math.max(a,b);i++)channels[i].add(k);
    }
    // Alternating barycenter sweeps keep related process stages adjacent.
    for(let pass=0;pass<4;pass++){
      const forward=pass%2===0;
      for(const col of forward?cols:[...cols].reverse()){
        const score=new Map<string,number>();
        for(const n of col){
          let total=order.get(n.id)!*.2, mass=.2;
          for(const [id,weight] of neighbors.get(n.id)??[]){
            if(forward?rank.get(id)!>=rank.get(n.id)!:rank.get(id)!<=rank.get(n.id)!)continue;
            total+=order.get(id)!*weight;mass+=weight;
          }
          score.set(n.id,total/mass);
        }
        col.sort((a,b)=>score.get(a.id)!-score.get(b.id)!);
        col.forEach((n,j)=>order.set(n.id,(j+.5)/col.length));
      }
    }
    const height=(n:typeof layoutNodes[number])=>Math.max(68,heights[n.id]||Math.max(240,n.measured?.height??0));
    const rows=Math.max(...cols.map(c=>c.length));
    const rowHeight=new Array(rows).fill(0);
    const row=(j:number,count:number)=>Math.floor((j+.5)*rows/count);
    for(const col of cols)col.forEach((n,j)=>{
      const k=row(j,col.length);rowHeight[k]=Math.max(rowHeight[k],height(n));
    });
    let x=80,y=80;
    const tops=rowHeight.map(h=>{const top=y;y+=h+Math.min(180,88+4*cols.length);return top;});
    const positions=new Map<string,{x:number;y:number}>();
    cols.forEach((col,i)=>{
      col.forEach((n,j)=>positions.set(n.id,{x,y:tops[row(j,col.length)]}));
      x+=342+Math.min(330,148+channels[i].size*6);
    });
    // Notes remain at their original coordinates. Shift the grid around them.
    let offset=0;
    const tallest=Math.max(...rowHeight);
    for(const note of [...noteNodes].sort((a,b)=>a.position.y-b.position.y)){
      for(const pos of positions.values()){
        if(Math.abs(pos.x-note.position.x)<380 && pos.y+offset<note.position.y+160 &&
           pos.y+offset+tallest+32>note.position.y){
          offset=note.position.y+168;
          break;
        }
      }
    }
    return nodes.map(n=>{
      const pos=positions.get(n.id);
      return pos?{...n,position:{x:pos.x,y:pos.y+offset}}:n;
    });
  }

  const repositioned = layoutNodes.map((n) => {
    const pos = g.node(n.id);
    if (!pos) return n;
    const w = pos.width;
    const h = pos.height;
    return {
      ...n,
      position: {
        x: Math.round(pos.x - w / 2),
        y: Math.round(pos.y - h / 2),
      },
    };
  });

  return [...repositioned, ...noteNodes];
}
