import { HERO_CONFIGS, TOWER_CONFIGS } from '../data/config.js';
import { ELEMENT_BULLETS, getHeroSkillTree } from '../data/skill-tree.js';
import { WORLD } from './world.js';
import { getChapterEnvMods } from '../gameplay/battle/chapters/hazards.js';

export const rosterStatsMethods = {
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
      uid: this.nextEntityUid++,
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
    this.emitEvent('HERO_DEPLOYED', { heroId, heroUid: hero.uid, slotId: slot.id });
    return hero;
  },

  getSynergies() {
    const counts = { yinsi: 0, minghuo: 0, xiangxi: 0, daomen: 0 };
    for (const h of this.heroes) counts[h.cfg.faction] += 1;
    return counts;
  },

  getBuffStack(id) {
    return this.buffs[id] || 0;
  },

  hasTaboo(id) {
    return this.taboos.includes(id);
  },

  hasArtifact(id) {
    return this.artifacts.includes(id);
  },

  hasSkill(hero, nodeId) {
    return Boolean(hero && hero.skills && hero.skills.has(nodeId));
  },

  unlockAllSkillsForHero(hero, elementId = null) {
    if (!hero) return;
    for (const node of getHeroSkillTree(hero.id)) {
      hero.skills.add(node.id);
    }
    if (elementId && ELEMENT_BULLETS[elementId]) {
      hero.elementBullet = elementId;
    }
  },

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
  },

  getTierMult(tier) {
    return tier === 1 ? 1.0 : tier === 2 ? 1.6 : 2.5;
  },

  recalcHeroStats(hero, healRatio = false) {
    const ratio = hero.maxHp > 0 ? hero.hp / hero.maxHp : 1;
    const mult = this.getTierMult(hero.tier);
    const metaHpMult = this.metaModifiers.heroBonuses?.[hero.id]?.hpMult || 1;
    const frontHpBonus = hero.row === 'front' ? this.getBuffStack('B08') * 0.2 : 0;
    hero.maxHp = Math.round(hero.cfg.hp * metaHpMult * mult * (1 + frontHpBonus));
    if (healRatio) hero.hp = Math.min(hero.maxHp, Math.round(hero.maxHp * Math.max(ratio, 0.8)));
    else hero.hp = Math.min(hero.maxHp, hero.hp);
  },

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
  },

  getHeroDef(hero) {
    const metaDefMult = this.metaModifiers.heroBonuses?.[hero.id]?.defMult || 1;
    return hero.cfg.def * metaDefMult + (hero.row === 'front' ? this.getBuffStack('B08') * 15 : 0);
  },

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
    // 章节环境与霜雾攻速减益（由章节机制插件统一计算）
    const { heroAspdMult } = getChapterEnvMods(this, hero);
    return hero.cfg.aspd * Math.min(3.0, pct) * heroAspdMult;
  },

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
  },

  getRageGainMult(hero) {
    let m = 1.0 + this.getBuffStack('B15') * 0.25;
    if (this.hasTaboo('T04')) m += 0.40;
    if (hero.cfg.faction === 'daomen' && this.getSynergies().daomen >= 2) m += 0.15;
    return m;
  },

  addRage(hero, amount) {
    if (hero.dead) return;
    hero.rage = Math.min(100, hero.rage + amount * this.getRageGainMult(hero));
  },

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
    this.emitEvent('HERO_SWAPPED', {
      heroUid, fromSlotId: oldSlotId, targetSlotId, otherHeroUid: other?.uid ?? null,
    });
    this.toast('阵型已切换');
    this.emitHud();
    return true;
  },
};
