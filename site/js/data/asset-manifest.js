// Paths resolve relative to the prototype root. Tiers describe when to queue assets.
// Chapter 2 art and music belong in the chapter-selection queue; audio follows user unlock.
export const ASSET_MANIFEST = {
  backgrounds: {
    ch2: { src: './assets/bg-ferry.jpg', preload: 'lazy' },
    town: { src: './assets/bg-town-hub.jpg', preload: 'boot' },
    ch1: { src: './assets/bg-village.jpg', preload: 'battle' },
  },
  heroes: {
    U01: { src: './assets/sprites/hero_U01.png', preload: 'battle' },
    U02: { src: './assets/sprites/hero_U02.png', preload: 'battle' },
    U03: { src: './assets/sprites/hero_U03.png', preload: 'battle' },
    U04: { src: './assets/sprites/hero_U04.png', preload: 'battle' },
    U05: { src: './assets/sprites/hero_U05.png', preload: 'battle' },
    U06: { src: './assets/sprites/hero_U06.png', preload: 'battle' },
    U07: { src: './assets/sprites/hero_U07.png', preload: 'battle' },
    U08: { src: './assets/sprites/hero_U08.png', preload: 'battle' },
    U09: { src: './assets/sprites/hero_U09.png', preload: 'battle' },
  },
  monsters: {
    assassin: { src: './assets/sprites/monster_assassin.png', preload: 'battle' },
    boss: { src: './assets/sprites/monster_boss.png', preload: 'battle' },
    bride: { src: './assets/sprites/monster_bride.png', preload: 'lazy' },
    drowned: { src: './assets/sprites/monster_drowned.png', preload: 'lazy' },
    elite: { src: './assets/sprites/monster_elite.png', preload: 'battle' },
    ferryman: { src: './assets/sprites/monster_ferryman.png', preload: 'lazy' },
    ghost: { src: './assets/sprites/monster_ghost.png', preload: 'battle' },
    plague: { src: './assets/sprites/monster_plague.png', preload: 'battle' },
    zombie: { src: './assets/sprites/monster_zombie.png', preload: 'battle' },
  },
  towers: {
    bell: { src: './assets/sprites/tower_bell.png', preload: 'battle' },
    censer: { src: './assets/sprites/tower_censer.png', preload: 'battle' },
    lantern: { src: './assets/sprites/tower_lantern.png', preload: 'battle' },
  },
  talismans: {
    S01: { src: './assets/skills/talisman_S01.png', preload: 'battle' },
    S02: { src: './assets/skills/talisman_S02.png', preload: 'battle' },
    S03: { src: './assets/skills/talisman_S03.png', preload: 'battle' },
    S04: { src: './assets/skills/talisman_S04.png', preload: 'battle' },
  },
  factions: {
    daomen: { src: './assets/skills/faction_daomen.png', preload: 'lazy' },
    minghuo: { src: './assets/skills/faction_minghuo.png', preload: 'lazy' },
    xiangxi: { src: './assets/skills/faction_xiangxi.png', preload: 'lazy' },
    yinsi: { src: './assets/skills/faction_yinsi.png', preload: 'lazy' },
  },
  skills: {
    elem_fire: { src: './assets/skills/elem_fire.png', preload: 'lazy' },
    elem_frost: { src: './assets/skills/elem_frost.png', preload: 'lazy' },
    elem_soul: { src: './assets/skills/elem_soul.png', preload: 'lazy' },
    elem_thunder: { src: './assets/skills/elem_thunder.png', preload: 'lazy' },
    U01_T1A: { src: './assets/skills/skill_U01_T1A.png', preload: 'lazy' },
    U01_T1B: { src: './assets/skills/skill_U01_T1B.png', preload: 'lazy' },
    U01_T2: { src: './assets/skills/skill_U01_T2.png', preload: 'lazy' },
    U01_T3: { src: './assets/skills/skill_U01_T3.png', preload: 'lazy' },
    U02_T1A: { src: './assets/skills/skill_U02_T1A.png', preload: 'lazy' },
    U02_T1B: { src: './assets/skills/skill_U02_T1B.png', preload: 'lazy' },
    U02_T2: { src: './assets/skills/skill_U02_T2.png', preload: 'lazy' },
    U02_T3: { src: './assets/skills/skill_U02_T3.png', preload: 'lazy' },
    U03_T1A: { src: './assets/skills/skill_U03_T1A.png', preload: 'lazy' },
    U03_T1B: { src: './assets/skills/skill_U03_T1B.png', preload: 'lazy' },
    U03_T2: { src: './assets/skills/skill_U03_T2.png', preload: 'lazy' },
    U03_T3: { src: './assets/skills/skill_U03_T3.png', preload: 'lazy' },
    U04_T1A: { src: './assets/skills/skill_U04_T1A.png', preload: 'lazy' },
    U04_T1B: { src: './assets/skills/skill_U04_T1B.png', preload: 'lazy' },
    U04_T2: { src: './assets/skills/skill_U04_T2.png', preload: 'lazy' },
    U04_T3: { src: './assets/skills/skill_U04_T3.png', preload: 'lazy' },
    U05_T1A: { src: './assets/skills/skill_U05_T1A.png', preload: 'lazy' },
    U05_T1B: { src: './assets/skills/skill_U05_T1B.png', preload: 'lazy' },
    U05_T2: { src: './assets/skills/skill_U05_T2.png', preload: 'lazy' },
    U05_T3: { src: './assets/skills/skill_U05_T3.png', preload: 'lazy' },
    U06_T1A: { src: './assets/skills/skill_U06_T1A.png', preload: 'lazy' },
    U06_T1B: { src: './assets/skills/skill_U06_T1B.png', preload: 'lazy' },
    U06_T2: { src: './assets/skills/skill_U06_T2.png', preload: 'lazy' },
    U06_T3: { src: './assets/skills/skill_U06_T3.png', preload: 'lazy' },
    U07_T1A: { src: './assets/skills/skill_U07_T1A.png', preload: 'lazy' },
    U07_T1B: { src: './assets/skills/skill_U07_T1B.png', preload: 'lazy' },
    U07_T2: { src: './assets/skills/skill_U07_T2.png', preload: 'lazy' },
    U07_T3: { src: './assets/skills/skill_U07_T3.png', preload: 'lazy' },
    U08_T1A: { src: './assets/skills/skill_U08_T1A.png', preload: 'lazy' },
    U08_T1B: { src: './assets/skills/skill_U08_T1B.png', preload: 'lazy' },
    U08_T2: { src: './assets/skills/skill_U08_T2.png', preload: 'lazy' },
    U08_T3: { src: './assets/skills/skill_U08_T3.png', preload: 'lazy' },
    U09_T1A: { src: './assets/skills/skill_U09_T1A.png', preload: 'lazy' },
    U09_T1B: { src: './assets/skills/skill_U09_T1B.png', preload: 'lazy' },
    U09_T2: { src: './assets/skills/skill_U09_T2.png', preload: 'lazy' },
    U09_T3: { src: './assets/skills/skill_U09_T3.png', preload: 'lazy' },
  },
  vfx: {
    fx_hit_crit: { src: './assets/vfx/fx_hit_crit.png', preload: 'lazy' },
    fx_lightning: { src: './assets/vfx/fx_lightning.png', preload: 'lazy' },
    fx_poison_pool: { src: './assets/vfx/fx_poison_pool.png', preload: 'lazy' },
    fx_shockwave: { src: './assets/vfx/fx_shockwave.png', preload: 'lazy' },
    fx_slash: { src: './assets/vfx/fx_slash.png', preload: 'lazy' },
    fx_telegraph_ring: { src: './assets/vfx/fx_telegraph_ring.png', preload: 'lazy' },
    proj_brush: { src: './assets/vfx/proj_brush.png', preload: 'lazy' },
    proj_chain: { src: './assets/vfx/proj_chain.png', preload: 'lazy' },
    proj_crane: { src: './assets/vfx/proj_crane.png', preload: 'lazy' },
    proj_foxfire: { src: './assets/vfx/proj_foxfire.png', preload: 'lazy' },
    proj_soup: { src: './assets/vfx/proj_soup.png', preload: 'lazy' },
    proj_sword: { src: './assets/vfx/proj_sword.png', preload: 'lazy' },
    ult_bagua_array: { src: './assets/vfx/ult_bagua_array.png', preload: 'lazy' },
    ult_ghost_gate: { src: './assets/vfx/ult_ghost_gate.png', preload: 'lazy' },
    ult_judge_brush: { src: './assets/vfx/ult_judge_brush.png', preload: 'lazy' },
    ult_mask: { src: './assets/vfx/ult_mask.png', preload: 'lazy' },
    ult_ninetails: { src: './assets/vfx/ult_ninetails.png', preload: 'lazy' },
    ult_paper_burst: { src: './assets/vfx/ult_paper_burst.png', preload: 'lazy' },
    ult_ribbon: { src: './assets/vfx/ult_ribbon.png', preload: 'lazy' },
    ult_stele: { src: './assets/vfx/ult_stele.png', preload: 'lazy' },
    ult_wangchuan: { src: './assets/vfx/ult_wangchuan.png', preload: 'lazy' },
    front_axe_cleave: { src: './assets/vfx/vfx_U01_axe_cleave.png', preload: 'lazy' },
    front_quake_slam: { src: './assets/vfx/vfx_U02_quake_slam.png', preload: 'lazy' },
  },
  illustrations: {
    'village-banner': { src: './assets/illustrations/village-banner.webp', preload: 'lazy' },
  },
  audio: {
    city: { src: './assets/audio/city.mp3', preload: 'lazy' },
    defeat: { src: './assets/audio/defeat.mp3', preload: 'lazy' },
    ch2: { src: './assets/audio/ghost-ferry.mp3', preload: 'lazy' },
    victory: { src: './assets/audio/victory.mp3', preload: 'lazy' },
    ch1: { src: './assets/audio/village.mp3', preload: 'lazy' },
  },
};

// Missing categories and keys return undefined.
export function getAssetPath(category, key) {
  if (!Object.hasOwn(ASSET_MANIFEST, category)) return undefined;
  const assets = ASSET_MANIFEST[category];
  return Object.hasOwn(assets, key) ? assets[key].src : undefined;
}

// Returns prototype-relative paths for exactly one tier. Unknown tiers return an empty list.
export function getPreloadList(tier) {
  return Object.values(ASSET_MANIFEST)
    .flatMap(assets => Object.values(assets))
    .filter(asset => asset.preload === tier)
    .map(asset => asset.src);
}

