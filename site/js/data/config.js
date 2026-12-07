// 《阴差令》MVP 核心配置表（与 docs/02~05 完全对齐）

export const FACTIONS = {
  yinsi: { id: 'yinsi', name: '阴司', color: '#70b5ff', iconImg: './assets/skills/faction_yinsi.png', desc2: '攻击附【勾魂】，满5层斩杀小怪/Boss 6%真伤', desc3: '满3层触发，触发时回复灵脉1%生命' },
  minghuo: { id: 'minghuo', name: '冥火', color: '#ff7b47', iconImg: './assets/skills/faction_minghuo.png', desc2: '灼烧目标死亡尸爆15%最大生命', desc3: '尸爆范围扩至2.2格，必暴击并传染灼烧' },
  xiangxi: { id: 'xiangxi', name: '湘西', color: '#4de2a8', iconImg: './assets/skills/faction_xiangxi.png', desc2: '湘西灵将阻挡时有15%概率定身1s', desc3: '定身概率30%，召唤物继承35%属性' },
  daomen: { id: 'daomen', name: '道门', color: '#f0c85a', iconImg: './assets/skills/faction_daomen.png', desc2: '回怒+15%，普攻12%概率落雷(80%)', desc3: '落雷25%并弹射2目标，暴伤+35%' },
};

