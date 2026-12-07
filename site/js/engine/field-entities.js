import { HERO_PROJECTILE_PROFILES } from '../gameplay/battle/combat-mechanics.js';
import { T04_WALL_DRAIN } from '../data/config.js';
import { castTalisman } from '../gameplay/battle/talismans/strategies.js';
import {
  getBuiltTowerCount, getTowerCost, buildOrUpgradeTower, updateTowers,
} from '../gameplay/battle/towers/strategies.js';
import { WORLD, dist } from './world.js';

export const fieldEntityMethods = {
  getBuiltTowerCount,
  getTowerCost,
  buildOrUpgradeTower,
  castTalisman,

  updateGlobalPassives(dt) {
    if (this.hasTaboo('T04')) {
      this.t04DrainAccum = (this.t04DrainAccum || 0) + dt;
      while (this.t04DrainAccum + 1e-9 >= T04_WALL_DRAIN.interval) {
        this.t04DrainAccum = Math.max(0, this.t04DrainAccum - T04_WALL_DRAIN.interval);
        const drain = Math.max(1, Math.round(this.wallMaxHp * T04_WALL_DRAIN.maxHpRatio));
        const actual = Math.min(drain, Math.max(0, this.wallHp - T04_WALL_DRAIN.minWallHp));
        if (actual > 0) this.damageWall(actual, true, 'taboo_T04');
      }
    }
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
  },

  updateZones(dt) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.life -= dt;
      z.tickTimer -= dt;
      if (z.tickTimer <= 0) {
        z.tickTimer = 0.5;
        if (z.kind === 'poison') {
          if (z.y + z.radius >= WORLD.WALL_Y - 36) {
            this.damageWall(Math.round(z.dps * 0.5), false, 'poison');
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
                m.slowTimer = Math.max(m.slowTimer, 1.6);
                m.slowVal = Math.max(m.slowVal, z.slow);
              }
              if (z.applyBurn) this.applyBurn(m, z.sourceHero);
              if (z.freeze) {
                m.stayInPoolTime += 0.5;
                if (m.stayInPoolTime >= 2.0) {
                  m.stayInPoolTime = 0;
                  if (!m.cfg.isBoss) m.freezeTimer = Math.max(m.freezeTimer, 1.8 * (this.hasTaboo('T08') ? 2 : 1));
                }
              }
            }
          }
        }
      }
      if (z.life <= 0) this.zones.splice(i, 1);
    }
  },

  updateTowers,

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
              if (!m.cfg.isBoss) m.fearTimer = Math.max(m.fearTimer, 1.8 * (this.hasTaboo('T08') ? 2 : 1));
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
  },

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
  },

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
  },

  spawnEffect(kind, x, y, extra = {}) {
    // 高密度伤害期间给新增粒子留出固定预算，原有预警和伤害文字照常绘制。
    if (kind === 'impact' && this.effects.length >= 24) return;
    const life = extra.maxLife ?? (kind === 'seal' ? 0.85 : kind === 'text' ? 0.7 : 0.35);
    this.effects.push({ kind, x, y, ...extra, life, maxLife: life });
  },
};
