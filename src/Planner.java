package gtl.planner;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.loading.FMLEnvironment;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.fml.javafmlmod.FMLJavaModLoadingContext;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.client.event.RegisterKeyMappingsEvent;
import net.minecraftforge.client.event.ScreenEvent;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.client.settings.*;
import com.mojang.blaze3d.platform.InputConstants;
import net.minecraft.client.*;
import org.lwjgl.glfw.GLFW;

@Mod("gtlplanner")
public class Planner {
    public Planner(FMLJavaModLoadingContext ctx){
        if(FMLEnvironment.dist==Dist.CLIENT)Client.register(ctx);
    }
    static class Client {
        static final KeyMapping OPEN=new KeyMapping("key.gtlplanner.open",KeyConflictContext.IN_GAME,
            KeyModifier.CONTROL,InputConstants.Type.KEYSYM,GLFW.GLFW_KEY_P,"key.categories.gtlplanner");
        static void register(FMLJavaModLoadingContext ctx){
            ctx.getModEventBus().addListener((RegisterKeyMappingsEvent e)->e.register(OPEN));
            MinecraftForge.EVENT_BUS.addListener(Client::tick);
            MinecraftForge.EVENT_BUS.addListener((net.minecraftforge.client.event.RecipesUpdatedEvent e)->{
                Minecraft mc=Minecraft.m_91087_();
                mc.execute(()->{
                    WorldRecipes.invalidate();
                    if(mc.f_91080_ instanceof BoardScreen board)board.recipesUpdated();
                });
            });
            MinecraftForge.EVENT_BUS.addListener((net.minecraftforge.event.TagsUpdatedEvent e)->{
                if(e.getUpdateCause()==net.minecraftforge.event.TagsUpdatedEvent.UpdateCause.CLIENT_PACKET_RECEIVED)
                    Minecraft.m_91087_().execute(WorldRecipes::invalidate);
            });
            MinecraftForge.EVENT_BUS.addListener((net.minecraftforge.client.event.ClientPlayerNetworkEvent.LoggingOut e)->WorldRecipes.invalidate());
            MinecraftForge.EVENT_BUS.addListener(Ae2OrderBridge::onScreenInit);
        }
        static void tick(TickEvent.ClientTickEvent e){
            if(e.phase!=TickEvent.Phase.END)return;
            Minecraft mc=Minecraft.m_91087_();
            if(mc.f_91074_!=null && mc.f_91080_==null && OPEN.m_90859_())BoardScreen.open(null);
        }
    }
}
