import type { CatalogRecipe, GtlCatalog, MachineNodeConfig } from '../types/gtl';

// The runtime export stores a representative stack for most tags. Only offer catalogued stacks.
export function indexIngredients(catalog: GtlCatalog, recipes: CatalogRecipe[]) {
  const tags = new Map<string, Set<string>>();
  const add = (tag: string, id: string) => {
    if (!catalog.items[id]) return;
    if (!tags.has(tag)) tags.set(tag, new Set());
    tags.get(tag)!.add(id);
  };
  for (const r of recipes)
    for (const i of r.ii ?? [])
      if (i.tag) {
        add(i.tag, i.id);
        if (!r.t.startsWith('minecraft:') || r.t === 'minecraft:crafting')
          for (const alt of i.alts ?? []) add(i.tag, alt);
      }
  const alias: Record<string, string[]> = {
    'forge:rods/wood': ['stick'],
    'forge:gravel': ['gravel'],
    'forge:basalt': ['basalt'],
    'forge:gems/nether_quartz': ['quartz'],
    'forge:storage_blocks/nether_quartz': ['quartz_block'],
    'forge:gems/lapis': ['lapis_lazuli'],
    'forge:gems/amethyst': ['amethyst_shard'],
    'forge:dusts/blaze': ['blaze_powder'],
    'forge:ender_pearls': ['ender_pearl'],
    'forge:nether_stars': ['nether_star'],
    'forge:slimeballs': ['slime_ball'],
    'forge:feathers': ['feather'],
    'forge:seeds': ['wheat_seeds', 'beetroot_seeds', 'melon_seeds', 'pumpkin_seeds'],
    'ae2:all_nether_quartz': ['quartz'],
    'forge:glass_panes': ['glass_pane'],
  };
  for (const [tag, ids] of Object.entries(alias)) for (const id of ids) add(tag, 'minecraft:' + id);
  for (const [tag, id] of Object.entries({
    'forge:marble': 'gtceu:marble',
    'forge:granite_red': 'gtceu:red_granite',
    'forge:storage_blocks/granite_red': 'gtceu:red_granite',
    'forge:storage_blocks/infinity': 'avaritia:infinity',
    'forge:ingots/wax': 'minecraft:honeycomb',
    'forge:storage_blocks/wax': 'minecraft:honeycomb_block',
    'ae2:all_quartz_dust': 'ae2:certus_quartz_dust',
    'ae2:metal_ingots': 'minecraft:iron_ingot',
    'forge:plates': 'gtceu:iron_plate',
    'forge:nuggets': 'minecraft:iron_nugget',
    'forge:tiny_dusts': 'gtceu:tiny_iron_dust',
    'forge:small_dusts': 'gtceu:small_iron_dust',
  }))
    add(tag, id);
  const forms: Record<string, string> = {
    flawed_gems: 'flawed_@_gem',
    chipped_gems: 'chipped_@_gem',
    lenses: '@_glass_lens',
    storage_blocks: '@_block',
    ingots: '@_ingot',
    plates: '@_plate',
    dense_plates: 'dense_@_plate',
    double_plates: 'double_@_plate',
    rods: '@_rod',
    'rods/long': 'long_@_rod',
    dusts: '@_dust',
    small_dusts: 'small_@_dust',
    tiny_dusts: 'tiny_@_dust',
    nuggets: '@_nugget',
    gears: '@_gear',
    small_gears: 'small_@_gear',
    frames: '@_frame',
    hot_ingots: 'hot_@_ingot',
    small_springs: 'small_@_spring',
  };
  const PLANKS = new Set([
    'minecraft:oak_planks',
    'minecraft:spruce_planks',
    'minecraft:birch_planks',
    'minecraft:jungle_planks',
    'minecraft:acacia_planks',
    'minecraft:dark_oak_planks',
    'minecraft:cherry_planks',
    'minecraft:mangrove_planks',
    'minecraft:bamboo_planks',
    'minecraft:crimson_planks',
    'minecraft:warped_planks',
  ]);
  for (const id of Object.keys(catalog.items)) {
    if (id.startsWith('gtceu:')) {
      if (id.endsWith('_plate')) {
        if (!id.startsWith('gtceu:dense_') && !id.startsWith('gtceu:double_')) add('forge:plates', id);
      } else if (id.endsWith('_dust')) {
        if (id.startsWith('gtceu:tiny_')) add('forge:tiny_dusts', id);
        else if (id.startsWith('gtceu:small_')) add('forge:small_dusts', id);
      } else if (id.endsWith('_nugget')) {
        add('forge:nuggets', id);
      } else if (id.endsWith('_crowbar')) {
        add('forge:tools/crowbars', id);
      }
    } else if (id.startsWith('minecraft:')) {
      if (PLANKS.has(id)) add('minecraft:planks', id);
      else if (id.endsWith('_stained_glass')) add('forge:stained_glass', id);
      else if (id.endsWith('_stained_glass_pane')) add('forge:stained_glass_panes', id);
      else if (id.endsWith('_concrete')) add('forge:storage_blocks/concrete', id);
    } else if (id.startsWith('kubejs:') && id.endsWith('_essence') && id !== 'kubejs:space_essence') {
      add('kubjes:vein_essence', id);
    }
  }
  const tagChoicesCache = new Map<string, string[]>();
  const getChoices = (tag: string) => {
    let arr = tagChoicesCache.get(tag);
    if (!arr) {
      const set = tags.get(tag);
      arr = set ? Array.from(set) : [];
      tagChoicesCache.set(tag, arr);
    }
    return arr;
  };
  for (const r of recipes) {
    const ii = r.ii;
    if (!ii || r.t === 'minecraft:smelting' || r.t === 'minecraft:blasting' ||
        r.t === 'minecraft:smoking' || r.t === 'minecraft:campfire_cooking') continue; // exact client ingredients
    for (let idx = 0; idx < ii.length; idx++) {
      const i = ii[idx];
      const tag = i.tag ?? (i.id.charCodeAt(0) === 35 ? i.id.slice(1) : '');
      if (!tag) continue;
      if (i.id.charCodeAt(0) === 35 && tag.startsWith('forge:')) {
        const p = tag.lastIndexOf('/');
        const form = forms[tag.slice(6, p)];
        if (form) {
          const suffix = form.replace('@', tag.slice(p + 1));
          const prevSize = tags.get(tag)?.size ?? 0;
          add(tag, 'gtceu:' + suffix);
          add(tag, 'gtladditions:' + suffix);
          add(tag, 'avaritia:' + suffix);
          add(tag, 'kubejs:' + suffix);
          if ((tags.get(tag)?.size ?? 0) !== prevSize) tagChoicesCache.delete(tag);
        }
      }
      const choices = getChoices(tag);
      if (i.id.charCodeAt(0) === 35 && choices.length) {
        i.tag = tag;
        i.id = choices[0];
        i.inferred = true;
      }
      if (choices.length > 1) i.alts = choices;
    }
  }
}

