import { EXP_THRESHOLDS, MONSTER_CONFIGS, WAVES } from './config.js';

// 攻速减益用比例表示。持续时间用战斗秒表示，范围用战场坐标表示。
export const CHAPTER_MONSTER_CONFIGS = {
  drowned: {
    id: 'drowned', name: '溺魂水鬼', hp: 680, atk: 64, def: 18, speed: 0.53,
    exp: 24, fire: 5, radius: 15, color: '#75dbf6',
    sprite: './assets/sprites/monster_drowned.png',
    frostMist: true,
    frostMistEffect: { radius: 84, duration: 3, heroAspdSlow: 0.25, targetRow: 'front' },
  },
  bride: {
    id: 'bride', name: '鬼新娘', hp: 5200, atk: 148, def: 37, speed: 0.39,
    exp: 115, fire: 30, radius: 22, color: '#e76c9f',
    sprite: './assets/sprites/monster_bride.png',
    isElite: true,
    spiritBolt: { range: 112, interval: 2.2 },
    // 保留章节规格字段。战斗引擎统一按灵脉坐标生成蓄力目标。
    telegraphMode: 'backrow_hex',
    telegraph: { label: '纸轿咒印', targetRow: 'back', count: 1, windup: 2.5, cooldown: 9, damage: 590 },
  },
  ferryman: {
    id: 'ferryman', name: '阴河渡魂使', hp: 32000, atk: 250, def: 56, speed: 0.29,
    exp: 0, fire: 0, radius: 30, color: '#56cddd',
    sprite: './assets/sprites/monster_ferryman.png',
    isBoss: true,
    phases: [
      {
        hpRatio: 1,
        summon: { type: 'drowned', count: 3, interval: 11 },
        telegraph: { mode: 'lantern_strike', label: '引魂灯击', count: 1, windup: 2.5, cooldown: 8, damage: 800 },
      },
      {
        hpRatio: 0.5,
        tideSurge: true,
        telegraph: { mode: 'lantern_lock', label: '双灯锁魂', count: 2, windup: 2.5, cooldown: 7, damage: 840 },
      },
    ],
  },
};

export const CH2_EXP_THRESHOLDS = [120, 240, 350, 450, 550, 700, 750, 825, 925, 1025, 1125];

export const CH2_WAVES = [
  { wave: 1, duration: 16, spawns: [{ type: 'ghost', count: 14 }, { type: 'drowned', count: 1 }] },
  { wave: 2, duration: 18, spawns: [{ type: 'ghost', count: 15 }, { type: 'zombie', count: 2 }, { type: 'drowned', count: 3 }] },
  { wave: 3, duration: 20, spawns: [{ type: 'ghost', count: 17 }, { type: 'zombie', count: 4 }, { type: 'drowned', count: 4 }] },
  { wave: 4, duration: 22, spawns: [{ type: 'ghost', count: 16 }, { type: 'zombie', count: 4 }, { type: 'assassin', count: 4 }, { type: 'drowned', count: 5 }] },
  { wave: 5, duration: 24, spawns: [{ type: 'ghost', count: 18 }, { type: 'zombie', count: 4 }, { type: 'assassin', count: 4 }, { type: 'plague', count: 4 }, { type: 'drowned', count: 6 }] },
  { wave: 6, duration: 26, spawns: [{ type: 'bride', count: 1 }, { type: 'ghost', count: 18 }, { type: 'zombie', count: 4 }, { type: 'assassin', count: 4 }, { type: 'plague', count: 4 }, { type: 'drowned', count: 7 }] },
  { wave: 7, duration: 26, spawns: [{ type: 'ghost', count: 23 }, { type: 'zombie', count: 6 }, { type: 'assassin', count: 5 }, { type: 'plague', count: 5 }, { type: 'drowned', count: 8 }] },
  { wave: 8, duration: 28, spawns: [{ type: 'ghost', count: 24 }, { type: 'zombie', count: 6 }, { type: 'assassin', count: 6 }, { type: 'plague', count: 6 }, { type: 'drowned', count: 9 }] },
  { wave: 9, duration: 28, spawns: [{ type: 'ghost', count: 27 }, { type: 'zombie', count: 8 }, { type: 'assassin', count: 7 }, { type: 'plague', count: 6 }, { type: 'drowned', count: 10 }] },
  { wave: 10, duration: 30, spawns: [{ type: 'ghost', count: 28 }, { type: 'zombie', count: 8 }, { type: 'assassin', count: 8 }, { type: 'plague', count: 7 }, { type: 'drowned', count: 11 }] },
  { wave: 11, duration: 32, spawns: [{ type: 'ghost', count: 30 }, { type: 'zombie', count: 9 }, { type: 'assassin', count: 9 }, { type: 'plague', count: 8 }, { type: 'drowned', count: 12 }] },
  { wave: 12, duration: 30, spawns: [{ type: 'ferryman', count: 1 }, { type: 'ghost', count: 25 }, { type: 'zombie', count: 5 }, { type: 'assassin', count: 5 }, { type: 'plague', count: 4 }, { type: 'drowned', count: 6 }] },
];

