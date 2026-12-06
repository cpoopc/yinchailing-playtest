import { FACTIONS, HERO_CONFIGS, TALISMAN_CONFIGS, TOWER_CONFIGS } from './config.js';
import { META_CONSTANTS, computeHeroStats, computeWallStats, computeTowerStats } from './meta-store.js';

const TABS = [
  ['heroes', '将', '灵将'],
  ['relics', '印', '镇物'],
  ['battle', '令', '镇煞'],
  ['summon', '香', '请神'],
  ['trials', '境', '秘境'],
];

const RELIC_SUBTABS = [
  ['wall', '镇魂灵脉'],
  ['towers', '机关塔'],
  ['talismans', '镇魂符'],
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
  return `<section class="meta-settlement">
    <h3>${reward?.firstClear ? '首次镇煞 · 通关奖励' : '镇煞结算'}</h3>
    ${entries.length ? `<dl>${entries.map(([key, label]) => `<div><dt>${label}</dt><dd>+${count(reward[key])}</dd></div>`).join('')}</dl>` : '<p>本场暂无收益</p>'}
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

function computeTabBadges(state, store) {
  const heroReady = Object.values(HERO_CONFIGS).some(h => {
    const p = state.heroes[h.id];
    const stats = computeHeroStats(h.id, p);
    return p.unlocked ? Boolean(stats.nextStarCost && p.shards >= stats.nextStarCost) : p.shards >= 30;
  });
  const wall = computeWallStats(state.wallLevel);
  const relicReady = affordable(state.currencies, wall.nextCost)
    || Object.keys(TOWER_CONFIGS).some(id => affordable(state.currencies, computeTowerStats(state.towerLevels[id]).nextCost));
  const idle = store.getIdlePreview();
  const battleReady = idle.minutes >= 60;
  const summonReady = store.hasFreeSummon() || state.currencies.incense >= 1;
  const trialsReady = store.getTombTrialsLeft() > 0
    || store.getTowerMilestones().some(m => m.unlocked && !m.claimed);
  return { heroes: heroReady, relics: relicReady, battle: battleReady, summon: summonReady, trials: trialsReady };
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

    <div class="meta-chapter-stage">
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
        return `<button type="button" class="meta-roster-hero${p.unlocked ? '' : ' meta-locked'}" data-action="openHero" data-id="${hero.id}">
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
      <article class="meta-sheet" role="dialog" aria-modal="true" aria-label="${hero.name}详情">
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
  } else {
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
  }

  return `<header class="meta-heading-compact"><h2 id="meta-panel-title">镇物强化</h2></header>${subNav}${content}`;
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
      <div class="meta-summon-gallery">${ssrs.map(hero => `<div>${heroPortrait(hero.id, 'meta-summon-portrait')}<span>${hero.name}</span></div>`).join('')}</div>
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

