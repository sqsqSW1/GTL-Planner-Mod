package gtl.planner;
import java.nio.file.*;
import com.google.gson.*;
public class EngineTest{
 static void req(boolean ok,String msg){if(!ok)throw new AssertionError(msg);}
 static final Gson G=new Gson();
 static RuntimeEngine e;
 static JsonObject cmd(Object... args)throws Exception{
   JsonObject v=JsonParser.parseString(e.call(G.toJson(args))).getAsJsonObject();
   req(!v.has("error"),v.has("error")?v.get("error").toString():"");
   return v;
 }
 static void record(String id,JsonObject v)throws Exception{
   JsonObject s=v.getAsJsonObject("solve");
   System.out.println(id+" "+s.get("status")+" machines="+s.get("totalMachineCount")+" EU="+s.get("totalEUtConsumed")+" warnings="+s.getAsJsonArray("warnings").size());
   Files.writeString(Path.of("work/"+id+".json"),s.toString());
 }
 public static void main(String[]args)throws Exception{
   try(RuntimeEngine engine=new RuntimeEngine(Path.of("work/cache"),"","")){
    e=engine;
    record("ptfe",cmd("view"));
    for(String id:new String[]{"platinum","radox","radoxClassic","radoxQft"})record(id,cmd("loadPresetPlan",id));
    JsonObject radoxCap=cmd("loadPresetPlan","radox");
    cmd("setSolveMode","capacity",true);
    String pyroId=radoxCap.getAsJsonObject("plan").getAsJsonArray("nodes").get(2).getAsJsonObject().get("id").getAsString();
    record("radox_cap",cmd("updateMachineConfig",pyroId,java.util.Map.of("builtCount",3)));
    JsonObject full=cmd("import",RuntimeEngine.resource("data/platinum_line_full.json"));
    record("full",full);
    record("full_cap",cmd("setSolveMode","capacity",true));
    // 0.4.0 expansion parity verification (JVM vs Node)
    cmd("loadPresetPlan","radox");
    cmd("setTargetRate","fluid","gtceu:radox",1000,"output");
    cmd("openExpansionPreview");
    cmd("fillPreviewBuiltCounts","from_current_balance");
    JsonObject radoxExp=cmd("setPreviewTarget","fluid","gtceu:radox",1440);
    Files.writeString(Path.of("work/radox_exp.json"),radoxExp.getAsJsonObject("expansion").toString());
    cmd("closeExpansionPreview");
    req(full.getAsJsonObject("solve").getAsJsonObject("nodes").size()==65,"full");
    req(cmd("search","H2SO4").getAsJsonArray("rows").size()>0,"search");
    cmd("createPlan","JEI");
    String rid=full.getAsJsonObject("plan").getAsJsonArray("nodes").get(0).getAsJsonObject().getAsJsonObject("data").get("recipeId").getAsString();
    JsonObject added=cmd("add",rid);
    String node=added.getAsJsonObject("plan").getAsJsonArray("nodes").get(0).getAsJsonObject().get("id").getAsString();
    cmd("updateMachineConfig",node,java.util.Map.of("pinnedCount",2));
    cmd("undo");cmd("redo");cmd("autoArrange");cmd("autoWireAll");
    String json=cmd("export").get("text").getAsString();
    cmd("import",json);
    req(e.call("[\"import\",\"{}\"]").contains("error"),"bad import");
    Files.writeString(Path.of("work/test-save.json"),e.snapshot());
    System.out.println("ENGINE PASS");
   }
 }
}
