import { TAU } from '../math.js';
import { frontlineVfx } from './ult-frontline.js';
import { getUltSprite } from './ult-sprites.js';

const renderers = new Map(Object.entries({
  ...frontlineVfx,

  ult_wangchuan(ctx, { effect, p, hasSprite, sprite, softBackdrop, glowRing, ellipse }) {
    // 忘川沸汤阵：俯视压扁贴地旋转 + 呼吸脉动 + 发光边缘，不叠粗杂线
    const radius = Math.max(0, effect.radius ?? (effect.color === '#5ecbff' ? 124 : 92));
    const spread = Math.max(0, radius * (0.28 + 0.72 * Math.min(1, p * 3.0)));
    const pulse = 1 + 0.035 * Math.sin(p * 14);
    const isFrost = effect.color === '#5ecbff';
    if (hasSprite) {
      softBackdrop(0, 4, spread * 1.04, spread * 0.38, 0.34);
      ctx.save();
      ctx.scale(1, 0.42);
      sprite(0, 0, spread * 2.08 * pulse, { rot: p * 1.15, glow: isFrost ? 0.15 : 0.28 * (1 - p * 0.5) });
      ctx.restore();
      glowRing(0, 0, spread * 0.96, spread * 0.38, isFrost ? '#6be4ff' : '#ff944d', 2.4, 0.55 * (1 - p * 0.5));
      for (let i = 0; i < 5; i++) {
        const a = i * TAU / 5 + p * 1.8;
        const rx = Math.cos(a) * spread * 0.65;
        const ry = Math.sin(a) * spread * 0.22 - p * 22;
        ellipse(rx, ry, 2.2, 2.2, isFrost ? '#a8f2ff' : '#ffd285');
      }
      return;
    }
    ellipse(0, 0, spread, spread * 0.31, 'rgba(27, 16, 26, 0.54)');
    ctx.strokeStyle = effect.color ?? '#e86a3a';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const r = spread * (1 - i * 0.22);
      const angle = p * 2.3 + i * 2.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.32, 0, angle, angle + Math.PI * 1.25);
      ctx.stroke();
    }
    ctx.fillStyle = '#f2d39f';
    ctx.font = 'bold 19px serif';
    ctx.textAlign = 'center';
    ctx.fillText('忘川', 0, -8 - 14 * p);
  },

  ult_ribbon(ctx, { p, hasSprite, sprite, glowRing }) {
    // 白无常索命白练：裁剪高速抽出展开 + 前沿幽蓝寒光锋线，去掉厚重黑灰粗线
    const length = 300 * Math.min(1, p * 5.8);
    if (hasSprite) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-95, -length - 12, 190, length + 28);
      ctx.clip();
      sprite(0, -145, 290, { sx: 0.72, sy: 1.06, glow: Math.exp(-p * 4.5) * 0.5 });
      ctx.restore();
      glowRing(0, -length, 26 * (1 - p * 0.4), 7, '#a8e4ff', 2.6, 0.75 * (1 - p));
      return;
    }
    const sway = 18 * Math.sin(p * Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, 19);
    ctx.bezierCurveTo(-sway, -length * 0.33, sway, -length * 0.67, 0, -length);
    ctx.strokeStyle = '#24313e';
    ctx.lineWidth = 27;
    ctx.stroke();
    ctx.strokeStyle = '#cadde0';
    ctx.lineWidth = 15 * (1 - p * 0.55);
    ctx.stroke();
    ctx.strokeStyle = '#fff5d7';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  },

  ult_paper_burst(ctx, { p, hasSprite, sprite, glowRing }) {
    // 纸扎法师纸人爆裂：翡翠灵光爆发 + 手绘贴图弹性舒展旋转消散
    if (hasSprite) {
      const bloom = Math.min(1, p * 3.6);
      const burst = Math.exp(-p * 6);
      glowRing(0, -10, 24 + 86 * bloom, 16 + 52 * bloom, '#6df7c7', 3.0 * (1 - p * 0.6), 0.72 * (1 - p));
      sprite(0, -16 * p, 92 + 108 * bloom, { rot: p * 0.38, glow: burst * 0.6 });
      return;
    }
    for (let i = 0; i < 12; i++) {
      const flight = Math.min(1, (p - (i % 3) * 0.09) * 1.5);
      if (flight <= 0) continue;
      const angle = i * 2.399963;
      const spread = 14 + flight * (44 + (i % 5) * 12);
      ctx.save();
      ctx.translate(Math.cos(angle) * spread, Math.sin(angle) * spread * 0.62 - flight * 22);
      ctx.rotate(angle + flight * 2);
      ctx.fillStyle = i % 3 ? '#dec897' : '#a4b7a0';
      ctx.beginPath();
      ctx.moveTo(-5, -8); ctx.lineTo(2, -8); ctx.lineTo(6, -4);
      ctx.lineTo(6, 8); ctx.lineTo(-5, 8); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#942f2b';
      ctx.fillRect(-2, -2, 4, 5);
      ctx.restore();
    }
  },

  ult_judge_brush(ctx, { p, hasSprite, sprite, softBackdrop, glowRing, ellipse }) {
    // 判官一笔勾销：极速朱砂斜斩 -> 0.11s 重重落印回弹 + 加色闪耀
    if (p < 0.26 || !hasSprite) {
      const cut = Math.min(1, p * 9);
      ctx.save();
      ctx.globalAlpha *= hasSprite ? Math.max(0, 1 - p * 4) : 1;
      ctx.beginPath();
      ctx.moveTo(-70, 32);
      ctx.quadraticCurveTo(-70 + 58 * cut, 32 - 68 * cut, -70 + 146 * cut, 32 - 70 * cut);
      ctx.strokeStyle = '#17141c';
      ctx.lineWidth = 22 * (1 - p * 0.55);
      ctx.stroke();
      ctx.strokeStyle = '#e04838';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.restore();
    }
    if (p >= 0.11) {
      const impact = Math.exp(-(p - 0.11) * 14);
      if (hasSprite) {
        softBackdrop(0, 0, 68, 56, 0.36 * (1 - p * 0.5));
        glowRing(0, -2, 34 + (p - 0.11) * 88, 28 + (p - 0.11) * 72, '#ff684a', 3.2 * (1 - p * 0.6), 0.75 * (1 - p));
      }
      const painted = sprite(0, -4, 146 + 44 * impact, { glow: impact * 0.75 });
      if (!painted) {
        const size = 24 + 9 * impact;
        ctx.strokeStyle = '#e0604a';
        ctx.lineWidth = 3;
        ctx.strokeRect(-size, -size, size * 2, size * 2);
        ctx.fillStyle = '#ed7654';
        ctx.font = 'bold 42px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('死', 0, 2);
      }
      for (let i = 0; i < 6; i++) {
        const angle = i * 2.399963;
        ellipse(Math.cos(angle) * (36 + p * 60), Math.sin(angle) * (24 + p * 44), 2.2, 2.2, i % 2 ? '#ffd27a' : '#ff5a45');
      }
    }
  },

  ult_bagua_array(ctx, { p, punch, hasSprite, sprite, softBackdrop, glowRing, line }) {
    // 钟馗八卦天师阵：透视贴地旋转 + 雷落节拍加色脉冲
    const thunderPulse = Math.max(0, Math.sin(p * Math.PI * 8)) * (1 - p * 0.4);
    if (hasSprite) softBackdrop(0, 0, 108 * punch, 60 * punch, 0.32 * (1 - p * 0.4));
    ctx.save();
    ctx.scale(punch, punch * 0.56);
    if (!sprite(0, 0, 214, { rot: p * 0.75, glow: 0.18 + thunderPulse * 0.42 })) {
      ctx.rotate(p * 0.54);
      ctx.strokeStyle = '#dbaa55';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 92, 0, TAU);
      ctx.moveTo(66, 0);
      ctx.arc(0, 0, 66, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = '#f1d495';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate(i * TAU / 8);
        for (let j = 0; j < 3; j++) {
          const y0 = 71 + j * 6;
          ctx.moveTo(-9, y0);
          if ((i >> j) & 1) {
            ctx.lineTo(-3, y0);
            ctx.moveTo(3, y0);
          }
          ctx.lineTo(9, y0);
        }
        ctx.restore();
      }
      ctx.stroke();
    }
    ctx.restore();
    glowRing(0, 0, 102 * punch, 56 * punch, '#ffe082', 2.4, 0.45 * (1 - p * 0.5) + thunderPulse * 0.3);
    for (let i = 0; i < 4; i++) {
      const strike = (p - i * 0.12) * 4;
      if (strike < 0 || strike >= 1) continue;
      const px = (i - 1.5) * 37;
      const strikeAlpha = ctx.globalAlpha;
      ctx.globalAlpha *= 1 - strike;
      line('#fff0b8', 3, [px - 5, -94, px + 7, -55, px - 8, -28, px, 4]);
      ctx.globalAlpha = strikeAlpha;
    }
  },

  ult_ghost_gate(ctx, { p, grow, hasSprite, sprite, softBackdrop, glowRing, ellipse }) {
    // 黑无常鬼门关：从地底裁剪拔地而起 + 门洞幽蓝鬼火呼吸脉冲
    const rise = Math.min(1, p * 4.2);
    const size = 176;
    if (hasSprite) {
      softBackdrop(0, 18, 86 * rise, 26 * rise, 0.38 * (1 - p * 0.5));
      glowRing(0, 20, 46 + p * 68, 16 + p * 22, '#70b5ff', 2.6 * (1 - p * 0.5), 0.7 * (1 - p));
      ctx.save();
      ctx.beginPath();
      ctx.rect(-size * 0.6, 26 - size * rise, size * 1.2, size * rise + 6);
      ctx.clip();
      sprite(0, 26 - size * 0.45, size, { glow: 0.2 + 0.35 * Math.exp(-p * 4) });
      ctx.restore();
    } else {
      const opening = 64 * grow;
      ctx.beginPath();
      ctx.moveTo(-opening, 23); ctx.lineTo(-opening, -43);
      ctx.quadraticCurveTo(0, -119, opening, -43);
      ctx.lineTo(opening, 23); ctx.closePath();
      ctx.fillStyle = 'rgba(16, 14, 24, 0.66)';
      ctx.fill();
      ctx.strokeStyle = '#8396b9';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const travel = (p - i * 0.075) * 1.45;
      if (travel <= 0) continue;
      const px = (i - 2) * 20 * (grow + travel * 0.35);
      const py = -22 + travel * 54;
      ellipse(px, py, 3, 4.5, '#a8e4ff');
    }
  },

  ult_ninetails(ctx, { p, hasSprite, sprite, glowRing, ellipse, line }) {
    // 火狐仙九尾焚天：底部锚点扇形舒展 + 轻微摇曳 + 加色焰光
    const bloom = Math.min(1, p * 4.2);
    const sway = Math.sin(p * 11) * 0.05;
    const size = 224 * (0.45 + 0.6 * bloom);
    if (hasSprite) {
      glowRing(0, 6, 36 + p * 82, 16 + p * 32, '#ff7899', 2.6 * (1 - p * 0.5), 0.65 * (1 - p));
    }
    const painted = sprite(0, 14 - size * 0.38, size, { rot: sway, glow: 0.25 + 0.45 * Math.exp(-p * 5) });
    for (let i = 0; i < 9; i++) {
      const tail = Math.min(1, (p - Math.abs(i - 4) * 0.037) * 5);
      if (tail <= 0) continue;
      const angle = -Math.PI + (i + 0.5) * Math.PI / 9;
      const reach = tail * (84 + (4 - Math.abs(i - 4)) * 10);
      if (painted) {
        const drift = reach * (0.72 + 0.38 * p);
        const px = Math.cos(angle) * drift;
        const py = 7 + Math.sin(angle) * drift;
        ellipse(px, py, 2.2, 2.2, i % 2 ? '#ff7b9c' : '#ffd88a');
        continue;
      }
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = i % 2 ? '#b9494e' : '#db794b';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(reach * 0.42, -16 * tail, reach, 0);
      ctx.quadraticCurveTo(reach * 0.51, 20 * tail, 0, 0);
      ctx.fill();
      line('#f4c380', 1.8, [reach * 0.34, 1, reach * 0.67, -3, reach * 0.91, 0]);
      ctx.restore();
    }
  },
}));