export function resolveInputs(recipe: CatalogRecipe | undefined, cfg: MachineNodeConfig) {
  if (!recipe || !cfg.inputChoices) return recipe;
  return {
    ...recipe,
    ii: recipe.ii?.map((ing, index) => {
      const id = cfg.inputChoices?.[index];
      return id && ing.alts?.includes(id) ? { ...ing, id, inferred: false } : ing;
    }),
  };
}

/**
 * Augments tag-based recipe input alternatives with authoritative live Minecraft client tag members.
 * Preserves existing primary item IDs and offline behavior when no live tags are supplied.
 */
export function applyWorldTags(
  catalog: GtlCatalog,
  recipes: CatalogRecipe[],
  recipesByInput: Map<string, CatalogRecipe[]>,
  tagMap: Record<string, string[]>,
): number {
  if (!tagMap) return 0;
  const normalized = new Map<string, string[]>();
  for (const [tag, rawIds] of Object.entries(tagMap)) {
    if (!Array.isArray(rawIds) || rawIds.length < 2) continue;
    const valid: string[] = [];
    const seen = new Set<string>();
    for (let k = 0; k < rawIds.length; k++) {
      const id = rawIds[k];
      if (catalog.items[id] && !seen.has(id)) {
        seen.add(id);
        valid.push(id);
      }
    }
    if (valid.length > 1) normalized.set(tag, valid);
  }
  if (normalized.size === 0) return 0;

  let addedLinks = 0;
  const pushUnique = (key: string, r: CatalogRecipe) => {
    let arr = recipesByInput.get(key);
    if (!arr) {
      recipesByInput.set(key, [r]);
      addedLinks++;
    } else if (!arr.includes(r)) {
      arr.push(r);
      addedLinks++;
    }
  };

  for (let idx = 0; idx < recipes.length; idx++) {
    const r = recipes[idx];
    const ii = r.ii;
    if (
      !ii ||
      r.t === 'minecraft:smelting' ||
      r.t === 'minecraft:blasting' ||
      r.t === 'minecraft:smoking' ||
      r.t === 'minecraft:campfire_cooking'
    ) {
      continue;
    }
    for (let j = 0; j < ii.length; j++) {
      const ing = ii[j];
      const tag = ing.tag ?? (ing.id.charCodeAt(0) === 35 ? ing.id.slice(1) : '');
      if (!tag) continue;
      const live = normalized.get(tag);
      if (!live) continue;
      const merged: string[] = [];
      const seen = new Set<string>();
      const push = (id: string) => {
        if (catalog.items[id] && !seen.has(id)) {
          seen.add(id);
          merged.push(id);
        }
      };
      push(ing.id);
      if (ing.alts) {
        for (let k = 0; k < ing.alts.length; k++) push(ing.alts[k]);
      }
      for (let k = 0; k < live.length; k++) push(live[k]);
      if (ing.id.charCodeAt(0) === 35 && merged.length > 0) {
        ing.tag = tag;
        ing.id = merged[0];
      }
      if (ing.inferred) ing.inferred = false;
      if (merged.length > 1 && (!ing.alts || merged.length !== ing.alts.length)) {
        ing.alts = merged;
        for (let k = 0; k < merged.length; k++) {
          pushUnique('item:' + merged[k], r);
        }
      }
    }
  }
  return addedLinks;
}
