package gtl.planner;

import java.io.*;
import java.net.*;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.lang.reflect.*;
import java.security.MessageDigest;
import static java.nio.file.StandardCopyOption.*;

public final class RuntimeEngine implements AutoCloseable {
    private URLClassLoader loader;
    private Object context,call,snapshot;
    private Method run,string;
    public static byte[] bytes(String path) throws IOException {
        try (InputStream in=RuntimeEngine.class.getResourceAsStream("/"+path)){
            if(in==null)throw new FileNotFoundException(path);
            return in.readAllBytes();
        }
    }
    public static String resource(String path) throws IOException {return new String(bytes(path),StandardCharsets.UTF_8);}
    public static void atomic(Path file,byte[] data) throws IOException {
        Files.createDirectories(file.getParent());
        Path t=Files.createTempFile(file.getParent(),"gtlp",".tmp");
        try{
            Files.write(t,data);
            try{Files.move(t,file,REPLACE_EXISTING,ATOMIC_MOVE);}
            catch(AtomicMoveNotSupportedException e){Files.move(t,file,REPLACE_EXISTING);}
        }finally{Files.deleteIfExists(t);}
    }
    public RuntimeEngine(Path folder,String current,String backup) throws Exception {
        long start=System.nanoTime();
        List<URL> urls=new ArrayList<>();
        // Load a private, fixed set of JVM libraries. Never resolve from the save/import directory.
        for(String line:resource("engine.index").lines().toList()){
            String[] f=line.split(" ");
            Path path=folder.resolve(f[0]);
            MessageDigest digest=MessageDigest.getInstance("SHA-256");
            if(!Files.isRegularFile(path)||!HexFormat.of().formatHex(digest.digest(Files.readAllBytes(path))).equals(f[1])){
                byte[] data=bytes("runtime/"+f[0]+".bin");
                if(!HexFormat.of().formatHex(digest.digest(data)).equals(f[1]))throw new IOException("运行库校验失败 "+f[0]);
                atomic(path,data);
            }
            urls.add(path.toUri().toURL());
        }
        loader=new URLClassLoader(urls.toArray(URL[]::new),ClassLoader.getPlatformClassLoader());
        ClassLoader old=Thread.currentThread().getContextClassLoader();
        try{
            Thread.currentThread().setContextClassLoader(loader);
            Class<?> c=loader.loadClass("org.graalvm.polyglot.Context"),v=loader.loadClass("org.graalvm.polyglot.Value");
            Object b=c.getMethod("newBuilder",String[].class).invoke(null,(Object)new String[]{"js"});
            b.getClass().getMethod("option",String.class,String.class).invoke(b,"engine.WarnInterpreterOnly","false");
            context=b.getClass().getMethod("build").invoke(b);
            Method eval=c.getMethod("eval",String.class,CharSequence.class);
            eval.invoke(context,"js",resource("planner.js"));
            run=v.getMethod("execute",Object[].class);
            string=v.getMethod("asString");
            call=eval.invoke(context,"js","GTL.call");
            snapshot=eval.invoke(context,"js","GTL.snapshot");
            Object kernel=null;
            if(!Boolean.getBoolean("gtlp.jsOnly")){
                try{kernel=SimplexKernel.bridge(loader,v);}
                catch(ReflectiveOperationException|RuntimeException|LinkageError ex){
                    System.err.println("[GTL Planner] simplex unavailable, using JS: "+ex);
                }
            }
            invoke(eval.invoke(context,"js","GTL.init"),resource("data/gtl-catalog.json"),resource("data/gtl-recipes.json"),current,backup,
                    kernel);
            System.out.println("[GTL Planner] JVM engine ready in "+(System.nanoTime()-start)/1000000+" ms");
        }finally{Thread.currentThread().setContextClassLoader(old);}
    }
    private Object invoke(Object fn,Object... args) throws Exception{
        try{return run.invoke(fn,(Object)args);}catch(InvocationTargetException e){throw new Exception(e.getCause());}
    }
    public String call(String json)throws Exception{return (String)string.invoke(invoke(call,json));}
    public String snapshot()throws Exception{return (String)string.invoke(invoke(snapshot));}
    public void close()throws Exception{if(context!=null)((AutoCloseable)context).close();loader.close();}
}
