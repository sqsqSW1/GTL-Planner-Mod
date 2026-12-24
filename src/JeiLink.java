package gtl.planner;
import mezz.jei.api.*;
import mezz.jei.api.gui.*;
import mezz.jei.api.gui.builder.ITooltipBuilder;
import mezz.jei.api.gui.buttons.*;
import mezz.jei.api.gui.drawable.IDrawable;
import mezz.jei.api.gui.inputs.IJeiUserInput;
import mezz.jei.api.recipe.advanced.IRecipeButtonControllerFactory;
import mezz.jei.api.registration.IAdvancedRegistration;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.client.Minecraft;
import mezz.jei.api.runtime.IJeiRuntime;
import mezz.jei.api.recipe.RecipeIngredientRole;
import mezz.jei.api.constants.VanillaTypes;
import mezz.jei.api.forge.ForgeTypes;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.fluids.FluidStack;
import net.minecraft.world.item.ItemStack;
import java.util.List;

@JeiPlugin
public final class JeiLink implements IModPlugin {
    static IJeiRuntime runtime;
    // Sorted at build time, so JEI can check exact IDs without starting the solver.
    private static class Catalog {
        static final String[] ids=load();
        static String[] load(){
            try{return RuntimeEngine.resource("data/recipe-ids.txt").lines().toArray(String[]::new);}
            catch(java.io.IOException e){
                System.err.println("[GTL Planner] JEI index unavailable: "+e);
                return null; // Let the engine perform its normal check.
            }
        }
    }
    static boolean supported(String id){
        return id!=null && (Catalog.ids==null || java.util.Arrays.binarySearch(Catalog.ids,id)>=0);
    }
    public ResourceLocation getPluginUid(){return ResourceLocation.m_135820_("gtlplanner:board");}
    public void onRuntimeAvailable(IJeiRuntime r){runtime=r;}
    public void onRuntimeUnavailable(){runtime=null;}
    static boolean drawFluid(GuiGraphics g,String id,int x,int y){
        return drawFluid(g,id,x,y,9);
    }
    static boolean drawFluid(GuiGraphics g,String id,int x,int y,int size){
        if(runtime==null)return false;
        ResourceLocation key=ResourceLocation.m_135820_(id);
        if(key==null||!ForgeRegistries.FLUIDS.containsKey(key))return false;
        var pose=g.m_280168_();
        pose.m_85836_();
        try{
            float scale=size<=9?.53f:(size/16.0f);
            pose.m_85837_(size<=9?x+1:x,size<=9?y+1:y,0);pose.m_85841_(scale,scale,1);
            var stack=new FluidStack(ForgeRegistries.FLUIDS.getValue(key),1000);
            runtime.getIngredientManager().getIngredientRenderer(ForgeTypes.FLUID_STACK).render(g,stack);
            return true;
        }catch(RuntimeException e){return false;}
        finally{pose.m_85849_();}
    }
    static boolean lookup(String key,boolean usage){
        if(runtime==null||!key.contains(":"))return false;
        var role=usage?RecipeIngredientRole.INPUT:RecipeIngredientRole.OUTPUT;
        var factory=runtime.getJeiHelpers().getFocusFactory();
        var id=ResourceLocation.m_135820_(key.substring(key.indexOf(':')+1));if(id==null)return false;
        if(key.startsWith("item:")&&ForgeRegistries.ITEMS.containsKey(id)){
            runtime.getRecipesGui().show(List.of(factory.createFocus(role,VanillaTypes.ITEM_STACK,new ItemStack(ForgeRegistries.ITEMS.getValue(id)))));
        }else if(key.startsWith("fluid:")&&ForgeRegistries.FLUIDS.containsKey(id)){
            runtime.getRecipesGui().show(List.of(factory.createFocus(role,ForgeTypes.FLUID_STACK,new FluidStack(ForgeRegistries.FLUIDS.getValue(id),1000))));
        }else return false;
        return true;
    }
    public void registerAdvanced(IAdvancedRegistration reg){
        reg.addRecipeButtonFactory(new IRecipeButtonControllerFactory(){
            public <T> IIconButtonController createButtonController(IRecipeLayoutDrawable<T> layout){
                ResourceLocation id;
                try{id=layout.getRecipeCategory().getRegistryName(layout.getRecipe());}
                catch(RuntimeException ex){id=null;}
                final String rid=id==null?null:id.toString();
                final boolean known=supported(rid);
                return new IIconButtonController(){
                    public void initState(IButtonState state){
                        state.setVisible(rid!=null);
                        state.setActive(known);
                        state.setIcon(new IDrawable(){
                            public int getWidth(){return 10;}
                            public int getHeight(){return 10;}
                            public void draw(GuiGraphics g,int x,int y){
                                if(!known){
                                    g.m_280509_(x+1,y+1,x+9,y+9,0xff666666);
                                    g.m_280509_(x+3,y+4,x+7,y+6,0xffeeeeee);
                                    return;
                                }
                                g.m_280509_(x+1,y+1,x+4,y+5,0xff075751);
                                g.m_280509_(x+3,y+3,x+8,y+7,0xff075751);
                                g.m_280509_(x+5,y+5,x+10,y+10,0xff008275);
                                g.m_280509_(x+6,y+7,x+9,y+8,0xffffffff);
                                g.m_280509_(x+7,y+6,x+8,y+9,0xffffffff);
                            }
                        });
                    }
                    public boolean onPress(IJeiUserInput input){
                        if(!known)return false;
                        if(!input.isSimulate()) Minecraft.m_91087_().execute(()->BoardScreen.open(rid));
                        return true;
                    }
                    public void getTooltips(ITooltipBuilder b){
                        b.add(Component.m_237113_(known?"加入 GTL 产线规划":"规划器离线库未收录此配方，无法加入"));
                        if(rid!=null)b.add(Component.m_237113_(rid));
                    }
                };
            }
        });
    }
}
