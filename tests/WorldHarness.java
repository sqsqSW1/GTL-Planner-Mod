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
import static org.lwjgl.glfw.GLFW.*;
@Mod.EventBusSubscriber(modid="gtlplanner")
public class WorldHarness {
    static int count,stage,wait,guardStage,previewWait;
    static long beforeReuse;
    static int worldIndexStep;
    static WorldRecipes originalIndex;
    static volatile String origPlanId="",newExpPlanId="",origExportJson="",tempExportJson="";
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
    static void press(BoardScreen b,String prefix){
        var h=b.hits.stream().filter(t->t.tip()!=null&&t.tip().startsWith(prefix)&&t.left()!=null)
            .findFirst().orElseThrow(()->new AssertionError("missing hit "+prefix));
        double u=h.x()+h.w()/2.0,v=h.y()+h.h()/2.0;
        check(b.at(u,v)==h,"overlap "+prefix);
        b.m_6375_(b.viewport.toRawX(u),b.viewport.toRawY(v),0);
    }
    static void resize(Minecraft mc,int w,int h,int scale){
        glfwSetWindowSize(mc.m_91268_().m_85439_(),w,h);
        mc.f_91066_.m_231928_().m_231514_(scale);
        mc.m_5741_();
    }
    static void verifyWindow(Minecraft mc,BoardScreen b,int w,int h,int scale){
        var window=mc.m_91268_();
        check(window.m_85441_()==w&&window.m_85442_()==h&&window.m_85449_()==scale,"framebuffer "+w+"x"+h+" GUI="+scale+" actual="+window.m_85441_()+"x"+window.m_85442_()+" GUI="+window.m_85449_());
        check(b.w>=640&&b.h>=360&&b.modalX>=0&&b.modalY>=0,"viewport");
        if(b.title!=null)for(var hit:b.hits)check(hit.x()>=0&&hit.y()>=0&&hit.x()+hit.w()<=b.w&&hit.y()+hit.h()<=b.h,"hit outside viewport");
        System.out.println("[WORLD] SCALE "+stage+" actual="+window.m_85441_()+"x"+window.m_85442_()+" GUI="+window.m_85449_()+" virtual="+b.w+"x"+b.h+" quarters="+b.viewport.quarters);
    }
    static void recipeCard(BoardScreen b,String id){
        for(int i=0;i<b.recipeCards.size();i++){
            if(id.equals(BoardScreen.s(b.recipeCards.get(i),"id"))){b.scroll=i;return;}
        }
        throw new AssertionError("recipe not found "+id);
    }
    static final java.util.Map<String,int[]> originalLayout=new java.util.HashMap<>();
    static java.util.Set<String> group;
    static void pointer(BoardScreen b,int event,double x,double y){
        double u=b.viewport.toRawX(x),v=b.viewport.toRawY(y);
        if(event==0)b.m_6375_(u,v,0);
        else if(event==1)b.m_7979_(u,v,0,0,0);
        else b.m_6348_(u,v,0);
    }
    static void dragCard(BoardScreen b,int offsetX,int offsetY,boolean release){
        var n=b.boxes.get(group.iterator().next());
        double x=b.sx(n.x+24),y=b.sy(n.y+7);
        pointer(b,0,x,y);pointer(b,1,x+offsetX*b.zoom,y+offsetY*b.zoom);
        if(release)pointer(b,2,x+offsetX*b.zoom,y+offsetY*b.zoom);
    }
    static void checkPositions(BoardScreen b,int dx,int dy){
        for(var n:b.boxes.values()){
            var xy=originalLayout.get(n.id);
            check(n.x==xy[0]+(group.contains(n.id)?dx:0)&&n.y==xy[1]+(group.contains(n.id)?dy:0),"move "+n.id);
        }
        check(BoardScreen.num(b.solve,"totalMachineCount")==39&&BoardScreen.arr(b.plan,"edges").size()==10,"unchanged line");
    }
    static void gridTest(Minecraft mc){
        if(stage==1){
            if(mc.f_91074_==null||JeiLink.runtime==null||mc.f_91080_!=null)return;
            BoardScreen.open(null);stage=Boolean.getBoolean("gtlp.smelting")?301:201;return;
        }
        if(!(mc.f_91080_ instanceof BoardScreen b)||b.pending>0)return;
        // Background calculations can complete before the preview panel's first render.
        String expectedButton=switch(stage){
            case 257 -> "查看配置与节电量";
            case 261 -> "确认整线配置";
            case 266 -> "查看工序配置";
            default -> null;
        };
        if(expectedButton!=null&&b.hits.stream().noneMatch(hit->hit.left()!=null&&hit.tip()!=null&&hit.tip().startsWith(expectedButton))){
            if(++previewWait<10)return;
        }else previewWait=0;
        System.out.println("[GRID] "+stage+" "+b.title+" rows="+b.rows.size()+" hits="+b.hits.size()+" scroll="+b.scroll);
        if(b.title!=null){
            for(var h:b.hits){
                check(h.x()>=0&&h.y()>=0&&h.x()+h.w()<=b.w&&h.y()+h.h()<=b.h,"hit outside viewport "+h.tip());
                if(h.left()!=null)check(b.at(h.x()+h.w()/2,h.y()+h.h()/2)==h,"occluded "+h.tip());
            }
        }
        if(stage>201)shot(mc,stage);
        switch(stage){
            case 301 -> b.action("createPlan","钙粉烧炼");
            case 302 -> b.machines("gtceu:smelting/dust_calcium__demagnetize_from_dust",null,"",false);
            case 303 -> {
                check(b.rows.size()==22,"21 smelting machines plus auto");
                b.rows.stream().filter(r->r.text().equals("进阶熔炉")).findFirst().orElseThrow().click().run();
            }
            case 304 -> {
                var n=b.boxes.values().iterator().next();
                check(BoardScreen.s(n.d,"machineId").equals("gtceu:advanced_multi_smelter"),"advanced");
                b.action("updateMachineConfig",n.id,java.util.Map.of("pinnedCount",1));
            }
            case 305 -> {
                var n=b.boxes.values().iterator().next();
                var ph=BoardScreen.o(n.z,"physics");
                check(BoardScreen.num(ph,"actualEUt")==8192&&BoardScreen.num(ph,"totalParallel")==256&&BoardScreen.num(ph,"actualDuration")==25,"coil batch");
                b.configure(n);
            }
            case 306 -> {System.out.println("[GRID] SMELTING PASS");stage=12;mc.m_91395_();return;}
            case 201 -> {check(b.boxes.size()==4,"four machines");b.capacityPanel();}
            case 202 -> {check(b.rows.stream().filter(r->r.kind()==MenuGrid.Kind.METER).count()==4,"four load cards");press(b,"按已建台数上限");}
            case 203 -> {check(BoardScreen.isCapacityMode(b.solve),"mode");b.capacityPanel();}
            case 204 -> {check(b.rows.stream().anyMatch(r->r.text().equals("平均利用率")),"capacity stats");b.bomIncrementalOverride=true;b.bom();}
            case 205 -> {check(b.grid.tabs.size()==5,"scope");press(b,"查看净流量");}
            case 206 -> {check(b.rows.stream().anyMatch(r->r.text().startsWith("净输入")),"flows");press(b,"查看配仓说明");}
            case 207 -> press(b,"查看部件与订单");
            case 208 -> press(b,"切换到整条产线");
            case 209 -> {check(!b.bomIncrementalOverride,"full scope");b.library();}
            case 210 -> b.help();
            case 211 -> b.resource("fluid:gtceu:oxygen",null,false);
            case 212 -> b.diagnostics();
            case 213 -> b.find();
            case 214 -> {var node=b.boxes.values().iterator().next();b.configure(node);b.openCountsDropdown(node);}
            case 215 -> {var node=b.boxes.get(b.configNodeId);b.closeDropdown();b.openPowerHatchDropdown(node,"laser",0,-1);}
            case 216 -> {check(!b.dropdownItems.isEmpty(),"laser options");b.help();resize(mc,1280,720,2);}
            case 217 -> {verifyWindow(mc,b,1280,720,2);b.m_7933_(GLFW_KEY_PAGE_DOWN,0,0);}
            case 218 -> {check(b.scroll>0,"page down");b.m_6050_(5,5,1);}
            case 219 -> {b.capacityPanel();b.scroll=1000;}
            case 220 -> {var r=b.rows.stream().filter(t->t.kind()==MenuGrid.Kind.METER).findFirst().orElseThrow();press(b,r.tip());}
            case 221 -> {check(b.title==null,"focus machine");b.expansionPanel();}
            case 222 -> {b.expansionTab=1;b.rebuildExpansionRows();}
            case 223 -> b.promptFillBuiltMenu();
            case 224 -> b.formulaDetail(b.boxes.values().iterator().next());
            case 225 -> {b.closePanel();b.action("loadPresetPlan","radox");}
            case 226 -> b.bom();
            case 227 -> {b.help();resize(mc,1440,900,2);}
            case 228 -> {b.closePanel();b.actionKeepExpansion("openExpansionPreview");}
            case 229 -> {b.expansionTab=2;b.rebuildExpansionRows();}
            case 230 -> {check(b.expRows.size()>1,"alternatives");b.utilities();}
            case 231 -> {b.library();}
            case 232 -> {b.dashboardPanel();b.dashTab=0;b.dashPieMode=0;}
            case 233 -> {check(b.panelMode==BoardScreen.PanelMode.DASHBOARD,"dashboard tab0");b.dashTab=1;}
            case 234 -> {b.dashTab=2;}
            case 235 -> {b.settingsPanel();}
            case 236 -> {b.closePanel();b.action("createPlan","宇宙精华测试");}
            case 237 -> {b.recipes("item:kubejs:space_essence",false,null);}
            case 238 -> {check(b.panelMode==BoardScreen.PanelMode.RECIPES&&!b.recipeCards.isEmpty(),"space_essence recipe");press(b,"此配方包含多原料槽位");}
            case 239 -> {check(b.altPicker!=null&&b.altPicker.all.size()>=40,"40 vein essences in AltPicker");b.input.m_94144_("油砂");}
            case 240 -> {check(b.altPicker!=null&&b.altPicker.filtered.size()==1&&"kubejs:oilsands_vein_essence".equals(b.altPicker.filtered.get(0).id()),"filtered oilsands");b.pickAltOption(b.altPicker.filtered.get(0));}
            case 241 -> {check(b.altPicker==null&&b.panelMode==BoardScreen.PanelMode.RECIPES&&b.pickedRecipeAlt("kubejs:incubator/space_essence",0)!=null,"picked oilsands on recipe card");press(b,"用默认机型立即加入产线");}
            case 242 -> {check(b.boxes.size()==1,"one space_essence machine");var node=b.boxes.values().iterator().next();check(BoardScreen.arr(node.info,"input").contains(new com.google.gson.JsonPrimitive("item:kubejs:oilsands_vein_essence")),"node uses oilsands_vein_essence");b.action("setTargetRate","item","kubejs:space_essence",1.0,"output");}
            case 243 -> {var node=b.boxes.values().iterator().next();b.resource("item:kubejs:oilsands_vein_essence",node,false);}
            case 244 -> {check(b.rows.stream().anyMatch(r->r.text().equals("替换此槽位原料")),"port replace card");press(b,"打开可搜索的原料选择器");}
            case 245 -> {check(b.altPicker!=null&&"kubejs:oilsands_vein_essence".equals(b.altPicker.currentId),"port altPicker current oilsands");b.closePanel();b.recipes("item:kubejs:essence_block",false,null);}
            case 246 -> {check(b.panelMode==BoardScreen.PanelMode.RECIPES&&!b.recipeCards.isEmpty(),"essence_block recipes");press(b,"用默认机型立即加入产线");}
            case 247 -> {var sub=b.boxes.values().stream().filter(x->"gtladditions:subatomic_transmutatioon_core".equals(BoardScreen.s(x.d,"machineId"))).findFirst().orElseThrow(()->new AssertionError("missing subatomic_transmutatioon_core"));b.configure(sub);}
            case 248 -> {check(b.panelMode==BoardScreen.PanelMode.CONFIG,"subatomic config open");b.closePanel();b.action("add","kubejs:assembler_module/space_probe_mk1",java.util.Map.of("machineId","gtladditions:astral_convergence_nexus"));}
            case 249 -> {var adv=b.boxes.values().stream().filter(x->"gtladditions:astral_convergence_nexus".equals(BoardScreen.s(x.d,"machineId"))).findFirst().orElseThrow(()->new AssertionError("missing astral_convergence_nexus"));b.configure(adv);}
            case 250 -> {check(b.panelMode==BoardScreen.PanelMode.CONFIG,"space elevator adv config open");b.action("createPlan","配仓回归");}
            case 251 -> b.action("add","ae2:macerator/sky_dust",java.util.Map.of("machineId","gtceu:large_maceration_tower"));
            case 252 -> b.action("updateMachineConfig",b.boxes.values().iterator().next().id,java.util.Map.of("voltageTier",5,"amps",18,"parallelLimit",1024,"maintenanceHatchId","gtceu:auto_configuration_maintenance_hatch","maintenanceHatchCount",1,"maintenanceDurationMultiplier",0.2));
            case 253 -> b.action("setTargetRate","item","ae2:sky_dust",65536.0*20/30,"output");
            case 254 -> {var node=b.boxes.values().iterator().next();check(BoardScreen.num(node.z,"ceilMachineCount")==7,"original tower count");b.configure(node);}
            case 255 -> press(b,"指定此工序台数");
            case 256 -> {check(b.input!=null,"optimizer prompt");b.m_7933_(GLFW_KEY_ENTER,0,0);}
            case 257 -> press(b,"查看配置与节电量");
            case 258 -> press(b,"确认应用所选配仓");
            case 259 -> {var node=b.boxes.values().iterator().next();check(BoardScreen.num(node.z,"ceilMachineCount")==1&&BoardScreen.num(node.d,"parallelLimit")==65536,"one optimized tower");b.action("undo");}
            case 260 -> {check(BoardScreen.num(b.boxes.values().iterator().next().z,"ceilMachineCount")==7,"optimizer undo");press(b,"整线优化");}
            case 261 -> {check(b.title.contains("预览"),"line preview");press(b,"确认整线配置");}
            case 262 -> press(b,"写入整线配置");
            case 263 -> {check(BoardScreen.num(b.solve,"totalMachineCount")==1,"one tower");b.action("undo");}
            case 264 -> {
                check(BoardScreen.num(b.solve,"totalMachineCount")==7,"line undo");
                File example=new File("qa-line.json");
                if(example.isFile())b.action("file",example.getAbsolutePath());
                else {System.out.println("[GRID] PASS");stage=12;mc.m_91395_();return;}
            }
            case 265 -> {check(b.boxes.size()==11,"extended fixture");b.m_7933_(GLFW_KEY_O,0,0);}
            case 266 -> {check(b.title.contains("预览"),"pinned line preview");press(b,"查看工序配置");}
            case 267 -> {check(b.title.contains("培养缸"),"pin detail");b.rows.get(b.rows.size()-1).click().run();}
            case 268 -> press(b,"确认整线配置");
            case 269 -> press(b,"写入整线配置");
            case 270 -> {check(BoardScreen.num(b.solve,"totalMachineCount")==11,"all 11 steps single");b.action("undo");}
            case 271 -> {
                check(BoardScreen.num(b.solve,"totalMachineCount")==39,"restore original 39");
                for(var n:b.boxes.values())originalLayout.put(n.id,new int[]{n.x,n.y});
                pointer(b,0,b.sx(-820),b.sy(48));pointer(b,1,b.sx(-410),b.sy(320));
            }
            case 272 -> {
                check(b.selection.framing&&b.selected.size()==3,"frame three");
                pointer(b,2,b.sx(-410),b.sy(320));group=java.util.Set.copyOf(b.selected);
            }
            case 273 -> dragCard(b,22,56,true);
            case 274 -> {checkPositions(b,22,56);b.action("undo");}
            case 275 -> {checkPositions(b,0,0);b.action("redo");}
            case 276 -> {checkPositions(b,22,56);dragCard(b,-14,28,false);b.m_7933_(GLFW_KEY_ESCAPE,0,0);checkPositions(b,22,56);}
            case 277 -> {b.m_7933_(GLFW_KEY_A,0,GLFW_MOD_CONTROL);check(b.selected.size()==11,"select all");}
            case 278 -> {pointer(b,0,b.sx(-410),b.sy(48));pointer(b,1,b.sx(-660),b.sy(332));}
            case 279 -> {
                check(b.selection.framing&&b.selected.equals(group),"crossing selection");
                pointer(b,2,b.sx(-660),b.sy(332));b.action("undo");
            }
            case 280 -> {checkPositions(b,0,0);pointer(b,0,b.sx(-410),b.sy(48));pointer(b,2,b.sx(-410),b.sy(48));check(b.selected.isEmpty(),"clear");
                System.out.println("[GRID] PASS");stage=12;mc.m_91395_();return;}

        }
        stage++;
    }

