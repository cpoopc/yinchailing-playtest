import {
  FACTIONS, HERO_CONFIGS, TOWER_CONFIGS, TALISMAN_CONFIGS,
  EXP_THRESHOLDS, TABOO_CARDS, ARTIFACT_CARDS,
} from './config.js';
import { getChapter, getChapterSummaryList } from './chapters.js';
import { createMetaStore } from './meta-store.js';
import { createMetaUI } from './meta-ui.js';
import { BattleEngine, WORLD } from './engine.js';
import { BattleRenderer } from './renderer.js';
import { sfx } from './sfx.js';
import { music } from './music.js';
import { HERO_PROJECTILE_PROFILES } from './combat-mechanics.js';
import {
  MONSTER_GUIDANCE_MAP, PROJECTILE_COUNTER_MATRIX, STATUS_EFFECT_GLOSSARY,
  describeMonsterInstance, getChapterMonsterGuide,
} from './combat-guidance.js';
import { renderArtifactIcon } from './artifacts.js';
import { ELEMENT_BULLETS, getHeroSkillTree, isSkillNodeUnlocked } from './skill-tree.js';

const renderer = new BattleRenderer();

// DOM 引用
const canvas = document.getElementById('battle-canvas');
const ctx = canvas.getContext('2d');
const stageWrap = document.getElementById('stage-wrap');

const gameShell = document.getElementById('game-shell');
const chapterLabel = document.getElementById('chapter-label');
const waveText = document.getElementById('wave-text');
const soulfireText = document.getElementById('soulfire-text');
const levelText = document.getElementById('level-text');
const expText = document.getElementById('exp-text');
const expBarFill = document.getElementById('exp-bar-fill');
const wallBarFill = document.getElementById('wall-bar-fill');
const wallHpText = document.getElementById('wall-hp-text');
const synergyStrip = document.getElementById('synergy-strip');
const artifactStrip = document.getElementById('artifact-strip');
const ultBar = document.getElementById('ult-bar');
const ultSlots = new Map();

const btnPause = document.getElementById('btn-pause');
const btnStats = document.getElementById('btn-stats');
const btnGuide = document.getElementById('btn-guide');
const pauseIcon = btnPause.querySelector('use');
const btnMute = document.getElementById('btn-mute');
const btnSpeed = document.getElementById('btn-speed');
const statsPopover = document.getElementById('stats-popover');
const statsPopBody = document.getElementById('stats-pop-body');
const statsPopClose = document.getElementById('stats-pop-close');
const btnTalisman = document.getElementById('btn-talisman');
const talismanNameEl = document.getElementById('talisman-name');
const talismanCountEl = document.getElementById('talisman-count');
const btnAutoUlt = document.getElementById('btn-auto-ult');

const toastBanner = document.getElementById('toast-banner');
const towerMenu = document.getElementById('tower-menu');
const towerMenuTitle = document.getElementById('tower-menu-title');
const towerMenuBody = document.getElementById('tower-menu-body');
const towerMenuClose = document.getElementById('tower-menu-close');

const guideDrawer = document.getElementById('guide-drawer');
const guideClose = document.getElementById('guide-close');
const guideTabs = [...guideDrawer.querySelectorAll('[role="tab"]')];
const intelBanner = document.getElementById('intel-banner');
const intelCopy = document.getElementById('intel-copy');
const intelDetails = document.getElementById('intel-details');
const monsterCapsule = document.getElementById('monster-capsule');
const monsterName = document.getElementById('monster-name');
const monsterHp = document.getElementById('monster-hp');
const monsterTags = document.getElementById('monster-tags');
const monsterCounter = document.getElementById('monster-counter');
const monsterGuide = document.getElementById('monster-guide');

const startOverlay = document.getElementById('start-overlay');
const captainPicker = document.getElementById('captain-picker');
const talismanPicker = document.getElementById('talisman-picker');
const btnStartGame = document.getElementById('btn-start-game');

const draftOverlay = document.getElementById('draft-overlay');
const draftTitle = document.getElementById('draft-title');
const draftSubtitle = document.getElementById('draft-subtitle');
const draftCards = document.getElementById('draft-cards');
const btnPeek = document.getElementById('btn-peek');
const btnRefresh = document.getElementById('btn-refresh');

const endOverlay = document.getElementById('end-overlay');
const endSeal = document.getElementById('end-seal');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');
const endStats = document.getElementById('end-stats');
const endContrib = document.getElementById('end-contrib');
const endSettlement = document.getElementById('end-settlement');
const btnRestart = document.getElementById('btn-restart');
const btnBackHome = document.getElementById('btn-back-home');

const skillTreeOverlay = document.getElementById('skill-tree-overlay');
const stHeroImg = document.getElementById('st-hero-img');
const stHeroName = document.getElementById('st-hero-name');
const stHeroElem = document.getElementById('st-hero-elem');
const stNodes = document.getElementById('st-nodes');
const stClose = document.getElementById('st-close');
let skillTreeTrigger = null;

function closeSkillTreeModal() {
  skillTreeOverlay.classList.add('hidden');
  syncBattlePause();
  skillTreeTrigger?.focus();
  skillTreeTrigger = null;
}

