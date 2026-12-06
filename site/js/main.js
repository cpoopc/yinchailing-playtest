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

const btnPause = document.getElementById('btn-pause');
const btnMute = document.getElementById('btn-mute');
const btnSpeed = document.getElementById('btn-speed');
const btnTalisman = document.getElementById('btn-talisman');
const talismanNameEl = document.getElementById('talisman-name');
const talismanCountEl = document.getElementById('talisman-count');
const btnAutoUlt = document.getElementById('btn-auto-ult');

const toastBanner = document.getElementById('toast-banner');
const towerMenu = document.getElementById('tower-menu');
const towerMenuTitle = document.getElementById('tower-menu-title');
const towerMenuBody = document.getElementById('tower-menu-body');
const towerMenuClose = document.getElementById('tower-menu-close');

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
const endSettlement = document.getElementById('end-settlement');
const btnRestart = document.getElementById('btn-restart');
const btnBackHome = document.getElementById('btn-back-home');

const skillTreeOverlay = document.getElementById('skill-tree-overlay');
const stHeroImg = document.getElementById('st-hero-img');
const stHeroName = document.getElementById('st-hero-name');
const stHeroElem = document.getElementById('st-hero-elem');
const stNodes = document.getElementById('st-nodes');
const stClose = document.getElementById('st-close');
let pausedBySkillTree = false;

function closeSkillTreeModal() {
  skillTreeOverlay.classList.add('hidden');
  engine.uiBusy = activeTowerSlotId !== null || Boolean(dragState);
  if (pausedBySkillTree) {
    pausedBySkillTree = false;
    if (engine.state === 'paused') engine.state = 'playing';
  }
}

function openSkillTreeModal(hero) {
  if (!hero) return;
  closeTowerMenu();
  if (engine.state === 'playing') {
    engine.state = 'paused';
    pausedBySkillTree = true;
  }
  engine.uiBusy = true;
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
  skillTreeOverlay.classList.remove('hidden');
}

stClose.onclick = closeSkillTreeModal;
skillTreeOverlay.addEventListener('click', (e) => {
  if (e.target === skillTreeOverlay) closeSkillTreeModal();
});

let selectedCaptain = 'U01';
let selectedTalisman = 'S01';
let activeTowerSlotId = null;
let previewTowerType = 'censer';
let toastTimer = null;
let draftInputLocked = false;
let draftLockTimer = null;

// 拖拽状态
let dragState = null; // { heroUid, x, y }
let hudDirty = true;

const engine = new BattleEngine({
  onDraft: renderDraftModal,
  onToast: showToast,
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
  sfx.bell(660);
  const ch = getChapter(chapterId || modifiers.chapterId || 'ch1');
  activeChapterId = ch.id;
  battleSettled = false;
  metaUI.hide();
  startOverlay.classList.add('hidden');
  endOverlay.classList.add('hidden');
  if (chapterLabel) chapterLabel.textContent = ch.name;
  engine.reset(modifiers.captainId || selectedCaptain, modifiers.talismanId || selectedTalisman, {
    ...modifiers,
    chapterId: ch.id,
  });
  btnSpeed.textContent = '1x';
  btnPause.textContent = '⏸';
  btnAutoUlt.classList.add('active');
  btnAutoUlt.textContent = '自动开大: 开';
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
  };
}

// 默认进入主城大厅
metaUI.show();

// ---------- HUD 与按钮事件 ----------
btnPause.onclick = () => {
  if (engine.state === 'playing') {
    engine.state = 'paused';
    btnPause.textContent = '▶';
    showToast('已暂停');
  } else if (engine.state === 'paused') {
    engine.state = 'playing';
    btnPause.textContent = '⏸';
  }
};

btnMute.onclick = () => {
  const muted = sfx.toggleMute();
  btnMute.textContent = muted ? '🔇' : '🔊';
};

btnSpeed.onclick = () => {
  sfx.woodblock(600);
  engine.speed = engine.speed === 1 ? 2 : 1;
  btnSpeed.textContent = `${engine.speed}x`;
};

