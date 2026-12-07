import {
  HERO_CONFIGS, TALISMAN_CONFIGS, EXP_THRESHOLDS, WAVES,
} from '../data/config.js';
import { getChapter } from '../data/chapters.js';
import { createBattleStatsTracker } from '../gameplay/battle/combat-mechanics.js';
import { createTacticalTelemetry, buildSettlementAttribution } from '../gameplay/battle/tactical-feedback.js';
import { WORLD } from './world.js';
import { createRng } from './rng.js';
import { createEventBus } from './events.js';
import { rosterStatsMethods } from './roster-stats.js';
import { fieldEntityMethods } from './field-entities.js';
import { heroCombatMethods } from './hero-combat.js';
import { waveMethods } from '../gameplay/battle/monsters/wave.js';
import { monsterAiMethods } from '../gameplay/battle/monsters/ai-blocking.js';
import { monsterDamageMethods } from '../gameplay/battle/monsters/damage.js';
import { draftMethods } from './draft.js';
import { updateChapterHazards } from '../gameplay/battle/chapters/hazards.js';
import { attachBattleAudioBridge } from '../audio/battle-audio-bridge.js';
import { sfx } from '../audio/sfx.js';

export { WORLD };
export const FIXED_DT = 1 / 60;

export class BattleEngine {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.events = createEventBus();
    this.events.on('*', (_, event) => this.onEvent?.(event));
    attachBattleAudioBridge(this.events, callbacks.audioBackend ?? sfx, () => !this.headless);
    this.reset('U01', 'S01');
  }

  emitAudio(method, ...args) {
    if (this.headless) return;
    this.events.emit('AUDIO_CUE', { method, args });
  }

  reset(captainId = 'U01', talismanId = 'S01', options = {}) {
    const opts = options || {};
    this.seed = Number.isInteger(opts.seed) ? opts.seed : null;
    this.rng = createRng(this.seed);
    this.nextEntityUid = 1;
    this.nextTelegraphGroupId = 1;
    this.events.clear();
    this.onEvent = opts.onEvent ?? this.cb?.onEvent;
    this.headless = opts.headless === true;
    this.captainId = captainId;
    this.fixedDt = Number.isFinite(opts.fixedDt) && opts.fixedDt > 0 ? opts.fixedDt : FIXED_DT;
    this.stepRemainder = 0;
    this.tick = 0;
    this.commandLog = [];
    this.chapter = getChapter(opts.chapterId || 'ch1');
    this.chapterId = this.chapter.id;
    this.waves = this.chapter.waves || WAVES;
    this.expThresholds = this.chapter.expThresholds || EXP_THRESHOLDS;
    this.metaModifiers = opts;
    this.squadIds = Array.isArray(opts.squadIds) && opts.squadIds.length > 0
      ? [...new Set(opts.squadIds.filter(id => Object.hasOwn(HERO_CONFIGS, id)))]
      : null;

    this.state = 'idle'; // idle | playing | paused | draft | ended
    this.speed = 1;
    this.bulletTime = false;
    this.autoUlt = true;
    this.time = 0;

    // 灵脉
    this.wallMaxHp = Number.isFinite(opts.wallMaxHp) && opts.wallMaxHp > 0 ? Math.round(opts.wallMaxHp) : 1500;
    this.wallHp = this.wallMaxHp;
    this.wallShield = 0;
    this.wallDmgReduce = Number.isFinite(opts.wallDmgReduce) ? Math.max(0, Math.min(0.5, opts.wallDmgReduce)) : 0;
    this.wallNoHeal = false;
    this.wallReviveUsed = false;
    this.wallFlash = 0;
    this.shake = 0;
    this.hitStopTimer = 0;
    this.delayedActions = [];

    // 第二章阴河雾潮与渡口暗流状态
    this.riverFogActive = false;
    this.riverFogTimer = 0;
    this.riverFogCycleTimer = this.chapter.theme?.fogInterval || 26;
    this.flankCurrentTriggered = false;
    this.seenMonsters = new Set();
    this.emittedIntels = new Set();

    // 经济与引魂条
    this.soulfire = Number.isFinite(opts.initSoulfire) ? Math.max(0, Math.round(opts.initSoulfire)) : 40;
    this.level = 1;
    this.exp = 0;
    this.freeRefreshes = 2 + (opts.talentBonuses?.extraRefreshes || 0);
    this.maxHeroes = 3;
    this.maxTowers = 2;
    this.swapCd = 0;

    // 统计
    this.kills = 0;
    this.totalDamage = 0;
    this.stats = createBattleStatsTracker();
    this.tactical = createTacticalTelemetry();
    this.t04DrainAccum = 0;

    // 波次
    this.waveIndex = 0; // 0..9
    this.waveTimer = 0;
    this.waveDelay = 2.0;
    this.spawnQueue = [];
    this.bossSpawned = false;

    // 卡池记录
    this.buffs = {};       // cardId -> stacks
    this.taboos = [];      // cardId[]
    this.artifacts = [];   // cardId[]
    this.pendingDrafts = []; // { type: 'start' | 'level' | 'artifact' }
    this.currentDraft = null;

    // 实体
    this.heroes = [];
    this.towers = WORLD.TOWER_SLOTS.map(s => ({ ...s, type: null, level: 0, cdTimer: 0 }));
    this.monsters = [];
    this.projectiles = [];
    this.zones = [];       // { x, y, radius, life, maxLife, kind, dps, slow, ownerId, tickTimer, freeze }
    this.telegraphs = [];  // 精英/Boss 轰击灵脉的蓄力预警圈
    this.dolls = [];       // paper dolls
    this.effects = [];     // visual effects (lightning, ring, seal, text)
    this.uiBusy = false;   // 建塔菜单/拖拽进行中暂缓弹三选一

    // 镇魂符
    this.talismanId = talismanId;
    this.talismanCount = TALISMAN_CONFIGS[talismanId].count;
    this.talismanCd = 0;
    this.talismanBuffTimer = 0; // S04 10s buff

    // 全局定时效果
    this.autoStunTimer = 12;
    this.peachSwordTimer = 8;
    this.copperBellCd = 0;
    this.baguaMirrorCd = 0;

    // 队长入场
    this.emitEvent('BATTLE_RESET', { seed: this.seed, chapterId: this.chapterId, captainId, talismanId });
    this.deployHero(captainId);
    this.emitHud();
  }

  startGame() {
    this.state = 'playing';
    if (this.rollDraftOptions('start').length > 0) {
      this.queueDraft('start');
      this.processNextDraft();
    }
    this.prepareWave(0);
    this.emitHud();
  }

  // ---------- 主循环 ----------
  update(rawDt) {
    this.#advance(rawDt, Math.min(0.05, rawDt));
  }

  step(dt = this.fixedDt) {
    return this.#advance(dt, dt);
  }

  // Consume elapsed real time in whole ticks. Time spent outside play is discarded.
  stepFixed(rawDt) {
    if (this.state !== 'playing') {
      this.stepRemainder = 0;
      return 0;
    }
    if (!Number.isFinite(rawDt) || rawDt <= 0) return 0;
    this.stepRemainder += rawDt;
    const epsilon = this.fixedDt * 1e-9;
    let steps = 0;
    while (this.state === 'playing' && this.stepRemainder + epsilon >= this.fixedDt) {
      this.stepRemainder = Math.max(0, this.stepRemainder - this.fixedDt);
      this.step();
      steps += 1;
    }
    if (this.state !== 'playing') this.stepRemainder = 0;
    return steps;
  }

  #advance(rawDt, simDt) {
    if (this.state !== 'playing' || !Number.isFinite(rawDt) || rawDt <= 0) return false;
    this.tick += 1;
    // 暴击/斩杀克制微顿帧（仅暂缓实体物理推进，保持屏震衰减流畅）
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      if (this.shake > 0) this.shake = Math.max(0, this.shake - rawDt * 22);
      return true;
    }
    const dt = simDt * this.speed * (this.bulletTime ? 0.3 : 1.0);
    this.time += dt;

    // 错峰延时技能动作（如钟馗多道天雷、火狐仙九尾连珠）
    for (let i = this.delayedActions.length - 1; i >= 0; i--) {
      const act = this.delayedActions[i];
      act.delay -= dt;
      if (act.delay <= 0) {
        this.delayedActions.splice(i, 1);
        act.fn();
      }
    }

    // 实体动效衰减与残影采样
    for (const h of this.heroes) {
      if (h.animAttack > 0) h.animAttack = Math.max(0, h.animAttack - dt / 0.24);
      if (h.animUlt > 0) h.animUlt = Math.max(0, h.animUlt - dt / 0.55);
      if (h.animHit > 0) h.animHit = Math.max(0, h.animHit - dt / 0.18);
    }
    for (const m of this.monsters) {
      if (m.animHit > 0) m.animHit = Math.max(0, m.animHit - dt / 0.16);
      if (m.animAttack > 0) m.animAttack = Math.max(0, m.animAttack - dt / 0.25);
      const decay = Math.max(0, 1 - dt * 16);
      m.animRecoilX *= decay;
      m.animRecoilY *= decay;
      // 蓄力姿态同步
      const activeTg = this.telegraphs.find(tg => tg.casterUid === m.uid);
      m.animWindup = activeTg ? 1 - Math.max(0, activeTg.timer / activeTg.maxTimer) : 0;
      // 游魂与画皮鬼采样残影轨迹
      if (m.type === 'ghost' || m.type === 'assassin') {
        m.trailTick += dt;
        if (m.trailTick >= 0.08) {
          m.trailTick = 0;
          m.trail.unshift({ x: m.x, y: m.y, alpha: 0.45 });
          if (m.trail.length > 4) m.trail.pop();
        }
        for (let ti = m.trail.length - 1; ti >= 0; ti--) {
          m.trail[ti].alpha -= dt * 1.4;
          if (m.trail[ti].alpha <= 0) m.trail.splice(ti, 1);
        }
      }
    }

    if (this.swapCd > 0) this.swapCd = Math.max(0, this.swapCd - dt);
    if (this.talismanCd > 0) this.talismanCd = Math.max(0, this.talismanCd - dt);
    if (this.talismanBuffTimer > 0) this.talismanBuffTimer = Math.max(0, this.talismanBuffTimer - dt);
    if (this.copperBellCd > 0) this.copperBellCd = Math.max(0, this.copperBellCd - dt);
    if (this.baguaMirrorCd > 0) this.baguaMirrorCd = Math.max(0, this.baguaMirrorCd - dt);
    if (this.wallFlash > 0) this.wallFlash = Math.max(0, this.wallFlash - dt * 2.5);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);

    // 刷怪
    this.waveTimer += dt;
    while (this.spawnQueue.length > 0 && this.spawnQueue[0].time <= this.waveTimer) {
      const item = this.spawnQueue.shift();
      this.spawnMonster(item.type, false);
    }

    // 章节环境机制插件（如第二章阴河雾潮与渡口暗流）
    updateChapterHazards(this, dt);

    // 全局定时 Buff & 法宝
    this.updateGlobalPassives(dt);

    // 更新区域（孟婆汤池、瘟鬼毒圈、阴火）
    this.updateZones(dt);
    if (this.state === 'ended') return true;

    // 更新精英/Boss 灵脉预警
    this.updateTelegraphs(dt);
    if (this.state === 'ended') return true;

    // 更新防御塔
    this.updateTowers(dt);

    // 更新纸人召唤物
    this.updateDolls(dt);

    // 更新英雄
    this.updateHeroes(dt);

    // 更新怪物（含阻挡、移动、攻击、灼烧）
    this.updateMonsters(dt);
    if (this.state === 'ended') return true;

    // 更新投射物
    this.updateProjectiles(dt);
    if (this.state === 'ended') return true;

    // 更新特效
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.life -= rawDt;
      if (e.kind === 'text') e.y -= 28 * rawDt;
      if (e.life <= 0) this.effects.splice(i, 1);
    }

    // 检查波次结束
    if (this.spawnQueue.length === 0 && this.monsters.length === 0) {
      // 波次结束回复与叠加
      if (this.getBuffStack('B09') > 0) {
        this.healWall(this.wallMaxHp * 0.05 * this.getBuffStack('B09'));
      }
      const zhongkui = this.heroes.find(h => h.id === 'U07' && h.evo === 'B');
      if (zhongkui && zhongkui.zhongkuiStacks < 5) zhongkui.zhongkuiStacks += 1;

      if (this.waveIndex + 1 >= this.waves.length) {
        this.endGame(true);
        return true;
      }
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) {
        this.waveDelay = 2.2;
        this.prepareWave(this.waveIndex + 1);
      }
    }

    // 处理排队的三选一（建塔菜单或拖拽进行中暂缓弹出，杜绝误触）
    if (this.pendingDrafts.length > 0 && this.state === 'playing' && !this.uiBusy) {
      this.processNextDraft();
    }
    return true;
  }

  emitEvent(type, payload) {
    this.events.emit(type, Object.freeze({ tick: this.tick, time: this.time, ...payload }));
  }

  // Commands carry IDs and settings. Draft selection resolves against the current offer.
  dispatch(cmd) {
    if (!cmd || typeof cmd.type !== 'string') return false;
    const log = this.commandLog;
    const index = log.length;
    const entry = { ...structuredClone(cmd), tick: this.tick, time: this.time };
    if (!this.#executeCommand(entry.type, entry.payload ?? {})) return false;
    // A synchronous hook may dispatch another command while this one is running.
    log.splice(index, 0, entry);
    return true;
  }

  #executeCommand(type, payload) {
    switch (type) {
      case 'BUILD_TOWER':
      case 'UPGRADE_TOWER': {
        const tower = this.towers.find(t => t.id === payload.slotId);
        if (!tower || Boolean(tower.type) !== (type === 'UPGRADE_TOWER')) return false;
        if (type === 'BUILD_TOWER' && typeof payload.typeId !== 'string') return false;
        return this.buildOrUpgradeTower(tower.id, payload.typeId);
      }
      case 'SWAP_HERO':
        return this.swapHeroToSlot(payload.heroUid, payload.targetSlotId);
      case 'CAST_ULT': {
        const hero = this.heroes.find(h => h.uid === payload.heroUid);
        return this.state === 'playing' && Boolean(hero) && this.castHeroUlt(hero);
      }
      case 'CAST_TALISMAN':
        return this.castTalisman();
      case 'SELECT_DRAFT': {
        if (this.state !== 'draft') return false;
        const option = this.currentDraft?.options.find(card => card.id === payload.optionId);
        if (!option) return false;
        this.selectDraftOption(option);
        return true;
      }
      case 'REFRESH_DRAFT':
        return this.refreshDraft();
      case 'SET_SPEED':
        if (!Number.isFinite(payload.speed) || payload.speed <= 0) return false;
        this.speed = payload.speed;
        this.emitHud();
        return true;
      case 'SET_AUTO_ULT':
        if (typeof payload.enabled !== 'boolean') return false;
        this.autoUlt = payload.enabled;
        this.emitHud();
        return true;
      case 'SET_DRAG_STATE':
        if (typeof payload.active !== 'boolean') return false;
        if (payload.active) {
          if (this.state !== 'playing' || (this.bulletTime && this.uiBusy)) return false;
        } else if (!(this.bulletTime || this.uiBusy)) return false;
        this.bulletTime = payload.active;
        this.uiBusy = payload.active;
        return true;
      default:
        return false;
    }
  }

  getReplaySnapshot() {
    const {
      seed, chapterId, captainId, talismanId, tick, time, wallHp, kills,
      totalDamage, waveIndex, level, state,
    } = this;
    return {
      seed, chapterId, captainId, talismanId, tick, time, wallHp, kills,
      totalDamage, waveIndex, level, state,
    };
  }

  getBattleStats() {
    return this.stats.getSummary(this.time);
  }

  getTacticalTelemetry() {
    return this.tactical;
  }

  endGame(victory) {
    this.state = 'ended';
    this.emitEvent('BATTLE_ENDED', { ...this.getReplaySnapshot(), victory });
    if (this.cb.onEnd) {
      const stats = this.getBattleStats();
      const tactical = this.getTacticalTelemetry();
      const endPayload = {
        chapterId: this.chapterId,
        wavesCount: this.waves.length,
        victory,
        wave: this.waveIndex + 1,
        kills: this.kills,
        totalDamage: this.totalDamage,
        level: this.level,
        wallHp: Math.max(0, Math.round(this.wallHp)),
        wallMaxHp: Math.round(this.wallMaxHp),
        wallShield: Math.max(0, Math.round(this.wallShield || 0)),
        tick: this.tick,
        time: this.time,
        talismanId: this.talismanId,
        talismanCount: this.talismanCount,
        maxHeroes: this.maxHeroes,
        heroesCount: this.heroes.length,
        builtTowers: this.towers.filter(t => Boolean(t.type)).map(t => ({ type: t.type, level: t.level })),
        seenMonsters: [...this.seenMonsters],
        stats,
        tactical,
      };
      endPayload.attribution = buildSettlementAttribution(endPayload);
      this.cb.onEnd(endPayload);
    }
  }

  toast(msg) {
    if (this.cb.onToast) this.cb.onToast(msg);
  }

  emitHud() {
    if (this.cb.onHudDirty) this.cb.onHudDirty();
  }
}

Object.assign(
  BattleEngine.prototype,
  rosterStatsMethods,
  fieldEntityMethods,
  heroCombatMethods,
  waveMethods,
  monsterAiMethods,
  monsterDamageMethods,
  draftMethods,
);
