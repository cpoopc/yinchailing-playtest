import { FACTIONS } from '../data/config.js';
import { getHeroSkillTree } from '../data/skill-tree.js';
import { ELEMENT_META, ELEMENT_REACTIONS, HERO_INNATE_ELEMENTS } from '../gameplay/battle/reactions.js';
import { STAR_COST, STAR_GROWTH } from '../gameplay/meta/constants.js';
import { META_CONSTANTS, computeHeroStats } from '../gameplay/meta/store.js';
import { STAR_MILESTONES, affordable, amounts, button, count } from './helpers.js';

const SKILLS = ['basic', 'ultimate'];
const STARS = ['1', '2', '3'];
const VFX = './assets/vfx/';

// Display names and prerequisites come from the skill tree. Effect copy follows the
// battle handlers, including where the skill tree's original descriptions have drifted.
const HERO_DETAILS = {
  U01: {
    role: '前排 · 破甲充能',
    front: ['4.0', '拦截破甲 25% · 全队回怒 +4'],
    basic: ['傩斧横扫', '近战顺劈', VFX + 'vfx_U01_axe_cleave.png',
      '挥斧命中主目标，对自己阻挡的敌人伤害 <b>+40%</b>。另顺劈目标周围 82px 内最多 2 敌，每敌受 60% 攻击伤害。拦截施加 4 秒破甲。'],
    ultimate: ['灵脉护盾', VFX + 'ult_mask.png',
      '获得 30% 自身最大生命的自身护盾，持续 6 秒，并给灵脉提供 <b>8% 最大生命灵脉护盾</b>。当前纯灵脉受击模式下，灵脉护盾吸收伤害，自身护盾不吸收灵脉伤害；自身护盾维持 6 秒傩阵，扩大拦截范围、识破画皮绕后，并对新拦截的敌人反击。'],
    evolutions: {
      T1A: '顺劈范围扩大至 104px，最多波及 4 个额外目标，每敌受 80% 攻击伤害。',
      T1B: '拦截时向 130px 内最多 2 敌射出符刺，各造成 90% 攻击伤害并叠加 15% 破甲（上限 45%，持续 3 秒）。',
      T2: '开大时震击 165px 内敌人，造成 140% 攻击伤害，非 Boss 眩晕 2.4 秒。',
      T3: '开大时自身护盾升至 55%，灵脉护盾升至 14%。纯灵脉受击下只有灵脉护盾吸收墙体伤害；自身护盾存续维持傩阵。随后最多震荡 5 次，自身护盾存续时每秒回复灵脉 1.5% 最大生命，并对 150px 内敌人造成 90% 攻击伤害。',
    },
  },
  U02: {
    role: '前排 · 镇墙截击',
    front: ['6.4', '大招灵脉护盾 15% · 打断全屏蓄力'],
    basic: ['寒铁震地', '近战震退', VFX + 'vfx_U02_quake_slam.png',
      '震击目标周围 78px 内最多 3 敌，每敌受 90% 攻击伤害，非 Boss 击退 20px。敌人突破阻挡后，4 秒内移速降低 55%，啃咬灵脉的速度降低 25%。'],
    ultimate: ['护盾 · 断蓄力', VFX + 'ult_stele.png',
      '震击自身 185px 内敌人，造成 220% 攻击伤害并击退非 Boss 1.2 格。给同排灵将套上相当于石敢当最大生命 20% 的护盾（5 秒），给灵脉套上 <b>15% 最大生命灵脉护盾</b>，并打断全屏灵脉蓄力。当前纯灵脉受击模式只对灵脉造成伤害，灵将护盾不吸收灵脉伤害。'],
    evolutions: {
      T1A: '普攻半径扩大至 108px，最多命中 5 敌，非 Boss 击退距离升至 30px。',
      T1B: '拦截时有 35% 概率震击自身 95px 内敌人，造成 120% 攻击伤害并减速 30%，持续 3.5 秒。',
      T2: '大招灵将护盾覆盖全队，护盾量升至石敢当最大生命的 25%。灵脉护盾升至 22%，并回复灵脉 3% 最大生命。纯灵脉受击模式只对灵脉造成伤害，灵将护盾不吸收灵脉伤害。',
      T3: '首碑伤害升至 340% 攻击，非 Boss 击退距离升至 2.4 格。0.32 秒后第二碑在前方落地，造成 140% 攻击范围伤害并击退非 Boss 0.8 格。',
    },
  },
  U03: {
    role: '后排 · 控场',
    tagline: '铺汤池，拖慢鬼潮。',
    basic: ['忘川汤', '高抛越阻挡', VFX + 'proj_soup.png',
      '汤碗对落点周围 <b>1 格</b>内邪祟造成 <b>85% 攻击</b>伤害并施加冥火灼烧（每秒 25% 攻击、持续 4 秒、基础叠 3 层）。孟婆在场时，全队攻击灼烧目标的暴击率 +15%。'],
    ultimate: ['范围减速', VFX + 'ult_wangchuan.png',
      '在最靠近灵脉的邪祟脚下铺汤池，持续 <b>5 秒</b>。池内每 0.5 秒结算一次，基础每秒受 <b>70% 攻击</b>伤害、减速 <b>48%</b>，并叠加冥火灼烧。'],
    evolutions: {
      T1A: '一次抛 2 碗，每碗造成 <b>72% 攻击</b>伤害并挂灼烧。',
      T1B: '汤碗命中后溅出最多 3 滴沸汤珠，每滴追击一只 115px 内的其他邪祟，造成 <b>45% 攻击</b>伤害并挂灼烧。',
      T2: '灼烧叠满 5 层时引爆 240% 攻击范围伤害，汤池减速升至 62%。',
      T3: '汤池半径从 92px 升至 124px，持续 7 秒，减速升至 70%。非 Boss 在池内累计停留 2 秒时冻结 1.8 秒。',
    },
    starScenes: [
      ['汤池内减速', '池里两只邪祟受到 48% 减速，边缘外的第三只照常通过。'],
      ['减速延伸到外沿', '贴着汤池走的邪祟也会减速。'],
      ['池中首次击杀留余汤', '每次大招触发一次，小片余汤可减速后续鬼潮。'],
    ],
  },
  U04: {
    role: '后排 · 弹射群攻',
    basic: ['幽白魂链', '弹射群攻', './assets/skills/skill_U04_T1A.png',
      '首击造成 80% 攻击伤害，随后在 130px 内弹射至最多 2 个不同敌人，每次弹射伤害变为上次的 85%。白无常在场时，每累计 10 杀获得 5% 当前等级的引魂进度。'],
    ultimate: ['直线 · 勾魂', VFX + 'ult_ribbon.png',
      '对最靠近灵脉的邪祟所在纵线两侧 58px 内的敌人造成 240% 攻击伤害，叠 2 层勾魂。黑无常在场时触发其一次普攻。'],
    evolutions: {
      T1A: '弹射次数由 2 次增至 5 次，弹射伤害不衰减。',
      T1B: '场上存在其他敌人时，额外向最近的其他敌人发出一条可弹射的魂链，两条链首击均为 72% 攻击伤害；仅剩 1 个敌人时仍只发 1 条链，首击保持 80% 攻击伤害。',
      T2: '大招命中时，全队回怒 12（每次释放只结算一次）。白无常在场时，每次击杀有 20% 概率额外获得 4 魂火。',
      T3: '纵线两侧命中宽度扩大至 92px，分两道斩击，每道造成 180% 攻击伤害并叠 3 层勾魂。',
    },
  },
  U05: {
    role: '后排 · 召唤恐惧',
    basic: ['青玉纸鹤', '远程召唤', VFX + 'proj_crane.png',
      '纸鹤命中造成 100% 攻击伤害。每 4 次普攻招出 1 只冲锋纸人，引爆造成 85% 攻击范围伤害，并恐惧非 Boss 1.8 秒。'],
    ultimate: ['纸人自爆', VFX + 'ult_paper_burst.png',
      '召唤 3 只纸人冲向附近敌人。纸人在 74px 范围内引爆，各造成 160% 攻击伤害并恐惧非 Boss 1.8 秒。'],
    evolutions: {
      T1A: '发出 2 只纸鹤，每只造成 72% 攻击伤害，并可额外穿透 1 个后方敌人，对该敌人造成此次伤害的 80%。',
      T1B: '命中后扩散纸钱波，对目标周围 54px 内其他敌人造成 55% 攻击伤害。',
      T2: '每 3 次普攻召唤 1 只冲锋纸人。场上每只纸人为湘西灵将提供 10% 攻速，最多计 5 只。',
      T3: '大招召唤 6 只纸人，爆炸半径升至 104px，爆炸后留下持续 3 秒的灼烧区域。',
    },
  },
  U06: {
    role: '后排 · 低血斩杀',
    basic: ['朱砂墨刃', '生死簿叠印', VFX + 'proj_brush.png',
      '普攻发出一枚 110% 攻击倍率的墨刃，先叠 1 层生死簿（最多 5 层）；墨刃按目标每层印记增伤 10%。'],
    ultimate: ['低血斩杀', VFX + 'ult_judge_brush.png',
      '优先攻击剩余生命比例最低的敌人。生命 ≤25% 时直接斩杀（Boss ≤12%），其余造成 420% 攻击伤害，伤害击杀后的溢出波及 2 格。基础效果击杀回怒 50。'],
    evolutions: {
      T1A: '普攻发出 2 枚墨刃，每枚倍率为 72% 攻击，各叠 1 层生死簿。',
      T1B: '墨刃穿透最多 2 名后方敌人，穿透命中倍率为主目标的 85%，每次命中叠 2 层生死簿。',
      T2: '墨刃命中达到 3 层生死簿时清空印记，对 68px 内敌人造成 150% 攻击伤害。',
      T3: '击杀后追加无耗连斩，每波最多追加 4 次，每次伤害倍率按上一次的 90% 结算。',
    },
  },
  U07: {
    role: '后排 · 破甲天雷',
    basic: ['斩鬼剑气', '剑气破甲', VFX + 'proj_sword.png',
      '剑气造成 105% 攻击伤害，叠加 15% 破甲（上限 45%，持续 4 秒）。暴击额外对命中目标落雷，造成 60% 攻击伤害。'],
    ultimate: ['天雷 · 克精英', VFX + 'ult_bagua_array.png',
      '对当前生命最高的敌人错峰劈落 5 道天雷，目标死亡后从剩余敌人中选取。每道造成 120% 攻击伤害，可暴击，对精英和 Boss 额外增伤 35%。'],
    evolutions: {
      T1A: '剑气穿透至多 2 名后方敌人，使每个被击中的敌人叠加 30% 破甲。穿透目标受 85% 攻击伤害。',
      T1B: '普攻有 50% 概率追加 1 道剑气，额外剑气造成 72% 攻击伤害。',
      T2: '暴击时额外雷击最多 2 个其他敌人，各造成 55% 攻击伤害，非 Boss 麻痹 1.1 秒。',
      T3: '大招增加至 10 道雷，对精英和 Boss 增伤升至 40%。每道雷有 30% 概率麻痹非 Boss 1.5 秒。',
    },
  },
  U08: {
    role: '后排 · 易伤助攻',
    basic: ['勾魂链钩', '远程易伤', VFX + 'proj_chain.png',
      '链钩造成 90% 攻击伤害，命中施加 12% 易伤，持续 4 秒。'],
    ultimate: ['攻速 · 回怒', VFX + 'ult_ghost_gate.png',
      '2.6 格内的友军回怒 15，并获得 6 秒攻速 +35%、攻击 +20%。白无常在场时触发其一次普攻。'],
    evolutions: {
      T1A: '有第二个目标时额外发出 1 枚链钩，两枚均施加易伤。',
      T1B: '链钩易伤升至 24%，持续 6 秒，并附加 42% 减速，持续 3.5 秒。',
      T2: '易伤敌人死亡时，为当前生命比例最低的存活灵将回复 10% 最大生命并回怒 8，不能回复灵脉。当前纯灵脉受击模式下灵将不掉血，通常只受益于回怒 8。',
      T3: '大招覆盖全图，获得加速的友军普攻命中附加 1 层勾魂。',
    },
  },
  U09: {
    role: '后排 · 狐火灼烧',
    basic: ['粉金狐火', '远程灼烧', VFX + 'proj_foxfire.png',
      '狐火造成 95% 攻击伤害并叠加灼烧。场上每名灼烧敌人使火狐仙攻速 +4%、暴击伤害倍率 +0.06，最多计 8 名。'],
    ultimate: ['错峰狐火', VFX + 'ult_ninetails.png',
      '错峰射出 9 团狐火，优先选择灼烧目标，每团造成 110% 攻击伤害，可暴击并叠加灼烧。'],
    evolutions: {
      T1A: '向目标连发 2 团狐火，每团造成 72% 攻击伤害，火狐仙暴击率翻倍。',
      T1B: '狐火命中后分裂出最多 3 团小狐火，追击 130px 内其他敌人，各造成 45% 攻击伤害并叠加灼烧。',
      T2: '普攻命中原本已灼烧的敌人时，在目标周围 60px 内引爆 85% 攻击范围伤害。',
      T3: '大招增至 16 团狐火。叠加灼烧后若目标有至少 3 层，引爆 1.5 格内敌人，造成该目标最大生命 12% 的真实伤害（引爆 Boss 时至多为火狐仙攻击的 450%）。',
    },
  },
};