export const HERO_CONFIGS = {
  U01: {
    id: 'U01', name: '傩面武士', short: '傩面', rarity: 'R', faction: 'xiangxi', role: 'tank', row: 'front',
    hp: 1600, atk: 45, def: 45, aspd: 0.8, range: 2.65, block: 6, color: '#3cb371',
    ultName: '请神上身', desc: '前排破甲充能：拦截挂25%破甲+全队回怒，贴身斩煞+40%，开大加灵脉护盾并识破画皮绕后',
    evoA: { id: 'U01_A', name: '荆棘傩舞', desc: '傩阵期间，阻挡反击伤害翻倍' },
    evoB: { id: 'U01_B', name: '不灭金身', desc: '大招灵脉护盾升至14%，期间每秒回复灵脉1.5%生命' },
  },
  U02: {
    id: 'U02', name: '石敢当', short: '石敢当', rarity: 'SR', faction: 'daomen', role: 'tank', row: 'front',
    hp: 1900, atk: 38, def: 60, aspd: 0.7, range: 2.55, block: 8, color: '#d4a94e',
    ultName: '泰山压顶', desc: '前排镇墙铁壁：完全死拦8敌(6.4s)突破后附4s 55%寒铁重压，大招震断全屏蓄力并套15%灵脉护盾',
    evoA: { id: 'U02_A', name: '移山填海', desc: '大招击退距离翻倍，额外造成120%碰撞伤害' },
    evoB: { id: 'U02_B', name: '聚灵石碑', desc: '每次大招回复镇魂灵脉3%生命' },
  },
  U03: {
    id: 'U03', name: '孟婆', short: '孟婆', rarity: 'SR', faction: 'minghuo', role: 'mage', row: 'back',
    hp: 780, atk: 72, def: 18, aspd: 0.9, range: 4.8, block: 2, color: '#e86a3a',
    ultName: '奈何沸腾', desc: '后排AOE灼烧：大招召唤减速灼烧汤池',
    evoA: { id: 'U03_A', name: '业火焚魂', desc: '灼烧上限升至6层，叠满立即引爆260%范围伤' },
    evoB: { id: 'U03_B', name: '绝情冰泉', desc: '汤池减速升至60%，停留每2秒冰冻1.0s' },
  },
  U04: {
    id: 'U04', name: '白无常', short: '白无常', rarity: 'SR', faction: 'yinsi', role: 'mage', row: 'back',
    hp: 720, atk: 68, def: 15, aspd: 1.1, range: 4.8, block: 2, color: '#d9e6f5',
    ultName: '索命无常', desc: '后排弹射群攻：普攻弹射，大招直线贯穿挂勾魂',
    evoA: { id: 'U04_A', name: '千魂链', desc: '普攻弹射次数+3且不衰减' },
    evoB: { id: 'U04_B', name: '招财进宝', desc: '击杀15%掉额外魂火，大招命中全队回怒+10' },
  },
  U05: {
    id: 'U05', name: '纸扎法师', short: '纸扎', rarity: 'R', faction: 'xiangxi', role: 'mage', row: 'back',
    hp: 750, atk: 62, def: 16, aspd: 0.85, range: 4.6, block: 2, color: '#78e0b8',
    ultName: '纸人抬轿', desc: '后排召唤自爆：召唤自爆纸人恐惧清场',
    evoA: { id: 'U05_A', name: '阴兵过境', desc: '大招纸人+2，爆炸后留下持续3s阴火' },
    evoB: { id: 'U05_B', name: '替身草人', desc: '场上每有纸人，湘西灵将攻速 +10%（最多计5个）' },
  },
  U06: {
    id: 'U06', name: '判官', short: '判官', rarity: 'SSR', faction: 'yinsi', role: 'marksman', row: 'back',
    hp: 680, atk: 115, def: 14, aspd: 0.95, range: 5.8, block: 2, color: '#ff5252',
    ultName: '一笔勾销', desc: '后排斩杀主C：朱砂死字高额斩杀并溅射溢出伤',
    evoA: { id: 'U06_A', name: '连笔判死', desc: '大招斩杀后无消耗连斩（每波最多3次）' },
    evoB: { id: 'U06_B', name: '墨染幽冥', desc: '普攻穿透2名敌人，生死簿叠层翻倍' },
  },
  U07: {
    id: 'U07', name: '钟馗', short: '钟馗', rarity: 'SSR', faction: 'daomen', role: 'marksman', row: 'back',
    hp: 820, atk: 105, def: 22, aspd: 1.0, range: 5.4, block: 2, color: '#f5b942',
    ultName: '天师降魔阵', desc: '后排破甲Boss杀手：普攻破甲，大招5道天雷轰杀高血目标',
    evoA: { id: 'U07_A', name: '九霄神雷', desc: '天雷增至8道，30%概率麻痹0.8s' },
    evoB: { id: 'U07_B', name: '吞鬼化煞', desc: '击杀精英/Boss或每波结束攻击永久+12%（上限5层）' },
  },
  U08: {
    id: 'U08', name: '黑无常', short: '黑无常', rarity: 'SR', faction: 'yinsi', role: 'support', row: 'back',
    hp: 880, atk: 55, def: 24, aspd: 1.0, range: 4.8, block: 2, color: '#6b7899',
    ultName: '阴差借道', desc: '后排光环辅助：易伤破防，大招全队加攻速/攻击/回怒',
    evoA: { id: 'U08_A', name: '百鬼夜行', desc: '大招覆盖全图，期间友军普攻必附1层勾魂' },
    evoB: { id: 'U08_B', name: '噬魂夺魄', desc: '易伤敌人死亡时为最低血量灵将回血8%' },
  },
  U09: {
    id: 'U09', name: '火狐仙', short: '火狐仙', rarity: 'SSR', faction: 'minghuo', role: 'marksman', row: 'back',
    hp: 660, atk: 98, def: 12, aspd: 1.25, range: 5.2, block: 2, color: '#ff5d8f',
    ultName: '九尾焚天', desc: '后排高频暴击主C：暴击挂灼烧，大招9团狐火轰炸',
    evoA: { id: 'U09_A', name: '尾焰连珠', desc: '普攻发2枚狐火，大招增至14团狐火' },
    evoB: { id: 'U09_B', name: '噬炎妖火', desc: '大招命中满层灼烧直接触发12%最大生命尸爆' },
  },
};

