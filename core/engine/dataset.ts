import { indexIngredients, applyWorldTags } from './materials';
import {
  machineRules,
  fixedTier,
  fusion,
  getTierForVoltage,
  getTierVoltage,
  laser, MAX_HATCH_AMPS,
  nativeAmps,
  nanoTier,
  retired,
} from './gtlPhysics';
const normalize = (s: string) => {
  for (let i = 0; i < s.length; i++) {
    if (s.charCodeAt(i) > 127) return s.normalize('NFKC').toLowerCase();
  }
  return s.toLowerCase();
};
import type {
  CatalogFluid,
  CatalogItem,
  CatalogMachine,
  CatalogRecipe,
  CatalogRecipeType,
  GtlCatalog,
  ResourceKind,
} from '../types/gtl';

export interface SearchableEntry {
  kind: 'item' | 'fluid';
  id: string;
  mod: string;
  name: string;
  normName: string;
  formula?: string;
  color?: string;
  searchBlob: string;
  recipeCount: number;
  usageCount: number;
}

export class GtlDataset {
  public readonly catalog: GtlCatalog;
  public readonly recipes: CatalogRecipe[];
  public readonly recipesById: Map<string, CatalogRecipe>;
  public readonly machinesById: Map<string, CatalogMachine>;
  public readonly machinesByRecipeType: Map<string, CatalogMachine[]>;
  public readonly recipesByOutput: Map<string, CatalogRecipe[]>;
  public readonly recipesByInput: Map<string, CatalogRecipe[]>;
  public readonly recipesByType: Map<string, CatalogRecipe[]>;
  private _searchableEntries: SearchableEntry[] | null = null;

  constructor(catalog: GtlCatalog, recipes: CatalogRecipe[]) {
    this.catalog = catalog;
    indexIngredients(catalog, recipes);
    this.recipes = recipes;
    this.recipesById = new Map();
    this.machinesById = new Map();
    this.machinesByRecipeType = new Map();
    this.recipesByOutput = new Map();
    this.recipesByInput = new Map();
    this.recipesByType = new Map();

    // Index machines
    const CONVERSION_MACHINES = new Set([
      'gtladditions:subatomic_transmutatioon_core',
      'gtceu:large_block_conversion_room',
      'gtceu:block_conversion_room',
    ]);
    const rawMachines = catalog.machines;
    for (let i = 0; i < rawMachines.length; i++) {
      // GTRecipeTypes.FURNACE_RECIPES proxies vanilla smelting. Keep the source ID
      // and include the alias in the machine model so validation and reload agree.
      const machine = machineRules(rawMachines[i]);
      const baseM = machine.types.includes('gtceu:electric_furnace') && !machine.types.includes('minecraft:smelting')
        ? { ...machine, types: [...machine.types, 'minecraft:smelting'] }
        : machine;
      const m =
        CONVERSION_MACHINES.has(baseM.id) && !baseM.types.includes('gtceu:em_resonance_conversion_field')
          ? { ...baseM, types: [...baseM.types, 'gtceu:em_resonance_conversion_field'] }
          : baseM;
      this.machinesById.set(m.id, m);
      const types = m.types;
      for (let j = 0; j < types.length; j++) {
        const rt = types[j];
        let list = this.machinesByRecipeType.get(rt);
        if (!list) {
          list = [];
          this.machinesByRecipeType.set(rt, list);
        }
        list.push(m);
      }
    }

    // Sort machines per recipe type: multiblocks first (higher tier / better first), then singleblocks
    for (const list of this.machinesByRecipeType.values()) {
      list.sort((a, b) => {
        if (a.multi !== b.multi) return a.multi ? -1 : 1;
        if (a.tier !== b.tier) return a.tier - b.tier;
        return a.n < b.n ? -1 : a.n > b.n ? 1 : 0;
      });
    }

    // Index recipes without per-recipe Set allocations: since recipes are unique and visited
    // sequentially, checking the tail entry deduplicates keys within the same recipe in O(1).
    const pushUnique = (map: Map<string, CatalogRecipe[]>, key: string, r: CatalogRecipe) => {
      let arr = map.get(key);
      if (!arr) {
        map.set(key, [r]);
      } else if (arr[arr.length - 1] !== r) {
        arr.push(r);
      }
    };

    for (let idx = 0; idx < recipes.length; idx++) {
      const r = recipes[idx];
      this.recipesById.set(r.id, r);
      let typeArr = this.recipesByType.get(r.t);
      if (!typeArr) {
        this.recipesByType.set(r.t, [r]);
      } else {
        typeArr.push(r);
      }

      const io = r.io;
      if (io) {
        for (let j = 0; j < io.length; j++) pushUnique(this.recipesByOutput, 'item:' + io[j].id, r);
      }
      const fo = r.fo;
      if (fo) {
        for (let j = 0; j < fo.length; j++) pushUnique(this.recipesByOutput, 'fluid:' + fo[j].id, r);
      }
      const ii = r.ii;
      if (ii) {
        for (let j = 0; j < ii.length; j++) {
          const inp = ii[j];
          pushUnique(this.recipesByInput, 'item:' + inp.id, r);
          const alts = inp.alts;
          if (alts) {
            for (let k = 0; k < alts.length; k++) pushUnique(this.recipesByInput, 'item:' + alts[k], r);
          }
        }
      }
      const fi = r.fi;
      if (fi) {
        for (let j = 0; j < fi.length; j++) pushUnique(this.recipesByInput, 'fluid:' + fi[j].id, r);
      }
    }
  }

