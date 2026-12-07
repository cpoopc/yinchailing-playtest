import { getAllMonsterConfigs, getChapter, MONSTER_BESTIARY } from './chapters.js';
import { TOWER_CONFIGS } from './config.js';
import { getMonsterSpeedMult, HERO_PROJECTILE_PROFILES, initMonsterTraitState } from '../gameplay/battle/combat-mechanics.js';

const monsterConfigs = getAllMonsterConfigs();
// Keep this display cadence aligned with resolveMonsterHitModifiers.
const zombieBlockCycle = 3;
const { frostShell: initialWaterShield } = initMonsterTraitState({ type: 'drowned' });
const trait = (icon, label, tone) => ({ icon, label, tone });

const monsterDetails = {
  ghost: {
    traits: [trait('⚡', '残血疾走', 'jade')],
    briefTip: '游魂残血时会加速，用群攻和减速拦截。',
    recommendHeroes: ['U03', 'U04'], recommendTowers: ['censer'],
  },
  zombie: {
    traits: [trait('🛡', `${zombieBlockCycle}次直射格挡`, 'gold')],
    briefTip: '每第三次直射或易伤命中触发格挡，换穿透或天降输出。',
    counter: '用判官穿透或钟馗天降绕过格挡。钟馗破甲和破煞锥可削弱重甲。',
    recommendHeroes: ['U06', 'U07'], recommendTowers: [],
  },
  assassin: {
    traits: [trait('💨', '首击闪避', 'rose'), trait('🗡', '绕后切入', 'rose')],
    briefTip: '画皮鬼闪避首发普通直射，首次遇到前排时会绕过阻挡。',
    counter: '用高抛、弹射或穿透绕开闪避。用镇尸铜钟震退，或用定身符争取灵脉前的输出时间。',
    recommendHeroes: ['U03', 'U04', 'U06'], recommendTowers: ['bell'],
  },
  plague: {
    traits: [trait('☠', '亡语毒瘴', 'jade')],
    briefTip: '瘟鬼死后留下毒圈，尽早远离灵脉击杀。',
    recommendHeroes: ['U06', 'U07'], recommendTowers: ['censer'],
  },
  elite: {
    traits: [trait('🎯', '蓄力轰击灵脉', 'violet')],
    briefTip: '煞尸蓄力轰击灵脉，红圈亮起时用 Lv.3 镇尸铜钟或定身符打断。',
    recommendHeroes: ['U06', 'U07'], recommendTowers: ['bell'],
  },
  boss: {
    traits: [trait('🔥', '半血狂暴', 'red'), trait('🎯', '灵脉双重轰击', 'red')],
    briefTip: '尸王半血狂暴，用 Lv.3 镇尸铜钟或定身符打断「血煞陨落」。',
    recommendHeroes: ['U06', 'U07'], recommendTowers: ['bell'],
  },
  drowned: {
    traits: [trait('🧊', `${initialWaterShield}层水盾`, 'cyan'), trait('🌫', '亡语霜雾', 'cyan')],
    briefTip: '用高频攻击打掉水盾，尽早击杀以免霜雾拖慢前排。',
    counter: '用火狐仙的高频攻击消耗水盾。在渡口上游提前击杀，或用聚魂灯塔的攻速增益缓冲霜雾。',
    recommendHeroes: ['U09', 'U04'], recommendTowers: ['lantern'],
  },
  bride: {
    traits: [trait('🏮', '远程灵弹', 'rose'), trait('🎯', monsterConfigs.bride.telegraph.label, 'rose')],
    briefTip: '鬼新娘向灵脉发射灵弹，前排限时阻挡可延缓射击，咒印可打断。',
    recommendHeroes: ['U06', 'U07'], recommendTowers: ['bell'],
  },
  ferryman: {
    traits: [
      trait('🌊', '二阶水幕', 'cyan'), trait('🌫', '怒潮雾涌', 'cyan'),
      trait('🎯', monsterConfigs.ferryman.phases[1].telegraph.label, 'cyan'),
    ],
    briefTip: '渡魂使半血唤起水幕和雾潮，用穿透输出，再用铜钟或定身符打断双灯。',
    counter: '用聚魂灯塔驱雾，用穿透或天降绕过二阶水幕。「双灯锁魂」红圈亮起时，用 Lv.3 镇尸铜钟或定身符打断。',
    recommendHeroes: ['U06', 'U07'], recommendTowers: ['lantern', 'bell'],
  },
  bridge_thrall: {
    traits: [trait('⛓', '残桥先锋', 'gold')],
    briefTip: '建造寒阴香炉平息阴风，再用群攻清理缚魂。',
    recommendHeroes: ['U03', 'U04'], recommendTowers: ['censer'],
  },
  bridge_warden: {
    traits: [trait('🎯', monsterConfigs.bridge_warden.telegraph.label, 'rose')],
    briefTip: '断桥守卒蓄力砸向灵脉，红圈亮起时用 Lv.3 镇尸铜钟或定身符打断。',
    recommendHeroes: ['U06', 'U07'], recommendTowers: ['bell'],
  },
  bridge_judge: {
    traits: [
      trait('⛓', '召来缚魂', 'gold'),
      trait('🎯', monsterConfigs.bridge_judge.phases[1].telegraph.label, 'red'),
    ],
    briefTip: '镇桥使半血后召来更多缚魂，并蓄力轰击两处灵脉。保留定身符打断双圈。',
    recommendHeroes: ['U04', 'U07'], recommendTowers: ['censer', 'bell'],
  },
};

