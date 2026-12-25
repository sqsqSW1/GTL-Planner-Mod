package gtl.planner;

import appeng.api.stacks.AEItemKey;
import appeng.api.stacks.GenericStack;
import appeng.client.gui.me.items.PatternEncodingTermScreen;
import appeng.integration.modules.jeirei.EncodingHelper;
import appeng.menu.me.items.PatternEncodingTermMenu;
import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import java.util.*;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.StringTag;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.Style;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraftforge.client.event.ScreenEvent;
import net.minecraftforge.fml.ModList;
import net.minecraftforge.registries.ForgeRegistries;

/**
 * Client-side AE2 Pattern Encoding Terminal bridge.
 * Encodes a production plan's BOM (machines + energy/laser/maintenance hatches)
 * as an AE2 processing pattern whose output is a custom-named Written Book,
 * matching GTLCore's multiblock structure fake-book ordering workflow.
 */
final class Ae2OrderBridge {
    private static final int DEFAULT_MAX_INPUTS = 81;

    record OrderEntry(String id, String name, long count, String category) {}

    record OrderPreview(List<OrderEntry> entries, int itemTypes, long totalPieces, int slotsPerPage, int totalPages) {}

    record TransferResult(boolean ok, String message, int filledCount, int missingCount, int totalPages) {}

    static boolean isAe2Loaded() {
        try {
            return ModList.get().isLoaded("ae2");
        } catch (Throwable t) {
            return false;
        }
    }

    static boolean isPatternTerminal(Screen screen) {
        if (!isAe2Loaded() || screen == null) return false;
        try {
            return screen instanceof PatternEncodingTermScreen<?>;
        } catch (Throwable t) {
            return false;
        }
    }

    static boolean hasOpenPatternTerminal() {
        if (!isAe2Loaded()) return false;
        try {
            Minecraft mc = Minecraft.m_91087_();
            return mc != null && mc.f_91074_ != null && mc.f_91074_.f_36096_ instanceof PatternEncodingTermMenu;
        } catch (Throwable t) {
            return false;
        }
    }

    static int maxInputSlots() {
        if (!hasOpenPatternTerminal()) return DEFAULT_MAX_INPUTS;
        try {
            PatternEncodingTermMenu menu = (PatternEncodingTermMenu) Minecraft.m_91087_().f_91074_.f_36096_;
            int len = menu.getProcessingInputSlots().length;
            return len > 0 ? len : DEFAULT_MAX_INPUTS;
        } catch (Throwable t) {
            return DEFAULT_MAX_INPUTS;
        }
    }

    static void onScreenInit(ScreenEvent.Init.Post event) {
        if (!isAe2Loaded()) return;
        try {
            Screen screen = event.getScreen();
            if (!(screen instanceof PatternEncodingTermScreen<?> termScreen)) return;
            int bx = Math.max(4, termScreen.getGuiLeft() - 78);
            int by = Math.max(4, termScreen.getGuiTop() + 4);
            Button btn = Button.m_253074_(
                    Component.m_237113_("GTL订单"),
                    b -> BoardScreen.openOrderFromTerminal(termScreen)
            ).m_252987_(bx, by, 56, 18).m_253136_();
            event.addListener(btn);
        } catch (Throwable ignored) {
        }
    }

    static List<OrderEntry> collectOrderEntries(JsonArray bomItems) {
        Map<String, OrderEntry> merged = new LinkedHashMap<>();
        if (bomItems == null) return List.of();
        for (var el : bomItems) {
            if (!el.isJsonObject()) continue;
            JsonObject o = el.getAsJsonObject();
            String id = o.has("id") ? o.get("id").getAsString() : "";
            String name = o.has("name") ? o.get("name").getAsString() : id;
            String cat = o.has("category") ? o.get("category").getAsString() : "machine";
            long cnt = o.has("count") ? o.get("count").getAsLong() : 0;
            if (id.isEmpty() || cnt <= 0) continue;
            OrderEntry prev = merged.get(id);
            if (prev != null) {
                merged.put(id, new OrderEntry(id, prev.name(), prev.count() + cnt, prev.category()));
            } else {
                merged.put(id, new OrderEntry(id, name, cnt, cat));
            }
        }
        return new ArrayList<>(merged.values());
    }

    static OrderPreview previewOrder(JsonArray bomItems, int maxSlots) {
        List<OrderEntry> entries = collectOrderEntries(bomItems);
        int slots = Math.max(1, maxSlots > 0 ? maxSlots : DEFAULT_MAX_INPUTS);
        long pieces = 0;
        for (OrderEntry e : entries) pieces += e.count();
        int pages = entries.isEmpty() ? 0 : (entries.size() + slots - 1) / slots;
        return new OrderPreview(entries, entries.size(), pieces, slots, pages);
    }

    static ItemStack createOrderBook(String planName, List<OrderEntry> entries, int pageIdx, int totalPages) {
        return createOrderBook(planName, entries, pageIdx, totalPages, false);
    }

