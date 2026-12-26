package gtl.planner;

import java.util.*;
import static gtl.planner.BoardScreen.*;

/** Layout in virtual GUI units. A scroll step always exposes a complete band of cards. */
final class MenuGrid {
    enum Kind {
        SECTION(1,16), NOTE(1,26), ACTION(4,32), STAT(3,34), TILE(3,32),
        WIDE(2,33), METER(2,41), GUIDE(2,46);
        final int columns,height;
        Kind(int columns,int height){this.columns=columns;this.height=height;}
    }
    record Row(Kind kind,String text,String sub,String tag,int color,String tip,
               Runnable click,String icon,String key,double fraction) {}
    record Band(int start,int count,int height){}
    record Tab(String label,String icon,boolean selected,String hint,Runnable click){}
    final List<Row> rows=new ArrayList<>();
    final List<Tab> tabs=new ArrayList<>();
    private final List<Band> bands=new ArrayList<>();
    private int rowCount=-1,contentHeight;
    void clear(){
        rows.clear();tabs.clear();rowCount=-1;
    }
    int height(){
        if(rowCount!=rows.size()){
            bands.clear();rowCount=rows.size();contentHeight=0;
            for(int i=0;i<rowCount;){
                Kind k=rows.get(i).kind;
                int n=1;
                while(n<k.columns&&i+n<rowCount&&rows.get(i+n).kind==k)n++;
                bands.add(new Band(i,n,k.height));
                contentHeight+=k.height+4;i+=n;
            }
        }
        return contentHeight+(tabs.isEmpty()?0:25);
    }
    int maxStart(int area){
        int i=bands.size(),used=0;
        while(i>0&&used+bands.get(i-1).height+4<=area)used+=bands.get(--i).height+4;
        return Math.min(i,Math.max(0,bands.size()-1));
    }
    void draw(BoardScreen b,int x,int top,int w,int bottom){
        height();
        if(!tabs.isEmpty()){
            int n=tabs.size();
            for(int i=0;i<n;i++){
                Tab t=tabs.get(i);
                int gap=14;
                int left=x+(w-gap)*i/n+(i>=2?gap:0),ww=(w-gap)*(i+1)/n-(w-gap)*i/n-3;
                if(i==2)b.fill(left-9,top+2,left-8,top+18,BORDER);
                boolean hover=b.hit(left,top,ww,20,t.hint,t.click,null,null,null,false).contains(b.mx,b.my);
                int ink=t.selected?TEAL:hover?WHITE:MUTED;
                b.fill(left,top,left+ww,top+20,t.selected?0xff164341:hover?0xff214053:CARD);
                int tx=left+(ww-b.width(t.label)-17)/2;
                b.iconScaled(t.icon,tx,top+3,13);b.text(t.label,tx+17,top+6,ink);
                if(t.selected)b.fill(left,top+18,left+ww,top+20,TEAL);
            }
            top+=25;
        }
        int area=bottom-top,max=maxStart(area);
        b.scroll=Math.max(0,Math.min(max,b.scroll));
        int y=top,end=b.scroll;
        while(end<bands.size()){
            Band band=bands.get(end);
            if(y+band.height+4>bottom)break;
            if(rows.get(band.start).kind==Kind.SECTION&&end+1<bands.size()
                &&y+band.height+bands.get(end+1).height+8>bottom)break;
            int cols=band.count;
            // Avoid stretching the last, incomplete row of an inventory or chart.
            if(end>0&&rows.get(bands.get(end-1).start).kind==rows.get(band.start).kind)
                cols=rows.get(band.start).kind.columns;
            for(int c=0;c<band.count;c++){
                int start=(w+4)*c/cols,stop=(w+4)*(c+1)/cols-4;
                drawCard(b,rows.get(band.start+c),x+start,y,stop-start,band.height);
            }
            y+=band.height+4;end++;
        }
        b.visible=end-b.scroll;
        if(max>0){
            int thumb=Math.max(9,area*b.visible/bands.size());
            int sy=top+(area-thumb)*b.scroll/max;
            b.fill(x+w+3,top,x+w+5,bottom,BORDER);
            b.fill(x+w+3,sy,x+w+5,sy+thumb,TEAL);
        }
        int fy=bottom+4;
        String hint=b.input!=null?"Enter 确定    Ctrl + V 粘贴":max>0?"滚轮逐行    PgUp / PgDn 翻页    Esc 关闭":"Esc 关闭";
        b.text(hint,x,fy,MUTED);
        if(max>0){
            String pos=(b.scroll+1)+" – "+end+" / "+bands.size();
            b.text(pos,x+w-b.width(pos),fy,TEAL);
        }
    }

