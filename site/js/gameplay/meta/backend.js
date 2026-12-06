import { CHAPTERS } from '../../data/chapters.js';
import { HERO_CONFIGS, TALISMAN_CONFIGS } from '../../data/config.js';
import { BattleEngine } from '../../engine/battle-engine.js';
import { createMetaService, createMetaStore } from './store.js';

const fail = reason => ({ ok: false, reason });
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isIdentifier = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 128;
const isActionId = value => isIdentifier(value) && !Object.hasOwn(Object.prototype, value);
const noPayload = value => value === undefined;
const actionPayloads = new Map([
  ['levelUpHero', isActionId], ['starUpHero', isActionId], ['setCaptain', isActionId],
  ['toggleSquadHero', isActionId], ['upgradeTowerTech', isActionId], ['unlockTalisman', isActionId],
  ['selectTalisman', isActionId], ['selectChapter', isActionId], ['upgradeTalent', isActionId],
  ['claimBestiaryReward', isActionId],
  ['claimTowerMilestone', value => value === undefined || isActionId(value)],
  ['setWishlist', value => value === null || isActionId(value)],
  ['summon', value => value === undefined || value === 1 || value === 10],
  ['upgradeWall', noPayload], ['claimIdleRewards', noPayload], ['claimTombTrial', noPayload],
]);

async function verifyBattle(replay) {
  if (!isRecord(replay)) return fail('Expected a replay object');
  const { seed, commands = [], maxTicks = 18_000, metaModifiers = {} } = replay;
  if (!Number.isSafeInteger(seed)) return fail('seed must be a safe integer');
  if (!Number.isSafeInteger(maxTicks) || maxTicks < 0 || maxTicks > 36_000) {
    return fail('maxTicks must be an integer from 0 to 36000');
  }
  if (!Array.isArray(commands)) return fail('commands must be an array');
  if (!isRecord(metaModifiers)) return fail('Expected an object for replay modifiers');
  const {
    captainId = metaModifiers.captainId ?? 'U01',
    talismanId = metaModifiers.talismanId ?? 'S01',
    chapterId = metaModifiers.chapterId ?? 'ch1',
  } = replay;
  if (typeof captainId !== 'string' || !Object.hasOwn(HERO_CONFIGS, captainId)
    || typeof talismanId !== 'string' || !Object.hasOwn(TALISMAN_CONFIGS, talismanId)
    || !CHAPTERS.some(chapter => chapter.id === chapterId)) {
    return fail('Unknown captain, talisman, or chapter');
  }

  let lastTick = 0;
  for (const [index, command] of commands.entries()) {
    if (!isRecord(command) || !Number.isSafeInteger(command.tick)
      || command.tick < lastTick || command.tick > maxTicks
      || (command.time !== undefined && (!Number.isFinite(command.time) || command.time < 0))) {
      return fail(`Invalid tick or time for command ${index}`);
    }
    if (typeof command.type !== 'string' || !isRecord(command.payload ?? {})) {
      return fail(`Invalid command ${index}`);
    }
    lastTick = command.tick;
  }

  try {
    let victory = false;
    const engine = new BattleEngine({ onEnd: result => { victory = result.victory; } });
    // Replay options are data. The engine supplies its own hooks.
    engine.reset(captainId, talismanId, { ...metaModifiers, onEvent: undefined, seed, chapterId, headless: true });
    engine.startGame();
    let index = 0;
    while (engine.state !== 'ended') {
      while (commands[index]?.tick === engine.tick) {
        const { type, payload, time } = commands[index];
        if ((time !== undefined && time !== engine.time) || !engine.dispatch({ type, payload })) {
          return fail(`Command ${index} rejected at tick ${engine.tick}`);
        }
        index += 1;
        if (engine.state === 'ended') break;
      }
      if (engine.tick === maxTicks || !engine.step()) break;
      engine.events.clear();
    }
    if (index < commands.length) return fail(`Command ${index} is unreachable at tick ${commands[index].tick}`);

    const snapshot = engine.getReplaySnapshot();
    const { time, state, waveIndex, kills, wallHp, totalDamage, tick } = snapshot;
    if (![time, wallHp, totalDamage].every(Number.isFinite)) {
      return fail('Replay produced non-finite battle statistics');
    }
    const result = {
      ok: true, victory, state, wave: waveIndex + 1, kills, wallHp, totalDamage, tick,
      snapshot, seenMonsters: [...engine.seenMonsters],
    };
    if (globalThis.crypto?.subtle) {
      const canonical = JSON.stringify(snapshot, Object.keys(snapshot).sort());
      const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
      result.replayHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    }
    return result;
  } catch {
    return fail('Battle replay failed');
  }
}

