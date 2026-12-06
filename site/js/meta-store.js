import { HERO_CONFIGS, TALISMAN_CONFIGS, TOWER_CONFIGS } from './config.js';
import { CHAPTER_MAP, MONSTER_BESTIARY } from './chapters.js';

const STORAGE_KEY = 'yinchailing_meta_v1';
const STARTER_HEROES = ['U01', 'U03', 'U05', 'U08'];
const HERO_IDS = Object.keys(HERO_CONFIGS);
const TOWER_IDS = Object.keys(TOWER_CONFIGS);
const TALISMAN_IDS = Object.keys(TALISMAN_CONFIGS);
const HERO_POOL = Object.fromEntries(['R', 'SR', 'SSR'].map(rarity => [
  rarity, HERO_IDS.filter(id => HERO_CONFIGS[id].rarity === rarity),
]));
const CURRENCY_NAMES = Object.freeze({
  gold: '金币', soulOrb: '灵魄', breakPill: '渡魂丹', jade: '灵石', incense: '请神香',
});
const STARTER_BALANCE = { gold: 3000, soulOrb: 1200, breakPill: 20, jade: 3000, incense: 10 };
const TALISMAN_COST = { S03: 1800, S04: 2500 };
const STAR_COST = [30, 30, 60, 120, 200];
const STAR_GROWTH = [1, 1.2, 1.25, 1.3, 1.4];
const BREAK_COST = { 10: 10, 20: 30, 30: 80, 40: 80, 50: 180 };
const DUPLICATE_SHARDS = { R: 10, SR: 20, SSR: 30 };
const IDLE_CAP_MINUTES = 8 * 60;
const TRIAL_LIMIT = 2;
const JADE_PER_PULL = 150;
const WALL_LEVELS = [
  // level, HP, damage reduction, initial soulfire, upgrade price
  [1, 1500, 0, 40, 0],
  [5, 2300, 0.04, 55, 3000],
  [10, 3600, 0.08, 80, 12000],
  [20, 7000, 0.15, 100, 45000],
  [30, 12000, 0.22, 120, 120000],
];
const TOWER_MILESTONES = [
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

const TALENT_MAP = Object.fromEntries(TALENT_CONFIGS.map(t => [t.id, t]));
const BESTIARY_MAP = Object.fromEntries(MONSTER_BESTIARY.map(m => [m.id, m]));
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

const positiveInt = number => Number.isFinite(number) ? Math.max(0, Math.floor(number)) : 0;
const clampLevel = (level, max) => Math.min(max, Math.max(1, positiveInt(level)));
const round = (value, digits = 4) => Number(value.toFixed(digits));
const currentDay = now => new Date(now).toDateString();
const isChapterId = id => typeof id === 'string' && /^ch[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id.slice(2)));
const resultError = reason => ({ ok: false, reason });
const canAfford = (wallet, cost) => Object.entries(cost).every(([key, amount]) => wallet[key] >= amount);

function applyCurrency(wallet, amounts, direction = 1) {
  for (const key of Object.keys(CURRENCY_NAMES)) wallet[key] += direction * (amounts[key] ?? 0);
}

function heroLevelCost(level) {
  const brackets = [
    [1, 9, 200, 1200, 100, 600],
    [10, 19, 1500, 4500, 800, 2200],
    [20, 39, 5000, 18000, 2500, 9000],
    [40, 59, 20000, 55000, 10000, 28000],
  ];
  const [start, end, firstGold, lastGold, firstOrb, lastOrb] = brackets.find(([, end]) => level <= end);
  const progress = (level - start) / (end - start);
  return {
    gold: Math.round(firstGold + (lastGold - firstGold) * progress),
    soulOrb: Math.round(firstOrb + (lastOrb - firstOrb) * progress),
    breakPill: BREAK_COST[level] ?? 0,
  };
}

