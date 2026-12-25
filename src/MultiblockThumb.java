package gtl.planner;

import com.gregtechceu.gtceu.api.machine.MachineDefinition;
import com.gregtechceu.gtceu.api.machine.MultiblockMachineDefinition;
import com.gregtechceu.gtceu.api.pattern.MultiblockShapeInfo;
import com.gregtechceu.gtceu.api.registry.GTRegistries;
import com.lowdragmc.lowdraglib.utils.BlockInfo;
import java.util.*;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraftforge.fml.ModList;
import net.minecraftforge.registries.ForgeRegistries;

/**
 * Renders unified single-block machine icons for all cards:
 * - Singleblock machines render their own block item.
 * - Multiblock machines render their controller block item (主机方块).
 * Also caches lightweight multiblock structure metadata (dimensions & coil block counts)
 * from GTCEu pattern shapes without offscreen FBO baking.
 */
final class MultiblockThumb {

    private static final int MAX_INSPECTS_PER_FRAME = 8;

    static final class MachineMeta {
        final boolean multiblock;
        final int sizeX, sizeY, sizeZ;
        final int coilBlocks;

        MachineMeta(boolean multiblock, int sizeX, int sizeY, int sizeZ, int coilBlocks) {
            this.multiblock = multiblock;
            this.sizeX = sizeX;
            this.sizeY = sizeY;
            this.sizeZ = sizeZ;
            this.coilBlocks = coilBlocks;
        }
    }

    private static final Map<String, MachineMeta> META_CACHE = new HashMap<>();
    private static final Map<String, ItemStack> ITEM_CACHE = new HashMap<>();
    private static final Set<String> PENDING_META = new LinkedHashSet<>();

    static boolean isGtceuLoaded() {
        try {
            return ModList.get().isLoaded("gtceu");
        } catch (Throwable t) {
            return false;
        }
    }

    static ItemStack resolveItem(String id) {
        if (id == null || id.isEmpty()) return ItemStack.f_41583_;
        return ITEM_CACHE.computeIfAbsent(id, k -> {
            String clean = k.startsWith("item:") ? k.substring(5) : k;
            ResourceLocation rl = ResourceLocation.m_135820_(clean);
            if (rl != null && ForgeRegistries.ITEMS.containsKey(rl)) {
                ItemStack stack = new ItemStack(ForgeRegistries.ITEMS.getValue(rl));
                if (!stack.m_41619_()) return stack;
            }
            if (rl != null && isGtceuLoaded()) {
                try {
                    MachineDefinition def = GTRegistries.MACHINES.get(rl);
                    if (def != null) {
                        ItemStack stack = def.asStack();
                        if (stack != null && !stack.m_41619_()) return stack;
                    }
                } catch (Throwable ignored) {
                }
            }
            return ItemStack.f_41583_;
        });
    }

    /**
     * Populates lightweight multiblock metadata (dimensions & coil counts) for recently rendered machines.
     */
    static void processPendingBakes() {
        if (PENDING_META.isEmpty() || !isGtceuLoaded()) return;
        int done = 0;
        var it = PENDING_META.iterator();
        while (it.hasNext() && done < MAX_INSPECTS_PER_FRAME) {
            String id = it.next();
            it.remove();
            if (META_CACHE.containsKey(id)) continue;
            META_CACHE.put(id, inspectMeta(id));
            done++;
        }
    }

    private static MachineMeta inspectMeta(String machineId) {
        try {
            ResourceLocation rl = ResourceLocation.m_135820_(machineId);
            if (rl == null) return new MachineMeta(false, 1, 1, 1, 0);
            MachineDefinition def = GTRegistries.MACHINES.get(rl);
            if (!(def instanceof MultiblockMachineDefinition multi)) {
                return new MachineMeta(false, 1, 1, 1, 0);
            }
            List<MultiblockShapeInfo> shapes = multi.getMatchingShapes();
            if (shapes == null || shapes.isEmpty()) {
                return new MachineMeta(true, 1, 1, 1, 0);
            }
            BlockInfo[][][] blocks = shapes.get(0).getBlocks();
            if (blocks == null || blocks.length == 0 || blocks[0].length == 0 || blocks[0][0].length == 0) {
                return new MachineMeta(true, 1, 1, 1, 0);
            }
            int sx = blocks.length, sy = blocks[0].length, sz = blocks[0][0].length;
            int coilBlocks = 0;
            for (int x = 0; x < sx; x++) {
                for (int y = 0; y < sy; y++) {
                    for (int z = 0; z < sz; z++) {
                        BlockInfo info = blocks[x][y][z];
                        if (info == null) continue;
                        BlockState st = info.getBlockState();
                        if (st == null || st.m_60795_()) continue;
                        ResourceLocation bid = ForgeRegistries.BLOCKS.getKey(st.m_60734_());
                        if (bid != null && bid.m_135815_().endsWith("_coil_block")) {
                            coilBlocks++;
                        }
                    }
                }
            }
            return new MachineMeta(true, sx, sy, sz, coilBlocks);
        } catch (Throwable t) {
            return new MachineMeta(false, 1, 1, 1, 0);
        }
    }

    static String sizeSummary(String machineId) {
        MachineMeta m = META_CACHE.get(machineId);
        if (m == null || !m.multiblock) return "";
        return m.sizeX + "×" + m.sizeY + "×" + m.sizeZ;
    }

    static int coilBlockCount(String machineId) {
        MachineMeta m = META_CACHE.get(machineId);
        if (m == null && isGtceuLoaded() && machineId != null && !machineId.isEmpty()) {
            m = inspectMeta(machineId);
            META_CACHE.put(machineId, m);
        }
        return (m != null && m.coilBlocks > 0) ? m.coilBlocks : 0;
    }

    static Map<String, Integer> knownCoilCounts() {
        Map<String, Integer> map = new HashMap<>();
        for (var e : META_CACHE.entrySet()) {
            if (e.getValue() != null && e.getValue().coilBlocks > 0) {
                map.put(e.getKey(), e.getValue().coilBlocks);
            }
        }
        return map;
    }

    /**
     * Renders a crisp single-block icon (singleblock machine or multiblock controller block)
     * centered inside (x, y, boxSize).
     */
    static void renderThumbnail(GuiGraphics g, String machineId, int x, int y, int boxSize) {
        if (machineId == null || machineId.isEmpty()) return;
        if (!META_CACHE.containsKey(machineId) && isGtceuLoaded()) {
            PENDING_META.add(machineId);
        }
        ItemStack stack = resolveItem(machineId);
        if (stack.m_41619_()) {
            g.m_280509_(x + 6, y + 6, x + boxSize - 6, y + boxSize - 6, 0xff3b5d72);
            return;
        }
        var pose = g.m_280168_();
        float pad = Math.max(4.0f, boxSize * 0.12f);
        float scale = (boxSize - pad) / 16.0f;
        pose.m_85836_();
        pose.m_85837_(x + (boxSize - 16.0f * scale) * 0.5f, y + (boxSize - 16.0f * scale) * 0.5f, 0);
        pose.m_85841_(scale, scale, 1.0f);
        g.m_280480_(stack, 0, 0);
        pose.m_85849_();
    }
}
