import { HERO_CONFIGS, TALISMAN_CONFIGS, TOWER_CONFIGS } from '../data/config.js';
import { getAllMonsterConfigs } from '../data/chapters.js';
import {
  META_CONSTANTS, TALENT_CONFIGS,
  computeWallStats, computeTowerStats,
} from '../gameplay/meta/store.js';
import {
  RELIC_SUBTABS, TRIAL_SUBTABS,
  text, count, percent, affordable, amounts, image, heroPortrait, button,
} from './helpers.js';

const ALL_MONSTERS = getAllMonsterConfigs();
const { jadePerPull, newbiePity, hardPity, softPity } = META_CONSTANTS;

export function relicsPanel(state, store, subTab) {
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

export function summonPanel(state, store) {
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

export function summonResultSheet(pulls) {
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

export function trialsPanel(store, chapters, subTab) {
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
