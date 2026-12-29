package gtl.planner;

import java.util.*;
import net.minecraft.client.gui.GuiGraphics;

/**
 * Lightweight, zero-FBO chart renderer for Minecraft 2D GUI:
 * - Cached run-length span Donut / Pie chart (no per-frame trigonometry or allocations)
 * - Horizontal ranked Bar Chart with real item/fluid icons
 * - Vertical Column Chart for process utilization (0-100% with reference gridlines)
 * - Compact Stacked Composition Bar
 */
final class UiCharts {
    private UiCharts() {}

    static final int[] PALETTE = {
        0xff3ee0b5, // teal
        0xff5cb8ff, // sky blue
        0xfff2be5c, // gold
        0xffb985ff, // violet
        0xfff5964f, // amber
        0xfff26b6b, // coral red
        0xff6ee07f, // emerald
        0xff7d91a6  // slate ("其他")
    };

    record Slice(String label, String icon, double value, double fraction, int color, String tip, Runnable click) {}
    record BarItem(String label, String icon, String valueText, double value, int color, String tip, Runnable click) {}
    record DualBarItem(String label, String icon, String valueText, double primary, double secondary, int primaryColor, int secondaryColor, String tip, Runnable click) {}

    /** Cached run-length spans for a Donut/Pie chart. Rebuilt only when radius or fractions change. */
    static final class DonutCache {
        private int lastOuter = -1, lastInner = -1;
        private double[] lastFractions = new double[0];
        // Flat quads: [dy, x1, x2, sliceIdx] * spanCount
        private int[] spans = new int[0];
        private int spanCount = 0;

        void ensure(int outerR, int innerR, List<Slice> slices) {
            int n = slices.size();
            boolean same = outerR == lastOuter && innerR == lastInner && n == lastFractions.length;
            if (same) {
                for (int i = 0; i < n; i++) {
                    if (Math.abs(slices.get(i).fraction() - lastFractions[i]) > 1e-4) {
                        same = false;
                        break;
                    }
                }
            }
            if (same) return;

            lastOuter = outerR;
            lastInner = innerR;
            lastFractions = new double[n];
            double[] cum = new double[n];
            double acc = 0;
            for (int i = 0; i < n; i++) {
                lastFractions[i] = slices.get(i).fraction();
                acc += Math.max(0, lastFractions[i]);
                cum[i] = acc;
            }
            if (acc <= 1e-9) {
                spanCount = 0;
                return;
            }
            for (int i = 0; i < n; i++) cum[i] /= acc;

            int cap = Math.max(64, outerR * 12);
            int[] buf = new int[cap * 4];
            int count = 0;
            int r2Out = outerR * outerR;
            int r2In = innerR * innerR;
            double twoPi = Math.PI * 2.0;
            double gapRad = n > 1 ? Math.min(0.035, 1.15 / Math.max(12, outerR)) : 0.0;

            for (int dy = -outerR; dy <= outerR; dy++) {
                int runSlice = -1;
                int runStart = 0;
                for (int dx = -outerR; dx <= outerR + 1; dx++) {
                    int sIdx = -1;
                    if (dx <= outerR) {
                        int d2 = dx * dx + dy * dy;
                        if (d2 <= r2Out && d2 >= r2In) {
                            double ang = Math.atan2(dy, dx) + Math.PI * 0.5;
                            if (ang < 0) ang += twoPi;
                            double frac = ang / twoPi;
                            int found = n - 1;
                            for (int i = 0; i < n; i++) {
                                if (frac <= cum[i]) { found = i; break; }
                            }
                            if (gapRad > 0 && slices.get(found).fraction() > 0.015) {
                                double prevEnd = found == 0 ? 0.0 : cum[found - 1];
                                double nextEnd = cum[found];
                                double dPrev = (frac - prevEnd) * twoPi;
                                double dNext = (nextEnd - frac) * twoPi;
                                if (dPrev < gapRad || dNext < gapRad) {
                                    found = -1;
                                }
                            }
                            sIdx = found;
                        }
                    }
                    if (sIdx != runSlice) {
                        if (runSlice >= 0) {
                            if (count * 4 + 4 > buf.length) {
                                buf = Arrays.copyOf(buf, buf.length * 2);
                            }
                            int base = count * 4;
                            buf[base] = dy;
                            buf[base + 1] = runStart;
                            buf[base + 2] = dx;
                            buf[base + 3] = runSlice;
                            count++;
                        }
                        runSlice = sIdx;
                        runStart = dx;
                    }
                }
            }
            this.spans = buf;
            this.spanCount = count;
        }

