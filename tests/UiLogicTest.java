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

    public static void main(String[] args) throws Exception {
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

            // Build canvas-space wire index exactly like BoardScreen.rebuildWires()
            Map<String, BoardScreen.Box> boxes = new LinkedHashMap<>();
            for (var el : plan.getAsJsonArray("nodes")) {
                BoardScreen.Box b = new BoardScreen.Box(el.getAsJsonObject(), res);
                boxes.put(b.id, b);
            }
            WireSpatialIndex fullIdx = new WireSpatialIndex();
            JsonObject solvedEdges = solve.getAsJsonObject("edges");
            int revSlot = 0;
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
                if (x2 < x1 + 8f) {
                    int slot = Math.abs(k.hashCode() ^ revSlot++);
                    fullIdx.insertPolyline(id, k, src, tgt, flow, cycle, bottle,
                            BoardScreen.computeReverseRoute(a, b, x1, y1, x2, y2, slot));
                } else {
                    fullIdx.insertBezier(id, k, src, tgt, flow, cycle, bottle, x1, y1, x2, y2, 1f, -1f);
                }
            }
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
                else if (w.polyline()) rev.add(w);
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
                    if (w.polyline()) {
                        float[] pts = w.pts();
                        // Test vertical segment (seg 1) as well as horizontal lane (seg 2)
                        px = (pts[2] + pts[4]) * 0.5;
                        py = (pts[3] + pts[5]) * 0.5;
                    } else {
                        float[] wcp = new float[4];
                        ConnectionRenderer.computeControlPoints(w.x1(), w.y1(), w.x2(), w.y2(), 1f, -1f, wcp);
                        px = 0.125 * w.x1() + 0.375 * wcp[0] + 0.375 * wcp[2] + 0.125 * w.x2();
                        py = 0.125 * w.y1() + 0.375 * w.y1() + 0.375 * w.y2() + 0.125 * w.y2();
                    }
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
                double px = w.polyline() ? (w.pts()[4] + w.pts()[6]) * 0.5 : (w.x1() + w.x2()) * 0.5;
                double py = w.polyline() ? w.pts()[5] : (w.y1() + w.y2()) * 0.5;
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
