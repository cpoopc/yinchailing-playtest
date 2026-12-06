import { HERO_IDS, META_CONSTANTS, STAR_COST, canAfford, resultError, spendCurrency } from './constants.js';
import { computeHeroStats } from './formulas.js';

export function levelUpHero(next, id) {
  const hero = Object.hasOwn(next.heroes, id) && next.heroes[id];
  if (!hero?.unlocked) return resultError('尚未解锁该灵将');
  const { nextLevelCost } = computeHeroStats(id, hero);
  if (!nextLevelCost) return resultError('灵将已达满级');
  if (!canAfford(next.currencies, nextLevelCost)) return resultError('升级材料不足');
  spendCurrency(next.currencies, nextLevelCost);
  hero.level++;
  return { ok: true, level: hero.level };
}

export function starUpHero(next, id) {
  const hero = Object.hasOwn(next.heroes, id) && next.heroes[id];
  if (!hero) return resultError('灵将不存在');
  const cost = STAR_COST[hero.unlocked ? hero.stars : 0];
  if (cost === undefined) return resultError('灵将已达满星');
  if (hero.shards < cost) return resultError('残魂碎片不足');
  hero.shards -= cost;
  if (hero.unlocked) hero.stars++;
  else hero.unlocked = true;
  return { ok: true, stars: hero.stars };
}

export function setCaptain(next, id) {
  if (!HERO_IDS.includes(id) || !next.heroes[id].unlocked) return resultError('尚未解锁该灵将');
  if (!next.squadIds.includes(id)) {
    if (next.squadIds.length >= META_CONSTANTS.squadLimit) return resultError('编队已满，请先移出一名灵将');
    next.squadIds.push(id);
  }
  next.captainId = id;
  return { ok: true };
}

export function toggleSquadHero(next, id) {
  if (!HERO_IDS.includes(id) || !next.heroes[id].unlocked) return resultError('尚未解锁该灵将');
  if (next.captainId === id) return resultError('队长必须留在编队');
  if (next.squadIds.includes(id)) next.squadIds = next.squadIds.filter(heroId => heroId !== id);
  else {
    if (next.squadIds.length >= META_CONSTANTS.squadLimit) return resultError('编队已满');
    next.squadIds.push(id);
  }
  return { ok: true };
}
