import {
  DUPLICATE_SHARDS, HERO_POOL, JADE_PER_PULL, META_CONSTANTS, applyCurrency, canAfford, resultError, spendCurrency,
} from './constants.js';
import { currentDay, isCurrentDay } from './persistence.js';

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

export function hasFreeSummon(state, now) {
  return !isCurrentDay(state.gacha.lastFreeDay, now);
}

export function setWishlist(next, id) {
  if (id !== null && !HERO_POOL.SSR.includes(id)) return resultError('请选择一名绝品灵将');
  next.gacha.wishlistId = id;
  return { ok: true };
}

export function summon(next, count, rng, now) {
  if (count !== 1 && count !== 10) return resultError('请选择单抽或十连');
  const day = currentDay(now);
  const free = count === 1 && next.gacha.lastFreeDay !== day;
  const incense = free ? 0 : Math.min(count, next.currencies.incense);
  const jade = free ? 0 : (count - incense) * JADE_PER_PULL;
  const cost = { incense, jade };
  if (!canAfford(next.currencies, cost)) return resultError('请神香或灵石不足');
  if (free) next.gacha.lastFreeDay = day;
  spendCurrency(next.currencies, cost);
  const pulls = [];
  let batchHasSr = false;
  for (let i = 0; i < count; i++) {
    const pull = rollSummon(next, rng, count === 10 && i === 9 && !batchHasSr);
    batchHasSr ||= pull.rarity === 'SSR' || pull.rarity === 'SR';
    pulls.push(pull);
  }
  return { ok: true, free, cost, pulls };
}