export const CH3_MONSTER_CONFIGS = {
  bridge_thrall: {
    id: 'bridge_thrall', name: '残桥缚魂', hp: 810, atk: 72, def: 19, speed: 0.57,
    exp: 28, fire: 6, radius: 15, color: '#efa462',
    sprite: './assets/sprites/monster_bridge_thrall.png',
  },
  bridge_warden: {
    id: 'bridge_warden', name: '断桥守卒', hp: 6200, atk: 162, def: 45, speed: 0.36,
    exp: 140, fire: 35, radius: 22, color: '#e17349',
    sprite: './assets/sprites/monster_bridge_warden.png',
    isElite: true,
    telegraph: { label: '铁索砸桥', count: 1, windup: 2.5, cooldown: 8, damage: 640 },
  },
  bridge_judge: {
    id: 'bridge_judge', name: '奈何镇桥使', hp: 36000, atk: 270, def: 57, speed: 0.28,
    exp: 0, fire: 0, radius: 30, color: '#d75058',
    sprite: './assets/sprites/monster_bridge_judge.png',
    isBoss: true,
    phases: [
      {
        hpRatio: 1,
        summon: { type: 'bridge_thrall', count: 2, interval: 12 },
        telegraph: { label: '锁桥断魂', count: 1, windup: 2.5, cooldown: 8, damage: 780 },
      },
      {
        hpRatio: 0.5,
        summon: { type: 'bridge_thrall', count: 3, interval: 10 },
        telegraph: { label: '断桥双劫', count: 2, windup: 2.5, cooldown: 7, damage: 820 },
      },
    ],
  },
};

export const CH3_EXP_THRESHOLDS = [145, 245, 365, 485, 615, 790, 875, 980, 1020, 1120, 1220];

