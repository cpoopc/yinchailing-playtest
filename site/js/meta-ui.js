import { FACTIONS, HERO_CONFIGS, TALISMAN_CONFIGS, TOWER_CONFIGS } from './config.js';
import { getAllMonsterConfigs } from './chapters.js';
import {
  META_CONSTANTS, TALENT_CONFIGS,
  computeHeroStats, computeWallStats, computeTowerStats,
} from './meta-store.js';
import { sfx } from './sfx.js';

const ALL_MONSTERS = getAllMonsterConfigs();

const BUILDINGS = {
  battle: { mark: '令', shortcut: '镇煞', name: '镇煞城门' },
  heroes: { mark: '将', shortcut: '点将', name: '灵将点将台' },
  relics: { mark: '印', shortcut: '镇物', name: '百工镇物阁' },
  summon: { mark: '香', shortcut: '请神', name: '请神古坛', badge: '免费1抽' },
  trials: { mark: '境', shortcut: '秘境', name: '忘川秘境', badge: '可领奖' },
};
const drawerFor = id => id === 'trials' ? 'trial' : id;

const RELIC_SUBTABS = [
  ['wall', '灵脉'],
  ['towers', '机关塔'],
  ['talismans', '镇魂符'],
  ['talents', '阴司秘术'],
];

const TRIAL_SUBTABS = [
  ['dungeons', '试炼与塔'],
  ['bestiary', '邪祟图鉴'],
];

const STAR_MILESTONES = [
  [2, '固有被动'],
  [3, '初怒+30'],
  [4, '暴伤+25%'],
  [5, '大招+25%'],
];

const CURRENCY_MARKS = { gold: '金', soulOrb: '魄', breakPill: '丹', jade: '玉', incense: '香' };
const { currencyNames, squadLimit, jadePerPull, newbiePity, hardPity, softPity } = META_CONSTANTS;
const chapterFallback = './assets/illustrations/village-banner.webp';

const text = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[ch]);
const number = new Intl.NumberFormat('zh-CN');
const count = value => number.format(value);
const compact = value => (value >= 10000 ? `${(value / 10000).toFixed(1).replace(/\.0$/, '')}万` : count(value));
const percent = value => new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1, style: 'percent' }).format(value);
const affordable = (wallet, cost) => Boolean(cost) && Object.entries(cost).every(([key, amount]) => wallet[key] >= amount);
const amounts = values => Object.entries(currencyNames)
  .filter(([key]) => Number.isFinite(values?.[key]) && values[key] > 0)
  .map(([key, name]) => `${name} ${count(values[key])}`)
  .join(' · ');
const image = (src, className = 'meta-icon') => `<img class="${className}" src="${text(src)}" alt="" loading="lazy">`;
const heroPortrait = (id, className) => image(`./assets/sprites/hero_${id}.png`, className);

function button(action, label, { id, disabled = false, primary = false, pressed, extraClass = '' } = {}) {
  const cls = `meta-button${primary ? ' meta-primary' : ''}${extraClass ? ` ${extraClass}` : ''}`;
  return `<button type="button" class="${cls}"
    data-action="${action}"${id !== undefined ? ` data-id="${text(id)}"` : ''}
    ${pressed !== undefined ? ` aria-pressed="${pressed}"` : ''}${disabled ? ' disabled' : ''}>${text(label)}</button>`;
}

