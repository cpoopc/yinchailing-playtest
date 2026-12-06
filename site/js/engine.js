import {
  FACTIONS, HERO_CONFIGS, TOWER_CONFIGS, TALISMAN_CONFIGS,
  MONSTER_CONFIGS, EXP_THRESHOLDS, WAVES,
  BUFF_CARDS, FACTION_CARDS, TABOO_CARDS, ARTIFACT_CARDS,
} from './config.js';
import { getChapter, getAllMonsterConfigs } from './chapters.js';
import { getEncounterIntel } from './combat-guidance.js';
import {
  HERO_PROJECTILE_PROFILES,
  initMonsterTraitState,
  getMonsterSpeedMult,
  resolveMonsterHitModifiers,
  createBattleStatsTracker,
} from './combat-mechanics.js';
import { sfx } from './sfx.js';
import {
  ELEMENT_BULLETS,
  getUnlockableSkillNodes,
  getSkillNodeById,
  getHeroSkillTree,
} from './skill-tree.js';

const ALL_MONSTER_CONFIGS = getAllMonsterConfigs();

export const WORLD = {
  W: 400,
  H: 640,
  GRID: 64,
  ROAD_LEFT: 80,
  ROAD_RIGHT: 320,
  WALL_Y: 598,
  TOWER_SLOTS: [
    { id: 0, x: 46, y: 188 },
    { id: 1, x: 354, y: 188 },
    { id: 2, x: 46, y: 454 },
    { id: 3, x: 354, y: 454 },
  ],
  HERO_SLOTS: [
    { id: 0, row: 'front', x: 200, y: 474 },
    { id: 1, row: 'front', x: 128, y: 474 },
    { id: 2, row: 'front', x: 272, y: 474 },
    { id: 3, row: 'back', x: 200, y: 542 },
    { id: 4, row: 'back', x: 128, y: 542 },
    { id: 5, row: 'back', x: 272, y: 542 },
  ],
};

