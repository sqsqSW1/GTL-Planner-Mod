package gtl.planner;

import com.gregtechceu.gtceu.api.machine.IMachineBlockEntity;
import com.gregtechceu.gtceu.api.machine.MachineDefinition;
import com.gregtechceu.gtceu.api.machine.MultiblockMachineDefinition;
import com.gregtechceu.gtceu.api.machine.feature.multiblock.IMultiController;
import com.gregtechceu.gtceu.api.pattern.MultiblockShapeInfo;
import com.gregtechceu.gtceu.api.registry.GTRegistries;
import com.lowdragmc.lowdraglib.client.scene.CameraEntity;
import com.lowdragmc.lowdraglib.client.scene.WorldSceneRenderer;
import com.lowdragmc.lowdraglib.utils.BlockInfo;
import com.lowdragmc.lowdraglib.utils.TrackedDummyWorld;
import com.mojang.blaze3d.pipeline.RenderTarget;
import com.mojang.blaze3d.pipeline.TextureTarget;
import com.mojang.blaze3d.platform.GlStateManager;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.Tesselator;
import com.mojang.blaze3d.vertex.VertexFormat;
import it.unimi.dsi.fastutil.longs.LongSet;
import it.unimi.dsi.fastutil.longs.LongSets;
import java.util.*;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraftforge.fml.ModList;
import net.minecraftforge.registries.ForgeRegistries;
import org.joml.Matrix4f;
import org.joml.Vector3f;
import org.lwjgl.opengl.GL11;
import org.lwjgl.opengl.GL30;

/**
 * Renders real, seamlessly formed GTCEu multiblock structures into cached 128x128
 * offscreen FBO textures via LDLib's WorldSceneRenderer + GTCEu's onStructureFormed().
 * Adjacent blocks fuse with real connected textures (CTM) and formed hatch appearances,
 * producing a single complete formed multiblock image (or controller-focused close-up
 * for gigantic structures) rather than separate disconnected blocks.
 */
final class MultiblockThumb {

    private static final int RES = 128;
    private static final int MAX_BAKES_PER_FRAME = 3;

    static final class BakedThumb {
        final boolean multiblock;
        final RenderTarget fbo;
        final int sizeX, sizeY, sizeZ;
        final int coilBlocks;

        BakedThumb(boolean multiblock, RenderTarget fbo, int sizeX, int sizeY, int sizeZ, int coilBlocks) {
            this.multiblock = multiblock;
            this.fbo = fbo;
            this.sizeX = sizeX;
            this.sizeY = sizeY;
            this.sizeZ = sizeZ;
            this.coilBlocks = coilBlocks;
        }
    }

    private static final class OffscreenScene extends WorldSceneRenderer {
        OffscreenScene(TrackedDummyWorld world) {
            super(world);
            this.camera = new Camera();
            this.cameraEntity = new CameraEntity(world);
        }

        void renderOnce(RenderTarget fbo) {
            int lastFbo = GL11.glGetInteger(GL30.GL_FRAMEBUFFER_BINDING);
            int[] lastVp = new int[4];
            GL11.glGetIntegerv(GL11.GL_VIEWPORT, lastVp);
            boolean wasScissor = GL11.glIsEnabled(GL11.GL_SCISSOR_TEST);
            if (wasScissor) RenderSystem.disableScissor();
            try {
                fbo.m_83931_(0f, 0f, 0f, 0f);
                fbo.m_83954_(Minecraft.f_91002_);
                fbo.m_83947_(true);
                super.render(new PoseStack(), 0, 0, RES, RES, -1, -1);
                fbo.m_83963_();
            } finally {
                GlStateManager._glBindFramebuffer(GL30.GL_FRAMEBUFFER, lastFbo);
                RenderSystem.viewport(lastVp[0], lastVp[1], lastVp[2], lastVp[3]);
                if (wasScissor) GL11.glEnable(GL11.GL_SCISSOR_TEST);
            }
        }
    }

    private static final Map<String, BakedThumb> CACHE = new HashMap<>();
    private static final Map<String, ItemStack> ITEM_CACHE = new HashMap<>();
    private static final Set<String> PENDING = new LinkedHashSet<>();

