package gtl.planner;

import com.google.gson.*;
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
    static final int BG=0xff0b141f,SURFACE=0xff101f2d,CARD=0xff172b3b,BORDER=0xff305063,
        WHITE=0xffe9f4fb,MUTED=0xff9cb6c9,TEAL=0xff60e2c1,GOLD=0xffffc773,BLUE=0xff62ceff,RED=0xffff8885;
    static final int TOP=47,FOOT=19,LEFT=148;
    static final String[] units={"s","m","h","t"};
    static final double[] multipliers={1,60,3600,.05};
    static BoardScreen instance;
    static void open(String recipe){
        if(instance==null)instance=new BoardScreen();
        BoardScreen b=instance;
        b.closePanel();
        Minecraft.m_91087_().m_91152_(b);
        if(b.state==null)b.action("view");
        if(recipe!=null)b.action("add",recipe);
    }
    private BoardScreen(){super(Component.m_237113_("GTL 产线规划器"));}
    public boolean m_7043_(){return false;}
    public void m_7379_(){closePanel();f_96541_.m_91152_(null);}
    public void m_7861_(){pan.stopPan();drag=null;link=null;}
    protected void m_7856_(){
        int scale=12;
        while(scale>4 && (f_96543_*12/scale<655||f_96544_*12/scale<375))scale--;
        viewport=new BoardViewportTransform(12,scale,f_96543_*12,f_96544_*12);
        w=viewport.getVirtualWidth();h=viewport.getVirtualHeight();
        if(input!=null)closePanel();
        if(state!=null)fit();
    }
    BoardViewportTransform viewport;
    final CanvasPanZoomHandler pan=new CanvasPanZoomHandler();
    final WireSpatialIndex wires=new WireSpatialIndex();
    final Map<String,ItemStack> stacks=new HashMap<>();
    final List<Hit> hits=new ArrayList<>();
    final LinkedHashMap<String,Box> boxes=new LinkedHashMap<>();
    final Set<String> selected=new LinkedHashSet<>();
    final List<Row> rows=new ArrayList<>();
    record Hit(int x,int y,int w,int h,String tip,Runnable left,Runnable right,String key,String node,boolean output){
        boolean contains(double a,double b){return a>=x&&a<x+w&&b>=y&&b<y+h;}
    }
    record Row(String text,int color,String tip,Runnable click,String key){}
    static final class Box {
        int x,y,width=171,height;
        JsonObject n,d,info,z;
        String id;
        Box(JsonObject node,JsonObject state){
            n=node;id=s(n,"id");d=o(n,"data");info=o(o(state,"detail"),id);z=o(o(o(state,"solve"),"nodes"),id);
            x=(int)Math.round(num(o(n,"position"),"x")*.5); y=(int)Math.round(num(o(n,"position"),"y")*.5);
            height=s(d,"nodeType").equals("note")?63:yes(d,"collapsed")?34:44+Math.max(arr(info,"input").size(),arr(info,"output").size())*14;
        }
        int portY(boolean output,String key){
            int i=0;
            for(var k:arr(info,output?"output":"input")){if(k.getAsString().equals(key))break;i++;}
            return y+(yes(d,"collapsed")?22:41+14*i);
        }
    }
    GuiGraphics g;
    int w,h,mx,my,unit,overviewScroll,scroll,visible,modalX,modalY,modalWidth,modalHeight,pending;
    long until,revision;
    double px,py,zoom=1,dx,dy;
    JsonObject state,plan,solve;
    String message="",title,drag,hoverKey="",hoverWire="",filter="",tip="";
    Hit link;
    EditBox input;
    Consumer<String> submit;
    boolean showLeft=true,moved;
    static JsonObject o(JsonObject a,String k){return a!=null&&a.get(k) instanceof JsonObject b?b:new JsonObject();}
    static JsonArray arr(JsonObject a,String k){return a!=null&&a.get(k) instanceof JsonArray b?b:new JsonArray();}
    static String s(JsonObject a,String k){return a!=null&&a.get(k) instanceof JsonPrimitive b?b.getAsString():"";}
    static boolean yes(JsonObject a,String k){return "true".equals(s(a,k));}
    static double num(JsonObject a,String k){return a!=null&&a.get(k) instanceof JsonPrimitive b&&b.isNumber()?b.getAsDouble():0;}
    static String kind(String k){return k.equals("power")?"power":k.substring(0,k.indexOf(':'));}
    static String rid(String k){return k.substring(k.indexOf(':')+1);}
    static int color(String k){return k.startsWith("fluid:")?BLUE:k.equals("power")?WHITE:GOLD;}
    String name(String k){String t=s(o(state,"names"),k);return t.isEmpty()?rid(k):t;}
    static String fmt(double n){
        if(n==0)return "0";
        if(Math.abs(n)>=1e7||Math.abs(n)<.001)return String.format(Locale.ROOT,"%.3g",n);
        return java.math.BigDecimal.valueOf(n).setScale(3,java.math.RoundingMode.HALF_UP).stripTrailingZeros().toPlainString();
    }
    String compact(double n){
        String[] suffix={"","k","M","G","T","P","E"};int i=0;
        while(n>=1000&&i<6){n/=1000;i++;}
        return fmt(Math.round(n*(n>=100?1:10))/(n>=100?1.:10.))+suffix[i];
    }
    String rate(String k,double v){return k.equals("power")?fmt(v)+" EU/t":fmt(v*multipliers[unit])+(k.startsWith("fluid:")?" L":"")+"/"+units[unit];}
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
    void fit(){
        if(boxes.isEmpty()){zoom=1;px=left()+15;py=TOP+20;return;}
        int x=1000000,y=x,r=-x,b=-x;
        for(Box n:boxes.values()){x=Math.min(x,n.x);y=Math.min(y,n.y);r=Math.max(r,n.x+n.width);b=Math.max(b,n.y+n.height);}
        zoom=Math.max(.08,Math.min(1.25,Math.min((w-left()-32.)/(r-x),(bottom()-TOP-30.)/(b-y))));
        px=(w+left()-(x+r)*zoom)/2;py=(bottom()+TOP-(y+b)*zoom)/2;
    }
    void focus(String id){
        Box n=boxes.get(id);if(n==null)return;
        selected.clear();selected.add(id);zoom=1.15;
        px=(w+left()-(n.x*2+n.width)*zoom)/2;py=(bottom()+TOP-(n.y*2+n.height)*zoom)/2;
        closePanel();
    }
    void notice(String msg){message=msg;until=System.currentTimeMillis()+6500;}
    void action(Object... args){
        closePanel();pending++;
        String op=args[0].toString();
        Session.request(v->{
            pending--;
            if(v.has("error")){notice(s(v,"error"));return;}
            boolean reset=state==null||!s(plan,"id").equals(s(o(v,"plan"),"id"))||op.equals("autoArrange");
            state=v;plan=o(v,"plan");solve=o(v,"solve");boxes.clear();
            String newest=null;
            for(var n:arr(plan,"nodes")){Box box=new Box(n.getAsJsonObject(),state);boxes.put(box.id,box);newest=box.id;}
            selected.retainAll(boxes.keySet());
            if(reset){fit();overviewScroll=0;}
            if(Set.of("add","addStickyNote","addUtilityNode").contains(op)&&newest!=null)focus(newest);
            if(v.has("notice"))notice(s(v,"notice"));
            for(Box n:boxes.values())if(n.d.has("recipeId")&&absent(s(n.d,"recipeId"))){
                notice("方案含客户端未加载的配方，请查看诊断。");break;
            }
        },args);
    }
    void query(Consumer<JsonObject> fn,Object... args){
        long token=++revision;pending++;
        Session.request(v->{pending--;if(revision!=token)return;if(v.has("error"))notice(s(v,"error"));else fn.accept(v);},args);
    }
    void closePanel(){if(input!=null)m_7522_(null);title=null;input=null;submit=null;rows.clear();scroll=0;revision++;link=null;drag=null;pan.stopPan();}
    void fill(int x,int y,int a,int b,int c){g.m_280509_(x,y,a,b,c);}
    void text(String str,int x,int y,int c){g.m_280056_(f_96547_,str,x,y,c,false);}
    int width(String str){return f_96547_.m_92895_(str);}
    String cut(String str,int max){return width(str)<=max?str:f_96547_.m_92834_(str,Math.max(0,max-7))+"…";}
    void box(int x,int y,int a,int b,int edge,int bg){fill(x,y,x+a,y+b,edge);fill(x+1,y+1,x+a-1,y+b-1,bg);}
    Hit hit(int x,int y,int a,int b,String hover,Runnable click,Runnable right,String key,String node,boolean out){
        Hit t=new Hit(x,y,a,b,hover,click,right,key,node,out);hits.add(t);return t;
    }
    Hit at(double x,double y){for(int i=hits.size()-1;i>=0;i--){Hit t=hits.get(i);if(t.contains(x,y))return t;}return null;}
    void button(String label,int x,int y,int a,String help,Runnable fn){
        boolean over=hit(x,y,a,16,help,fn,null,null,null,false).contains(mx,my);
        box(x,y,a,16,over?TEAL:BORDER,over?0xff215051:CARD);
        text(label,x+(a-width(label))/2,y+4,over?TEAL:WHITE);
    }
    void icon(String k,int x,int y){
        if(k==null||k.isEmpty())return;
        if(k.startsWith("fluid:")){
            if(JeiLink.drawFluid(g,rid(k),x,y))return;
            fill(x+2,y+1,x+8,y+9,0xff245273);fill(x+3,y+3,x+7,y+8,BLUE);return;}
        if(k.equals("power")){text("E",x+2,y+1,WHITE);return;}
        String id=k.startsWith("item:")?rid(k):k;
        ItemStack stack=stacks.computeIfAbsent(id,v->{
            var key=ResourceLocation.m_135820_(v);
            return key!=null&&ForgeRegistries.ITEMS.containsKey(key)?new ItemStack(ForgeRegistries.ITEMS.getValue(key)):ItemStack.f_41583_;
        });
        if(stack.m_41619_()){fill(x+2,y+2,x+8,y+8,GOLD);return;}
        var pose=g.m_280168_();pose.m_85836_();pose.m_85837_(x,y,0);pose.m_85841_(.65f,.65f,1);
        g.m_280480_(stack,0,0);pose.m_85849_();
    }
    void chrome(){
        fill(0,0,w,TOP,SURFACE);fill(0,TOP-1,w,TOP,BORDER);
        text("GTL",8,8,TEAL);text("产线规划",32,8,WHITE);
        text(cut(s(plan,"name"),w-368),92,8,MUTED);
        button("规划库",w-258,4,45,"新建、示例、保存与导入导出",this::library);
        button("+ 配方",w-210,4,49,"搜索物品 / 流体  ·  F",()->search(""));
        button("+ 节点",w-158,4,48,"",this::utilities);
        button("清单",w-107,4,37,"建造清单  ·  B",this::bom);
        button("帮助",w-67,4,37,"操作说明",this::help);
        button("×",w-27,4,21,"退出  ·  Esc",this::m_7379_);
        button(showLeft?"收起":"总览",6,25,37,"物流总览",()->{showLeft=!showLeft;fit();});
        button("撤销",46,25,34,"Ctrl + Z",()->action("undo"));button("重做",83,25,34,"Ctrl + Y",()->action("redo"));
        button("自动连线",120,25,55,"按物料匹配端口",()->action("autoWireAll"));
        button("整理",178,25,35,"自动排列机器",()->action("autoArrange"));
        button("全图",216,25,34,"适应画布  ·  Home",this::fit);
        button("定位",253,25,34,"查找节点  ·  Ctrl + F",this::find);
        boolean strict=yes(plan,"strictEdges");
        button(strict?"按连线供料":"AE 全局共享",292,25,79,"切换配平约束",()->action("options",Map.of("strictEdges",!strict)));
        button("上限 "+tier(plan.has("maxTier")?(int)num(plan,"maxTier"):14),374,25,70,"选择科技上限",()->choose("科技上限",arr(state,"tiers"),true,v->action("options",Map.of("maxTier",v))));
        button("/"+units[unit],447,25,28,"切换速率单位",()->unit=(unit+1)%4);
        button("诊断 "+arr(solve,"warnings").size(),478,25,52,"求解状态与警告",this::diagnostics);
        boolean collapsed=boxes.values().stream().anyMatch(b->yes(b.d,"collapsed"));
        button(collapsed?"展开全部":"折叠全部",533,25,53,"切换所有机器卡片",()->action("setAllMachinesCollapsed",!collapsed));
        if(w>682)text("GTL 1.4.5.5",w-78,29,MUTED);
        fill(0,bottom(),w,h,SURFACE);fill(0,bottom(),w,bottom()+1,BORDER);
        String status=pending>0?"正在计算…":state==null?"初始化":s(solve,"status").equals("optimal")?"配平完成":s(solve,"status");
        String hint=System.currentTimeMillis()<until?message:status+"   ·   "+boxes.size()+" 节点   "+arr(plan,"edges").size()+" 连线     左拖移动   中键平移   滚轮缩放   右键设置   R / U 查 JEI";
        text(cut(hint,w-65),8,h-13,System.currentTimeMillis()<until?GOLD:TEAL);text(Math.round(zoom*100)+"%",w-43,h-13,MUTED);
    }
    void overview(){
        fill(0,TOP,LEFT,bottom(),SURFACE);fill(LEFT-1,TOP,LEFT,bottom(),BORDER);
        text("产线总览",9,TOP+9,WHITE);text("× "+fmt(num(solve,"totalMachineCount"))+" 台",91,TOP+9,TEAL);
        int y=TOP+27;
        for(String[] a:new String[][]{{"耗电","totalEUtConsumed"},{"发电","totalEUtGenerated"},{"峰值","peakEUt"},{"算力","totalCwu"}}){
            text(a[0],9,y,MUTED);text(cut(fmt(num(solve,a[1]))+(a[0].equals("算力")?" CWU/t":" EU/t"),101),40,y,WHITE);y+=13;
        }
        fill(7,y,LEFT-8,y+1,BORDER);y+=7;
        List<JsonObject> lines=new ArrayList<>();
        for(String key:List.of("netOutputs","netInputs","resources")){
            for(var t:arr(solve,key)){JsonObject row=t.getAsJsonObject();if(!lines.contains(row))lines.add(row);}
        }
        int cap=(bottom()-y-16)/15;
        overviewScroll=Math.min(Math.max(0,lines.size()-cap),Math.max(0,overviewScroll));
        text("物流  ·  净产出 / 净输入",8,y,MUTED);y+=15;
        for(int i=overviewScroll;i<Math.min(lines.size(),overviewScroll+cap);i++,y+=15){
            var row=lines.get(i);String k=s(row,"key");double net=num(row,"netPerSec");
            if(Math.abs(net)<1e-7)net=0;
            String value=(net>0?"+":"")+fmt(net*multipliers[unit]);
            int c=num(row,"deficit")>0?RED:net>0?TEAL:net<0?GOLD:MUTED;
            String full=name(k)+"  "+rate(k,net)+"\n生产 "+rate(k,num(row,"producedPerSec"))+"    消耗 "+rate(k,num(row,"consumedPerSec"))+"\n点击设定目标 / 供料策略";
            if(hit(3,y-2,LEFT-6,14,full,()->resource(k,null,false),()->recipes(k,false,null),k,null,false).contains(mx,my))fill(4,y-2,LEFT-4,y+12,CARD);
            icon(k,7,y);text(cut(name(k),73),20,y+1,c);text(cut(value,48),95,y+1,c);
        }
    }
    void segment(int x,int y,int a,int b,int c){
        if(x==a||y==b){fill(Math.min(x,a),Math.min(y,b),Math.max(x,a)+1,Math.max(y,b)+1,c);return;}
        var pose=g.m_280168_();pose.m_85836_();pose.m_85837_(x+.5,y+.5,0);
        pose.m_252781_(new org.joml.Quaternionf().rotationZ((float)Math.atan2(b-y,a-x)));
        pose.m_85837_(0,-.5,0);fill(0,0,(int)Math.ceil(Math.hypot(b-y,a-x))+1,1,c);pose.m_85849_();
    }
    void curve(float x,float y,float a,float b,int c,boolean cycle){
        float[] cp=new float[4];ConnectionRenderer.computeControlPoints(x,y,a,b,1,-1,cp);
        int steps=Math.min(90,Math.max(16,(int)Math.hypot(a-x,b-y)/4));
        int lastx=(int)x,lasty=(int)y;
        for(int i=1;i<=steps;i++){
            float t=i/(float)steps,q=1-t;
            int xx=Math.round(q*q*q*x+3*q*q*t*cp[0]+3*q*t*t*cp[2]+t*t*t*a);
            int yy=Math.round(q*q*q*y+3*q*q*t*y+3*q*t*t*b+t*t*t*b);
            if(!cycle||i%5<4){
                segment(lastx,lasty,xx,yy,c);
            }
            lastx=xx;lasty=yy;
        }
    }
    void canvas(){
        int l=left();fill(0,0,w,h,BG);
        int gap=(int)Math.max(12,32*zoom);
        for(int i=(int)(px%gap);i<w;i+=gap)for(int j=(int)(py%gap);j<bottom();j+=gap)fill(i,j,i+1,j+1,0xff243949);
        var pose=g.m_280168_();
        g.m_280588_((int)viewport.toRawX(l),(int)viewport.toRawY(TOP),(int)viewport.toRawX(w),(int)viewport.toRawY(bottom()));
        wires.clear();hoverWire="";
        for(var entry:arr(plan,"edges")){
            JsonObject e=entry.getAsJsonObject(),d=o(e,"data");
            Box a=boxes.get(s(e,"source")),b=boxes.get(s(e,"target"));if(a==null||b==null)continue;
            String id=s(e,"id"),k=s(d,"resourceKind").equals("power")?"power":s(d,"resourceKind")+":"+s(d,"resourceId");
            int x=sx(a.x+a.width),y=sy(a.portY(true,k)),u=sx(b.x),v=sy(b.portY(false,k));
            if(Math.max(x,u)<l-80||Math.min(x,u)>w+80||Math.max(y,v)<TOP||Math.min(y,v)>bottom())continue;
            if(u>=x||zoom<=.4)wires.insert(id,x,y,u,v,1,-1);int c=color(k);
            if(u<x&&zoom>.4){
                int lane=Math.max(sy(a.y+a.height),sy(b.y+b.height))+9+Math.abs(k.hashCode()%4)*5;
                if(lane>bottom()-10)lane=Math.min(sy(a.y),sy(b.y))-10;
                int ex=x+9,eu=u-9;
                fill(x,y,ex+1,y+1,c);fill(eu,v,u,v+1,c);
                fill(ex,Math.min(y,lane),ex+1,Math.max(y,lane)+1,c);
                fill(eu,Math.min(v,lane),eu+1,Math.max(v,lane)+1,c);
                for(int ix=Math.max(-12,eu);ix<Math.min(w+8,ex);ix+=9)fill(ix,lane,Math.min(ex,ix+6),lane+1,c);
                if(mx>=eu&&mx<=ex&&Math.abs(my-lane)<4){hoverWire=id;tip=name(k)+"  "+rate(k,num(o(o(solve,"edges"),id),"flowPerSec"))+"  右键断开";}
                y=v=lane;
            }else curve(x,y,u,v,c,yes(d,"isCycle"));
            if(zoom>.72&&Math.abs(u-x)>56){
                var result=o(o(solve,"edges"),id);
                String t=fmt(num(result,"flowPerSec")*(k.equals("power")?1:multipliers[unit]));
                int mid=(x+u-width(t))/2;
                int ly=(y+v)/2;
                if(u<x)mid=(int)(u+(x-u)*.25)-width(t)/2;
                fill(mid-2,ly-6,mid+width(t)+2,ly+5,BG);text(t,mid,ly-4,yes(result,"isBottleneck")?RED:c);
            }
        }
        for(var wire:wires.queryCandidates(mx,my,5)){
            if(ConnectionRenderer.isPointNearBezier(wire.x1(),wire.y1(),wire.x2(),wire.y2(),mx,my,4)){
                hoverWire=wire.edge();tip="流量 "+fmt(num(o(o(solve,"edges"),hoverWire),"flowPerSec"))+" /s  ·  右键断开";break;
            }
        }
        for(Box b:boxes.values()){
            int x=sx(b.x),y=sy(b.y),a=sx(b.x+b.width)-x,height=sy(b.y+b.height)-y;
            if(x>w||x+a<l||y>bottom()||y+height<TOP)continue;
            pose.m_85836_();pose.m_85837_(x,y,0);pose.m_85841_((float)zoom,(float)zoom,1);
            drawBox(b,x,y,a,height);pose.m_85849_();
        }
        if(link!=null)curve(link.x+link.w,link.y+link.h/2,mx,my,color(link.key),false);
        if(boxes.isEmpty()){
            int x=(w+l)/2,y=(bottom()+TOP)/2;
            String line=state==null?(pending>0?"正在建立 59,131 条 GTL 配方索引…":"加载失败，请查看底部信息"):"按 F 搜索物品，或在 JEI 配方页点击加入规划";
            text(line,x-width(line)/2,y-12,WHITE);
            String sub=state==null?"首次加载需要一些时间，关闭画布后仍会继续":"也可以在规划库中导入原来的 JSON 方案";
            text(sub,x-width(sub)/2,y+8,MUTED);
        }
        g.m_280618_();
    }
    void poseMini(String id,int height){
        var p=g.m_280168_();p.m_85836_();p.m_85837_(64,Math.max(16,height/2-16),0);p.m_85841_(3.4f,3.4f,1);icon(id,0,0);p.m_85849_();
    }
    void drawBox(Box b,int x,int y,int a,int height){
        JsonObject d=b.d,z=b.z,info=b.info,ph=o(z,"physics");
        boolean machine=s(d,"nodeType").equals("machine"),note=s(d,"nodeType").equals("note");
        int accent=note?switch(s(d,"color")){case "cyan"->BLUE;case "rose"->RED;case "emerald"->TEAL;case "violet"->0xffc3a5ff;default->GOLD;}:machine&&!yes(ph,"valid")?RED:TEAL;
        box(0,0,b.width,b.height,selected.contains(b.id)?WHITE:BORDER,CARD);
        fill(1,1,b.width-1,18,0xff214054);fill(1,1,3,18,accent);
        String title=s(info,"name"),summary=machine?"×"+fmt(num(z,"ceilMachineCount")):"";
        String help=title+(note?"\n"+s(d,"body"):"")+(machine?"\n"+s(d,"recipeId")+"\n"+s(z,"statusMessage")+" "+s(ph,"error"):"")+"\n右键设置  ·  拖动卡片";
        Hit card=hit(x,y,a,height,help,null,()->configure(b),null,b.id,false);
        if(zoom<.35){
            fill(5,6,b.width-6,12,accent);
            if(machine){
                poseMini(s(d,"machineId"),b.height);
                for(boolean out:new boolean[]{true,false}){int yi=26;for(var key:arr(info,out?"output":"input")){
                    int xx=out?143:6;fill(xx,yi,xx+20,yi+6,color(key.getAsString()));yi+=12;
                }}
            }return;
        }
        if(machine)icon(s(d,"machineId"),6,4);
        text(cut(title,machine?108:151),machine?20:7,5,WHITE);
        if(note){
            String body=s(d,"body");
            for(int i=0;i<3&&!body.isEmpty();i++){
                String line=f_96547_.m_92834_(body,157);text(line,7,23+11*i,accent);body=body.substring(line.length());
            }
            return;
        }
        if(machine){
            text(cut(summary,39),130,5,accent);
            String spec=tier((int)num(d,"voltageTier"))+" "+fmt(num(d,"amps"))+"A  ×"+fmt(num(ph,"totalParallel"))+"   "+fmt(num(ph,"actualDuration"))+"t  "+fmt(num(ph,"actualEUt"))+" EU/t";
            text(cut(yes(ph,"valid")?spec:s(ph,"error"),159),6,22,yes(ph,"valid")?MUTED:RED);
        }else text(cut(rate(s(d,"resourceKind"),num(d,"ratePerSec")),156),7,22,TEAL);
        if(yes(d,"collapsed"))return;
        fill(85,35,86,b.height-4,BORDER);
        for(boolean out:new boolean[]{false,true}){
            int row=0;
            for(var item:arr(info,out?"output":"input")){
                String k=item.getAsString();int yy=35+14*row++,xx=out?89:4;
                double value=machine?(k.equals("power")?num(z,out?"totalGeneratedEUt":"totalEUt"):num(o(z,out?"outputRates":"inputRates"),k)):num(d,"ratePerSec");
                double displayed=value*(k.equals("power")?1:multipliers[unit]);
                String valueText=fmt(displayed);
                if(width(valueText)>29&&displayed>1)valueText=compact(displayed);
                String label=name(k);
                int col=color(k);
                fill(out?168:0,yy+3,out?171:3,yy+10,col);
                icon(k,xx+1,yy+1);text(cut(label,36),xx+13,yy+2,WHITE);text(cut(valueText,29),xx+50,yy+2,col);
                String detail=label+"  "+rate(k,value)+"\n"+k+"\n左键展开工艺   右键设定目标   R / U 查 JEI"+(out?"\n拖至同物料输入端口建立连线":"");
                hit(x+(int)(xx*zoom)-3,y+(int)(yy*zoom),Math.max(6,(int)(85*zoom)),Math.max(3,(int)(14*zoom)),detail,
                    ()->{if(k.equals("power"))configure(b);else recipes(k,out,b);},()->resource(k,b,out),k,b.id,out);
            }
        }
    }
    public void m_88315_(GuiGraphics graphics,int mouseX,int mouseY,float frame){
        g=graphics;hits.clear();tip="";hoverKey="";
        mx=(int)viewport.toVirtualX(mouseX);my=(int)viewport.toVirtualY(mouseY);
        var pose=g.m_280168_();pose.m_85836_();float scale=viewport.getRenderScale();pose.m_85841_(scale,scale,1);
        canvas();hits.removeIf(t->t.node!=null&&(mx<left()||my<TOP||my>=bottom()));
        if(showLeft)overview();
        if(state!=null)chrome();
        else {text("GTL    /    产线规划器",12,12,TEAL);text(cut(message,w-24),12,h-18,GOLD);button("×",w-30,6,22,"返回",this::m_7379_);}
        if(title!=null){hits.clear();tip="";panel(frame);}
        Hit t=at(mx,my);
        if(t!=null){tip=t.tip;hoverKey=t.key==null?"":t.key;}
        if(!tip.isEmpty()&&drag==null&&link==null&&!pan.isPanning()&&input==null){
            List<String> lines=new ArrayList<>();int max=Math.min(340,w-22);
            for(String line:tip.split("\n")){
                while(width(line)>max&&lines.size()<7){String part=f_96547_.m_92834_(line,max);lines.add(part);line=line.substring(part.length());}
                if(!line.isBlank())lines.add(cut(line,max));
            }
            int tw=lines.stream().mapToInt(this::width).max().orElse(0)+12,th=lines.size()*12+7;
            int x=Math.max(2,Math.min(mx+10,w-tw-4)),y=my+th+16<h?my+13:Math.max(2,my-th-5);
            pose.m_85836_();pose.m_85837_(0,0,350);box(x,y,tw,th,BORDER,0xff071019);
            for(String line:lines){text(line,x+6,y+5,WHITE);y+=12;}pose.m_85849_();
        }
        pose.m_85849_();g=null;
    }
    void menu(String t){closePanel();title=t;}
    void row(String name,Runnable fn){row(name,WHITE,"",fn,null);}
    void row(String name,int c,String help,Runnable fn,String k){rows.add(new Row(name,c,help,fn,k));}
    void info(String line){row(line,MUTED,line,null,null);}
    void geometry(){
        modalWidth=Math.min(485,w-50);modalHeight=Math.min(h-62,336);
        modalX=(w-modalWidth)/2;modalY=(h-modalHeight)/2;
    }
    void panel(float frame){
        geometry();int x=modalX,y=modalY,a=modalWidth,b=modalHeight;
        var pose=g.m_280168_();pose.m_85836_();pose.m_85837_(0,0,180);
        fill(0,0,w,h,0xbc050a10);
        box(x,y,a,b,BORDER,SURFACE);fill(x+1,y+1,x+a-1,y+24,CARD);
        text(cut(title,a-50),x+10,y+8,TEAL);button("×",x+a-23,y+4,18,"关闭",this::closePanel);
        int top=y+29;
        if(input!=null){
            input.m_88315_(g,mx,my,frame);
            button("确定",x+a-55,top+1,45,"Enter",()->submit.accept(input.m_94155_()));
            top+=25;
        }
        visible=(y+b-top-20)/18;
        scroll=Math.max(0,Math.min(scroll,Math.max(0,rows.size()-visible)));
        for(int i=scroll;i<Math.min(scroll+visible,rows.size());i++){
            Row r=rows.get(i);int yy=top+18*(i-scroll);
            if(r.click!=null)fill(x+7,yy,x+a-9,yy+17,CARD);
            boolean over=hit(x+7,yy,a-16,17,r.tip.isEmpty()&&width(r.text)>a-48?r.text:r.tip,r.click,null,r.key,null,false).contains(mx,my);
            if(over&&r.click!=null)fill(x+7,yy,x+a-9,yy+17,0xff245057);
            if(r.key!=null)icon(r.key,x+12,yy+3);
            text(cut(r.text,a-42),x+(r.key==null?13:28),yy+4,r.color);
        }
        if(rows.size()>visible){
            int range=visible*18;int sy=top+range*scroll/rows.size();
            fill(x+a-6,sy,x+a-4,sy+Math.max(5,range*visible/rows.size()),TEAL);
        }
        text((input==null?"滚轮翻阅   ·   Esc 关闭":"Enter 确定   ·   Ctrl + V 粘贴")+"     "+rows.size()+" 项",x+12,y+b-14,MUTED);
        pose.m_85849_();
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
    void search(String q){
        ask("添加配方  /  中文、ID、化学式、@模组、=精确名称",q,this::search);
        results(q);input.m_94151_(this::results);
    }
    void results(String q){
        filter=q;
        query(v->{
            scroll=0;rows.clear();
            for(var e:arr(v,"rows")){
                var r=e.getAsJsonObject();String k=s(r,"key");
                row(s(r,"name")+"   "+s(r,"formula")+"     制造 "+s(r,"make")+"    用途 "+s(r,"use")+"     "+rid(k),color(k),"左键选择操作，悬停按 Alt + R / U 查询 JEI",()->resource(k,null,false),k);
            }
            if(rows.isEmpty())info("没有匹配结果，可尝试 PTFE 或 H2SO4");
        },"search",q);
    }
    boolean absent(String id){
        if(f_96541_==null||f_96541_.f_91073_==null)return false;
        var key=ResourceLocation.m_135820_(id);
        return key!=null&&f_96541_.f_91073_.m_7465_().m_44043_(key).isEmpty();
    }
    void recipes(String k,boolean use,Box b){
        query(v->{
            menu((use?"用途  /  ":"制造  /  ")+name(k));
            for(var e:arr(v,"rows")){
                JsonObject r=e.getAsJsonObject();String id=s(r,"id");
                if(absent(id))continue;
                String basic=s(r,"name")+"  "+s(r,"eu")+" EU/t  "+s(r,"t")+"t"+(r.has("cir")?"  电路 "+s(r,"cir"):"");
                String io=s(r,"io");
                row(basic+"    "+io,WHITE,io+"\n"+id+"\n点击选择机器",()->machines(id,b,k,use),k);
            }
            if(rows.isEmpty())info("没有收录或当前客户端未加载该路线。可在 JEI 查询。");
            row("返回物料搜索",()->search(filter));
        },"recipes",k,use);
    }
    void machines(String rid,Box b,String k,boolean use){
        query(v->{
            menu("选择机器  /  "+rid);
            boolean change=k==null;
            Consumer<String> add=m->{
                if(change){patch(b,"machineId",m);return;}
                Map<String,Object> opts=new HashMap<>();if(m!=null)opts.put("machineId",m);
                if(b!=null)opts.put("connectTo",Map.of("nodeId",b.id,"side",use?"output":"input","kind",kind(k),"resourceId",rid(k)));
                action("add",rid,opts);
            };
            if(!change&&!arr(v,"rows").isEmpty())row("自动选择并加入规划",TEAL,"",()->add.accept(null),null);
            for(var entry:arr(v,"rows")){
                JsonObject m=entry.getAsJsonObject();String id=s(m,"id");row(s(m,"name")+"    "+id,WHITE,id,()->add.accept(id),id);
            }
            if(rows.isEmpty())info("当前科技上限下没有可用机型，请调整上限。");
        },"machines",rid);
    }
    void resource(String k,Box b,boolean output){
        if(k.equals("power")){if(b!=null)configure(b);return;}
        menu(name(k)+"   /   "+k);
        row("R   制造配方     "+(!output&&b!=null?"连接上游":""),TEAL,"",()->recipes(k,false,output?null:b),k);
        row("U   查询用途     "+(output&&b!=null?"连接下游":""),GOLD,"",()->recipes(k,true,output?b:null),k);
        for(String mode:new String[]{"output","input"}){
            String label=mode.equals("output")?"设定目标产量":"设定供给上限";
            double old=0;
            for(var v:arr(plan,"targets")){var t=v.getAsJsonObject();if(s(t,"key").equals(k)&&mode.equals(s(t,"mode")))old=num(t,"ratePerSec")*multipliers[unit];}
            double current=old;
            row(label+"    "+rate(k,old/multipliers[unit]),()->number(label+"  /"+units[unit]+"  (0 取消)",current,n->action("setTargetRate",kind(k),rid(k),n/multipliers[unit],mode)));
        }
        row("供料策略    "+s(o(plan,"supply"),k),()->choose("供料策略",new String[]{"自动","自产","允许外供"},v->action("supply",k,Map.of("自动","auto","自产","internal","允许外供","external").get(v))));
        row((arr(plan,"voidedResources").contains(new JsonPrimitive(k))?"取消":"标记")+"溢出销毁",()->action("toggleVoidResource",k));
        for(String val:List.of("source","target","sink")){
            String label=Map.of("source","供应源","target","产出目标","sink","溢出销毁").get(val);
            row("添加独立节点   /   "+label,()->number(label+"  /"+units[unit],1,n->action("addUtilityNode",Map.of("utilityKind",val,"resourceKind",kind(k),"resourceId",rid(k),"ratePerSec",n/multipliers[unit]),center())));
        }
        row("定位相关机器",()->{menu(name(k)+"  /  使用此物料的节点");for(Box n:boxes.values())if(arr(n.info,"input").contains(new JsonPrimitive(k))||arr(n.info,"output").contains(new JsonPrimitive(k)))row(s(n.info,"name")+"    "+s(n.d,"recipeId"),()->focus(n.id));});
        row("返回物料搜索",()->search(filter));
    }
    void patch(Box b,String key,Object value){
        Map<String,Object> map=new HashMap<>();map.put(key,value);
        action(s(b.d,"nodeType").equals("machine")?"updateMachineConfig":"updateNodeData",b.id,map);
    }
    void configure(Box b){
        var d=b.d;var z=b.z;var ph=o(z,"physics");
        menu(s(b.info,"name")+"   /   节点设置");
        if(s(d,"nodeType").equals("machine")){
            info(s(d,"recipeId"));
            info("理论 "+fmt(num(z,"machineCount"))+" 台     实建 "+fmt(num(z,"ceilMachineCount"))+" 台     "+fmt(num(z,"totalEUt"))+" EU/t     "+s(z,"statusMessage"));
            if(ph.has("error"))row(s(ph,"error"),RED,s(ph,"error"),null,null);
            row("查看计算过程、物料与电路",TEAL,"",()->{
                menu("计算详情   /   "+s(b.info,"name"));
                if(b.info.has("circuit"))info("电路编号  "+s(b.info,"circuit"));
                for(var tool:arr(b.info,"tools"))info("不消耗  "+tool.getAsString());
                for(var step:arr(ph,"steps")){var r=step.getAsJsonObject();info(s(r,"label")+"    "+s(r,"expr")+"   "+s(r,"detail"));}
                for(String side:new String[]{"input","output"})for(var item:arr(b.info,side)){
                    String key=item.getAsString();if(!key.equals("power"))row((side.equals("input")?"输入    ":"产出    ")+name(key)+"   "+rate(key,num(o(z,side+"Rates"),key)),color(key),key,()->resource(key,b,side.equals("output")),key);
                }
                row("返回设置",()->configure(b));
            },null);
            row("更换机型    "+s(d,"machineId"),()->machines(s(d,"recipeId"),b,null,false));
            if(!yes(b.info,"fixed")){
                row("电压等级    "+tier((int)num(d,"voltageTier")),()->choose("电压等级",arr(state,"tiers"),true,v->patch(b,"voltageTier",v)));
                row("输入安培    "+s(d,"amps")+" A",()->choose("能源 / 激光仓安培",arr(state,"amps"),false,v->patch(b,"amps",v)));
                row("并行上限    "+s(d,"parallelLimit"),()->choose("并行上限",arr(state,"parallel"),false,v->patch(b,"parallelLimit",v)));
            }
            row("线圈    "+arr(state,"coils").get((int)num(d,"coilIndex")).getAsString(),()->choose("选择线圈",arr(state,"coils"),true,v->patch(b,"coilIndex",v)));
            row("锁定台数    "+(s(d,"pinnedCount").isEmpty()?"自动":s(d,"pinnedCount")),()->number("锁定机器台数  (0 解锁)",num(d,"pinnedCount"),n->patch(b,"pinnedCount",n==0?null:n)));
            row("超频模式    "+s(d,"ocModeOverride"),()->choose("超频模式",new String[]{"auto","standard","perfect","none"},v->patch(b,"ocModeOverride",v)));
            row("Subtick    "+(yes(d,"subtickEnabled")?"开":"关"),()->patch(b,"subtickEnabled",!yes(d,"subtickEnabled")));
            row("专用参数   /   激光仓、聚变、算力、星阵、太空电梯、转子…",()->special(b));
            for(var alt:arr(b.info,"alternatives")){
                var a=alt.getAsJsonObject();
                row("替换原料    "+name(s(a,"key")),()->{menu("选择可替代原料");for(var option:arr(a,"options")){
                    var r=option.getAsJsonObject();row(s(r,"name"),()->{var list=o(d,"inputChoices").deepCopy();list.addProperty(s(a,"index"),s(r,"id"));patch(b,"inputChoices",list);});
                }});
            }
            row("工序标签    "+s(d,"customLabel"),()->ask("工序标签",s(d,"customLabel"),v->patch(b,"customLabel",v)));
            row(yes(d,"collapsed")?"展开卡片":"折叠卡片",()->patch(b,"collapsed",!yes(d,"collapsed")));
        }else if(s(d,"nodeType").equals("note")){
            row("标题    "+s(d,"title"),()->ask("便签标题",s(d,"title"),v->patch(b,"title",v)));
            row("内容    "+s(d,"body"),()->ask("便签内容",s(d,"body"),v->patch(b,"body",v)));
            row("颜色",()->choose("便签颜色",new String[]{"amber","cyan","emerald","rose","violet"},v->patch(b,"color",v)));
        }else{
            row("速率 /s 或功率 EU/t    "+s(d,"ratePerSec"),()->number("速率 /s 或功率 EU/t",num(d,"ratePerSec"),v->patch(b,"ratePerSec",v)));
            row("名称",()->ask("名称",s(d,"label"),v->patch(b,"label",v)));
        }
        row("删除节点",RED,"可用 Ctrl + Z 撤销",()->action("deleteNode",b.id),null);
    }
    void special(Box b){
        menu("专用参数   /   仅对应机型生效");
        for(String pair:("hatchCount:能源仓数量:1 fusionHatches:聚变能源仓:16 availableCwu:可用算力:1 labUpgrade:实验室升级:0 swarmCount:蜂群数量:1 steamOC:蒸汽超频:0 elevatorTier:电梯等级:8 moduleTier:模块等级:1 robotCount:机器人:0 batchSize:批处理份数:1 minimumTicks:最低耗时:20 extraThreads:额外线程:0 astralArrays:星阵等级:0 astralArrayCount:嵌入星阵数:0 rotorPower:转子功率:100 rotorEfficiency:转子效率:100").split(" ")){
            var p=pair.split(":");String k=p[0];double old=b.d.has(k)?num(b.d,k):Double.parseDouble(p[2]);
            row(p[1]+"     "+(b.d.has(k)?fmt(old):"默认"),()->number(p[1],old,n->patch(b,k,n)));
        }
        for(String pair:new String[]{"oxygenBoost:供氧增压","heatCapacitor:热容","allowEstimate:允许基础估算"}){
            var p=pair.split(":");row(p[1]+"     "+(yes(b.d,p[0])?"开":"关"),()->patch(b,p[0],!yes(b.d,p[0])));
        }
        row("蒸汽超频恢复自动",()->patch(b,"steamOC",-1));
        row("PCB 蜂群    "+s(b.d,"pcbSwarm"),()->choose("蜂群",new String[]{"gold","vibranium"},v->patch(b,"pcbSwarm",v)));
    }
    void utilities(){
        menu("添加非配方节点");
        row("工艺便签",()->ask("输入便签内容","",v->action("addStickyNote",center(),Map.of("body",v))));
        row("发电机 / 无线电网",()->number("发电功率 EU/t",8192,n->action("addUtilityNode",Map.of("utilityKind","generator","resourceKind","power","resourceId","gtceu:eu","ratePerSec",n),center())));
        row("供应源、产出目标、溢出销毁   /   先选择物料",()->search(""));
    }
    void library(){
        menu("规划库   /   自动保存在游戏目录 gtl-planner");
        row("+ 新建产线",TEAL,"",()->ask("新建产线","",v->action("createPlan",v)),null);
        row("导入 JSON 文件、剪贴板   /   导出当前方案",this::files);
        row("载入示例   /   PTFE、铂系、拉多 X、完整铂系",()->{
            menu("新建示例方案");row("聚四氟乙烯 · PTFE 闭环",()->action("loadPresetPlan","ptfe"));
            row("铂系金属处理核心线",()->action("loadPresetPlan","platinum"));
            row("UXV 拉多 X",()->action("loadPresetPlan","radox"));row("完整铂系产线 · 65 个机器节点",()->action("example"));
        });
        row("重命名当前方案",()->ask("重命名",s(plan,"name"),v->{if(!v.isBlank())action("renamePlan",s(plan,"id"),v);}));
        row("复制当前方案",()->action("duplicatePlan",s(plan,"id")));
        if(arr(state,"plans").size()>1)row("删除当前方案",RED,"",()->{menu("确定删除 "+s(plan,"name")+"？");row("取消",this::library);row("确认删除",RED,"",()->action("deletePlan",s(plan,"id")),null);},null);
        info("我的方案");
        for(var item:arr(state,"plans")){
            var p=item.getAsJsonObject();boolean here=s(p,"id").equals(s(plan,"id"));
            row((here?"●   ":"      ")+s(p,"name")+"   /   "+s(p,"size")+" 节点",here?TEAL:WHITE,"",()->action("switchPlan",s(p,"id")),null);
        }
    }
    void files(){
        menu("交换方案   /   可与网页版 v3 JSON 互通");
        row("导出 JSON 到 gtl-planner/exports",()->query(v->{
            try{String file="GTL-"+DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss-SSS").format(LocalDateTime.now())+".json";
                RuntimeEngine.atomic(Session.DIR.resolve("exports").resolve(file),s(v,"text").getBytes(java.nio.charset.StandardCharsets.UTF_8));
                closePanel();notice("已保存至 gtl-planner/exports/"+file);
            }catch(Exception e){closePanel();notice(e.toString());}
        },"export"));
        row("复制 JSON 至剪贴板",()->query(v->{f_96541_.f_91068_.m_90911_(s(v,"text"));closePanel();notice("已复制当前方案");},"export"));
        row("从剪贴板导入 JSON",()->{String v=f_96541_.f_91068_.m_90876_();if(v.length()>8000000){notice("文件过大");return;}action("import",v);});
        info("将 JSON 放在游戏目录 gtl-planner/imports 后重新打开此页，或直接拖入窗口");
        for(String dir:new String[]{"imports","exports"}){
            try{Path folder=Files.createDirectories(Session.DIR.resolve(dir));try(var paths=Files.list(folder)){
                paths.filter(p->p.toString().toLowerCase(Locale.ROOT).endsWith(".json")).sorted(Comparator.reverseOrder()).limit(100)
                    .forEach(p->row(dir+" / "+p.getFileName(),()->action("file",p.toString())));
            }}catch(Exception e){info(e.toString());}
        }
    }
    void find(){
        ask("定位节点   /   机型、物料、标签或配方 ID","",this::findRows);input.m_94151_(this::findRows);findRows("");
    }
    void findRows(String q){
        rows.clear();scroll=0;
        for(Box b:boxes.values()){
            String label=s(b.info,"name")+"   "+s(b.d,"recipeId")+" "+s(b.d,"body"),keys="";
            for(String side:List.of("input","output"))for(var k:arr(b.info,side))keys+=" "+name(k.getAsString());
            if((label+keys).toLowerCase(Locale.ROOT).contains(q.toLowerCase(Locale.ROOT)))row(label,()->focus(b.id));
        }
    }
    void bom(){
        menu("建造清单   /   实际台数 "+fmt(num(solve,"totalMachineCount")));
        StringBuilder list=new StringBuilder("# "+s(plan,"name")+"\n");
        row("复制建造与物料清单",TEAL,"",()->{f_96541_.f_91068_.m_90911_(list.toString());closePanel();notice("清单已复制");},null);
        for(var entry:o(state,"bom").entrySet()){String t=entry.getValue()+" × "+entry.getKey();info(t);list.append("- ").append(t).append("\n");}
        for(String side:List.of("netInputs","netOutputs")){
            String label=side.equals("netInputs")?"净输入":"净输出";info(label);list.append("\n## ").append(label).append("\n");
            for(var line:arr(solve,side)){var e=line.getAsJsonObject();String k=s(e,"key"),t=name(k)+"   "+rate(k,Math.abs(num(e,"netPerSec")));row(t,color(k),k,()->resource(k,null,false),k);list.append("- ").append(t).append("\n");}
        }
    }
    void diagnostics(){
        menu("求解状态   /   "+s(solve,"status"));info(s(solve,"message"));
        for(Box b:boxes.values())if(b.d.has("recipeId")&&absent(s(b.d,"recipeId")))row("未加载，仅按离线数据计算   "+s(b.d,"recipeId"),RED,"点击定位",()->focus(b.id),null);
        for(var t:arr(solve,"warnings"))info(t.getAsString());
        for(var v:arr(solve,"resources")){var r=v.getAsJsonObject();if(num(r,"deficit")>0)info(name(s(r,"key"))+" 缺口 "+rate(s(r,"key"),num(r,"deficit")));}
        for(Box b:boxes.values())if(b.z.has("statusMessage")||o(b.z,"physics").has("error"))row(s(b.info,"name")+"  "+s(b.z,"statusMessage")+" "+s(o(b.z,"physics"),"error"),()->focus(b.id));
        if(rows.size()==1)info("没有额外警告。");
    }
    void help(){
        menu("GTL Planner  0.1.0   /   快捷操作");
        for(String line:List.of("Ctrl + P 打开规划器。按键可在游戏设置中修改。","JEI 配方右侧的青色按钮将当前工艺加入画布。","F 搜索物料，支持中文、PTFE、@gtceu 和 =精确名称。","左键输入 / 输出可展开工艺。悬停按 R 或 U 可跳转 JEI。","右键物料设目标或外供，右键卡片调整机器和查看计算过程。","拖动输出到同种输入来连线，右键连线断开。","中键平移，滚轮缩放，Home 查看全图，Ctrl + F 定位节点。","按 Shift 点选多个节点后拖动。Delete 删除，Ctrl + Z / Y 撤销重做。","B 打开清单。规划库可导入 JSON 文件，或直接拖入游戏窗口。","默认按每秒计速，流体单位 L，电力单位 EU/t。","数据基于 GTL 1.4.5.5 快照。AE 全局共享是计算假设，不读取库存。"))info(line);
    }
    public void m_7400_(List<Path> paths){
        if(state!=null&&paths.size()==1&&paths.get(0).toString().toLowerCase(Locale.ROOT).endsWith(".json"))action("file",paths.get(0).toString());
    }
    public boolean m_6375_(double rawX,double rawY,int button){
        double x=viewport.toVirtualX(rawX),y=viewport.toVirtualY(rawY);
        if(input!=null&&input.m_6375_(x,y,button))return true;
        Hit t=at(x,y);
        if(title!=null){
            if(t!=null&&t.left!=null)t.left.run();
            else if(x<modalX||x>modalX+modalWidth||y<modalY||y>modalY+modalHeight)closePanel();
            return true;
        }
        if(button==2){pan.startPan(x,y);return true;}
        if(t!=null){
            if(button==1&&t.right!=null){t.right.run();return true;}
            if(button==0&&t.node!=null){
                if(t.key!=null){
                    if(t.output)link=t;
                    else if(t.left!=null)t.left.run();
                    return true;
                }
                if(m_96638_()&&selected.contains(t.node)){selected.remove(t.node);return true;}
                if(!selected.contains(t.node)&&!m_96638_())selected.clear();
                selected.add(t.node);drag=t.node;moved=false;dx=x;dy=y;return true;
            }
            if(button==0&&t.left!=null){t.left.run();return true;}
        }
        if(x>=left()&&y>=TOP&&y<bottom()){
            if(button==1&&!hoverWire.isEmpty()){action("deleteEdge",hoverWire);return true;}
            selected.clear();pan.startPan(x,y);
        }
        return true;
    }
    public boolean m_7979_(double a,double b,int button,double rx,double ry){
        double x=viewport.toVirtualX(a),y=viewport.toVirtualY(b);
        if(pan.handleMouseDragged(x,y,button,this))return true;
        if(drag!=null){
            int vx=(int)Math.round((x-dx)/zoom),vy=(int)Math.round((y-dy)/zoom);
            dx+=vx*zoom;dy+=vy*zoom;moved|=vx!=0||vy!=0;
            for(String id:selected){Box n=boxes.get(id);if(n!=null){n.x+=vx;n.y+=vy;}}
        }
        return true;
    }
    public boolean m_6348_(double a,double b,int button){
        pan.stopPan();
        if(drag!=null&&moved){
            List<Object> positions=new ArrayList<>();
            for(String id:selected){Box n=boxes.get(id);if(n!=null)positions.add(Map.of("id",id,"position",Map.of("x",2*n.x,"y",2*n.y)));}
            action("move",positions);
        }
        drag=null;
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
        int dir=delta>0?-1:1;
        if(title!=null){scroll+=dir*3;return true;}
        if(viewport.toVirtualX(x)<left()){overviewScroll+=dir*3;return true;}
        return pan.handleMouseScrolled(viewport.toVirtualX(x),viewport.toVirtualY(y),delta,this);
    }
    public boolean m_5534_(char c,int mods){return input!=null&&input.m_5534_(c,mods);}
    public boolean m_7933_(int key,int scan,int mods){
        if(key==GLFW_KEY_ESCAPE){if(title!=null)closePanel();else m_7379_();return true;}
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
            case GLFW_KEY_HOME->fit();
            case GLFW_KEY_B->bom();
            case GLFW_KEY_F->{if(m_96637_())find();else search("");}
            case GLFW_KEY_Z->{if(m_96637_())action("undo");}
            case GLFW_KEY_Y->{if(m_96637_())action("redo");}
            case GLFW_KEY_DELETE->{if(!selected.isEmpty())action("removeNodes",List.copyOf(selected));}
            default->{return super.m_7933_(key,scan,mods);}
        }
        return true;
    }
}
