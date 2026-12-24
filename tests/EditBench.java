package gtl.planner;
import java.nio.file.*;
import java.util.*;
import com.google.gson.*;

public class EditBench {
    public static void main(String[] args) throws Exception {
        Path out=Path.of(args[0]);
        Files.createDirectories(out);
        try(RuntimeEngine e=new RuntimeEngine(Path.of("work/cache"),"","")){
            String full=RuntimeEngine.resource("data/platinum_line_full.json");
            String result=e.call(new Gson().toJson(new String[]{"import", full}));
            JsonObject init=JsonParser.parseString(result).getAsJsonObject();
            if(init.has("error")||init.getAsJsonObject("solve").get("totalMachineCount").getAsInt()!=95)
                throw new AssertionError("unexpected baseline");
            int warmup=3;
            double[] ms=new double[11];
            for(int i=-warmup;i<ms.length;i++){
                double rate=(i&1)==0?18.0:19.2;
                String cmd="[\"setTargetRate\",\"item\",\"gtceu:platinum_dust\","+rate+",\"output\"]";
                long t=System.nanoTime();
                result=e.call(cmd);
                double elapsed=(System.nanoTime()-t)/1e6;
                JsonObject view=JsonParser.parseString(result).getAsJsonObject();
                JsonObject solve=view.getAsJsonObject("solve");
                if(view.has("error")||!solve.has("status"))throw new AssertionError("edit failed");
                System.out.printf(Locale.ROOT,"edit %d %.1f/s %.3f ms %s %s%n",i,rate,elapsed,solve.get("status"),solve.get("totalMachineCount"));
                if(i>=0){
                    ms[i]=elapsed;
                    Files.writeString(out.resolve("edit"+i+".json"),solve.toString());
                }
            }
            Arrays.sort(ms);
            System.out.printf(Locale.ROOT,"median %.3f ms%n",ms[ms.length/2]);
        }
    }
}
