package gtl.planner;

import java.nio.file.Path;
import java.util.*;
import com.google.gson.*;

// Same bridge as Session, including Gson parsing but excluding disk, rendering and queue time.
public class ExpansionBench {
    static final Gson G = new Gson();
    static JsonObject call(RuntimeEngine engine, Object... args) throws Exception {
        JsonObject result = JsonParser.parseString(engine.call(G.toJson(args))).getAsJsonObject();
        if (result.has("error")) throw new AssertionError(result.get("error"));
        return result;
    }
    public static void main(String[] args) throws Exception {
        try (RuntimeEngine engine = new RuntimeEngine(Path.of("work/cache"),"","")) {
            call(engine,"view");
            call(engine,"loadPresetPlan","radox");
            call(engine,"setTargetRate","fluid","gtceu:radox",1000,"output");
            String before=engine.snapshot();
            call(engine,"openExpansionPreview");
            call(engine,"fillPreviewBuiltCounts","from_current_balance");
            call(engine,"setPreviewTarget","fluid","gtceu:radox",1440);
            String[] views={"current_cap","post_cap","target"};
            String[] filters={"fewer_machines","low_power","balanced"};
            // Equal number of target solves before sampling for both versions:
            // in the mixed run old UI-only calls also warm the LP interpreter.
            boolean steady=Boolean.getBoolean("gtlp.steady");
            boolean targetsOnly=Boolean.getBoolean("gtlp.targetsOnly");
            int warmup=steady?15:3;
            int samplesPerOp=steady?21:9;
            double[][] timings=new double[3][samplesPerOp];
            for(int i=0;i<warmup+samplesPerOp;i++) {
                Object[][] ops={{"setPreviewTarget","fluid","gtceu:radox",i%2==0?1430:1440},
                                {"setExpansionOperatingView",views[i%3]},
                                {"setExpansionFilter",filters[i%3]}};
                for(int j=0;j<(targetsOnly?1:ops.length);j++) {
                    long start=System.nanoTime();
                    JsonObject exp=call(engine,ops[j]).getAsJsonObject("expansion");
                    if(i>=warmup)timings[j][i-warmup]=(System.nanoTime()-start)/1e6;
                    if(exp.get("totalAdded").getAsInt()!=2 || !exp.get("allPostTargetsMet").getAsBoolean()
                        || !exp.get("operatingView").getAsString().equals(views[targetsOnly?2:(j==0?i+2:i)%3])
                        || !exp.get("candidateFilter").getAsString().equals(filters[targetsOnly?2:(j<2?i+2:i)%3])
                        || exp.getAsJsonObject("incrementalBom").get("orderTotalPieces").getAsInt()!=82)
                        throw new AssertionError(Arrays.toString(ops[j]));
                }
            }
            if(!before.equals(engine.snapshot())) throw new AssertionError("preview changed snapshot");
            int index=0;
            for(String name:List.of("target","operatingView","filter")) {
                if(targetsOnly && index>0)break;
                double[] samples=timings[index++];
                System.out.println(name+" ms "+Arrays.toString(samples));
                Arrays.sort(samples);
                System.out.printf(Locale.ROOT,"%s median %.2f ms%n",name,samples[samples.length/2]);
            }
        }
    }
}
