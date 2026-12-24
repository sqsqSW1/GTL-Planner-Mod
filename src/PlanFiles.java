package gtl.planner;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;

/** Owned by the single solver thread. Only advance the last saved value after a successful move. */
final class PlanFiles {
    private final Path dir, main, backup;
    private String last;
    private boolean recovery, failed, archived;

    PlanFiles(Path dir) throws IOException {
        this.dir=dir;
        main=dir.resolve("plans.json");
        backup=dir.resolve("plans.bak.json");
        last=read(main);
    }

    private static String read(Path path) throws IOException {
        return Files.notExists(path) ? "" : Files.readString(path);
    }

    String current(){return last;}
    String previous() throws IOException {return read(backup);}
    boolean saved(){return !failed && !recovery && !last.isEmpty();}
    void recovered(){recovery=true;}

    void save(String next) throws IOException {
        if(next.isEmpty())throw new IllegalArgumentException("空快照");
        if(next.equals(last) && !recovery && !failed)return;
        failed=true;
        if(!last.isEmpty()){
            byte[] prior=last.getBytes(StandardCharsets.UTF_8);
            if(recovery){
                // Do not rotate a malformed main file over the good backup, even on retry.
                if(!archived){
                    RuntimeEngine.atomic(dir.resolve("recovery-"+java.util.UUID.randomUUID()+".json"),prior);
                    archived=true;
                }
            }else if(!next.equals(last)){
                RuntimeEngine.atomic(backup,prior);
            }
        }
        RuntimeEngine.atomic(main,next.getBytes(StandardCharsets.UTF_8));
        last=next;
        failed=recovery=false;
    }
}