function openSkillTreeModal(hero, trigger) {
  if (!hero || !isBattleActive()) return;
  skillTreeTrigger = trigger;
  skillTreeOverlay.classList.remove('hidden');
  setBattleSurface(null);
  stHeroImg.src = `./assets/sprites/hero_${hero.id}.png?v=4`;
  const fac = FACTIONS[hero.cfg.faction];
  stHeroName.innerHTML = `${fac?.iconImg ? `<img src="${fac.iconImg}" alt="${fac.name}" style="width:18px;height:18px;vertical-align:-3px;margin-right:5px;border-radius:4px;" />` : ''}${hero.cfg.name} · ${'★'.repeat(hero.tier)} 技能树`;
  const el = hero.elementBullet ? ELEMENT_BULLETS[hero.elementBullet] : null;
  stHeroElem.innerHTML = el
    ? `当前属性弹道：${el.iconImg ? `<img src="${el.iconImg}" alt="${el.name}" style="width:16px;height:16px;vertical-align:-3px;margin-right:4px;border-radius:3px;" />` : `${el.icon} `}${el.name}（${el.desc.slice(0, 16)}…）`
    : '尚未装配属性弹道（可在升级三选一中获取）';
  const tree = getHeroSkillTree(hero.id);
  const t1 = tree.filter(n => n.tier === 1);
  const t2 = tree.filter(n => n.tier === 2);
  const t3 = tree.filter(n => n.tier === 3);
  const renderNode = (node) => {
    const unlocked = hero.skills && hero.skills.has(node.id);
    const canUnlock = !unlocked && isSkillNodeUnlocked(hero, node);
    const cls = unlocked ? 'active' : canUnlock ? 'unlockable' : '';
    const status = unlocked ? '已点亮 ✓' : canUnlock ? '可抽取' : '需前置';
    return `
      <div class="st-node ${cls}">
        <div class="st-node-top" style="align-items:center;gap:6px;">
          <span style="display:inline-flex;align-items:center;gap:6px;">
            ${node.iconImg ? `<img src="${node.iconImg}" alt="${node.name}" style="width:28px;height:28px;border-radius:6px;flex-shrink:0;" />` : ''}
            <span class="st-node-name">${node.name}</span>
          </span>
          <span class="st-node-tier">T${node.tier} · ${status}</span>
        </div>
        <div class="st-node-desc">${node.desc}</div>
      </div>
    `;
  };
  stNodes.innerHTML = `
    <div class="st-tier-row">${t1.map(renderNode).join('')}</div>
    <div class="st-connector">▼ 任一 T1 解锁 T2 ▼</div>
    <div class="st-tier-row single">${t2.map(renderNode).join('')}</div>
    <div class="st-connector">▼ 点亮 T2 解锁 T3 终极奥义 ▼</div>
    <div class="st-tier-row single">${t3.map(renderNode).join('')}</div>
  `;
  stClose.focus();
}

stClose.onclick = closeSkillTreeModal;
skillTreeOverlay.addEventListener('click', (e) => {
  if (e.target === skillTreeOverlay) closeSkillTreeModal();
});

let selectedCaptain = 'U01';
let selectedTalisman = 'S01';
let activeTowerSlotId = null;
let previewTowerType = null;
let inspectedMonsterId = null;
let activeIntel = null;
let battleSurface = null;
let surfaceTimer = null;
let manualPause = false;
let pausedByPanel = false;
let draftInputLocked = false;
let draftLockTimer = null;

// 拖拽状态
let dragState = null; // { heroUid, pointerId, x, y }
let hudDirty = true;

const engine = new BattleEngine({
  onDraft: renderDraftModal,
  onToast: showToast,
  onIntel: handleEncounterIntel,
  onAudioAlert: cue => music.duck(cue === 'fog' ? 1.35 : 0.75),
  onEnd: renderEndModal,
  onHudDirty: () => { hudDirty = true; },
});

// ---------- Canvas 自适应 ----------
let scaleX = 1;
let scaleY = 1;
function resizeCanvas() {
  const rect = stageWrap.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));
  scaleX = rect.width / WORLD.W;
  scaleY = rect.height / WORLD.H;
  ctx.setTransform(dpr * scaleX, 0, 0, dpr * scaleY, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function toWorldPos(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) / (rect.width / WORLD.W),
    y: (clientY - rect.top) / (rect.height / WORLD.H),
  };
}

// ---------- 开局选择器 ----------
function renderStartSetup() {
  const starterCaps = ['U01', 'U02', 'U03', 'U06'];
  captainPicker.innerHTML = '';
  for (const id of starterCaps) {
    const h = HERO_CONFIGS[id];
    const btn = document.createElement('button');
    btn.className = `pick-opt pick-opt-with-img ${selectedCaptain === id ? 'selected' : ''}`;
    btn.innerHTML = `
      <img class="pick-thumb" src="./assets/sprites/hero_${id}.png" alt="${h.name}" />
      <div>
        <div class="pick-opt-title">${h.name} · ${FACTIONS[h.faction].name}</div>
        <div class="pick-opt-sub">${h.row === 'front' ? '前排抗线' : '后排输出'}</div>
      </div>
    `;
    btn.onclick = () => { selectedCaptain = id; renderStartSetup(); };
    captainPicker.appendChild(btn);
  }

  talismanPicker.innerHTML = '';
  for (const cfg of Object.values(TALISMAN_CONFIGS)) {
    const btn = document.createElement('button');
    btn.className = `pick-opt ${selectedTalisman === cfg.id ? 'selected' : ''}`;
    btn.innerHTML = `<div class="pick-opt-title" style="display:flex;align-items:center;gap:6px;">${cfg.iconImg ? `<img src="${cfg.iconImg}" alt="${cfg.name}" style="width:24px;height:24px;border-radius:5px;flex-shrink:0;" />` : ''}<span>${cfg.name}</span></div><div class="pick-opt-sub">${cfg.desc}</div>`;
    btn.onclick = () => { selectedTalisman = cfg.id; renderStartSetup(); };
    talismanPicker.appendChild(btn);
  }
}
renderStartSetup();

let activeChapterId = 'ch1';
let battleSettled = false;

