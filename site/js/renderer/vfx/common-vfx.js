const TAU = Math.PI * 2;

export const COMMON_VFX_PATHS = Object.freeze({
  hit_spark: '../../../assets/vfx/fx_hit_crit.png',
  lightning: '../../../assets/vfx/fx_lightning.png',
  ring: '../../../assets/vfx/fx_shockwave.png',
  slash: '../../../assets/vfx/fx_slash.png',
  poison: '../../../assets/vfx/fx_poison_pool.png',
  telegraph: '../../../assets/vfx/fx_telegraph_ring.png',
  seal: '../../../assets/vfx/ult_judge_brush.png',
  fire: '../../../assets/vfx/ult_wangchuan.png',
  react_melt: '../../../assets/vfx/fx_react_melt.png',
  react_melt_sheet: '../../../assets/vfx/fx_react_melt_sheet.png',
  react_melt_ground: '../../../assets/vfx/fx_react_melt_ground.png',
  react_thunder: '../../../assets/vfx/fx_react_thunder.png',
  react_thunder_sheet: '../../../assets/vfx/fx_react_thunder_sheet.png',
  react_thunder_ground: '../../../assets/vfx/fx_react_thunder_ground.png',
  react_crack: '../../../assets/vfx/fx_react_crack.png',
  react_crack_sheet: '../../../assets/vfx/fx_react_crack_sheet.png',
  react_crack_ground: '../../../assets/vfx/fx_react_crack_ground.png',
  react_blaze: '../../../assets/vfx/fx_react_blaze.png',
  react_blaze_sheet: '../../../assets/vfx/fx_react_blaze_sheet.png',
  react_blaze_ground: '../../../assets/vfx/fx_react_blaze_ground.png',
});

export const REACTION_VFX_CONFIG = Object.freeze({
  __proto__: null,
  melt_shatter: Object.freeze({
    sheet: 'react_melt_sheet',
    ground: 'react_melt_ground',
    fallback: 'react_melt',
    cols: 4,
    rows: 2,
    frames: 8,
    groundSpin: 0.35,
    sheetScale: 2.35,
    groundScale: 2.15,
    primary: '#ff944d',
    secondary: '#6be4ff',
  }),
  thunder_bind: Object.freeze({
    sheet: 'react_thunder_sheet',
    ground: 'react_thunder_ground',
    fallback: 'react_thunder',
    cols: 4,
    rows: 2,
    frames: 8,
    groundSpin: -0.42,
    sheetScale: 2.15,
    groundScale: 1.95,
    primary: '#d494ff',
    secondary: '#ffe27a',
  }),
  frost_crack: Object.freeze({
    sheet: 'react_crack_sheet',
    ground: 'react_crack_ground',
    fallback: 'react_crack',
    cols: 4,
    rows: 2,
    frames: 8,
    groundSpin: 0.22,
    sheetScale: 2.4,
    groundScale: 2.15,
    primary: '#6ce4ff',
    secondary: '#ffe27a',
  }),
  soul_blaze: Object.freeze({
    sheet: 'react_blaze_sheet',
    ground: 'react_blaze_ground',
    fallback: 'react_blaze',
    cols: 4,
    rows: 2,
    frames: 8,
    groundSpin: -0.5,
    sheetScale: 2.45,
    groundScale: 2.15,
    primary: '#ff5c48',
    secondary: '#7cf0c2',
  }),
});

const images = new Map();
let assetVersion = null;

export function invalidateCommonVfxCache(version = Date.now()) {
  assetVersion = version;
  images.clear();
}
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const unit = value => Math.max(0, Math.min(1, finite(value)));
const hasPosition = effect => effect && Number.isFinite(effect.x) && Number.isFinite(effect.y);

function readyImage(key) {
  if (typeof Image === 'undefined') return;
  if (!images.has(key)) {
    const img = new Image();
    const url = new URL(COMMON_VFX_PATHS[key], import.meta.url);
    if (assetVersion != null) url.searchParams.set('v', String(assetVersion));
    img.src = url.href;
    images.set(key, img);
  }
  const img = images.get(key);
  if (img && img.complete && img.naturalWidth > 0) return img;
}

function drawCentered(ctx, img, width, height = width) {
  ctx.drawImage(img, -width / 2, -height / 2, width, height);
}

