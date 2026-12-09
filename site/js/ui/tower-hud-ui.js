import {
  FACTIONS, TOWER_CONFIGS, TALISMAN_CONFIGS,
  EXP_THRESHOLDS, TABOO_CARDS, ARTIFACT_CARDS,
} from '../data/config.js';
import { HERO_PROJECTILE_PROFILES } from '../gameplay/battle/combat-mechanics.js';
import { ELEMENT_BULLETS } from '../data/skill-tree.js';
import { evaluateFirstMinuteCue } from '../gameplay/battle/tactical-feedback.js';

const TOWER_ROLES = { censer: '群体减速', lantern: '攻速回怒', bell: '震退打断' };
const FLAME_ICON = '<svg class="hud-icon" aria-hidden="true"><use href="#icon-flame"/></svg>';

export function getTowerUpgradeHint(type, level) {
  return type === 'bell' && level === 2
    ? `三级解锁震断：${TOWER_CONFIGS.bell.cd} 秒脉冲命中射程内正在蓄力的精英或首领时，打断蓄力`
    : '';
}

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

export function createTowerHudUI({
  engine, sfx, surface,
  onOpenSkillTree, onSyncMonsterCapsule, onRenderStats, isDragging,
  isEntrustmentMode, onDispatchCommand, onPauseChanged,
}) {
  const waveText = document.getElementById('wave-text');
  const soulfireText = document.getElementById('soulfire-text');
  const levelText = document.getElementById('level-text');
  const expText = document.getElementById('exp-text');
  const expBarFill = document.getElementById('exp-bar-fill');
  const wallBarFill = document.getElementById('wall-bar-fill');
  const wallShieldFill = document.getElementById('wall-shield-fill');
  const wallHpText = document.getElementById('wall-hp-text');
  const synergyStrip = document.getElementById('synergy-strip');
  const artifactStrip = document.getElementById('artifact-strip');
  const ultBar = document.getElementById('ult-bar');

  const btnPause = document.getElementById('btn-pause');
  const pauseIcon = btnPause.querySelector('use');
  const btnSpeed = document.getElementById('btn-speed');
  const btnTalisman = document.getElementById('btn-talisman');
  const talismanNameEl = document.getElementById('talisman-name');
  const talismanCountEl = document.getElementById('talisman-count');
  const btnAutoUlt = document.getElementById('btn-auto-ult');

  const toastBanner = document.getElementById('toast-banner');
  const firstMinuteCueEl = document.getElementById('first-minute-cue');
  const towerMenu = document.getElementById('tower-menu');
  const towerMenuTitle = document.getElementById('tower-menu-title');
  const towerMenuBody = document.getElementById('tower-menu-body');
  const towerMenuClose = document.getElementById('tower-menu-close');

  const ultSlots = new Map();
  let synergySignature = null;
  let artifactSignature = null;
  let synergyNodes = [];
  let artifactNodes = [];
  const isStripIntact = (container, nodes) => {
    if (container.childElementCount !== nodes.length) return false;
    for (let i = 0; i < nodes.length; i++) {
      if (nodes[i].parentNode !== container) return false;
    }
    return true;
  };
  const setText = (el, value) => {
    const next = String(value);
    if (el.textContent !== next) el.textContent = next;
  };
  const setStyle = (el, property, value) => {
    if (el.style[property] !== value) el.style[property] = value;
  };
  let activeTowerSlotId = null;
  let previewTowerType = null;
  let firstMinuteCueShown = false;
  let activeFirstMinuteCue = null;
  let firstMinuteCueExpireAt = 0;

  function hideFirstMinuteCue() {
    activeFirstMinuteCue = null;
    firstMinuteCueExpireAt = 0;
    if (firstMinuteCueEl) {
      firstMinuteCueEl.classList.add('hidden');
      firstMinuteCueEl.textContent = '';
      delete firstMinuteCueEl.dataset.cueKind;
    }
  }

  function isActiveCueConsumed(cue) {
    if (!cue) return true;
    if (cue.actionType === 'ult') {
      if (engine.autoUlt) return true;
      const hero = engine.heroes.find(h => h.uid === cue.heroUid);
      return !hero || hero.dead || hero.rage < 100;
    }
    if (cue.actionType === 'tower') {
      if (engine.getBuiltTowerCount() >= engine.maxTowers) return true;
      if (engine.towers.some(t => t.type === cue.towerType && t.level > 0)) return true;
      return engine.soulfire < engine.getTowerCost(cue.towerType, 0);
    }
    return false;
  }

  function syncFirstMinuteCue() {
    if (!firstMinuteCueEl) return;
    const blocked = engine.state !== 'playing'
      || surface.hasBattlePanel()
      || surface.getCurrent() === surface.elements.intelBanner
      || surface.getCurrent() === surface.elements.monsterCapsule
      || Boolean(isDragging?.())
      || (engine.telegraphs?.length > 0);

    if (activeFirstMinuteCue) {
      if (blocked || engine.time >= firstMinuteCueExpireAt || engine.time > 60
        || isActiveCueConsumed(activeFirstMinuteCue)) {
        hideFirstMinuteCue();
      }
      return;
    }

    if (firstMinuteCueShown || blocked) return;
    const cue = evaluateFirstMinuteCue(engine, { alreadyShown: false, blocked });
    if (!cue) return;
    firstMinuteCueShown = true;
    activeFirstMinuteCue = cue;
    firstMinuteCueExpireAt = engine.time + 5.0;
    firstMinuteCueEl.dataset.cueKind = cue.kind;
    firstMinuteCueEl.textContent = `💡 ${cue.text}`;
    firstMinuteCueEl.classList.remove('hidden');
  }

  function resetFirstMinuteCue() {
    firstMinuteCueShown = false;
    hideFirstMinuteCue();
  }

  function showToast(msg) {
    if (!surface.isBattleActive() || surface.hasBattlePanel()
      || surface.getCurrent() === surface.elements.intelBanner
      || surface.getCurrent() === surface.elements.monsterCapsule) return;
    toastBanner.textContent = msg;
    surface.set(toastBanner);
    surface.setTimer(() => surface.set(null), 2300);
  }

  function syncPauseButton() {
    const manualPause = surface.isManualPaused();
    btnPause.setAttribute('aria-pressed', String(manualPause));
    pauseIcon.setAttribute('href', manualPause ? '#icon-play' : '#icon-pause');
    btnPause.title = manualPause ? '取消手动暂停' : '手动暂停';
  }

  btnPause.onclick = () => {
    if (!surface.isBattleActive()) return;
    const manualPause = surface.toggleManualPause();
    syncPauseButton();
    if (onPauseChanged) {
      onPauseChanged(manualPause);
      return;
    }
    if (manualPause) showToast('已暂停');
    else if (surface.getCurrent() === toastBanner && toastBanner.textContent === '已暂停') surface.set(null);
  };

  function syncSpeedButton() {
    btnSpeed.textContent = `${engine.speed}x`;
    btnSpeed.classList.toggle('active', engine.speed === 2);
    btnSpeed.setAttribute('aria-pressed', String(engine.speed === 2));
  }

  btnSpeed.onclick = () => {
    sfx.woodblock(600);
    const nextSpeed = engine.speed === 1 ? 2 : 1;
    if (isEntrustmentMode?.() && onDispatchCommand) {
      onDispatchCommand({ type: 'SET_SPEED', payload: { speed: nextSpeed } });
    } else {
      engine.speed = nextSpeed;
    }
    syncSpeedButton();
  };

  function syncAutoUltButton() {
    btnAutoUlt.classList.toggle('active', engine.autoUlt);
    btnAutoUlt.setAttribute('aria-pressed', String(engine.autoUlt));
    btnAutoUlt.textContent = `自动开大 · ${engine.autoUlt ? '开' : '关'}`;
  }

  btnAutoUlt.onclick = () => {
    const nextEnabled = !engine.autoUlt;
    if (isEntrustmentMode?.() && onDispatchCommand) {
      onDispatchCommand({ type: 'SET_AUTO_ULT', payload: { enabled: nextEnabled } });
    } else {
      engine.autoUlt = nextEnabled;
    }
    syncAutoUltButton();
  };

  btnTalisman.onclick = () => {
    const ok = isEntrustmentMode?.() && onDispatchCommand
      ? onDispatchCommand({ type: 'CAST_TALISMAN' })
      : engine.castTalisman();
    if (ok) sfx.ultCast();
    syncHud();
  };

  towerMenuClose.onclick = () => surface.set(null);

  function renderTowerBuild(tower, builtCount) {
    towerMenuTitle.textContent = `敕建战术条 · 机关 ${builtCount}/${engine.maxTowers}`;
    const atLimit = builtCount >= engine.maxTowers;
    const choices = Object.values(TOWER_CONFIGS).map(cfg => {
      const cost = engine.getTowerCost(cfg.id, 0);
      const affordable = !atLimit && engine.soulfire >= cost;
      const insufficient = !atLimit && engine.soulfire < cost;
      const costLabel = insufficient
        ? `魂火不足，需 ${cost} 魂火（还差 ${cost - engine.soulfire}）`
        : `消耗 ${cost} 魂火`;
      return `
        <button type="button" class="tower-option ${atLimit || insufficient ? 'unavailable' : 'affordable'}${insufficient ? ' insufficient' : ''}"
          data-tower="${cfg.id}" data-affordable="${affordable}" aria-pressed="false">
          ${towerThumb(cfg.id)}
          <span class="tower-opt-name">${cfg.name}</span>
          <span class="tower-opt-range" aria-label="射程 ${cfg.range} 格">${cfg.range}格</span>
          <span class="tower-opt-desc">${TOWER_ROLES[cfg.id]}</span>
          <span class="tower-opt-cost" aria-label="${costLabel}">${FLAME_ICON}${cost}</span>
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
      if (surface.getCurrent() !== towerMenu || activeTowerSlotId !== tower.id || !previewTowerType) return;
      const type = previewTowerType;
      if (engine.getBuiltTowerCount() >= engine.maxTowers || engine.soulfire < engine.getTowerCost(type, 0)) return;
      surface.set(null);
      if (isEntrustmentMode?.() && onDispatchCommand) {
        onDispatchCommand({ type: 'BUILD_TOWER', payload: { slotId: tower.id, typeId: type } });
      } else {
        engine.buildOrUpgradeTower(tower.id, type);
      }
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
        const canBuild = !atLimit && engine.soulfire >= cost;
        confirm.disabled = !canBuild;
        confirm.classList.toggle('affordable', canBuild);
        confirm.classList.toggle('insufficient', !atLimit && !canBuild);
        const action = atLimit ? '机关已达上限' : !canBuild ? `魂火不足 (差${cost - engine.soulfire})` : '确认建造';
        confirm.innerHTML = `${FLAME_ICON}${cost} · ${action}`;
      };
    }
    confirm.onclick = buildSelected;
  }

  function renderTowerUpgrade(tower) {
    const { type, level } = tower;
    const cfg = TOWER_CONFIGS[type];
    const maxed = level >= cfg.costs.length;
    const upgradeHint = maxed ? '' : getTowerUpgradeHint(type, level);
    const cost = maxed ? 0 : engine.getTowerCost(type, level);
    const canUpgrade = engine.soulfire >= cost;
    const deficit = Math.max(0, cost - engine.soulfire);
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
        ${maxed ? '' : `<button type="button" id="btn-do-upgrade" class="tower-upgrade-action ${canUpgrade ? 'affordable' : 'insufficient'}" ${canUpgrade ? '' : 'disabled'}>
          ${canUpgrade ? '升级' : `魂火不足 (差${deficit})`}<span>${FLAME_ICON}${cost}</span>
        </button>`}
      </div>
      ${upgradeHint ? `<p class="tower-upgrade-hint" data-upgrade-hint="${type}-lv${level + 1}">${upgradeHint}</p>` : ''}
    `;
    const upgrade = towerMenuBody.querySelector('#btn-do-upgrade');
    if (upgrade) {
      upgrade.onclick = () => {
        if (activeTowerSlotId !== tower.id || engine.soulfire < engine.getTowerCost(type, tower.level)) return;
        surface.set(null);
        if (isEntrustmentMode?.() && onDispatchCommand) {
          onDispatchCommand({ type: 'UPGRADE_TOWER', payload: { slotId: tower.id } });
        } else {
          engine.buildOrUpgradeTower(tower.id);
        }
      };
    }
  }

  function clampTowerMenu() {
    towerMenu.style.left = '';
    towerMenu.style.right = '';
    towerMenu.style.maxWidth = '';
    const parent = towerMenu.offsetParent || towerMenu.parentElement;
    if (!parent) return;
    const parentRect = parent.getBoundingClientRect();
    const maxW = Math.max(0, Math.min(parentRect.width, window.innerWidth) - 12);
    if (maxW > 0) towerMenu.style.maxWidth = `${maxW}px`;
    const rect = towerMenu.getBoundingClientRect();
    const minLeft = Math.max(parentRect.left + 6, 6);
    const maxRight = Math.min(parentRect.right - 6, window.innerWidth - 6);
    if (rect.right > maxRight) {
      const shift = rect.right - maxRight;
      towerMenu.style.left = `${Math.max(6, (rect.left - parentRect.left) - shift)}px`;
    }
    if (rect.left < minLeft) {
      towerMenu.style.left = `${Math.max(6, minLeft - parentRect.left)}px`;
    }
  }

  function openTowerMenu(slotId) {
    const tower = engine.towers.find(t => t.id === slotId);
    if (!tower) return;
    activeTowerSlotId = slotId;
    previewTowerType = tower.type;
    if (tower.type) renderTowerUpgrade(tower);
    else renderTowerBuild(tower, engine.getBuiltTowerCount());
    surface.set(towerMenu);
    clampTowerMenu();
    towerMenuClose.focus({ preventScroll: true });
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
          const castOk = engine.state === 'playing' && (
            isEntrustmentMode?.() && onDispatchCommand
              ? onDispatchCommand({ type: 'CAST_ULT', payload: { heroUid: h.uid } })
              : engine.castHeroUlt(h)
          );
          if (castOk) {
            sfx.ultCast();
            syncUltSlots();
          } else {
            onOpenSkillTree(h, button);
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
      setStyle(rage, 'height', `${Math.min(100, h.rage)}%`);
      const rank = h.dead ? `${Math.ceil(h.reviveTimer)}s` : `${'★'.repeat(h.tier)}${skillCount > 0 ? `·${skillCount}` : ''}`;
      if (tier.textContent !== rank) tier.textContent = rank;
    }
  }

  function syncHud() {
    const totalWaves = engine.waves?.length || 10;
    const thresholds = engine.expThresholds || EXP_THRESHOLDS;
    setText(waveText, `第 ${engine.waveIndex + 1} / ${totalWaves} 波`);
    setText(soulfireText, engine.soulfire);
    const need = thresholds[Math.min(engine.level - 1, thresholds.length - 1)];
    setText(levelText, `引魂 Lv.${engine.level}`);
    setText(expText, `${Math.floor(engine.exp)} / ${need}`);
    setStyle(expBarFill, 'width', `${Math.min(100, (engine.exp / need) * 100)}%`);

    const shieldVal = Math.max(0, Math.round(engine.wallShield || 0));
    setText(wallHpText, shieldVal > 0
      ? `${engine.wallHp} / ${engine.wallMaxHp}  🛡+${shieldVal}`
      : `${engine.wallHp} / ${engine.wallMaxHp}`);
    const wallRatio = Math.max(0, engine.wallHp / Math.max(1, engine.wallMaxHp));
    setStyle(wallBarFill, 'width', `${wallRatio * 100}%`);
    const shieldRatio = Math.min(1, shieldVal / Math.max(1, engine.wallMaxHp));
    if (wallShieldFill) setStyle(wallShieldFill, 'width', `${shieldRatio * 100}%`);
    const track = wallBarFill.parentElement;
    track?.classList.toggle('danger', wallRatio > 0 && wallRatio <= 0.35 && shieldVal === 0);
    track?.classList.toggle('shielded', shieldVal > 0);

    onSyncMonsterCapsule();
    if (surface.getCurrent() === surface.elements.statsPopover) {
      onRenderStats();
    }
    // 羁绊条
    const syn = engine.getSynergies();
    const entries = Object.entries(syn).filter(([, count]) => count > 0);
    const nextSynergySignature = entries.length ? JSON.stringify(entries) : '';
    if (nextSynergySignature !== synergySignature || !isStripIntact(synergyStrip, synergyNodes)) {
      synergyStrip.innerHTML = '';
      synergyNodes = [];
      for (const [k, count] of entries) {
        const f = FACTIONS[k];
        const span = document.createElement('span');
        span.className = `chip ${count >= 2 ? 'active' : ''}`;
        span.textContent = `${f.name} ${count}`;
        span.title = count >= 3 ? f.desc3 : f.desc2;
        synergyStrip.appendChild(span);
        synergyNodes.push(span);
      }
      synergySignature = nextSynergySignature;
    }

    // 法宝与禁忌标签
    const nextArtifactSignature = engine.artifacts.length || engine.taboos.length
      ? JSON.stringify([engine.artifacts, engine.taboos]) : '';
    if (nextArtifactSignature !== artifactSignature || !isStripIntact(artifactStrip, artifactNodes)) {
      artifactStrip.innerHTML = '';
      artifactNodes = [];
      for (const aid of engine.artifacts) {
        const a = ARTIFACT_CARDS.find(x => x.id === aid);
        if (!a) continue;
        const span = document.createElement('span');
        span.className = 'chip active';
        span.textContent = `✦${a.name.slice(0, 4)}`;
        span.title = a.desc;
        artifactStrip.appendChild(span);
        artifactNodes.push(span);
      }
      for (const tid of engine.taboos) {
        const t = TABOO_CARDS.find(x => x.id === tid);
        if (!t) continue;
        const span = document.createElement('span');
        span.className = 'chip taboo';
        span.textContent = `🩸${t.name}`;
        span.title = `${t.pro} / ${t.con}`;
        artifactStrip.appendChild(span);
        artifactNodes.push(span);
      }
      artifactSignature = nextArtifactSignature;
    }

    syncUltSlots();
    syncFirstMinuteCue();

    // 镇魂符按钮
    const tCfg = TALISMAN_CONFIGS[engine.talismanId];
    setText(talismanNameEl, engine.talismanCd > 0 ? `${Math.ceil(engine.talismanCd)}s` : tCfg.short);
    setText(talismanCountEl, `×${engine.talismanCount}`);
    const talismanDisabled = engine.talismanCount <= 0 || engine.talismanCd > 0 || engine.state !== 'playing';
    if (btnTalisman.disabled !== talismanDisabled) btnTalisman.disabled = talismanDisabled;
  }

  return {
    openTowerMenu,
    showToast,
    syncHud,
    syncPauseButton,
    syncAutoUltButton,
    resetFirstMinuteCue,
    getFirstMinuteCueState: () => ({
      shown: firstMinuteCueShown,
      active: Boolean(activeFirstMinuteCue),
      cue: activeFirstMinuteCue ? { ...activeFirstMinuteCue } : null,
    }),
    resetSpeedButton() {
      btnSpeed.textContent = '1x';
      btnSpeed.classList.remove('active');
      btnSpeed.setAttribute('aria-pressed', 'false');
    },
    getActiveTowerSlotId: () => activeTowerSlotId,
    getPreviewTowerType: () => previewTowerType,
    clearTowerState() {
      activeTowerSlotId = null;
      previewTowerType = null;
    },
  };
}
