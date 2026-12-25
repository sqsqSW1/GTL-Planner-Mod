package gtl.planner;
import com.gregtechceu.gtceu.api.machine.*;
import com.gregtechceu.gtceu.api.capability.recipe.*;
import com.gregtechceu.gtceu.api.machine.trait.NotifiableEnergyContainer;
import com.gregtechceu.gtceu.api.machine.trait.RecipeLogic;
import com.gregtechceu.gtceu.api.machine.multiblock.*;
import com.gregtechceu.gtceu.api.registry.GTRegistries;
import com.gregtechceu.gtceu.api.capability.*;
import com.gregtechceu.gtceu.api.misc.EnergyContainerList;
import com.gregtechceu.gtceu.common.block.CoilBlock;
import com.gregtechceu.gtceu.common.machine.multiblock.part.ParallelHatchPartMachine;
import com.gregtechceu.gtceu.api.recipe.*;
import com.gregtechceu.gtceu.api.recipe.logic.*;
import com.gregtechceu.gtceu.utils.GTUtil;
import com.lowdragmc.lowdraglib.utils.TrackedDummyWorld;
import net.minecraft.client.Minecraft;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.core.BlockPos;
import net.minecraftforge.registries.ForgeRegistries;
import java.lang.reflect.Field;
import java.util.*;
import java.nio.file.*;
import com.google.gson.*;

