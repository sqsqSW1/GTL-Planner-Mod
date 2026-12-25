package gtl.planner;

import com.google.gson.*;
import java.math.BigDecimal;
import java.util.*;
import static gtl.planner.BoardScreen.*;
import static org.lwjgl.glfw.GLFW.*;

/** Per-recipe UI state. Neither paging nor resizing requests another solve. */
final class RecipeDetailView {
    final JsonObject recipe;
    final JsonArray[] slots;
    final int[] anchor={0,0};
    final Pane[] panes=new Pane[2];
    int side,split;
    final String[][] tips=new String[2][];
    boolean grid;

    RecipeDetailView(JsonObject recipe){
        this.recipe=recipe;
        slots=new JsonArray[]{arr(recipe,"inputs"),arr(recipe,"outputs")};
        for(int i=0;i<2;i++){
            tips[i]=new String[slots[i].size()];
            for(int j=0;j<tips[i].length;j++)
                tips[i][j]=(i==0?"输入":"输出")+" #"+(j+1)+" / "+tips[i].length+"\n"+slotTip(slots[i].get(j).getAsJsonObject());
        }
        side=slots[1].size()>slots[0].size()?1:0;
    }

    // Independent anchors keep the first slot of a page visible across reflow.
    record Pane(int x,int y,int width,int height,int cols,int rows,int count,int first){
        int size(){return cols*rows;}
        int end(){return Math.min(count,first+size());}
        int pages(){return pageCount(count,size());}
        int page(){return first/size();}
    }
    static Pane layout(int x,int y,int w,int h,int count,int anchor,boolean grid){
        int cols=Math.max(1,(w-8)/(grid?24:182));
        int rows=Math.max(1,(h-30)/(grid?24:32));
        int index=Math.min(Math.max(0,count-1),Math.max(0,anchor));
        return new Pane(x,y,w,h,cols,rows,count,index/(cols*rows)*(cols*rows));
    }
    static int splitWidth(int available,int left,int right){
        int small=Math.max(192,available*31/100);
        if(left>Math.max(8,right*2))return available-small;
        if(right>Math.max(8,left*2))return small;
        return available/2;
    }
    static String number(double n){return BigDecimal.valueOf(n).stripTrailingZeros().toPlainString();}
    static String percent(int chance){return BigDecimal.valueOf(chance,2).stripTrailingZeros().toPlainString()+"%";}
    static String amount(JsonObject slot){
        String n=number(num(slot,"amount"));
        return yes(slot,"fluid")?n+" L":"×"+n;
    }
    static String chanceText(JsonObject slot){
        int ch=(int)num(slot,"chance"),boost=(int)num(slot,"boost");
        if(yes(slot,"catalyst"))return "不消耗";
        return ch==10000&&boost==0?"":percent(ch);
    }
    static String slotTip(JsonObject slot){
        StringBuilder t=new StringBuilder(s(slot,"name")).append("  ").append(amount(slot));
        String chance=chanceText(slot);
        if(yes(slot,"catalyst"))t.append("  [催化剂 · 不消耗]");
        else if(!chance.isEmpty())t.append("  [基础概率 ").append(chance).append("]");
        int boost=(int)num(slot,"boost");
        if(boost!=0)t.append("\n每升一档 ").append(boost>0?"+":"").append(number(boost/100.0)).append(" 个百分点");
        t.append("\n").append(s(slot,"key"));
        if(!s(slot,"tag").isEmpty())t.append("\n标签 #").append(s(slot,"tag"));
        JsonArray alts=arr(slot,"alternatives");
        if(!alts.isEmpty()){
            StringJoiner names=new StringJoiner("、");
            for(var alt:alts)names.add(alt.getAsString());
            t.append("\n可替代原料：").append(names);
        }
        return t.append("\nR 制造  /  U 用途 · JEI").toString();
    }