const metaStore = createMetaStore();
const metaUI = createMetaUI({
  mountEl: gameShell,
  store: metaStore,
  chapters: getChapterSummaryList(),
  onStartBattle: (chapterId, modifiers) => {
    launchBattle(chapterId, modifiers);
  },
});

function launchBattle(chapterId, modifiers = metaStore.getBattleModifiers()) {
  sfx.cue('confirm');
  const ch = getChapter(chapterId || modifiers.chapterId || 'ch1');
  activeChapterId = ch.id;
  gameShell.dataset.chapter = ch.id;
  music.setScene(ch.id);
  battleSettled = false;
  metaUI.hide();
  startOverlay.classList.add('hidden');
  endOverlay.classList.add('hidden');
  skillTreeOverlay.classList.add('hidden');
  skillTreeTrigger = null;
  manualPause = false;
  pausedByPanel = false;
  dragState = null;
  setBattleSurface(null);
  if (chapterLabel) chapterLabel.textContent = ch.name;
  engine.reset(modifiers.captainId || selectedCaptain, modifiers.talismanId || selectedTalisman, {
    ...modifiers,
    chapterId: ch.id,
  });
  btnSpeed.textContent = '1x';
  btnSpeed.classList.remove('active');
  btnSpeed.setAttribute('aria-pressed', 'false');
  syncPauseButton();
  syncAutoUltButton();
  engine.startGame();
  syncHud();
}

btnStartGame.onclick = () => {
  const mods = metaStore.getBattleModifiers();
  launchBattle(activeChapterId, { ...mods, captainId: selectedCaptain, talismanId: selectedTalisman });
};

btnRestart.onclick = () => {
  launchBattle(activeChapterId, metaStore.getBattleModifiers());
};

if (btnBackHome) {
  btnBackHome.onclick = () => {
    endOverlay.classList.add('hidden');
    metaUI.refresh();
    metaUI.show();
    music.setScene('city');
  };
}

// 默认进入主城大厅
metaUI.show();
music.setScene('city');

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
// 在交互回调内解锁音频。页面打开时先选择曲目，待用户交互后播放。
document.addEventListener('click', event => {
  if (!muteButtons.some(button => button.contains(event.target))) music.unlock();
}, { capture: true });
document.addEventListener('visibilitychange', () => music.setHidden(document.hidden));
music.setHidden(document.hidden);

// ---------- Pause and battle surfaces ----------
function isBattleActive() {
  return engine.state === 'playing' || engine.state === 'paused';
}

