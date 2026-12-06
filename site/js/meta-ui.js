import { FACTIONS, HERO_CONFIGS, TALISMAN_CONFIGS, TOWER_CONFIGS } from './config.js';
import { META_CONSTANTS, computeHeroStats, computeWallStats, computeTowerStats } from './meta-store.js';

const TABS = [
  ['heroes', '将', '灵将'],
  ['relics', '印', '镇物'],
  ['battle', '令', '镇煞'],
  ['summon', '香', '请神'],
  ['trials', '境', '秘境'],
];
const CURRENCY_MARKS = { gold: '金', soulOrb: '魄', breakPill: '丹', jade: '玉', incense: '香' };
const { currencyNames, squadLimit, jadePerPull, newbiePity, hardPity, softPity } = META_CONSTANTS;
const chapterFallback = './assets/illustrations/village-banner.webp';
const factionEffects = [
  [2, 'desc2'],
  [3, 'desc3'],
];

const text = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[ch]);
const number = new Intl.NumberFormat('zh-CN');
const count = value => number.format(value);
const percent = value => new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1, style: 'percent' }).format(value);
const affordable = (wallet, cost) => cost && Object.entries(cost).every(([key, amount]) => wallet[key] >= amount);
const amounts = values => Object.entries(currencyNames)
  .filter(([key]) => Number.isFinite(values[key]) && values[key] > 0)
  .map(([key, name]) => `${name} ${count(values[key])}`)
  .join(' · ');
const image = (src, className = 'meta-icon') => `<img class="${className}" src="${text(src)}" alt="" loading="lazy">`;
const heroPortrait = (id, className) => image(`./assets/sprites/hero_${id}.png`, className);

function button(action, label, { id, disabled = false, primary = false, pressed } = {}) {
  return `<button type="button" class="meta-button${primary ? ' meta-primary' : ''}"
    data-action="${action}"${id !== undefined ? ` data-id="${text(id)}"` : ''}
    ${pressed !== undefined ? ` aria-pressed="${pressed}"` : ''}${disabled ? ' disabled' : ''}>${text(label)}</button>`;
}

function heading(title, description, id) {
  return `<header class="meta-heading"><h2 id="${id}">${title}</h2><p>${description}</p></header>`;
}

function formatSettlementHtml(reward) {
  const entries = Object.entries(currencyNames).filter(([key]) => Number.isFinite(reward?.[key]) && reward[key] > 0);
  return `<section class="meta-settlement">
    <h3>${reward?.firstClear ? '首次镇煞 · 通关奖励' : '镇煞结算'}</h3>
    ${entries.length ? `<dl>${entries.map(([key, label]) => `<div><dt>${label}</dt><dd>+${count(reward[key])}</dd></div>`).join('')}</dl>` : '<p>本场暂无收益</p>'}
  </section>`;
}

