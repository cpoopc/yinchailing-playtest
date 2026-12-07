import { HERO_CONFIGS, TALISMAN_CONFIGS, TOWER_CONFIGS } from '../../data/config.js';

export const ENTRUSTMENT_FIXED_DT = 1 / 60;
export const ENTRUSTMENT_CONTENT_VERSION = '1.0.0';

export const ENTRUSTMENT_SOURCE_IDS = Object.freeze({
  TALISMAN_S01: 'talisman:S01',
  BELL_LV3: 'tower:bell:lv3',
});

export const ENTRUSTMENT_SOURCE_LABELS = Object.freeze({
  [ENTRUSTMENT_SOURCE_IDS.TALISMAN_S01]: '太上定身符（S01）',
  [ENTRUSTMENT_SOURCE_IDS.BELL_LV3]: '镇尸铜钟 Lv.3',
});

const HERO_IDS = Object.freeze(Object.keys(HERO_CONFIGS));
const TOWER_IDS = Object.freeze(Object.keys(TOWER_CONFIGS));

function buildBaselineTrialModifiers({
  chapterId,
  captainId,
  talismanId,
  squadIds,
  wallMaxHp,
  initSoulfire,
}) {
  const heroBonuses = {};
  const heroStarPerks = {};
  for (const id of HERO_IDS) {
    heroBonuses[id] = Object.freeze({ hpMult: 1, atkMult: 1, defMult: 1, initRage: 0 });
    heroStarPerks[id] = Object.freeze({ stars: 1, critDmgBonus: 0, ultDmgBonus: 0 });
  }
  const towerBonuses = {};
  for (const id of TOWER_IDS) {
    towerBonuses[id] = Object.freeze({ effectMult: 1, costMult: 1 });
  }
  return Object.freeze({
    chapterId,
    captainId,
    talismanId,
    squadIds: Object.freeze([...squadIds]),
    wallMaxHp,
    wallDmgReduce: 0,
    initSoulfire,
    bestiaryDmgMult: 1,
    fixedDt: ENTRUSTMENT_FIXED_DT,
    heroBonuses: Object.freeze(heroBonuses),
    heroStarPerks: Object.freeze(heroStarPerks),
    towerBonuses: Object.freeze(towerBonuses),
    talentBonuses: Object.freeze({
      soulfireMult: 1,
      extraRefreshes: 0,
      critRateBonus: 0,
      swapCdMult: 1,
      swapHasteBonus: 0,
      talismanRageGain: 0,
      bossDmgMult: 1,
    }),
  });
}

const CH1_BOSS_INTERRUPT = Object.freeze({
  challengeId: 'ch1_boss_interrupt',
  contentVersion: ENTRUSTMENT_CONTENT_VERSION,
  chapterId: 'ch1',
  chapterName: '枯井荒村',
  unlockChapterId: 'ch1',
  seed: 41001,
  title: '截断尸王蓄力',
  subtitle: '枯井荒村 · W1–W10 常驻镇煞委托',
  objectiveSummary: '在第 10 波实战打断百年尸王至少 1 轮蓄力红圈，并守住灵脉通关。',
  objectiveRules: '仅认可太上定身符（S01）或 Lv.3 镇尸铜钟对 W10 活体百年尸王未到期红圈的实际清除；同一轮蓄力的 2 处红圈计为 1 轮。被动结束、施法者死亡、过期、空放、W5 精英波或只建塔均不计入。',
  trialNotice: '本局采用固定 Lv.1 试用出战包，排除局外图鉴、科技、星级、装备与天赋差异；胜败仅写本机独立委托记录，不改写主线存档或奖励。',
  targetWave: 10,
  targetCasterType: 'boss',
  allowedSourceIds: Object.freeze([
    ENTRUSTMENT_SOURCE_IDS.TALISMAN_S01,
    ENTRUSTMENT_SOURCE_IDS.BELL_LV3,
  ]),
  loadoutSummary: Object.freeze({
    captainId: 'U01',
    squadIds: Object.freeze(['U01', 'U03', 'U05', 'U08']),
    talismanId: 'S01',
    talismanCharges: TALISMAN_CONFIGS.S01.count,
    wallMaxHp: 1500,
    initSoulfire: 40,
    freeRefreshes: 2,
    defaultAutoUlt: true,
    defaultSpeed: 1,
    maxHeroes: 3,
    maxTowers: 2,
  }),
  strategies: Object.freeze([
    Object.freeze({
      id: 's01_hold',
      name: '留符反制',
      summary: '红圈亮起时用符打断',
      detail: '右下塔基（slot 3）有魂火即建聚魂灯塔并逐级升满，W10 至少留 1 张太上定身符，确认百年尸王红圈出现后再施放。',
    }),
    Object.freeze({
      id: 'bell_lv3',
      name: '铜钟控线',
      summary: '让三级铜钟的脉冲赶上尸王蓄力',
      detail: '左下塔基（slot 2）优先建镇尸铜钟并升至 Lv.3（共 235 魂火，占 1 座机关位；注意镇尸铜钟是防御机关，不同于法宝镇魂铜铃）。其余魂火可留至 W9 再投右下聚魂灯塔；铜钟脉冲冷却 4.6s，需射程内有精英或 Boss 且场上存在蓄力红圈。',
    }),
  ]),
  trialModifiers: buildBaselineTrialModifiers({
    chapterId: 'ch1',
    captainId: 'U01',
    talismanId: 'S01',
    squadIds: ['U01', 'U03', 'U05', 'U08'],
    wallMaxHp: 1500,
    initSoulfire: 40,
  }),
});

export const ENTRUSTMENT_CHALLENGES = Object.freeze({
  [CH1_BOSS_INTERRUPT.challengeId]: CH1_BOSS_INTERRUPT,
});

export const ENTRUSTMENT_LIST = Object.freeze([CH1_BOSS_INTERRUPT]);

export function getEntrustmentChallenge(challengeId, contentVersion = null) {
  if (typeof challengeId !== 'string' || !Object.hasOwn(ENTRUSTMENT_CHALLENGES, challengeId)) {
    return null;
  }
  const challenge = ENTRUSTMENT_CHALLENGES[challengeId];
  if (contentVersion !== null && contentVersion !== undefined && challenge.contentVersion !== contentVersion) {
    return null;
  }
  return challenge;
}

export function getEntrustmentForChapter(chapterId) {
  return ENTRUSTMENT_LIST.find(item => item.chapterId === chapterId) ?? null;
}

export function isEntrustmentUnlocked(metaState, challenge) {
  if (!challenge || !metaState || typeof metaState !== 'object') return false;
  if (!Array.isArray(metaState.clearedChapters)) return false;
  return metaState.clearedChapters.includes(challenge.unlockChapterId);
}

/**
 * Returns a fresh deep-cloned modifiers snapshot for BattleEngine.reset or QA replay.
 * Never merges or reads user meta save progression.
 */
export function buildEntrustmentModifiers(challenge) {
  if (!challenge || !challenge.trialModifiers) return null;
  return structuredClone(challenge.trialModifiers);
}

export function formatEntrustmentSourceLabel(sourceId) {
  return ENTRUSTMENT_SOURCE_LABELS[sourceId] ?? String(sourceId || '未知来源');
}