    @SubscribeEvent public static void tick(TickEvent.ClientTickEvent e){
        if(e.phase!=TickEvent.Phase.END||!Boolean.getBoolean("gtlp.harness"))return;
        Minecraft mc=Minecraft.m_91087_();
        if(stage==12||mc.m_91265_()!=null)return;
        if(++wait>6500){System.out.println("[WORLD] timeout "+stage+" "+mc.f_91080_);shot(mc,19);stage=11;}
        if(++count<(stage>=40?16:35))return;
        count=0;
        System.out.println("[WORLD] stage "+stage+" "+mc.f_91080_+" JEI "+(JeiLink.runtime!=null));
        if(stage==0&&mc.f_91080_!=null){
            if(Boolean.getBoolean("gtlp.audit")){
                try{MachineProbe.audit();}catch(Exception ex){throw new RuntimeException(ex);}
                stage=12;mc.m_91395_();return;
            }
            stage++;String name="GTL_Planner_Local_QA_"+System.currentTimeMillis();
            if(new File("saves/"+name+"/level.dat").exists())mc.m_231466_().m_233133_(mc.f_91080_,name);
            else mc.m_231466_().m_233157_(name,new LevelSettings(name,GameType.CREATIVE,false,Difficulty.PEACEFUL,true,new GameRules(),WorldDataConfiguration.f_244649_),new WorldOptions(1942L,false,false),WorldPresets::m_246552_);
            return;
        }
        if(Boolean.getBoolean("gtlp.grid")){
            try{gridTest(mc);}catch(Throwable ex){ex.printStackTrace();stage=12;mc.m_91395_();}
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
        if((stage>=20&&stage<=26)||(stage>=127&&stage<=131)){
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
                    if(pyro!=null){b.ddEnergyCount=2;b.ddSyncPower=true;b.ddTier=-1;b.openHatchDropdown(pyro,"energy");stage=26;}
                    else{b.closePanel();b.action("loadPresetPlan","radoxQft");stage=21;}
                }else if(stage==26){
                    check(!b.ddTiers.isEmpty(),"energy tier buttons");
                    b.closePanel();b.action("add","gtceu:distort/polytetrafluoroethylene",java.util.Map.of("machineId","gtceu:chemical_distort"));stage=127;
                }else if(stage>=127&&stage<=131){
                    var chem=b.boxes.values().stream().filter(x->"gtceu:chemical_distort".equals(BoardScreen.s(x.d,"machineId"))).findFirst().orElseThrow();
                    if(stage==127){
                        check(BoardScreen.num(chem.info,"energyMax")==0 && BoardScreen.num(chem.info,"laserMax")==2,"laser only");
                        b.configure(chem);stage++;
                    }else if(stage==128){press(b,"点击展开下拉栏更换激光靶仓");stage++;}
                    else if(stage==129){
                        check(b.ddTiers.get(0)==6,"LuV minimum");
                        press(b,"显示 "+b.tier(6)+" 的所有可用仓室");stage++;
                    }else if(stage==130){
                        check(b.ddTier==6&&b.ddEnergyCount==2&&!b.dropdownItems.isEmpty(),"double laser");
                        b.dropdownItems.get(0).click().run();stage++;
                    }else{
                        check(BoardScreen.num(chem.d,"laserHatchCount")==2 && BoardScreen.num(chem.d,"voltageTier")==6 && BoardScreen.yes(chem.info,"laserSync"),"double laser applied");
                        System.out.println("[WORLD] TWO LASER PASS");
                        b.closePanel();b.action("loadPresetPlan","radoxQft");stage=21;
                    }
                }
                else{b.action("example");stage=7;}
            }
            return;
        }
        if(stage==7&&mc.f_91080_ instanceof BoardScreen b&&b.pending==0){
            shot(mc,7);
            check(b.wires.allWires().size()==310&&b.busMode&&!b.sharedEdges.isEmpty(),"initial buses");
            System.out.println("[WORLD] full count "+b.boxes.size()+" shared="+b.sharedEdges.size());
            press(b,"自动排列机器");stage=140;return;
        }
        if(stage>=140&&stage<=145&&mc.f_91080_ instanceof BoardScreen b&&b.pending==0){
            shot(mc,stage);
            System.out.println("[WORLD] ROUTES "+stage+" depth="+b.focusDepth+" local="+b.localNodes.size()+" wires="+b.wires.allWires().size()+" shared="+b.sharedEdges.size());
            switch(stage){
                case 140 -> {
                    check(b.wires.allWires().size()==310,"arranged links");
                    var seed=b.boxes.values().stream().filter(n->{
                        var near=b.wires.allWires().stream().filter(wire->wire.source().equals(n.id)||wire.target().equals(n.id)).toList();
                        return near.size()>=3&&near.size()<=5&&near.stream().anyMatch(wire->b.sharedEdges.contains(wire.edge()));
                    }).findFirst().orElseThrow();
                    b.selected.clear();b.selected.add(seed.id);b.adjacencyDirty=true;
                    press(b,"聚焦已选机器");
                }
                case 141 -> {
                    check(b.focusDepth==1&&b.localNodes.size()>1&&b.localNodes.size()<71,"focus one");
                    press(b,"聚焦已选机器");
                }
                case 142 -> {
                    check(b.focusDepth==2&&b.localNodes.size()>1&&b.localNodes.size()<71,"focus two");
                    press(b,"退出聚焦");
                }
                case 143 -> {
                    check(b.focusDepth==0&&b.wires.allWires().size()==310,"restore focus");
                    b.selected.clear();b.adjacencyDirty=true;press(b,"切换同物料主干");
                }
                case 144 -> {
                    check(!b.busMode&&b.wires.allWires().size()==310,"individual wires");
                    press(b,"切换同物料主干");
                }
                case 145 -> {
                    check(b.busMode&&b.wires.allWires().size()==310,"restore bus");
                    System.out.println("[WORLD] BUS FOCUS LAYOUT PASS");
                    b.action("undo");stage=8;return;
                }
            }
            stage++;return;
        }
        if(stage==8 && mc.f_91080_ instanceof BoardScreen b&&b.pending==0){
            System.out.println("[WORLD] save check diskSaved="+BoardScreen.yes(b.state,"diskSaved"));
            b.search("H2SO4");stage++;return;
        }
        if(stage==9 && mc.f_91080_ instanceof BoardScreen b && b.pending==0){
            if(worldIndexStep==0){
                shot(mc,stage);check(b.searchItems.size()==6,"H2SO4");
                originalIndex=WorldRecipes.capture();
                worldIndexStep++;
                b.search("echo_shard");return;
            }
            if(worldIndexStep<=2){
                var shard=b.searchItems.stream().filter(r->"item:minecraft:echo_shard".equals(BoardScreen.s(r,"key"))).findFirst().orElseThrow();
                var dust=b.searchItems.stream().filter(r->"item:gtceu:echo_shard_dust".equals(BoardScreen.s(r,"key"))).findFirst().orElseThrow();
                check(BoardScreen.num(shard,"use")==23&&BoardScreen.num(dust,"make")==10,"live recipe counts");
                check(BoardScreen.num(shard,"hidden")==1&&BoardScreen.num(dust,"hidden")==1,"missing macerator");
                if(worldIndexStep++==1){
                    check(originalIndex==WorldRecipes.capture(),"index reused");
                    int nodes=b.boxes.size();
                    b.action("add","echodustminecraft:macerator/echo_shard");
                    check(b.pending==0&&b.boxes.size()==nodes&&b.message.contains("未加载"),"stale click refused");
                    shot(mc,90);
                    WorldRecipes.invalidate();b.recipesUpdated();return;
                }
                check(originalIndex!=WorldRecipes.capture(),"refresh invalidates snapshot");
                b.recipes("item:minecraft:echo_shard",true,null);return;
            }
            if(worldIndexStep==3){
                check(b.recipeIds.get("").size()==23,"23 shard uses");
                worldIndexStep++;
                b.recipes("item:gtceu:echo_shard_dust",false,null);return;
            }
            check(b.recipeIds.get("").size()==10,"10 dust recipes");
            shot(mc,91);
            System.out.println("[WORLD] WORLD RECIPE INDEX PASS shard uses=23 dust recipes=10 hidden=1 reused and invalidated");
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
                    System.out.println("[WORLD] PAGING PASS");b.search("H2SO4");stage=40;return;
                }
            }
            stage++;return;
        }
        if(stage>=40&&stage<=63){
            if(!(mc.f_91080_ instanceof BoardScreen b)||b.pending!=0)return;
            RecipeDetailView d=b.detailView;
            String cosmos="gtceu:cosmos_simulation/cosmos_simulation1",slurry="gtceu:dimensionally_transcendent_mixer/star_gate_crystal_slurry";
            switch(stage){
                case 40 -> resize(mc,960,540,2);
                case 41 -> {
                    verifyWindow(mc,b,960,540,2);
                    check(b.input!=null&&"H2SO4".equals(b.input.m_94155_())&&b.searchItems.size()==6,"keep search");
                    shot(mc,stage);b.recipes("item:kubejs:quantum_chromodynamic_charge",true,null);
                }
                case 42 -> recipeCard(b,cosmos);
                case 43 -> {shot(mc,stage);press(b,"查看完整配方 "+cosmos);}
                case 44 -> {
                    verifyWindow(mc,b,960,540,2);check(d.slots[1].size()==144&&d.slots[0].size()==2,"cosmos");
                    shot(mc,stage);press(b,"下一页 · 输出");
                }
                case 45 -> {
                    check(d.panes[1].page()==1&&d.panes[0].page()==0,"independent page");
                    b.m_7933_(GLFW_KEY_END,0,0);
                }
                case 46 -> {
                    check(d.panes[1].end()==144,"end");shot(mc,stage);
                    resize(mc,1280,720,3);
                }
                case 47 -> {
                    verifyWindow(mc,b,1280,720,3);check(d.panes[1].end()==144,"resize at end");
                    press(b,"切换数量明细与图标总览");
                }
                case 48 -> {
                    verifyWindow(mc,b,1280,720,3);check(d.grid&&d.panes[1].end()==144,"grid");shot(mc,stage);
                    press(b,"输出 #144 / 144");
                }
                case 49 -> {
                    check(!d.grid&&d.panes[1].end()==144,"grid to list");
                    check(b.hits.stream().anyMatch(t->"fluid:gtceu:uu_matter".equals(t.key())&&t.tip().contains("131072000 L")),"last fluid");
                    shot(mc,stage);b.m_7933_(GLFW_KEY_ESCAPE,0,0);
                }
                case 50 -> {
                    check(d==null&&b.panelMode==BoardScreen.PanelMode.RECIPES&&b.recipeUseMode,"back to uses");
                    b.recipes("fluid:gtladditions:star_gate_crystal_slurry",false,null);
                }
                case 51 -> press(b,"查看完整配方 "+slurry);
                case 52 -> {
                    check(d.slots[0].size()==25,"slurry");shot(mc,stage);
                    b.m_6050_(b.viewport.toRawX(d.split-30),b.viewport.toRawY(b.h/2.),-1);
                }
                case 53 -> {
                    check(d.panes[0].page()>0&&d.panes[1].page()==0,"independent input wheel");
                    if(d.panes[0].end()<25){
                        int prior=d.panes[0].page();
                        b.m_6050_(b.viewport.toRawX(d.split-30),b.viewport.toRawY(b.h/2.),-1);
                        check(d.anchor[0]==(prior+1)*d.panes[0].size(),"input advances exactly one page");
                        return;
                    }
                    check(d.panes[0].end()==25,"input wheel");
                    check(b.hits.stream().anyMatch(t->"fluid:gtceu:exciteddtsc".equals(t.key())&&t.tip().contains("1000000 L")),"last input");
                    shot(mc,stage);resize(mc,1440,900,2);
                }
                case 54 -> {
                    verifyWindow(mc,b,1440,900,2);
                    // Modpacks may clamp GUI 1 to 2. Exercise 1x via the planner controls.
                    if(b.viewport.quarters>4){
                        int old=b.viewport.quarters;
                        b.m_7933_(GLFW_KEY_MINUS,0,GLFW_MOD_CONTROL);
                        check(b.viewport.quarters==old-1,"zoom out");
                        return;
                    }
                    check(b.viewport.quarters==4&&d.panes[0].end()==25,"reflow");shot(mc,stage);
                    b.m_7933_(GLFW_KEY_EQUAL,0,GLFW_MOD_CONTROL);
                }
                case 55 -> {
                    verifyWindow(mc,b,1440,900,2);check(b.viewport.quarters==5,"manual zoom");shot(mc,stage);
                    b.m_7933_(GLFW_KEY_0,0,GLFW_MOD_CONTROL);
                }
                case 56 -> {
                    verifyWindow(mc,b,1440,900,2);check(b.uiQuarters==0,"reset");shot(mc,stage);
                    press(b,"返回配方列表");
                }
                case 57 -> b.recipes("item:minecraft:fishing_rod",true,null);
                case 58 -> recipeCard(b,"gtceu:fishing_ground/fishing1");
                case 59 -> press(b,"查看完整配方 gtceu:fishing_ground/fishing1");
                case 60 -> {
                    check(d.tips[0][0].contains("不消耗")&&java.util.Arrays.stream(d.tips[1]).anyMatch(t->t.contains("0.01%")),"catalyst and rare output");
                    b.m_7933_(GLFW_KEY_END,0,0);
                }
                case 61 -> {shot(mc,stage);b.closePanel();resize(mc,1280,720,2);}
                case 62 -> {
                    verifyWindow(mc,b,1280,720,2);shot(mc,stage);
                    double cx=b.toCanvasX((b.w+b.left())*.5),cy=b.toCanvasY((b.bottom()+BoardScreen.TOP)*.5);
                    press(b,"缩小规划器");
                    check(Math.abs(b.toCanvasX((b.w+b.left())*.5)-cx)<.001&&Math.abs(b.toCanvasY((b.bottom()+BoardScreen.TOP)*.5)-cy)<.001,"canvas center");
                    b.changeUiScale(0);resize(mc,1440,900,2);
                }
                case 63 -> {
                    verifyWindow(mc,b,1440,900,2);
                    check(b.boxes.size()==71&&BoardScreen.yes(b.state,"diskSaved"),"no mutation");
                    System.out.println("[WORLD] DETAILS SCALE PASS");b.bom();stage=70;return;
                }
            }
            stage++;return;
        }
        if(stage>=70&&stage<=87){
            if(stage==85&&mc.f_91080_==null){
                BoardScreen.open(null);
                stage=86;return;
            }
            if(!(mc.f_91080_ instanceof BoardScreen b)||b.pending!=0)return;
            switch(stage){
                case 70 -> {
                    shot(mc,10);b.closePanel();
                    b.action("loadPresetPlan","radox");
                }
                case 71 -> b.action("setTargetRate","fluid","gtceu:radox",1000,"output");
                case 72 -> {
                    tempExportJson="";
                    b.query(v->tempExportJson=BoardScreen.s(v,"text"),"export");
                }
                case 73 -> {
                    check(!tempExportJson.isEmpty(),"exported v3 1000 L/s baseline");
                    // Re-import the exported baseline through the external v3 path
                    b.action("import",tempExportJson);
                }
                case 74 -> {
                    origPlanId=BoardScreen.s(b.plan,"id");
                    origExportJson="";
                    b.query(v->origExportJson=BoardScreen.s(v,"text"),"export");
                }
                case 75 -> {
                    check(!origExportJson.isEmpty(),"captured origExportJson");
                    press(b,"已有产线智能扩产");
                }
                case 76 -> {
                    check((guardStage==2||b.panelMode==BoardScreen.PanelMode.EXPANSION)&&BoardScreen.yes(b.expansion,"isPreview"),"entered expansion preview");
                    File plans=Session.DIR.resolve("plans.json").toFile();
                    if(guardStage==0){
                        check(BoardScreen.yes(b.expansion,"hasUnknownBuilt"),"empty built counts");
                        beforeReuse=plans.lastModified();
                        check(beforeReuse>0,"saved original file");
                        guardStage++;
                        b.actionKeepExpansion("setExpansionConfirmReuse",true);
                        return;
                    }
                    if(guardStage==1){
                        check(beforeReuse==plans.lastModified(),"preview reuse saved file");
                        check(BoardScreen.yes(BoardScreen.o(b.expansion,"incrementalBom"),"confirmReuseRemoved"),"preview reuse");
                        for(boolean inc:new boolean[]{true,false}){
                            b.bomIncrementalOverride=inc;
                            b.bom();
                            check(b.rows.stream().anyMatch(r->r.text().contains("未填写已建台数")),"unknown order warning "+inc);
                        }
                        guardStage++;
                        return;
                    }
                    shot(mc,76);
                    System.out.println("[WORLD] PREVIEW REUSE NO WRITE AND BOTH BOM GUARDS PASS");
                    b.bomIncrementalOverride=null;
                    b.action("setExpansionConfirmReuse",false);
                    b.actionKeepExpansion("fillPreviewBuiltCounts","from_current_balance");
                }
                case 77 -> b.actionKeepExpansion("setPreviewTarget","fluid","gtceu:radox",1440);
                case 78 -> {
                    verifyWindow(mc,b,1440,900,2);
                    check((int)BoardScreen.num(b.expansion,"totalBuiltKnown")==9,"9 built");
                    check((int)BoardScreen.num(b.expansion,"totalAdded")==2,"+2 added");
                    check((int)BoardScreen.num(b.expansion,"totalExpanded")==11,"11 expanded");
                    var t0=BoardScreen.arr(b.expansion,"targets").get(0).getAsJsonObject();
                    check(Math.abs(BoardScreen.num(t0,"currentMaxRate")-1137.708)<=0.002,"1137.708 max");
                    check(Math.abs(BoardScreen.num(t0,"postMaxRate")-1456.333)<=0.002,"1456.333 post");
                    check(BoardScreen.arr(b.expansion,"recommendedSequence").size()==2,"2-step sequence");
                    shot(mc,78);
                    press(b,"切换至「工序与利用率」视图");
                }
                case 79 -> {
                    verifyWindow(mc,b,1440,900,2);
                    shot(mc,79);
                    press(b,"切换至「加机vs升级对比」视图");
                }
                case 80 -> {
                    verifyWindow(mc,b,1440,900,2);
                    press(b,"按「少建机器优先」排序");
                }
                case 81 -> {
                    verifyWindow(mc,b,1440,900,2);
                    check("fewer_machines".equals(BoardScreen.s(b.expansion,"candidateFilter")),"fewer_machines active");
                    check(!BoardScreen.arr(b.expansion,"candidates").isEmpty(),"P1 candidates");
                    shot(mc,80);
                    b.closePanel();
                    resize(mc,960,540,2);
                }
                case 82 -> {
                    verifyWindow(mc,b,960,540,2);
                    check(BoardScreen.yes(b.expansion,"isPreview"),"canvas keeps preview");
                    shot(mc,81);
                    resize(mc,1440,900,2);
                    b.expansionPanel();
                }
                case 83 -> {
                    verifyWindow(mc,b,1440,900,2);
                    press(b,"取消扩产预览");
                    tempExportJson="";
                    b.query(v->tempExportJson=BoardScreen.s(v,"text"),"export");
                }
                case 84 -> {
                    check(!BoardScreen.yes(b.expansion,"active"),"preview closed");
                    check(origExportJson.equals(tempExportJson),"cancel did not mutate original plan");
                    b.action("openExpansionPreview");
                    b.action("fillPreviewBuiltCounts","from_current_balance");
                    b.action("setPreviewTarget","fluid","gtceu:radox",1440);
                    b.action("setExpansionFilter","balanced");
                    b.action("selectExpansionCandidate","full_balance");
                    b.action("saveExpansionAsNewPlan","拉多X 1440 实机扩建");
                }
                case 85 -> {
                    newExpPlanId=BoardScreen.s(b.plan,"id");
                    check(!newExpPlanId.equals(origPlanId)&&BoardScreen.yes(b.expansion,"pendingBuild"),"saved expansion plan");
                    // Close BoardScreen to test reopen persistence
                    b.m_7379_();
                    return;
                }
                case 86 -> {
                    check(newExpPlanId.equals(BoardScreen.s(b.plan,"id")),"reopened saved expansion plan");
                    check((int)BoardScreen.num(b.expansion,"totalAdded")==2,"reopened +2 added");
                    // Switch back to original plan momentarily to verify byte-for-byte non-mutation
                    b.action("switchPlan",origPlanId);
                    tempExportJson="";
                    b.query(v->tempExportJson=BoardScreen.s(v,"text"),"export");
                }
                case 87 -> {
                    check(origExportJson.equals(tempExportJson),"original plan unmutated after save-as");
                    b.action("switchPlan",newExpPlanId);
                    stage=10;return;
                }
            }
            stage++;return;
        }
        if(stage==10&&mc.f_91080_ instanceof BoardScreen b&&b.pending==0){
            b.bom();
            shot(mc,87);
            System.out.println("[WORLD] EXPANSION QA PASS origId="+origPlanId+" expId="+newExpPlanId+" added="+BoardScreen.num(b.expansion,"totalAdded"));
            stage=11;return;
        }
        if(stage==11&&Boolean.getBoolean("gtlp.combined")){
            if(mc.f_91080_ instanceof BoardScreen b)b.m_7379_();
            stage=12;
            System.setProperty("gtlp.transferReady","true");
        }else if(stage>=11)mc.m_91395_();
    }
}


