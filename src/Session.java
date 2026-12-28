package gtl.planner;
import com.google.gson.*;
import net.minecraftforge.fml.loading.FMLPaths;
import java.nio.file.*;
import java.util.concurrent.*;
import java.util.function.Consumer;
import net.minecraft.client.Minecraft;

final class Session {
    static final Gson G=new GsonBuilder().serializeNulls().create();
    static final Path DIR=FMLPaths.GAMEDIR.get().resolve("gtl-planner");
    static final ExecutorService WORK=Executors.newSingleThreadExecutor(r->{Thread th=new Thread(r,"GTL Planner / Solver");th.setDaemon(false);return th;});
    private static final java.util.Set<String> READ_ONLY=java.util.Set.of(
        "startLine","stepLine","optimizeMachine","view","search","recipeIndex","recipePage","recipeDetail","recipeAlts","recipes","machines","hatches","coils","export",
        "openExpansionPreview","closeExpansionPreview","setPreviewTarget","setPreviewBuiltCount",
        "fillPreviewBuiltCounts","selectExpansionCandidate","setExpansionFilter","setExpansionFocusNode","setExpansionOperatingView"
    );
    private static RuntimeEngine engine;
    private static WorldRecipes applied;
    private static final java.util.Set<String> CATALOG=java.util.Set.of(
        "startLine","applyLine","optimizeMachine","applyOptimization","view","add","search","recipeIndex","recipes","recipePage","recipeDetail","recipeAlts"
    );
    private static PlanFiles files;
    static{
        Runtime.getRuntime().addShutdownHook(new Thread(()->{
            WORK.shutdown();
            try{WORK.awaitTermination(3,TimeUnit.SECONDS);}catch(InterruptedException ignored){}
        },"GTL Planner / SaveFlush"));
    }
    static void flushAsync(){
        WORK.execute(()->{});
    }
    static void request(Consumer<JsonObject> callback,Object... args){
        query(()->true,callback,args);
    }
    static void query(java.util.function.BooleanSupplier current,Consumer<JsonObject> callback,Object... args){
        WorldRecipes world=CATALOG.contains(args[0])?WorldRecipes.capture():null;
        String json=G.toJson(args);
        WORK.execute(()->{
            // Abandoned read-only requests still finish their UI pending counter.
            if(!current.getAsBoolean()){post(callback,new JsonObject());return;}
            JsonObject result;
            try{
                if(engine==null){
                    files=new PlanFiles(DIR);
                    engine=new RuntimeEngine(DIR.resolve("jvm-23.0.5"),files.current(),files.previous());
                    JsonObject init=JsonParser.parseString(engine.call("[\"view\"]")).getAsJsonObject();
                    if(init.has("error"))throw new IllegalStateException(init.get("error").getAsString());
                    if(init.has("notice"))files.recovered();
                }
                if(world!=null && world!=applied){
                    var missing=world.missing();
                    JsonObject ack=JsonParser.parseString(engine.call(G.toJson(new Object[]{"worldRecipes",missing,world.tags()}))).getAsJsonObject();
                    if(ack.has("error") || !ack.has("missing") || ack.get("missing").getAsInt()!=missing.size())
                        throw new IllegalStateException("规划器配方索引与数据不一致");
                    applied=world;
                }
                if("example".equals(args[0]))jsonImport(callback);
                else{
                    if("file".equals(args[0])){
                        var p=(Path)Path.of(args[1].toString());
                        if(Files.size(p)>8000000)throw new IllegalArgumentException("文件超过 8 MB");
                        result=run("import",G.toJson(new Object[]{"import",Files.readString(p)}));
                    }else result=run(args[0].toString(),json);
                    post(callback,result);
                }
            }catch(Throwable e){
                e.printStackTrace();
                Throwable cause=e;while(cause.getCause()!=null)cause=cause.getCause();
                result=new JsonObject();result.addProperty("error",cause.toString());post(callback,result);
            }
        });
    }
    private static void jsonImport(Consumer<JsonObject> cb)throws Exception{
        post(cb,run("import",G.toJson(new Object[]{"import",RuntimeEngine.resource("data/platinum_line_full.json")})));
    }
    private static JsonObject run(String op,String json)throws Exception{
        boolean retry="save".equals(op);
        JsonObject v=JsonParser.parseString(engine.call(retry?"[\"view\"]":json)).getAsJsonObject();
        if(v.has("plan")){
            boolean draftReuse="setExpansionConfirmReuse".equals(op) && v.has("expansion")
                    && v.get("expansion").isJsonObject() && v.getAsJsonObject("expansion").get("isPreview").getAsBoolean();
            if(!READ_ONLY.contains(op) && !draftReuse){
                try{
                    files.save(engine.snapshot());
                    if(retry)v.addProperty("notice","方案已保存");
                }catch(Exception e){v.addProperty("notice","存盘失败，请按 Ctrl + S 重试或导出备份："+e.getMessage());}
            }
            v.addProperty("diskSaved",files.saved());
        }
        return v;
    }
    static void post(Consumer<JsonObject> cb,JsonObject v){Minecraft.m_91087_().execute(()->cb.accept(v));}
}
