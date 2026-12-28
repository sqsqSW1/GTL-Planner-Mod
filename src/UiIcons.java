package gtl.planner;

import net.minecraft.client.gui.GuiGraphics;

/**
 * Lightweight, zero-allocation pixel-art vector icons and GregTech voltage tier color tokens.
 * All icons render exclusively through batched GuiGraphics.fill quads (no FBOs or textures).
 */
final class UiIcons {
    private UiIcons() {}

    // Authentic GregTech voltage tier colors (ULV=0 .. MAX=14)
    private static final int[] TIER_COLORS = {
        0xff9ba8b4, // 0  ULV
        0xffcfd8e0, // 1  LV
        0xff58c9ee, // 2  MV
        0xfff5be4f, // 3  HV
        0xffbf82ff, // 4  EV
        0xff5d90ff, // 5  IV
        0xffe87fe8, // 6  LuV
        0xffff7070, // 7  ZPM
        0xff45e6c3, // 8  UV
        0xffff5e78, // 9  UHV
        0xff72f082, // 10 UEV
        0xffffaa52, // 11 UIV
        0xffffe066, // 12 UXV
        0xff76bcff, // 13 OpV
        0xffff7ac8  // 14 MAX
    };

    static int tierColor(int tier) {
        int idx = Math.max(0, Math.min(TIER_COLORS.length - 1, tier));
        return TIER_COLORS[idx];
    }

    static int tierBg(int tier) {
        return mix(0xff0d1824, tierColor(tier), 0.22f);
    }

    static int mix(int bg, int fg, float alpha) {
        int br = (bg >> 16) & 0xff, bgc = (bg >> 8) & 0xff, bb = bg & 0xff;
        int fr = (fg >> 16) & 0xff, fgc = (fg >> 8) & 0xff, fb = fg & 0xff;
        int r = Math.round(br + (fr - br) * alpha);
        int g = Math.round(bgc + (fgc - bgc) * alpha);
        int b = Math.round(bb + (fb - bb) * alpha);
        return 0xff000000 | (r << 16) | (g << 8) | b;
    }

    static boolean isUiIcon(String key) {
        return key != null && key.startsWith("ui:");
    }

    static String uiIconName(String key) {
        return isUiIcon(key) ? key.substring(3) : "";
    }