function drawReactionAccents(ctx, reactionId, radius, progress, t, primary, secondary) {
  const easeOut = 1 - (1 - progress) * (1 - progress);
  ctx.save();
  try {
    ctx.globalCompositeOperation = 'lighter';
    if (progress < 0.28) {
      const flash = Math.max(0, 1 - progress / 0.28);
      ctx.globalAlpha = flash * flash * 0.78;
      drawFlash(ctx, radius * (0.35 + 0.55 * easeOut), '#fff8e2');
      ctx.rotate(Math.PI * 0.25);
      drawFlash(ctx, radius * (0.28 + 0.42 * easeOut), secondary);
      ctx.rotate(-Math.PI * 0.25);
    }

    if (reactionId === 'melt_shatter') {
      // 冰火双色碎屑 + 灼热气浪环
      ctx.globalAlpha = t * 0.72;
      strokeCircle(ctx, 0, 0, radius * (0.28 + 0.74 * easeOut), primary, 1.4 + t * 1.8);
      for (let i = 0; i < 10; i++) {
        const ang = i * (TAU / 10) + progress * 0.45;
        const dist = radius * (0.22 + (0.68 + (i % 3) * 0.14) * easeOut);
        const px = Math.cos(ang) * dist;
        const py = Math.sin(ang) * dist * 0.64 - progress * 14;
        const sz = (2.6 + (i % 2) * 1.5) * t;
        ctx.fillStyle = i % 2 === 0 ? primary : secondary;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.6, sz), 0, TAU);
        ctx.fill();
      }
    } else if (reactionId === 'thunder_bind') {
      // 首帧天降雷柱光束 + 4 道锯齿紫金分叉电弧
      if (progress < 0.36) {
        const boltAlpha = Math.max(0, 1 - progress / 0.36);
        const w = (10 + 18 * boltAlpha) * (radius / 120);
        ctx.globalAlpha = boltAlpha * 0.85;
        ctx.fillStyle = primary;
        ctx.fillRect(-w, -radius * 1.65, w * 2, radius * 1.65);
        ctx.fillStyle = '#fff6cf';
        ctx.fillRect(-w * 0.38, -radius * 1.65, w * 0.76, radius * 1.65);
      }
      ctx.globalAlpha = t * 0.82;
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 1.2 + t * 1.5;
      for (let i = 0; i < 4; i++) {
        const baseAng = i * (TAU / 4) + 0.38 + Math.floor(progress * 8) * 0.17;
        const reach = radius * (0.35 + 0.62 * easeOut);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        const midX = Math.cos(baseAng + 0.22) * reach * 0.52;
        const midY = Math.sin(baseAng + 0.22) * reach * 0.36;
        ctx.lineTo(midX, midY);
        ctx.lineTo(Math.cos(baseAng - 0.14) * reach, Math.sin(baseAng - 0.14) * reach * 0.68);
        ctx.stroke();
      }
    } else if (reactionId === 'frost_crack') {
      // 8 枚放射状锋利菱形冰棱 + 金蓝高频细电丝
      ctx.globalAlpha = t * 0.85;
      for (let i = 0; i < 8; i++) {
        const ang = i * (TAU / 8) + 0.2;
        const dist = radius * (0.24 + 0.78 * easeOut);
        const len = (8 + (i % 2) * 5) * t;
        ctx.save();
        ctx.translate(Math.cos(ang) * dist, Math.sin(ang) * dist * 0.72);
        ctx.rotate(ang);
        ctx.fillStyle = i % 2 === 0 ? primary : '#e6fcff';
        ctx.beginPath();
        ctx.moveTo(len, 0);
        ctx.lineTo(0, -len * 0.32);
        ctx.lineTo(-len * 0.55, 0);
        ctx.lineTo(0, len * 0.32);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 1 + t * 1.1;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = i * (TAU / 3) + progress * 2.4;
        const r1 = radius * (0.2 + 0.48 * easeOut);
        const r2 = radius * (0.42 + 0.54 * easeOut);
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1 * 0.65);
        ctx.lineTo(Math.cos(a + 0.35) * r2, Math.sin(a + 0.35) * r2 * 0.65);
      }
      ctx.stroke();
    } else if (reactionId === 'soul_blaze') {
      // 双色螺旋升腾冥火/业火火苗 + 飘升余烬
      ctx.globalAlpha = t * 0.84;
      for (let i = 0; i < 6; i++) {
        const ang = i * (TAU / 6) + progress * 2.6;
        const dist = radius * (0.18 + 0.64 * easeOut);
        const px = Math.cos(ang) * dist;
        const py = Math.sin(ang) * dist * 0.55 - progress * (26 + (i % 3) * 8);
        const r = (3.4 + (i % 2) * 1.6) * t;
        ctx.fillStyle = i % 2 === 0 ? primary : secondary;
        ctx.beginPath();
        ctx.ellipse(px, py, Math.max(0.8, r * 0.75), Math.max(1.2, r * 1.55), 0, 0, TAU);
        ctx.fill();
      }
    }
  } finally {
    ctx.restore();
  }
}