        int spanCount() { return spanCount; }

        /** Returns hovered slice index (-1 if mouse is outside the donut ring). */
        int hitTest(int cx, int cy, int mx, int my, List<Slice> slices) {
            if (slices.isEmpty() || lastOuter <= 0) return -1;
            int dx = mx - cx, dy = my - cy;
            int d2 = dx * dx + dy * dy;
            if (d2 > (lastOuter + 2) * (lastOuter + 2) || d2 < Math.max(0, lastInner - 1) * Math.max(0, lastInner - 1)) {
                return -1;
            }
            double ang = Math.atan2(dy, dx) + Math.PI * 0.5;
            if (ang < 0) ang += Math.PI * 2.0;
            double frac = ang / (Math.PI * 2.0);
            double acc = 0;
            for (int i = 0; i < slices.size(); i++) {
                acc += Math.max(0, slices.get(i).fraction());
                if (frac <= acc || i == slices.size() - 1) return i;
            }
            return -1;
        }

        void draw(GuiGraphics g, int cx, int cy, List<Slice> slices, int hoveredIdx) {
            if (spanCount == 0 || slices.isEmpty()) {
                // Subtle empty ring placeholder
                g.m_280509_(cx - lastOuter, cy - 1, cx + lastOuter, cy + 1, 0xff222e3c);
                return;
            }
            for (int i = 0; i < spanCount; i++) {
                int base = i * 4;
                int dy = spans[base];
                int x1 = spans[base + 1];
                int x2 = spans[base + 2];
                int sIdx = spans[base + 3];
                if (sIdx < 0 || sIdx >= slices.size()) continue;
                int c = slices.get(sIdx).color();
                if (hoveredIdx >= 0) {
                    c = (sIdx == hoveredIdx) ? UiIcons.mix(c, 0xffffffff, 0.25f) : UiIcons.mix(0xff131922, c, 0.45f);
                }
                g.m_280509_(cx + x1, cy + dy, cx + x2, cy + dy + 1, c);
            }
        }
    }

    /** Draw a compact horizontal stacked proportion bar (e.g. BOM categories or Output/Input ratio). */
    static void drawStackedBar(GuiGraphics g, int x, int y, int w, int h, double[] values, int[] colors) {
        if (w <= 2 || h <= 0) return;
        g.m_280509_(x, y, x + w, y + h, 0xff0d131b);
        double total = 0;
        for (double v : values) if (v > 0) total += v;
        if (total <= 1e-9) return;
        int cur = x;
        int end = x + w;
        for (int i = 0; i < values.length; i++) {
            if (values[i] <= 0) continue;
            int seg = (i == values.length - 1) ? (end - cur) : Math.max(2, (int) Math.round(w * (values[i] / total)));
            int next = Math.min(end, cur + seg);
            if (next > cur) {
                g.m_280509_(cur, y, next, y + h, colors[i % colors.length]);
                if (next < end && next - cur > 2) {
                    g.m_280509_(next - 1, y, next, y + h, 0xff0d131b);
                }
            }
            cur = next;
        }
    }