export const MONSTER_GUIDANCE_MAP = Object.fromEntries(MONSTER_BESTIARY.map(
  ({ id, sprite, tier, tag, counter }) => [id, {
    id, name: monsterConfigs[id].name, sprite, tier, tag, counter, ...monsterDetails[id],
  }],
));

const bestiaryById = Object.fromEntries(MONSTER_BESTIARY.map(entry => [entry.id, entry]));

export function getChapterMonsterGuide(chapterId = 'ch1', seenMonsters = []) {
  const seen = new Set(seenMonsters);
  return getChapter(chapterId).monsterIds.map(id => ({
    ...bestiaryById[id], ...MONSTER_GUIDANCE_MAP[id], encountered: seen.has(id),
  }));
}

const profilesByKind = new Map();
for (const [heroId, { kind, label, bypassBlock }] of Object.entries(HERO_PROJECTILE_PROFILES)) {
  if (!profilesByKind.has(kind)) profilesByKind.set(kind, { kind, label, heroIds: [], bypassBlock });
  profilesByKind.get(kind).heroIds.push(heroId);
}

const projectileTips = {
  bypass: '绕过行尸格挡、画皮鬼首击闪避与渡魂使二阶水幕。',
  direct: '会遇格挡、首击闪避和水幕。用高频攻击消耗水盾，或搭配穿透和破甲。',
  debuff: '会遇格挡和水幕，可穿过首击闪避。施加易伤后搭配穿透或破甲输出。',
};
const towerTips = {
  censer: '群体减速，压制游魂残血疾走。在奈何残桥可平息阴风。',
  lantern: '驱散阴河雾潮，用攻速增益缓冲水鬼霜雾。',
  bell: '震退画皮鬼。Lv.3 范围内有精英或 Boss 时可打断蓄力。',
};

export const PROJECTILE_COUNTER_MATRIX = {
  bypassGroup: [...profilesByKind.values()].filter(row => row.bypassBlock).map(
    ({ kind, label, heroIds }) => ({ kind, label, heroIds, desc: projectileTips.bypass }),
  ),
  blockedGroup: [...profilesByKind.values()].filter(row => !row.bypassBlock).map(
    ({ kind, label, heroIds }) => ({ kind, label, heroIds, desc: projectileTips[kind] }),
  ),
  towerCounters: Object.entries(towerTips).map(([id, counter]) => ({
    id, name: TOWER_CONFIGS[id].name, icon: TOWER_CONFIGS[id].icon, counter,
  })),
};

const status = (id, name, icon, tone, desc, counter) => ({ id, name, icon, tone, desc, counter });
const riverFog = status('river_fog', '阴河雾潮', '🌫', 'cyan',
  '雾潮加快敌方移速，降低我方攻速。', '建造聚魂灯塔驱散雾潮。');