  get searchableEntries(): SearchableEntry[] {
    if (this._searchableEntries) return this._searchableEntries;
    const entries: SearchableEntry[] = [];
    const items = this.catalog.items;
    for (const id in items) {
      const item = items[id];
      const k = 'item:' + id;
      const rCnt = this.recipesByOutput.get(k)?.length ?? 0;
      const uCnt = this.recipesByInput.get(k)?.length ?? 0;
      if (rCnt === 0 && uCnt === 0) continue;
      const name = item.n || id;
      const normName = normalize(name);
      const colon = id.indexOf(':');
      const formula = item.f;
      entries.push({
        kind: 'item',
        id,
        mod: colon > 0 ? id.slice(0, colon) : '',
        name,
        normName,
        formula,
        color: item.c,
        searchBlob: formula ? normName + ' ' + id.toLowerCase() + ' ' + normalize(formula) : normName + ' ' + id.toLowerCase(),
        recipeCount: rCnt,
        usageCount: uCnt,
      });
    }
    const fluids = this.catalog.fluids;
    for (const id in fluids) {
      const fl = fluids[id];
      const k = 'fluid:' + id;
      const rCnt = this.recipesByOutput.get(k)?.length ?? 0;
      const uCnt = this.recipesByInput.get(k)?.length ?? 0;
      if (rCnt === 0 && uCnt === 0) continue;
      const name = fl.n || id;
      const normName = normalize(name);
      const colon = id.indexOf(':');
      const formula = fl.f;
      entries.push({
        kind: 'fluid',
        id,
        mod: colon > 0 ? id.slice(0, colon) : '',
        name,
        normName,
        formula,
        color: fl.c,
        searchBlob: formula ? normName + ' ' + id.toLowerCase() + ' ' + normalize(formula) : normName + ' ' + id.toLowerCase(),
        recipeCount: rCnt,
        usageCount: uCnt,
      });
    }

    entries.sort((a, b) => b.recipeCount + b.usageCount - (a.recipeCount + a.usageCount));
    this._searchableEntries = entries;
    return entries;
  }

  getItem(id: string): CatalogItem | undefined {
    return this.catalog.items[id];
  }

  getFluid(id: string): CatalogFluid | undefined {
    return this.catalog.fluids[id];
  }