    /** Draw a ranked Horizontal Bar Chart inside (x, y, w, h) with real item/fluid icons. */
    static void drawHorizontalBars(BoardScreen b, int x, int y, int w, int h, List<BarItem> items, String emptyMsg) {
        if (items.isEmpty()) {
            b.text(emptyMsg, x + (w - b.width(emptyMsg)) / 2, y + h / 2 - 4, BoardScreen.MUTED);
            return;
        }
        int rowH = 21;
        int maxRows = Math.max(1, h / rowH);
        int count = Math.min(items.size(), maxRows);
        double maxVal = 0;
        for (int i = 0; i < count; i++) maxVal = Math.max(maxVal, items.get(i).value());
        if (maxVal <= 1e-12) maxVal = 1.0;
        // Use gentle blended linear+log scale when dynamic range exceeds 100x so small outputs stay visible
        double minPos = maxVal;
        for (int i = 0; i < count; i++) if (items.get(i).value() > 1e-12) minPos = Math.min(minPos, items.get(i).value());
        boolean useLog = maxVal / Math.max(1e-12, minPos) > 80.0;
        double logMax = Math.log10(1.0 + maxVal);

        for (int i = 0; i < count; i++) {
            BarItem it = items.get(i);
            int ry = y + i * rowH;
            boolean over = b.hit(x, ry, w, rowH - 2, it.tip(), it.click(), null, it.icon(), null, false).contains(b.mx, b.my);
            if (over) b.fill(x, ry, x + w, ry + rowH - 2, 0xff1e2a38);
            // Framed icon on left
            b.fill(x + 2, ry + 2, x + 18, ry + 18, 0xff10161f);
            b.iconScaled(it.icon(), x + 3, ry + 3, 14);
            int tx = x + 22;
            int valW = b.width(it.valueText());
            int barRight = x + w - 4;
            int textW = Math.max(24, barRight - tx - valW - 8);
            b.text(b.cut(it.label(), textW), tx, ry + 2, over ? BoardScreen.WHITE : 0xffdbe6f0);
            b.text(it.valueText(), barRight - valW, ry + 2, it.color());
            // Sleek horizontal bar track
            int barY = ry + 13;
            int barW = Math.max(20, barRight - tx);
            b.fill(tx, barY, tx + barW, barY + 4, 0xff0d131b);
            double frac = useLog
                ? (logMax > 0 ? Math.log10(1.0 + Math.max(0, it.value())) / logMax : 0)
                : (it.value() / maxVal);
            int fillW = Math.max(it.value() > 0 ? 3 : 0, (int) Math.round(barW * Math.max(0, Math.min(1, frac))));
            if (fillW > 0) {
                int barCol = over ? UiIcons.mix(it.color(), 0xffffffff, 0.2f) : it.color();
                b.fill(tx, barY, tx + fillW, barY + 4, barCol);
            }
        }
    }

    /** Draw a Vertical Column Chart for process utilization (0..100%) with machine icons under each bar. */
    static void drawVerticalColumns(BoardScreen b, int x, int y, int w, int h, List<BarItem> items, String emptyMsg) {
        if (items.isEmpty()) {
            b.text(emptyMsg, x + (w - b.width(emptyMsg)) / 2, y + h / 2 - 4, BoardScreen.MUTED);
            return;
        }
        int axisW = 24;
        int plotX = x + axisW;
        int plotW = Math.max(40, w - axisW - 6);
        int plotTop = y + 12;
        int plotBot = y + h - 22;
        int plotH = Math.max(28, plotBot - plotTop);

        // Reference horizontal gridlines: 100%, 50%, 0%
        int[] refs = {100, 50, 0};
        for (int pct : refs) {
            int gy = plotBot - (plotH * pct) / 100;
            String lbl = pct + "%";
            b.text(lbl, plotX - b.width(lbl) - 4, gy - 4, 0xff5e7085);
            b.fill(plotX, gy, plotX + plotW, gy + 1, pct == 0 ? 0xff2c3a4b : 0xff1b2532);
        }

        int maxCols = Math.max(1, Math.min(items.size(), plotW / 24));
        int slotW = plotW / maxCols;
        int barW = Math.max(10, Math.min(26, slotW - 10));

        for (int i = 0; i < maxCols; i++) {
            BarItem it = items.get(i);
            int cx = plotX + i * slotW + slotW / 2;
            int bx = cx - barW / 2;
            double frac = Math.max(0, Math.min(1.0, it.value()));
            int bh = Math.max(frac > 0 ? 2 : 0, (int) Math.round(plotH * frac));
            int by = plotBot - bh;
            boolean over = b.hit(plotX + i * slotW + 1, plotTop - 10, slotW - 2, h - 2, it.tip(), it.click(), null, it.icon(), null, false).contains(b.mx, b.my);
            if (over) b.fill(plotX + i * slotW + 2, plotTop, plotX + (i + 1) * slotW - 2, plotBot, 0xff1a2431);
            // Bar track background
            b.fill(bx, plotTop, bx + barW, plotBot, 0xff0f161f);
            // Colored column fill + bright top cap
            if (bh > 0) {
                int fillCol = over ? UiIcons.mix(it.color(), 0xffffffff, 0.22f) : UiIcons.mix(0xff131922, it.color(), 0.78f);
                b.fill(bx, by, bx + barW, plotBot, fillCol);
                b.fill(bx, by, bx + barW, Math.min(plotBot, by + 2), it.color());
            }
            // Value label above bar
            String pctTxt = it.valueText();
            int tw = b.width(pctTxt);
            if (tw <= slotW + 4) {
                b.text(pctTxt, cx - tw / 2, Math.max(y, by - 10), over ? BoardScreen.WHITE : it.color());
            }
            // Machine icon below X-axis
            b.fill(cx - 8, plotBot + 3, cx + 8, plotBot + 19, over ? 0xff243447 : 0xff10161f);
            b.iconScaled(it.icon(), cx - 7, plotBot + 4, 14);
        }
    }

