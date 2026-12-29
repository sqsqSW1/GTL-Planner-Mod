package gtl.planner;

import java.util.*;

// Manhattan A* on lines offset from card sides. Same material uses the same lane.
final class WireRouter {
    record Rect(int l,int t,int r,int b) {
        boolean crosses(int x,int y,int u,int v) {
            return Math.max(x,u)>l && Math.min(x,u)<r && Math.max(y,v)>t && Math.min(y,v)<b;
        }
    }
    private final Rect[] cards;
    private final Map<Integer,int[]> columns=new HashMap<>(),rows=new HashMap<>();
    WireRouter(Collection<Rect> cards){this.cards=cards.toArray(Rect[]::new);}

    boolean clear(int x,int y,int u,int v){
        for(Rect r:cards)if(r.crosses(x,y,u,v))return false;
        return true;
    }
    private int[] lines(int gap,boolean vertical){
        int[] a=new int[2*cards.length];
        int n=0;
        for(Rect r:cards){
            a[n++]=(vertical?r.l:r.t)-gap;
            a[n++]=(vertical?r.r:r.b)+gap;
        }
        return Arrays.stream(a).distinct().sorted().toArray();
    }
    private record Step(int i,int j,int axis,int cost,int estimate,Step prev){}
    private static final int[] DX={1,0,-1,0},DY={0,1,0,-1};

    float[] route(int x,int y,int u,int v,String key){
        if(x<u && y==v && clear(x,y,u,v))return new float[]{x,y,u,v};
        for(int gap:new int[]{8+Math.floorMod(key.hashCode(),5)*4,5,1}){
            int start=x+gap,end=u-gap;
            if(!clear(x,y,start,y)||!clear(end,v,u,v))continue;
            if(start<=end && clear(start,y,start,v) && clear(start,v,end,v))
                return new float[]{x,y,start,y,start,v,u,v};
            int[] xs=columns.computeIfAbsent(gap,g->lines(g,true));
            int[] base=rows.computeIfAbsent(gap,g->lines(g,false));
            int[] ys=Arrays.copyOf(base,base.length+2);
            ys[base.length]=y; ys[base.length+1]=v; Arrays.sort(ys);
            float[] path=find(xs,ys,x,y,u,v,start,end);
            if(path!=null)return path;
        }
        // A port buried by overlapping cards has no legal exit. Keep two stubs
        // and a break (NaN separator), never invent a line through a controller.
        return new float[]{x,y,x+4,y,Float.NaN,Float.NaN,u-4,v,u,v};
    }

    // Route between free points, including ports on the same side of different cards.
    float[] join(int x,int y,int u,int v,int gap){
        if((x==u||y==v)&&clear(x,y,u,v))return new float[]{x,y,u,v};
        if(clear(x,y,x,v)&&clear(x,v,u,v))return new float[]{x,y,x,v,u,v};
        if(clear(x,y,u,y)&&clear(u,y,u,v))return new float[]{x,y,u,y,u,v};
        int[] xs=including(columns.computeIfAbsent(gap,g->lines(g,true)),x,u);
        int[] ys=including(rows.computeIfAbsent(gap,g->lines(g,false)),y,v);
        return find(xs,ys,x,y,u,v,x,u);
    }
    private static int[] including(int[] base,int a,int b){
        int[] out=Arrays.copyOf(base,base.length+2);
        out[base.length]=a;out[base.length+1]=b;Arrays.sort(out);
        return out;
    }

    private float[] find(int[] xs,int[] ys,int x,int y,int u,int v,int start,int end){
        int si=Arrays.binarySearch(xs,start),sj=Arrays.binarySearch(ys,y);
        if(si<0||Arrays.binarySearch(xs,end)<0)return null;
        var open=new PriorityQueue<Step>(Comparator.comparingInt(Step::estimate)
            .thenComparingInt(s->-s.cost));
        open.add(new Step(si,sj,0,0,0,null));
        var done=new BitSet();
        int budget=30000;
        while(!open.isEmpty() && --budget>0){
            Step a=open.remove();
            int id=(a.j*xs.length+a.i)*2+a.axis;
            if(done.get(id))continue;
            done.set(id);
            int px=xs[a.i],py=ys[a.j];
            if(px==end&&py==v){
                var points=new ArrayDeque<Step>();
                for(Step s=a;s!=null;s=s.prev)
                    if(s.prev==null||s==a||s.axis!=points.peek().axis)points.push(s);
                float[] path=new float[4+2*points.size()];
                int k=0;path[k++]=x;path[k++]=y;
                for(Step p:points){path[k++]=xs[p.i];path[k++]=ys[p.j];}
                path[k++]=u;path[k]=v;
                return path;
            }
            for(int d=0;d<4;d++){
                int i=a.i+DX[d],j=a.j+DY[d],axis=d%2;
                if(i<0||i>=xs.length||j<0||j>=ys.length||done.get((j*xs.length+i)*2+axis))continue;
                int nx=xs[i],ny=ys[j];
                if(!clear(px,py,nx,ny))continue;
                int cost=a.cost+Math.abs(nx-px)+Math.abs(ny-py)+(axis==a.axis?0:36);
                open.add(new Step(i,j,axis,cost,cost+Math.abs(nx-end)+Math.abs(ny-v),a));
            }
        }
        return null;
    }
}
