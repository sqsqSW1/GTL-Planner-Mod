package gtl.planner;
import com.google.gson.*;
import net.minecraftforge.fml.loading.FMLPaths;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import java.util.function.Consumer;
import net.minecraft.client.Minecraft;

final class Session {
    static final Gson G=new GsonBuilder().serializeNulls().create();
    static final Path DIR=FMLPaths.GAMEDIR.get().resolve("gtl-planner"),MAIN=DIR.resolve("plans.json"),BAK=DIR.resolve("plans.bak.json");
    static final ExecutorService WORK=Executors.newSingleThreadExecutor(r->{Thread th=new Thread(r,"GTL Planner / Solver");th.setDaemon(false);return th;});
    private static final java.util.Set<String> READ_ONLY=java.util.Set.of("view","search","recipes","machines","hatches","coils","export");
    private static RuntimeEngine engine;
    private static String last;
    private static boolean recover;
    static{
        Runtime.getRuntime().addShutdownHook(new Thread(()->{
            WORK.shutdown();
            try{WORK.awaitTermination(3,TimeUnit.SECONDS);}catch(InterruptedException ignored){}
        },"GTL Planner / SaveFlush"));
    }
    static void flushAsync(){
        WORK.execute(()->{});
    }
    static String read(Path p)throws Exception{return Files.exists(p)?Files.readString(p):"";}
    static void request(Consumer<JsonObject> callback,Object... args){
        String json=G.toJson(args);
        WORK.execute(()->{
            JsonObject result;
            try{
                if(engine==null){
                    last=read(MAIN);
                    engine=new RuntimeEngine(DIR.resolve("jvm-23.0.5"),last,read(BAK));
                    JsonObject init=JsonParser.parseString(engine.call("[\"view\"]")).getAsJsonObject();
                    if(init.has("error"))throw new IllegalStateException(init.get("error").getAsString());
                    recover=init.has("notice");
                    if(recover&&last.length()>0)RuntimeEngine.atomic(DIR.resolve("recovery-"+System.currentTimeMillis()+".json"),last.getBytes(StandardCharsets.UTF_8));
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
        JsonObject v=JsonParser.parseString(engine.call(json)).getAsJsonObject();
        if(v.has("plan")&&!READ_ONLY.contains(op)){
            String next=engine.snapshot();
            if(!next.equals(last)){
                try{
                    if(!recover&&last!=null&&!last.isEmpty())RuntimeEngine.atomic(BAK,last.getBytes(StandardCharsets.UTF_8));
                    RuntimeEngine.atomic(MAIN,next.getBytes(StandardCharsets.UTF_8));last=next;recover=false;
                }catch(Exception e){v.addProperty("notice","存盘失败，请导出备份："+e.getMessage());}
            }
        }
        return v;
    }
    static void post(Consumer<JsonObject> cb,JsonObject v){Minecraft.m_91087_().execute(()->cb.accept(v));}
}