function heroDetail(hero, progress, state) {
  const { id, faction } = hero;
  const { hpMult, atkMult, defMult, initRage, nextLevelCost, nextStarCost } = computeHeroStats(id, progress);
  const inSquad = state.squadIds.includes(id);
  const captain = state.captainId === id;
  const squadFull = state.squadIds.length >= squadLimit;
  return `<article class="meta-card meta-hero-detail">
    <div class="meta-row">
      ${heroPortrait(id, 'meta-detail-portrait')}
      <div class="meta-grow">
        <p class="meta-rarity meta-rarity-${hero.rarity}">${hero.rarity} · ${FACTIONS[faction].name} · ${hero.row === 'front' ? '前排' : '后排'}</p>
        <h3>${hero.name}</h3>
        <p>${hero.desc}</p>
      </div>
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
          <span class="meta-label">Lv.${progress.level} · ${progress.stars} 星</span>
          <p>${nextLevelCost ? amounts(nextLevelCost) : '已达满级'}</p>
        </div>
        ${button('levelUpHero', nextLevelCost?.breakPill ? '突破' : '升级', { id, disabled: !affordable(state.currencies, nextLevelCost) })}
      </div>
      <div class="meta-control-row">
        <div><span class="meta-label">残魂碎片</span><p>${progress.shards}${nextStarCost ? ` / ${nextStarCost}` : ' · 已达满星'}</p></div>
        ${button('starUpHero', '升星', { id, disabled: !nextStarCost || progress.shards < nextStarCost })}
      </div>
      <div class="meta-actions">
        ${button('setCaptain', captain ? '当前队长' : '设为队长', { id, disabled: captain || (!inSquad && squadFull) })}
        ${button('toggleSquadHero', inSquad ? '移出编队' : '加入编队', { id, disabled: captain || (!inSquad && squadFull) })}
      </div>` : `
      <div class="meta-control-row">
        <div><span class="meta-label">尚未解锁</span><p>残魂碎片 ${progress.shards} / 30</p></div>
        ${button('starUpHero', '解锁', { id, disabled: progress.shards < 30 })}
      </div>`}
  </article>`;
}

function heroesPanel(state, selectedId) {
  const factions = Object.values(FACTIONS).map(faction => {
    const members = state.squadIds.filter(id => HERO_CONFIGS[id].faction === faction.id).length;
    return `<div class="meta-faction">
      ${image(faction.iconImg)}<div>
        <h4>${faction.name} · ${members} 人</h4>
        ${factionEffects.map(([needed, field]) => `<p class="${members >= needed ? 'meta-met' : ''}">${needed} 人 · ${faction[field]}</p>`).join('')}
      </div>
    </div>`;
  }).join('');
  return `${heading('灵将', '养成灵将，编排出战候选。', 'meta-panel-title')}
    <div class="meta-section-title"><h3>灵将图鉴</h3><span>编队 ${state.squadIds.length} / ${squadLimit}</span></div>
    <div class="meta-roster">${Object.values(HERO_CONFIGS).map(hero => {
      const progress = state.heroes[hero.id];
      const inSquad = state.squadIds.includes(hero.id);
      const badge = state.captainId === hero.id ? '队长' : inSquad ? '编队' : '';
      const stats = computeHeroStats(hero.id, progress);
      const ready = progress.unlocked
        ? affordable(state.currencies, stats.nextLevelCost) || (stats.nextStarCost && progress.shards >= stats.nextStarCost)
        : progress.shards >= 30;
      return `<button type="button" class="meta-roster-hero${progress.unlocked ? '' : ' meta-locked'}"
        data-action="viewHero" data-id="${hero.id}" aria-pressed="${hero.id === selectedId}">
        ${heroPortrait(hero.id, 'meta-roster-portrait')}
        ${badge ? `<span class="meta-hero-badge">${badge}</span>` : ''}
        ${ready ? '<span class="meta-ready"><span class="meta-sr-only">可培养</span></span>' : ''}
        <strong>${hero.name}</strong>
        <span class="meta-rarity meta-rarity-${hero.rarity}">${hero.rarity} · ${progress.unlocked ? `Lv.${progress.level}` : '未解锁'}</span>
      </button>`;
    }).join('')}</div>
    ${heroDetail(HERO_CONFIGS[selectedId], state.heroes[selectedId], state)}
    <details class="meta-card meta-factions"><summary>查看阵营羁绊</summary>
      <p>局内按实际在场人数触发羁绊。以下人数来自当前编队。</p>${factions}
    </details>`;
}

function relicsPanel(state, store) {
  const wall = computeWallStats(state.wallLevel);
  return `${heading('镇物', '强化灵脉与镇物塔，装配出战镇魂符。', 'meta-panel-title')}
    <article class="meta-card">
      <div class="meta-section-title"><h3>镇魂灵脉</h3><span>Lv.${state.wallLevel}</span></div>
      <dl class="meta-stats">
        <div><dt>灵脉生命</dt><dd>${count(wall.wallMaxHp)}</dd></div>
        <div><dt>减伤</dt><dd>${percent(wall.wallDmgReduce)}</dd></div>
        <div><dt>初始魂火</dt><dd>${wall.initSoulfire}</dd></div>
      </dl>
      <div class="meta-control-row"><p>${wall.nextCost ? amounts(wall.nextCost) : '已达满级'}</p>
        ${button('upgradeWall', '强化灵脉', { disabled: !affordable(state.currencies, wall.nextCost) })}
      </div>
    </article>
    <h3 class="meta-subheading">镇物科技</h3>
    ${Object.values(TOWER_CONFIGS).map(tower => {
      const level = state.towerLevels[tower.id];
      const { effectMult, costMult, nextCost } = computeTowerStats(level);
      return `<article class="meta-card">
        <div class="meta-row">
          ${image(`./assets/sprites/tower_${tower.id}.png`)}
          <div class="meta-grow"><h4>${tower.name} <span>Lv.${level}</span></h4><p>${tower.desc}</p></div>
        </div>
        <div class="meta-control-row">
          <div><span class="meta-label">效果 ${percent(effectMult)} · 造价 ${percent(costMult)}</span>
            <p>${nextCost ? amounts(nextCost) : '已达满级'}</p></div>
          ${button('upgradeTowerTech', '升级', { id: tower.id, disabled: !affordable(state.currencies, nextCost) })}
        </div>
      </article>`;
    }).join('')}
    <h3 class="meta-subheading">镇魂符</h3>
    ${Object.values(TALISMAN_CONFIGS).map(talisman => {
      const unlocked = state.unlockedTalismans.includes(talisman.id);
      const equipped = state.selectedTalismanId === talisman.id;
      const cost = store.getTalismanCost(talisman.id);
      return `<article class="meta-card">
        <div class="meta-row">
          ${image(talisman.iconImg)}<div class="meta-grow"><h4>${talisman.name}</h4><p>${talisman.desc}</p></div>
        </div>
        <div class="meta-control-row"><p>${unlocked ? (equipped ? '本次出战携带' : '已解锁') : amounts(cost)}</p>
          ${button(unlocked ? 'selectTalisman' : 'unlockTalisman', equipped ? '已装配' : unlocked ? '装配' : '解锁',
            { id: talisman.id, disabled: equipped || (!unlocked && !affordable(state.currencies, cost)) })}
        </div>
      </article>`;
    }).join('')}`;
}

function chapterRule(chapter, chapters) {
  const rule = chapter.unlockRule;
  const requiredId = rule?.clearChapter ?? (typeof rule === 'string' && /^ch\d+$/.test(rule)
    ? rule : 'ch' + (Number(chapter.id.slice(2)) - 1));
  if (typeof rule === 'string' && /[\u3400-\u9fff]/u.test(rule)) return rule;
  const required = chapters.find(item => item.id === requiredId);
  return required ? `通关${required.name}后解锁` : '通关前一章后解锁';
}

function battlePanel(state, store, chapters) {
  const chapter = chapters.find(item => item.id === state.selectedChapterId) ?? chapters.find(item => store.canSelectChapter(item.id));
  const subtitle = chapter?.subtitle?.endsWith(chapter.name) ? '' : chapter?.subtitle;
  const captain = HERO_CONFIGS[state.captainId];
  const talisman = TALISMAN_CONFIGS[state.selectedTalismanId];
  return `<div class="meta-chapter-feature">
    ${chapter ? `<img class="meta-chapter-art" src="${text(chapter.previewBg || chapter.bgImg || chapterFallback)}" alt="">` : ''}
    <div class="meta-chapter-copy">
      <p>${chapter ? `第 ${text(chapter.num)} 章` : '镇煞'}</p>
      <h2 id="meta-panel-title">${chapter ? text(chapter.name) : '暂无章节'}</h2>
      ${subtitle ? `<p>${text(subtitle)}</p>` : ''}
      ${chapter?.desc ? `<p class="meta-chapter-desc">${text(chapter.desc)}</p>` : ''}
    </div>
  </div>
  ${chapter ? `<div class="meta-battle-controls">
    <div class="meta-loadout"><span>队长 <strong>${captain.name}</strong></span><span>镇魂符 <strong>${talisman.short}</strong></span></div>
    ${button('startBattle', '出战', { id: chapter.id, primary: true })}
  </div>` : ''}
  <article class="meta-card">
    <div class="meta-section-title"><h3>聚宝盆</h3><span data-idle-time></span></div>
    <div class="meta-control-row"><p data-idle-preview></p>${button('claimIdleRewards', '领取收益')}</div>
  </article>
  <h3 class="meta-subheading">章节选择</h3>
  <div class="meta-chapters">${chapters.map(item => {
    const unlocked = store.canSelectChapter(item.id);
    const cleared = state.clearedChapters.includes(item.id);
    const best = state.bestWaveByChapter[item.id] ?? 0;
    return `<button type="button" class="meta-chapter-select" data-action="selectChapter" data-id="${text(item.id)}"
      aria-pressed="${item.id === chapter?.id}"${unlocked ? '' : ' aria-disabled="true"'}>
      <span>第 ${text(item.num)} 章 <strong>${text(item.name)}</strong></span>
      <small>${unlocked ? (cleared ? '已通关' : `最佳 ${best} / ${text(item.wavesCount)} 波`) : text(chapterRule(item, chapters))}</small>
    </button>`;
  }).join('')}</div>`;
}

function summonPanel(state, store, pulls) {
  const { gacha, currencies } = state;
  const free = store.hasFreeSummon();
  const target = gacha.hasSsr ? hardPity : newbiePity;
  const progress = gacha.hasSsr ? gacha.pullsSinceSsr : gacha.totalPulls;
  const payment = size => ({ incense: Math.min(size, currencies.incense), jade: Math.max(0, size - currencies.incense) * jadePerPull });
  const ssrs = Object.values(HERO_CONFIGS).filter(hero => hero.rarity === 'SSR');
  return `${heading('请神坛', '请神香优先抵扣，余下每抽消耗 150 灵石。', 'meta-panel-title')}
    <article class="meta-card meta-summon">
      <div class="meta-section-title"><h3>常驻招魂池</h3><span>${gacha.hasSsr ? '绝品保底' : '新手绝品保底'}</span></div>
      <div class="meta-summon-gallery">${ssrs.map(hero => `<div>${heroPortrait(hero.id, 'meta-summon-portrait')}<span>${hero.name}</span></div>`).join('')}</div>
      <label class="meta-pity">${Math.min(progress, target)} / ${target}
        <progress value="${Math.min(progress, target)}" max="${target}"></progress>
      </label>
      <p>累计每十抽及单次十连均保底上品。连续第 ${softPity} 抽起，绝品概率每抽增加 5 个百分点。</p>
      <div class="meta-actions meta-pull-actions">
        <div>${button('summon', free ? '免费单抽' : '请神一次', { id: '1', disabled: !free && !affordable(currencies, payment(1)) })}
          <small>${free ? '每日一次' : amounts(payment(1))}</small></div>
        <div>${button('summon', '请神十次', { id: '10', primary: true, disabled: !affordable(currencies, payment(10)) })}
          <small>${amounts(payment(10))}</small></div>
      </div>
    </article>
    <article class="meta-card">
      <div class="meta-section-title"><h3>心愿单</h3><span>${gacha.wishlistId && gacha.wishlistGuaranteed ? '下次绝品必中心愿' : '绝品命中心愿 50%'}</span></div>
      <div class="meta-actions meta-wishes">
        ${button('setWishlist', '关闭', { id: '', pressed: !gacha.wishlistId })}
        ${ssrs.map(hero => button('setWishlist', hero.name, { id: hero.id, pressed: gacha.wishlistId === hero.id })).join('')}
      </div>
    </article>
    ${pulls.length ? `<article class="meta-card">
      <h3>本次请神</h3><ul class="meta-pulls">${pulls.map(pull => {
        if (!pull.heroId) return `<li><span>养成材料</span><small>${amounts(pull.reward)}</small></li>`;
        return `<li>${heroPortrait(pull.heroId, 'meta-icon')}<span class="meta-rarity meta-rarity-${pull.rarity}">${HERO_CONFIGS[pull.heroId].name}</span>
          <small>${pull.duplicate ? `残魂碎片 +${pull.shards}` : '新灵将'}</small></li>`;
      }).join('')}</ul></article>` : ''}`;
}

function trialsPanel(store, chapters) {
  const remaining = store.getTombTrialsLeft();
  return `${heading('秘境', '搜寻古墓物资，领取镇魂塔战绩奖励。', 'meta-panel-title')}
    <article class="meta-card">
      <div class="meta-section-title"><h3>古墓探险</h3><span>今日剩余 ${remaining} / ${META_CONSTANTS.trialLimit}</span></div>
      <div class="meta-control-row"><p>金币、灵魄、渡魂丹</p>
        ${button('claimTombTrial', '快速领取', { disabled: remaining === 0 })}
      </div>
    </article>
    <h3 class="meta-subheading">无尽镇魂塔</h3>
    ${store.getTowerMilestones().map(entry => {
      const chapter = chapters.find(item => item.id === entry.chapterId);
      if (!chapter) return '';
      const title = `${chapter.name} · ${entry.wave ? `到达第 ${entry.wave} 波` : '通关'}`;
      return `<article class="meta-card meta-control-row">
        <div><h4>${text(title)}</h4><p>${amounts(entry)}</p></div>
        ${button('claimTowerMilestone', entry.claimed ? '已领取' : entry.unlocked ? '领取' : '未达成',
          { id: entry.id, disabled: entry.claimed || !entry.unlocked })}
      </article>`;
    }).join('')}`;
}

export function createMetaUI({ mountEl, store, chapters, onStartBattle }) {
  const doc = mountEl.ownerDocument;
  const overlay = doc.createElement('section');
  overlay.id = 'home-overlay';
  overlay.hidden = true;
  overlay.setAttribute('aria-label', '阴差令主城');
  overlay.innerHTML = `
    <header class="meta-header"><h1>阴差令</h1><dl class="meta-currencies"></dl></header>
    <div class="meta-body" aria-labelledby="meta-panel-title" role="region"></div>
    <p class="meta-status" role="status" aria-live="polite"></p>
    <nav class="meta-nav" aria-label="主城导航">${TABS.map(([id, mark, title]) => `
      <button class="meta-tab" type="button" data-action="tab" data-id="${id}" aria-pressed="false">
        <span class="meta-tab-mark" aria-hidden="true">${mark}</span><span>${title}</span>
      </button>`).join('')}</nav>`;
  mountEl.append(overlay);

  const wallet = overlay.querySelector('.meta-currencies');
  const body = overlay.querySelector('.meta-body');
  const status = overlay.querySelector('.meta-status');
  const tabs = [...overlay.querySelectorAll('.meta-tab')];
  let activeTab = 'battle';
  let selectedHero = store.getState().captainId;
  let lastPulls = [];
  let idleTimer;

  const actions = {
    levelUpHero: '灵将等级已提升',
    starUpHero: '灵将星级已更新',
    setCaptain: '队长已更新',
    toggleSquadHero: '编队已更新',
    upgradeWall: '镇魂灵脉已强化',
    upgradeTowerTech: '镇物科技已升级',
    unlockTalisman: '镇魂符已解锁',
    selectTalisman: '镇魂符已装配',
    selectChapter: '章节已切换',
    claimIdleRewards: '已领取聚宝盆收益',
    claimTombTrial: '已领取古墓探险奖励',
    claimTowerMilestone: '已领取镇魂塔奖励',
    summon: '请神完成',
    setWishlist: '心愿单已更新',
  };

  function refreshIdle() {
    if (activeTab !== 'battle' || overlay.hidden) return;
    const rewards = store.getIdlePreview();
    const hours = Math.floor(rewards.minutes / 60);
    const minutes = rewards.minutes % 60;
    const idleTime = body.querySelector('[data-idle-time]');
    idleTime.toggleAttribute('data-full', rewards.minutes >= 240);
    idleTime.textContent = rewards.minutes >= META_CONSTANTS.idleCapMinutes
      ? '已达 8 小时上限' : `已积累 ${hours ? `${hours} 小时 ` : ''}${minutes} 分钟`;
    body.querySelector('[data-idle-preview]').textContent = amounts(rewards) || '每分钟积累金币与灵魄';
    body.querySelector('[data-action="claimIdleRewards"]').disabled = !rewards.minutes;
  }

  function refresh() {
    const state = store.getState();
    const scrollTop = body.scrollTop;
    const focused = body.contains(doc.activeElement) ? doc.activeElement : null;
    const openFactions = body.querySelector('.meta-factions')?.open;
    wallet.innerHTML = Object.entries(currencyNames).map(([key, name]) => `
      <div><dt><span aria-hidden="true">${CURRENCY_MARKS[key]}</span>${name}</dt>
        <dd title="${count(state.currencies[key])}">${count(state.currencies[key])}</dd></div>`).join('');
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.id === activeTab));
    if (activeTab === 'heroes') body.innerHTML = heroesPanel(state, selectedHero);
    if (activeTab === 'relics') body.innerHTML = relicsPanel(state, store);
    if (activeTab === 'battle') body.innerHTML = battlePanel(state, store, chapters);
    if (activeTab === 'summon') body.innerHTML = summonPanel(state, store, lastPulls);
    if (activeTab === 'trials') body.innerHTML = trialsPanel(store, chapters);
    if (openFactions && activeTab === 'heroes') body.querySelector('.meta-factions').open = true;
    refreshIdle();
    if (focused?.dataset.action) {
      const replacement = [...body.querySelectorAll('[data-action]')].find(control => (
        control.dataset.action === focused.dataset.action && control.dataset.id === focused.dataset.id && !control.disabled
      ));
      (replacement ?? tabs.find(tab => tab.dataset.id === activeTab)).focus({ preventScroll: true });
    }
    body.scrollTop = scrollTop;
  }

  overlay.addEventListener('click', event => {
    const control = event.target.closest('button[data-action]');
    if (!control || !overlay.contains(control) || control.disabled) return;
    const { action, id } = control.dataset;
    if (action === 'tab') {
      if (activeTab === id) return;
      activeTab = id;
      status.textContent = '';
      refresh();
      body.scrollTop = 0;
      return;
    }
    if (action === 'viewHero') {
      selectedHero = id;
      refresh();
      return;
    }
    if (control.getAttribute('aria-disabled') === 'true') {
      status.textContent = chapterRule(chapters.find(chapter => chapter.id === id), chapters);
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
      status.textContent = '本地存档写入失败，请重试';
      return;
    }
    if (!result.ok) {
      status.textContent = result.reason;
      return;
    }
    if (result.pulls) lastPulls = result.pulls;
    refresh();
    if (result.pulls) body.querySelector('.meta-pulls').scrollIntoView({ block: 'nearest' });
    status.textContent = result.reward ? `${actions[action]} · ${amounts(result.reward)}` : actions[action];
  });

  refresh();
  return {
    show() {
      overlay.hidden = false;
      refresh();
      if (idleTimer === undefined) idleTimer = setInterval(refreshIdle, 15_000);
      tabs.find(tab => tab.dataset.id === activeTab).focus({ preventScroll: true });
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