function heroStats(hero, level, stars) {
  const stats = computeHeroStats(hero.id, { level, stars });
  return {
    ...stats,
    hp: Math.round(hero.hp * stats.hpMult),
    atk: Math.round(hero.atk * stats.atkMult),
    def: Math.round(hero.def * stats.defMult),
  };
}

function statList(entries, className) {
  return `<dl class="${className}">${entries.map(([label, value]) =>
    `<div><dt>${label}</dt><dd>${count(value)}</dd></div>`).join('')}</dl>`;
}

const growthStats = ({ hp, atk, def }) => [['生命', hp], ['攻击', atk], ['防御', def]];
const heroLevel = progress => progress.unlocked ? progress.level : 1;
const heroStars = progress => progress.unlocked ? progress.stars : 1;
const selectedSkill = view => SKILLS.includes(view.skill) ? view.skill : 'ultimate';
const selectedStar = view => STARS.includes(view.starPreview) ? view.starPreview : '1';
const openDetail = (view, key) => view.openDetails?.[key] ? ' open' : '';

const FIVE_STAR_ULT = {
  U01: '仅外乘 T2 震击伤害 +25%（不放大护盾与 T3 后续震荡）',
  U02: '外乘大招伤害部分 +25%（不放大护盾与击退）',
  U03: '实装外乘大招伤害部分 +25%',
  U04: '外乘大招伤害部分 +25%（不影响勾魂、回怒与联动普攻）',
  U05: '外乘大招纸人爆炸伤害 +25%',
  U06: '外乘大招伤害部分 +25%（不改变斩杀阈值与回怒）',
  U07: '外乘大招天雷伤害 +25%',
  U08: '仅提升基础三维，不放大此增益大招与联动普攻',
  U09: '外乘大招狐火伤害 +25%（不影响 T3 尸爆真伤）',
};