    static boolean isGtceuLoaded() {
        try {
            return ModList.get().isLoaded("gtceu") && ModList.get().isLoaded("ldlib");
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
                return new ItemStack(ForgeRegistries.ITEMS.getValue(rl));
            }
            return ItemStack.f_41583_;
        });
    }

    /**
     * Called once per frame BEFORE canvas scissor is enabled to bake up to
     * MAX_BAKES_PER_FRAME uncached multiblock textures cleanly offscreen.
     */
    static void processPendingBakes() {
        if (PENDING.isEmpty() || !isGtceuLoaded()) return;
        int done = 0;
        var it = PENDING.iterator();
        while (it.hasNext() && done < MAX_BAKES_PER_FRAME) {
            String id = it.next();
            it.remove();
            if (CACHE.containsKey(id)) continue;
            CACHE.put(id, bakeMultiblock(id));
            done++;
        }
    }

    private static BakedThumb bakeMultiblock(String machineId) {
        TrackedDummyWorld world = null;
        RenderTarget fbo = null;
        try {
            ResourceLocation rl = ResourceLocation.m_135820_(machineId);
            if (rl == null) return new BakedThumb(false, null, 1, 1, 1, 0);
            MachineDefinition def = GTRegistries.MACHINES.get(rl);
            if (!(def instanceof MultiblockMachineDefinition multi)) {
                return new BakedThumb(false, null, 1, 1, 1, 0);
            }
            List<MultiblockShapeInfo> shapes = multi.getMatchingShapes();
            if (shapes == null || shapes.isEmpty()) {
                return new BakedThumb(false, null, 1, 1, 1, 0);
            }
            BlockInfo[][][] blocks = shapes.get(0).getBlocks();
            if (blocks == null || blocks.length == 0 || blocks[0].length == 0 || blocks[0][0].length == 0) {
                return new BakedThumb(false, null, 1, 1, 1, 0);
            }
            int sx = blocks.length, sy = blocks[0].length, sz = blocks[0][0].length;

            world = new TrackedDummyWorld();
            Map<BlockPos, BlockInfo> blockMap = new LinkedHashMap<>();
            int coilBlocks = 0;
            for (int x = 0; x < sx; x++) {
                for (int y = 0; y < sy; y++) {
                    for (int z = 0; z < sz; z++) {
                        BlockInfo info = blocks[x][y][z];
                        if (info == null) continue;
                        BlockState st = info.getBlockState();
                        if (st == null || st.m_60795_()) continue;
                        blockMap.put(new BlockPos(x, y, z), info);
                        ResourceLocation bid = ForgeRegistries.BLOCKS.getKey(st.m_60734_());
                        if (bid != null && bid.m_135815_().endsWith("_coil_block")) {
                            coilBlocks++;
                        }
                    }
                }
            }
            if (blockMap.isEmpty()) {
                return new BakedThumb(false, null, sx, sy, sz, 0);
            }
            world.addBlocks(blockMap);

            // Locate controller and form the multiblock so casings/CTM/hatches fuse seamlessly
            IMultiController controller = null;
            BlockPos ctrlPos = null;
            for (BlockPos pos : blockMap.keySet()) {
                BlockEntity be = world.m_7702_(pos);
                if (be instanceof IMachineBlockEntity mbe && mbe.getMetaMachine() instanceof IMultiController ctrl) {
                    controller = ctrl;
                    ctrlPos = pos;
                    break;
                }
            }

            Set<BlockPos> renderPositions = new LinkedHashSet<>(blockMap.keySet());
            Direction front = Direction.NORTH;
            if (controller != null) {
                try {
                    if (controller.getPattern().checkPatternAt(controller.getMultiblockState(), true)) {
                        controller.onStructureFormed();
                    }
                    if (controller.isFormed()) {
                        LongSet mask = controller.getMultiblockState().getMatchContext()
                                .getOrDefault("renderMask", LongSets.EMPTY_SET);
                        if (!mask.isEmpty()) {
                            renderPositions.removeIf(p -> mask.contains(p.m_121878_()));
                        }
                    }
                    Direction f = controller.self().getFrontFacing();
                    if (f != null && f.m_122434_().m_122479_()) front = f;
                } catch (Throwable ignored) {
                }
            }

            // Compute camera framing: complete formed multiblock for standard sizes (<=7),
            // or hero close-up anchored on controller for gigantic endgame multiblocks (>7).
            Vector3f structCenter = new Vector3f(sx * 0.5f, sy * 0.5f, sz * 0.5f);
            float radius = 0.5f * (float) Math.sqrt(sx * sx + sy * sy + sz * sz);
            int maxDim = Math.max(sx, Math.max(sy, sz));

            Vector3f lookAt;
            float dist;
            float fov = 38.0f;
            float sinHalf = (float) Math.sin(Math.toRadians(fov * 0.5));
            if (maxDim <= 7 || ctrlPos == null) {
                lookAt = structCenter;
                dist = (radius / sinHalf) * 0.88f;
            } else {
                Vector3f ctrlCenter = new Vector3f(ctrlPos.m_123341_() + 0.5f, ctrlPos.m_123342_() + 0.5f, ctrlPos.m_123343_() + 0.5f);
                lookAt = new Vector3f(ctrlCenter).lerp(structCenter, 0.28f);
                dist = Math.min((radius / sinHalf) * 0.88f, 9.5f);
            }

            // 3/4 isometric camera facing the controller's front panel + side + slight top-down angle
            Direction right = front.m_122427_();
            Vector3f camDir = new Vector3f(
                    front.m_122429_() * 0.78f + right.m_122429_() * 0.54f,
                    0.50f,
                    front.m_122431_() * 0.78f + right.m_122431_() * 0.54f
            ).normalize();
            Vector3f eye = new Vector3f(lookAt).fma(dist, camDir);

            fbo = new TextureTarget(RES, RES, true, Minecraft.f_91002_);
            fbo.m_83936_(GL11.GL_LINEAR); // smooth anti-aliased downscaling onto cards

            OffscreenScene scene = new OffscreenScene(world);
            scene.setClearColor(0x00000000);
            scene.setFov(fov);
            scene.setCameraLookAt(eye, lookAt, new Vector3f(0f, 1f, 0f));
            scene.addRenderedBlocks(renderPositions, null);
            scene.renderOnce(fbo);

            return new BakedThumb(true, fbo, sx, sy, sz, coilBlocks);
        } catch (Throwable t) {
            if (fbo != null) {
                try { fbo.m_83930_(); } catch (Throwable ignored) {}
            }
            return new BakedThumb(false, null, 1, 1, 1, 0);
        } finally {
            if (world != null) {
                try { world.clear(); } catch (Throwable ignored) {}
            }
        }
    }

    static String sizeSummary(String machineId) {
        BakedThumb b = CACHE.get(machineId);
        if (b == null || !b.multiblock) return "";
        return b.sizeX + "×" + b.sizeY + "×" + b.sizeZ;
    }

    static int coilBlockCount(String machineId) {
        BakedThumb b = CACHE.get(machineId);
        return (b != null && b.coilBlocks > 0) ? b.coilBlocks : 0;
    }

    static Map<String, Integer> knownCoilCounts() {
        Map<String, Integer> map = new HashMap<>();
        for (var e : CACHE.entrySet()) {
            if (e.getValue() != null && e.getValue().coilBlocks > 0) {
                map.put(e.getKey(), e.getValue().coilBlocks);
            }
        }
        return map;
    }

    /**
     * Renders either the cached seamlessly-formed multiblock FBO texture (one quad blit)
     * or a crisp large singleblock 3D item model inside (x, y, boxSize).
     */
    static void renderThumbnail(GuiGraphics g, String machineId, int x, int y, int boxSize) {
        if (machineId == null || machineId.isEmpty()) return;
        BakedThumb b = CACHE.get(machineId);
        if (b == null && isGtceuLoaded()) {
            PENDING.add(machineId);
        }
        if (b != null && b.multiblock && b.fbo != null) {
            blitFbo(g.m_280168_(), b.fbo.m_83975_(), x, y, boxSize, boxSize);
            return;
        }

        // Singleblock machine (or fallback while queued for 1st bake): crisp large centered 3D block icon
        ItemStack stack = resolveItem(machineId);
        if (stack.m_41619_()) {
            g.m_280509_(x + 6, y + 6, x + boxSize - 6, y + boxSize - 6, 0xff3b5d72);
            return;
        }
        var pose = g.m_280168_();
        float scale = (boxSize - 6) / 16.0f;
        pose.m_85836_();
        pose.m_85837_(x + (boxSize - 16 * scale) * 0.5f, y + (boxSize - 16 * scale) * 0.5f, 0);
        pose.m_85841_(scale, scale, 1.0f);
        g.m_280480_(stack, 0, 0);
        pose.m_85849_();
    }

    private static void blitFbo(PoseStack pose, int texId, float x, float y, float w, float h) {
        RenderSystem.enableBlend();
        RenderSystem.defaultBlendFunc();
        RenderSystem.setShader(GameRenderer::m_172817_);
        RenderSystem.setShaderTexture(0, texId);
        RenderSystem.setShaderColor(1f, 1f, 1f, 1f);
        Matrix4f mat = pose.m_85850_().m_252922_();
        BufferBuilder buf = Tesselator.m_85913_().m_85915_();
        buf.m_166779_(VertexFormat.Mode.QUADS, DefaultVertexFormat.f_85817_);
        buf.m_252986_(mat, x + w, y + h, 0).m_7421_(1f, 0f).m_5752_();
        buf.m_252986_(mat, x + w, y, 0).m_7421_(1f, 1f).m_5752_();
        buf.m_252986_(mat, x, y, 0).m_7421_(0f, 1f).m_5752_();
        buf.m_252986_(mat, x, y + h, 0).m_7421_(0f, 0f).m_5752_();
        Tesselator.m_85913_().m_85914_();
    }
}