export const CH3_WAVES = [
  { wave: 1, duration: 16, spawns: [{ type: 'ghost', count: 13 }, { type: 'bridge_thrall', count: 2 }] },
  { wave: 2, duration: 18, spawns: [{ type: 'ghost', count: 14 }, { type: 'zombie', count: 3 }, { type: 'bridge_thrall', count: 3 }] },
  { wave: 3, duration: 20, spawns: [{ type: 'ghost', count: 15 }, { type: 'zombie', count: 4 }, { type: 'assassin', count: 3 }, { type: 'bridge_thrall', count: 4 }] },
  { wave: 4, duration: 22, spawns: [{ type: 'ghost', count: 16 }, { type: 'zombie', count: 5 }, { type: 'assassin', count: 5 }, { type: 'bridge_thrall', count: 5 }] },
  { wave: 5, duration: 24, spawns: [{ type: 'ghost', count: 18 }, { type: 'zombie', count: 5 }, { type: 'assassin', count: 5 }, { type: 'plague', count: 4 }, { type: 'bridge_thrall', count: 6 }] },
  { wave: 6, duration: 26, spawns: [{ type: 'bridge_warden', count: 1 }, { type: 'ghost', count: 19 }, { type: 'zombie', count: 5 }, { type: 'assassin', count: 6 }, { type: 'plague', count: 4 }, { type: 'bridge_thrall', count: 7 }] },
  { wave: 7, duration: 27, spawns: [{ type: 'ghost', count: 21 }, { type: 'zombie', count: 7 }, { type: 'assassin', count: 6 }, { type: 'plague', count: 5 }, { type: 'bridge_thrall', count: 8 }] },
  { wave: 8, duration: 28, spawns: [{ type: 'ghost', count: 23 }, { type: 'zombie', count: 8 }, { type: 'assassin', count: 7 }, { type: 'plague', count: 6 }, { type: 'bridge_thrall', count: 9 }] },
  { wave: 9, duration: 29, spawns: [{ type: 'ghost', count: 25 }, { type: 'zombie', count: 9 }, { type: 'assassin', count: 8 }, { type: 'plague', count: 7 }, { type: 'bridge_thrall', count: 10 }] },
  { wave: 10, duration: 30, spawns: [{ type: 'ghost', count: 28 }, { type: 'zombie', count: 9 }, { type: 'assassin', count: 9 }, { type: 'plague', count: 8 }, { type: 'bridge_thrall', count: 11 }] },
  { wave: 11, duration: 32, spawns: [{ type: 'ghost', count: 30 }, { type: 'zombie', count: 10 }, { type: 'assassin', count: 10 }, { type: 'plague', count: 9 }, { type: 'bridge_thrall', count: 12 }] },
  { wave: 12, duration: 32, spawns: [{ type: 'bridge_judge', count: 1 }, { type: 'ghost', count: 24 }, { type: 'zombie', count: 6 }, { type: 'assassin', count: 6 }, { type: 'plague', count: 5 }, { type: 'bridge_thrall', count: 8 }] },
];

