import { HERO_CONFIGS, TALISMAN_CONFIGS } from '../data/config.js';
import { formatEntrustmentSourcesText } from '../gameplay/entrustment/judge.js';
import { text } from './helpers.js';

export function renderChapterEntrustmentEntry(challenge, record) {
  const badge = record?.current.completed ? '当前版本已完成 ✓' : record?.hasLegacyCompletion ? '旧版本曾完成 · 待挑战' : '常驻委托';
  return `<section class="entrust-card"><span class="entrust-badge">${badge}</span><strong>${text(challenge.title)}</strong><p>固定试用 Lv.1 · Seed ${text(challenge.seed)} · 独立进度</p><button type="button" class="meta-button" data-action="openEntrustment" data-id="${text(challenge.challengeId)}">查看委托 ›</button></section>`;
}
function recordLine(label, result) {
  return `<p>${label}：${result ? `${result.completed ? '已完成' : '未完成'} · 打断 ${text(result.interruptedRounds ?? 0)} 轮 / ${text(result.interruptedCircles ?? 0)} 圈` : '暂无'}</p>`;
}
export function renderEntrustmentDetailSheet(challenge, record) {
  const loadout = challenge.loadoutSummary;
  const heroes = loadout.squadIds.map(id => `${id} ${HERO_CONFIGS[id]?.name ?? ''}`).join('、');
  return `<div class="meta-sheet-backdrop"><article class="meta-sheet entrust-sheet" role="dialog" aria-modal="true" aria-labelledby="entrust-title">
    <header class="meta-sheet-head"><div><span class="entrust-badge">${text(challenge.chapterName)} W1–W10</span><h3 id="entrust-title">${text(challenge.title)}</h3></div><button type="button" class="meta-sheet-close" data-action="closeSheet" aria-label="关闭">✕</button></header>
    <section class="entrust-block"><h4>委托目标</h4><p>${text(challenge.objectiveSummary)}</p><p>${text(challenge.objectiveRules)}</p></section>
    <section class="entrust-block"><h4>固定试用出战包</h4><div class="entrust-grid"><span>队长 ${text(loadout.captainId)} ${text(HERO_CONFIGS[loadout.captainId]?.name)}</span><span>候选 ${text(heroes)}</span><span>${text(TALISMAN_CONFIGS[loadout.talismanId]?.name)}（${text(loadout.talismanId)}）×${text(loadout.talismanCharges)}</span><span>灵脉 ${text(loadout.wallMaxHp)} HP · ${text(loadout.initSoulfire)} 魂火</span><span>${text(loadout.freeRefreshes)} 免费刷新 · 自动开大 · 1×</span><span>Lv.1 基础属性</span></div><p>${text(challenge.trialNotice)}</p></section>
    <section class="entrust-block"><h4>应对策略</h4>${challenge.strategies.map(strategy => `<details><summary>${text(strategy.name)} · ${text(strategy.summary)}</summary><p>${text(strategy.detail)}</p></details>`).join('')}<p>镇尸铜钟是防御机关，不同于法宝镇魂铜铃。</p></section>
    <section class="entrust-block"><h4>本机记录 · 当前版本</h4>${recordLine('首次完成', record?.current.firstCompletion)}${recordLine('最近挑战', record?.current.latest)}${record?.legacyVersions.length ? `<p>另有 ${record.legacyVersions.length} 个旧版本记录；旧版本完成不计入当前版本。</p>` : ''}</section>
    <footer class="entrust-footer"><p>公开 Seed ${text(challenge.seed)} · 内容版本 v${text(challenge.contentVersion)}</p><button type="button" class="meta-button meta-primary" data-action="startEntrustment" data-id="${text(challenge.challengeId)}">开始委托</button><button type="button" class="meta-button" data-action="closeSheet">返回</button></footer>
  </article></div>`;
}
export function renderFirstClearEntrustmentPrompt(challenge) {
  return `<section class="entrust-card"><span class="entrust-badge">常驻委托 · 可稍后挑战</span><strong>${text(challenge.title)}</strong><p>固定试用出战包 · 独立进度</p><button type="button" class="ghost-btn" data-action="openEntrustmentFromClear">查看委托 ›</button></section>`;
}
export function renderEntrustmentSettlementHtml(result, saveOutcome) {
  const update = saveOutcome?.isFirstCompletion ? '首次完成 ✓' : saveOutcome?.persisted ? '最近记录已更新' : '本次结果';
  return `<section class="entrust-card"><span class="entrust-badge">独立本机委托进度</span><strong>${text(update)}</strong><p>Seed ${text(result.seed)} · 内容版本 v${text(result.contentVersion)}</p>${!saveOutcome?.persisted ? `<p class="entrust-warning">${text(saveOutcome?.reason || '未能保存本机委托记录（存储不可用或空间不足）')}</p>` : ''}</section>`;
}
export { formatEntrustmentSourcesText };