    static ItemStack createOrderBook(String planName, List<OrderEntry> entries, int pageIdx, int totalPages, boolean incremental) {
        ItemStack book = new ItemStack(Items.f_42615_); // Items.WRITTEN_BOOK (matches GTLCore MultiblockPatternEncoding)
        String cleanName = (planName == null || planName.isBlank()) ? "未命名产线" : planName.trim();
        String prefix = incremental ? "扩产订单: " : "产线订单: ";
        String title = totalPages > 1
                ? prefix + cleanName + " (" + (pageIdx + 1) + "/" + totalPages + ")"
                : prefix + cleanName;
        book.m_41714_(Component.m_237113_(title).m_130948_(Style.f_131099_.m_178520_(0xFC54FC)));

        CompoundTag tag = book.m_41784_();
        tag.m_128359_("title", title.length() > 32 ? title.substring(0, 32) : title);
        tag.m_128359_("author", "GTL Planner");
        ListTag pages = new ListTag();
        StringBuilder sb = new StringBuilder();
        sb.append(title).append("\n");
        int lines = 1;
        for (OrderEntry e : entries) {
            String line = e.count() + "x " + e.name() + "\n";
            if (lines >= 12) {
                pages.add(StringTag.m_129297_(Component.Serializer.m_130703_(Component.m_237113_(sb.toString()))));
                sb.setLength(0);
                lines = 0;
            }
            sb.append(line);
            lines++;
        }
        if (sb.length() > 0) {
            pages.add(StringTag.m_129297_(Component.Serializer.m_130703_(Component.m_237113_(sb.toString()))));
        }
        tag.m_128365_("pages", pages);
        return book;
    }

    static TransferResult fillPatternTerminal(String planName, JsonArray bomItems, int pageIndex, boolean autoEncode) {
        return fillPatternTerminal(planName, bomItems, pageIndex, autoEncode, false, true, "");
    }

    static TransferResult fillPatternTerminal(
            String planName,
            JsonArray bomItems,
            int pageIndex,
            boolean autoEncode,
            boolean incremental,
            boolean canConfirmOrder,
            String blockReason
    ) {
        if (!hasOpenPatternTerminal()) {
            return new TransferResult(false, "请先打开 ME 样板编码终端，再点击左侧「GTL订单」按钮写入样板。", 0, 0, 0);
        }
        if (!canConfirmOrder) {
            String msg = (blockReason == null || blockReason.isBlank())
                    ? "当前扩产清单尚未完备或新增为 0，不能直接写入确定订单。"
                    : blockReason;
            return new TransferResult(false, msg, 0, 0, 0);
        }
        try {
            List<OrderEntry> all = collectOrderEntries(bomItems);
            if (all.isEmpty()) {
                String emptyMsg = incremental
                        ? "本次扩产新增为 0（无需补造机器或部件），不生成空订单。"
                        : "当前产线暂无可下单的机器或仓室（建造台数为 0）。";
                return new TransferResult(false, emptyMsg, 0, 0, 0);
            }
            int slotsPerPage = Math.max(1, maxInputSlots());
            int totalPages = (all.size() + slotsPerPage - 1) / slotsPerPage;
            if (pageIndex < 0 || pageIndex >= totalPages) {
                return new TransferResult(false, "订单页码已失效，请重新打开清单。", 0, 0, totalPages);
            }
            int safePage = pageIndex;
            int from = safePage * slotsPerPage;
            int to = Math.min(all.size(), from + slotsPerPage);
            List<OrderEntry> slice = all.subList(from, to);

            List<List<GenericStack>> inputs = new ArrayList<>();
            int missing = 0;
            // Validate the entire order before changing any terminal slots.
            String firstMissing = null;
            for (int i = 0; i < all.size(); i++) {
                OrderEntry entry = all.get(i);
                ResourceLocation rl = ResourceLocation.m_135820_(entry.id());
                Item item = rl != null && ForgeRegistries.ITEMS.containsKey(rl) ? ForgeRegistries.ITEMS.getValue(rl) : null;
                AEItemKey key = item == null || item == Items.f_41852_ ? null : AEItemKey.of(new ItemStack(item));
                if (key == null) {
                    if (firstMissing == null) firstMissing = entry.id();
                    missing++;
                } else if (i >= from && i < to) {
                    inputs.add(List.of(new GenericStack(key, entry.count())));
                }
            }
            if (missing > 0) {
                return new TransferResult(false, "订单中有 " + missing + " 种物品不可用，未写入样板。请检查 " + firstMissing, 0, missing, totalPages);
            }

            ItemStack book = createOrderBook(planName, slice, safePage, totalPages, incremental);
            GenericStack output = GenericStack.fromItemStack(book);
            if (output == null) {
                return new TransferResult(false, "创建订单书物品失败。", 0, missing, totalPages);
            }

            PatternEncodingTermMenu menu = (PatternEncodingTermMenu) Minecraft.m_91087_().f_91074_.f_36096_;
            EncodingHelper.encodeProcessingRecipe(menu, inputs, List.of(output));
            if (autoEncode) {
                menu.encode();
            }
            String pageNote = totalPages > 1 ? " [第 " + (safePage + 1) + "/" + totalPages + " 页]" : "";
            String modeNote = incremental ? "扩产订单书" : "订单书";
            String verb = autoEncode ? "已填入并触发样板编码" : "已填入 ME 样板编码终端（处理模式）";
            return new TransferResult(true, verb + "：" + inputs.size() + " 种机器/仓室 → " + modeNote + pageNote, inputs.size(), missing, totalPages);
        } catch (Throwable t) {
            t.printStackTrace();
            return new TransferResult(false, "写入 AE2 样板失败：" + t.getMessage(), 0, 0, 0);
        }
    }
}