const soulGust = status('soul_gust', '残桥阴风', '💨', 'gold',
  '阴风提高敌方移速，降低灵将攻速。', '建造寒阴香炉平息阴风。');
const elementReaction = status('element_reaction', '阴阳元素反应', '✨', 'violet',
  '灵将与寒阴香炉自带火/霜/雷/魂印记，不同元素碰撞自动触发：火+霜融煞破甲、雷+魂天雷弹射定身、霜+雷寒电易伤、火+魂业火焚魂。',
  '混搭不同元素灵将或建寒阴香炉，即可全程自动连环引爆。');

export const STATUS_EFFECT_GLOSSARY = {
  enemyTraits: [
    status('block', '格挡', '🛡', 'gold', '行尸每第三次受到直射或易伤命中时减免该次伤害。', '用穿透、高抛等克制攻击绕过格挡。'),
    status('dodge', '闪避', '💨', 'rose', '画皮鬼闪避首次普通直射命中。', '用高抛、弹射、穿透或大招命中。'),
    status('frost_shell', '水盾', '🧊', 'cyan', '水鬼开场带水盾，每次命中减伤并消耗一层。', '用高频攻击消耗水盾。'),
    status('low_hp_sprint', '残血疾走', '⚡', 'jade', '游魂残血时移动加快。', towerTips.censer),
    status('poison_pool', '亡语毒瘴', '☠', 'jade', '瘟鬼死亡后留下毒圈，毒圈触及灵脉时持续腐蚀。', monsterDetails.plague.briefTip),
    status('frost_mist', '亡语霜雾', '🌫', 'cyan', '水鬼死亡后释放霜雾，降低范围内前排灵将攻速。', '提前击杀水鬼，或用聚魂灯塔的攻速增益缓冲霜雾。'),
    status('water_curtain', '二阶水幕', '🌊', 'cyan', '渡魂使进入二阶后减免直射和易伤攻击的伤害。', '用穿透、天降等克制攻击绕过水幕。'),
  ],
  chapterHazards: [
    riverFog,
    status('flank_current', '渡口暗流', '🌊', 'cyan', '阴河中间波次的水鬼从左右侧翼突袭。', '用寒阴香炉减速，优先清理靠近防线的水鬼。'),
    soulGust,
    elementReaction,
  ],
  heroDebuffs: [
    status('soul_hook', '勾魂', '⛓', 'violet', '勾魂标记叠满时处决普通或精英邪祟，或对 Boss 造成真实伤害。', '用阴司灵将集中叠加勾魂标记。'),
    status('burn', '灼烧', '🔥', 'red', '灼烧层数造成持续伤害。', '用火狐仙和孟婆维持灼烧。'),
    status('armor_break', '破甲', '🛡', 'gold', '破甲降低邪祟防御。', '让钟馗先破甲，再集中攻击重甲目标。'),
    status('vuln', '易伤', '✦', 'violet', '易伤提高邪祟受到的常规伤害。', '让黑无常挂易伤，再集中输出。'),
    status('stun', '定身', '符', 'gold', '定身限制邪祟行动，并可打断蓄力。', '见蓄力红圈时用定身符打断，或趁定身窗口输出。'),
    status('slow', '减速', '💨', 'jade', '减速降低邪祟移动速度。', '用寒阴香炉给后排争取输出时间。'),
    status('freeze', '冰冻', '❄', 'cyan', '冰冻期间邪祟停止移动和普通攻击。', '用孟婆的绝情冰泉控制非 Boss 目标。'),
    status('fear', '恐惧', '纸', 'violet', '恐惧使邪祟后退。', '用进阶纸扎法师的纸人争取输出时间。'),
    status('attack_slow', '攻速降低', '⌛', 'cyan', '攻速降低会减慢邪祟啃咬灵脉的节奏。', '配合前排拦截，给后排争取输出时间。'),
  ],
};