export function computeHeroStats(heroId, { level = 1, stars = 1 } = {}) {
  if (!Object.hasOwn(HERO_CONFIGS, heroId)) return null;
  level = clampLevel(level, META_CONSTANTS.heroMaxLevel);
  stars = clampLevel(stars, META_CONSTANTS.maxStars);
  const breakthroughs = Math.floor((level - 1) / 10);
  const starMult = STAR_GROWTH.slice(0, stars).reduce((total, growth) => total * growth, 1);
  const growth = starMult * (1 + 0.15 * breakthroughs);
  return {
    hpMult: round((1 + 0.08 * (level - 1)) * growth),
    atkMult: round((1 + 0.08 * (level - 1)) * growth),
    defMult: round((1 + 0.06 * (level - 1)) * growth),
    initRage: stars >= 3 ? 30 : 0,
    nextLevelCost: level < META_CONSTANTS.heroMaxLevel ? heroLevelCost(level) : null,
    nextStarCost: STAR_COST[stars] ?? null,
  };
}

function wallValues(level) {
  if (level === 1) return WALL_LEVELS[0];
  const upperIndex = WALL_LEVELS.findIndex(([anchor]) => level <= anchor);
  const lower = WALL_LEVELS[upperIndex - 1];
  const upper = WALL_LEVELS[upperIndex];
  const progress = (level - lower[0]) / (upper[0] - lower[0]);
  return lower.map((value, index) => value + (upper[index] - value) * progress);
}

export function computeWallStats(level = 1) {
  level = clampLevel(level, META_CONSTANTS.wallMaxLevel);
  const [, hp, reduction, soulfire] = wallValues(level);
  return {
    wallMaxHp: Math.round(hp),
    wallDmgReduce: round(reduction),
    initSoulfire: Math.round(soulfire),
    nextCost: level < META_CONSTANTS.wallMaxLevel ? { gold: Math.round(wallValues(level + 1)[4]) } : null,
  };
}

export function computeTowerStats(level = 1) {
  level = clampLevel(level, META_CONSTANTS.towerMaxLevel);
  return {
    effectMult: round(1 + 0.06 * (level - 1)),
    costMult: round(1 - 0.05 * Math.floor(level / 5)),
    nextCost: level < META_CONSTANTS.towerMaxLevel ? { gold: 450 * level } : null,
  };
}

export function computeTalentBonuses(talents = {}) {
  const lv = id => positiveInt(talents[id]);
  return {
    soulfireMult: round(1 + lv('soulfireGain') * 0.10),
    extraRefreshes: lv('extraRefresh'),
    critRateBonus: round(lv('critBoost') * 0.03),
    swapCdMult: round(Math.max(0.25, 1 - lv('swiftSwap') * 0.15)),
    swapHasteBonus: lv('swiftSwap') > 0 ? 0.10 : 0,
    talismanRageGain: lv('talismanRage') * 12,
    bossDmgMult: round(1 + lv('bossSlayer') * 0.06),
  };
}

export function computePowerScore(state) {
  let score = state.wallLevel * 120;
  for (const id of state.squadIds) {
    const p = state.heroes[id];
    if (!p?.unlocked) continue;
    const stats = computeHeroStats(id, p);
    const base = HERO_CONFIGS[id];
    const rarityW = base.rarity === 'SSR' ? 1.3 : base.rarity === 'SR' ? 1.15 : 1.0;
    score += Math.round((base.hp * 0.15 * stats.hpMult + base.atk * 5 * stats.atkMult) * rarityW);
  }
  for (const id of TOWER_IDS) score += (state.towerLevels[id] || 1) * 90;
  for (const t of TALENT_CONFIGS) score += (state.talents?.[t.id] || 0) * 180;
  score += (state.bestiary?.seenIds?.length || 0) * 110;
  return Math.round(score);
}

export function getBattleModifiers(state) {
  const { selectedChapterId: chapterId, captainId, selectedTalismanId: talismanId } = state;
  const squadIds = [...state.squadIds];
  const { wallMaxHp, wallDmgReduce, initSoulfire } = computeWallStats(state.wallLevel);
  const heroBonuses = Object.fromEntries(HERO_IDS.map(id => {
    const { hpMult, atkMult, defMult, initRage } = computeHeroStats(id, state.heroes[id]);
    return [id, { hpMult, atkMult, defMult, initRage }];
  }));
  const heroStarPerks = Object.fromEntries(HERO_IDS.map(id => {
    const stars = state.heroes[id]?.stars || 1;
    return [id, { stars, critDmgBonus: stars >= 4 ? 0.25 : 0, ultDmgBonus: stars >= 5 ? 0.25 : 0 }];
  }));
  const towerBonuses = Object.fromEntries(TOWER_IDS.map(id => {
    const { effectMult, costMult } = computeTowerStats(state.towerLevels[id]);
    return [id, { effectMult, costMult }];
  }));
  const talentBonuses = computeTalentBonuses(state.talents);
  const bestiaryCount = state.bestiary?.seenIds?.length || 0;
  const bestiaryDmgMult = round(1 + bestiaryCount * BESTIARY_DMG_PER_ENTRY);
  return {
    chapterId, captainId, talismanId, squadIds,
    wallMaxHp, wallDmgReduce, initSoulfire,
    heroBonuses, heroStarPerks, towerBonuses,
    talentBonuses, bestiaryDmgMult,
  };
}

