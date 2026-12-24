package gtl.planner;
import net.minecraft.client.Minecraft;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.event.TickEvent;
import net.minecraft.client.Screenshot;
import java.io.File;
@Mod.EventBusSubscriber(modid="gtlplanner")
public class Harness {
    static int count,stage;
    @SubscribeEvent public static void tick(TickEvent.ClientTickEvent e){
        if(e.phase!=TickEvent.Phase.END||!Boolean.getBoolean("gtlp.harness"))return;
        Minecraft mc=Minecraft.m_91087_();
        if(mc.m_91265_()!=null||mc.f_91080_==null)return;
        if(stage==0&&++count>60){System.out.println("[QA] "+mc.f_91080_);BoardScreen.open(null);stage++;count=0;return;}
        if(!(mc.f_91080_ instanceof BoardScreen b)||b.pending>0||++count<22)return;
        count=0;
        if(stage<6)Screenshot.m_92295_(new File("."),"planner"+stage+".png",mc.m_91385_(),c->System.out.println("[QA] "+c.getString()));
        System.out.println("[QA] "+stage+" "+b.message+" nodes "+b.boxes.size());
        if(b.state==null){mc.m_91395_();return;}
        switch(stage++){
            case 1->b.configure(b.boxes.values().iterator().next());
            case 2->b.action("example");
            case 3->b.focus(b.boxes.keySet().iterator().next());
            case 4->b.search("PTFE");
            case 5->b.closePanel();
            case 6->mc.m_91395_();
        }
    }
}
