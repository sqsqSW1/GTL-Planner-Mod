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
  if(++wait>95){mc.m_91395_();return;}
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
    term.getLogic().getBlankPatternInv().setItemDirect(0,AEItems.BLANK_PATTERN.stack(12));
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
    // Test v0.5.0 Incremental AE2 Expansion Order (+2 machines, 7 item types, 82 total pieces) from open PatternEncodingTermScreen
    server(mc,p->term.getLogic().getEncodedPatternInv().setItemDirect(0,ItemStack.f_41583_));
    BoardScreen.openOrderFromTerminal(mc.f_91080_);
   }
   case 12 -> {
    if(mc.f_91080_ instanceof BoardScreen b && b.state!=null && b.pending==0){
     shot(mc,"bom-incremental");
     var incObj=BoardScreen.o(b.expansion,"incrementalBom");
     var incParts=BoardScreen.arr(incObj,"partsToCraft");
     boolean canConfirm=BoardScreen.yes(b.expansion,"canConfirmOrder");
     String reason=BoardScreen.s(b.expansion,"orderBlockReason");
     var res=Ae2OrderBridge.fillPatternTerminal(BoardScreen.s(b.plan,"name"),incParts,0,true,true,canConfirm,reason);
     log("ae2-incremental-order ok="+res.ok()+" filled="+res.filledCount()+" pages="+res.totalPages()+" msg="+res.message());
     if(!res.ok()||res.filledCount()!=7||res.totalPages()!=1)throw new AssertionError("expected 7 incremental item types on 1 page: "+res);
     b.m_7379_();
    }else stage--;
   }
   case 13 -> {
    shot(mc,"order-encoded");
    server(mc,p->{
     var stack=term.getLogic().getEncodedPatternInv().getStackInSlot(0);
     log("order-encoded "+stack+" "+stack.m_41783_());
    });
   }
   case 14 -> {
    // Confirm built in-game -> subsequent recalculation MUST have 0 incremental items and reject duplicate order!
    server(mc,p->term.getLogic().getEncodedPatternInv().setItemDirect(0,ItemStack.f_41583_));
    BoardScreen.openOrderFromTerminal(mc.f_91080_);
   }
   case 15 -> {
    if(mc.f_91080_ instanceof BoardScreen b && b.state!=null && b.pending==0){
     b.actionKeepBom("confirmExpansionBuilt");
    }else stage--;
   }
   case 16 -> {
    if(mc.f_91080_ instanceof BoardScreen b && b.state!=null && b.pending==0){
     shot(mc,"after-confirm-built");
     var incObj=BoardScreen.o(b.expansion,"incrementalBom");
     var incParts=BoardScreen.arr(incObj,"partsToCraft");
     boolean canConfirm=BoardScreen.yes(b.expansion,"canConfirmOrder");
     String reason=BoardScreen.s(b.expansion,"orderBlockReason");
     var dup=Ae2OrderBridge.fillPatternTerminal(BoardScreen.s(b.plan,"name"),incParts,0,true,true,canConfirm,reason);
     log("ae2-zero-repeat-guard ok="+dup.ok()+" filled="+dup.filledCount()+" msg="+dup.message());
     if(dup.ok()||incParts.size()!=0)throw new AssertionError("confirm-built must block duplicate/empty order!");
     b.m_7379_();
     server(mc,p->term.getLogic().getEncodedPatternInv().setItemDirect(0,ItemStack.f_41583_));
    }else stage--;
   }
   case 17 -> {
    // Test same-item merging + 81-species single page encoding in live PatternEncodingTermMenu
    var items81=buildLiveTestBom(81);
    var r81=Ae2OrderBridge.fillPatternTerminal("分页验收81种",items81,0,true,true,true,"");
    log("ae2-81-species ok="+r81.ok()+" filled="+r81.filledCount()+" pages="+r81.totalPages()+" msg="+r81.message());
    if(!r81.ok()||r81.filledCount()!=81||r81.totalPages()!=1)throw new AssertionError("81 species failed: "+r81);
    shot(mc,"order-81");
    server(mc,p->{
     var stack=term.getLogic().getEncodedPatternInv().getStackInSlot(0);
     log("encoded-81 "+stack);
     term.getLogic().getEncodedPatternInv().setItemDirect(0,ItemStack.f_41583_);
    });
   }
   case 18 -> {
    // Test 82-species pagination Page 1 (81 items)
    var items82=buildLiveTestBom(82);
    var broken=items82.deepCopy();
    var invalid=new com.google.gson.JsonObject();
    invalid.addProperty("id","gtlplanner:missing_test_item");
    invalid.addProperty("count",1);
    broken.add(invalid);
    for(boolean incremental:new boolean[]{false,true}){
     var denied=Ae2OrderBridge.fillPatternTerminal("未确认",items82,0,true,incremental,false,"未填已建");
     var missing=Ae2OrderBridge.fillPatternTerminal("跨页缺件",broken,0,true,incremental,true,"");
     var stale=Ae2OrderBridge.fillPatternTerminal("失效页",items82,2,true,incremental,true,"");
     if(denied.ok()||missing.ok()||missing.missingCount()!=1||missing.filledCount()!=0||stale.ok())
      throw new AssertionError("order guard failed "+denied+missing+stale);
     log("AE2 GUARDS PASS incremental="+incremental+" "+denied.message()+" "+missing.message()+" "+stale.message());
    }
    var r82p1=Ae2OrderBridge.fillPatternTerminal("分页验收82种",items82,0,true,true,true,"");
    log("ae2-82-page1 ok="+r82p1.ok()+" filled="+r82p1.filledCount()+" pages="+r82p1.totalPages()+" msg="+r82p1.message());
    if(!r82p1.ok()||r82p1.filledCount()!=81||r82p1.totalPages()!=2)throw new AssertionError("82 species page 1 failed: "+r82p1);
    shot(mc,"order-82-p1");
    server(mc,p->{
     var stack=term.getLogic().getEncodedPatternInv().getStackInSlot(0);
     log("encoded-82-p1 "+stack);
     term.getLogic().getEncodedPatternInv().setItemDirect(0,ItemStack.f_41583_);
    });
   }
   case 19 -> {
    // Test 82-species pagination Page 2 (1 item)
    var items82=buildLiveTestBom(82);
    var r82p2=Ae2OrderBridge.fillPatternTerminal("分页验收82种",items82,1,true,true,true,"");
    log("ae2-82-page2 ok="+r82p2.ok()+" filled="+r82p2.filledCount()+" pages="+r82p2.totalPages()+" msg="+r82p2.message());
    if(!r82p2.ok()||r82p2.filledCount()!=1||r82p2.totalPages()!=2)throw new AssertionError("82 species page 2 failed: "+r82p2);
    shot(mc,"order-82-p2");
    server(mc,p->{
     var stack=term.getLogic().getEncodedPatternInv().getStackInSlot(0);
     log("encoded-82-p2 "+stack);
    });
   }
   case 20 -> {
    log("ALL v0.5.0 AE2 INCREMENTAL, ZERO-REPEAT & 81/82 PAGING CHECKS PASS");
    mc.m_91395_();
   }
   default -> mc.m_91395_();
  }}catch(Throwable ex){ex.printStackTrace();mc.m_91395_();}
 }
 static com.google.gson.JsonArray buildLiveTestBom(int distinctCount){
  var arr=new com.google.gson.JsonArray();
  int added=0;
  String firstId=null;
  for(ResourceLocation rl:ForgeRegistries.ITEMS.getKeys()){
   var item=ForgeRegistries.ITEMS.getValue(rl);
   if(item==null||item==net.minecraft.world.item.Items.f_41852_||!"gtceu".equals(rl.m_135827_()))continue;
   ItemStack st=new ItemStack(item);
   if(appeng.api.stacks.AEItemKey.of(st)==null)continue;
   if(firstId==null)firstId=rl.toString();
   var obj=new com.google.gson.JsonObject();
   obj.addProperty("id",rl.toString());
   obj.addProperty("name",st.m_41786_().getString());
   obj.addProperty("category","machine");
   obj.addProperty("count",1);
   arr.add(obj);
   if(++added>=distinctCount)break;
  }
  if(firstId!=null){
   var dup=new com.google.gson.JsonObject();
   dup.addProperty("id",firstId);
   dup.addProperty("name","merged");
   dup.addProperty("category","machine");
   dup.addProperty("count",2);
   arr.add(dup);
  }
  return arr;
 }
}
