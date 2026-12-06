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

export const CHAPTERS = [
  {
    id: 'ch1', num: 1, name: '枯井荒村', subtitle: '第一章 · 枯井荒村',
    bgImg: './assets/bg-village.jpg',
    waves: WAVES, wavesCount: WAVES.length, expThresholds: EXP_THRESHOLDS,
    unlockRule: null,
    theme: { accent: '#7be3d0', fogColor: 'rgba(20,38,34,0.22)', hasRiverFog: false },
    desc: '守住荒村的镇魂灵脉，迎战从枯井涌来的鬼潮。',
  },
  {
    id: 'ch2', num: 2, name: '鬼渡阴河', subtitle: '第二章 · 鬼渡阴河',
    bgImg: './assets/bg-ferry.jpg',
    waves: CH2_WAVES, wavesCount: CH2_WAVES.length, expThresholds: CH2_EXP_THRESHOLDS,
    unlockRule: { clearChapter: 'ch1' },
    theme: {
      accent: '#62b6ff', fogColor: 'rgba(18,36,56,0.34)', hasRiverFog: true,
      fogInterval: 26, fogDuration: 7, fogHeroAspdSlow: 0.15,
    },
    desc: '守住阴河渡口的灵脉，避开纸轿咒印，迎战执灯的渡魂使。',
  },
];

export const CHAPTER_MAP = Object.fromEntries(CHAPTERS.map(chapter => [chapter.id, chapter]));

export function getChapter(id = 'ch1') {
  return Object.hasOwn(CHAPTER_MAP, id) ? CHAPTER_MAP[id] : CHAPTER_MAP.ch1;
}

export function getAllMonsterConfigs() {
  return { ...MONSTER_CONFIGS, ...CHAPTER_MONSTER_CONFIGS };
}

export function getChapterSummaryList() {
  return CHAPTERS.map(({ id, num, name, subtitle, bgImg, wavesCount, unlockRule, theme, desc }) => ({
    id, num, name, subtitle, bgImg, wavesCount, unlockRule, theme, desc,
  }));
}
