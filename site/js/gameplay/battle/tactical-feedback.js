export function createTacticalTelemetry() {
  return {
    telegraphsSpawned: 0,
    telegraphsInterrupted: 0,
    telegraphsCanceledPassive: 0,
    telegraphsHit: 0,
    telegraphWallDamage: 0,
    telegraphInterruptsBySource: { talisman: 0, bell: 0, hero: 0 },
    telegraphInterruptRecords: [],
    wallShieldGained: 0,
    wallShieldAbsorbed: 0,
    wallShieldAbsorbHits: 0,
    wallDamageTaken: 0,
    wallDamageBySource: { melee: 0, telegraph: 0, poison: 0, bolt: 0, taboo: 0 },
    tabooWallDrain: 0,
    tabooDrainById: {},
    reactionsTotal: 0,
    reactionsById: {},
    hazardsTriggered: { river_fog: 0, soul_gust: 0 },
    hazardsCountered: { river_fog: 0, soul_gust: 0 },
    hazardsUncountered: { river_fog: 0, soul_gust: 0 },
    hazardUncounteredSeconds: { river_fog: 0, soul_gust: 0 },
    talismanCasts: 0,
  };
}

export function recordTelegraphSpawned(tactical, count = 1) {
  if (tactical) tactical.telegraphsSpawned += count;
}

export function recordTelegraphInterrupted(tactical, source, count = 1) {
  if (!tactical || count <= 0) return;
  tactical.telegraphsInterrupted += count;
  const bySource = tactical.telegraphInterruptsBySource;
  bySource[source] = (bySource[source] ?? 0) + count;
}

export function recordTelegraphCanceledPassive(tactical, count = 1) {
  if (tactical) tactical.telegraphsCanceledPassive += count;
}

export function recordTelegraphHit(tactical) {
  if (tactical) tactical.telegraphsHit += 1;
}

export function recordWallDamage(tactical, damage, absorbed, source, fromTaboo) {
  if (!tactical) return;
  if (!fromTaboo && absorbed > 0) {
    tactical.wallShieldAbsorbed += absorbed;
    tactical.wallShieldAbsorbHits += 1;
  }
  if (damage <= 0) return;

  const bySource = tactical.wallDamageBySource;
  if (fromTaboo) {
    tactical.tabooWallDrain += damage;
    bySource.taboo += damage;
    if (source.startsWith('taboo_')) {
      const id = source.slice('taboo_'.length);
      const byId = tactical.tabooDrainById;
      byId[id] = (byId[id] ?? 0) + damage;
    }
    return;
  }
  tactical.wallDamageTaken += damage;
  bySource[source] = (bySource[source] ?? 0) + damage;
  if (source === 'telegraph') tactical.telegraphWallDamage += damage;
}

export function recordWallShieldGained(tactical, amount) {
  if (tactical) tactical.wallShieldGained += amount;
}

export function recordReaction(tactical, reaction) {
  if (!tactical) return;
  tactical.reactionsTotal += 1;
  const byId = tactical.reactionsById;
  byId[reaction.id] = (byId[reaction.id] ?? 0) + 1;
}

export function recordHazardTriggered(tactical, id, countered) {
  if (!tactical) return;
  tactical.hazardsTriggered[id] += 1;
  if (countered) recordHazardCountered(tactical, id);
  else tactical.hazardsUncountered[id] += 1;
}

export function recordHazardCountered(tactical, id) {
  if (tactical) tactical.hazardsCountered[id] += 1;
}

export function recordHazardUncounteredTick(tactical, id, dt) {
  if (tactical) tactical.hazardUncounteredSeconds[id] += dt;
}

export function recordTalismanCast(tactical) {
  if (tactical) tactical.talismanCasts += 1;
}

const CHAPTER_HAZARDS = {
  ch2: { id: 'river_fog', name: '阴河雾潮', counterType: 'lantern', counterName: '聚魂灯塔' },
  ch3: { id: 'soul_gust', name: '残桥阴风', counterType: 'censer', counterName: '寒阴香炉' },
};

const VICTORY_ADVICE = {
  ch1: '下一局挑战鬼渡阴河，留一个塔位给聚魂灯塔。',
  ch2: '下一局挑战奈何残桥，提前建寒阴香炉平息阴风。',
  ch3: '下一局换一位队长，试试不同的前排与元素搭配。',
};