// Isolated, test-only fixture. Real pack controllers, hatches, coil types, recipes and
// mixin-transformed modifiers. A synthetic stocked input and open output model the
// continuous operating limit. All stacks and recipes are copies.
import com.gregtechceu.gtceu.api.pattern.*;
public class MachineProbe {
    static void audit() throws Exception {
        var field=BlockPattern.class.getDeclaredField("blockMatches");
        field.setAccessible(true);
        try(var out=Files.newBufferedWriter(Path.of("patterns.tsv"))){
            for(var el:JsonParser.parseString(RuntimeEngine.resource("data/gtl-catalog.json")).getAsJsonObject().getAsJsonArray("machines")){
                var m=el.getAsJsonObject();
                if(!m.get("multi").getAsBoolean()) continue;
                String id=m.get("id").getAsString();
                try{
                    var def=(MultiblockMachineDefinition)GTRegistries.MACHINES.get(ResourceLocation.m_135820_(id));
                    var grid=(TraceabilityPredicate[][][])field.get(def.getPatternFactory().get());
                    var seen=new IdentityHashMap<com.gregtechceu.gtceu.api.pattern.predicates.SimplePredicate,Integer>();
                    for(var a:grid)for(var b:a)for(var t:b)if(t!=null)
                        for(var list:List.of(t.common,t.limited))for(var p:list) seen.merge(p,1,Integer::sum);
                    out.write(id+"\tMACHINE\n");
                    for(var e:seen.entrySet()){
                        var p=e.getKey();
                        if(p.candidates==null)continue;
                        var ids=new TreeSet<String>();
                        for(var info:p.candidates.get())if(info!=null)ids.add(""+ForgeRegistries.BLOCKS.getKey(info.getBlockState().m_60734_()));
                        out.write(id+"\t"+e.getValue()+"\t"+p.minCount+"\t"+p.maxCount+"\t"+p.maxLayerCount+"\t"+String.join(",",ids)+"\n");
                    }
                }catch(Throwable ex){out.write(id+"\tERROR\t"+ex+"\n");}
            }
        }
    }
    static Field field(Object obj,String name)throws Exception{
        for(Class<?> t=obj.getClass();t!=null;t=t.getSuperclass()){
            for(Field f:t.getDeclaredFields())if(f.getName().equals(name)||f.getName().endsWith("$"+name)){
                f.setAccessible(true);return f;
            }
        }
        throw new NoSuchFieldException(obj.getClass()+" "+name);
    }
    static ResourceLocation id(String s){return ResourceLocation.m_135820_(s.contains(":")?s:"gtceu:"+s);}
    static MetaMachine make(String name,TrackedDummyWorld world){
        var def=Objects.requireNonNull(GTRegistries.MACHINES.get(id(name)),name);
        var be=def.getBlockEntityType().m_155264_(BlockPos.f_121853_,def.defaultBlockState());
        be.m_142339_(world);
        return ((IMachineBlockEntity)be).getMetaMachine();
    }
    static final String[] T={"ulv","lv","mv","hv","ev","iv","luv","zpm","uv","uhv","uev","uiv","uxv","opv","max"};
    static final String[] C={"cupronickel","kanthal","nichrome","rtm_alloy","hssg","naquadah","trinium","tritanium","abyssalalloy","titansteel","adamantine","naquadriatictaranium","starmetal","infinity","hypogen","eternity","uruium"};
    static final String[] R={"electrolyzer/purified_xenoxene","mixer/enriched_xenoxene","pyrolyse_oven/rawradox1","distillation_tower/rawradox","cracker/crackedradox","distillation_tower/radox_gas","gtladditions:qft/radox_easy","qft/radox_gas","qft/radox","electric_blast_furnace/leach_residue","large_chemical_reactor/chloroform","extractor/extract_glass_lens",
        "large_chemical_reactor/chloroform",
        "large_chemical_reactor/hydrofluoric_acid_from_elements",
        "large_chemical_reactor/tetrafluoroethylene_from_chloroform",
        "electrolyzer/decomposition_electrolyzing_hydrochloric_acid",
        "mixer/aqua_regia",
        "centrifuge/pgs_separation",
        "large_chemical_reactor/raw_platinum_separation",
        "electrolyzer/decomposition_electrolyzing_calcium_chloride"};
    static final String[] M={"large_electrolyzer","large_mixer","large_pyrolyse_oven","large_distillery","large_cracker","large_distillery","qft","qft","qft","electric_blast_furnace","large_chemical_reactor","large_extractor",
        "large_chemical_reactor",
        "large_chemical_reactor",
        "large_chemical_reactor",
        "large_electrolyzer",
        "large_mixer",
        "large_centrifuge",
        "large_chemical_reactor",
        "large_electrolyzer"};
    static Minecraft client;
    static final List<Map<String,Object>> rows=new ArrayList<>();
    static Object stock(RecipeCapability<?> cap,List<?> contents){
        return java.lang.reflect.Proxy.newProxyInstance(IRecipeHandler.class.getClassLoader(),
                new Class<?>[]{IRecipeHandler.class},(p,method,a)->switch(method.getName()){
                    case "getCapability" -> cap;
                    case "getContents" -> contents;
                    case "hashCode" -> System.identityHashCode(p);
                    case "equals" -> p==a[0];
                    default -> throw new UnsupportedOperationException(method.getName());
                });
    }
    static int fluidStock=1000000000;
    static void supply(WorkableElectricMultiblockMachine m,GTRecipe r) throws Exception {
        var items=RecipeHelper.getInputItems(r).stream().map(x->x.m_41777_()).toList();
        for(var x:items)x.m_41764_(100000000);
        var fluids=RecipeHelper.getInputFluids(r).stream().map(x->x.copy()).toList();
        for(var x:fluids)x.setAmount(fluidStock);
        var field=field(m,"sharedInputRecipeHandlePart");
        field.set(m,field.getType().getConstructor(Iterable.class).newInstance(
            List.of(stock(ItemRecipeCapability.CAP,items),stock(FluidRecipeCapability.CAP,fluids))));
        field(m,"itemOutPutAlwaysMatch").setBoolean(m,true);
        field(m,"fluidOutPutAlwaysMatch").setBoolean(m,true);
    }
    static void tick(WorkableElectricMultiblockMachine m,GTRecipe r,GTRecipe orig,List<IEnergyContainer> inputs,Map<String,Object> row)throws Exception{
        var energies=inputs.stream().map(x->(NotifiableEnergyContainer)x).toList();
        m.getCapabilitiesProxy().put(IO.IN,EURecipeCapability.CAP,new ArrayList<>(energies));
        var logic=m.getRecipeLogic();
        field(logic,"lastOriginRecipe").set(logic,orig);
        field(logic,"lastRecipe").set(logic,r);
        field(logic,"duration").setInt(logic,r.duration);
        field(logic,"status").set(logic,RecipeLogic.Status.WORKING);
        long drained=0;
        for(int i=0;i<r.duration;i++){
            for(var energy:energies)energy.setEnergyStored(energy.getEnergyCapacity());
            long before=energies.stream().mapToLong(x->x.getEnergyStored()).sum();
            logic.handleRecipeWorking();
            drained+=before-energies.stream().mapToLong(x->x.getEnergyStored()).sum();
            if(logic.getProgress()!=i+1)break;
        }
        row.put("progress",logic.getProgress());
        row.put("drained",drained);
    }
    static void check(int k,String machine,int tier,int amps,int count,int limit,int coil){
        check(k,machine,tier,amps,count,limit,coil,false);
    }
    static void check(int k,String machine,int tier,int amps,int count,int limit,int coil,boolean extra){
        try{
            var world=new TrackedDummyWorld();
            var m=(WorkableElectricMultiblockMachine)make(machine,world);
            var orig=(GTRecipe)client.f_91073_.m_7465_().m_44043_(id(R[k])).orElseThrow();
            String hatch=T[tier]+(amps>=256?"_"+amps+"a_laser_target_hatch":"_energy_input_hatch"+(amps==2?"":"_"+amps+"a"));
            List<IEnergyContainer> inputs=new ArrayList<>();
            for(int i=0;i<count;i++){
                var h=make(hatch,world);
                inputs.add((IEnergyContainer)field(h,amps>=256?"buffer":"energyContainer").get(h));
            }
            if(extra){
                var h=make(T[tier]+"_energy_input_hatch",world);
                inputs.add((IEnergyContainer)field(h,"energyContainer").get(h));
            }
            var list=new EnergyContainerList(inputs);
            field(m,"energyContainer").set(m,list);
            field(m,"tier").setInt(m,GTUtil.getFloorTierByVoltage(m.getMaxVoltage()));
            field(m,"isFormed").setBoolean(m,true);
            int cap=1;
            if(limit>1){
                int pt=5;
                while((1<<(2*(pt-2)))<limit)pt++;
                var par=(ParallelHatchPartMachine)make(T[pt]+"_parallel_hatch",world);
                cap=par.getCurrentParallel();
                field(par,"currentParallel").setInt(par,limit);
                field(m,"parallelHatch").set(m,par);
            }
            int coilTier=-1,heat=0;
            if(m instanceof CoilWorkableElectricMultiblockMachine c){
                var block=(CoilBlock)ForgeRegistries.BLOCKS.getValue(id((coil>=8?"kubejs:":"gtceu:")+C[coil]+"_coil_block"));
                field(c,"coilType").set(c,block.coilType);
                coilTier=c.getCoilTier();heat=c.getCoilType().getCoilTemperature();
            }
            var r=orig.copy();
            supply(m,r);
            var result=m.fullModifyRecipe(r,new OCParams(),new OCResult());
            var row=new LinkedHashMap<String,Object>();
            if(fluidStock!=1000000000)row.put("fluidStock",fluidStock);
            if(extra)row.put("extraAmps",2);
            row.put("recipe",orig.id.toString());row.put("machine","gtceu:"+machine);
            row.put("tier",tier);row.put("amps",amps);row.put("count",count);row.put("limit",limit);
            row.put("coil",coil);row.put("coilTier",coilTier);row.put("heat",heat);row.put("hatchMax",cap);
            row.put("machineTier",m.getTier());row.put("budget",m.getOverclockVoltage());
            row.put("baseEU",RecipeHelper.getInputEUt(orig));row.put("baseTicks",orig.duration);
            row.put("parallel",result==null?0:result.parallels);row.put("ticks",result==null?0:result.duration);
            row.put("eu",result==null?0:RecipeHelper.getInputEUt(result));
            row.put("itemIn",RecipeHelper.getInputItems(orig).stream().map(x->ForgeRegistries.ITEMS.getKey(x.m_41720_())+"="+x.m_41613_()).toList());
            row.put("fluidIn",RecipeHelper.getInputFluids(orig).stream().map(x->ForgeRegistries.FLUIDS.getKey(x.getFluid())+"="+x.getAmount()).toList());
            row.put("fluidOut",RecipeHelper.getOutputFluids(orig).stream().map(x->ForgeRegistries.FLUIDS.getKey(x.getFluid())+"="+x.getAmount()).toList());
            row.put("outputChance",orig.getOutputContents(FluidRecipeCapability.CAP).stream().map(x->x.chance).toList());
            row.put("conditions",orig.conditions.toString());
            rows.add(row);
            if(result!=null){
                row.put("batchIn",RecipeHelper.getInputFluids(result).stream().map(x->x.getAmount()).toList());
                row.put("batchOut",RecipeHelper.getOutputFluids(result).stream().map(x->x.getAmount()).toList());
                row.put("itemChance",orig.getInputContents(ItemRecipeCapability.CAP).stream().map(x->x.chance).toList());
                tick(m,result,orig,inputs,row);
            }
        }catch(Throwable ex){
            System.out.println("[PHYS] fail "+machine+" "+k+" "+ex);
            if(rows.size()<2||k==6)ex.printStackTrace();
        }
    }
    static void check(int k,int tier,int amps,int limit,int coil){check(k,M[k],tier,amps,1,limit,coil);}
    static void run(Minecraft mc){
        client=mc;rows.clear();
        check(0,8,4,16,0);check(1,9,4,16,0);
        check(2,"pyrolyse_oven",10,4,1,1,0);
        check(3,"distillation_tower",9,4,1,1,0);
        check(4,"cracker",9,16,1,1,0);
        check(5,"distillation_tower",9,16,1,1,0);
        check(6,14,256,16,0);
        for(int k=0;k<6;k++)check(k,12,16,k==0?65536:k==2?1024:16384,13);
        check(6,14,16384,18,0); check(7,14,4,1,0);check(8,14,256,64,0);
        check(4,"cracker",7,4,2,1,4);check(4,"cracker",7,4,1,1,4);
        check(10,5,4,1,0);check(10,12,16,1,0);
        for(int c=0;c<C.length;c++){
            check(9,5,4,1,c);check(2,12,16,1024,c);check(4,12,16,16384,c);
        }
        check(7,14,2,1,0);check(8,14,16,64,0);
        check(0,12,16,8192,0);check(1,12,16,1024,0);check(5,12,16,4096,0);
        check(2,"large_pyrolyse_oven",12,16,2,1024,13);
        check(3,"large_distillery",12,16,2,16384,0);
        check(4,"large_cracker",12,16,2,16384,13);
        check(0,12,2,8192,0);check(1,12,2,1024,0);check(5,12,4,4096,0);
        check(11,5,4,16,0);
        check(6,"qft",14,16384,1,18,0,true);
        check(6,"qft",14,4096,1,18,0,true);
        // PTFE and platinum, using the actual EV preset settings.
        check(12,4,4,1,0);
        check(13,4,4,1,0);
        check(14,4,4,1,0);
        check(15,4,4,16,0);
        check(16,4,4,16,0);
        check(17,4,4,16,0);
        check(18,4,4,1,0);
        check(19,4,4,16,0);
        // Repeat the same controllers with restricted fluid inventories.
        fluidStock=12000;check(12,4,4,1,0);
        fluidStock=216000;check(6,"qft",14,16384,1,18,0,true);
        fluidStock=3400000;check(1,12,2,1024,0);
        fluidStock=1000000000;
        var cooking=new TreeMap<String,Object>();
        for(var recipe:mc.f_91073_.m_7465_().m_44051_()){
            if(recipe instanceof net.minecraft.world.item.crafting.AbstractCookingRecipe r){
                var out=r.m_8043_(mc.f_91073_.m_9598_());
                var in=Arrays.stream(r.m_7527_().get(0).m_43908_()).map(x->ForgeRegistries.ITEMS.getKey(x.m_41720_()).toString()).distinct().sorted().toList();
                cooking.put(r.m_6423_().toString(),List.of(ForgeRegistries.RECIPE_TYPES.getKey(r.m_6671_()).toString(),r.m_43753_(),in,ForgeRegistries.ITEMS.getKey(out.m_41720_()).toString(),out.m_41613_()));
            }
        }
        try{Files.writeString(Path.of("cooking.json"),new Gson().toJson(cooking));}catch(Exception e){throw new RuntimeException(e);}
        try{Files.writeString(Path.of("machine-probe.json"),new Gson().toJson(rows));}
        catch(Exception ex){ex.printStackTrace();}
        System.out.println("[PHYS] rows "+rows.size());
    }
}
