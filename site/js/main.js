import { getChapter, getChapterSummaryList } from './data/chapters.js';
import { createGameBackend, createLocalBackend, resolveBackendConfig } from './gameplay/meta/backend.js';
import { createMetaUI } from './meta/meta-ui.js';
import { BattleEngine } from './engine/battle-engine.js';
import { BattleRenderer } from './renderer/battle-renderer.js';
import { sfx } from './audio/sfx.js';
import { music } from './audio/music.js';
import { createGuideUI } from './ui/guide-ui.js';
import { createModalsUI } from './ui/modals-ui.js';
import { createTowerHudUI } from './ui/tower-hud-ui.js';
import { createStageInput } from './ui/stage-input.js';

const renderer = new BattleRenderer({ lazy: true });

const canvas = document.getElementById('battle-canvas');
const ctx = canvas.getContext('2d');
const stageWrap = document.getElementById('stage-wrap');
const gameShell = document.getElementById('game-shell');
const chapterLabel = document.getElementById('chapter-label');

const btnMute = document.getElementById('btn-mute');
const btnGuide = document.getElementById('btn-guide');
const btnStats = document.getElementById('btn-stats');
const btnStartGame = document.getElementById('btn-start-game');
const btnRestart = document.getElementById('btn-restart');
const btnBackHome = document.getElementById('btn-back-home');

const surfaceEls = {
  towerMenu: document.getElementById('tower-menu'),
  guideDrawer: document.getElementById('guide-drawer'),
  statsPopover: document.getElementById('stats-popover'),
  intelBanner: document.getElementById('intel-banner'),
  monsterCapsule: document.getElementById('monster-capsule'),
  toastBanner: document.getElementById('toast-banner'),
};

let activeChapterId = 'ch1';
let battleSurface = null;
let surfaceTimer = null;
let manualPause = false;
let pausedByPanel = false;
let hudDirty = true;

let guideUI;
let modalsUI;
let towerHudUI;
let stageInput;

const engine = new BattleEngine({
  onDraft: draft => modalsUI.renderDraftModal(draft),
  onToast: msg => towerHudUI.showToast(msg),
  onIntel: intel => guideUI.handleEncounterIntel(intel),
  onAudioAlert: cue => music.duck(cue === 'fog' ? 1.35 : 0.75),
  onEnd: res => modalsUI.renderEndModal(res),
  onHudDirty: () => { hudDirty = true; },
});

const backendConfig = resolveBackendConfig();
const localBackend = backendConfig.mode === 'remote' ? createLocalBackend() : undefined;
const gameBackend = createGameBackend({ ...backendConfig, localBackend });
const metaStore = gameBackend.store ?? localBackend.store;
window.__YCL_BACKEND__ = gameBackend;
const metaUI = createMetaUI({
  mountEl: gameShell,
  store: metaStore,
  chapters: getChapterSummaryList(),
  onStartBattle: (chapterId, modifiers) => {
    launchBattle(chapterId, modifiers);
  },
});

// ---------- Pause and battle surfaces ----------
const surface = {
  elements: surfaceEls,
  isBattleActive() {
    return engine.state === 'playing' || engine.state === 'paused';
  },
  getCurrent() {
    return battleSurface;
  },
  hasBattlePanel() {
    return battleSurface === surfaceEls.towerMenu
      || battleSurface === surfaceEls.guideDrawer
      || battleSurface === surfaceEls.statsPopover;
  },
  isManualPaused() {
    return manualPause;
  },
  toggleManualPause() {
    manualPause = !manualPause;
    if (!manualPause && !pausedByPanel) engine.state = 'playing';
    this.syncBattlePause();
    return manualPause;
  },
  syncBattlePause() {
    const panelTakesPause = battleSurface === surfaceEls.towerMenu
      || battleSurface === surfaceEls.guideDrawer
      || Boolean(modalsUI?.isSkillTreeOpen());
    engine.uiBusy = panelTakesPause || Boolean(stageInput?.getDragState());
    if (!this.isBattleActive()) {
      pausedByPanel = false;
      return;
    }
    if (panelTakesPause && engine.state === 'playing') pausedByPanel = true;
    if (panelTakesPause || manualPause) {
      engine.state = 'paused';
    } else if (pausedByPanel) {
      engine.state = 'playing';
      pausedByPanel = false;
    }
    hudDirty = true;
  },
  set(next) {
    clearTimeout(surfaceTimer);
    if (battleSurface !== next) {
      battleSurface?.classList.add('hidden');
      if (battleSurface === surfaceEls.towerMenu) towerHudUI?.clearTowerState();
      if (battleSurface === surfaceEls.monsterCapsule) guideUI?.clearMonsterInspection();
      if (battleSurface === surfaceEls.intelBanner) guideUI?.clearActiveIntel();
      battleSurface = next;
      next?.classList.remove('hidden');
      btnGuide.setAttribute('aria-expanded', String(next === surfaceEls.guideDrawer));
      btnStats.setAttribute('aria-expanded', String(next === surfaceEls.statsPopover));
    }
    this.syncBattlePause();
  },
  setTimer(fn, ms) {
    clearTimeout(surfaceTimer);
    surfaceTimer = setTimeout(fn, ms);
  },
};

