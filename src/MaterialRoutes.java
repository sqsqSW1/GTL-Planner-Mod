package gtl.planner;

import java.util.*;

// A bus is a drawing of a connected port component, never a change to the flow graph.
final class MaterialRoutes {
    record Point(int x,int y){
        int distance(Point p){return Math.abs(x-p.x)+Math.abs(y-p.y);}
    }
    record Link(String id,String key,String source,String target,Point from,Point to,
                double flow,boolean cycle,boolean bottleneck){}
    record Segment(Point a,Point b){
        Segment{
            if(a.x>b.x||a.y>b.y){Point swap=a;a=b;b=swap;}
        }
        Point nearest(Point p){
            return new Point(Math.max(a.x,Math.min(b.x,p.x)),Math.max(a.y,Math.min(b.y,p.y)));
        }
        int conflict(Segment other){
            boolean vertical=a.x==b.x;
            if(vertical!=(other.a.x==other.b.x)){
                Segment v=vertical?this:other,h=vertical?other:this;
                return h.a.x<=v.a.x&&v.a.x<=h.b.x&&v.a.y<=h.a.y&&h.a.y<=v.b.y?65:0;
            }
            if(vertical?a.x!=other.a.x:a.y!=other.a.y)return 0;
            int common=vertical?Math.min(b.y,other.b.y)-Math.max(a.y,other.a.y):
                Math.min(b.x,other.b.x)-Math.max(a.x,other.a.x);
            return common>0?300+common*3:0;
        }
    }
    final WireRouter router;
    final List<Segment> used=new ArrayList<>();
    MaterialRoutes(Collection<WireRouter.Rect> boxes){router=new WireRouter(boxes);}

    static Set<String> neighborhood(List<Link> edges,Set<String> roots,int depth){
        Set<String> nodes=new HashSet<>(roots);
        for(int i=0;i<depth;i++){
            Set<String> next=new HashSet<>();
            for(var e:edges){
                if(nodes.contains(e.source()))next.add(e.target());
                if(nodes.contains(e.target()))next.add(e.source());
            }
            if(!nodes.addAll(next))break;
        }
        return nodes;
    }

    // Only join links sharing a real output or input. Two unconnected lines of
    // the same material must not look connected in strict supply mode.
    private static List<List<Link>> components(List<Link> links,boolean merge){
        Map<String,List<Link>> ports=new HashMap<>();
        for(Link e:links){
            ports.computeIfAbsent(e.key+"|>"+e.source,k->new ArrayList<>()).add(e);
            ports.computeIfAbsent(e.key+"|<"+e.target,k->new ArrayList<>()).add(e);
        }
        var groups=new ArrayList<List<Link>>();
        Set<String> seen=new HashSet<>();
        for(Link first:links)if(seen.add(first.id)){
            var group=new ArrayList<Link>();group.add(first);groups.add(group);
            if(!merge||first.key.equals("power"))continue;
            for(int i=0;i<group.size();i++){
                Link e=group.get(i);
                for(String k:List.of(e.key+"|>"+e.source,e.key+"|<"+e.target)){
                    var more=ports.remove(k);
                    if(more!=null)for(Link l:more)if(seen.add(l.id))group.add(l);
                }
            }
        }
        groups.sort(Comparator.<List<Link>>comparingInt(List::size).reversed());
        return groups;
    }
    void build(List<Link> links,boolean merge,WireSpatialIndex index){
        used.clear();
        for(var group:components(links,merge)){
            Map<Point,Point> best=null;
            long low=Long.MAX_VALUE;
            String key=group.get(0).key;
            int attempts=links.size()>650?2:8;
            for(int i=0;merge&&i<attempts;i++){
                int gap=7+4*Math.floorMod(key.hashCode()+i*3,10);
                var parents=tree(group,gap,i%2==1);
                if(parents==null)continue;
                long cost=0;
                for(var pair:parents.entrySet()){
                    Segment s=new Segment(pair.getKey(),pair.getValue());
                    cost+=s.a.distance(s.b)+12;
                    for(var old:used)cost+=s.conflict(old);
                    if(cost>=low)break;
                }
                if(cost<low){best=parents;low=cost;}
            }
            if(best!=null)best.forEach((p,q)->used.add(new Segment(p,q)));
            for(Link e:group){
                float[] pts=best==null?router.route(e.from.x,e.from.y,e.to.x,e.to.y,key):path(best,e.from,e.to);
                index.insertPolyline(e.id,key,e.source,e.target,e.flow,e.cycle,e.bottleneck,pts);
            }
        }
    }

    // Attach each port to the nearest point on the growing tree. Split a
    // shared segment at each tap so drawing and picking agree on its extent.
    private Map<Point,Point> tree(List<Link> group,int gap,boolean reverse){
        var pending=new LinkedHashMap<Point,Point>();
        for(Link e:group){
            pending.put(e.from,new Point(e.from.x+gap,e.from.y));
            pending.put(e.to,new Point(e.to.x-gap,e.to.y));
        }
        boolean large=pending.size()>80;
        for(var pair:pending.entrySet()){
            Point p=pair.getKey(),q=pair.getValue();
            if(!router.clear(p.x,p.y,q.x,q.y))return null;
        }
        var parent=new LinkedHashMap<Point,Point>();
        var leaves=new LinkedHashMap<>(pending);
        Point base=pending.remove(reverse?group.get(group.size()-1).to:group.get(0).from);
        while(!pending.isEmpty()){
            int min=Integer.MAX_VALUE;
            Point port=null,stub=null,tap=null,child=null;
            for(var pair:pending.entrySet()){
                Point p=pair.getValue();
                if(p.distance(base)<min){
                    min=p.distance(base);port=pair.getKey();stub=p;tap=base;child=null;
                }
                for(var branch:parent.entrySet()){
                    Point q=new Segment(branch.getKey(),branch.getValue()).nearest(p);
                    int d=p.distance(q);
                    if(d>=min)continue;
                    min=d;port=pair.getKey();stub=p;tap=q;child=branch.getKey();
                }
                if(large)break;
            }
            if(port==null)return null;
            Point older=parent.get(child);
            if(child!=null&&!tap.equals(child)&&!tap.equals(older)){
                if(tap.equals(base)||parent.containsKey(tap))return null;
                parent.put(child,tap);parent.put(tap,older);
            }
            float[] pts=router.join(stub.x,stub.y,tap.x,tap.y,gap);
            if(pts==null)return null;
            Point prev=stub;
            for(int i=0;i<pts.length;i+=2){
                Point next=new Point((int)pts[i],(int)pts[i+1]);
                if(prev.equals(next))continue;
                if(parent.containsKey(prev)||prev.equals(base))break;
                parent.put(prev,next);prev=next;
            }
            pending.remove(port);
        }
        for(var leaf:leaves.entrySet()){
            if(parent.containsKey(leaf.getKey())||leaf.getKey().equals(base))return null;
            parent.put(leaf.getKey(),leaf.getValue());
        }
        return parent;
    }

    private static float[] path(Map<Point,Point> parent,Point from,Point to){
        var left=new LinkedHashSet<Point>();
        for(Point p=from;p!=null;p=parent.get(p))left.add(p);
        var right=new ArrayDeque<Point>();
        Point common=to;
        while(!left.contains(common)){right.push(common);common=parent.get(common);}
        var points=new ArrayList<Point>();
        for(Point p:left){points.add(p);if(p.equals(common))break;}
        points.addAll(right);
        float[] out=new float[points.size()*2];
        int i=0;
        for(Point p:points){out[i++]=p.x;out[i++]=p.y;}
        return out;
    }
}