export function getEncounterIntel(kind, id, options = {}) {
  const countered = Boolean(options?.countered);
  if (kind === 'monster' && id !== 'ghost' && Object.hasOwn(MONSTER_GUIDANCE_MAP, id)) {
    const { name, sprite, briefTip, traits } = MONSTER_GUIDANCE_MAP[id];
    return { key: `${kind}:${id}`, kind, id, title: name, sprite, summary: briefTip,
      targetTab: 'monsters', targetId: id, tone: traits[0].tone };
  }
  if (kind === 'hazard' && id === riverFog.id) {
    if (countered) {
      return {
        key: `${kind}:${id}`, kind, id, title: `${riverFog.name} · 已驱散`,
        sprite: './assets/sprites/tower_lantern.png',
        summary: '已建聚魂灯塔，雾潮已被驱散，敌方移速与我方攻速不受影响。',
        targetTab: 'status', targetId: id, tone: 'jade', countered: true,
      };
    }
    return { key: `${kind}:${id}`, kind, id, title: riverFog.name, sprite: './assets/sprites/tower_lantern.png',
      summary: `${riverFog.desc}${riverFog.counter}`, targetTab: 'status', targetId: id, tone: riverFog.tone };
  }
  if (kind === 'hazard' && id === soulGust.id) {
    if (countered) {
      return {
        key: `${kind}:${id}`, kind, id, title: `${soulGust.name} · 已平息`,
        sprite: './assets/sprites/tower_censer.png',
        summary: '已建寒阴香炉，阴风已被平息，敌方移速与灵将攻速不受影响。',
        targetTab: 'status', targetId: id, tone: 'jade', countered: true,
      };
    }
    return { key: `${kind}:${id}`, kind, id, title: soulGust.name, sprite: './assets/sprites/tower_censer.png',
      summary: `${soulGust.desc}${soulGust.counter}`, targetTab: 'status', targetId: id, tone: soulGust.tone };
  }
  if (kind === 'hazard' && id === elementReaction.id) {
    return { key: `${kind}:${id}`, kind, id, title: elementReaction.name, sprite: './assets/skills/elem_thunder.png',
      summary: `${elementReaction.desc}`, targetTab: 'status', targetId: id, tone: elementReaction.tone };
  }
  return null;
}

export function describeMonsterInstance(monster) {
  if (!monster || !Object.hasOwn(MONSTER_GUIDANCE_MAP, monster.type)) return null;
  const { uid, type, cfg = monsterConfigs[type], hp, maxHp } = monster;
  const { name, counter } = MONSTER_GUIDANCE_MAP[type];
  const tags = [];
  const add = (label, tone) => tags.push({ label, tone });
  if (monster.frostShell > 0) add(`水盾 x${monster.frostShell}`, 'cyan');
  if (monster.dodgeCharges > 0) add('首击闪避就绪', 'rose');
  if (type === 'zombie') add(`格挡计数 ${(monster.directHitCounter ?? 0) % zombieBlockCycle}/${zombieBlockCycle}`, 'gold');
  if (type === 'ghost' && getMonsterSpeedMult(monster) > 1) add('残血疾走', 'jade');
  if (type === 'boss' && monster.enraged) add('狂暴', 'red');
  if (type === 'ferryman' && monster.enraged) add('二阶水幕', 'cyan');
  if (type === 'bridge_judge' && monster.enraged) add('镇桥二阶段', 'red');
  if (monster.soulMarks > 0) add(`勾魂 x${monster.soulMarks}`, 'violet');
  if (monster.burnStacks > 0) add(`灼烧 x${monster.burnStacks}`, 'red');
  if (monster.slowTimer > 0) add('减速', 'jade');
  if (monster.defShredTimer > 0) add('破甲', 'gold');
  if (monster.vulnTimer > 0) add('易伤', 'violet');
  if (monster.stunTimer > 0) add('定身', 'gold');
  if (monster.freezeTimer > 0) add('冰冻', 'cyan');
  if (monster.fearTimer > 0) add('恐惧', 'violet');
  if (monster.atkSlowTimer > 0) add('攻速降低', 'cyan');
  return { id: uid, type, name, hp, maxHp, isBoss: Boolean(cfg.isBoss), isElite: Boolean(cfg.isElite), tags, counter };
}
