import { FACTIONS, HERO_CONFIGS, TOWER_CONFIGS } from '../../data/config.js';
import { ELEMENT_BULLETS, HERO_SKILL_TREES } from '../../data/skill-tree.js';
import { ELEMENT_META, ELEMENT_REACTIONS, HERO_INNATE_ELEMENTS, resolveHitElement } from './reactions.js';

function reactionHint(engine, element, excludedHeroId) {
  if (!ELEMENT_META[element]) return null;
  const partners = (engine.heroes || [])
    .filter(hero => hero.id !== excludedHeroId)
    .map(hero => {
      const baseName = hero.cfg?.name || HERO_CONFIGS[hero.id]?.name || hero.id;
      const equipped = hero.elementBullet ? ELEMENT_BULLETS[hero.elementBullet]?.name?.replace(/弹$/, '') : null;
      return {
        element: resolveHitElement(hero),
        name: equipped ? `${baseName}(已装${equipped})` : baseName,
      };
    });
  for (const tower of engine.towers || []) {
    if (tower.type === 'censer' && tower.level > 0) {
      partners.push({ element: 'frost', name: TOWER_CONFIGS.censer?.name || '寒阴香炉' });
    }
  }
  for (const partner of partners) {
    const reaction = ELEMENT_REACTIONS[[element, partner.element].sort().join('+')];
    if (reaction) return `潜在联动：配${partner.name}可触发「${reaction.name}」（需同敌挂标有效且冷却就绪）`;
  }
  return null;
}

export function getDraftCardContextHint(engine, option) {
  if (!engine || !option) return null;
  const heroes = engine.heroes || [];
  if (option.kind === 'element') {
    if (!heroes.some(hero => hero.id === option.heroId) || !ELEMENT_META[option.elementId]) return null;
    const hint = reactionHint(engine, option.elementId, option.heroId);
    if (hint) return { kind: 'reaction', text: hint };
    const needed = Object.keys(ELEMENT_REACTIONS)
      .map(key => key.split('+'))
      .filter(pair => pair.includes(option.elementId))
      .map(pair => ELEMENT_META[pair.find(el => el !== option.elementId)].label)
      .join('或');
    return { kind: 'reaction', text: `当前缺配对：需另有${needed}挂标单位同击一敌方可触发反应（需挂标有效且冷却就绪）` };
  }
  if (option.kind === 'skill') {
    const hero = heroes.find(item => item.id === option.heroId);
    const tree = HERO_SKILL_TREES[option.heroId] || [];
    const node = tree.find(item => item.id === option.nodeId);
    if (!hero || !node || !hero.skills || hero.skills.has(node.id)) return null;
    const satisfied = (node.requiresAny || []).filter(id => hero.skills.has(id));
    const parts = [];
    if (satisfied.length) parts.push(`已满足前置：${satisfied.map(id => tree.find(item => item.id === id)?.name || id).join('、')}`);
    for (const next of tree.filter(item => item.requiresAny?.includes(node.id) && !hero.skills.has(item.id))) {
      if (next.requiresAny.some(id => hero.skills.has(id))) {
        parts.push(`${next.name}前置已满足，本节点强化同层选择`);
      } else {
        parts.push(`将解锁「${next.name}」`);
      }
    }
    return parts.length ? { kind: 'skill', text: parts.join('；') } : null;
  }
  if (option.kind === 'hero' && !heroes.some(hero => hero.id === option.heroId)) {
    const cfg = HERO_CONFIGS[option.heroId];
    if (!cfg) return null;
    const parts = [];
    const reaction = reactionHint(engine, HERO_INNATE_ELEMENTS[option.heroId], option.heroId);
    if (reaction) parts.push(reaction);
    const count = heroes.filter(hero => hero.cfg?.faction === cfg.faction).length + 1;
    if (count === 2 || count === 3) parts.push(`上阵后达成${FACTIONS[cfg.faction].name} ${count}人羁绊`);
    return parts.length ? { kind: 'hero', text: parts.join('；') } : null;
  }
  return null;
}
