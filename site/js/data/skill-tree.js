// 《阴差令》全 9 名灵将 3 层技能树 + 4 大属性弹道配置（类《僵尸开炮》/《下方了》肉鸽构筑）

export const ELEMENT_BULLETS = {
  fire: {
    id: 'fire',
    name: '冥火弹',
    icon: '🔥',
    iconImg: './assets/skills/elem_fire.png',
    color: '#ff6b3d',
    glow: 'rgba(255, 107, 61, 0.45)',
    desc: '普攻染炽红火尾，命中挂灼烧并在 44px 内爆燃（+28% 范围伤）',
  },
  thunder: {
    id: 'thunder',
    name: '阴雷弹',
    icon: '⚡',
    iconImg: './assets/skills/elem_thunder.png',
    color: '#f5d26b',
    glow: 'rgba(245, 210, 107, 0.45)',
    desc: '普攻带紫金电弧，命中 35% 触发连锁落雷跳 2 敌（+45%伤）并麻痹',
  },
  frost: {
    id: 'frost',
    name: '寒煞弹',
    icon: '❄️',
    iconImg: './assets/skills/elem_frost.png',
    color: '#6be4ff',
    glow: 'rgba(107, 228, 255, 0.45)',
    desc: '普攻化冰青霜刃，命中减速 35%，叠满 3 层寒霜冻结目标 1.2s',
  },
  soul: {
    id: 'soul',
    name: '勾魂弹',
    icon: '👻',
    iconImg: './assets/skills/elem_soul.png',
    color: '#7cb8ff',
    glow: 'rgba(124, 184, 255, 0.45)',
    desc: '普攻附幽蓝魂链，必叠 1 层【勾魂】，满层触发斩杀/真伤并溅射',
  },
};

