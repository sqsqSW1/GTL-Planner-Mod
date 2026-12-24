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
  for (const id of Object.keys(catalog.items)) {
    if (/^kubejs:.*_vein_essence$/.test(id)) add('kubjes:vein_essence', id);
    if (/^gtceu:.*_crowbar$/.test(id)) add('forge:tools/crowbars', id);
    if (/^gtceu:tiny_.*_dust$/.test(id)) add('forge:tiny_dusts', id);
    if (/^gtceu:small_.*_dust$/.test(id)) add('forge:small_dusts', id);
    if (/^gtceu:.*_nugget$/.test(id)) add('forge:nuggets', id);
    if (/^gtceu:(?!dense_|double_).*_plate$/.test(id)) add('forge:plates', id);
    if (
      /^minecraft:(oak|spruce|birch|jungle|acacia|dark_oak|cherry|mangrove|bamboo|crimson|warped)_planks$/.test(
        id,
      )
    )
      add('minecraft:planks', id);
    if (/^minecraft:.*_stained_glass$/.test(id)) add('forge:stained_glass', id);
    if (/^minecraft:.*_stained_glass_pane$/.test(id)) add('forge:stained_glass_panes', id);
    if (/^minecraft:.*_concrete$/.test(id)) add('forge:storage_blocks/concrete', id);
  }
  for (const r of recipes)
    for (const i of r.ii ?? []) {
      const tag = i.tag ?? (i.id.startsWith('#') ? i.id.slice(1) : '');
      if (!tag) continue;
      if (i.id.startsWith('#') && tag.startsWith('forge:')) {
        const p = tag.lastIndexOf('/');
        const form = forms[tag.slice(6, p)];
        if (form)
          for (const mod of ['gtceu', 'gtladditions', 'avaritia', 'kubejs'])
            add(tag, mod + ':' + form.replace('@', tag.slice(p + 1)));
      }
      const choices = [...(tags.get(tag) ?? [])];
      if (i.id.startsWith('#') && choices.length) {
        i.tag = tag;
        i.id = choices[0];
        i.inferred = true;
      }
      if (choices.length > 1) i.alts = choices;
    }
}

export function resolveInputs(recipe: CatalogRecipe | undefined, cfg: MachineNodeConfig) {
  if (!recipe || !cfg.inputChoices) return recipe;
  return {
    ...recipe,
    ii: recipe.ii?.map((ing, index) => {
      const id = cfg.inputChoices?.[index];
      return id && ing.alts?.includes(id) ? { ...ing, id } : ing;
    }),
  };
}