guideUI = createGuideUI({ engine, sfx, surface });
modalsUI = createModalsUI({
  engine,
  metaStore,
  metaUI,
  sfx,
  music,
  surface,
  onSyncHud: () => towerHudUI.syncHud(),
  onClearDrag: () => stageInput?.clearDragState(),
  getActiveChapterId: () => activeChapterId,
});
towerHudUI = createTowerHudUI({
  engine,
  sfx,
  surface,
  onOpenSkillTree: (hero, btn) => modalsUI.openSkillTreeModal(hero, btn),
  onSyncMonsterCapsule: () => guideUI.syncMonsterCapsule(),
  onRenderStats: () => modalsUI.renderStatsBody(),
});
stageInput = createStageInput({
  canvas,
  ctx,
  stageWrap,
  engine,
  surface,
  onOpenTowerMenu: slotId => towerHudUI.openTowerMenu(slotId),
  onOpenMonsterCapsule: monster => guideUI.openMonsterCapsule(monster),
});

function launchBattle(chapterId, modifiers = metaStore.getBattleModifiers()) {
  sfx.cue('confirm');
  const ch = getChapter(chapterId || modifiers.chapterId || 'ch1');
  activeChapterId = ch.id;
  renderer.preloadChapter(ch.id);
  gameShell.dataset.chapter = ch.id;
  music.setScene(ch.id);
  metaUI.hide();
  modalsUI.resetForLaunch();
  manualPause = false;
  pausedByPanel = false;
  stageInput.clearDragState();
  surface.set(null);
  if (chapterLabel) chapterLabel.textContent = ch.name;
  engine.reset(
    modifiers.captainId || modalsUI.getSelectedCaptain(),
    modifiers.talismanId || modalsUI.getSelectedTalisman(),
    { ...modifiers, chapterId: ch.id },
  );
  towerHudUI.resetSpeedButton();
  towerHudUI.syncPauseButton();
  towerHudUI.syncAutoUltButton();
  engine.startGame();
  towerHudUI.syncHud();
}

btnStartGame.onclick = () => {
  const mods = metaStore.getBattleModifiers();
  launchBattle(activeChapterId, {
    ...mods,
    captainId: modalsUI.getSelectedCaptain(),
    talismanId: modalsUI.getSelectedTalisman(),
  });
};

btnRestart.onclick = () => {
  launchBattle(activeChapterId, metaStore.getBattleModifiers());
};

if (btnBackHome) {
  btnBackHome.onclick = () => {
    modalsUI.hideEndOverlay();
    metaUI.refresh();
    metaUI.show();
    music.setScene('city');
  };
}

// 默认进入主城大厅
metaUI.show();
music.setScene('city');

// ---------- 音频静音持久化与解锁 ----------
const AUDIO_MUTE_KEY = 'ycl.audio.muted';
const muteButtons = [btnMute, gameShell.querySelector('#btn-home-mute')].filter(Boolean);
function syncSoundButtons() {
  for (const button of muteButtons) {
    button.querySelector('use').setAttribute('href', sfx.muted ? '#icon-muted' : '#icon-sound');
    button.setAttribute('aria-pressed', String(sfx.muted));
    button.title = sfx.muted ? '取消静音' : '静音';
  }
}

try {
  if (localStorage.getItem(AUDIO_MUTE_KEY) === '1') sfx.toggleMute();
} catch { /* 存储受限时沿用本次会话的设置 */ }
syncSoundButtons();
for (const button of muteButtons) {
  button.onclick = () => {
    const muted = sfx.toggleMute();
    music.setMuted(muted);
    syncSoundButtons();
    try { localStorage.setItem(AUDIO_MUTE_KEY, muted ? '1' : '0'); } catch { /* 本次会话仍然生效 */ }
  };
}
document.addEventListener('click', event => {
  if (!muteButtons.some(button => button.contains(event.target))) music.unlock();
}, { capture: true });
document.addEventListener('visibilitychange', () => music.setHidden(document.hidden));
music.setHidden(document.hidden);

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (modalsUI.isSkillTreeOpen()) modalsUI.closeSkillTreeModal();
  else if (battleSurface === surfaceEls.guideDrawer) guideUI.closeGuideDrawer();
  else if (battleSurface === surfaceEls.statsPopover) modalsUI.closeStats();
  else if (battleSurface) surface.set(null);
});

// ---------- Canvas 渲染与主动画帧 ----------
function renderBattle() {
  renderer.render(ctx, engine, stageInput.getDragState(), performance.now() / 1000, {
    selectedTower: towerHudUI.getActiveTowerSlotId(),
    previewTowerType: towerHudUI.getPreviewTowerType(),
    inspectedMonsterId: guideUI.getInspectedMonsterId(),
  });
}

let lastTime = performance.now();
let hudTick = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  // 主城大厅覆盖或尚未开战时跳过后台战场绘制与 HUD 同步，避免提前拉取战斗资产与空耗帧率
  if (engine.state === 'idle' || !document.getElementById('home-overlay')?.hidden) return;

  engine.update(dt);
  renderBattle();

  hudTick += dt;
  if (hudDirty || hudTick >= 0.15) {
    towerHudUI.syncHud();
    hudDirty = false;
    hudTick = 0;
  }
}
requestAnimationFrame(loop);
