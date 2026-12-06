import { getEncounterIntel } from '../../../data/combat-guidance.js';
import { initMonsterTraitState } from '../combat-mechanics.js';
import { WORLD, ALL_MONSTER_CONFIGS } from '../../../engine/world.js';

export const waveMethods = {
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
    const priority = type => Number(Boolean(ALL_MONSTER_CONFIGS[type]?.isBoss || ALL_MONSTER_CONFIGS[type]?.isElite));
    const ordered = this.rng.shuffle(list).sort((a, b) => priority(b) - priority(a));
    const interval = waveDef.duration / Math.max(1, list.length);
    ordered.forEach((type, i) => {
      this.spawnQueue.push({ time: i * interval + 0.5, type });
    });
    this.emitEvent('WAVE_STARTED', { waveIndex: idx, spawnCount: ordered.length });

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
  },

  spawnMonster(type, summoned = false, xOverride = null, yOverride = null) {
    const cfg = ALL_MONSTER_CONFIGS[type];
    this.seenMonsters.add(type);
    let hpMult = 1.0 + Math.max(0, this.waveIndex - 2) * 0.09;
    if (cfg.isBoss || cfg.isElite) hpMult = 1.0;
    if (this.hasTaboo('T01')) hpMult += 0.25;
    if (this.hasTaboo('T03')) hpMult += 0.25;
    const x = xOverride ?? (WORLD.ROAD_LEFT + 20 + this.rng.next() * (WORLD.ROAD_RIGHT - WORLD.ROAD_LEFT - 40));
    const y = yOverride ?? (cfg.isBoss ? 36 : 16 + this.rng.next() * 14);
    const m = {
      uid: this.nextEntityUid++,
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
    this.emitEvent('MONSTER_SPAWNED', { monsterUid: m.uid, monsterType: type, x, y, hp: m.hp, summoned });
    if (cfg.isBoss && !summoned) this.playWarning('boss');
    this.emitEncounterIntel('monster', type);
    return m;
  },

  emitEncounterIntel(kind, id) {
    const intel = getEncounterIntel(kind, id);
    if (!intel || this.emittedIntels.has(intel.key)) return;
    this.emittedIntels.add(intel.key);
    this.cb?.onIntel?.(intel);
  },

  playWarning(cue) {
    if (this.headless) return;
    this.emitAudio('cue', cue);
    this.cb?.onAudioAlert?.(cue);
  },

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
  },

  interruptTelegraphs(msg) {
    if (this.telegraphs.length === 0) return;
    for (const tg of this.telegraphs) {
      this.spawnEffect('text', tg.x, tg.y - 16, { text: '打断!', color: '#52f0be' });
    }
    this.telegraphs = [];
    if (msg) this.toast(msg);
  },

  spawnTelegraph(caster, count, dmg, label, windup = 2.5) {
    for (let i = 0; i < count; i++) {
      const x = WORLD.ROAD_LEFT + (WORLD.ROAD_RIGHT - WORLD.ROAD_LEFT) * (i + 0.5) / count;
      this.telegraphs.push({
        slotId: null, x, y: WORLD.WALL_Y - 14, radius: 32,
        timer: windup, maxTimer: windup, dmg, casterUid: caster.uid, label,
      });
    }
    this.toast(`⚠ ${caster.cfg.name}蓄力【${label}】轰击灵脉：用铜钟Lv.3或定身符打断`);
  },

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
  },
};
