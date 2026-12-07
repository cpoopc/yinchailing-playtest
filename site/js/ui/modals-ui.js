import { getEntrustmentForChapter } from '../gameplay/entrustment/config.js';
import { text } from '../meta/helpers.js';
import { renderFirstClearEntrustmentPrompt, renderEntrustmentSettlementHtml, formatEntrustmentSourcesText } from '../meta/entrustment-ui.js';
import { FACTIONS, HERO_CONFIGS, TALISMAN_CONFIGS } from '../data/config.js';
import { getChapter } from '../data/chapters.js';
import { renderArtifactIcon } from '../data/artifacts.js';
import { ELEMENT_BULLETS, getHeroSkillTree, isSkillNodeUnlocked } from '../data/skill-tree.js';
import { getDraftCardContextHint } from '../gameplay/battle/draft-hints.js';
import { buildSettlementAttribution } from '../gameplay/battle/tactical-feedback.js';

export function renderContribRows(summary, showTitle = false) {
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
      r.tanked > 0 ? `阻挡 ${Math.round(r.tanked).toLocaleString()}` : '',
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

export function createModalsUI({
  engine, metaStore, metaUI, sfx, music, surface,
  onSyncHud, onClearDrag, getActiveChapterId,
  entrustmentStore, getActiveEntrustmentSession, onOpenEntrustmentFromClear, onDispatchCommand,
}) {
  const startOverlay = document.getElementById('start-overlay');
  const captainPicker = document.getElementById('captain-picker');
  const talismanPicker = document.getElementById('talisman-picker');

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
  const endTactical = document.getElementById('end-tactical');
  const endStats = document.getElementById('end-stats');
  const endContrib = document.getElementById('end-contrib');
  const endSettlement = document.getElementById('end-settlement');

  const skillTreeOverlay = document.getElementById('skill-tree-overlay');
  const stHeroImg = document.getElementById('st-hero-img');
  const stHeroName = document.getElementById('st-hero-name');
  const stHeroElem = document.getElementById('st-hero-elem');
  const stNodes = document.getElementById('st-nodes');
  const stClose = document.getElementById('st-close');

  const btnStats = document.getElementById('btn-stats');
  const statsPopover = document.getElementById('stats-popover');
  const statsPopBody = document.getElementById('stats-pop-body');
  const statsPopClose = document.getElementById('stats-pop-close');

  let selectedCaptain = 'U01';
  let selectedTalisman = 'S01';
  let skillTreeTrigger = null;
  let draftInputLocked = false;
  let draftLockTimer = null;
  let battleSettled = false;
  let lastEndAttribution = null;
  let lastEndEntrustmentResult = null;

  // ---------- 技能树弹窗 ----------
  function closeSkillTreeModal() {
    skillTreeOverlay.classList.add('hidden');
    surface.syncBattlePause();
    skillTreeTrigger?.focus();
    skillTreeTrigger = null;
  }

  function openSkillTreeModal(hero, trigger) {
    if (!hero || !surface.isBattleActive()) return;
    skillTreeTrigger = trigger;
    skillTreeOverlay.classList.remove('hidden');
    surface.set(null);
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

  // ---------- 实时战报浮层 ----------
  function renderStatsBody() {
    statsPopBody.innerHTML = renderContribRows(engine.getBattleStats(), false);
  }

  btnStats.onclick = () => {
    if (!surface.isBattleActive()) return;
    if (surface.getCurrent() === statsPopover) {
      surface.set(null);
      return;
    }
    renderStatsBody();
    surface.set(statsPopover);
  };

  statsPopClose.onclick = () => {
    surface.set(null);
    btnStats.focus();
  };

  // ---------- 开局选择器 ----------
  function renderStartSetup() {
    const starterCaps = ['U01', 'U02', 'U03', 'U06'];
    captainPicker.innerHTML = '';
    for (const id of starterCaps) {
      const h = HERO_CONFIGS[id];
      const btn = document.createElement('button');
      btn.className = `pick-opt pick-opt-with-img ${selectedCaptain === id ? 'selected' : ''}`;
      btn.innerHTML = `
        <img class="pick-thumb" src="./assets/sprites/hero_${id}.png" alt="${h.name}" loading="lazy" />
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
      btn.innerHTML = `<div class="pick-opt-title" style="display:flex;align-items:center;gap:6px;">${cfg.iconImg ? `<img src="${cfg.iconImg}" alt="${cfg.name}" loading="lazy" style="width:24px;height:24px;border-radius:5px;flex-shrink:0;" />` : ''}<span>${cfg.name}</span></div><div class="pick-opt-sub">${cfg.desc}</div>`;
      btn.onclick = () => { selectedTalisman = cfg.id; renderStartSetup(); };
      talismanPicker.appendChild(btn);
    }
  }
  renderStartSetup();

  // ---------- 三选一弹窗 ----------
  function renderDraftModal(draft) {
    // 强制取消一切进行中的战场拖拽与建塔浮层，杜绝误触
    onClearDrag?.();
    engine.bulletTime = false;
    surface.set(null);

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
        const contextHint = getDraftCardContextHint(engine, opt);
        const contextHintHtml = contextHint
          ? `<div class="card-context-hint" data-hint-kind="${contextHint.kind}">${contextHint.text}</div>`
          : '';
        btn.innerHTML = `
          <div class="draft-card-row">
            ${thumbHtml}
            <div class="draft-card-body">
              <div class="card-top"><span class="card-name">${opt.name}</span><span class="card-tag">${opt.tag}</span></div>
              <div class="card-desc">${opt.desc}</div>
              ${contextHintHtml}
            </div>
          </div>
        `;
      }
      btn.onclick = () => {
        if (draftInputLocked) return;
        sfx.woodblock(opt.kind === 'taboo' ? 280 : 620);
        draftOverlay.classList.add('hidden');
        draftOverlay.classList.remove('peeking');
        if (getActiveEntrustmentSession?.() && onDispatchCommand) onDispatchCommand({ type: 'SELECT_DRAFT', payload: { optionId: opt.id } });
        else engine.selectDraftOption(opt);
        onSyncHud();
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
    if (getActiveEntrustmentSession?.() && onDispatchCommand) onDispatchCommand({ type: 'REFRESH_DRAFT' });
    else engine.refreshDraft();
  };

  const startPeek = () => draftOverlay.classList.add('peeking');
  const stopPeek = () => draftOverlay.classList.remove('peeking');
  btnPeek.addEventListener('pointerdown', startPeek);
  window.addEventListener('pointerup', stopPeek);
  window.addEventListener('pointercancel', stopPeek);

  // ---------- 结算弹窗 ----------
  function renderEndModal(res) {
    onClearDrag?.();
    const session = getActiveEntrustmentSession?.() ?? null;
    if (session) {
      const result = session.finalize(res);
      if (!result) return;
      const saveOutcome = entrustmentStore ? entrustmentStore.recordAttempt(result) : { ok: false, persisted: false };
      lastEndEntrustmentResult = { result, saveOutcome };
      music.setScene(result.victory ? 'victory' : 'defeat');
      surface.set(null);
      draftOverlay.classList.add('hidden');
      endOverlay.classList.remove('hidden');
      const defeated = result.outcome === 'defeated';
      endSeal.textContent = result.outcome === 'completed' ? '委托完成' : defeated ? '防线失守' : '仍待打断';
      endSeal.classList.toggle('is-defeat', defeated);
      endOverlay.querySelector('.end-card')?.classList.toggle('is-defeat', defeated);
      endTitle.textContent = endSeal.textContent;
      endDesc.textContent = result.outcome === 'completed'
        ? '已打断尸王蓄力并守住灵脉。'
        : defeated
          ? (result.interruptedRounds > 0
            ? `已打断尸王蓄力 ${result.interruptedRounds} 轮（${result.interruptedCircles} 处红圈），但灵脉失守，下局稳住防线即可完成。`
            : '灵脉失守，本次委托未完成。')
          : '已守住灵脉，尚未打断尸王蓄力';
      lastEndAttribution = null;
      if (endTactical) {
        endTactical.innerHTML = `<div class="end-tactical-row"><span class="end-tactical-badge">委托实况</span><span class="end-tactical-text">打断 ${text(result.interruptedRounds)} 轮 / ${text(result.interruptedCircles)} 圈 · ${text(formatEntrustmentSourcesText(result.sources))} · 灵脉 ${text(result.wallHp)}/${text(result.wallMaxHp)} + 护盾 ${text(result.wallShield)} · ${text(result.durationSec)} 秒</span></div><div class="end-tactical-row is-advice"><span class="end-tactical-badge">再战建议</span><span class="end-tactical-text">${text(result.advice)}</span></div>`;
        endTactical.classList.remove('hidden');
      }
      endStats.innerHTML = '';
      if (endContrib) endContrib.innerHTML = '';
      if (endSettlement) endSettlement.innerHTML = renderEntrustmentSettlementHtml(result, saveOutcome);
      document.getElementById('btn-restart').textContent = '再试同一委托';
      document.getElementById('btn-back-home').textContent = '返回委托详情';
      return;
    }
    document.getElementById('btn-restart').textContent = '再战本关';
    document.getElementById('btn-back-home').textContent = '返回主城';
    music.setScene(res.victory ? 'victory' : 'defeat');
    surface.set(null);
    draftOverlay.classList.add('hidden');
    endOverlay.classList.remove('hidden');
    const ch = getChapter(res.chapterId || getActiveChapterId());
    const totalWaves = res.wavesCount || ch.wavesCount || 10;
    endSeal.textContent = res.victory ? '镇煞成功' : '防线失守';
    endSeal.classList.toggle('is-defeat', !res.victory);
    endOverlay.querySelector('.end-card')?.classList.toggle('is-defeat', !res.victory);
    endTitle.textContent = res.victory ? `${ch.name}平定` : '阴脉枯竭';
    endDesc.textContent = res.victory
      ? `${ch.name}鬼潮已伏诛，镇魂灵脉安然无恙！`
      : `坚守至第 ${res.wave} / ${totalWaves} 波，镇魂灵脉失守。`;
    lastEndAttribution = res.attribution || buildSettlementAttribution(res);
    if (endTactical) {
      if (lastEndAttribution && (lastEndAttribution.fact || lastEndAttribution.advice)) {
        endTactical.dataset.evidenceKey = lastEndAttribution.evidenceKey || '';
        endTactical.innerHTML = `
          <div class="end-tactical-row">
            <span class="end-tactical-badge">本局复盘</span>
            <span class="end-tactical-text">${lastEndAttribution.fact}</span>
          </div>
          <div class="end-tactical-row is-advice">
            <span class="end-tactical-badge">再战建议</span>
            <span class="end-tactical-text">${lastEndAttribution.advice}</span>
          </div>
        `;
        endTactical.classList.remove('hidden');
      } else {
        endTactical.innerHTML = '';
        endTactical.classList.add('hidden');
      }
    }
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
        if (reward.firstClear === true && ch.id === 'ch1') {
          const challenge = getEntrustmentForChapter(ch.id);
          if (challenge) {
            endSettlement.insertAdjacentHTML('beforeend', renderFirstClearEntrustmentPrompt(challenge));
            endSettlement.querySelector('[data-action="openEntrustmentFromClear"]')?.addEventListener('click', () => onOpenEntrustmentFromClear?.(challenge.challengeId));
          }
        }
        metaUI.refresh();
      }
    }
  }

  return {
    openSkillTreeModal,
    closeSkillTreeModal,
    isSkillTreeOpen: () => !skillTreeOverlay.classList.contains('hidden'),
    renderDraftModal,
    renderEndModal,
    renderStatsBody,
    closeStats: () => statsPopClose.click(),
    getSelectedCaptain: () => selectedCaptain,
    getSelectedTalisman: () => selectedTalisman,
    getLastEndAttribution: () => lastEndAttribution,
    getLastEndEntrustmentResult: () => lastEndEntrustmentResult,
    resetForLaunch() {
      battleSettled = false;
      lastEndAttribution = null;
      lastEndEntrustmentResult = null;
      if (endTactical) {
        endTactical.innerHTML = '';
        endTactical.classList.add('hidden');
        delete endTactical.dataset.evidenceKey;
      }
      startOverlay.classList.add('hidden');
      endOverlay.classList.add('hidden');
      skillTreeOverlay.classList.add('hidden');
      skillTreeTrigger = null;
    },
    hideEndOverlay: () => endOverlay.classList.add('hidden'),
  };
}