// 每位灵将拥有 3 层技能树：T1A / T1B（形态改装）-> T2（机制质变，任一 T1 解锁）-> T3（终极奥义，T2 解锁）
export const HERO_SKILL_TREES = {
  U01: [
    { id: 'U01_T1A', heroId: 'U01', tier: 1, branch: 'A', requiresAny: [], name: '震地傩斧', desc: '普攻附带青绿扇形震波，波及 72px 内最多 3 名敌人（75%伤）' },
    { id: 'U01_T1B', heroId: 'U01', tier: 1, branch: 'B', requiresAny: [], name: '荆棘符刺', desc: '阻挡敌人时自动喷射 2 枚反伤符刺飞向附近敌人并附破甲' },
    { id: 'U01_T2', heroId: 'U01', tier: 2, branch: 'M', requiresAny: ['U01_T1A', 'U01_T1B'], name: '护盾爆裂', desc: '开大或护盾破裂时释放 110px 震荡波，眩晕周围敌人 1.5s' },
    { id: 'U01_T3', heroId: 'U01', tier: 3, branch: 'X', requiresAny: ['U01_T2'], name: '请神金身', desc: '大招护盾升至 55% 生命，期间每秒回血 4% 并持续震伤近敌' },
  ],
  U02: [
    { id: 'U02_T1A', heroId: 'U02', tier: 1, branch: 'A', requiresAny: [], name: '裂地重拳', desc: '普攻震退范围扩至 76px，击退距离翻倍并伤及 4 敌' },
    { id: 'U02_T1B', heroId: 'U02', tier: 1, branch: 'B', requiresAny: [], name: '磐石反震', desc: '阻挡敌人时 35% 触发石浪反震，造成 120% 攻击范围伤并减速' },
    { id: 'U02_T2', heroId: 'U02', tier: 2, branch: 'M', requiresAny: ['U02_T1A', 'U02_T1B'], name: '镇岳石阵', desc: '大招改为全队套 25% 护盾，并立刻回复镇魂灵脉 3% 生命' },
    { id: 'U02_T3', heroId: 'U02', tier: 3, branch: 'X', requiresAny: ['U02_T2'], name: '移山填海', desc: '大招连续砸落 2 座泰山石碑，击退翻倍且碰撞伤害 +120%' },
  ],
  U03: [
    { id: 'U03_T1A', heroId: 'U03', tier: 1, branch: 'A', requiresAny: [], name: '双碗齐抛', desc: '普攻同时抛出 2 碗忘川汤（72%伤），双倍覆盖鬼潮' },
    { id: 'U03_T1B', heroId: 'U03', tier: 1, branch: 'B', requiresAny: [], name: '沸汤溅射', desc: '汤碗落地炸出 3 滴沸汤珠，追击附近敌人并挂灼烧' },
    { id: 'U03_T2', heroId: 'U03', tier: 2, branch: 'M', requiresAny: ['U03_T1A', 'U03_T1B'], name: '业火绝情', desc: '灼烧叠满 5 层立刻引爆 240% 范围伤，汤池减速升至 55%' },
    { id: 'U03_T3', heroId: 'U03', tier: 3, branch: 'X', requiresAny: ['U03_T2'], name: '奈何洪流', desc: '大招汤池范围 +40%、持续 7s，停留每 2s 冻结敌人 1.0s' },
  ],
  U04: [
    { id: 'U04_T1A', heroId: 'U04', tier: 1, branch: 'A', requiresAny: [], name: '千魂弹射', desc: '普攻弹射次数 +3 且伤害不再衰减' },
    { id: 'U04_T1B', heroId: 'U04', tier: 1, branch: 'B', requiresAny: [], name: '索命双链', desc: '普攻额外发射 1 道幽白魂链锁定次近目标' },
    { id: 'U04_T2', heroId: 'U04', tier: 2, branch: 'M', requiresAny: ['U04_T1A', 'U04_T1B'], name: '招财索魂', desc: '大招命中全队回怒 +12，击杀 20% 概率掉额外魂火' },
    { id: 'U04_T3', heroId: 'U04', tier: 3, branch: 'X', requiresAny: ['U04_T2'], name: '无常贯道', desc: '大招白练加宽 60% 并连斩 2 道，沿线必挂 3 层勾魂' },
  ],
  U05: [
    { id: 'U05_T1A', heroId: 'U05', tier: 1, branch: 'A', requiresAny: [], name: '双鹤齐飞', desc: '普攻连发 2 只青玉纸鹤（72%伤）并额外穿透 1 名敌人' },
    { id: 'U05_T1B', heroId: 'U05', tier: 1, branch: 'B', requiresAny: [], name: '纸鹤爆裂', desc: '纸鹤命中炸开纸钱波，对 54px 内敌人造成 55% 范围伤' },
    { id: 'U05_T2', heroId: 'U05', tier: 2, branch: 'M', requiresAny: ['U05_T1A', 'U05_T1B'], name: '替身草人', desc: '每 3 次普攻自动召唤 1 只自爆纸人冲锋，并给湘西加攻速' },
    { id: 'U05_T3', heroId: 'U05', tier: 3, branch: 'X', requiresAny: ['U05_T2'], name: '阴兵过境', desc: '大招纸人增至 6 只，爆炸范围 +40% 并留 3s 阴火区' },
  ],
  U06: [
    { id: 'U06_T1A', heroId: 'U06', tier: 1, branch: 'A', requiresAny: [], name: '双墨齐发', desc: '普攻连发 2 枚朱砂墨刃（72%伤），高速叠加生死簿' },
    { id: 'U06_T1B', heroId: 'U06', tier: 1, branch: 'B', requiresAny: [], name: '墨刃穿透', desc: '普攻墨刃穿透 +2 名敌人，生死簿叠层翻倍' },
    { id: 'U06_T2', heroId: 'U06', tier: 2, branch: 'M', requiresAny: ['U06_T1A', 'U06_T1B'], name: '死字墨爆', desc: '命中叠满 3 层生死簿的敌人触发 150% 范围朱砂墨爆' },
    { id: 'U06_T3', heroId: 'U06', tier: 3, branch: 'X', requiresAny: ['U06_T2'], name: '一笔连斩', desc: '大招斩杀后无消耗连劈，每波最多连续斩杀 4 次' },
  ],
  U07: [
    { id: 'U07_T1A', heroId: 'U07', tier: 1, branch: 'A', requiresAny: [], name: '宽幅剑气', desc: '弯月剑气穿透最多 3 名敌人并全部附加 30% 破甲' },
    { id: 'U07_T1B', heroId: 'U07', tier: 1, branch: 'B', requiresAny: [], name: '剑气连斩', desc: '普攻 50% 概率额外劈出 1 道金色斩鬼剑气' },
    { id: 'U07_T2', heroId: 'U07', tier: 2, branch: 'M', requiresAny: ['U07_T1A', 'U07_T1B'], name: '雷剑共振', desc: '每次暴击额外降下 2 道天雷并附带 0.5s 麻痹' },
    { id: 'U07_T3', heroId: 'U07', tier: 3, branch: 'X', requiresAny: ['U07_T2'], name: '九霄雷劫阵', desc: '大招天雷增至 10 道错峰轰炸，对精英/Boss 伤害 +40%' },
  ],
  U08: [
    { id: 'U08_T1A', heroId: 'U08', tier: 1, branch: 'A', requiresAny: [], name: '双钩锁魂', desc: '普攻同时向 2 名敌人甩出勾魂链钩并附加易伤' },
    { id: 'U08_T1B', heroId: 'U08', tier: 1, branch: 'B', requiresAny: [], name: '破防鬼链', desc: '链钩命中使敌人易伤翻倍并附带 25% 减速（2.5s）' },
    { id: 'U08_T2', heroId: 'U08', tier: 2, branch: 'M', requiresAny: ['U08_T1A', 'U08_T1B'], name: '噬魂夺魄', desc: '易伤敌人死亡时为最低血量灵将回血 10% 并回怒 +8' },
    { id: 'U08_T3', heroId: 'U08', tier: 3, branch: 'X', requiresAny: ['U08_T2'], name: '百鬼夜行', desc: '大招全图覆盖，期间全体普攻必附 1 层勾魂与攻速 +35%' },
  ],
  U09: [
    { id: 'U09_T1A', heroId: 'U09', tier: 1, branch: 'A', requiresAny: [], name: '尾焰连珠', desc: '普攻连发 2 枚粉金狐火（72%伤），暴击频率翻倍' },
    { id: 'U09_T1B', heroId: 'U09', tier: 1, branch: 'B', requiresAny: [], name: '分裂狐火', desc: '狐火命中后分裂出 3 朵小狐火追击附近敌人（45%伤）' },
    { id: 'U09_T2', heroId: 'U09', tier: 2, branch: 'M', requiresAny: ['U09_T1A', 'U09_T1B'], name: '爆燃连锁', desc: '命中已灼烧敌人立刻触发 85% 范围粉金爆燃' },
    { id: 'U09_T3', heroId: 'U09', tier: 3, branch: 'X', requiresAny: ['U09_T2'], name: '九尾焚天·极', desc: '大招狐火增至 16 团错峰齐射，命中满层灼烧触发尸爆' },
  ],
};

export function getSkillNodeIcon(nodeId) {
  return nodeId ? `./assets/skills/skill_${nodeId}.png` : '';
}

for (const nodes of Object.values(HERO_SKILL_TREES)) {
  for (const node of nodes) {
    node.iconImg = getSkillNodeIcon(node.id);
  }
}

export function getHeroSkillTree(heroId) {
  return HERO_SKILL_TREES[heroId] || [];
}

export function isSkillNodeUnlocked(hero, node) {
  if (!hero || !node) return false;
  if (hero.skills && hero.skills.has(node.id)) return false; // 已点亮不再重复出
  if (!node.requiresAny || node.requiresAny.length === 0) return true;
  return node.requiresAny.some(reqId => hero.skills && hero.skills.has(reqId));
}

export function getUnlockableSkillNodes(hero) {
  return getHeroSkillTree(hero.id).filter(node => isSkillNodeUnlocked(hero, node));
}

export function getSkillNodeById(nodeId) {
  for (const nodes of Object.values(HERO_SKILL_TREES)) {
    const found = nodes.find(n => n.id === nodeId);
    if (found) return found;
  }
  return null;
}