function syncBattlePause() {
  const panelTakesPause = battleSurface === towerMenu || battleSurface === guideDrawer
    || !skillTreeOverlay.classList.contains('hidden');
  engine.uiBusy = panelTakesPause || Boolean(dragState);
  if (!isBattleActive()) {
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
}

function setBattleSurface(next) {
  clearTimeout(surfaceTimer);
  if (battleSurface !== next) {
    battleSurface?.classList.add('hidden');
    if (battleSurface === towerMenu) {
      activeTowerSlotId = null;
      previewTowerType = null;
    }
    if (battleSurface === monsterCapsule) inspectedMonsterId = null;
    if (battleSurface === intelBanner) activeIntel = null;
    battleSurface = next;
    next?.classList.remove('hidden');
    btnGuide.setAttribute('aria-expanded', String(next === guideDrawer));
    btnStats.setAttribute('aria-expanded', String(next === statsPopover));
  }
  syncBattlePause();
}

function hasBattlePanel() {
  return battleSurface === towerMenu || battleSurface === guideDrawer || battleSurface === statsPopover;
}

function syncPauseButton() {
  btnPause.setAttribute('aria-pressed', String(manualPause));
  pauseIcon.setAttribute('href', manualPause ? '#icon-play' : '#icon-pause');
  btnPause.title = manualPause ? '取消手动暂停' : '手动暂停';
}

btnPause.onclick = () => {
  if (!isBattleActive()) return;
  manualPause = !manualPause;
  if (!manualPause && !pausedByPanel) engine.state = 'playing';
  syncBattlePause();
  syncPauseButton();
  if (manualPause) showToast('已暂停');
  else if (battleSurface === toastBanner && toastBanner.textContent === '已暂停') setBattleSurface(null);
};

function renderContribRows(summary, showTitle = false) {
  if (!summary || !summary.rows || summary.rows.length === 0) {
    return '<div class="contrib-meta">暂无伤害数据</div>';
  }
  const title = showTitle ? '<div class="contrib-title">📊 灵将与镇物贡献榜</div>' : '';
  return title + summary.rows.slice(0, 6).map(r => {
    const pct = Math.min(100, Math.max(0, r.sharePct || 0));
    const badges = (r.badges || []).map(b => `<span class="contrib-badge">${b}</span>`).join('');
    const extras = [
      `斩 ${r.kills}`,
      `秒伤 ${Math.round(r.dps || 0)}`,
      r.ultCasts > 0 ? `大招 ${r.ultCasts}` : '',
      r.tanked > 0 ? `承伤 ${Math.round(r.tanked).toLocaleString()}` : '',
    ].filter(Boolean).join(' · ');
    return `
      <div class="contrib-row">
        <div class="contrib-row-top">
          <span class="contrib-name">${r.icon ? `<img src="${r.icon}" alt="" />` : ''}${r.name}${badges}</span>
          <span class="contrib-nums">${Math.round(r.damage).toLocaleString()} (${pct.toFixed(0)}%)</span>
        </div>
        <div class="contrib-bar-track"><div class="contrib-bar-fill" style="width:${pct.toFixed(1)}%"></div></div>
        <div class="contrib-meta">${extras}</div>
      </div>
    `;
  }).join('');
}

btnStats.onclick = () => {
  if (!isBattleActive()) return;
  if (battleSurface === statsPopover) {
    setBattleSurface(null);
    return;
  }
  statsPopBody.innerHTML = renderContribRows(engine.getBattleStats(), false);
  setBattleSurface(statsPopover);
};

statsPopClose.onclick = () => {
  setBattleSurface(null);
  btnStats.focus();
};

btnSpeed.onclick = () => {
  sfx.woodblock(600);
  engine.speed = engine.speed === 1 ? 2 : 1;
  btnSpeed.textContent = `${engine.speed}x`;
  btnSpeed.classList.toggle('active', engine.speed === 2);
  btnSpeed.setAttribute('aria-pressed', String(engine.speed === 2));
};

function syncAutoUltButton() {
  btnAutoUlt.classList.toggle('active', engine.autoUlt);
  btnAutoUlt.setAttribute('aria-pressed', String(engine.autoUlt));
  btnAutoUlt.textContent = `自动开大 · ${engine.autoUlt ? '开' : '关'}`;
}

btnAutoUlt.onclick = () => {
  engine.autoUlt = !engine.autoUlt;
  syncAutoUltButton();
};

btnTalisman.onclick = () => {
  if (engine.castTalisman()) sfx.ultCast();
  syncHud();
};

towerMenuClose.onclick = () => setBattleSurface(null);

const towerRoles = { censer: '群体减速', lantern: '攻速回怒', bell: '震退打断' };
const flameIcon = '<svg class="hud-icon" aria-hidden="true"><use href="#icon-flame"/></svg>';

function towerThumb(type) {
  return `<img class="tower-thumb" src="./assets/sprites/tower_${type}.png" alt="" />`;
}

function towerStats(type, level) {
  const cfg = TOWER_CONFIGS[type];
  const i = level - 1;
  if (type === 'censer') return `冻伤 ${cfg.dmg[i]} · 减速 ${Math.round(cfg.slow[i] * 100)}%`;
  if (type === 'lantern') return `攻速 +${Math.round(cfg.aspdBuff[i] * 100)}% · 回怒 +${cfg.ragePerTick[i]}`;
  return `伤害 ${cfg.dmg[i]} · 击退 ${cfg.knockback[i]}格`;
}

function renderTowerBuild(tower, builtCount) {
  towerMenuTitle.textContent = `敕建战术条 · 机关 ${builtCount}/${engine.maxTowers}`;
  const atLimit = builtCount >= engine.maxTowers;
  const choices = Object.values(TOWER_CONFIGS).map(cfg => {
    const cost = engine.getTowerCost(cfg.id, 0);
    return `
      <button type="button" class="tower-option ${atLimit || engine.soulfire < cost ? 'unavailable' : ''}"
        data-tower="${cfg.id}" aria-pressed="false">
        ${towerThumb(cfg.id)}
        <span class="tower-opt-name">${cfg.name}</span>
        <span class="tower-opt-range" aria-label="射程 ${cfg.range} 格">${cfg.range}格</span>
        <span class="tower-opt-desc">${towerRoles[cfg.id]}</span>
        <span class="tower-opt-cost" aria-label="消耗 ${cost} 魂火">${flameIcon}${cost}</span>
      </button>
    `;
  }).join('');
  towerMenuBody.innerHTML = `
    <div class="tower-options">${choices}</div>
    <button type="button" class="tower-confirm" disabled>${atLimit ? '机关已满 · 可升级已建机关' : '选择机关预览射程'}</button>
  `;

  const confirm = towerMenuBody.querySelector('.tower-confirm');
  const cards = towerMenuBody.querySelectorAll('[data-tower]');
  function buildSelected() {
    if (battleSurface !== towerMenu || activeTowerSlotId !== tower.id || !previewTowerType) return;
    const type = previewTowerType;
    if (engine.getBuiltTowerCount() >= engine.maxTowers || engine.soulfire < engine.getTowerCost(type, 0)) return;
    setBattleSurface(null);
    engine.buildOrUpgradeTower(tower.id, type);
  }
  for (const card of cards) {
    card.onclick = () => {
      const type = card.dataset.tower;
      if (previewTowerType === type) {
        buildSelected();
        return;
      }
      previewTowerType = type;
      for (const choice of cards) {
        choice.setAttribute('aria-pressed', String(choice === card));
      }
      const cost = engine.getTowerCost(type, 0);
      confirm.disabled = atLimit || engine.soulfire < cost;
      const action = atLimit ? '机关已达上限' : confirm.disabled ? '魂火不足' : '确认建造';
      confirm.innerHTML = `${flameIcon}${cost} · ${action}`;
    };
  }
  confirm.onclick = buildSelected;
}

function renderTowerUpgrade(tower) {
  const { type, level } = tower;
  const cfg = TOWER_CONFIGS[type];
  const maxed = level >= cfg.costs.length;
  const cost = maxed ? 0 : engine.getTowerCost(type, level);
  const canUpgrade = engine.soulfire >= cost;
  towerMenuTitle.textContent = `敕建战术条 · 射程 ${cfg.range}格`;
  towerMenuBody.innerHTML = `
    <div class="tower-upgrade-card">
      ${towerThumb(type)}
      <div class="tower-current">
        <strong>${cfg.name} Lv.${level}</strong>
        <span>${towerStats(type, level)}</span>
      </div>
      <div class="tower-upgrade-diff">
        ${maxed ? `<strong class="tower-maxed"><span class="tower-maxed-seal">满阶</span>已圆满</strong>${type === 'bell' ? '<span>震断蓄力</span>' : ''}`
          : `<strong>Lv.${level} → Lv.${level + 1}</strong><span>${towerStats(type, level + 1)}</span>`}
      </div>
      ${maxed ? '' : `<button type="button" id="btn-do-upgrade" class="tower-upgrade-action" ${canUpgrade ? '' : 'disabled'}>
        ${canUpgrade ? '升级' : '魂火不足'}<span>${flameIcon}${cost}</span>
      </button>`}
    </div>
  `;
  const upgrade = towerMenuBody.querySelector('#btn-do-upgrade');
  if (upgrade) {
    upgrade.onclick = () => {
      if (activeTowerSlotId !== tower.id || engine.soulfire < engine.getTowerCost(type, tower.level)) return;
      setBattleSurface(null);
      engine.buildOrUpgradeTower(tower.id);
    };
  }
}

function openTowerMenu(slotId) {
  const tower = engine.towers.find(t => t.id === slotId);
  if (!tower) return;
  activeTowerSlotId = slotId;
  previewTowerType = tower.type;
  if (tower.type) renderTowerUpgrade(tower);
  else renderTowerBuild(tower, engine.getBuiltTowerCount());
  setBattleSurface(towerMenu);
  towerMenuClose.focus({ preventScroll: true });
}

// ---------- 三选一弹窗 ----------
function renderDraftModal(draft) {
  // 强制取消一切进行中的战场拖拽与建塔浮层，杜绝误触
  dragState = null;
  engine.bulletTime = false;
  setBattleSurface(null);

  // 短暂输入锁定（450ms），防止弹窗瞬间手指落下误选牌
  draftInputLocked = true;
  draftOverlay.classList.add('input-locked');
  clearTimeout(draftLockTimer);
  draftLockTimer = setTimeout(() => {
    draftInputLocked = false;
    draftOverlay.classList.remove('input-locked');
  }, 450);

  draftOverlay.classList.remove('hidden');
  if (draft.type === 'start') {
    draftTitle.textContent = '开局请神 · 选择搭档';
    draftSubtitle.textContent = '挑选你的第二名首发灵将，迎战第一波鬼潮';
  } else if (draft.type === 'artifact') {
    draftTitle.textContent = '精英战利 · 稀世法宝';
    draftSubtitle.textContent = '击败千年煞尸，从三件法宝中任选一件';
  } else {
    draftTitle.textContent = `引魂 Lv.${engine.level} · 三选一`;
    draftSubtitle.textContent = '强化阵型、解锁进化，或签订高风险血红禁忌符箓';
  }

  draftCards.innerHTML = '';
  for (const opt of draft.options) {
    const btn = document.createElement('button');
    btn.className = `draft-card rarity-${opt.rarity}`;
    btn.dataset.kind = opt.kind || 'upgrade';
    btn.dataset.rarity = opt.rarity || 'blue';
    if (opt.kind === 'taboo') {
      btn.innerHTML = `
        <div class="card-top"><span class="card-name">🩸 ${opt.name}</span><span class="card-tag">${opt.tag}</span></div>
        <div class="card-desc">
          <span class="card-taboo-pro">▲ 收益：${opt.pro}</span>
          <span class="card-taboo-con">▼ 代价：${opt.con}</span>
        </div>
      `;
    } else {
      const thumbHtml = opt.heroId
        ? `<img class="draft-thumb" src="./assets/sprites/hero_${opt.heroId}.png" alt="" />`
        : opt.kind === 'artifact'
          ? renderArtifactIcon(opt.id)
          : '';
      btn.innerHTML = `
        <div class="draft-card-row">
          ${thumbHtml}
          <div class="draft-card-body">
            <div class="card-top"><span class="card-name">${opt.name}</span><span class="card-tag">${opt.tag}</span></div>
            <div class="card-desc">${opt.desc}</div>
          </div>
        </div>
      `;
    }
    btn.onclick = () => {
      if (draftInputLocked) return;
      sfx.woodblock(opt.kind === 'taboo' ? 280 : 620);
      draftOverlay.classList.add('hidden');
      draftOverlay.classList.remove('peeking');
      engine.selectDraftOption(opt);
      syncHud();
    };
    draftCards.appendChild(btn);
  }

  // 刷新按钮状态
  if (draft.type === 'artifact') {
    btnRefresh.disabled = true;
    btnRefresh.textContent = '法宝不可刷新';
  } else if (engine.freeRefreshes > 0) {
    btnRefresh.disabled = false;
    btnRefresh.textContent = `🔄 刷新 (免费 ${engine.freeRefreshes} 次)`;
  } else {
    btnRefresh.disabled = engine.soulfire < 40;
    btnRefresh.textContent = `🔄 刷新 (🔥40)`;
  }
}

btnRefresh.onclick = () => {
  if (draftInputLocked) return;
  engine.refreshDraft();
};

const startPeek = () => draftOverlay.classList.add('peeking');
const stopPeek = () => draftOverlay.classList.remove('peeking');
btnPeek.addEventListener('pointerdown', startPeek);
window.addEventListener('pointerup', stopPeek);
window.addEventListener('pointercancel', stopPeek);

// ---------- 结算弹窗 ----------
function renderEndModal(res) {
  music.setScene(res.victory ? 'victory' : 'defeat');
  setBattleSurface(null);
  draftOverlay.classList.add('hidden');
  endOverlay.classList.remove('hidden');
  const ch = getChapter(res.chapterId || activeChapterId);
  const totalWaves = res.wavesCount || ch.wavesCount || 10;
  endSeal.textContent = res.victory ? '镇煞成功' : '防线失守';
  endSeal.classList.toggle('is-defeat', !res.victory);
  endOverlay.querySelector('.end-card')?.classList.toggle('is-defeat', !res.victory);
  endTitle.textContent = res.victory ? `${ch.name}平定` : '阴脉枯竭';
  endDesc.textContent = res.victory
    ? `${ch.name}鬼潮已伏诛，镇魂灵脉安然无恙！`
    : `坚守至第 ${res.wave} 波，鬼潮势不可挡……回主城强化后再战！`;
  endStats.innerHTML = `
    <div class="stat-box"><div class="stat-k">到达波次</div><div class="stat-v">第 ${res.wave} / ${totalWaves} 波</div></div>
    <div class="stat-box"><div class="stat-k">斩杀邪祟</div><div class="stat-v">${res.kills} 只</div></div>
    <div class="stat-box"><div class="stat-k">总计伤害</div><div class="stat-v">${res.totalDamage.toLocaleString()}</div></div>
    <div class="stat-box"><div class="stat-k">引魂等级</div><div class="stat-v">Lv.${res.level}</div></div>
  `;
  if (endContrib) {
    endContrib.innerHTML = renderContribRows(res.stats || engine.getBattleStats(), true);
  }
  if (endSettlement) {
    if (!battleSettled) {
      battleSettled = true;
      const reward = metaStore.settleBattle({
        chapterId: ch.id,
        victory: Boolean(res.victory),
        waveReached: res.wave,
        kills: res.kills,
        seenMonsters: res.seenMonsters || [],
      });
      endSettlement.innerHTML = metaUI.formatSettlementHtml({
        ...reward,
        newBestiaryCount: metaStore.getLastNewBestiaryCount(),
      });
      metaUI.refresh();
    }
  }
}

function showToast(msg) {
  if (!isBattleActive() || hasBattlePanel() || battleSurface === intelBanner || battleSurface === monsterCapsule) return;
  toastBanner.textContent = msg;
  setBattleSurface(toastBanner);
  surfaceTimer = setTimeout(() => setBattleSurface(null), 2300);
}

// ---------- 煞录与战场情报 ----------
function guideTag({ label, tone }) {
  return `<span class="guide-tag" data-tone="${tone}">${label}</span>`;
}

function heroNames(ids) {
  return ids.map(id => HERO_CONFIGS[id].name).join('、');
}

function renderMonsterGuide() {
  return getChapterMonsterGuide(engine.chapter.id, engine.seenMonsters).map(entry => {
    const names = [
      heroNames(entry.recommendHeroes),
      entry.recommendTowers.map(id => TOWER_CONFIGS[id].name).join('、'),
    ].filter(Boolean).join(' · ');
    return `
      <article class="guide-entry guide-monster" data-guide-id="${entry.id}">
        <img src="${entry.sprite}" alt="" />
        <div>
          <div class="guide-entry-heading">
            <h3>${entry.name}</h3>
            <span class="guide-role">${entry.tag}</span>
            <span class="guide-seen ${entry.encountered ? 'encountered' : ''}">${entry.encountered ? '已遭遇' : '未登场'}</span>
          </div>
          <div class="guide-tags">${entry.traits.map(guideTag).join('')}</div>
          <p>${entry.counter}</p>
          ${names ? `<strong class="guide-recommend">${names}</strong>` : ''}
        </div>
      </article>
    `;
  }).join('');
}

function guideGroup(title, entries, summary = '') {
  return `<section class="guide-group"><h3>${title}</h3>${summary ? `<p>${summary}</p>` : ''}${entries.join('')}</section>`;
}

function renderCounterGuide() {
  const { bypassGroup, blockedGroup, towerCounters } = PROJECTILE_COUNTER_MATRIX;
  const projectileRow = (row, showTip) => `
    <div class="guide-entry">
      <strong>${row.label}</strong> · ${heroNames(row.heroIds)}
      ${showTip ? `<p>${row.desc}</p>` : ''}
    </div>
  `;
  return guideGroup('破格挡 / 破闪避', bypassGroup.map(row => projectileRow(row, false)), bypassGroup[0].desc)
    + guideGroup('易受阻弹道', blockedGroup.map(row => projectileRow(row, true)))
    + guideGroup('三塔克制速查', towerCounters.map(tower => `
      <div class="guide-entry guide-tower">${towerThumb(tower.id)}
        <div><strong>${tower.name}</strong><p>${tower.counter}</p></div>
      </div>`));
}

function renderStatusGuide() {
  const { enemyTraits, chapterHazards, heroDebuffs } = STATUS_EFFECT_GLOSSARY;
  const statusRow = entry => `
    <article class="guide-entry" data-guide-id="${entry.id}">
      <div class="guide-entry-heading">
        ${guideTag({ label: entry.name, tone: entry.tone })}
        ${entry.id === 'river_fog' && engine.riverFogActive ? guideTag({ label: '生效中', tone: 'jade' }) : ''}
      </div>
      <p>${entry.desc}</p><p>${entry.counter}</p>
    </article>
  `;
  return guideGroup('敌方特性', enemyTraits.map(statusRow))
    + guideGroup('章节环境', chapterHazards.map(statusRow))
    + guideGroup('我方异常', heroDebuffs.map(statusRow));
}

const guideRenderers = { monsters: renderMonsterGuide, counters: renderCounterGuide, status: renderStatusGuide };

function selectGuideTab(tab, targetId) {
  for (const button of guideTabs) {
    const selected = button.dataset.tab === tab;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    document.getElementById(button.getAttribute('aria-controls')).classList.toggle('hidden', !selected);
  }
  const body = document.getElementById(`guide-panel-${tab}`);
  body.innerHTML = guideRenderers[tab]();
  const target = targetId ? body.querySelector(`[data-guide-id="${targetId}"]`) : null;
  target?.classList.add('highlighted');
  body.scrollTop = target ? target.offsetTop - 4 : 0;
}

function openGuideDrawer(tab = 'monsters', targetId) {
  if (!isBattleActive()) return;
  setBattleSurface(guideDrawer);
  selectGuideTab(tab, targetId);
  guideClose.focus({ preventScroll: true });
}

function closeGuideDrawer() {
  setBattleSurface(null);
  btnGuide.focus();
}

btnGuide.onclick = () => {
  if (battleSurface === guideDrawer) closeGuideDrawer();
  else openGuideDrawer();
};
guideClose.onclick = closeGuideDrawer;
for (const [i, button] of guideTabs.entries()) {
  button.onclick = () => selectGuideTab(button.dataset.tab);
  button.onkeydown = e => {
    const next = {
      ArrowRight: (i + 1) % guideTabs.length,
      ArrowLeft: (i + guideTabs.length - 1) % guideTabs.length,
      Home: 0,
      End: guideTabs.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    guideTabs[next].click();
    guideTabs[next].focus();
  };
}

function handleEncounterIntel(intel) {
  if (engine.state !== 'playing') return;
  setBattleSurface(intelBanner);
  if (intel.kind === 'monster' && !['boss', 'ferryman'].includes(intel.id)) sfx.cue('intel');
  activeIntel = intel;
  intelBanner.classList.remove('fading');
  intelBanner.dataset.tone = intel.tone;
  intelBanner.querySelector('img').src = intel.sprite;
  intelCopy.innerHTML = `
    <strong class="battle-tip-heading">${intel.title}</strong>
    <p class="battle-tip-summary">${intel.summary}</p>
  `;
  surfaceTimer = setTimeout(() => {
    intelBanner.classList.add('fading');
    surfaceTimer = setTimeout(() => setBattleSurface(null), 250);
  }, 3250);
}

intelDetails.onclick = () => {
  if (activeIntel) openGuideDrawer(activeIntel.targetTab, activeIntel.targetId);
};
document.getElementById('intel-close').onclick = () => setBattleSurface(null);

function syncMonsterCapsule() {
  if (inspectedMonsterId === null) return;
  const monster = engine.monsters.find(m => m.uid === inspectedMonsterId && m.hp > 0 && !m.dead);
  const detail = describeMonsterInstance(monster);
  if (!detail) {
    setBattleSurface(null);
    return;
  }
  monsterHp.textContent = `${Math.ceil(detail.hp)} / ${Math.ceil(detail.maxHp)}`;
  const tags = detail.tags.map(guideTag).join('');
  if (monsterTags.innerHTML !== tags) monsterTags.innerHTML = tags;
}

function openMonsterCapsule(monster) {
  const entry = MONSTER_GUIDANCE_MAP[monster.type];
  if (!entry) return;
  setBattleSurface(monsterCapsule);
  inspectedMonsterId = monster.uid;
  monsterName.textContent = entry.name;
  monsterCounter.textContent = entry.briefTip;
  monsterGuide.onclick = () => openGuideDrawer('monsters', entry.id);
  syncMonsterCapsule();
  surfaceTimer = setTimeout(() => setBattleSurface(null), 5000);
}

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!skillTreeOverlay.classList.contains('hidden')) closeSkillTreeModal();
  else if (battleSurface === guideDrawer) closeGuideDrawer();
  else if (battleSurface === statsPopover) statsPopClose.click();
  else if (battleSurface) setBattleSurface(null);
});

