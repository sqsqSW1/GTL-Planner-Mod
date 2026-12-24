package gtl.planner;
import java.io.*;
public class KernelTest {
    public static void main(String[] args) throws Exception {
        var reader=new BufferedReader(new InputStreamReader(System.in));
        for(String s;(s=reader.readLine())!=null;)System.out.println(SimplexKernel.solve(s));
    }
}