btnAutoUlt.onclick = () => {
  engine.autoUlt = !engine.autoUlt;
  btnAutoUlt.classList.toggle('active', engine.autoUlt);
  btnAutoUlt.textContent = `自动开大: ${engine.autoUlt ? '开' : '关'}`;
};

btnTalisman.onclick = () => {
  if (engine.castTalisman()) sfx.ultCast();
  syncHud();
};

towerMenuClose.onclick = closeTowerMenu;

let pausedByTowerMenu = false;

function formatTowerStats(type, lv) {
  const c = TOWER_CONFIGS[type];
  const i = lv - 1;
  if (type === 'thunder') return `伤害 ${c.dmg[i]} ｜ 弹射 ${c.chains[i]} 目标 ｜ 射程 ${c.range}格`;
  if (type === 'censer') return `冻伤 ${c.dmg[i]}/次 ｜ 减速 ${Math.round(c.slow[i] * 100)}% ｜ 射程 ${c.range}格`;
  if (type === 'lantern') return `全队攻速 +${Math.round(c.aspdBuff[i] * 100)}% ｜ 回怒 +${c.ragePerTick[i]}/4s`;
  if (type === 'bell') return `伤害 ${c.dmg[i]} ｜ 击退 ${c.knockback[i]}格 ｜ 射程 ${c.range}格`;
  return c.desc;
}

function formatTowerUpgradeDiff(type, curLv) {
  const c = TOWER_CONFIGS[type];
  const a = curLv - 1;
  const b = curLv;
  if (type === 'thunder') return `伤害 ${c.dmg[a]} → <b>${c.dmg[b]}</b> ｜ 弹射 ${c.chains[a]} → <b>${c.chains[b]} 目标</b>`;
  if (type === 'censer') return `冻伤 ${c.dmg[a]} → <b>${c.dmg[b]}</b> ｜ 减速 ${Math.round(c.slow[a] * 100)}% → <b>${Math.round(c.slow[b] * 100)}%</b>`;
  if (type === 'lantern') return `攻速 +${Math.round(c.aspdBuff[a] * 100)}% → <b>+${Math.round(c.aspdBuff[b] * 100)}%</b> ｜ 回怒 +${c.ragePerTick[a]} → <b>+${c.ragePerTick[b]}</b>`;
  if (type === 'bell') return `伤害 ${c.dmg[a]} → <b>${c.dmg[b]}</b> ｜ 击退 ${c.knockback[a]} → <b>${c.knockback[b]}格</b>`;
  return '';
}

function closeTowerMenu() {
  activeTowerSlotId = null;
  engine.uiBusy = Boolean(dragState);
  towerMenu.classList.add('hidden');
  if (pausedByTowerMenu) {
    pausedByTowerMenu = false;
    if (engine.state === 'paused') engine.state = 'playing';
  }
}

