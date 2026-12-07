import { HERO_PROJECTILE_PROFILES, resolveMonsterHitModifiers } from '../combat-mechanics.js';
import { applyElementReaction, resolveHitElement } from '../reactions.js';
import { recordWallDamage, recordWallShieldGained } from '../tactical-feedback.js';
import { WORLD, dist } from '../../../engine/world.js';

export const monsterDamageMethods = {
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
  },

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
  },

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
        if (this.rng.next() < crit.rate) {
          isCrit = true;
          dmg *= crit.dmg;
          // 钟馗暴击落雷（T2 雷剑共振额外双雷 + 麻痹）
          if (opts.sourceHero.id === 'U07') {
            this.damageMonster(m, this.getHeroAtk(opts.sourceHero) * 0.6, {});
            if (this.hasSkill(opts.sourceHero, 'U07_T2')) {
              const extras = this.monsters.filter(x => x.uid !== m.uid).slice(0, 2);
              for (const em of extras) {
                this.damageMonster(em, this.getHeroAtk(opts.sourceHero) * 0.55, {});
                if (!em.cfg.isBoss) em.stunTimer = Math.max(em.stunTimer, 1.1);
                this.spawnEffect('lightning', em.x, em.y - 90, { tx: em.x, ty: em.y, color: '#f5d26b', maxLife: 0.3 });
              }
            }
          }
          // F08 道门暴击回怒
          if (opts.sourceHero.cfg.faction === 'daomen' && this.getBuffStack('F08') > 0) {
            const daomenAllies = this.heroes.filter(h => !h.dead && h.cfg.faction === 'daomen');
            if (daomenAllies.length > 0) {
              this.addRage(this.rng.pick(daomenAllies), 12);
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
      this.emitAudio('cue', 'dodge');
      this.spawnEffect('text', m.x, m.y - m.cfg.radius - 8, { text: traitHit.label || '闪避!', color: traitHit.color || '#f38bc2', maxLife: 0.65 });
      return 0;
    }
    if (traitHit.label) {
      this.spawnEffect('text', m.x + (this.rng.next() - 0.5) * 14, m.y - m.cfg.radius - 10, {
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
    this.emitEvent('MONSTER_DAMAGED', {
      monsterUid: m.uid, monsterType: m.type, damage: dmg, hp: Math.max(0, m.hp), sourceKey: srcKey, isCrit,
    });

    // 受击白闪、击退回弹与打击感反馈
    m.animHit = 1;
    m.animRecoilY = -(isCrit ? 7.5 : 3.5);
    m.animRecoilX = (this.rng.next() - 0.5) * (isCrit ? 6 : 2.8);
    if (isCrit) {
      this.shake = Math.max(this.shake, 3.2);
      this.hitStopTimer = Math.max(this.hitStopTimer, 0.025);
    }
    if (!this.headless) {
      if (traitHit.shellBroken) this.emitAudio('cue', 'shieldBreak');
      else if (traitHit.shellHit || (traitHit.blocked && m.type === 'ferryman')) this.emitAudio('cue', 'shield');
      else if (traitHit.blocked) this.emitAudio('cue', 'block');
      else this.emitAudio('hit', isCrit);
    }

    // 禁忌 T06 主C 吸血
    if (opts.sourceHero && this.hasTaboo('T06') && opts.sourceHero.uid === this.getTopAtkHeroUid()) {
      opts.sourceHero.hp = Math.min(opts.sourceHero.maxHp, opts.sourceHero.hp + dmg * 0.15);
    }

    if (isCrit || dmg >= 110 || opts.trueDmg) {
      this.spawnEffect('dmg_text', m.x + (this.rng.next() - 0.5) * 18, m.y - 12, {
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
      return dmg;
    }

    if (!opts.isReaction && !opts.isDot) {
      const hitElement = resolveHitElement(opts.sourceHero, opts.element);
      if (hitElement) applyElementReaction(this, m, hitElement, opts.sourceHero, dmg);
    } else if (!opts.isReaction && opts.element) {
      applyElementReaction(this, m, opts.element, opts.sourceHero, dmg);
    }
    return dmg;
  },

  onMonsterDeath(m, killer) {
    const idx = this.monsters.indexOf(m);
    if (idx !== -1) this.monsters.splice(idx, 1);
    this.kills += 1;
    this.emitEvent('MONSTER_KILLED', { monsterUid: m.uid, monsterType: m.type, killerUid: killer?.uid ?? null });
    this.spawnEffect('death_dissolve', m.x, m.y, { color: m.cfg.color, radius: m.cfg.radius, maxLife: 0.55 });
    this.emitAudio('kill');

    if (killer && !killer.dead) this.addRage(killer, 15);

    // 白无常被动：每10杀 +5% 引魂进度 & B分支掉魂火
    const bai = this.heroes.find(h => h.id === 'U04' && !h.dead);
    if (bai && this.kills % 10 === 0) {
      const need = this.expThresholds[Math.min(this.level - 1, this.expThresholds.length - 1)];
      this.gainExp(need * 0.05);
    }
    const hasBaiT2 = bai && this.hasSkill(bai, 'U04_T2');
    if (bai && ((hasBaiT2 && this.rng.next() < 0.20) || (!hasBaiT2 && bai.evo === 'B' && this.rng.next() < 0.15))) {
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
  },

  damageHero(hero, rawDmg, attacker) {
    return 0;
  },

  damageWall(amount, fromTaboo = false, source = fromTaboo ? 'taboo' : 'melee') {
    if (this.state === 'ended') return;
    const reduced = !fromTaboo && this.wallDmgReduce > 0 ? amount * (1 - this.wallDmgReduce) : amount;
    const dangerHp = this.wallMaxHp * 0.35;
    const wasSafe = this.wallHp > dangerHp;
    let damage = Math.round(reduced);
    let absorbed = 0;
    if (!fromTaboo && this.wallShield > 0 && damage > 0) {
      absorbed = Math.min(this.wallShield, damage);
      this.wallShield = Math.max(0, Math.round(this.wallShield - absorbed));
      damage -= absorbed;
      this.emitAudio('cue', 'shield');
      this.spawnEffect('text', WORLD.W / 2, WORLD.WALL_Y - 22, {
        text: `护盾 -${absorbed}`,
        color: '#8cf5d8',
        maxLife: 0.7,
      });
    }
    this.wallHp -= damage;
    recordWallDamage(this.tactical, damage, absorbed, source, fromTaboo);
    this.emitEvent('WALL_DAMAGED', { damage, wallHp: Math.max(0, this.wallHp), wallShield: this.wallShield, fromTaboo });
    this.wallFlash = 1.0;
    if (source === 'taboo_T04' && fromTaboo) {
      this.shake = Math.max(this.shake, 1.2);
      if (damage > 0) {
        this.spawnEffect('text', WORLD.W / 2, WORLD.WALL_Y - 22, {
          text: `燃魂 -${damage}`,
          color: '#e7ad75',
          maxLife: 0.7,
        });
      }
    } else {
      this.shake = Math.max(this.shake, damage > 0 ? 5 : 2.2);
    }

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
  },

  healWall(amount) {
    if (this.wallNoHeal) return;
    this.wallHp = Math.min(this.wallMaxHp, Math.round(this.wallHp + amount));
    this.emitHud();
  },

  addWallShield(amount) {
    if (!(amount > 0)) return 0;
    const cap = Math.round(this.wallMaxHp * 0.35);
    const next = Math.min(cap, Math.round((this.wallShield || 0) + amount));
    const gained = Math.max(0, next - (this.wallShield || 0));
    this.wallShield = next;
    if (gained > 0) {
      recordWallShieldGained(this.tactical, gained);
      this.emitHud();
    }
    return gained;
  },
};
