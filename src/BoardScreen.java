package gtl.planner;

import com.google.gson.*;
import gtl.planner.MenuGrid.Row;
import static gtl.planner.MenuGrid.Kind.*;
import java.util.*;
import java.util.function.*;
import java.nio.file.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.ItemStack;
import net.minecraftforge.registries.ForgeRegistries;
import static org.lwjgl.glfw.GLFW.*;

public final class BoardScreen extends Screen {
    static final int BG=0xff0d1117,SURFACE=0xff131922,CARD=0xff18212c,BORDER=0xff273444,
        WHITE=0xffedf2f7,MUTED=0xff8595a8,TEAL=0xff3ee0b5,GOLD=0xfff2be5c,BLUE=0xff5cb8ff,RED=0xfff26b6b,AMBER=0xfff5964f;
    static final int TOP=30,FOOT=19,LEFT=176;
    static final String[] units={"s","m","h","t"};
    static final double[] multipliers={1,60,3600,.05};
    static final String[] zeroFlowLabels={"零流:显示","零流:淡化","零流:隐藏"};
    static BoardScreen instance;
    static void open(String recipe){
        if(instance==null)instance=new BoardScreen();
        BoardScreen b=instance;
        b.returnScreen=null;
        b.pendingOpenBom=false;
        b.closePanel();
        Minecraft.m_91087_().m_91152_(b);
        if(b.state==null)b.action("view");
        if(recipe!=null)b.action("add",recipe);
    }
    static void openOrderFromTerminal(Screen terminal){
        if(instance==null)instance=new BoardScreen();
        BoardScreen b=instance;
        b.returnScreen=terminal;
        b.closePanel();
        Minecraft.m_91087_().m_91152_(b);
        if(b.state==null){
            b.pendingOpenBom=true;
            b.action("view");
        }else{
            b.bom();
        }
    }
    private BoardScreen(){super(Component.m_237113_("GTL 产线规划器"));}
    public boolean m_7043_(){return false;}
    public void m_7379_(){
        closePanel();
        Session.flushAsync();
        Screen next=returnScreen;
        returnScreen=null;
        pendingOpenBom=false;
        f_96541_.m_91152_(next);
    }
    public void m_7861_(){revision++;cancelSelection();pan.stopPan();link=null;}
    int uiQuarters; // zero follows the current Minecraft GUI scale
    RecipeDetailView detailView;
    protected void m_7856_(){
        resizeBoard();
        if(input!=null){input.m_93692_(true);m_7522_(input);}
    }
    void resizeBoard(){
        int oldW=w,oldH=h;
        int gui=(int)Math.round(f_96541_.m_91268_().m_85449_());
        viewport=BoardViewportTransform.fit(f_96543_,f_96544_,gui,uiQuarters);
        w=viewport.getVirtualWidth();h=viewport.getVirtualHeight();
        cancelSelection();hits.clear();pan.stopPan();link=null;
        if(hasViewport&&oldW>0){px+=(w-oldW)*.5;py+=(h-oldH)*.5;}
        else if(state!=null)fit();
        if(title!=null)geometry();
    }
    void changeUiScale(int delta){
        if(selection.active)return;
        int next=Math.max(4,Math.min(viewport.maxQuarters,viewport.quarters+delta));
        if(delta!=0&&(viewport.maxQuarters<4||next==viewport.quarters)){
            notice(delta<0?"已达到最小界面比例":"当前窗口已达到最大界面比例");return;
        }
        uiQuarters=delta==0?0:next;
        resizeBoard();
    }
    String uiScaleText(){
        return (uiQuarters==0?"自动 ":"界面 ")+fmt(viewport.quarters/4.)+"×";
    }
    BoardViewportTransform viewport;
    final CanvasPanZoomHandler pan=new CanvasPanZoomHandler();
    final WireSpatialIndex wires=new WireSpatialIndex();
    final Map<String,ItemStack> stacks=new HashMap<>();
    final List<Hit> hits=new ArrayList<>();
    final LinkedHashMap<String,Box> boxes=new LinkedHashMap<>();
    final CanvasSelection selection=new CanvasSelection();
    final Set<String> selected=selection.ids;
    final Set<String> upstreamNodes=new HashSet<>();
    final Set<String> downstreamNodes=new HashSet<>();
    final Map<String,Set<String>> materialNodes=new HashMap<>();
    final MenuGrid grid=new MenuGrid();
    final List<Row> rows=grid.rows;
    record Hit(int x,int y,int w,int h,String tip,Runnable left,Runnable right,String key,String node,boolean output){
        boolean contains(double a,double b){return a>=x&&a<x+w&&b>=y&&b<y+h;}
    }

    enum PanelMode{LIST,SEARCH,RECIPES,CONFIG,EXPANSION,DASHBOARD}
    record ExpRow(int accent,int bg,String title,String sub,String rightTag,int rightCol,String tip,String iconKey,Runnable click,String btnLabel,Runnable btnClick,double load,JsonObject target){
        ExpRow(int accent,int bg,String title,String sub,String rightTag,int rightCol,String tip,String iconKey,Runnable click,String btnLabel,Runnable btnClick){
            this(accent,bg,title,sub,rightTag,rightCol,tip,iconKey,click,btnLabel,btnClick,-1,null);
        }
    }
    record RecipeTab(String typeId,String name,String machineId,int count){}
    record DropdownItem(String iconKey,String title,String sub,String rightTag,int color,String tip,Runnable click){}
    record ConfigCard(String id,String label,String iconKey,int accent,String line1,String line2,String line3,String badge,String tip,Runnable onClick){}
    static final class Box {
        int x,y,width=171,height;
        JsonObject n,d,info,z;
        String id;
        Box(JsonObject node,JsonObject state){
            n=node;id=s(n,"id");d=o(n,"data");info=o(o(state,"detail"),id);z=o(o(o(state,"solve"),"nodes"),id);
            x=(int)Math.round(num(o(n,"position"),"x")*.5); y=(int)Math.round(num(o(n,"position"),"y")*.5);
            boolean machine=s(d,"nodeType").equals("machine");
            int base=machine?79:44;
            height=s(d,"nodeType").equals("note")?63:yes(d,"collapsed")?34:base+Math.max(arr(info,"input").size(),arr(info,"output").size())*14;
        }
        int portTop(){return s(d,"nodeType").equals("machine")?70:35;}
        int portY(boolean output,String key){
            int i=0;
            for(var k:arr(info,output?"output":"input")){if(k.getAsString().equals(key))break;i++;}
            return y+(yes(d,"collapsed")?22:portTop()+6+14*i);
        }
    }
    GuiGraphics g;
    int w,h,mx,my,unit,zeroFlowMode=1,overviewScroll,overviewFilter=0,scroll,visible,modalX,modalY,modalWidth,modalHeight,pending;
    long until,menuTipSince;
    String lastMenuTip="";
    volatile long revision;
    double px,py,zoom=1;
    JsonObject state,plan,solve,expansion;
    String message="",title,drag,hoverKey="",lastHoverKey="",hoverWire="",filter="",tip="";
    WireSpatialIndex.IndexedWire hoverWireObj;
    List<WireSpatialIndex.IndexedWire> branches=List.of();
    boolean busMode=true;
    record RouteKey(String edge,String key,String from,String to,MaterialRoutes.Point a,MaterialRoutes.Point b){}
    List<RouteKey> lastLinks=List.of();
    List<WireRouter.Rect> lastObstacles=List.of();
    boolean lastBus;
    final Map<String,float[]> cachedPaths=new HashMap<>();
    int focusDepth;
    Set<String> localNodes=Set.of(),roots=Set.of();
    final Set<String> sharedEdges=new HashSet<>();
    double restoreX,restoreY,restoreZoom;
    final Map<String,int[]> segmentIds=new HashMap<>();
    final BitSet painted=new BitSet();
    final Set<String> arrows=new HashSet<>();
    Hit link;
    EditBox input;
    Consumer<String> submit;
    Screen returnScreen;
    boolean showLeft=true,wiresDirty=true,adjacencyDirty=true,hasViewport,pendingOpenBom,pendingOpenExpansion;
    int expansionTab=0,savedExpansionScroll=0;
    int dashTab=0,dashOutFilter=0,dashInFilter=0,dashPieMode=0,dashSpeedMode=0;
    final UiCharts.DonutCache dashDonut=new UiCharts.DonutCache(),dashDonut2=new UiCharts.DonutCache(),inlineDonut=new UiCharts.DonutCache();
    int listChartH=0;
    java.util.function.Consumer<int[]> listChartDraw=null;
    Boolean bomIncrementalOverride=null;
    final List<ExpRow> expRows=new ArrayList<>();
    PanelMode panelMode=PanelMode.LIST;
    final List<JsonObject> searchItems=new ArrayList<>();
    static final int SEARCH_SIZE=96, RECIPE_SIZE=48;
    int searchKindFilter,searchPage,searchTotal,searchScroll;
    int recipePage,recipeTabPage;
    final Map<String,List<String>> recipeIds=new LinkedHashMap<>();
    final List<JsonObject> recipeCards=new ArrayList<>();
    final Map<String,JsonObject> inlineCards=new HashMap<>();
    final List<RecipeTab> recipeTabs=new ArrayList<>();
    String recipeResourceKey="",recipeResourceName="",activeRecipeType="";
    boolean recipeUseMode=false;
    Box recipeSourceBox=null;
    record AltOption(String id,String name,boolean inPlan,boolean hasRecipe){}
    static final class AltPicker{
        final String heading,tag,currentId;
        final List<AltOption> all;
        final List<AltOption> filtered=new ArrayList<>();
        final Consumer<AltOption> onPick;
        String query="";
        int filterMode=0,scroll=0,visRows=1;
        AltPicker(String heading,String tag,String currentId,List<AltOption> all,Consumer<AltOption> onPick){
            this.heading=heading;this.tag=tag==null?"":tag;this.currentId=currentId==null?"":currentId;
            this.all=all;this.onPick=onPick;
            refilter();
        }
        void refilter(){
            filtered.clear();
            String q=query==null?"":query.trim().toLowerCase(Locale.ROOT);
            String[] toks=q.isEmpty()?new String[0]:q.split("\\s+");
            for(AltOption o:all){
                if(filterMode==1&&!o.inPlan)continue;
                if(filterMode==2&&!o.hasRecipe)continue;
                if(toks.length>0){
                    String nLow=o.name.toLowerCase(Locale.ROOT),iLow=o.id.toLowerCase(Locale.ROOT);
                    boolean ok=true;
                    for(String tok:toks){
                        if(tok.startsWith("@")&&tok.length()>1){
                            int c=iLow.indexOf(':');
                            String mod=c>=0?iLow.substring(0,c):"";
                            if(!mod.contains(tok.substring(1))){ok=false;break;}
                        }else if(!nLow.contains(tok)&&!iLow.contains(tok)){ok=false;break;}
                    }
                    if(!ok)continue;
                }
                filtered.add(o);
            }
            filtered.sort((a,b)->{
                boolean ac=a.id.equals(currentId),bc=b.id.equals(currentId);
                if(ac!=bc)return ac?-1:1;
                if(a.inPlan!=b.inPlan)return a.inPlan?-1:1;
                if(a.hasRecipe!=b.hasRecipe)return a.hasRecipe?-1:1;
                return 0;
            });
            scroll=0;
        }
        int inPlanCount(){int c=0;for(AltOption o:all)if(o.inPlan)c++;return c;}
        int hasRecipeCount(){int c=0;for(AltOption o:all)if(o.hasRecipe)c++;return c;}
        String currentName(String fallback){
            if(currentId.isEmpty())return "未指定";
            for(AltOption o:all)if(o.id.equals(currentId))return o.name;
            return fallback;
        }
    }
    AltPicker altPicker=null;
    final Map<String,Map<Integer,AltOption>> recipePickedInputs=new HashMap<>();
    AltOption pickedRecipeAlt(String rid,int slotIdx){
        if(rid==null||slotIdx<0)return null;
        Map<Integer,AltOption> m=recipePickedInputs.get(rid);
        return m==null?null:m.get(slotIdx);
    }
    static JsonObject findAltForKey(Box b,String k){
        if(b==null||k==null||b.info==null)return null;
        for(var el:arr(b.info,"alternatives")){
            JsonObject aObj=el.getAsJsonObject();
            if(k.equals(s(aObj,"key")))return aObj;
        }
        return null;
    }
    String configNodeId=null,reopenConfigNodeId=null,activeDropdown=null,dropdownTitle="";
    String reopenDropdownCat=null;
    int reopenDropdownSlot=0,reopenDropdownTier=-1;
    final List<DropdownItem> dropdownItems=new ArrayList<>();
    int dropdownScroll=0,ddX,ddY,ddW,ddH,ddEnergyCount=1,ddCoilRecCount=16,savedConfigScroll=0;
    boolean ddSyncPower=true,ddAddingGroup=false;
    int ddTier=-1,ddMin=1,ddSlotIdx=0;
    final List<Integer> ddTiers=new ArrayList<>();
    record HatchSlot(String id,String name,int tier,String tierName,int amps,double eut,int count){}
    static String fmtMul(double m){
        double r=Math.round(m*10000.0)/10000.0;
        if(Math.abs(r-Math.rint(r))<1e-9)return Integer.toString((int)Math.rint(r));
        String t=String.format(Locale.ROOT,"%.4f",r);
        while(t.endsWith("0"))t=t.substring(0,t.length()-1);
        return t.endsWith(".")?t.substring(0,t.length()-1):t;
    }
    static String fmtSpeed(double m){
        if(m<=0)return "1";
        double sp=1.0/m;
        double r=Math.round(sp*100.0)/100.0;
        if(Math.abs(r-Math.rint(r))<1e-6)return Integer.toString((int)Math.rint(r));
        String t=String.format(Locale.ROOT,"%.2f",r);
        while(t.endsWith("0"))t=t.substring(0,t.length()-1);
        return t.endsWith(".")?t.substring(0,t.length()-1):t;
    }
    static List<HatchSlot> readHatchSlots(JsonObject info,String cat){
        List<HatchSlot> out=new ArrayList<>();
        for(var el:arr(info,cat+"Slots")){
            JsonObject h=el.getAsJsonObject();
            String id=s(h,"id");
            int cnt=(int)num(h,"count");
            if(!id.isEmpty()&&cnt>0)
                out.add(new HatchSlot(id,s(h,"name"),(int)num(h,"tier"),s(h,"tierName"),(int)num(h,"amps"),num(h,"eut"),cnt));
        }
        return out;
    }
    static List<HatchSlot> expandTwoSlots(List<HatchSlot> slots){
        List<HatchSlot> res=new ArrayList<>(2);
        for(HatchSlot sl:slots){
            for(int i=0;i<sl.count&&res.size()<2;i++)
                res.add(new HatchSlot(sl.id,sl.name,sl.tier,sl.tierName,sl.amps,sl.eut,1));
        }
        while(res.size()<2)res.add(null);
        return res;
    }
    static List<Map<String,Object>> toSlotPayload(List<HatchSlot> slots){
        List<Map<String,Object>> out=new ArrayList<>();
        for(HatchSlot sl:slots){
            if(sl!=null&&sl.id!=null&&!sl.id.isEmpty()&&sl.count>0)
                out.add(Map.of("id",sl.id,"count",sl.count));
        }
        return out;
    }
    static boolean slotsMeetTier(List<HatchSlot> slots,int skipIdx,int recipeTier,boolean isFusion){
        int topTier=-1,topCount=0;
        for(int i=0;i<slots.size();i++){
            if(i==skipIdx)continue;
            HatchSlot sl=slots.get(i);
            if(sl==null||sl.count<=0)continue;
            if(sl.tier>topTier){topTier=sl.tier;topCount=sl.count;}
            else if(sl.tier==topTier)topCount+=sl.count;
        }
        if(topTier<0)return false;
        return topTier+(topCount>=2&&!isFusion?1:0)>=recipeTier;
    }
    static JsonObject o(JsonObject a,String k){return a!=null&&a.get(k) instanceof JsonObject b?b:new JsonObject();}
    static JsonArray arr(JsonObject a,String k){return a!=null&&a.get(k) instanceof JsonArray b?b:new JsonArray();}
    static String s(JsonObject a,String k){return a!=null&&a.get(k) instanceof JsonPrimitive b?b.getAsString():"";}
    static boolean yes(JsonObject a,String k){return "true".equals(s(a,k));}
    static boolean hasNum(JsonObject a,String k){return a!=null&&a.get(k) instanceof JsonPrimitive b&&b.isNumber();}
    static double num(JsonObject a,String k){return a!=null&&a.get(k) instanceof JsonPrimitive b&&b.isNumber()?b.getAsDouble():0;}
    static boolean isCapacityMode(JsonObject solve){return "capacity".equals(s(solve,"solveMode"));}
    static String formatPercent(double ratio){
        double pct=Math.max(0,Math.min(100,Math.round(ratio*1000.0)/10.0));
        if(Math.abs(pct-Math.rint(pct))<1e-9)return ((int)Math.rint(pct))+"%";
        return String.format(Locale.ROOT,"%.1f%%",pct);
    }
    static String basisShortLabel(JsonObject solve){
        String l=s(o(solve,"basis"),"label");
        return l.isEmpty()?(isCapacityMode(solve)?"按已建算产能":"按目标产量"):l;
    }
    static int basisColor(JsonObject solve){
        return switch(s(o(solve,"basis"),"kind")){
            case "capacity"->AMBER;
            case "pinned","target_and_pinned"->GOLD;
            case "preview"->BLUE;
            default->TEAL;
        };
    }
    static String machineBadgeText(JsonObject d,JsonObject z,JsonObject solve,String nodeId){
        JsonObject ph=o(z,"physics");
        if(!yes(ph,"valid"))return "无效";
        if(isCapacityMode(solve)){
            if(hasNum(d,"builtCount")){
                String cnt=fmt(num(d,"builtCount"));
                return yes(z,"isBottleneck")?"瓶 "+cnt+"台":"建"+cnt+"台";
            }
            if(hasNum(d,"pinnedCount"))return "锁×"+fmt(num(d,"pinnedCount"))+"台";
            return "需×"+fmt(num(z,"ceilMachineCount"))+"台";
        }
        if(hasNum(d,"pinnedCount"))return "锁×"+fmt(num(d,"pinnedCount"))+"台";
        String prevId=s(o(solve,"basis"),"previewNodeId");
        if(nodeId!=null&&!prevId.isEmpty()&&nodeId.equals(prevId))return "预×"+fmt(num(z,"ceilMachineCount"))+"台";
        return "×"+fmt(num(z,"ceilMachineCount"))+"台";
    }
    static boolean isExpansionCardActive(JsonObject solve,JsonObject exp){
        return yes(exp,"active")&&(yes(exp,"isPreview")||yes(exp,"pendingBuild")||(!isCapacityMode(solve)&&yes(exp,"hasAnyBuilt")));
    }
    static String expansionBadgeText(JsonObject d,JsonObject z,JsonObject solve,JsonObject exp,String nodeId){
        if(nodeId!=null&&isExpansionCardActive(solve,exp)){
            JsonObject en=o(o(exp,"nodes"),nodeId);
            String bt=s(en,"badgeText");
            if(!bt.isEmpty())return bt;
        }
        return machineBadgeText(d,z,solve,nodeId);
    }
    static String capacityUtilizationText(JsonObject d,JsonObject z){
        if(!hasNum(d,"builtCount"))return "未填已建（未知）";
        double built=num(d,"builtCount");
        if(built<=0)return yes(z,"isBottleneck")?"未建（0 台 · 瓶颈）":"未建（0 台）";
        return formatPercent(num(z,"utilization"))+(yes(z,"isBottleneck")?" [瓶颈]":"");
    }
    static String parallelLabel(JsonObject ph){
        return "单机并行 "+fmt(num(ph,"totalParallel"));
    }
    static String kind(String k){return k.equals("power")?"power":k.substring(0,k.indexOf(':'));}
    static String rid(String k){return k.substring(k.indexOf(':')+1);}
    static int color(String k){return k.startsWith("fluid:")?BLUE:k.equals("power")?WHITE:GOLD;}
    String name(String k){String t=s(o(state,"names"),k);return t.isEmpty()?rid(k):t;}
    static String fmt(double n){
        if(n==0)return "0";
        if(Math.abs(n)>=1e7||Math.abs(n)<.001)return String.format(Locale.ROOT,"%.3g",n);
        return java.math.BigDecimal.valueOf(n).setScale(3,java.math.RoundingMode.HALF_UP).stripTrailingZeros().toPlainString();
    }
    static String compact(double n){
        boolean neg=n<0;double v=Math.abs(n);
        String[] suffix={"","k","M","G","T","P","E"};int i=0;
        while(v>=1000&&i<6){v/=1000;i++;}
        return (neg?"-":"")+fmt(Math.round(v*(v>=100?1:10))/(v>=100?1.:10.))+suffix[i];
    }
    static String formatRate(String k,double v,int unitIdx){
        int u=Math.max(0,Math.min(3,unitIdx));
        if("power".equals(k))return fmt(v)+" EU/t";
        boolean fluid="fluid".equals(k)||k.startsWith("fluid:");
        return fmt(v*multipliers[u])+(fluid?" L":"")+"/"+units[u];
    }
    static String formatSlotAmount(double amount,boolean fluid){
        String base=Math.abs(amount)>=1000?compact(amount):fmt(amount);
        return fluid?base+"L":base;
    }
    static String formatEuRate(double eut){
        return (Math.abs(eut)>=10000?compact(eut):fmt(eut))+" EU/t";
    }
    static String formatWireLabel(String k,double v,int unitIdx){
        int u=Math.max(0,Math.min(3,unitIdx));
        if("power".equals(k))return (Math.abs(v)>=10000?compact(v):fmt(v))+" EU/t";
        boolean fluid="fluid".equals(k)||k.startsWith("fluid:");
        double scaled=v*multipliers[u];
        String numText=Math.abs(scaled)>=10000?compact(scaled):fmt(scaled);
        return numText+(fluid?" L":"")+"/"+units[u];
    }
    static int blendBg(int fg,float alpha){
        int br=(BG>>16)&0xff,bg=(BG>>8)&0xff,bb=BG&0xff;
        int fr=(fg>>16)&0xff,fgc=(fg>>8)&0xff,fb=fg&0xff;
        int r=Math.round(br+(fr-br)*alpha);
        int gr=Math.round(bg+(fgc-bg)*alpha);
        int b=Math.round(bb+(fb-bb)*alpha);
        return 0xff000000|(r<<16)|(gr<<8)|b;
    }
    String rate(String k,double v){return formatRate(k,v,unit);}
    String tier(int n){return arr(state,"tiers").get(Math.max(0,Math.min(14,n))).getAsString();}
    int left(){return showLeft?LEFT:0;}
    int bottom(){return h-FOOT;}
    public double getZoom(){return zoom;}
    public void setZoom(double z){zoom=z;}
    public double getPanX(){return px;}
    public double getPanY(){return py;}
    public void setPanX(double v){px=v;}
    public void setPanY(double v){py=v;}
    public double toCanvasX(double x){return (x-px)/zoom;}
    public double toCanvasY(double y){return (y-py)/zoom;}
    int sx(double x){return (int)Math.round(x*zoom+px);}
    int sy(double y){return (int)Math.round(y*zoom+py);}
    Map<String,Object> center(){return Map.of("x",2*toCanvasX((w+left())/2)-145,"y",2*toCanvasY((bottom()+TOP)/2)-68);}
    boolean shown(String id){return focusDepth==0||localNodes.contains(id);}
    void resetFocus(){
        if(focusDepth==0)return;
        focusDepth=0;localNodes=roots=Set.of();wiresDirty=true;
        px=restoreX;py=restoreY;zoom=restoreZoom;
    }
    void localFocus(int depth){
        if(depth==0){resetFocus();return;}
        if(selected.isEmpty()&&roots.isEmpty()){notice("先框选机器或按 Ctrl / Shift 多选，再点聚焦");return;}
        if(focusDepth==0){restoreX=px;restoreY=py;restoreZoom=zoom;}
        if(!selected.isEmpty())roots=Set.copyOf(selected);
        focusDepth=depth;
        rebuildWires();
        fit();
    }
    void toggleBus(){busMode=!busMode;wiresDirty=true;}
    void arrange(){
        Map<String,Integer> heights=new HashMap<>();
        for(Box b:boxes.values())heights.put(b.id,b.height*2);
        action("autoArrange",heights);
    }
    void fit(){
        hasViewport=true;
        if(boxes.isEmpty()){zoom=1;px=left()+15;py=TOP+20;return;}
        int x=1000000,y=x,r=-x,b=-x;
        for(Box n:boxes.values()){if(!shown(n.id))continue;x=Math.min(x,n.x);y=Math.min(y,n.y);r=Math.max(r,n.x+n.width);b=Math.max(b,n.y+n.height);}
        if(focusDepth>0)for(var wire:wires.allWires())if(isWireVisible(wire)){
            float[] path=wire.pts();
            for(int i=0;i<path.length;i+=2)if(Float.isFinite(path[i])){
                x=Math.min(x,(int)path[i]);r=Math.max(r,(int)path[i]);
                y=Math.min(y,(int)path[i+1]);b=Math.max(b,(int)path[i+1]);
            }
        }
        zoom=Math.max(.08,Math.min(1.25,Math.min((w-left()-32.)/(r-x),(bottom()-TOP-30.)/(b-y))));
        px=(w+left()-(x+r)*zoom)/2;py=(bottom()+TOP-(y+b)*zoom)/2;
    }
    void focus(String id){
        Box n=boxes.get(id);if(n==null)return;
        resetFocus();
        hasViewport=true;
        selected.clear();selected.add(id);adjacencyDirty=true;zoom=1.15;
        px=(w+left()-(n.x*2+n.width)*zoom)/2;py=(bottom()+TOP-(n.y*2+n.height)*zoom)/2;
        closePanel();
    }
    void notice(String msg){message=msg;until=System.currentTimeMillis()+6500;}
    void action(Object... args){
        if("add".equals(args[0]) && absent((String)args[1])){
            notice("当前世界未加载此配方，未加入产线。请重新查询或查看 JEI。");
            return;
        }
        String keepNode=reopenConfigNodeId;
        int keepScroll=savedConfigScroll;
        String keepDd=reopenDropdownCat;
        int keepSlot=reopenDropdownSlot,keepTier=reopenDropdownTier;
        boolean keepPanel=keepNode!=null||pendingOpenBom||pendingOpenExpansion;
        reopenConfigNodeId=null;
        reopenDropdownCat=null;
        reopenDropdownSlot=0;
        reopenDropdownTier=-1;
        if(!keepPanel)closePanel();
        pending++;
        String op=args[0].toString();
        Session.request(v->{
            pending--;
            if(v.has("error")){notice(s(v,"error"));return;}
            boolean reset=state==null||!s(plan,"id").equals(s(o(v,"plan"),"id"))||op.equals("autoArrange");
            if(reset){resetFocus();bomIncrementalOverride=null;}
            cancelSelection();
            if(plan!=null&&!s(plan,"id").equals(s(o(v,"plan"),"id")))selected.clear();
            state=v;plan=o(v,"plan");solve=o(v,"solve");expansion=o(v,"expansion");boxes.clear();
            String newest=null;
            for(var n:arr(plan,"nodes")){Box box=new Box(n.getAsJsonObject(),state);boxes.put(box.id,box);newest=box.id;}
            selected.retainAll(boxes.keySet());
            wiresDirty=true;adjacencyDirty=true;
            if(reset){fit();overviewScroll=0;}
            if(Set.of("add","addStickyNote","addUtilityNode").contains(op)&&newest!=null)focus(newest);
            if(pendingOpenBom){pendingOpenBom=false;int previous=grid.tabs.isEmpty()?0:scroll;bom();scroll=previous;}
            if(pendingOpenExpansion){
                pendingOpenExpansion=false;
                expansionPanel();
                scroll=savedExpansionScroll;
            }
            if(keepNode!=null){
                if(boxes.containsKey(keepNode)){
                    Box kb=boxes.get(keepNode);
                    boolean sameConfig=panelMode==PanelMode.CONFIG&&keepNode.equals(configNodeId)&&input==null;
                    if(sameConfig){
                        title=s(kb.info,"name")+"   /   机器属性配置";
                        scroll=keepScroll;
                    }else{
                        configure(kb);
                        scroll=keepScroll;
                    }
                    if(keepDd!=null){
                        if("maintenance".equals(keepDd)){
                            openHatchDropdown(kb,"maintenance",sameConfig&&"maintenance".equals(activeDropdown));
                        }else if("energy".equals(keepDd)||"laser".equals(keepDd)){
                            boolean sameDd=sameConfig&&keepDd.equals(activeDropdown);
                            ddSlotIdx=keepSlot;
                            ddTier=keepTier;
                            ddAddingGroup=false;
                            openPowerHatchDropdown(kb,keepDd,keepSlot,keepTier,sameDd);
                        }
                    }else if(sameConfig){
                        closeDropdown();
                    }
                }else{
                    closePanel();
                }
            }
            if(op.equals("applyLine"))notice("已应用整线优化，可用 Ctrl + Z 整步撤销");
            if(v.has("notice"))notice(s(v,"notice"));
            if(!v.has("notice"))for(Box n:boxes.values())if(n.d.has("recipeId")&&absent(s(n.d,"recipeId"))){
                notice("方案含客户端未加载的配方，请查看诊断。");break;
            }
        },args);
    }
    void actionKeepConfig(Object... args){
        reopenConfigNodeId=configNodeId;
        savedConfigScroll=scroll;
        action(args);
    }
    void actionKeepDropdown(String ddCat,int slotIdx,int tierVal,Object... args){
        reopenConfigNodeId=configNodeId;
        savedConfigScroll=scroll;
        reopenDropdownCat=ddCat;
        reopenDropdownSlot=slotIdx;
        reopenDropdownTier=tierVal;
        action(args);
    }
    void actionKeepExpansion(Object... args){
        pendingOpenExpansion=true;
        savedExpansionScroll=scroll;
        action(args);
    }
    void actionKeepBom(Object... args){
        pendingOpenBom=true;
        action(args);
    }
    void query(Consumer<JsonObject> fn,Object... args){
        long token=++revision;pending++;
        Session.query(()->revision==token,v->{pending--;if(revision!=token)return;if(v.has("error"))notice(s(v,"error"));else fn.accept(v);},args);
    }
    void closeDropdown(){activeDropdown=null;dropdownTitle="";dropdownItems.clear();dropdownScroll=0;ddSlotIdx=0;ddAddingGroup=false;}
    void closePanel(){
        cancelSelection();
        if(input!=null)m_7522_(null);
        if(panelMode==PanelMode.SEARCH)searchScroll=scroll;
        altPicker=null;recipePickedInputs.clear();
        detailView=null;title=null;input=null;submit=null;grid.clear();scroll=0;revision++;link=null;drag=null;pan.stopPan();
        panelMode=PanelMode.LIST;searchItems.clear();recipeCards.clear();recipeTabs.clear();recipeIds.clear();inlineCards.clear();recipeSourceBox=null;
        expRows.clear();configNodeId=null;listChartH=0;listChartDraw=null;closeDropdown();
    }
    void fill(int x,int y,int a,int b,int c){g.m_280509_(x,y,a,b,c);}
    void text(String str,int x,int y,int c){g.m_280056_(f_96547_,str,x,y,c,false);}
    int width(String str){return f_96547_.m_92895_(str);}
    String fitted(String str,int max){return f_96547_.m_92834_(str,Math.max(0,max));}
    String cut(String str,int max){return width(str)<=max?str:f_96547_.m_92834_(str,Math.max(0,max-7))+"…";}
    void box(int x,int y,int a,int b,int edge,int bg){fill(x,y,x+a,y+b,edge);fill(x+1,y+1,x+a-1,y+b-1,bg);}
    Hit hit(int x,int y,int a,int b,String hover,Runnable click,Runnable right,String key,String node,boolean out){
        Hit t=new Hit(x,y,a,b,hover,click,right,key,node,out);hits.add(t);return t;
    }
    Hit at(double x,double y){for(int i=hits.size()-1;i>=0;i--){Hit t=hits.get(i);if(t.contains(x,y))return t;}return null;}
    void button(String label,int x,int y,int a,String help,Runnable fn){
        button(label,x,y,a,help,fn,0,0,0);
    }
    void button(String label,int x,int y,int a,String help,Runnable fn,int activeBorder,int activeBg,int activeFg){
        iconButton(null,label,x,y,a,help,fn,activeBorder,activeBg,activeFg);
    }
    void iconButton(String uiIcon,String label,int x,int y,int a,String help,Runnable fn){
        iconButton(uiIcon,label,x,y,a,help,fn,0,0,0);
    }
    void iconButton(String uiIcon,String label,int x,int y,int a,String help,Runnable fn,int activeBorder,int activeBg,int activeFg){
        boolean over=hit(x,y,a,16,help,fn,null,null,null,false).contains(mx,my);
        int edge=over?TEAL:(activeBorder!=0?activeBorder:BORDER);
        int bg=over?0xff1d4854:(activeBg!=0?activeBg:CARD);
        int fg=over?WHITE:(activeFg!=0?activeFg:WHITE);
        int icCol=over?TEAL:(activeFg!=0?activeFg:MUTED);
        box(x,y,a,16,edge,bg);
        fill(x+1,y+1,x+a-1,y+2,over?0xff367584:(activeBorder!=0?UiIcons.mix(bg,activeBorder,0.35f):0xff1e3547));
        boolean hasIcon=uiIcon!=null&&!uiIcon.isEmpty();
        boolean hasText=label!=null&&!label.isEmpty();
        if(hasIcon&&hasText){
            int totalW=11+width(label);
            int sx=x+Math.max(3,(a-totalW)/2);
            UiIcons.draw(g,uiIcon,sx,y+3,9,icCol);
            text(cut(label,Math.max(8,a-(sx-x)-12)),sx+11,y+4,fg);
        }else if(hasIcon){
            UiIcons.draw(g,uiIcon,x+(a-9)/2,y+3,9,over?TEAL:(activeFg!=0?activeFg:WHITE));
        }else if(hasText){
            text(label,x+(a-width(label))/2,y+4,fg);
        }
    }
    void icon(String k,int x,int y){
        if(k==null||k.isEmpty())return;
        if(UiIcons.isUiIcon(k)){UiIcons.draw(g,UiIcons.uiIconName(k),x,y,10,WHITE);return;}
        if(k.startsWith("fluid:")){
            if(JeiLink.drawFluid(g,rid(k),x,y))return;
            fill(x+2,y+1,x+8,y+9,0xff245273);fill(x+3,y+3,x+7,y+8,BLUE);return;}
        if(k.equals("power")){UiIcons.draw(g,"bolt",x,y,10,GOLD);return;}
        String id=k.startsWith("item:")?rid(k):k;
        ItemStack stack=stacks.computeIfAbsent(id,MultiblockThumb::resolveItem);
        if(stack.m_41619_()){fill(x+2,y+2,x+8,y+8,GOLD);return;}
        var pose=g.m_280168_();pose.m_85836_();pose.m_85837_(x,y,0);pose.m_85841_(.65f,.65f,1);
        g.m_280480_(stack,0,0);pose.m_85849_();
    }
    void iconScaled(String k,int x,int y,int size){
        iconColored(k,x,y,size,WHITE);
    }
    void iconColored(String k,int x,int y,int size,int tint){
        if(k==null||k.isEmpty())return;
        if(UiIcons.isUiIcon(k)){
            UiIcons.draw(g,UiIcons.uiIconName(k),x,y,size,tint==0?WHITE:tint);
            return;
        }
        if(k.startsWith("fluid:")){
            if(JeiLink.drawFluid(g,rid(k),x,y,size))return;
            fill(x+1,y+1,x+size-1,y+size-1,0xff245273);fill(x+2,y+2,x+size-2,y+size-2,BLUE);return;
        }
        if(k.equals("power")){
            box(x,y,size,size,GOLD,0xff2e220d);
            UiIcons.draw(g,"bolt",x,y,size,GOLD);return;
        }
        String id=k.startsWith("item:")?rid(k):k;
        ItemStack stack=stacks.computeIfAbsent(id,MultiblockThumb::resolveItem);
        if(stack.m_41619_()){fill(x+2,y+2,x+size-2,y+size-2,GOLD);return;}
        var pose=g.m_280168_();pose.m_85836_();
        float sc=size/16.0f;
        pose.m_85837_(x,y,0);pose.m_85841_(sc,sc,1);
        g.m_280480_(stack,0,0);pose.m_85849_();
    }
    void ghostButton(String uiIcon,String label,int x,int y,int a,int hgt,String help,Runnable fn,int activeBg,int activeFg){
        boolean over=hit(x,y,a,hgt,help,fn,null,null,null,false).contains(mx,my);
        int bg=over?0xff233040:activeBg;
        int fg=over?WHITE:(activeFg!=0?activeFg:MUTED);
        int icCol=over?TEAL:(activeFg!=0?activeFg:MUTED);
        if(bg!=0)fill(x,y,x+a,y+hgt,bg);
        if(activeBg!=0&&!over)fill(x,y+hgt-1,x+a,y+hgt,activeFg);
        boolean hasIcon=uiIcon!=null&&!uiIcon.isEmpty();
        boolean hasText=label!=null&&!label.isEmpty();
        int ty=y+(hgt-8)/2;
        if(hasIcon&&hasText){
            int totalW=11+width(label);
            int sx=x+Math.max(3,(a-totalW)/2);
            UiIcons.draw(g,uiIcon,sx,y+(hgt-9)/2,9,icCol);
            text(cut(label,Math.max(8,a-(sx-x)-12)),sx+11,ty,fg);
        }else if(hasIcon){
            UiIcons.draw(g,uiIcon,x+(a-9)/2,y+(hgt-9)/2,9,over?WHITE:(activeFg!=0?activeFg:MUTED));
        }else if(hasText){
            text(label,x+(a-width(label))/2,ty,fg);
        }
    }
    void chrome(){
        // Single calm 30px top header bar (ISA-101 gray principle: only primary CTA & active states use color)
        fill(0,0,w,TOP,SURFACE);
        fill(0,TOP-1,w,TOP,BORDER);
        // Left: Sidebar toggle + GTL mark + clickable plan selector
        ghostButton("sidebar","",6,6,20,18,showLeft?"收起左侧物流总览":"展开左侧物流总览",()->{showLeft=!showLeft;fit();},showLeft?0xff1a2634:0,showLeft?TEAL:MUTED);
        text("GTL",30,11,TEAL);
        int rightReserve=446;
        int searchW=88;
        int planMaxW=Math.max(44,w-rightReserve-searchW-64);
        String planName=cut(s(plan,"name"),Math.max(20,planMaxW-22));
        int planChipW=Math.min(planMaxW,width(planName)+24);
        ghostButton("folder",planName+" ▾",52,6,planChipW,18,"当前方案: "+s(plan,"name")+"\n点击打开规划库（切换、新建、示例、导入导出）",this::library,0,WHITE);

        // Primary Hero CTA right beside plan selector: unmistakable "+ 搜索配方"
        int searchX=56+planChipW;
        boolean sOver=hit(searchX,6,searchW,18,"搜索物品 / 流体  ·  F",()->search(""),null,null,null,false).contains(mx,my);
        box(searchX,6,searchW,18,sOver?WHITE:TEAL,sOver?0xff1a5e54:0xff11423c);
        UiIcons.draw(g,"search",searchX+5,10,9,WHITE);
        text("搜索配方",searchX+17,11,WHITE);
        text("F",searchX+searchW-10,11,TEAL);

        // Right primary workspace tools (borderless ghost buttons — zero box noise!)
        boolean expPrev=yes(expansion,"isPreview"),expPend=yes(expansion,"pendingBuild");
        boolean capMode=isCapacityMode(solve);
        int warnCnt=arr(solve,"warnings").size();
        ghostButton("bolt","整线优化",w-438,6,62,18,"整线优化  ·  O\n保留满载和物料流量，优先每道工序 1 台，同台数选低耗电配置",
            ()->lineStart(true,false),0xff123332,TEAL);
        ghostButton("rocket",expPrev?"扩产中":"扩产",w-374,6,46,18,
            "已有产线智能扩产  ·  E\n预览缺口、增产排序、加机 vs 升级对比与增量建造清单（预览不改写原方案）",
            this::startOrOpenExpansion,
            expPrev?0xff382414:(expPend?0xff123332:0),expPrev?AMBER:(expPend?TEAL:WHITE));
        ghostButton("gauge","图表",w-326,6,40,18,"产线产量、负载与能耗可视化看板  ·  D\n横向柱状图、工序利用率柱状图与耗电/台数环形图",this::dashboardPanel,
            panelMode==PanelMode.DASHBOARD?0xff133332:0,panelMode==PanelMode.DASHBOARD?TEAL:WHITE);
        ghostButton("bom","清单",w-284,6,40,18,"建造与仓室清单  ·  B",this::bom,0,WHITE);
        ghostButton(capMode?"gauge":"wrench",capMode?"产能":"配平",w-242,6,40,18,
            "当前依据: "+basisShortLabel(solve)+"\n点击切换按已建台数算最大产能、查看瓶颈与设备利用率",
            this::capacityPanel,capMode?0xff362413:0,capMode?AMBER:WHITE);
        ghostButton("config","设置",w-200,6,40,18,"求解约束、视图显示、添加便签/发电节点与界面缩放",this::settingsPanel,0,WHITE);
        fill(w-157,8,w-156,22,BORDER);
        // Compact quiet UI zoom control (no heavy boxes)
        ghostButton("","-",w-154,6,14,18,"缩小规划器界面  ·  Ctrl + -",()->changeUiScale(-1),0,MUTED);
        ghostButton("",uiScaleText(),w-140,6,46,18,"恢复自动缩放  ·  Ctrl + 0\n仅调整规划器，不修改游戏设置",()->changeUiScale(0),0,MUTED);
        ghostButton("","+",w-94,6,14,18,"放大规划器界面  ·  Ctrl + +",()->changeUiScale(1),0,MUTED);
        fill(w-77,8,w-76,22,BORDER);
        ghostButton("nodes","",w-73,6,20,18,"添加便签、发电或物料节点",this::utilities,0,MUTED);
        ghostButton("help","",w-51,6,20,18,"操作说明与快捷键",this::help,0,MUTED);
        ghostButton("","×",w-28,6,22,18,"退出  ·  Esc",this::m_7379_,0,MUTED);

        // Floating Canvas Action Dock (bottom-center of canvas — Figma / Satisfactory Modeler style)
        drawCanvasDock();

        // Minimal Calm Bottom Telemetry Strip
        fill(0,bottom(),w,h,SURFACE);
        fill(0,bottom(),w,bottom()+1,BORDER);
        boolean unsaved=state!=null&&!yes(state,"diskSaved");
        String status=pending>0?"计算与保存中…":state==null?"初始化":unsaved?"未保存 · Ctrl+S":
            expPrev?("扩产预览 · 已建 "+fmt(num(expansion,"totalBuiltKnown"))+" → "+fmt(num(expansion,"totalExpanded"))+" 台"):
            (focusDepth>0?("局部聚焦 "+focusDepth+" 层 ("+localNodes.size()+"/"+boxes.size()+" 节点)"):
            (boxes.size()+" 节点 · "+arr(plan,"edges").size()+" 连线 · 已保存"));
        String hint=System.currentTimeMillis()<until?message:status;
        int statusCol=System.currentTimeMillis()<until?GOLD:unsaved?RED:(expPrev||capMode)?AMBER:MUTED;
        if(title==null&&pending==0&&!unsaved&&(selection.active||selected.size()>1)){
            hint="已选 "+selected.size()+" 张 · "+(selection.framing?"向右完整框选，向左相交选择":drag!=null?"整组移动 · Esc 取消":"拖动卡片整组移动 · Ctrl / Shift 增减");
            statusCol=TEAL;
        }
        int dotCol=pending>0?GOLD:unsaved?RED:warnCnt>0?GOLD:TEAL;
        fill(8,h-11,12,h-7,dotCol);
        // Quiet clickable solver status chips on right of footer
        boolean strict=yes(plan,"strictEdges");
        int maxT=plan.has("maxTier")?(int)num(plan,"maxTier"):14;
        int tCol=UiIcons.tierColor(maxT);
        String tName=tier(maxT);
        int rx=w-6;
        String zoomStr=Math.round(zoom*100)+"%";
        rx-=38;ghostButton("",zoomStr,rx,bottom()+2,38,16,"当前画布缩放 "+zoomStr+"\n点击适应全图 (Home)",()->{resetFocus();fit();},0,MUTED);
        rx-=2;fill(rx,bottom()+4,rx+1,h-4,BORDER);rx-=4;
        rx-=52;ghostButton("",zeroFlowLabels[zeroFlowMode],rx,bottom()+2,52,16,"切换零流量连线显示模式（仅影响显示）",()->zeroFlowMode=(zeroFlowMode+1)%3,0,zeroFlowMode==2?AMBER:MUTED);
        rx-=44;ghostButton(warnCnt>0?"warning":"check","诊断"+warnCnt,rx,bottom()+2,44,16,"求解状态与警告",this::diagnostics,warnCnt>0?0xff362614:0,warnCnt>0?GOLD:MUTED);
        rx-=22;ghostButton("","/"+units[unit],rx,bottom()+2,22,16,"切换速率单位 (s / m / h / t)",()->unit=(unit+1)%4,0,MUTED);
        int tierW=width(tName)+18;
        rx-=tierW;
        boolean tOver=hit(rx,bottom()+2,tierW,16,"选择科技上限（当前："+tName+"）",()->choose("科技上限",arr(state,"tiers"),true,v->action("options",Map.of("maxTier",v))),null,null,null,false).contains(mx,my);
        if(tOver)fill(rx,bottom()+2,rx+tierW,h-1,0xff233040);
        fill(rx+4,bottom()+8,rx+8,bottom()+12,tCol);
        text(tName,rx+11,bottom()+6,tOver?WHITE:MUTED);
        rx-=52;ghostButton("flow",strict?"按连线":"AE共享",rx,bottom()+2,52,16,"切换配平约束（当前："+(strict?"按连线供料":"AE 全局共享")+"）",()->action("options",Map.of("strictEdges",!strict)),strict?0xff12283a:0xff102c2d,strict?BLUE:TEAL);
        text(cut(hint,Math.max(40,rx-24)),18,h-13,statusCol);
    }
    void drawCanvasDock(){
        if(title!=null||state==null)return;
        int canvasL=left(),canvasW=w-canvasL;
        if(canvasW<260)return;
        boolean collapsed=boxes.values().stream().anyMatch(b->yes(b.d,"collapsed"));
        int dockW=302+(focusDepth>0?24:0);
        if(dockW>canvasW-16)dockW=canvasW-16;
        int dx=canvasL+(canvasW-dockW)/2;
        int dy=bottom()-27;
        // Single sleek elevated pill housing all canvas manipulation controls
        box(dx,dy,dockW,21,0xff2b3a4b,0xee131a24);
        int cx=dx+4;
        ghostButton("undo","",cx,dy+2,18,17,"撤销  ·  Ctrl + Z",()->action("undo"),0,MUTED);cx+=19;
        ghostButton("redo","",cx,dy+2,18,17,"重做  ·  Ctrl + Y",()->action("redo"),0,MUTED);cx+=21;
        fill(cx,dy+5,cx+1,dy+16,BORDER);cx+=4;
        ghostButton("wire","连线",cx,dy+2,38,17,"按物料匹配端口自动连线",()->action("autoWireAll"),0,WHITE);cx+=39;
        ghostButton("arrange","整理",cx,dy+2,38,17,"自动排列机器，按端口与物料预留走线通道",this::arrange,0,WHITE);cx+=39;
        ghostButton("fit","全图",cx,dy+2,38,17,"适应画布  ·  Home",()->{resetFocus();fit();},0,WHITE);cx+=39;
        ghostButton("search","定位",cx,dy+2,38,17,"查找节点  ·  Ctrl + F",this::find,0,WHITE);cx+=39;
        ghostButton("collapse","",cx,dy+2,18,17,collapsed?"展开全部机器卡片":"折叠全部机器卡片",()->action("setAllMachinesCollapsed",!collapsed),collapsed?0xff1a2f42:0,collapsed?BLUE:MUTED);cx+=21;
        fill(cx,dy+5,cx+1,dy+16,BORDER);cx+=4;
        ghostButton("bus",busMode?"主干":"逐条",cx,dy+2,38,17,"切换同物料主干与独立连线 · G",this::toggleBus,busMode?0xff133332:0,busMode?TEAL:MUTED);cx+=39;
        ghostButton("focus",focusDepth==0?"聚焦":"焦"+focusDepth,cx,dy+2,38,17,"聚焦已选机器及上、下游 · L 切换一层、两层、全图",()->localFocus((focusDepth+1)%3),focusDepth>0?0xff382914:0,focusDepth>0?GOLD:MUTED);cx+=39;
        if(focusDepth>0&&cx+20<=dx+dockW-2){
            ghostButton("","退",cx,dy+2,20,17,"退出聚焦并恢复视角 · Esc",this::resetFocus,0xff3a1a20,RED);
        }
    }
    void settingsPanel(){
        menu("方案与视图设置");
        boolean strict=yes(plan,"strictEdges");
        int maxT=plan.has("maxTier")?(int)num(plan,"maxTier"):14;
        boolean collapsed=boxes.values().stream().anyMatch(b->yes(b.d,"collapsed"));
        section("配平规则");
        command("ui:flow","供料策略",strict?"按连线供料":"AE 全局共享",strict?BLUE:TEAL,"点击切换按连线供料或 AE 全局共享",()->action("options",Map.of("strictEdges",!strict)));
        command("ui:bolt","科技上限",tier(maxT),UiIcons.tierColor(maxT),"点击选择整线允许的最高电压等级",()->choose("科技上限",arr(state,"tiers"),true,v->action("options",Map.of("maxTier",v))));
        command("ui:clock","速率单位","/"+units[unit]+"  (点击切换)",WHITE,"循环切换 /s /m /h /t",()->{unit=(unit+1)%4;settingsPanel();});
        command("ui:warning","求解诊断",arr(solve,"warnings").size()+" 条警告",arr(solve,"warnings").isEmpty()?TEAL:GOLD,"查看求解状态、缺口与警告",this::diagnostics);
        section("画布显示与节点");
        command("ui:eye","零流量连线",zeroFlowLabels[zeroFlowMode],zeroFlowMode==2?AMBER:WHITE,"切换零流量连线的显示 / 淡化 / 隐藏",()->{zeroFlowMode=(zeroFlowMode+1)%3;settingsPanel();});
        command("ui:collapse","机器卡片",collapsed?"全部展开":"全部折叠",WHITE,"一键切换所有机器卡片的折叠状态",()->action("setAllMachinesCollapsed",!collapsed));
        command("ui:nodes","添加非配方节点","便签 / 发电 / 物料",BLUE,"在画布中添加便签、发电机或独立物料节点",this::utilities);
        command("ui:folder","规划库","切换 / 导入导出",WHITE,"打开规划库管理方案与示例",this::library);
    }
    // Match lpSolver.ts. Roundoff on a satisfied target must not show up as a red shortage.
    static boolean hasDeficit(JsonObject row){
        return num(row,"deficit")>Math.max(1e-8,num(row,"targetRate")*1e-7);
    }
    String basisSubline(){
        JsonObject basis=o(solve,"basis");
        String bk=s(basis,"kind");
        if("capacity".equals(bk)){
            JsonObject cap=o(solve,"capacity");
            if(yes(cap,"unbounded"))return "未设上限 · 点此一键填入";
            JsonArray outs=arr(cap,"primaryOutputs");
            if(!outs.isEmpty()){
                JsonObject first=outs.get(0).getAsJsonObject();
                String k=s(first,"key");
                return name(k)+" "+rate(k,num(first,"ratePerSec"));
            }
            return "无可最大化产物";
        }
        if("target".equals(bk)||"target_and_pinned".equals(bk)){
            JsonArray ts=arr(basis,"targets");
            if(!ts.isEmpty()){
                JsonObject first=ts.get(0).getAsJsonObject();
                String k=s(first,"key");
                String extra=ts.size()>1?" 等"+ts.size()+"项":("target_and_pinned".equals(bk)?" +锁":"");
                return name(k)+" "+rate(k,num(first,"ratePerSec"))+extra;
            }
        }
        if("pinned".equals(bk)){
            JsonArray ps=arr(basis,"pinnedNodeIds");
            if(!ps.isEmpty()){
                String pid=ps.get(0).getAsString();
                Box pb=boxes.get(pid);
                String pn=pb!=null?s(pb.info,"name"):pid;
                String pc=pb!=null?fmt(num(pb.d,"pinnedCount")):"";
                return pn+" 锁×"+pc+"台"+(ps.size()>1?" 等"+ps.size()+"处":"");
            }
        }
        String prev=s(basis,"previewNodeId");
        if(!prev.isEmpty()&&boxes.containsKey(prev))return "末端 "+s(boxes.get(prev).info,"name")+" ≤1台";
        return s(basis,"detail");
    }
    void overview(){
        fill(0,TOP,LEFT,bottom(),SURFACE);fill(LEFT-1,TOP,LEFT,bottom(),BORDER);
        boolean capMode=isCapacityMode(solve);
        JsonObject capObj=o(solve,"capacity");
        int y=TOP+8;

        // 1. Single unified Hero Output & Mode Card (zero duplicate numbers!)
        String heroKey="",heroName="",heroRate="";
        boolean heroDef=false;
        if(capMode){
            JsonArray outs=arr(capObj,"primaryOutputs");
            if(!outs.isEmpty()){
                JsonObject o0=outs.get(0).getAsJsonObject();
                heroKey=s(o0,"key");heroName=name(heroKey);
                heroRate=formatWireLabel(heroKey,num(o0,"ratePerSec"),unit);
                heroDef=hasDeficit(o0);
            }
        }else{
            JsonArray ts=arr(o(solve,"basis"),"targets");
            if(!ts.isEmpty()){
                JsonObject t0=ts.get(0).getAsJsonObject();
                heroKey=s(t0,"key");heroName=name(heroKey);
                heroRate=formatWireLabel(heroKey,num(t0,"ratePerSec"),unit);
            }else if(!arr(solve,"netOutputs").isEmpty()){
                JsonObject o0=arr(solve,"netOutputs").get(0).getAsJsonObject();
                heroKey=s(o0,"key");heroName=name(heroKey);
                heroRate=formatWireLabel(heroKey,num(o0,"netPerSec"),unit);
            }
        }
        int bCol=basisColor(solve);
        double avgU=capMode?num(capObj,"avgUtilization"):-1;
        String modeLine=capMode
            ?("产能模式 · "+fmt(num(capObj,"totalBuiltMachines"))+"台 · 利用 "+formatPercent(avgU))
            :(basisShortLabel(solve)+" · 需 "+fmt(num(solve,"totalMachineCount"))+" 台");
        String bTip="当前模式: "+basisShortLabel(solve)+"\n"+s(o(solve,"basis"),"detail")+"\n点击切换「目标配平 / 按已建算产能」并查看瓶颈与利用率";
        int heroH=46;
        boolean bOver=hit(7,y,LEFT-15,heroH,bTip,this::capacityPanel,null,null,null,false).contains(mx,my);
        box(7,y,LEFT-15,heroH,bOver?TEAL:0xff233040,bOver?0xff1d2a38:CARD);
        fill(8,y+1,10,y+heroH-1,bCol);
        // Primary output icon + rate + quick Dashboard Chart button
        if(!heroKey.isEmpty()){
            fill(14,y+6,38,y+30,0xff10161f);
            iconScaled(heroKey,16,y+8,20);
            text(cut(heroRate,LEFT-84),43,y+7,heroDef?RED:TEAL);
            text(cut(heroName,LEFT-64),43,y+19,WHITE);
        }else{
            text(cut(basisShortLabel(solve),LEFT-48),15,y+7,bCol);
            text(cut(basisSubline(),LEFT-30),15,y+19,MUTED);
        }
        ghostButton("gauge","",LEFT-28,y+4,18,16,"打开产量、负载与能耗可视化图表看板  ·  D",this::dashboardPanel,0,TEAL);
        // Subtle mode switch footer inside hero card
        text(cut(modeLine,LEFT-34),15,y+33,bOver?WHITE:MUTED);
        text("▸",LEFT-16,y+33,bOver?TEAL:MUTED);
        if(capMode&&avgU>=0){
            int uCol=avgU>=0.90?GOLD:TEAL;
            fill(8,y+heroH-3,LEFT-9,y+heroH-1,0xff0b1017);
            int uw=(int)Math.round((LEFT-17)*Math.max(0,Math.min(1,avgU)));
            if(uw>0)fill(8,y+heroH-3,8+uw,y+heroH-1,uCol);
        }
        y+=heroH+5;

        // 2. Conditional Alert Strips (ONLY shown when there is an actual bottleneck or active expansion!)
        if(capMode){
            JsonArray bns=arr(capObj,"bottlenecks");
            boolean unbounded=yes(capObj,"unbounded");
            if(!bns.isEmpty()||unbounded){
                String bnLabel=unbounded?"未填已建台数 · 点此初始化":s(bns.get(0).getAsJsonObject(),"label")+(bns.size()>1?" +"+(bns.size()-1):"");
                Runnable bnClick=this::capacityPanel;
                if(!bns.isEmpty()){
                    JsonObject b0=bns.get(0).getAsJsonObject();
                    if("machine".equals(s(b0,"kind")))bnClick=()->focus(s(b0,"id"));
                }
                boolean bnOver=hit(7,y,LEFT-15,18,"瓶颈工序: "+bnLabel+"\n点击立即定位",bnClick,null,null,null,false).contains(mx,my);
                fill(7,y,LEFT-8,y+18,bnOver?0xff3e1c22:0xff28141a);
                fill(7,y,9,y+18,RED);
                UiIcons.draw(g,"warning",13,y+4,9,RED);
                text(cut("瓶颈: "+bnLabel,LEFT-38),25,y+5,RED);
                y+=22;
            }
        }
        boolean showExp=yes(expansion,"active")&&(yes(expansion,"isPreview")||yes(expansion,"pendingBuild")||num(expansion,"totalAdded")>0);
        if(showExp){
            boolean expPrev=yes(expansion,"isPreview"),met=yes(expansion,"allPostTargetsMet");
            boolean hasUnk=yes(expansion,"hasUnknownBuilt");
            int eCol=expPrev?AMBER:met?TEAL:GOLD;
            String cntTag=hasUnk?("估+"+fmt(num(expansion,"estimatedAddedMin"))+"~"+fmt(num(expansion,"estimatedAddedMax"))+"台"):("+"+fmt(num(expansion,"totalAdded"))+"台");
            boolean eOver=hit(7,y,LEFT-15,20,"点击打开智能扩产工作台",this::startOrOpenExpansion,null,null,null,false).contains(mx,my);
            fill(7,y,LEFT-8,y+20,eOver?0xff342617:0xff221a12);
            fill(7,y,9,y+20,eCol);
            UiIcons.draw(g,"rocket",13,y+5,9,eCol);
            text(cut((expPrev?"扩产预览 ":"待建扩产 ")+cntTag,LEFT-38),25,y+6,eCol);
            text("▸",LEFT-16,y+6,eOver?WHITE:MUTED);
            y+=24;
        }

        // 3. Clean Labeled Power Strip (hides zero Generation / CWU so nothing wastes space!)
        double euCons=num(solve,"totalEUtConsumed"),euGen=num(solve,"totalEUtGenerated"),euPeak=num(solve,"peakEUt"),cwu=num(solve,"totalCwu");
        boolean hasGen=euGen>1e-6,hasCwu=cwu>1e-6;
        int pH=28+(hasGen||hasCwu?13:0);
        String powerTip="运行耗电: "+fmt(euCons)+" EU/t\n满载峰值: "+fmt(euPeak)+" EU/t\n系统发电: "+fmt(euGen)+" EU/t\n算力需求: "+fmt(cwu)+" CWU/t";
        hit(7,y,LEFT-15,pH,powerTip,null,null,null,null,false);
        fill(7,y,LEFT-8,y+pH,0xff10161f);
        UiIcons.draw(g,"bolt",11,y+5,9,GOLD);
        text("耗电",23,y+5,MUTED);
        String consStr=formatEuRate(euCons);
        text(cut(consStr,LEFT-62),LEFT-12-width(cut(consStr,LEFT-62)),y+5,GOLD);
        text("峰值",23,y+16,MUTED);
        String peakStr=formatEuRate(euPeak);
        text(cut(peakStr,LEFT-62),LEFT-12-width(cut(peakStr,LEFT-62)),y+16,MUTED);
        if(hasGen||hasCwu){
            String extraLbl=hasGen?"发电":"算力";
            String extraVal=hasGen?formatEuRate(euGen):(fmt(cwu)+" CWU/t");
            int exCol=hasGen?TEAL:BLUE;
            UiIcons.draw(g,hasGen?"gen":"cpu",11,y+27,9,exCol);
            text(extraLbl,23,y+27,MUTED);
            text(cut(extraVal,LEFT-62),LEFT-12-width(cut(extraVal,LEFT-62)),y+27,exCol);
        }
        if(euPeak>0){
            double ratio=Math.max(0,Math.min(1,euCons/euPeak));
            fill(7,y+pH-2,LEFT-8,y+pH,0xff0a0e14);
            int pw=(int)Math.round((LEFT-15)*ratio);
            if(pw>0)fill(7,y+pH-2,7+pw,y+pH,euGen>=euCons&&euCons>0?TEAL:GOLD);
        }
        y+=pH+8;

        // 4. Spacious Tabbed Logistics List (Net Outputs / Net Inputs / All)
        List<JsonObject> outLines=new ArrayList<>(),inLines=new ArrayList<>(),otherLines=new ArrayList<>();
        Set<String> seenKeys=new HashSet<>();
        for(String key:List.of("netOutputs","netInputs","resources")){
            for(var t:arr(solve,key)){
                JsonObject row=t.getAsJsonObject();
                String rk=s(row,"key");
                if(!seenKeys.add(rk))continue;
                double net=num(row,"netPerSec");
                if(net>1e-7)outLines.add(row);
                else if(net<-1e-7)inLines.add(row);
                else otherLines.add(row);
            }
        }
        List<JsonObject> lines=new ArrayList<>();
        if(overviewFilter==1){lines.addAll(outLines);}
        else if(overviewFilter==2){lines.addAll(inLines);}
        else{lines.addAll(outLines);lines.addAll(inLines);lines.addAll(otherLines);}

        // Clean underline tabs for Outputs / Inputs / All + thin output/input ratio bar
        String[] tabLbls={"全部","产出 "+outLines.size(),"输入 "+inLines.size()};
        int[] tabCols={WHITE,TEAL,GOLD};
        int tx0=7,tabArea=LEFT-15;
        UiCharts.drawStackedBar(g,tx0,y+15,tabArea,2,new double[]{outLines.size(),inLines.size()},new int[]{0xff287564,0xff7a602e});
        for(int fi=0;fi<3;fi++){
            final int fIdx=fi;
            int tw=tabArea/3;
            int fx=tx0+fi*tw;
            boolean act=overviewFilter==fi;
            boolean fOver=hit(fx,y,tw,16,"按类型筛选物流清单 (/"+units[unit]+")",()->{overviewFilter=fIdx;overviewScroll=0;},null,null,null,false).contains(mx,my);
            text(tabLbls[fi],fx+(tw-width(tabLbls[fi]))/2,y+3,act?tabCols[fi]:fOver?WHITE:MUTED);
            if(act)fill(fx+4,y+14,fx+tw-4,y+17,fi==0?BLUE:tabCols[fi]);
        }
        y+=21;

        int rowH=17;
        int cap=Math.max(1,(bottom()-y-4)/rowH);
        overviewScroll=Math.min(Math.max(0,lines.size()-cap),Math.max(0,overviewScroll));
        int listTop=y;
        int maxW=LEFT-(lines.size()>cap?12:8);
        for(int i=overviewScroll;i<Math.min(lines.size(),overviewScroll+cap);i++,y+=rowH){
            var row=lines.get(i);String k=s(row,"key");double net=num(row,"netPerSec");
            if(Math.abs(net)<1e-7)net=0;
            double scaled=k.equals("power")?net:net*multipliers[unit];
            String numStr=Math.abs(scaled)>=10000?compact(scaled):fmt(scaled);
            String value=(scaled>0?"+":"")+numStr+(k.startsWith("fluid:")?"L":"");
            int c=hasDeficit(row)?RED:net>0?TEAL:net<0?GOLD:MUTED;
            boolean pinnedTarget=yes(row,"isPinnedTarget");
            String full=name(k)+"  "+rate(k,net)+(pinnedTarget?"  [已设目标/上限]":"")+"\n生产 "+rate(k,num(row,"producedPerSec"))+"    消耗 "+rate(k,num(row,"consumedPerSec"))+(hasDeficit(row)?"\n缺口 "+rate(k,num(row,"deficit")):"")+"\n点击设定目标 / 供料策略";
            boolean rOver=hit(4,y-1,maxW,16,full,()->resource(k,null,false),()->recipes(k,false,null),k,null,false).contains(mx,my);
            if(rOver)fill(5,y-1,4+maxW,y+15,0xff1e2a38);
            if(net!=0)fill(6,y+3,8,y+11,c);
            iconScaled(k,11,y+1,12);
            String vCut=cut(value,52);
            int vw=width(vCut);
            int nameMax=Math.max(24,maxW-vw-28);
            text(cut((pinnedTarget?"★":"")+name(k),nameMax),26,y+3,pinnedTarget?GOLD:WHITE);
            text(vCut,4+maxW-vw-3,y+3,c);
        }
        if(lines.size()>cap){
            int trackH=cap*rowH;
            int thumb=Math.max(10,trackH*cap/lines.size());
            int sy=listTop+(trackH-thumb)*overviewScroll/Math.max(1,lines.size()-cap);
            fill(LEFT-5,listTop,LEFT-3,listTop+trackH,0xff18222e);
            fill(LEFT-5,sy,LEFT-3,sy+thumb,0xff3a536b);
        }
    }
    void segment(int x,int y,int a,int b,int c,int thickness){
        int half=thickness/2;
        if(x==a||y==b){
            fill(Math.min(x,a)-half,Math.min(y,b)-half,Math.max(x,a)+thickness-half,Math.max(y,b)+thickness-half,c);
            return;
        }
        var pose=g.m_280168_();pose.m_85836_();pose.m_85837_(x+.5,y+.5,0);
        pose.m_252781_(new org.joml.Quaternionf().rotationZ((float)Math.atan2(b-y,a-x)));
        pose.m_85837_(0,-thickness*.5,0);fill(0,0,(int)Math.ceil(Math.hypot(b-y,a-x))+1,thickness,c);pose.m_85849_();
    }
    void curve(float x,float y,float a,float b,int c,boolean cycle,int thickness){
        float[] cp=new float[4];ConnectionRenderer.computeControlPoints(x,y,a,b,1,-1,cp);
        int steps=Math.min(80,Math.max(14,(int)Math.hypot(a-x,b-y)/5));
        int lastx=(int)x,lasty=(int)y;
        for(int i=1;i<=steps;i++){
            float t=i/(float)steps,q=1-t;
            int xx=Math.round(q*q*q*x+3*q*q*t*cp[0]+3*q*t*t*cp[2]+t*t*t*a);
            int yy=Math.round(q*q*q*y+3*q*q*t*y+3*q*t*t*b+t*t*t*b);
            if(!cycle||i%5<4){
                segment(lastx,lasty,xx,yy,c,thickness);
            }
            lastx=xx;lasty=yy;
        }
    }
    void drawArrow(int x,int y,int dxDir,int c){
        int sign=dxDir>=0?1:-1;
        for(int d=0;d<5;d++){
            int h=(d+1)/2;
            fill(x-sign*d,y-h,x-sign*d+1,y+h+1,c);
        }
    }
    void rebuildWires(){
        wires.clear();
        materialNodes.clear();
        for(Box b:boxes.values()){
            for(String side:new String[]{"input","output"}){
                for(var el:arr(b.info,side)){
                    String mk=el.getAsString();
                    materialNodes.computeIfAbsent(mk,ignored->new HashSet<>()).add(b.id);
                }
            }
        }
        JsonObject solvedEdges=o(solve,"edges");
        var links=new ArrayList<MaterialRoutes.Link>();

        for(var entry:arr(plan,"edges")){
            JsonObject e=entry.getAsJsonObject(),d=o(e,"data");
            String src=s(e,"source"),tgt=s(e,"target");
            Box a=boxes.get(src),b=boxes.get(tgt);if(a==null||b==null)continue;
            String id=s(e,"id"),k=s(d,"resourceKind").equals("power")?"power":s(d,"resourceKind")+":"+s(d,"resourceId");
            float x1=a.x+a.width,y1=a.portY(true,k),x2=b.x,y2=b.portY(false,k);
            JsonObject res=o(solvedEdges,id);
            double flow=num(res,"flowPerSec");
            boolean cycle=yes(d,"isCycle"),bottleneck=yes(res,"isBottleneck");
            links.add(new MaterialRoutes.Link(id,k,src,tgt,new MaterialRoutes.Point((int)x1,(int)y1),
                new MaterialRoutes.Point((int)x2,(int)y2),flow,cycle,bottleneck));
        }
        if(focusDepth>0){
            if(!boxes.keySet().containsAll(roots))resetFocus();
            else{
                localNodes=MaterialRoutes.neighborhood(links,roots,focusDepth);
                links.removeIf(e->!shown(e.source())||!shown(e.target()));
            }
        }
        var obstacles=boxes.values().stream().filter(b->shown(b.id)).map(b->
            new WireRouter.Rect(b.x,b.y,b.x+b.width,b.y+b.height)).toList();
        var keys=links.stream().map(e->new RouteKey(e.id(),e.key(),e.source(),e.target(),e.from(),e.to())).toList();
        // Changes to rates, targets and budgets do not invalidate the geometry.
        if(busMode==lastBus&&keys.equals(lastLinks)&&obstacles.equals(lastObstacles)){
            for(var e:links)wires.insertPolyline(e.id(),e.key(),e.source(),e.target(),e.flow(),e.cycle(),
                e.bottleneck(),cachedPaths.get(e.id()));
        }else{
            new MaterialRoutes(obstacles).build(links,busMode,wires);
            cachedPaths.clear();
            for(var e:wires.allWires())cachedPaths.put(e.edge(),e.pts());
            lastLinks=keys;lastBus=busMode;lastObstacles=obstacles;
        }
        // Active flows and bottlenecks take precedence on shared segments.
        wires.allWires().sort(Comparator.comparingInt(w->w.bottleneck()?0:w.flow()>1e-9?1:2));
        sharedEdges.clear();
        segmentIds.clear();
        var ids=new HashMap<String,Map<MaterialRoutes.Segment,Integer>>();
        Map<Integer,String> owners=new HashMap<>();
        int next=0;
        for(var wire:wires.allWires()){
            var table=ids.computeIfAbsent(wire.key(),k->new HashMap<>());
            float[] pts=wire.pts();
            int[] segs=new int[pts.length/2-1];
            for(int i=0;i<segs.length;i++){
                var seg=new MaterialRoutes.Segment(new MaterialRoutes.Point((int)pts[2*i],(int)pts[2*i+1]),
                    new MaterialRoutes.Point((int)pts[2*i+2],(int)pts[2*i+3]));
                if(!table.containsKey(seg))table.put(seg,next++);
                segs[i]=table.get(seg);
                String first=owners.putIfAbsent(segs[i],wire.edge());
                if(first!=null&&!first.equals(wire.edge())){sharedEdges.add(first);sharedEdges.add(wire.edge());}
            }
            segmentIds.put(wire.edge(),segs);
        }
        wiresDirty=false;
        adjacencyDirty=true;
    }
    void refreshAdjacency(){
        upstreamNodes.clear();downstreamNodes.clear();
        if(!selected.isEmpty()){
            for(var w:wires.allWires()){
                if(selected.contains(w.target())&&!selected.contains(w.source()))upstreamNodes.add(w.source());
                if(selected.contains(w.source())&&!selected.contains(w.target()))downstreamNodes.add(w.target());
            }
        }
        adjacencyDirty=false;
    }
    boolean isWireVisible(WireSpatialIndex.IndexedWire w){
        return shown(w.source())&&shown(w.target())&&!(zeroFlowMode==2&&w.flow()<=1e-9);
    }
    String nodeTitle(String id){
        Box b=boxes.get(id);return b==null?id:s(b.info,"name");
    }
    void chooseBranch(){
        menu("选择要断开的分支  /  "+name(hoverWireObj.key()));
        row("取消 · 保留所有连接",this::closePanel);
        var order=new ArrayList<>(boxes.keySet());
        for(var wire:branches){
            String label="#"+(1+order.indexOf(wire.source()))+" "+nodeTitle(wire.source())+
                " → #"+(1+order.indexOf(wire.target()))+" "+nodeTitle(wire.target())+"   "+rate(wire.key(),wire.flow());
            row(label,WHITE,label+"\n"+wire.source()+" → "+wire.target(),()->{
                menu("确认断开这一条连接？");
                row(label,RED,"仅断开此分支，可用 Ctrl + Z 撤销",()->action("deleteEdge",wire.edge()),wire.key());
                row("取消",this::closePanel);
            },wire.key());
        }
        row("取消",this::closePanel);
    }
    String edgeTip(WireSpatialIndex.IndexedWire w){
        StringBuilder sb=new StringBuilder();
        sb.append(name(w.key())).append("  ").append(rate(w.key(),w.flow()));
        if(w.bottleneck())sb.append("  [瓶颈]");
        if(w.cycle())sb.append("  [回流]");
        if(w.flow()<=1e-9)sb.append("  [零流量]");
        sb.append("\n").append(nodeTitle(w.source())).append(" → ").append(nodeTitle(w.target())).append("  ·  右键断开");
        return sb.toString();
    }
    void drawWire(WireSpatialIndex.IndexedWire wire,int c,int thickness,boolean showArrow,int l){
        if(wire.polyline()){
            float[] pts=wire.pts();
            for(int i=0;i+3<pts.length;i+=2){
                if(!Float.isFinite(pts[i]+pts[i+2]))continue;
                if(busMode){
                    int seg=segmentIds.get(wire.edge())[i/2];
                    if(painted.get(seg))continue;
                    painted.set(seg);
                }
                int ax=sx(pts[i]),ay=sy(pts[i+1]),bx=sx(pts[i+2]),by=sy(pts[i+3]);
                if(Math.max(ax,bx)<l-20||Math.min(ax,bx)>w+20||Math.max(ay,by)<TOP-20||Math.min(ay,by)>bottom()+20)continue;
                if(ay==by&&Math.abs(ax-bx)>32&&wire.cycle()){
                    int lo=Math.max(l-12,Math.min(ax,bx)),hi=Math.min(w+12,Math.max(ax,bx));
                    int half=thickness/2;
                    for(int ix=lo;ix<hi;ix+=9)fill(ix,ay-half,Math.min(hi,ix+6),ay+thickness-half,c);
                }else{
                    segment(ax,ay,bx,by,c,thickness);
                }
            }
            if(showArrow&&(!busMode||arrows.add(wire.key()+"|"+wire.target()))){
                int tx=sx(pts[pts.length-2]),ty=sy(pts[pts.length-1]);
                drawArrow(tx-2,ty,1,c);
            }
        }else{
            int x=sx(wire.x1()),y=sy(wire.y1()),u=sx(wire.x2()),v=sy(wire.y2());
            if(Math.max(x,u)<l-80||Math.min(x,u)>w+80||Math.max(y,v)<TOP-40||Math.min(y,v)>bottom()+40)return;
            curve(x,y,u,v,c,wire.cycle(),thickness);
            if(showArrow)drawArrow(u-3,v,1,c);
        }
    }
    void drawWireLabel(WireSpatialIndex.IndexedWire wire,int c,boolean emphasized){
        String t=formatWireLabel(wire.key(),wire.flow(),unit);
        int tw=width(t);
        int mid,ly;
        if(wire.polyline()){
            float[] pts=wire.pts();
            int best=-1,span=0;
            for(int i=0;i+3<pts.length;i+=2){
                if(pts[i+1]!=pts[i+3])continue;
                int length=Math.abs(sx(pts[i])-sx(pts[i+2]));
                if(length>span){best=i;span=length;}
            }
            if(best<0||(!emphasized&&span<tw+14))return;
            mid=(sx(pts[best])+sx(pts[best+2])-tw)/2;
            ly=sy(pts[best+1]);
        }else{
            int x=sx(wire.x1()),y=sy(wire.y1()),u=sx(wire.x2()),v=sy(wire.y2());
            if(!emphasized&&Math.abs(u-x)<56)return;
            mid=(x+u-tw)/2;
            ly=(y+v)/2;
        }
        if(mid+tw<left()||mid>w||ly<TOP||ly>bottom())return;
        if(emphasized){
            box(mid-3,ly-6,tw+6,12,c,0xff071019);
        }else{
            fill(mid-2,ly-6,mid+tw+2,ly+5,BG);
        }
        text(t,mid,ly-4,wire.bottleneck()?RED:c);
    }
    boolean isOverBox(double cx,double cy){
        for(Box b:boxes.values()){
            if(!shown(b.id))continue;
            if(cx>=b.x&&cx<=b.x+b.width&&cy>=b.y&&cy<=b.y+b.height)return true;
        }
        return false;
    }
    void canvas(){
        int l=left();fill(0,0,w,h,BG);
        // Performance-friendly blueprint grid: larger min step cuts ~75% fill calls when zoomed out
        int gap=(int)Math.max(20,32*zoom);
        int ox=(int)Math.floorMod((long)Math.round(px),gap);
        int oy=(int)Math.floorMod((long)Math.round(py),gap);
        int startX=l+(ox-l%gap+gap)%gap;
        int startY=TOP+(oy-TOP%gap+gap)%gap;
        int major=gap*4;
        boolean drawMajor=zoom>=0.65;
        for(int i=startX;i<w;i+=gap){
            boolean mxMaj=drawMajor&&Math.floorMod(i-(int)Math.round(px),major)<gap;
            for(int j=startY;j<bottom();j+=gap){
                if(mxMaj&&Math.floorMod(j-(int)Math.round(py),major)<gap){
                    fill(i-1,j,i+2,j+1,0xff264154);
                    fill(i,j-1,i+1,j+2,0xff264154);
                }else{
                    fill(i,j,i+1,j+1,0xff1b2d3c);
                }
            }
        }
        var pose=g.m_280168_();
        g.m_280588_((int)viewport.toRawX(l),(int)viewport.toRawY(TOP),(int)viewport.toRawX(w),(int)viewport.toRawY(bottom()));
        if(wiresDirty && (drag==null||(selected.size()==1&&wires.allWires().size()<=24)))rebuildWires();
        if(adjacencyDirty)refreshAdjacency();

        boolean hasSelection=!selected.isEmpty();
        final String queryMat=!lastHoverKey.isEmpty()&&!"power".equals(lastHoverKey)?lastHoverKey:"";
        String activeMat=queryMat;

        hoverWire="";hoverWireObj=null;branches=List.of();
        double cmx=toCanvasX(mx),cmy=toCanvasY(my);
        if(title==null&&!selection.active&&link==null&&!pan.isPanning()&&mx>=l&&my>=TOP&&my<bottom()&&!isOverBox(cmx,cmy)){
            double pickRadius=Math.min(24.0,Math.max(4.5/zoom,3.0));
            hoverWireObj=wires.findNearest(
                cmx,cmy,pickRadius,
                this::isWireVisible,
                wire->(hasSelection&&(selected.contains(wire.source())||selected.contains(wire.target())))
                    ||(!queryMat.isEmpty()&&queryMat.equals(wire.key()))
            );
            if(hoverWireObj!=null){
                hoverWire=hoverWireObj.edge();
                tip=edgeTip(hoverWireObj);
                if(busMode){
                    double best=ConnectionRenderer.distanceToPolylineSquared(hoverWireObj.pts(),cmx,cmy,pickRadius);
                    branches=wires.queryCandidates(cmx,cmy,pickRadius).stream()
                        .filter(e->isWireVisible(e)&&e.key().equals(hoverWireObj.key())&&
                            ConnectionRenderer.distanceToPolylineSquared(e.pts(),cmx,cmy,pickRadius)<=best+.001).toList();
                    if(branches.size()>1)tip=name(hoverWireObj.key())+" · "+branches.size()+" 条共享连接\n右键查看并选择要断开的分支";
                }
                if(activeMat.isEmpty()&&!"power".equals(hoverWireObj.key()))activeMat=hoverWireObj.key();
            }
        }
        boolean anyFocus=hasSelection||!activeMat.isEmpty()||hoverWireObj!=null;
        List<WireSpatialIndex.IndexedWire> foreground=new ArrayList<>();
        List<WireSpatialIndex.IndexedWire> labeledBg=new ArrayList<>();

        painted.clear();arrows.clear();
        for(var wire:wires.allWires()){
            if(!isWireVisible(wire))continue;
            if(drag!=null && wiresDirty)continue;
            boolean isHovered=hoverWireObj!=null&&hoverWireObj.edge().equals(wire.edge());
            boolean isSelEdge=hasSelection&&(selected.contains(wire.source())||selected.contains(wire.target()));
            boolean isMatEdge=!activeMat.isEmpty()&&activeMat.equals(wire.key());
            if(isHovered||isSelEdge||isMatEdge){
                foreground.add(wire);
                continue;
            }
            boolean isZero=wire.flow()<=1e-9;
            int baseColor=wire.bottleneck()?RED:color(wire.key());
            int drawColor;
            if(anyFocus)drawColor=blendBg(baseColor,isZero?.13f:.24f);
            else if(isZero&&zeroFlowMode==1)drawColor=blendBg(baseColor,.20f);
            else drawColor=baseColor;
            boolean dense=wires.allWires().size()>60;
            if(dense&&!anyFocus&&!isZero)drawColor=blendBg(baseColor,.55f);
            drawWire(wire,drawColor,1,!anyFocus&&!isZero&&zoom>.58,l);
            if((!busMode||!sharedEdges.contains(wire.edge()))&&!dense&&zoom>.72&&!anyFocus&&(!isZero||zeroFlowMode==0))labeledBg.add(wire);
        }
        for(var wire:labeledBg)drawWireLabel(wire,color(wire.key()),false);

        painted.clear();arrows.clear();
        for(var wire:foreground){
            if(hoverWireObj!=null&&branches.size()<2&&hoverWireObj.edge().equals(wire.edge()))continue;
            boolean isSelEdge=hasSelection&&(selected.contains(wire.source())||selected.contains(wire.target()));
            int c=wire.bottleneck()?RED:color(wire.key());
            int thick=(zoom<.35&&!isSelEdge)?1:2;
            drawWire(wire,c,thick,isSelEdge||zoom>.3,l);
            if(zoom>.45&&(!busMode||!sharedEdges.contains(wire.edge())))drawWireLabel(wire,c,false);
        }
        if(hoverWireObj!=null&&branches.size()<2){
            painted.clear();arrows.clear();
            drawWire(hoverWireObj,color(hoverWireObj.key()),zoom<.35?2:3,true,l);
            painted.clear();
            drawWire(hoverWireObj,WHITE,1,false,l);
            if(zoom>.35&&branches.size()<2)drawWireLabel(hoverWireObj,WHITE,true);
        }

        for(Box b:boxes.values()){
            if(!shown(b.id))continue;
            int x=sx(b.x),y=sy(b.y),a=sx(b.x+b.width)-x,height=sy(b.y+b.height)-y;
            if(x>w||x+a<l||y>bottom()||y+height<TOP)continue;
            pose.m_85836_();pose.m_85837_(x,y,0);pose.m_85841_((float)zoom,(float)zoom,1);
            drawBox(b,x,y,a,height,activeMat,anyFocus);pose.m_85849_();
            if(selected.contains(b.id)){
                int end=x+a+1,base=y+height+1;
                fill(x-1,y-1,end,y+1,TEAL);fill(x-1,base-2,end,base,TEAL);
                fill(x-1,y,x+1,base,TEAL);fill(end-2,y,end,base,TEAL);
            }
        }
        if(link!=null){
            int ax=link.x+link.w,ay=link.y+link.h/2,bend=(ax+mx)/2,c=color(link.key);
            segment(ax,ay,bend,ay,c,2);segment(bend,ay,bend,my,c,2);segment(bend,my,mx,my,c,2);
            drawArrow(mx,my,mx>=bend?1:-1,c);
        }
        if(boxes.isEmpty()){
            int cx=(w+l)/2,cy=(bottom()+TOP)/2;
            if(state==null){
                int cw=260,ch=60,bx=cx-cw/2,by=cy-ch/2;
                box(bx,by,cw,ch,BORDER,SURFACE);
                fill(bx+1,by+1,bx+cw-1,by+3,TEAL);
                String line=pending>0?"正在建立 GTL 配方索引…":"加载失败，请查看底部信息";
                text(line,cx-width(line)/2,by+16,WHITE);
                String sub="首次加载需要一些时间，关闭画布后仍会继续";
                text(sub,cx-width(sub)/2,by+34,MUTED);
            }else{
                int cw=304,ch=108,bx=cx-cw/2,by=cy-ch/2;
                box(bx,by,cw,ch,BORDER,SURFACE);
                fill(bx+1,by+1,bx+cw-1,by+3,TEAL);
                UiIcons.draw(g,"nodes",bx+12,by+12,12,TEAL);
                text("开始规划你的 GTL 产线",bx+28,by+14,WHITE);
                text("按 F 搜索配方，或在 JEI 配方页点击青绿色 + 号加入画布",bx+12,by+30,MUTED);
                int tw=(cw-32)/3,ty=by+48;
                String[][] quick={
                    {"search","搜索配方","按 F 搜索物品"},
                    {"book","载入示例","PTFE / 铂系 / 拉多X"},
                    {"import","导入方案","JSON 或剪贴板"}
                };
                int[] qCols={TEAL,GOLD,BLUE};
                Runnable[] qRuns={()->search(""),this::library,this::files};
                for(int qi=0;qi<3;qi++){
                    int qx=bx+10+qi*(tw+6);
                    boolean qo=hit(qx,ty,tw,46,quick[qi][1]+" · "+quick[qi][2],qRuns[qi],null,null,null,false).contains(mx,my);
                    box(qx,ty,tw,46,qo?qCols[qi]:0xff243e52,qo?UiIcons.mix(CARD,qCols[qi],0.16f):CARD);
                    fill(qx+1,ty+1,qx+tw-1,ty+3,qCols[qi]);
                    UiIcons.draw(g,quick[qi][0],qx+(tw-12)/2,ty+9,12,qCols[qi]);
                    text(quick[qi][1],qx+(tw-width(quick[qi][1]))/2,ty+24,WHITE);
                    text(cut(quick[qi][2],tw-8),qx+(tw-width(cut(quick[qi][2],tw-8)))/2,ty+35,MUTED);
                }
            }
        }
        drawSelection();
        g.m_280618_();
    }
    void poseMini(String id,int height){
        MultiblockThumb.renderThumbnail(g,id,53,Math.max(15,Math.min(height-86,height/2-34)),64);
    }
    void drawBox(Box b,int x,int y,int a,int height,String activeMat,boolean anyFocus){
        JsonObject d=b.d,z=b.z,info=b.info,ph=o(z,"physics");
        boolean machine=s(d,"nodeType").equals("machine"),note=s(d,"nodeType").equals("note");
        boolean capMode=isCapacityMode(solve);
        boolean expCard=machine&&isExpansionCardActive(solve,expansion);
        JsonObject expNode=expCard?o(o(expansion,"nodes"),b.id):new JsonObject();
        if(expCard&&yes(expansion,"isPreview")&&o(expansion,"previewSolvedNodes").has(b.id)){
            z=o(o(expansion,"previewSolvedNodes"),b.id);
            ph=o(z,"physics");
        }
        boolean valid=expCard?yes(expNode,"validPhysics"):yes(ph,"valid");
        JsonObject expUtil=expCard?o(expNode,"activeUtil"):new JsonObject();
        boolean bottleneck=machine&&(expCard?yes(expUtil,"isBottleneck"):yes(z,"isBottleneck"));
        boolean pinned=machine&&hasNum(d,"pinnedCount");
        boolean hasBuilt=machine&&(expCard?yes(expNode,"builtKnown"):hasNum(d,"builtCount"));
        boolean isPreview=machine&&!expCard&&b.id.equals(s(o(solve,"basis"),"previewNodeId"));
        double util=expCard?num(expUtil,"utilization"):num(z,"utilization");
        boolean expAdded=expCard&&(num(expNode,"addedCount")>0||yes(expNode,"upgraded"));
        boolean expUnknown=expCard&&!yes(expNode,"builtKnown");
        int accent=note?switch(s(d,"color")){case "cyan"->BLUE;case "rose"->RED;case "emerald"->TEAL;case "violet"->0xffc3a5ff;default->GOLD;}:
            machine&&!valid?RED:bottleneck?RED:expUnknown?GOLD:expAdded?AMBER:pinned?GOLD:isPreview?BLUE:TEAL;
        boolean isSel=selected.contains(b.id);
        boolean isUp=upstreamNodes.contains(b.id);
        boolean isDown=downstreamNodes.contains(b.id);
        boolean isMatNode=!activeMat.isEmpty()&&materialNodes.getOrDefault(activeMat,Set.of()).contains(b.id);
        int borderColor=isSel?WHITE:bottleneck?RED:expAdded?AMBER:isUp?GOLD:isDown?TEAL:isMatNode?color(activeMat):anyFocus?0xff213646:BORDER;
        box(0,0,b.width,b.height,borderColor,CARD);
        if(isSel||isUp||isDown||bottleneck||expAdded){
            fill(0,0,b.width,2,borderColor);fill(0,b.height-2,b.width,b.height,borderColor);
            fill(0,0,2,b.height,borderColor);fill(b.width-2,0,b.width,b.height,borderColor);
        }
        fill(1,1,b.width-1,18,bottleneck?0xff3c1820:expAdded?0xff332412:0xff214054);fill(1,1,3,18,accent);
        String title=s(info,"name"),badge=machine?expansionBadgeText(d,z,solve,expansion,b.id):"";
        String hatchTip="";
        if(machine&&yes(info,"multi")){
            StringBuilder ht=new StringBuilder();
            List<HatchSlot> eSlots=readHatchSlots(info,"energy"),lSlots=readHatchSlots(info,"laser");
            int mc=(int)num(d,"maintenanceHatchCount"),cc=(int)num(d,"coilCount");
            double mMul=hasNum(info,"maintenanceDurationMultiplier")?num(info,"maintenanceDurationMultiplier"):1.0;
            if(!eSlots.isEmpty()){
                ht.append("\n能源仓: ");
                for(int i=0;i<eSlots.size();i++){if(i>0)ht.append(" + ");ht.append(eSlots.get(i).name).append(" ×").append(eSlots.get(i).count);}
            }
            if(!lSlots.isEmpty()){
                ht.append("\n激光仓: ");
                for(int i=0;i<lSlots.size();i++){if(i>0)ht.append(" + ");ht.append(lSlots.get(i).name).append(" ×").append(lSlots.get(i).count);}
            }
            if(mc>0&&!s(d,"maintenanceHatchId").isEmpty())ht.append("\n维护仓: ").append(s(info,"maintenanceHatchName")).append(" ×").append(mc);
            if(Math.abs(mMul-1.0)>1e-6)ht.append("\n维护处理耗时: ").append(fmtMul(mMul)).append("×（").append(fmtSpeed(mMul)).append("倍速）");
            if(yes(info,"supportsCoil")&&!s(info,"coilName").isEmpty()){
                ht.append("\n线圈: ").append(s(info,"coilName")).append(" ").append((int)num(info,"coilTemp")).append("K");
                if(cc>0)ht.append(" ×").append(cc);
            }
            String dims=MultiblockThumb.sizeSummary(s(d,"machineId"));
            if(!dims.isEmpty())ht.append("\n多方块尺寸: ").append(dims);
            hatchTip=ht.toString();
        }
        String machineTip="";
        if(machine){
            StringBuilder mt=new StringBuilder();
            mt.append("\n").append(s(d,"recipeId"));
            if(expCard){
                mt.append("\n台数变化: ").append(s(expNode,"deltaText"));
                mt.append("\n[").append(s(expUtil,"conditionLabel")).append("] ").append(s(expUtil,"statusText"));
                mt.append("\n限制说明: ").append(s(expUtil,"reason"));
                JsonObject curU=o(expNode,"currentCapUtil");
                if(!"current_cap".equals(s(expUtil,"condition"))){
                    mt.append("\n[现有设备上限工况] ").append(s(curU,"statusText"));
                }
            }else if(capMode&&hasBuilt){
                double builtVal=num(d,"builtCount");
                if(builtVal<=0){
                    mt.append("\n机器台数: 未建（0 台）").append(bottleneck?" [产能瓶颈]":"");
                }else{
                    mt.append("\n机器台数: 已建 ").append(fmt(builtVal)).append(" 台 · 实际运行 ").append(fmt(num(z,"machineCount"))).append(" 台 · 利用率 ").append(formatPercent(util));
                    if(bottleneck)mt.append(" [产能瓶颈]");
                }
            }else if(capMode){
                mt.append("\n机器台数: 未填写已建台数（未知） · 理论运行 ").append(fmt(num(z,"machineCount"))).append(" 台");
            }else{
                mt.append("\n机器台数: 实建 ").append(fmt(num(z,"ceilMachineCount"))).append(" 台（理论 ").append(fmt(num(z,"machineCount"))).append(" 台 · 负载 ").append(formatPercent(util)).append("）");
                if(pinned)mt.append(" [满载锁定]");
                else if(isPreview)mt.append(" [无目标预览]");
            }
            int dispLim=expCard?(int)num(expNode,"parallelLimit"):(int)num(d,"parallelLimit");
            mt.append("\n单机并行: ").append(fmt(num(ph,"totalParallel")));
            if(yes(info,"parallel"))mt.append("（仓上限 ").append(fmt(dispLim)).append("）");
            mt.append(" · ").append(fmt(num(ph,"actualDuration"))).append("t · ").append(fmt(num(ph,"actualEUt"))).append(" EU/t");
            mt.append("\n配平依据: ").append(expCard?s(expansion,"operatingConditionLabel"):basisShortLabel(solve));
            mt.append(hatchTip);
            if(!s(z,"statusMessage").isEmpty()||!s(ph,"error").isEmpty())mt.append("\n").append(s(z,"statusMessage")).append(" ").append(s(ph,"error"));
            machineTip=mt.toString();
        }
        String help=title+(note?"\n"+s(d,"body"):"")+machineTip+"\n右键设置 / 配仓 / 已建台数  ·  拖动卡片\n空白处左键框选 · Ctrl / Shift 多选 · 拖动标题整组移动";
        Hit card=hit(x,y,a,height,help,null,()->configure(b),null,b.id,false);
        if(zoom<.35){
            int dispT=machine?(expCard?(int)num(expNode,"voltageTier"):(int)num(d,"voltageTier")):0;
            int topCol=machine&&!valid||bottleneck?RED:machine?UiIcons.tierColor(dispT):accent;
            fill(3,3,b.width-3,13,topCol);
            if(machine){
                poseMini(s(d,"machineId"),b.height);
                for(boolean out:new boolean[]{true,false}){int yi=20;for(var key:arr(info,out?"output":"input")){
                    int xx=out?145:6;fill(xx,yi,xx+20,yi+6,color(key.getAsString()));yi+=12;
                }}
                // Mini utilization progress bar on overview card
                if(valid&&b.height>=54){
                    int mbY=b.height-30;
                    fill(10,mbY,b.width-10,mbY+5,0xff071018);
                    int mw=(int)Math.round((b.width-20)*Math.max(0,Math.min(1,util)));
                    int mCol=bottleneck?RED:util>=0.90?GOLD:TEAL;
                    if(mw>0)fill(10,mbY,10+mw,mbY+5,mCol);
                }
                double cnt=capMode&&hasBuilt?num(d,"builtCount"):num(z,"ceilMachineCount");
                int bc=!valid||bottleneck?RED:pinned?GOLD:isPreview?BLUE:cnt>0?TEAL:MUTED;
                var p=g.m_280168_();p.m_85836_();
                float s2=1.85f;
                int bw=width(badge);
                p.m_85837_((b.width-bw*s2)*.5,b.height-22,0);p.m_85841_(s2,s2,1);
                box(-3,-2,bw+6,12,bc,0xff091018);
                text(badge,0,0,bc);
                p.m_85849_();
            }return;
        }
        if(machine)icon(s(d,"machineId"),6,4);
        if(note){
            text(cut(title,151),7,5,WHITE);
            String body=s(d,"body");
            for(int i=0;i<3&&!body.isEmpty();i++){
                String line=f_96547_.m_92834_(body,157);text(line,7,23+11*i,accent);body=body.substring(line.length());
            }
            return;
        }
        if(machine){
            double cnt=expCard?num(expNode,"expandedCount"):(capMode&&hasBuilt?num(d,"builtCount"):num(z,"ceilMachineCount"));
            int badgeBorder=!valid||bottleneck?RED:expUnknown?GOLD:expAdded?AMBER:pinned?GOLD:capMode&&hasBuilt?AMBER:isPreview?BLUE:cnt>0?TEAL:BORDER;
            int badgeBg=!valid||bottleneck?0xff4d161d:expUnknown?0xff3d2c10:expAdded?0xff3f2810:pinned?0xff422d10:capMode&&hasBuilt?0xff382210:isPreview?0xff102c44:cnt>0?0xff0d3c3a:0xff14232e;
            int badgeFg=!valid||bottleneck?WHITE:expUnknown?GOLD:expAdded?GOLD:pinned?GOLD:capMode&&hasBuilt?AMBER:isPreview?BLUE:cnt>0?WHITE:MUTED;
            int bw=Math.max(32,width(badge)+8);
            int bx=b.width-bw-2;
            box(bx,2,bw,14,badgeBorder,badgeBg);
            text(badge,bx+4,5,badgeFg);
            text(cut(title,Math.max(30,bx-22)),20,5,WHITE);
            int dispTier=expCard?(int)num(expNode,"voltageTier"):(int)num(d,"voltageTier");
            int tierCol=UiIcons.tierColor(dispTier);
            double dispAmps=expCard?num(expNode,"amps"):num(d,"amps");
            if(yes(d,"collapsed")){
                String utilPart=expCard?(yes(expUtil,"hasPercent")?formatPercent(util):s(expUtil,"statusText"))
                    :capMode?capacityUtilizationText(d,z):("负载 "+formatPercent(util));
                String spec=tier(dispTier)+" "+fmt(dispAmps)+"A · ∥"+fmt(num(ph,"totalParallel"))+" · "+utilPart;
                text(cut(valid?spec:s(ph,"error"),159),6,22,!valid||bottleneck?RED:MUTED);
                return;
            }
            // Expanded machine card: borderless soft dark 34x34 icon inset + 2px GregTech voltage tier underline
            fill(5,20,39,54,0xff10161f);
            MultiblockThumb.renderThumbnail(g,s(d,"machineId"),6,21,32);
            fill(5,52,39,54,tierCol);
            // Row 1: Borderless Voltage Tier tint pill + Amps + clean Parallel text
            String tStr=tier(dispTier);
            int tPillW=width(tStr)+6;
            fill(43,20,43+tPillW,31,UiIcons.tierBg(dispTier));
            text(tStr,46,22,tierCol);
            int ax=43+tPillW+4;
            String ampStr=fmt(dispAmps)+"A";
            text(ampStr,ax,22,yes(expNode,"upgraded")?GOLD:WHITE);
            int pxChip=ax+width(ampStr)+5;
            String parStr="并"+fmt(num(ph,"totalParallel"));
            if(pxChip+16<=167){
                text(cut(parStr,167-pxChip),pxChip,22,MUTED);
            }
            // Row 2: Clean duration + formatted compact EU/t
            if(valid){
                String durStr=fmt(num(ph,"actualDuration"))+"t";
                text(durStr,43,33,MUTED);
                int ex=43+width(durStr)+5;
                if(ex<154){
                    UiIcons.draw(g,"bolt",ex,32,9,GOLD);
                    text(cut(formatEuRate(num(ph,"actualEUt")),Math.max(18,167-ex-10)),ex+10,33,GOLD);
                }
            }else{
                UiIcons.draw(g,"warning",43,32,9,RED);
                text(cut(s(ph,"error"),112),54,33,RED);
            }
            // Row 3: Borderless airy hatch / coil icons
            if(yes(info,"multi")){
                int hx=43;
                List<HatchSlot> eSlots=readHatchSlots(info,"energy"),lSlots=readHatchSlots(info,"laser");
                int ec=(int)num(info,"energyTotalCount"),lc=(int)num(info,"laserTotalCount"),mc=(int)num(d,"maintenanceHatchCount"),cc=(int)num(d,"coilCount");
                double mMul=hasNum(info,"maintenanceDurationMultiplier")?num(info,"maintenanceDurationMultiplier"):1.0;
                boolean anyHatch=false;
                if(!eSlots.isEmpty()){
                    String et="×"+ec+(eSlots.size()>1?"混":"");
                    icon(eSlots.get(0).id,hx,44);
                    text(et,hx+11,45,GOLD);hx+=11+width(et)+5;anyHatch=true;
                }
                if(!lSlots.isEmpty()&&hx<150){
                    String lt="×"+lc+(lSlots.size()>1?"混":"");
                    icon(lSlots.get(0).id,hx,44);
                    text(lt,hx+11,45,BLUE);hx+=11+width(lt)+5;anyHatch=true;
                }
                if(mc>0&&!s(d,"maintenanceHatchId").isEmpty()&&hx<152){
                    String mt2=Math.abs(mMul-1.0)>1e-6?(fmtMul(mMul)+"×"):("×"+mc);
                    icon(s(d,"maintenanceHatchId"),hx,44);
                    text(mt2,hx+11,45,Math.abs(mMul-1.0)>1e-6?GOLD:TEAL);hx+=11+width(mt2)+5;anyHatch=true;
                }else if(Math.abs(mMul-1.0)>1e-6&&hx<152){
                    String mt2=fmtMul(mMul)+"×";
                    text(mt2,hx,45,GOLD);hx+=width(mt2)+5;anyHatch=true;
                }
                if(yes(info,"supportsCoil")&&!s(info,"coilItemId").isEmpty()&&hx<142){
                    String ctag=cc>0?"×"+cc:((int)num(info,"coilTemp")+"K");
                    icon(s(info,"coilItemId"),hx,44);
                    text(cut(ctag,167-hx-11),hx+11,45,AMBER);
                    anyHatch=true;
                }
                if(!anyHatch){
                    String dims=MultiblockThumb.sizeSummary(s(d,"machineId"));
                    text(cut("多方块"+(dims.isEmpty()?"":" "+dims)+" · 右键配仓",124),43,45,MUTED);
                }
            }else{
                text("单方块机器",43,45,MUTED);
            }
            // Borderless sleek load strip with 3px progress bar flush at bottom
            int barX=5,barY=56,barW=b.width-10,barH=12;
            fill(barX,barY,barX+barW,barY+barH,bottleneck?0xff26141a:0xff111822);
            boolean showBarFill=valid&&(!expCard||yes(expUtil,"hasPercent"))&&!(capMode&&!expCard&&(!hasBuilt||num(d,"builtCount")<=0));
            int fillW=showBarFill?(int)Math.round(barW*Math.max(0,Math.min(1,util))):0;
            int barAccent=bottleneck?RED:util>=0.90?GOLD:TEAL;
            fill(barX,barY+barH-2,barX+barW,barY+barH,0xff0a0e14);
            if(fillW>0){
                fill(barX,barY+barH-2,barX+fillW,barY+barH,barAccent);
            }
            String barText;
            int barTextCol=WHITE;
            if(!valid){
                barText="配置无效 · 请右键调整供电/线圈";barTextCol=RED;
            }else if(expCard){
                if(!yes(expUtil,"hasPercent")){
                    barText=s(expUtil,"statusText");
                    barTextCol=bottleneck?RED:GOLD;
                }else{
                    String condTag="current_cap".equals(s(expUtil,"condition"))?"现上限 ":"post_cap".equals(s(expUtil,"condition"))?"扩后 ":"目标 ";
                    double idleM=num(expUtil,"idleMachines");
                    barText=condTag+formatPercent(util)+(bottleneck?" [瓶颈]":(" · 余"+fmt(idleM)+"台"))+" · "+s(expNode,"deltaText");
                    barTextCol=bottleneck?RED:(expAdded?GOLD:WHITE);
                }
            }else if(capMode){
                if(hasBuilt){
                    double built=num(d,"builtCount");
                    if(built<=0){
                        barText=bottleneck?"未建（0 台 · 限制整线产出）":"未建（0 台 · 当前无需运行）";
                        barTextCol=bottleneck?RED:MUTED;
                    }else if(bottleneck){barText="瓶颈 100% · "+fmt(num(z,"machineCount"))+"/"+fmt(built)+"台";barTextCol=RED;}
                    else{barText="利用 "+formatPercent(util)+" · "+fmt(num(z,"machineCount"))+"/"+fmt(built)+"台";barTextCol=util>0?WHITE:MUTED;}
                }else{
                    barText="未填已建台数（未知） · 估算需 "+fmt(num(z,"ceilMachineCount"))+" 台";barTextCol=GOLD;
                }
            }else{
                String tag=pinned?" · 满载锁":isPreview?" · 预览":"";
                barText="理论 "+fmt(num(z,"machineCount"))+"台 · 负载 "+formatPercent(util)+tag;
                barTextCol=pinned?GOLD:isPreview?BLUE:num(z,"ceilMachineCount")>0?WHITE:MUTED;
            }
            text(cut(barText,barW-6),barX+3,barY+1,barTextCol);
        }else{
            text(cut(title,151),7,5,WHITE);
            text(cut(rate(s(d,"resourceKind"),num(d,"ratePerSec")),156),7,22,TEAL);
        }
        if(yes(d,"collapsed"))return;
        int pTop=b.portTop();
        fill(85,pTop,86,b.height-4,0xff203647);
        for(boolean out:new boolean[]{false,true}){
            int row=0;
            for(var item:arr(info,out?"output":"input")){
                String k=item.getAsString();int yy=pTop+14*row++,xx=out?88:4;
                double value=machine?(k.equals("power")?num(z,out?"totalGeneratedEUt":"totalEUt"):num(o(z,out?"outputRates":"inputRates"),k)):num(d,"ratePerSec");
                double displayed=value*(k.equals("power")?1:multipliers[unit]);
                String valueText=fmt(displayed);
                if(width(valueText)>31&&displayed>1)valueText=compact(displayed);
                String label=name(k);
                int col=color(k);
                JsonObject altObj=(machine&&!out)?findAltForKey(b,k):null;
                boolean portHot=!activeMat.isEmpty()&&activeMat.equals(k);
                if(portHot)fill(xx,yy,xx+80,yy+13,0xff21465a);
                else if(row%2==0)fill(xx,yy,xx+80,yy+13,0xff122230);
                // Crisp outer port connector pin
                fill(out?168:0,yy+3,out?171:3,yy+10,altObj!=null?TEAL:col);
                icon(k,xx+1,yy+1);
                String vCut=cut(valueText,31);
                int vw=width(vCut);
                int nameOff=altObj!=null?21:13;
                if(altObj!=null)UiIcons.draw(g,"swap",xx+12,yy+3,7,TEAL);
                int nameRoom=Math.max(14,77-nameOff-vw-2);
                text(cut(label,nameRoom),xx+nameOff,yy+2,WHITE);
                text(vCut,xx+78-vw,yy+2,col);
                String altHint=altObj!=null?("\n⇄ 可替代原料（共 "+arr(altObj,"options").size()+" 种） · 右键替换此槽位原料"):"";
                String detail=label+"  "+rate(k,value)+"\n"+k+altHint+"\n左键展开工艺   右键"+(altObj!=null?"替换原料/设目标":"设定目标")+"   R / U 查 JEI"+(out?"\n拖至同物料输入端口建立连线":"");
                hit(x+(int)(xx*zoom)-3,y+(int)(yy*zoom),Math.max(6,(int)(85*zoom)),Math.max(3,(int)(14*zoom)),detail,
                    ()->{if(k.equals("power"))configure(b);else recipes(k,out,b);},()->resource(k,b,out),k,b.id,out);
            }
        }
    }
    public void m_88315_(GuiGraphics graphics,int mouseX,int mouseY,float frame){
        MultiblockThumb.processPendingBakes();
        g=graphics;hits.clear();tip="";hoverKey="";
        mx=(int)viewport.toVirtualX(mouseX);my=(int)viewport.toVirtualY(mouseY);
        var pose=g.m_280168_();pose.m_85836_();float scale=viewport.getRenderScale();pose.m_85841_(scale,scale,1);
        canvas();hits.removeIf(t->t.node!=null&&(mx<left()||my<TOP||my>=bottom()));
        if(showLeft)overview();
        if(state!=null)chrome();
        else {text("GTL    /    产线规划器",12,12,TEAL);text(cut(message,w-24),12,h-18,GOLD);button("×",w-30,6,22,"返回",this::m_7379_);}
        if(title!=null){hits.clear();tip="";panel(frame);}
        Hit t=at(mx,my);
        if(t!=null){tip=t.tip;hoverKey=t.key==null?"":t.key;hoverWire="";hoverWireObj=null;}
        lastHoverKey=hoverKey;
        boolean delay=title!=null&&(panelMode==PanelMode.LIST||activeDropdown!=null);
        if(!delay||!tip.equals(lastMenuTip)){lastMenuTip=delay?tip:"";menuTipSince=System.nanoTime();}
        if((!delay||System.nanoTime()-menuTipSince>320_000_000L)&&!tip.isEmpty()&&!selection.active&&link==null&&!pan.isPanning()&&(input==null||panelMode==PanelMode.SEARCH||panelMode==PanelMode.LIST||altPicker!=null)){
            List<String> lines=new ArrayList<>();int max=Math.min(340,w-22);
            for(String line:tip.split("\n")){
                while(width(line)>max&&lines.size()<7){String part=f_96547_.m_92834_(line,max);lines.add(part);line=line.substring(part.length());}
                if(!line.isBlank())lines.add(cut(line,max));
            }
            int tw=lines.stream().mapToInt(this::width).max().orElse(0)+12,th=lines.size()*12+7;
            int x=Math.max(2,Math.min(mx+10,w-tw-4)),y=my+th+16<h?my+13:Math.max(2,my-th-5);
            if(detailView!=null&&t!=null&&t.key!=null){
                var other=detailView.panes[mx<detailView.split?1:0];
                int low=other.y()+other.height()-th-5;
                int used=(other.end()-other.first()+other.cols()-1)/other.cols();
                if(tw<=other.width()-10&&low>=other.y()+30+used*(detailView.grid?24:32)){
                    x=other.x()+5;y=low;
                }else if(mx>=detailView.split&&mx>tw+14)x=mx-tw-10;
            }
            pose.m_85836_();pose.m_85837_(0,0,650);box(x,y,tw,th,BORDER,0xff071019);
            for(String line:lines){text(line,x+6,y+5,WHITE);y+=12;}pose.m_85849_();
        }
        pose.m_85849_();g=null;
    }
    void menu(String t){closePanel();title=t;}
    void row(String name,Runnable fn){row(name,WHITE,"",fn,null);}
    void card(MenuGrid.Kind kind,String label,String sub,String tag,int c,String tip,Runnable fn,String icon,String key,double load){
        rows.add(new Row(kind,label,sub,tag,c,tip,fn,icon,key,load));
    }
    static String resolveIconKey(String icon){
        if(icon==null||icon.isEmpty())return null;
        return icon.contains(":")?icon:"minecraft:"+icon;
    }
    void command(String icon,String label,String sub,int c,String tip,Runnable fn){
        card(ACTION,label,sub,"",c,tip,fn,resolveIconKey(icon),null,-1);
    }
    void stat(String icon,String label,String value,int c,double load){
        card(STAT,label,value,"",c,"",null,resolveIconKey(icon),null,load);
    }
    void tile(String key,String label,String sub,int c,String tip,Runnable fn){
        card(TILE,label,sub,"",c,tip,fn,key,key,-1);
    }
    void section(String name){card(SECTION,name,"","",BLUE,"",null,null,null,-1);}
    void note(String icon,String line,int c,String tip,Runnable fn){
        card(NOTE,line,"","",c,tip,fn,resolveIconKey(icon),null,-1);
    }
    void row(String name,int c,String help,Runnable fn,String k){
        String[] parts=name.strip().split("   +",2);
        String icon=k!=null?k:c==RED?"ui:trash":"ui:arrow_right";
        card(WIDE,parts[0],parts.length>1?parts[1]:"","",c,help,fn,icon,k,-1);
    }
    void info(String line){note("ui:info",line,MUTED,"",null);}
    static String stepIconForLabel(String label){
        if(label==null)return "ui:wrench";
        if(label.contains("维护")||label.contains("耗时"))return "ui:clock";
        if(label.contains("供电")||label.contains("电")||label.contains("能"))return "ui:bolt";
        if(label.contains("并行"))return "ui:parallel";
        if(label.contains("超频"))return "ui:rocket";
        if(label.contains("线圈")||label.contains("炉温"))return "ui:coil";
        if(label.contains("产率")||label.contains("产能"))return "ui:gauge";
        if(label.contains("算力"))return "ui:cpu";
        return "ui:wrench";
    }
    int activeListChartH(){
        if(panelMode!=PanelMode.LIST||listChartDraw==null||listChartH<=0)return 0;
        return h<380?Math.min(listChartH,58):listChartH;
    }
    void geometry(){
        boolean wide=panelMode!=PanelMode.LIST;
        int extraChart=activeListChartH();
        modalWidth=wide?568:Math.min(w-28,Math.max(608,Math.min(720,w-88)));
        modalHeight=wide?0:Math.min(h-28,Math.max(92,grid.height()+51+(input!=null?25:0)+(extraChart>0?extraChart+6:0)));
        if(panelMode==PanelMode.SEARCH)modalWidth=Math.min(844,Math.max(568,w-116));
        if(panelMode==PanelMode.EXPANSION)modalWidth=Math.min(760,w-24);
        if(panelMode==PanelMode.DASHBOARD)modalWidth=Math.min(820,w-24);
        if(wide)modalHeight=Math.min(h-38,Math.max(320,Math.min(556,h-104)));
        if(panelMode==PanelMode.EXPANSION)modalHeight=Math.min(516,h-24);
        if(panelMode==PanelMode.DASHBOARD)modalHeight=Math.min(508,h-24);
        if(detailView!=null){
            modalWidth=Math.min(880,w-24);modalHeight=Math.min(552,h-24);
        }
        if(altPicker!=null){
            modalWidth=Math.min(760,Math.max(520,w-48));modalHeight=Math.min(484,Math.max(280,h-48));
        }
        modalX=(w-modalWidth)/2;modalY=(h-modalHeight)/2;
    }
    void panel(float frame){
        geometry();int x=modalX,y=modalY,a=modalWidth,b=modalHeight;
        var pose=g.m_280168_();pose.m_85836_();pose.m_85837_(0,0,200);
        fill(0,0,w,h,0xb805080d);
        box(x,y,a,b,BORDER,SURFACE);
        fill(x+1,y+1,x+a-1,y+24,0xff171f2a);
        fill(x+1,y+24,x+a-1,y+25,BORDER);
        if(altPicker!=null){drawAltPicker(frame,x,y,a,b);pose.m_85849_();return;}
        if(detailView!=null){detailView.draw(this,x,y,a,b);pose.m_85849_();return;}
        if(width(title)>a-50)hit(x+6,y+2,a-36,20,title,null,null,null,null,false);
        text(cut(title,a-50),x+10,y+8,WHITE);ghostButton("","×",x+a-23,y+4,18,16,"关闭",this::closePanel,0,MUTED);
        if(panelMode==PanelMode.SEARCH){drawSearchGrid(frame,x,y,a,b);pose.m_85849_();return;}
        if(panelMode==PanelMode.RECIPES){drawRecipeCards(x,y,a,b);pose.m_85849_();return;}
        if(panelMode==PanelMode.CONFIG){drawConfigCards(x,y,a,b);pose.m_85849_();return;}
        if(panelMode==PanelMode.EXPANSION){drawExpansionPanel(x,y,a,b);pose.m_85849_();return;}
        if(panelMode==PanelMode.DASHBOARD){drawDashboardPanel(x,y,a,b);pose.m_85849_();return;}
        int top=y+29;
        if(input!=null){
            input.m_252865_(x+10);input.m_253211_(y+30);input.m_93674_(a-72);
            input.m_88315_(g,mx,my,frame);
            button("确定",x+a-55,top+1,45,"Enter",()->submit.accept(input.m_94155_()));
            top+=25;
        }
        int ch=activeListChartH();
        if(ch>0&&listChartDraw!=null){
            listChartDraw.accept(new int[]{x+10,top,a-22,ch});
            top+=ch+6;
        }
        grid.draw(this,x+10,top,a-22,y+b-19);
        pose.m_85849_();
    }
    void drawSlot(JsonObject slot,int sx,int sy,boolean isOutput){
        drawSlot(null,null,slot,sx,sy,isOutput);
    }
    void drawSlot(String recipeId,String recipeName,JsonObject slot,int sx,int sy,boolean isOutput){
        int altCount=!isOutput?(int)num(slot,"altCount"):0;
        int slotIdx=slot.has("slotIndex")?(int)num(slot,"slotIndex"):-1;
        AltOption picked=(!isOutput&&altCount>1)?pickedRecipeAlt(recipeId,slotIdx):null;
        String k=picked!=null?("item:"+picked.id):s(slot,"key");
        double amt=num(slot,"amount");
        boolean fluid=yes(slot,"fluid"),cat=yes(slot,"catalyst");
        int ch=(int)num(slot,"chance");
        int border=picked!=null?TEAL:(altCount>1?BLUE:(cat?GOLD:(fluid?0xff2e6b92:BORDER)));
        box(sx,sy,20,20,border,picked!=null?0xff0d292a:0xff0b1723);
        iconScaled(k,sx+2,sy+2,16);
        String badge=formatSlotAmount(amt,fluid);
        var p=g.m_280168_();p.m_85836_();
        float sc=Math.min(.62f,18f/Math.max(1,width(badge)));
        int bw=Math.round(width(badge)*sc);
        p.m_85837_(sx+19-bw,sy+13,240);p.m_85841_(sc,sc,1);
        fill(-1,-1,width(badge)+1,9,0xd0060f18);
        text(badge,0,0,cat?GOLD:fluid?BLUE:WHITE);
        p.m_85849_();
        if(cat||(ch>0&&ch<10000)){
            String pct=cat?"保留":RecipeDetailView.percent(ch);
            float ps=Math.min(.64f,18f/Math.max(1,width(pct)));
            p.m_85836_();p.m_85837_(sx+1,sy+1,240);p.m_85841_(ps,ps,1);
            fill(-1,-1,width(pct)+1,9,0xd0060f18);
            text(pct,0,0,cat?GOLD:AMBER);
            p.m_85849_();
        }else if(altCount>1){
            p.m_85836_();p.m_85837_(0,0,240);
            fill(sx+1,sy+1,sx+10,sy+10,picked!=null?0xe0103a38:0xe0102638);
            UiIcons.draw(g,"swap",sx+2,sy+2,7,picked!=null?TEAL:BLUE);
            p.m_85849_();
        }
        if(detailView==null){
            String slotTip=picked!=null
                ?(picked.name+"  "+RecipeDetailView.amount(slot)+"  [已自选原料]\n"+k+"\n原槽位支持 "+altCount+" 种可替代原料 · 点击重新选择\nR 制造  /  U 用途 · JEI")
                :(RecipeDetailView.slotTip(slot)+(altCount>1?"\n⇄ 可替代原料（共 "+altCount+" 种） · 点击自选原料":""));
            Runnable click=(altCount>1&&recipeId!=null&&slotIdx>=0)
                ?()->openAltPickerForRecipe(recipeId,recipeName,slotIdx,rid(k),null)
                :null;
            hit(sx,sy,20,20,slotTip,click,null,k,null,isOutput);
        }
    }
    static int pageCount(int total,int size){return Math.max(1,(total+size-1)/size);}
    void pageBar(int x,int y,int a,int total,int page,int size,String hint,java.util.function.IntConsumer jump){
        int pages=pageCount(total,size);
        String label="共 "+total+" 项";
        int end=x+a-10;
        if(pages>1){
            String pos=(page+1)+" / "+pages;
            int prev=end-92-width(pos);
            if(page>0)button("上一页",prev,y,40,"上一页 · Page Up",()->jump.accept(page-1));
            text(pos,prev+46,y+4,WHITE);
            if(page+1<pages)button("下一页",end-40,y,40,"下一页 · Page Down",()->jump.accept(page+1));
            end=prev-6;
        }
        text(cut(label+"  ·  "+hint,end-x-10),x+10,y+4,MUTED);
    }
    void drawSearchGrid(float frame,int x,int y,int a,int b){
        int top=y+28;
        if(input!=null){
            input.m_252865_(x+10);input.m_253211_(top);input.m_93674_(a-176);
            input.m_88315_(g,mx,my,frame);
        }
        String[] fl={"全部","物品","流体"};
        int fx=x+a-160;
        for(int i=0;i<3;i++){
            final int fi=i;
            boolean act=searchKindFilter==i;
            button(fl[i],fx+i*36,top,34,"按类别筛选",()->{searchKindFilter=fi;results(filter);},act?TEAL:0,act?0xff164446:0,act?TEAL:0);
        }
        button("确定",x+a-48,top,38,"Enter",()->submit.accept(input!=null?input.m_94155_():""));
        top+=22;
        int pad=8,gap=6;
        int cols=Math.max(2,(a-pad*2+gap)/132);
        int cardW=(a-pad*2-gap*(cols-1)-6)/cols;
        int cardH=44;
        int areaH=y+b-top-23;
        int visRows=Math.max(1,areaH/(cardH+gap));
        int totalRows=(searchItems.size()+cols-1)/cols;
        scroll=Math.max(0,Math.min(scroll,Math.max(0,totalRows-visRows)));
        if(searchItems.isEmpty()){
            String msg=pending>0?"正在搜索…":"没有匹配结果，可尝试 PTFE、H2SO4 或 @gtceu";
            text(msg,x+(a-width(msg))/2,top+40,MUTED);
        }
        for(int r=scroll;r<Math.min(totalRows,scroll+visRows);r++){
            for(int c=0;c<cols;c++){
                int idx=r*cols+c;
                if(idx>=searchItems.size())break;
                JsonObject item=searchItems.get(idx);
                String k=s(item,"key"),iname=s(item,"name"),formula=s(item,"formula");
                int make=(int)num(item,"make"),use=(int)num(item,"use");
                int cx=x+pad+c*(cardW+gap),cy=top+(r-scroll)*(cardH+gap);
                boolean isFluid=k.startsWith("fluid:");
                int hidden=(int)num(item,"hidden");
                String unavailable=hidden>0?"\n当前世界未加载，已隐藏 "+hidden+" 项":"";
                String ctip=iname+(formula.isEmpty()?"":"  ("+formula+")")+"\n"+k+"\n制造配方: "+make+"   用途配方: "+use+unavailable+"\n左键查看配方 · 右键设定目标/供料 · Alt+R/U 查 JEI";
                boolean over=hit(cx,cy,cardW,cardH,ctip,()->{if(make>0)recipes(k,false,null);else if(use>0)recipes(k,true,null);else resource(k,null,false);},()->resource(k,null,false),k,null,false).contains(mx,my);
                box(cx,cy,cardW,cardH,over?TEAL:(isFluid?0xff265474:BORDER),over?0xff1d3d4a:CARD);
                box(cx+5,cy+7,28,28,BORDER,0xff0b1722);
                iconScaled(k,cx+9,cy+11,20);
                int tx=cx+38,tw=cardW-43;
                text(cut(iname,tw),tx,cy+5,color(k));
                text(cut(formula.isEmpty()?rid(k):formula,tw),tx,cy+16,MUTED);
                int pillY=cy+28;
                int pw=Math.min(54,(tw-4)/2);
                if(hidden>0){
                    String label=make+use==0?"当前世界未加载":"隐藏 "+hidden;
                    int lx=tx+(make>0?pw+4:0)+(use>0?pw+4:0);
                    int space=tx+tw-lx;
                    if(space>=width(label))text(label,lx,pillY+2,AMBER);
                    else {
                        fill(cx+24,cy+4,cx+34,cy+15,0xff553810);
                        text("!",cx+28,cy+5,GOLD);
                    }
                }
                if(make>0){
                    boolean mo=hit(tx,pillY,pw,12,"查看 "+iname+" 的 "+make+" 条制造配方",()->recipes(k,false,null),null,k,null,false).contains(mx,my);
                    box(tx,pillY,pw,12,mo?TEAL:0xff245a54,mo?0xff1d5650:0xff102c2d);
                    text(cut("制 "+make,pw-4),tx+3,pillY+2,TEAL);
                }
                if(use>0){
                    int ux=tx+(make>0?pw+4:0);
                    boolean uo=hit(ux,pillY,pw,12,"查看 "+iname+" 的 "+use+" 条用途配方",()->recipes(k,true,null),null,k,null,false).contains(mx,my);
                    box(ux,pillY,pw,12,uo?GOLD:0xff614a22,uo?0xff4d3917:0xff282012);
                    text(cut("用 "+use,pw-4),ux+3,pillY+2,GOLD);
                }
            }
        }
        if(totalRows>visRows){
            int barH=visRows*(cardH+gap);
            int sy=top+barH*scroll/totalRows;
            fill(x+a-6,sy,x+a-4,sy+Math.max(8,barH*visRows/totalRows),TEAL);
        }
        pageBar(x,y+b-20,a,searchTotal,searchPage,SEARCH_SIZE,"左键查配方  ·  右键设目标  ·  Alt+R/U 查 JEI",this::goSearchPage);
    }
    // Keep a fixed number of tabs per strip so every category is reachable at any scale.
    static int tabsPerStrip(int width){return Math.max(1,(width-224)/82);}
    void showRecipeDetail(JsonObject recipe){
        query(v->{
            JsonArray rows=arr(v,"rows");
            if(!rows.isEmpty()){detailView=new RecipeDetailView(rows.get(0).getAsJsonObject());hits.clear();}
        },"recipeDetail",recipeResourceKey,s(recipe,"id"));
    }
    void backToRecipes(){
        detailView=null;hits.clear();geometry();
    }
    void addRecipe(String id){
        Map<String,Object> opts=new HashMap<>();
        if(recipeSourceBox!=null)opts.put("connectTo",Map.of("nodeId",recipeSourceBox.id,"side",recipeUseMode?"output":"input","kind",kind(recipeResourceKey),"resourceId",rid(recipeResourceKey)));
        Map<Integer,AltOption> picked=recipePickedInputs.get(id);
        if(picked!=null&&!picked.isEmpty()){
            Map<String,String> choices=new HashMap<>();
            picked.forEach((slotIdx,opt)->choices.put(Integer.toString(slotIdx),opt.id));
            opts.put("inputChoices",choices);
        }
        if(recipeUseMode&&recipeResourceKey.startsWith("item:")){
            opts.put("preferInputId",rid(recipeResourceKey));
        }
        message="";
        action("add",id,opts);
    }
    void drawRecipeCards(int x,int y,int a,int b){
        int top=y+28;
        // Top JEI-style machine category tabs + quick actions
        int tx=x+8;
        int perStrip=tabsPerStrip(a);
        int strips=pageCount(recipeTabs.size(),perStrip);
        recipeTabPage=Math.min(recipeTabPage,strips-1);
        boolean allAct=activeRecipeType.isEmpty();
        button("全部 "+recipeIds.get("").size(),tx,top,56,"显示全部机器类别的配方",()->chooseRecipeType(""),allAct?TEAL:0,allAct?0xff154143:0,allAct?TEAL:0);
        tx+=60;
        if(strips>1){
            String pos="（"+(recipeTabPage+1)+"/"+strips+"）";
            button("<",tx,top,16,"上一组机器类别"+pos,()->recipeTabPage=(recipeTabPage+strips-1)%strips);
            button(">",x+a-133,top,16,"下一组机器类别"+pos,()->recipeTabPage=(recipeTabPage+1)%strips);
            tx+=19;
        }
        int start=recipeTabPage*perStrip;
        for(int t=start;t<Math.min(recipeTabs.size(),start+perStrip);t++){
            RecipeTab tab=recipeTabs.get(t);
            int tw=Math.min(79,x+a-(strips>1?136:116)-tx);
            String count=" "+tab.count;
            String lbl=cut(tab.name,tw-19-width(count))+count;
            boolean act=tab.typeId.equals(activeRecipeType);
            boolean over=hit(tx,top,tw,16,tab.name+"（"+tab.count+" 条配方）",()->chooseRecipeType(tab.typeId),null,tab.machineId,null,false).contains(mx,my);
            box(tx,top,tw,16,over?TEAL:(act?TEAL:BORDER),over?0xff215051:(act?0xff154143:CARD));
            if(!tab.machineId.isEmpty())iconScaled(tab.machineId,tx+3,top+2,12);
            text(cut(lbl,tw-18),tx+(tab.machineId.isEmpty()?4:17),top+4,act||over?TEAL:WHITE);
            tx+=tw+3;
        }
        button("JEI查看",x+a-112,top,50,"在原生 JEI 合成表中查看此物料",()->{if(!JeiLink.lookup(recipeResourceKey,recipeUseMode))notice("当前无法打开 JEI");},BLUE,0xff132e44,BLUE);
        button("搜物料",x+a-58,top,48,"返回物料搜索卡片",this::resumeSearch);
        top+=21;
        List<JsonObject> shown=recipeCards;
        int cardH=76,gap=6;
        int areaH=y+b-top-23;
        int vis=Math.max(1,areaH/(cardH+gap));
        scroll=Math.max(0,Math.min(scroll,Math.max(0,shown.size()-vis)));
        if(shown.isEmpty()){
            String msg=pending>0?"正在读取配方…":"暂无可用配方，可点右上角「JEI查看」。";
            text(msg,x+(a-width(msg))/2,top+44,MUTED);
        }
        int cardW=a-20;
        for(int i=scroll;i<Math.min(shown.size(),scroll+vis);i++){
            JsonObject r=shown.get(i);
            String rid=s(r,"id"),mtype=s(r,"name"),mid=s(r,"machineId"),tname=s(r,"tierName");
            double eu=num(r,"eu"),ticks=num(r,"t");
            int cy=top+(i-scroll)*(cardH+gap),cx=x+8;
            boolean cardOver=hit(cx,cy,cardW,cardH,mtype+"\n"+rid+"\n点击查看完整配方",()->showRecipeDetail(r),null,null,null,false).contains(mx,my);
            box(cx,cy,cardW,cardH,cardOver?TEAL:BORDER,CARD);
            fill(cx+1,cy+1,cx+cardW-1,cy+18,0xff1a3345);
            int rTier=(int)num(r,"tier");
            int rTierCol=UiIcons.tierColor(rTier);
            fill(cx+1,cy+1,cx+3,cy+18,rTierCol);
            if(!mid.isEmpty())iconScaled(mid,cx+5,cy+3,12);
            text(cut(mtype,108),cx+(mid.isEmpty()?7:20),cy+5,WHITE);
            int mxChip=cx+130;
            int tpW=width(tname)+6;
            box(mxChip,cy+3,tpW,12,rTierCol,UiIcons.tierBg(rTier));
            text(tname,mxChip+3,cy+5,rTierCol);
            mxChip+=tpW+5;
            JsonArray ins=arr(r,"inputs"),outs=arr(r,"outputs");
            int firstAltSlot=-1,firstAltCount=0;
            String firstAltCurId="";
            for(int sIdx=0;sIdx<ins.size();sIdx++){
                JsonObject sl=ins.get(sIdx).getAsJsonObject();
                int ac=(int)num(sl,"altCount");
                if(ac>1&&sl.has("slotIndex")){
                    firstAltSlot=(int)num(sl,"slotIndex");
                    firstAltCount=ac;
                    AltOption pk=pickedRecipeAlt(rid,firstAltSlot);
                    firstAltCurId=pk!=null?pk.id:rid(s(sl,"key"));
                    break;
                }
            }
            boolean hasPickedAlt=recipePickedInputs.containsKey(rid)&&!recipePickedInputs.get(rid).isEmpty();
            // Right header buttons: [选原料] + 选机型 + [+ 加入产线]
            int addW=62,pickW=44,altW=firstAltSlot>=0?46:0;
            int rightBtnsW=addW+pickW+12+(altW>0?altW+4:0);
            String euTxt=eu<0?"发电 "+formatEuRate(-eu):formatEuRate(eu);
            String meta=euTxt+" · "+fmt(ticks)+"t"+(r.has("cir")?" · 电路"+s(r,"cir"):"");
            text(cut(meta,Math.max(20,cardW-rightBtnsW-(mxChip-cx))),mxChip,cy+5,MUTED);
            int addX=cx+cardW-addW-3,pickX=addX-pickW-4;
            if(firstAltSlot>=0){
                final int altSlotFinal=firstAltSlot;
                final String altCurFinal=firstAltCurId;
                int altX=pickX-altW-4;
                String altLbl=hasPickedAlt?"已选原料":"选原料";
                String altTip=hasPickedAlt?"已自选此配方的替代原料，点击重新选择（共 "+firstAltCount+" 种）":"此配方包含多原料槽位（共 "+firstAltCount+" 种可选），点击自主指定原料";
                boolean alo=hit(altX,cy+2,altW,14,altTip,()->openAltPickerForRecipe(rid,mtype,altSlotFinal,altCurFinal,null),null,null,null,false).contains(mx,my);
                box(altX,cy+2,altW,14,alo?WHITE:(hasPickedAlt?TEAL:BLUE),alo?0xff1d505c:(hasPickedAlt?0xff123c3a:0xff122a3e));
                text(altLbl,altX+(altW-width(altLbl))/2,cy+5,alo||hasPickedAlt?TEAL:BLUE);
            }
            boolean po=hit(pickX,cy+2,pickW,14,"手动选择执行此配方的机型",()->machines(rid,recipeSourceBox,recipeResourceKey,recipeUseMode),null,null,null,false).contains(mx,my);
            box(pickX,cy+2,pickW,14,po?GOLD:BORDER,po?0xff3c2e14:0xff132736);
            text("选机型",pickX+(pickW-width("选机型"))/2,cy+5,po?GOLD:MUTED);
            boolean ao=hit(addX,cy+2,addW,14,"用默认机型立即加入产线并自动连接",()->addRecipe(rid),null,null,null,false).contains(mx,my);
            box(addX,cy+2,addW,14,ao?WHITE:TEAL,ao?0xff1d665c:0xff0f423e);
            text("+ 加入产线",addX+(addW-width("+ 加入产线"))/2,cy+5,WHITE);

            // JEI-style Input slots -> Arrow -> Output slots
            int slotY=cy+23;
            int inCols=Math.min(6,Math.max(3,(cardW-195)/22));
            int outCols=Math.min(4,Math.max(2,(cardW-inCols*22-86)/22));
            int inX=cx+8;
            for(int sIdx=0;sIdx<Math.min(ins.size(),inCols*2);sIdx++){
                drawSlot(rid,mtype,ins.get(sIdx).getAsJsonObject(),inX+(sIdx%inCols)*22,slotY+(sIdx/inCols)*22,false);
            }


            // Center arrow block
            int arrowX=inX+inCols*22+10;
            int arrowW=54;
            int arrowMidY=slotY+20;
            fill(arrowX+4,arrowMidY,arrowX+arrowW-8,arrowMidY+1,TEAL);
            drawArrow(arrowX+arrowW-6,arrowMidY,1,TEAL);
            String secStr=fmt(ticks/20.0)+"s";
            text(secStr,arrowX+(arrowW-width(secStr))/2,slotY+6,MUTED);
            text(tname,arrowX+(arrowW-width(tname))/2,slotY+28,GOLD);

            int outX=arrowX+arrowW+10;
            for(int sIdx=0;sIdx<Math.min(outs.size(),outCols*2);sIdx++){
                drawSlot(outs.get(sIdx).getAsJsonObject(),outX+(sIdx%outCols)*22,slotY+(sIdx/outCols)*22,true);
            }
            boolean more=ins.size()>inCols*2||outs.size()>outCols*2;
            int detailX=cx+cardW-109;
            text("输入 "+ins.size()+"  /  输出 "+outs.size(),detailX,slotY+4,more?GOLD:MUTED);
            button(more?"查看全部槽位":"槽位明细",detailX,slotY+22,98,"查看完整配方 "+rid+"\n精确数量、基础概率、催化剂和条件",()->showRecipeDetail(r),
                more?GOLD:BORDER,more?0xff392d18:0xff132736,more?GOLD:BLUE);
        }
        if(shown.size()>vis){
            int barH=vis*(cardH+gap);
            int sy=top+barH*scroll/shown.size();
            fill(x+a-6,sy,x+a-4,sy+Math.max(8,barH*vis/shown.size()),TEAL);
        }
        String category=activeRecipeType.isEmpty()?"全部类别":s(shown.isEmpty()?null:shown.get(0),"name");
        pageBar(x,y+b-20,a,recipeIds.get(activeRecipeType).size(),recipePage,RECIPE_SIZE,
            category+"  ·  悬停槽位按 R/U 查 JEI  ·  Esc 关闭",this::goRecipePage);
    }
    List<ConfigCard> buildConfigCards(Box b){
        List<ConfigCard> cards=new ArrayList<>();
        var d=b.d;var z=b.z;var info=b.info;var ph=o(z,"physics");
        boolean multi=yes(info,"multi"),fixed=yes(info,"fixed");
        // 1. Machine type card
        String dims=MultiblockThumb.sizeSummary(s(d,"machineId"));
        cards.add(new ConfigCard("machine","机型配置",s(d,"machineId"),TEAL,
            s(info,"name"),
            (multi?"多方块"+(dims.isEmpty()?"":" "+dims):"单方块机器"),
            s(info,"recipeTypeName"),
            "更换 ▾","点击展开下拉栏更换执行此配方的机型",()->openMachineDropdown(b)));

        if(multi){
            if(!fixed&&num(info,"energyMax")>0)cards.add(new ConfigCard("optimizer","自动优化机器配置",s(d,"machineId"),TEAL,
                "指定台数 · 保持整线产量","能源仓 + 并行控制仓",
                "当前 "+fmt(num(z,"ceilMachineCount"))+" 台 · "+formatEuRate(num(z,"totalEUt")),"省电 ▸",
                "指定此工序台数，按平均耗电推荐配仓，确认后才应用",()->optimizerPrompt(b,true)));
            // 2. Energy hatch card(s) - 2 independent cards when max == 2, summary + multi-group when max != 2
            addPowerHatchCards(cards,b,"energy","能源仓",GOLD);

            // 3. Laser target hatch card(s)
            addPowerHatchCards(cards,b,"laser","激光靶仓",BLUE);

            // 4. Maintenance hatch + duration multiplier card
            int mc=(int)num(d,"maintenanceHatchCount");
            boolean hasM=mc>0&&!s(d,"maintenanceHatchId").isEmpty();
            double mMul=hasNum(info,"maintenanceDurationMultiplier")?num(info,"maintenanceDurationMultiplier"):1.0;
            boolean customMul=Math.abs(mMul-1.0)>1e-6;
            boolean maintCfg=yes(info,"maintenanceConfigurable");
            if(num(info,"maintenanceMax")>0)cards.add(new ConfigCard("maintenance","维护仓与处理耗时",hasM?s(d,"maintenanceHatchId"):"gtceu:auto_maintenance_hatch",customMul?GOLD:TEAL,
                hasM?s(info,"maintenanceHatchName"):"未配置维护仓（仍可调处理耗时）",
                "处理耗时 "+fmtMul(mMul)+"×（"+fmtSpeed(mMul)+"倍速）",
                !hasM?"点击配置处理耗时或选择维护仓型号":(customMul&&!maintCfg?"非可配置仓 · 已按手动耗时计算":"已配置 ×1 · 计入清单与 AE2 下单"),
                customMul?(fmtMul(mMul)+"× ▾"):(hasM?"×1 ▾":"未配 ▾"),
                "点击展开维护仓型号与处理耗时倍率配置（支持 1× / 0.2× / 0.1× 等预设及自定义输入）",
                ()->openHatchDropdown(b,"maintenance")));
        }

        // 5. Coil card
        if(yes(info,"supportsCoil")){
            int cc=(int)num(d,"coilCount");
            cards.add(new ConfigCard("coil","加热线圈",s(info,"coilItemId"),AMBER,
                s(info,"coilName")+" "+(int)num(info,"coilTemp")+"K",
                cc>0?("单机计入清单 ×"+cc+" 块"):"单机块数未计入清单（仅参与计算）",
                yes(ph,"valid")?("耗时 "+fmt(num(ph,"actualDuration"))+"t · "+formatEuRate(num(ph,"actualEUt"))):s(ph,"error"),
                (int)num(info,"coilTemp")+"K ▾",
                "点击展开 17 种 GTL 线圈下拉对比（炉温、效率%、耗电%与单机块数）",
                ()->openCoilDropdown(b)));
        }

        // 6. Voltage & Power supply card
        if(!fixed){
            boolean synced=yes(info,"energySync")||yes(info,"laserSync");
            cards.add(new ConfigCard("power","电压与供电预算","power",GOLD,
                "电压 "+tier((int)num(d,"voltageTier"))+" · 总电流 "+fmt(num(d,"amps"))+" A",
                "供电预算 "+formatEuRate(num(ph,"supplyEUt")),
                synced?"来源: 已同步仓室（手动改将解除同步）":"来源: 手动设定总电流",
                tier((int)num(d,"voltageTier"))+" ▾",
                "点击展开下拉栏切换电压等级或总输入安培",
                ()->openPowerDropdown(b)));
        }

        // 7. Parallel hatch card
        if(!fixed&&yes(info,"parallel")){
            String phId=s(info,"parallelHatchId");
            String phName=s(info,"parallelHatchName");
            int ac=(int)num(d,"availableCrafts");
            cards.add(new ConfigCard("parallel","并行控制仓",phId.isEmpty()?"gtceu:iv_parallel_hatch":phId,BLUE,
                "单机并行 "+fmt(num(ph,"totalParallel"))+"（上限 "+fmt(num(d,"parallelLimit"))+"）",
                phName.isEmpty()?"未安装并行仓（单路 1）":phName,
                "每批套数限制: "+(ac>0?ac+" 套":"不限"),
                "上限"+fmt(num(d,"parallelLimit"))+" ▾",
                "点击展开下拉栏调整并行仓上限与每批可用配方套数",
                ()->openParallelDropdown(b)));
        }

        // 7a. Space Elevator Host Voltage & Power Module cards
        if(yes(info,"spaceModule")){
            boolean adv=yes(info,"advSpaceModule");
            boolean mk2=adv&&yes(d,"elevatorMk2");
            int host=Math.max(8,Math.min(14,(int)Math.round(hasNum(d,"elevatorTier")?num(d,"elevatorTier"):8)));
            int motor=Math.max(1,Math.min(7,(int)Math.round(hasNum(d,"moduleTier")?num(d,"moduleTier"):1)));
            double durMul=Math.pow(0.8,host-8);
            String durPct=fmt(Math.round(durMul*1000.0)/10.0)+"%";
            String hostIcon=mk2?"gtladditions:space_elevator_mkii":"gtceu:space_elevator";
            cards.add(new ConfigCard("se_host","太空电梯主机电压",hostIcon,UiIcons.tierColor(host),
                (mk2?"太空电梯 MK2 · ":"太空电梯 · ")+tier(host),
                "模块耗时 ×"+durPct+(adv?" · 耗能同减":""),
                adv?"切换主机电压（UV~MAX）及 MK1 / MK2 型号":"主机每高于 UV 1 级，模块基础耗时 ×0.8",
                (mk2?"MK2 ":"")+tier(host)+" ▾","点击选择所连接太空电梯主机的电压等级与型号",()->{
                    activeDropdown="se_host";dropdownTitle="太空电梯主机电压与型号";dropdownItems.clear();dropdownScroll=0;
                    if(adv){
                        dropdownItems.add(new DropdownItem("gtceu:space_elevator",(!mk2?"● ":"")+"连接普通太空电梯 (MK1)","单线程并行上限 = 8^(动力模块等级-1)",!mk2?"当前":"",!mk2?TEAL:WHITE,"切换为连接普通太空电梯 (8^(MK-1))",()->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"elevatorMk2",false);}));
                        dropdownItems.add(new DropdownItem("gtladditions:space_elevator_mkii",(mk2?"● ":"")+"连接太空电梯 MK2","单线程并行上限 = 12^(动力模块等级-1)（进阶模块专属加成）",mk2?"当前":"",mk2?GOLD:WHITE,"切换为连接太空电梯 MK2 (12^(MK-1))",()->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"elevatorMk2",true);}));
                    }
                    for(int t=8;t<=14;t++){
                        final int tv=t;boolean isCur=t==host;
                        double dm=Math.pow(0.8,t-8);
                        String pct=fmt(Math.round(dm*1000.0)/10.0)+"%";
                        String sub="主机等级 "+tier(t)+" · 模块耗时 ×"+pct+(adv?" · 耗能 ×"+pct:"");
                        dropdownItems.add(new DropdownItem(hostIcon,(isCur?"● ":"")+tier(t)+" 级太空电梯主机",sub,isCur?"当前":("×"+pct),isCur?UiIcons.tierColor(t):WHITE,"设置太空电梯主机电压为 "+tier(t),()->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"elevatorTier",tv);}));
                    }
                }));
            int parBase=adv?(mk2?12:8):4;
            long perThread=(long)Math.pow(parBase,motor-1);
            String pmIcon=motor>=2?("gtlcore:power_module_"+motor):"gtceu:space_elevator";
            cards.add(new ConfigCard("se_motor","电梯动力模块等级",pmIcon,BLUE,
                "动力模块 MK"+motor,
                (adv?"单线程并行上限 ":"最大并行上限 ")+fmt(perThread)+"（"+parBase+"^"+(motor-1)+"）",
                adv?"128+额外线程并发 · 受主机动力模块等级决定":"由太空电梯结构内安装的动力模块等级决定",
                "MK"+motor+" ▾","点击选择太空电梯动力模块等级（MK1 ~ MK7）",()->{
                    activeDropdown="se_motor";dropdownTitle="太空电梯动力模块等级 (MK1 ~ MK7)";dropdownItems.clear();dropdownScroll=0;
                    for(int mIdx=1;mIdx<=7;mIdx++){
                        final int mv=mIdx;boolean isCur=mIdx==motor;
                        long pVal=(long)Math.pow(parBase,mIdx-1);
                        String ic=mIdx>=2?("gtlcore:power_module_"+mIdx):"gtceu:space_elevator";
                        dropdownItems.add(new DropdownItem(ic,(isCur?"● ":"")+"动力模块 MK"+mIdx,(adv?"单线程并行 ":"最大并行 ")+parBase+"^"+(mIdx-1)+" = "+fmt(pVal),isCur?"当前":("∥"+fmt(pVal)),isCur?BLUE:WHITE,"设置动力模块等级为 MK"+mIdx,()->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"moduleTier",mv);}));
                    }
                }));
        }

        // 7b. Conversion card selector for Subatomic Transmutation Core & Block Conversion Rooms
        String midCard=s(d,"machineId");
        if("gtladditions:subatomic_transmutatioon_core".equals(midCard)){
            int cid=Math.max(1,Math.min(4,(int)Math.round(hasNum(d,"moduleTier")?num(d,"moduleTier"):1)));
            String[] cNames={"转换卡","高速转换卡","极限转换卡","星阵"};
            String[] cDesc={"并行=(温度/100)^2 · 60t","并行=(温度/100)^3.5 · 40t","并行=(温度/100)^4.2 · 30t","并行=(温度/100)^6.35 · 20t"};
            cards.add(new ConfigCard("conv_card","置换卡片 / 星阵",midCard,TEAL,
                cNames[cid-1],
                cDesc[cid-1],
                "单轮转换 "+fmt(num(ph,"totalParallel"))+" 个 · 固定消耗 UHV",
                cNames[cid-1]+" ▾","选择主机槽位放入的转换卡或星阵",()->{
                    activeDropdown="conv_card";dropdownTitle="置换卡片 / 星阵";dropdownItems.clear();dropdownScroll=0;
                    for(int i=0;i<4;i++){
                        final int val=i+1;boolean isCur=val==cid;
                        dropdownItems.add(new DropdownItem(midCard,(isCur?"● ":"")+cNames[i],cDesc[i],isCur?"当前":"",isCur?TEAL:WHITE,"切换为 "+cNames[i],()->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"moduleTier",val);}));
                    }
                }));
        }else if(("gtceu:block_conversion_room".equals(midCard)||"gtceu:large_block_conversion_room".equals(midCard))&&"gtceu:em_resonance_conversion_field".equals(s(info,"recipeTypeId"))){
            int cid=(hasNum(d,"moduleTier")&&num(d,"moduleTier")>=2)?2:1;
            cards.add(new ConfigCard("conv_card","转换模拟卡",midCard,TEAL,
                cid==2?"高速转换模拟卡":"常规 / 转换模拟卡",
                cid==2?"每次最多转换 15,552 个 · 20t":"每次转换 电压×"+("gtceu:large_block_conversion_room".equals(midCard)?"64":"4")+"-7 个 · 20t",
                "当前每次转换 "+fmt(num(ph,"totalParallel"))+" 个 / 秒",
                (cid==2?"高速卡":"常规卡")+" ▾","切换常规模式或高速转换模拟卡",()->{
                    activeDropdown="conv_card";dropdownTitle="转换模拟卡";dropdownItems.clear();dropdownScroll=0;
                    dropdownItems.add(new DropdownItem(midCard,(cid==1?"● ":"")+"常规 / 转换模拟卡","按电压等级转换方块 · 每秒一次",cid==1?"当前":"",cid==1?TEAL:WHITE,"切换为常规/转换模拟卡",()->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"moduleTier",1);}));
                    dropdownItems.add(new DropdownItem(midCard,(cid==2?"● ":"")+"高速转换模拟卡","单次最高转换 15,552 个总线内方块 · 每秒一次",cid==2?"当前":"",cid==2?TEAL:WHITE,"切换为高速转换模拟卡",()->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"moduleTier",2);}));
                }));
        }

        // 8. Machine count & capacity card (P0 locked + P1 built)
        boolean hasPin=hasNum(d,"pinnedCount"),hasBuilt=hasNum(d,"builtCount");
        cards.add(new ConfigCard("counts","台数、锁定与已建上限",s(d,"machineId"),hasBuilt?AMBER:hasPin?GOLD:TEAL,
            "实建 "+fmt(num(z,"ceilMachineCount"))+" 台 · 理论 "+fmt(num(z,"machineCount"))+" 台 · "+formatPercent(num(z,"utilization")),
            "满载锁定: "+(hasPin?"锁×"+fmt(num(d,"pinnedCount"))+"台":"自动"),
            "已建上限: "+(hasBuilt?"建"+fmt(num(d,"builtCount"))+"台":"未设（不限）"),
            machineBadgeText(d,z,solve,b.id)+" ▾",
            "点击展开下拉栏设置已建台数上限（产能模式）或满载锁定台数",
            ()->openCountsDropdown(b)));

        // 9. Alternative ingredients cards
        for(var alt:arr(info,"alternatives")){
            var aObj=alt.getAsJsonObject();
            String ak=s(aObj,"key"),tagStr=s(aObj,"tag");
            cards.add(new ConfigCard("alt_"+s(aObj,"index"),"可替代原料  ·  槽位 #"+((int)num(aObj,"index")+1),ak,TEAL,
                name(ak),
                "共 "+arr(aObj,"options").size()+" 种可选"+(tagStr.isEmpty()?"":"  ·  #"+tagStr),
                "支持搜索筛选与「方案已有」优先排序",
                "自选 ▾","打开可搜索原料选择器替换此槽位原料",()->openAltPickerForNode(b,aObj,true)));
        }

        // 10. Label & collapse card
        cards.add(new ConfigCard("meta","卡片标签与显示",s(d,"machineId"),MUTED,
            s(d,"customLabel").isEmpty()?"默认名称（"+s(info,"name")+"）":s(d,"customLabel"),
            yes(d,"collapsed")?"当前状态: 已折叠卡片":"当前状态: 已展开卡片",
            "点击修改工序备注标签或切换折叠",
            "设置 ▾","点击展开标签与折叠选项",()->openMetaDropdown(b)));

        return cards;
    }
    void addPowerHatchCards(List<ConfigCard> cards,Box b,String cat,String label,int accent){
        var info=b.info;
        int max=(int)num(info,cat+"Max");
        if(max<=0)return;
        List<HatchSlot> slots=readHatchSlots(info,cat);
        boolean synced=yes(info,cat+"Sync");
        if(max==2){
            List<HatchSlot> two=expandTwoSlots(slots);
            for(int i=0;i<2;i++){
                final int si=i;
                HatchSlot sl=two.get(i);
                boolean has=sl!=null;
                cards.add(new ConfigCard(cat+"_"+i,label+" "+(i+1),has?sl.id:"power",accent,
                    has?sl.name:("未配置 "+label+" "+(i+1)),
                    has?(sl.tierName+" · "+sl.amps+"A"+(synced?" · 同步":" · 仅清单")):"支持与另一仓位混装不同型号/安培",
                    has?("单仓速率 "+formatEuRate(sl.eut)):"点击选择仓位 "+(i+1)+" 型号",
                    has?(sl.tierName+" "+sl.amps+"A ▾"):"空位 ▾",
                    "点击展开选仓面板配置"+label+" "+(i+1)+"（面板内可直接切换仓位 1 / 2 混装）",
                    ()->{ddSyncPower=slots.isEmpty()||synced;openPowerHatchDropdown(b,cat,si,has?sl.tier:-1);}));
            }
            return;
        }
        int totalCnt=(int)num(info,cat+"TotalCount");
        double totalEut=num(info,cat+"TotalEUt");
        boolean has=!slots.isEmpty();
        String line1=!has?("未配置"+label):(slots.size()==1?slots.get(0).name:(slots.get(0).name+" 等 "+slots.size()+" 种"));
        String line2=!has?(max==1?"点击下拉栏选择"+label+"型号":"支持混装多种型号，最多 "+max+" 个")
            :(slots.size()==1?(slots.get(0).tierName+" · "+slots.get(0).amps+"A ×"+totalCnt+(synced?" · 同步":" · 仅清单"))
                :("已混装 "+slots.size()+" 种 · 共 "+totalCnt+"/"+max+" 个"+(synced?" · 同步":" · 仅清单")));
        String line3=has?("总输入速率 "+formatEuRate(totalEut)):"计入建造清单与 AE2 下单";
        cards.add(new ConfigCard(cat,label+" (0~"+max+")",has?slots.get(0).id:"power",accent,
            line1,line2,line3,
            has?("×"+totalCnt+" ▾"):"未配 ▾",
            "点击展开下拉栏配置"+label+(max>2?"（支持多组混装不同型号）":""),
            ()->{ddSyncPower=slots.isEmpty()||synced;ddAddingGroup=false;openPowerHatchDropdown(b,cat,0,has?slots.get(0).tier:-1);}));
    }
    void drawConfigCards(int x,int y,int a,int b){
        Box boxNode=boxes.get(configNodeId);
        if(boxNode==null){closePanel();return;}
        var d=boxNode.d;var z=boxNode.z;var info=boxNode.info;var ph=o(z,"physics");
        boolean multi=yes(info,"multi"),valid=yes(ph,"valid");
        int top=y+28;
        // Top summary banner
        int sumH=40;
        box(x+8,top,a-16,sumH,valid?BORDER:RED,0xff122534);
        box(x+12,top+3,34,34,BORDER,0xff0b1722);
        iconScaled(s(d,"machineId"),x+16,top+7,26);
        text(cut(s(info,"name")+"  ["+machineBadgeText(d,z,solve,boxNode.id)+"]",a-240),x+52,top+5,WHITE);
        String statLine=valid
            ?("理论 "+fmt(num(z,"machineCount"))+"台 · 利用 "+formatPercent(num(z,"utilization"))+" · "+parallelLabel(ph)+" · "+fmt(num(ph,"actualDuration"))+"t · "+formatEuRate(num(ph,"actualEUt")))
            :s(ph,"error");
        text(cut(statLine,a-240),x+52,top+17,valid?MUTED:RED);
        boolean stale=yes(info,"invalidHatches");
        String env=s(info,"environment");
        text(cut(stale?"旧仓室不兼容，已从清单排除。点一键配仓修正":env.isEmpty()?s(d,"recipeId"):env,a-240),
            x+52,top+28,stale?RED:env.isEmpty()?0xff6d8ea3:GOLD);

        // Top-right quick action buttons
        int bx=x+a-12;
        int delW=32;bx-=delW;
        button("删除",bx,top+4,delW,"删除此节点（可 Ctrl+Z 撤销）",()->action("deleteNode",boxNode.id),RED,0xff3e171d,RED);
        int spW=48;bx-=spW+3;
        button("专用参数",bx,top+4,spW,"聚变、算力、星阵、太空电梯、允许基础估算等专用参数",()->special(boxNode));
        int dtW=48;bx-=dtW+3;
        button("计算详情",bx,top+4,dtW,"查看公式步骤、输入输出速率与电路",()->formulaDetail(boxNode),TEAL,0xff103638,TEAL);
        if(multi){
            int afW=56;
            button("一键配仓",x+a-12-afW,top+22,afW,"按当前电压与结构自动补齐仓室与线圈",()->actionKeepConfig("autoFillHatches",boxNode.id,MultiblockThumb.knownCoilCounts()),BLUE,0xff112e44,BLUE);
        }
        if(!valid&&s(ph,"error").contains("基础估算")){
            int estW=70;
            button("允许估算",x+a-12-estW-(multi?60:0),top+22,estW,"开启「允许基础估算」按通用超频估算该专用机",()->{reopenConfigNodeId=boxNode.id;savedConfigScroll=scroll;patch(boxNode,"allowEstimate",true);},GOLD,0xff3d2c12,GOLD);
        }
        top+=sumH+6;

        // 2-column visual attribute cards
        List<ConfigCard> cards=buildConfigCards(boxNode);
        int pad=8,gap=6,cols=2;
        int cardW=(a-pad*2-gap-6)/cols;
        int cardH=54;
        int areaH=y+b-top-18;
        int visRows=Math.max(1,areaH/(cardH+gap));
        int totalRows=(cards.size()+cols-1)/cols;
        scroll=Math.max(0,Math.min(scroll,Math.max(0,totalRows-visRows)));
        for(int r=scroll;r<Math.min(totalRows,scroll+visRows);r++){
            for(int c=0;c<cols;c++){
                int idx=r*cols+c;
                if(idx>=cards.size())break;
                ConfigCard card=cards.get(idx);
                int cx=x+pad+c*(cardW+gap),cy=top+(r-scroll)*(cardH+gap);
                boolean isOpen=card.id.equals(activeDropdown)||(activeDropdown!=null&&card.id.equals(activeDropdown+"_"+ddSlotIdx));
                boolean over=activeDropdown==null&&hit(cx,cy,cardW,cardH,card.tip,card.onClick,null,null,null,false).contains(mx,my);
                int edge=isOpen?TEAL:over?WHITE:BORDER;
                box(cx,cy,cardW,cardH,edge,isOpen?0xff1d3e4e:over?0xff1c3648:CARD);
                fill(cx+1,cy+1,cx+3,cy+cardH-1,card.accent);
                // Top label & dropdown badge
                text(card.label,cx+8,cy+4,card.accent);
                int bw=width(card.badge)+8;
                box(cx+cardW-bw-4,cy+2,bw,12,isOpen?TEAL:BORDER,isOpen?0xff123e40:0xff102230);
                text(card.badge,cx+cardW-bw,cy+4,isOpen?TEAL:WHITE);
                // Left 32x32 block/item icon box
                box(cx+7,cy+17,32,32,BORDER,0xff0b1722);
                iconScaled(card.iconKey,cx+11,cy+21,24);
                // Right 3 attribute lines
                int tx=cx+44,tw=cardW-49;
                text(cut(card.line1,tw),tx,cy+17,WHITE);
                text(cut(card.line2,tw),tx,cy+28,card.accent);
                text(cut(card.line3,tw),tx,cy+39,MUTED);
            }
        }
        if(totalRows>visRows){
            int barH=visRows*(cardH+gap);
            int sy=top+barH*scroll/totalRows;
            fill(x+a-6,sy,x+a-4,sy+Math.max(8,barH*visRows/totalRows),TEAL);
        }
        text("点击属性卡片修改  ·  自动优化需确认后应用  ·  Esc 关闭",x+10,y+b-13,MUTED);

        // Inline Dropdown Overlay when a card is clicked
        if(activeDropdown!=null){
            drawConfigDropdown(boxNode,x,y,a,b);
        }
    }
    void drawConfigDropdown(Box boxNode,int x,int y,int a,int b){
        hits.clear();
        ddW=Math.min(a-28,540);
        int controls=switch(activeDropdown){
            case "energy","laser" -> 44+18*((ddTiers.size()+15)/16);
            case "maintenance" -> 64;
            case "coil" -> 21;
            case "power" -> 52;
            default -> 0;
        };
        ddH=Math.min(Math.min(b-36,304),44+controls+32*Math.max(1,(dropdownItems.size()+1)/2));
        ddX=x+(a-ddW)/2;
        ddY=y+(b-ddH)/2+8;
        var p=g.m_280168_();p.m_85836_();p.m_85837_(0,0,220);
        fill(x+1,y+25,x+a-1,y+b-1,0xa8050b12);
        box(ddX,ddY,ddW,ddH,TEAL,0xff0e1e2c);
        fill(ddX+1,ddY+1,ddX+ddW-1,ddY+22,0xff173446);
        text(cut(dropdownTitle,ddW-44),ddX+8,ddY+7,TEAL);
        button("×",ddX+ddW-22,ddY+3,18,"收起下拉栏 (Esc)",this::closeDropdown);
        int top=ddY+26;

        // Context-specific inline filter / toggle toolbar inside dropdown
        if("energy".equals(activeDropdown)||"laser".equals(activeDropdown)){
            String cat=activeDropdown;
            int max=(int)num(boxNode.info,cat+"Max");
            int recipeTier=(int)num(boxNode.info,"recipeTier");
            boolean isFusion=s(boxNode.d,"machineId").contains("fusion");
            List<HatchSlot> curSlots=readHatchSlots(boxNode.info,cat);
            int totalCnt=curSlots.stream().mapToInt(HatchSlot::count).sum();
            boolean curSync=curSlots.isEmpty()?ddSyncPower:yes(boxNode.info,cat+"Sync");
            ddSyncPower=curSync;
            if(max==2){
                List<HatchSlot> two=expandTwoSlots(curSlots);
                int slotW=(ddW-20)/2;
                for(int i=0;i<2;i++){
                    final int si=i;
                    HatchSlot sl=two.get(i);
                    boolean act=ddSlotIdx==i;
                    String lbl="仓位 "+(i+1)+": "+(sl!=null?(sl.tierName+" "+sl.amps+"A"):"空");
                    button(cut(lbl,slotW-8),ddX+8+i*(slotW+4),top,slotW,
                        sl!=null?(sl.name+" · "+formatEuRate(sl.eut)+"\n点击切换到此仓位更换型号"):"点击切换到仓位 "+(i+1)+" 选择仓室",
                        ()->openPowerHatchDropdown(boxNode,cat,si,sl!=null?sl.tier:ddTier),
                        act?GOLD:0,act?0xff402f12:0,act?GOLD:0);
                }
                top+=20;
                int tx=ddX+8;
                button(ddSyncPower?"✓ 同步供电":"○ 仅清单",tx,top,64,"切换是否把已配仓室同步到电压/安培计算",()->{
                    boolean nextSync=!ddSyncPower;
                    ddSyncPower=nextSync;
                    if(!curSlots.isEmpty())actionKeepDropdown(cat,ddSlotIdx,ddTier,"setHatchSlots",boxNode.id,cat,toSlotPayload(curSlots),nextSync,!nextSync);
                    else openPowerHatchDropdown(boxNode,cat,ddSlotIdx,ddTier);
                },ddSyncPower?TEAL:0,ddSyncPower?0xff123c3e:0,ddSyncPower?TEAL:0);
                tx+=67;
                HatchSlot activeSlot=two.get(Math.min(1,Math.max(0,ddSlotIdx)));
                if(activeSlot!=null){
                    button("同款 ×2",tx,top,48,"把两个仓位都设为当前仓位的同款型号",
                        ()->actionKeepDropdown(cat,ddSlotIdx,activeSlot.tier,"setHatchSlots",boxNode.id,cat,List.of(Map.of("id",activeSlot.id,"count",2)),ddSyncPower),
                        BLUE,0xff122f46,BLUE);
                    tx+=51;
                    button("清此位",tx,top,42,"清空当前选中的仓位",()->{
                        List<HatchSlot> rem=new ArrayList<>(two);
                        rem.set(ddSlotIdx,null);
                        List<Map<String,Object>> payload=toSlotPayload(rem);
                        if(payload.isEmpty()||slotsMeetTier(rem,-1,recipeTier,isFusion)){
                            actionKeepDropdown(cat,ddSlotIdx,ddTier,"setHatchSlots",boxNode.id,cat,payload,ddSyncPower);
                        }else{
                            notice("剩余单仓电压不足以运行此配方，已清空全部仓位");
                            actionKeepDropdown(cat,0,ddTier,"setHatchSlots",boxNode.id,cat,List.of(),false);
                        }
                    },AMBER,0xff3d2a12,AMBER);
                    tx+=45;
                }
                if(!curSlots.isEmpty()){
                    button("清空",ddX+ddW-44,top,36,"移除全部此类别仓室",()->actionKeepDropdown(cat,0,ddTier,"setHatchSlots",boxNode.id,cat,List.of(),false),RED,0xff3d181e,RED);
                }
                top+=20;
            }else if(max>2){
                int gx=ddX+8;
                int limitW=ddX+ddW-8;
                for(int i=0;i<curSlots.size();i++){
                    final int gi=i;
                    HatchSlot sl=curSlots.get(i);
                    boolean act=!ddAddingGroup&&ddSlotIdx==i;
                    String glbl=sl.tierName+" "+sl.amps+"A×"+sl.count;
                    int gw=Math.min(106,width(glbl)+12);
                    if(gx+gw>limitW-56)break;
                    button(cut(glbl,gw-6),gx,top,gw,sl.name+" ×"+sl.count+"\n点击编辑此组型号或数量",
                        ()->{ddAddingGroup=false;openPowerHatchDropdown(boxNode,cat,gi,sl.tier);},
                        act?GOLD:0,act?0xff402f12:0,act?GOLD:0);
                    gx+=gw+3;
                }
                if(totalCnt<max){
                    boolean actAdd=ddAddingGroup||curSlots.isEmpty();
                    button("+ 混装",gx,top,48,"新增一种不同型号的仓室（剩余可用 "+(max-totalCnt)+" 位）",
                        ()->{ddAddingGroup=true;ddEnergyCount=1;openPowerHatchDropdown(boxNode,cat,curSlots.size(),ddTier);},
                        actAdd?TEAL:0,actAdd?0xff123c3e:0,actAdd?TEAL:0);
                }
                top+=20;
                int tx=ddX+8;
                boolean editingGroup=!ddAddingGroup&&ddSlotIdx>=0&&ddSlotIdx<curSlots.size();
                HatchSlot curG=editingGroup?curSlots.get(ddSlotIdx):null;
                int otherCnt=totalCnt-(curG!=null?curG.count:0);
                int maxForThis=Math.max(1,max-otherCnt);
                int shownCnt=curG!=null?curG.count:Math.max(1,Math.min(ddEnergyCount,maxForThis));
                button("−",tx,top,18,"减少当前组数量",()->{
                    if(curG!=null&&curG.count>1){
                        List<HatchSlot> next=new ArrayList<>(curSlots);
                        next.set(ddSlotIdx,new HatchSlot(curG.id,curG.name,curG.tier,curG.tierName,curG.amps,curG.eut,curG.count-1));
                        if(slotsMeetTier(next,-1,recipeTier,isFusion))
                            actionKeepDropdown(cat,ddSlotIdx,curG.tier,"setHatchSlots",boxNode.id,cat,toSlotPayload(next),ddSyncPower);
                        else notice("数量再减少将不满足配方电压要求");
                    }else if(!editingGroup){
                        ddEnergyCount=Math.max(1,ddEnergyCount-1);
                        openPowerHatchDropdown(boxNode,cat,ddSlotIdx,ddTier);
                    }
                });
                text("×"+shownCnt+" (总"+totalCnt+"/"+max+")",tx+21,top+4,GOLD);
                int plusX=tx+24+width("×"+shownCnt+" (总"+totalCnt+"/"+max+")")+3;
                button("+",plusX,top,18,"增加当前组数量",()->{
                    if(curG!=null&&curG.count<maxForThis){
                        List<HatchSlot> next=new ArrayList<>(curSlots);
                        next.set(ddSlotIdx,new HatchSlot(curG.id,curG.name,curG.tier,curG.tierName,curG.amps,curG.eut,curG.count+1));
                        actionKeepDropdown(cat,ddSlotIdx,curG.tier,"setHatchSlots",boxNode.id,cat,toSlotPayload(next),ddSyncPower);
                    }else if(!editingGroup){
                        ddEnergyCount=Math.min(maxForThis,ddEnergyCount+1);
                        openPowerHatchDropdown(boxNode,cat,ddSlotIdx,ddTier);
                    }
                });
                tx=plusX+22;
                button(ddSyncPower?"✓ 同步供电":"○ 仅清单",tx,top,64,"切换是否同步供电计算",()->{
                    boolean nextSync=!ddSyncPower;
                    ddSyncPower=nextSync;
                    if(!curSlots.isEmpty())actionKeepDropdown(cat,ddSlotIdx,ddTier,"setHatchSlots",boxNode.id,cat,toSlotPayload(curSlots),nextSync,!nextSync);
                    else openPowerHatchDropdown(boxNode,cat,ddSlotIdx,ddTier);
                },ddSyncPower?TEAL:0,ddSyncPower?0xff123c3e:0,ddSyncPower?TEAL:0);
                tx+=67;
                if(curG!=null&&tx<ddX+ddW-84){
                    button("删此组",tx,top,42,"删除当前选中的仓室分组",()->{
                        List<HatchSlot> rem=new ArrayList<>(curSlots);
                        rem.remove(ddSlotIdx);
                        if(rem.isEmpty()||slotsMeetTier(rem,-1,recipeTier,isFusion))
                            actionKeepDropdown(cat,Math.max(0,ddSlotIdx-1),ddTier,"setHatchSlots",boxNode.id,cat,toSlotPayload(rem),ddSyncPower);
                        else notice("删除后剩余仓室不满足配方最低电压");
                    },AMBER,0xff3d2a12,AMBER);
                }
                if(!curSlots.isEmpty()){
                    button("清空",ddX+ddW-44,top,36,"清空全部此类别仓室",()->actionKeepDropdown(cat,0,ddTier,"setHatchSlots",boxNode.id,cat,List.of(),false),RED,0xff3d181e,RED);
                }
                top+=20;
            }else{
                int tx=ddX+8;
                button(ddSyncPower?"✓ 同步供电":"○ 仅清单",tx,top,64,"切换是否把所选仓室同步到电压/安培计算",()->{
                    boolean nextSync=!ddSyncPower;
                    ddSyncPower=nextSync;
                    if(!curSlots.isEmpty())actionKeepDropdown(cat,0,ddTier,"setHatchSlots",boxNode.id,cat,toSlotPayload(curSlots),nextSync,!nextSync);
                    else openPowerHatchDropdown(boxNode,cat,0,ddTier);
                },ddSyncPower?TEAL:0,ddSyncPower?0xff123c3e:0,ddSyncPower?TEAL:0);
                if(!curSlots.isEmpty()){
                    button("清除(0)",ddX+ddW-54,top,46,"移除此仓室配置",()->actionKeepDropdown(cat,0,ddTier,"setHatchSlots",boxNode.id,cat,List.of(),false),RED,0xff3d181e,RED);
                }
                top+=21;
            }
            int cols=Math.max(1,(ddW-16)/32);
            int cell=(ddW-16)/cols;
            for(int i=0;i<ddTiers.size();i++){
                int t=ddTiers.get(i);
                boolean act=ddTier==t;
                int tc=UiIcons.tierColor(t);
                button(tier(t),ddX+8+(i%cols)*cell,top+(i/cols)*18,cell-2,
                    "显示 "+tier(t)+" 的所有可用仓室",()->openPowerHatchDropdown(boxNode,cat,ddSlotIdx,t),
                    act?WHITE:UiIcons.mix(BORDER,tc,0.55f),act?UiIcons.mix(0xff0b1520,tc,0.34f):UiIcons.tierBg(t),act?WHITE:tc);
            }
            top+=18*((ddTiers.size()+cols-1)/cols)+2;

        }else if("maintenance".equals(activeDropdown)){
            double mMul=hasNum(boxNode.info,"maintenanceDurationMultiplier")?num(boxNode.info,"maintenanceDurationMultiplier"):1.0;
            boolean customMul=Math.abs(mMul-1.0)>1e-6;
            text("处理耗时: "+fmtMul(mMul)+"×（"+fmtSpeed(mMul)+"倍速）",ddX+8,top+4,customMul?GOLD:TEAL);
            button("自定义耗时…",ddX+ddW-82,top,74,"手动输入任意处理耗时倍率（0.01 ~ 15，例如 0.2=5倍速，0.1=10倍速）",
                ()->{
                    String nid=boxNode.id;int sc=scroll;
                    number("维护仓处理耗时倍率（0.01 ~ 15，0.2=5倍速，0.1=10倍速）",mMul,n->{
                        reopenConfigNodeId=nid;savedConfigScroll=sc;reopenDropdownCat="maintenance";reopenDropdownSlot=0;reopenDropdownTier=-1;
                        action("setMaintenanceDuration",nid,n);
                    });
                },
                GOLD,0xff3d2c12,GOLD);
            top+=20;
            double[] presets={1.0,0.2,0.15,0.1,0.05};
            String[] labels={"1.0× (1倍)","0.2× (5倍)","0.15× 生物","0.1× (10倍)","0.05× (20倍)"};
            String[] tips={
                "默认 1.0× 处理耗时（1倍速）",
                "可配置自动维护仓基础极限 0.2×（5倍速）",
                "插入生物主机解锁 0.15×（约 6.67倍速）",
                "插入寰宇主机解锁 0.1×（10倍速）",
                "插入创造主机解锁 0.05×（20倍速）"
            };
            int pw=(ddW-16-(presets.length-1)*3)/presets.length;
            for(int i=0;i<presets.length;i++){
                double pv=presets[i];
                boolean act=Math.abs(mMul-pv)<1e-6;
                button(labels[i],ddX+8+i*(pw+3),top,pw,tips[i],
                    ()->actionKeepDropdown("maintenance",0,-1,"setMaintenanceDuration",boxNode.id,pv),
                    act?GOLD:0,act?0xff402f12:0,act?GOLD:0);
            }
            top+=21;
            int tx=ddX+8;
            if((int)num(boxNode.d,"maintenanceHatchCount")>0){
                button("清除维护仓 (设为 0)",tx,top,110,"从清单移除维护仓（保留耗时设置）",()->actionKeepDropdown("maintenance",0,-1,"setHatch",boxNode.id,"maintenance",null,0,false),RED,0xff3d181e,RED);
                tx+=114;
            }
            if(customMul){
                button("重置耗时 1.0×",tx,top,76,"恢复默认 1.0× 处理耗时",()->actionKeepDropdown("maintenance",0,-1,"setMaintenanceDuration",boxNode.id,1.0),MUTED,0xff1b2b38,MUTED);
            }
            if((int)num(boxNode.d,"maintenanceHatchCount")>0||customMul)top+=21;
        }else if("coil".equals(activeDropdown)){
            int curIdx=(int)num(boxNode.d,"coilIndex");
            int curCnt=(int)num(boxNode.d,"coilCount");
            int tx=ddX+8;
            button("推荐 ×"+ddCoilRecCount+"块",tx,top,76,"按多方块结构推荐块数计入清单",()->actionKeepConfig("setCoil",boxNode.id,curIdx,ddCoilRecCount),TEAL,0xff123c3e,TEAL);
            tx+=80;
            button("改块数("+curCnt+")",tx,top,72,"自定义单机线圈块数",()->number("单机线圈块数（建议 "+ddCoilRecCount+"，0 不计入）",curCnt>0?curCnt:ddCoilRecCount,n->{reopenConfigNodeId=boxNode.id;action("setCoil",boxNode.id,curIdx,(int)Math.round(n));}));
            tx+=76;
            if(curCnt>0)button("不计清单(0)",tx,top,68,"保留线圈计算效率，但不计入建造清单",()->actionKeepConfig("setCoil",boxNode.id,curIdx,0),MUTED,0xff1b2b38,MUTED);
            top+=21;
        }else if("power".equals(activeDropdown)){
            // Quick voltage tier pills (2 rows of 8) colored with authentic GregTech tier palette
            JsonArray tiers=arr(state,"tiers");
            int curT=(int)num(boxNode.d,"voltageTier");
            int px0=ddX+8;
            for(int i=0;i<tiers.size();i++){
                final int ti=i;
                int rx=px0+(i%8)*54,ry=top+(i/8)*18;
                boolean act=ti==curT;
                int tc=UiIcons.tierColor(ti);
                button(tiers.get(i).getAsString(),rx,ry,51,"切换电压等级为 "+tiers.get(i).getAsString(),()->{reopenConfigNodeId=boxNode.id;savedConfigScroll=scroll;patch(boxNode,"voltageTier",ti);},
                    act?WHITE:UiIcons.mix(BORDER,tc,0.55f),act?UiIcons.mix(0xff0b1520,tc,0.35f):UiIcons.tierBg(ti),act?WHITE:tc);
            }
            top+=40;
            text("选择总输入安培 (A):",ddX+10,top,MUTED);
            top+=12;
        }

        int rowH=32,listH=ddY+ddH-top-16;
        int vis=Math.max(1,listH/rowH),total=(dropdownItems.size()+1)/2;
        dropdownScroll=Math.max(0,Math.min(dropdownScroll,Math.max(0,total-vis)));
        if(dropdownItems.isEmpty())text(pending>0?"正在加载选项…":"当前筛选下没有可选项",ddX+14,top+16,MUTED);
        for(int i=dropdownScroll*2;i<Math.min(dropdownItems.size(),(dropdownScroll+vis)*2);i++){
            DropdownItem it=dropdownItems.get(i);
            int cw=(ddW-18)/2,rx=ddX+7+(i%2)*(cw+3),ry=top+(i/2-dropdownScroll)*rowH;
            boolean icon=it.iconKey!=null&&!it.iconKey.isEmpty();
            String full=it.title+"  "+it.rightTag+"\n"+it.sub;
            String tip=it.tip;
            if(width(it.title)>cw-38-Math.min(74,width(it.rightTag))||width(it.rightTag)>74||width(it.sub)>cw-31)
                tip=full+(it.tip.isEmpty()?"":"\n"+it.tip);
            boolean over=hit(rx,ry,cw,29,tip,it.click,null,it.iconKey,null,false).contains(mx,my);
            box(rx,ry,cw,29,over?TEAL:BORDER,over?0xff1e4352:CARD);
            box(rx+4,ry+5,18,18,0xff1e3547,0xff0a1520);
            iconColored(icon?it.iconKey:"ui:wrench",rx+5,ry+6,16,it.color);
            String tag=cut(it.rightTag,74);
            text(cut(it.title,cw-33-(tag.isEmpty()?0:width(tag)+5)),rx+26,ry+4,it.color);
            if(!tag.isEmpty())text(tag,rx+cw-5-width(tag),ry+4,TEAL);
            text(cut(it.sub,cw-31),rx+26,ry+16,MUTED);
        }
        if(total>vis){
            int barH=vis*rowH,thumb=Math.max(8,barH*vis/total);
            int sy=top+(barH-thumb)*dropdownScroll/(total-vis);
            fill(ddX+ddW-6,sy,ddX+ddW-4,sy+thumb,TEAL);
        }
        text("滚轮翻阅 · 点击应用 · 点击空白或 Esc 收起下拉栏     "+dropdownItems.size()+" 项",ddX+10,ddY+ddH-12,MUTED);
        p.m_85849_();
    }
    void openMachineDropdown(Box b){
        activeDropdown="machine";dropdownTitle="更换机型  /  "+s(b.d,"recipeId");dropdownItems.clear();dropdownScroll=0;
        String curId=s(b.d,"machineId");
        query(v->{
            dropdownItems.clear();
            for(var entry:arr(v,"rows")){
                JsonObject m=entry.getAsJsonObject();
                String id=s(m,"id"),mn=s(m,"name");
                boolean isCur=id.equals(curId);
                String sub=(yes(m,"multi")?"多方块":"单方块")+(s(m,"tierName").isEmpty()?"":" · 最低 "+s(m,"tierName"))+" · "+id;
                dropdownItems.add(new DropdownItem(id,(isCur?"● ":"")+mn,sub,isCur?"当前":"",isCur?TEAL:WHITE,mn+"\n"+id,()->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"machineId",id);}));
            }
        },"machines",s(b.d,"recipeId"));
    }
    void openPowerHatchDropdown(Box b,String cat,int slotIdx,int preferredTier){
        openPowerHatchDropdown(b,cat,slotIdx,preferredTier,cat.equals(activeDropdown));
    }
    void openPowerHatchDropdown(Box b,String cat,int slotIdx,int preferredTier,boolean keepList){
        int prevTier=ddTier;
        activeDropdown=cat;
        ddSlotIdx=Math.max(0,slotIdx);
        int max=(int)num(b.info,cat+"Max");
        int recipeTier=(int)num(b.info,"recipeTier");
        boolean isFusion=s(b.d,"machineId").contains("fusion");
        List<HatchSlot> curSlots=readHatchSlots(b.info,cat);
        List<HatchSlot> two=max==2?expandTwoSlots(curSlots):null;
        String catName="energy".equals(cat)?"能源仓":"激光靶仓";
        String slotTag=max==2?(" · 仓位 "+(ddSlotIdx+1)):(max>2?((ddAddingGroup||ddSlotIdx>=curSlots.size())?" · 新增混装":(" · 组 "+(ddSlotIdx+1))):"");
        dropdownTitle="选择"+catName+slotTag+"  /  "+s(b.info,"name");
        if(!keepList){dropdownItems.clear();dropdownScroll=0;ddTiers.clear();}
        int curTier=(int)num(b.d,"voltageTier");
        HatchSlot activeSlot=max==2?two.get(Math.min(1,ddSlotIdx)):(!ddAddingGroup&&ddSlotIdx<curSlots.size()?curSlots.get(ddSlotIdx):null);
        String curId=activeSlot!=null?activeSlot.id:"";
        boolean otherMeets=max==2?slotsMeetTier(two,ddSlotIdx,recipeTier,isFusion)
            :(max>2?slotsMeetTier(curSlots,ddAddingGroup?-1:ddSlotIdx,recipeTier,isFusion):false);
        ddTier=preferredTier;
        query(v->{
            if(!cat.equals(activeDropdown))return;
            List<Integer> nextTiers=new ArrayList<>();
            var rows=arr(v,"rows");
            for(var entry:rows){
                int t=(int)num(entry.getAsJsonObject(),"tier");
                if(!nextTiers.contains(t))nextTiers.add(t);
            }
            Collections.sort(nextTiers);
            int resolvedTier=ddTier;
            if(!nextTiers.isEmpty()&&!nextTiers.contains(resolvedTier))
                resolvedTier=activeSlot!=null&&nextTiers.contains(activeSlot.tier)?activeSlot.tier:(nextTiers.contains(curTier)?curTier:nextTiers.get(0));
            ddTier=resolvedTier;
            int totalCnt=curSlots.stream().mapToInt(HatchSlot::count).sum();
            int otherCnt=totalCnt-(activeSlot!=null?activeSlot.count:0);
            int maxForThis=Math.max(1,max-otherCnt);
            int qty=max<=2?1:(activeSlot!=null?activeSlot.count:Math.max(1,Math.min(ddEnergyCount,maxForThis)));
            List<DropdownItem> nextItems=new ArrayList<>();
            for(var entry:rows){
                JsonObject h=entry.getAsJsonObject();
                if((int)num(h,"tier")!=resolvedTier)continue;
                String hid=s(h,"id"),hname=s(h,"name");
                int ht=(int)num(h,"tier"),hamps=(int)num(h,"amps");
                double heut=num(h,"eut");
                boolean isCur=hid.equals(curId);
                boolean wireless=yes(h,"wireless");
                boolean needPair=max==2&&!otherMeets&&ht<recipeTier&&two.get(1-ddSlotIdx)==null;
                String sub=(wireless?"[无线] ":"")+s(h,"tierName")+" · "+hamps+"A"
                    +(qty>1?" ×"+qty:"")
                    +(needPair?" · 自动双仓升压":"")
                    +" · "+(ddSyncPower?"同步供电":"仅清单");
                String rightTag=formatEuRate(heut*(needPair?2:qty));
                nextItems.add(new DropdownItem(hid,(isCur?"● ":"")+hname,sub,rightTag,isCur?TEAL:WHITE,hname+"\n"+sub+"\n"+hid,()->{
                    if(max==2){
                        List<HatchSlot> next=new ArrayList<>(two);
                        HatchSlot picked=new HatchSlot(hid,hname,ht,s(h,"tierName"),hamps,heut,1);
                        next.set(ddSlotIdx,picked);
                        if(!slotsMeetTier(next,-1,recipeTier,isFusion)&&next.get(1-ddSlotIdx)==null&&ht+1>=recipeTier&&!isFusion){
                            next.set(1-ddSlotIdx,picked);
                            notice("此档须双仓升压，已同步填入双仓，可切仓位 2 更换同档/高档仓室");
                        }
                        actionKeepDropdown(cat,ddSlotIdx,ht,"setHatchSlots",b.id,cat,toSlotPayload(next),ddSyncPower);
                    }else if(max==1){
                        actionKeepDropdown(cat,0,ht,"setHatchSlots",b.id,cat,List.of(Map.of("id",hid,"count",1)),ddSyncPower);
                    }else{
                        List<HatchSlot> next=new ArrayList<>(curSlots);
                        int useQty=qty;
                        if(!otherMeets&&ht<recipeTier&&useQty<2&&maxForThis>=2)useQty=2;
                        HatchSlot picked=new HatchSlot(hid,hname,ht,s(h,"tierName"),hamps,heut,useQty);
                        int targetIdx=ddSlotIdx;
                        if(!ddAddingGroup&&ddSlotIdx>=0&&ddSlotIdx<next.size())next.set(ddSlotIdx,picked);
                        else{next.add(picked);targetIdx=next.size()-1;}
                        ddAddingGroup=false;
                        actionKeepDropdown(cat,targetIdx,ht,"setHatchSlots",b.id,cat,toSlotPayload(next),ddSyncPower);
                    }
                }));
            }
            ddTiers.clear();ddTiers.addAll(nextTiers);
            dropdownItems.clear();dropdownItems.addAll(nextItems);
            if(!keepList||resolvedTier!=prevTier)dropdownScroll=0;
        },"hatches",cat,null,b.id,otherMeets);
    }
    void openHatchDropdown(Box b,String cat){
        openHatchDropdown(b,cat,cat.equals(activeDropdown));
    }
    void openHatchDropdown(Box b,String cat,boolean keepList){
        if(!"maintenance".equals(cat)){
            openPowerHatchDropdown(b,cat,ddSlotIdx,ddTier,keepList);
            return;
        }
        activeDropdown=cat;
        dropdownTitle="维护仓与处理耗时  /  "+s(b.info,"name");
        if(!keepList){dropdownItems.clear();dropdownScroll=0;}
        String curId=s(b.d,"maintenanceHatchId");
        query(v->{
            if(!"maintenance".equals(activeDropdown))return;
            List<DropdownItem> nextItems=new ArrayList<>();
            for(var entry:arr(v,"rows")){
                JsonObject h=entry.getAsJsonObject();
                String hid=s(h,"id"),hname=s(h,"name");
                boolean isCur=hid.equals(curId);
                boolean configurable=hid.contains("configurable_")||hid.contains("configuration_");
                String sub=(configurable?"[可配置耗时] ":"")+hid;
                String rightTag=isCur?"当前":(configurable?"可调速":"");
                nextItems.add(new DropdownItem(hid,(isCur?"● ":"")+hname,sub,rightTag,isCur?TEAL:WHITE,hname+"\n"+sub,()->actionKeepDropdown("maintenance",0,-1,"setHatch",b.id,"maintenance",hid,1,false)));
            }
            dropdownItems.clear();dropdownItems.addAll(nextItems);
        },"hatches","maintenance",null,b.id);
    }
    void openCoilDropdown(Box b){
        activeDropdown="coil";dropdownTitle="选择加热线圈与实时效率对比  /  "+s(b.info,"name");dropdownItems.clear();dropdownScroll=0;
        int curCnt=(int)num(b.d,"coilCount");
        int liveCnt=MultiblockThumb.coilBlockCount(s(b.d,"machineId"));
        query(v->{
            int suggested=liveCnt>0?liveCnt:(int)num(v,"defaultCoilCount");
            if(suggested<=0)suggested=16;
            ddCoilRecCount=suggested;
            int targetCnt=curCnt>0?curCnt:suggested;
            dropdownItems.clear();
            for(var entry:arr(v,"rows")){
                JsonObject c=entry.getAsJsonObject();
                int idx=(int)num(c,"index"),temp=(int)num(c,"temperature");
                String itemId=s(c,"itemId"),cname=s(c,"name");
                boolean valid=yes(c,"valid"),isCur=yes(c,"current");
                String sub,rtag;
                if(!valid){
                    sub=s(c,"error").isEmpty()?"炉温不足或不可用":s(c,"error");rtag="不可用";
                }else{
                    int sp=(int)num(c,"speedPct"),ep=(int)num(c,"euPct");
                    sub=fmt(num(c,"actualDuration"))+"t · "+formatEuRate(num(c,"actualEUt"))+(num(c,"totalParallel")>1?" · 并行"+fmt(num(c,"totalParallel")):"");
                    rtag=(sp==0&&ep==0)?(isCur?"当前":"—"):((sp!=0?("速"+(sp>0?"+":"")+sp+"% "):"")+(ep!=0?("电"+(ep>0?"+":"")+ep+"%"):""));
                }
                dropdownItems.add(new DropdownItem(itemId,(isCur?"● ":"")+cname+" "+temp+"K",sub,rtag,!valid?RED:isCur?TEAL:WHITE,cname+" ("+temp+"K)\n"+sub+"\n点击切换并计入 ×"+targetCnt+" 块",()->actionKeepConfig("setCoil",b.id,idx,targetCnt)));
            }
        },"coils",b.id);
    }
    void openPowerDropdown(Box b){
        activeDropdown="power";dropdownTitle="电压等级与总输入电流  /  "+s(b.info,"name");dropdownItems.clear();dropdownScroll=0;
        int curTier=(int)num(b.d,"voltageTier");
        double curAmps=num(b.d,"amps");
        double volt=Math.pow(4,curTier)*8.0;
        for(var el:arr(state,"amps")){
            int aVal=el.getAsInt();
            if(aVal>=256&&num(b.info,"laserMax")==0)continue;
            if(aVal<256&&num(b.info,"energyMax")==0&&num(b.info,"laserMax")>0)continue;
            boolean isCur=Math.abs(aVal-curAmps)<0.5;
            String sub=tier(curTier)+" × "+aVal+" A"+(aVal>=256?" · 激光级别":"");
            dropdownItems.add(new DropdownItem("power",(isCur?"● ":"")+aVal+" A",sub,formatEuRate(volt*aVal),isCur?GOLD:WHITE,sub,()->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"amps",aVal);}));
        }
    }
    void openParallelDropdown(Box b){
        activeDropdown="parallel";dropdownTitle="并行控制仓与批处理限制  /  "+s(b.info,"name");dropdownItems.clear();dropdownScroll=0;
        int curLim=(int)num(b.d,"parallelLimit");
        int curCrafts=(int)num(b.d,"availableCrafts");
        dropdownItems.add(new DropdownItem("","自定义并行上限…","当前上限 "+curLim+"，可输入任意正整数（如 18）","输入",GOLD,"手动输入非预设并行仓上限",()->number("并行仓上限（至少 1）",curLim,n->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"parallelLimit",(int)Math.max(1,n));})));
        dropdownItems.add(new DropdownItem("","每批可用配方套数…","当前: "+(curCrafts>0?curCrafts+" 套":"不限")+"（0 表示不限）","设置",TEAL,"按最少原料或输出空间限制每批并行套数",()->number("每批最多几套原料（0 不限）",curCrafts,n->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"availableCrafts",(int)n);})));
        for(var el:arr(state,"parallel")){
            int pv=el.getAsInt();
            boolean isCur=pv==curLim;
            dropdownItems.add(new DropdownItem(s(b.info,"parallelHatchId"),(isCur?"● ":"")+"并行上限 "+pv,"允许单机最高同时运行 "+pv+" 路配方",isCur?"当前":"",isCur?BLUE:WHITE,"设置并行上限为 "+pv,()->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"parallelLimit",pv);}));
        }
    }
    void openCountsDropdown(Box b){
        activeDropdown="counts";dropdownTitle="台数、满载锁定与已建上限  /  "+s(b.info,"name");dropdownItems.clear();dropdownScroll=0;
        boolean expPrev=yes(expansion,"isPreview");
        boolean hasPin=hasNum(b.d,"pinnedCount"),hasBuilt=hasNum(b.d,"builtCount");
        int ceil=(int)Math.round(num(b.z,"ceilMachineCount"));
        if(expPrev){
            JsonObject en=o(o(expansion,"nodes"),b.id);
            boolean pKnown=yes(en,"builtKnown");
            double pBuilt=num(en,"builtCount");
            dropdownItems.add(new DropdownItem(s(b.d,"machineId"),"修改扩产预览中的已建台数（不改写原方案）…",
                "当前预览已建: "+(pKnown?fmt(pBuilt)+" 台":"未填（未知）")+" · 0 表示确实未建","预览",AMBER,"",
                ()->number("扩产预览 · 已建机器台数（0 表示未建，不改原方案）",pKnown?pBuilt:Math.max(0,ceil),n->action("setPreviewBuiltCount",b.id,n))));
            if(pKnown)dropdownItems.add(new DropdownItem("","将预览中的已建台数设为空值（未知）","模拟未知已建台数并查看估算范围","清空",GOLD,"",()->action("setPreviewBuiltCount",b.id,null)));
            dropdownItems.add(new DropdownItem(s(b.d,"machineId"),"打开智能扩产预览面板","查看增产效果排序、加机 vs 升级对比与增量清单","扩产",TEAL,"",this::expansionPanel));
            return;
        }
        dropdownItems.add(new DropdownItem(s(b.d,"machineId"),"设置已建台数上限（产能模式）…","当前: "+(hasBuilt?fmt(num(b.d,"builtCount"))+" 台":"未设（不限）")+" · 支持 0 台、允许部分负载","输入",AMBER,"",()->number("已建机器台数（支持 0 台）",hasBuilt?num(b.d,"builtCount"):Math.max(1,ceil),n->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"builtCount",n);})));
        if(ceil>0)dropdownItems.add(new DropdownItem(s(b.d,"machineId"),"按当前建议台数填入已建（"+ceil+" 台）","快速将已建上限设为 "+ceil+" 台","×"+ceil,TEAL,"",()->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"builtCount",ceil);}));
        if(hasBuilt)dropdownItems.add(new DropdownItem("","清除已建台数上限","恢复为不设上限","清除",RED,"",()->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"builtCount",null);}));
        dropdownItems.add(new DropdownItem(s(b.d,"machineId"),"设置满载锁定台数…","当前: "+(hasPin?"锁×"+fmt(num(b.d,"pinnedCount"))+"台":"自动")+" · 固定 100% 满载反推整线（0 解锁）","输入",GOLD,"",()->number("锁定满载台数（0 解锁）",num(b.d,"pinnedCount"),n->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"pinnedCount",n==0?null:n);})));
        if(hasPin)dropdownItems.add(new DropdownItem("","解除满载锁定","恢复为按目标/产能自动配平","解锁",RED,"",()->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"pinnedCount",null);}));
        if(!isCapacityMode(solve))dropdownItems.add(new DropdownItem("","切换到「按已建台数算最大产能」模式","按全部机器已建上限计算最高净产、利用率与瓶颈","切换",AMBER,"",()->action("setSolveMode","capacity",true)));
        dropdownItems.add(new DropdownItem(s(b.d,"machineId"),"以此工序进入「智能扩产 / 升级对比」","对比加机器、升压、提高单机并行与换线圈方案","扩产",TEAL,"",()->{pendingOpenExpansion=true;expansionTab=2;action("setExpansionFocusNode",b.id);}));
    }
    void openAltDropdown(Box b,JsonObject altObj){
        openAltPickerForNode(b,altObj,true);
    }
    void openAltPicker(String heading,String tag,String currentId,JsonArray optionsArr,Consumer<AltOption> onPick){
        List<AltOption> list=new ArrayList<>();
        Set<String> seen=new HashSet<>();
        for(var el:optionsArr){
            JsonObject r=el.getAsJsonObject();
            String oid=s(r,"id");
            if(oid.isEmpty()||!seen.add(oid))continue;
            list.add(new AltOption(oid,s(r,"name"),yes(r,"inPlan"),yes(r,"hasRecipe")));
        }
        if(list.isEmpty()){notice("该槽位暂无可替代原料");return;}
        closeDropdown();
        altPicker=new AltPicker(heading,tag,currentId,list,onPick);
        if(title==null)title=heading;
        geometry();
        input=new EditBox(f_96547_,modalX+10,modalY+29,Math.max(120,modalWidth-212),16,Component.m_237113_("筛选可替代原料"));
        input.m_94199_(128);input.m_94144_("");input.m_93692_(true);
        input.m_94151_(q->{if(altPicker!=null){altPicker.query=q;altPicker.refilter();}});
        submit=q->{if(altPicker!=null&&!altPicker.filtered.isEmpty())pickAltOption(altPicker.filtered.get(0));};
        m_7522_(input);
        hits.clear();
    }
    void closeAltPicker(){
        altPicker=null;
        if(input!=null)m_7522_(null);
        input=null;submit=null;hits.clear();geometry();
    }
    void pickAltOption(AltOption opt){
        AltPicker ap=altPicker;
        if(ap==null||opt==null)return;
        closeAltPicker();
        ap.onPick.accept(opt);
    }
    void openAltPickerForNode(Box b,JsonObject altObj,boolean reopenConfig){
        String idxStr=s(altObj,"index"),curKey=s(altObj,"key"),tagStr=s(altObj,"tag");
        String heading="替换输入原料  /  "+s(b.info,"name")+" · 槽位 #"+((int)num(altObj,"index")+1);
        openAltPicker(heading,tagStr,rid(curKey),arr(altObj,"options"),opt->{
            var list=o(b.d,"inputChoices").deepCopy();
            list.addProperty(idxStr,opt.id);
            if(reopenConfig){reopenConfigNodeId=b.id;savedConfigScroll=scroll;}
            patch(b,"inputChoices",list);
        });
    }
    void openAltPickerForRecipe(String recipeId,String recipeName,int slotIndex,String curId,Runnable afterPick){
        query(v->{
            JsonArray opts=arr(v,"options");
            if(opts.isEmpty()){notice("该槽位暂无可替代原料");return;}
            String cur=curId!=null&&!curId.isEmpty()?curId:s(v,"currentId");
            String heading="自选配方原料  /  "+(recipeName!=null&&!recipeName.isEmpty()?recipeName:recipeId)+" · 槽位 #"+(slotIndex+1);
            openAltPicker(heading,s(v,"tag"),cur,opts,opt->{
                recipePickedInputs.computeIfAbsent(recipeId,unused->new HashMap<>()).put(slotIndex,opt);
                notice("已选原料："+opt.name+"（点击「+ 加入产线」后生效）");
                if(afterPick!=null)afterPick.run();
            });
        },"recipeAlts",recipeId,slotIndex);
    }
    void drawAltPicker(float frame,int x,int y,int a,int b){
        AltPicker ap=altPicker;
        if(ap==null)return;
        button("< 返回",x+6,y+4,46,"返回上级窗口 · Esc",this::closeAltPicker);
        UiIcons.draw(g,"swap",x+58,y+7,10,TEAL);
        text(cut(ap.heading,a-106),x+72,y+8,WHITE);
        ghostButton("","×",x+a-23,y+4,18,16,"关闭面板",this::closePanel,0,MUTED);
        int top=y+29;
        int nAll=ap.all.size(),nPlan=ap.inPlanCount(),nRec=ap.hasRecipeCount();
        String[] fl={"全部 "+nAll,"方案已有 "+nPlan,"可生产 "+nRec};
        int f0w=Math.max(46,width(fl[0])+12),f1w=Math.max(58,width(fl[1])+12),f2w=Math.max(54,width(fl[2])+12);
        int filtersW=f0w+f1w+f2w+8;
        int searchW=Math.max(120,a-24-filtersW);
        if(input!=null){
            input.m_252865_(x+10);input.m_253211_(top);input.m_93674_(searchW);
            input.m_88315_(g,mx,my,frame);
            if(input.m_94155_().isEmpty()){
                text(cut("输入中文名、ID 或 @模组 筛选（如 油砂、电路）",searchW-12),x+15,top+4,MUTED);
            }
        }
        int fx=x+14+searchW;
        int[] fws={f0w,f1w,f2w};
        int[] fcols={TEAL,TEAL,BLUE};
        int[] fbgs={0xff164446,0xff123c3a,0xff142e42};
        String[] ftips={"显示该槽位全部可选原料","仅显示当前产线方案中已存在的物料","仅显示有制造配方可继续展开上游的物料"};
        for(int i=0;i<3;i++){
            final int fi=i;
            boolean act=ap.filterMode==i;
            button(fl[i],fx,top,fws[i],ftips[i],()->{ap.filterMode=fi;ap.refilter();},act?fcols[i]:0,act?fbgs[i]:0,act?fcols[i]:0);
            fx+=fws[i]+4;
        }
        top+=21;
        // Tag & current selection metadata strip
        int mx0=x+10;
        if(!ap.tag.isEmpty()){
            String tagLbl="#"+ap.tag;
            int tw=Math.min(220,width(tagLbl)+10);
            box(mx0,top,tw,13,0xff244557,0xff0f202d);
            text(cut(tagLbl,tw-6),mx0+4,top+3,BLUE);
            mx0+=tw+6;
        }
        String curName=ap.currentName(name("item:"+ap.currentId));
        String matchTxt="匹配 "+ap.filtered.size()+" / "+nAll+" 种";
        int mw=width(matchTxt);
        text(cut("当前: "+curName,Math.max(40,x+a-12-mw-mx0)),mx0,top+3,GOLD);
        text(matchTxt,x+a-10-mw,top+3,MUTED);
        top+=18;
        int pad=10,gap=6;
        int cols=Math.max(2,Math.min(3,(a-pad*2+gap)/190));
        int cardW=(a-pad*2-gap*(cols-1)-8)/cols;
        int cardH=38;
        int areaH=Math.max(cardH,y+b-top-20);
        int visRows=Math.max(1,areaH/(cardH+gap));
        ap.visRows=visRows;
        int totalRows=(ap.filtered.size()+cols-1)/cols;
        ap.scroll=Math.max(0,Math.min(ap.scroll,Math.max(0,totalRows-visRows)));
        if(ap.filtered.isEmpty()){
            String msg="没有匹配的可替代原料，请清空搜索词或切换为「全部」";
            text(cut(msg,a-24),x+(a-Math.min(a-24,width(msg)))/2,top+36,MUTED);
        }
        for(int r=ap.scroll;r<Math.min(totalRows,ap.scroll+visRows);r++){
            for(int c=0;c<cols;c++){
                int idx=r*cols+c;
                if(idx>=ap.filtered.size())break;
                AltOption opt=ap.filtered.get(idx);
                int cx=x+pad+c*(cardW+gap),cy=top+(r-ap.scroll)*(cardH+gap);
                String ok="item:"+opt.id;
                boolean isCur=opt.id.equals(ap.currentId);
                String ctip=opt.name+"\n"+opt.id
                    +(isCur?"\n[当前正在使用]":"")
                    +(opt.inPlan?"\n[本方案已有此物料]":"")
                    +(opt.hasRecipe?"\n[有制造配方，可展开上游]":"")
                    +"\n左键选用此原料  ·  Alt+R/U 查 JEI";
                boolean over=hit(cx,cy,cardW,cardH,ctip,()->pickAltOption(opt),null,ok,null,false).contains(mx,my);
                int cBorder=over?TEAL:(isCur?GOLD:(opt.inPlan?0xff245a54:BORDER));
                int cBg=over?0xff1d3d4a:(isCur?0xff2b2414:(opt.inPlan?0xff112529:CARD));
                box(cx,cy,cardW,cardH,cBorder,cBg);
                box(cx+5,cy+7,24,24,isCur?GOLD:BORDER,0xff0b1722);
                iconScaled(ok,cx+9,cy+11,16);
                int tx=cx+34,tw=cardW-40;
                String tagBadge=isCur?"当前":(opt.inPlan?"方案已有":(opt.hasRecipe?"可制":""));
                int bCol=isCur?GOLD:(opt.inPlan?TEAL:BLUE);
                int bBg=isCur?0xff3c2e14:(opt.inPlan?0xff113836:0xff132a3d);
                int bw=tagBadge.isEmpty()?0:(width(tagBadge)+8);
                if(bw>0){
                    fill(cx+cardW-5-bw,cy+5,cx+cardW-5,cy+16,bBg);
                    text(tagBadge,cx+cardW-5-bw+4,cy+7,bCol);
                }
                text(cut(opt.name,Math.max(24,tw-(bw>0?bw+4:0))),tx,cy+7,isCur?GOLD:WHITE);
                text(cut(opt.id,tw),tx,cy+22,MUTED);
            }
        }
        if(totalRows>visRows){
            int barH=visRows*(cardH+gap)-gap;
            int sy=top+barH*ap.scroll/totalRows;
            fill(x+a-6,sy,x+a-4,sy+Math.max(10,barH*visRows/totalRows),TEAL);
        }
        String foot="左键选用  ·  Enter 选首项  ·  滚轮 / PgUp / PgDn 翻页  ·  Alt+R/U 查 JEI  ·  Esc 返回";
        text(cut(foot,a-20),x+10,y+b-15,MUTED);
    }
    void openMetaDropdown(Box b){
        activeDropdown="meta";dropdownTitle="卡片标签与显示  /  "+s(b.info,"name");dropdownItems.clear();dropdownScroll=0;
        dropdownItems.add(new DropdownItem(s(b.d,"machineId"),"编辑工序标签…","当前: "+(s(b.d,"customLabel").isEmpty()?"默认名称":s(b.d,"customLabel")),"编辑",TEAL,"",()->ask("工序标签",s(b.d,"customLabel"),v->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"customLabel",v);})));
        boolean col=yes(b.d,"collapsed");
        dropdownItems.add(new DropdownItem(s(b.d,"machineId"),col?"展开此机器卡片":"折叠此机器卡片","切换画布上该卡片的折叠/展开状态",col?"展开":"折叠",WHITE,"",()->{reopenConfigNodeId=b.id;savedConfigScroll=scroll;patch(b,"collapsed",!col);}));
    }
    void formulaDetail(Box b){
        var z=b.z;var ph=o(z,"physics");
        menu("计算详情   /   "+s(b.info,"name"));
        double actEu=num(ph,"actualEUt"),supEu=Math.max(1,num(ph,"supplyEUt"));
        double euFrac=Math.max(0,Math.min(1,actEu/supEu));
        double totPar=num(ph,"totalParallel"),limPar=Math.max(totPar,Math.max(1,num(b.d,"parallelLimit")));
        double parFrac=Math.max(0,Math.min(1,totPar/limPar));
        double actDur=num(ph,"actualDuration"),mMul=hasNum(b.info,"maintenanceDurationMultiplier")?num(b.info,"maintenanceDurationMultiplier"):1.0;
        double util=num(z,"utilization");
        listChartH=46;
        listChartDraw=rect->{
            int x=rect[0],y=rect[1],w=rect[2],h=rect[3];
            int gap=6,tw=(w-gap*2)/3;
            UiCharts.drawGaugeTile(this,x,y,tw,h,"bolt","供电负载",formatPercent(euFrac),
                formatEuRate(actEu)+" / "+formatEuRate(supEu),euFrac,euFrac>0.95?AMBER:GOLD);
            UiCharts.drawGaugeTile(this,x+tw+gap,y,tw,h,"parallel","单机并行",fmt(totPar)+" / "+fmt(limPar),
                "满载上限 "+formatPercent(parFrac),parFrac,BLUE);
            UiCharts.drawGaugeTile(this,x+(tw+gap)*2,y,w-(tw+gap)*2,h,"clock","单次耗时",fmt(actDur)+"t ("+fmt(actDur/20.0)+"s)",
                "负载 "+formatPercent(util)+(Math.abs(mMul-1.0)>1e-6?" · 维护"+fmtMul(mMul)+"×":""),util,util>=0.99?RED:TEAL);
        };
        if(b.info.has("circuit"))note("ui:cpu","编程电路编号  #"+s(b.info,"circuit"),BLUE,"",null);
        for(var tool:arr(b.info,"tools"))note("ui:star","不消耗催化剂  "+tool.getAsString(),GOLD,"",null);
        section("物理与公式推导");
        for(var step:arr(ph,"steps")){
            var r=step.getAsJsonObject();
            String lbl=s(r,"label");
            String ic=stepIconForLabel(lbl);
            int col=ic.equals("ui:bolt")?GOLD:ic.equals("ui:clock")?TEAL:ic.equals("ui:rocket")||ic.equals("ui:coil")?AMBER:BLUE;
            card(GUIDE,lbl,s(r,"expr")+"  "+s(r,"detail"),"",col,"",null,ic,null,-1);
        }
        section("输入与产出速率");
        for(String side:new String[]{"input","output"})for(var item:arr(b.info,side)){
            String key=item.getAsString();
            if(!key.equals("power"))card(TILE,name(key),rate(key,num(o(z,side+"Rates"),key)),side.equals("input")?"入":"出",color(key),key,()->resource(key,b,side.equals("output")),key,key,-1);
        }
        row("返回节点设置",()->configure(b));
    }
    void ask(String t,String initial,Consumer<String> fn){
        menu(t);geometry();submit=fn;
        input=new EditBox(f_96547_,modalX+10,modalY+30,modalWidth-72,16,Component.m_237113_(t));
        input.m_94199_(256);input.m_94144_(initial);input.m_93692_(true);
        input.m_94201_();input.m_94208_(0);m_7522_(input);
    }
    void number(String t,double initial,DoubleConsumer fn){
        ask(t,Double.toString(initial),v->{
            try{double n=Double.parseDouble(v);if(!Double.isFinite(n)||n<0)throw new NumberFormatException();fn.accept(n);}
            catch(NumberFormatException ex){notice("请输入非负数值");}
        });
        info("清空原数字后输入新值，按 Enter 应用。");
    }
    void choose(String t,JsonArray values,boolean byIndex,Consumer<Object> fn){
        menu(t);int i=0;
        for(JsonElement value:values){
            Object v=byIndex?Integer.valueOf(i):value;
            row(value.getAsString(),()->fn.accept(v));i++;
        }
    }
    void choose(String t,String[] values,Consumer<String> fn){menu(t);for(String v:values)row(v,()->fn.accept(v));}
    void recipesUpdated(){
        hits.clear();
        if(panelMode==PanelMode.SEARCH)loadSearchPage(searchPage,scroll);
        else if(panelMode==PanelMode.RECIPES){
            String key=recipeResourceKey;
            boolean use=recipeUseMode;
            Box source=recipeSourceBox;
            closePanel();
            recipes(key,use,source);
        }
    }
    void search(String q){
        filter=q;searchKindFilter=0;searchPage=0;searchScroll=0;
        resumeSearch();
    }
    void resumeSearch(){
        String q=filter;
        menu("搜索物料与配方  /  当前世界  ·  中文、ID、化学式、@模组、=精确名称");
        panelMode=PanelMode.SEARCH;
        geometry();
        submit=this::results;
        input=new EditBox(f_96547_,modalX+10,modalY+28,modalWidth-176,16,Component.m_237113_("搜索物料"));
        input.m_94199_(256);input.m_94144_(q);input.m_93692_(true);
        input.m_94201_();input.m_94208_(0);m_7522_(input);
        loadSearchPage(searchPage,searchScroll);input.m_94151_(this::results);
    }
    void results(String q){
        filter=q;loadSearchPage(0,0);
    }
    void goSearchPage(int page){
        if(page>=0&&page<pageCount(searchTotal,SEARCH_SIZE))loadSearchPage(page,0);
    }
    void loadSearchPage(int page,int restoreScroll){
        searchItems.clear();searchTotal=0;scroll=0;
        String kind=switch(searchKindFilter){case 1->"item";case 2->"fluid";default->"all";};
        query(v->{
            searchPage=(int)num(v,"page");searchTotal=(int)num(v,"total");
            for(var e:arr(v,"rows"))searchItems.add(e.getAsJsonObject());
            scroll=restoreScroll;
        },"search",filter,kind,page,SEARCH_SIZE);
    }
    boolean absent(String id){
        if(f_96541_==null||f_96541_.f_91073_==null)return false;
        var key=ResourceLocation.m_135820_(id);
        return key!=null&&f_96541_.f_91073_.m_7465_().m_44043_(key).isEmpty();
    }
    void recipes(String k,boolean use,Box b){
        query(v->{
            String rname=s(v,"resourceName");
            if(rname.isEmpty())rname=name(k);
            menu((use?"用途配方  /  ":"制造配方  /  ")+rname);
            panelMode=PanelMode.RECIPES;
            recipeResourceKey=k;recipeResourceName=rname;recipeUseMode=use;recipeSourceBox=b;activeRecipeType="";
            recipeTabPage=0;
            List<String> all=new ArrayList<>();
            recipeIds.put("",all);
            JsonObject types=o(v,"types");
            for(var e:arr(v,"rows")){
                String id,type;
                if(e.isJsonObject()){
                    JsonObject card=e.getAsJsonObject();
                    id=s(card,"id");type=s(card,"typeId");
                    inlineCards.put(id,card);
                    if(!types.has(type))types.add(type,card);
                }else{
                    JsonArray pair=e.getAsJsonArray();
                    id=pair.get(0).getAsString();type=pair.get(1).getAsString();
                }
                all.add(id);
                recipeIds.computeIfAbsent(type,unused->new ArrayList<>()).add(id);
            }
            recipeIds.forEach((type,ids)->{
                if(type.isEmpty())return;
                JsonObject meta=o(types,type);
                recipeTabs.add(new RecipeTab(type,s(meta,"name"),s(meta,"machineId"),ids.size()));
            });
            goRecipePage(0);
        },"recipeIndex",k,use,RECIPE_SIZE);
    }
    void chooseRecipeType(String type){
        activeRecipeType=type;
        goRecipePage(0);
    }
    void goRecipePage(int page){
        List<String> ids=recipeIds.get(activeRecipeType);
        if(page<0||page>=pageCount(ids.size(),RECIPE_SIZE))return;
        recipePage=page;scroll=0;recipeCards.clear();
        if(ids.isEmpty())return;
        if(!inlineCards.isEmpty()){
            for(String id:ids)recipeCards.add(inlineCards.get(id));
            return;
        }
        int from=page*RECIPE_SIZE;
        query(v->{
            for(var e:arr(v,"rows"))recipeCards.add(e.getAsJsonObject());
            scroll=0;
        },"recipePage",recipeResourceKey,ids.subList(from,Math.min(ids.size(),from+RECIPE_SIZE)));
    }
    void machines(String rid,Box b,String k,boolean use){
        query(v->{
            menu("选择机器  /  "+rid);
            boolean change=k==null;
            Consumer<String> add=m->{
                if(change){patch(b,"machineId",m);return;}
                Map<String,Object> opts=new HashMap<>();if(m!=null)opts.put("machineId",m);
                if(b!=null)opts.put("connectTo",Map.of("nodeId",b.id,"side",use?"output":"input","kind",kind(k),"resourceId",rid(k)));
                Map<Integer,AltOption> picked=recipePickedInputs.get(rid);
                if(picked!=null&&!picked.isEmpty()){
                    Map<String,String> choices=new HashMap<>();
                    picked.forEach((slotIdx,opt)->choices.put(Integer.toString(slotIdx),opt.id));
                    opts.put("inputChoices",choices);
                }
                if(use&&k!=null&&k.startsWith("item:"))opts.put("preferInputId",rid(k));
                action("add",rid,opts);
            };
            if(!change&&!arr(v,"rows").isEmpty())row("自动选择并加入规划",TEAL,"",()->add.accept(null),null);
            for(var entry:arr(v,"rows")){
                JsonObject m=entry.getAsJsonObject();String id=s(m,"id");boolean host=id.equals("gtladditions:helioflare_power_forge")&&rid.contains(":smelting/");
                tile(id,s(m,"name"),host?"需伪恒星主机 · 暂不计算":id,host?AMBER:WHITE,id,()->add.accept(id));
            }
            if(rows.isEmpty())info("当前科技上限下没有可用机型，请调整上限。");
        },"machines",rid);
    }
    void resource(String k,Box b,boolean output){
        if(k.equals("power")){if(b!=null)configure(b);return;}
        menu(name(k)+"   /   "+k);
        JsonObject altObj=(b!=null&&!output)?findAltForKey(b,k):null;
        if(altObj!=null){
            int nOpt=arr(altObj,"options").size();
            String tagStr=s(altObj,"tag");
            card(WIDE,"替换此槽位原料","当前: "+name(k)+" · 共 "+nOpt+" 种可选"+(tagStr.isEmpty()?"":" (#"+tagStr+")"),
                "自选",TEAL,"打开可搜索的原料选择器，自主指定该槽位使用的具体原料",
                ()->openAltPickerForNode(b,altObj,false),"ui:swap",k,-1);
        }
        card(WIDE,"制造配方",!output&&b!=null?"连接上游":"查找生产工序","R",TEAL,"",()->recipes(k,false,output?null:b),k,k,-1);
        card(WIDE,"查询用途",output&&b!=null?"连接下游":"查找消耗工序","U",GOLD,"",()->recipes(k,true,output?b:null),k,k,-1);
        for(String mode:new String[]{"output","input"}){
            String label=mode.equals("output")?"设定目标产量":"设定供给上限";
            double old=0;
            for(var v:arr(plan,"targets")){var t=v.getAsJsonObject();if(s(t,"key").equals(k)&&mode.equals(s(t,"mode")))old=num(t,"ratePerSec")*multipliers[unit];}
            double current=old;
            command(mode.equals("output")?"ui:target":"ui:filter",label,rate(k,old/multipliers[unit]),BLUE,"输入 0 取消设置",()->number(label+"  /"+units[unit]+"  (0 取消)",current,n->action("setTargetRate",kind(k),rid(k),n/multipliers[unit],mode)));
        }
        command("ui:flow","供料策略",switch(s(o(plan,"supply"),k)){case "internal"->"自产";case "external"->"允许外供";default->"自动";},TEAL,"",()->choose("供料策略",new String[]{"自动","自产","允许外供"},v->action("supply",k,Map.of("自动","auto","自产","internal","允许外供","external").get(v))));
        command("ui:trash","溢出销毁",arr(plan,"voidedResources").contains(new JsonPrimitive(k))?"已开启":"已关闭",AMBER,"点击切换",()->action("toggleVoidResource",k));
        section("添加独立节点");
        for(String val:List.of("source","target","sink")){
            String label=Map.of("source","供应源","target","产出目标","sink","溢出销毁").get(val);
            command(Map.of("source","ui:import","target","ui:target","sink","ui:trash").get(val),label,"",WHITE,"",()->number(label+"  /"+units[unit],1,n->action("addUtilityNode",Map.of("utilityKind",val,"resourceKind",kind(k),"resourceId",rid(k),"ratePerSec",n/multipliers[unit]),center())));
        }
        section("导航");
        command("ui:focus","定位相关机器","",WHITE,"",()->{menu(name(k)+"  /  使用此物料的节点");for(Box n:boxes.values())if(arr(n.info,"input").contains(new JsonPrimitive(k))||arr(n.info,"output").contains(new JsonPrimitive(k)))tile(s(n.d,"machineId"),s(n.info,"name"),s(n.d,"recipeId"),WHITE,"",()->focus(n.id));});
        command("ui:search","返回物料搜索","",WHITE,"",this::resumeSearch);
    }
    void patch(Box b,String key,Object value){
        Map<String,Object> map=new HashMap<>();map.put(key,value);
        action(s(b.d,"nodeType").equals("machine")?"updateMachineConfig":"updateNodeData",b.id,map);
    }
    void lineStart(boolean motors,boolean noIncrease){
        if(pending>0){notice("正在计算，请稍后重试");return;}
        if(yes(expansion,"isPreview")){notice("请先在扩产面板点「取消」，再优化原方案");return;}
        if(isCapacityMode(solve)){notice("请先切回配平模式");return;}
        menu("整线优化  /  正在准备");
        info("优先每道工序 1 台，再比较平均耗电。按 Esc 取消。");
        lineRequest(revision,"startLine",motors,noIncrease);
    }
    void lineRequest(long rev,Object... args){
        pending++;
        Session.query(()->revision==rev,v->{
            pending--;
            if(revision!=rev)return;
            if(v.has("error")){
                menu("暂时无法优化整线");
                note("ui:info",s(v,"error"),AMBER,s(v,"error"),null);
                row("返回画布",this::closePanel);return;
            }
            if(yes(v,"done")){linePreview(v);return;}
            grid.clear();
            title="整线优化  /  正在试算 "+fmt(num(v,"finished"))+" / "+fmt(num(v,"total"));
            stat("ui:bolt","已试算 "+fmt(num(v,"tested"))+" 组",s(v,"name"),TEAL,num(v,"finished")/Math.max(1,num(v,"total")));
            info("优先每道工序 1 台，再比较平均耗电。仅预览，按 Esc 取消。");
            row("取消试算",this::closePanel);
            lineRequest(rev,"stepLine",(int)num(v,"token"));
        },args);
    }
    String linePower(JsonObject v){
        return formatEuRate(num(v,"avgBefore"))+" → "+formatEuRate(num(v,"avgAfter"));
    }
    void linePreview(JsonObject v){
        menu("整线优化  /  "+s(plan,"name")+"  ·  预览");
        boolean motors=yes(v,"motors"),safe=yes(v,"noIncrease");
        double saved=num(v,"avgBefore")-num(v,"avgAfter");
        String delta=(saved>=0?"节省 ":"增加 ")+formatEuRate(Math.abs(saved));
        String counts=fmt(num(v,"before"))+" → "+fmt(num(v,"after"))+" 台";
        stat("ui:box","整线机器  "+counts,"单台工序 "+fmt(num(v,"single"))+" · 多台 "+fmt(num(v,"multi")),TEAL,-1);
        stat("ui:bolt","平均耗电  "+delta,linePower(v),saved>=0?TEAL:AMBER,-1);
        stat("ui:gauge","整线峰值",formatEuRate(num(v,"peakBefore"))+" → "+formatEuRate(num(v,"peakAfter")),GOLD,-1);
        note("ui:target",s(v,"basis")+" · 工序产量已复核 · 试算 "+fmt(num(v,"tested"))+" 组",TEAL,s(v,"basis"),null);
        if(num(v,"raised")>0)note("ui:bolt","有 "+fmt(num(v,"raised"))+" 道工序因减台而增耗，可切换为「限制增耗」重新计算。",AMBER,"",null);
        for(var el:arr(v,"rows")){
            var r=el.getAsJsonObject();
            if(!s(r,"upgrade").isBlank())note("ui:rocket",s(r,"name")+" · "+s(r,"upgrade")+" · "+s(r,"energy"),GOLD,"需在游戏内升级对应的电梯动力模块和供电仓，主机等级不变",null);
        }
        if(num(v,"changed")>0)command("ui:check","应用整线方案","修改 "+fmt(num(v,"changed"))+" 道工序",TEAL,"确认整线配置，支持整步撤销",()->{
            menu("确认应用整线优化");
            section(counts+"  ·  "+delta+"  ·  "+fmt(num(v,"changed"))+" 道工序");
            note("ui:target",s(v,"basis")+" · 保留锁定与已建记录",TEAL,"",null);
            if(num(v,"upgrades")>0)note("ui:rocket","需要升级 "+fmt(num(v,"upgrades"))+" 道工序关联的电梯动力模块，请核对实际主机。",AMBER,"",null);
            if(num(v,"raised")>0)note("ui:bolt",fmt(num(v,"raised"))+" 道工序的耗电将增加。整线平均 "+linePower(v),AMBER,"",null);
            info("仅修改当前规划方案，可用 Ctrl + Z 一次撤销全部调整。");
            row("确认应用    "+counts,TEAL,"写入整线配置",()->action("applyLine",(int)num(v,"token")),null);
            row("返回预览",()->linePreview(v));
        });
        else info("没有可应用的改动，原方案保持不变。");
        command("ui:bolt",safe?"允许增耗减台":"限制增耗",safe?"当前限制增耗":"各工序耗电不升",BLUE,"切换工序耗电约束并重新试算",()->lineStart(motors,!safe));
        command("ui:rocket",motors?"保留动力模块":"允许动力升级",motors?"当前允许升级":"当前保留等级",GOLD,"切换电梯动力模块升级权限并重新试算",()->lineStart(!motors,safe));
        command("ui:arrow_right","取消","放弃本次预览",WHITE,"不修改原方案",this::closePanel);
        section("工序明细  ·  优先每道工序 1 台，同台数选低耗电组合  ·  点击查看配仓");
        for(var el:arr(v,"rows")){
            var r=el.getAsJsonObject();
            boolean changed=yes(r,"changed");
            int color=yes(r,"pinned")?GOLD:num(r,"avgAfter")>num(r,"avgBefore")*1.000001?AMBER:changed?TEAL:MUTED;
            String count=fmt(num(r,"before"))+" → "+fmt(num(r,"after"))+" 台";
            String label=s(r,"product")+" · "+s(r,"name");
            String sub=changed?linePower(r)+" · "+formatPercent(num(r,"load")):s(r,"reason");
            card(WIDE,label,sub,yes(r,"pinned")?"锁定":count,color,"查看工序配置\n"+label+"\n"+s(r,"reason")+"\n"+s(r,"energy")+" "+s(r,"parallel"),()->{
                int position=scroll;
                menu("整线优化  /  "+label);
                section(count+" · 利用率 "+formatPercent(num(r,"load"))+" · "+s(r,"reason"));
                note("ui:bolt","平均耗电 "+linePower(r),color,"",null);
                note("ui:box","原配置  "+s(r,"oldParts"),MUTED,s(r,"oldParts"),null);
                if(changed){
                    note("ui:bolt","推荐供电  "+s(r,"energy"),GOLD,s(r,"energy"),null);
                    info("推荐并行  "+s(r,"parallel"));
                    if(!s(r,"upgrade").isBlank())note("ui:rocket",s(r,"upgrade"),AMBER,"",null);
                }
                row("返回整线预览",()->{linePreview(v);scroll=position;});
            },"ui:box",null,-1);
        }
    }
    void optimizerPrompt(Box b,boolean exact){
        if(yes(expansion,"isPreview")){notice("请先在扩产面板点「取消」，再优化原方案");return;}
        if(isCapacityMode(solve)){notice("请先切回目标配平模式");return;}
        if(hasNum(b.d,"pinnedCount")){notice("此机器已满载锁定，请选择要优化的上游机器");return;}
        ask("自动优化 · "+s(b.info,"name")+(exact?"   /   指定台数":"   /   台数上限"),"1",value->{
            int count;
            try{count=Integer.parseInt(value.trim());if(count<1)throw new NumberFormatException();}
            catch(NumberFormatException ex){notice("请输入大于零的整数台数");return;}
            menu("自动优化 · "+s(b.info,"name"));
            info("正在筛选能源仓、并行仓并复核整线配平…");
            row("返回设置",()->optimizerPrompt(b,exact));
            long token=++revision;pending++;
            Session.query(()->revision==token,result->{
                pending--;
                if(revision!=token)return;
                if(result.has("error")){
                    menu("暂时无法优化");
                    note("ui:info",s(result,"error"),AMBER,s(result,"error"),null);
                    row("返回机器配置",()->configure(b));return;
                }
                optimizerResults(b,result);
            },"optimizeMachine",b.id,count,exact);
        });
        note("ui:bolt",exact?"输入配平后需要的整机台数，允许部分负载":"输入允许使用的最大台数，可推荐更少的机器",TEAL,"",null);
        info("保留产量目标、满载锁定和维护仓，搜索单仓与双仓组合。");
        info("按 Enter 预览，仅在确认后修改当前工序。");
        row(exact?"改用台数上限":"改用指定台数",()->optimizerPrompt(b,!exact));
        row("返回机器配置",()->configure(b));
    }
    void optimizerResults(Box b,JsonObject result){
        boolean exact=yes(result,"exact");
        menu("自动优化 · "+s(b.info,"name")+"   /   "+(exact?"指定":"最多")+fmt(num(result,"count"))+" 台");
        double before=num(result,"baseline");
        section("当前 "+fmt(num(result,"before"))+" 台 · 本工序平均 "+formatEuRate(before));
        note("ui:bolt",s(result,"basis"),TEAL,s(result,"basis"),null);
        if(arr(result,"choices").isEmpty())note("ui:info",s(result,"reason"),AMBER,s(result,"reason"),null);
        int i=0;
        for(var e:arr(result,"choices")){
            var c=e.getAsJsonObject();int idx=i++;
            double avg=num(c,"average"),delta=before-avg;
            String desc=fmt(num(c,"needed"))+" 台 · "+formatPercent(num(c,"utilization"))+" · "+formatEuRate(avg);
            String parts=s(c,"energy")+"  /  "+s(c,"parallel");
            String diff=(delta>=0?"节省 ":"增加 ")+formatEuRate(Math.abs(delta));
            row((idx==0?"推荐  ":"备选  ")+desc+"    "+parts,idx==0?TEAL:BLUE,
                "查看配置与节电量\n"+parts+"\n"+diff+" · 单台峰值 "+formatEuRate(num(c,"peak")),()->{
                    menu("确认配仓 · "+s(b.info,"name"));
                    section(desc);
                    note("ui:bolt",s(c,"energy"),GOLD,s(c,"energy"),null);
                    info(s(c,"parallel")+" · 上限 "+fmt(num(c,"limit")));
                    info("单台峰值 "+formatEuRate(num(c,"peak"))+" · 单台 "+compact(num(c,"speed"))+" 次/s");
                    note("ui:bolt","本工序平均 "+formatEuRate(before)+" → "+formatEuRate(avg)+" · "+diff,delta>=0?TEAL:AMBER,"",null);
                    info("整线平均 "+formatEuRate(num(c,"line"))+" · 已核对产量与满载锁定");
                    row("应用到此工序    同步供电参数，可用 Ctrl + Z 撤销",TEAL,"确认应用所选配仓",()->action("applyOptimization",(int)num(result,"token"),idx),null);
                    row("返回推荐列表",()->optimizerResults(b,result));
                },null);
        }
        info("已试算 "+fmt(num(result,"tested"))+" 组 · 按工序平均耗电排序，点击查看详情");
        row("重新指定台数",()->optimizerPrompt(b,exact));
        row("返回机器配置",()->configure(b));
    }
    void configure(Box b){
        var d=b.d;
        if(s(d,"nodeType").equals("machine")){
            menu(s(b.info,"name")+"   /   机器属性配置");
            panelMode=PanelMode.CONFIG;
            configNodeId=b.id;
            closeDropdown();
            return;
        }
        menu(s(b.info,"name")+"   /   节点设置");
        if(s(d,"nodeType").equals("note")){
            row("标题    "+s(d,"title"),()->ask("便签标题",s(d,"title"),v->patch(b,"title",v)));
            row("内容    "+s(d,"body"),()->ask("便签内容",s(d,"body"),v->patch(b,"body",v)));
            row("颜色",()->choose("便签颜色",new String[]{"amber","cyan","emerald","rose","violet"},v->patch(b,"color",v)));
        }else{
            String rk=s(d,"resourceKind");
            if("power".equals(rk)){
                row("功率    "+rate("power",num(d,"ratePerSec")),()->number("功率 EU/t",num(d,"ratePerSec"),v->patch(b,"ratePerSec",v)));
            }else{
                double cur=num(d,"ratePerSec")*multipliers[unit];
                row("速率    "+rate(rk,num(d,"ratePerSec")),()->number("速率 "+(rk.equals("fluid")?"L/":"/")+units[unit],cur,v->patch(b,"ratePerSec",v/multipliers[unit])));
            }
            row("名称",()->ask("名称",s(d,"label"),v->patch(b,"label",v)));
        }
        row("删除节点",RED,"可用 Ctrl + Z 撤销",()->action("deleteNode",b.id),null);
    }
    void coilPicker(Box b){
        query(v->{
            int curIdx=(int)num(b.d,"coilIndex");
            int curCnt=(int)num(b.d,"coilCount");
            int liveCnt=MultiblockThumb.coilBlockCount(s(b.d,"machineId"));
            int suggested=liveCnt>0?liveCnt:(int)num(v,"defaultCoilCount");
            if(suggested<=0)suggested=16;
            final int recCnt=suggested;
            menu("选择线圈与效率对比   /   "+s(b.info,"name"));
            if(curCnt>0){
                row("当前已计入清单 ×"+curCnt+" 块（点击修改单机线圈块数，0 取消）",GOLD,"",
                    ()->number("单机线圈块数（建议 "+recCnt+"，0 不计入清单）",curCnt,n->action("setCoil",b.id,curIdx,(int)Math.round(n))),s(b.info,"coilItemId"));
            }else{
                row("将当前线圈计入清单（推荐结构数 ×"+recCnt+" 块）",TEAL,"",
                    ()->action("setCoil",b.id,curIdx,recCnt),s(b.info,"coilItemId"));
            }
            for(var entry:arr(v,"rows")){
                JsonObject c=entry.getAsJsonObject();
                int idx=(int)num(c,"index");
                String itemId=s(c,"itemId"),cname=s(c,"name");
                int temp=(int)num(c,"temperature");
                boolean valid=yes(c,"valid"),isCur=yes(c,"current");
                String eff;
                if(!valid){
                    eff=s(c,"error").isEmpty()?"不可用":s(c,"error");
                }else{
                    int sp=(int)num(c,"speedPct"),ep=(int)num(c,"euPct");
                    StringBuilder sb=new StringBuilder();
                    sb.append(fmt(num(c,"actualDuration"))).append("t · ").append(fmt(num(c,"actualEUt"))).append(" EU/t");
                    if(num(c,"totalParallel")>1)sb.append(" · ×").append(fmt(num(c,"totalParallel")));
                    if(sp!=0)sb.append(" · 效率 ").append(sp>0?"+":"").append(sp).append("%");
                    if(ep!=0)sb.append(" · 耗电 ").append(ep>0?"+":"").append(ep).append("%");
                    eff=sb.toString();
                }
                String label=(isCur?"● ":"  ")+cname+" "+temp+"K    "+eff;
                int col=!valid?RED:isCur?TEAL:WHITE;
                String tipText=cname+" ("+temp+"K)\n"+itemId+"\n"+eff+"\n点击选择此线圈并设置单机块数";
                Runnable pick=()->{
                    int targetCnt=curCnt>0?curCnt:recCnt;
                    menu(cname+" "+temp+"K   /   应用方式");
                    info(eff);
                    row("应用并计入清单 ×"+targetCnt+" 块（推荐 "+recCnt+" 块）",TEAL,"同步更新计算效率、建造清单与 AE2 下单",()->action("setCoil",b.id,idx,targetCnt),itemId);
                    if(targetCnt!=recCnt)row("应用并按结构数量计入 ×"+recCnt+" 块",GOLD,"",()->action("setCoil",b.id,idx,recCnt),itemId);
                    row("应用并自定义单机线圈块数…",WHITE,"",()->number("单机线圈块数",targetCnt,n->action("setCoil",b.id,idx,(int)Math.round(n))),itemId);
                    row("仅切换线圈计算效率（不计入清单，0 块）",MUTED,"",()->action("setCoil",b.id,idx,0),itemId);
                    row("返回线圈列表",()->coilPicker(b));
                };
                row(label,col,tipText,pick,itemId);
            }
            row("返回节点设置",()->configure(b));
        },"coils",b.id);
    }
    void special(Box b){
        menu("专用参数   /   仅对应机型生效");
        for(String pair:("hatchCount:同档供电仓数量:1 fusionHatches:聚变能源仓:16 availableCwu:可用算力:1 labUpgrade:实验室升级:0 swarmCount:蜂群数量:1 steamOC:蒸汽超频:0 elevatorTier:电梯等级:8 moduleTier:模块等级:1 robotCount:机器人:0 batchSize:批处理份数:1 minimumTicks:最低耗时:20 extraThreads:额外线程:0 astralArrays:星阵等级:0 astralArrayCount:嵌入星阵数:0 rotorPower:转子功率:100 rotorEfficiency:转子效率:100").split(" ")){
            var p=pair.split(":");String k=p[0];double old=b.d.has(k)?num(b.d,k):Double.parseDouble(p[2]);
            if(k.equals("batchSize")&&s(b.d,"machineId").equals("gtceu:advanced_multi_smelter")){
                command("ui:wrench","批处理份数",b.d.has(k)?fmt(old):"自动 · 线圈上限",BLUE,"",()->number("批处理份数（0 恢复自动）",b.d.has(k)?old:0,n->patch(b,k,n)));
                continue;
            }
            if(k.equals("hatchCount")){
                if(num(b.info,"energyMax")>=2||num(b.info,"laserMax")>=2)
                    row(p[1]+"     "+fmt(old),()->choose(p[1],new String[]{"1","2"},v->patch(b,k,Integer.parseInt(v))));
                continue;
            }
            if(k.equals("fusionHatches")&&(!yes(b.info,"fixed")||!yes(b.info,"multi")))continue;
            command("ui:wrench",p[1],b.d.has(k)?fmt(old):"默认  "+fmt(old),BLUE,"",()->number(p[1],old,n->patch(b,k,n)));
        }
        for(String pair:new String[]{"oxygenBoost:供氧增压","heatCapacitor:热容","allowEstimate:允许基础估算"}){
            var p=pair.split(":");command(yes(b.d,p[0])?"ui:check":"ui:wrench",p[1],yes(b.d,p[0])?"已开启":"已关闭",yes(b.d,p[0])?TEAL:MUTED,"",()->patch(b,p[0],!yes(b.d,p[0])));
        }
        row("蒸汽超频恢复自动",()->patch(b,"steamOC",-1));
        row("PCB 蜂群    "+s(b.d,"pcbSwarm"),()->choose("蜂群",new String[]{"gold","vibranium"},v->patch(b,"pcbSwarm",v)));
    }
    void utilities(){
        menu("添加非配方节点");
        command("ui:tag","工艺便签","记录工艺说明",GOLD,"",()->ask("输入便签内容","",v->action("addStickyNote",center(),Map.of("body",v))));
        command("ui:bolt","发电机 / 无线电网","设置发电功率",TEAL,"",()->number("发电功率 EU/t",8192,n->action("addUtilityNode",Map.of("utilityKind","generator","resourceKind","power","resourceId","gtceu:eu","ratePerSec",n),center())));
        command("ui:nodes","物料节点","供应源、目标或销毁",BLUE,"先选择物料",()->search(""));
    }
    void library(){
        menu("规划库   /   自动保存在游戏目录 gtl-planner");
        command("ui:plus","新建产线","空白画布",TEAL,"",()->ask("新建产线","",v->action("createPlan",v)));
        command("ui:swap","导入 / 导出","JSON 与剪贴板",BLUE,"",this::files);
        command("ui:book","载入示例","PTFE、铂系、拉多 X",GOLD,"",()->{
            menu("新建示例方案");row("聚四氟乙烯 · PTFE 闭环",()->action("loadPresetPlan","ptfe"));
            row("铂系金属处理核心线",()->action("loadPresetPlan","platinum"));
            row("拉多 X · 七步并行回流",TEAL,"1440 L/s，使用大型机器。开机先备拉多 X 气，稳态补原油。",()->action("loadPresetPlan","radox"),null);
            row("拉多 X · 双量子操纵者",BLUE,"1440 L/s，需外供其他原料和非消耗工具，详见节点。",()->action("loadPresetPlan","radoxQft"),null);
            row("拉多 X · 旧版设备对照",()->action("loadPresetPlan","radoxClassic"));
            row("完整铂系产线 · 65 个机器节点",()->action("example"));
        });
        section("当前方案  /  "+s(plan,"name"));
        command("ui:tag","重命名","",WHITE,"",()->ask("重命名",s(plan,"name"),v->{if(!v.isBlank())action("renamePlan",s(plan,"id"),v);}));
        command("ui:copy","复制方案","",WHITE,"",()->action("duplicatePlan",s(plan,"id")));
        if(arr(state,"plans").size()>1)command("ui:trash","删除方案","",RED,"",()->{menu("确定删除 "+s(plan,"name")+"？");row("取消",this::library);row("确认删除",RED,"",()->action("deletePlan",s(plan,"id")),null);});
        section("我的方案  /  "+arr(state,"plans").size());
        for(var item:arr(state,"plans")){
            var p=item.getAsJsonObject();boolean here=s(p,"id").equals(s(plan,"id"));
            card(TILE,s(p,"name"),s(p,"size")+" 节点",here?"当前":"",here?TEAL:WHITE,"",()->action("switchPlan",s(p,"id")),here?"ui:check":"ui:folder",null,-1);
        }
    }
    void files(){
        menu("交换方案   /   可与网页版 v3 JSON 互通");
        command("ui:export","导出文件","gtl-planner/exports",BLUE,"",()->query(v->{
            try{String file="GTL-"+DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss-SSS").format(LocalDateTime.now())+".json";
                RuntimeEngine.atomic(Session.DIR.resolve("exports").resolve(file),s(v,"text").getBytes(java.nio.charset.StandardCharsets.UTF_8));
                closePanel();notice("已保存至 gtl-planner/exports/"+file);
            }catch(Exception e){closePanel();notice(e.toString());}
        },"export"));
        command("ui:copy","复制 JSON","写入剪贴板",TEAL,"",()->query(v->{f_96541_.f_91068_.m_90911_(s(v,"text"));closePanel();notice("已复制当前方案");},"export"));
        command("ui:import","导入 JSON","读取剪贴板",GOLD,"",()->{String v=f_96541_.f_91068_.m_90876_();if(v.length()>8000000){notice("文件过大");return;}action("import",v);});
        info("将 JSON 放在游戏目录 gtl-planner/imports 后重新打开此页，或直接拖入窗口");
        for(String dir:new String[]{"imports","exports"}){
            try{Path folder=Files.createDirectories(Session.DIR.resolve(dir));try(var paths=Files.list(folder)){
                paths.filter(p->p.toString().toLowerCase(Locale.ROOT).endsWith(".json")).sorted(Comparator.reverseOrder()).limit(100)
                    .forEach(p->command("ui:book",p.getFileName().toString(),dir,WHITE,p.toString(),()->action("file",p.toString())));
            }}catch(Exception e){info(e.toString());}
        }
    }
    void find(){
        ask("定位节点   /   机型、物料、标签或配方 ID","",this::findRows);input.m_94151_(this::findRows);findRows("");
    }
    void findRows(String q){
        grid.clear();scroll=0;
        for(Box b:boxes.values()){
            String label=s(b.info,"name")+"   "+s(b.d,"recipeId")+" "+s(b.d,"body"),keys="";
            for(String side:List.of("input","output"))for(var k:arr(b.info,side))keys+=" "+name(k.getAsString());
            if((label+keys).toLowerCase(Locale.ROOT).contains(q.toLowerCase(Locale.ROOT)))card(TILE,s(b.info,"name"),s(b.d,"recipeId")+" "+s(b.d,"body"),"",WHITE,label,()->focus(b.id),b.d.has("machineId")?s(b.d,"machineId"):"minecraft:paper",null,-1);
        }
    }
    void bom(){bom(0);}
    void bom(int page){
        boolean expActive=yes(expansion,"active");
        boolean incremental=bomIncrementalOverride!=null?bomIncrementalOverride.booleanValue():expActive;
        if(!expActive&&bomIncrementalOverride!=null&&bomIncrementalOverride){
            // If user explicitly clicks "本次新增" when no expansion context exists yet, open expansion preview first
            bomIncrementalOverride=Boolean.TRUE;
            pendingOpenBom=true;
            action("openExpansionPreview");
            return;
        }
        JsonObject incObj=expActive?o(expansion,"incrementalBom"):new JsonObject();
        JsonObject fullObj=expActive?o(expansion,"fullBom"):new JsonObject();
        JsonArray activeItems=incremental?arr(incObj,"partsToCraft"):(expActive?arr(fullObj,"items"):arr(state,"bomItems"));
        int maxSlots=Ae2OrderBridge.maxInputSlots();
        Ae2OrderBridge.OrderPreview preview=Ae2OrderBridge.previewOrder(activeItems,maxSlots);
        List<Ae2OrderBridge.OrderEntry> orderEntries=preview.entries();
        int totalPages=Math.max(1,preview.totalPages());
        boolean incomplete=expActive&&(yes(expansion,"hasUnknownBuilt")||!yes(expansion,"postVerified"));
        boolean canConfirm=!incomplete&&(incremental?yes(expansion,"canConfirmOrder"):!orderEntries.isEmpty());
        String blockReason=(incremental||incomplete)?s(expansion,"orderBlockReason"):(orderEntries.isEmpty()?"当前产线暂无可下单的机器或仓室（建造台数为 0）。":"");

        String viewTag=incremental?"本次新增":"整线总量";
        String machineSummary=incremental&&expActive
            ?("新增 +"+fmt(num(expansion,"totalAdded"))+" 台（已建 "+fmt(num(expansion,"totalBuiltKnown"))+" → "+fmt(num(expansion,"totalExpanded"))+" 台）")
            :("整线 "+fmt(expActive?num(expansion,"totalExpanded"):num(solve,"totalMachineCount"))+" 台");
        menu("建造与仓室清单   /   "+viewTag+"    "+machineSummary);
        StringBuilder list=new StringBuilder("# "+s(plan,"name")+" ["+viewTag+"]\n");
        grid.tabs.add(new MenuGrid.Tab("本次新增","ui:rocket",incremental,"切换到本次扩产新增清单，仅含增量与升级补造",()->{bomIncrementalOverride=true;bom(page);}));
        grid.tabs.add(new MenuGrid.Tab("整线总量","ui:box",!incremental,"切换到整条产线全量建造清单",()->{bomIncrementalOverride=false;bom(page);}));
        String[] pages={"部件与订单","净流量","配仓说明"};
        String[] icons={"ui:bom","ui:flow","ui:book"};
        for(int i=0;i<pages.length;i++){
            int chosen=i;
            grid.tabs.add(new MenuGrid.Tab(pages[i],icons[i],page==i,"查看"+pages[i],()->bom(chosen)));
        }
        stat("ui:bom","物品种类",preview.itemTypes()+" 种",BLUE,-1);
        stat("ui:box","订单合计",preview.totalPieces()+" 件",TEAL,-1);
        stat("ui:book","AE2 样板",preview.totalPages()+" 页   每页最多 "+preview.slotsPerPage()+" 种",GOLD,-1);
        if(expActive){
            command("ui:rocket","智能扩产","查看缺口与顺序",BLUE,"返回扩产预览工作台",this::expansionPanel);
            if(!incomplete&&!yes(expansion,"isPreview")&&(yes(expansion,"pendingBuild")||num(expansion,"totalAdded")>0))
                command("ui:check","确认建成","更新已建台数",GOLD,"仅在游戏内已建成时使用，将各工序更新为扩建后台数并清除待建标记",()->actionKeepBom("confirmExpansionBuilt"));
        }
        if(!yes(expansion,"isPreview"))
            command("ui:wrench","补齐默认配仓","未配仓机器与线圈",BLUE,"按各多方块电压和结构补齐能源仓或激光仓、自动维护仓与线圈块数",()->actionKeepBom("autoFillHatches",null,MultiblockThumb.knownCoilCounts()));
        command("ui:copy","复制清单","含工序来源",TEAL,"复制 Markdown 格式清单与工序溯源",()->{f_96541_.f_91068_.m_90911_(list.toString());closePanel();notice("清单已复制");});
        String pageSummary=preview.itemTypes()==0?"0 种物品 · 0 件（零新增不生成空订单）"
            :(preview.itemTypes()+" 种物品 · 合计 "+preview.totalPieces()+" 件 · 共 "+preview.totalPages()+" 页（每页最多 "+preview.slotsPerPage()+" 种）");
        String scope=incremental?"已安装设备按工序扣除，未扣除 AE 仓库库存。":"包含全部已建设备，未扣除 AE 仓库库存。只补造缺口请切到「本次新增」。";
        list.append("- 订单预览: ").append(pageSummary).append("\n");
        list.append("- 库存口径: ").append(scope).append("\n");

        boolean termOpen=Ae2OrderBridge.hasOpenPatternTerminal();
        if(!canConfirm){
            list.append("- 暂不可下单 ").append(blockReason).append("\n");
            boolean unknown=expActive&&yes(expansion,"hasUnknownBuilt");
            note(unknown?"ui:warning":"ui:lock",(unknown?"填写已建台数  ·  ":"")+blockReason,unknown?GOLD:MUTED,blockReason,unknown?this::promptFillBuiltMenu:null);
        }else if(termOpen&&!orderEntries.isEmpty()){
            for(int p=0;p<totalPages;p++){
                final int pageIdx=p;
                int pCount=Math.min(preview.slotsPerPage(),orderEntries.size()-p*preview.slotsPerPage());
                String pageTag=totalPages>1?"（第 "+(p+1)+"/"+totalPages+" 页 · "+pCount+" 种）":"（"+pCount+" 种）";
                String bookKind=incremental?"AE2 扩产订单书样板":"AE2 产线订单书样板";
                card(WIDE,"写入终端",bookKind,pageTag,TEAL,
                    "将本页 "+pCount+" 种物品填入处理样板输入，输出为命名订单书",
                    ()->{
                        var res=Ae2OrderBridge.fillPatternTerminal(s(plan,"name"),activeItems,pageIdx,false,incremental,canConfirm,blockReason);
                        notice(res.message());
                        if(res.ok()&&returnScreen!=null)m_7379_();
                    },"minecraft:written_book","minecraft:written_book",-1);
                card(WIDE,"写入并直接编码",bookKind,pageTag,GOLD,
                    "填入处理样板后立即触发编码（需在终端放入空白样板）",
                    ()->{
                        var res=Ae2OrderBridge.fillPatternTerminal(s(plan,"name"),activeItems,pageIdx,true,incremental,canConfirm,blockReason);
                        notice(res.message());
                        if(res.ok()&&returnScreen!=null)m_7379_();
                    },"minecraft:written_book","minecraft:written_book",-1);
            }
        }

        if(incremental&&expActive){
            JsonArray removed=arr(incObj,"partsRemoved");
            boolean confirmReuse=yes(incObj,"confirmReuseRemoved");
            int potReuse=(int)num(incObj,"potentialCrossReuseCount");
            if(!removed.isEmpty()||confirmReuse){
                String reuseToggle=(confirmReuse?"✓ 已确认":"○ 未确认")+"将升级换下部件抵扣跨工序同型号补造需求"
                    +(potReuse>0&&!confirmReuse?"（可抵扣 "+potReuse+" 件，默认不自动抵扣）":"");
                command("ui:swap","跨工序复用",confirmReuse?"已开启":"关闭 · 可抵扣 "+potReuse+" 件",confirmReuse?TEAL:GOLD,reuseToggle,
                    ()->actionKeepBom("setExpansionConfirmReuse",!confirmReuse));
            }
        }

        String[][] cats={{"machine","机器本体"},{"energy","能源仓"},{"laser","激光仓"},{"maintenance","维护仓"},{"coil","线圈"},{"parallel","并行控制仓"}};
        for(String[] cat:cats){
            List<JsonObject> group=new ArrayList<>();
            for(var el:activeItems){
                JsonObject it=el.getAsJsonObject();
                if(cat[0].equals(s(it,"category")))group.add(it);
            }
            if(group.isEmpty())continue;
            String secTitle=(incremental?"本次新增 · ":"")+cat[1];
            section(secTitle+"  /  "+group.size()+" 种");
            list.append("\n## ").append(secTitle).append("\n");
            int col="energy".equals(cat[0])?GOLD:"laser".equals(cat[0])?BLUE:"maintenance".equals(cat[0])?TEAL:"coil".equals(cat[0])?0xffff9e5e:WHITE;
            for(JsonObject it:group){
                String iid=s(it,"id"),trace=s(it,"traceText");
                String t=it.get("count").getAsLong()+" × "+s(it,"name")+(trace.isEmpty()?"":"   ← "+trace);
                JsonArray srcs=arr(it,"sources");
                String firstNode=!srcs.isEmpty()?s(srcs.get(0).getAsJsonObject(),"nodeId"):"";
                Runnable locate=(!firstNode.isEmpty()&&boxes.containsKey(firstNode))?()->focus(firstNode):null;
                String rTip=s(it,"name")+" ("+iid+")"+(trace.isEmpty()?"":"\n来源工序: "+trace)+(locate!=null?"\n点击定位对应工序卡片":"");
                card(TILE,s(it,"name"),trace.isEmpty()?iid:trace,"×"+it.get("count").getAsLong(),col,rTip,locate,iid,iid,-1);
                list.append("- ").append(it.get("count").getAsLong()).append(" × ").append(s(it,"name")).append(" (`").append(iid).append("`)")
                    .append(trace.isEmpty()?"":" — 来源: "+trace).append("\n");
            }
        }

        if(incremental&&expActive){
            JsonArray reusable=arr(incObj,"partsReusable");
            if(!reusable.isEmpty()){
                section("可复用部件    已保留或已确认，无需重造");
                list.append("\n## 可复用部件\n");
                for(var el:reusable){
                    JsonObject it=el.getAsJsonObject();
                    String iid=s(it,"id"),trace=s(it,"traceText");
                    String t=it.get("count").getAsLong()+" × "+s(it,"name")+(trace.isEmpty()?"":"   ← "+trace);
                    card(TILE,s(it,"name"),trace.isEmpty()?iid:trace,"×"+it.get("count").getAsLong(),TEAL,iid+"\n"+trace,null,iid,iid,-1);
                    list.append("- ").append(t).append(" (`").append(iid).append("`)\n");
                }
            }
            JsonArray removed=arr(incObj,"partsRemoved");
            if(!removed.isEmpty()){
                section("升级换下    未确认复用时不抵扣");
                list.append("\n## 升级换下的部件\n");
                for(var el:removed){
                    JsonObject it=el.getAsJsonObject();
                    String iid=s(it,"id"),trace=s(it,"traceText");
                    String t=it.get("count").getAsLong()+" × "+s(it,"name")+(trace.isEmpty()?"":"   ← "+trace);
                    card(TILE,s(it,"name"),trace.isEmpty()?iid:trace,"×"+it.get("count").getAsLong(),MUTED,iid+"\n"+trace,null,iid,iid,-1);
                    list.append("- ").append(t).append(" (`").append(iid).append("`)\n");
                }
            }
        }

        int notesStart=rows.size();
        note("ui:info",scope,MUTED,"",null);
        if(!termOpen&&!orderEntries.isEmpty())info("AE2 一键下单：打开 ME 样板编码终端后点击左上角「GTL订单」即可写入假合成书样板");
        JsonArray uncov=expActive?arr(incremental?incObj:fullObj,"uncoveredNotes"):new JsonArray();
        if(!uncov.isEmpty()){
            section("另行准备的结构件与配仓提醒");
            list.append("\n## 未覆盖结构件说明\n");
            for(var uEl:uncov){
                String noteLine=uEl.getAsString();
                note("ui:warning",noteLine,GOLD,"",null);
                list.append("- ").append(noteLine).append("\n");
            }
        }else{
            info("【未覆盖结构件说明】 多方块外壳、框架、输入/输出仓与总线、消声仓及管线未计入，请另行准备。");
        }

        int flowsStart=rows.size();
        for(String side:List.of("netInputs","netOutputs")){
            String label=side.equals("netInputs")?"净输入":"净输出";section(label+"  /  "+arr(solve,side).size()+" 种");list.append("\n## ").append(label).append("\n");
            for(var line:arr(solve,side)){
                var e=line.getAsJsonObject();String k=s(e,"key");double absRate=Math.abs(num(e,"netPerSec"));
                String exact=rate(k,absRate),shortVal=formatWireLabel(k,absRate,unit),t=name(k)+"   "+exact;
                card(TILE,name(k),shortVal,side.equals("netInputs")?"入":"出",side.equals("netInputs")?BLUE:TEAL,name(k)+"  "+exact+"\n"+k+"\n点击设定目标或供料策略",()->resource(k,null,false),k,k,-1);
                list.append("- ").append(t).append("\n");
            }
        }
        // Filter only the visible cards. Export and terminal payloads stay complete.
        if(page==0){
            rows.subList(notesStart,rows.size()).clear();
            if(!activeItems.isEmpty()){
                final JsonArray chartItems=activeItems;
                final long totalPcs=preview.totalPieces();
                listChartH=68;
                listChartDraw=rect->{
                    int x=rect[0],y=rect[1],w=rect[2],h=rect[3];
                    int gap=6,lw=(w-gap)/2,rw=w-gap-lw;
                    box(x,y,lw,h,0xff222e3c,0xff10161f);
                    UiCharts.drawDonutBlock(this,inlineDonut,x+4,y+2,lw-8,h-4,
                        buildBomCategorySlices(chartItems),totalPcs+"件","构成","暂无部件");
                    box(x+lw+gap,y,rw,h,0xff222e3c,0xff10161f);
                    UiCharts.drawHorizontalBars(this,x+lw+gap+4,y+3,rw-8,h-6,
                        buildBomTopBars(chartItems),"暂无部件");
                };
            }
        }
        if(page==1){
            rows.subList(0,flowsStart).clear();
            listChartH=74;
            listChartDraw=rect->{
                int x=rect[0],y=rect[1],w=rect[2],h=rect[3];
                int gap=6,lw=(w-gap)/2,rw=w-gap-lw;
                box(x,y,lw,h,0xff222e3c,0xff10161f);
                text("净产出 Top (/"+units[unit]+")",x+7,y+4,TEAL);
                UiCharts.drawHorizontalBars(this,x+4,y+15,lw-8,h-17,buildFlowBars("netOutputs",0,true),"无净产出");
                box(x+lw+gap,y,rw,h,0xff222e3c,0xff10161f);
                text("净输入 Top (/"+units[unit]+")",x+lw+gap+7,y+4,GOLD);
                UiCharts.drawHorizontalBars(this,x+lw+gap+4,y+15,rw-8,h-17,buildFlowBars("netInputs",0,false),"无净输入");
            };
        }
        if(page==2){
            rows.subList(flowsStart,rows.size()).clear();
            rows.subList(0,notesStart).clear();
        }
    }
    void builtCountMenu(Box b){
        var d=b.d;var z=b.z;
        boolean hasBuilt=hasNum(d,"builtCount");
        int ceil=(int)Math.round(num(z,"ceilMachineCount"));
        menu(s(b.info,"name")+"   /   已建台数上限（产能模式）");
        info("当前已建上限: "+(hasBuilt?fmt(num(d,"builtCount"))+" 台":"未设（不限）")+"   ·   当前理论 "+fmt(num(z,"machineCount"))+" 台 / 实建 "+ceil+" 台");
        row("输入已建台数（支持 0 台，允许部分负载）",AMBER,"",
            ()->number("已建机器台数（支持 0 台，允许部分负载）",hasBuilt?num(d,"builtCount"):Math.max(1,ceil),n->patch(b,"builtCount",n)),null);
        if(ceil>0)row("按当前建议台数填入（"+ceil+" 台）",TEAL,"",()->patch(b,"builtCount",ceil),null);
        if(hasBuilt)row("清除已建上限（恢复不限）",RED,"",()->patch(b,"builtCount",null),null);
        if(!isCapacityMode(solve))row("切换到「按已建台数算最大产能」模式",GOLD,"按全部机器已建台数上限求解最大产出、利用率和瓶颈",()->action("setSolveMode","capacity",true),null);
        row("返回节点设置",()->configure(b));
    }
    void capacityPanel(){
        boolean capMode=isCapacityMode(solve);
        JsonObject basis=o(solve,"basis");
        JsonObject cap=o(solve,"capacity");
        menu("配平依据与产能分析   /   "+basisShortLabel(solve));

        boolean anyBuilt=boxes.values().stream().anyMatch(b->s(b.d,"nodeType").equals("machine")&&hasNum(b.d,"builtCount"));
        command("ui:rocket","智能扩产","查看增产方案",GOLD,"预览缺口、扩建顺序、升级对比与增量清单，保留原方案",this::startOrOpenExpansion);
        if(capMode)command("ui:wrench","切回配平","按目标或锁定",TEAL,"保留已建记录，按目标产量或满载锁定反推台数",()->action("setSolveMode","balance",false));
        else command("ui:gauge","测最大产能",anyBuilt?"按已建台数":"自动填入建议台数",AMBER,
            anyBuilt?"按已建台数上限求解最大产出、利用率和瓶颈":"首次进入将自动按建议填入全部已建台数，可右键逐机修改",()->action("setSolveMode","capacity",true));
        command("ui:check","填入已建","采用全部建议值",BLUE,"按当前建议台数覆盖所有已建上限，可 Ctrl + Z 撤销",()->action("fillBuiltFromSolved"));
        if(anyBuilt)command("ui:trash","清空上限","全部工序",RED,"清除全部已建台数，可 Ctrl + Z 撤销",()->action("clearBuiltCounts"));
        if(!capMode&&!s(basis,"detail").isBlank())note("ui:target",s(basis,"detail"),MUTED,"",null);
        if(capMode){
            stat("ui:box","已建设备",fmt(num(cap,"totalBuiltMachines"))+" 台",BLUE,-1);
            stat("ui:bolt","有效运行",fmt(num(cap,"totalEffectiveMachines"))+" 台",TEAL,-1);
            stat("ui:gauge","平均利用率",formatPercent(num(cap,"avgUtilization")),GOLD,num(cap,"avgUtilization"));
            if(yes(cap,"unbounded")){
                row("产能未受上限约束：请先为关键工序填入已建台数",RED,"点击上方「填入已建」可立即初始化",null,null);
            }
            if(!arr(cap,"primaryOutputs").isEmpty())section("最高净产");
            for(var el:arr(cap,"primaryOutputs")){
                JsonObject oRow=el.getAsJsonObject();
                String k=s(oRow,"key");
                String line="最高净产  "+name(k)+"   "+rate(k,num(oRow,"ratePerSec"));
                boolean def=hasDeficit(oRow);
                if(hasNum(oRow,"targetRate")){
                    double tr=num(oRow,"targetRate"),net=num(oRow,"ratePerSec");
                    if(def)line+="   （目标 "+rate(k,tr)+" · 缺口 "+rate(k,num(oRow,"deficit"))+"）";
                    else line+="   （目标 "+rate(k,tr)+" · 达标 +"+rate(k,Math.max(0,net-tr))+"）";
                }
                String status=hasNum(oRow,"targetRate")?(def?"缺 "+formatWireLabel(k,num(oRow,"deficit"),unit):"达标"):"";
                card(hasNum(oRow,"targetRate")?WIDE:arr(cap,"primaryOutputs").size()==4?ACTION:TILE,name(k),formatWireLabel(k,num(oRow,"ratePerSec"),unit),status,
                    def?RED:TEAL,line+"\n"+k,()->resource(k,null,false),k,k,-1);
            }
            JsonArray bns=arr(cap,"bottlenecks");
            if(!bns.isEmpty()){
                section("瓶颈  /  "+bns.size()+" 处    点击定位");
                for(var el:bns){
                    JsonObject bn=el.getAsJsonObject();
                    String bKind=s(bn,"kind"),bid=s(bn,"id"),blabel=s(bn,"label");
                    if("machine".equals(bKind)){
                        double bc=num(bn,"builtCount");
                        String desc="瓶颈机器  "+blabel+"   已建 "+fmt(bc)+" 台 · 利用率 "+formatPercent(num(bn,"utilization"));
                        Box machine=boxes.get(bid);
                        card(WIDE,blabel,"已建 "+fmt(bc)+" 台",formatPercent(num(bn,"utilization")),RED,desc+"\n点击定位该瓶颈工序",()->focus(bid),machine==null?"minecraft:anvil":s(machine.d,"machineId"),null,-1);
                    }else{
                        String desc="瓶颈原料  "+blabel+"   供给上限 "+rate(bid,num(bn,"limit"))+" · 利用率 "+formatPercent(num(bn,"utilization"));
                        card(WIDE,blabel,"供给上限 "+rate(bid,num(bn,"limit")),formatPercent(num(bn,"utilization")),RED,desc+"\n点击调整供给上限",()->resource(bid,null,false),bid,bid,-1);
                    }
                }
            }
        }
        List<Box> mList=new ArrayList<>();
        for(Box b:boxes.values())if(s(b.d,"nodeType").equals("machine"))mList.add(b);
        mList.sort((a,b)->{
            int bnCmp=Boolean.compare(yes(b.z,"isBottleneck"),yes(a.z,"isBottleneck"));
            if(bnCmp!=0)return bnCmp;
            return Double.compare(num(b.z,"utilization"),num(a.z,"utilization"));
        });
        if(!mList.isEmpty()){
            listChartH=82;
            listChartDraw=rect->{
                int x=rect[0],y=rect[1],w=rect[2],h=rect[3];
                int gap=6,lw=(w-gap)*54/100,rw=w-gap-lw;
                box(x,y,lw,h,0xff222e3c,0xff10161f);
                text("工序负载对比",x+7,y+4,BLUE);
                UiCharts.drawVerticalColumns(this,x+4,y+15,lw-8,h-17,buildLoadColumns(),"暂无机器");
                box(x+lw+gap,y,rw,h,0xff222e3c,0xff10161f);
                text("耗电占比",x+lw+gap+7,y+4,GOLD);
                String[] center={"0","EU/t"};
                List<UiCharts.Slice> pSlices=buildPowerDonutSlices(center);
                UiCharts.drawDonutBlock(this,inlineDonut,x+lw+gap+4,y+14,rw-8,h-16,pSlices,center[0],center[1],"无耗电");
            };
            section((capMode?"设备利用率":"工序负载")+"  /  "+mList.size()+" 道工序    点击定位");
            for(Box b:mList){
                JsonObject ph=o(b.z,"physics");
                boolean bn=yes(b.z,"isBottleneck"),pin=hasNum(b.d,"pinnedCount"),hb=hasNum(b.d,"builtCount");
                double u=num(b.z,"utilization");
                String tag=!yes(ph,"valid")?"[异常] ":bn?"[瓶颈] ":pin?"[满载锁] ":"";
                String cntPart=capMode&&hb?(fmt(num(b.z,"machineCount"))+"/"+fmt(num(b.d,"builtCount"))+"台"):(fmt(num(b.z,"machineCount"))+"/"+fmt(num(b.z,"ceilMachineCount"))+"台");
                String line=tag+s(b.info,"name")+"   "+formatPercent(u)+"  ("+cntPart+")  ·  "+parallelLabel(ph);
                int col=!yes(ph,"valid")||bn?RED:u>=0.90?GOLD:u>0?TEAL:MUTED;
                String machine=s(b.d,"machineId");
                String product="",productKey="";
                for(var out:arr(b.info,"output"))if(!"power".equals(out.getAsString())){
                    productKey=out.getAsString();product="  ·  "+name(productKey);break;
                }
                card(METER,tag+s(b.info,"name")+product,(capMode&&hb?"运行 / 已建  ":"理论 / 建议  ")+cntPart+"    "+parallelLabel(ph),
                    formatPercent(u),col,line+product+"\n"+s(b.d,"recipeId")+"\n点击定位机器卡片",()->focus(b.id),machine,productKey.isEmpty()?machine:productKey,u);
            }
        }else info("暂无机器工序，请先添加配方。");
    }
    void startOrOpenExpansion(){
        if(yes(expansion,"active")&&(yes(expansion,"isPreview")||yes(expansion,"pendingBuild"))){
            expansionPanel();
        }else{
            pendingOpenExpansion=true;
            savedExpansionScroll=0;
            action("openExpansionPreview");
        }
    }
    void expansionPanel(){
        if(!yes(expansion,"active")){
            pendingOpenExpansion=true;
            savedExpansionScroll=0;
            action("openExpansionPreview");
            return;
        }
        boolean prev=yes(expansion,"isPreview"),pend=yes(expansion,"pendingBuild");
        String tag=prev?"预览草稿 · 不改写原方案":pend?"已存扩建方案 · 待确认建成":"已建产线扩产对照";
        menu("智能扩产规划   /   "+tag);
        panelMode=PanelMode.EXPANSION;
        rebuildExpansionRows();
    }
    void promptPreviewTargetsMenu(){
        JsonArray ts=arr(expansion,"targets");
        menu("修改扩产目标净产量   /   仅作用于扩产预览，不改写原方案");
        if(ts.isEmpty()){
            info("当前方案尚未设定目标产物，请从下方净产出物料中选择一项设定扩产目标：");
            for(var rEl:arr(solve,"netOutputs")){
                JsonObject r=rEl.getAsJsonObject();String k=s(r,"key");
                double cur=Math.max(1,num(r,"netPerSec"))*multipliers[unit];
                row("设定 "+name(k)+" 目标净产量…",TEAL,k,
                    ()->number("扩产目标 · "+name(k)+" (/"+units[unit]+")",cur,n->{pendingOpenExpansion=true;action("setPreviewTarget",kind(k),rid(k),n/multipliers[unit]);}),k);
            }
        }else{
            for(var tEl:ts){
                JsonObject t=tEl.getAsJsonObject();String k=s(t,"key");
                double curTar=num(t,"targetRate")*multipliers[unit];
                double curMax=num(t,"currentMaxRate");
                row(s(t,"name")+"   目标 "+rate(k,num(t,"targetRate"))+"（现有上限 "+rate(k,curMax)+"）",TEAL,
                    "点击输入新目标净产量（预览期间不改写原方案）",
                    ()->number("扩产目标 · "+s(t,"name")+" (/"+units[unit]+"，0 移除)",curTar,n->{pendingOpenExpansion=true;action("setPreviewTarget",kind(k),rid(k),n/multipliers[unit]);}),k);
            }
            for(var rEl:arr(solve,"netOutputs")){
                JsonObject r=rEl.getAsJsonObject();String k=s(r,"key");
                boolean exists=false;for(var tEl:ts)if(k.equals(s(tEl.getAsJsonObject(),"key")))exists=true;
                if(!exists){
                    double cur=Math.max(1,num(r,"netPerSec"))*multipliers[unit];
                    row("+ 新增多目标核验："+name(k),BLUE,k,
                        ()->number("新增扩产目标 · "+name(k)+" (/"+units[unit]+")",cur,n->{pendingOpenExpansion=true;action("setPreviewTarget",kind(k),rid(k),n/multipliers[unit]);}),k);
                }
            }
        }
        row("返回智能扩产面板",this::expansionPanel);
    }
    void promptFillBuiltMenu(){
        boolean prev=yes(expansion,"isPreview");
        menu("填写或批量初始化已建台数   /   "+(prev?"扩产预览（不改原方案）":"当前扩建方案"));
        command("ui:check","填入建议台数","按原方案配平",TEAL,"例如原方案按 1000 L/s 配平建好 9 台，一键填入后再调高扩产目标",
            ()->actionKeepExpansion("fillPreviewBuiltCounts","from_current_balance"));
        command("ui:box","未填设为 0","标记为未建",AMBER,"0 表示确实未建，补齐后即可消除未知状态并生成确定订单",
            ()->actionKeepExpansion("fillPreviewBuiltCounts","zero_unknown"));
        command("ui:trash","全部清空","标记为未知",RED,"空值表示未知，系统将提示补填并给出估算台数范围",
            ()->actionKeepExpansion("fillPreviewBuiltCounts","clear"));
        section("逐工序修改已建台数    输入 0 表示未建");
        JsonObject eNodes=o(expansion,"nodes");
        for(Box b:boxes.values()){
            if(!s(b.d,"nodeType").equals("machine"))continue;
            JsonObject en=o(eNodes,b.id);
            boolean known=yes(en,"builtKnown");
            double bc=num(en,"builtCount"),req=num(en,"requiredCount");
            String status=known?(fmt(bc)+" 台"+(bc==0?"（未建）":"")):"未填（未知）";
            tile(s(en,"machineId"),s(en,"stepName"),"已建 "+status+"  →  需 "+fmt(req)+" 台",known?WHITE:GOLD,
                "点击修改此工序已建台数（预览中不改写原方案）",
                ()->number("已建台数 · "+s(en,"stepName")+"（0 表示未建）",known?bc:req,n->{pendingOpenExpansion=true;action("setPreviewBuiltCount",b.id,n);}));
        }
        row("返回智能扩产面板",this::expansionPanel);
    }
    void promptFocusStepMenu(){
        menu("选择要对比「加机器 vs 升级设备」的受限工序");
        JsonObject eNodes=o(expansion,"nodes");
        String curFocus=s(expansion,"focusNodeId");
        for(Box b:boxes.values()){
            if(!s(b.d,"nodeType").equals("machine"))continue;
            JsonObject en=o(eNodes,b.id);
            boolean isCur=b.id.equals(curFocus);
            boolean isBn=yes(o(en,"currentCapUtil"),"isBottleneck");
            String tag=(isCur?"● ":"  ")+s(en,"stepName")+"   ["+s(en,"deltaText")+"]"+(isBn?"  ★当前瓶颈":"");
            row(tag,isBn?RED:(isCur?TEAL:WHITE),"点击查看该工序支持的加机、升压、提高单机并行与换线圈方案",
                ()->{expansionTab=2;actionKeepExpansion("setExpansionFocusNode",b.id);},s(en,"machineId"));
        }
        row("返回智能扩产面板",this::expansionPanel);
    }
    void promptSaveExpansion(){
        String defName=s(plan,"name")+" · 扩产";
        JsonArray ts=arr(expansion,"targets");
        if(!ts.isEmpty()){
            JsonObject t0=ts.get(0).getAsJsonObject();
            defName=s(plan,"name")+" · 扩产 "+formatRate(s(t0,"key"),num(t0,"targetRate"),unit);
        }
        ask("另存为扩建方案（保留原方案不变，计划新增与已建记录分开）",defName,v->{
            bomIncrementalOverride=Boolean.TRUE;
            action("saveExpansionAsNewPlan",v);
        });
        info("确认后将新建独立扩建方案，原方案保持完全不变；待游戏内建造完成后再点「确认建成」更新已建台数。");
    }
    void rebuildExpansionRows(){
        expRows.clear();
        if(!yes(expansion,"active"))return;
        JsonArray ts=arr(expansion,"targets");
        JsonArray locks=arr(expansion,"lockConflicts");
        JsonArray extSf=arr(expansion,"externalShortfalls");
        boolean hasUnk=yes(expansion,"hasUnknownBuilt"),ver=yes(expansion,"postVerified"),allMet=yes(expansion,"allPostTargetsMet");

        if(expansionTab==0){
            // Tab 0: Overview gaps, multi-target checks, alerts, and gain-ranked expansion sequence
            String candTitle=s(expansion,"selectedCandidateTitle");
            String totSub=hasUnk
                ?("含 "+arr(expansion,"unknownBuiltNodeIds").size()+" 道工序未填已建台数（空值未知） · 估算新增 "+fmt(num(expansion,"estimatedAddedMin"))+" ~ "+fmt(num(expansion,"estimatedAddedMax"))+" 台")
                :("已建 "+fmt(num(expansion,"totalBuiltKnown"))+" 台 → 扩建后 "+fmt(num(expansion,"totalExpanded"))+" 台（本次新增 +"+fmt(num(expansion,"totalAdded"))+" 台） · 运行 "+formatEuRate(num(expansion,"postOperatingEUt"))+" / 峰值 "+formatEuRate(num(expansion,"postPeakEUt")));
            expRows.add(new ExpRow(allMet&&ver?TEAL:(hasUnk?GOLD:RED),0xff13283a,
                "当前预览方案："+candTitle,totSub,
                !ver?"复算未通过":allMet?"整线复算达标":"未完全达标",!ver?RED:allMet?TEAL:AMBER,
                candTitle+"\n"+totSub,"ui:rocket",()->{expansionTab=2;rebuildExpansionRows();},"换方案",()->{expansionTab=2;rebuildExpansionRows();}));

            if(hasUnk){
                expRows.add(new ExpRow(GOLD,0xff2c2110,
                    "⚠ 已建台数含未填空值（未知）：估算新增 "+fmt(num(expansion,"estimatedAddedMin"))+" ~ "+fmt(num(expansion,"estimatedAddedMax"))+" 台",
                    "空值表示未知，0 表示确实未建；信息不全时不能将估算清单直接作为确定订单写入 AE2",
                    "需补填",GOLD,"点击补填或一键初始化已建台数","",this::promptFillBuiltMenu,"填已建",this::promptFillBuiltMenu));
            }
            for(var lcEl:locks){
                JsonObject lc=lcEl.getAsJsonObject();
                String nid=s(lc,"nodeId");
                expRows.add(new ExpRow(RED,0xff34161d,
                    "⚠ 锁定冲突："+s(lc,"stepName")+"（满载锁定 ×"+fmt(num(lc,"pinnedCount"))+" 台）",
                    s(lc,"reason"),"定位解锁",RED,s(lc,"reason")+"\n点击定位到该卡片，由玩家决定是否解锁",
                    "",()->focus(nid),"定位",()->focus(nid)));
            }
            for(var sfEl:extSf){
                JsonObject sf=sfEl.getAsJsonObject();String sk=s(sf,"key");
                expRows.add(new ExpRow(RED,0xff34161d,
                    "⚠ 外供原料已达上限：缺 "+s(sf,"name")+"，还差 "+rate(sk,num(sf,"shortfall")),
                    "当前外供上限 "+rate(sk,num(sf,"currentCap"))+" · 达标至少需 "+rate(sk,num(sf,"requiredRate"))+"（继续加机器无法突破原料上限）",
                    "外供受限",RED,"点击调整该原料的供给上限或供料策略",sk,()->resource(sk,null,false),"调外供",()->resource(sk,null,false)));
            }

            for(var tEl:ts){
                JsonObject t=tEl.getAsJsonObject();
                String k=s(t,"key");
                boolean pMet=yes(t,"postMet");
                String main=s(t,"name");
                String details="现上限 "+rate(k,num(t,"currentMaxRate"))+"  →  目标 "+rate(k,num(t,"targetRate"))+"  →  扩产后上限 "+rate(k,num(t,"postMaxRate"));
                String sub=pMet
                    ?("已满足目标（扩产后理论富余 +"+rate(k,Math.max(0,num(t,"postMaxRate")-num(t,"targetRate")))+"，原缺口 "+rate(k,num(t,"currentDeficit"))+"）")
                    :("未满足目标：扩产后仍差 "+rate(k,num(t,"postDeficit"))+"（原缺口 "+rate(k,num(t,"currentDeficit"))+"）");
                expRows.add(new ExpRow(pMet?TEAL:RED,0xff142636,main,sub,pMet?"✓ 达标":"✗ 缺 "+formatWireLabel(k,num(t,"postDeficit"),unit),pMet?TEAL:RED,
                    main+"\n"+details+"\n"+sub+"\n点击修改目标净产量",k,this::promptPreviewTargetsMenu,"改目标",this::promptPreviewTargetsMenu,-1,t));
            }

            // Recommended step-by-step expansion sequence
            JsonArray seq=arr(expansion,"recommendedSequence");
            if(!seq.isEmpty()){
                expRows.add(new ExpRow(TEAL,0xff0f202e,"【推荐扩建顺序】（每次加机后重新求解整线净产能与下一处瓶颈）","","共 "+seq.size()+" 步",TEAL,"","",null,"",null));
                String pk=ts.isEmpty()?"fluid:gtceu:radox":s(ts.get(0).getAsJsonObject(),"key");
                for(var sEl:seq){
                    JsonObject st=sEl.getAsJsonObject();
                    int numStep=(int)num(st,"stepNumber");
                    boolean sMet=yes(st,"meetsAllTargets"),combo=yes(st,"isCombo");
                    JsonArray names=arr(st,"stepNames"),froms=arr(st,"fromCounts"),tos=arr(st,"toCounts"),nids=arr(st,"nodeIds"),nbns=arr(st,"nextBottlenecks");
                    StringBuilder stepDesc=new StringBuilder();
                    for(int i=0;i<names.size();i++){
                        if(i>0)stepDesc.append(" + ");
                        stepDesc.append(names.get(i).getAsString()).append(" ").append(fmt(froms.get(i).getAsDouble())).append("→").append(fmt(tos.get(i).getAsDouble())).append("台");
                    }
                    String nextBn=nbns.isEmpty()?"无":s(nbns.get(0).getAsJsonObject(),"label");
                    String titleLine="第 "+numStep+" 步"+(combo?" [双瓶颈组合]":"")+"："+stepDesc+"   （+"+rate(pk,num(st,"gainPerSec"))+"）";
                    String subLine="整线净产 "+rate(pk,num(st,"beforeMaxRate"))+" → "+rate(pk,num(st,"afterMaxRate"))
                        +" · 距目标差 "+rate(pk,num(st,"remainingDeficit"))+" · 下一处瓶颈: "+nextBn+(sMet?"（已达标，不计入本次订单）":"");
                    String firstId=nids.isEmpty()?"":nids.get(0).getAsString();
                    expRows.add(new ExpRow(sMet?TEAL:AMBER,CARD,titleLine,subLine,sMet?"达标":"+"+formatWireLabel(pk,num(st,"gainPerSec"),unit),sMet?TEAL:GOLD,
                        titleLine+"\n"+subLine,!firstId.isEmpty()&&boxes.containsKey(firstId)?s(boxes.get(firstId).d,"machineId"):"",
                        !firstId.isEmpty()?()->focus(firstId):null,"对比升级",!firstId.isEmpty()?()->{expansionTab=2;actionKeepExpansion("setExpansionFocusNode",firstId);}:null));
                }
            }else if(yes(expansion,"allCurrentTargetsMet")){
                expRows.add(new ExpRow(TEAL,0xff112b2e,"✓ 现有已建设备已满足全部目标产量（本次新增 0 台，无需扩建）",
                    "如需进一步提产，可点击上方「改目标」输入更高目标净产量。","无需扩建",TEAL,"","",this::promptPreviewTargetsMenu,"改目标",this::promptPreviewTargetsMenu));
            }

            // Current-state single +1 & combo trial ranking
            JsonArray trials=arr(expansion,"trialRanking");
            JsonArray combos=arr(expansion,"comboTrials");
            if(!trials.isEmpty()||!combos.isEmpty()){
                expRows.add(new ExpRow(BLUE,0xff0f202e,"【从当前配置试加 1 台的效果排序】（说明为何非瓶颈工序先加无收益）","","单步试算",BLUE,"","",null,"",null));
                String pk=ts.isEmpty()?"fluid:gtceu:radox":s(ts.get(0).getAsJsonObject(),"key");
                for(var cEl:combos){
                    JsonObject tr=cEl.getAsJsonObject();
                    JsonArray nbns=arr(tr,"nextBottlenecks");
                    String nextBn=nbns.isEmpty()?"无":s(nbns.get(0).getAsJsonObject(),"label");
                    expRows.add(new ExpRow(GOLD,CARD,"★ "+s(tr,"label")+"（多项约束同时生效，需组合扩建）",
                        "净产能 "+rate(pk,num(tr,"beforeMaxRate"))+" → "+rate(pk,num(tr,"afterMaxRate"))+" · 距目标差 "+rate(pk,num(tr,"remainingDeficit"))+" · 下一瓶颈: "+nextBn,
                        "+"+formatWireLabel(pk,num(tr,"gainPerSec"),unit),GOLD,s(tr,"label"),"",null,"",null));
                }
                for(var trEl:trials){
                    JsonObject tr=trEl.getAsJsonObject();
                    double gain=num(tr,"gainPerSec");
                    JsonArray nbns=arr(tr,"nextBottlenecks"),nids=arr(tr,"nodeIds");
                    String nextBn=nbns.isEmpty()?"无":s(nbns.get(0).getAsJsonObject(),"label");
                    String fid=nids.isEmpty()?"":nids.get(0).getAsString();
                    String sub=gain>1e-6
                        ?("净产能 "+rate(pk,num(tr,"beforeMaxRate"))+" → "+rate(pk,num(tr,"afterMaxRate"))+" · 距目标差 "+rate(pk,num(tr,"remainingDeficit"))+" · 下一瓶颈: "+nextBn)
                        :("整线净产能不变（"+rate(pk,num(tr,"afterMaxRate"))+"），仍受「"+nextBn+"」限制，单独先加此工序无增产收益");
                    expRows.add(new ExpRow(gain>1e-6?TEAL:MUTED,CARD,"试算 "+s(tr,"label"),sub,
                        gain>1e-6?("+"+formatWireLabel(pk,gain,unit)):"+0（受限）",gain>1e-6?TEAL:MUTED,
                        s(tr,"label")+"\n"+sub,!fid.isEmpty()&&boxes.containsKey(fid)?s(boxes.get(fid).d,"machineId"):"",
                        !fid.isEmpty()?()->focus(fid):null,"",null));
                }
            }
        }else if(expansionTab==1){
            // Tab 1: Per-step count deltas, single-machine parallel, and 3-condition utilization explanations
            expRows.add(new ExpRow(BLUE,0xff102232,
                s(expansion,"operatingConditionLabel"),
                s(expansion,"operatingConditionDetail"),
                "点击上方切换工况",BLUE,"","",null,"",null));
            JsonObject eNodes=o(expansion,"nodes");
            for(Box b:boxes.values()){
                if(!s(b.d,"nodeType").equals("machine"))continue;
                JsonObject en=o(eNodes,b.id);
                JsonObject au=o(en,"activeUtil");
                boolean added=num(en,"addedCount")>0||yes(en,"upgraded");
                boolean unk=!yes(en,"builtKnown");
                boolean bn=yes(au,"isBottleneck");
                int ac=!yes(en,"validPhysics")||bn?RED:unk?GOLD:added?AMBER:TEAL;
                String titleLine=s(en,"stepName")+"   "+s(en,"deltaText")+"   ·   "+s(en,"tierName")+" "+fmt(num(en,"amps"))+"A · 单机并行 "+fmt(num(en,"singleParallel"));
                String subLine=s(au,"statusText")+"   —   "+s(au,"reason");
                boolean known=yes(en,"builtKnown");
                double curB=num(en,"builtCount"),reqC=num(en,"requiredCount");
                StringBuilder tipSb=new StringBuilder();
                tipSb.append(s(en,"stepName")).append(" (").append(s(en,"recipeId")).append(")\n")
                    .append("台数变化: ").append(s(en,"deltaText")).append("\n")
                    .append("按目标运行工况: ").append(s(o(en,"targetRunUtil"),"statusText")).append("\n")
                    .append("现有设备上限工况: ").append(s(o(en,"currentCapUtil"),"statusText")).append("\n")
                    .append("扩产后上限工况: ").append(s(o(en,"postCapUtil"),"statusText"));
                if(!s(en,"missingHatchWarning").isEmpty())tipSb.append("\n⚠ ").append(s(en,"missingHatchWarning"));
                expRows.add(new ExpRow(ac,CARD,titleLine,subLine,s(en,"badgeText"),ac,tipSb.toString(),s(en,"machineId"),
                    ()->focus(b.id),"改已建",
                    ()->number("已建台数 · "+s(en,"stepName")+"（0 表示未建，预览不改原方案）",known?curB:reqC,n->{pendingOpenExpansion=true;action("setPreviewBuiltCount",b.id,n);}),num(au,"utilization"),null));
            }
        }else{
            // Tab 2: P1 Side-by-side comparison of Add Machine vs Upgrade Voltage / Parallel / Coil
            expRows.add(new ExpRow(GOLD,0xff152838,
                "当前聚焦工序："+(s(expansion,"focusStepName").isEmpty()?"整线":s(expansion,"focusStepName")),
                s(expansion,"recommendationBasis"),
                "切换工序 ▾",TEAL,s(expansion,"recommendationBasis")+"\n点击切换要对比升级方案的受限工序","",
                this::promptFocusStepMenu,"换工序",this::promptFocusStepMenu));

            String selId=s(expansion,"selectedCandidateId");
            String pk=ts.isEmpty()?"fluid:gtceu:radox":s(ts.get(0).getAsJsonObject(),"key");
            for(var cEl:arr(expansion,"candidates")){
                JsonObject c=cEl.getAsJsonObject();
                String cid=s(c,"id");
                boolean sup=yes(c,"supported"),isSel=cid.equals(selId),cMet=yes(c,"meetsAllTargets"),rec=yes(c,"recommended");
                if(!sup){
                    expRows.add(new ExpRow(MUTED,0xff111d28,
                        "[不适用 · "+s(c,"kindLabel")+"]  "+s(c,"title"),
                        "原因："+s(c,"incompatibleReason"),
                        "不支持",RED,s(c,"title")+"\n不兼容/受限原因："+s(c,"incompatibleReason"),"",null,"",null));
                    continue;
                }
                double gain=num(c,"netGainPerSec"),dEu=num(c,"deltaOperatingEUt");
                JsonArray nbns=arr(c,"nextBottlenecks"),inChg=arr(c,"inputChanges");
                JsonArray toCraft=arr(c,"partsToCraft"),reus=arr(c,"partsReusable"),remv=arr(c,"partsRemoved");
                String nextBn=nbns.isEmpty()?"无":s(nbns.get(0).getAsJsonObject(),"label");
                String inDesc="无变化";
                if(!inChg.isEmpty()){
                    JsonObject ic0=inChg.get(0).getAsJsonObject();
                    double dr=num(ic0,"deltaRate");
                    inDesc=s(ic0,"name")+" "+(dr>=0?"+":"")+formatWireLabel(s(ic0,"key"),dr,unit)+(inChg.size()>1?" 等":"");
                }
                String prefix=(isSel?"● [当前预览] ":"")+(rec?"★["+s(c,"recommendationTag")+"] ":"")+"["+s(c,"kindLabel")+"] ";
                String titleLine=prefix+s(c,"title");
                String subLine="净增 +"+rate(pk,gain)+" (上限 "+rate(pk,num(c,"afterMaxRate"))+") · 新增主机 +"+(int)num(c,"addedMachinesCount")+"台"
                    +" · 运行 "+formatEuRate(num(c,"operatingEUt"))+" ("+(dEu>=0?"+":"")+formatEuRate(dEu)+") / 峰值 "+formatEuRate(num(c,"peakEUt"))
                    +" · 原料 "+inDesc+" · 补造 "+toCraft.size()+"种"+(reus.size()>0?"/复用"+reus.size()+"种":"")+(remv.size()>0?"/换下"+remv.size()+"种":"")
                    +" · 下一瓶颈: "+nextBn;
                StringBuilder cTip=new StringBuilder();
                cTip.append(s(c,"title")).append("\n所需条件: ").append(s(c,"requiredCondition"))
                    .append("\n达标状态: ").append(cMet?"整线复算达标":"未完全达标（余缺 "+rate(pk,num(c,"remainingDeficit"))+"）")
                    .append("\n运行功耗: ").append(formatEuRate(num(c,"operatingEUt"))).append(" · 满编峰值: ").append(formatEuRate(num(c,"peakEUt")))
                    .append("\n需要补造: ").append(toCraft.size()).append(" 种 · 原位可复用: ").append(reus.size()).append(" 种 · 换下部件: ").append(remv.size()).append(" 种")
                    .append("\n点击切换预览此候选方案（不改写原方案）");
                int ac=isSel?TEAL:(cMet?GOLD:BLUE);
                String rTag=cMet?"✓ 达标":("+"+formatWireLabel(pk,gain,unit));
                expRows.add(new ExpRow(ac,isSel?0xff183947:CARD,titleLine,subLine,rTag,cMet?TEAL:AMBER,
                    cTip+"\n"+subLine,"",()->actionKeepExpansion("selectExpansionCandidate",cid),
                    isSel?"预览中":"预览",()->actionKeepExpansion("selectExpansionCandidate",cid)));
            }
        }
    }
    void drawAlternatives(int x,int y,int w,int height){
        ExpRow header=expRows.get(0);
        box(x,y,w,30,BORDER,header.bg);
        fill(x+1,y+1,x+3,y+29,GOLD);
        box(x+6,y+6,18,18,0xff243d50,0xff0a1520);
        UiIcons.draw(g,"focus",x+7,y+7,16,GOLD);
        text(cut(header.title,w-102),x+30,y+5,GOLD);
        text(cut(header.sub,w-102),x+30,y+17,MUTED);
        hit(x,y,w-62,30,header.tip,header.click,null,null,null,false);
        button("换工序",x+w-56,y+7,50,header.tip,header.btnClick);
        int top=y+35,cw=(w-5)/2,stride=61;
        int total=expRows.size()/2,vis=Math.max(1,(height-35)/stride);
        scroll=Math.max(0,Math.min(scroll,Math.max(0,total-vis)));
        JsonArray options=arr(expansion,"candidates");
        for(int i=scroll*2;i<Math.min(options.size(),(scroll+vis)*2);i++){
            ExpRow r=expRows.get(i+1);
            JsonObject c=options.get(i).getAsJsonObject();
            int left=x+(i%2)*(cw+5),ty=top+(i/2-scroll)*stride;
            boolean selected=s(c,"id").equals(s(expansion,"selectedCandidateId"));
            boolean over=hit(left,ty,cw,56,r.tip,r.click,null,null,null,false).contains(mx,my)&&r.click!=null;
            int cardEdge=selected?TEAL:over?WHITE:BORDER;
            box(left,ty,cw,56,cardEdge,over?0xff1e4050:r.bg);
            fill(left+1,ty+1,left+3,ty+55,r.click==null?MUTED:selected?TEAL:r.accent);
            String icon=switch(s(c,"kind")){
                case "upgrade_voltage" -> "bolt";
                case "upgrade_parallel" -> "parallel";
                case "upgrade_coil" -> "coil";
                case "add_machine" -> "plus";
                default -> "rocket";
            };
            int icCol=r.click==null?MUTED:selected?TEAL:r.accent;
            box(left+7,ty+5,18,18,0xff1f3648,UiIcons.mix(0xff0a1520,icCol,0.16f));
            UiIcons.draw(g,icon,left+8,ty+6,16,icCol);
            String tag=selected?"预览中":r.click==null?"不可用":yes(c,"recommended")?"推荐":"预览";
            int tagW=width(tag)+8;
            int tagCol=selected?TEAL:r.rightCol;
            box(left+cw-tagW-5,ty+4,tagW,12,UiIcons.mix(BORDER,tagCol,0.55f),UiIcons.mix(0xff0a1520,tagCol,0.2f));
            text(tag,left+cw-tagW-1,ty+6,tagCol);
            int tx=left+30;
            text(cut(s(c,"kindLabel")+"  "+s(c,"title"),cw-tagW-38),tx,ty+6,r.accent);
            if(r.click==null){
                String line=fitted(r.sub,cw-38);
                text(line,tx,ty+22,MUTED);text(cut(r.sub.substring(line.length()),cw-38),tx,ty+35,MUTED);
                continue;
            }
            JsonArray targets=arr(expansion,"targets");
            String key=targets.isEmpty()?"fluid:gtceu:radox":s(targets.get(0).getAsJsonObject(),"key");
            // Visual KPI chips row: Gain + Added Machines + Parts + Power
            int chipY=ty+21,cx=tx;
            String gainChip="+"+formatWireLabel(key,num(c,"netGainPerSec"),unit);
            int gw=Math.min(92,width(gainChip)+8);
            box(cx,chipY,gw,13,0xff245c58,0xff0d2d2f);
            text(cut(gainChip,gw-4),cx+4,chipY+3,TEAL);
            cx+=gw+4;
            String addChip="+"+fmt(num(c,"addedMachinesCount"))+"台";
            int aw=width(addChip)+8;
            if(cx+aw<left+cw-6){
                box(cx,chipY,aw,13,0xff264359,0xff102332);
                text(addChip,cx+4,chipY+3,BLUE);cx+=aw+4;
            }
            String partChip="补"+arr(c,"partsToCraft").size()+"种";
            int pw=width(partChip)+8;
            if(cx+pw<left+cw-6){
                box(cx,chipY,pw,13,0xff4a3a1e,0xff211b10);
                text(partChip,cx+4,chipY+3,GOLD);cx+=pw+4;
            }
            String euChip=formatEuRate(num(c,"operatingEUt"));
            int remW=left+cw-cx-6;
            if(remW>=36){
                box(cx,chipY,remW,13,0xff3a2f1d,0xff1a1814);
                text(cut(euChip,remW-6),cx+3,chipY+3,AMBER);
            }
            // Bottom row: Target satisfaction + visual achievement bar + next bottleneck
            boolean met=yes(c,"meetsAllTargets");
            UiIcons.draw(g,met?"check":"warning",tx,ty+37,9,r.rightCol);
            String status=met?"整线达标":"尚有缺口";
            text(status,tx+12,ty+38,r.rightCol);
            String next=arr(c,"nextBottlenecks").isEmpty()?"无":s(arr(c,"nextBottlenecks").get(0).getAsJsonObject(),"label");
            text(cut("下一瓶颈: "+next,cw-tx+left-66),tx+58,ty+38,MUTED);
            // Compact 3px visual progress bar comparing current vs candidate afterMaxRate against target
            double curMaxR=targets.isEmpty()?0:num(targets.get(0).getAsJsonObject(),"currentMaxRate");
            double tarR=targets.isEmpty()?0:num(targets.get(0).getAsJsonObject(),"targetRate");
            double aftR=num(c,"afterMaxRate");
            double scaleM=Math.max(Math.max(tarR,aftR),Math.max(curMaxR,1e-9));
            int pbX=tx,pbW=cw-(tx-left)-6,pbY=ty+49;
            fill(pbX,pbY,pbX+pbW,pbY+3,0xff0b1017);
            int aftW=(int)Math.round(pbW*Math.max(0,Math.min(1,aftR/scaleM)));
            int curW=(int)Math.round(pbW*Math.max(0,Math.min(1,curMaxR/scaleM)));
            if(aftW>0)fill(pbX,pbY,pbX+aftW,pbY+3,met?TEAL:AMBER);
            if(curW>0)fill(pbX,pbY,pbX+curW,pbY+3,BLUE);
            if(tarR>0){
                int mkX=pbX+(int)Math.round((pbW-2)*Math.max(0,Math.min(1,tarR/scaleM)));
                fill(mkX,pbY-1,mkX+2,pbY+4,GOLD);
            }
        }
        if(total>vis){
            int track=vis*stride,thumb=Math.max(8,track*vis/total),sy=top+(track-thumb)*scroll/(total-vis);
            fill(x+w+3,sy,x+w+5,sy+thumb,TEAL);
        }
    }
    void drawExpansionPanel(int x,int y,int a,int b){
        int top=y+27;
        boolean prev=yes(expansion,"isPreview"),pend=yes(expansion,"pendingBuild");
        // Left tabs
        String[] tabNames={"缺口与顺序","工序与利用率","加机vs升级对比"};
        int[] tabW={62,72,82};
        int tx=x+8;
        for(int i=0;i<3;i++){
            final int ti=i;
            boolean act=expansionTab==i;
            button(tabNames[i],tx,top,tabW[i],"切换至「"+tabNames[i]+"」视图",()->{expansionTab=ti;scroll=0;rebuildExpansionRows();},
                act?TEAL:0,act?0xff154143:0,act?TEAL:0);
            tx+=tabW[i]+3;
        }
        // Right action bar (strictly bounded inside x+a-8)
        int rx=x+a-8;
        if(prev){
            rx-=36;button("取消",rx,top,36,"取消扩产预览并恢复原方案视图（原方案零修改）",()->action("closeExpansionPreview"),RED,0xff3e171d,RED);
            rx-=57;button("另存方案",rx,top,54,"将当前扩产方案另存为新方案（保留原方案不变，计划新增与已建分开）",this::promptSaveExpansion,TEAL,0xff11423f,WHITE);
        }else{
            if((pend||num(expansion,"totalAdded")>0)&&yes(expansion,"postVerified")&&!yes(expansion,"hasUnknownBuilt")){
                rx-=54;button("确认建成",rx,top,54,"确认本次新增设备已在游戏内建成，更新已建台数（避免重复下单）",()->actionKeepExpansion("confirmExpansionBuilt"),GOLD,0xff3f2e12,GOLD);
                rx-=3;
            }
            rx-=54;button("扩产预览",rx,top,54,"开启非破坏性扩产预览草稿（可改目标与候选方案，不改写当前方案）",()->actionKeepExpansion("openExpansionPreview"),AMBER,0xff3c2512,AMBER);
        }
        rx-=55;button("增量清单",rx,top,52,"打开「本次新增」建造与仓室清单及 AE2 订单预览",()->{bomIncrementalOverride=Boolean.TRUE;bom();},BLUE,0xff132f45,BLUE);
        rx-=45;button("填已建",rx,top,42,"填写或一键初始化各工序已建台数",this::promptFillBuiltMenu);
        rx-=45;button("改目标",rx,top,42,"修改扩产预览目标净产量（不改写原方案）",this::promptPreviewTargetsMenu);
        top+=20;

        // Secondary filter bar on Tab 1 (operating condition) or Tab 2 (candidate filter)
        if(expansionTab==1){
            String curOp=s(expansion,"operatingView");
            String[][] ops={{"target","按目标产量运行"},{"current_cap","现有设备最大产能试算"},{"post_cap","扩产后最大产能试算"}};
            int ox=x+8;
            for(String[] op:ops){
                int ow=width(op[1])+14;
                boolean act=op[0].equals(curOp);
                button(op[1],ox,top,ow,"切换利用率计算工况为："+op[1],()->actionKeepExpansion("setExpansionOperatingView",op[0]),
                    act?AMBER:0,act?0xff3b2612:0,act?AMBER:0);
                ox+=ow+4;
            }
            top+=20;
        }else if(expansionTab==2){
            String curF=s(expansion,"candidateFilter");
            String[][] fls={{"balanced","综合推荐（不拆改优先）"},{"fewer_machines","少建机器优先"},{"low_power","低功耗优先"}};
            int fx=x+8;
            for(String[] fl:fls){
                int fw=width(fl[1])+14;
                boolean act=fl[0].equals(curF);
                button(fl[1],fx,top,fw,"按「"+fl[1]+"」排序并给出推荐依据",()->actionKeepExpansion("setExpansionFilter",fl[0]),
                    act?GOLD:0,act?0xff3d2d12:0,act?GOLD:0);
                fx+=fw+4;
            }
            top+=20;
        }

        if(expRows.isEmpty())rebuildExpansionRows();
        if(expansionTab==2&&!expRows.isEmpty()){
            drawAlternatives(x+8,top,a-18,y+b-top-18);
            text("点击候选卡切换预览    悬停查看条件与用电详情    滚轮翻阅",x+10,y+b-13,MUTED);
            return;
        }
        // Tab 1: Live visual vertical column chart for active operating condition
        if(expansionTab==1&&h>=340&&expRows.size()>1){
            int chH=h>=400?72:56;
            box(x+8,top,a-18,chH,0xff222e3c,0xff10161f);
            List<UiCharts.BarItem> expCols=new ArrayList<>();
            for(int ei=1;ei<expRows.size();ei++){
                ExpRow er=expRows.get(ei);
                if(er.load>=0)expCols.add(new UiCharts.BarItem(er.title,er.iconKey,formatPercent(er.load),er.load,er.accent,er.tip,er.click));
            }
            UiCharts.drawVerticalColumns(this,x+12,top+4,a-26,chH-6,expCols,"暂无工序");
            top+=chH+5;
        }
        int rowH=34,gap=3;
        int areaH=y+b-top-18;
        int vis=Math.max(1,areaH/(rowH+gap));
        scroll=Math.max(0,Math.min(scroll,Math.max(0,expRows.size()-vis)));
        for(int i=scroll;i<Math.min(expRows.size(),scroll+vis);i++){
            ExpRow r=expRows.get(i);
            int ry=top+(i-scroll)*(rowH+gap);
            int rw=a-18;
            boolean hasBtn=r.btnLabel!=null&&!r.btnLabel.isEmpty()&&r.btnClick!=null;
            int btnW=hasBtn?Math.max(38,width(r.btnLabel)+10):0;
            int mainHitW=hasBtn?rw-btnW-4:rw;
            boolean over=r.click!=null&&hit(x+8,ry,mainHitW,rowH,r.tip,r.click,null,r.iconKey,null,false).contains(mx,my);
            if(r.click==null&&!r.tip.isEmpty())hit(x+8,ry,mainHitW,rowH,r.tip,null,null,r.iconKey,null,false);
            box(x+8,ry,rw,rowH,over?TEAL:BORDER,over?0xff1d3d4b:r.bg);
            fill(x+9,ry+1,x+11,ry+rowH-1,r.accent);
            int textX=x+15;
            if(r.iconKey!=null&&!r.iconKey.isEmpty()){
                box(x+13,ry+7,18,18,0xff1e3547,0xff0a1520);
                iconColored(r.iconKey,x+14,ry+8,16,r.accent);
                textX=x+36;
            }
            int rightReserve=(r.rightTag.isEmpty()?0:width(r.rightTag)+10)+(hasBtn?btnW+8:0);
            int maxTextW=Math.max(40,x+8+rw-textX-rightReserve-6);
            if(r.target!=null){
                JsonObject target=r.target;
                int colW=(maxTextW-108)/3;
                text(cut(r.title,102),textX,ry+6,WHITE);
                double curV=num(target,"currentMaxRate"),tarV=num(target,"targetRate"),postV=num(target,"postMaxRate");
                String[] labels={"现上限","目标","扩后"};
                double[] vals={curV,tarV,postV};
                for(int j=0;j<3;j++){
                    int cx=textX+108+j*colW;
                    int ink=j==0?BLUE:j==1?GOLD:r.accent;
                    text(labels[j],cx,ry+4,MUTED);
                    text(cut(formatWireLabel(r.iconKey,vals[j],unit),colW-4),cx,ry+15,ink);
                }
                // Unified 3-stage comparison bar (Current blue + Expanded teal + Target gold marker)
                int barLeft=textX,barRight=textX+maxTextW-4,barW=Math.max(30,barRight-barLeft);
                int barY=ry+26;
                box(barLeft,barY,barW,5,0xff1d3446,0xff071018);
                double scaleMax=Math.max(Math.max(tarV,postV),Math.max(curV,1e-9));
                int postW=(int)Math.round((barW-2)*Math.max(0,Math.min(1,postV/scaleMax)));
                int curW=(int)Math.round((barW-2)*Math.max(0,Math.min(1,curV/scaleMax)));
                if(postW>0)fill(barLeft+1,barY+1,barLeft+1+postW,barY+4,r.accent);
                if(curW>0)fill(barLeft+1,barY+1,barLeft+1+curW,barY+4,BLUE);
                if(tarV>0){
                    int tarX=barLeft+1+(int)Math.round((barW-3)*Math.max(0,Math.min(1,tarV/scaleMax)));
                    fill(tarX,barY-1,tarX+2,barY+6,GOLD);
                }
            }else if(r.sub==null||r.sub.isEmpty()){
                text(cut(r.title,maxTextW),textX,ry+10,r.accent==MUTED?MUTED:WHITE);
            }else{
                text(cut(r.title,maxTextW),textX,ry+4,r.accent==MUTED?MUTED:WHITE);
                text(cut(r.sub,x+8+rw-textX-6-(hasBtn?btnW+8:0)),textX,ry+16,MUTED);
            }
            if(r.load>=0){
                int len=rw-38-(hasBtn?btnW+6:0);
                box(textX,ry+27,len,4,0xff1a3040,0xff071018);
                int used=(int)Math.round((len-2)*Math.max(0,Math.min(1,r.load)));
                if(used>0){
                    fill(textX+1,ry+28,textX+1+used,ry+30,r.accent);
                    fill(textX+used,ry+28,textX+1+used,ry+30,WHITE);
                }
            }
            int rightEdge=x+8+rw-5;
            if(hasBtn){
                int bx=rightEdge-btnW;
                boolean bo=hit(bx,ry+6,btnW,16,r.tip,r.btnClick,null,null,null,false).contains(mx,my);
                box(bx,ry+6,btnW,16,bo?WHITE:r.accent,bo?0xff22525b:0xff112636);
                text(r.btnLabel,bx+(btnW-width(r.btnLabel))/2,ry+10,bo?WHITE:r.accent);
                rightEdge=bx-6;
            }
            if(!r.rightTag.isEmpty()){
                text(r.rightTag,rightEdge-width(r.rightTag),r.sub==null||r.sub.isEmpty()?ry+10:ry+4,r.rightCol);
            }
        }
        if(expRows.size()>vis){
            int barH=vis*(rowH+gap);
            int sy=top+barH*scroll/expRows.size();
            fill(x+a-6,sy,x+a-4,sy+Math.max(8,barH*vis/expRows.size()),TEAL);
        }
        String foot=prev
            ?"预览模式：切换目标、已建台数或候选方案均不改写原方案  ·  点「另存方案」保存扩建计划，点「×」可在画布继续查看卡片变化"
            :"滚轮翻阅  ·  点「增量清单」生成本次新增 AE2 订单书  ·  建成后点「确认建成」更新已建台数";
        text(cut(foot,a-24),x+10,y+b-13,MUTED);
    }
    void diagnostics(){
        menu("求解状态   /   "+s(solve,"status")+"  ·  "+basisShortLabel(solve));
        info("配平依据: "+basisShortLabel(solve)+"  ·  "+s(o(solve,"basis"),"detail"));
        if(!s(solve,"message").isEmpty())info(s(solve,"message"));
        int baseline=rows.size();
        if(isCapacityMode(solve)){
            for(var el:arr(o(solve,"capacity"),"bottlenecks")){
                JsonObject bn=el.getAsJsonObject();
                String bid=s(bn,"id");
                if("machine".equals(s(bn,"kind")))tile(boxes.containsKey(bid)?s(boxes.get(bid).d,"machineId"):"minecraft:anvil",s(bn,"label"),"瓶颈  "+formatPercent(num(bn,"utilization")),RED,"点击定位",()->focus(bid));
                else row("瓶颈原料  "+s(bn,"label")+"  上限 "+rate(bid,num(bn,"limit")),RED,"点击调整",()->resource(bid,null,false),bid);
            }
        }
        for(Box b:boxes.values())if(b.d.has("recipeId")&&absent(s(b.d,"recipeId")))row("未加载，仅按离线数据计算   "+s(b.d,"recipeId"),RED,"点击定位",()->focus(b.id),null);
        for(var t:arr(solve,"warnings"))card(GUIDE,"求解提醒",t.getAsString(),"",GOLD,"",null,"ui:warning",null,-1);
        for(var v:arr(solve,"resources")){var r=v.getAsJsonObject();if(hasDeficit(r)){String key=s(r,"key");tile(key,name(key),"缺口 "+rate(key,num(r,"deficit")),RED,"查看物料",()->resource(key,null,false));}}
        for(Box b:boxes.values())if(b.z.has("statusMessage")||o(b.z,"physics").has("error"))card(WIDE,s(b.info,"name"),s(b.z,"statusMessage")+" "+s(o(b.z,"physics"),"error"),"",WHITE,"点击定位",()->focus(b.id),s(b.d,"machineId"),null,-1);
        if(rows.size()==baseline)note("ui:check","没有额外警告，当前产线运行正常。",TEAL,"",null);
    }
    void dashboardPanel(){
        menu("产线数据看板   /   "+s(plan,"name")+"  ·  "+basisShortLabel(solve));
        panelMode=PanelMode.DASHBOARD;
    }
    List<UiCharts.BarItem> buildFlowBars(String listKey,int kindFilter,boolean isOutput){
        List<JsonObject> raw=new ArrayList<>();
        for(var el:arr(solve,listKey)){
            JsonObject r=el.getAsJsonObject();
            String k=s(r,"key");
            boolean isFluid=k.startsWith("fluid:");
            if(kindFilter==1&&!isFluid)continue;
            if(kindFilter==2&&isFluid)continue;
            double rateVal=Math.abs(num(r,"netPerSec"));
            if(rateVal<=1e-9)continue;
            raw.add(r);
        }
        raw.sort((a,b)->Double.compare(Math.abs(num(b,"netPerSec")),Math.abs(num(a,"netPerSec"))));
        List<UiCharts.BarItem> out=new ArrayList<>();
        for(JsonObject r:raw){
            String k=s(r,"key");
            double v=Math.abs(num(r,"netPerSec"));
            boolean isFluid=k.startsWith("fluid:");
            int col=hasDeficit(r)?RED:isOutput?(isFluid?BLUE:TEAL):(isFluid?0xff6dbdff:GOLD);
            String shortVal=(isOutput?"+":"-")+formatWireLabel(k,v,unit);
            String fullTip=name(k)+"  "+rate(k,num(r,"netPerSec"))+"\n生产 "+rate(k,num(r,"producedPerSec"))+"  ·  消耗 "+rate(k,num(r,"consumedPerSec"))+"\n点击设定目标或供料策略";
            out.add(new UiCharts.BarItem(name(k),k,shortVal,v*multipliers[unit],col,fullTip,()->resource(k,null,false)));
        }
        return out;
    }
    List<UiCharts.BarItem> buildLoadColumns(){
        boolean capMode=isCapacityMode(solve);
        List<Box> mList=new ArrayList<>();
        for(Box b:boxes.values())if(s(b.d,"nodeType").equals("machine"))mList.add(b);
        mList.sort((a,b)->{
            int bnCmp=Boolean.compare(yes(b.z,"isBottleneck"),yes(a.z,"isBottleneck"));
            if(bnCmp!=0)return bnCmp;
            return Double.compare(num(b.z,"utilization"),num(a.z,"utilization"));
        });
        List<UiCharts.BarItem> cols=new ArrayList<>();
        for(Box b:mList){
            JsonObject ph=o(b.z,"physics");
            boolean bn=yes(b.z,"isBottleneck"),hb=hasNum(b.d,"builtCount");
            double u=num(b.z,"utilization");
            int col=!yes(ph,"valid")||bn?RED:u>=0.85?GOLD:u>0?TEAL:MUTED;
            String prod="";
            for(var outEl:arr(b.info,"output"))if(!"power".equals(outEl.getAsString())){prod=name(outEl.getAsString());break;}
            String cntPart=capMode&&hb?(fmt(num(b.z,"machineCount"))+"/"+fmt(num(b.d,"builtCount"))+"台"):(fmt(num(b.z,"machineCount"))+"/"+fmt(num(b.z,"ceilMachineCount"))+"台");
            String tip=s(b.info,"name")+(prod.isEmpty()?"":" · "+prod)+"\n利用率 "+formatPercent(u)+(bn?" [瓶颈]":"")+" · "+cntPart+"\n"+parallelLabel(ph)+" · 耗电 "+formatEuRate(num(b.z,"totalEUt"))+"\n点击定位到画布节点";
            cols.add(new UiCharts.BarItem(s(b.info,"name"),s(b.d,"machineId"),formatPercent(u),u,col,tip,()->focus(b.id)));
        }
        return cols;
    }
    List<UiCharts.Slice> buildPowerDonutSlices(String[] centerOut){
        List<RawDonut> raw=new ArrayList<>();
        Map<String,Integer> mNameCount=new HashMap<>();
        for(Box b:boxes.values())if(s(b.d,"nodeType").equals("machine"))mNameCount.merge(s(b.info,"name"),1,Integer::sum);
        for(Box b:boxes.values()){
            if(!s(b.d,"nodeType").equals("machine"))continue;
            double eu=num(b.z,"totalEUt");
            if(eu<=1e-6)continue;
            String mName=s(b.info,"name"),prod="";
            for(var outEl:arr(b.info,"output"))if(!"power".equals(outEl.getAsString())){prod=name(outEl.getAsString());break;}
            String lbl=(mNameCount.getOrDefault(mName,0)>1&&!prod.isEmpty())?prod:mName;
            raw.add(new RawDonut(lbl,s(b.d,"machineId"),eu,
                mName+(prod.isEmpty()?"":" · "+prod)+"\n总耗电 "+formatEuRate(eu)+"\n点击定位到画布节点",()->focus(b.id)));
        }
        centerOut[0]=formatEuRate(num(solve,"totalEUtConsumed")).replace(" EU/t","");
        centerOut[1]="EU/t";
        return packDonut(raw,5);
    }
    record RawDonut(String label,String icon,double val,String tip,Runnable click){}
    List<UiCharts.Slice> packDonut(List<RawDonut> raw,int maxDirect){
        raw.sort((a,b)->Double.compare(b.val(),a.val()));
        double sum=0;for(var r:raw)sum+=r.val();
        if(sum<=1e-9)return List.of();
        List<UiCharts.Slice> slices=new ArrayList<>();
        double otherVal=0;
        for(int i=0;i<raw.size();i++){
            RawDonut r=raw.get(i);
            if(i<maxDirect||raw.size()==maxDirect+1){
                double f=r.val()/sum;
                int col=UiCharts.PALETTE[slices.size()%UiCharts.PALETTE.length];
                slices.add(new UiCharts.Slice(r.label(),r.icon(),r.val(),f,col,r.tip()+"\n占比 "+formatPercent(f),r.click()));
            }else{
                otherVal+=r.val();
            }
        }
        if(otherVal>1e-9){
            double f=otherVal/sum;
            slices.add(new UiCharts.Slice("其余 "+(raw.size()-maxDirect)+" 项","ui:layers",otherVal,f,0xff647589,
                "其余 "+(raw.size()-maxDirect)+" 项合计\n占比 "+formatPercent(f),null));
        }
        return slices;
    }
    List<UiCharts.Slice> buildDonutSlices(String[] centerOut){
        if(dashPieMode==0){
            List<RawDonut> raw=new ArrayList<>();
            Map<String,Integer> mNameCount=new HashMap<>();
            for(Box b:boxes.values())if(s(b.d,"nodeType").equals("machine"))mNameCount.merge(s(b.info,"name"),1,Integer::sum);
            for(Box b:boxes.values()){
                if(!s(b.d,"nodeType").equals("machine"))continue;
                double eu=num(b.z,"totalEUt");
                if(eu<=1e-6)continue;
                String mName=s(b.info,"name"),prod="";
                for(var outEl:arr(b.info,"output"))if(!"power".equals(outEl.getAsString())){prod=name(outEl.getAsString());break;}
                String lbl=(mNameCount.getOrDefault(mName,0)>1&&!prod.isEmpty())?prod:mName;
                raw.add(new RawDonut(lbl,s(b.d,"machineId"),eu,
                    mName+(prod.isEmpty()?"":" · "+prod)+"\n总耗电 "+formatEuRate(eu)+"\n点击定位到画布节点",()->focus(b.id)));
            }
            centerOut[0]=formatEuRate(num(solve,"totalEUtConsumed")).replace(" EU/t","");
            centerOut[1]="EU/t";
            return packDonut(raw,5);
        }
        if(dashPieMode==1){
            boolean capMode=isCapacityMode(solve);
            Map<String,Double> counts=new LinkedHashMap<>();
            Map<String,String> namesMap=new HashMap<>(),firstNode=new HashMap<>();
            double totalM=0;
            for(Box b:boxes.values()){
                if(!s(b.d,"nodeType").equals("machine"))continue;
                String mid=s(b.d,"machineId");
                double cnt=capMode&&hasNum(b.d,"builtCount")?num(b.d,"builtCount"):num(b.z,"ceilMachineCount");
                if(cnt<=0)continue;
                counts.merge(mid,cnt,Double::sum);
                namesMap.putIfAbsent(mid,s(b.info,"name"));
                firstNode.putIfAbsent(mid,b.id);
                totalM+=cnt;
            }
            List<RawDonut> raw=new ArrayList<>();
            for(var e:counts.entrySet()){
                String mid=e.getKey(),nid=firstNode.get(mid);
                raw.add(new RawDonut(namesMap.get(mid),mid,e.getValue(),
                    namesMap.get(mid)+"\n合计 "+fmt(e.getValue())+" 台\n点击定位代表节点",()->focus(nid)));
            }
            centerOut[0]=fmt(totalM)+"台";
            centerOut[1]=capMode?"已建":"建议";
            return packDonut(raw,5);
        }
        boolean wantFluid=dashPieMode==2;
        double totalR=0;
        List<RawDonut> raw=new ArrayList<>();
        for(var el:arr(solve,"netOutputs")){
            JsonObject r=el.getAsJsonObject();
            String k=s(r,"key");
            if(wantFluid!=k.startsWith("fluid:"))continue;
            double v=Math.abs(num(r,"netPerSec"));
            if(v<=1e-6)continue;
            totalR+=v;
            raw.add(new RawDonut(name(k),k,v,
                name(k)+"  "+rate(k,v)+"\n点击设定目标或供料策略",()->resource(k,null,false)));
        }
        centerOut[0]=compact(totalR*multipliers[unit])+(wantFluid?"L":"");
        centerOut[1]="/"+units[unit];
        return packDonut(raw,5);
    }
    List<UiCharts.BarItem> buildTierColumns(){
        boolean capMode=isCapacityMode(solve);
        Map<Integer,Double> byTier=new TreeMap<>();
        Map<Integer,String> sampleNode=new HashMap<>();
        for(Box b:boxes.values()){
            if(!s(b.d,"nodeType").equals("machine"))continue;
            int t=(int)num(b.d,"voltageTier");
            double cnt=capMode&&hasNum(b.d,"builtCount")?num(b.d,"builtCount"):num(b.z,"ceilMachineCount");
            if(cnt<=0)cnt=1;
            byTier.merge(t,cnt,Double::sum);
            sampleNode.putIfAbsent(t,b.id);
        }
        List<UiCharts.BarItem> out=new ArrayList<>();
        for(var e:byTier.entrySet()){
            int t=e.getKey();String tn=tier(t),nid=sampleNode.get(t);
            out.add(new UiCharts.BarItem(tn,"",fmt(e.getValue())+"台",e.getValue(),UiIcons.tierColor(t),
                tn+" 电压等级\n合计 "+fmt(e.getValue())+" 台机器\n点击定位代表机器",()->focus(nid)));
        }
        return out;
    }
    List<UiCharts.DualBarItem> buildPowerDualBars(){
        Map<String,Integer> mNameCount=new HashMap<>();
        for(Box b:boxes.values())if(s(b.d,"nodeType").equals("machine"))mNameCount.merge(s(b.info,"name"),1,Integer::sum);
        List<Box> mList=new ArrayList<>();
        for(Box b:boxes.values())if(s(b.d,"nodeType").equals("machine"))mList.add(b);
        mList.sort((a,b)->Double.compare(Math.max(num(b.z,"totalEUt"),num(o(b.z,"physics"),"actualEUt")*num(b.z,"ceilMachineCount")),
            Math.max(num(a.z,"totalEUt"),num(o(a.z,"physics"),"actualEUt")*num(a.z,"ceilMachineCount"))));
        List<UiCharts.DualBarItem> out=new ArrayList<>();
        for(Box b:mList){
            double runEu=num(b.z,"totalEUt");
            double ceilC=Math.max(num(b.z,"ceilMachineCount"),hasNum(b.d,"builtCount")?num(b.d,"builtCount"):0);
            double peakEu=Math.max(runEu,num(o(b.z,"physics"),"actualEUt")*ceilC);
            if(peakEu<=1e-6)continue;
            String mName=s(b.info,"name"),prod="";
            for(var outEl:arr(b.info,"output"))if(!"power".equals(outEl.getAsString())){prod=name(outEl.getAsString());break;}
            String lbl=(mNameCount.getOrDefault(mName,0)>1&&!prod.isEmpty())?(mName+" · "+prod):mName;
            String valTxt=formatEuRate(runEu);
            String tip=lbl+"\n运行耗电 "+formatEuRate(runEu)+"\n满载峰值 "+formatEuRate(peakEu)+"\n点击定位节点";
            out.add(new UiCharts.DualBarItem(lbl,s(b.d,"machineId"),valTxt,runEu,peakEu,GOLD,AMBER,tip,()->focus(b.id)));
        }
        return out;
    }
    List<UiCharts.Slice> buildLoadHealthSlices(String[] centerOut){
        int cBot=0,cHigh=0,cMid=0,cLow=0,total=0;
        for(Box b:boxes.values()){
            if(!s(b.d,"nodeType").equals("machine"))continue;
            total++;
            double u=num(b.z,"utilization");
            if(yes(b.z,"isBottleneck")||u>=0.95)cBot++;
            else if(u>=0.70)cHigh++;
            else if(u>=0.30)cMid++;
            else cLow++;
        }
        centerOut[0]=total+"道";centerOut[1]="工序";
        if(total==0)return List.of();
        List<UiCharts.Slice> res=new ArrayList<>();
        if(cBot>0)res.add(new UiCharts.Slice("满载/瓶颈 ≥95%","ui:warning",cBot,(double)cBot/total,RED,"满载或瓶颈工序: "+cBot+" 道",this::capacityPanel));
        if(cHigh>0)res.add(new UiCharts.Slice("高效运行 70-95%","ui:check",cHigh,(double)cHigh/total,TEAL,"高效运行工序: "+cHigh+" 道",this::capacityPanel));
        if(cMid>0)res.add(new UiCharts.Slice("中等负载 30-70%","ui:gauge",cMid,(double)cMid/total,BLUE,"中等负载工序: "+cMid+" 道",this::capacityPanel));
        if(cLow>0)res.add(new UiCharts.Slice("低载/空闲 <30%","ui:clock",cLow,(double)cLow/total,0xff647589,"低载或空闲工序: "+cLow+" 道",this::capacityPanel));
        return res;
    }
    List<UiCharts.BarItem> buildSpeedBars(){
        Map<String,Integer> mNameCount=new HashMap<>();
        for(Box b:boxes.values())if(s(b.d,"nodeType").equals("machine"))mNameCount.merge(s(b.info,"name"),1,Integer::sum);
        List<Box> mList=new ArrayList<>();
        for(Box b:boxes.values())if(s(b.d,"nodeType").equals("machine"))mList.add(b);
        boolean byPar=dashSpeedMode==0;
        mList.sort((a,b)->Double.compare(num(o(b.z,"physics"),byPar?"totalParallel":"actualDuration"),
            num(o(a.z,"physics"),byPar?"totalParallel":"actualDuration")));
        List<UiCharts.BarItem> out=new ArrayList<>();
        for(Box b:mList){
            JsonObject ph=o(b.z,"physics");
            double v=num(ph,byPar?"totalParallel":"actualDuration");
            String mName=s(b.info,"name"),prod="";
            for(var outEl:arr(b.info,"output"))if(!"power".equals(outEl.getAsString())){prod=name(outEl.getAsString());break;}
            String lbl=(mNameCount.getOrDefault(mName,0)>1&&!prod.isEmpty())?(mName+" · "+prod):mName;
            String valTxt=byPar?("并 "+fmt(v)):(fmt(v)+"t ("+fmt(v/20.0)+"s)");
            String tip=lbl+"\n单机并行 "+fmt(num(ph,"totalParallel"))+" · 单次耗时 "+fmt(num(ph,"actualDuration"))+"t\n点击定位节点";
            out.add(new UiCharts.BarItem(lbl,s(b.d,"machineId"),valTxt,v,byPar?BLUE:AMBER,tip,()->focus(b.id)));
        }
        return out;
    }
    JsonArray activeBomItems(){
        if(yes(expansion,"active"))return arr(o(expansion,"fullBom"),"items");
        return arr(state,"bomItems");
    }
    List<UiCharts.Slice> buildBomCategorySlices(JsonArray items){
        String[][] cats={{"machine","机器本体","ui:box"},{"energy","能源仓","ui:bolt"},{"laser","激光仓","ui:bolt"},{"maintenance","维护仓","ui:wrench"},{"coil","线圈","ui:coil"},{"parallel","并行仓","ui:parallel"}};
        int[] cols={TEAL,GOLD,BLUE,0xff6ee07f,AMBER,0xffb985ff};
        double total=0;
        double[] sums=new double[cats.length];
        for(var el:items){
            JsonObject it=el.getAsJsonObject();
            String cat=s(it,"category");
            long cnt=it.has("count")?it.get("count").getAsLong():0;
            if(cnt<=0)continue;
            for(int i=0;i<cats.length;i++)if(cats[i][0].equals(cat)){sums[i]+=cnt;total+=cnt;break;}
        }
        if(total<=0)return List.of();
        List<UiCharts.Slice> slices=new ArrayList<>();
        for(int i=0;i<cats.length;i++){
            if(sums[i]<=0)continue;
            double f=sums[i]/total;
            slices.add(new UiCharts.Slice(cats[i][1],cats[i][2],sums[i],f,cols[i],
                cats[i][1]+": "+(long)sums[i]+" 件 ("+formatPercent(f)+")",this::bom));
        }
        slices.sort((a,b)->Double.compare(b.value(),a.value()));
        return slices;
    }
    List<UiCharts.BarItem> buildBomTopBars(JsonArray items){
        List<JsonObject> list=new ArrayList<>();
        for(var el:items){JsonObject it=el.getAsJsonObject();if(it.has("count")&&it.get("count").getAsLong()>0)list.add(it);}
        list.sort((a,b)->Long.compare(b.get("count").getAsLong(),a.get("count").getAsLong()));
        List<UiCharts.BarItem> out=new ArrayList<>();
        for(JsonObject it:list){
            String iid=s(it,"id"),cat=s(it,"category"),trace=s(it,"traceText");
            long cnt=it.get("count").getAsLong();
            int col="energy".equals(cat)?GOLD:"laser".equals(cat)?BLUE:"maintenance".equals(cat)?TEAL:"coil".equals(cat)?AMBER:WHITE;
            JsonArray srcs=arr(it,"sources");
            String firstNode=!srcs.isEmpty()?s(srcs.get(0).getAsJsonObject(),"nodeId"):"";
            Runnable click=(!firstNode.isEmpty()&&boxes.containsKey(firstNode))?()->focus(firstNode):this::bom;
            out.add(new UiCharts.BarItem(s(it,"name"),iid,"×"+cnt,cnt,col,
                s(it,"name")+" ×"+cnt+(trace.isEmpty()?"":"\n来源: "+trace),click));
        }
        return out;
    }
    List<UiCharts.BarItem> buildIntermediateBars(){
        List<JsonObject> raw=new ArrayList<>();
        for(var el:arr(solve,"resources")){
            JsonObject r=el.getAsJsonObject();
            double p=num(r,"producedPerSec"),c=num(r,"consumedPerSec");
            if(p>1e-6&&c>1e-6)raw.add(r);
        }
        raw.sort((a,b)->Double.compare(Math.min(num(b,"producedPerSec"),num(b,"consumedPerSec")),
            Math.min(num(a,"producedPerSec"),num(a,"consumedPerSec"))));
        List<UiCharts.BarItem> out=new ArrayList<>();
        for(JsonObject r:raw){
            String k=s(r,"key");
            double mid=Math.min(num(r,"producedPerSec"),num(r,"consumedPerSec"));
            boolean isFluid=k.startsWith("fluid:");
            out.add(new UiCharts.BarItem(name(k),k,formatWireLabel(k,mid,unit),mid*multipliers[unit],isFluid?BLUE:0xffb985ff,
                name(k)+" 内部流转 "+rate(k,mid)+"\n总产 "+rate(k,num(r,"producedPerSec"))+" · 总耗 "+rate(k,num(r,"consumedPerSec"))+"\n点击查看供料与配方",
                ()->resource(k,null,false)));
        }
        return out;
    }
    List<UiCharts.Slice> buildSupplyStructureSlices(String[] centerOut){
        int nOut=0,nIn=0,nSelf=0,nDef=0;
        for(var el:arr(solve,"resources")){
            JsonObject r=el.getAsJsonObject();
            if(hasDeficit(r))nDef++;
            else if(num(r,"netPerSec")>1e-7)nOut++;
            else if(num(r,"netPerSec")<-1e-7)nIn++;
            else nSelf++;
        }
        int tot=nOut+nIn+nSelf+nDef;
        centerOut[0]=tot+"种";centerOut[1]="物料";
        if(tot==0)return List.of();
        List<UiCharts.Slice> out=new ArrayList<>();
        if(nOut>0)out.add(new UiCharts.Slice("净产出成品","ui:export",nOut,(double)nOut/tot,TEAL,"净产出物料: "+nOut+" 种",()->bom(1)));
        if(nIn>0)out.add(new UiCharts.Slice("外部净输入","ui:import",nIn,(double)nIn/tot,GOLD,"需外部供料: "+nIn+" 种",()->bom(1)));
        if(nSelf>0)out.add(new UiCharts.Slice("完全自产闭环","ui:swap",nSelf,(double)nSelf/tot,BLUE,"内部平衡闭环: "+nSelf+" 种",()->bom(1)));
        if(nDef>0)out.add(new UiCharts.Slice("存在缺口","ui:warning",nDef,(double)nDef/tot,RED,"存在产能缺口: "+nDef+" 种",this::diagnostics));
        return out;
    }
    void drawDashboardPanel(int x,int y,int a,int b){
        boolean capMode=isCapacityMode(solve);
        JsonObject capObj=o(solve,"capacity");
        int pad=8,top=y+27;
        int innerW=a-pad*2;

        // 0. 3-Tab Analytics Bar + Right quick links
        String[] tabNames={"产出与负荷","能源与效率","建造与物流"};
        String[] tabIcons={"flow","bolt","box"};
        int tx=x+pad;
        fill(x+pad,top+17,x+a-pad,top+18,0xff222e3c);
        for(int ti=0;ti<3;ti++){
            final int idx=ti;
            int tw=width(tabNames[ti])+24;
            boolean act=dashTab==ti;
            ghostButton(tabIcons[ti],tabNames[ti],tx,top,tw,17,"切换至「"+tabNames[ti]+"」图表页",()->dashTab=idx,act?0xff1a2634:0,act?WHITE:MUTED);
            if(act)fill(tx+2,top+16,tx+tw-2,top+18,TEAL);
            tx+=tw+4;
        }
        ghostButton("bom","清单",x+a-pad-44,top,44,17,"打开建造与仓室清单 · B",this::bom,0,MUTED);
        ghostButton("rocket","扩产",x+a-pad-90,top,44,17,"打开智能扩产规划 · E",this::startOrOpenExpansion,0,MUTED);
        top+=22;

        // 1. Compact Top KPI Summary Strip (4 calm metric blocks)
        int kpiH=30,kpiGap=6;
        int kpiW=(innerW-kpiGap*3)/4;
        int kx=x+pad;
        fill(kx,top,kx+kpiW,top+kpiH,0xff10161f);
        UiIcons.draw(g,"box",kx+7,top+5,9,BLUE);
        text(capMode?"已建 / 有效":"建议机器",kx+19,top+5,MUTED);
        String mVal=capMode?(fmt(num(capObj,"totalBuiltMachines"))+" / "+fmt(num(capObj,"totalEffectiveMachines"))+" 台"):(fmt(num(solve,"totalMachineCount"))+" 台");
        text(cut(mVal,kpiW-14),kx+7,top+17,WHITE);

        kx+=kpiW+kpiGap;
        fill(kx,top,kx+kpiW,top+kpiH,0xff10161f);
        UiIcons.draw(g,"bolt",kx+7,top+5,9,GOLD);
        text("运行耗电",kx+19,top+5,MUTED);
        text(cut(formatEuRate(num(solve,"totalEUtConsumed")),kpiW-14),kx+7,top+17,GOLD);

        kx+=kpiW+kpiGap;
        int outN=arr(solve,"netOutputs").size(),inN=arr(solve,"netInputs").size();
        fill(kx,top,kx+kpiW,top+kpiH,0xff10161f);
        UiIcons.draw(g,"flow",kx+7,top+5,9,TEAL);
        text("净产 "+outN+" · 净入 "+inN,kx+19,top+5,WHITE);
        UiCharts.drawStackedBar(g,kx+7,top+20,kpiW-14,4,new double[]{outN,inN},new int[]{TEAL,GOLD});

        kx+=kpiW+kpiGap;
        JsonArray bns=arr(capObj,"bottlenecks");
        boolean hasBn=capMode&&!bns.isEmpty();
        String bnName=hasBn?s(bns.get(0).getAsJsonObject(),"label"):"";
        String bnId=hasBn&&"machine".equals(s(bns.get(0).getAsJsonObject(),"kind"))?s(bns.get(0).getAsJsonObject(),"id"):"";
        Runnable bnAct=!bnId.isEmpty()?()->focus(bnId):this::capacityPanel;
        boolean bnOver=hit(kx,top,kpiW,kpiH,hasBn?"瓶颈工序: "+bnName+"\n点击定位":"点击打开配平依据与产能分析",bnAct,null,null,null,false).contains(mx,my);
        fill(kx,top,kx+kpiW,top+kpiH,bnOver?0xff1e2a38:(hasBn?0xff26141a:0xff10161f));
        if(hasBn)fill(kx,top,kx+2,top+kpiH,RED);
        UiIcons.draw(g,hasBn?"warning":"check",kx+7,top+5,9,hasBn?RED:TEAL);
        text(hasBn?"当前瓶颈":"整线状态",kx+19,top+5,hasBn?RED:MUTED);
        text(cut(hasBn?bnName:(capMode?("利用 "+formatPercent(num(capObj,"avgUtilization"))):"配平正常"),kpiW-14),kx+7,top+17,hasBn?WHITE:TEAL);

        // 2. Responsive 2x2 Chart Grid per active tab
        int gridTop=top+kpiH+6;
        int gridH=y+b-16-gridTop;
        int gap=6;
        int cw=(innerW-gap)/2;
        int chTop=(gridH-gap)/2;
        int chBot=gridH-gap-chTop;
        int c0x=x+pad,c0y=gridTop,c1x=x+pad+cw+gap,c1y=gridTop;
        int c2x=x+pad,c2y=gridTop+chTop+gap,c3x=x+pad+cw+gap,c3y=gridTop+chTop+gap;

        if(dashTab==0){
            String[] fLbls={"全","液","物"};
            // (0,0) Net Outputs Bar Chart
            box(c0x,c0y,cw,chTop,0xff222e3c,CARD);
            fill(c0x+8,c0y+8,c0x+11,c0y+15,TEAL);
            text("净产出排行 (/"+units[unit]+")",c0x+16,c0y+7,WHITE);
            for(int i=0;i<3;i++){
                final int fi=i;
                ghostButton("",fLbls[i],c0x+cw-54+i*17,c0y+4,16,14,"筛选净产出类型",()->dashOutFilter=fi,dashOutFilter==fi?0xff153835:0,dashOutFilter==fi?TEAL:MUTED);
            }
            UiCharts.drawHorizontalBars(this,c0x+6,c0y+22,cw-12,chTop-26,buildFlowBars("netOutputs",dashOutFilter,true),"当前筛选下无净产出");

            // (1,0) Net Inputs Bar Chart
            box(c1x,c1y,cw,chTop,0xff222e3c,CARD);
            fill(c1x+8,c1y+8,c1x+11,c1y+15,GOLD);
            text("净输入消耗 (/"+units[unit]+")",c1x+16,c1y+7,WHITE);
            for(int i=0;i<3;i++){
                final int fi=i;
                ghostButton("",fLbls[i],c1x+cw-54+i*17,c1y+4,16,14,"筛选净输入类型",()->dashInFilter=fi,dashInFilter==fi?0xff362a14:0,dashInFilter==fi?GOLD:MUTED);
            }
            UiCharts.drawHorizontalBars(this,c1x+6,c1y+22,cw-12,chTop-26,buildFlowBars("netInputs",dashInFilter,false),"当前筛选下无净输入");

            // (0,1) Process Load Vertical Column Chart
            box(c2x,c2y,cw,chBot,0xff222e3c,CARD);
            fill(c2x+8,c2y+8,c2x+11,c2y+15,BLUE);
            text("工序负载柱状图",c2x+16,c2y+7,WHITE);
            text("点击定位",c2x+cw-width("点击定位")-8,c2y+7,MUTED);
            UiCharts.drawVerticalColumns(this,c2x+6,c2y+22,cw-12,chBot-26,buildLoadColumns(),"暂无机器工序");

            // (1,1) Multi-Mode Breakdown Donut Chart
            box(c3x,c3y,cw,chBot,0xff222e3c,CARD);
            fill(c3x+8,c3y+8,c3x+11,c3y+15,0xffb985ff);
            text("占比环形图",c3x+16,c3y+7,WHITE);
            String[] pieLbls={"耗电","台数","液产","物产"};
            for(int i=0;i<4;i++){
                final int pi=i;
                ghostButton("",pieLbls[i],c3x+cw-104+i*25,c3y+4,24,14,"切换环形图维度",()->dashPieMode=pi,dashPieMode==pi?0xff2a2140:0,dashPieMode==pi?0xffd2b3ff:MUTED);
            }
            String[] centerTxt={"0",""};
            UiCharts.drawDonutBlock(this,dashDonut,c3x+6,c3y+22,cw-12,chBot-26,buildDonutSlices(centerTxt),centerTxt[0],centerTxt[1],"当前维度暂无数据");
        }else if(dashTab==1){
            // Tab 1: Power, Voltage Tiers & Efficiency
            // (0,0) GregTech Voltage Tier Distribution Column Chart
            box(c0x,c0y,cw,chTop,0xff222e3c,CARD);
            fill(c0x+8,c0y+8,c0x+11,c0y+15,0xffb985ff);
            text("电压等级分布 (GT 等级)",c0x+16,c0y+7,WHITE);
            UiCharts.drawLabeledColumns(this,c0x+6,c0y+22,cw-12,chTop-26,buildTierColumns(),"暂无机器节点");

            // (1,0) Operating vs Peak Power Dual-Layer Bar Chart
            box(c1x,c1y,cw,chTop,0xff222e3c,CARD);
            fill(c1x+8,c1y+8,c1x+11,c1y+15,GOLD);
            text("各工序耗电排行",c1x+16,c1y+7,WHITE);
            text("亮=运行  暗=峰值",c1x+cw-width("亮=运行  暗=峰值")-8,c1y+7,MUTED);
            UiCharts.drawDualHorizontalBars(this,c1x+6,c1y+22,cw-12,chTop-26,buildPowerDualBars(),"当前无耗电工序");

            // (0,1) Load-Tier Health Distribution Donut
            box(c2x,c2y,cw,chBot,0xff222e3c,CARD);
            fill(c2x+8,c2y+8,c2x+11,c2y+15,TEAL);
            text("整线负载健康分布",c2x+16,c2y+7,WHITE);
            String[] hCenter={"0","工序"};
            UiCharts.drawDonutBlock(this,dashDonut,c2x+6,c2y+22,cw-12,chBot-26,buildLoadHealthSlices(hCenter),hCenter[0],hCenter[1],"暂无机器工序");

            // (1,1) Parallel / Recipe Duration Ranking Bar Chart
            box(c3x,c3y,cw,chBot,0xff222e3c,CARD);
            fill(c3x+8,c3y+8,c3x+11,c3y+15,BLUE);
            text(dashSpeedMode==0?"单机并行排行":"单次耗时排行",c3x+16,c3y+7,WHITE);
            ghostButton("","并行",c3x+cw-58,c3y+4,26,14,"按单机并行数排序",()->dashSpeedMode=0,dashSpeedMode==0?0xff162e42:0,dashSpeedMode==0?BLUE:MUTED);
            ghostButton("","耗时",c3x+cw-30,c3y+4,26,14,"按配方耗时排序",()->dashSpeedMode=1,dashSpeedMode==1?0xff362614:0,dashSpeedMode==1?AMBER:MUTED);
            UiCharts.drawHorizontalBars(this,c3x+6,c3y+22,cw-12,chBot-26,buildSpeedBars(),"暂无机器工序");
        }else{
            // Tab 2: BOM Composition & Internal Logistics
            JsonArray bomItems=activeBomItems();
            long totalPcs=0;for(var el:bomItems)if(el.getAsJsonObject().has("count"))totalPcs+=el.getAsJsonObject().get("count").getAsLong();

            // (0,0) BOM Parts Category Donut
            box(c0x,c0y,cw,chTop,0xff222e3c,CARD);
            fill(c0x+8,c0y+8,c0x+11,c0y+15,TEAL);
            text("建造部件构成环形图",c0x+16,c0y+7,WHITE);
            UiCharts.drawDonutBlock(this,dashDonut,c0x+6,c0y+22,cw-12,chTop-26,buildBomCategorySlices(bomItems),totalPcs+"件","整线","暂无建造部件");

            // (1,0) Top BOM Components Bar Chart
            box(c1x,c1y,cw,chTop,0xff222e3c,CARD);
            fill(c1x+8,c1y+8,c1x+11,c1y+15,GOLD);
            text("建造成本 Top 部件",c1x+16,c1y+7,WHITE);
            UiCharts.drawHorizontalBars(this,c1x+6,c1y+22,cw-12,chTop-26,buildBomTopBars(bomItems),"暂无建造部件");

            // (0,1) Internal Intermediate Throughput Bar Chart
            box(c2x,c2y,cw,chBot,0xff222e3c,CARD);
            fill(c2x+8,c2y+8,c2x+11,c2y+15,BLUE);
            text("内部中间料流量排行 (/"+units[unit]+")",c2x+16,c2y+7,WHITE);
            UiCharts.drawHorizontalBars(this,c2x+6,c2y+22,cw-12,chBot-26,buildIntermediateBars(),"当前无内部流转中间料");

            // (1,1) Supply Structure Donut
            box(c3x,c3y,cw,chBot,0xff222e3c,CARD);
            fill(c3x+8,c3y+8,c3x+11,c3y+15,0xffb985ff);
            text("物料供料结构环形图",c3x+16,c3y+7,WHITE);
            String[] sCenter={"0","物料"};
            UiCharts.drawDonutBlock(this,dashDonut2,c3x+6,c3y+22,cw-12,chBot-26,buildSupplyStructureSlices(sCenter),sCenter[0],sCenter[1],"暂无物料数据");
        }
        text("点击柱条、环形扇区或图例定位机器 / 设目标  ·  D 打开看板  ·  Esc 关闭",x+pad,y+b-12,MUTED);
    }
    void help(){
        menu("GTL Planner  0.10.1   /   快捷操作");
        card(ACTION,"产线图表看板","柱状图与环形图","D",BLUE,"打开净产出/输入排行、工序负载柱状图与耗电占比环形图",this::dashboardPanel,"ui:gauge",null,-1);
        card(ACTION,"局部聚焦","一层 / 两层","L",TEAL,"先选中机器，Esc 退出聚焦",()->{closePanel();localFocus((focusDepth+1)%3);},"ui:focus",null,-1);
        card(ACTION,"智能扩产","查看产能缺口","E",GOLD,"",this::startOrOpenExpansion,"ui:rocket",null,-1);
        card(ACTION,"建造清单","部件与订单","B",TEAL,"",this::bom,"ui:bom",null,-1);
        section("画布与配方");
        guide("ui:folder","打开与保存","Ctrl+P","每次修改自动保存视角与方案，Ctrl+S 保存，Ctrl+Z/Y 撤销与重做。");
        guide("ui:box","框选与移动","Ctrl+A","空白处左键向右框全包，向左框相交。Ctrl 或 Shift 点选增减，拖动标题整组移动。");
        guide("ui:focus","移动与定位","Home","中键或空格加左键平移。滚轮缩放，Home 查看全图，Ctrl+F 定位节点。");
        guide("ui:fit","界面缩放","Ctrl±","Ctrl+加减号调整规划器缩放，Ctrl+0 自动适配，列表按 PgUp/PgDn 翻页。");
        guide("ui:search","搜索配方","F","按 Page Up / Down 翻页。配方顶部 < > 切换机器类别组，点卡片右侧查看全部槽位。");
        guide("ui:book","原生 JEI","R / U","悬停物料或槽位，按 R 查配方、U 查用途。搜索框内加按 Alt。");
        guide("ui:list","配方明细","Tab","滚轮分区翻页，Tab 切换输入输出，Esc 返回配方列表。");
        section("机器与建设");
        guide("ui:bolt","整线优化","O","保留满载锁定，优先每道工序 1 台，再比较平均耗电。预览确认后整步应用。");
        guide("ui:wrench","右键配置机器","右键","点击「自动优化机器配置」指定台数并比较耗电，确认后应用。双仓可独立混装。");
        guide("ui:gauge","配平与产能","产能","点击总览的配平依据或工具栏模式切换，按已有设备测算最高净产、负载和瓶颈。");
        guide("ui:rocket","扩产预览","E","预览中可改目标、对比加机与升级。另存后建造，完工再点「确认建成」更新已建台数。");
        guide("ui:parallel","台数与并行","×N","已建 → 所需（+新增）指整道工序的机器数。单机并行是每台机器一次可处理的配方份数。");
        guide("ui:box","清单范围","B","整线总量包含已建。扩产时默认本次新增，未知台数先补填。零新增不生成空订单。");
        guide("ui:copy","AE2 订单","终端","在 ME 样板编码终端点「GTL订单」写入订单书样板。每页最多 81 种，超出后分多页。");
    }
    void guide(String icon,String label,String keycap,String description){
        card(GUIDE,label,description,keycap,TEAL,"",null,resolveIconKey(icon),null,-1);
    }
    public void m_7400_(List<Path> paths){
        if(state!=null&&paths.size()==1&&paths.get(0).toString().toLowerCase(Locale.ROOT).endsWith(".json"))action("file",paths.get(0).toString());
    }
    void beginSelection(String card,double x,double y,boolean extend){
        selection.begin(card,x,y,extend);
        drag=card;adjacencyDirty=true;
        hoverWire="";hoverWireObj=null;branches=List.of();
    }
    void trackSelection(double x,double y){
        if(!selection.active)return;
        int oldX=selection.offsetX,oldY=selection.offsetY;
        if(selection.framing){
            x=Math.max(left(),Math.min(w,x));
            y=Math.max(TOP,Math.min(bottom(),y));
        }
        if(!selection.track(x,y,zoom))return;
        if(selection.framing){
            List<String> inside=new ArrayList<>();
            for(Box n:boxes.values()){
                if(shown(n.id)&&selection.includes(sx(n.x),sy(n.y),sx(n.x+n.width),sy(n.y+n.height)))inside.add(n.id);
            }
            selection.setFrame(inside);
            adjacencyDirty=true;
        }else if(oldX!=selection.offsetX||oldY!=selection.offsetY){
            translateCards(selection.offsetX-oldX,selection.offsetY-oldY);
        }
    }
    void translateCards(int vx,int vy){
        for(String id:selected){
            Box n=boxes.get(id);
            if(n!=null){n.x+=vx;n.y+=vy;}
        }
        wiresDirty=true;
    }
    void cancelSelection(){
        if(!selection.active)return;
        if(!selection.framing)translateCards(-selection.offsetX,-selection.offsetY);
        selection.finish(true);drag=null;adjacencyDirty=true;
    }
    void finishSelection(){
        List<Object> positions=new ArrayList<>();
        if(!selection.framing&&(selection.offsetX!=0||selection.offsetY!=0)){
            for(String id:selected){
                Box n=boxes.get(id);
                if(n==null)continue;
                JsonObject original=o(n.n,"position");
                double x=num(original,"x")+2.0*selection.offsetX,y=num(original,"y")+2.0*selection.offsetY;
                if(Math.abs(x)>1000000||Math.abs(y)>1000000){
                    cancelSelection();notice("移动超出画布范围，已还原");return;
                }
                positions.add(Map.of("id",id,"position",Map.of("x",x,"y",y)));
            }
        }
        selection.finish(false);drag=null;adjacencyDirty=true;
        if(!positions.isEmpty())action("move",positions);
    }
    void drawSelection(){
        if(selection.framing&&selection.travelled){
            int x=(int)Math.round(Math.min(selection.startX,selection.endX));
            int y=(int)Math.round(Math.min(selection.startY,selection.endY));
            int a=(int)Math.round(Math.abs(selection.endX-selection.startX));
            int b=(int)Math.round(Math.abs(selection.endY-selection.startY));
            int ink=selection.crossing()?TEAL:BLUE;
            if(a>2&&b>2){
                fill(x+1,y+1,x+a-1,y+b-1,(ink&0xffffff)|0x21000000);
                fill(x,y,x+a,y+1,ink);fill(x,y+b-1,x+a,y+b,ink);
                fill(x,y+1,x+1,y+b-1,ink);fill(x+a-1,y+1,x+a,y+b-1,ink);
            }
            String label=(selection.crossing()?"相交选择":"完整框选")+"  ·  "+selected.size()+" 张";
            int bw=width(label)+12;
            int bx=Math.max(left()+2,Math.min(w-bw-2,(int)selection.endX+8));
            int by=Math.max(TOP+2,Math.min(bottom()-20,(int)selection.endY-21));
            box(bx,by,bw,17,ink,0xf009151e);text(label,bx+6,by+5,ink);
        }
    }
    void selectVisible(){
        selected.clear();
        for(String id:boxes.keySet())if(shown(id))selected.add(id);
        adjacencyDirty=true;
    }
    public boolean m_6375_(double rawX,double rawY,int button){
        double x=viewport.toVirtualX(rawX),y=viewport.toVirtualY(rawY);
        if(input!=null&&input.m_6375_(x,y,button))return true;
        Hit t=at(x,y);
        if(title!=null){
            if(activeDropdown!=null){
                if(button==1&&t!=null&&t.right!=null)t.right.run();
                else if(button==0&&t!=null&&t.left!=null)t.left.run();
                else if(x<modalX||x>modalX+modalWidth||y<modalY||y>modalY+modalHeight)closePanel();
                else if(x<ddX||x>ddX+ddW||y<ddY||y>ddY+ddH)closeDropdown();
                return true;
            }
            if(button==1&&t!=null&&t.right!=null)t.right.run();
            else if(button==0&&t!=null&&t.left!=null)t.left.run();
            else if(x<modalX||x>modalX+modalWidth||y<modalY||y>modalY+modalHeight)closePanel();
            return true;
        }
        if(selection.active||link!=null||pan.isPanning())return true;
        boolean canvas=x>=left()&&x<w&&y>=TOP&&y<bottom();
        if(button==2||(button==0&&canvas&&glfwGetKey(f_96541_.m_91268_().m_85439_(),GLFW_KEY_SPACE)==GLFW_PRESS)){
            pan.startPan(x,y);return true;
        }
        boolean extend=m_96637_()||m_96638_();
        if(t!=null){
            if(button==1&&t.right!=null){t.right.run();return true;}
            if(button==0&&t.node!=null&&canvas){
                if(t.key!=null&&!extend){
                    if(t.output)link=t;
                    else if(t.left!=null)t.left.run();
                    return true;
                }
                beginSelection(t.node,x,y,extend);return true;
            }
            if(button==0&&t.left!=null){t.left.run();return true;}
        }
        if(canvas){
            if(button==1&&!hoverWire.isEmpty()){if(branches.size()>1)chooseBranch();else action("deleteEdge",hoverWire);return true;}
            if(button==0)beginSelection(null,x,y,extend);
            else if(button==1)pan.startPan(x,y);
        }
        return true;
    }
    public boolean m_7979_(double a,double b,int button,double rx,double ry){
        double x=viewport.toVirtualX(a),y=viewport.toVirtualY(b);
        if(pan.handleMouseDragged(x,y,button,this))return true;
        if(button==0)trackSelection(x,y);
        return true;
    }
    public boolean m_6348_(double a,double b,int button){
        pan.stopPan();
        if(button!=0)return true;
        if(selection.active){
            trackSelection(viewport.toVirtualX(a),viewport.toVirtualY(b));
            finishSelection();return true;
        }
        if(link!=null){
            Hit from=link;link=null; Hit to=at(viewport.toVirtualX(a),viewport.toVirtualY(b));
            if(to!=null&&Objects.equals(from.node,to.node)&&Objects.equals(from.key,to.key)&&to.output){from.left.run();return true;}
            if(to!=null&&!to.output&&to.node!=null&&from.key.equals(to.key)){
                action("onConnect",Map.of("source",from.node,"target",to.node,"sourceHandle","out:"+from.key,"targetHandle","in:"+to.key));
            }else notice("请拖到相同物料的输入端口");
        }
        return true;
    }
    public boolean m_6050_(double x,double y,double delta){
        if(selection.active||link!=null)return true;
        int dir=delta>0?-1:1;
        if(altPicker!=null){altPicker.scroll+=dir;return true;}
        if(detailView!=null){detailView.wheel(viewport.toVirtualX(x),dir);return true;}
        if(activeDropdown!=null){dropdownScroll+=dir;return true;}
        if(title!=null){scroll+=dir;return true;}
        if(viewport.toVirtualX(x)<left()){overviewScroll+=dir*3;return true;}
        return pan.handleMouseScrolled(viewport.toVirtualX(x),viewport.toVirtualY(y),delta,this);
    }
    public boolean m_5534_(char c,int mods){return input!=null&&input.m_5534_(c,mods);}
    public boolean m_7933_(int key,int scan,int mods){
        if(selection.active||link!=null){
            if(key==GLFW_KEY_ESCAPE){cancelSelection();link=null;}
            return true;
        }
        if((mods&GLFW_MOD_CONTROL)!=0){
            if(key==GLFW_KEY_EQUAL||key==GLFW_KEY_KP_ADD){changeUiScale(1);return true;}
            if(key==GLFW_KEY_MINUS||key==GLFW_KEY_KP_SUBTRACT){changeUiScale(-1);return true;}
            if(key==GLFW_KEY_0||key==GLFW_KEY_KP_0){changeUiScale(0);return true;}
        }
        if(altPicker!=null){
            if(key==GLFW_KEY_ESCAPE){closeAltPicker();return true;}
            if(key==GLFW_KEY_PAGE_UP||key==GLFW_KEY_PAGE_DOWN){
                altPicker.scroll+=(key==GLFW_KEY_PAGE_UP?-1:1)*Math.max(1,altPicker.visRows);return true;
            }
            if(key==GLFW_KEY_ENTER||key==GLFW_KEY_KP_ENTER){
                if(!altPicker.filtered.isEmpty())pickAltOption(altPicker.filtered.get(0));
                return true;
            }
            if(m_96639_()&&(key==GLFW_KEY_R||key==GLFW_KEY_U)&&!hoverKey.isEmpty()&&!hoverKey.equals("power")){
                if(!JeiLink.lookup(hoverKey,key==GLFW_KEY_U))notice("当前无法打开 JEI");
                return true;
            }
            if(input!=null)return input.m_7933_(key,scan,mods);
            return true;
        }
        if(detailView!=null&&detailView.key(this,key))return true;
        if(key==GLFW_KEY_ESCAPE){
            if(activeDropdown!=null){closeDropdown();return true;}
            if(title!=null){closePanel();return true;}
            if(focusDepth>0){resetFocus();return true;}
            m_7379_();return true;
        }
        if(key==GLFW_KEY_PAGE_UP||key==GLFW_KEY_PAGE_DOWN){
            int step=key==GLFW_KEY_PAGE_UP?-1:1;
            if(title!=null&&panelMode==PanelMode.LIST){scroll+=step*Math.max(1,visible-1);return true;}
            if(panelMode==PanelMode.SEARCH){goSearchPage(searchPage+step);return true;}
            if(panelMode==PanelMode.RECIPES){goRecipePage(recipePage+step);return true;}
        }
        if(input!=null&&!(m_96639_()&&(key==GLFW_KEY_R||key==GLFW_KEY_U))){
            if(key==GLFW_KEY_ENTER||key==GLFW_KEY_KP_ENTER){submit.accept(input.m_94155_());return true;}
            return input.m_7933_(key,scan,mods);
        }
        if(state==null)return true;
        if((key==GLFW_KEY_R||key==GLFW_KEY_U)&&!hoverKey.isEmpty()&&!hoverKey.equals("power")){
            if(!JeiLink.lookup(hoverKey,key==GLFW_KEY_U))notice("当前无法打开 JEI");return true;
        }
        if(title!=null){if(key==GLFW_KEY_DOWN)scroll++;if(key==GLFW_KEY_UP)scroll--;return true;}
        switch(key){
            case GLFW_KEY_A->{if((mods&GLFW_MOD_CONTROL)!=0||m_96637_())selectVisible();else return super.m_7933_(key,scan,mods);}
            case GLFW_KEY_HOME->{resetFocus();fit();}
            case GLFW_KEY_G->toggleBus();
            case GLFW_KEY_L->localFocus((focusDepth+1)%3);
            case GLFW_KEY_D->dashboardPanel();
            case GLFW_KEY_B->bom();
            case GLFW_KEY_O->lineStart(true,false);
            case GLFW_KEY_E->startOrOpenExpansion();
            case GLFW_KEY_F->{if(m_96637_())find();else search("");}
            case GLFW_KEY_S->{if(m_96637_())action("save");}
            case GLFW_KEY_Z->{if(m_96637_())action("undo");}
            case GLFW_KEY_Y->{if(m_96637_())action("redo");}
            case GLFW_KEY_DELETE->{if(!selected.isEmpty())action("removeNodes",List.copyOf(selected));}
            default->{return super.m_7933_(key,scan,mods);}
        }
        return true;
    }
}
