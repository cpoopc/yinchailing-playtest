const spritePaths = {
  ult_mask: '../../../assets/vfx/ult_mask.png',
  ult_stele: '../../../assets/vfx/ult_stele.png',
  ult_wangchuan: '../../../assets/vfx/ult_wangchuan.png',
  ult_ribbon: '../../../assets/vfx/ult_ribbon.png',
  ult_paper_burst: '../../../assets/vfx/ult_paper_burst.png',
  ult_judge_brush: '../../../assets/vfx/ult_judge_brush.png',
  ult_bagua_array: '../../../assets/vfx/ult_bagua_array.png',
  ult_ghost_gate: '../../../assets/vfx/ult_ghost_gate.png',
  ult_ninetails: '../../../assets/vfx/ult_ninetails.png',
  front_axe_cleave: '../../../assets/vfx/vfx_U01_axe_cleave.png',
  front_quake_slam: '../../../assets/vfx/vfx_U02_quake_slam.png',
};
const sprites = new Map();
let assetVersion = null;

export function invalidateUltSpriteCache(version = Date.now()) {
  assetVersion = version;
  sprites.clear();
}

export function getUltSprite(kind) {
  if (typeof Image === 'undefined' || !Object.hasOwn(spritePaths, kind)) return;
  if (!sprites.has(kind)) {
    const img = new Image();
    const url = new URL(spritePaths[kind], import.meta.url);
    if (assetVersion != null) url.searchParams.set('v', String(assetVersion));
    img.src = url.href;
    sprites.set(kind, img);
  }
  return sprites.get(kind);
}

const presets = [
  ['U01','傩面武士 · 请神上身','ult_mask'], ['U02','石敢当 · 泰山压顶','ult_stele'],
  ['U03','孟婆 · 忘川沸腾','ult_wangchuan'], ['U04','白无常 · 索命无常','ult_ribbon'],
  ['U05','纸扎法师 · 纸人抬轿','ult_paper_burst'], ['U06','判官 · 一笔勾销','ult_judge_brush'],
  ['U07','钟馗 · 天师降魔阵','ult_bagua_array'], ['U08','黑无常 · 阴差借道','ult_ghost_gate'],
  ['U09','火狐仙 · 九尾焚天','ult_ninetails'],
];
export const ULT_VFX_PRESETS = presets.map(([heroId,name,kind]) => ({
  id: heroId, heroId, name, spawn(engine) {
    const y = kind === 'ult_ribbon' ? 370 : 260;
    engine.effects.push({ kind, x: 300, y, life: 1.8, maxLife: 1.8 });
    if (heroId === 'U03') engine.zones.push({ x: 300, y, radius: 92, life: 3, maxLife: 3, kind: 'soup' });
  },
}));
for (const [impact,name] of [['hit','普攻'],['crit','暴击'],['kill','斩杀']]) {
  ULT_VFX_PRESETS.push({id:`hit_${impact}`,heroId:null,name:`打击感 · ${name}`,spawn(engine){engine.effects.push({kind:'hit_spark',x:300,y:220,angle:-.4,impact,life:.55,maxLife:.55},{kind:'dmg_text',x:300,y:200,text:impact==='crit'?'1288':'486',isCrit:impact==='crit',trueDmg:impact==='kill',life:1,maxLife:1});}});
}
const reactionPresets = [
  ['melt_shatter', '阴阳反应 · 融煞爆汽', '🔥❄ 融煞爆汽!', '#ff944d', '#6be4ff', 88],
  ['thunder_bind', '阴阳反应 · 天雷拘魂', '⚡魂 天雷拘魂!', '#d494ff', '#ffe27a', 140],
  ['frost_crack', '阴阳反应 · 寒电裂骨', '❄⚡ 寒电裂骨!', '#6ce4ff', '#ffe27a', 74],
  ['soul_blaze', '阴阳反应 · 业火焚魂', '🔥魂 业火焚魂!', '#ff5c48', '#7cf0c2', 78],
];
for (const [reactionId, name, badge, color, secondary, maxR] of reactionPresets) {
  ULT_VFX_PRESETS.push({
    id: `react_${reactionId}`,
    heroId: null,
    name,
    spawn(engine) {
      engine.effects.push(
        { kind: 'reaction_burst', reactionId, x: 300, y: 260, color, secondary, maxR, life: 0.64, maxLife: 0.64 },
        { kind: 'text', x: 300, y: 224, text: badge, color, secondary, badge: true, life: 0.95, maxLife: 0.95 },
      );
    },
  });
}
