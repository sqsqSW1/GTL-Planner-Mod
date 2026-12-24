package gtl.planner;
import net.minecraft.client.Minecraft;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.event.TickEvent;
import net.minecraft.client.Screenshot;
import net.minecraft.world.level.*;
import net.minecraft.world.level.levelgen.WorldOptions;
import net.minecraft.world.level.levelgen.presets.WorldPresets;
import net.minecraft.world.Difficulty;
import net.minecraft.world.SimpleMenuProvider;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.inventory.*;
import net.minecraft.world.item.ItemStack;
import net.minecraft.core.Direction;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraft.server.level.ServerPlayer;
import appeng.api.parts.PartHelper;
import appeng.api.util.AEColor;
import appeng.core.definitions.*;
import appeng.menu.MenuOpener;
import appeng.menu.locator.MenuLocators;
import appeng.menu.me.items.PatternEncodingTermMenu;
import appeng.parts.encoding.*;
import mezz.jei.gui.recipes.*;
import java.io.File;
import java.util.function.Consumer;
@Mod.EventBusSubscriber(modid="gtlplanner")
public class TransferQA {
 static int stage,count,wait;
 static volatile PatternEncodingTerminalPart term;
 static void server(Minecraft mc,Consumer<ServerPlayer> fn){
  var s=mc.m_91092_(); s.execute(()->{try{fn.accept(s.m_6846_().m_11314_().get(0));}catch(Throwable e){e.printStackTrace();}});
 }
 static void log(String msg){System.out.println("[TRANSFER-QA] "+msg);}
 static void shot(Minecraft mc,String name){
  Screenshot.m_92295_(new File("."),"transfer-"+name+".png",mc.m_91385_(),c->log("screenshot "+name));
 }
 static void click(Minecraft mc){
  if(!(mc.f_91080_ instanceof RecipesGui gui))return;
  for(int y=24;y<gui.f_96544_;y+=6)for(int x=15;x<gui.f_96543_-15;x+=10){
   var opt=gui.getRecipeLayoutUnderMouse(x,y);
   if(opt.isPresent() && opt.get() instanceof RecipeLayoutWithButtons<?> r){
    var t=r.transferButton();
    log("recipe="+r.getRecipeLayout().getRecipe()+" visible="+t.isVisible()+" extra="+r.extraButtons().size());
    if(!t.isVisible())return;
    for(int by=10;by<gui.f_96544_;by+=2)for(int bx=30;bx<gui.f_96543_;bx+=2)if(t.isMouseOver(bx,by)){
     log("click original JEI + "+bx+","+by);
     gui.m_6375_(bx+3,by+3,0);gui.m_6348_(bx+3,by+3,0);return;
    }
    return;
   }
  }
 }
 @SubscribeEvent public static void tick(TickEvent.ClientTickEvent e){
  if(e.phase!=TickEvent.Phase.END||!Boolean.getBoolean("gtlp.harness"))return;
  Minecraft mc=Minecraft.m_91087_();
  if(stage==0&&Boolean.getBoolean("gtlp.combined")){
   if(!Boolean.getBoolean("gtlp.transferReady"))return;
   stage=1;
  }
  if(mc.m_91265_()!=null||++count<35)return;
  count=0;
  if(++wait>55){mc.m_91395_();return;}
  log(stage+" "+mc.f_91080_);
  if(stage==0&&mc.f_91080_!=null){
   stage++;String name="TransferQA_"+System.currentTimeMillis();
   mc.m_231466_().m_233157_(name,new LevelSettings(name,GameType.CREATIVE,false,Difficulty.PEACEFUL,true,new GameRules(),WorldDataConfiguration.f_244649_),new WorldOptions(1942L,false,false),WorldPresets::m_246552_);return;
  }
  if(mc.f_91074_==null||JeiLink.runtime==null)return;
  if(stage==1&&mc.f_91080_!=null)return;
  try{switch(stage++){
   case 1 -> server(mc,p->{
    var w=p.m_284548_();var a=p.m_20183_().m_7918_(2,0,0);var pos=p.m_20183_().m_7918_(-2,1,0);
    w.m_46597_(a,ForgeRegistries.BLOCKS.getValue(ResourceLocation.m_135820_("minecraft:crafting_table")).m_49966_());
    p.m_150109_().m_6836_(0,new ItemStack(ForgeRegistries.ITEMS.getValue(ResourceLocation.m_135820_("minecraft:iron_ingot")),32));
    p.m_5893_(new SimpleMenuProvider((i,inv,who)->new CraftingMenu(i,inv,ContainerLevelAccess.m_39289_(w,a)),Component.m_237113_("工作台")));
    w.m_46597_(pos,ForgeRegistries.BLOCKS.getValue(ResourceLocation.m_135820_("minecraft:air")).m_49966_());
    w.m_46597_(pos.m_7918_(0,-1,0),AEBlocks.CREATIVE_ENERGY_CELL.block().m_49966_());
    var cable=PartHelper.setPart(w,pos,null,p,AEParts.GLASS_CABLE.item(AEColor.TRANSPARENT));
    term=PartHelper.setPart(w,pos,Direction.EAST,p,AEParts.PATTERN_ENCODING_TERMINAL.m_5456_());
    log("AE2 part "+term+" cable "+cable);
    term.getLogic().setMode(EncodingMode.PROCESSING);
    term.getLogic().getBlankPatternInv().setItemDirect(0,AEItems.BLANK_PATTERN.stack(4));
   });
   case 2 -> log("iron lookup "+JeiLink.lookup("item:minecraft:iron_block",false));
   case 3 -> {shot(mc,"craft");click(mc);}
   case 4 -> {shot(mc,"grid");server(mc,p->{
    String slots="";for(int i=0;i<10;i++)slots+=p.f_36096_.m_38853_(i).m_7993_()+";";log("server crafting slots "+slots);
   });}
   case 5 -> {if(mc.f_91080_!=null)mc.f_91080_.m_7379_();}
   case 6 -> server(mc,p->log("opened terminal "+MenuOpener.open(PatternEncodingTermMenu.TYPE,p,MenuLocators.forPart(term))));
   case 7 -> {shot(mc,"terminal");log("PTFE lookup "+JeiLink.lookup("fluid:gtceu:polytetrafluoroethylene",false));}
   case 8 -> {shot(mc,"pattern");click(mc);}
   case 9 -> {
    shot(mc,"filled");server(mc,p->{
     var l=term.getLogic();
     log("processing "+l.getMode()+" input0 "+l.getEncodedInputInv().getStack(0)+" output0 "+l.getEncodedOutputInv().getStack(0));
    });
    if(mc.f_91074_.f_36096_ instanceof PatternEncodingTermMenu m)m.encode();
   }
   case 10 -> {shot(mc,"encoded");server(mc,p->{var stack=term.getLogic().getEncodedPatternInv().getStackInSlot(0);log("encoded "+stack+" "+stack.m_41783_());});}
   case 11 -> {
    // Test GTL Planner one-click AE2 fake-book order pattern directly from open PatternEncodingTermScreen
    server(mc,p->term.getLogic().getEncodedPatternInv().setItemDirect(0,ItemStack.f_41583_));
    BoardScreen.openOrderFromTerminal(mc.f_91080_);
   }
   case 12 -> {
    if(mc.f_91080_ instanceof BoardScreen b && b.state!=null && b.pending==0){
     b.action("autoFillHatches",null,MultiblockThumb.knownCoilCounts());
    }else stage--;
   }
   case 13 -> {
    if(mc.f_91080_ instanceof BoardScreen b && b.state!=null && b.pending==0){
     var res=Ae2OrderBridge.fillPatternTerminal(BoardScreen.s(b.plan,"name"),BoardScreen.arr(b.state,"bomItems"),0,true);
     log("ae2-order ok="+res.ok()+" filled="+res.filledCount()+" msg="+res.message());
     b.m_7379_();
    }else stage--;
   }
   case 14 -> {
    shot(mc,"order-encoded");
    server(mc,p->{
     var stack=term.getLogic().getEncodedPatternInv().getStackInSlot(0);
     log("order-encoded "+stack+" "+stack.m_41783_());
    });
   }
   default -> mc.m_91395_();
  }}catch(Throwable ex){ex.printStackTrace();}
 }
}
