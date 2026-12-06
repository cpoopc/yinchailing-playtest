import { ELEMENT_BULLETS } from '../data/skill-tree.js';
import { WORLD, dist } from './world.js';
import { applyDaomenLightning } from '../gameplay/battle/heroes/backrow-arcane.js';
import { applyYinsiSoulMark, castJudgeUlt } from '../gameplay/battle/heroes/backrow-yinsi.js';
import { applyElementBullet } from '../gameplay/battle/heroes/element-bullets.js';
import { getHeroSkillHandler } from '../gameplay/battle/heroes/registry.js';

export const heroCombatMethods = {
  updateHeroes(dt) {
    for (const h of this.heroes) {
      h.dead = false;
      h.reviveTimer = 0;

      if (h.shieldTimer > 0) {
        h.shieldTimer -= dt;
        getHeroSkillHandler(h.id)?.onShieldTick?.(h, dt);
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
  },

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
  },

  applyElementBullet(hero, m, atk) {
    applyElementBullet(this, hero, m, atk);
  },

  performBasicAttack(hero, target) {
    const atk = this.getHeroAtk(hero);
    hero.atkCount += 1;
    hero.animAttack = 1;
    hero.animAttackAngle = Math.atan2(target.y - hero.y, target.x - hero.x);
    hero.facing = target.x < hero.x ? -1 : 1;
    this.emitAudio('heroAttack', hero.id);
    this.addRage(hero, 12);

    const syn = this.getSynergies();
    const handler = getHeroSkillHandler(hero.id);
    const applyCommonOnHit = (m, mult = 1.0, skipElem = false) => {
      if (!m || m.hp <= 0) return;
      let dmgMult = mult;
      if (handler?.getBasicHitMultiplier) dmgMult *= handler.getBasicHitMultiplier(m);
      this.damageMonster(m, atk * dmgMult, { sourceHero: hero, canCrit: true });
      if (!skipElem && hero.elementBullet) {
        this.applyElementBullet(hero, m, atk);
      }
      applyYinsiSoulMark(this, hero, m, syn);
      applyDaomenLightning(this, hero, m, atk, syn);
    };

    const elColor = hero.elementBullet ? ELEMENT_BULLETS[hero.elementBullet].color : null;
    handler?.basicAttack?.(this, hero, target, { atk, elColor, applyCommonOnHit });
  },

  castHeroUlt(hero) {
    if (hero.dead || hero.rage < 100) return false;
    hero.rage = 0;
    hero.animUlt = 1;
    this.stats.recordUlt(hero.id, hero.cfg.name);
    this.emitEvent('HERO_ULT_CAST', { heroId: hero.id, heroUid: hero.uid });
    this.emitAudio('ultSignature', hero.id);
    const atk = this.getHeroAtk(hero);
    const tierUltBoost = hero.tier >= 2 ? 1.25 : 1.0;
    const starUltBoost = 1 + (this.metaModifiers.heroStarPerks?.[hero.id]?.ultDmgBonus || 0);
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
      const picks = this.rng.shuffle(this.monsters).slice(0, 2);
      for (const m of picks) {
        this.addSoulMark(m, 2, hero);
        this.applyBurn(m, hero);
        this.applyBurn(m, hero);
      }
    }

    getHeroSkillHandler(hero.id)?.castUlt?.(this, hero, atk, uMult);

    this.emitHud();
    return true;
  },

  castJudgeUlt(hero, dmg) {
    castJudgeUlt(this, hero, dmg);
  },
};
