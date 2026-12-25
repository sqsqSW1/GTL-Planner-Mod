import { structures } from '../engine/structures';
import { getHatchCatalog, linkedPower } from '../engine/hatches';
import { markFeedback } from '../engine/layout';
import type { SavedPlan } from '../types/gtl';
import type { GtlDataset } from '../engine/dataset';
import { resolveInputs } from '../engine/materials';
import { fixedTier, GTL_COILS, MAX_VALID_AMPS, nativeAmps } from '../engine/gtlPhysics';

function check(test: unknown, msg: string): asserts test {
  if (!test) throw Error(msg);
}
const text = (v: unknown) => typeof v === 'string' && v.length > 0;
const int = (v: number, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(v) && v >= min && v <= max;
const rate = (v: number) => Number.isFinite(v) && v >= 0;
const resource = (k: string) => typeof k === 'string' && /^(item|fluid):.+/.test(k);

export function validatePlan(p: SavedPlan, ds: GtlDataset, legacy = false): SavedPlan {
  check(
    p && text(p.id) && text(p.name) && Array.isArray(p.nodes) && Array.isArray(p.edges),
    '方案名称、节点或连线格式无效',
  );
  check(p.version == null || [1, 2, 3].includes(p.version), '不支持的方案版本');
  check(p.description == null || typeof p.description === 'string', '方案描述格式无效');
  check(
    int(p.maxTier ?? 14, 0, 14) &&
      (p.strictEdges == null || typeof p.strictEdges === 'boolean') &&
      (p.solveMode == null || ['balance', 'capacity'].includes(p.solveMode)),
    '科技阶段或配平模式错误',
  );
  check(
    !p.supply ||
      (typeof p.supply === 'object' &&
        Object.entries(p.supply).every(
          ([k, v]) => resource(k) && ['internal', 'auto', 'external'].includes(v),
        )),
    '供料模式错误',
  );
  const ids = new Set<string>(),
    ports = new Set<string>();
  const port = (id: string, side: string, k: string) => ports.add(id + '\0' + side + '\0' + k);
  for (const n of p.nodes) {
    const d = n?.data;
    check(
      d &&
        text(n.id) &&
        !ids.has(n.id) &&
        n.type === d.nodeType + 'Node' &&
        Number.isFinite(n.position?.x) &&
        Number.isFinite(n.position?.y),
      '节点缺失、重复或位置无效',
    );
    ids.add(n.id);
    if (d.nodeType === 'machine') {
      const r = ds.recipesById.get(d.recipeId);
      // Up to 0.1.2 all vanilla cooking recipes were assigned to the furnace.
      if (d.machineId === 'minecraft:furnace' && r) {
        if (r.t === 'minecraft:blasting') d.machineId = 'minecraft:blast_furnace';
        if (r.t === 'minecraft:smoking') d.machineId = 'minecraft:smoker';
        if (r.t === 'minecraft:campfire_cooking') d.machineId = 'minecraft:campfire';
      }
      const m = ds.machinesById.get(d.machineId);
      check(r && m && m.types.includes(r.t), '机型或配方不匹配 ' + d.recipeId);
      check(
        d.customLabel == null || typeof d.customLabel === 'string',
        '机器标签无效',
      );
      check(
        d.collapsed == null || typeof d.collapsed === 'boolean',
        '机器折叠状态无效',
      );
      if (legacy && fixedTier(m)) {
        d.voltageTier = m.tier;
        d.amps = nativeAmps(m);
        d.parallelLimit = 1;
      }
      if (legacy) {
        d.ocModeOverride = 'auto';
        d.subtickEnabled = true;
      }
      check(
        int(d.voltageTier, 0, 14) &&
          int(d.coilIndex, 0, GTL_COILS.length - 1) &&
          int(d.coilCount ?? 0, 0, 65536) &&
          int(d.amps, 1, MAX_VALID_AMPS) &&
          int(d.availableCrafts ?? 0, 0, 2147483647) &&
          int(d.parallelLimit, 1, 2147483647) &&
          (d.pinnedCount == null || rate(d.pinnedCount)) &&
          (d.builtCount == null || rate(d.builtCount)) &&
          (d.plannedCount == null || rate(d.plannedCount)) &&
          int(d.hatchCount ?? 1, 1, 2) &&
          (d.energyHatchId == null || typeof d.energyHatchId === 'string') &&
          int(d.energyHatchCount ?? 0, 0, Math.max(2,structures[m.id]?.[0]||0)) &&
          (d.laserHatchId == null || typeof d.laserHatchId === 'string') &&
          int(d.laserHatchCount ?? 0, 0, Math.max(1,structures[m.id]?.[1]||0)) &&
          (d.maintenanceHatchId == null || typeof d.maintenanceHatchId === 'string') &&
          int(d.maintenanceHatchCount ?? 0, 0, 1) &&
          (d.maintenanceDurationMultiplier == null ||
            (typeof d.maintenanceDurationMultiplier === 'number' &&
              Number.isFinite(d.maintenanceDurationMultiplier) &&
              d.maintenanceDurationMultiplier >= 0.01 &&
              d.maintenanceDurationMultiplier <= 15)) &&
          int(d.fusionHatches ?? 16, 1, 16) &&
          int(d.labUpgrade ?? 0, 0, 3) &&
          (d.pcbSwarm == null || ['gold', 'vibranium'].includes(d.pcbSwarm)) &&
          int(d.swarmCount ?? 1, 1, 64) &&
          int(d.availableCwu ?? 1, 1) &&
          int(d.steamOC ?? -1, -1, 4) &&
          int(d.elevatorTier ?? 8, 8, 14) &&
          int(d.moduleTier ?? 1, 1, 7) &&
          int(d.robotCount ?? 0, 0, 64) &&
          int(d.batchSize ?? 1, 1) &&
          int(d.minimumTicks ?? 20, 10, 200) &&
          int(d.extraThreads ?? 0, 0, 2147483519) &&
          int(d.astralArrays ?? 0, 0, 185) &&
          int(d.astralArrayCount ?? 0, 0, 42432) &&
          [d.heatCapacitor, d.oxygenBoost, d.allowEstimate].every(
            (v) => v == null || typeof v === 'boolean',
          ) &&
          int(d.rotorPower ?? 1, 1) &&
          int(d.rotorEfficiency ?? 1, 1),
        '机器参数不合法',
      );
      const hc = getHatchCatalog(ds.catalog);
      for (const cat of ['energy','laser'] as const) {
        const capMax = Math.max(cat==='energy'?2:1,structures[m.id]?.[cat==='energy'?0:1]||0);
        const slots = cat === 'energy' ? d.energyHatches : d.laserHatches;
        if (slots != null) {
          check(Array.isArray(slots), '仓室列表无效');
          let sum = 0;
          for (const s of slots) {
            check(s && typeof s.id === 'string' && int(s.count, 1, capMax) && hc.byId.get(s.id)?.category === cat, '仓室列表项无效');
            sum += s.count;
          }
          check(sum <= capMax, '仓室数量超出上限');
        }
        const src = cat === 'energy' ? d.energyLinked : d.laserLinked;
        if (src != null)
          check(!fixedTier(m) && int(src.count,1,capMax) &&
            hc.byId.get(src.id)?.category === cat, '同步仓室无效');
        const lslots = cat === 'energy' ? d.energyLinkedHatches : d.laserLinkedHatches;
        if (lslots != null) {
          check(!fixedTier(m) && Array.isArray(lslots), '同步仓室列表无效');
          let sum = 0;
          for (const s of lslots) {
            check(s && typeof s.id === 'string' && int(s.count, 1, capMax) && hc.byId.get(s.id)?.category === cat, '同步仓室列表项无效');
            sum += s.count;
          }
          check(sum <= capMax, '同步仓室数量超出上限');
        }
      }
      const supply = linkedPower(d);
      if (supply) check(d.amps === supply.amps && d.voltageTier === supply.tier &&
        d.hatchCount === supply.count, '同步供电参数不匹配');
      if (d.installedBaseline != null) {
        const ib = d.installedBaseline;
        check(
          typeof ib === 'object' &&
            text(ib.machineId) &&
            int(ib.voltageTier, 0, 14) &&
            int(ib.amps, 1, MAX_VALID_AMPS) &&
            int(ib.parallelLimit, 1, 2147483647) &&
            int(ib.coilIndex, 0, GTL_COILS.length - 1) &&
            int(ib.coilCount ?? 0, 0, 65536) &&
            (ib.energyHatchId == null || typeof ib.energyHatchId === 'string') &&
            int(ib.energyHatchCount ?? 0, 0, 32) &&
            (ib.laserHatchId == null || typeof ib.laserHatchId === 'string') &&
            int(ib.laserHatchCount ?? 0, 0, 32) &&
            (ib.maintenanceHatchId == null || typeof ib.maintenanceHatchId === 'string') &&
            int(ib.maintenanceHatchCount ?? 0, 0, 1) &&
            (ib.maintenanceDurationMultiplier == null ||
              (typeof ib.maintenanceDurationMultiplier === 'number' &&
                Number.isFinite(ib.maintenanceDurationMultiplier) &&
                ib.maintenanceDurationMultiplier >= 0.01 &&
                ib.maintenanceDurationMultiplier <= 15)),
          '已装基线配置不合法',
        );
      }
      for (const [index, id] of Object.entries(d.inputChoices ?? {}))
        check(r.ii?.[Number(index)]?.alts?.includes(id), '无效的替代材料');
      const actual = resolveInputs(r, d)!;
      for (const [side, kind, ings] of [
        ['in', 'item', actual.ii],
        ['in', 'fluid', r.fi],
        ['out', 'item', r.io],
        ['out', 'fluid', r.fo],
      ] as const)
        for (const ing of ings ?? []) if (ing.ch !== 0) port(n.id, side, kind + ':' + ing.id);
      if (m.id.includes('antientropy')) port(n.id, 'in', 'item:kubejs:dust_cryotheum');
      if (m.id.includes('space_infinity_integrated'))
        port(n.id, 'in', 'fluid:gtceu:stellar_energy_rocket_fuel');
      if (m.ocProfile === 'steam') port(n.id, 'in', 'fluid:gtceu:steam');
      if (m.id.endsWith('_combustion_engine'))
        for (const k of ['lubricant', 'oxygen', 'liquid_oxygen']) port(n.id, 'in', 'fluid:gtceu:' + k);
      port(n.id, r.eup && !r.eu ? 'out' : 'in', 'power');
    } else if (d.nodeType === 'utility') {
      check(
        ['source', 'generator', 'target', 'sink'].includes(d.utilityKind) &&
          ['power', 'item', 'fluid'].includes(d.resourceKind) &&
          text(d.resourceId) &&
          rate(d.ratePerSec) &&
          (d.utilityKind === 'generator') === (d.resourceKind === 'power'),
        '非配方节点无效',
      );
      port(
        n.id,
        ['generator', 'source'].includes(d.utilityKind) ? 'out' : 'in',
        d.resourceKind === 'power' ? 'power' : d.resourceKind + ':' + d.resourceId,
      );
    } else
      check(
        d.nodeType === 'note' &&
          typeof d.body === 'string' &&
          typeof d.title === 'string' &&
          ['amber', 'cyan', 'emerald', 'rose', 'violet'].includes(d.color),
        '便签格式无效',
      );
  }
  for (const e of p.edges) {
    check(e?.data && text(e.id) && !ids.has(e.id) && e.source !== e.target, '连线格式无效');
    ids.add(e.id);
    const k = e.data.resourceKind === 'power' ? 'power' : e.data.resourceKind + ':' + e.data.resourceId;
    for (const [id, side, h] of [
      [e.source, 'out', e.sourceHandle],
      [e.target, 'in', e.targetHandle],
    ] as const)
      check(
        ports.has(id + '\0' + side + '\0' + k) && (!h || h === side + ':' + k),
        '连线端口或物料不匹配 ' + k,
      );
    e.sourceHandle = 'out:' + k;
    e.targetHandle = 'in:' + k;
  }
  p.targets ??= [];
  check(
    Array.isArray(p.targets) &&
      p.targets.every(
        (t) =>
          resource(t.key) &&
          t.key === t.resourceKind + ':' + t.resourceId &&
          rate(t.ratePerSec) &&
          ['output', 'input'].includes(t.mode),
      ),
    '目标格式无效',
  );
  check(
    !p.voidedResources || (Array.isArray(p.voidedResources) && p.voidedResources.every(resource)),
    '销毁列表错误',
  );
  check(
    p.expansionMeta == null ||
      (typeof p.expansionMeta === 'object' &&
        (p.expansionMeta.sourcePlanId == null || typeof p.expansionMeta.sourcePlanId === 'string') &&
        (p.expansionMeta.sourcePlanName == null || typeof p.expansionMeta.sourcePlanName === 'string') &&
        (p.expansionMeta.pendingBuild == null || typeof p.expansionMeta.pendingBuild === 'boolean') &&
        (p.expansionMeta.confirmReuseRemoved == null || typeof p.expansionMeta.confirmReuseRemoved === 'boolean') &&
        (p.expansionMeta.selectedCandidateId == null || typeof p.expansionMeta.selectedCandidateId === 'string') &&
        (p.expansionMeta.selectedCandidateLabel == null || typeof p.expansionMeta.selectedCandidateLabel === 'string')),
    '扩产元数据无效',
  );
  p.edges = markFeedback(p.edges);
  p.version = 3;
  return p;
}
