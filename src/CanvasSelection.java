package gtl.planner;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;

/** Coordinates are virtual GUI units. Card offsets are rounded once in canvas units. */
final class CanvasSelection {
    final Set<String> ids=new LinkedHashSet<>();
    private final Set<String> before=new LinkedHashSet<>();
    private String toggle;
    private boolean additive;
    boolean framing,active,travelled;
    double startX,startY,endX,endY;
    int offsetX,offsetY;

    void begin(String card,double x,double y,boolean extend){
        before.clear();before.addAll(ids);
        startX=endX=x;startY=endY=y;
        active=true;framing=card==null;additive=extend;
        toggle=null;travelled=false;offsetX=offsetY=0;
        if(framing){
            if(!extend)ids.clear();
        }else{
            if(extend&&ids.contains(card))toggle=card;
            if(!extend&&!ids.contains(card))ids.clear();
            ids.add(card);
        }
    }
    boolean track(double x,double y,double zoom){
        endX=x;endY=y;
        if(!travelled&&Math.max(Math.abs(x-startX),Math.abs(y-startY))<3)return false;
        travelled=true;
        if(!framing){
            offsetX=(int)Math.round((x-startX)/zoom);
            offsetY=(int)Math.round((y-startY)/zoom);
        }
        return true;
    }
    boolean crossing(){return endX<startX;}
    boolean includes(int x,int y,int right,int bottom){
        if(!framing||!travelled)return false;
        double top=Math.min(startY,endY),low=Math.max(startY,endY);
        return crossing()?right>endX&&x<startX&&bottom>top&&y<low
            :x>=startX&&right<=endX&&y>=top&&bottom<=low;
    }
    void setFrame(Collection<String> found){
        ids.clear();
        if(additive)ids.addAll(before);
        ids.addAll(found);
    }
    void finish(boolean cancel){
        if(!active)return;
        if(cancel){ids.clear();ids.addAll(before);}
        else if(!travelled&&toggle!=null)ids.remove(toggle);
        before.clear();toggle=null;active=framing=travelled=false;offsetX=offsetY=0;
    }
}
