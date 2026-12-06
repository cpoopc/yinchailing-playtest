import { CHAPTER_MAP, MONSTER_BESTIARY } from '../../data/chapters.js';
import {
  BESTIARY_DMG_PER_ENTRY, BESTIARY_MAP, IDLE_CAP_MINUTES, TOWER_MILESTONES, TRIAL_LIMIT,
  applyCurrency, isChapterId, positiveInt, resultError,
} from './constants.js';
import { currentDay } from './persistence.js';

export function getIdlePreview(state, now) {
  const minutes = Math.min(IDLE_CAP_MINUTES, positiveInt((now - state.lastClaimAt) / 60_000));
  const cleared = state.clearedChapters.length;
  return { minutes, gold: minutes * (12 + 5 * cleared), soulOrb: minutes * (5 + 2 * cleared) };
}

export function getTowerMilestones(state) {
  return TOWER_MILESTONES.map(milestone => ({
    ...milestone,
    claimed: state.claimedTowerMilestones.includes(milestone.id),
    unlocked: milestone.wave
      ? (state.bestWaveByChapter[milestone.chapterId] ?? 0) >= milestone.wave
      : state.clearedChapters.includes(milestone.chapterId),
  }));
}

function getTombTrialCount(state, day) {
  return state.tombTrial.day === day ? state.tombTrial.count : 0;
}

export function getTombTrialsLeft(state, now) {
  return TRIAL_LIMIT - getTombTrialCount(state, currentDay(now));
}

export function getBestiaryStatus(state) {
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
}

export function claimIdleRewards(next, now) {
  const { minutes, gold, soulOrb } = getIdlePreview(next, now);
  if (!minutes) return resultError('聚宝盆每分钟积累一次收益');
  next.lastClaimAt = minutes === IDLE_CAP_MINUTES ? now : next.lastClaimAt + minutes * 60_000;
  const reward = { gold, soulOrb };
  applyCurrency(next.currencies, reward);
  return { ok: true, reward };
}

export function claimTombTrial(next, now) {
  const day = currentDay(now);
  const count = getTombTrialCount(next, day);
  if (count >= TRIAL_LIMIT) return resultError('今日古墓探险次数已用完');
  const reward = { gold: 900, soulOrb: 350, breakPill: 5 };
  next.tombTrial = { day, count: count + 1 };
  applyCurrency(next.currencies, reward);
  return { ok: true, reward };
}

export function claimTowerMilestone(next, id) {
  const milestone = getTowerMilestones(next).find(entry => (
    (id === undefined || entry.id === id) && entry.unlocked && !entry.claimed
  ));
  if (!milestone) return resultError('暂无可领取的镇魂塔奖励');
  const { jade, incense } = milestone;
  const reward = { jade, incense };
  next.claimedTowerMilestones.push(milestone.id);
  applyCurrency(next.currencies, reward);
  return { ok: true, reward };
}

export function claimBestiaryReward(next, id) {
  const entry = BESTIARY_MAP[id];
  if (!entry) return resultError('图鉴条目不存在');
  if (!next.bestiary.seenIds.includes(id)) return resultError('尚未遭遇该邪祟');
  if (next.bestiary.claimedIds.includes(id)) return resultError('首遇悬赏已领取');
  next.bestiary.claimedIds.push(id);
  const reward = { jade: entry.rewardJade };
  applyCurrency(next.currencies, reward);
  return { ok: true, reward };
}

export function settleBattle(state, { chapterId, victory, waveReached, kills, seenMonsters = [] }) {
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
  const newBestiaryCount = Math.max(0, next.bestiary.seenIds.length - unlockedBefore);

  applyCurrency(next.currencies, reward);
  return { next, reward, newBestiaryCount };
}