function renderHeader(hero, progress) {
  const { role, front, tagline } = HERO_DETAILS[hero.id];
  return `<div>
    <p>${hero.rarity} · ${FACTIONS[hero.faction].name} · ${role}</p>
    <h2>${hero.name}</h2>
    <p>${progress.unlocked ? `Lv.${progress.level} · ${progress.stars}★` : `未解锁 · 残魂 ${progress.shards}/${STAR_COST[0]}`}</p>
    ${front ? `<p class="mp-frontline"><b>阻挡 ${hero.block} 敌 / ${front[0]}s</b>（普通敌人）<br>${front[1]}</p>` : tagline ? `<p>${tagline}</p>` : ''}
  </div><img src="./assets/sprites/hero_${hero.id}.png" alt="">`;
}

function renderSkillTabs(hero, view) {
  const { basic, ultimate } = HERO_DETAILS[hero.id];
  const tabs = [
    ['basic', basic[0], `普攻 · ${basic[1]}`, basic[2]],
    ['ultimate', hero.ultName, `大招 · ${ultimate[0]}`, ultimate[1]],
  ];
  return tabs.map(([id, name, desc, img]) => `<button type="button" role="tab" id="hero-tab-${id}" aria-controls="hero-skill-${id}"
    aria-selected="${selectedSkill(view) === id}" data-action="selectHeroSkill" data-id="${id}">
    <img src="${img}" alt=""><span><b>${name}</b><small>${desc}</small></span></button>`).join('');
}