    void turn(int which,int delta){
        side=which;
        Pane p=panes[side];
        if(p==null)return;
        int page=Math.max(0,Math.min(p.pages()-1,anchor[side]/p.size()+delta));
        anchor[side]=page*p.size();
    }
    void wheel(double x,int dir){turn(x<split?0:1,dir);}
    boolean key(BoardScreen b,int key){
        switch(key){
            case GLFW_KEY_ESCAPE -> b.backToRecipes();
            case GLFW_KEY_TAB -> side=1-side;
            case GLFW_KEY_PAGE_UP,GLFW_KEY_UP -> turn(side,-1);
            case GLFW_KEY_PAGE_DOWN,GLFW_KEY_DOWN -> turn(side,1);
            case GLFW_KEY_HOME -> anchor[side]=0;
            case GLFW_KEY_END -> anchor[side]=Math.max(0,slots[side].size()-1);
            case GLFW_KEY_G -> grid=!grid;
            default -> {return false;}
        }
        return true;
    }

    String parameters(){
        StringJoiner j=new StringJoiner("   ·   ");
        if(hasNum(recipe,"cwu"))j.add(number(num(recipe,"cwu"))+" CWU/t");
        for(var c:arr(recipe,"conditions"))j.add(c.getAsString());
        for(var e:o(recipe,"data").entrySet()){
            String value=e.getValue().getAsString();
            switch(e.getKey()){
                case "euTier","duration_is_total_cwu","hide_duration" -> {}
                case "ebf_temp" -> j.add("炉温 "+value+" K");
                case "eu_to_start" -> j.add("启动 "+value+" EU");
                case "nano_forge_tier" -> j.add("纳米锻炉等级 "+value);
                case "gtlcore_total_cwu" -> {if(num(o(recipe,"data"),"duration_is_total_cwu")==0)j.add("总算力 "+value+" CWU");}
                default -> j.add(e.getKey()+" = "+value);
            }
        }
        return j.toString();
    }

    void draw(BoardScreen b,int x,int y,int w,int h){
        String rid=s(recipe,"id"),mid=s(recipe,"machineId");
        b.button("< 返回配方",x+6,y+4,60,"返回配方列表 · Esc",b::backToRecipes);
        if(!mid.isEmpty())b.iconScaled(mid,x+74,y+5,14);
        String name=s(recipe,"name");
        b.text(b.cut(name+"  /  每批配方",w-321),x+93,y+8,TEAL);
        b.hit(x+72,y+3,w-301,18,name+"\n"+rid,null,null,null,null,false);
        b.button(grid?"数量明细":"图标总览",x+w-218,y+4,58,"切换数量明细与图标总览 · G",()->grid=!grid,BLUE,0xff142e42,BLUE);
        b.button("选机型",x+w-155,y+4,46,"手动选择执行此配方的机型",()->b.machines(rid,b.recipeSourceBox,b.recipeResourceKey,b.recipeUseMode));
        b.button("+ 加入产线",x+w-104,y+4,70,"用默认机型立即加入产线并自动连接",()->b.addRecipe(rid),TEAL,0xff103e39,TEAL);
        b.button("×",x+w-26,y+4,20,"关闭配方窗口",b::closePanel);
        double eu=num(recipe,"eu"),ticks=num(recipe,"t");
        boolean cwu=num(o(recipe,"data"),"duration_is_total_cwu")>0;
        String timing=cwu?number(ticks)+" CWU":number(ticks)+" t  /  "+number(ticks/20)+" s";
        String stats=s(recipe,"tierName")+"   ·   "+(eu<0?"发电 ":"")+number(Math.abs(eu))+" EU/t   ·   "+timing+
            (hasNum(recipe,"cir")?"   ·   电路 "+s(recipe,"cir"):"");
        String extra=parameters();
        b.text(b.cut(stats,w-30),x+12,y+31,WHITE);
        b.text(b.cut(extra.isEmpty()?rid:extra,w-30),x+12,y+44,extra.isEmpty()?MUTED:GOLD);
        b.hit(x+8,y+26,w-16,29,stats+"\n"+rid+(extra.isEmpty()?"":"\n"+extra),null,null,null,null,false);
        int space=w-24;
        int left=splitWidth(space,slots[0].size(),slots[1].size());
        split=x+12+left;
        for(int i=0;i<2;i++){
            panes[i]=layout(i==0?x+8:split+4,y+60,i==0?left:space-left,h-85,slots[i].size(),anchor[i],grid);
            drawPane(b,i);
        }
        String hint="滚轮分区翻页   ·   Tab 切换区域   ·   Home / End 首尾页   ·   R / U 查 JEI";
        b.text(b.cut(hint,w-140),x+10,y+h-16,MUTED);
        b.text(b.uiScaleText()+"   Ctrl + / -",x+w-115,y+h-16,BLUE);
    }