export function drawReactionBurstSprite(ctx, effect, remaining) {
  if (!hasPosition(effect)) return false;
  const cfg = REACTION_VFX_CONFIG[effect.reactionId];
  const t = unit(remaining);
  if (!cfg || t === 0) return false;

  const sheet = readyImage(cfg.sheet);
  const ground = readyImage(cfg.ground);
  const fallback = (!sheet || !ground) ? readyImage(cfg.fallback) : undefined;
  if (!sheet && !ground && !fallback) return false;

  const progress = 1 - t;
  const easeOut = 1 - (1 - progress) * (1 - progress);
  const radius = Math.max(0, finite(effect.maxR, 80) || 80);
  const primary = effect.color || cfg.primary;
  const secondary = effect.secondary || cfg.secondary;

  ctx.save();
  try {
    ctx.translate(effect.x, effect.y);

    // Layer 1: 贴地阵纹 / 冲击裂纹（俯视压扁 + 逆/顺时针慢旋 + 渐隐）
    const groundImg = ground || (!sheet ? fallback : null);
    if (groundImg) {
      const groundAlpha = progress < 0.14 ? (progress / 0.14) : Math.pow(t, 0.85);
      const groundSize = radius * cfg.groundScale * (0.48 + 0.56 * easeOut);
      ctx.save();
      ctx.translate(0, radius * 0.12);
      ctx.scale(1, 0.46);
      ctx.rotate(progress * cfg.groundSpin);
      ctx.globalAlpha *= groundAlpha * 0.92;
      drawCentered(ctx, groundImg, groundSize);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= 0.42;
      drawCentered(ctx, groundImg, groundSize * 1.04);
      ctx.restore();
    }

    // Layer 2: 8 帧序列帧爆发主体（4×2 图集逐帧播放 + 爆点加色提亮）
    if (sheet) {
      const frameIndex = Math.min(cfg.frames - 1, Math.floor(progress * cfg.frames));
      const col = frameIndex % cfg.cols;
      const row = Math.floor(frameIndex / cfg.cols);
      const cellW = sheet.naturalWidth / cfg.cols;
      const cellH = sheet.naturalHeight / cfg.rows;
      const size = radius * cfg.sheetScale * (0.76 + 0.34 * easeOut);
      const liftY = effect.reactionId === 'soul_blaze' ? -progress * 14
        : effect.reactionId === 'thunder_bind' ? -radius * 0.12
        : -progress * 4;
      const sheetAlpha = progress > 0.78 ? Math.max(0, (1 - progress) / 0.22) : 1;

      ctx.save();
      ctx.translate(0, liftY);
      ctx.globalAlpha *= sheetAlpha;
      ctx.drawImage(sheet, col * cellW, row * cellH, cellW, cellH, -size / 2, -size / 2, size, size);
      if (progress >= 0.08 && progress <= 0.52) {
        const punch = Math.sin(((progress - 0.08) / 0.44) * Math.PI);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha *= punch * 0.55;
        ctx.drawImage(sheet, col * cellW, row * cellH, cellW, cellH, -size * 0.52, -size * 0.52, size * 1.04, size * 1.04);
      }
      ctx.restore();
    } else if (fallback) {
      const size = radius * (0.64 + 1.36 * progress);
      ctx.save();
      ctx.rotate(progress * 0.28);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= t;
      drawCentered(ctx, fallback, size);
      ctx.restore();
    }

    // Layer 3: 专属程序化瞬闪、雷柱、冰棱与双色微粒增强层
    drawReactionAccents(ctx, effect.reactionId, radius, progress, t, primary, secondary);
  } finally {
    ctx.restore();
  }
  return true;
}

function strokeCircle(ctx, x, y, radius, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, radius), 0, TAU);
  ctx.stroke();
}

