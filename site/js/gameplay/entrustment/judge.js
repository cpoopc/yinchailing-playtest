import { ENTRUSTMENT_SOURCE_IDS, formatEntrustmentSourceLabel } from './config.js';
import { TOWER_CONFIGS } from '../../data/config.js';

let attemptSeq = 0;

export function createAttemptId(challengeId = 'entrust') {
  attemptSeq += 1;
  return `${challengeId}_${Date.now()}_${attemptSeq}`;
}

export function isQualifyingInterruptRecord(challenge, record, activeChapterId = null) {
  if (!challenge || !record || typeof record !== 'object') return false;
  if (activeChapterId !== null && activeChapterId !== challenge.chapterId) return false;
  if (record.chapterId !== undefined && record.chapterId !== challenge.chapterId) return false;
  if (record.wave !== challenge.targetWave) return false;
  if (record.interruptWave !== undefined && record.interruptWave !== challenge.targetWave) return false;
  if (record.casterType !== challenge.targetCasterType) return false;
  if (!Number.isSafeInteger(record.casterUid) || record.casterUid <= 0) return false;
  if (!Number.isSafeInteger(record.castGroupId) || record.castGroupId <= 0) return false;
  if (!Number.isSafeInteger(record.removedCount) || record.removedCount <= 0) return false;
  if (typeof record.sourceId !== 'string' || !challenge.allowedSourceIds.includes(record.sourceId)) return false;
  return true;
}

export function buildEntrustmentAdvice({ outcome, sources = [], interruptedRounds = 0, hasBellLv3 = false }) {
  if (outcome === 'completed') {
    const hasS01 = sources.includes(ENTRUSTMENT_SOURCE_IDS.TALISMAN_S01);
    const hasBell = sources.includes(ENTRUSTMENT_SOURCE_IDS.BELL_LV3);
    if (hasS01 && !hasBell) {
      return '已用太上定身符完成打断；下局可试试左下建 Lv.3 镇尸铜钟，走无符控线解法。';
    }
    if (hasBell && !hasS01) {
      return '已用镇尸铜钟 Lv.3 震断蓄力；下局可试试右下聚魂灯塔配 W10 留符反制。';
    }
    return '已结合多种反制打断尸王蓄力并守住灵脉，可再试纯铜钟或单符通关。';
  }
  if (outcome === 'victory_no_interrupt') {
    if (hasBellLv3) {
      return `下局留 1 张太上定身符，等 W10 尸王红圈亮起时施放；Lv.3 镇尸铜钟仅在 ${TOWER_CONFIGS.bell.range} 格射程内且 ${TOWER_CONFIGS.bell.cd} 秒脉冲重合蓄力时触发震断。`;
    }
    return '已守住灵脉，但 W10 未触发有效打断；下局留 1 张太上定身符等红圈亮起施放，或将左下镇尸铜钟升至 Lv.3。';
  }
  if (interruptedRounds >= 1) {
    return '已成功打断尸王蓄力！下局尽早补强输出与右下聚魂灯塔，稳住灵脉即可完成委托。';
  }
  return '下局先稳住中后期清怪与灵脉血线，并留 1 张定身符或左下 Lv.3 镇尸铜钟应对 W10 尸王红圈。';
}

function hasBuiltBellLv3(endPayload) {
  return Array.isArray(endPayload?.builtTowers)
    && endPayload.builtTowers.some(t => t && t.type === 'bell' && Number(t.level) >= 3);
}

export function formatEntrustmentSourcesText(sources = []) {
  if (!Array.isArray(sources) || sources.length === 0) return '无';
  return sources.map(formatEntrustmentSourceLabel).join(' + ');
}

/**
 * Tracks structured engine events for a single entrustment attempt.
 * Shared by both browser runtime and Node QA replay verification.
 */
