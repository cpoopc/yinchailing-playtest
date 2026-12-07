import { dist } from '../../engine/world.js';
import { REACTION_NAMES, recordReaction } from './tactical-feedback.js';

export const VALID_ELEMENTS = Object.freeze(['fire', 'frost', 'thunder', 'soul']);

export const ELEMENT_META = Object.freeze({
  __proto__: null,
  fire: Object.freeze({ id: 'fire', icon: '🔥', label: '火', color: '#ff7a3c', bg: 'rgba(64, 20, 12, 0.92)' }),
  frost: Object.freeze({ id: 'frost', icon: '❄', label: '霜', color: '#68e2ff', bg: 'rgba(12, 42, 62, 0.92)' }),
  thunder: Object.freeze({ id: 'thunder', icon: '⚡', label: '雷', color: '#f3d16c', bg: 'rgba(54, 42, 12, 0.92)' }),
  soul: Object.freeze({ id: 'soul', icon: '魂', label: '魂', color: '#b48bff', bg: 'rgba(34, 18, 60, 0.92)' }),
});

// 灵将天生主元素：开局无需等待属性弹道卡即可自然触发阴阳反应
export const HERO_INNATE_ELEMENTS = Object.freeze({
  __proto__: null,
  U01: 'fire',    // 牛头 · 烈焰斧
  U02: 'frost',   // 马面 · 寒铁锤
  U03: 'fire',    // 孟婆 · 业火汤
  U04: 'soul',    // 白无常 · 勾魂索
  U05: 'soul',    // 黑无常 · 拘魂幡
  U06: 'fire',    // 狐妖 · 冥狐火
  U07: 'thunder', // 钟馗 · 斩煞雷剑
  U08: 'thunder', // 纸扎匠 · 雷符纸鹤
  U09: 'soul',    // 判官 · 生死笔
});

export const ELEMENT_REACTIONS = Object.freeze({
  __proto__: null,
  'fire+frost': Object.freeze({
    id: 'melt_shatter',
    name: REACTION_NAMES.melt_shatter,
    badge: '🔥❄ 融煞爆汽!',
    color: '#ff944d',
    secondary: '#6be4ff',
    radius: 88,
    shake: 3.6,
    tip: '火+霜触发融煞爆汽：大范围爆裂并削甲 35%',
  }),
  'soul+thunder': Object.freeze({
    id: 'thunder_bind',
    name: REACTION_NAMES.thunder_bind,
    badge: '⚡魂 天雷拘魂!',
    color: '#d494ff',
    secondary: '#ffe27a',
    radius: 140,
    shake: 3.6,
    tip: '雷+魂触发天雷拘魂：粗紫电连劈 3 敌并麻痹定身',
  }),
  'frost+thunder': Object.freeze({
    id: 'frost_crack',
    name: REACTION_NAMES.frost_crack,
    badge: '❄⚡ 寒电裂骨!',
    color: '#6ce4ff',
    secondary: '#ffe27a',
    radius: 74,
    shake: 3.0,
    tip: '霜+雷触发寒电裂骨：5 秒易伤 +30%',
  }),
  'fire+soul': Object.freeze({
    id: 'soul_blaze',
    name: REACTION_NAMES.soul_blaze,
    badge: '🔥魂 业火焚魂!',
    color: '#ff5c48',
    secondary: '#7cf0c2',
    radius: 78,
    shake: 3.2,
    tip: '火+魂触发业火焚魂：业火印爆裂并溅射灼烧',
  }),
});

export const AURA_DURATION = 4.0;
export const REACTION_ICD = 0.9;

function normalizeElement(el) {
  return typeof el === 'string' && VALID_ELEMENTS.includes(el) ? el : null;
}

export function resolveHitElement(sourceHero, explicitElement) {
  const direct = normalizeElement(explicitElement);
  if (direct) return direct;
  const bullet = normalizeElement(sourceHero?.elementBullet);
  if (bullet) return bullet;
  return normalizeElement(HERO_INNATE_ELEMENTS[sourceHero?.id]);
}

function nowOf(engine) {
  return Number.isFinite(engine?.time) ? engine.time : 0;
}