// Combat effects in the caller's world space.
export function drawUltVfx(ctx, effect, t = 0) {
  // The live soup cast already emits the named seal at the pool center.
  const kind = effect.kind === 'seal' && effect.text === '忘川' ? 'ult_wangchuan' : effect.kind;
  const render = renderers.get(kind);
  if (!render) return false;
  const maxLife = effect.maxLife > 0 ? effect.maxLife : 1;
  const p = Math.max(0, Math.min(1, 1 - (effect.life ?? maxLife) / maxLife));
  if (p === 1) return true;
  const fade = Math.min(1, (1 - p) * 4);
  const grow = Math.min(1, p * 5);
  const punch = grow + 0.42 * Math.sin(Math.PI * grow);
  const img = getUltSprite(kind);
  const x = effect.x ?? 0, y = effect.y ?? 0;
  ctx.save();
  ctx.translate(x, y);
  if (effect.scale && effect.scale !== 1) ctx.scale(effect.scale, effect.scale);
  ctx.globalAlpha *= fade;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const line = (color, width, points) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.stroke();
  };
  const ellipse = (x0, y0, rx, ry, color) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x0, y0, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU); ctx.fill();
  };
  const hasSprite = Boolean(img && img.complete && img.naturalWidth > 0);
  const sprite = (cx, cy, size, opts = {}) => {
    if (!hasSprite || !(size > 0)) return false;
    const { rot = 0, sx = 1, sy = 1, alpha = 1, glow = 0 } = opts;
    ctx.save();
    ctx.translate(cx, cy);
    if (rot) ctx.rotate(rot);
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    if (alpha !== 1) ctx.globalAlpha *= Math.max(0, alpha);
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    if (glow > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= Math.min(1, glow);
      const gs = size * 1.06;
      ctx.drawImage(img, -gs / 2, -gs / 2, gs, gs);
    }
    ctx.restore();
    return true;
  };
  const glowRing = (cx, cy, rx, ry, color, width = 2.4, alpha = 0.7) => {
    if (rx <= 0 || ry <= 0 || alpha <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= Math.min(1, alpha);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  };
  const softBackdrop = (cx, cy, rx, ry, alpha = 0.34) => {
    if (rx <= 0 || ry <= 0 || alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ellipse(cx, cy, rx, ry, 'rgba(8, 10, 16, 0.85)');
    ctx.restore();
  };
  render(ctx, { effect, p, grow, punch, x, y, line, ellipse, hasSprite, sprite, glowRing, softBackdrop });
  ctx.restore();
  return true;
}
