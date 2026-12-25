// Adapted from GTCB 2.4.4, Copyright (c) 2026 Amvermain, MIT. See notices/GTCB-MIT.txt
package gtl.planner;

import java.util.*;
import java.util.function.Predicate;

/**
 * 2D Uniform Grid Spatial Index for canvas bezier and orthogonal polyline wires.
 * Rasterizes wire segments into touched grid cells and keeps an overflow list so
 * long cross-canvas wires are never dropped from hit-testing.
 */
public final class WireSpatialIndex {

    public static final int CELL_SIZE = 128;
    private static final int MAX_CELLS_PER_WIRE = 512;

    public record IndexedWire(
            String edge,
            String key,
            String source,
            String target,
            double flow,
            boolean cycle,
            boolean bottleneck,
            boolean polyline,
            float x1,
            float y1,
            float x2,
            float y2,
            float fromDirX,
            float toDirX,
            float[] pts
    ) {}

    private final Map<Long, List<IndexedWire>> grid = new HashMap<>();
    private final List<IndexedWire> overflow = new ArrayList<>();
    private final List<IndexedWire> all = new ArrayList<>();
    private final float[] scratchCp = new float[4];

    public void clear() {
        grid.clear();
        overflow.clear();
        all.clear();
    }

    public List<IndexedWire> allWires() {
        return all;
    }

    public int overflowCount() {
        return overflow.size();
    }

    public void insert(String edge, float x1, float y1, float x2, float y2, float fromDirX, float toDirX) {
        insertBezier(edge, "", "", "", 0, false, false, x1, y1, x2, y2, fromDirX, toDirX);
    }

    public void insertBezier(
            String edge, String key, String source, String target,
            double flow, boolean cycle, boolean bottleneck,
            float x1, float y1, float x2, float y2, float fromDirX, float toDirX) {
        if (edge == null) return;
        IndexedWire indexed = new IndexedWire(
                edge, key, source, target, flow, cycle, bottleneck,
                false, x1, y1, x2, y2, fromDirX, toDirX, null);
        all.add(indexed);

        ConnectionRenderer.computeControlPoints(x1, y1, x2, y2, fromDirX, toDirX, scratchCp);
        float cx1 = scratchCp[0], cy1 = scratchCp[1], cx2 = scratchCp[2], cy2 = scratchCp[3];
        float chord = (float) Math.hypot(x2 - x1, y2 - y1);
        float net = (float) (Math.hypot(cx1 - x1, cy1 - y1) + Math.hypot(cx2 - cx1, cy2 - cy1) + Math.hypot(x2 - cx2, y2 - cy2));
        int steps = Math.max(8, Math.min(48, (int) (((chord + net) * 0.5f) / 32.0f)));

        Set<Long> cells = new HashSet<>();
        float px = x1, py = y1;
        for (int i = 1; i <= steps; i++) {
            float t = (float) i / steps, it = 1.0f - t;
            float bx = it * it * it * x1 + 3 * it * it * t * cx1 + 3 * it * t * t * cx2 + t * t * t * x2;
            float by = it * it * it * y1 + 3 * it * it * t * cy1 + 3 * it * t * t * cy2 + t * t * t * y2;
            if (!collectSegmentCells(px, py, bx, by, cells)) {
                overflow.add(indexed);
                return;
            }
            px = bx;
            py = by;
        }
        addToCells(indexed, cells);
    }

    public void insertPolyline(
            String edge, String key, String source, String target,
            double flow, boolean cycle, boolean bottleneck,
            float[] pts) {
        if (edge == null || pts == null || pts.length < 4) return;
        IndexedWire indexed = new IndexedWire(
                edge, key, source, target, flow, cycle, bottleneck,
                true, pts[0], pts[1], pts[pts.length - 2], pts[pts.length - 1], 1f, -1f, pts);
        all.add(indexed);

        Set<Long> cells = new HashSet<>();
        for (int i = 0; i + 3 < pts.length; i += 2) {
            if (!Float.isFinite(pts[i]+pts[i+2])) continue;
            if (!collectSegmentCells(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], cells)) {
                overflow.add(indexed);
                return;
            }
        }
        addToCells(indexed, cells);
    }

    private boolean collectSegmentCells(float x1, float y1, float x2, float y2, Set<Long> cells) {
        float dx = x2 - x1, dy = y2 - y1;
        float dist = (float) Math.hypot(dx, dy);
        int samples = Math.max(1, (int) Math.ceil(dist / (CELL_SIZE * 0.5f)));
        for (int s = 0; s <= samples; s++) {
            float t = (float) s / samples;
            float sx = x1 + dx * t;
            float sy = y1 + dy * t;
            int minX = (int) Math.floor((sx - 8.0f) / CELL_SIZE);
            int maxX = (int) Math.floor((sx + 8.0f) / CELL_SIZE);
            int minY = (int) Math.floor((sy - 8.0f) / CELL_SIZE);
            int maxY = (int) Math.floor((sy + 8.0f) / CELL_SIZE);
            for (int cx = minX; cx <= maxX; cx++) {
                for (int cy = minY; cy <= maxY; cy++) {
                    cells.add((((long) cx) << 32) | (cy & 0xFFFFFFFFL));
                    if (cells.size() > MAX_CELLS_PER_WIRE) return false;
                }
            }
        }
        return true;
    }

    private void addToCells(IndexedWire indexed, Set<Long> cells) {
        for (long key : cells) {
            grid.computeIfAbsent(key, k -> new ArrayList<>()).add(indexed);
        }
    }

    public List<IndexedWire> queryCandidates(double mouseX, double mouseY, double radius) {
        int minCellX = (int) Math.floor((mouseX - radius) / CELL_SIZE);
        int maxCellX = (int) Math.floor((mouseX + radius) / CELL_SIZE);
        int minCellY = (int) Math.floor((mouseY - radius) / CELL_SIZE);
        int maxCellY = (int) Math.floor((mouseY + radius) / CELL_SIZE);

        Set<IndexedWire> uniqueCandidates = new LinkedHashSet<>();

        for (int cx = minCellX; cx <= maxCellX; cx++) {
            for (int cy = minCellY; cy <= maxCellY; cy++) {
                long key = (((long) cx) << 32) | (cy & 0xFFFFFFFFL);
                List<IndexedWire> list = grid.get(key);
                if (list != null) {
                    uniqueCandidates.addAll(list);
                }
            }
        }
        uniqueCandidates.addAll(overflow);
        return new ArrayList<>(uniqueCandidates);
    }

    public IndexedWire findNearest(
            double cx, double cy, double maxDist,
            Predicate<IndexedWire> visibleFilter,
            Predicate<IndexedWire> priority) {
        IndexedWire best = null;
        double bestScore = Double.POSITIVE_INFINITY;
        double maxDistSq = maxDist * maxDist;

        for (IndexedWire wire : queryCandidates(cx, cy, maxDist)) {
            if (visibleFilter != null && !visibleFilter.test(wire)) continue;
            double dSq = wire.polyline()
                    ? ConnectionRenderer.distanceToPolylineSquared(wire.pts(), cx, cy, maxDist)
                    : ConnectionRenderer.distanceToBezierSquared(
                            wire.x1(), wire.y1(), wire.x2(), wire.y2(),
                            wire.fromDirX(), wire.toDirX(), cx, cy, maxDist);
            if (dSq > maxDistSq) continue;
            // Slightly prefer highlighted/foreground wires when overlapping closely
            double score = (priority != null && priority.test(wire)) ? dSq * 0.65 : dSq;
            if (score < bestScore) {
                bestScore = score;
                best = wire;
            }
        }
        return best;
    }
}