export const REACTION_NAMES = Object.freeze({
  melt_shatter: '融煞爆汽',
  thunder_bind: '天雷拘魂',
  frost_crack: '寒电裂骨',
  soul_blaze: '业火焚魂',
});

function wallDefenseAdvice({ builtTowers = [], talismanCount = 0, heroesCount, maxHeroes }) {
  if (builtTowers.length === 0) return '开局在侧翼建一座寒阴香炉，用减速拖住鬼潮。';
  if (talismanCount > 0) return '下一局在鬼潮逼近灵脉时用掉一张镇魂符。';
  if (heroesCount < maxHeroes) return `遇到招募时先补足${maxHeroes}名灵将，搭配不同元素触发阴阳反应。`;
  return '把能长时间阻挡的灵将换到怪群最密的前排。';
}

export function buildSettlementAttribution(result = {}) {
  const {
    chapterId = 'ch1', victory, wave = 0, wavesCount, kills = 0, totalDamage = 0,
    wallHp = 0, wallMaxHp = 0, builtTowers = [], tactical = {},
  } = result;
  const {
    telegraphsHit = 0, telegraphsInterrupted = 0, telegraphWallDamage = 0,
    wallShieldAbsorbed = 0, wallDamageTaken = 0, tabooWallDrain = 0,
    reactionsTotal = 0, reactionsById = {}, hazardsCountered = {}, hazardsUncountered = {},
  } = tactical;
  const hazard = CHAPTER_HAZARDS[chapterId];
  const wallLeft = `灵脉剩余${wallHp}${wallMaxHp > 0 ? `/${wallMaxHp}` : ''}点`;
  const shieldFact = wallShieldAbsorbed > 0 ? `，护盾吸收${wallShieldAbsorbed}点伤害` : '';
  const combatSummary = `击败${kills}名敌人，累计造成${totalDamage}点伤害`;

  if (victory) {
    const advice = VICTORY_ADVICE[chapterId] ?? VICTORY_ADVICE.ch3;
    if (telegraphsInterrupted > 0) {
      return {
        fact: `主动清除${telegraphsInterrupted}处蓄力红圈${shieldFact}，${wallLeft}。`, advice,
        evidenceKey: 'telegraph_interrupt', evidence: { telegraphsInterrupted, wallShieldAbsorbed, wallHp, wallMaxHp },
      };
    }
    const countered = hazard ? hazardsCountered[hazard.id] ?? 0 : 0;
    if (countered > 0) {
      return {
        fact: `${hazard.name}被化解${countered}次，${wallLeft}。`, advice,
        evidenceKey: 'hazard_countered', evidence: { hazardId: hazard.id, count: countered, wallHp, wallMaxHp },
      };
    }
    if (wallShieldAbsorbed > 0) {
      return {
        fact: `护盾吸收${wallShieldAbsorbed}点伤害，${wallLeft}。`, advice,
        evidenceKey: 'wall_shield_absorbed', evidence: { wallShieldAbsorbed, wallHp, wallMaxHp },
      };
    }
    if (reactionsTotal > 0) {
      let reactionId;
      let count = 0;
      for (const id of Object.keys(REACTION_NAMES)) {
        if (reactionsById[id] > count) {
          reactionId = id;
          count = reactionsById[id];
        }
      }
      const top = reactionId ? `，其中${REACTION_NAMES[reactionId]}最多（${count}次）` : '';
      return {
        fact: `触发${reactionsTotal}次阴阳反应${top}。`, advice,
        evidenceKey: 'element_reaction', evidence: { reactionsTotal, reactionId, count },
      };
    }
    return {
      fact: `${wallLeft}，${combatSummary}。`, advice,
      evidenceKey: 'fallback_victory', evidence: { wallHp, wallMaxHp, kills, totalDamage },
    };
  }

  const uncountered = hazard ? hazardsUncountered[hazard.id] ?? 0 : 0;
  if (uncountered > 0 && !builtTowers.some(tower => tower.type === hazard.counterType)) {
    return {
      fact: `${hazard.name}有${uncountered}次未受克制。`, advice: `下次在${hazard.name}到来前建好${hazard.counterName}。`,
      evidenceKey: 'hazard_uncountered', evidence: { hazardId: hazard.id, count: uncountered },
    };
  }
  if (telegraphsHit > 0) {
    const interrupts = telegraphsInterrupted > 0 ? `，另清除${telegraphsInterrupted}处蓄力红圈` : '';
    const hitDetail = telegraphWallDamage > 0 ? `，造成${telegraphWallDamage}点灵脉伤害` : '（伤害已被护盾抵挡）';
    return {
      fact: `蓄力红圈命中${telegraphsHit}处${hitDetail}${interrupts}。`,
      advice: '看到红圈再用定身符，或用三级镇尸铜钟、石敢当大招打断蓄力。',
      evidenceKey: 'telegraph_hit', evidence: { telegraphsHit, telegraphWallDamage, telegraphsInterrupted },
    };
  }
  if (tabooWallDrain > 0 && (tabooWallDrain >= wallMaxHp * 0.25 || tabooWallDrain >= wallDamageTaken)) {
    return {
      fact: `禁忌绕过护盾扣去${tabooWallDrain}点灵脉，其他攻击造成${wallDamageTaken}点伤害。`,
      advice: '下次选高风险禁忌时，先建寒阴香炉控场，给主力争取清场时间。',
      evidenceKey: 'taboo_drain', evidence: { tabooWallDrain, wallDamageTaken },
    };
  }
  if (wallDamageTaken > 0 || wallShieldAbsorbed > 0) {
    const reactions = reactionsTotal > 0 ? `，并触发${reactionsTotal}次阴阳反应` : '';
    return {
      fact: `灵脉受敌袭损失${wallDamageTaken}点${shieldFact}${reactions}。`, advice: wallDefenseAdvice(result),
      evidenceKey: 'wall_breach', evidence: { wallDamageTaken, wallShieldAbsorbed, reactionsTotal },
    };
  }
  return {
    fact: `战至第${wave}${wavesCount ? `/${wavesCount}` : ''}波，${combatSummary}。`, advice: `战术建议：${wallDefenseAdvice(result)}`,
    evidenceKey: 'fallback_defeat', evidence: { wave, wavesCount, kills, totalDamage },
  };
}