export function createEntrustmentTracker(challenge, options = {}) {
  if (!challenge) throw new TypeError('Entrustment challenge config is required');
  const attemptId = typeof options.attemptId === 'string' && options.attemptId.length > 0
    ? options.attemptId
    : createAttemptId(challenge.challengeId);
  const seed = Number.isSafeInteger(options.seed) ? options.seed : challenge.seed;
  const onFirstQualifyingInterrupt = typeof options.onFirstQualifyingInterrupt === 'function'
    ? options.onFirstQualifyingInterrupt
    : null;

  const qualifyingGroups = new Map();
  const qualifyingEvents = [];
  let usedTalismanCount = 0;
  let settled = false;
  let finalResult = null;
  let disposed = false;
  const unsubscribers = [];

  function recordInterrupt(record, activeChapterId = challenge.chapterId) {
    if (disposed || settled) return false;
    if (!isQualifyingInterruptRecord(challenge, record, activeChapterId)) return false;
    if (qualifyingGroups.has(record.castGroupId)) return false;

    const normalized = Object.freeze({
      tick: record.tick,
      time: record.time,
      wave: record.wave,
      interruptWave: record.interruptWave ?? record.wave,
      castGroupId: record.castGroupId,
      casterUid: record.casterUid,
      casterType: record.casterType,
      sourceId: record.sourceId,
      removedCount: record.removedCount,
      label: record.label ?? '',
    });
    qualifyingGroups.set(normalized.castGroupId, normalized);
    qualifyingEvents.push(normalized);

    if (qualifyingGroups.size === 1 && onFirstQualifyingInterrupt) {
      onFirstQualifyingInterrupt(normalized);
    }
    return true;
  }

  function recordTalismanCast() {
    if (disposed || settled) return;
    usedTalismanCount += 1;
  }

  function summarizeProgress() {
    const sources = [];
    const roundsBySource = {};
    const circlesBySource = {};
    let interruptedCircles = 0;
    for (const rec of qualifyingGroups.values()) {
      interruptedCircles += rec.removedCount;
      if (!sources.includes(rec.sourceId)) sources.push(rec.sourceId);
      roundsBySource[rec.sourceId] = (roundsBySource[rec.sourceId] || 0) + 1;
      circlesBySource[rec.sourceId] = (circlesBySource[rec.sourceId] || 0) + rec.removedCount;
    }
    return {
      attemptId,
      challengeId: challenge.challengeId,
      contentVersion: challenge.contentVersion,
      chapterId: challenge.chapterId,
      seed,
      settled,
      interruptedRounds: qualifyingGroups.size,
      interruptedCircles,
      sources,
      roundsBySource,
      circlesBySource,
      usedTalismanCount,
      qualifyingEvents: [...qualifyingEvents],
    };
  }

  function finalize(endPayload, { attemptId: incomingAttemptId } = {}) {
    if (disposed) return null;
    if (incomingAttemptId !== undefined && incomingAttemptId !== attemptId) return null;
    if (settled) return null;
    settled = true;

    const progress = summarizeProgress();
    const wallHp = Math.max(0, Math.round(Number(endPayload?.wallHp ?? 0)));
    const wallMaxHp = Math.max(1, Math.round(Number(endPayload?.wallMaxHp ?? challenge.loadoutSummary.wallMaxHp)));
    const wallShield = Math.max(0, Math.round(Number(endPayload?.wallShield ?? 0)));
    const victory = Boolean(endPayload?.victory) && wallHp > 0;
    const wave = Number.isSafeInteger(endPayload?.wave)
      ? endPayload.wave
      : (Number.isSafeInteger(endPayload?.waveIndex) ? endPayload.waveIndex + 1 : 1);
    const endTick = Number.isSafeInteger(endPayload?.tick) ? endPayload.tick : 0;
    const durationSec = Number.isFinite(endPayload?.time) ? +Number(endPayload.time).toFixed(2) : 0;

    let outcome = 'defeated';
    if (victory && progress.interruptedRounds >= 1) outcome = 'completed';
    else if (victory) outcome = 'victory_no_interrupt';

    finalResult = {
      attemptId,
      challengeId: challenge.challengeId,
      contentVersion: challenge.contentVersion,
      chapterId: challenge.chapterId,
      seed,
      outcome,
      completed: outcome === 'completed',
      victory,
      interruptedRounds: progress.interruptedRounds,
      interruptedCircles: progress.interruptedCircles,
      sources: progress.sources,
      roundsBySource: progress.roundsBySource,
      circlesBySource: progress.circlesBySource,
      usedTalismanCount: progress.usedTalismanCount,
      qualifyingEvents: progress.qualifyingEvents,
      wallHp,
      wallMaxHp,
      wallShield,
      wave,
      endTick,
      durationSec,
      advice: buildEntrustmentAdvice({
        outcome,
        sources: progress.sources,
        interruptedRounds: progress.interruptedRounds,
        hasBellLv3: hasBuiltBellLv3(endPayload),
      }),
      finishedAt: Number.isFinite(options.now) ? options.now : Date.now(),
    };
    return finalResult;
  }

  function attach(engine) {
    if (!engine?.events?.on) return () => {};
    const offInterrupt = engine.events.on('TELEGRAPH_INTERRUPTED', payload => {
      recordInterrupt(payload, engine.chapterId);
    });
    const offTalisman = engine.events.on('TALISMAN_CAST', () => {
      recordTalismanCast();
    });
    unsubscribers.push(offInterrupt, offTalisman);
    return () => {
      offInterrupt();
      offTalisman();
    };
  }

  function dispose() {
    disposed = true;
    while (unsubscribers.length > 0) {
      const off = unsubscribers.pop();
      try { off(); } catch {}
    }
  }

  return {
    attemptId,
    challengeId: challenge.challengeId,
    contentVersion: challenge.contentVersion,
    seed,
    attach,
    recordInterrupt,
    recordTalismanCast,
    finalize,
    dispose,
    isSettled: () => settled,
    isDisposed: () => disposed,
    getProgress: summarizeProgress,
    getFinalResult: () => (finalResult ? structuredClone(finalResult) : null),
  };
}