    void drawPane(BoardScreen b,int i){
        Pane p=panes[i];
        int color=i==0?BLUE:TEAL;
        int x=p.x,y=p.y,w=p.width;
        b.box(x,y,w,p.height,side==i?color:BORDER,0xff0b1824);
        b.fill(x+1,y+1,x+w-1,y+23,i==0?0xff16344b:0xff113936);
        b.hit(x+1,y+1,w-2,22,"选择此区域 · Page Up / Down 翻页",()->side=i,null,null,null,false);
        b.text((i==0?"输入  ":"输出  ")+p.count,x+8,y+8,color);
        if(p.pages()>1){
            String page=(p.page()+1)+" / "+p.pages();
            int start=x+w-54-b.width(page);
            if(p.page()>0)b.button("<",start,y+4,19,"上一页 · "+(i==0?"输入":"输出"),()->turn(i,-1));
            b.text(page,start+24,y+8,WHITE);
            if(p.page()+1<p.pages())b.button(">",x+w-24,y+4,19,"下一页 · "+(i==0?"输入":"输出"),()->turn(i,1));
        }
        if(p.count==0)b.text("无物料",x+9,y+35,MUTED);
        int step=grid?24:32,cell=grid?24:(w-8)/p.cols;
        int x0=x+(w-cell*p.cols)/2;
        for(int index=p.first;index<p.end();index++){
            JsonObject slot=slots[i].get(index).getAsJsonObject();
            int n=index-p.first;
            int cx=x0+(n%p.cols)*cell,cy=y+26+(n/p.cols)*step;
            String k=s(slot,"key");
            boolean match=k.equals(b.recipeResourceKey);
            boolean over=b.mx>=cx&&b.mx<cx+cell&&b.my>=cy&&b.my<cy+step;
            if(grid){
                if(match||over)b.fill(cx,cy,cx+24,cy+24,over?WHITE:GOLD);
                b.drawSlot(slot,cx+2,cy+2,i==1);
            }else{
                b.box(cx+1,cy+1,cell-2,30,over?WHITE:match?GOLD:BORDER,over?0xff214762:CARD);
                b.iconScaled(k,cx+6,cy+7,16);
                String pos="#"+(index+1);
                b.text(pos,cx+cell-7-b.width(pos),cy+5,MUTED);
                b.text(b.cut(s(slot,"name"),cell-39-b.width(pos)),cx+28,cy+5,match?GOLD:WHITE);
                String chance=chanceText(slot);
                String count=amount(slot);
                int right=cx+cell-7;
                if(!chance.isEmpty()){
                    right-=b.width(chance);
                    b.text(chance,right,cy+17,yes(slot,"catalyst")?GOLD:AMBER);
                }
                b.text(b.cut(count,right-cx-32),cx+28,cy+17,yes(slot,"fluid")?BLUE:TEAL);
            }
            final int current=index;
            b.hit(cx,cy,cell,step,tips[i][index],
                ()->{side=i;anchor[i]=current;if(grid)grid=false;},null,k,null,i==1);
        }
    }
}