function openTowerMenu(slotId) {
  const tower = engine.towers.find(t => t.id === slotId);
  if (!tower) return;
  if (!tower.type && engine.getBuiltTowerCount() >= engine.maxTowers) {
    showToast(`镇物机关已达上限（${engine.maxTowers}/${engine.maxTowers}），可点击已建机关升级`);
    return;
  }
  if (engine.state === 'playing') {
    engine.state = 'paused';
    pausedByTowerMenu = true;
  }
  activeTowerSlotId = slotId;
  previewTowerType = tower.type || 'censer';
  engine.uiBusy = true;
  const dockTop = tower.y > WORLD.H * 0.55;
  towerMenu.classList.toggle('dock-top', dockTop);
  const range = tower.type
    ? TOWER_CONFIGS[tower.type].range
    : Math.max(...Object.values(TOWER_CONFIGS).map(cfg => cfg.range));
  // 留出最大预览射程，切换悬停选项时抽屉保持原位。
  const clearance = (dockTop ? tower.y : WORLD.H - tower.y) - range * WORLD.GRID;
  towerMenu.style.setProperty('--drawer-clearance', `calc(${clearance / WORLD.H * 100}% - 8px)`);
  towerMenuBody.innerHTML = '';

  if (!tower.type) {
    towerMenuTitle.textContent = `建造镇物机关 (${engine.getBuiltTowerCount()}/${engine.maxTowers} · 魂火 ${engine.soulfire})`;
    for (const cfg of Object.values(TOWER_CONFIGS)) {
      const buildCost = engine.getTowerCost(cfg.id, 0);
      const btn = document.createElement('button');
      btn.className = `tower-option ${previewTowerType === cfg.id ? 'previewing' : ''}`;
      btn.disabled = engine.soulfire < buildCost;
      btn.innerHTML = `
        <div class="tower-opt-head">
          <img class="tower-thumb" src="./assets/sprites/tower_${cfg.id}.png" alt="" />
          <span class="tower-opt-name">${cfg.name}</span>
          <span class="tower-opt-range" aria-label="射程 ${cfg.range} 格">${cfg.range}格</span>
          <span class="tower-opt-cost">🔥${buildCost}</span>
        </div>
        <div class="tower-opt-desc">${cfg.desc}</div>
      `;
      const setPreview = () => {
        previewTowerType = cfg.id;
        towerMenuBody.querySelectorAll('.tower-option').forEach(el => el.classList.remove('previewing'));
        btn.classList.add('previewing');
      };
      btn.onmouseenter = setPreview;
      btn.onfocus = setPreview;
      btn.onclick = () => {
        if (engine.buildOrUpgradeTower(slotId, cfg.id)) {
          sfx.woodblock(540);
          closeTowerMenu();
        }
      };
      towerMenuBody.appendChild(btn);
    }
  } else {
    const cfg = TOWER_CONFIGS[tower.type];
    towerMenuTitle.textContent = `${cfg.name} Lv.${tower.level}（射程 ${cfg.range}格）`;
    const card = document.createElement('div');
    card.className = 'tower-upgrade-card';
    if (tower.level >= 3) {
      card.innerHTML = `<div class="tower-opt-desc">已达最高等级（Lv.3）<br/>当前属性：${formatTowerStats(tower.type, 3)}</div>`;
    } else {
      const cost = engine.getTowerCost(tower.type, tower.level);
      const canBuy = engine.soulfire >= cost;
      card.innerHTML = `
        <div class="tower-opt-desc">当前：${formatTowerStats(tower.type, tower.level)}</div>
        <div class="tower-upgrade-diff">升级后：${formatTowerUpgradeDiff(tower.type, tower.level)}</div>
        <button id="btn-do-upgrade" class="primary-cta" ${canBuy ? '' : 'disabled'}>
          升级至 Lv.${tower.level + 1}（消耗 🔥${cost}）
        </button>
      `;
      setTimeout(() => {
        const upBtn = document.getElementById('btn-do-upgrade');
        if (upBtn) upBtn.onclick = () => { if (engine.buildOrUpgradeTower(slotId)) { sfx.bell(780); closeTowerMenu(); } };
      }, 0);
    }
    towerMenuBody.appendChild(card);
  }
  towerMenu.classList.remove('hidden');
}

// ---------- 三选一弹窗 ----------
function renderDraftModal(draft) {
  // 强制取消一切进行中的战场拖拽与建塔浮层，杜绝误触
  dragState = null;
  engine.bulletTime = false;
  closeTowerMenu();
  engine.uiBusy = false;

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
  closeTowerMenu();
  draftOverlay.classList.add('hidden');
  endOverlay.classList.remove('hidden');
  const ch = getChapter(res.chapterId || activeChapterId);
  const totalWaves = res.wavesCount || ch.wavesCount || 10;
  endSeal.textContent = res.victory ? '镇煞成功' : '防线失守';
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
  if (endSettlement) {
    if (!battleSettled) {
      battleSettled = true;
      const reward = metaStore.settleBattle({
        chapterId: ch.id,
        victory: Boolean(res.victory),
        waveReached: res.wave,
        kills: res.kills,
      });
      endSettlement.innerHTML = metaUI.formatSettlementHtml(reward);
      metaUI.refresh();
    }
  }
}