export const MONSTER_BESTIARY = [
  {
    id: 'ghost', chapterId: 'ch1', tier: 'normal', tag: '群聚杂兵', rewardJade: 50,
    sprite: './assets/sprites/monster_ghost.png',
    lore: '枯井溢出的无主游魂，单体脆弱但成群结队。',
    counter: '孟婆汤池、白无常弹射与寒阴香炉可高效成片收割。',
  },
  {
    id: 'zombie', chapterId: 'ch1', tier: 'normal', tag: '重甲肉盾', rewardJade: 50,
    sprite: './assets/sprites/monster_zombie.png',
    lore: '百年不腐的僵硬行尸，护甲厚重、步履沉稳。',
    counter: '钟馗破甲或装配【破煞锥】可快速瓦解其高额防御。',
  },
  {
    id: 'assassin', chapterId: 'ch1', tier: 'normal', tag: '绕后切入', rewardJade: 50,
    sprite: './assets/sprites/monster_assassin.png',
    lore: '披皮潜行的画皮鬼，首次遇到前排便闪身绕过阻挡。',
    counter: '用镇尸铜钟震退或用定身符拦截，争取灵脉前的输出时间。',
  },
  {
    id: 'plague', chapterId: 'ch1', tier: 'normal', tag: '亡语毒瘴', rewardJade: 50,
    sprite: './assets/sprites/monster_plague.png',
    lore: '腹藏瘴气的瘟鬼，伏诛后在原地遗留持续毒圈。',
    counter: '在通道中段击杀瘟鬼，让毒圈留在远离灵脉的位置。',
  },
  {
    id: 'elite', chapterId: 'ch1', tier: 'elite', tag: 'W5 精英 · 掉法宝', rewardJade: 120,
    sprite: './assets/sprites/monster_elite.png',
    lore: '吸纳荒村阴煞的千年煞尸，周期性蓄力轰击镇魂灵脉。',
    counter: '灵脉红圈亮起时，用 Lv.3 镇尸铜钟或定身符打断。',
  },
  {
    id: 'boss', chapterId: 'ch1', tier: 'boss', tag: '第一章 Boss', rewardJade: 200,
    sprite: './assets/sprites/monster_boss.png',
    lore: '荒村枯井深处的百年尸王，半血狂暴并召唤游魂大军。',
    counter: '用 Lv.3 镇尸铜钟或定身符打断「血煞陨落」，集中判官或钟馗的三阶爆发。',
  },
  {
    id: 'drowned', chapterId: 'ch2', tier: 'normal', tag: '寒霜亡语', rewardJade: 60,
    sprite: './assets/sprites/monster_drowned.png',
    lore: '沉溺阴河的水鬼，死后散开寒霜雾气大幅拖慢前排攻速。',
    counter: '在渡口上游提前击杀，或架设聚魂灯塔抵消攻速衰减。',
  },
  {
    id: 'bride', chapterId: 'ch2', tier: 'elite', tag: 'W6 精英 · 远程咒印', rewardJade: 140,
    sprite: './assets/sprites/monster_bride.png',
    lore: '红嫁衣纸轿魅影，向灵脉发射灵弹并蓄力施放「纸轿咒印」。',
    counter: '用前排限时阻挡延缓灵弹，用 Lv.3 镇尸铜钟或定身符打断咒印。',
  },
  {
    id: 'ferryman', chapterId: 'ch2', tier: 'boss', tag: '第二章 Boss · 双阶段', rewardJade: 240,
    sprite: './assets/sprites/monster_ferryman.png',
    lore: '执青灯摆渡阴河的渡魂使，半血唤起怒潮雾涌并施放「双灯锁魂」。',
    counter: '用聚魂灯塔驱散雾潮，用 Lv.3 镇尸铜钟或定身符打断「双灯锁魂」。',
  },
  {
    id: 'bridge_thrall', chapterId: 'ch3', tier: 'normal', tag: '残桥先锋', rewardJade: 70,
    sprite: CH3_MONSTER_CONFIGS.bridge_thrall.sprite,
    lore: '困于桥索的亡魂，乘阴风从残桥涌向灵脉。',
    counter: '建造寒阴香炉平息阴风，再用群攻清理成队缚魂。',
  },
  {
    id: 'bridge_warden', chapterId: 'ch3', tier: 'elite', tag: 'W6 精英 · 铁索砸桥', rewardJade: 160,
    sprite: CH3_MONSTER_CONFIGS.bridge_warden.sprite,
    lore: '拖着断裂桥索的守卒，挥动铁索蓄力砸向灵脉。',
    counter: '用钟馗削弱护甲，红圈出现时用 Lv.3 镇尸铜钟或定身符打断。',
  },
  {
    id: 'bridge_judge', chapterId: 'ch3', tier: 'boss', tag: '第三章 Boss · 双阶段', rewardJade: 280,
    sprite: CH3_MONSTER_CONFIGS.bridge_judge.sprite,
    lore: '镇守奈何残桥的冥使，半血后召来更多缚魂，并同时轰击两处灵脉。',
    counter: '用群攻清理召来的缚魂，保留定身符或用 Lv.3 镇尸铜钟打断「断桥双劫」。',
  },
];