    /** Draw a Vertical Column Chart with text/colored labels on X-axis (e.g. GregTech voltage tiers). */
    static void drawLabeledColumns(BoardScreen b, int x, int y, int w, int h, List<BarItem> items, String emptyMsg) {
        if (items.isEmpty()) {
            b.text(emptyMsg, x + (w - b.width(emptyMsg)) / 2, y + h / 2 - 4, BoardScreen.MUTED);
            return;
        }
        int plotTop = y + 12;
        int plotBot = y + h - 15;
        int plotH = Math.max(24, plotBot - plotTop);
        int plotX = x + 6;
        int plotW = Math.max(40, w - 12);
        b.fill(plotX, plotBot, plotX + plotW, plotBot + 1, 0xff2c3a4b);
        b.fill(plotX, plotTop + plotH / 2, plotX + plotW, plotTop + plotH / 2 + 1, 0xff192330);

        double maxVal = 0;
        for (var it : items) maxVal = Math.max(maxVal, it.value());
        if (maxVal <= 1e-9) maxVal = 1.0;

        int maxCols = Math.max(1, Math.min(items.size(), plotW / 24));
        int slotW = plotW / maxCols;
        int barW = Math.max(12, Math.min(28, slotW - 8));

        for (int i = 0; i < maxCols; i++) {
            BarItem it = items.get(i);
            int cx = plotX + i * slotW + slotW / 2;
            int bx = cx - barW / 2;
            double frac = Math.max(0, Math.min(1.0, it.value() / maxVal));
            int bh = Math.max(it.value() > 0 ? 3 : 0, (int) Math.round(plotH * frac));
            int by = plotBot - bh;
            boolean over = b.hit(plotX + i * slotW + 1, plotTop - 10, slotW - 2, h - 2, it.tip(), it.click(), null, null, null, false).contains(b.mx, b.my);
            if (over) b.fill(plotX + i * slotW + 2, plotTop, plotX + (i + 1) * slotW - 2, plotBot, 0xff1a2431);
            b.fill(bx, plotTop, bx + barW, plotBot, 0xff0f161f);
            if (bh > 0) {
                int fillCol = over ? UiIcons.mix(it.color(), 0xffffffff, 0.24f) : UiIcons.mix(0xff131922, it.color(), 0.78f);
                b.fill(bx, by, bx + barW, plotBot, fillCol);
                b.fill(bx, by, bx + barW, Math.min(plotBot, by + 2), it.color());
            }
            String vt = it.valueText();
            int vtw = b.width(vt);
            if (vtw <= slotW + 4) b.text(vt, cx - vtw / 2, Math.max(y, by - 10), over ? BoardScreen.WHITE : it.color());
            String lbl = b.cut(it.label(), slotW - 2);
            b.text(lbl, cx - b.width(lbl) / 2, plotBot + 4, it.color());
        }
    }

