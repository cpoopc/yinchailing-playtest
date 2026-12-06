import { HERO_CONFIGS } from '../../data/config.js';
import {
  BESTIARY_DMG_PER_ENTRY, BREAK_COST, HERO_IDS, META_CONSTANTS, STAR_COST, STAR_GROWTH,
  TALENT_CONFIGS, TALENT_MAP, TALISMAN_COSTS, TOWER_IDS, WALL_LEVELS, clampLevel, positiveInt, round,
} from './constants.js';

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

function getBattleModifiers(state) {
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

export { getBattleModifiers as computeBattleModifiers };

export function getTalentCost(state, id) {
  const cfg = TALENT_MAP[id];
  if (!cfg) return null;
  const lv = state.talents[id] || 0;
  return lv < cfg.maxLevel ? cfg.cost(lv) : null;
}

export function getTalismanCost(id) {
  return Object.hasOwn(TALISMAN_COSTS, id) ? { gold: TALISMAN_COSTS[id] } : null;
}
