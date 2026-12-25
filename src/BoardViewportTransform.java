// Adapted from GTCB 2.4.4, Copyright (c) 2026 Amvermain, MIT. See notices/GTCB-MIT.txt
package gtl.planner;
/**
 * Viewport transformation engine decoupling the Calculator Board coordinate space
 * from Minecraft's global GUI scale.
 */
public class BoardViewportTransform {

    // Work in GUI coordinates, not OS window pixels. Minecraft rounds GUI
    // dimensions up, so use the actual Screen size for both drawing and input.
    private final double scaleRatio;
    private final int virtualWidth,virtualHeight;
    final int quarters, maxQuarters;
    static final int MIN_W=640, MIN_H=360;

    static BoardViewportTransform fit(int width,int height,int gui,int requested){
        return new BoardViewportTransform(width,height,Math.max(1,gui),requested);
    }

    private BoardViewportTransform(int width,int height,int gui,int requested) {
        double limit=Math.min(width/(double)MIN_W,height/(double)MIN_H);
        maxQuarters=Math.max(1,(int)Math.floor(4*gui*limit));
        int auto=Math.min(4*gui,maxQuarters);
        // Prefer whole pixel scales on large displays for crisp pixel fonts.
        if(auto>=8)auto-=auto%4;
        quarters=requested==0?auto:Math.min(maxQuarters,Math.max(4,requested));
        scaleRatio=Math.min(limit,quarters/(4.0*gui));
        virtualWidth=(int)Math.floor(width/scaleRatio+1e-7);
        virtualHeight=(int)Math.floor(height/scaleRatio+1e-7);
    }

    public boolean isScaled() {
        return Math.abs(scaleRatio - 1.0) > 1e-4;
    }

    public double getScaleRatio() {
        return scaleRatio;
    }

    public int getVirtualWidth() {
        return virtualWidth;
    }

    public int getVirtualHeight() {
        return virtualHeight;
    }

    public double toVirtualX(double rawX) {
        return rawX / scaleRatio;
    }

    public double toVirtualY(double rawY) {
        return rawY / scaleRatio;
    }

    public float getRenderScale() {
        return (float) scaleRatio;
    }

    public double toGameX(double virtualX) {
        return toRawX(virtualX);
    }

    public double toGameY(double virtualY) {
        return toRawY(virtualY);
    }

    public double toRawX(double virtualX) {
        return virtualX * scaleRatio;
    }

    public double toRawY(double virtualY) {
        return virtualY * scaleRatio;
    }

}