function renderSkillPanel(hero, progress, view) {
  const { basic, ultimate } = HERO_DETAILS[hero.id];
  const ultLabel = progress.unlocked && heroStars(progress) >= 5
    ? `基础效果 · 怒气满时可释放 · 5★ ${FIVE_STAR_ULT[hero.id]}`
    : '基础效果 · 怒气满时可释放';
  const cards = [
    ['basic', `基础效果 · 自动普攻（${basic[1]}）`, basic[0], basic[3]],
    ['ultimate', ultLabel, hero.ultName, ultimate[2]],
  ];
  // Both text cards size the grid, so the same content below stays at the same
  // scroll position even when the visible skill wraps to fewer lines.
  return cards.map(([id, label, name, description]) =>
    `<section class="mp-base" id="hero-skill-${id}" role="tabpanel" aria-labelledby="hero-tab-${id}"${selectedSkill(view) === id ? '' : ' aria-hidden="true"'}>
      <small>${label}</small><h3>${name}</h3><p>${description}</p>
    </section>`).join('');
}

function renderEvolutions(hero, view) {
  const nodes = getHeroSkillTree(hero.id);
  const list = group => group.map(node => {
    const code = node.id.split('_')[1];
    const prerequisites = node.requiresAny.map(id => nodes.find(other => other.id === id).name);
    const requirement = prerequisites.length ? ` · 前置 ${prerequisites.join('或')}` : ' · 无前置';
    return `<p><b>${code} · ${node.name}</b>${requirement}<br>${HERO_DETAILS[hero.id].evolutions[code]}</p>`;
  }).join('');
  return `<details data-detail-key="basic-evo"${openDetail(view, 'basic-evo')}>
    <summary>局内三选一 · T1 基础改装</summary><div class="mp-build">${list(nodes.slice(0, 2))}</div>
  </details><details data-detail-key="ult-evo"${openDetail(view, 'ult-evo')}>
    <summary>局内三选一 · T2 / T3 进阶</summary><div class="mp-build">${list(nodes.slice(2))}</div>
  </details>`;
}