function trialsPanel(store, chapters) {
  const remaining = store.getTombTrialsLeft();
  return `
    <header class="meta-heading-compact"><h2 id="meta-panel-title">秘境试炼</h2></header>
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
      <div class="meta-brand-row"><h1>阴差令</h1><span class="meta-brand-tag">主城</span></div>
      <dl class="meta-currencies"></dl>
    </header>
    <div class="meta-body" aria-labelledby="meta-panel-title" role="region"></div>
    <div class="meta-sheet-host"></div>
    <p class="meta-toast hidden" role="status" aria-live="polite"></p>
    <nav class="meta-nav" aria-label="主城导航">${TABS.map(([id, mark, title]) => `
      <button class="meta-tab" type="button" data-action="tab" data-id="${id}" aria-pressed="false">
        <span class="meta-tab-mark" aria-hidden="true">${mark}</span>
        <span>${title}</span>
        <span class="meta-tab-dot hidden" data-dot="${id}" aria-hidden="true"></span>
      </button>`).join('')}</nav>`;
  mountEl.append(overlay);

  const wallet = overlay.querySelector('.meta-currencies');
  const body = overlay.querySelector('.meta-body');
  const sheetHost = overlay.querySelector('.meta-sheet-host');
  const toastEl = overlay.querySelector('.meta-toast');
  const tabs = [...overlay.querySelectorAll('.meta-tab')];

  let activeTab = 'battle';
  let relicSubTab = 'wall';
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
    unlockTalisman: '镇魂符已解锁',
    selectTalisman: '镇魂符已装配',
    selectChapter: '已切换章节',
    claimIdleRewards: '已领取聚宝盆收益',
    claimTombTrial: '已领取古墓探险奖励',
    claimTowerMilestone: '已领取镇魂塔奖励',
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

  function refreshIdle() {
    if (activeTab !== 'battle' || overlay.hidden) return;
    const rewards = store.getIdlePreview();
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
    claimBtn.disabled = !rewards.minutes;
  }

  function refresh() {
    const state = store.getState();
    const scrollTop = body.scrollTop;

    wallet.innerHTML = Object.entries(currencyNames).map(([key, name]) => `
      <div title="${name}：${count(state.currencies[key])}">
        <dt><span aria-hidden="true">${CURRENCY_MARKS[key]}</span></dt>
        <dd>${compact(state.currencies[key])}</dd>
      </div>`).join('');

    const badges = computeTabBadges(state, store);
    for (const tab of tabs) {
      const id = tab.dataset.id;
      tab.setAttribute('aria-pressed', String(id === activeTab));
      const dot = tab.querySelector(`[data-dot="${id}"]`);
      if (dot) dot.classList.toggle('hidden', !badges[id]);
    }

    if (activeTab === 'heroes') body.innerHTML = heroesPanel(state);
    if (activeTab === 'relics') body.innerHTML = relicsPanel(state, store, relicSubTab);
    if (activeTab === 'battle') body.innerHTML = battlePanel(state, store, chapters);
    if (activeTab === 'summon') body.innerHTML = summonPanel(state, store);
    if (activeTab === 'trials') body.innerHTML = trialsPanel(store, chapters);

    if (openHeroId && HERO_CONFIGS[openHeroId]) {
      sheetHost.innerHTML = heroModalSheet(HERO_CONFIGS[openHeroId], state.heroes[openHeroId], state);
    } else if (pendingPulls && pendingPulls.length > 0) {
      sheetHost.innerHTML = summonResultSheet(pendingPulls);
    } else {
      sheetHost.innerHTML = '';
    }

    refreshIdle();
    body.scrollTop = scrollTop;
  }

  overlay.addEventListener('click', event => {
    const backdrop = event.target.classList.contains('meta-sheet-backdrop') ? event.target : null;
    if (backdrop) {
      openHeroId = null;
      pendingPulls = null;
      refresh();
      return;
    }

    const control = event.target.closest('button[data-action]');
    if (!control || !overlay.contains(control) || control.disabled) return;
    const { action, id } = control.dataset;

    if (action === 'tab') {
      if (activeTab === id) return;
      activeTab = id;
      openHeroId = null;
      pendingPulls = null;
      refresh();
      body.scrollTop = 0;
      return;
    }
    if (action === 'goto') {
      const [tabId, subId] = (id || '').split(':');
      if (tabId) activeTab = tabId;
      if (tabId === 'relics' && subId) relicSubTab = subId;
      openHeroId = null;
      pendingPulls = null;
      refresh();
      body.scrollTop = 0;
      return;
    }
    if (action === 'relicSubTab') {
      if (relicSubTab === id) return;
      relicSubTab = id;
      refresh();
      body.scrollTop = 0;
      return;
    }
    if (action === 'openHero') {
      openHeroId = id;
      refresh();
      return;
    }
    if (action === 'closeSheet') {
      openHeroId = null;
      refresh();
      return;
    }
    if (action === 'closePulls') {
      pendingPulls = null;
      refresh();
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
    if (result.pulls) pendingPulls = result.pulls;
    refresh();
    showToast(result.reward ? `${actions[action]} · ${amounts(result.reward)}` : actions[action]);
  });

  refresh();
  return {
    show() {
      overlay.hidden = false;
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