    /** Draw a Dual-Layer Horizontal Bar Chart (e.g. Operating EU/t overlaid on Peak EU/t). */
    static void drawDualHorizontalBars(BoardScreen b, int x, int y, int w, int h, List<DualBarItem> items, String emptyMsg) {
        if (items.isEmpty()) {
            b.text(emptyMsg, x + (w - b.width(emptyMsg)) / 2, y + h / 2 - 4, BoardScreen.MUTED);
            return;
        }
        int rowH = 21;
        int count = Math.min(items.size(), Math.max(1, h / rowH));
        double maxVal = 0;
        for (int i = 0; i < count; i++) {
            maxVal = Math.max(maxVal, Math.max(items.get(i).primary(), items.get(i).secondary()));
        }
        if (maxVal <= 1e-12) maxVal = 1.0;
        double minPos = maxVal;
        for (int i = 0; i < count; i++) {
            double v = Math.max(items.get(i).primary(), items.get(i).secondary());
            if (v > 1e-12) minPos = Math.min(minPos, v);
        }
        boolean useLog = maxVal / Math.max(1e-12, minPos) > 80.0;
        double logMax = Math.log10(1.0 + maxVal);

        for (int i = 0; i < count; i++) {
            DualBarItem it = items.get(i);
            int ry = y + i * rowH;
            boolean over = b.hit(x, ry, w, rowH - 2, it.tip(), it.click(), null, it.icon(), null, false).contains(b.mx, b.my);
            if (over) b.fill(x, ry, x + w, ry + rowH - 2, 0xff1e2a38);
            b.fill(x + 2, ry + 2, x + 18, ry + 18, 0xff10161f);
            b.iconScaled(it.icon(), x + 3, ry + 3, 14);
            int tx = x + 22;
            int valW = b.width(it.valueText());
            int barRight = x + w - 4;
            int textW = Math.max(24, barRight - tx - valW - 8);
            b.text(b.cut(it.label(), textW), tx, ry + 2, over ? BoardScreen.WHITE : 0xffdbe6f0);
            b.text(it.valueText(), barRight - valW, ry + 2, it.primaryColor());
            int barY = ry + 13;
            int barW = Math.max(20, barRight - tx);
            b.fill(tx, barY, tx + barW, barY + 4, 0xff0d131b);
            double fSec = useLog ? (logMax > 0 ? Math.log10(1.0 + Math.max(0, it.secondary())) / logMax : 0) : (it.secondary() / maxVal);
            double fPri = useLog ? (logMax > 0 ? Math.log10(1.0 + Math.max(0, it.primary())) / logMax : 0) : (it.primary() / maxVal);
            int wSec = Math.max(it.secondary() > 0 ? 3 : 0, (int) Math.round(barW * Math.max(0, Math.min(1, fSec))));
            int wPri = Math.max(it.primary() > 0 ? 3 : 0, (int) Math.round(barW * Math.max(0, Math.min(1, fPri))));
            if (wSec > 0) b.fill(tx, barY, tx + wSec, barY + 4, UiIcons.mix(0xff131922, it.secondaryColor(), 0.45f));
            if (wPri > 0) b.fill(tx, barY, tx + wPri, barY + 4, over ? UiIcons.mix(it.primaryColor(), 0xffffffff, 0.2f) : it.primaryColor());
        }
    }