export const TOWER_CONFIGS = {
  censer: {
    id: 'censer', name: '寒阴香炉', icon: '💨', color: '#5ecbff',
    costs: [40, 65, 100],
    dmg: [14, 24, 38],
    slow: [0.45, 0.58, 0.70],
    cd: 0.75,
    range: 3.5,
    desc: '控场减速：阴雾范围减速并附寒伤',
  },
  lantern: {
    id: 'lantern', name: '聚魂灯塔', icon: '🏮', color: '#4de2a8',
    costs: [45, 75, 115],
    aspdBuff: [0.15, 0.24, 0.35],
    ragePerTick: [8, 12, 16],
    cd: 4.0,
    range: 4.5,
    desc: '充能辅助：提升全队攻速并定时回怒',
  },
  bell: {
    id: 'bell', name: '镇尸铜钟', icon: '🔔', color: '#e69b50',
    costs: [45, 75, 115],
    dmg: [45, 75, 115],
    knockback: [0.9, 1.3, 1.8],
    cd: 4.6,
    range: 3.6,
    desc: '防漏打断：震退鬼潮，Lv.3可震断蓄力',
  },
};

export const TALISMAN_CONFIGS = {
  S01: { id: 'S01', name: '太上定身符', short: '定身符', iconImg: './assets/skills/talisman_S01.png', desc: '打断灵脉蓄力，全屏非Boss定身3.5s，Boss减速60%', cd: 20, count: 2 },
  S02: { id: 'S02', name: '九霄五雷符', short: '五雷符', iconImg: './assets/skills/talisman_S02.png', desc: '全屏降雷造成280真实伤害并麻痹1s', cd: 20, count: 2 },
  S03: { id: 'S03', name: '长生回春符', short: '回春符', iconImg: './assets/skills/talisman_S03.png', desc: '灵脉回血20%，全体英雄回血50%并+30怒气', cd: 20, count: 2 },
  S04: { id: 'S04', name: '招财聚魂符', short: '聚魂符', iconImg: './assets/skills/talisman_S04.png', desc: '立刻获60魂火，10s内全队攻速+40%且经验+50%', cd: 20, count: 2 },
};

export const MONSTER_CONFIGS = {
  ghost: { id: 'ghost', name: '游魂', hp: 260, atk: 42, def: 5, speed: 0.62, exp: 10, fire: 2, radius: 13, color: '#7be3d0' },
  zombie: { id: 'zombie', name: '僵硬行尸', hp: 780, atk: 68, def: 32, speed: 0.40, exp: 22, fire: 5, radius: 16, color: '#7a8a68' },
  assassin: { id: 'assassin', name: '画皮鬼', hp: 460, atk: 88, def: 12, speed: 0.96, exp: 18, fire: 4, radius: 13, color: '#e85d9e', dashBack: true },
  plague: { id: 'plague', name: '瘟鬼', hp: 520, atk: 52, def: 12, speed: 0.56, exp: 20, fire: 4, radius: 14, color: '#9ed945', poisonPool: true },
  elite: { id: 'elite', name: '千年煞尸', hp: 3800, atk: 135, def: 42, speed: 0.36, exp: 80, fire: 25, radius: 22, color: '#c480ff', isElite: true },
  boss: { id: 'boss', name: '百年尸王', hp: 20000, atk: 220, def: 56, speed: 0.31, exp: 0, fire: 0, radius: 30, color: '#ff3b3b', isBoss: true },
};

export const EXP_THRESHOLDS = [100, 160, 240, 320, 400, 480, 560, 660, 780, 920];

