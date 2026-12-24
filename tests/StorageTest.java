package gtl.planner;

import java.io.*;
import java.nio.file.*;
import java.util.*;

public class StorageTest {
    static void check(boolean condition){
        if(!condition)throw new AssertionError();
    }
    public static void main(String[] args) throws Exception {
        Path dir=Files.createTempDirectory(Path.of("work"),"storage-");
        Path main=dir.resolve("plans.json"),bak=dir.resolve("plans.bak.json");
        PlanFiles plans=new PlanFiles(dir);
        check(!plans.saved());
        plans.save("first");
        check(plans.saved()&&Files.readString(main).equals("first"));
        plans.save("second");
        check(Files.readString(bak).equals("first"));
        plans.save("second");
        check(Files.readString(bak).equals("first"));
        Files.move(main,dir.resolve("old"));
        Files.createDirectory(main);
        try{plans.save("third");throw new AssertionError("write should fail");}catch(IOException expected){}
        check(!plans.saved()&&plans.current().equals("second")&&Files.readString(bak).equals("second"));
        Files.delete(main);
        plans.save("third");
        check(plans.saved()&&new PlanFiles(dir).current().equals("third"));
        Files.writeString(main,"{");
        PlanFiles restore=new PlanFiles(dir);
        restore.recovered();
        check(!restore.saved());
        restore.save(restore.previous());
        check(restore.saved()&&Files.readString(main).equals("second")&&Files.readString(bak).equals("second"));
        try(var files=Files.list(dir)){
            var copy=files.filter(f->f.getFileName().toString().startsWith("recovery-")).toList();
            check(copy.size()==1&&Files.readString(copy.get(0)).equals("{"));
        }
        System.out.println("STORAGE PASS empty / rotate / idempotent / failed move / retry / recovery");
    }
}