  getResourceName(kind: ResourceKind, id: string): string {
    if (kind === 'power') return '电力 (EU/t)';
    if (kind === 'fluid') return this.catalog.fluids[id]?.n ?? id.split(':').pop() ?? id;
    return this.catalog.items[id]?.n ?? id.split(':').pop() ?? id;
  }

  getResourceFormula(kind: ResourceKind, id: string): string | undefined {
    if (kind === 'fluid') return this.catalog.fluids[id]?.f;
    if (kind === 'item') return this.catalog.items[id]?.f;
    return undefined;
  }

  getRecipeType(id: string): CatalogRecipeType | undefined {
    return this.catalog.recipeTypes[id];
  }

  getRecipeTypeName(id: string): string {
    if (id === 'minecraft:crafting') return '工作台合成';
    if (id === 'minecraft:smelting') return '熔炉烧炼';
    return this.catalog.recipeTypes[id]?.n ?? id.split(':').pop() ?? id;
  }

  getMachinesForRecipeType(recipeTypeId: string): CatalogMachine[] {
    return this.machinesByRecipeType.get(recipeTypeId) ?? [];
  }

  candidates(r: CatalogRecipe, maxTier = 14) {
    const power = r.eu ?? r.eup ?? 0;
    const rt = Number(r.data?.euTier ?? getTierForVoltage(power));
    const maxV = getTierVoltage(maxTier);
    const baseList = this.getMachinesForRecipeType(r.t).filter((m) => {
      if (retired(m) || m.tier > maxTier || rt > maxTier) return false;
      if (m.ocProfile === 'steam') return rt <= (m.multi ? 2 : 1);
      if (fixedTier(m)) {
        if (m.tier < rt) return false;
        if (!fusion(m) && m.ocProfile !== 'crafting' && power > getTierVoltage(m.tier) * nativeAmps(m))
          return false;
      }
      if (fusion(m) && 160000000 * 2 ** (m.tier - 6) < Number(r.data?.eu_to_start)) return false;
      if (nanoTier(m) && nanoTier(m) < Number(r.data?.nano_forge_tier)) return false;
      if (m.id === 'gtladditions:subatomic_transmutatioon_core' && maxTier < 9) return false;
      if ((m.id === 'gtceu:block_conversion_room' || m.id === 'gtceu:large_block_conversion_room') && maxTier < 2)
        return false;
      return true;
    });
    const consumeEu = r.eu ?? 0;
    if (consumeEu <= 0) return baseList;
    const poweredList = baseList.filter((m) => {
      if (fixedTier(m) || !m.multi) return true;
      const maxAmps = laser(m) ? MAX_HATCH_AMPS : 64;
      return consumeEu <= maxV * maxAmps;
    });
    return poweredList.length > 0 ? poweredList : baseList;
  }
  getDefaultMachineForRecipe(r: CatalogRecipe, maxTier = 14): CatalogMachine | undefined {
    const list = this.candidates(r, maxTier);
    if (r.t === 'minecraft:smelting') return list.find(m => m.id === 'minecraft:furnace') ?? list[0];
    const reqTemp = Number(r.data?.ebf_temp || 0);
    if (r.t === 'gtceu:em_resonance_conversion_field') {
      return (
        list.find((m) => m.id === 'gtladditions:subatomic_transmutatioon_core') ??
        list.find((m) => m.id === 'gtceu:large_block_conversion_room') ??
        list[0]
      );
    }
    // Prefer DTPF or higher-capacity machines if standard EBF cannot reach recipe temperature (>96200K)
    return (
      list.find((m) => m.id === r.t && !(m.id === 'gtceu:electric_blast_furnace' && reqTemp > 96200)) ??
      list.find((m) => fusion(m) || nanoTier(m) > 0) ??
      list.find((m) => !m.multi && m.ocProfile !== 'steam') ??
      list.find((m) => m.ocProfile === 'gcym') ??
      list.find((m) => m.ocProfile !== 'steam') ??
      list[0]
    );
  }