export function createLocalBackend({ store, storage, playerId = 'local' } = {}) {
  const metaStore = store ?? createMetaStore(storage);
  const service = createMetaService(metaStore);
  return {
    mode: 'local',
    playerId,
    store: metaStore,
    async getHealth() {
      return { ok: true, mode: 'local', service: 'yinchailing-local' };
    },
    async getState() {
      return {
        ok: true,
        state: metaStore.getState(),
        powerScore: metaStore.getPowerScore(),
        battleModifiers: metaStore.getBattleModifiers(),
      };
    },
    async dispatch(action, payload, { requestId } = {}) {
      if (requestId !== undefined && !isIdentifier(requestId)) return fail('Invalid requestId');
      if (!actionPayloads.get(action)?.(payload)) return fail('Invalid action or payload');
      return service.dispatch(action, payload, { requestId: requestId && `action:${requestId}` });
    },
    async settleBattle(report, { replay, requestId } = {}) {
      if (requestId !== undefined && !isIdentifier(requestId)) return fail('Invalid requestId');
      if (!isRecord(report)) return fail('Expected a battle report');
      const { chapterId, victory, waveReached, kills, seenMonsters } = report;
      const chapter = CHAPTERS.find(entry => entry.id === chapterId);
      if (!chapter || typeof victory !== 'boolean'
        || !Number.isSafeInteger(waveReached) || waveReached < 1 || waveReached > chapter.waves.length
        || !Number.isSafeInteger(kills) || kills < 0 || kills > 0xffffffff
        || (seenMonsters !== undefined && (!Array.isArray(seenMonsters) || !seenMonsters.every(isIdentifier)))) {
        return fail('Invalid battle report');
      }
      if (replay !== undefined) {
        const result = await verifyBattle(replay);
        if (!result.ok) return result;
        if (result.state !== 'ended') return fail('Settlement requires a completed replay');

        const expected = { ...result.snapshot, victory: result.victory, wave: result.wave, waveReached: result.wave };
        if (result.replayHash !== undefined) expected.replayHash = result.replayHash;
        const actualMonsters = new Set(seenMonsters);
        const differentMonsters = seenMonsters !== undefined && (
          actualMonsters.size !== result.seenMonsters.length || result.seenMonsters.some(id => !actualMonsters.has(id))
        );
        if (differentMonsters || Object.entries(expected).some(([key, value]) => Object.hasOwn(report, key) && report[key] !== value)) {
          return fail('Battle report does not match replay');
        }
        report = { ...report, seenMonsters: result.seenMonsters };
      }
      return service.settleBattle(report, { requestId: requestId && `settle:${requestId}` });
    },
    verifyBattle,
  };
}

export function createRemoteBackend({
  apiBase = '', playerId = 'default', fetchImpl = globalThis.fetch, fallbackLocal = false, localBackend,
} = {}) {
  const base = apiBase.replace(/\/+$/, '');

  async function request(path, body, fallback) {
    const options = body === undefined ? undefined : {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    };
    let response;
    try {
      response = await fetchImpl(base + path, options);
    } catch (error) {
      if (!fallbackLocal) throw error;
      localBackend ??= createLocalBackend({ playerId });
      return { ...await fallback(localBackend), degradedToLocal: true };
    }
    // Router errors also carry the backend's JSON result.
    return response.json();
  }

  return {
    mode: 'remote',
    playerId,
    getHealth: () => request('/api/health', undefined, local => local.getHealth()),
    getState: () => request(`/api/meta/state?playerId=${encodeURIComponent(playerId)}`, undefined, local => local.getState()),
    dispatch: (action, payload, { requestId } = {}) => request(
      '/api/meta/action', { playerId, action, payload, requestId },
      local => local.dispatch(action, payload, { requestId }),
    ),
    settleBattle: (report, { replay, requestId } = {}) => request(
      '/api/meta/settle', { playerId, report, replay, requestId },
      local => local.settleBattle(report, { replay, requestId }),
    ),
    verifyBattle: replay => request('/api/battle/verify', replay ?? null, local => local.verifyBattle(replay)),
  };
}

export function createGameBackend({
  mode, apiBase, playerId, storage, fetchImpl, fallbackLocal = true, localBackend,
} = {}) {
  if (mode === 'remote' || apiBase) {
    if (fallbackLocal && storage !== undefined && !localBackend) {
      localBackend = createLocalBackend({ playerId, storage });
    }
    return createRemoteBackend({ apiBase, playerId, fetchImpl, fallbackLocal, localBackend });
  }
  return createLocalBackend({ playerId, storage });
}

export function resolveBackendConfig(search = globalThis.location?.search || '') {
  const params = new URLSearchParams(search);
  const apiBase = params.get('api')?.trim();
  return apiBase
    ? { mode: 'remote', apiBase, playerId: params.get('player') || 'default' }
    : { mode: 'local', apiBase: '', playerId: 'local' };
}
