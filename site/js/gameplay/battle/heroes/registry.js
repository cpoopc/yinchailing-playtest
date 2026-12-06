import { frontlineSkills } from './frontline.js';
import { yinsiSkills } from './backrow-yinsi.js';
import { arcaneSkills } from './backrow-arcane.js';

export const HERO_SKILL_REGISTRY = new Map(Object.entries({
  ...frontlineSkills,
  ...yinsiSkills,
  ...arcaneSkills,
}));

export function registerHeroSkill(heroId, handler) {
  HERO_SKILL_REGISTRY.set(heroId, handler);
}

export function getHeroSkillHandler(heroId) {
  return HERO_SKILL_REGISTRY.get(heroId);
}
