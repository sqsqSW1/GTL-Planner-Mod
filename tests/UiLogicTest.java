package gtl.planner;

import com.google.gson.*;
import java.nio.file.*;
import java.util.*;

/**
 * Automated verification for 0.1.2 UI logic:
 * - Rate unit consistency (item / fluid / power across s / m / h / t)
 * - Full 5-segment polyline hit-testing & zero dropped long cross-canvas wires
 * - Full Platinum (71 nodes, 310 edges) multi-zoom picking across forward, reverse,
 *   crossing, and cross-screen wires, plus zero-flow visibility filtering.
 */
public class UiLogicTest {
    static void req(boolean ok, String msg) {
        if (!ok) throw new AssertionError("FAIL: " + msg);
    }

    static void eq(Object expected, Object actual, String msg) {
        if (!Objects.equals(expected, actual)) {
            throw new AssertionError("FAIL " + msg + ": expected=[" + expected + "] actual=[" + actual + "]");
        }
    }

    static void checkLayout() throws Exception {
        eq("0.01%",RecipeDetailView.percent(1),"rare chance");
        eq("99.99%",RecipeDetailView.percent(9999),"high chance");
        eq("14400000000000",RecipeDetailView.number(1.44e13),"large fluid");
        int checks=0;
        List<String> csv=Files.readAllLines(Path.of("work/slot-counts.csv"));
        eq(517,csv.size(),"all complex recipes");
        for(int[] dim:new int[][]{{640,360},{854,480},{960,540},{1280,720},{1366,768},{1440,900},{1920,1080},{2560,1440},{3840,2160}}){
            for(int gui=1;gui<=Math.min(dim[0]/320,dim[1]/240);gui++)for(int q:new int[]{0,4,5,6,8,12,40}){
                int gw=(dim[0]+gui-1)/gui,gh=(dim[1]+gui-1)/gui;
                var v=BoardViewportTransform.fit(gw,gh,gui,q);
                int w=v.getVirtualWidth(),h=v.getVirtualHeight();
                req(w>=640&&h>=360&&v.toRawX(w)<=gw+.001&&v.toRawY(h)<=gh+.001,"viewport bounds");
                req(Math.abs(v.toVirtualX(v.toRawX(w-2))-(w-2))<1e-5,"mouse transform");
                int space=Math.min(880,w-24)-24,height=Math.min(552,h-24)-85;
                for(int r=1;r<csv.size();r++){
                    String[] row=csv.get(r).split(",");
                    int in=Integer.parseInt(row[1]),out=Integer.parseInt(row[2]);
                    int split=RecipeDetailView.splitWidth(space,in,out);
                    for(boolean grid:new boolean[]{true,false})for(int i=0;i<2;i++){
                        int total=i==0?in:out,pw=i==0?split:space-split;
                        int next=0;
                        do{
                            var p=RecipeDetailView.layout(0,0,pw,height,total,next,grid);
                            req(p.first()==next&&p.size()>0,"continuous slots");
                            req(p.cols()*(grid?24:182)+8<=pw&&26+p.rows()*(grid?24:32)<=height,"slot bounds");
                            next=p.end();
                        }while(next<total);
                        eq(total,next,"last slot");
                        checks++;
                    }
                }
            }
        }
        System.out.println("REFLOW PASS "+checks+" pane layouts across 9 window sizes, GUI scales and 7 zoom settings");
    }