function starLabel(star, isConcept) {
  if (isConcept) return star === '1' ? '现行效果' : '方案预览';
  return { '1': '现行基准', '2': '属性 +20%', '3': '初始怒气 +30' }[star];
}

function renderStarText(hero, progress, star, starScenes) {
  const level = heroLevel(progress);
  const stats = heroStats(hero, level, Number(star));
  const cost = star === '1'
    ? (progress.unlocked ? '同等级 1★ 属性基准' : `解锁需 ${STAR_COST[0]} 枚残魂（当前 ${progress.shards}）`)
    : `${Number(star) - 1}★→${star}★ 需 ${STAR_COST[Number(star) - 1]} 枚残魂`;
  const statMult = STAR_GROWTH.slice(0, Number(star)).reduce((total, growth) => total * growth, 1);
  const delta = {
    '1': '现行基准',
    '2': `生命/攻击/防御 +${Math.round((statMult - 1) * 100)}%`,
    '3': `初始怒气 +${stats.initRage} · 累计属性 ${statMult}×`,
  }[star];

  if (!starScenes) {
    return `<h4>Lv.${level} · ${star}★</h4><span class="mp-star-delta">${delta}</span>
      ${statList(growthStats(stats), 'mp-star-stats')}<p>${cost}</p>`;
  }

  const [title, effect] = starScenes[Number(star) - 1];
  return `<h4>${title}</h4><p>${star !== '1' ? '<span class="mp-preview-tag">方案预览</span> · ' : ''}${effect}</p>
    ${star === '1' ? '' : '<p>仅机制预览，当前局内未实装</p>'}
    <p class="mp-star-delta">现行 · ${delta}</p>
    <p>Lv.${level} 攻击 ${count(stats.atk)} · ${cost}</p>`;
}

function renderStarScene(hero, progress, star) {
  const { ultimate, starScenes } = HERO_DETAILS[hero.id];
  const art = starScenes
    ? `<div class="mp-map" aria-hidden="true"><div class="mp-pool"></div>${star === '3' ? '<div class="mp-rill"></div>' : ''}
        <img class="mp-ghost mp-ghost--one" src="./assets/sprites/monster_ghost.png" alt="">
        <img class="mp-ghost mp-ghost--two" src="./assets/sprites/monster_ghost.png" alt="">
        <img class="mp-ghost mp-ghost--three" src="./assets/sprites/monster_ghost.png" alt="">
      </div>`
    : `<div class="mp-ult-art"><img src="${ultimate[1]}" alt=""></div>`;
  // As with the skill cards, hidden text reserves room for the longest preview.
  return `<div class="mp-scene mp-scene--${starScenes ? star : 'stats'}">
    ${art}
    <div class="mp-scene-text">${STARS.map(n => `<div${n === star ? '' : ' aria-hidden="true"'}>
      ${renderStarText(hero, progress, n, starScenes)}</div>`).join('')}</div>
  </div>`;
}