// ---------- 战场点击与拖拽（子弹时间换位） ----------
canvas.addEventListener('pointerdown', e => {
  if (!isBattleActive() || !e.isPrimary || e.button !== 0 || dragState) return;
  if (hasBattlePanel()) {
    setBattleSurface(null);
    return;
  }
  const pos = toWorldPos(e.clientX, e.clientY);

  if (engine.state === 'playing') {
    for (const h of engine.heroes) {
      if (!h.dead && Math.hypot(pos.x - h.x, pos.y - h.y) <= 28) {
        if (battleSurface === monsterCapsule) setBattleSurface(null);
        dragState = { heroUid: h.uid, pointerId: e.pointerId, x: pos.x, y: pos.y };
        engine.bulletTime = true;
        engine.uiBusy = true;
        canvas.setPointerCapture(e.pointerId);
        return;
      }
    }
  }

  for (const t of engine.towers) {
    if (Math.hypot(pos.x - t.x, pos.y - t.y) <= 26) {
      openTowerMenu(t.id);
      return;
    }
  }

  if (engine.state !== 'playing') return;
  const monster = engine.pickMonsterAt(pos.x, pos.y, 14);
  if (monster) openMonsterCapsule(monster);
  else if (battleSurface === monsterCapsule) setBattleSurface(null);
});

