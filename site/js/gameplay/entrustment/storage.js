export const ENTRUSTMENT_STORAGE_KEY = 'yinchailing_entrustment_v1';
const fields = ['attemptId', 'challengeId', 'contentVersion', 'seed', 'outcome', 'completed', 'victory', 'interruptedRounds', 'interruptedCircles', 'sources', 'roundsBySource', 'circlesBySource', 'wallHp', 'wallMaxHp', 'wallShield', 'durationSec', 'endTick', 'wave', 'usedTalismanCount', 'finishedAt'];
const empty = () => ({ schemaVersion: 1, challenges: {} });
const clone = value => JSON.parse(JSON.stringify(value));
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const validId = value => typeof value === 'string' && value.trim().length > 0 && !['__proto__', 'constructor', 'prototype'].includes(value);
function defaultBrowserStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}
function validSummary(value, challengeId, version) {
  if (!object(value) || !validId(value.attemptId) || value.challengeId !== challengeId || value.contentVersion !== version || typeof value.completed !== 'boolean') return false;
  for (const key of ['seed', 'interruptedRounds', 'interruptedCircles', 'wallHp', 'wallMaxHp', 'wallShield', 'durationSec', 'endTick', 'wave', 'usedTalismanCount', 'finishedAt']) {
    if (value[key] !== undefined && (typeof value[key] !== 'number' || !Number.isFinite(value[key]))) return false;
  }
  if (value.victory !== undefined && typeof value.victory !== 'boolean') return false;
  if (value.outcome !== undefined && typeof value.outcome !== 'string') return false;
  if (value.sources !== undefined && (!Array.isArray(value.sources) || value.sources.some(item => typeof item !== 'string'))) return false;
  for (const key of ['roundsBySource', 'circlesBySource']) {
    if (value[key] !== undefined && (!object(value[key]) || Object.values(value[key]).some(n => typeof n !== 'number' || !Number.isFinite(n)))) return false;
  }
  return true;
}
function normalize(value) {
  if (!object(value) || value.schemaVersion !== 1 || !object(value.challenges)) return empty();
  const state = empty();
  for (const [id, challenge] of Object.entries(value.challenges)) {
    if (!validId(id) || !object(challenge) || !object(challenge.versions)) return empty();
    const versions = {};
    for (const [version, record] of Object.entries(challenge.versions)) {
      if (!validId(version) || !object(record) || !validSummary(record.latest, id, version) || (record.firstCompletion !== null && (!validSummary(record.firstCompletion, id, version) || !record.firstCompletion.completed))) return empty();
      versions[version] = { latest: summarize(record.latest), firstCompletion: record.firstCompletion ? summarize(record.firstCompletion) : null };
    }
    state.challenges[id] = { versions };
  }
  return state;
}
function summarize(result) {
  const summary = {};
  for (const key of fields) if (result[key] !== undefined) summary[key] = clone(result[key]);
  return summary;
}
export function createEntrustmentStore(storage = defaultBrowserStorage()) {
  let state;
  try { const raw = storage?.getItem(ENTRUSTMENT_STORAGE_KEY); state = raw ? normalize(JSON.parse(raw)) : empty(); } catch { state = empty(); }
  function getChallengeRecord(challengeId, contentVersion) {
    const versions = validId(challengeId) && Object.hasOwn(state.challenges, challengeId) ? state.challenges[challengeId].versions : {};
    const describe = (version, record) => ({ contentVersion: version, latest: record?.latest ?? null, firstCompletion: record?.firstCompletion ?? null, completed: Boolean(record?.firstCompletion) });
    const current = describe(contentVersion, versions[contentVersion]);
    delete current.contentVersion;
    const legacyVersions = Object.entries(versions).filter(([version]) => version !== contentVersion).map(([version, record]) => describe(version, record));
    return clone({ challengeId, contentVersion, current, legacyVersions, hasLegacyCompletion: legacyVersions.some(item => item.completed) });
  }
  function recordAttempt(result) {
    if (!object(result) || !validId(result.challengeId) || !validId(result.contentVersion) || !validId(result.attemptId)) throw new TypeError('Invalid entrustment attempt identity');
    const summary = summarize(result);
    const { challengeId, contentVersion } = summary;
    const next = clone(state);
    const challenge = next.challenges[challengeId] ??= { versions: {} };
    const previous = challenge.versions[contentVersion];
    const isFirstCompletion = result.completed === true && !previous?.firstCompletion;
    challenge.versions[contentVersion] = { latest: summary, firstCompletion: isFirstCompletion ? clone(summary) : (previous?.firstCompletion ?? null) };
    state = next;
    try {
      if (!storage || typeof storage.setItem !== 'function') throw new Error('storage unavailable');
      storage.setItem(ENTRUSTMENT_STORAGE_KEY, JSON.stringify(next));
      return { ok: true, persisted: true, record: clone(summary), isFirstCompletion };
    } catch {
      return { ok: false, persisted: false, reason: '未能保存本机委托记录（存储不可用或空间不足）', record: clone(summary), isFirstCompletion };
    }
  }
  return { getState: () => clone(state), getChallengeRecord, recordAttempt };
}