    static WireSpatialIndex measure(JsonObject res,boolean merge,String label){
            var plan=res.getAsJsonObject("plan");
            var solve=res.getAsJsonObject("solve");
            // Build canvas-space wire index exactly like BoardScreen.rebuildWires()
            Map<String, BoardScreen.Box> boxes = new LinkedHashMap<>();
            for (var el : plan.getAsJsonArray("nodes")) {
                BoardScreen.Box b = new BoardScreen.Box(el.getAsJsonObject(), res);
                boxes.put(b.id, b);
            }
            WireSpatialIndex fullIdx = new WireSpatialIndex();
            JsonObject solvedEdges = solve.getAsJsonObject("edges");
            var rects=boxes.values().stream().map(b->new WireRouter.Rect(b.x,b.y,b.x+b.width,b.y+b.height)).toList();
            var router=new MaterialRoutes(rects);
            var links=new ArrayList<MaterialRoutes.Link>();
            if(label.startsWith("arranged"))for(var a:rects)for(var b:rects)if(a!=b)
                req(a.r()<=b.l()||a.l()>=b.r()||a.b()<=b.t()||a.t()>=b.b(),"card collision");
            int gaps=0,crossings=0;
            long startNs=System.nanoTime();
            for (var el : plan.getAsJsonArray("edges")) {
                JsonObject e = el.getAsJsonObject(), d = e.getAsJsonObject("data");
                String src = e.get("source").getAsString(), tgt = e.get("target").getAsString();
                BoardScreen.Box a = boxes.get(src), b = boxes.get(tgt);
                String id = e.get("id").getAsString();
                String rk = d.get("resourceKind").getAsString();
                String k = rk.equals("power") ? "power" : rk + ":" + d.get("resourceId").getAsString();
                float x1 = a.x + a.width, y1 = a.portY(true, k), x2 = b.x, y2 = b.portY(false, k);
                JsonObject er = solvedEdges.has(id) ? solvedEdges.getAsJsonObject(id) : new JsonObject();
                double flow = er.has("flowPerSec") ? er.get("flowPerSec").getAsDouble() : 0;
                boolean cycle = d.has("isCycle") && d.get("isCycle").getAsBoolean();
                boolean bottle = er.has("isBottleneck") && er.get("isBottleneck").getAsBoolean();
                links.add(new MaterialRoutes.Link(id,k,src,tgt,new MaterialRoutes.Point((int)x1,(int)y1),
                    new MaterialRoutes.Point((int)x2,(int)y2),flow,cycle,bottle));
            }
            router.build(links,merge,fullIdx);
            var seed=Set.of(links.get(0).source());
            var near=MaterialRoutes.neighborhood(links,seed,1);
            var far=MaterialRoutes.neighborhood(links,seed,2);
            req(near.size()>1&&far.containsAll(near)&&far.size()<71,"local neighborhood");
            long time=System.nanoTime()-startNs;
            Map<String,Set<MaterialRoutes.Segment>> geometry=new HashMap<>();
            for(var wire:fullIdx.allWires()){
                float[] path=wire.pts();
                req(path[0]==boxes.get(wire.source()).x+171 && path[path.length-2]==boxes.get(wire.target()).x,"port X");
                req(path[1]==boxes.get(wire.source()).portY(true,wire.key())&&path[path.length-1]==boxes.get(wire.target()).portY(false,wire.key()),"port Y");
                req(path[path.length-4]<path[path.length-2],"arrow direction");
                for(int i=0;i+3<path.length;i+=2){
                    if(!Float.isFinite(path[i])){gaps++;continue;}
                    if(!Float.isFinite(path[i+2]))continue;
                    int x=(int)path[i],y=(int)path[i+1],u=(int)path[i+2],v=(int)path[i+3];
                    req(x==u||y==v,"diagonal segment");
                    if(x!=u||y!=v)geometry.computeIfAbsent(wire.key(),k->new HashSet<>()).add(
                        new MaterialRoutes.Segment(new MaterialRoutes.Point(x,y),new MaterialRoutes.Point(u,v)));
                    for(var rect:rects)if(rect.crosses(x,y,u,v))crossings++;
                }

            }
            // Union collinear intervals per material before scoring. A common
            // trunk traversed by 80 logical edges must count only once.
            for(var entry:geometry.entrySet()){
                Map<String,List<MaterialRoutes.Segment>> lines=new HashMap<>();
                for(var seg:entry.getValue()){
                    String key=seg.a().x()==seg.b().x()?"v"+seg.a().x():"h"+seg.a().y();
                    lines.computeIfAbsent(key,k->new ArrayList<>()).add(seg);
                }
                entry.getValue().clear();
                for(var line:lines.values()){
                    line.sort(Comparator.comparingInt(e->e.a().x()+e.a().y()));
                    var last=line.get(0);
                    for(int i=1;i<line.size();i++){
                        var seg=line.get(i);
                        if(seg.a().x()>last.b().x()||seg.a().y()>last.b().y()){
                            entry.getValue().add(last);last=seg;
                        }else if(seg.b().x()>last.b().x()||seg.b().y()>last.b().y()){
                            last=new MaterialRoutes.Segment(last.a(),seg.b());
                        }
                    }
                    entry.getValue().add(last);
                }
            }
            Set<String> crosses=new HashSet<>();
            int length=0,overlap=0;
            for(var c:geometry.entrySet())for(var a:c.getValue()){
                length+=a.a().distance(a.b());
                for(var d:geometry.entrySet())if(c.getKey().compareTo(d.getKey())<0)for(var b:d.getValue()){
                    boolean vertical=a.a().x()==a.b().x();
                    if(vertical==(b.a().x()==b.b().x())){
                        if(vertical?a.a().x()!=b.a().x():a.a().y()!=b.a().y())continue;
                        overlap+=Math.max(0,vertical?Math.min(a.b().y(),b.b().y())-Math.max(a.a().y(),b.a().y()):
                            Math.min(a.b().x(),b.b().x())-Math.max(a.a().x(),b.a().x()));
                    }else{
                        var ver=vertical?a:b;var hor=vertical?b:a;
                        int x=ver.a().x(),y=hor.a().y();
                        if(x>=hor.a().x()&&x<=hor.b().x()&&y>=ver.a().y()&&y<=ver.b().y())
                            crosses.add(c.getKey()+"|"+d.getKey()+"|"+x+","+y);
                    }
                }
            }
            System.out.println(label+" routeMs="+time/1e6+" gaps="+gaps+" through="+crossings+
                " intersections="+crosses.size()+" overlap="+overlap+" uniqueSegmentLength="+length+
                " width="+rects.stream().mapToInt(WireRouter.Rect::r).max().orElse(0)+" height="+rects.stream().mapToInt(WireRouter.Rect::b).max().orElse(0));
            if(label.startsWith("arranged"))req(crosses.size()<600&&overlap<1500,"platinum lane congestion");
            if(!label.startsWith("prior"))req(gaps==0 && crossings==0,"full platinum routing");
            return fullIdx;
    }
    static void checkBus(){
        List<MaterialRoutes.Link> links=new ArrayList<>();
        var start=new MaterialRoutes.Point(171,30);
        for(int i=0;i<10;i++)links.add(new MaterialRoutes.Link("edge"+i,"fluid:water","a","b"+i,
            start,new MaterialRoutes.Point(420,30+100*i),i,false,i==5));
        links.add(new MaterialRoutes.Link("other","fluid:water","c","d",
            new MaterialRoutes.Point(171,1200),new MaterialRoutes.Point(420,1200),10,false,false));
        links.add(new MaterialRoutes.Link("back","fluid:salt","b1","a",
            new MaterialRoutes.Point(591,130),new MaterialRoutes.Point(0,45),1,true,false));
        var rects=new ArrayList<WireRouter.Rect>();
        rects.add(new WireRouter.Rect(0,0,171,80));
        for(int i=0;i<10;i++)rects.add(new WireRouter.Rect(420,i*100,591,i*100+80));
        var index=new WireSpatialIndex();
        var routes=new MaterialRoutes(rects);
        routes.build(links,true,index);
        eq(12,index.allWires().size(),"all branches and return preserved");
        eq(11,MaterialRoutes.neighborhood(links,Set.of("a"),2).size(),"isolated same material");
        eq(2,MaterialRoutes.neighborhood(links,Set.of("b2"),1).size(),"one step");
        eq(11,MaterialRoutes.neighborhood(links,Set.of("b2"),2).size(),"two steps");
        eq(13,MaterialRoutes.neighborhood(links,Set.of("a","c"),1).size(),"multiple roots");
        var onBus=index.queryCandidates(174,30,1).stream().filter(w->
            ConnectionRenderer.distanceToPolylineSquared(w.pts(),174,30,1)<.01).toList();
        eq(10,onBus.size(),"ten logical edges at one shared trunk");
        for(int i=0;i<10;i++){
            var leaf=index.findNearest(417,30+100*i,1,null,null);
            req(leaf!=null && leaf.target().equals("b"+i)&&leaf.flow()==i,"branch "+i);
        }
        var repeat=new WireSpatialIndex();
        routes.build(links,true,repeat);
        for(int i=0;i<links.size();i++)req(Arrays.equals(index.allWires().get(i).pts(),
            repeat.allWires().get(i).pts()),"deterministic bus");
        System.out.println("BUS PASS 10-way branch picking, independent water network, return, multi-root, two depths");
    }