    /**
     * Draw a crisp 9x9 vector glyph centered in (x, y, size, size).
     * When size >= 18, uses 2x integer pixel scale; otherwise 1x centered for sharp lines.
     */
    static void draw(GuiGraphics g, String name, int x, int y, int size, int color) {
        if (g == null || name == null || name.isEmpty()) return;
        int unit = size >= 18 ? 2 : 1;
        int ox = x + (size - 9 * unit) / 2;
        int oy = y + (size - 9 * unit) / 2;
        int dim = mix(0xff0b1520, color, 0.45f);
        switch (name) {
            case "sidebar" -> {
                r(g, ox, oy, 0, 1, 9, 1, unit, color);
                r(g, ox, oy, 0, 7, 9, 1, unit, color);
                r(g, ox, oy, 0, 1, 1, 7, unit, color);
                r(g, ox, oy, 8, 1, 1, 7, unit, color);
                r(g, ox, oy, 3, 2, 1, 5, unit, color);
                r(g, ox, oy, 1, 2, 2, 5, unit, dim);
            }
            case "undo" -> {
                r(g, ox, oy, 3, 1, 1, 1, unit, color);
                r(g, ox, oy, 2, 2, 1, 1, unit, color);
                r(g, ox, oy, 1, 3, 6, 1, unit, color);
                r(g, ox, oy, 2, 4, 1, 1, unit, color);
                r(g, ox, oy, 3, 5, 1, 1, unit, color);
                r(g, ox, oy, 7, 4, 1, 3, unit, color);
                r(g, ox, oy, 4, 7, 3, 1, unit, color);
            }
            case "redo" -> {
                r(g, ox, oy, 5, 1, 1, 1, unit, color);
                r(g, ox, oy, 6, 2, 1, 1, unit, color);
                r(g, ox, oy, 2, 3, 6, 1, unit, color);
                r(g, ox, oy, 6, 4, 1, 1, unit, color);
                r(g, ox, oy, 5, 5, 1, 1, unit, color);
                r(g, ox, oy, 1, 4, 1, 3, unit, color);
                r(g, ox, oy, 2, 7, 3, 1, unit, color);
            }
            case "wire", "bus" -> {
                r(g, ox, oy, 0, 4, 5, 1, unit, color);
                r(g, ox, oy, 4, 2, 1, 5, unit, color);
                r(g, ox, oy, 4, 2, 4, 1, unit, color);
                r(g, ox, oy, 4, 6, 4, 1, unit, color);
                r(g, ox, oy, 0, 3, 2, 3, unit, color);
                r(g, ox, oy, 7, 1, 2, 3, unit, color);
                r(g, ox, oy, 7, 5, 2, 3, unit, color);
            }
            case "arrange" -> {
                r(g, ox, oy, 0, 1, 3, 3, unit, color);
                r(g, ox, oy, 0, 5, 3, 3, unit, color);
                r(g, ox, oy, 6, 3, 3, 3, unit, color);
                r(g, ox, oy, 3, 2, 2, 1, unit, dim);
                r(g, ox, oy, 3, 6, 2, 1, unit, dim);
                r(g, ox, oy, 4, 2, 1, 5, unit, dim);
                r(g, ox, oy, 5, 4, 1, 1, unit, color);
            }
            case "fit" -> {
                r(g, ox, oy, 0, 0, 3, 1, unit, color); r(g, ox, oy, 0, 0, 1, 3, unit, color);
                r(g, ox, oy, 6, 0, 3, 1, unit, color); r(g, ox, oy, 8, 0, 1, 3, unit, color);
                r(g, ox, oy, 0, 8, 3, 1, unit, color); r(g, ox, oy, 0, 6, 1, 3, unit, color);
                r(g, ox, oy, 6, 8, 3, 1, unit, color); r(g, ox, oy, 8, 6, 1, 3, unit, color);
                r(g, ox, oy, 3, 3, 3, 3, unit, dim);
            }
            case "search" -> {
                r(g, ox, oy, 2, 0, 3, 1, unit, color);
                r(g, ox, oy, 1, 1, 1, 1, unit, color); r(g, ox, oy, 5, 1, 1, 1, unit, color);
                r(g, ox, oy, 0, 2, 1, 3, unit, color); r(g, ox, oy, 6, 2, 1, 3, unit, color);
                r(g, ox, oy, 1, 5, 1, 1, unit, color); r(g, ox, oy, 5, 5, 1, 1, unit, color);
                r(g, ox, oy, 2, 6, 3, 1, unit, color);
                r(g, ox, oy, 6, 6, 1, 1, unit, color);
                r(g, ox, oy, 7, 7, 2, 2, unit, color);
            }
            case "plus" -> {
                r(g, ox, oy, 4, 1, 1, 7, unit, color);
                r(g, ox, oy, 1, 4, 7, 1, unit, color);
            }
            case "nodes" -> {
                r(g, ox, oy, 3, 0, 3, 3, unit, color);
                r(g, ox, oy, 0, 6, 3, 3, unit, color);
                r(g, ox, oy, 6, 6, 3, 3, unit, color);
                r(g, ox, oy, 4, 3, 1, 2, unit, dim);
                r(g, ox, oy, 1, 4, 7, 1, unit, dim);
                r(g, ox, oy, 1, 5, 1, 1, unit, dim);
                r(g, ox, oy, 7, 5, 1, 1, unit, dim);
            }
            case "folder", "library" -> {
                r(g, ox, oy, 0, 1, 4, 2, unit, color);
                r(g, ox, oy, 0, 2, 9, 1, unit, color);
                r(g, ox, oy, 0, 3, 9, 5, unit, dim);
                r(g, ox, oy, 0, 3, 1, 5, unit, color);
                r(g, ox, oy, 8, 3, 1, 5, unit, color);
                r(g, ox, oy, 0, 7, 9, 1, unit, color);
            }
            case "bom", "list" -> {
                r(g, ox, oy, 1, 1, 2, 2, unit, color); r(g, ox, oy, 4, 1, 5, 2, unit, dim);
                r(g, ox, oy, 1, 4, 2, 2, unit, color); r(g, ox, oy, 4, 4, 5, 2, unit, dim);
                r(g, ox, oy, 1, 7, 2, 2, unit, color); r(g, ox, oy, 4, 7, 5, 2, unit, dim);
            }
            case "help" -> {
                r(g, ox, oy, 2, 0, 5, 1, unit, color);
                r(g, ox, oy, 1, 1, 1, 2, unit, color);
                r(g, ox, oy, 7, 1, 1, 2, unit, color);
                r(g, ox, oy, 5, 3, 2, 1, unit, color);
                r(g, ox, oy, 4, 4, 1, 2, unit, color);
                r(g, ox, oy, 4, 7, 1, 2, unit, color);
            }
            case "bolt", "power" -> {
                r(g, ox, oy, 5, 0, 2, 1, unit, color);
                r(g, ox, oy, 4, 1, 2, 1, unit, color);
                r(g, ox, oy, 3, 2, 2, 1, unit, color);
                r(g, ox, oy, 2, 3, 6, 1, unit, color);
                r(g, ox, oy, 1, 4, 7, 1, unit, color);
                r(g, ox, oy, 4, 5, 3, 1, unit, color);
                r(g, ox, oy, 4, 6, 2, 1, unit, color);
                r(g, ox, oy, 3, 7, 2, 1, unit, color);
                r(g, ox, oy, 2, 8, 2, 1, unit, color);
            }
            case "clock" -> {
                r(g, ox, oy, 2, 0, 5, 1, unit, color);
                r(g, ox, oy, 2, 8, 5, 1, unit, color);
                r(g, ox, oy, 0, 2, 1, 5, unit, color);
                r(g, ox, oy, 8, 2, 1, 5, unit, color);
                r(g, ox, oy, 1, 1, 1, 1, unit, color); r(g, ox, oy, 7, 1, 1, 1, unit, color);
                r(g, ox, oy, 1, 7, 1, 1, unit, color); r(g, ox, oy, 7, 7, 1, 1, unit, color);
                r(g, ox, oy, 4, 2, 1, 3, unit, color);
                r(g, ox, oy, 4, 4, 3, 1, unit, color);
            }
            case "parallel" -> {
                r(g, ox, oy, 1, 1, 2, 7, unit, color);
                r(g, ox, oy, 4, 1, 1, 7, unit, dim);
                r(g, ox, oy, 6, 1, 2, 7, unit, color);
            }
            case "gauge", "capacity" -> {
                r(g, ox, oy, 0, 5, 2, 4, unit, dim);
                r(g, ox, oy, 3, 3, 2, 6, unit, color);
                r(g, ox, oy, 6, 1, 2, 8, unit, color);
                r(g, ox, oy, 0, 8, 9, 1, unit, color);
            }
            case "rocket", "expand" -> {
                r(g, ox, oy, 5, 0, 4, 1, unit, color);
                r(g, ox, oy, 7, 1, 2, 1, unit, color);
                r(g, ox, oy, 8, 2, 1, 2, unit, color);
                r(g, ox, oy, 6, 2, 1, 1, unit, color);
                r(g, ox, oy, 5, 3, 1, 1, unit, color);
                r(g, ox, oy, 4, 4, 1, 1, unit, color);
                r(g, ox, oy, 3, 5, 1, 1, unit, color);
                r(g, ox, oy, 2, 6, 1, 1, unit, color);
                r(g, ox, oy, 0, 7, 2, 1, unit, color);
                r(g, ox, oy, 0, 8, 9, 1, unit, dim);
            }
            case "target", "focus" -> {
                r(g, ox, oy, 2, 1, 5, 1, unit, color);
                r(g, ox, oy, 2, 7, 5, 1, unit, color);
                r(g, ox, oy, 1, 2, 1, 5, unit, color);
                r(g, ox, oy, 7, 2, 1, 5, unit, color);
                r(g, ox, oy, 4, 0, 1, 2, unit, color);
                r(g, ox, oy, 4, 7, 1, 2, unit, color);
                r(g, ox, oy, 0, 4, 2, 1, unit, color);
                r(g, ox, oy, 7, 4, 2, 1, unit, color);
                r(g, ox, oy, 3, 3, 3, 3, unit, color);
            }
            case "warning" -> {
                r(g, ox, oy, 4, 0, 1, 2, unit, color);
                r(g, ox, oy, 3, 2, 3, 2, unit, color);
                r(g, ox, oy, 2, 4, 5, 2, unit, color);
                r(g, ox, oy, 1, 6, 7, 2, unit, color);
                r(g, ox, oy, 0, 8, 9, 1, unit, color);
                r(g, ox, oy, 4, 3, 1, 3, unit, 0xff0b141f);
                r(g, ox, oy, 4, 7, 1, 1, unit, 0xff0b141f);
            }
            case "check" -> {
                r(g, ox, oy, 1, 4, 1, 2, unit, color);
                r(g, ox, oy, 2, 5, 1, 2, unit, color);
                r(g, ox, oy, 3, 6, 1, 2, unit, color);
                r(g, ox, oy, 4, 5, 1, 2, unit, color);
                r(g, ox, oy, 5, 4, 1, 2, unit, color);
                r(g, ox, oy, 6, 3, 1, 2, unit, color);
                r(g, ox, oy, 7, 2, 1, 2, unit, color);
            }
            case "eye" -> {
                r(g, ox, oy, 2, 2, 5, 1, unit, color);
                r(g, ox, oy, 2, 6, 5, 1, unit, color);
                r(g, ox, oy, 1, 3, 1, 1, unit, color); r(g, ox, oy, 7, 3, 1, 1, unit, color);
                r(g, ox, oy, 0, 4, 1, 1, unit, color); r(g, ox, oy, 8, 4, 1, 1, unit, color);
                r(g, ox, oy, 1, 5, 1, 1, unit, color); r(g, ox, oy, 7, 5, 1, 1, unit, color);
                r(g, ox, oy, 3, 3, 3, 3, unit, color);
            }
            case "collapse", "layers" -> {
                r(g, ox, oy, 1, 1, 7, 2, unit, color);
                r(g, ox, oy, 1, 4, 7, 2, unit, dim);
                r(g, ox, oy, 1, 7, 7, 1, unit, dim);
            }
            case "wrench", "config" -> {
                r(g, ox, oy, 3, 0, 3, 1, unit, color);
                r(g, ox, oy, 3, 8, 3, 1, unit, color);
                r(g, ox, oy, 0, 3, 1, 3, unit, color);
                r(g, ox, oy, 8, 3, 1, 3, unit, color);
                r(g, ox, oy, 1, 1, 7, 7, unit, color);
                r(g, ox, oy, 3, 3, 3, 3, unit, 0xff0e1b27);
            }
            case "coil", "flame" -> {
                r(g, ox, oy, 1, 1, 7, 1, unit, color);
                r(g, ox, oy, 7, 2, 1, 2, unit, color);
                r(g, ox, oy, 1, 4, 7, 1, unit, color);
                r(g, ox, oy, 1, 5, 1, 2, unit, color);
                r(g, ox, oy, 1, 7, 7, 1, unit, color);
            }
            case "filter" -> {
                r(g, ox, oy, 0, 1, 9, 1, unit, color);
                r(g, ox, oy, 1, 2, 7, 1, unit, color);
                r(g, ox, oy, 2, 3, 5, 1, unit, color);
                r(g, ox, oy, 3, 4, 3, 2, unit, color);
                r(g, ox, oy, 4, 6, 1, 3, unit, color);
            }
            case "copy" -> {
                r(g, ox, oy, 0, 0, 6, 1, unit, dim);
                r(g, ox, oy, 0, 0, 1, 6, unit, dim);
                r(g, ox, oy, 3, 3, 6, 6, unit, color);
                r(g, ox, oy, 4, 4, 4, 4, unit, 0xff0e1b27);
                r(g, ox, oy, 5, 5, 2, 1, unit, color);
                r(g, ox, oy, 5, 7, 2, 1, unit, color);
            }
            case "export" -> {
                r(g, ox, oy, 4, 0, 1, 6, unit, color);
                r(g, ox, oy, 3, 1, 3, 1, unit, color);
                r(g, ox, oy, 2, 2, 5, 1, unit, color);
                r(g, ox, oy, 1, 5, 1, 3, unit, color);
                r(g, ox, oy, 7, 5, 1, 3, unit, color);
                r(g, ox, oy, 1, 7, 7, 1, unit, color);
            }
            case "import" -> {
                r(g, ox, oy, 4, 0, 1, 6, unit, color);
                r(g, ox, oy, 2, 4, 5, 1, unit, color);
                r(g, ox, oy, 3, 5, 3, 1, unit, color);
                r(g, ox, oy, 1, 5, 1, 3, unit, color);
                r(g, ox, oy, 7, 5, 1, 3, unit, color);
                r(g, ox, oy, 1, 7, 7, 1, unit, color);
            }
            case "trash", "clear" -> {
                r(g, ox, oy, 3, 0, 3, 1, unit, color);
                r(g, ox, oy, 1, 1, 7, 1, unit, color);
                r(g, ox, oy, 2, 2, 1, 7, unit, color);
                r(g, ox, oy, 6, 2, 1, 7, unit, color);
                r(g, ox, oy, 2, 8, 5, 1, unit, color);
                r(g, ox, oy, 4, 3, 1, 4, unit, dim);
            }
            case "lock" -> {
                r(g, ox, oy, 2, 0, 5, 1, unit, color);
                r(g, ox, oy, 2, 1, 1, 3, unit, color);
                r(g, ox, oy, 6, 1, 1, 3, unit, color);
                r(g, ox, oy, 1, 4, 7, 5, unit, color);
                r(g, ox, oy, 4, 6, 1, 2, unit, 0xff0e1b27);
            }
            case "star" -> {
                r(g, ox, oy, 4, 0, 1, 9, unit, color);
                r(g, ox, oy, 0, 4, 9, 1, unit, color);
                r(g, ox, oy, 2, 2, 5, 5, unit, color);
                r(g, ox, oy, 3, 3, 3, 3, unit, 0xffffffff);
            }
            case "tag" -> {
                r(g, ox, oy, 1, 1, 4, 1, unit, color);
                r(g, ox, oy, 1, 1, 1, 4, unit, color);
                r(g, ox, oy, 2, 2, 5, 5, unit, dim);
                r(g, ox, oy, 5, 2, 1, 1, unit, color);
                r(g, ox, oy, 6, 3, 1, 1, unit, color);
                r(g, ox, oy, 7, 4, 1, 2, unit, color);
                r(g, ox, oy, 2, 5, 1, 1, unit, color);
                r(g, ox, oy, 3, 6, 1, 1, unit, color);
                r(g, ox, oy, 4, 7, 3, 1, unit, color);
                r(g, ox, oy, 3, 3, 1, 1, unit, color);
            }
            case "book" -> {
                r(g, ox, oy, 1, 1, 7, 7, unit, color);
                r(g, ox, oy, 2, 2, 5, 5, unit, 0xff0e1b27);
                r(g, ox, oy, 4, 1, 1, 7, unit, color);
                r(g, ox, oy, 2, 3, 1, 1, unit, dim);
                r(g, ox, oy, 6, 3, 1, 1, unit, dim);
                r(g, ox, oy, 2, 5, 1, 1, unit, dim);
                r(g, ox, oy, 6, 5, 1, 1, unit, dim);
            }
            case "flow", "swap" -> {
                r(g, ox, oy, 0, 2, 7, 1, unit, color);
                r(g, ox, oy, 6, 1, 1, 3, unit, color);
                r(g, ox, oy, 7, 2, 1, 1, unit, color);
                r(g, ox, oy, 2, 6, 7, 1, unit, dim);
                r(g, ox, oy, 2, 5, 1, 3, unit, dim);
                r(g, ox, oy, 1, 6, 1, 1, unit, dim);
            }
            case "box", "crate" -> {
                r(g, ox, oy, 1, 1, 7, 7, unit, dim);
                r(g, ox, oy, 1, 1, 7, 1, unit, color);
                r(g, ox, oy, 1, 7, 7, 1, unit, color);
                r(g, ox, oy, 1, 1, 1, 7, unit, color);
                r(g, ox, oy, 7, 1, 1, 7, unit, color);
                r(g, ox, oy, 1, 4, 7, 1, unit, color);
                r(g, ox, oy, 4, 1, 1, 3, unit, color);
            }
            case "cpu" -> {
                r(g, ox, oy, 2, 2, 5, 5, unit, color);
                r(g, ox, oy, 3, 3, 3, 3, unit, 0xff0e1b27);
                r(g, ox, oy, 4, 4, 1, 1, unit, color);
                r(g, ox, oy, 3, 0, 1, 2, unit, dim); r(g, ox, oy, 5, 0, 1, 2, unit, dim);
                r(g, ox, oy, 3, 7, 1, 2, unit, dim); r(g, ox, oy, 5, 7, 1, 2, unit, dim);
                r(g, ox, oy, 0, 3, 2, 1, unit, dim); r(g, ox, oy, 0, 5, 2, 1, unit, dim);
                r(g, ox, oy, 7, 3, 2, 1, unit, dim); r(g, ox, oy, 7, 5, 2, 1, unit, dim);
            }
            case "info" -> {
                r(g, ox, oy, 4, 1, 1, 2, unit, color);
                r(g, ox, oy, 3, 4, 2, 1, unit, color);
                r(g, ox, oy, 4, 4, 1, 4, unit, color);
                r(g, ox, oy, 3, 7, 3, 1, unit, color);
            }
            case "peak" -> {
                r(g, ox, oy, 4, 1, 1, 2, unit, color);
                r(g, ox, oy, 3, 3, 3, 2, unit, color);
                r(g, ox, oy, 2, 5, 5, 2, unit, color);
                r(g, ox, oy, 1, 7, 7, 1, unit, color);
            }
            case "gen" -> {
                r(g, ox, oy, 2, 1, 5, 7, unit, dim);
                r(g, ox, oy, 3, 0, 3, 1, unit, color);
                r(g, ox, oy, 2, 1, 5, 1, unit, color);
                r(g, ox, oy, 2, 7, 5, 1, unit, color);
                r(g, ox, oy, 2, 1, 1, 7, unit, color);
                r(g, ox, oy, 6, 1, 1, 7, unit, color);
                r(g, ox, oy, 4, 3, 1, 3, unit, color);
                r(g, ox, oy, 3, 4, 3, 1, unit, color);
            }
            default -> {
                r(g, ox, oy, 2, 4, 5, 1, unit, color);
                r(g, ox, oy, 5, 2, 1, 5, unit, color);
                r(g, ox, oy, 6, 3, 1, 3, unit, color);
            }
        }
    }

    private static void r(GuiGraphics g, int ox, int oy, int x, int y, int w, int h, int unit, int c) {
        g.m_280509_(ox + x * unit, oy + y * unit, ox + (x + w) * unit, oy + (y + h) * unit, c);
    }
}