canvas.addEventListener('pointermove', e => {
  if (dragState?.pointerId !== e.pointerId) return;
  const pos = toWorldPos(e.clientX, e.clientY);
  dragState.x = pos.x;
  dragState.y = pos.y;
});

function finishDrag(e) {
  if (dragState?.pointerId !== e.pointerId) return;
  const pos = toWorldPos(e.clientX, e.clientY);
  let nearestSlot = null;
  let minD = 44;
  for (const s of WORLD.HERO_SLOTS) {
    const d = Math.hypot(pos.x - s.x, pos.y - s.y);
    if (d < minD) {
      minD = d;
      nearestSlot = s;
    }
  }
  if (nearestSlot && e.type === 'pointerup' && engine.state === 'playing') {
    engine.swapHeroToSlot(dragState.heroUid, nearestSlot.id);
  }
  dragState = null;
  engine.bulletTime = false;
  syncBattlePause();
}
canvas.addEventListener('pointerup', finishDrag);
canvas.addEventListener('pointercancel', finishDrag);
canvas.addEventListener('lostpointercapture', finishDrag);

// ---------- HUD 同步 ----------
function syncHud() {
  const totalWaves = engine.waves?.length || 10;
  const thresholds = engine.expThresholds || EXP_THRESHOLDS;
  waveText.textContent = `第 ${engine.waveIndex + 1} / ${totalWaves} 波`;
  soulfireText.textContent = engine.soulfire;
  const need = thresholds[Math.min(engine.level - 1, thresholds.length - 1)];
  levelText.textContent = `引魂 Lv.${engine.level}`;
  expText.textContent = `${Math.floor(engine.exp)} / ${need}`;
  expBarFill.style.width = `${Math.min(100, (engine.exp / need) * 100)}%`;

  wallHpText.textContent = `${engine.wallHp} / ${engine.wallMaxHp}`;
  const wallRatio = Math.max(0, engine.wallHp / Math.max(1, engine.wallMaxHp));
  wallBarFill.style.width = `${wallRatio * 100}%`;
  wallBarFill.parentElement?.classList.toggle('danger', wallRatio > 0 && wallRatio <= 0.35);

  syncMonsterCapsule();
  if (battleSurface === statsPopover) {
    statsPopBody.innerHTML = renderContribRows(engine.getBattleStats(), false);
  }
  // 羁绊条
  const syn = engine.getSynergies();
  synergyStrip.innerHTML = '';
  for (const [k, count] of Object.entries(syn)) {
    if (count <= 0) continue;
    const f = FACTIONS[k];
    const span = document.createElement('span');
    span.className = `chip ${count >= 2 ? 'active' : ''}`;
    span.textContent = `${f.name} ${count}`;
    span.title = count >= 3 ? f.desc3 : f.desc2;
    synergyStrip.appendChild(span);
  }

  // 法宝与禁忌标签
  artifactStrip.innerHTML = '';
  for (const aid of engine.artifacts) {
    const a = ARTIFACT_CARDS.find(x => x.id === aid);
    if (!a) continue;
    const span = document.createElement('span');
    span.className = 'chip active';
    span.textContent = `✦${a.name.slice(0, 4)}`;
    span.title = a.desc;
    artifactStrip.appendChild(span);
  }
  for (const tid of engine.taboos) {
    const t = TABOO_CARDS.find(x => x.id === tid);
    if (!t) continue;
    const span = document.createElement('span');
    span.className = 'chip taboo';
    span.textContent = `🩸${t.name}`;
    span.title = `${t.pro} / ${t.con}`;
    artifactStrip.appendChild(span);
  }

  syncUltSlots();

  // 镇魂符按钮
  const tCfg = TALISMAN_CONFIGS[engine.talismanId];
  talismanNameEl.textContent = engine.talismanCd > 0 ? `${Math.ceil(engine.talismanCd)}s` : tCfg.short;
  talismanCountEl.textContent = `×${engine.talismanCount}`;
  btnTalisman.disabled = engine.talismanCount <= 0 || engine.talismanCd > 0 || engine.state !== 'playing';
}