function formatSettlementHtml(reward) {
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

function chapterRule(chapter, chapters) {
  if (!chapter) return '';
  const rule = chapter.unlockRule;
  const requiredId = rule?.clearChapter ?? (typeof rule === 'string' && /^ch\d+$/.test(rule)
    ? rule : 'ch' + (Number(chapter.id.slice(2)) - 1));
  if (typeof rule === 'string' && /[\u3400-\u9fff]/u.test(rule)) return rule;
  const required = chapters.find(item => item.id === requiredId);
  return required ? `通关「${required.name}」后解锁` : '通关前一章后解锁';
}

function computeTownStatus(state, store) {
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

function battlePanel(state, store, chapters) {
  const curIdx = Math.max(0, chapters.findIndex(c => c.id === state.selectedChapterId));
  const chapter = chapters[curIdx] ?? chapters[0];
  const prevChapter = chapters[curIdx - 1] ?? null;
  const nextChapter = chapters[curIdx + 1] ?? null;
  const captain = HERO_CONFIGS[state.captainId];
  const talisman = TALISMAN_CONFIGS[state.selectedTalismanId];
  const cleared = chapter ? state.clearedChapters.includes(chapter.id) : false;
  const bestWave = chapter ? (state.bestWaveByChapter[chapter.id] ?? 0) : 0;

  return `
    <div class="meta-idle-bar">
      <div class="meta-idle-info">
        <span class="meta-idle-title">🏮 聚宝盆</span>
        <span class="meta-idle-time" data-idle-time>计算中…</span>
        <span class="meta-idle-preview" data-idle-preview></span>
      </div>
      ${button('claimIdleRewards', '领取', { extraClass: 'meta-btn-sm' })}
    </div>

    <div class="meta-chapter-stage" data-chapter="${chapter ? text(chapter.id) : ''}">
      ${chapter ? `<img class="meta-chapter-art" src="${text(chapter.previewBg || chapter.bgImg || chapterFallback)}" alt="">` : ''}
      <div class="meta-chapter-top">
        <span class="meta-pill">${chapter ? `第 ${text(chapter.num)} 章 · 共 ${text(chapter.wavesCount)} 波` : '镇煞'}</span>
        <span class="meta-pill meta-pill-jade">${cleared ? '已通关 ✓' : `最佳 ${bestWave}/${chapter?.wavesCount ?? 10} 波`}</span>
      </div>
      <div class="meta-chapter-nav-arrows">
        <button type="button" class="meta-arrow-btn" data-action="selectChapter" data-id="${prevChapter ? text(prevChapter.id) : ''}"
          ${prevChapter ? '' : 'disabled'} aria-label="上一章">‹</button>
        <button type="button" class="meta-arrow-btn" data-action="selectChapter" data-id="${nextChapter ? text(nextChapter.id) : ''}"
          ${!nextChapter ? 'disabled' : (!store.canSelectChapter(nextChapter.id) ? 'aria-disabled="true"' : '')} aria-label="下一章">›</button>
      </div>
      <div class="meta-chapter-copy">
        <h2 id="meta-panel-title">${chapter ? text(chapter.name) : '暂无章节'}</h2>
        ${chapter?.desc ? `<p class="meta-chapter-desc">${text(chapter.desc)}</p>` : ''}
      </div>
    </div>

    <div class="meta-chapter-pills">
      ${chapters.map(item => {
        const unlocked = store.canSelectChapter(item.id);
        const active = item.id === chapter?.id;
        return `<button type="button" class="meta-chapter-pill" data-action="selectChapter" data-id="${text(item.id)}"
          aria-pressed="${active}"${unlocked ? '' : ' aria-disabled="true"'}>
          <span>${unlocked ? '' : '🔒 '}第${text(item.num)}章 ${text(item.name)}</span>
        </button>`;
      }).join('')}
    </div>

    ${chapter?.affixes?.length ? `
      <div class="meta-affix-card">
        <div class="meta-affix-head">
          <div class="meta-affix-tags">
            ${chapter.affixes.map(a => `<span class="meta-affix-tag" title="${text(a.desc)}">✦ ${text(a.name)}</span>`).join('')}
          </div>
          <button type="button" class="meta-link-btn" data-action="goto" data-id="trials:bestiary">邪祟图鉴 ›</button>
        </div>
        <p class="meta-affix-desc">${text(chapter.affixes[0].desc)}</p>
        ${chapter.recommendTip ? `<p class="meta-affix-tip">${text(chapter.recommendTip)}</p>` : ''}
      </div>
    ` : ''}

    <div class="meta-quick-loadout">
      <button type="button" class="meta-loadout-chip" data-action="goto" data-id="heroes">
        ${heroPortrait(captain.id, 'meta-chip-avatar')}
        <div class="meta-chip-text">
          <small>出战编队 (${state.squadIds.length}/${squadLimit})</small>
          <strong>队长 ${captain.name}</strong>
        </div>
        <span class="meta-chip-arrow">调整 ›</span>
      </button>
      <button type="button" class="meta-loadout-chip" data-action="goto" data-id="relics:talismans">
        ${image(talisman.iconImg, 'meta-chip-avatar')}
        <div class="meta-chip-text">
          <small>携带镇魂符</small>
          <strong>${talisman.short}</strong>
        </div>
        <span class="meta-chip-arrow">更换 ›</span>
      </button>
    </div>

    ${chapter ? button('startBattle', '点香起坛 · 开始镇煞', { id: chapter.id, primary: true, extraClass: 'meta-start-cta' }) : ''}
  `;
}

function heroesPanel(state) {
  const factionChips = Object.values(FACTIONS).map(f => {
    const n = state.squadIds.filter(id => HERO_CONFIGS[id].faction === f.id).length;
    if (n === 0) return '';
    return `<span class="meta-syn-pill${n >= 2 ? ' active' : ''}">${f.name} ${n}</span>`;
  }).filter(Boolean).join('');

  return `
    <div class="meta-squad-bar">
      <div class="meta-squad-head">
        <h2 id="meta-panel-title">出战候选池 (${state.squadIds.length}/${squadLimit})</h2>
        <div class="meta-syn-row">${factionChips || '<span class="meta-syn-pill">暂无羁绊</span>'}</div>
      </div>
      <div class="meta-squad-slots">
        ${state.squadIds.map(id => {
          const isCap = state.captainId === id;
          return `<button type="button" class="meta-squad-slot${isCap ? ' captain' : ''}" data-action="openHero" data-id="${id}">
            ${heroPortrait(id, 'meta-slot-img')}
            <span>${isCap ? '队长' : HERO_CONFIGS[id].short}</span>
          </button>`;
        }).join('')}
        ${Array.from({ length: Math.max(0, squadLimit - state.squadIds.length) }, () => '<div class="meta-squad-slot empty">+</div>').join('')}
      </div>
      <p class="meta-squad-tip">点击下方任意灵将查看属性、升级升星或调整编队</p>
    </div>

    <div class="meta-roster">
      ${Object.values(HERO_CONFIGS).map(hero => {
        const p = state.heroes[hero.id];
        const inSquad = state.squadIds.includes(hero.id);
        const badge = state.captainId === hero.id ? '队长' : inSquad ? '编队' : '';
        const stats = computeHeroStats(hero.id, p);
        const canUpgrade = p.unlocked
          ? affordable(state.currencies, stats.nextLevelCost) || Boolean(stats.nextStarCost && p.shards >= stats.nextStarCost)
          : p.shards >= 30;
        return `<button type="button" class="meta-roster-hero meta-hero-${hero.rarity}${p.unlocked ? '' : ' meta-locked'}" data-action="openHero" data-id="${hero.id}">
          ${heroPortrait(hero.id, 'meta-roster-portrait')}
          ${badge ? `<span class="meta-hero-badge${state.captainId === hero.id ? ' captain' : ''}">${badge}</span>` : ''}
          ${canUpgrade ? '<span class="meta-ready" aria-hidden="true"></span>' : ''}
          <strong>${hero.name}</strong>
          <span class="meta-rarity meta-rarity-${hero.rarity}">${hero.rarity} · ${p.unlocked ? `Lv.${p.level} ${p.stars}★` : `碎片 ${p.shards}/30`}</span>
        </button>`;
      }).join('')}
    </div>
  `;
}

function heroModalSheet(hero, progress, state) {
  const { id, faction } = hero;
  const { hpMult, atkMult, defMult, initRage, nextLevelCost, nextStarCost } = computeHeroStats(id, progress);
  const inSquad = state.squadIds.includes(id);
  const captain = state.captainId === id;
  const squadFull = state.squadIds.length >= squadLimit;
  const fac = FACTIONS[faction];

  return `
    <div class="meta-sheet-backdrop" data-action="closeSheet">
      <article class="meta-sheet" data-rarity="${hero.rarity}" role="dialog" aria-modal="true" aria-label="${hero.name}详情">
        <div class="meta-sheet-head">
          ${heroPortrait(id, 'meta-detail-portrait')}
          <div class="meta-grow">
            <p class="meta-rarity meta-rarity-${hero.rarity}">${hero.rarity} · ${fac.name} · ${hero.row === 'front' ? '前排抗线' : '后排输出'}</p>
            <h3>${hero.name} ${progress.unlocked ? `<small>Lv.${progress.level} · ${'★'.repeat(progress.stars)}</small>` : ''}</h3>
            <p class="meta-sheet-desc">${hero.desc}</p>
          </div>
          <button type="button" class="meta-sheet-close" data-action="closeSheet" aria-label="关闭">✕</button>
        </div>

        <div class="meta-faction-note">
          ${image(fac.iconImg, 'meta-fac-mini')}
          <span><b>${fac.name}羁绊</b>：2人 ${fac.desc2}</span>
        </div>

        ${progress.unlocked ? `
          <dl class="meta-stats">
            <div><dt>生命</dt><dd>${count(Math.round(hero.hp * hpMult))}</dd></div>
            <div><dt>攻击</dt><dd>${Math.round(hero.atk * atkMult)}</dd></div>
            <div><dt>防御</dt><dd>${Math.round(hero.def * defMult)}</dd></div>
            <div><dt>初始怒气</dt><dd>${initRage}</dd></div>
          </dl>

          <div class="meta-control-row">
            <div>
              <span class="meta-label">${nextLevelCost?.breakPill ? '境界突破' : '灵将升级'}</span>
              <p>${nextLevelCost ? amounts(nextLevelCost) : '已达满级 (Lv.60)'}</p>
            </div>
            ${button('levelUpHero', nextLevelCost?.breakPill ? '突破' : '升级', { id, primary: true, disabled: !affordable(state.currencies, nextLevelCost) })}
          </div>

          <div class="meta-control-row">
            <div>
              <span class="meta-label">星级觉醒 (${progress.stars}/5★)</span>
              <p>残魂碎片 ${progress.shards}${nextStarCost ? ` / ${nextStarCost}` : ' · 已满星'}</p>
            </div>
            ${button('starUpHero', '升星', { id, disabled: !nextStarCost || progress.shards < nextStarCost })}
          </div>

          <div class="meta-star-track">
            ${STAR_MILESTONES.map(([star, label]) => `
              <span class="meta-star-chip${progress.stars >= star ? ' active' : ''}">${star}★ ${label}</span>
            `).join('')}
          </div>

          <div class="meta-actions meta-sheet-footer">
            ${button('setCaptain', captain ? '已是队长' : '设为队长', { id, extraClass: 'meta-grow', disabled: captain || (!inSquad && squadFull) })}
            ${button('toggleSquadHero', inSquad ? '移出编队' : '加入编队', { id, extraClass: 'meta-grow', disabled: captain || (!inSquad && squadFull) })}
          </div>
        ` : `
          <div class="meta-control-row">
            <div>
              <span class="meta-label">尚未解锁</span>
              <p>残魂碎片 ${progress.shards} / 30（可通过请神坛获取）</p>
            </div>
            ${button('starUpHero', '碎片解锁', { id, primary: true, disabled: progress.shards < 30 })}
          </div>
        `}
      </article>
    </div>
  `;
}

function relicsPanel(state, store, subTab) {
  const wall = computeWallStats(state.wallLevel);
  const subNav = `<div class="meta-subtabs" role="tablist">
    ${RELIC_SUBTABS.map(([id, label]) => `
      <button type="button" class="meta-subtab" data-action="relicSubTab" data-id="${id}" aria-pressed="${subTab === id}">${label}</button>
    `).join('')}
  </div>`;

  let content = '';
  if (subTab === 'wall') {
    content = `
      <article class="meta-card">
        <div class="meta-section-title"><h3>镇魂灵脉（城墙）</h3><span>Lv.${state.wallLevel} / ${META_CONSTANTS.wallMaxLevel}</span></div>
        <p style="margin-bottom:8px;">全局兜底养成：强化灵脉可提升开局魂火、城墙血量与全队减伤。</p>
        <dl class="meta-stats">
          <div><dt>灵脉生命</dt><dd>${count(wall.wallMaxHp)}</dd></div>
          <div><dt>全队减伤</dt><dd>${percent(wall.wallDmgReduce)}</dd></div>
          <div><dt>初始魂火</dt><dd>${wall.initSoulfire}</dd></div>
        </dl>
        <div class="meta-control-row" style="margin-top:10px;">
          <div><span class="meta-label">强化消耗</span><p>${wall.nextCost ? amounts(wall.nextCost) : '已达满级'}</p></div>
          ${button('upgradeWall', '强化灵脉', { primary: true, disabled: !affordable(state.currencies, wall.nextCost) })}
        </div>
      </article>
    `;
  } else if (subTab === 'towers') {
    content = Object.values(TOWER_CONFIGS).map(tower => {
      const level = state.towerLevels[tower.id];
      const { effectMult, costMult, nextCost } = computeTowerStats(level);
      return `<article class="meta-card">
        <div class="meta-row">
          ${image(`./assets/sprites/tower_${tower.id}.png`)}
          <div class="meta-grow"><h4>${tower.name} <span>Lv.${level}</span></h4><p>${tower.desc}</p></div>
        </div>
        <div class="meta-control-row">
          <div>
            <span class="meta-label">效果 ${percent(effectMult)} · 造价 ${percent(costMult)}</span>
            <p>${nextCost ? amounts(nextCost) : '已达满级'}</p>
          </div>
          ${button('upgradeTowerTech', '升级', { id: tower.id, disabled: !affordable(state.currencies, nextCost) })}
        </div>
      </article>`;
    }).join('');
  } else if (subTab === 'talismans') {
    content = Object.values(TALISMAN_CONFIGS).map(talisman => {
      const unlocked = state.unlockedTalismans.includes(talisman.id);
      const equipped = state.selectedTalismanId === talisman.id;
      const cost = store.getTalismanCost(talisman.id);
      return `<article class="meta-card${equipped ? ' meta-card-active' : ''}">
        <div class="meta-row">
          ${image(talisman.iconImg)}
          <div class="meta-grow"><h4>${talisman.name}</h4><p>${talisman.desc}</p></div>
        </div>
        <div class="meta-control-row">
          <p>${unlocked ? (equipped ? '当前出战已装配 ✓' : '已解锁') : amounts(cost)}</p>
          ${button(unlocked ? 'selectTalisman' : 'unlockTalisman', equipped ? '已装配' : unlocked ? '装配出战' : '解锁',
            { id: talisman.id, primary: !equipped && unlocked, disabled: equipped || (!unlocked && !affordable(state.currencies, cost)) })}
        </div>
      </article>`;
    }).join('');
  } else {
    content = TALENT_CONFIGS.map(t => {
      const lv = state.talents?.[t.id] || 0;
      const cost = store.getTalentCost(t.id);
      return `<article class="meta-card">
        <div class="meta-section-title">
          <h4>${t.name} <span>Lv.${lv} / ${t.maxLevel}</span></h4>
          <span class="meta-label">${t.effectText(lv)}</span>
        </div>
        <p>${t.desc}</p>
        <div class="meta-control-row" style="margin-top:6px;">
          <p>${cost ? amounts(cost) : '已修至圆满'}</p>
          ${button('upgradeTalent', lv === 0 ? '习得' : '精进', { id: t.id, primary: affordable(state.currencies, cost), disabled: !affordable(state.currencies, cost) })}
        </div>
      </article>`;
    }).join('');
  }

  return `<header class="meta-heading-compact"><h2 id="meta-panel-title">镇物与秘术</h2></header>${subNav}${content}`;
}

function summonPanel(state, store) {
  const { gacha, currencies } = state;
  const free = store.hasFreeSummon();
  const target = gacha.hasSsr ? hardPity : newbiePity;
  const progress = gacha.hasSsr ? gacha.pullsSinceSsr : gacha.totalPulls;
  const payment = size => ({ incense: Math.min(size, currencies.incense), jade: Math.max(0, size - currencies.incense) * jadePerPull });
  const ssrs = Object.values(HERO_CONFIGS).filter(hero => hero.rarity === 'SSR');

  return `
    <article class="meta-card meta-summon">
      <div class="meta-section-title"><h2 id="meta-panel-title">请神坛 · 招魂池</h2><span>${gacha.hasSsr ? '50抽保底SSR' : '新手20抽必得SSR'}</span></div>
      <div class="meta-summon-gallery">${ssrs.map(hero => `<div class="meta-summon-shrine"><span class="meta-summon-ssr">SSR</span>${heroPortrait(hero.id, 'meta-summon-portrait')}<span class="meta-summon-name">${hero.name}</span></div>`).join('')}</div>
      <label class="meta-pity">保底进度：${Math.min(progress, target)} / ${target}（第 ${softPity} 抽起概率提升）
        <progress value="${Math.min(progress, target)}" max="${target}"></progress>
      </label>
      <div class="meta-actions meta-pull-actions">
        <div>
          ${button('summon', free ? '免费单抽' : '请神一次', { id: '1', disabled: !free && !affordable(currencies, payment(1)) })}
          <small>${free ? '今日免费' : amounts(payment(1))}</small>
        </div>
        <div>
          ${button('summon', '请神十次', { id: '10', primary: true, disabled: !affordable(currencies, payment(10)) })}
          <small>${amounts(payment(10))}</small>
        </div>
      </div>
    </article>

    <article class="meta-card">
      <div class="meta-section-title"><h3>心愿单</h3><span>${gacha.wishlistId && gacha.wishlistGuaranteed ? '下次SSR必中 ✓' : '出SSR时50%命中'}</span></div>
      <div class="meta-actions meta-wishes">
        ${button('setWishlist', '不设心愿', { id: '', pressed: !gacha.wishlistId, extraClass: 'meta-btn-sm' })}
        ${ssrs.map(hero => button('setWishlist', hero.name, { id: hero.id, pressed: gacha.wishlistId === hero.id, extraClass: 'meta-btn-sm' })).join('')}
      </div>
    </article>
  `;
}

function summonResultSheet(pulls) {
  return `
    <div class="meta-sheet-backdrop" data-action="closePulls">
      <article class="meta-sheet" role="dialog" aria-modal="true" aria-label="请神结果">
        <div class="meta-sheet-head">
          <div class="meta-grow"><h3>请神敕令 · 收获一览</h3><p>重复灵将已自动转化为残魂碎片</p></div>
          <button type="button" class="meta-sheet-close" data-action="closePulls" aria-label="关闭">✕</button>
        </div>
        <ul class="meta-pulls">
          ${pulls.map(pull => {
            if (!pull.heroId) return `<li><span class="meta-pull-mat">材</span><span>养成材料</span><small>${amounts(pull.reward)}</small></li>`;
            return `<li class="meta-pull-${pull.rarity}">
              ${heroPortrait(pull.heroId, 'meta-icon')}
              <span class="meta-rarity meta-rarity-${pull.rarity}">${pull.rarity} · ${HERO_CONFIGS[pull.heroId].name}</span>
              <small>${pull.duplicate ? `碎片 +${pull.shards}` : '新解锁 ★'}</small>
            </li>`;
          }).join('')}
        </ul>
        <div class="meta-sheet-footer">
          ${button('closePulls', '收下敕令', { primary: true, extraClass: 'meta-grow' })}
        </div>
      </article>
    </div>
  `;
}

function trialsPanel(store, chapters, subTab) {
  const bestiary = store.getBestiaryStatus();
  const bestiaryClaimable = bestiary.entries.some(e => e.unlocked && !e.claimed);
  const subNav = `<div class="meta-subtabs meta-subtabs-2" role="tablist">
    ${TRIAL_SUBTABS.map(([id, label]) => `
      <button type="button" class="meta-subtab" data-action="trialSubTab" data-id="${id}" aria-pressed="${subTab === id}">
        ${label}${id === 'bestiary' && bestiaryClaimable ? ' · 领奖' : ''}
      </button>
    `).join('')}
  </div>`;

  if (subTab === 'bestiary') {
    const groups = chapters.map(ch => {
      const entries = bestiary.entries.filter(e => e.chapterId === ch.id);
      if (!entries.length) return '';
      return `
        <h3 class="meta-subheading">第 ${ch.num} 章 · ${text(ch.name)}</h3>
        <div class="meta-bestiary-list">
          ${entries.map(entry => {
            const cfg = ALL_MONSTERS[entry.id];
            const tierLabel = entry.tier === 'boss' ? '首领' : entry.tier === 'elite' ? '精英' : '邪祟';
            return `<article class="meta-card meta-bestiary-card${entry.unlocked ? '' : ' meta-locked'}">
              <div class="meta-row">
                <div class="meta-bestiary-thumb-wrap">
                  ${image(entry.sprite, 'meta-bestiary-thumb')}
                  <span class="meta-tier-badge meta-tier-${entry.tier}">${tierLabel}</span>
                </div>
                <div class="meta-grow">
                  <div class="meta-section-title" style="margin-bottom:2px;">
                    <h4>${entry.unlocked ? text(cfg?.name || entry.id) : '？？？'}</h4>
                    <span class="meta-label">${entry.unlocked ? text(entry.tag) : `第 ${ch.num} 章遭遇解锁`}</span>
                  </div>
                  ${entry.unlocked ? `
                    <p class="meta-bestiary-stats">血 ${count(cfg?.hp || 0)} · 攻 ${cfg?.atk || 0} · 防 ${cfg?.def || 0}</p>
                    <p>${text(entry.lore)}</p>
                    <p class="meta-bestiary-counter">💡 克制：${text(entry.counter)}</p>
                  ` : `<p>出战「${text(ch.name)}」并遭遇该邪祟后自动收录图鉴。</p>`}
                </div>
              </div>
              ${entry.unlocked ? `
                <div class="meta-control-row" style="margin-top:6px;">
                  <p>首遇悬赏：灵石 ${entry.rewardJade}</p>
                  ${button('claimBestiaryReward', entry.claimed ? '已领取' : `领 +${entry.rewardJade} 灵石`, {
                    id: entry.id,
                    primary: !entry.claimed,
                    extraClass: 'meta-btn-sm',
                    disabled: entry.claimed,
                  })}
                </div>
              ` : ''}
            </article>`;
          }).join('')}
        </div>
      `;
    }).join('');

    return `
      <header class="meta-heading-compact"><h2 id="meta-panel-title">秘境与图鉴</h2></header>
      ${subNav}
      <div class="meta-bestiary-banner">
        <span>📖 已收录 <strong>${bestiary.unlockedCount} / ${bestiary.totalCount}</strong></span>
        <span class="meta-pill meta-pill-jade">全队克煞伤害 +${bestiary.dmgBonusPct}%</span>
      </div>
      ${groups}
    `;
  }

  const remaining = store.getTombTrialsLeft();
  return `
    <header class="meta-heading-compact"><h2 id="meta-panel-title">秘境与图鉴</h2></header>
    ${subNav}
    <article class="meta-card">
      <div class="meta-section-title"><h3>古墓探险</h3><span>今日剩余 ${remaining} / ${META_CONSTANTS.trialLimit}</span></div>
      <div class="meta-control-row">
        <p>金币 900 · 灵魄 350 · 渡魂丹 5</p>
        ${button('claimTombTrial', remaining > 0 ? '快速扫荡' : '明日再来', { primary: remaining > 0, disabled: remaining === 0 })}
      </div>
    </article>
    <h3 class="meta-subheading">无尽镇魂塔 · 战绩里程碑</h3>
    ${store.getTowerMilestones().map(entry => {
      const chapter = chapters.find(item => item.id === entry.chapterId);
      if (!chapter) return '';
      const title = `${chapter.name} · ${entry.wave ? `到达第 ${entry.wave} 波` : '通关'}`;
      return `<article class="meta-card meta-control-row">
        <div><h4>${text(title)}</h4><p>${amounts(entry)}</p></div>
        ${button('claimTowerMilestone', entry.claimed ? '已领取' : entry.unlocked ? '领取' : '未达成',
          { id: entry.id, primary: entry.unlocked && !entry.claimed, disabled: entry.claimed || !entry.unlocked })}
      </article>`;
    }).join('')}
  `;
}

export function createMetaUI({ mountEl, store, chapters, onStartBattle }) {
  const doc = mountEl.ownerDocument;
  const overlay = doc.createElement('section');
  overlay.id = 'home-overlay';
  overlay.hidden = true;
  overlay.setAttribute('aria-label', '阴差令主城');
  overlay.innerHTML = `
    <header class="meta-header">
      <div class="meta-brand-row">
        <div class="meta-brand-plaque"><span class="meta-brand-seal" aria-hidden="true">敕</span><h1>阴差令</h1></div>
        <span class="meta-power-badge" data-power>⚔ 战力 0</span>
        <button id="btn-home-mute" class="hud-btn" type="button" title="静音" aria-label="静音" aria-pressed="false">
          <svg class="hud-icon" aria-hidden="true"><use href="#icon-sound"/></svg>
        </button>
      </div>
      <dl class="meta-currencies"></dl>
    </header>
    <div class="meta-map" aria-label="阴司主城地图" role="region">
      <img class="meta-map-art" src="./assets/bg-town-hub.jpg" alt="" width="768" height="1376">
      ${Object.entries(BUILDINGS).map(([id, { name, badge }]) => `
        <button class="meta-landmark" type="button" data-action="tab" data-id="${id}" aria-controls="meta-drawer" aria-expanded="false">
          <span class="meta-plaque">
            <span class="meta-plaque-stud" aria-hidden="true"></span>${name}
            ${badge ? `<span class="meta-landmark-badge" data-town-status="${id === 'summon' ? 'freeSummon' : 'bestiaryClaimable'}" hidden>${badge}</span>` : ''}
          </span>
        </button>`).join('')}
      <button class="meta-idle-bubble" type="button" data-action="claimIdleRewards" hidden>
        <span aria-hidden="true">◆</span> 领取挂机香火
      </button>
      <nav class="meta-rail meta-rail-left" aria-label="左侧快捷入口">
        <button type="button" data-action="goto" data-id="trials:bestiary" aria-controls="meta-drawer" aria-expanded="false">
          煞录<span class="meta-rail-dot" data-town-status="bestiaryClaimable" hidden aria-label="可领奖"></span>
        </button>
        <button type="button" data-action="tab" data-id="heroes" aria-controls="meta-drawer" aria-expanded="false">
          编队<small data-squad-size></small>
        </button>
        <button type="button" data-action="claimIdleRewards">
          香火<span class="meta-rail-dot" data-idle-dot hidden aria-label="可领取"></span>
        </button>
      </nav>
      <nav class="meta-rail meta-rail-right" aria-label="右侧快捷入口">
        <button type="button" data-action="tab" data-id="summon" aria-controls="meta-drawer" aria-expanded="false">
          请神<span class="meta-rail-dot" data-town-status="freeSummon" hidden aria-label="免费1抽"></span>
        </button>
        <button type="button" data-action="tab" data-id="trials" aria-controls="meta-drawer" aria-expanded="false">
          秘境<span class="meta-rail-dot" data-town-status="trialReady" hidden aria-label="有可用试炼或奖励"></span>
        </button>
      </nav>
    </div>
    <div class="meta-drawer-scrim" aria-hidden="true"></div>
    <article class="meta-drawer" id="meta-drawer" aria-labelledby="meta-drawer-title" inert>
      <header class="meta-drawer-header">
        <span class="meta-drawer-seal" aria-hidden="true"></span>
        <h2 id="meta-drawer-title"></h2>
        <button class="meta-drawer-close" type="button" data-action="closeDrawer">✕ 返回主城</button>
      </header>
      <div class="meta-body" aria-labelledby="meta-panel-title" role="region"></div>
    </article>
    <div class="meta-sheet-host"></div>
    <p class="meta-toast hidden" role="status" aria-live="polite"></p>
    <footer class="meta-dock">
      <button class="meta-dock-cta" type="button" data-action="startBattle">
        <span>点香起坛 · 镇煞出征</span><small data-cta-chapter></small>
      </button>
      <nav class="meta-nav" aria-label="建筑快捷栏">${Object.entries(BUILDINGS).map(([id, { mark, shortcut }]) => `
        <button class="meta-tab" type="button" data-action="tab" data-id="${id}" aria-controls="meta-drawer" aria-pressed="false">
          <span class="meta-tab-mark" aria-hidden="true">${mark}</span>
          <span>${shortcut}</span>
          <span class="meta-tab-dot hidden" data-dot="${id}" aria-hidden="true"></span>
        </button>`).join('')}</nav>
    </footer>`;
  mountEl.append(overlay);

  const wallet = overlay.querySelector('.meta-currencies');
  const powerBadge = overlay.querySelector('[data-power]');
  const body = overlay.querySelector('.meta-body');
  const sheetHost = overlay.querySelector('.meta-sheet-host');
  const toastEl = overlay.querySelector('.meta-toast');
  const tabs = [...overlay.querySelectorAll('.meta-tab')];
  const map = overlay.querySelector('.meta-map');
  const dock = overlay.querySelector('.meta-dock');
  const header = overlay.querySelector('.meta-header');
  const drawer = overlay.querySelector('.meta-drawer');
  const drawerClose = drawer.querySelector('.meta-drawer-close');
  const drawerTitle = drawer.querySelector('#meta-drawer-title');
  const drawerSeal = drawer.querySelector('.meta-drawer-seal');
  const scrim = overlay.querySelector('.meta-drawer-scrim');
  const idleBubble = map.querySelector('.meta-idle-bubble');
  const idleDot = map.querySelector('[data-idle-dot]');
  const squadSize = map.querySelector('[data-squad-size]');
  const townIndicators = map.querySelectorAll('[data-town-status]');
  const startCta = dock.querySelector('.meta-dock-cta');
  const ctaChapter = startCta.querySelector('[data-cta-chapter]');

  let activeDrawer = null;
  let drawerOpener = null;
  let relicSubTab = 'wall';
  let trialSubTab = 'dungeons';
  let openHeroId = null;
  let pendingPulls = null;
  let idleTimer;
  let toastTimer;

  const actions = {
    levelUpHero: '灵将等级已提升',
    starUpHero: '灵将星级已更新',
    setCaptain: '已设为出战队长',
    toggleSquadHero: '出战编队已更新',
    upgradeWall: '镇魂灵脉已强化',
    upgradeTowerTech: '镇物科技已升级',
    upgradeTalent: '阴司秘术已精进',
    unlockTalisman: '镇魂符已解锁',
    selectTalisman: '镇魂符已装配',
    selectChapter: '已切换章节',
    claimIdleRewards: '已领取聚宝盆收益',
    claimTombTrial: '已领取古墓探险奖励',
    claimTowerMilestone: '已领取镇魂塔奖励',
    claimBestiaryReward: '已领取邪祟图鉴悬赏',
    summon: '请神完成',
    setWishlist: '心愿单已更新',
  };

  function showToast(msg) {
    if (!msg) return;
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2200);
  }

  function refreshIdle(rewards = store.getIdlePreview()) {
    if (overlay.hidden) return;
    const canClaim = rewards.minutes > 0;
    idleBubble.hidden = !canClaim;
    idleDot.hidden = !canClaim;
    tabs[0].querySelector('[data-dot]').classList.toggle('hidden', rewards.minutes < 60);
    if (activeDrawer !== 'battle') return;
    const hours = Math.floor(rewards.minutes / 60);
    const minutes = rewards.minutes % 60;
    const idleTime = body.querySelector('[data-idle-time]');
    const idlePreview = body.querySelector('[data-idle-preview]');
    const claimBtn = body.querySelector('[data-action="claimIdleRewards"]');
    if (!idleTime || !idlePreview || !claimBtn) return;
    idleTime.toggleAttribute('data-full', rewards.minutes >= 240);
    idleTime.textContent = rewards.minutes >= META_CONSTANTS.idleCapMinutes
      ? '已满 8h' : (rewards.minutes === 0 ? '刚刚领取' : `${hours ? `${hours}h ` : ''}${minutes}m`);
    idlePreview.textContent = amounts(rewards) || '持续积累金币与灵魄';
    claimBtn.disabled = !canClaim;
  }

  function refresh() {
    const state = store.getState();
    const scrollTop = body.scrollTop;

    wallet.innerHTML = Object.entries(currencyNames).map(([key, name]) => `
      <div class="meta-currency-item meta-currency-${key}" title="${name}：${count(state.currencies[key])}">
        <dt><span aria-hidden="true">${CURRENCY_MARKS[key]}</span></dt>
        <dd>${compact(state.currencies[key])}</dd>
      </div>`).join('');

    const { idle, freeSummon, bestiaryClaimable, badges } = computeTownStatus(state, store);
    for (const tab of tabs) {
      const id = tab.dataset.id;
      tab.setAttribute('aria-pressed', String(drawerFor(id) === activeDrawer));
      const dot = tab.querySelector(`[data-dot="${id}"]`);
      if (dot) dot.classList.toggle('hidden', !badges[id]);
    }

    if (powerBadge) powerBadge.textContent = `⚔ 战力 ${count(store.getPowerScore())}`;
    squadSize.textContent = `${state.squadIds.length}/${squadLimit}`;
    const townStatus = { freeSummon, bestiaryClaimable, trialReady: badges.trials };
    for (const indicator of townIndicators) indicator.hidden = !townStatus[indicator.dataset.townStatus];
    const chapter = chapters.find(ch => ch.id === state.selectedChapterId) ?? chapters[0];
    startCta.disabled = !chapter;
    startCta.dataset.id = chapter?.id ?? '';
    ctaChapter.textContent = chapter?.name ?? '暂无章节';

    overlay.toggleAttribute('data-drawer-open', activeDrawer !== null);
    map.inert = activeDrawer !== null;
    if (activeDrawer) {
      const building = BUILDINGS[activeDrawer === 'trial' ? 'trials' : activeDrawer];
      drawerTitle.textContent = building.name;
      drawerSeal.textContent = building.mark;
    }
    for (const opener of map.querySelectorAll('[aria-controls="meta-drawer"]')) {
      const [id, subTab] = opener.dataset.id.split(':');
      opener.setAttribute('aria-expanded', String(drawerFor(id) === activeDrawer && (!subTab || subTab === trialSubTab)));
    }
    if (activeDrawer === 'heroes') body.innerHTML = heroesPanel(state);
    if (activeDrawer === 'relics') body.innerHTML = relicsPanel(state, store, relicSubTab);
    if (activeDrawer === 'battle') body.innerHTML = battlePanel(state, store, chapters);
    if (activeDrawer === 'summon') body.innerHTML = summonPanel(state, store);
    if (activeDrawer === 'trial') body.innerHTML = trialsPanel(store, chapters, trialSubTab);

    if (openHeroId && HERO_CONFIGS[openHeroId]) {
      sheetHost.innerHTML = heroModalSheet(HERO_CONFIGS[openHeroId], state.heroes[openHeroId], state);
    } else if (pendingPulls && pendingPulls.length > 0) {
      sheetHost.innerHTML = summonResultSheet(pendingPulls);
    } else {
      sheetHost.innerHTML = '';
    }

    const sheetOpen = sheetHost.childElementCount > 0;
    drawer.inert = !activeDrawer || sheetOpen;
    dock.inert = sheetOpen;
    header.inert = sheetOpen;
    refreshIdle(idle);
    body.scrollTop = scrollTop;
  }

  function closeDrawer() {
    activeDrawer = null;
    refresh();
    drawerOpener?.focus();
    drawerOpener = null;
  }

  function closeSheet() {
    const heroId = openHeroId;
    openHeroId = null;
    pendingPulls = null;
    refresh();
    const returnControl = heroId
      ? body.querySelector(`.meta-roster-hero[data-id="${heroId}"]`)
      : body.querySelector('[data-action="summon"]:enabled');
    (returnControl ?? drawerClose).focus();
  }

  overlay.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !activeDrawer) return;
    event.preventDefault();
    if (sheetHost.childElementCount) closeSheet();
    else closeDrawer();
  });

  overlay.addEventListener('click', event => {
    if (event.target.classList.contains('meta-sheet-backdrop')) {
      closeSheet();
      return;
    }
    if (event.target === scrim) {
      closeDrawer();
      return;
    }

    const control = event.target.closest('button[data-action]');
    if (!control || !overlay.contains(control) || control.disabled) return;
    const { action, id } = control.dataset;

    if (action === 'closeDrawer') {
      closeDrawer();
      return;
    }
    if (action === 'tab' || action === 'goto') {
      const [buildingId, subId] = id.split(':');
      const targetDrawer = drawerFor(buildingId);
      if (action === 'tab') {
        sfx.woodblock(515);
        if (activeDrawer === targetDrawer) {
          drawerOpener = control;
          closeDrawer();
          return;
        }
      }
      if (!drawer.contains(control)) drawerOpener = control;
      activeDrawer = targetDrawer;
      if (subId && activeDrawer === 'relics') relicSubTab = subId;
      if (subId && activeDrawer === 'trial') trialSubTab = subId;
      refresh();
      body.scrollTop = 0;
      drawerClose.focus();
      return;
    }
    if (action === 'relicSubTab') {
      if (relicSubTab === id) return;
      relicSubTab = id;
      refresh();
      body.scrollTop = 0;
      return;
    }
    if (action === 'trialSubTab') {
      if (trialSubTab === id) return;
      trialSubTab = id;
      refresh();
      body.scrollTop = 0;
      return;
    }
    if (action === 'openHero') {
      sfx.woodblock(545);
      openHeroId = id;
      refresh();
      sheetHost.querySelector('.meta-sheet-close')?.focus();
      return;
    }
    if (action === 'closeSheet' || action === 'closePulls') {
      closeSheet();
      return;
    }
    if (control.getAttribute('aria-disabled') === 'true') {
      showToast(chapterRule(chapters.find(chapter => chapter.id === id), chapters));
      return;
    }
    if (action === 'startBattle') {
      const modifiers = store.getBattleModifiers();
      onStartBattle(id, { ...modifiers, chapterId: id });
      return;
    }
    if (!Object.hasOwn(actions, action)) return;

    let result;
    try {
      if (action === 'summon') result = store.summon(Number(id));
      else if (action === 'setWishlist') result = store.setWishlist(id || null);
      else result = id === undefined ? store[action]() : store[action](id);
    } catch {
      showToast('本地存档写入失败，请重试');
      return;
    }
    if (!result.ok) {
      showToast(result.reason);
      return;
    }
    if (result.pulls) {
      pendingPulls = result.pulls;
      sfx.cue('summon');
    } else {
      sfx.cue('confirm');
    }
    refresh();
    if (result.pulls) sheetHost.querySelector('.meta-sheet-close')?.focus();
    if (control === idleBubble && idleBubble.hidden) map.querySelector('[data-idle-dot]').parentElement.focus();
    showToast(result.reward ? `${actions[action]} · ${amounts(result.reward)}` : actions[action]);
  });

  refresh();
  return {
    show() {
      overlay.hidden = false;
      activeDrawer = null;
      drawerOpener = null;
      openHeroId = null;
      pendingPulls = null;
      refresh();
      if (idleTimer === undefined) idleTimer = setInterval(refreshIdle, 15_000);
    },
    hide() {
      overlay.hidden = true;
      clearInterval(idleTimer);
      idleTimer = undefined;
    },
    refresh,
    formatSettlementHtml,
  };
}
