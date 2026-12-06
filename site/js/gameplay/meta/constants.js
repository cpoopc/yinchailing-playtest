import { HERO_CONFIGS, TALISMAN_CONFIGS, TOWER_CONFIGS } from '../../data/config.js';
import { MONSTER_BESTIARY } from '../../data/chapters.js';

export const STORAGE_KEY = 'yinchailing_meta_v1';
export const STARTER_HEROES = ['U01', 'U03', 'U05', 'U08'];
export const HERO_IDS = Object.keys(HERO_CONFIGS);
export const TOWER_IDS = Object.keys(TOWER_CONFIGS);
export const TALISMAN_IDS = Object.keys(TALISMAN_CONFIGS);
export const HERO_POOL = Object.fromEntries(['R', 'SR', 'SSR'].map(rarity => [
  rarity, HERO_IDS.filter(id => HERO_CONFIGS[id].rarity === rarity),
]));
export const CURRENCY_NAMES = Object.freeze({
  gold: '金币', soulOrb: '灵魄', breakPill: '渡魂丹', jade: '灵石', incense: '请神香',
});
export const STARTER_BALANCE = { gold: 3000, soulOrb: 1200, breakPill: 20, jade: 3000, incense: 10 };
export const TALISMAN_COSTS = { S03: 1800, S04: 2500 };
export const STAR_COST = [30, 30, 60, 120, 200];
export const STAR_GROWTH = [1, 1.2, 1.25, 1.3, 1.4];
export const BREAK_COST = { 10: 10, 20: 30, 30: 80, 40: 80, 50: 180 };
export const DUPLICATE_SHARDS = { R: 10, SR: 20, SSR: 30 };
export const IDLE_CAP_MINUTES = 8 * 60;
export const TRIAL_LIMIT = 2;
export const JADE_PER_PULL = 150;
export const WALL_LEVELS = [
  // level, HP, damage reduction, initial soulfire, upgrade price
  [1, 1500, 0, 40, 0],
  [5, 2300, 0.04, 55, 3000],
  [10, 3600, 0.08, 80, 12000],
  [20, 7000, 0.15, 100, 45000],
  [30, 12000, 0.22, 120, 120000],
];
export const TOWER_MILESTONES = [
  { id: 'ch1-wave5', chapterId: 'ch1', wave: 5, jade: 300, incense: 1 },
  { id: 'ch1-clear', chapterId: 'ch1', jade: 750, incense: 3 },
  { id: 'ch2-wave5', chapterId: 'ch2', wave: 5, jade: 900, incense: 4 },
  { id: 'ch2-clear', chapterId: 'ch2', jade: 1500, incense: 5 },
];

export const TALENT_CONFIGS = [
  {
    id: 'soulfireGain', name: '聚魂引火', maxLevel: 5,
    desc: '局内击杀额外掉落魂火 +10% / 级',
    effectText: lv => `魂火掉落 +${lv * 10}%`,
    cost: lv => ({ gold: 500 * (lv + 1), breakPill: lv >= 2 ? (lv - 1) * 3 : 0 }),
  },
  {
    id: 'extraRefresh', name: '敕令重铸', maxLevel: 3,
    desc: '开局三选一免费刷新次数 +1 / 级',
    effectText: lv => `免费刷新 +${lv} 次`,
    cost: lv => ({ gold: 800 * (lv + 1), breakPill: lv >= 1 ? lv * 4 : 0 }),
  },
  {
    id: 'critBoost', name: '天师暴威', maxLevel: 5,
    desc: '全体灵将基础暴击率 +3% / 级',
    effectText: lv => `基础暴击 +${lv * 3}%`,
    cost: lv => ({ gold: 600 * (lv + 1), breakPill: lv >= 2 ? (lv - 1) * 3 : 0 }),
  },
  {
    id: 'swiftSwap', name: '疾风步罡', maxLevel: 5,
    desc: '换位冷却 -15% / 级，换位后全队短暂提速',
    effectText: lv => `换位冷却 -${lv * 15}%${lv > 0 ? ' · 换位提速' : ''}`,
    cost: lv => ({ gold: 550 * (lv + 1), breakPill: lv >= 2 ? (lv - 1) * 2 : 0 }),
  },
  {
    id: 'talismanRage', name: '镇魂余韵', maxLevel: 5,
    desc: '每次祭出镇魂符，全体灵将额外回怒 +12 / 级',
    effectText: lv => `用符回怒 +${lv * 12}`,
    cost: lv => ({ gold: 550 * (lv + 1), breakPill: lv >= 2 ? (lv - 1) * 3 : 0 }),
  },
  {
    id: 'bossSlayer', name: '斩煞克星', maxLevel: 5,
    desc: '对精英与 Boss 最终伤害 +6% / 级',
    effectText: lv => `首领增伤 +${lv * 6}%`,
    cost: lv => ({ gold: 700 * (lv + 1), breakPill: lv >= 2 ? (lv - 1) * 4 : 0 }),
  },
];

export const TALENT_MAP = Object.fromEntries(TALENT_CONFIGS.map(t => [t.id, t]));
export const BESTIARY_MAP = Object.fromEntries(MONSTER_BESTIARY.map(m => [m.id, m]));
export const BESTIARY_DMG_PER_ENTRY = 0.02;

export const META_CONSTANTS = Object.freeze({
  storageKey: STORAGE_KEY,
  currencyNames: CURRENCY_NAMES,
  squadLimit: 6,
  heroMaxLevel: 60,
  maxStars: 5,
  wallMaxLevel: 30,
  towerMaxLevel: 20,
  idleCapMinutes: IDLE_CAP_MINUTES,
  trialLimit: TRIAL_LIMIT,
  jadePerPull: JADE_PER_PULL,
  newbiePity: 20,
  softPity: 40,
  hardPity: 50,
});

export const positiveInt = number => Number.isFinite(number) ? Math.max(0, Math.floor(number)) : 0;
export const clampLevel = (level, max) => Math.min(max, Math.max(1, positiveInt(level)));
export const round = (value, digits = 4) => Number(value.toFixed(digits));
export const isChapterId = id => typeof id === 'string' && /^ch[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id.slice(2)));
export const resultError = reason => ({ ok: false, reason });
export const canAfford = (wallet, cost) => Object.entries(cost).every(([key, amount]) => wallet[key] >= amount);

export function applyCurrency(wallet, amounts, direction = 1) {
  for (const key of Object.keys(CURRENCY_NAMES)) wallet[key] += direction * (amounts[key] ?? 0);
}

export function spendCurrency(wallet, cost) {
  applyCurrency(wallet, cost, -1);
}
