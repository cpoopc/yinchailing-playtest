import {
  TALENT_MAP, TALISMAN_IDS, TOWER_IDS, canAfford, isChapterId, resultError, spendCurrency,
} from './constants.js';
import { computeTowerStats, computeWallStats, getTalismanCost } from './formulas.js';

export function canSelectChapter(state, id) {
  return isChapterId(id) && (id === 'ch1' || state.clearedChapters.includes(id)
    || state.clearedChapters.includes('ch' + (Number(id.slice(2)) - 1)));
}

export function upgradeWall(next) {
  const { nextCost } = computeWallStats(next.wallLevel);
  if (!nextCost) return resultError('镇魂灵脉已达满级');
  if (!canAfford(next.currencies, nextCost)) return resultError('金币不足');
  spendCurrency(next.currencies, nextCost);
  return { ok: true, level: ++next.wallLevel };
}

export function upgradeTowerTech(next, id) {
  if (!TOWER_IDS.includes(id)) return resultError('镇物塔不存在');
  const { nextCost } = computeTowerStats(next.towerLevels[id]);
  if (!nextCost) return resultError('镇物科技已达满级');
  if (!canAfford(next.currencies, nextCost)) return resultError('金币不足');
  spendCurrency(next.currencies, nextCost);
  return { ok: true, level: ++next.towerLevels[id] };
}

export function unlockTalisman(next, id) {
  if (!TALISMAN_IDS.includes(id)) return resultError('镇魂符不存在');
  if (next.unlockedTalismans.includes(id)) return resultError('镇魂符已解锁');
  const cost = getTalismanCost(id);
  if (!cost || !canAfford(next.currencies, cost)) return resultError('金币不足');
  spendCurrency(next.currencies, cost);
  next.unlockedTalismans.push(id);
  return { ok: true };
}

export function selectTalisman(next, id) {
  if (!next.unlockedTalismans.includes(id)) return resultError('尚未解锁该镇魂符');
  next.selectedTalismanId = id;
  return { ok: true };
}

export function upgradeTalent(next, id) {
  const cfg = TALENT_MAP[id];
  if (!cfg) return resultError('秘术不存在');
  const lv = next.talents[id] || 0;
  if (lv >= cfg.maxLevel) return resultError('该秘术已达满级');
  const cost = cfg.cost(lv);
  if (!canAfford(next.currencies, cost)) return resultError('升级材料不足');
  spendCurrency(next.currencies, cost);
  next.talents[id] = lv + 1;
  return { ok: true, level: lv + 1 };
}

export function selectChapter(next, id) {
  if (!canSelectChapter(next, id)) return resultError('请先通关前一章');
  next.selectedChapterId = id;
  return { ok: true };
}
