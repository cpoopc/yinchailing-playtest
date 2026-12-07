import { createEntrustmentStore } from '../gameplay/entrustment/storage.js';
import { getEntrustmentChallenge, isEntrustmentUnlocked } from '../gameplay/entrustment/config.js';
import { renderEntrustmentDetailSheet } from './entrustment-ui.js';
import { HERO_CONFIGS } from '../data/config.js';
import { META_CONSTANTS } from '../gameplay/meta/store.js';
import { sfx } from '../audio/sfx.js';
import {
  BUILDINGS, drawerFor, CURRENCY_MARKS,
  count, compact, amounts,
  formatSettlementHtml, chapterRule, computeTownStatus,
} from './helpers.js';
import { heroModalSheet, patchHeroDetailSheet } from './hero-detail.js';
import { battlePanel, heroesPanel } from './panels-core.js';
import { relicsPanel, summonPanel, summonResultSheet, trialsPanel } from './panels-facility.js';

const { currencyNames, squadLimit } = META_CONSTANTS;

export function createMetaUI({ mountEl, store, chapters, entrustmentStore = createEntrustmentStore(), onStartBattle, onStartEntrustment }) {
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
  let heroSheetOpener = null;
  const newHeroDetailView = () => ({ skill: 'ultimate', starPreview: '1', openDetails: {} });
  let heroDetailView = newHeroDetailView();
  let openEntrustmentId = null;
  let entrustmentStarting = false;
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
    if (activeDrawer === 'battle') body.innerHTML = battlePanel(state, store, chapters, entrustmentStore);
    if (activeDrawer === 'summon') body.innerHTML = summonPanel(state, store);
    if (activeDrawer === 'trial') body.innerHTML = trialsPanel(store, chapters, trialSubTab);

    const challenge = getEntrustmentChallenge(openEntrustmentId);
    if (challenge && isEntrustmentUnlocked(state, challenge)) {
      sheetHost.innerHTML = renderEntrustmentDetailSheet(challenge, entrustmentStore.getChallengeRecord(challenge.challengeId, challenge.contentVersion));
    } else if (openHeroId && HERO_CONFIGS[openHeroId]) {
      const hero = HERO_CONFIGS[openHeroId];
      const progress = state.heroes[openHeroId];
      const mounted = sheetHost.querySelector('.meta-sheet--hero');
      if (mounted?.dataset.heroId === openHeroId) {
        patchHeroDetailSheet(mounted, hero, progress, state, heroDetailView, 'full');
      } else {
        sheetHost.innerHTML = heroModalSheet(hero, progress, state, heroDetailView);
      }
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
    const opener = heroSheetOpener;
    heroSheetOpener = null;
    heroDetailView = newHeroDetailView();
    openHeroId = null;
    openEntrustmentId = null;
    pendingPulls = null;
    refresh();
    const returnControl = heroId
      ? (opener && body.querySelector(opener)) ?? body.querySelector(`.meta-roster-hero[data-id="${heroId}"]`)
      : body.querySelector('[data-action="summon"]:enabled');
    (returnControl ?? drawerClose).focus({ preventScroll: true });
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
      drawerClose.focus({ preventScroll: true });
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
    if (action === 'openEntrustment' || action === 'startEntrustment') {
      const challenge = getEntrustmentChallenge(id);
      if (!challenge || !isEntrustmentUnlocked(store.getState(), challenge) || (action === 'startEntrustment' && !onStartEntrustment)) {
        showToast('本次委托暂不可用');
        return;
      }
      if (action === 'openEntrustment') {
        openEntrustmentId = id;
        refresh();
        sheetHost.querySelector('.meta-sheet-close')?.focus({ preventScroll: true });
      } else if (!entrustmentStarting && !overlay.hidden) {
        entrustmentStarting = true;
        try {
          const started = onStartEntrustment(challenge.challengeId);
          if (started === false) entrustmentStarting = false;
          if (started && typeof started.then === 'function') started.catch(() => { entrustmentStarting = false; showToast('本次委托暂不可用'); });
        } catch {
          entrustmentStarting = false;
          showToast('本次委托暂不可用');
        }
      }
      return;
    }
    if (action === 'openHero') {
      sfx.woodblock(545);
      heroSheetOpener = control.classList.contains('meta-squad-slot') ? `.meta-squad-slot[data-id="${id}"]` : `.meta-roster-hero[data-id="${id}"]`;
      if (openHeroId !== id) heroDetailView = newHeroDetailView();
      openHeroId = id;
      refresh();
      sheetHost.querySelector('.meta-sheet-close')?.focus({ preventScroll: true });
      return;
    }
    if (action === 'selectHeroSkill' || action === 'selectHeroStarPreview') {
      const sheet = sheetHost.querySelector('.meta-sheet--hero');
      if (!sheet || sheet.dataset.heroId !== openHeroId || !sheet.contains(control)) return;
      const skill = action === 'selectHeroSkill';
      if (skill) heroDetailView.skill = id;
      else heroDetailView.starPreview = id;
      const state = store.getState();
      patchHeroDetailSheet(sheet, HERO_CONFIGS[openHeroId], state.heroes[openHeroId], state, heroDetailView, skill ? 'skill' : 'star');
      control.focus({ preventScroll: true });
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
    if (result.pulls) sheetHost.querySelector('.meta-sheet-close')?.focus({ preventScroll: true });
    else if (openHeroId) (sheetHost.querySelector(`button[data-action="${action}"]:enabled`) ?? sheetHost.querySelector('.meta-sheet-close'))?.focus({ preventScroll: true });
    if (control === idleBubble && idleBubble.hidden) map.querySelector('[data-idle-dot]').parentElement.focus();
    showToast(result.reward ? `${actions[action]} · ${amounts(result.reward)}` : actions[action]);
  });

  refresh();
  return {
    show() {
      entrustmentStarting = false;
      overlay.hidden = false;
      activeDrawer = null;
      drawerOpener = null;
      openHeroId = null;
      heroSheetOpener = null;
      heroDetailView = newHeroDetailView();
      openEntrustmentId = null;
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
    openEntrustmentDetail(challengeId) {
      entrustmentStarting = false;
      overlay.hidden = false;
      activeDrawer = 'battle';
      openHeroId = null;
      pendingPulls = null;
      const challenge = getEntrustmentChallenge(challengeId);
      openEntrustmentId = challenge && isEntrustmentUnlocked(store.getState(), challenge) ? challengeId : null;
      refresh();
      if (openEntrustmentId) sheetHost.querySelector('.meta-sheet-close')?.focus();
      else { showToast('本次委托暂不可用'); drawerClose.focus(); }
      if (idleTimer === undefined) idleTimer = setInterval(refreshIdle, 15_000);
    },
    formatSettlementHtml,
  };
}
