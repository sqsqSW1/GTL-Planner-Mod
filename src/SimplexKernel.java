package gtl.planner;

import com.google.gson.stream.JsonReader;
import java.io.*;
import java.lang.reflect.Proxy;

/**
 * Continuous simplex, ported from fastSimplex.ts (YALPS, MIT, see THIRD-PARTY).
 * The bridge receives only sparse numeric entries, never plan data or host handles.
 * Pivots use the same scan order, comparisons and arithmetic as the JS reference.
 */
final class SimplexKernel {
    private final int width, height;
    private final double[] matrix;
    private final int[] columns, basis, nonzero;

    private SimplexKernel(int w, int h) {
        width=w;
        height=h;
        matrix=new double[w*h];
        columns=new int[w];
        basis=new int[h];
        nonzero=new int[w];
        for(int i=1;i<w;i++)columns[i]=i;
    }

    static Object bridge(ClassLoader loader, Class<?> valueType) throws ReflectiveOperationException {
        var api=loader.loadClass("org.graalvm.polyglot.proxy.ProxyExecutable");
        var asString=valueType.getMethod("asString");
        return Proxy.newProxyInstance(loader,new Class<?>[]{api},(proxy,method,args)->{
            return switch(method.getName()){
                case "execute" -> solve((String)asString.invoke(((Object[])args[0])[0]));
                case "toString" -> "GTL simplex";
                case "hashCode" -> System.identityHashCode(proxy);
                case "equals" -> proxy==args[0];
                default -> throw new UnsupportedOperationException(method.getName());
            };
        });
    }

    static String solve(String input) throws IOException {
        try(JsonReader r=new JsonReader(new StringReader(input))){
            r.beginArray();
            int w=r.nextInt(),h=r.nextInt();
            double precision=r.nextDouble();
            int limit=r.nextInt();
            if(w<2||h<2||(long)w*h>16_000_000||precision<=0||limit<1||limit>8192)
                throw new IllegalArgumentException("invalid simplex dimensions or options");
            var t=new SimplexKernel(w,h);
            while(r.hasNext()){
                int index=r.nextInt();
                t.matrix[index]=r.nextDouble();
            }
            r.endArray();
            return t.optimize(precision,limit);
        }
    }

    private void pivot(int row,int col){
        int off=row*width;
        double q=matrix[off+col],inv=1/q;
        int entering=columns[col];
        columns[col]=basis[row];
        basis[row]=entering;
        int count=0;
        for(int c=0;c<width;c++){
            double v=matrix[off+c];
            if(Math.abs(v)>1e-16){
                matrix[off+c]=v/q;
                nonzero[count++]=c;
            }else matrix[off+c]=0;
        }
        matrix[off+col]=inv;
        for(int base=0;base<matrix.length;base+=width){
            if(base==off)continue;
            double factor=matrix[base+col];
            if(Math.abs(factor)>1e-16){
                for(int i=0;i<count;i++){
                    int c=nonzero[i];
                    matrix[base+c]-=factor*matrix[off+c];
                }
                matrix[base+col]=-factor*inv;
            }
        }
    }

    private String optimize(double eps,int max){
        for(int i=0;i<max;i++){
            int row=0,col=0;
            double min=-eps;
            for(int r=1;r<height;r++){
                double rhs=matrix[r*width];
                if(rhs<min){min=rhs;row=r;}
            }
            if(row==0)return phaseTwo(eps,max);
            double best=Double.NEGATIVE_INFINITY;
            for(int c=1;c<width;c++){
                double a=matrix[row*width+c];
                if(a < -eps && -matrix[c]/a>best){
                    best=-matrix[c]/a;
                    col=c;
                }
            }
            if(col==0)return "infeasible";
            pivot(row,col);
        }
        return "cycled";
    }

    private String phaseTwo(double eps,int max){
        for(int i=0;i<max;i++){
            int row=0,col=0;
            double best=eps;
            for(int c=1;c<width;c++){
                if(matrix[c]>best){best=matrix[c];col=c;}
            }
            if(col==0){
                // Return unrounded values. JS handles variable ordering, rounding and signs.
                StringBuilder out=new StringBuilder("[").append(matrix[0]);
                for(int r=1;r<height;r++){
                    if(basis[r]!=0)out.append(',').append(basis[r]).append(',').append(matrix[r*width]);
                }
                return out.append(']').toString();
            }
            double bestRatio=Double.POSITIVE_INFINITY;
            for(int r=1;r<height;r++){
                double a=matrix[r*width+col];
                if(a<=eps)continue;
                double ratio=matrix[r*width]/a;
                if(ratio<bestRatio){
                    row=r;
                    bestRatio=ratio;
                    if(ratio<=eps)break;
                }
            }
            if(row==0)return "unbounded:"+columns[col];
            pivot(row,col);
        }
        return "cycled";
    }
}