function renderStarComparison(hero, progress, view) {
  const { starScenes } = HERO_DETAILS[hero.id];
  const star = selectedStar(view);
  return `<section class="mp-comparison">
    <h3>${starScenes ? `${hero.ultName} · 升星对照` : '升星属性预览'}</h3>
    <div class="mp-stars" role="group" aria-label="星级预览">
      ${STARS.map(n => `<button type="button" data-action="selectHeroStarPreview" data-id="${n}" aria-pressed="${star === n}">
        <b>${n}★</b><small>${starLabel(n, Boolean(starScenes))}</small></button>`).join('')}
    </div>
    <div data-hero-star-scene aria-live="polite">${renderStarScene(hero, progress, star)}</div>
  </section>`;
}

// The runtime values for these thresholds differ from the config's summary copy.
const FACTION_EFFECTS = {
  xiangxi: ['湘西灵将拦截非 Boss 时，15% 概率定身 1.8 秒。', '定身概率升至 30%。'],
  minghuo: [FACTIONS.minghuo.desc2, '尸爆范围扩至 2.2 格，伤害为最大生命的 22.5%，并传染灼烧。'],
  daomen: [FACTIONS.daomen.desc2, '落雷概率升至 25%，最多额外劈中 2 敌；道门暴击伤害倍率 +0.35。'],
  yinsi: [FACTIONS.yinsi.desc2, FACTIONS.yinsi.desc3],
};

function renderStatsBuild(hero, progress) {
  const level = heroLevel(progress), stars = heroStars(progress);
  const stats = heroStats(hero, level, stars);
  const faction = FACTIONS[hero.faction];
  const [two, three] = FACTION_EFFECTS[hero.faction];
  const innate = HERO_INNATE_ELEMENTS[hero.id];
  const reactions = Object.entries(ELEMENT_REACTIONS).flatMap(([pair, reaction]) => {
    if (!pair.split('+').includes(innate)) return [];
    const [left, right] = pair.split('+').map(id => ELEMENT_META[id].label);
    const runtimeEffects = {
      thunder_bind: '连雷最多劈 3 敌，非 Boss 麻痹 1.35 秒。',
      soul_blaze: '范围爆裂并施加灼烧。',
    };
    const effect = runtimeEffects[reaction.id] ?? reaction.tip.split('：')[1];
    return `<p><b>${left} + ${right} · ${reaction.name}</b> · ${effect}</p>`;
  }).join('');

  return `${statList([...growthStats(stats), ['初始怒气', stats.initRage], ['基础攻速', hero.aspd], ['普攻射程', hero.range]], 'mp-stats')}
    <div class="mp-build">
      <p>主城 Lv.${level} · ${stars}★${progress.unlocked ? '' : ' 属性预览'}。攻速按次/秒，射程按格。局内三选一与战斗增益另计。</p>
      <p><b>天生元素 · ${ELEMENT_META[innate].label}</b></p>
      ${reactions}
      <p><b>${faction.name}羁绊</b><br>2 人 · ${two}<br>3 人 · ${three}</p>
    </div>`;
}

function renderGrowth(hero, progress, state) {
  const { id } = hero;
  if (!progress.unlocked) {
    const cost = STAR_COST[0];
    return `<h3>正式养成与编队</h3><div class="meta-control-row">
      <div><span class="meta-label">尚未解锁</span><p>残魂碎片 ${progress.shards} / ${cost}</p></div>
      ${button('starUpHero', '碎片解锁', { id, primary: true, disabled: progress.shards < cost })}
    </div>`;
  }

  const { level, stars, shards } = progress;
  const { nextLevelCost, nextStarCost } = computeHeroStats(id, { level, stars });
  const inSquad = state.squadIds.includes(id);
  const captain = state.captainId === id;
  const disabledSquad = captain || (!inSquad && state.squadIds.length >= META_CONSTANTS.squadLimit);

  return `<h3>正式养成与编队</h3>
    <div class="meta-control-row">
      <div><span class="meta-label">${nextLevelCost?.breakPill ? '境界突破' : '灵将升级'}</span>
        <p>${nextLevelCost ? amounts(nextLevelCost) : '已达满级 (Lv.60)'}</p></div>
      ${button('levelUpHero', nextLevelCost?.breakPill ? '突破' : '升级', { id, primary: true, disabled: !affordable(state.currencies, nextLevelCost) })}
    </div>
    <div class="meta-control-row">
      <div><span class="meta-label">星级觉醒 (${stars}/5★)</span>
        <p>残魂碎片 ${shards}${nextStarCost ? ` / ${nextStarCost}` : ' · 已满星'}</p></div>
      ${button('starUpHero', '升星', { id, disabled: !nextStarCost || shards < nextStarCost })}
    </div>
    <div class="meta-star-track">${STAR_MILESTONES.map(([n, label]) => {
      const text = n === 5 ? (id === 'U01' ? '仅T2震击+25%' : id === 'U08' ? '三维+40%（无大招伤倍率）' : '大招伤害+25%') : label;
      return `<span class="meta-star-chip${stars >= n ? ' active' : ''}">${n}★ ${text}</span>`;
    }).join('')}</div>
    <div class="meta-actions meta-sheet-footer">
      ${button('setCaptain', captain ? '已是队长' : '设为队长', { id, extraClass: 'meta-grow', disabled: disabledSquad })}
      ${button('toggleSquadHero', inSquad ? '移出编队' : '加入编队', { id, extraClass: 'meta-grow', disabled: disabledSquad })}
    </div>`;
}