const SHIELD_ULT_CUES = {
  U01: '傩面大招就绪：点底部头像立即为灵脉加盾',
  U02: '石敢当大招就绪：点底部头像加盾并震退鬼潮',
};

const TOWER_CUES = {
  censer: '魂火充足：点侧翼空塔基建「寒阴香炉」减速控场',
  bell: '魂火充足：点侧翼空塔基建「镇尸铜钟」震退防漏',
  lantern: '魂火充足：点侧翼空塔基建「聚魂灯塔」全队提速',
};

const DEFAULT_TOWER_ORDER = ['censer', 'bell', 'lantern'];
const FOG_TOWER_ORDER = ['lantern', 'censer', 'bell'];

export function evaluateFirstMinuteCue(engine, uiState = {}) {
  if (engine?.state !== 'playing' || !(engine.time > 0 && engine.time <= 60) || !engine.monsters?.length
    || uiState.alreadyShown || uiState.blocked || engine.telegraphs?.length > 0) return null;

  if (engine.autoUlt === false) {
    const ready = engine.heroes.filter(hero => !hero.dead && hero.rage >= 100);
    const captain = ready.find(hero => hero.id === engine.captainId);
    const shieldHero = captain && SHIELD_ULT_CUES[captain.id]
      ? captain : ready.find(hero => SHIELD_ULT_CUES[hero.id]);
    if (shieldHero) {
      return { kind: 'manual_ult_shield', text: SHIELD_ULT_CUES[shieldHero.id], actionType: 'ult', heroUid: shieldHero.uid };
    }
    const hero = captain ?? ready[0];
    if (hero) return { kind: 'manual_ult', text: `${hero.cfg.name}大招就绪：点底部头像主动释放`, actionType: 'ult', heroUid: hero.uid };
  }

  if (engine.getBuiltTowerCount() >= engine.maxTowers || !engine.towers.some(tower => !tower.type)) return null;
  const prepareForFog = engine.chapterId === 'ch2' && !engine.towers.some(tower => tower.type === 'lantern');
  const order = prepareForFog ? FOG_TOWER_ORDER : DEFAULT_TOWER_ORDER;
  const towerType = order.find(type => engine.soulfire >= engine.getTowerCost(type, 0));
  if (towerType) {
    const text = prepareForFog && towerType === 'lantern'
      ? '魂火充足：点侧翼空塔基建「聚魂灯塔」提速并备战雾潮' : TOWER_CUES[towerType];
    return { kind: 'build_tower', text, actionType: 'tower', towerType };
  }
  return null;
}