  getRecipesProducing(kind: 'item' | 'fluid', id: string): CatalogRecipe[] {
    return this.recipesByOutput.get(`${kind}:${id}`) ?? [];
  }

  getRecipesUsing(kind: 'item' | 'fluid', id: string): CatalogRecipe[] {
    return this.recipesByInput.get(`${kind}:${id}`) ?? [];
  }

  applyLiveTags(tagMap: Record<string, string[]>): number {
    const added = applyWorldTags(this.catalog, this.recipes, this.recipesByInput, tagMap);
    if (added > 0) {
      this._searchableEntries = null;
      this.lastSearch = undefined;
    }
    return added;
  }

  // A dataset is immutable. Keep only the last query, so switching kinds or
  // paging never rescans the catalog or retains a history of user searches.
  private lastSearch?: { raw: string; all: SearchableEntry[]; item: SearchableEntry[]; fluid: SearchableEntry[] };

  searchResources(query: string, filterKind: 'all' | 'item' | 'fluid' = 'all', limit = 180) {
    return this.searchPage(query, filterKind, 0, limit).rows;
  }

  searchPage(query: string, kind: 'all' | 'item' | 'fluid', page: number, size: number) {
    const raw = normalize(query.trim());
    if (this.lastSearch?.raw !== raw) {
      const all = this.matchResources(raw);
      const item: SearchableEntry[] = [], fluid: SearchableEntry[] = [];
      for (const entry of all) (entry.kind === 'item' ? item : fluid).push(entry);
      this.lastSearch = { raw, all, item, fluid };
    }
    const matches = this.lastSearch[kind];
    size = Math.max(1, Math.trunc(size) || 1);
    const last = Math.max(0, Math.ceil(matches.length / size) - 1);
    page = Math.min(last, Math.max(0, Math.trunc(page) || 0));
    return { total: matches.length, page, rows: matches.slice(page * size, (page + 1) * size) };
  }

  private matchResources(raw: string): SearchableEntry[] {
    if (!raw) return this.searchableEntries;
    // Support GTL 1.4.5.5 terminal exact search prefix `=name` and JEI `@mod` filter
    const exactMode = raw.startsWith('=') && raw.length > 1;
    const cleaned = exactMode ? raw.slice(1).trim() : raw;
    const tokens = cleaned ? cleaned.split(/\s+/).filter(Boolean) : [];
    const exact: SearchableEntry[] = [], prefix: SearchableEntry[] = [], other: SearchableEntry[] = [];

    for (const entry of this.searchableEntries) {
      if (exactMode) {
        if (entry.normName !== cleaned && entry.id.toLowerCase() !== cleaned) continue;
      } else if (tokens.length > 0) {
        let match = true;
        for (const tok of tokens) {
          if (tok.startsWith('@') && tok.length > 1) {
            if (!entry.mod.includes(tok.slice(1))) {
              match = false;
              break;
            }
            continue;
          }
          if (
            !entry.searchBlob.includes(tok) &&
            !(tok === 'ptfe' && entry.id.includes('polytetrafluoroethylene'))
          ) {
            match = false;
            break;
          }
        }
        if (!match) continue;
      }
      // Entries already have popularity order. Stable buckets preserve it within each rank.
      if (exactMode || entry.normName === cleaned) exact.push(entry);
      else if (entry.normName.startsWith(cleaned)) prefix.push(entry);
      else other.push(entry);
    }
    return exact.concat(prefix, other);
  }
}

export async function loadGtlDataset(): Promise<GtlDataset> {
  const [catRes, recRes] = await Promise.all([
    fetch('/data/gtl-catalog.json'),
    fetch('/data/gtl-recipes.json'),
  ]);
  if (!catRes.ok || !recRes.ok) {
    throw new Error(`加载 GTL 1.4.5.5 数据集失败 (HTTP ${catRes.status}/${recRes.status})`);
  }
  const catalog = (await catRes.json()) as GtlCatalog;
  const recipes = (await recRes.json()) as CatalogRecipe[];
  return new GtlDataset(catalog, recipes);
}