export const CHAPTERS = [
  {
    id: 'ch1', num: 1, name: '枯井荒村', subtitle: '第一章 · 枯井荒村',
    bgImg: './assets/bg-village.jpg',
    waves: WAVES, wavesCount: WAVES.length, expThresholds: EXP_THRESHOLDS,
    unlockRule: null,
    monsterIds: ['ghost', 'zombie', 'assassin', 'plague', 'elite', 'boss'],
    affixes: [
      { name: '枯井尸潮', desc: '均衡十波攻势，W5 精英必掉稀世法宝' },
      { name: '荒村阵地', desc: '视野清明无环境减益，适合打磨阵容羁绊' },
    ],
    recommendTip: '推荐：1 前排抗线 + 2 后排主 C，配合寒阴香炉控场。',
    theme: { accent: '#7be3d0', fogColor: 'rgba(20,38,34,0.22)', hasRiverFog: false },
    desc: '守住荒村的镇魂灵脉，迎战从枯井涌来的鬼潮。',
  },
  {
    id: 'ch2', num: 2, name: '鬼渡阴河', subtitle: '第二章 · 鬼渡阴河',
    bgImg: './assets/bg-ferry.jpg',
    waves: CH2_WAVES, wavesCount: CH2_WAVES.length, expThresholds: CH2_EXP_THRESHOLDS,
    unlockRule: { clearChapter: 'ch1' },
    monsterIds: ['drowned', 'bride', 'ferryman', 'ghost', 'zombie', 'assassin', 'plague'],
    affixes: [
      { name: '阴河雾潮', desc: '每 26s 涌雾 7s：敌移速+18%、我方攻速-15%（聚魂灯塔可驱雾）' },
      { name: '渡口暗流', desc: '波次中段侧翼急流突袭水鬼，Boss 半血双灯锁魂' },
    ],
    recommendTip: '推荐：必建聚魂灯塔破除阴河雾潮，铜钟 Lv.3 打断鬼新娘咒印。',
    theme: {
      accent: '#62b6ff', fogColor: 'rgba(18,36,56,0.34)', hasRiverFog: true,
      fogInterval: 26, fogDuration: 7, fogHeroAspdSlow: 0.15,
    },
    mechanics: {
      fogEnemySpeedMult: 1.18,
      lanternClearsFog: true,
      hasFlankCurrent: true,
    },
    desc: '守住阴河渡口的灵脉，破除阴河雾潮，迎战执灯的渡魂使。',
  },
  {
    id: 'ch3', num: 3, name: '奈何残桥', subtitle: '第三章 · 奈何残桥',
    bgImg: './assets/bg-bridge.jpg',
    waves: CH3_WAVES, wavesCount: CH3_WAVES.length, expThresholds: CH3_EXP_THRESHOLDS,
    unlockRule: { clearChapter: 'ch2' },
    monsterIds: ['bridge_thrall', 'bridge_warden', 'bridge_judge', 'ghost', 'zombie', 'assassin', 'plague'],
    affixes: [
      { name: '残桥阴风', desc: '每 24 秒刮起持续 6 秒的阴风，敌方移速提高 20%，灵将攻速降低 10%。寒阴香炉可平息阴风。' },
      { name: '断桥双劫', desc: '镇桥使半血后召来更多缚魂，并同时轰击两处灵脉。' },
    ],
    recommendTip: '推荐建造寒阴香炉平息阴风，保留定身符打断镇桥使蓄力。',
    theme: { accent: '#efab58', fogColor: 'rgba(106,24,41,0.38)', hasRiverFog: false },
    mechanics: {
      soulGust: { interval: 24, duration: 6, enemySpeedMult: 1.2, heroAspdSlow: 0.1, counterTower: 'censer' },
    },
    desc: '在奈何残桥稳住灵脉，借寒阴香炉平息阴风，迎战镇桥使。',
  },
];

export const CHAPTER_MAP = Object.fromEntries(CHAPTERS.map(chapter => [chapter.id, chapter]));

export function getChapter(id = 'ch1') {
  return Object.hasOwn(CHAPTER_MAP, id) ? CHAPTER_MAP[id] : CHAPTER_MAP.ch1;
}

export function getAllMonsterConfigs() {
  return { ...MONSTER_CONFIGS, ...CHAPTER_MONSTER_CONFIGS, ...CH3_MONSTER_CONFIGS };
}

export function getChapterSummaryList() {
  return CHAPTERS.map(({ waves, expThresholds, ...summary }) => summary);
}