export const WAVES = [
  { wave: 1, duration: 15, spawns: [{ type: 'ghost', count: 12 }] },
  { wave: 2, duration: 18, spawns: [{ type: 'ghost', count: 14 }, { type: 'zombie', count: 2 }] },
  { wave: 3, duration: 20, spawns: [{ type: 'ghost', count: 16 }, { type: 'zombie', count: 4 }] },
  { wave: 4, duration: 22, spawns: [{ type: 'ghost', count: 14 }, { type: 'zombie', count: 3 }, { type: 'assassin', count: 4 }] },
  { wave: 5, duration: 22, spawns: [{ type: 'ghost', count: 16 }, { type: 'zombie', count: 2 }, { type: 'assassin', count: 3 }, { type: 'plague', count: 3 }, { type: 'elite', count: 1 }] },
  { wave: 6, duration: 24, spawns: [{ type: 'ghost', count: 18 }, { type: 'zombie', count: 4 }, { type: 'assassin', count: 4 }, { type: 'plague', count: 3 }] },
  { wave: 7, duration: 24, spawns: [{ type: 'ghost', count: 24 }, { type: 'zombie', count: 6 }, { type: 'plague', count: 4 }] },
  { wave: 8, duration: 26, spawns: [{ type: 'ghost', count: 22 }, { type: 'zombie', count: 4 }, { type: 'assassin', count: 6 }, { type: 'plague', count: 6 }] },
  { wave: 9, duration: 28, spawns: [{ type: 'ghost', count: 30 }, { type: 'zombie', count: 8 }, { type: 'assassin', count: 6 }, { type: 'plague', count: 6 }] },
  { wave: 10, duration: 26, spawns: [{ type: 'boss', count: 1 }, { type: 'ghost', count: 22 }, { type: 'zombie', count: 6 }, { type: 'assassin', count: 5 }, { type: 'plague', count: 4 }] },
];

export const BUFF_CARDS = [
  { id: 'B01', name: '厉鬼磨牙', rarity: 'white', maxStack: 5, desc: '全体灵将攻击力 +12%' },
  { id: 'B02', name: '急急如律令', rarity: 'white', maxStack: 4, desc: '全体灵将攻速 +15%' },
  { id: 'B03', name: '朱砂开锋', rarity: 'blue', maxStack: 3, desc: '全体暴击率 +12%，暴击伤害 +25%' },
  { id: 'B04', name: '破煞锥', rarity: 'blue', maxStack: 2, desc: '全体攻击无视目标 25% 防御' },
  { id: 'B05', name: '连环符箭', rarity: 'purple', maxStack: 2, desc: '射手普攻有 30% 概率额外发射 1 次（60%伤）' },
  { id: 'B06', name: '痛打落水鬼', rarity: 'blue', maxStack: 2, desc: '对生命低于 40% 的敌人伤害 +35%' },
  { id: 'B07', name: '业力清算', rarity: 'gold', maxStack: 1, desc: '全体最终伤害 +25%，对精英与 Boss 额外 +20%' },
  { id: 'B08', name: '镇宅石狮', rarity: 'white', maxStack: 4, desc: '前排生命值 +20%，防御 +15' },
  { id: 'B09', name: '续命长明灯', rarity: 'blue', maxStack: 2, desc: '立刻回复灵脉 20% 生命，每波结束额外回 5%' },
  { id: 'B10', name: '金光护体咒', rarity: 'blue', maxStack: 2, desc: '每波开始全体获 18% 最大生命护盾（12s）' },
  { id: 'B11', name: '招魂铃响', rarity: 'blue', maxStack: 2, desc: '前排限时阻挡时长 +25%，全队攻速 +8%' },
  { id: 'B12', name: '荆棘符甲', rarity: 'purple', maxStack: 1, desc: '前排阻挡时反击，造成敌人攻击力 35% 的伤害，并使其攻速降低 25%（3s）' },
  { id: 'B13', name: '替死纸人', rarity: 'gold', maxStack: 1, desc: '灵脉首次致命伤免疫，清屏小怪并回血 30%' },
  { id: 'B14', name: '聚阴香火', rarity: 'white', maxStack: 3, desc: '引魂条经验获取 +20%' },
  { id: 'B15', name: '请神上香', rarity: 'blue', maxStack: 3, desc: '全体灵将回怒效率 +25%' },
  { id: 'B16', name: '开坛斗法', rarity: 'purple', maxStack: 1, desc: '每波开始全体灵将立刻获 45 点怒气' },
  { id: 'B17', name: '寒阴阵眼', rarity: 'blue', maxStack: 2, desc: '全场敌人移速永久降低 15%' },
  { id: 'B18', name: '定身黄符', rarity: 'purple', maxStack: 2, desc: '每 15s 自动定身 3 名敌人 2.5s' },
];