    static void checkMenuGrid(){
        MenuGrid grid=new MenuGrid();
        int checks=0;
        for(MenuGrid.Kind kind:MenuGrid.Kind.values()){
            for(int count=1;count<=101;count++){
                grid.clear();
                for(int i=0;i<count;i++)grid.rows.add(new MenuGrid.Row(kind,"中文","测量","",0,"",null,null,null,0));
                int lines=(count+kind.columns-1)/kind.columns;
                int stride=kind.height+4;
                eq(lines*stride,grid.height(),"card band height");
                for(int area:new int[]{250,259,284,328,378,428,512}){
                    eq(Math.max(0,lines-area/stride),grid.maxStart(area),"last full band");
                    checks++;
                }
            }
        }
        grid.clear();
        grid.tabs.add(new MenuGrid.Tab("整线总量","minecraft:chest",true,"",null));
        for(MenuGrid.Kind k:List.of(MenuGrid.Kind.SECTION,MenuGrid.Kind.METER,MenuGrid.Kind.METER,MenuGrid.Kind.NOTE))
            grid.rows.add(new MenuGrid.Row(k,"","","",0,"",null,null,null,0));
        eq(25+20+45+30,grid.height(),"pinned toolbar and mixed heights");
        eq(1,grid.maxStart(75),"mixed scroll clamp");
        eq(2,grid.maxStart(74),"no partial meter");
        grid.clear();eq(0,grid.height(),"clears tabs");
        // Verify UiIcons tier palette & vector icon key helpers
        for(int t=0;t<=14;t++){
            req((UiIcons.tierColor(t)&0xff000000)==0xff000000,"opaque tier color "+t);
            req((UiIcons.tierBg(t)&0xff000000)==0xff000000,"opaque tier bg "+t);
        }
        req(UiIcons.isUiIcon("ui:bolt")&&"bolt".equals(UiIcons.uiIconName("ui:bolt")),"ui icon prefix");
        req(!UiIcons.isUiIcon("gtceu:electric_blast_furnace"),"real item id not ui icon");
        eq("ui:bolt",BoardScreen.stepIconForLabel("供电"),"step icon bolt");
        eq("ui:clock",BoardScreen.stepIconForLabel("维护仓耗时"),"step icon clock");
        eq("ui:parallel",BoardScreen.stepIconForLabel("并行限制"),"step icon parallel");
        eq("ui:rocket",BoardScreen.stepIconForLabel("超频"),"step icon rocket");
        eq("minecraft:chest",BoardScreen.resolveIconKey("chest"),"bare minecraft icon");
        eq("ui:gauge",BoardScreen.resolveIconKey("ui:gauge"),"ui icon preserved");
        // Verify UiCharts cached-span donut geometry & O(1) hit-testing
        UiCharts.DonutCache donut=new UiCharts.DonutCache();
        List<UiCharts.Slice> slices=List.of(
            new UiCharts.Slice("A","ui:bolt",50,0.5,UiCharts.PALETTE[0],"",null),
            new UiCharts.Slice("B","ui:bolt",25,0.25,UiCharts.PALETTE[1],"",null),
            new UiCharts.Slice("C","ui:bolt",25,0.25,UiCharts.PALETTE[2],"",null)
        );
        donut.ensure(36,20,slices);
        req(donut.spanCount()>80&&donut.spanCount()<450,"compact cached donut spans "+donut.spanCount());
        eq(-1,donut.hitTest(100,100,100,100,slices),"center hole miss");
        eq(-1,donut.hitTest(100,100,145,100,slices),"outside ring miss");
        eq(0,donut.hitTest(100,100,128,100,slices),"3 o'clock hits first 50% slice");
        eq(1,donut.hitTest(100,100,72,110,slices),"7-8 o'clock hits 25% slice B");
        eq(2,donut.hitTest(100,100,72,90,slices),"10-11 o'clock hits 25% slice C");
        // Verify AltPicker search, filter modes, and priority sorting (current > inPlan > hasRecipe)
        var alts=List.of(
            new BoardScreen.AltOption("kubejs:iron_vein_essence","铁矿脉精华",false,false),
            new BoardScreen.AltOption("kubejs:oilsands_vein_essence","油砂矿脉精华",false,true),
            new BoardScreen.AltOption("kubejs:copper_vein_essence","铜矿脉精华",true,true),
            new BoardScreen.AltOption("kubejs:nickel_vein_essence","镍矿脉精华",false,true)
        );
        var ap=new BoardScreen.AltPicker("test","kubjes:vein_essence","kubejs:nickel_vein_essence",alts,o->{});
        eq(4,ap.filtered.size(),"all 4 alts");
        eq("kubejs:nickel_vein_essence",ap.filtered.get(0).id(),"current pinned first");
        eq("kubejs:copper_vein_essence",ap.filtered.get(1).id(),"inPlan sorted second");
        ap.filterMode=1;ap.refilter();
        eq(1,ap.filtered.size(),"inPlan filter");
        ap.filterMode=0;ap.query="油砂";ap.refilter();
        eq(1,ap.filtered.size(),"Chinese query matches oilsands");
        eq("kubejs:oilsands_vein_essence",ap.filtered.get(0).id(),"oilsands matched");
        ap.query="@kubejs oilsands";ap.refilter();
        eq(1,ap.filtered.size(),"@mod + id query matches");
        System.out.println("MENU GRID PASS "+checks+" scroll bounds + mixed band, fixed tabs, UiIcons, UiCharts ("+donut.spanCount()+" spans) & AltPicker");
    }

