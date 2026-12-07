import { getEntrustmentForChapter, isEntrustmentUnlocked } from '../gameplay/entrustment/config.js';
import { renderChapterEntrustmentEntry } from './entrustment-ui.js';
import { FACTIONS, HERO_CONFIGS, TALISMAN_CONFIGS } from '../data/config.js';
import { META_CONSTANTS, computeHeroStats } from '../gameplay/meta/store.js';
import {
  STAR_MILESTONES, CHAPTER_FALLBACK,
  text, count, affordable, amounts, image, heroPortrait, button,
} from './helpers.js';

const { squadLimit } = META_CONSTANTS;

export function battlePanel(state, store, chapters, entrustmentStore) {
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
      ${chapter ? `<img class="meta-chapter-art" src="${text(chapter.previewBg || chapter.bgImg || CHAPTER_FALLBACK)}" alt="">` : ''}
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

    ${chapter?.id === 'ch1' && isEntrustmentUnlocked(state, getEntrustmentForChapter(chapter.id)) ? renderChapterEntrustmentEntry(getEntrustmentForChapter(chapter.id), entrustmentStore?.getChallengeRecord(getEntrustmentForChapter(chapter.id).challengeId, getEntrustmentForChapter(chapter.id).contentVersion)) : ''}
    ${chapter ? button('startBattle', '点香起坛 · 开始镇煞', { id: chapter.id, primary: true, extraClass: 'meta-start-cta' }) : ''}
  `;
}

export function heroesPanel(state) {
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

export function heroModalSheet(hero, progress, state) {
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
