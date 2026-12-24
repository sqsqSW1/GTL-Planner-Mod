// Adapted from GTCB 2.4.4, Copyright (c) 2026 Amvermain, MIT. See notices/GTCB-MIT.txt
package gtl.planner;

final class ConnectionRenderer {
    private static final float[] SCRATCH_CP = new float[4];

    public static void computeControlPoints(float x1, float y1, float x2, float y2, float dir1X, float dir2X, float[] out4) {
        float proj1 = (x2 - x1) * dir1X;
        float offset1;
        if (proj1 >= 0.0f) {
            offset1 = Math.max(30.0f, proj1 * 0.5f);
        } else {
            offset1 = Math.min(65.0f, Math.max(30.0f, 20.0f + (float) Math.sqrt(-proj1) * 2.2f));
        }

        float proj2 = (x1 - x2) * dir2X;
        float offset2;
        if (proj2 >= 0.0f) {
            offset2 = Math.max(30.0f, proj2 * 0.5f);
        } else {
            offset2 = Math.min(65.0f, Math.max(30.0f, 20.0f + (float) Math.sqrt(-proj2) * 2.2f));
        }

        out4[0] = x1 + offset1 * dir1X;
        out4[1] = y1;
        out4[2] = x2 + offset2 * dir2X;
        out4[3] = y2;
    }

    public static boolean isPointNearBezier(float x1, float y1, float x2, float y2, double px, double py, double maxDist) {
        return isPointNearBezier(x1, y1, x2, y2, 1.0f, -1.0f, px, py, maxDist);
    }

    public static boolean isPointNearBezier(float x1, float y1, float x2, float y2, float dir1X, float dir2X, double px, double py, double maxDist) {
        return distanceToBezierSquared(x1, y1, x2, y2, dir1X, dir2X, px, py, maxDist) <= maxDist * maxDist;
    }

    public static double distanceToBezierSquared(float x1, float y1, float x2, float y2, float dir1X, float dir2X, double px, double py, double maxDist) {
        computeControlPoints(x1, y1, x2, y2, dir1X, dir2X, SCRATCH_CP);
        float cx1 = SCRATCH_CP[0], cy1 = SCRATCH_CP[1], cx2 = SCRATCH_CP[2], cy2 = SCRATCH_CP[3];

        float minX = Math.min(Math.min(x1, x2), Math.min(cx1, cx2)) - (float) maxDist - 8f;
        float maxX = Math.max(Math.max(x1, x2), Math.max(cx1, cx2)) + (float) maxDist + 8f;
        float minY = Math.min(Math.min(y1, y2), Math.min(cy1, cy2)) - (float) maxDist - 8f;
        float maxY = Math.max(Math.max(y1, y2), Math.max(cy1, cy2)) + (float) maxDist + 8f;

        if (px < minX || px > maxX || py < minY || py > maxY) {
            return Double.POSITIVE_INFINITY;
        }

        float chord = (float) Math.hypot(x2 - x1, y2 - y1);
        float net = (float) (Math.hypot(cx1 - x1, cy1 - y1) + Math.hypot(cx2 - cx1, cy2 - cy1) + Math.hypot(x2 - cx2, y2 - cy2));
        float arcLen = (chord + net) * 0.5f;
        int steps = Math.max(20, Math.min(64, (int) (arcLen / 10.0f)));

        double best = Double.POSITIVE_INFINITY;
        float prevX = x1;
        float prevY = y1;

        for (int i = 1; i <= steps; i++) {
            float t = (float) i / steps;
            float it = 1.0f - t;
            float bx = it * it * it * x1 + 3 * it * it * t * cx1 + 3 * it * t * t * cx2 + t * t * t * x2;
            float by = it * it * it * y1 + 3 * it * it * t * cy1 + 3 * it * t * t * cy2 + t * t * t * y2;

            double dSq = distanceToSegmentSquared(px, py, prevX, prevY, bx, by);
            if (dSq < best) {
                best = dSq;
            }
            prevX = bx;
            prevY = by;
        }
        return best <= maxDist * maxDist ? best : Double.POSITIVE_INFINITY;
    }

    public static boolean isPointNearPolyline(float[] pts, double px, double py, double maxDist) {
        return distanceToPolylineSquared(pts, px, py, maxDist) <= maxDist * maxDist;
    }

    /**
     * Computes exact minimum squared distance from (px, py) to all segments of a polyline
     * stored as interleaved [x0, y0, x1, y1, ...]. Returns POSITIVE_INFINITY if farther than maxDist.
     */
    public static double distanceToPolylineSquared(float[] pts, double px, double py, double maxDist) {
        if (pts == null || pts.length < 4) return Double.POSITIVE_INFINITY;
        float minX = Float.POSITIVE_INFINITY, maxX = Float.NEGATIVE_INFINITY;
        float minY = Float.POSITIVE_INFINITY, maxY = Float.NEGATIVE_INFINITY;
        for (int i = 0; i < pts.length; i += 2) {
            float vx = pts[i], vy = pts[i + 1];
            if (vx < minX) minX = vx;
            if (vx > maxX) maxX = vx;
            if (vy < minY) minY = vy;
            if (vy > maxY) maxY = vy;
        }
        if (px < minX - maxDist || px > maxX + maxDist || py < minY - maxDist || py > maxY + maxDist) {
            return Double.POSITIVE_INFINITY;
        }
        double best = Double.POSITIVE_INFINITY;
        for (int i = 0; i + 3 < pts.length; i += 2) {
            double dSq = distanceToSegmentSquared(px, py, pts[i], pts[i + 1], pts[i + 2], pts[i + 3]);
            if (dSq < best) {
                best = dSq;
            }
        }
        return best <= maxDist * maxDist ? best : Double.POSITIVE_INFINITY;
    }

    public static double distanceToSegmentSquared(double px, double py, double x1, double y1, double x2, double y2) {
        double segDx = x2 - x1;
        double segDy = y2 - y1;
        double l2 = segDx * segDx + segDy * segDy;
        if (l2 == 0.0) {
            double dx = px - x1;
            double dy = py - y1;
            return dx * dx + dy * dy;
        }
        double t = ((px - x1) * segDx + (py - y1) * segDy) / l2;
        t = Math.max(0.0, Math.min(1.0, t));
        double projX = x1 + t * segDx;
        double projY = y1 + t * segDy;
        double dx = px - projX;
        double dy = py - projY;
        return dx * dx + dy * dy;
    }
}
