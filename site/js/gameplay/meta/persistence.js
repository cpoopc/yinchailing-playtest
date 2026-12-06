import {
  BESTIARY_MAP, CURRENCY_NAMES, HERO_IDS, HERO_POOL, META_CONSTANTS, STARTER_BALANCE, STARTER_HEROES,
  STORAGE_KEY, TALENT_CONFIGS, TALISMAN_IDS, TOWER_IDS, TOWER_MILESTONES, TRIAL_LIMIT,
  clampLevel, isChapterId, positiveInt,
} from './constants.js';
import { canSelectChapter } from './relics.js';

export const currentDay = now => new Date(now).toDateString();
export const isCurrentDay = (day, now) => day === currentDay(now);

export function createFreshState(now) {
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

export function normalizeState(saved, now) {
  const state = createFreshState(now);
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

export function loadMetaState(storage) {
  try {
    return JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    return null;
  }
}

export function saveMetaState(storage, state) {
  storage?.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function persistInitialState(storage, state) {
  // Save the initial timestamp so idle rewards accrue before the first action.
  try {
    saveMetaState(storage, state);
    return storage;
  } catch {
    return undefined;
  }
}
