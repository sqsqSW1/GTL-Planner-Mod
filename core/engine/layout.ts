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

export function autoLayoutPlan(nodes: SavedPlan['nodes'], edges: SavedPlan['edges']): SavedPlan['nodes'] {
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

  for (const e of edges) {
    // Skip explicit back-edges for cleaner left-to-right rank assignment
    if (e.data?.isCycle) continue;
    if (g.hasNode(e.source) && g.hasNode(e.target) && e.source !== e.target) {
      g.setEdge(e.source, e.target);
    }
  }

  dagre.layout(g);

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
