import { computeBattleModifiers, computePowerScore, getTalentCost, getTalismanCost } from './formulas.js';
import { loadMetaState, normalizeState, persistInitialState, saveMetaState } from './persistence.js';
import * as roster from './roster.js';
import * as relics from './relics.js';
import * as gacha from './gacha.js';
import * as trials from './trials.js';

export { BESTIARY_DMG_PER_ENTRY, META_CONSTANTS, TALENT_CONFIGS } from './constants.js';
export {
  computeBattleModifiers as getBattleModifiers, computeHeroStats, computePowerScore, computeTalentBonuses,
  computeTowerStats, computeWallStats,
} from './formulas.js';

function browserStorage() {
  try {
    return globalThis.window?.localStorage;
  } catch {
    return undefined;
  }
}

export function createMetaStore(storage = browserStorage()) {
  const saved = loadMetaState(storage);
  let state = normalizeState(saved, Date.now());
  let lastNewBestiaryCount = 0;

  function save(next) {
    saveMetaState(storage, next);
    state = next;
  }

  function mutate(action) {
    const next = structuredClone(state);
    const result = action(next);
    if (result.ok) save(next);
    return result;
  }

  if (!saved) storage = persistInitialState(storage, state);

  return {
    getState: () => structuredClone(state),
    getBattleModifiers: () => computeBattleModifiers(state),
    getPowerScore: () => computePowerScore(state),
    getLastNewBestiaryCount: () => lastNewBestiaryCount,
    canSelectChapter: id => relics.canSelectChapter(state, id),
    getIdlePreview: (now = Date.now()) => trials.getIdlePreview(state, now),
    getTowerMilestones: () => trials.getTowerMilestones(state),
    getBestiaryStatus: () => trials.getBestiaryStatus(state),
    getTalentCost: id => getTalentCost(state, id),
    hasFreeSummon: (now = Date.now()) => gacha.hasFreeSummon(state, now),
    getTombTrialsLeft: (now = Date.now()) => trials.getTombTrialsLeft(state, now),
    levelUpHero: id => mutate(next => roster.levelUpHero(next, id)),
    starUpHero: id => mutate(next => roster.starUpHero(next, id)),
    setCaptain: id => mutate(next => roster.setCaptain(next, id)),
    toggleSquadHero: id => mutate(next => roster.toggleSquadHero(next, id)),
    upgradeWall: () => mutate(relics.upgradeWall),
    upgradeTowerTech: id => mutate(next => relics.upgradeTowerTech(next, id)),
    getTalismanCost: id => getTalismanCost(id),
    unlockTalisman: id => mutate(next => relics.unlockTalisman(next, id)),
    selectTalisman: id => mutate(next => relics.selectTalisman(next, id)),
    selectChapter: id => mutate(next => relics.selectChapter(next, id)),
    claimIdleRewards: (now = Date.now()) => mutate(next => trials.claimIdleRewards(next, now)),
    setWishlist: id => mutate(next => gacha.setWishlist(next, id)),
    summon: (count = 1, rng = Math.random, now = Date.now()) => mutate(next => gacha.summon(next, count, rng, now)),
    claimTombTrial: (now = Date.now()) => mutate(next => trials.claimTombTrial(next, now)),
    claimTowerMilestone: id => mutate(next => trials.claimTowerMilestone(next, id)),
    upgradeTalent: id => mutate(next => relics.upgradeTalent(next, id)),
    claimBestiaryReward: id => mutate(next => trials.claimBestiaryReward(next, id)),
    settleBattle({ chapterId, victory, waveReached, kills, seenMonsters }) {
      const report = { chapterId, victory, waveReached, kills, seenMonsters };
      const { next, reward, newBestiaryCount } = trials.settleBattle(state, report);
      lastNewBestiaryCount = newBestiaryCount;
      save(next);
      return reward;
    },
  };
}

// Async adapter with requestId deduplication for gameplay actions.
export function createMetaService(store = createMetaStore()) {
  const seenRequests = new Map();
  const MAX_CACHE = 64;

  function cacheResult(requestId, result) {
    if (!requestId) return result;
    if (seenRequests.size >= MAX_CACHE) {
      const oldest = seenRequests.keys().next().value;
      seenRequests.delete(oldest);
    }
    seenRequests.set(requestId, structuredClone(result));
    return result;
  }

  return {
    store,
    async getState() {
      return store.getState();
    },
    async dispatch(action, payload, { requestId } = {}) {
      if (requestId && seenRequests.has(requestId)) {
        return structuredClone(seenRequests.get(requestId));
      }
      if (typeof store[action] !== 'function') {
        return { ok: false, reason: `未知指令: ${action}` };
      }
      const result = payload === undefined ? store[action]() : store[action](payload);
      return cacheResult(requestId, result);
    },
    async settleBattle(report, { requestId } = {}) {
      if (requestId && seenRequests.has(requestId)) {
        return structuredClone(seenRequests.get(requestId));
      }
      const reward = store.settleBattle(report);
      return cacheResult(requestId, { ok: true, reward, state: store.getState() });
    },
  };
}