function drawFlash(ctx, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-radius, 0);
  ctx.lineTo(0, -radius * 0.32);
  ctx.lineTo(radius, 0);
  ctx.lineTo(0, radius * 0.32);
  ctx.closePath();
  ctx.fill();
}

function drawSpark(ctx, radius, count, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const angle = i * TAU / count;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const tip = radius * (i % 2 ? 0.65 : 1);
    ctx.moveTo(dx * tip, dy * tip);
    ctx.lineTo(dx * 2 - dy * 1.6, dy * 2 + dx * 1.6);
    ctx.lineTo(dx * 4 + dy * 1.6, dy * 4 - dx * 1.6);
    ctx.closePath();
  }
  ctx.fill();
}

function drawInkCut(ctx, reach) {
  ctx.fillStyle = '#3b1125';
  ctx.beginPath();
  ctx.moveTo(-reach, 6);
  ctx.quadraticCurveTo(0, -7, reach, -7);
  ctx.quadraticCurveTo(3, 10, -reach, 6);
  ctx.fill();
  ctx.fillStyle = '#eb344b';
  ctx.beginPath();
  ctx.moveTo(-reach, 5);
  ctx.quadraticCurveTo(0, -6, reach, -7);
  ctx.quadraticCurveTo(0, 3, -reach, 5);
  ctx.fill();
}

function drawImpact(ctx, e, t, progress) {
  ctx.rotate(finite(e.angle, finite(e.seed)) % TAU);
  const scale = Math.max(0, finite(e.scale, 1));
  ctx.scale(scale, scale);
  if (e.impact === 'kill') {
    strokeCircle(ctx, 0, 0, 9 + progress * 56, 'rgba(251, 82, 64, 0.66)', 1 + t * 2);
    const shockwave = readyImage('ring');
    if (shockwave) {
      const alpha = ctx.globalAlpha;
      ctx.globalAlpha = alpha * progress * 0.62;
      drawCentered(ctx, shockwave, 24 + progress * 106);
      ctx.globalAlpha = alpha;
    }
    drawInkCut(ctx, 32 + progress * 27);
    ctx.rotate(Math.PI * 0.5);
    drawInkCut(ctx, 26 + progress * 23);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= t * t;
    drawFlash(ctx, 29 + progress * 12, '#ffe7d2');
    ctx.rotate(Math.PI * 0.5);
    drawFlash(ctx, 34 + progress * 12, '#ff9e79');
  } else if (e.impact === 'crit') {
    strokeCircle(ctx, 0, 0, 7 + progress * 31, 'rgba(255, 183, 83, 0.70)', 1 + t * 1.5);
    const burst = readyImage('hit_spark');
    if (burst) drawCentered(ctx, burst, 52 + progress * 39);
    else drawSpark(ctx, 29 + progress * 16, 10, '#f5643d');
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= t * t;
    drawFlash(ctx, 22 + progress * 7, '#fff0b0');
  } else {
    drawSpark(ctx, 12 + progress * 13, 6, '#ffc35f');
    drawFlash(ctx, 7 + progress * 4, '#fff3bb');
  }
}

function drawSeal(ctx, e, img, progress) {
  if (img) {
    const drop = 1 - Math.min(1, progress * 5);
    const rebound = Math.sin(Math.PI * Math.min(1, progress * 3));
    ctx.translate(0, -26 * drop * drop);
    ctx.scale(1 + rebound * 0.14, 1 - rebound * 0.18);
    drawCentered(ctx, img, 82);
    return;
  }

  // The other seals carry their own glyphs in battle.
  ctx.strokeStyle = e.color || '#ff3b3b';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-26, -26, 52, 52);
  ctx.fillStyle = 'rgba(20, 8, 10, 0.58)';
  ctx.fillRect(-26, -26, 52, 52);
  ctx.fillStyle = ctx.strokeStyle;
  ctx.font = 'bold 34px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(e.text ?? '死', 0, 2);
}

