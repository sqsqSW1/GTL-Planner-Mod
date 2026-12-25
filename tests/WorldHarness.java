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
import mezz.jei.gui.recipes.*;
import java.io.File;
@Mod.EventBusSubscriber(modid="gtlplanner")
public class WorldHarness {
    static int count,stage,wait;
    static void shot(Minecraft mc,int id){
        Screenshot.m_92295_(new File("."),"world"+id+".png",mc.m_91385_(),c->System.out.println("[WORLD] "+c.getString()));
    }
    static void check(boolean ok,String msg){
        if(!ok)throw new AssertionError("paging: "+msg);
    }
    static void click(BoardScreen b,String prefix,int skip){
        b.hits.stream().filter(h->h.tip()!=null&&h.tip().startsWith(prefix)&&h.left()!=null)
            .skip(skip).findFirst().orElseThrow().left().run();
    }
    @SubscribeEvent public static void tick(TickEvent.ClientTickEvent e){
        if(e.phase!=TickEvent.Phase.END||!Boolean.getBoolean("gtlp.harness"))return;
        Minecraft mc=Minecraft.m_91087_();
        if(stage==12||mc.m_91265_()!=null)return;
        if(++wait>4600){System.out.println("[WORLD] timeout "+stage+" "+mc.f_91080_);shot(mc,19);stage=11;}
        if(++count<35)return;
        count=0;
        System.out.println("[WORLD] stage "+stage+" "+mc.f_91080_+" JEI "+(JeiLink.runtime!=null));
        if(stage==0&&mc.f_91080_!=null){
            stage++;String name="GTL_Planner_Local_QA_"+System.currentTimeMillis();
            if(new File("saves/"+name+"/level.dat").exists())mc.m_231466_().m_233133_(mc.f_91080_,name);
            else mc.m_231466_().m_233157_(name,new LevelSettings(name,GameType.CREATIVE,false,Difficulty.PEACEFUL,true,new GameRules(),WorldDataConfiguration.f_244649_),new WorldOptions(1942L,false,false),WorldPresets::m_246552_);
            return;
        }
        if(stage==1&&mc.f_91074_!=null&&JeiLink.runtime!=null&&mc.f_91080_==null){
            try{
                MachineProbe.run(mc);
                var ids=mc.f_91073_.m_7465_().m_44051_().stream().map(r->r.m_6423_().toString()).sorted().toList();
                java.nio.file.Files.write(java.nio.file.Path.of("recipe-ids.txt"),ids);
                for(var recipe:mc.f_91073_.m_7465_().m_44051_()){
                    if(recipe instanceof com.gregtechceu.gtceu.api.recipe.GTRecipe gt &&
                            (gt.id.toString().equals("gtceu:extractor/extract_glass_lens") ||
                             gt.id.toString().equals("gtceu:extractor/extract_yellow_glass_lens"))){
                        System.out.println("[WORLD] inspect "+gt.id+" duration="+gt.duration+" tick="+gt.tickInputs+" outputs="+gt.outputs+" data="+gt.data+" conditions="+gt.conditions);
                        for(var list:gt.inputs.values())for(var c:list){
                            var item=c.content;
                            System.out.println("[WORLD] input "+gt.id+" "+c+" items="+(item instanceof net.minecraft.world.item.crafting.Ingredient ing ? java.util.Arrays.toString(ing.m_43908_()) : item));
                        }
                    }
                }
                var types=mc.f_91073_.m_7465_().m_44051_().stream().map(r->r.m_6423_()+"\t"+
                    net.minecraftforge.registries.ForgeRegistries.RECIPE_TYPES.getKey(r.m_6671_())+"\t"+
                    net.minecraftforge.registries.ForgeRegistries.RECIPE_SERIALIZERS.getKey(r.m_7707_())).sorted().toList();
                java.nio.file.Files.write(java.nio.file.Path.of("recipe-types.tsv"),types);
                System.out.println("[WORLD] planner index known="+ids.stream().filter(JeiLink::supported).count()+" unknown="+ids.stream().filter(id->!JeiLink.supported(id)).count());
            }catch(Exception e1){e1.printStackTrace();}
            stage++;
            var binding=Planner.Client.OPEN;
            System.out.println("[WORLD] key registered "+java.util.Arrays.asList(mc.f_91066_.f_92059_).contains(binding)+" default "+binding.getKeyModifier()+" "+binding.getKey());
            binding.setKeyModifierAndCode(net.minecraftforge.client.settings.KeyModifier.NONE,binding.getKey());
            net.minecraft.client.KeyMapping.m_90835_(binding.getKey());
            return;
        }
        if(stage==2&&mc.f_91080_==null){System.out.println("[WORLD] key fallback");BoardScreen.open(null);return;}
        if(stage==2&&mc.f_91080_ instanceof BoardScreen b&&b.pending==0){
            if(b.state==null){System.out.println(b.message);stage=8;return;}
            b.action("loadPresetPlan","ptfe");stage++;return;
        }
        if(stage==3&&mc.f_91080_ instanceof BoardScreen b&&b.pending==0){
            shot(mc,stage++);System.out.println("[WORLD] lookup "+JeiLink.lookup("fluid:gtceu:polytetrafluoroethylene",false));return;
        }
        if(stage==4){
            shot(mc,stage++);
            if(mc.f_91080_ instanceof RecipesGui gui){
                for(int y=30;y<gui.f_96544_;y+=8)for(int x=80;x<gui.f_96543_-80;x+=12){
                    var opt=gui.getRecipeLayoutUnderMouse(x,y);
                    if(opt.isPresent()&&opt.get() instanceof RecipeLayoutWithButtons<?> r){
                        System.out.println("[WORLD] JEI recipe "+r.getRecipeLayout().getRecipe()+" buttons "+r.extraButtons().size());
                        for(var btn:r.extraButtons())if(btn.isVisible()){
                            int bx=btn.getX()+4,by=btn.getY()+4;
                            System.out.println("[WORLD] clicking "+bx+" "+by);
                            gui.m_6375_(bx,by,0);gui.m_6348_(bx,by,0);
                            return;
                        }
                    }
                }
            }
            return;
        }
        if(stage==5){
            if(mc.f_91080_ instanceof BoardScreen b){
                if(b.pending>0)return;
                System.out.println("[WORLD] AFTER JEI: nodes "+b.boxes.size()+" message "+b.message);
            }
            shot(mc,stage++);return;
        }
        if(stage==6){BoardScreen.open(null);BoardScreen.instance.action("loadPresetPlan","radox");stage=20;return;}
        if(stage==20||stage==21||stage==22||stage==23||stage==24||stage==25||stage==26){
            if(mc.f_91080_ instanceof BoardScreen b&&b.pending==0){
                shot(mc,stage);
                System.out.println("[WORLD] radox "+stage+" nodes "+b.boxes.size()+" mode="+BoardScreen.s(b.solve,"solveMode")+" panel="+b.panelMode+" dd="+b.activeDropdown+" saved="+BoardScreen.yes(b.state,"diskSaved"));
                if(stage==20){b.action("setSolveMode","capacity",true);stage=22;}
                else if(stage==22){b.capacityPanel();stage=23;}
                else if(stage==23){b.recipes("item:gtceu:meat_dust",false,null);stage=24;}
                else if(stage==24){
                    check(b.inlineCards.size()==10&&b.recipeCards.size()==10,"inline meat recipes");
                    b.chooseRecipeType(b.recipeTabs.get(0).typeId());
                    check(b.recipeCards.size()==b.recipeTabs.get(0).count()&&b.pending==0,"inline category");
                    System.out.println("[WORLD] INLINE PASS");
                    BoardScreen.Box pyro=b.boxes.values().stream().filter(x->"gtceu:large_pyrolyse_oven".equals(BoardScreen.s(x.d,"machineId"))).findFirst().orElse(null);
                    if(pyro!=null){b.configure(pyro);stage=25;}
                    else{b.closePanel();b.action("loadPresetPlan","radoxQft");stage=21;}
                }else if(stage==25){
                    BoardScreen.Box pyro=b.boxes.get(b.configNodeId);
                    if(pyro!=null){b.ddEnergyCount=2;b.ddSyncPower=true;b.ddFilterTier=true;b.openHatchDropdown(pyro,"energy");stage=26;}
                    else{b.closePanel();b.action("loadPresetPlan","radoxQft");stage=21;}
                }else if(stage==26){b.closePanel();b.action("loadPresetPlan","radoxQft");stage=21;}
                else{b.action("example");stage=7;}
            }
            return;
        }
        if(stage==7&&mc.f_91080_ instanceof BoardScreen b&&b.pending==0){
            shot(mc,stage++);System.out.println("[WORLD] full count "+b.boxes.size()+" saved="+BoardScreen.yes(b.state,"diskSaved"));b.action("save");return;
        }
        if(stage==8 && mc.f_91080_ instanceof BoardScreen b&&b.pending==0){
            System.out.println("[WORLD] save check diskSaved="+BoardScreen.yes(b.state,"diskSaved"));
            b.search("H2SO4");stage++;return;
        }
        if(stage==9 && mc.f_91080_ instanceof BoardScreen b && b.pending==0){
            shot(mc,stage);check(b.searchItems.size()==6,"H2SO4");
            b.search("");stage=30;return;
        }
        if(stage>=30&&stage<=37){
            if(!(mc.f_91080_ instanceof BoardScreen b)||b.pending!=0)return;
            System.out.println("[WORLD] paging "+stage+" total="+b.searchTotal+" page="+b.searchPage+" types="+b.recipeTabs.size()+" cards="+b.recipeCards.size());
            switch(stage){
                case 30 -> {check(b.searchTotal>300,"all");click(b,"按类别筛选",2);}
                case 31 -> {
                    check(b.searchTotal>300&&b.searchItems.stream().allMatch(r->BoardScreen.s(r,"key").startsWith("fluid:")),"fluid");
                    click(b,"下一页",0);
                }
                case 32 -> {
                    check(b.searchPage==1,"search page");shot(mc,stage);
                    b.scroll=2;b.recipes("fluid:minecraft:water",true,null);
                }
                case 33 -> {
                    check(b.recipeTabs.size()>10&&b.recipeCards.size()==48,"water");
                    shot(mc,stage);b.m_7933_(org.lwjgl.glfw.GLFW.GLFW_KEY_PAGE_DOWN,0,0);
                }
                case 34 -> {
                    check(b.recipePage==1&&BoardScreen.s(b.recipeCards.get(0),"id").equals(b.recipeIds.get("").get(48)),"recipe page");
                    click(b,"上一组机器类别",0);
                }
                case 35 -> {
                    check(b.recipeTabPage>0,"category strip");
                    var last=b.recipeTabs.get(b.recipeTabs.size()-1);
                    click(b,last.name()+"（"+last.count()+" 条配方）",0);
                }
                case 36 -> {
                    check(!b.recipeCards.isEmpty()&&b.recipeCards.stream().allMatch(r->b.activeRecipeType.equals(BoardScreen.s(r,"typeId"))),"last category");
                    shot(mc,stage);click(b,"返回物料搜索卡片",0);
                }
                case 37 -> {
                    check(b.searchPage==1&&b.scroll==2&&b.searchKindFilter==2,"restore search");
                    System.out.println("[WORLD] PAGING PASS");b.bom();stage=10;return;
                }
            }
            stage++;return;
        }
        if(stage==10){shot(mc,stage++);return;}
        if(stage==11&&Boolean.getBoolean("gtlp.combined")){
            if(mc.f_91080_ instanceof BoardScreen b)b.m_7379_();
            stage=12;
            System.setProperty("gtlp.transferReady","true");
        }else if(stage>=11)mc.m_91395_();
    }
}