    /** Draw a complete Donut Chart + Interactive Legend block inside (x, y, w, h). */
    static void drawDonutBlock(BoardScreen b, DonutCache cache, int x, int y, int w, int h,
                               List<Slice> slices, String centerMain, String centerSub, String emptyMsg) {
        if (slices.isEmpty()) {
            b.text(emptyMsg, x + (w - b.width(emptyMsg)) / 2, y + h / 2 - 4, BoardScreen.MUTED);
            return;
        }
        int donutZoneW = Math.min(h + 6, Math.max(54, w * 42 / 100));
        int outerR = Math.max(18, Math.min(38, Math.min(donutZoneW, h) / 2 - 3));
        int innerR = Math.max(10, outerR * 55 / 100);
        int dcx = x + 4 + donutZoneW / 2, dcy = y + h / 2;
        cache.ensure(outerR, innerR, slices);
        int hoverArc = cache.hitTest(dcx, dcy, b.mx, b.my, slices);

        int lx = x + 8 + donutZoneW, lw = Math.max(44, x + w - lx - 4);
        int maxLegRows = Math.max(1, h / 11);
        int visSlices = Math.min(slices.size(), maxLegRows);
        int legRowH = Math.min(17, Math.max(11, h / visSlices));
        int legTop = y + Math.max(0, (h - legRowH * visSlices) / 2);
        int hoverLegend = -1;
        for (int i = 0; i < visSlices; i++) {
            int ry = legTop + i * legRowH;
            if (b.mx >= lx && b.mx < lx + lw && b.my >= ry && b.my < ry + legRowH) { hoverLegend = i; break; }
        }
        int activeHover = hoverLegend >= 0 ? hoverLegend : hoverArc;
        cache.draw(b.g, dcx, dcy, slices, activeHover);

        String cMain = activeHover >= 0 ? BoardScreen.formatPercent(slices.get(activeHover).fraction()) : centerMain;
        String cSub = activeHover >= 0 ? b.cut(slices.get(activeHover).label(), innerR * 2 - 2) : centerSub;
        int cCol = activeHover >= 0 ? slices.get(activeHover).color() : BoardScreen.WHITE;
        String mCut = b.cut(cMain, innerR * 2 - 2);
        b.text(mCut, dcx - b.width(mCut) / 2, dcy - 7, cCol);
        if (innerR >= 13 && !cSub.isEmpty()) {
            b.text(cSub, dcx - b.width(cSub) / 2, dcy + 3, BoardScreen.MUTED);
        }
        if (hoverArc >= 0) {
            Slice sl = slices.get(hoverArc);
            b.hit(dcx - outerR, dcy - outerR, outerR * 2, outerR * 2, sl.tip(), sl.click(), null, UiIcons.isUiIcon(sl.icon()) ? null : sl.icon(), null, false);
        }
        for (int i = 0; i < visSlices; i++) {
            Slice sl = slices.get(i);
            int ry = legTop + i * legRowH;
            boolean rowHot = activeHover == i;
            b.hit(lx, ry, lw, legRowH, sl.tip(), sl.click(), null, UiIcons.isUiIcon(sl.icon()) ? null : sl.icon(), null, false);
            if (rowHot) b.fill(lx - 2, ry, lx + lw, ry + legRowH - 1, 0xff1e2a38);
            b.fill(lx + 1, ry + legRowH / 2 - 3, lx + 5, ry + legRowH / 2 + 2, sl.color());
            b.iconColored(sl.icon(), lx + 8, ry + (legRowH - 10) / 2, 10, sl.color());
            String pct = BoardScreen.formatPercent(sl.fraction());
            int pw = b.width(pct);
            int nameW = Math.max(14, lw - 21 - pw - 4);
            b.text(b.cut(sl.label(), nameW), lx + 21, ry + (legRowH - 8) / 2, rowHot ? BoardScreen.WHITE : 0xffd4e0ec);
            b.text(pct, lx + lw - pw - 2, ry + (legRowH - 8) / 2, rowHot ? sl.color() : BoardScreen.MUTED);
        }
    }

    /** Draw a compact single-metric visual gauge tile (label + value + progress bar). */
    static void drawGaugeTile(BoardScreen b, int x, int y, int w, int h, String icon, String label, String value, String sub, double fraction, int color) {
        b.fill(x, y, x + w, y + h, 0xff10161f);
        b.fill(x, y, x + 2, y + h, color);
        UiIcons.draw(b.g, icon, x + 7, y + 5, 9, color);
        b.text(label, x + 19, y + 5, BoardScreen.MUTED);
        int vw = b.width(value);
        b.text(b.cut(value, w - 24), x + w - Math.min(vw, w - 24) - 6, y + 5, color);
        if (sub != null && !sub.isEmpty()) {
            b.text(b.cut(sub, w - 14), x + 7, y + 17, 0xffc6d4e2);
        }
        int barY = y + h - 6;
        int barW = w - 14;
        b.fill(x + 7, barY, x + 7 + barW, barY + 3, 0xff080d13);
        int fillW = (int) Math.round(barW * Math.max(0, Math.min(1, fraction)));
        if (fillW > 0) b.fill(x + 7, barY, x + 7 + fillW, barY + 3, color);
    }
}