// t is the remaining lifetime fraction. False lets the caller draw its fallback.
export function drawCommonEffect(ctx, e, t, nowSec = 0) {
  if (!hasPosition(e)) return false;
  const { kind } = e;
  if (kind === 'seal' && e.text === '忘川') return false;
  if (kind === 'lightning' && (!Number.isFinite(e.tx) || !Number.isFinite(e.ty))) return false;

  let img;
  if (kind === 'lightning' || kind === 'slash') {
    img = readyImage(kind);
    if (!img) return false;
  } else if (kind === 'ring' || (kind === 'seal' && (e.text == null || e.text === '死'))) {
    img = readyImage(kind);
  } else if (kind !== 'hit_spark' && kind !== 'impact' && kind !== 'seal') {
    return false;
  }

  t = unit(t);
  const progress = 1 - t;
  ctx.save();
  try {
    ctx.globalAlpha *= t;
    if (kind === 'ring') {
      const maxR = Math.max(0, finite(e.maxR, 60));
      const radius = Math.max(0, (1 - t) * maxR);
      strokeCircle(ctx, e.x, e.y, radius, e.color || '#e0b45c', 1 + t * 3);
      if (img && radius > 0) {
        ctx.translate(e.x, e.y);
        ctx.rotate(progress * 0.45);
        drawCentered(ctx, img, radius * 2.08);
      }
    } else if (kind === 'lightning') {
      const dx = e.tx - e.x;
      const dy = e.ty - e.y;
      const length = Math.hypot(dx, dy);
      ctx.translate(e.x + dx / 2, e.y + dy / 2);
      ctx.rotate(Math.atan2(-dx, dy));
      const width = Math.min(120, Math.max(12, length * 0.52));
      const height = Math.max(1, length * 1.04);
      drawCentered(ctx, img, width, height);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= t * (0.48 + Math.sin(finite(nowSec) * 53) * 0.16);
      drawCentered(ctx, img, width, height);
    } else {
      ctx.translate(e.x, e.y);
      if (kind === 'slash') {
        ctx.rotate(finite(e.angle) + progress * 0.65);
        drawCentered(ctx, img, 44 + progress * 23);
      } else if (kind === 'seal') {
        drawSeal(ctx, e, img, progress);
      } else {
        drawImpact(ctx, e, t, progress);
      }
    }
  } finally {
    ctx.restore();
  }
  return true;
}

export function drawZoneSprite(ctx, z, nowSec = 0) {
  if (!hasPosition(z) || !(finite(z.radius) > 0)) return false;
  const poison = z.kind === 'poison';
  if (!poison && z.kind !== 'fire' && z.kind !== 'soup') return false;
  const fade = z.maxLife > 0 ? unit(finite(z.life, z.maxLife) / z.maxLife * 4) : 1;
  if (fade === 0) return false;
  const img = readyImage(poison ? 'poison' : 'fire');
  if (!img) return false;

  const time = finite(nowSec);
  const breath = Math.sin(time * 3.2);
  ctx.save();
  try {
    ctx.translate(z.x, z.y);
    ctx.scale(1, 0.42);
    ctx.rotate(time * (poison ? 0.24 : -0.26));
    ctx.globalAlpha *= fade * (0.80 + breath * 0.07);
    drawCentered(ctx, img, z.radius * (2.08 + breath * 0.06));
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= 0.28 + breath * 0.09;
    const rim = poison ? '#a8fa57' : z.freeze ? '#80d5ff' : '#ff975a';
    strokeCircle(ctx, 0, 0, z.radius * (0.94 + breath * 0.03), rim, 1.5);
  } finally {
    ctx.restore();
  }
  return true;
}

// This paints the warning circle. The caller owns the countdown and caster cue.
export function drawTelegraphSprite(ctx, tg, progress, nowSec = 0) {
  if (!hasPosition(tg) || !(finite(tg.radius) > 0)) return false;
  const img = readyImage('telegraph');
  if (!img) return false;

  progress = unit(progress);
  const time = finite(nowSec);
  const pulse = 0.5 + Math.sin(time * 9) * 0.5;
  const radius = tg.radius;
  ctx.save();
  try {
    ctx.translate(tg.x, tg.y + 4);
    ctx.fillStyle = `rgba(214, 38, 54, ${0.10 + progress * (0.18 + pulse * 0.15)})`;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0, radius * 0.82 * Math.sqrt(progress)), 0, TAU);
    ctx.fill();
    ctx.rotate(time * 0.65);
    drawCentered(ctx, img, radius * 2.08);
    if (progress > 0.78) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= (progress - 0.78) / 0.22 * (0.20 + pulse * 0.50);
      drawCentered(ctx, img, radius * 2.08);
    }
  } finally {
    ctx.restore();
  }
  return true;
}