    static void checkSelection(){
        CanvasSelection c=new CanvasSelection();
        c.begin("A",1,1,false);c.finish(false);
        c.begin("B",1,1,true);c.finish(false);
        eq(Set.of("A","B"),c.ids,"extend card");
        c.begin("A",1,1,true);c.finish(false);
        eq(Set.of("B"),c.ids,"toggle card");
        c.begin(null,10,100,true);
        req(!c.track(11,99,.6),"ignore tiny movements");
        c.track(100,10,.6);
        req(c.includes(10,10,100,100)&&!c.includes(9,10,100,100),"enclosure");
        c.setFrame(Set.of("A"));eq(Set.of("A","B"),c.ids,"union");
        c.setFrame(Set.of("C"));eq(Set.of("C","B"),c.ids,"shrink selection");
        c.finish(true);eq(Set.of("B"),c.ids,"cancel selection");
        c.begin(null,100,10,false);c.track(30,60,.6);
        req(c.includes(20,20,31,55)&&!c.includes(0,20,30,55),"cross and edge touch");
        c.setFrame(Set.of("A","B"));c.finish(false);
        for(double z:new double[]{.08,.25,.5,1,1.15,2,3}){
            c.begin("A",23,56,true);
            for(int i=0;i<40;i++)c.track(23+i*.75,56+i*.333,z);
            c.track(23+100*z,56-53*z,z);
            eq(100,c.offsetX,"total dx");eq(-53,c.offsetY,"total dy");
            c.finish(false);eq(Set.of("A","B"),c.ids,"drag keeps group");
        }
        c.begin(null,1,1,false);c.finish(false);req(c.ids.isEmpty(),"blank click");
        System.out.println("SELECTION PASS enclosure, crossing, additive, toggle, cancel, blank, rigid offsets at 7 zooms");
    }