export const FACTION_CARDS = [
  { id: 'F01', faction: 'yinsi', minCount: 2, name: '勾魂索命', rarity: 'blue', maxStack: 1, desc: '【勾魂】触发时向周围 2 格扩散 1 层勾魂' },
  { id: 'F02', faction: 'yinsi', minCount: 1, name: '幽都敕令', rarity: 'purple', maxStack: 1, desc: '阴司大招后 6s 暴击 +30%，大招伤害 +25%' },
  { id: 'F03', faction: 'minghuo', minCount: 1, name: '尸油助燃', rarity: 'blue', maxStack: 2, desc: '【冥火灼烧】伤害 +50%，持续时间 +2s' },
  { id: 'F04', faction: 'minghuo', minCount: 2, name: '幽冥炼狱', rarity: 'purple', maxStack: 1, desc: '尸爆原地留下 4s 冥火区（每秒60%伤）' },
  { id: 'F05', faction: 'xiangxi', minCount: 2, name: '赶尸铃', rarity: 'blue', maxStack: 1, desc: '湘西触发定身时回血 8% 并获 10 怒气' },
  { id: 'F06', faction: 'xiangxi', minCount: 1, name: '百纸夜行', rarity: 'purple', maxStack: 1, desc: '召唤纸人爆炸伤害翻倍，爆炸范围 +40%' },
  { id: 'F07', faction: 'daomen', minCount: 2, name: '五雷正法', rarity: 'blue', maxStack: 2, desc: '阵营落雷伤害 +60%，并附带 0.6s 麻痹' },
  { id: 'F08', faction: 'daomen', minCount: 1, name: '天师借法', rarity: 'purple', maxStack: 1, desc: '道门暴击时为随机 1 名道门队友回 12 怒气' },
];

export const T04_WALL_DRAIN = Object.freeze({ interval: 4, maxHpRatio: 0.01, minWallHp: 1 });

export const TABOO_CARDS = [
  { id: 'T01', name: '鬼门大开', pro: '引魂经验 +60%，魂火掉落 +45%', con: '怪物移速 +25%，且血量 +25%' },
  { id: 'T02', name: '以血饲剑', pro: '全体灵将攻击力 +55%', con: '立即扣除灵脉 30% 当前生命，且本局灵脉禁疗' },
  { id: 'T03', name: '十殿借兵', pro: '场上灵将上限 3 → 4 人', con: '后续敌人生命值 +25%' },
  { id: 'T04', name: '燃魂续灯', pro: '全体攻速 +50%，回怒 +40%', con: '选牌后每累计 4 秒战斗消耗 1% 最大灵脉生命（不被灵脉护盾抵销，最低留 1 血）' },
  { id: 'T05', name: '阴兵借道', pro: '任意大招触发全屏阴雷（180%均攻）', con: '全体灵将无法暴击' },
  { id: 'T06', name: '请神入魔', pro: '攻击最高的主C攻击 +80% 并吸血 15%', con: '其余灵将攻击力 -30%' },
  { id: 'T08', name: '乱葬荒冢', pro: '所有控制效果持续时间翻倍', con: '镇魂灵脉最大生命减半' },
];

export const ARTIFACT_CARDS = [
  { id: 'A01', name: '百年桃木剑', desc: '每 8s 自动斩击最高血量敌人，造成 12% 当前生命真伤（对Boss上限600）' },
  { id: 'A02', name: '镇魂铜铃', desc: '敌人进入前排 1.5 格内自动震退并眩晕 1.5s（10s冷却）' },
  { id: 'A03', name: '引魂灯笼', desc: '每击杀 20 怪全体攻击永久 +4%（上限 10 层）' },
  { id: 'A04', name: '青铜八卦镜', desc: '灵脉受击时反弹全屏 350 伤害并眩晕 2s（15s冷却）' },
  { id: 'A05', name: '无常哭丧棒', desc: '我方放招时对随机 2 敌附加 2 层【勾魂】与【灼烧】' },
  { id: 'A06', name: '五帝铜钱串', desc: '立刻触发 1 次额外三选一，且后续免费刷新次数 +5' },
];
