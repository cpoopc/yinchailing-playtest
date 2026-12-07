// Lightweight playtest bridge for automated & critic-bot visual playtesting.
// Only mounted when URL contains ?playtest=1; zero side effects during normal gameplay.

import { getDraftCardContextHint } from '../gameplay/battle/draft-hints.js';

export function attachPlaytestBridge({
  engine,
  metaStore,
  metaUI,
  entrustmentStore,
  launchBattle,
  launchEntrustment,
  getActiveEntrustmentSession,
  getDragState,
  renderBattle,
  syncHud,
  getFirstMinuteCueState,
  getLastEndAttribution,
  getLastEndEntrustmentResult,
}) {
  const params = new URLSearchParams(window.location.search);
  if (params.get('playtest') !== '1') return null;

  function syncDraftOverlay() {
    const draftOverlay = document.getElementById('draft-overlay');
    if (draftOverlay && engine.state !== 'draft') {
      draftOverlay.classList.add('hidden');
      draftOverlay.classList.remove('input-locked');
    }
  }

  function snapshot() {
    const activeSession = getActiveEntrustmentSession?.() ?? null;
    const drag = getDragState?.();
    return {
      mode: activeSession ? 'entrustment' : 'normal',
      state: engine.state,
      bulletTime: Boolean(engine.bulletTime),
      uiBusy: Boolean(engine.uiBusy),
      dragState: drag ? {
        heroUid: drag.heroUid,
        originSlotId: drag.originSlotId,
        hoverSlotId: drag.hoverSlotId,
        pointerType: drag.pointerType,
        pointerX: drag.pointerX,
        pointerY: drag.pointerY,
        liftWorldY: drag.liftWorldY,
        x: drag.x,
        y: drag.y,
        outsideZone: drag.outsideZone,
      } : null,
      chapterId: engine.chapterId,
      chapterName: engine.chapter?.name ?? engine.chapterId,
      seed: engine.seed,
      wave: engine.waveIndex + 1,
      totalWaves: engine.waves?.length ?? 0,
      time: +engine.time.toFixed(2),
      tick: engine.tick,
      speed: engine.speed,
      autoUlt: engine.autoUlt,
      wallHp: Math.round(engine.wallHp),
      wallMaxHp: Math.round(engine.wallMaxHp),
      wallHpPct: Math.round((100 * engine.wallHp) / Math.max(1, engine.wallMaxHp)),
      wallShield: Math.round(engine.wallShield || 0),
      soulfire: Math.round(engine.soulfire || 0),
      level: engine.level,
      exp: Math.round(engine.exp || 0),
      kills: engine.kills,
      totalDamage: Math.round(engine.totalDamage || 0),
      riverFogActive: Boolean(engine.riverFogActive),
      heroes: engine.heroes.map(h => ({
        uid: h.uid,
        id: h.id,
        name: h.cfg?.name ?? h.id,
        role: h.cfg?.role ?? null,
        slotId: h.slotId,
        star: h.star,
        evo: h.evo ?? null,
        rage: Math.round(h.rage || 0),
        maxRage: Math.round(h.maxRage || 100),
        skills: [...(h.skills || [])],
      })),
      towers: engine.towers.map(t => ({
        id: t.id,
        type: t.type,
        level: t.level,
      })),
      monsters: engine.monsters.map(m => ({
        uid: m.uid,
        type: m.type,
        name: m.cfg?.name ?? m.type,
        hp: Math.round(m.hp),
        maxHp: Math.round(m.maxHp),
        x: +m.x.toFixed(1),
        y: +m.y.toFixed(1),
        blockedBy: m.blockedBy ?? null,
      })),
      telegraphCount: engine.telegraphs?.length ?? 0,
      currentDraft: engine.currentDraft
        ? {
          type: engine.currentDraft.type,
          options: engine.currentDraft.options.map((opt, idx) => ({
            index: idx,
            id: opt.id,
            kind: opt.kind,
            title: opt.title ?? opt.name ?? opt.id,
            desc: opt.desc ?? '',
            contextHint: getDraftCardContextHint(engine, opt)?.text ?? null,
          })),
        }
        : null,
      stats: typeof engine.getBattleStats === 'function' ? engine.getBattleStats() : null,
      tactical: engine.tactical ? structuredClone(engine.tactical) : null,
      firstMinuteCue: typeof getFirstMinuteCueState === 'function' ? getFirstMinuteCueState() : null,
      lastEndAttribution: typeof getLastEndAttribution === 'function' ? getLastEndAttribution() : null,
      entrustment: activeSession ? activeSession.tracker.getProgress() : null,
      lastEndEntrustmentResult: typeof getLastEndEntrustmentResult === 'function' ? getLastEndEntrustmentResult() : null,
    };
  }

  const bridge = {
    version: 1,
    startBattle(opts = {}) {
      const mods = {
        ...metaStore.getBattleModifiers(),
        chapterId: opts.chapterId || 'ch1',
        captainId: opts.captainId || 'U01',
        talismanId: opts.talismanId || 'S01',
        ...(Number.isInteger(opts.seed) ? { seed: opts.seed } : {}),
        ...(Array.isArray(opts.squadIds) ? { squadIds: opts.squadIds } : {}),
      };
      launchBattle(mods.chapterId, mods);
      renderBattle();
      syncHud();
      return snapshot();
    },
    startEntrustment(challengeId = 'ch1_boss_interrupt', opts = {}) {
      const ok = Boolean(launchEntrustment?.(challengeId, { bypassUnlock: true, ...opts }));
      renderBattle();
      syncHud();
      return { ok, state: snapshot() };
    },
    getEntrustmentState() {
      const activeSession = getActiveEntrustmentSession?.() ?? null;
      return {
        mode: activeSession ? 'entrustment' : 'normal',
        attempt: activeSession ? activeSession.tracker.getProgress() : null,
        commandLog: structuredClone(engine.commandLog || []),
        lastEndResult: typeof getLastEndEntrustmentResult === 'function' ? getLastEndEntrustmentResult() : null,
        storage: entrustmentStore ? entrustmentStore.getState() : null,
      };
    },
    stepFixedTicks(ticks = 1) {
      const count = Math.max(0, Math.min(36_000, Math.round(Number(ticks) || 0)));
      const fixedDt = engine.fixedDt || (1 / 60);
      for (let i = 0; i < count; i++) {
        if (engine.state !== 'playing') break;
        engine.stepFixed(fixedDt);
      }
      syncDraftOverlay();
      renderBattle();
      syncHud();
      return snapshot();
    },
    stepFixedSeconds(seconds = 1) {
      const clamped = Math.max(0, Math.min(600, Number(seconds) || 0));
      return this.stepFixedTicks(Math.round(clamped / (engine.fixedDt || (1 / 60))));
    },
    getState() {
      return snapshot();
    },
    dispatch(cmd) {
      const ok = engine.dispatch(cmd);
      syncDraftOverlay();
      renderBattle();
      syncHud();
      return { ok, state: snapshot() };
    },
    selectDraft(optionId) {
      return this.dispatch({ type: 'SELECT_DRAFT', payload: { optionId } });
    },
    selectDraftIndex(index = 0) {
      const opt = engine.currentDraft?.options?.[index];
      if (!opt) return { ok: false, error: 'no draft option at index', state: snapshot() };
      return this.selectDraft(opt.id);
    },
    setWave(waveNumber) {
      const idx = Math.max(0, Math.min((engine.waves?.length ?? 1) - 1, Number(waveNumber) - 1));
      engine.prepareWave(idx);
      renderBattle();
      syncHud();
      return snapshot();
    },
    stepSeconds(seconds = 1, dt = 1 / 60) {
      const clamped = Math.max(0, Math.min(120, Number(seconds) || 0));
      const stepDt = Math.max(1 / 120, Math.min(1 / 20, Number(dt) || 1 / 60));
      const steps = Math.round(clamped / stepDt);
      for (let i = 0; i < steps; i++) {
        if (engine.state !== 'playing') break;
        engine.update(stepDt);
      }
      syncDraftOverlay();
      renderBattle();
      syncHud();
      return snapshot();
    },
  };

  window.__PLAYTEST__ = bridge;
  return bridge;
}