    public static void main(String[] args) throws Exception {
        checkSelection();
        checkMenuGrid();
        checkBus();
        checkLayout();
        eq(1, BoardScreen.pageCount(0,96), "empty page");
        eq(1, BoardScreen.pageCount(96,96), "exact page");
        eq(2, BoardScreen.pageCount(97,96), "extra page");
        for(int width=296;width<=568;width++){
            int tabs=BoardScreen.tabsPerStrip(width);
            req(tabs>=1 && 87+(tabs-1)*82+64<=width-136, "tab clearance "+width);
        }
        JsonObject row=new JsonObject();
        row.addProperty("targetRate",20.276317);
        row.addProperty("deficit",1.000000082740371e-9);
        req(!BoardScreen.hasDeficit(row),"gold roundoff");
        row.addProperty("deficit",1e-6);
        req(!BoardScreen.hasDeficit(row),"relative tolerance");
        row.addProperty("deficit",0.001);
        req(BoardScreen.hasDeficit(row),"real deficit");
        row.addProperty("targetRate",1e-4);
        row.addProperty("deficit",1e-8);
        req(!BoardScreen.hasDeficit(row),"absolute tolerance");
        row.addProperty("deficit",1.1e-8);
        req(BoardScreen.hasDeficit(row),"small real deficit");
        System.out.println("DEFICIT PASS numerical residual / relative and absolute thresholds / real shortage");
        // 1. Rate unit consistency (item 1/s -> 60/m, 3600/h, 0.05/t; fluid -> L; power -> EU/t)
        eq("1/s", BoardScreen.formatRate("item:gtceu:iron_ingot", 1.0, 0), "item /s");
        eq("60/m", BoardScreen.formatRate("item:gtceu:iron_ingot", 1.0, 1), "item /m");
        eq("3600/h", BoardScreen.formatRate("item:gtceu:iron_ingot", 1.0, 2), "item /h");
        eq("0.05/t", BoardScreen.formatRate("item:gtceu:iron_ingot", 1.0, 3), "item /t");

        eq("1 L/s", BoardScreen.formatRate("fluid:gtceu:oxygen", 1.0, 0), "fluid key /s");
        eq("60 L/m", BoardScreen.formatRate("fluid:gtceu:oxygen", 1.0, 1), "fluid key /m");
        eq("3600 L/h", BoardScreen.formatRate("fluid:gtceu:oxygen", 1.0, 2), "fluid key /h");
        eq("0.05 L/t", BoardScreen.formatRate("fluid:gtceu:oxygen", 1.0, 3), "fluid key /t");

        // Utility node passes bare resourceKind ("fluid", "item", "power")
        eq("144 L/s", BoardScreen.formatRate("fluid", 144.0, 0), "utility fluid /s");
        eq("8640 L/m", BoardScreen.formatRate("fluid", 144.0, 1), "utility fluid /m");
        eq("1/s", BoardScreen.formatRate("item", 1.0, 0), "utility item /s");

        for (int u = 0; u < 4; u++) {
            eq("512 EU/t", BoardScreen.formatRate("power", 512.0, u), "power unit " + u);
            eq("512 EU/t", BoardScreen.formatWireLabel("power", 512.0, u), "power wire label unit " + u);
        }
        eq("1/s", BoardScreen.formatWireLabel("item:gtceu:iron_ingot", 1.0, 0), "wire label item /s");
        eq("60/m", BoardScreen.formatWireLabel("item:gtceu:iron_ingot", 1.0, 1), "wire label item /m");
        eq("3600/h", BoardScreen.formatWireLabel("item:gtceu:iron_ingot", 1.0, 2), "wire label item /h");
        eq("0.05/t", BoardScreen.formatWireLabel("item:gtceu:iron_ingot", 1.0, 3), "wire label item /t");
        eq("1 L/s", BoardScreen.formatWireLabel("fluid:gtceu:oxygen", 1.0, 0), "wire label fluid /s");
        eq("60 L/m", BoardScreen.formatWireLabel("fluid:gtceu:oxygen", 1.0, 1), "wire label fluid /m");
        eq("3600 L/h", BoardScreen.formatWireLabel("fluid:gtceu:oxygen", 1.0, 2), "wire label fluid /h");
        eq("0.05 L/t", BoardScreen.formatWireLabel("fluid:gtceu:oxygen", 1.0, 3), "wire label fluid /t");

        // 2. Full 5-segment polyline hit-testing
        float[] poly = new float[]{
                500, 100,   // p0
                520, 100,   // p1 (exit stub)
                520, 260,   // p2 (first vertical)
                100, 260,   // p3 (horizontal lane)
                100, 120,   // p4 (second vertical)
                120, 120    // p5 (entry stub)
        };
        double[][] segMids = {
                {510, 100}, // seg 0: exit stub
                {520, 180}, // seg 1: right vertical
                {310, 260}, // seg 2: horizontal lane
                {100, 190}, // seg 3: left vertical
                {110, 120}  // seg 4: entry stub
        };
        WireSpatialIndex idx = new WireSpatialIndex();
        idx.insertPolyline("rev_edge", "fluid:gtceu:hcl", "n2", "n1", 10.0, true, false, poly);
        for (int s = 0; s < segMids.length; s++) {
            double px = segMids[s][0], py = segMids[s][1];
            req(ConnectionRenderer.isPointNearPolyline(poly, px, py, 4.0), "polyline segment " + s + " exact hit");
            req(ConnectionRenderer.isPointNearPolyline(poly, px, py + 3.0, 4.0), "polyline segment " + s + " offset hit");
            var hit = idx.findNearest(px, py + 2.0, 4.5, null, null);
            req(hit != null && "rev_edge".equals(hit.edge()), "spatial index polyline seg " + s);
        }
        req(!ConnectionRenderer.isPointNearPolyline(poly, 310, 180, 4.0), "polyline center miss");

        // 3. Long cross-canvas wire (>4096 grid cells in AABB previously dropped!)
        WireSpatialIndex longIdx = new WireSpatialIndex();
        // AABB = 20000 x 15000 => (157 * 118 = 18,526 cells > 4096!)
        longIdx.insertBezier("long_diag", "fluid:gtceu:steam", "a", "b", 100.0, false, false,
                0f, 0f, 20000f, 15000f, 1f, -1f);
        float[] cp = new float[4];
        ConnectionRenderer.computeControlPoints(0f, 0f, 20000f, 15000f, 1f, -1f, cp);
        float t = 0.5f, it = 0.5f;
        float midX = it * it * it * 0f + 3 * it * it * t * cp[0] + 3 * it * t * t * cp[2] + t * t * t * 20000f;
        float midY = it * it * it * 0f + 3 * it * it * t * 0f + 3 * it * t * t * 15000f + t * t * t * 15000f;
        var longHit = longIdx.findNearest(midX, midY, 5.0, null, null);
        req(longHit != null && "long_diag".equals(longHit.edge()), "long cross-canvas bezier must never be dropped");

        float[] longPoly = new float[]{20000, 100, 20020, 100, 20020, 16000, -20, 16000, -20, 200, 0, 200};
        longIdx.insertPolyline("long_poly", "item:gtceu:platinum_dust", "b", "a", 5.0, true, false, longPoly);
        var longPolyHit = longIdx.findNearest(10000, 16000, 5.0, null, null);
        req(longPolyHit != null && "long_poly".equals(longPolyHit.edge()), "long cross-canvas polyline must never be dropped");

        // 4. Full Platinum (71 nodes, 310 edges) multi-zoom picking & zero-flow filtering test
        try (RuntimeEngine engine = new RuntimeEngine(Path.of("work/cache"), "", "")) {
            String fullJson = RuntimeEngine.resource("data/platinum_line_full.json");
            JsonObject res = JsonParser.parseString(
                    engine.call(new Gson().toJson(new Object[]{"import", fullJson}))).getAsJsonObject();
            JsonObject plan = res.getAsJsonObject("plan");
            JsonObject solve = res.getAsJsonObject("solve");
            JsonObject detail = res.getAsJsonObject("detail");

            eq(71, plan.getAsJsonArray("nodes").size(), "full platinum nodes");
            eq(310, plan.getAsJsonArray("edges").size(), "full platinum edges");
            eq(95, solve.get("totalMachineCount").getAsInt(), "full platinum machine count");

            measure(res,false,"separate");
            Path prior=Path.of("work/prior-arrange.json");
            if(Files.exists(prior))measure(JsonParser.parseString(Files.readString(prior)).getAsJsonObject(),false,"prior arrange");
            var fullIdx=measure(res,true,"bus");
            Map<String,Integer> heights=new LinkedHashMap<>();
            for(var e:plan.getAsJsonArray("nodes")){
                var card=new BoardScreen.Box(e.getAsJsonObject(),res);
                heights.put(card.id,card.height*2);
            }
            var arranged=JsonParser.parseString(engine.call(new Gson().toJson(new Object[]{"autoArrange",heights}))).getAsJsonObject();
            req(arranged.getAsJsonObject("plan").get("edges").equals(plan.get("edges")),"arrange changed edges");
            measure(arranged,true,"arranged bus");
            var undone=JsonParser.parseString(engine.call("[\"undo\"]")).getAsJsonObject();
            req(undone.getAsJsonObject("plan").get("nodes").equals(plan.get("nodes")),"arrange undo");
            eq(310, fullIdx.allWires().size(), "all 310 wires indexed");

            // Categorize: forward, reverse, longest (cross-screen), and active vs zero-flow
            List<WireSpatialIndex.IndexedWire> fwd = new ArrayList<>();
            List<WireSpatialIndex.IndexedWire> rev = new ArrayList<>();
            List<WireSpatialIndex.IndexedWire> bySpan = new ArrayList<>(fullIdx.allWires());
            bySpan.sort((w1, w2) -> Double.compare(
                    Math.hypot(w2.x2() - w2.x1(), w2.y2() - w2.y1()),
                    Math.hypot(w1.x2() - w1.x1(), w1.y2() - w1.y1())));
            int zeroCount = 0;
            for (var w : fullIdx.allWires()) {
                if (w.flow() <= 1e-9) zeroCount++;
                else if (w.x2()<w.x1()+8) rev.add(w);
                else fwd.add(w);
            }
            req(fwd.size() >= 5 && rev.size() >= 5 && zeroCount > 0, "platinum edge categories present");

            // Sample 5 forward, 5 reverse, 5 longest cross-screen wires across zoom thresholds (0.19, 0.39, 0.41, 0.71, 0.73, 1.0)
            double[] zooms = {0.19, 0.39, 0.41, 0.71, 0.73, 1.0};
            List<WireSpatialIndex.IndexedWire> sample = new ArrayList<>();
            for (int i = 0; i < 5; i++) sample.add(fwd.get(i));
            for (int i = 0; i < 5; i++) sample.add(rev.get(i));
            for (int i = 0; i < 5; i++) sample.add(bySpan.get(i));

            int pickedChecks = 0;
            for (double z : zooms) {
                double pickRadius = Math.min(24.0, Math.max(4.5 / z, 3.0));
                for (var w : sample) {
                    double px, py;
                    float[] pts=w.pts();
                    int j=pts.length>4?2:0;
                    px=(pts[j]+pts[j+2])*.5;
                    py=(pts[j+1]+pts[j+3])*.5;
                    // Query with filter restricted to this wire's visibility (hidden zero-flow must never be picked)
                    var hit = fullIdx.findNearest(px, py, pickRadius, cand -> cand.edge().equals(w.edge()), null);
                    req(hit != null && hit.edge().equals(w.edge()),
                            "missed pick on wire " + w.edge() + " (poly=" + w.polyline() + ") at zoom=" + z);
                    pickedChecks++;
                }
            }

            // Hidden zero-flow filter must exclude all zero-flow wires
            for (var w : fullIdx.allWires()) {
                if (w.flow() > 1e-9) continue;
                double px = (w.pts()[0]+w.pts()[2])*.5;
                double py = w.pts()[1];
                var hit = fullIdx.findNearest(px, py, 6.0, cand -> cand.flow() > 1e-9, null);
                req(hit == null || hit.flow() > 1e-9, "hidden zero-flow wire must not be picked");
            }

            // Verify export + reimport preserves all 310 edges and 95 machines
            String exported = JsonParser.parseString(engine.call("[\"export\"]")).getAsJsonObject().get("text").getAsString();
            JsonObject reloaded = JsonParser.parseString(
                    engine.call(new Gson().toJson(new Object[]{"import", exported}))).getAsJsonObject();
            eq(310, reloaded.getAsJsonObject("plan").getAsJsonArray("edges").size(), "reloaded edges");
            eq(95, reloaded.getAsJsonObject("solve").get("totalMachineCount").getAsInt(), "reloaded machines");

            // 5. 0.2.0 P0 & P1 UI helpers: machine count badge vs single-machine parallel, balancing basis, utilization & bottleneck
            JsonObject radox = JsonParser.parseString(engine.call("[\"loadPresetPlan\",\"radox\"]")).getAsJsonObject();
            JsonObject rSolve = radox.getAsJsonObject("solve");
            eq("按目标产量", BoardScreen.basisShortLabel(rSolve), "target basis label");
            req(!BoardScreen.isCapacityMode(rSolve), "balance mode");
            JsonObject pyroNode = radox.getAsJsonObject("plan").getAsJsonArray("nodes").get(2).getAsJsonObject();
            String pyroId = pyroNode.get("id").getAsString();
            JsonObject pyroData = pyroNode.getAsJsonObject("data");
            JsonObject pyroZ = rSolve.getAsJsonObject("nodes").getAsJsonObject(pyroId);
            eq("×4台", BoardScreen.machineBadgeText(pyroData, pyroZ, rSolve, pyroId), "target machine count badge");
            eq("单机并行 546", BoardScreen.parallelLabel(pyroZ.getAsJsonObject("physics")), "single-machine parallel label");
            eq("79.1%", BoardScreen.formatPercent(pyroZ.get("utilization").getAsDouble()), "pyrolyse utilization");

            JsonObject rCap = JsonParser.parseString(engine.call("[\"setSolveMode\",\"capacity\",true]")).getAsJsonObject();
            JsonObject rCapSolve = rCap.getAsJsonObject("solve");
            req(BoardScreen.isCapacityMode(rCapSolve), "capacity mode active");
            eq("按已建算产能", BoardScreen.basisShortLabel(rCapSolve), "capacity basis label");
            JsonObject crackNode = rCap.getAsJsonObject("plan").getAsJsonArray("nodes").get(4).getAsJsonObject();
            String crackId = crackNode.get("id").getAsString();
            JsonObject crackZ = rCapSolve.getAsJsonObject("nodes").getAsJsonObject(crackId);
            eq("瓶 1台", BoardScreen.machineBadgeText(crackNode.getAsJsonObject("data"), crackZ, rCapSolve, crackId), "bottleneck badge");
            eq("100%", BoardScreen.formatPercent(crackZ.get("utilization").getAsDouble()), "bottleneck 100%");
            JsonObject pyroCapNode = rCap.getAsJsonObject("plan").getAsJsonArray("nodes").get(2).getAsJsonObject();
            eq("建4台", BoardScreen.machineBadgeText(pyroCapNode.getAsJsonObject("data"), rCapSolve.getAsJsonObject("nodes").getAsJsonObject(pyroId), rCapSolve, pyroId), "non-bottleneck built badge");

            // 6. 0.3.0 JEI card & attribute config card payload/formatting checks
            eq("64", BoardScreen.formatSlotAmount(64, false), "slot item count");
            eq("1kL", BoardScreen.formatSlotAmount(1000, true), "slot fluid compact");
            eq("144L", BoardScreen.formatSlotAmount(144, true), "slot fluid exact");
            eq("4.3G EU/t", BoardScreen.formatEuRate(4.294e9), "compact EU/t rate");
            JsonObject meatRecipes = JsonParser.parseString(engine.call("[\"recipes\",\"item:gtceu:meat_dust\",false]")).getAsJsonObject();
            req(!meatRecipes.get("resourceName").getAsString().isEmpty(), "recipes resourceName");
            JsonObject firstRec = meatRecipes.getAsJsonArray("rows").get(0).getAsJsonObject();
            req(firstRec.getAsJsonArray("inputs").size() > 0 && firstRec.getAsJsonArray("outputs").size() > 0, "structured recipe slots");
            req(firstRec.has("typeId") && firstRec.has("tierName"), "recipe type & tier");
            JsonObject pyroDetail = radox.getAsJsonObject("detail").getAsJsonObject(pyroId);
            req(pyroDetail.get("energyHatchEUt").getAsDouble() > 0, "energy hatch EU/t detail");
            req(!pyroDetail.get("energyHatchTierName").getAsString().isEmpty(), "energy hatch tier detail");
            JsonObject hatches = JsonParser.parseString(engine.call("[\"hatches\",\"energy\",12]")).getAsJsonObject();
            req(hatches.getAsJsonArray("rows").get(0).getAsJsonObject().get("eut").getAsDouble() > 0, "hatch option eut");

            // 7. 0.4.0 Smart expansion UI helpers, 9-resolution expansion modal bounds, and AE2 0 / 7 / 81 / 82-species pagination
            for (int[] dim : new int[][]{{640,360},{854,480},{960,540},{1280,720},{1366,768},{1440,900},{1920,1080},{2560,1440},{3840,2160}}) {
                for (int gui = 1; gui <= Math.min(dim[0]/320, dim[1]/240); gui++) {
                    var vp = BoardViewportTransform.fit((dim[0]+gui-1)/gui, (dim[1]+gui-1)/gui, gui, 0);
                    int vw = vp.getVirtualWidth(), vh = vp.getVirtualHeight();
                    int expW = Math.min(760, vw - 24), expH = Math.min(516, vh - 24);
                    int expX = (vw - expW) / 2, expY = (vh - expH) / 2;
                    req(expX >= 0 && expY >= 0 && expX + expW <= vw && expY + expH <= vh, "expansion modal bounds " + dim[0] + "x" + dim[1]);
                    req(vw - 413 >= 180, "toolbar expansion button clearance at " + vw);
                }
            }
            // Empty & 0 builtCount utilization text (never fake 0%)
            JsonObject emptyBuiltData = new JsonObject();
            JsonObject dummyZ = new JsonObject();
            dummyZ.addProperty("utilization", 0.0);
            dummyZ.addProperty("isBottleneck", false);
            eq("未填已建（未知）", BoardScreen.capacityUtilizationText(emptyBuiltData, dummyZ), "unknown built text");
            emptyBuiltData.addProperty("builtCount", 0);
            eq("未建（0 台）", BoardScreen.capacityUtilizationText(emptyBuiltData, dummyZ), "zero built text");
            dummyZ.addProperty("isBottleneck", true);
            eq("未建（0 台 · 瓶颈）", BoardScreen.capacityUtilizationText(emptyBuiltData, dummyZ), "zero built bottleneck text");

            // Expansion badge & incremental BOM verification via JVM GraalJS engine
            engine.call("[\"loadPresetPlan\",\"radox\"]");
            engine.call("[\"setTargetRate\",\"fluid\",\"gtceu:radox\",1000,\"output\"]");
            engine.call("[\"openExpansionPreview\"]");
            engine.call("[\"fillPreviewBuiltCounts\",\"from_current_balance\"]");
            JsonObject expState = JsonParser.parseString(engine.call("[\"setPreviewTarget\",\"fluid\",\"gtceu:radox\",1440]")).getAsJsonObject();
            JsonObject expObj = expState.getAsJsonObject("expansion");
            req(BoardScreen.isExpansionCardActive(expState.getAsJsonObject("solve"), expObj), "expansion card active in preview");
            JsonObject expPyroNode = expState.getAsJsonObject("plan").getAsJsonArray("nodes").get(2).getAsJsonObject();
            String expPyroId = expPyroNode.get("id").getAsString();
            eq("3→4台(+1)", BoardScreen.expansionBadgeText(expPyroNode.getAsJsonObject("data"),
                    expState.getAsJsonObject("solve").getAsJsonObject("nodes").getAsJsonObject(expPyroId),
                    expState.getAsJsonObject("solve"), expObj, expPyroId), "pyrolyse expansion badge");
            JsonArray incParts = expObj.getAsJsonObject("incrementalBom").getAsJsonArray("partsToCraft");
            var incPreview = Ae2OrderBridge.previewOrder(incParts, 81);
            eq(7, incPreview.itemTypes(), "radox +2 incremental item types");
            eq(82L, incPreview.totalPieces(), "radox +2 incremental total pieces (2 machines + 4 energy + 2 maint + 2 par + 72 coils)");
            eq(1, incPreview.totalPages(), "radox +2 single AE2 page");
            engine.call("[\"closeExpansionPreview\"]");

            // Zero-addition & 81 vs 82 distinct item pagination
            var zeroPreview = Ae2OrderBridge.previewOrder(new JsonArray(), 81);
            eq(0, zeroPreview.itemTypes(), "zero order types");
            eq(0, zeroPreview.totalPages(), "zero order pages");

            JsonArray items81 = new JsonArray();
            // Include duplicate IDs across categories/steps to test same-item merging
            for (int i = 0; i < 81; i++) {
                JsonObject o1 = new JsonObject();
                o1.addProperty("id", "gtceu:item_" + i);
                o1.addProperty("name", "部件 " + i);
                o1.addProperty("category", "machine");
                o1.addProperty("count", 2);
                items81.add(o1);
            }
            JsonObject dup0 = new JsonObject();
            dup0.addProperty("id", "gtceu:item_0");
            dup0.addProperty("name", "部件 0");
            dup0.addProperty("category", "machine");
            dup0.addProperty("count", 3);
            items81.add(dup0);
            var p81 = Ae2OrderBridge.previewOrder(items81, 81);
            eq(81, p81.itemTypes(), "81 merged item types");
            eq(165L, p81.totalPieces(), "merged total pieces");
            eq(1, p81.totalPages(), "81 items fit on exactly 1 AE2 pattern page");

            JsonArray items82 = items81.deepCopy();
            JsonObject item82 = new JsonObject();
            item82.addProperty("id", "gtceu:item_81");
            item82.addProperty("name", "部件 81");
            item82.addProperty("category", "coil");
            item82.addProperty("count", 16);
            items82.add(item82);
            var p82 = Ae2OrderBridge.previewOrder(items82, 81);
            eq(82, p82.itemTypes(), "82 distinct item types");
            eq(2, p82.totalPages(), "82 items paginate to 2 AE2 pattern pages (81 + 1)");

            System.out.println("UI_LOGIC_TEST PASS (rate units, 5-seg polyline, long wires, " + pickedChecks + " multi-zoom platinum picks, zero-flow hide filter, 310-edge reload, P0/P1, 0.3.0 JEI/config cards & 0.4.0 expansion/AE2 81-82 paging)");
        }
    }
}