function showToast(msg) {
  toastBanner.textContent = msg;
  toastBanner.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBanner.classList.add('hidden'), 2300);
}

// ---------- 战场点击与拖拽（子弹时间换位） ----------
canvas.addEventListener('pointerdown', (e) => {
  if (engine.state !== 'playing') return;
  const pos = toWorldPos(e.clientX, e.clientY);

  // 1. 检查是否点到防御塔基
  for (const t of engine.towers) {
    if (Math.hypot(pos.x - t.x, pos.y - t.y) <= 26) {
      openTowerMenu(t.id);
      return;
    }
  }
  closeTowerMenu();

  // 2. 检查是否按住英雄
  for (const h of engine.heroes) {
    if (!h.dead && Math.hypot(pos.x - h.x, pos.y - h.y) <= 28) {
      dragState = { heroUid: h.uid, x: pos.x, y: pos.y };
      engine.bulletTime = true;
      engine.uiBusy = true;
      canvas.setPointerCapture(e.pointerId);
      return;
    }
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!dragState) return;
  const pos = toWorldPos(e.clientX, e.clientY);
  dragState.x = pos.x;
  dragState.y = pos.y;
});

function finishDrag(e) {
  if (!dragState) return;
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
  if (nearestSlot) {
    engine.swapHeroToSlot(dragState.heroUid, nearestSlot.id);
  }
  dragState = null;
  engine.bulletTime = false;
  engine.uiBusy = activeTowerSlotId !== null;
}
canvas.addEventListener('pointerup', finishDrag);
canvas.addEventListener('pointercancel', finishDrag);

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
  wallBarFill.style.width = `${Math.max(0, (engine.wallHp / engine.wallMaxHp) * 100)}%`;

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

  // 底部大招头像栏（满怒点击放招，平时点击查看该灵将技能树）
  ultBar.innerHTML = '';
  for (const h of engine.heroes) {
    const btn = document.createElement('button');
    const ready = !h.dead && h.rage >= 100;
    const elCfg = h.elementBullet ? ELEMENT_BULLETS[h.elementBullet] : null;
    const skillCnt = h.skills ? h.skills.size : 0;
    const badge = elCfg
      ? (elCfg.iconImg ? `<img src="${elCfg.iconImg}" alt="${elCfg.name}" style="width:15px;height:15px;border-radius:3px;display:block;" />` : elCfg.icon)
      : (skillCnt > 0 ? `🌿${skillCnt}` : '树');
    btn.className = `ult-slot ${ready ? 'ready' : ''} ${h.dead ? 'dead' : ''}`;
    btn.title = ready ? '点击释放大招' : '点击查看灵将技能树与属性弹道';
    btn.innerHTML = `
      <div class="ult-rage-bg" style="height:${Math.min(100, h.rage)}%"></div>
      <span class="ult-badge-mini">${badge}</span>
      <img class="ult-avatar" src="./assets/sprites/hero_${h.id}.png?v=4" alt="${h.cfg.short}" />
      <span class="ult-tier">${h.dead ? `${Math.ceil(h.reviveTimer)}s` : `${'★'.repeat(h.tier)}${skillCnt > 0 ? `·${skillCnt}` : ''}`}</span>
    `;
    btn.onclick = () => {
      if (ready && engine.castHeroUlt(h)) {
        sfx.ultCast();
      } else {
        openSkillTreeModal(h);
      }
    };
    ultBar.appendChild(btn);
  }

  // 镇魂符按钮
  const tCfg = TALISMAN_CONFIGS[engine.talismanId];
  talismanNameEl.textContent = engine.talismanCd > 0 ? `${Math.ceil(engine.talismanCd)}s` : tCfg.short;
  talismanCountEl.textContent = `×${engine.talismanCount}`;
  btnTalisman.disabled = engine.talismanCount <= 0 || engine.talismanCd > 0 || engine.state !== 'playing';
}

// ---------- Canvas 渲染（委托给定制水墨渲染器） ----------
function renderBattle() {
  renderer.render(ctx, engine, dragState, performance.now() / 1000, {
    activeTowerSlotId,
    previewTowerType,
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