function syncUltSlots() {
  for (const [hero, slot] of ultSlots) {
    if (!engine.heroes.includes(hero)) {
      slot.button.remove();
      ultSlots.delete(hero);
    }
  }
  for (const h of engine.heroes) {
    if (!ultSlots.has(h)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ult-slot';
      button.style.setProperty('--faction-color', FACTIONS[h.cfg.faction].color);
      const projectile = HERO_PROJECTILE_PROFILES[h.id]?.label ?? '';
      button.innerHTML = `
        <span class="ult-rage-bg"></span>
        <img class="ult-avatar" src="./assets/sprites/hero_${h.id}.png?v=4" alt="" />
        <span class="ult-badge-mini">${projectile}</span>
        <span class="ult-tier"></span>
        <span class="ult-seal" aria-hidden="true">敕</span>
      `;
      button.onclick = () => {
        if (engine.state === 'playing' && engine.castHeroUlt(h)) {
          sfx.ultCast();
          syncUltSlots();
        } else {
          openSkillTreeModal(h, button);
        }
      };
      ultBar.appendChild(button);
      ultSlots.set(h, {
        button, projectile,
        rage: button.querySelector('.ult-rage-bg'),
        tier: button.querySelector('.ult-tier'),
      });
    }
    const { button, projectile, rage, tier } = ultSlots.get(h);
    const ready = !h.dead && h.rage >= 100;
    const skillCount = h.skills?.size ?? 0;
    const element = ELEMENT_BULLETS[h.elementBullet]?.name;
    const action = ready && engine.state === 'playing' ? '释放大招' : '查看技能树';
    const label = [h.cfg.name, projectile, element, action].filter(Boolean).join(' · ');
    button.classList.toggle('ready', ready);
    button.classList.toggle('dead', h.dead);
    if (button.title !== label) {
      button.title = label;
      button.setAttribute('aria-label', label);
    }
    rage.style.height = `${Math.min(100, h.rage)}%`;
    const rank = h.dead ? `${Math.ceil(h.reviveTimer)}s` : `${'★'.repeat(h.tier)}${skillCount > 0 ? `·${skillCount}` : ''}`;
    if (tier.textContent !== rank) tier.textContent = rank;
  }
}

// ---------- Canvas 渲染（委托给定制水墨渲染器） ----------
function renderBattle() {
  renderer.render(ctx, engine, dragState, performance.now() / 1000, {
    selectedTower: activeTowerSlotId,
    previewTowerType,
    inspectedMonsterId,
  });
}

// ---------- 主动画帧 ----------
let lastTime = performance.now();
let hudTick = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  engine.update(dt);
  renderBattle();

  hudTick += dt;
  if (hudDirty || hudTick >= 0.15) {
    syncHud();
    hudDirty = false;
    hudTick = 0;
  }
}
requestAnimationFrame(loop);
