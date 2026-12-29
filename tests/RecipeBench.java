package gtl.planner;

import java.nio.file.Path;
import java.util.*;
import com.google.gson.*;

// Measures the two sides of the bridge, including JSON parsing. Excludes client
// recipe checks, the render loop, and time waiting in the session queue.
public class RecipeBench {
    private static final Gson G = new Gson();
    private static JsonObject call(RuntimeEngine engine, Object... args) throws Exception {
        JsonObject result = JsonParser.parseString(engine.call(G.toJson(args))).getAsJsonObject();
        if (result.has("error")) throw new AssertionError(result.get("error"));
        return result;
    }
    private static double measure(RuntimeEngine engine, String key, boolean paged) throws Exception {
        long start = System.nanoTime();
        JsonArray result = call(engine, paged ? "recipeIndex" : "recipes", key, true, 48).getAsJsonArray("rows");
        if (result.size() < 48) throw new AssertionError(key);
        if (paged) {
            List<String> ids = new ArrayList<>();
            for (int i=0; i<48; i++) ids.add(result.get(i).getAsJsonArray().get(0).getAsString());
            result = call(engine,"recipePage",key,ids).getAsJsonArray("rows");
            if (result.size()!=48) throw new AssertionError(key);
        }
        return (System.nanoTime()-start)/1e6;
    }
    public static void main(String[] args) throws Exception {
        boolean paged = args[0].equals("paged");
        try (RuntimeEngine engine = new RuntimeEngine(Path.of("work/cache"),"","")) {
            call(engine,"view");
            for (String key : List.of("fluid:gtceu:oxygen","fluid:minecraft:water")) {
                for (int i=0; i<2; i++) measure(engine,key,paged);
                double[] ms = new double[9];
                for (int i=0; i<ms.length; i++) ms[i]=measure(engine,key,paged);
                System.out.println(args[0]+" "+key+" ms "+Arrays.toString(ms));
                Arrays.sort(ms);
                System.out.printf(Locale.ROOT,"%s %s median %.2f ms%n",args[0],key,ms[ms.length/2]);
            }
        }
    }
}