function freshState(now) {
  return {
    currencies: { ...STARTER_BALANCE },
    heroes: Object.fromEntries(HERO_IDS.map(id => [
      id, { unlocked: STARTER_HEROES.includes(id), level: 1, stars: 1, shards: 0 },
    ])),
    captainId: STARTER_HEROES[0],
    squadIds: [...STARTER_HEROES],
    wallLevel: 1,
    towerLevels: Object.fromEntries(TOWER_IDS.map(id => [id, 1])),
    unlockedTalismans: ['S01', 'S02'],
    selectedTalismanId: 'S01',
    selectedChapterId: 'ch1',
    clearedChapters: [],
    bestWaveByChapter: {},
    lastClaimAt: now,
    gacha: {
      totalPulls: 0,
      pullsSinceSsr: 0,
      hasSsr: false,
      blockHasSr: false,
      wishlistId: null,
      wishlistGuaranteed: false,
      lastFreeDay: '',
    },
    tombTrial: { day: '', count: 0 },
    claimedTowerMilestones: [],
    talents: Object.fromEntries(TALENT_CONFIGS.map(t => [t.id, 0])),
    bestiary: { seenIds: [], claimedIds: [] },
  };
}

function restoreState(saved, now) {
  const state = freshState(now);
  if (!saved || typeof saved !== 'object') return state;
  for (const key of Object.keys(CURRENCY_NAMES)) {
    if (Number.isFinite(saved.currencies?.[key])) state.currencies[key] = positiveInt(saved.currencies[key]);
  }
  for (const id of HERO_IDS) {
    const hero = saved.heroes?.[id];
    if (!hero || typeof hero !== 'object') continue;
    state.heroes[id] = {
      unlocked: STARTER_HEROES.includes(id) || hero.unlocked === true,
      level: clampLevel(hero.level, META_CONSTANTS.heroMaxLevel),
      stars: clampLevel(hero.stars, META_CONSTANTS.maxStars),
      shards: positiveInt(hero.shards),
    };
  }
  if (HERO_IDS.includes(saved.captainId) && state.heroes[saved.captainId].unlocked) state.captainId = saved.captainId;
  const squad = Array.isArray(saved.squadIds) ? saved.squadIds : state.squadIds;
  state.squadIds = [...new Set(squad.filter(id => HERO_IDS.includes(id) && state.heroes[id].unlocked))]
    .slice(0, META_CONSTANTS.squadLimit);
  if (!state.squadIds.includes(state.captainId)) {
    state.squadIds = [state.captainId, ...state.squadIds].slice(0, META_CONSTANTS.squadLimit);
  }
  state.wallLevel = clampLevel(saved.wallLevel, META_CONSTANTS.wallMaxLevel);
  for (const id of TOWER_IDS) state.towerLevels[id] = clampLevel(saved.towerLevels?.[id], META_CONSTANTS.towerMaxLevel);
  for (const id of TALISMAN_IDS) {
    if (Array.isArray(saved.unlockedTalismans) && saved.unlockedTalismans.includes(id) && !state.unlockedTalismans.includes(id)) {
      state.unlockedTalismans.push(id);
    }
  }
  if (state.unlockedTalismans.includes(saved.selectedTalismanId)) state.selectedTalismanId = saved.selectedTalismanId;
  if (Array.isArray(saved.clearedChapters)) state.clearedChapters = [...new Set(saved.clearedChapters.filter(isChapterId))];
  if (canSelectChapter(state, saved.selectedChapterId)) state.selectedChapterId = saved.selectedChapterId;
  for (const [id, wave] of Object.entries(saved.bestWaveByChapter ?? {})) {
    if (isChapterId(id)) state.bestWaveByChapter[id] = positiveInt(wave);
  }
  if (Number.isFinite(saved.lastClaimAt)) state.lastClaimAt = positiveInt(saved.lastClaimAt);
  const gacha = saved.gacha ?? {};
  state.gacha = {
    totalPulls: positiveInt(gacha.totalPulls),
    pullsSinceSsr: Math.min(49, positiveInt(gacha.pullsSinceSsr)),
    hasSsr: gacha.hasSsr === true,
    blockHasSr: gacha.blockHasSr === true,
    wishlistId: HERO_POOL.SSR.includes(gacha.wishlistId) ? gacha.wishlistId : null,
    wishlistGuaranteed: gacha.wishlistGuaranteed === true,
    lastFreeDay: typeof gacha.lastFreeDay === 'string' ? gacha.lastFreeDay : '',
  };
  if (typeof saved.tombTrial?.day === 'string') {
    state.tombTrial = { day: saved.tombTrial.day, count: Math.min(TRIAL_LIMIT, positiveInt(saved.tombTrial.count)) };
  }
  if (Array.isArray(saved.claimedTowerMilestones)) {
    state.claimedTowerMilestones = TOWER_MILESTONES.map(({ id }) => id).filter(id => saved.claimedTowerMilestones.includes(id));
  }
  for (const t of TALENT_CONFIGS) {
    if (Number.isFinite(saved.talents?.[t.id])) {
      state.talents[t.id] = Math.min(t.maxLevel, positiveInt(saved.talents[t.id]));
    }
  }
  if (Array.isArray(saved.bestiary?.seenIds)) {
    state.bestiary.seenIds = [...new Set(saved.bestiary.seenIds.filter(id => Object.hasOwn(BESTIARY_MAP, id)))];
  }
  if (Array.isArray(saved.bestiary?.claimedIds)) {
    state.bestiary.claimedIds = [...new Set(saved.bestiary.claimedIds.filter(id => state.bestiary.seenIds.includes(id)))];
  }
  return state;
}