export function heroModalSheet(hero, progress, state, view = {}) {
  const { starScenes } = HERO_DETAILS[hero.id];
  const faction = FACTIONS[hero.faction];
  return `<div class="meta-sheet-backdrop" data-action="closeSheet">
    <article class="meta-sheet meta-sheet--hero${starScenes ? ' meta-sheet--mengpo' : ''}"
      data-hero-id="${hero.id}" data-faction="${hero.faction}" data-rarity="${hero.rarity}"
      style="--hero-accent: ${faction.color}; --hero-tint: ${hero.color}"
      role="dialog" aria-modal="true" aria-label="${hero.name}详情">
      <header class="mp-hero" data-hero-header>${renderHeader(hero, progress)}</header>
      <button type="button" class="meta-sheet-close" data-action="closeSheet" aria-label="关闭">✕</button>
      <div class="mp-content">
        <h3>技能</h3>
        <div class="mp-pick" role="tablist" aria-label="选择技能">${renderSkillTabs(hero, view)}</div>
        <div class="mp-skill-panel" data-hero-skill-panel>
          ${renderSkillPanel(hero, progress, view)}
        </div>
        ${renderStarComparison(hero, progress, view)}
        ${renderEvolutions(hero, view)}
        <details data-detail-key="stats-build"${openDetail(view, 'stats-build')}>
          <summary>属性与搭配</summary><div data-hero-stats-build>${renderStatsBuild(hero, progress)}</div>
        </details>
        <section class="mp-growth" data-hero-growth>${renderGrowth(hero, progress, state)}</section>
      </div>
    </article>
  </div>`;
}

export function patchHeroDetailSheet(sheetEl, hero, progress, state, viewState, mode) {
  const scrollTop = sheetEl.scrollTop;
  if (mode === 'star') {
    const star = selectedStar(viewState);
    for (const control of sheetEl.querySelectorAll('.mp-stars button')) {
      control.setAttribute('aria-pressed', String(control.dataset.id === star));
    }
    sheetEl.querySelector('[data-hero-star-scene]').innerHTML = renderStarScene(hero, progress, star);
  } else {
    for (const detail of sheetEl.querySelectorAll('details[data-detail-key]')) {
      viewState.openDetails[detail.dataset.detailKey] = detail.open;
    }

    if (mode === 'skill') {
      const skill = selectedSkill(viewState);
      for (const control of sheetEl.querySelectorAll('.mp-pick button')) {
        control.setAttribute('aria-selected', String(control.dataset.id === skill));
      }
    } else {
      sheetEl.querySelector('[data-hero-header]').innerHTML = renderHeader(hero, progress);
      sheetEl.querySelector('[data-hero-star-scene]').innerHTML = renderStarScene(hero, progress, selectedStar(viewState));
      sheetEl.querySelector('[data-hero-stats-build]').innerHTML = renderStatsBuild(hero, progress);
      sheetEl.querySelector('[data-hero-growth]').innerHTML = renderGrowth(hero, progress, state);
    }
    sheetEl.querySelector('[data-hero-skill-panel]').innerHTML = renderSkillPanel(hero, progress, viewState);
  }
  sheetEl.scrollTop = scrollTop;
}
