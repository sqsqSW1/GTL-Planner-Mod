import { indexIngredients } from './materials';
import {
  machineRules,
  fixedTier,
  fusion,
  getTierForVoltage,
  getTierVoltage,
  laser,
  MAX_VALID_AMPS,
  nativeAmps,
  nanoTier,
  retired,
} from './gtlPhysics';
const normalize = (s: string) => s.normalize('NFKC').toLowerCase();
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
  public readonly searchableEntries: SearchableEntry[];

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
    for (const m of catalog.machines.map(machineRules)) {
      this.machinesById.set(m.id, m);
      for (const rt of m.types) {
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
        return a.n.localeCompare(b.n, 'zh-CN');
      });
    }

    // Index recipes
    const pushMap = (map: Map<string, CatalogRecipe[]>, key: string, r: CatalogRecipe) => {
      let arr = map.get(key);
      if (!arr) {
        arr = [];
        map.set(key, arr);
      }
      arr.push(r);
    };

    for (const r of recipes) {
      this.recipesById.set(r.id, r);
      pushMap(this.recipesByType, r.t, r);

      const seenOut = new Set<string>();
      for (const o of r.io ?? []) {
        const k = `item:${o.id}`;
        if (!seenOut.has(k)) {
          seenOut.add(k);
          pushMap(this.recipesByOutput, k, r);
        }
      }
      for (const o of r.fo ?? []) {
        const k = `fluid:${o.id}`;
        if (!seenOut.has(k)) {
          seenOut.add(k);
          pushMap(this.recipesByOutput, k, r);
        }
      }

      const seenIn = new Set<string>();
      for (const inp of r.ii ?? []) {
        const k = `item:${inp.id}`;
        if (!seenIn.has(k)) {
          seenIn.add(k);
          pushMap(this.recipesByInput, k, r);
        }
        if (inp.alts) {
          for (const alt of inp.alts) {
            const ak = `item:${alt}`;
            if (!seenIn.has(ak)) {
              seenIn.add(ak);
              pushMap(this.recipesByInput, ak, r);
            }
          }
        }
      }
      for (const inp of r.fi ?? []) {
        const k = `fluid:${inp.id}`;
        if (!seenIn.has(k)) {
          seenIn.add(k);
          pushMap(this.recipesByInput, k, r);
        }
      }
    }

    // Build searchable entries (only items/fluids that appear in at least one recipe, or GT items, sorted by relevance)
    const entries: SearchableEntry[] = [];
    for (const [id, item] of Object.entries(catalog.items)) {
      const k = `item:${id}`;
      const rCnt = this.recipesByOutput.get(k)?.length ?? 0;
      const uCnt = this.recipesByInput.get(k)?.length ?? 0;
      if (rCnt === 0 && uCnt === 0) continue;
      const name = item.n || id;
      entries.push({
        kind: 'item',
        id,
        mod: id.split(':')[0] || '',
        name,
        normName: normalize(name),
        formula: item.f,
        color: item.c,
        searchBlob: normalize(`${name} ${id} ${item.f ?? ''}`),
        recipeCount: rCnt,
        usageCount: uCnt,
      });
    }
    for (const [id, fl] of Object.entries(catalog.fluids)) {
      const k = `fluid:${id}`;
      const rCnt = this.recipesByOutput.get(k)?.length ?? 0;
      const uCnt = this.recipesByInput.get(k)?.length ?? 0;
      if (rCnt === 0 && uCnt === 0) continue;
      const name = fl.n || id;
      entries.push({
        kind: 'fluid',
        id,
        mod: id.split(':')[0] || '',
        name,
        normName: normalize(name),
        formula: fl.f,
        color: fl.c,
        searchBlob: normalize(`${name} ${id} ${fl.f ?? ''}`),
        recipeCount: rCnt,
        usageCount: uCnt,
      });
    }

    entries.sort((a, b) => b.recipeCount + b.usageCount - (a.recipeCount + a.usageCount));
    this.searchableEntries = entries;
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
      return true;
    });
    const consumeEu = r.eu ?? 0;
    if (consumeEu <= 0) return baseList;
    const poweredList = baseList.filter((m) => {
      if (fixedTier(m) || !m.multi) return true;
      const maxAmps = laser(m) ? MAX_VALID_AMPS : 64;
      const discount = m.ocProfile === 'gcym' ? 0.8 : m.ocProfile === 'processing_plant' ? 0.9 : 1;
      return Math.floor(consumeEu * discount) <= maxV * maxAmps;
    });
    return poweredList.length > 0 ? poweredList : baseList;
  }
  getDefaultMachineForRecipe(r: CatalogRecipe, maxTier = 14): CatalogMachine | undefined {
    const list = this.candidates(r, maxTier);
    const reqTemp = Number(r.data?.ebf_temp || 0);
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

  searchResources(
    query: string,
    filterKind: 'all' | 'item' | 'fluid' = 'all',
    limit = 180,
  ): SearchableEntry[] {
    const raw = normalize(query.trim());
    // Support GTL 1.4.5.5 terminal exact search prefix `=name` and JEI `@mod` filter
    const exactMode = raw.startsWith('=') && raw.length > 1;
    const cleaned = exactMode ? raw.slice(1).trim() : raw;
    const tokens = cleaned ? cleaned.split(/\s+/).filter(Boolean) : [];
    const results: SearchableEntry[] = [];

    for (const entry of this.searchableEntries) {
      if (filterKind !== 'all' && entry.kind !== filterKind) continue;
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
      results.push(entry);
      if (!cleaned && results.length >= limit) break;
    }

    if (cleaned.length > 0 && !exactMode) {
      // Prioritize exact name and prefix matches using pre-normalized normName
      results.sort((a, b) => {
        const aExact = a.normName === cleaned ? 0 : a.normName.startsWith(cleaned) ? 1 : 2;
        const bExact = b.normName === cleaned ? 0 : b.normName.startsWith(cleaned) ? 1 : 2;
        if (aExact !== bExact) return aExact - bExact;
        return b.recipeCount + b.usageCount - (a.recipeCount + a.usageCount);
      });
    }
    return results.slice(0, limit);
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