function browserStorage() {
  try {
    return globalThis.window?.localStorage;
  } catch {
    return undefined;
  }
}

function canSelectChapter(state, id) {
  return isChapterId(id) && (id === 'ch1' || state.clearedChapters.includes(id)
    || state.clearedChapters.includes('ch' + (Number(id.slice(2)) - 1)));
}

function idlePreview(state, now) {
  const minutes = Math.min(IDLE_CAP_MINUTES, positiveInt((now - state.lastClaimAt) / 60_000));
  const cleared = state.clearedChapters.length;
  return { minutes, gold: minutes * (12 + 5 * cleared), soulOrb: minutes * (5 + 2 * cleared) };
}

function towerMilestones(state) {
  return TOWER_MILESTONES.map(milestone => ({
    ...milestone,
    claimed: state.claimedTowerMilestones.includes(milestone.id),
    unlocked: milestone.wave
      ? (state.bestWaveByChapter[milestone.chapterId] ?? 0) >= milestone.wave
      : state.clearedChapters.includes(milestone.chapterId),
  }));
}

function choose(list, rng) {
  return list[Math.floor(rng() * list.length)];
}

function rollSummon(state, rng, requireSr) {
  const gacha = state.gacha;
  const pullNumber = gacha.totalPulls + 1;
  const ssrStreak = gacha.pullsSinceSsr + 1;
  const ssrChance = 0.02 + 0.05 * Math.max(0, ssrStreak - META_CONSTANTS.softPity + 1);
  const firstSsrDue = !gacha.hasSsr && pullNumber >= META_CONSTANTS.newbiePity;
  const srDue = requireSr || (pullNumber % 10 === 0 && !gacha.blockHasSr);
  const roll = rng();
  let rarity;
  if (firstSsrDue || ssrStreak >= META_CONSTANTS.hardPity || roll < ssrChance) rarity = 'SSR';
  else if (srDue || roll < ssrChance + 0.15) rarity = 'SR';
  else if (roll < ssrChance + 0.63) rarity = 'R';
  else rarity = 'material';

  gacha.totalPulls++;
  gacha.pullsSinceSsr = rarity === 'SSR' ? 0 : ssrStreak;
  gacha.blockHasSr = pullNumber % 10 !== 0 && (gacha.blockHasSr || rarity === 'SR' || rarity === 'SSR');
  if (rarity === 'material') {
    const reward = choose([{ gold: 220 }, { soulOrb: 100 }, { breakPill: 2 }], rng);
    applyCurrency(state.currencies, reward);
    return { rarity, reward };
  }

  let heroId;
  if (rarity === 'SSR') {
    gacha.hasSsr = true;
    if (gacha.wishlistId) {
      const onWish = gacha.wishlistGuaranteed || rng() < 0.5;
      heroId = onWish ? gacha.wishlistId : choose(HERO_POOL.SSR.filter(id => id !== gacha.wishlistId), rng);
      gacha.wishlistGuaranteed = !onWish;
    }
  }
  heroId ??= choose(HERO_POOL[rarity], rng);
  const hero = state.heroes[heroId];
  const duplicate = hero.unlocked;
  const shards = duplicate ? DUPLICATE_SHARDS[rarity] : 0;
  hero.unlocked = true;
  hero.shards += shards;
  return { rarity, heroId, duplicate, shards };
}

