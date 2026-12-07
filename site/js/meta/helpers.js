import { HERO_CONFIGS, TOWER_CONFIGS } from '../data/config.js';
import {
  META_CONSTANTS, TALENT_CONFIGS,
  computeHeroStats, computeWallStats, computeTowerStats,
} from '../gameplay/meta/store.js';

export const BUILDINGS = {
  battle: { mark: '令', shortcut: '镇煞', name: '镇煞城门' },
  heroes: { mark: '将', shortcut: '点将', name: '灵将点将台' },
  relics: { mark: '印', shortcut: '镇物', name: '百工镇物阁' },
  summon: { mark: '香', shortcut: '请神', name: '请神古坛', badge: '免费1抽' },
  trials: { mark: '境', shortcut: '秘境', name: '忘川秘境', badge: '可领奖' },
};

export const drawerFor = id => (id === 'trials' ? 'trial' : id);

export const RELIC_SUBTABS = [
  ['wall', '灵脉'],
  ['towers', '机关塔'],
  ['talismans', '镇魂符'],
  ['talents', '阴司秘术'],
];

export const TRIAL_SUBTABS = [
  ['dungeons', '试炼与塔'],
  ['bestiary', '邪祟图鉴'],
];

export const STAR_MILESTONES = [
  [2, '生命/攻击/防御+20%'],
  [3, '初怒+30'],
  [4, '暴伤+25%'],
  [5, '大招+25%'],
];

export const CURRENCY_MARKS = { gold: '金', soulOrb: '魄', breakPill: '丹', jade: '玉', incense: '香' };
export const CHAPTER_FALLBACK = './assets/illustrations/village-banner.webp';

const { currencyNames } = META_CONSTANTS;
const number = new Intl.NumberFormat('zh-CN');

export const text = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[ch]);

export const count = value => number.format(value);
export const compact = value => (value >= 10000 ? `${(value / 10000).toFixed(1).replace(/\.0$/, '')}万` : count(value));
export const percent = value => new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1, style: 'percent' }).format(value);
export const affordable = (wallet, cost) => Boolean(cost) && Object.entries(cost).every(([key, amount]) => wallet[key] >= amount);
export const amounts = values => Object.entries(currencyNames)
  .filter(([key]) => Number.isFinite(values?.[key]) && values[key] > 0)
  .map(([key, name]) => `${name} ${count(values[key])}`)
  .join(' · ');
export const image = (src, className = 'meta-icon') => `<img class="${className}" src="${text(src)}" alt="" loading="lazy">`;
export const heroPortrait = (id, className) => image(`./assets/sprites/hero_${id}.png`, className);

export function button(action, label, { id, disabled = false, primary = false, pressed, extraClass = '' } = {}) {
  const cls = `meta-button${primary ? ' meta-primary' : ''}${extraClass ? ` ${extraClass}` : ''}`;
  return `<button type="button" class="${cls}"
    data-action="${action}"${id !== undefined ? ` data-id="${text(id)}"` : ''}
    ${pressed !== undefined ? ` aria-pressed="${pressed}"` : ''}${disabled ? ' disabled' : ''}>${text(label)}</button>`;
}

export function formatSettlementHtml(reward) {
  const entries = Object.entries(currencyNames).filter(([key]) => Number.isFinite(reward?.[key]) && reward[key] > 0);
  const newBestiary = reward?.newBestiaryCount > 0
    ? `<p class="meta-settlement-note">📖 新收录 ${reward.newBestiaryCount} 只邪祟图鉴（可前往「秘境 → 邪祟图鉴」领灵石）</p>`
    : '';
  return `<section class="meta-settlement">
    <h3>${reward?.firstClear ? '首次镇煞 · 通关奖励' : '镇煞结算'}</h3>
    ${entries.length ? `<dl>${entries.map(([key, label]) => `<div><dt>${label}</dt><dd>+${count(reward[key])}</dd></div>`).join('')}</dl>` : '<p>本场暂无收益</p>'}
    ${newBestiary}
  </section>`;
}

export function chapterRule(chapter, chapters) {
  if (!chapter) return '';
  const rule = chapter.unlockRule;
  const requiredId = rule?.clearChapter ?? (typeof rule === 'string' && /^ch\d+$/.test(rule)
    ? rule : 'ch' + (Number(chapter.id.slice(2)) - 1));
  if (typeof rule === 'string' && /[\u3400-\u9fff]/u.test(rule)) return rule;
  const required = chapters.find(item => item.id === requiredId);
  return required ? `通关「${required.name}」后解锁` : '通关前一章后解锁';
}

export function computeTownStatus(state, store) {
  const heroReady = Object.values(HERO_CONFIGS).some(h => {
    const p = state.heroes[h.id];
    const stats = computeHeroStats(h.id, p);
    return p.unlocked ? Boolean(stats.nextStarCost && p.shards >= stats.nextStarCost) : p.shards >= 30;
  });
  const wall = computeWallStats(state.wallLevel);
  const talentReady = TALENT_CONFIGS.some(t => affordable(state.currencies, store.getTalentCost(t.id)));
  const relicReady = affordable(state.currencies, wall.nextCost)
    || Object.keys(TOWER_CONFIGS).some(id => affordable(state.currencies, computeTowerStats(state.towerLevels[id]).nextCost))
    || talentReady;
  const idle = store.getIdlePreview();
  const battleReady = idle.minutes >= 60;
  const freeSummon = store.hasFreeSummon();
  const summonReady = freeSummon || state.currencies.incense >= 1;
  const bestiary = store.getBestiaryStatus();
  const bestiaryClaimable = bestiary.entries.some(e => e.unlocked && !e.claimed);
  const trialsReady = store.getTombTrialsLeft() > 0
    || store.getTowerMilestones().some(m => m.unlocked && !m.claimed)
    || bestiaryClaimable;
  return {
    idle, freeSummon, bestiaryClaimable,
    badges: { heroes: heroReady, relics: relicReady, battle: battleReady, summon: summonReady, trials: trialsReady },
  };
}