let uidCounter = 1;
const nextUid = () => uidCounter++;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class BattleEngine {
  constructor(callbacks = {}) {
    this.cb = callbacks; // onDraft, onToast, onEnd, onHudDirty, onIntel
    this.reset('U01', 'S01');
  }

  reset(captainId = 'U01', talismanId = 'S01', options = {}) {
    uidCounter = 1;
    const opts = options || {};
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

  // ---------- 英雄部署与属性计算 ----------
  deployHero(heroId) {
    const existing = this.heroes.find(h => h.id === heroId);
    if (existing) {
      if (existing.tier < 3) {
        existing.tier += 1;
        this.recalcHeroStats(existing, true);
        this.toast(`${existing.cfg.name} 升至 ${['', '一', '二', '三'][existing.tier]}阶！`);
      }
      return existing;
    }
    if (this.heroes.length >= this.maxHeroes) return null;
    const cfg = HERO_CONFIGS[heroId];
    const occupied = new Set(this.heroes.map(h => h.slotId));
    // 优先找推荐排空位
    let slot = WORLD.HERO_SLOTS.find(s => s.row === cfg.row && !occupied.has(s.id));
    if (!slot) slot = WORLD.HERO_SLOTS.find(s => !occupied.has(s.id));
    if (!slot) return null;

    const hero = {
      uid: nextUid(),
      id: heroId,
      cfg,
      slotId: slot.id,
      x: slot.x,
      y: slot.y,
      row: slot.row,
      tier: 1,
      evo: null, // 'A' | 'B'
      maxHp: cfg.hp,
      hp: cfg.hp,
      shield: 0,
      shieldTimer: 0,
      rage: this.metaModifiers.heroBonuses?.[heroId]?.initRage || 0,
      atkTimer: 0,
      dead: false,
      reviveTimer: 0,
      blockCount: 0,
      atkCount: 0,
      ultBuffTimer: 0,
      hasteBuffTimer: 0,
      yinsiCritTimer: 0,
      zhongkuiStacks: 0,
      chainKillsThisWave: 0,
      stunImmunity: cfg.id === 'U02',
      animAttack: 0,
      animAttackAngle: -Math.PI / 2,
      animUlt: 0,
      animHit: 0,
      facing: 1,
      skills: new Set(),
      elementBullet: null,
    };
    this.heroes.push(hero);
    this.recalcHeroStats(hero, true);
    return hero;
  }

  getSynergies() {
    const counts = { yinsi: 0, minghuo: 0, xiangxi: 0, daomen: 0 };
    for (const h of this.heroes) counts[h.cfg.faction] += 1;
    return counts;
  }

  getBuffStack(id) {
    return this.buffs[id] || 0;
  }

  hasTaboo(id) {
    return this.taboos.includes(id);
  }

  hasArtifact(id) {
    return this.artifacts.includes(id);
  }

  hasSkill(hero, nodeId) {
    return Boolean(hero && hero.skills && hero.skills.has(nodeId));
  }

  unlockAllSkillsForHero(hero, elementId = null) {
    if (!hero) return;
    for (const node of getHeroSkillTree(hero.id)) {
      hero.skills.add(node.id);
    }
    if (elementId && ELEMENT_BULLETS[elementId]) {
      hero.elementBullet = elementId;
    }
  }

  getTopAtkHeroUid() {
    let best = null;
    let maxA = -1;
    for (const h of this.heroes) {
      const base = h.cfg.atk * this.getTierMult(h.tier);
      if (base > maxA) {
        maxA = base;
        best = h.uid;
      }
    }
    return best;
  }

  getTierMult(tier) {
    return tier === 1 ? 1.0 : tier === 2 ? 1.6 : 2.5;
  }

  recalcHeroStats(hero, healRatio = false) {
    const ratio = hero.maxHp > 0 ? hero.hp / hero.maxHp : 1;
    const mult = this.getTierMult(hero.tier);
    const metaHpMult = this.metaModifiers.heroBonuses?.[hero.id]?.hpMult || 1;
    const frontHpBonus = hero.row === 'front' ? this.getBuffStack('B08') * 0.2 : 0;
    hero.maxHp = Math.round(hero.cfg.hp * metaHpMult * mult * (1 + frontHpBonus));
    if (healRatio) hero.hp = Math.min(hero.maxHp, Math.round(hero.maxHp * Math.max(ratio, 0.8)));
    else hero.hp = Math.min(hero.maxHp, hero.hp);
  }

  getHeroAtk(hero) {
    const mult = this.getTierMult(hero.tier);
    const metaAtkMult = this.metaModifiers.heroBonuses?.[hero.id]?.atkMult || 1;
    let pct = 1.0 + this.getBuffStack('B01') * 0.12;
    if (this.hasTaboo('T02')) pct += 0.55;
    if (hero.hasteBuffTimer > 0) pct += 0.20;
    if (hero.id === 'U07') pct += hero.zhongkuiStacks * 0.12;
    if (this.hasArtifact('A03')) pct += Math.min(10, Math.floor(this.kills / 20)) * 0.04;
    if (this.hasTaboo('T06')) {
      if (hero.uid === this.getTopAtkHeroUid()) pct += 0.80;
      else pct -= 0.30;
    }
    return Math.max(10, hero.cfg.atk * metaAtkMult * mult * pct);
  }

  getHeroDef(hero) {
    const metaDefMult = this.metaModifiers.heroBonuses?.[hero.id]?.defMult || 1;
    return hero.cfg.def * metaDefMult + (hero.row === 'front' ? this.getBuffStack('B08') * 15 : 0);
  }

  getHeroAspd(hero) {
    let pct = 1.0 + this.getBuffStack('B02') * 0.15 + this.getBuffStack('B11') * 0.08;
    if (this.hasTaboo('T04')) pct += 0.50;
    if (hero.hasteBuffTimer > 0) pct += 0.35;
    if (this.talismanBuffTimer > 0) pct += 0.40;
    // 聚魂灯塔光环
    const lanternMult = this.metaModifiers.towerBonuses?.lantern?.effectMult || 1;
    for (const t of this.towers) {
      if (t.type === 'lantern' && t.level > 0) {
        pct += TOWER_CONFIGS.lantern.aspdBuff[t.level - 1] * lanternMult;
      }
    }
    // 火狐仙被动：场上灼烧怪加成
    if (hero.id === 'U09') {
      const burning = Math.min(8, this.monsters.filter(m => m.burnStacks > 0).length);
      pct += burning * 0.04;
    }
    // 纸扎法师 B 分支 / T2：场上纸人加攻速
    const paperMage = this.heroes.find(h => h.id === 'U05' && (h.evo === 'B' || this.hasSkill(h, 'U05_T2')));
    if (paperMage && hero.cfg.faction === 'xiangxi') {
      pct += Math.min(5, this.dolls.length) * 0.10;
    }
    // 第二章阴河雾潮 & 溺魂水鬼霜雾攻速减益（聚魂灯塔可驱散雾潮减益，叠乘保底 0.45）
    let envMult = 1.0;
    const hasLantern = this.towers.some(t => t.type === 'lantern' && t.level > 0);
    const fogCleared = Boolean(this.chapter.mechanics?.lanternClearsFog && hasLantern);
    if (this.riverFogActive && !fogCleared && this.chapter.theme?.fogHeroAspdSlow > 0) {
      envMult *= 1 - this.chapter.theme.fogHeroAspdSlow;
    }
    const inFrostMist = this.zones.find(
      z => z.kind === 'frost_mist' && (!z.targetRow || hero.row === z.targetRow) && dist(hero, z) <= z.radius + 18,
    );
    if (inFrostMist) {
      envMult *= 1 - (inFrostMist.heroAspdSlow || 0.25);
    }
    return hero.cfg.aspd * Math.min(3.0, pct) * Math.max(0.45, envMult);
  }

  getHeroCrit(hero, target) {
    if (this.hasTaboo('T05')) return { rate: 0, dmg: 1.5 };
    let rate = 0.05 + this.getBuffStack('B03') * 0.12 + (this.metaModifiers.talentBonuses?.critRateBonus || 0);
    let dmg = 1.5 + this.getBuffStack('B03') * 0.25 + (this.metaModifiers.heroStarPerks?.[hero.id]?.critDmgBonus || 0);
    const syn = this.getSynergies();
    if (hero.cfg.faction === 'daomen' && syn.daomen >= 3) dmg += 0.35;
    if (hero.id === 'U07') rate += syn.daomen * 0.08;
    if (hero.id === 'U09') {
      if (this.hasSkill(hero, 'U09_T1A')) rate *= 2;
      const burning = Math.min(8, this.monsters.filter(m => m.burnStacks > 0).length);
      dmg += burning * 0.06;
    }
    if (hero.yinsiCritTimer > 0) rate += 0.30;
    if (target && target.burnStacks > 0 && this.heroes.some(h => h.id === 'U03' && !h.dead)) {
      rate += 0.15;
    }
    // 暴击溢出转暴伤
    if (rate > 1) {
      dmg += (rate - 1) * 1.5;
      rate = 1;
    }
    return { rate, dmg };
  }

  getRageGainMult(hero) {
    let m = 1.0 + this.getBuffStack('B15') * 0.25;
    if (this.hasTaboo('T04')) m += 0.40;
    if (hero.cfg.faction === 'daomen' && this.getSynergies().daomen >= 2) m += 0.15;
    return m;
  }

  addRage(hero, amount) {
    if (hero.dead) return;
    hero.rage = Math.min(100, hero.rage + amount * this.getRageGainMult(hero));
  }

  // ---------- 换位 ----------
  swapHeroToSlot(heroUid, targetSlotId) {
    if (this.swapCd > 0) {
      this.toast(`换位冷却中 (${this.swapCd.toFixed(1)}s)`);
      return false;
    }
    const hero = this.heroes.find(h => h.uid === heroUid);
    const targetSlot = WORLD.HERO_SLOTS.find(s => s.id === targetSlotId);
    if (!hero || !targetSlot || hero.slotId === targetSlotId) return false;

    const other = this.heroes.find(h => h.slotId === targetSlotId);
    const oldSlotId = hero.slotId;
    const oldSlot = WORLD.HERO_SLOTS.find(s => s.id === oldSlotId);

    hero.slotId = targetSlot.id;
    hero.row = targetSlot.row;
    hero.x = targetSlot.x;
    hero.y = targetSlot.y;
    this.recalcHeroStats(hero, false);

    if (other) {
      other.slotId = oldSlot.id;
      other.row = oldSlot.row;
      other.x = oldSlot.x;
      other.y = oldSlot.y;
      this.recalcHeroStats(other, false);
    }

    this.swapCd = 3.0 * (this.metaModifiers.talentBonuses?.swapCdMult || 1);
    if (this.metaModifiers.talentBonuses?.swapHasteBonus > 0) {
      for (const h of this.heroes) {
        if (!h.dead) h.hasteBuffTimer = Math.max(h.hasteBuffTimer, 2.5);
      }
    }
    this.toast('阵型已切换');
    this.emitHud();
    return true;
  }

  // ---------- 防御塔建造/升级 ----------
  getBuiltTowerCount() {
    return this.towers.filter(t => Boolean(t.type)).length;
  }

  getTowerCost(typeId, levelIndex) {
    const cfg = TOWER_CONFIGS[typeId];
    if (!cfg || !Number.isFinite(cfg.costs[levelIndex])) return 9999;
    const costMult = this.metaModifiers.towerBonuses?.[typeId]?.costMult || 1;
    return Math.max(1, Math.round(cfg.costs[levelIndex] * costMult));
  }

  buildOrUpgradeTower(slotId, typeId) {
    const tower = this.towers.find(t => t.id === slotId);
    if (!tower) return false;
    if (!tower.type) {
      if (this.getBuiltTowerCount() >= this.maxTowers) {
        this.toast(`镇物机关已达上限（${this.maxTowers}/${this.maxTowers}）`);
        return false;
      }
      const cfg = TOWER_CONFIGS[typeId];
      const cost = this.getTowerCost(typeId, 0);
      if (!cfg || this.soulfire < cost) return false;
      this.soulfire -= cost;
      tower.type = typeId;
      tower.level = 1;
      sfx.cue('build');
      if (tower.type === 'lantern' && this.riverFogActive && this.chapter.mechanics?.lanternClearsFog) {
        this.playWarning('lantern');
      }
      tower.cdTimer = 0.2;
      this.spawnEffect('ring', tower.x, tower.y, { color: cfg.color, maxR: 42 });
      this.toast(`建成 ${cfg.name} Lv.1（${this.getBuiltTowerCount()}/${this.maxTowers}）`);
    } else {
      const cfg = TOWER_CONFIGS[tower.type];
      if (tower.level >= 3) return false;
      const cost = this.getTowerCost(tower.type, tower.level);
      if (this.soulfire < cost) return false;
      this.soulfire -= cost;
      tower.level += 1;
      sfx.cue('upgrade');
      this.spawnEffect('ring', tower.x, tower.y, { color: cfg.color, maxR: 52 });
      this.toast(`${cfg.name} 升至 Lv.${tower.level}`);
    }
    this.emitHud();
    return true;
  }

  // ---------- 镇魂符 ----------
  castTalisman() {
    if (this.state !== 'playing' || this.talismanCount <= 0 || this.talismanCd > 0) return false;
    const cfg = TALISMAN_CONFIGS[this.talismanId];
    this.talismanCount -= 1;
    this.talismanCd = cfg.cd;
    this.shake = 8;

    if (this.talismanId === 'S01') {
      const dur = 3.5 * (this.hasTaboo('T08') ? 2 : 1);
      for (const m of this.monsters) {
        if (m.cfg.isBoss) {
          m.slowTimer = Math.max(m.slowTimer, dur);
          m.slowVal = Math.max(m.slowVal, 0.6);
        } else {
          m.stunTimer = Math.max(m.stunTimer, dur);
        }
      }
      this.interruptTelegraphs('定身符打断蓄力！');
      this.spawnEffect('seal', WORLD.W / 2, 260, { text: '定', color: '#f0c85a' });
    } else if (this.talismanId === 'S02') {
      const stunDur = 1.0 * (this.hasTaboo('T08') ? 2 : 1);
      for (const m of [...this.monsters]) {
        this.damageMonster(m, 280, { trueDmg: true });
        if (!m.cfg.isBoss) m.stunTimer = Math.max(m.stunTimer, stunDur);
        this.spawnEffect('lightning', m.x, 20, { tx: m.x, ty: m.y, color: '#ffe57f' });
      }
      this.interruptTelegraphs('五雷符打断蓄力！');
      this.spawnEffect('seal', WORLD.W / 2, 260, { text: '雷', color: '#ffe57f' });
    } else if (this.talismanId === 'S03') {
      this.healWall(this.wallMaxHp * 0.20);
      for (const h of this.heroes) {
        if (!h.dead) {
          h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.50);
          this.addRage(h, 30);
        }
      }
      this.spawnEffect('seal', WORLD.W / 2, 420, { text: '春', color: '#4de2a8' });
    } else if (this.talismanId === 'S04') {
      this.soulfire += 60;
      this.talismanBuffTimer = 10;
      this.spawnEffect('seal', WORLD.W / 2, 300, { text: '聚', color: '#4de2a8' });
    }
    const talentRage = this.metaModifiers.talentBonuses?.talismanRageGain || 0;
    if (talentRage > 0) {
      for (const h of this.heroes) {
        if (!h.dead) this.addRage(h, talentRage);
      }
    }
    this.toast(`祭出【${cfg.name}】！`);
    this.emitHud();
    return true;
  }

  // ---------- 波次管理 ----------
  prepareWave(idx) {
    this.waveIndex = idx;
    const waveDef = this.waves[idx];
    this.spawnQueue = [];
    this.waveTimer = 0;
    this.flankCurrentTriggered = false;

    // 每波开始 Buff
    for (const h of this.heroes) {
      h.chainKillsThisWave = 0;
      if (this.getBuffStack('B10') > 0 && !h.dead) {
        h.shield = Math.max(h.shield, h.maxHp * 0.18 * this.getBuffStack('B10'));
        h.shieldTimer = 12;
      }
      if (this.getBuffStack('B16') > 0 && !h.dead) {
        this.addRage(h, 45);
      }
    }

    const list = [];
    for (const grp of waveDef.spawns) {
      for (let i = 0; i < grp.count; i++) list.push(grp.type);
    }
    // 稍微打乱顺序，但 Boss / 精英放在前半段压迫感强
    list.sort((a, b) => {
      const aPri = ALL_MONSTER_CONFIGS[a]?.isBoss || ALL_MONSTER_CONFIGS[a]?.isElite;
      const bPri = ALL_MONSTER_CONFIGS[b]?.isBoss || ALL_MONSTER_CONFIGS[b]?.isElite;
      if (aPri && !bPri) return -1;
      if (bPri && !aPri) return 1;
      return Math.random() - 0.5;
    });
    const interval = waveDef.duration / Math.max(1, list.length);
    list.forEach((type, i) => {
      this.spawnQueue.push({ time: i * interval + 0.5, type });
    });

    const bossType = waveDef.spawns.find(s => ALL_MONSTER_CONFIGS[s.type]?.isBoss)?.type;
    const eliteType = waveDef.spawns.find(s => ALL_MONSTER_CONFIGS[s.type]?.isElite)?.type;
    if (bossType) {
      this.toast(`⚠️ 关底 Boss【${ALL_MONSTER_CONFIGS[bossType].name}】率领鬼潮压境！`);
      this.shake = 10;
    } else if (eliteType) {
      this.toast(`⚠️ 精英【${ALL_MONSTER_CONFIGS[eliteType].name}】来袭，击杀必掉法宝！`);
    } else {
      this.toast(`第 ${idx + 1} 波鬼潮逼近！`);
    }
    this.emitHud();
  }

  spawnMonster(type, summoned = false, xOverride = null, yOverride = null) {
    const cfg = ALL_MONSTER_CONFIGS[type];
    this.seenMonsters.add(type);
    let hpMult = 1.0 + Math.max(0, this.waveIndex - 2) * 0.09;
    if (cfg.isBoss || cfg.isElite) hpMult = 1.0;
    if (this.hasTaboo('T01')) hpMult += 0.25;
    if (this.hasTaboo('T03')) hpMult += 0.25;
    const x = xOverride ?? (WORLD.ROAD_LEFT + 20 + Math.random() * (WORLD.ROAD_RIGHT - WORLD.ROAD_LEFT - 40));
    const y = yOverride ?? (cfg.isBoss ? 36 : 16 + Math.random() * 14);
    const m = {
      uid: nextUid(),
      type,
      cfg,
      summoned,
      x,
      y,
      maxHp: Math.round(cfg.hp * hpMult),
      hp: Math.round(cfg.hp * hpMult),
      def: cfg.def,
      defShred: 0,
      defShredTimer: 0,
      vulnTimer: 0,
      burnStacks: 0,
      burnTimer: 0,
      burnDps: 0,
      burnTick: 0,
      soulMarks: 0,
      judgeMarks: 0,
      slowTimer: 0,
      slowVal: 0,
      stunTimer: 0,
      frostStacks: 0,
      freezeTimer: 0,
      fearTimer: 0,
      atkSlowTimer: 0,
      atkTimer: 0.6,
      boltTimer: cfg.spiritBolt ? cfg.spiritBolt.interval : 0,
      dashed: false,
      blockedBy: null,
      blockHoldTimer: 0,
      blockHoldMax: 0,
      blockImmunityTimer: 0,
      blockedHeroes: new Set(),
      bossSummonTimer: cfg.phases?.[0]?.summon?.interval ?? 10,
      specialCd: cfg.isBoss ? 5.5 : 5.0,
      enraged: false,
      tideSurgeUsed: false,
      stayInPoolTime: 0,
      animHit: 0,
      animRecoilX: 0,
      animRecoilY: 0,
      animAttack: 0,
      animWindup: 0,
      trail: [],
      trailTick: 0,
    };
    initMonsterTraitState(m);
    this.monsters.push(m);
    if (cfg.isBoss && !summoned) this.playWarning('boss');
    this.emitEncounterIntel('monster', type);
    return m;
  }

  emitEncounterIntel(kind, id) {
    const intel = getEncounterIntel(kind, id);
    if (!intel || this.emittedIntels.has(intel.key)) return;
    this.emittedIntels.add(intel.key);
    this.cb?.onIntel?.(intel);
  }

  playWarning(cue) {
    sfx.cue(cue);
    this.cb?.onAudioAlert?.(cue);
  }

  pickMonsterAt(wx, wy, hitPad = 14) {
    let picked = null;
    let bestRank = -1;
    let bestDistance = Infinity;
    for (const m of this.monsters) {
      if (!(m.hp > 0) || m.dead) continue;
      const distance = Math.hypot(m.x - wx, m.y - wy);
      const radius = m.radius || m.cfg?.radius || 16;
      if (!(distance <= radius + hitPad)) continue;
      const rank = m.cfg?.isBoss ? 2 : m.cfg?.isElite ? 1 : 0;
      if (rank > bestRank || (rank === bestRank && distance < bestDistance)) {
        picked = m;
        bestRank = rank;
        bestDistance = distance;
      }
    }
    return picked;
  }

  interruptTelegraphs(msg) {
    if (this.telegraphs.length === 0) return;
    for (const tg of this.telegraphs) {
      this.spawnEffect('text', tg.x, tg.y - 16, { text: '打断!', color: '#52f0be' });
    }
    this.telegraphs = [];
    if (msg) this.toast(msg);
  }

  spawnTelegraph(caster, count, dmg, label, windup = 2.5) {
    for (let i = 0; i < count; i++) {
      const x = WORLD.ROAD_LEFT + (WORLD.ROAD_RIGHT - WORLD.ROAD_LEFT) * (i + 0.5) / count;
      this.telegraphs.push({
        slotId: null, x, y: WORLD.WALL_Y - 14, radius: 32,
        timer: windup, maxTimer: windup, dmg, casterUid: caster.uid, label,
      });
    }
    this.toast(`⚠ ${caster.cfg.name}蓄力【${label}】轰击灵脉：用铜钟Lv.3或定身符打断`);
  }

  updateTelegraphs(dt) {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tg = this.telegraphs[i];
      const caster = this.monsters.find(m => m.uid === tg.casterUid && m.hp > 0);
      if (!caster || caster.stunTimer > 0) {
        this.spawnEffect('text', tg.x, tg.y - 12, { text: '蓄力中断', color: '#52f0be' });
        this.telegraphs.splice(i, 1);
        continue;
      }
      tg.timer -= dt;
      if (tg.timer <= 0) {
        this.telegraphs.splice(i, 1);
        this.shake = Math.max(this.shake, 7);
        this.spawnEffect('ring', tg.x, tg.y, { color: '#ff3355', maxR: 54 });
        this.spawnEffect('seal', tg.x, tg.y - 6, { text: '煞', color: '#ff3355' });
        const wallDmg = Math.round(tg.dmg * 0.25);
        this.damageWall(wallDmg);
        this.spawnEffect('text', tg.x, tg.y - 24, { text: `灵脉受创 -${wallDmg}`, color: '#ff6b81' });
        if (this.state === 'ended') return;
      }
    }
  }

  // ---------- 主循环 ----------
  update(rawDt) {
    if (this.state !== 'playing') return;
    // 暴击/斩杀克制微顿帧（仅暂缓实体物理推进，保持屏震衰减流畅）
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      if (this.shake > 0) this.shake = Math.max(0, this.shake - rawDt * 22);
      return;
    }
    const dt = Math.min(0.05, rawDt) * this.speed * (this.bulletTime ? 0.3 : 1.0);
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

    // 第二章阴河雾潮与渡口暗流侧翼突袭
    if (this.chapter.theme?.hasRiverFog) {
      if (this.riverFogActive) {
        this.riverFogTimer -= dt;
        if (this.riverFogTimer <= 0) {
          this.riverFogActive = false;
          this.riverFogCycleTimer = this.chapter.theme.fogInterval || 26;
        }
      } else {
        this.riverFogCycleTimer -= dt;
        if (this.riverFogCycleTimer <= 0) {
          this.riverFogActive = true;
          this.riverFogTimer = this.chapter.theme.fogDuration || 7;
          this.emitEncounterIntel('hazard', 'river_fog');
          const hasLantern = this.towers.some(t => t.type === 'lantern' && t.level > 0);
          this.playWarning(hasLantern ? 'lantern' : 'fog');
          this.toast(hasLantern ? '🏮 阴河雾潮涌起，聚魂灯塔已驱散迷雾！' : '🌫 阴河雾潮涌起：敌军加速、我方攻速略降');
        }
      }
    }
    if (this.chapter.mechanics?.hasFlankCurrent && !this.flankCurrentTriggered && this.waveIndex >= 1 && this.waveIndex < this.waves.length - 1) {
      const waveDur = this.waves[this.waveIndex]?.duration || 20;
      if (this.waveTimer >= waveDur * 0.55) {
        this.flankCurrentTriggered = true;
        this.spawnMonster('drowned', true, WORLD.ROAD_LEFT + 18, 92);
        this.spawnMonster('drowned', true, WORLD.ROAD_RIGHT - 18, 92);
        this.playWarning('flank');
        this.toast('🌊 渡口暗流涌动！左右侧翼浮尸突袭！');
      }
    }

    // 全局定时 Buff & 法宝
    this.updateGlobalPassives(dt);

    // 更新区域（孟婆汤池、瘟鬼毒圈、阴火）
    this.updateZones(dt);
    if (this.state === 'ended') return;

    // 更新精英/Boss 灵脉预警
    this.updateTelegraphs(dt);
    if (this.state === 'ended') return;

    // 更新防御塔
    this.updateTowers(dt);

    // 更新纸人召唤物
    this.updateDolls(dt);

    // 更新英雄
    this.updateHeroes(dt);

    // 更新怪物（含阻挡、移动、攻击、灼烧）
    this.updateMonsters(dt);
    if (this.state === 'ended') return;

    // 更新投射物
    this.updateProjectiles(dt);
    if (this.state === 'ended') return;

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
        return;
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
  }

  updateGlobalPassives(dt) {
    // B18 定身黄符
    if (this.getBuffStack('B18') > 0 && this.monsters.length > 0) {
      this.autoStunTimer -= dt;
      if (this.autoStunTimer <= 0) {
        this.autoStunTimer = 15 / this.getBuffStack('B18');
        const targets = [...this.monsters].sort((a, b) => b.y - a.y).slice(0, 3);
        const dur = 2.5 * (this.hasTaboo('T08') ? 2 : 1);
        for (const m of targets) {
          if (!m.cfg.isBoss) m.stunTimer = Math.max(m.stunTimer, dur);
          this.spawnEffect('ring', m.x, m.y, { color: '#f0c85a', maxR: 26 });
        }
      }
    }
    // A01 百年桃木剑
    if (this.hasArtifact('A01') && this.monsters.length > 0) {
      this.peachSwordTimer -= dt;
      if (this.peachSwordTimer <= 0) {
        this.peachSwordTimer = 8;
        const target = [...this.monsters].sort((a, b) => b.hp - a.hp)[0];
        if (target) {
          let dmg = target.hp * 0.12;
          if (target.cfg.isBoss) dmg = Math.min(600, dmg);
          this.damageMonster(target, Math.max(60, dmg), { trueDmg: true });
          this.spawnEffect('lightning', WORLD.W / 2, 460, { tx: target.x, ty: target.y, color: '#e0b45c' });
        }
      }
    }
    // A02 镇魂铜铃
    if (this.hasArtifact('A02') && this.copperBellCd <= 0) {
      const frontY = WORLD.HERO_SLOTS[0].y + 8;
      const intruder = this.monsters.find(m => m.y >= frontY - 1.5 * WORLD.GRID);
      if (intruder) {
        this.copperBellCd = 10;
        const dur = 1.5 * (this.hasTaboo('T08') ? 2 : 1);
        for (const m of this.monsters) {
          if (m.y >= frontY - 1.7 * WORLD.GRID) {
            if (!m.cfg.isBoss) {
              m.y = Math.max(40, m.y - 1.5 * WORLD.GRID);
              m.stunTimer = Math.max(m.stunTimer, dur);
            }
          }
        }
        this.spawnEffect('ring', WORLD.W / 2, frontY - 12, { color: '#e69b50', maxR: 120 });
      }
    }
  }

  updateZones(dt) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.life -= dt;
      z.tickTimer -= dt;
      if (z.tickTimer <= 0) {
        z.tickTimer = 0.5;
        if (z.kind === 'poison') {
          if (z.y + z.radius >= WORLD.WALL_Y - 36) {
            this.damageWall(Math.round(z.dps * 0.5));
            if (this.state === 'ended') return;
          }
        } else if (z.kind === 'frost_mist') {
          // 溺魂水鬼霜雾仅影响前排攻速（由 getHeroAspd 实时读取）
        } else {
          // 我方汤池/冥火伤怪
          for (const m of [...this.monsters]) {
            if (dist(m, z) <= z.radius + m.cfg.radius) {
              this.damageMonster(m, z.dps * 0.5, { sourceHero: z.sourceHero });
              if (z.slow > 0) {
                m.slowTimer = Math.max(m.slowTimer, 0.8);
                m.slowVal = Math.max(m.slowVal, z.slow);
              }
              if (z.applyBurn) this.applyBurn(m, z.sourceHero);
              if (z.freeze) {
                m.stayInPoolTime += 0.5;
                if (m.stayInPoolTime >= 2.0) {
                  m.stayInPoolTime = 0;
                  if (!m.cfg.isBoss) m.freezeTimer = Math.max(m.freezeTimer, 1.0 * (this.hasTaboo('T08') ? 2 : 1));
                }
              }
            }
          }
        }
      }
      if (z.life <= 0) this.zones.splice(i, 1);
    }
  }

  updateTowers(dt) {
    for (const t of this.towers) {
      if (!t.type || t.level <= 0) continue;
      const cfg = TOWER_CONFIGS[t.type];
      t.cdTimer -= dt;
      if (t.cdTimer > 0) continue;

      if (t.type === 'lantern') {
        t.cdTimer = cfg.cd;
        sfx.cue('lantern');
        const mult = this.metaModifiers.towerBonuses?.lantern?.effectMult || 1;
        const gain = cfg.ragePerTick[t.level - 1] * mult;
        for (const h of this.heroes) {
          if (!h.dead) this.addRage(h, gain);
        }
        this.spawnEffect('ring', t.x, t.y, { color: cfg.color, maxR: 48 });
        continue;
      }

      const rangePx = cfg.range * WORLD.GRID;
      const inRange = this.monsters.filter(m => dist(t, m) <= rangePx);
      if (inRange.length === 0) continue;
      inRange.sort((a, b) => b.y - a.y);

      t.cdTimer = cfg.cd;
      const towerMult = this.metaModifiers.towerBonuses?.[t.type]?.effectMult || 1;
      if (t.type === 'thunder') {
        const dmg = cfg.dmg[t.level - 1] * towerMult;
        const chains = cfg.chains[t.level - 1];
        let prev = t;
        for (let i = 0; i < Math.min(chains, inRange.length); i++) {
          const m = inRange[i];
          this.damageMonster(m, dmg, {});
          m.defShred = Math.max(m.defShred, 0.2);
          m.defShredTimer = Math.max(m.defShredTimer, 3);
          this.spawnEffect('lightning', prev.x, prev.y, { tx: m.x, ty: m.y, color: cfg.color });
          prev = m;
        }
      } else if (t.type === 'censer') {
        sfx.cue('censer');
        const dmg = cfg.dmg[t.level - 1] * towerMult;
        const slow = Math.min(0.75, cfg.slow[t.level - 1] * towerMult);
        for (const m of inRange) {
          this.damageMonster(m, dmg, { projKind: 'sky', isDot: true, sourceKey: 'tower:censer', sourceName: cfg.name });
          m.slowTimer = Math.max(m.slowTimer, 1.2);
          m.slowVal = Math.max(m.slowVal, slow);
        }
        this.spawnEffect('ring', t.x, t.y, { color: cfg.color, maxR: rangePx * 0.55 });
      } else if (t.type === 'bell') {
        sfx.cue('bell');
        const dmg = cfg.dmg[t.level - 1] * towerMult;
        const kb = cfg.knockback[t.level - 1] * WORLD.GRID;
        for (const m of inRange) {
          this.damageMonster(m, dmg, { projKind: 'sky', sourceKey: 'tower:bell', sourceName: cfg.name });
          if (!m.cfg.isBoss) m.y = Math.max(30, m.y - kb);
        }
        if (t.level >= 3 && this.telegraphs.length > 0 && inRange.some(m => m.cfg.isElite || m.cfg.isBoss)) {
          this.interruptTelegraphs('🔔 镇尸铜钟 Lv.3 震断了敌人蓄力！');
        }
        this.spawnEffect('ring', t.x, t.y, { color: cfg.color, maxR: rangePx * 0.7 });
      }
    }
  }

  updateDolls(dt) {
    for (let i = this.dolls.length - 1; i >= 0; i--) {
      const d = this.dolls[i];
      const target = this.monsters[0] ? [...this.monsters].sort((a, b) => dist(d, a) - dist(d, b))[0] : null;
      if (target) {
        const dx = target.x - d.x;
        const dy = target.y - d.y;
        const len = Math.hypot(dx, dy) || 1;
        d.x += (dx / len) * 150 * dt;
        d.y += (dy / len) * 150 * dt;
        if (len <= target.cfg.radius + 14) {
          const rad = d.radius * (this.getBuffStack('F06') > 0 ? 1.4 : 1);
          const dmg = d.dmg * (this.getBuffStack('F06') > 0 ? 2 : 1);
          for (const m of [...this.monsters]) {
            if (dist(d, m) <= rad) {
              this.damageMonster(m, dmg, { sourceHero: d.sourceHero });
              if (!m.cfg.isBoss) m.fearTimer = Math.max(m.fearTimer, 1.0 * (this.hasTaboo('T08') ? 2 : 1));
            }
          }
          if (d.leaveFire) {
            this.zones.push({
              x: d.x, y: d.y, radius: 42, life: 3, maxLife: 3, kind: 'fire',
              dps: d.dmg * 0.5, slow: 0, tickTimer: 0.2, sourceHero: d.sourceHero, applyBurn: true,
            });
          }
          this.spawnEffect('ring', d.x, d.y, { color: '#78e0b8', maxR: rad });
          this.dolls.splice(i, 1);
          continue;
        }
      } else {
        d.y -= 90 * dt;
        if (d.y < 20) this.dolls.splice(i, 1);
      }
    }
  }

  updateHeroes(dt) {
    for (const h of this.heroes) {
      h.dead = false;
      h.reviveTimer = 0;

      if (h.shieldTimer > 0) {
        h.shieldTimer -= dt;
        // 傩面 B 分支回血
        if (h.id === 'U01' && h.evo === 'B') {
          h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.04 * dt);
        }
        if (h.shieldTimer <= 0) h.shield = 0;
      }
      if (h.hasteBuffTimer > 0) h.hasteBuffTimer -= dt;
      if (h.yinsiCritTimer > 0) h.yinsiCritTimer -= dt;

      // 禁忌 T04 燃魂续灯：前排持续掉血
      if (this.hasTaboo('T04') && h.row === 'front') {
        h.hp = Math.max(1, h.hp - h.maxHp * 0.025 * dt);
      }

      // 自动开大
      if (this.autoUlt && h.rage >= 100 && this.monsters.length > 0) {
        this.castHeroUlt(h);
      }

      // 普攻
      h.atkTimer -= dt;
      if (h.atkTimer <= 0) {
        const target = this.pickHeroTarget(h);
        if (target) {
          h.atkTimer = 1 / this.getHeroAspd(h);
          this.performBasicAttack(h, target);
        }
      }
    }
  }

  pickHeroTarget(hero) {
    const rangePx = hero.cfg.range * WORLD.GRID;
    // 近战优先打自己阻挡的怪
    if (hero.cfg.role === 'tank') {
      const blocked = this.monsters.filter(m => m.blockedBy === hero.uid);
      if (blocked.length > 0) return blocked.sort((a, b) => a.hp - b.hp)[0];
    }
    const candidates = this.monsters.filter(m => dist(hero, m) <= rangePx + m.cfg.radius);
    if (candidates.length === 0) return null;
    // 远程默认优先打 Y 最大（离灵脉最近）
    candidates.sort((a, b) => b.y - a.y);
    return candidates[0];
  }

  applyElementBullet(hero, m, atk) {
    const el = hero?.elementBullet;
    if (!el || !m || m.hp <= 0) return;
    if (el === 'fire') {
      sfx.elementProc('fire');
      this.applyBurn(m, hero);
      for (const other of [...this.monsters]) {
        if (other.uid !== m.uid && dist(m, other) <= 44) {
          this.damageMonster(other, atk * 0.28, { sourceHero: hero });
          this.applyBurn(other, hero);
        }
      }
      this.spawnEffect('ring', m.x, m.y, { color: '#ff6b3d', maxR: 38, maxLife: 0.32 });
    } else if (el === 'thunder') {
      if (Math.random() < 0.35) {
        sfx.elementProc('thunder');
        const jumps = this.monsters.filter(x => x.uid !== m.uid && dist(m, x) <= 125).slice(0, 2);
        let prev = m;
        for (const tm of jumps) {
          this.damageMonster(tm, atk * 0.45, { sourceHero: hero });
          if (!tm.cfg.isBoss) tm.stunTimer = Math.max(tm.stunTimer, 0.4);
          this.spawnEffect('lightning', prev.x, prev.y, { tx: tm.x, ty: tm.y, color: '#f5d26b', maxLife: 0.28 });
          prev = tm;
        }
      }
    } else if (el === 'frost') {
      sfx.elementProc('frost');
      m.slowTimer = Math.max(m.slowTimer, 2.0);
      m.slowVal = Math.max(m.slowVal, 0.35);
      m.frostStacks = (m.frostStacks || 0) + 1;
      if (m.frostStacks >= 3) {
        m.frostStacks = 0;
        if (!m.cfg.isBoss) {
          m.freezeTimer = Math.max(m.freezeTimer, 1.2 * (this.hasTaboo('T08') ? 2 : 1));
        } else {
          m.slowVal = Math.max(m.slowVal, 0.55);
        }
        this.spawnEffect('ring', m.x, m.y, { color: '#6be4ff', maxR: 34, maxLife: 0.45 });
      }
    } else if (el === 'soul') {
      sfx.elementProc('soul');
      this.addSoulMark(m, 1, hero, { splash: true });
    }
  }

  performBasicAttack(hero, target) {
    const atk = this.getHeroAtk(hero);
    hero.atkCount += 1;
    hero.animAttack = 1;
    hero.animAttackAngle = Math.atan2(target.y - hero.y, target.x - hero.x);
    hero.facing = target.x < hero.x ? -1 : 1;
    sfx.heroAttack(hero.id);
    this.addRage(hero, 12);

    const syn = this.getSynergies();
    const applyCommonOnHit = (m, mult = 1.0, skipElem = false) => {
      if (!m || m.hp <= 0) return;
      let dmgMult = mult;
      if (hero.id === 'U06') dmgMult *= (1 + m.judgeMarks * 0.10);
      this.damageMonster(m, atk * dmgMult, { sourceHero: hero, canCrit: true });
      if (!skipElem && hero.elementBullet) {
        this.applyElementBullet(hero, m, atk);
      }
      // 阴司羁绊 / 黑无常 A 分支或 T3 挂勾魂
      if ((hero.cfg.faction === 'yinsi' && syn.yinsi >= 2) || (hero.hasteBuffTimer > 0 && this.heroes.some(x => x.id === 'U08' && (x.evo === 'A' || this.hasSkill(x, 'U08_T3'))))) {
        this.addSoulMark(m, 1, hero);
      }
      // 道门羁绊落雷
      if (hero.cfg.faction === 'daomen' && syn.daomen >= 2) {
        const prob = syn.daomen >= 3 ? 0.25 : 0.12;
        if (Math.random() < prob) {
          const boltDmg = atk * 0.8 * (1 + this.getBuffStack('F07') * 0.6);
          const targets = [m];
          if (syn.daomen >= 3) {
            const extra = this.monsters.filter(x => x.uid !== m.uid).slice(0, 2);
            targets.push(...extra);
          }
          for (const tm of targets) {
            this.damageMonster(tm, boltDmg, { sourceHero: hero });
            if (this.getBuffStack('F07') > 0 && !tm.cfg.isBoss) tm.stunTimer = Math.max(tm.stunTimer, 0.6);
            this.spawnEffect('lightning', tm.x, tm.y - 80, { tx: tm.x, ty: tm.y, color: '#f0c85a' });
          }
        }
      }
    };

    const elColor = hero.elementBullet ? ELEMENT_BULLETS[hero.elementBullet].color : null;

    // 各灵将特色普攻 + 技能树 T1/T2 形态质变
    if (hero.id === 'U01') {
      const hasWide = this.hasSkill(hero, 'U01_T1A');
      applyCommonOnHit(target, 1.0);
      // 斧斩首命中着力点：轻顿挫 + 明显后仰
      target.animRecoilY = Math.min(target.animRecoilY || 0, -9);
      this.hitStopTimer = Math.max(this.hitStopTimer, 0.022);
      this.spawnEffect('front_axe_cleave', hero.x, hero.y - 16, {
        color: elColor || '#69f5c2',
        radius: hasWide ? 74 : 50,
        angle: hero.animAttackAngle,
        wide: hasWide,
        maxLife: 0.34,
      });
      if (hasWide) {
        const extra = this.monsters.filter(m => m.uid !== target.uid && dist(target, m) <= 72).slice(0, 2);
        for (const m of extra) applyCommonOnHit(m, 0.75, true);
      }
    } else if (hero.id === 'U02') {
      const hasHeavy = this.hasSkill(hero, 'U02_T1A');
      const rad = hasHeavy ? 76 : 48;
      const kb = hasHeavy ? 26 : 14;
      const hits = this.monsters.filter(m => dist(target, m) <= rad).slice(0, hasHeavy ? 4 : 2);
      for (const m of hits) {
        applyCommonOnHit(m, 0.9);
        if (!m.cfg.isBoss) {
          const oldY = m.y;
          m.y = Math.max(30, m.y - kb);
          m.animRecoilY = -8;
          this.spawnEffect('kb_dust', m.x, oldY + m.cfg.radius * 0.6, { toY: m.y + m.cfg.radius * 0.6, maxLife: 0.38 });
        }
      }
      this.spawnEffect('front_quake_slam', hero.x, hero.y - 10, {
        color: elColor || '#f2c96b',
        radius: hasHeavy ? 84 : 58,
        heavy: hasHeavy,
        maxLife: 0.42,
      });
      if (hasHeavy) this.shake = Math.max(this.shake, 2.4);
    } else if (hero.id === 'U03') {
      const bowls = this.hasSkill(hero, 'U03_T1A') ? 2 : 1;
      const mult = bowls === 2 ? 0.72 : 0.85;
      const targets = [target];
      if (bowls === 2) {
        const second = this.monsters.find(m => m.uid !== target.uid) || target;
        targets.push(second);
      }
      for (const tg of targets) {
        this.spawnProjectile(hero, tg, elColor || '#ff7b47', 'soup', () => {
          for (const m of [...this.monsters]) {
            if (dist(tg, m) <= WORLD.GRID) {
              applyCommonOnHit(m, mult);
              this.applyBurn(m, hero);
            }
          }
          if (this.hasSkill(hero, 'U03_T1B')) {
            const splinters = this.monsters.filter(m => m.uid !== tg.uid && dist(tg, m) <= 115).slice(0, 3);
            for (const sp of splinters) {
              this.spawnProjectile(tg, sp, '#ff9a47', 'foxfire', () => {
                applyCommonOnHit(sp, 0.45, true);
                this.applyBurn(sp, hero);
              }, { element: hero.elementBullet, sub: true });
            }
          }
          this.spawnEffect('ring', tg.x, tg.y, { color: elColor || '#ff7b47', maxR: WORLD.GRID * 0.85 });
        });
      }
    } else if (hero.id === 'U04') {
      const hasBounce = hero.evo === 'A' || this.hasSkill(hero, 'U04_T1A');
      const bounces = hasBounce ? 5 : 2;
      const roots = [target];
      if (this.hasSkill(hero, 'U04_T1B')) {
        const alt = this.monsters
          .filter(m => m.uid !== target.uid)
          .sort((a, b) => dist(hero, a) - dist(hero, b))[0];
        if (alt) roots.push(alt);
      }
      for (const root of roots) {
        const hitSet = new Set([root.uid]);
        let cur = root;
        let mult = roots.length > 1 ? 0.72 : 0.8;
        applyCommonOnHit(cur, mult);
        this.spawnEffect('lightning', hero.x, hero.y, { tx: cur.x, ty: cur.y, color: elColor || '#d9e6f5' });
        for (let i = 0; i < bounces; i++) {
          const next = this.monsters.find(m => !hitSet.has(m.uid) && dist(cur, m) <= 130);
          if (!next) break;
          hitSet.add(next.uid);
          if (!hasBounce) mult *= 0.85;
          applyCommonOnHit(next, mult);
          this.spawnEffect('lightning', cur.x, cur.y, { tx: next.x, ty: next.y, color: elColor || '#d9e6f5' });
          cur = next;
        }
      }
    } else if (hero.id === 'U05') {
      const count = this.hasSkill(hero, 'U05_T1A') ? 2 : 1;
      const mult = count === 2 ? 0.72 : 1.0;
      for (let i = 0; i < count; i++) {
        const tg = i === 0 ? target : (this.monsters.find(m => m.uid !== target.uid) || target);
        this.spawnProjectile(hero, tg, elColor || '#78e0b8', 'crane', () => {
          applyCommonOnHit(tg, mult);
          if (this.hasSkill(hero, 'U05_T1A')) {
            const behind = this.monsters.find(m => m.uid !== tg.uid && Math.abs(m.x - tg.x) < 42 && m.y < tg.y);
            if (behind) applyCommonOnHit(behind, mult * 0.8, true);
          }
          if (this.hasSkill(hero, 'U05_T1B')) {
            for (const other of [...this.monsters]) {
              if (other.uid !== tg.uid && dist(tg, other) <= 54) {
                applyCommonOnHit(other, 0.55, true);
              }
            }
            this.spawnEffect('ring', tg.x, tg.y, { color: '#78e0b8', maxR: 50, maxLife: 0.35 });
          }
        });
      }
      const dollEvery = this.hasSkill(hero, 'U05_T2') ? 3 : 4;
      if (hero.atkCount % dollEvery === 0) {
        this.dolls.push({
          x: hero.x, y: hero.y - 20, dmg: atk * 0.85, radius: 56, sourceHero: hero, leaveFire: false,
        });
      }
    } else if (hero.id === 'U06') {
      const baseShots = this.hasSkill(hero, 'U06_T1A') ? 2 : 1;
      const shots = baseShots + (this.getBuffStack('B05') > 0 && Math.random() < 0.3 * this.getBuffStack('B05') ? 1 : 0);
      const pierceCount = (hero.evo === 'B' || this.hasSkill(hero, 'U06_T1B')) ? 2 : 0;
      for (let s = 0; s < shots; s++) {
        const sMult = baseShots === 2 ? 0.72 : (s === 0 ? 1.1 : 0.66);
        this.spawnProjectile(hero, target, elColor || '#ff4545', 'brush', () => {
          const addMarks = pierceCount > 0 ? 2 : 1;
          const detonateJudgeMarks = m => {
            if (this.hasSkill(hero, 'U06_T2') && m.judgeMarks >= 3) {
              m.judgeMarks = 0;
              for (const other of [...this.monsters]) {
                if (dist(m, other) <= 68) this.damageMonster(other, atk * 1.5, { sourceHero: hero });
              }
              this.spawnEffect('ring', m.x, m.y, { color: '#ff3b3b', maxR: 64, maxLife: 0.38 });
            }
          };
          target.judgeMarks = Math.min(5, target.judgeMarks + addMarks);
          applyCommonOnHit(target, sMult);
          detonateJudgeMarks(target);
          if (pierceCount > 0) {
            const pierced = this.monsters.filter(m => m.uid !== target.uid && Math.abs(m.x - target.x) < 46 && m.y < target.y).slice(0, pierceCount);
            for (const pm of pierced) {
              pm.judgeMarks = Math.min(5, pm.judgeMarks + addMarks);
              applyCommonOnHit(pm, sMult * 0.85, true);
              detonateJudgeMarks(pm);
            }
          }
        });
      }
    } else if (hero.id === 'U07') {
      const extraSlash = this.hasSkill(hero, 'U07_T1B') && Math.random() < 0.5 ? 1 : 0;
      const shots = 1 + extraSlash + (this.getBuffStack('B05') > 0 && Math.random() < 0.3 * this.getBuffStack('B05') ? 1 : 0);
      const widePierce = this.hasSkill(hero, 'U07_T1A');
      for (let s = 0; s < shots; s++) {
        this.spawnProjectile(hero, target, elColor || '#ffd166', 'sword', () => {
          target.defShred = Math.min(0.45, target.defShred + (widePierce ? 0.30 : 0.15));
          target.defShredTimer = 4;
          applyCommonOnHit(target, s === 0 ? 1.05 : 0.72);
          if (widePierce) {
            const behind = this.monsters.filter(m => m.uid !== target.uid && Math.abs(m.x - target.x) < 54 && m.y < target.y).slice(0, 2);
            for (const bm of behind) {
              bm.defShred = Math.min(0.45, bm.defShred + 0.30);
              bm.defShredTimer = 4;
              applyCommonOnHit(bm, 0.85, true);
            }
          }
        });
      }
    } else if (hero.id === 'U08') {
      const targets = [target];
      if (this.hasSkill(hero, 'U08_T1A')) {
        const second = this.monsters.find(m => m.uid !== target.uid);
        if (second) targets.push(second);
      }
      const hasBreak = this.hasSkill(hero, 'U08_T1B');
      for (const tg of targets) {
        this.spawnProjectile(hero, tg, elColor || '#70b5ff', 'chain', () => {
          tg.vulnTimer = hasBreak ? 6 : 4;
          tg.vulnBonus = Math.max(tg.vulnBonus || 0.12, hasBreak ? 0.24 : 0.12);
          if (hasBreak) {
            tg.slowTimer = Math.max(tg.slowTimer, 2.5);
            tg.slowVal = Math.max(tg.slowVal, 0.25);
          }
          applyCommonOnHit(tg, 0.9);
        });
      }
    } else if (hero.id === 'U09') {
      const count = (hero.evo === 'A' || this.hasSkill(hero, 'U09_T1A')) ? 2 : 1;
      const mult = count === 2 ? 0.72 : 0.95;
      for (let i = 0; i < count; i++) {
        this.spawnProjectile(hero, target, elColor || '#ff5d8f', 'foxfire', () => {
          const wasBurning = target.burnStacks > 0;
          applyCommonOnHit(target, mult);
          this.applyBurn(target, hero);
          if (this.hasSkill(hero, 'U09_T1B')) {
            const splits = this.monsters.filter(m => m.uid !== target.uid && dist(target, m) <= 130).slice(0, 3);
            for (const sp of splits) {
              this.spawnProjectile(target, sp, elColor || '#ff83a8', 'foxfire', () => {
                applyCommonOnHit(sp, 0.45, true);
                this.applyBurn(sp, hero);
              }, { element: hero.elementBullet, sub: true });
            }
          }
          if (this.hasSkill(hero, 'U09_T2') && wasBurning) {
            for (const other of [...this.monsters]) {
              if (dist(target, other) <= 60) this.damageMonster(other, atk * 0.85, { sourceHero: hero });
            }
            this.spawnEffect('ring', target.x, target.y, { color: '#ff5d8f', maxR: 56, maxLife: 0.36 });
          }
        });
      }
    }
  }

  castHeroUlt(hero) {
    if (hero.dead || hero.rage < 100) return false;
    hero.rage = 0;
    hero.animUlt = 1;
    this.stats.recordUlt(hero.id, hero.cfg.name);
    sfx.ultSignature(hero.id);
    const atk = this.getHeroAtk(hero);
    const tierUltBoost = hero.tier >= 2 ? 1.25 : 1.0;
    const starUltBoost = 1 + (this.metaModifiers.heroStarPerks?.[hero.id]?.ultDmgBonus || 0);
    const syn = this.getSynergies();
    const yinsiUltBoost = (hero.cfg.faction === 'yinsi' && this.getBuffStack('F02') > 0) ? 1.25 : 1.0;
    const uMult = tierUltBoost * starUltBoost * yinsiUltBoost;

    if (hero.cfg.faction === 'yinsi' && this.getBuffStack('F02') > 0) {
      hero.yinsiCritTimer = 6;
    }

    // 禁忌 T05 阴兵借道：任意大招触发全屏阴雷
    if (this.hasTaboo('T05') && this.monsters.length > 0) {
      const avgAtk = this.heroes.reduce((s, x) => s + this.getHeroAtk(x), 0) / Math.max(1, this.heroes.length);
      for (const m of [...this.monsters]) {
        this.damageMonster(m, avgAtk * 1.8, { sourceHero: hero });
      }
      this.spawnEffect('seal', WORLD.W / 2, 220, { text: '阴雷', color: '#ff3355' });
    }

    // 法宝 A05 无常哭丧棒
    if (this.hasArtifact('A05') && this.monsters.length > 0) {
      const picks = [...this.monsters].sort(() => Math.random() - 0.5).slice(0, 2);
      for (const m of picks) {
        this.addSoulMark(m, 2, hero);
        this.applyBurn(m, hero);
        this.applyBurn(m, hero);
      }
    }

    // 黑白双煞被动联动
    if (hero.id === 'U04' || hero.id === 'U08') {
      const partner = this.heroes.find(x => !x.dead && x.id === (hero.id === 'U04' ? 'U08' : 'U04'));
      if (partner && this.monsters[0]) {
        this.performBasicAttack(partner, this.monsters[0]);
      }
    }

    if (hero.id === 'U01') {
      const hasT3 = hero.evo === 'B' || this.hasSkill(hero, 'U01_T3');
      const shieldPct = hasT3 ? 0.55 : 0.3;
      hero.shield = hero.maxHp * shieldPct;
      hero.shieldTimer = 6;
      // 嘲讽命中：在附近被拉怪头顶亮一次傩印，区别于护盾圈
      for (const m of this.monsters) {
        if (dist(hero, m) <= 1.8 * WORLD.GRID) {
          this.spawnEffect('taunt_mark', m.x, m.y - m.cfg.radius - 12, { text: '傩', color: '#69f5c2', maxLife: 0.85 });
        }
      }
      if (this.hasSkill(hero, 'U01_T2')) {
        for (const m of [...this.monsters]) {
          if (dist(hero, m) <= 110) {
            if (!m.cfg.isBoss) m.stunTimer = Math.max(m.stunTimer, 1.5);
            this.damageMonster(m, atk * 1.4 * uMult, { sourceHero: hero });
          }
        }
        // T2 护盾爆裂改用单次金色冲击环，彻底与绿圈区分
        this.spawnEffect('ring', hero.x, hero.y, { color: '#ffe066', maxR: 118, maxLife: 0.5 });
      }
      this.spawnEffect('ult_mask', hero.x, hero.y, { maxLife: 1.15, scale: 0.92 });
      this.spawnEffect('front_axe_cleave', hero.x, hero.y - 18, { color: '#69f5c2', radius: 92, wide: true, maxLife: 0.5 });
      this.shake = Math.max(this.shake, 4.5);
      // U01_T3 请神金身：护盾期间每 1s 贴地低亮节拍震荡并回血 4%
      if (hasT3) {
        for (let k = 1; k <= 5; k++) {
          this.delayedActions.push({
            delay: k * 1.0,
            fn: () => {
              if (hero.dead || hero.shieldTimer <= 0) return;
              hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * 0.04);
              for (const m of [...this.monsters]) {
                if (dist(hero, m) <= 96) this.damageMonster(m, atk * 0.9, { sourceHero: hero });
              }
              this.spawnEffect('ground_pulse', hero.x, hero.y + 14, { color: 'rgba(110, 245, 198, 0.55)', maxR: 96, maxLife: 0.55 });
            },
          });
        }
      }
    } else if (hero.id === 'U02') {
      const hasT3 = hero.evo === 'A' || this.hasSkill(hero, 'U02_T3');
      const kb = (hasT3 ? 2.4 : 1.2) * WORLD.GRID;
      const dmg = atk * (hasT3 ? 3.4 : 2.2) * uMult;
      for (const m of [...this.monsters]) {
        if (dist(hero, m) <= 135) {
          this.damageMonster(m, dmg, { sourceHero: hero });
          if (!m.cfg.isBoss) {
            const oldY = m.y;
            m.y = Math.max(30, m.y - kb);
            this.spawnEffect('kb_dust', m.x, oldY + m.cfg.radius * 0.6, { toY: m.y + m.cfg.radius * 0.6, maxLife: 0.45 });
          }
        }
      }
      const allTeam = this.hasSkill(hero, 'U02_T2');
      for (const ally of this.heroes) {
        if (!ally.dead && (allTeam || ally.row === hero.row)) {
          ally.shield = Math.max(ally.shield, hero.maxHp * (allTeam ? 0.25 : 0.2));
          ally.shieldTimer = 5;
        }
      }
      if (hero.evo === 'B' || allTeam) this.healWall(this.wallMaxHp * 0.03);
      this.spawnEffect('ult_stele', hero.x, hero.y - 36, { maxLife: 1.25, scale: 0.96 });
      this.spawnEffect('front_quake_slam', hero.x, hero.y - 26, { color: '#f5c962', radius: 112, heavy: true, maxLife: 0.68 });
      if (hasT3) {
        // 第二碑独立预落黑影 + 0.32s 后错峰砸落与独立碎石爆点
        const stele2Y = hero.y - 118;
        this.spawnEffect('stele_shadow', hero.x, stele2Y, { maxLife: 0.34 });
        this.delayedActions.push({
          delay: 0.32,
          fn: () => {
            this.spawnEffect('ult_stele', hero.x, stele2Y, { maxLife: 1.2, scale: 1.0 });
            this.spawnEffect('front_quake_slam', hero.x, stele2Y + 6, { color: '#ffd978', radius: 118, heavy: true, maxLife: 0.7 });
            this.shake = Math.max(this.shake, 7.5);
            sfx.heavyImpact();
          },
        });
      }
      this.shake = Math.max(this.shake, 6.5);
      this.hitStopTimer = Math.max(this.hitStopTimer, 0.035);
      sfx.heavyImpact();
    } else if (hero.id === 'U03') {
      const hasT3 = hero.evo === 'B' || this.hasSkill(hero, 'U03_T3');
      const hasT2 = this.hasSkill(hero, 'U03_T2');
      const center = this.monsters[0] ? [...this.monsters].sort((a, b) => b.y - a.y)[0] : { x: WORLD.W / 2, y: 260 };
      this.zones.push({
        x: center.x, y: center.y, radius: hasT3 ? 124 : 92, life: hasT3 ? 7 : 5, maxLife: hasT3 ? 7 : 5, kind: 'soup',
        dps: atk * 0.7 * uMult, slow: hasT3 ? 0.6 : hasT2 ? 0.55 : 0.35,
        tickTimer: 0.1, sourceHero: hero, applyBurn: true, freeze: hasT3,
      });
      this.spawnEffect('seal', center.x, center.y, { text: '忘川', color: hasT3 ? '#5ecbff' : '#e86a3a' });
      this.spawnEffect('ring', center.x, center.y, { color: hasT3 ? '#5ecbff' : '#ff7b47', maxR: hasT3 ? 124 : 96 });
    } else if (hero.id === 'U04') {
      const target = this.monsters[0] ? [...this.monsters].sort((a, b) => b.y - a.y)[0] : null;
      if (target) {
        const hasT3 = this.hasSkill(hero, 'U04_T3');
        const grantsRage = hero.evo === 'B' || this.hasSkill(hero, 'U04_T2');
        const width = hasT3 ? 92 : 58;
        const marks = hasT3 ? 3 : 2;
        const hits = hasT3 ? 2 : 1;
        let rageGranted = false;
        for (let k = 0; k < hits; k++) {
          this.delayedActions.push({
            delay: k * 0.16,
            fn: () => {
              let hitAny = false;
              for (const m of [...this.monsters]) {
                if (Math.abs(m.x - target.x) <= width) {
                  hitAny = true;
                  this.damageMonster(m, atk * (hasT3 ? 1.8 : 2.4) * uMult, { sourceHero: hero, canCrit: true });
                  this.addSoulMark(m, marks, hero);
                }
              }
              if (hitAny && grantsRage && !rageGranted) {
                rageGranted = true;
                for (const ally of this.heroes) if (!ally.dead) this.addRage(ally, 12);
              }
              this.spawnEffect('ult_ribbon', target.x + (k === 1 ? 14 : 0), hero.y - 10, { maxLife: 0.85, scale: hasT3 ? 1.2 : 1.05 });
            },
          });
        }
        this.shake = Math.max(this.shake, 4);
      }
    } else if (hero.id === 'U05') {
      const hasT3 = hero.evo === 'A' || this.hasSkill(hero, 'U05_T3');
      const count = hasT3 ? 6 : 3;
      this.spawnEffect('ult_paper_burst', hero.x, hero.y - 24, { maxLife: 0.9, scale: hasT3 ? 1.0 : 0.8 });
      for (let i = 0; i < count; i++) {
        this.dolls.push({
          x: hero.x + (i - (count - 1) / 2) * 24, y: hero.y - 24,
          dmg: atk * 1.6 * uMult, radius: hasT3 ? 104 : 74, sourceHero: hero, leaveFire: hasT3,
        });
      }
    } else if (hero.id === 'U06') {
      this.castJudgeUlt(hero, atk * 4.2 * uMult);
    } else if (hero.id === 'U07') {
      const hasT3 = hero.evo === 'A' || this.hasSkill(hero, 'U07_T3');
      const bolts = this.hasSkill(hero, 'U07_T3') ? 10 : hasT3 ? 8 : 5;
      const primary = [...this.monsters].sort((a, b) => b.hp - a.hp)[0];
      this.spawnEffect('ult_bagua_array', hero.x, hero.y - 10, { maxLife: 1.25, scale: hasT3 ? 0.95 : 0.82 });
      if (primary) {
        // 错峰劈落多道天雷，增强节奏感与层次感
        for (let i = 0; i < bolts; i++) {
          this.delayedActions.push({
            delay: i * 0.065,
            fn: () => {
              if (this.monsters.length === 0) return;
              const target = primary.hp > 0 ? primary : this.monsters[Math.floor(Math.random() * this.monsters.length)];
              if (!target) return;
              const bossMult = (target.cfg.isBoss || target.cfg.isElite) ? (this.hasSkill(hero, 'U07_T3') ? 1.4 : 1.35) : 1.0;
              this.damageMonster(target, atk * 1.2 * uMult * bossMult, { sourceHero: hero, canCrit: true });
              if (hasT3 && Math.random() < 0.3 && !target.cfg.isBoss) {
                target.stunTimer = Math.max(target.stunTimer, 0.8 * (this.hasTaboo('T08') ? 2 : 1));
              }
              this.spawnEffect('lightning', target.x + (Math.random() - 0.5) * 44, 20, { tx: target.x, ty: target.y, color: '#f5b942' });
              this.shake = Math.max(this.shake, 4.5);
              sfx.thunder();
            },
          });
        }
      }
    } else if (hero.id === 'U08') {
      const fullMap = hero.evo === 'A' || this.hasSkill(hero, 'U08_T3');
      for (const ally of this.heroes) {
        if (!ally.dead && (fullMap || dist(hero, ally) <= 2.6 * WORLD.GRID)) {
          ally.hasteBuffTimer = 6;
          this.addRage(ally, 15);
        }
      }
      this.spawnEffect('ult_ghost_gate', hero.x, hero.y - 20, { maxLife: 1.0, scale: fullMap ? 0.95 : 0.85 });
      this.spawnEffect('ring', hero.x, hero.y, { color: '#70b5ff', maxR: 150 });
    } else if (hero.id === 'U09') {
      const hasT3 = this.hasSkill(hero, 'U09_T3');
      const orbs = hasT3 ? 16 : hero.evo === 'A' ? 14 : 9;
      this.spawnEffect('ult_ninetails', hero.x, hero.y - 8, { maxLife: 1.05, scale: hasT3 ? 0.86 : 0.72 });
      // 九尾狐火错峰连珠轰炸
      for (let i = 0; i < orbs; i++) {
        this.delayedActions.push({
          delay: i * 0.055,
          fn: () => {
            if (this.monsters.length === 0) return;
            const burning = this.monsters.filter(m => m.burnStacks > 0);
            const pool = burning.length > 0 ? burning : this.monsters;
            const m = pool[Math.floor(Math.random() * pool.length)];
            if (!m) return;
            this.damageMonster(m, atk * 1.1 * uMult, { sourceHero: hero, canCrit: true });
            this.applyBurn(m, hero);
            if ((hero.evo === 'B' || hasT3) && m.burnStacks >= 3) {
              const blast = m.cfg.isBoss ? Math.min(atk * 4.5, m.maxHp * 0.12) : m.maxHp * 0.12;
              const blastRad = 1.5 * WORLD.GRID;
              for (const other of [...this.monsters]) {
                if (dist(m, other) <= blastRad) {
                  this.damageMonster(other, blast, { sourceHero: hero, trueDmg: true });
                }
              }
            }
            this.spawnEffect('ring', m.x, m.y, { color: '#ff5d8f', maxR: 36 });
          },
        });
      }
    }

    this.emitHud();
    return true;
  }

  castJudgeUlt(hero, dmg) {
    if (this.monsters.length === 0) return;
    const target = [...this.monsters].sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
    const execThresh = target.cfg.isBoss ? 0.12 : 0.25;
    this.spawnEffect('ult_judge_brush', target.x, target.y, { maxLife: 1.0, scale: 0.78 });
    this.shake = 7;
    this.hitStopTimer = Math.max(this.hitStopTimer, 0.045);
    sfx.heavyImpact();

    const preHp = target.hp;
    let killed = false;
    if (target.hp / target.maxHp <= execThresh) {
      this.damageMonster(target, target.hp + 10, { sourceHero: hero, trueDmg: true });
      killed = true;
    } else {
      const dealt = this.damageMonster(target, dmg, { sourceHero: hero, canCrit: true });
      if (target.hp <= 0) {
        killed = true;
        const overflow = Math.max(0, dealt - preHp);
        if (overflow > 0) {
          for (const other of [...this.monsters]) {
            if (dist(target, other) <= 2 * WORLD.GRID) {
              this.damageMonster(other, overflow, { sourceHero: hero });
            }
          }
        }
      }
    }
    if (killed) {
      const maxChain = this.hasSkill(hero, 'U06_T3') ? 4 : hero.evo === 'A' ? 3 : 0;
      if (maxChain > 0 && hero.chainKillsThisWave < maxChain && this.monsters.length > 0) {
        hero.chainKillsThisWave += 1;
        this.castJudgeUlt(hero, dmg * 0.9);
      } else {
        this.addRage(hero, 50);
      }
    }
  }

  // ---------- 怪物更新与阻挡 ----------
  updateMonsters(dt) {
    const frontHeroes = new Map(this.heroes.filter(h => h.row === 'front').map(h => [h.uid, h]));
    const blockCounts = new Map();
    const blockDurationMult = 1 + 0.25 * this.getBuffStack('B11');

    // 每步更新现有挡位，释放的容量可供同一帧后续怪物使用。
    for (const m of this.monsters) {
      m.blockImmunityTimer = Math.max(0, m.blockImmunityTimer - dt);
      if (m.hp <= 0 || !m.blockedBy) continue;

      const blocker = frontHeroes.get(m.blockedBy);
      const releaseRange = blocker?.id === 'U01' && blocker.shieldTimer > 0 ? 2.25 : 1.75;
      if (!blocker || dist(m, blocker) > releaseRange * WORLD.GRID) {
        m.blockedBy = null;
        m.blockHoldTimer = 0;
        continue;
      }

      // 阻挡按战斗时间计时，冻结和定身期间也只扣一次。
      this.stats.recordTanked(blocker.id, blocker.cfg.name, m.cfg.atk * Math.min(dt, m.blockHoldTimer));
      m.blockHoldTimer = Math.max(0, m.blockHoldTimer - dt);
      if (m.blockHoldTimer <= 0) {
        m.blockedHeroes.add(blocker.uid);
        m.blockImmunityTimer = 1.6;
        m.blockedBy = null;
        this.spawnEffect('text', m.x, m.y - 16, { text: '突破', color: '#ecd691' });
      } else {
        blockCounts.set(blocker.uid, (blockCounts.get(blocker.uid) || 0) + 1);
      }
    }

    for (const m of [...this.monsters]) {
      if (m.hp <= 0) continue;

      if (m.defShredTimer > 0) {
        m.defShredTimer -= dt;
        if (m.defShredTimer <= 0) m.defShred = 0;
      }
      if (m.vulnTimer > 0) m.vulnTimer -= dt;
      if (m.slowTimer > 0) {
        m.slowTimer -= dt;
        if (m.slowTimer <= 0) m.slowVal = 0;
      }
      if (m.atkSlowTimer > 0) m.atkSlowTimer -= dt;

      // 灼烧结算
      if (m.burnStacks > 0) {
        m.burnTimer -= dt;
        m.burnTick -= dt;
        if (m.burnTick <= 0) {
          m.burnTick = 1.0;
          const mult = 1 + this.getBuffStack('F03') * 0.5;
          this.damageMonster(m, m.burnDps * m.burnStacks * mult, {});
        }
        if (m.burnTimer <= 0) m.burnStacks = 0;
        if (m.hp <= 0) continue;
      }

      // 精英 & Boss 蓄力轰击灵脉
      if (m.cfg.isElite && m.stunTimer <= 0) {
        m.specialCd -= dt;
        if (m.specialCd <= 0) {
          const tg = m.cfg.telegraph;
          if (tg) {
            m.specialCd = tg.cooldown || 9.0;
            this.spawnTelegraph(m, tg.count || 1, tg.damage || 560, tg.label || '煞气重砸', tg.windup || 2.5);
          } else {
            m.specialCd = 9.0;
            this.spawnTelegraph(m, 1, 520, '煞气重砸');
          }
        }
        // 鬼新娘远程灵弹
        if (m.cfg.spiritBolt && !m.blockedBy && m.freezeTimer <= 0) {
          m.boltTimer -= dt;
          const range = Math.max(m.cfg.spiritBolt.range * 2, 220);
          if (m.boltTimer <= 0 && WORLD.WALL_Y - m.y <= range) {
            m.boltTimer = m.cfg.spiritBolt.interval || 2.2;
            const target = { x: clamp(m.x, WORLD.ROAD_LEFT + 28, WORLD.ROAD_RIGHT - 28), y: WORLD.WALL_Y };
            this.spawnProjectile(m, target, m.cfg.color, 'orb', () => {
              this.damageWall(Math.round(m.cfg.atk * 0.6));
            }, { element: 'soul', sub: true, fixedTarget: true });
          }
        }
      }
      if (m.cfg.isBoss) {
        const phases = m.cfg.phases;
        if (Array.isArray(phases) && phases.length > 0) {
          const hpRatio = m.hp / Math.max(1, m.maxHp);
          const p2 = phases[1];
          const inP2 = Boolean(p2 && hpRatio <= p2.hpRatio);
          if (inP2 && !m.enraged) {
            m.enraged = true;
            this.playWarning('bossPhase');
            this.toast(`🌊 ${m.cfg.name}唤起阴河怒潮，进入二阶段！`);
            if (p2.tideSurge && !m.tideSurgeUsed) {
              m.tideSurgeUsed = true;
              this.riverFogActive = true;
              this.riverFogTimer = Math.max(this.riverFogTimer, this.chapter.theme?.fogDuration || 7);
              this.emitEncounterIntel('hazard', 'river_fog');
              this.shake = Math.max(this.shake, 9);
            }
          }
          const activePhase = inP2 ? p2 : phases[0];
          const summonDef = activePhase.summon || phases[0].summon;
          if (summonDef) {
            m.bossSummonTimer -= dt;
            if (m.bossSummonTimer <= 0) {
              m.bossSummonTimer = summonDef.interval || 11;
              const cnt = summonDef.count || 3;
              for (let k = 0; k < cnt; k++) {
                this.spawnMonster(summonDef.type || 'drowned', true, clamp(m.x + (k - 1) * 35, WORLD.ROAD_LEFT + 20, WORLD.ROAD_RIGHT - 20), m.y + 12);
              }
            }
          }
          if (m.stunTimer <= 0 && activePhase.telegraph) {
            const tg = activePhase.telegraph;
            m.specialCd -= dt;
            if (m.specialCd <= 0) {
              m.specialCd = tg.cooldown || (inP2 ? 7.0 : 8.0);
              this.spawnTelegraph(m, tg.count || 1, tg.damage || 800, tg.label || '冥灯锁魂', tg.windup || 2.5);
            }
          }
        } else {
          if (!m.enraged && m.hp <= m.maxHp * 0.5) {
            m.enraged = true;
            this.playWarning('bossPhase');
            this.toast('🔥 百年尸王进入半血狂暴！攻速大增！');
          }
          m.bossSummonTimer -= dt;
          if (m.bossSummonTimer <= 0) {
            m.bossSummonTimer = 11;
            for (let k = 0; k < 3; k++) {
              this.spawnMonster('ghost', true, clamp(m.x + (k - 1) * 35, WORLD.ROAD_LEFT + 20, WORLD.ROAD_RIGHT - 20), m.y + 12);
            }
          }
          if (m.stunTimer <= 0) {
            m.specialCd -= dt;
            if (m.specialCd <= 0) {
              m.specialCd = m.enraged ? 6.5 : 8.0;
              this.spawnTelegraph(m, 2, 780, '血煞陨落');
            }
          }
        }
      }

      if (m.freezeTimer > 0) {
        m.freezeTimer = Math.max(0, m.freezeTimer - dt);
        if (m.stunTimer > 0) m.stunTimer = Math.max(0, m.stunTimer - dt);
        continue;
      }
      if (m.stunTimer > 0) {
        m.stunTimer -= dt;
        continue;
      }

      // 恐惧后退
      if (m.fearTimer > 0) {
        m.fearTimer -= dt;
        m.y = Math.max(20, m.y - 45 * dt);
        continue;
      }

      // 寻找阻挡前排
      if (!m.blockedBy && m.blockImmunityTimer <= 0) {
        for (const h of frontHeroes.values()) {
          if (m.blockedHeroes.has(h.uid)) continue;
          const cap = h.cfg.role === 'tank' ? h.cfg.block : 2;
          const used = blockCounts.get(h.uid) || 0;
          const interceptR = (h.shieldTimer > 0 && h.id === 'U01') ? 2.1 * WORLD.GRID : 1.45 * WORLD.GRID;
          if (used < cap && Math.abs(m.y - h.y) <= 36 && Math.abs(m.x - h.x) <= interceptR) {
            if (m.cfg.dashBack && !m.dashed) {
              // 画皮鬼首次遇到前排时绕行
              m.dashed = true;
              m.y = Math.min(WORLD.WALL_Y - 35, h.y + 72);
              this.spawnEffect('text', m.x, m.y - 16, { text: '绕后!', color: '#e85d9e' });
            } else {
              const baseHold = h.id === 'U02' ? 3.2 : h.cfg.role === 'tank' ? 2.6 : 2.0;
              const holdSec = baseHold * blockDurationMult;
              m.blockedBy = h.uid;
              m.blockHoldTimer = m.blockHoldMax = m.cfg.isElite || m.cfg.isBoss
                ? Math.max(1.2, holdSec * 0.65) : holdSec;
              blockCounts.set(h.uid, used + 1);
              this.onMonsterBlocked(h, m);
              if (m.hp <= 0) blockCounts.set(h.uid, used);
            }
            break;
          }
        }
      }

      if (m.blockedBy) continue;

      // 否则向下移动至灵脉
      const globalSlow = this.getBuffStack('B17') * 0.15;
      const totalSlow = Math.min(0.70, m.slowVal + globalSlow);
      const tabooSpeed = this.hasTaboo('T01') ? 1.25 : 1.0;
      const hasLantern = this.towers.some(t => t.type === 'lantern' && t.level > 0);
      const fogSpeed = (this.riverFogActive && !(this.chapter.mechanics?.lanternClearsFog && hasLantern))
        ? (this.chapter.mechanics?.fogEnemySpeedMult || 1.0)
        : 1.0;
      const traitSpeed = getMonsterSpeedMult(m);
      const movePx = m.cfg.speed * WORLD.GRID * (1 - totalSlow) * tabooSpeed * fogSpeed * traitSpeed;

      if (m.y < WORLD.WALL_Y - m.cfg.radius) {
        m.y += movePx * dt;
      } else {
        // 啃咬灵脉
        m.atkTimer -= dt * (m.atkSlowTimer > 0 ? 0.75 : 1) * (m.enraged ? 1.4 : 1);
        if (m.atkTimer <= 0) {
          m.atkTimer = 1.0;
          m.animAttack = 1;
          this.damageWall(m.cfg.atk);
          if (this.state === 'ended') return;
        }
      }
    }
  }

  onMonsterBlocked(hero, monster) {
    if (hero.id === 'U01' && this.hasSkill(hero, 'U01_T1B')) {
      const nearby = this.monsters.filter(m => dist(hero, m) <= 130).slice(0, 2);
      for (const m of nearby) {
        const ang = Math.atan2(m.y - hero.y, m.x - hero.x);
        const edgeFrom = { x: hero.x + Math.cos(ang) * 28, y: hero.y + Math.sin(ang) * 28, elementBullet: hero.elementBullet };
        this.spawnProjectile(edgeFrom, m, '#5ef2c2', 'crane', () => {
          m.defShred = Math.min(0.45, m.defShred + 0.15);
          m.defShredTimer = 3;
          this.damageMonster(m, this.getHeroAtk(hero) * 0.9, { sourceHero: hero });
          this.spawnEffect('taunt_mark', m.x, m.y - m.cfg.radius - 10, { text: '破甲', color: '#ffd166', maxLife: 0.65 });
        }, { element: hero.elementBullet, sub: true });
      }
    } else if (hero.id === 'U02' && this.hasSkill(hero, 'U02_T1B') && Math.random() < 0.35) {
      for (const m of [...this.monsters]) {
        if (dist(hero, m) <= 95) {
          this.damageMonster(m, this.getHeroAtk(hero) * 1.2, { sourceHero: hero });
          m.slowTimer = Math.max(m.slowTimer, 2);
          m.slowVal = Math.max(m.slowVal, 0.3);
        }
      }
      // 磐石反震改用六角石环，与普攻前向扇形石浪彻底区分
      this.spawnEffect('stone_rebound_ring', hero.x, hero.y, { radius: 92, maxLife: 0.42 });
      this.shake = Math.max(this.shake, 3);
    }

    if (monster.hp <= 0) return;
    if (hero.id === 'U01') {
      hero.blockCount += 1;
      if (hero.shieldTimer > 0) {
        const reflection = this.getHeroAtk(hero) * 0.45 + this.getHeroDef(hero) * 0.15;
        this.damageMonster(monster, reflection * (hero.evo === 'A' ? 2 : 1), { sourceHero: hero, trueDmg: true });
      }
      if (hero.blockCount % 5 === 0 && !monster.cfg.isBoss) {
        monster.stunTimer = Math.max(monster.stunTimer, 1.2 * (this.hasTaboo('T08') ? 2 : 1));
      }
    }

    if (monster.hp <= 0) return;
    if (this.getBuffStack('B12') > 0) {
      this.damageMonster(monster, monster.cfg.atk * 0.35, { sourceHero: hero, trueDmg: true });
      monster.atkSlowTimer = 3;
    }

    if (monster.hp <= 0 || monster.cfg.isBoss || hero.cfg.faction !== 'xiangxi') return;
    const xiangxiCount = this.getSynergies().xiangxi;
    if (xiangxiCount >= 2 && Math.random() < (xiangxiCount >= 3 ? 0.30 : 0.15)) {
      monster.stunTimer = Math.max(monster.stunTimer, 1.0 * (this.hasTaboo('T08') ? 2 : 1));
      if (this.getBuffStack('F05') > 0) {
        hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * 0.08);
        this.addRage(hero, 10);
      }
    }
  }

  // ---------- 伤害、灼烧、勾魂、死亡结算 ----------
  applyBurn(m, sourceHero) {
    const mengpoA = this.heroes.some(h => h.id === 'U03' && h.evo === 'A');
    const mengpoT2 = this.heroes.some(h => h.id === 'U03' && this.hasSkill(h, 'U03_T2'));
    const maxStacks = mengpoA ? 6 : mengpoT2 ? 5 : 3;
    const dur = 4 + this.getBuffStack('F03') * 2;
    m.burnStacks = Math.min(maxStacks, m.burnStacks + 1);
    m.burnTimer = dur;
    m.burnDps = Math.max(m.burnDps, (sourceHero ? this.getHeroAtk(sourceHero) : 60) * 0.25);

    if ((mengpoA && m.burnStacks >= 6) || (!mengpoA && mengpoT2 && m.burnStacks >= 5)) {
      m.burnStacks = 0;
      const baseAtk = sourceHero ? this.getHeroAtk(sourceHero) : 80;
      const mult = mengpoA ? 2.6 : 2.4;
      for (const other of [...this.monsters]) {
        if (dist(m, other) <= 85) this.damageMonster(other, baseAtk * mult, { sourceHero });
      }
      this.spawnEffect('ring', m.x, m.y, { color: '#ff6a2b', maxR: 85 });
    }
  }

  addSoulMark(m, count, sourceHero, opts = {}) {
    if (m.hp <= 0) return;
    const syn = this.getSynergies();
    const thresh = syn.yinsi >= 3 ? 3 : 5;
    m.soulMarks += count;
    if (m.soulMarks >= thresh) {
      m.soulMarks = 0;
      if (m.cfg.isBoss) {
        this.damageMonster(m, m.maxHp * 0.06, { sourceHero, trueDmg: true });
      } else {
        this.damageMonster(m, m.hp + 10, { sourceHero, trueDmg: true });
      }
      this.spawnEffect('text', m.x, m.y - 16, { text: '勾魂!', color: '#70b5ff' });
      if (syn.yinsi >= 3) this.healWall(this.wallMaxHp * 0.01);
      if (this.getBuffStack('F01') > 0 || opts.splash) {
        const splashRad = this.getBuffStack('F01') > 0 ? 2 * WORLD.GRID : 1.5 * WORLD.GRID;
        for (const other of [...this.monsters]) {
          if (other.uid !== m.uid && dist(m, other) <= splashRad) {
            other.soulMarks += 1;
            if (opts.splash) {
              const baseAtk = sourceHero ? this.getHeroAtk(sourceHero) : 60;
              this.damageMonster(other, baseAtk * 0.35, { sourceHero });
            }
          }
        }
      }
    }
  }

  damageMonster(m, rawDmg, opts = {}) {
    if (m.hp <= 0) return 0;
    let dmg = rawDmg;
    let isCrit = false;

    if (!opts.trueDmg) {
      const defPen = Math.min(0.80, this.getBuffStack('B04') * 0.25);
      const effDef = Math.max(0, m.def * (1 - m.defShred) * (1 - defPen));
      dmg *= 100 / (100 + effDef);

      let bonus = 1.0;
      if (m.vulnTimer > 0) bonus += (m.vulnBonus || 0.12);
      if (m.hp / m.maxHp < 0.4) bonus += this.getBuffStack('B06') * 0.35;
      if (this.getBuffStack('B07') > 0) bonus += 0.25 + ((m.cfg.isBoss || m.cfg.isElite) ? 0.20 : 0);
      bonus *= (this.metaModifiers.bestiaryDmgMult || 1);
      if (m.cfg.isBoss || m.cfg.isElite) {
        bonus *= (this.metaModifiers.talentBonuses?.bossDmgMult || 1);
      }
      dmg *= bonus;

      if (opts.canCrit && opts.sourceHero) {
        const crit = this.getHeroCrit(opts.sourceHero, m);
        if (Math.random() < crit.rate) {
          isCrit = true;
          dmg *= crit.dmg;
          // 钟馗暴击落雷（T2 雷剑共振额外双雷 + 麻痹）
          if (opts.sourceHero.id === 'U07') {
            this.damageMonster(m, this.getHeroAtk(opts.sourceHero) * 0.6, {});
            if (this.hasSkill(opts.sourceHero, 'U07_T2')) {
              const extras = this.monsters.filter(x => x.uid !== m.uid).slice(0, 2);
              for (const em of extras) {
                this.damageMonster(em, this.getHeroAtk(opts.sourceHero) * 0.55, {});
                if (!em.cfg.isBoss) em.stunTimer = Math.max(em.stunTimer, 0.5);
                this.spawnEffect('lightning', em.x, em.y - 90, { tx: em.x, ty: em.y, color: '#f5d26b', maxLife: 0.3 });
              }
            }
          }
          // F08 道门暴击回怒
          if (opts.sourceHero.cfg.faction === 'daomen' && this.getBuffStack('F08') > 0) {
            const daomenAllies = this.heroes.filter(h => !h.dead && h.cfg.faction === 'daomen');
            if (daomenAllies.length > 0) {
              this.addRage(daomenAllies[Math.floor(Math.random() * daomenAllies.length)], 12);
            }
          }
        }
      }
    }

    dmg = Math.max(1, Math.round(dmg));
    const projKind = opts.projKind || (opts.sourceHero ? HERO_PROJECTILE_PROFILES[opts.sourceHero.id]?.kind : 'direct') || 'direct';
    const traitHit = resolveMonsterHitModifiers(m, dmg, {
      projKind,
      trueDmg: Boolean(opts.trueDmg),
      isUlt: Boolean(opts.isUlt),
      isDot: Boolean(opts.isDot),
    });
    if (traitHit.dodged) {
      sfx.cue('dodge');
      this.spawnEffect('text', m.x, m.y - m.cfg.radius - 8, { text: traitHit.label || '闪避!', color: traitHit.color || '#f38bc2', maxLife: 0.65 });
      return 0;
    }
    if (traitHit.label) {
      this.spawnEffect('text', m.x + (Math.random() - 0.5) * 14, m.y - m.cfg.radius - 10, {
        text: traitHit.label,
        color: traitHit.color || '#d4b483',
        maxLife: 0.65,
      });
    }
    dmg = traitHit.dmg;

    m.hp -= dmg;
    this.totalDamage += dmg;

    const srcKey = opts.sourceHero
      ? `hero:${opts.sourceHero.id}`
      : (opts.sourceKey || 'other');
    const srcMeta = opts.sourceHero
      ? { name: opts.sourceHero.cfg.name, kind: 'hero', icon: `./assets/sprites/hero_${opts.sourceHero.id}.png` }
      : { name: opts.sourceName || (srcKey === 'talisman' ? '镇魂符' : srcKey === 'artifact' ? '稀世法宝' : '阵法/其他'), kind: srcKey.split(':')[0] };
    this.stats.recordDamage(srcKey, dmg, srcMeta);

    // 受击白闪、击退回弹与打击感反馈
    m.animHit = 1;
    m.animRecoilY = -(isCrit ? 7.5 : 3.5);
    m.animRecoilX = (Math.random() - 0.5) * (isCrit ? 6 : 2.8);
    if (isCrit) {
      this.shake = Math.max(this.shake, 3.2);
      this.hitStopTimer = Math.max(this.hitStopTimer, 0.025);
    }
    if (traitHit.shellBroken) sfx.cue('shieldBreak');
    else if (traitHit.shellHit || (traitHit.blocked && m.type === 'ferryman')) sfx.cue('shield');
    else if (traitHit.blocked) sfx.cue('block');
    else sfx.hit(isCrit);

    // 禁忌 T06 主C 吸血
    if (opts.sourceHero && this.hasTaboo('T06') && opts.sourceHero.uid === this.getTopAtkHeroUid()) {
      opts.sourceHero.hp = Math.min(opts.sourceHero.maxHp, opts.sourceHero.hp + dmg * 0.15);
    }

    if (isCrit || dmg >= 110 || opts.trueDmg) {
      this.spawnEffect('dmg_text', m.x + (Math.random() - 0.5) * 18, m.y - 12, {
        text: isCrit ? `💥${dmg}` : `${dmg}`,
        isCrit,
        trueDmg: Boolean(opts.trueDmg),
        scale: 0.66,
        maxLife: isCrit ? 0.85 : 0.65,
      });
    }

    const impact = m.hp <= 0 ? 'kill' : isCrit ? 'crit' : 'hit';
    const hitAngle = opts.sourceHero ? Math.atan2(m.y - opts.sourceHero.y, m.x - opts.sourceHero.x) : -Math.PI / 2;
    this.spawnEffect('hit_spark', m.x, m.y, { impact, angle: hitAngle, scale: 0.62, maxLife: 0.28 });
    this.spawnEffect('impact', m.x, m.y, { impact, seed: m.uid });
    if (m.hp <= 0) {
      this.stats.recordKill(srcKey, srcMeta);
      this.onMonsterDeath(m, opts.sourceHero);
    }
    return dmg;
  }

  onMonsterDeath(m, killer) {
    const idx = this.monsters.indexOf(m);
    if (idx !== -1) this.monsters.splice(idx, 1);
    this.kills += 1;
    this.spawnEffect('death_dissolve', m.x, m.y, { color: m.cfg.color, radius: m.cfg.radius, maxLife: 0.55 });
    sfx.kill();

    if (killer && !killer.dead) this.addRage(killer, 15);

    // 白无常被动：每10杀 +5% 引魂进度 & B分支掉魂火
    const bai = this.heroes.find(h => h.id === 'U04' && !h.dead);
    if (bai && this.kills % 10 === 0) {
      const need = this.expThresholds[Math.min(this.level - 1, this.expThresholds.length - 1)];
      this.gainExp(need * 0.05);
    }
    const hasBaiT2 = bai && this.hasSkill(bai, 'U04_T2');
    if (bai && ((hasBaiT2 && Math.random() < 0.20) || (!hasBaiT2 && bai.evo === 'B' && Math.random() < 0.15))) {
      this.soulfire += 4;
    }

    // 黑无常 B 分支 / T2：易伤敌死回血（T2 额外回怒 +8）
    const hasHeiT2 = this.heroes.some(h => h.id === 'U08' && this.hasSkill(h, 'U08_T2'));
    const hasHeiB = this.heroes.some(h => h.id === 'U08' && h.evo === 'B');
    if (m.vulnTimer > 0 && (hasHeiT2 || hasHeiB)) {
      const injured = this.heroes.filter(h => !h.dead).sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
      if (injured) {
        injured.hp = Math.min(injured.maxHp, injured.hp + injured.maxHp * (hasHeiT2 ? 0.10 : 0.08));
        if (hasHeiT2) this.addRage(injured, 8);
      }
    }

    // 冥火羁绊尸爆
    const syn = this.getSynergies();
    if (m.burnStacks > 0 && syn.minghuo >= 2) {
      const rad = (syn.minghuo >= 3 ? 2.2 : 1.5) * WORLD.GRID;
      const blastDmg = m.maxHp * 0.15 * (syn.minghuo >= 3 ? 1.5 : 1.0);
      for (const other of [...this.monsters]) {
        if (dist(m, other) <= rad) {
          this.damageMonster(other, blastDmg, { sourceHero: killer });
          if (syn.minghuo >= 3) this.applyBurn(other, killer);
        }
      }
      this.spawnEffect('ring', m.x, m.y, { color: '#ff6a2b', maxR: rad });
      if (this.getBuffStack('F04') > 0) {
        this.zones.push({
          x: m.x, y: m.y, radius: 54, life: 4, maxLife: 4, kind: 'fire',
          dps: 50, slow: 0, tickTimer: 0.3, sourceHero: killer, applyBurn: true,
        });
      }
    }

    // 瘟鬼毒圈
    if (m.cfg.poisonPool) {
      this.zones.push({
        x: m.x, y: m.y, radius: 52, life: 4, maxLife: 4, kind: 'poison', dps: 45, slow: 0, tickTimer: 0.4,
      });
    }

    // 溺魂水鬼霜雾（降低前排攻速）
    if (m.cfg.frostMist && m.cfg.frostMistEffect) {
      const fm = m.cfg.frostMistEffect;
      this.zones.push({
        x: m.x, y: m.y, radius: fm.radius || 84, life: fm.duration || 3, maxLife: fm.duration || 3,
        kind: 'frost_mist', dps: 0, slow: 0, heroAspdSlow: fm.heroAspdSlow || 0.25, targetRow: fm.targetRow || 'front',
        tickTimer: 0.5,
      });
    }

    // 掉落经验与魂火（Boss召唤怪不掉）
    if (!m.summoned) {
      const expTaboo = this.hasTaboo('T01') ? 1.6 : 1.0;
      const fireTaboo = this.hasTaboo('T01') ? 1.45 : 1.0;
      const fireTalent = this.metaModifiers.talentBonuses?.soulfireMult || 1.0;
      const expMult = (1 + this.getBuffStack('B14') * 0.2 + (this.talismanBuffTimer > 0 ? 0.5 : 0)) * expTaboo;
      this.gainExp(m.cfg.exp * expMult);
      this.soulfire += Math.round(m.cfg.fire * fireTaboo * fireTalent);
    }

    // 精英必掉法宝
    if (m.cfg.isElite) {
      this.queueDraft('artifact');
    }
    this.emitHud();
  }

  damageHero(hero, rawDmg, attacker) {
    return 0;
  }

  damageWall(amount, fromTaboo = false) {
    if (this.state === 'ended') return;
    const reduced = !fromTaboo && this.wallDmgReduce > 0 ? amount * (1 - this.wallDmgReduce) : amount;
    const dangerHp = this.wallMaxHp * 0.35;
    const wasSafe = this.wallHp > dangerHp;
    this.wallHp -= Math.round(reduced);
    this.wallFlash = 1.0;
    this.shake = Math.max(this.shake, 5);

    if (!fromTaboo && this.hasArtifact('A04') && this.baguaMirrorCd <= 0) {
      this.baguaMirrorCd = 15;
      for (const m of [...this.monsters]) {
        this.damageMonster(m, 350, { trueDmg: true });
        if (!m.cfg.isBoss) m.stunTimer = Math.max(m.stunTimer, 2.0);
      }
      this.spawnEffect('seal', WORLD.W / 2, 420, { text: '八卦', color: '#e0b45c' });
    }

    if (this.wallHp <= 0) {
      if (this.getBuffStack('B13') > 0 && !this.wallReviveUsed) {
        this.wallReviveUsed = true;
        this.wallHp = Math.round(this.wallMaxHp * 0.30);
        for (const m of [...this.monsters]) {
          if (!m.cfg.isBoss) this.damageMonster(m, m.hp + 99, { trueDmg: true });
        }
        this.toast('🏮 替死纸人触发！免疫致命伤并清屏！');
      } else {
        this.wallHp = 0;
        this.endGame(false);
      }
    }
    if (wasSafe && this.wallHp > 0 && this.wallHp <= dangerHp) this.playWarning('danger');
    this.emitHud();
  }

  healWall(amount) {
    if (this.wallNoHeal) return;
    this.wallHp = Math.min(this.wallMaxHp, Math.round(this.wallHp + amount));
    this.emitHud();
  }

  gainExp(amount) {
    this.exp += amount;
    let need = this.expThresholds[Math.min(this.level - 1, this.expThresholds.length - 1)];
    while (this.exp >= need) {
      this.exp -= need;
      this.level += 1;
      this.queueDraft('level');
      need = this.expThresholds[Math.min(this.level - 1, this.expThresholds.length - 1)];
    }
  }

  // ---------- 投射物与特效 ----------
  spawnProjectile(from, target, color, style, onHit, extra = {}) {
    const profile = from?.id ? HERO_PROJECTILE_PROFILES[from.id] : null;
    this.projectiles.push({
      x: from.x, y: from.y, sx: from.x, sy: from.y,
      tx: target.x, ty: target.y, target, color, style: style || 'orb',
      fixedTarget: Boolean(extra.fixedTarget),
      projKind: extra.projKind || profile?.kind || 'direct',
      arcHeight: extra.arcHeight ?? profile?.arcHeight ?? 0,
      element: extra.element !== undefined ? extra.element : (from.elementBullet || null),
      sub: Boolean(extra.sub),
      speed: extra.sub ? 460 : style === 'sword' ? 480 : style === 'soup' ? 340 : 420,
      age: 0, onHit,
    });
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      if (!p.fixedTarget && p.target?.hp > 0) {
        p.tx = p.target.x;
        p.ty = p.target.y;
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const len = Math.hypot(dx, dy);
      if (len <= p.speed * dt + 8) {
        if (p.fixedTarget || p.target?.hp > 0) p.onHit?.();
        this.projectiles.splice(i, 1);
      } else {
        p.x += (dx / len) * p.speed * dt;
        p.y += (dy / len) * p.speed * dt;
      }
    }
  }

  spawnEffect(kind, x, y, extra = {}) {
    // 高密度伤害期间给新增粒子留出固定预算，原有预警和伤害文字照常绘制。
    if (kind === 'impact' && this.effects.length >= 24) return;
    const life = extra.maxLife ?? (kind === 'seal' ? 0.85 : kind === 'text' ? 0.7 : 0.35);
    this.effects.push({ kind, x, y, ...extra, life, maxLife: life });
  }

  // ---------- 三选一肉鸽调度 ----------
  queueDraft(type) {
    this.pendingDrafts.push({ type });
  }

  processNextDraft() {
    if (this.pendingDrafts.length === 0) return;
    const req = this.pendingDrafts.shift();
    this.state = 'draft';
    this.currentDraft = {
      type: req.type,
      options: this.rollDraftOptions(req.type),
    };
    if (this.cb.onDraft) this.cb.onDraft(this.currentDraft);
  }

  refreshDraft() {
    if (!this.currentDraft || this.currentDraft.type === 'artifact') return false;
    if (this.freeRefreshes > 0) {
      this.freeRefreshes -= 1;
    } else if (this.soulfire >= 40) {
      this.soulfire -= 40;
    } else {
      return false;
    }
    this.currentDraft.options = this.rollDraftOptions(this.currentDraft.type);
    if (this.cb.onDraft) this.cb.onDraft(this.currentDraft);
    this.emitHud();
    return true;
  }

  rollDraftOptions(type) {
    if (type === 'artifact') {
      const avail = ARTIFACT_CARDS.filter(a => !this.hasArtifact(a.id));
      return avail.sort(() => Math.random() - 0.5).slice(0, 3).map(a => ({
        kind: 'artifact', id: a.id, name: a.name, rarity: 'gold', tag: '稀世法宝', desc: a.desc,
      }));
    }

    const heroCards = this.buildHeroCardPool();
    if (type === 'start') {
      // 开局首抽只给未上场的新灵将，确保开局拥有 2 名灵将（若队长是前排，优先保底至少 1 名后排输出）
      const ownedIds = new Set(this.heroes.map(h => h.id));
      const newHeroes = heroCards.filter(c => !ownedIds.has(c.heroId));
      const captainIsFront = this.heroes[0]?.cfg.row === 'front';
      if (captainIsFront) {
        const backPool = newHeroes.filter(c => HERO_CONFIGS[c.heroId].row === 'back').sort(() => Math.random() - 0.5);
        const rest = newHeroes.filter(c => !backPool.slice(0, 2).includes(c)).sort(() => Math.random() - 0.5);
        return [...backPool.slice(0, 2), ...rest].slice(0, 3);
      }
      return newHeroes.sort(() => Math.random() - 0.5).slice(0, 3);
    }

    const pool = [...heroCards];

    // 灵将专属 3 层技能树节点（按前置解锁，类《下方了》/《僵尸开炮》核心构筑）
    const skillCards = [];
    for (const h of this.heroes) {
      const unlockable = getUnlockableSkillNodes(h);
      for (const node of unlockable) {
        const rarity = node.tier === 3 ? 'gold' : node.tier === 2 ? 'purple' : 'blue';
        const reqNames = (node.requiresAny || [])
          .map(rid => getSkillNodeById(rid)?.name)
          .filter(Boolean);
        const reqHint = reqNames.length > 0 ? ` · 前置已亮 ✓` : '';
        skillCards.push({
          kind: 'skill',
          id: `SKILL_${node.id}`,
          heroId: h.id,
          nodeId: node.id,
          tier: node.tier,
          name: `${h.cfg.name} · ${node.name}`,
          rarity,
          tag: `技能树 T${node.tier}${reqHint}`,
          desc: node.desc,
        });
      }
    }

    // 四大属性弹道改装卡（给尚未装配属性弹道的灵将注入元素弹幕）
    const elementCards = [];
    const elList = Object.values(ELEMENT_BULLETS);
    for (const h of this.heroes) {
      if (!h.elementBullet) {
        const el = elList[Math.floor(Math.random() * elList.length)];
        elementCards.push({
          kind: 'element',
          id: `ELEM_${h.id}_${el.id}`,
          heroId: h.id,
          elementId: el.id,
          name: `${h.cfg.name} · ${el.icon}${el.name}`,
          rarity: 'blue',
          tag: `${el.icon} 属性弹道`,
          desc: el.desc,
        });
      }
    }

    pool.push(...skillCards, ...elementCards);

    // 通用 Buff（保留精选词条）
    for (const b of BUFF_CARDS) {
      if (this.getBuffStack(b.id) < b.maxStack) {
        pool.push({ kind: 'buff', id: b.id, name: b.name, rarity: b.rarity, tag: '强化符箓', desc: b.desc });
      }
    }

    // 阵营卡（仅在满足生效门槛时刷出，并在卡面标明当前羁绊进度）
    const syn = this.getSynergies();
    for (const f of FACTION_CARDS) {
      const need = f.minCount || 1;
      if (syn[f.faction] >= need && this.getBuffStack(f.id) < f.maxStack) {
        const fname = FACTIONS[f.faction].name;
        const statusNote = `【${fname} ${syn[f.faction]}/3 · 当前已生效 ✓】`;
        pool.push({
          kind: 'buff', id: f.id, name: f.name, rarity: f.rarity,
          tag: `${fname} ${syn[f.faction]}人`,
          desc: `${f.desc} ${statusNote}`,
        });
      }
    }

    // 禁忌符箓（最多选2张）
    if (this.taboos.length < 2) {
      for (const t of TABOO_CARDS) {
        if (!this.hasTaboo(t.id)) {
          pool.push({ kind: 'taboo', id: t.id, name: t.name, rarity: 'taboo', tag: '禁忌符箓', pro: t.pro, con: t.con });
        }
      }
    }

    const picks = [];
    // 1. 保底至少 1 张「技能树 / 属性弹道」肉鸽改装卡，让每次升级都能肉眼感受到弹幕质变
    const treeAndElem = [...skillCards, ...elementCards].sort(() => Math.random() - 0.5);
    if (treeAndElem.length > 0) {
      picks.push(treeAndElem[0]);
    }
    // 2. 场上未满 3 人时保底 1 张请神/升阶卡；满 3 人时尽量再给 1 张技能树或升阶卡
    if (this.heroes.length < this.maxHeroes && heroCards.length > 0) {
      picks.push(heroCards[Math.floor(Math.random() * heroCards.length)]);
    } else if (treeAndElem.length > 1) {
      const secondTree = treeAndElem.find(c => c.id !== picks[0]?.id && c.heroId !== picks[0]?.heroId) || treeAndElem[1];
      if (secondTree && !picks.some(p => p.id === secondTree.id)) picks.push(secondTree);
    }

    const usedIds = new Set(picks.map(p => p.id));
    const shuffled = pool.filter(c => !usedIds.has(c.id)).sort(() => Math.random() - 0.5);
    for (const c of shuffled) {
      if (picks.length >= 3) break;
      picks.push(c);
    }
    return picks;
  }

  buildHeroCardPool() {
    const out = [];
    const allowedSet = this.squadIds ? new Set(this.squadIds) : null;
    for (const cfg of Object.values(HERO_CONFIGS)) {
      const owned = this.heroes.find(h => h.id === cfg.id);
      if (owned) {
        if (owned.tier < 3) {
          const nextT = owned.tier === 1 ? '二阶' : '三阶';
          out.push({
            kind: 'hero', id: `HERO_${cfg.id}`, heroId: cfg.id,
            name: `${cfg.name} → ${nextT}`,
            rarity: owned.tier === 1 ? 'blue' : 'gold',
            tag: `${FACTIONS[cfg.faction].name}·升阶`,
            desc: `生命与攻击大幅提升（${owned.tier === 1 ? '1.6× 并解锁进化' : '2.5× 质变'}）`,
          });
        }
      } else if (this.heroes.length < this.maxHeroes && (!allowedSet || allowedSet.has(cfg.id))) {
        out.push({
          kind: 'hero', id: `HERO_${cfg.id}`, heroId: cfg.id,
          name: `请神 · ${cfg.name}`,
          rarity: cfg.rarity === 'SSR' ? 'gold' : cfg.rarity === 'SR' ? 'blue' : 'white',
          tag: `${FACTIONS[cfg.faction].name}·${cfg.row === 'front' ? '前排' : '后排'}`,
          desc: cfg.desc,
        });
      }
    }
    return out;
  }

  selectDraftOption(option) {
    if (!option) return;
    if (option.kind === 'hero') {
      this.deployHero(option.heroId);
    } else if (option.kind === 'skill') {
      const h = this.heroes.find(x => x.id === option.heroId);
      const node = getSkillNodeById(option.nodeId);
      if (h && node) {
        h.skills.add(node.id);
        this.spawnEffect('ring', h.x, h.y, { color: node.tier === 3 ? '#f5c962' : '#52f0be', maxR: 62 });
        this.toast(`🌿 ${h.cfg.name} 点亮【${node.name}】！`);
      }
    } else if (option.kind === 'element') {
      const h = this.heroes.find(x => x.id === option.heroId);
      const el = ELEMENT_BULLETS[option.elementId];
      if (h && el) {
        h.elementBullet = el.id;
        this.spawnEffect('ring', h.x, h.y, { color: el.color, maxR: 58 });
        this.toast(`${el.icon} ${h.cfg.name} 装配【${el.name}】！`);
      }
    } else if (option.kind === 'evo') {
      const h = this.heroes.find(x => x.id === option.heroId);
      if (h) {
        h.evo = option.branch;
        this.toast(`${h.cfg.name} 解锁进化【${option.name.split('·')[1]}】！`);
      }
    } else if (option.kind === 'buff') {
      this.buffs[option.id] = (this.buffs[option.id] || 0) + 1;
      if (option.id === 'B08') this.heroes.forEach(h => this.recalcHeroStats(h, true));
      if (option.id === 'B09') this.healWall(this.wallMaxHp * 0.20);
    } else if (option.kind === 'taboo') {
      this.taboos.push(option.id);
      if (option.id === 'T02') {
        this.wallHp = Math.max(1, Math.round(this.wallHp * 0.70));
        this.wallNoHeal = true;
      } else if (option.id === 'T03') {
        this.maxHeroes = 4;
      } else if (option.id === 'T08') {
        this.wallMaxHp = Math.round(this.wallMaxHp * 0.5);
        this.wallHp = Math.min(this.wallHp, this.wallMaxHp);
      }
      this.toast(`🩸 签订禁忌符箓【${option.name}】！`);
    } else if (option.kind === 'artifact') {
      this.artifacts.push(option.id);
      if (option.id === 'A06') {
        this.freeRefreshes += 5;
        this.queueDraft('level');
      }
      this.toast(`✨ 获得法宝【${option.name}】！`);
    }

    this.currentDraft = null;
    this.state = 'playing';
    this.emitHud();
    if (this.pendingDrafts.length > 0) this.processNextDraft();
  }

  getBattleStats() {
    return this.stats.getSummary(this.time);
  }

  endGame(victory) {
    this.state = 'ended';
    if (this.cb.onEnd) {
      this.cb.onEnd({
        chapterId: this.chapterId,
        wavesCount: this.waves.length,
        victory,
        wave: this.waveIndex + 1,
        kills: this.kills,
        totalDamage: this.totalDamage,
        level: this.level,
        seenMonsters: [...this.seenMonsters],
        stats: this.getBattleStats(),
      });
    }
  }

  toast(msg) {
    if (this.cb.onToast) this.cb.onToast(msg);
  }

  emitHud() {
    if (this.cb.onHudDirty) this.cb.onHudDirty();
  }
}