export function createMetaStore(storage = browserStorage()) {
  let saved;
  try {
    saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    saved = null;
  }
  let state = restoreState(saved, Date.now());
  let lastNewBestiaryCount = 0;

  function save(next) {
    storage?.setItem(STORAGE_KEY, JSON.stringify(next));
    state = next;
  }

  function mutate(action) {
    const next = structuredClone(state);
    const result = action(next);
    if (result.ok) save(next);
    return result;
  }

  // Persist the initial timestamp so idle rewards accrue before the first action.
  if (!saved) {
    try {
      save(state);
    } catch {
      // A denied browser storage can still support an in-memory session.
      storage = undefined;
    }
  }

  return {
    getState: () => structuredClone(state),
    getBattleModifiers: () => getBattleModifiers(state),
    getPowerScore: () => computePowerScore(state),
    getLastNewBestiaryCount: () => lastNewBestiaryCount,
    canSelectChapter: id => canSelectChapter(state, id),
    getIdlePreview: (now = Date.now()) => idlePreview(state, now),
    getTowerMilestones: () => towerMilestones(state),
    getBestiaryStatus: () => {
      const seen = new Set(state.bestiary.seenIds);
      const claimed = new Set(state.bestiary.claimedIds);
      const entries = MONSTER_BESTIARY.map(entry => ({
        ...entry,
        unlocked: seen.has(entry.id),
        claimed: claimed.has(entry.id),
      }));
      return {
        entries,
        unlockedCount: seen.size,
        totalCount: MONSTER_BESTIARY.length,
        dmgBonusPct: Math.round(seen.size * BESTIARY_DMG_PER_ENTRY * 100),
      };
    },
    getTalentCost: id => {
      const cfg = TALENT_MAP[id];
      if (!cfg) return null;
      const lv = state.talents[id] || 0;
      return lv < cfg.maxLevel ? cfg.cost(lv) : null;
    },
    hasFreeSummon: (now = Date.now()) => state.gacha.lastFreeDay !== currentDay(now),
    getTombTrialsLeft: (now = Date.now()) => TRIAL_LIMIT - (state.tombTrial.day === currentDay(now) ? state.tombTrial.count : 0),

    levelUpHero: id => mutate(next => {
      const hero = Object.hasOwn(next.heroes, id) && next.heroes[id];
      if (!hero?.unlocked) return resultError('尚未解锁该灵将');
      const { nextLevelCost } = computeHeroStats(id, hero);
      if (!nextLevelCost) return resultError('灵将已达满级');
      if (!canAfford(next.currencies, nextLevelCost)) return resultError('升级材料不足');
      applyCurrency(next.currencies, nextLevelCost, -1);
      hero.level++;
      return { ok: true, level: hero.level };
    }),

    starUpHero: id => mutate(next => {
      const hero = Object.hasOwn(next.heroes, id) && next.heroes[id];
      if (!hero) return resultError('灵将不存在');
      const cost = STAR_COST[hero.unlocked ? hero.stars : 0];
      if (cost === undefined) return resultError('灵将已达满星');
      if (hero.shards < cost) return resultError('残魂碎片不足');
      hero.shards -= cost;
      if (hero.unlocked) hero.stars++;
      else hero.unlocked = true;
      return { ok: true, stars: hero.stars };
    }),

    setCaptain: id => mutate(next => {
      if (!HERO_IDS.includes(id) || !next.heroes[id].unlocked) return resultError('尚未解锁该灵将');
      if (!next.squadIds.includes(id)) {
        if (next.squadIds.length >= META_CONSTANTS.squadLimit) return resultError('编队已满，请先移出一名灵将');
        next.squadIds.push(id);
      }
      next.captainId = id;
      return { ok: true };
    }),

    toggleSquadHero: id => mutate(next => {
      if (!HERO_IDS.includes(id) || !next.heroes[id].unlocked) return resultError('尚未解锁该灵将');
      if (next.captainId === id) return resultError('队长必须留在编队');
      if (next.squadIds.includes(id)) next.squadIds = next.squadIds.filter(heroId => heroId !== id);
      else {
        if (next.squadIds.length >= META_CONSTANTS.squadLimit) return resultError('编队已满');
        next.squadIds.push(id);
      }
      return { ok: true };
    }),

    upgradeWall: () => mutate(next => {
      const { nextCost } = computeWallStats(next.wallLevel);
      if (!nextCost) return resultError('镇魂灵脉已达满级');
      if (!canAfford(next.currencies, nextCost)) return resultError('金币不足');
      applyCurrency(next.currencies, nextCost, -1);
      return { ok: true, level: ++next.wallLevel };
    }),

    upgradeTowerTech: id => mutate(next => {
      if (!TOWER_IDS.includes(id)) return resultError('镇物塔不存在');
      const { nextCost } = computeTowerStats(next.towerLevels[id]);
      if (!nextCost) return resultError('镇物科技已达满级');
      if (!canAfford(next.currencies, nextCost)) return resultError('金币不足');
      applyCurrency(next.currencies, nextCost, -1);
      return { ok: true, level: ++next.towerLevels[id] };
    }),

    getTalismanCost: id => Object.hasOwn(TALISMAN_COST, id) ? { gold: TALISMAN_COST[id] } : null,

    unlockTalisman: id => mutate(next => {
      if (!TALISMAN_IDS.includes(id)) return resultError('镇魂符不存在');
      if (next.unlockedTalismans.includes(id)) return resultError('镇魂符已解锁');
      const cost = { gold: TALISMAN_COST[id] };
      if (!canAfford(next.currencies, cost)) return resultError('金币不足');
      applyCurrency(next.currencies, cost, -1);
      next.unlockedTalismans.push(id);
      return { ok: true };
    }),

    selectTalisman: id => mutate(next => {
      if (!next.unlockedTalismans.includes(id)) return resultError('尚未解锁该镇魂符');
      next.selectedTalismanId = id;
      return { ok: true };
    }),

    selectChapter: id => mutate(next => {
      if (!canSelectChapter(next, id)) return resultError('请先通关前一章');
      next.selectedChapterId = id;
      return { ok: true };
    }),

    claimIdleRewards: (now = Date.now()) => mutate(next => {
      const { minutes, gold, soulOrb } = idlePreview(next, now);
      if (!minutes) return resultError('聚宝盆每分钟积累一次收益');
      next.lastClaimAt = minutes === IDLE_CAP_MINUTES ? now : next.lastClaimAt + minutes * 60_000;
      const reward = { gold, soulOrb };
      applyCurrency(next.currencies, reward);
      return { ok: true, reward };
    }),

    setWishlist: id => mutate(next => {
      if (id !== null && !HERO_POOL.SSR.includes(id)) return resultError('请选择一名绝品灵将');
      next.gacha.wishlistId = id;
      return { ok: true };
    }),

    summon: (count = 1, rng = Math.random, now = Date.now()) => mutate(next => {
      if (count !== 1 && count !== 10) return resultError('请选择单抽或十连');
      const day = currentDay(now);
      const free = count === 1 && next.gacha.lastFreeDay !== day;
      const incense = free ? 0 : Math.min(count, next.currencies.incense);
      const jade = free ? 0 : (count - incense) * JADE_PER_PULL;
      const cost = { incense, jade };
      if (!canAfford(next.currencies, cost)) return resultError('请神香或灵石不足');
      if (free) next.gacha.lastFreeDay = day;
      applyCurrency(next.currencies, cost, -1);
      const pulls = [];
      let batchHasSr = false;
      for (let i = 0; i < count; i++) {
        const pull = rollSummon(next, rng, count === 10 && i === 9 && !batchHasSr);
        batchHasSr ||= pull.rarity === 'SSR' || pull.rarity === 'SR';
        pulls.push(pull);
      }
      return { ok: true, free, cost, pulls };
    }),

    claimTombTrial: (now = Date.now()) => mutate(next => {
      const day = currentDay(now);
      const count = next.tombTrial.day === day ? next.tombTrial.count : 0;
      if (count >= TRIAL_LIMIT) return resultError('今日古墓探险次数已用完');
      const reward = { gold: 900, soulOrb: 350, breakPill: 5 };
      next.tombTrial = { day, count: count + 1 };
      applyCurrency(next.currencies, reward);
      return { ok: true, reward };
    }),

    claimTowerMilestone: id => mutate(next => {
      const milestone = towerMilestones(next).find(entry => (
        (id === undefined || entry.id === id) && entry.unlocked && !entry.claimed
      ));
      if (!milestone) return resultError('暂无可领取的镇魂塔奖励');
      const { jade, incense } = milestone;
      const reward = { jade, incense };
      next.claimedTowerMilestones.push(milestone.id);
      applyCurrency(next.currencies, reward);
      return { ok: true, reward };
    }),

    upgradeTalent: id => mutate(next => {
      const cfg = TALENT_MAP[id];
      if (!cfg) return resultError('秘术不存在');
      const lv = next.talents[id] || 0;
      if (lv >= cfg.maxLevel) return resultError('该秘术已达满级');
      const cost = cfg.cost(lv);
      if (!canAfford(next.currencies, cost)) return resultError('升级材料不足');
      applyCurrency(next.currencies, cost, -1);
      next.talents[id] = lv + 1;
      return { ok: true, level: lv + 1 };
    }),

    claimBestiaryReward: id => mutate(next => {
      const entry = BESTIARY_MAP[id];
      if (!entry) return resultError('图鉴条目不存在');
      if (!next.bestiary.seenIds.includes(id)) return resultError('尚未遭遇该邪祟');
      if (next.bestiary.claimedIds.includes(id)) return resultError('首遇悬赏已领取');
      next.bestiary.claimedIds.push(id);
      const reward = { jade: entry.rewardJade };
      applyCurrency(next.currencies, reward);
      return { ok: true, reward };
    }),

    settleBattle({ chapterId, victory, waveReached, kills, seenMonsters = [] }) {
      if (!isChapterId(chapterId)) throw new RangeError('Invalid battle chapter');
      const next = structuredClone(state);
      const wave = positiveInt(waveReached);
      const killCount = positiveInt(kills);
      const firstClear = Boolean(victory) && !next.clearedChapters.includes(chapterId);
      const reward = {
        gold: wave * 45 + killCount * 3 + (victory ? 400 : 0),
        soulOrb: wave * 18 + killCount + (victory ? 150 : 0),
        breakPill: (victory ? 3 : 0) + (firstClear ? 7 : 0),
        jade: firstClear ? 750 : 0,
        incense: firstClear ? 5 : 0,
        firstClear,
      };
      next.bestWaveByChapter[chapterId] = Math.max(wave, next.bestWaveByChapter[chapterId] ?? 0);
      if (firstClear) next.clearedChapters.push(chapterId);

      // 随关卡波次与实战遭遇解锁邪祟图鉴
      const unlockedBefore = next.bestiary.seenIds.length;
      const seenSet = new Set(next.bestiary.seenIds);
      for (const id of seenMonsters) {
        if (Object.hasOwn(BESTIARY_MAP, id)) seenSet.add(id);
      }
      const chDef = CHAPTER_MAP[chapterId];
      if (chDef) {
        const waveLimit = victory ? chDef.waves.length : Math.min(wave, chDef.waves.length);
        for (let i = 0; i < waveLimit; i++) {
          for (const sp of chDef.waves[i].spawns) {
            if (Object.hasOwn(BESTIARY_MAP, sp.type)) seenSet.add(sp.type);
          }
        }
      }
      next.bestiary.seenIds = [...seenSet];
      lastNewBestiaryCount = Math.max(0, next.bestiary.seenIds.length - unlockedBefore);

      applyCurrency(next.currencies, reward);
      save(next);
      return reward;
    },
  };
}