    static void drawCard(BoardScreen b,Row r,int x,int y,int w,int h){
        int ink=r.color;
        if(r.kind==Kind.SECTION){
            b.fill(x,y+4,x+2,y+13,ink);
            b.text(b.cut(r.text,w-12),x+7,y+4,ink);
            int end=x+12+b.width(r.text);
            if(end<x+w)b.fill(end,y+8,x+w,y+9,BORDER);
            return;
        }
        boolean hot=r.click!=null&&b.mx>=x&&b.mx<x+w&&b.my>=y&&b.my<y+h;
        boolean note=r.kind==Kind.NOTE,metric=r.kind==Kind.STAT;
        int bg=hot?0xff214557:note?0xff122634:metric?0xff112937:CARD;
        int edge=hot?TEAL:note?bg:0xff284454;
        b.box(x,y,w,h,edge,bg);
        if(metric||r.kind==Kind.METER||ink==RED)b.fill(x+1,y+1,x+3,y+h-1,ink);
        int tx=x+8;
        if(r.icon!=null&&!r.icon.isBlank()){
            int size=note?13:16,iy=y+(h-size)/2-(r.kind==Kind.METER?3:0);
            if(!note)b.fill(tx-2,iy-2,tx+size+2,iy+size+2,0xff0e202d);
            b.iconScaled(r.icon,tx,iy,size);tx+=size+7;
        }
        int room=x+w-tx-7;
        String tip=r.tip;
        if(note){
            String first=b.fitted(r.text,room),next=r.text.substring(first.length()).stripLeading();
            b.text(first,tx,y+(next.isEmpty()?9:3),ink);
            if(!next.isEmpty())b.text(b.cut(next,room),tx,y+14,ink);
            if(b.width(next)>room&&tip.isEmpty())tip=r.text;
        }else{
            String tag=b.cut(r.tag,room/2);
            int avail=room-(tag.isEmpty()?0:b.width(tag)+10);
            int ty=y+(r.sub.isEmpty()?(h-8)/2:6);
            if(!tag.isEmpty()){
                int rx=x+w-b.width(tag)-7;
                b.fill(rx-3,ty-2,x+w-4,ty+10,0xff0c1d29);
                b.text(tag,rx,ty,ink);
            }
            boolean meter=r.kind==Kind.METER;
            b.text(b.cut(r.text,avail),tx,ty,metric?MUTED:hot?WHITE:meter?WHITE:ink);
            String sub=r.sub;
            if(!sub.isEmpty()){
                if(r.kind==Kind.GUIDE){
                    String line=b.fitted(sub,room);b.text(line,tx,y+19,MUTED);
                    sub=sub.substring(line.length()).stripLeading();
                    b.text(b.cut(sub,room),tx,y+30,MUTED);
                }else b.text(b.cut(sub,room),tx,y+18,metric||r.kind==Kind.TILE?ink:MUTED);
            }
            if(b.width(r.text)>avail||!tag.equals(r.tag)||b.width(sub)>room){
                String full=r.text+" "+r.tag+(r.sub.isEmpty()?"":"\n"+r.sub);
                if(!tip.contains(r.text)||!tip.contains(r.sub))tip=full+(tip.isEmpty()?"":"\n"+tip);
            }
            if(meter||metric&&r.fraction>=0){
                int left=x+7,right=x+w-7,base=y+h-6;
                b.fill(left,base,right,base+3,0xff08151f);
                int length=(int)Math.round((right-left)*Math.max(0,Math.min(1,r.fraction)));
                if(length>0)b.fill(left,base,left+length,base+3,ink);
            }
        }
        b.hit(x,y,w,h,tip,r.click,null,r.key,null,false);
    }
}