function emitReactionBanner(engine, monster, reaction) {
  const now = nowOf(engine);
  const canShowBigText = !Number.isFinite(engine.reactionTextAt) || now >= engine.reactionTextAt;
  if (canShowBigText) {
    engine.reactionTextAt = now + 0.32;
    engine.spawnEffect('text', monster.x, monster.y - 24, {
      text: reaction.badge,
      color: reaction.color,
      secondary: reaction.secondary,
      badge: true,
      maxLife: 0.95,
    });
    engine.shake = Math.max(engine.shake || 0, reaction.shake);
  }
  engine.spawnEffect('reaction_burst', monster.x, monster.y, {
    reactionId: reaction.id,
    color: reaction.color,
    secondary: reaction.secondary,
    maxR: reaction.radius,
    maxLife: 0.64,
  });
}

export function applyElementReaction(engine, monster, element, sourceHero, hitDamage = 0) {
  const el = normalizeElement(element);
  if (!engine || !monster || !el || monster.hp <= 0) return null;

  const now = nowOf(engine);
  const activeAura = monster.elemAuraUntil > now ? monster.elemAura : null;

  if (!activeAura || activeAura === el) {
    monster.elemAura = el;
    monster.elemAuraUntil = now + AURA_DURATION;
    return null;
  }

  if (monster.reactionReadyAt > now) {
    monster.elemAura = el;
    monster.elemAuraUntil = now + AURA_DURATION;
    return null;
  }

  const pairKey = [activeAura, el].sort().join('+');
  const reaction = ELEMENT_REACTIONS[pairKey];
  if (!reaction) {
    monster.elemAura = el;
    monster.elemAuraUntil = now + AURA_DURATION;
    return null;
  }

  monster.elemAura = null;
  monster.elemAuraUntil = 0;
  monster.reactionReadyAt = now + REACTION_ICD;
  recordReaction(engine.tactical, reaction);

  const baseHit = Math.max(0, Number.isFinite(hitDamage) ? hitDamage : 0);
  const dmgOpts = {
    isReaction: true,
    sourceHero,
    sourceKey: `reaction:${reaction.id}`,
    sourceName: reaction.name,
  };

  if (pairKey === 'fire+frost') {
    const burst = Math.max(58, baseHit * 0.8);
    for (const target of [...engine.monsters]) {
      if (target.hp > 0 && dist(monster, target) <= reaction.radius) {
        target.defShred = Math.max(target.defShred || 0, 0.35);
        target.defShredTimer = Math.max(target.defShredTimer || 0, 4.0);
        engine.damageMonster(target, burst, dmgOpts);
      }
    }
  } else if (pairKey === 'soul+thunder') {
    const chainDmg = Math.max(52, baseHit * 0.7);
    const targets = engine.monsters
      .filter(m => m.hp > 0 && dist(monster, m) <= reaction.radius)
      .sort((a, b) => dist(monster, a) - dist(monster, b))
      .slice(0, 3);
    let prev = monster;
    for (const target of targets) {
      if (!target.cfg?.isBoss) target.stunTimer = Math.max(target.stunTimer || 0, 1.35);
      engine.damageMonster(target, chainDmg, dmgOpts);
      engine.spawnEffect('lightning', prev.x, prev.y, {
        tx: target.x, ty: target.y, color: reaction.color, maxLife: 0.36,
      });
      prev = target;
    }
  } else if (pairKey === 'frost+thunder') {
    const burst = Math.max(48, baseHit * 0.55);
    monster.vulnTimer = Math.max(monster.vulnTimer || 0, 5.0);
    monster.vulnBonus = Math.max(monster.vulnBonus || 0, 0.30);
    engine.damageMonster(monster, burst, dmgOpts);
  } else if (pairKey === 'fire+soul') {
    const burst = Math.max(54, baseHit * 0.72);
    for (const target of [...engine.monsters]) {
      if (target.hp > 0 && dist(monster, target) <= reaction.radius) {
        engine.applyBurn?.(target, sourceHero);
        engine.damageMonster(target, burst, dmgOpts);
      }
    }
  }

  emitReactionBanner(engine, monster, reaction);
  engine.emitAudio?.('cue', pairKey === 'soul+thunder' ? 'thunder' : 'crit');

  if (!engine.emittedIntels?.has('hazard:element_reaction')) {
    engine.emitEncounterIntel?.('hazard', 'element_reaction');
    engine.toast?.(`✨ 阴阳反应「${reaction.name}」触发！${reaction.tip}`);
  }
  return reaction;
}
