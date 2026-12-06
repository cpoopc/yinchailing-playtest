// Combat effects in the caller's world space.
const kinds = new Set([
  'ult_mask', 'ult_stele', 'ult_wangchuan', 'ult_ribbon', 'ult_paper_burst', 'ult_judge_brush',
  'ult_bagua_array', 'ult_ghost_gate', 'ult_ninetails',
  'front_axe_cleave', 'front_quake_slam', 'stone_rebound_ring',
  'taunt_mark', 'ground_pulse', 'guard_pulse', 'kb_dust', 'stele_shadow',
  'hit_spark', 'dmg_text',
]);
const TAU = Math.PI * 2;
const spritePaths = {
  ult_mask: '../assets/vfx/ult_mask.png',
  ult_stele: '../assets/vfx/ult_stele.png',
  ult_wangchuan: '../assets/vfx/ult_wangchuan.png',
  ult_ribbon: '../assets/vfx/ult_ribbon.png',
  ult_paper_burst: '../assets/vfx/ult_paper_burst.png',
  ult_judge_brush: '../assets/vfx/ult_judge_brush.png',
  ult_bagua_array: '../assets/vfx/ult_bagua_array.png',
  ult_ghost_gate: '../assets/vfx/ult_ghost_gate.png',
  ult_ninetails: '../assets/vfx/ult_ninetails.png',
  front_axe_cleave: '../assets/vfx/vfx_U01_axe_cleave.png',
  front_quake_slam: '../assets/vfx/vfx_U02_quake_slam.png',
};
const sprites = new Map();

function getUltSprite(kind) {
  if (typeof Image === 'undefined' || !Object.hasOwn(spritePaths, kind)) return;
  if (!sprites.has(kind)) {
    const img = new Image();
    img.src = new URL(spritePaths[kind], import.meta.url).href;
    sprites.set(kind, img);
  }
  return sprites.get(kind);
}

export function drawUltVfx(ctx, effect, t = 0) {
  // The live soup cast already emits the named seal at the pool center.
  const kind = effect.kind === 'seal' && effect.text === '忘川' ? 'ult_wangchuan' : effect.kind;
  if (!kinds.has(kind)) return false;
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
  switch (kind) {
    case 'ult_mask': {
      // 精修赤金傩面：暗晕托底 + 弹性冲出 + 爆点加色高光 + 极细旋转金环
      const maskAlpha = p < 0.16 ? p / 0.16 : p < 0.62 ? 1 : Math.max(0, 1 - (p - 0.62) / 0.38);
      ctx.globalAlpha *= maskAlpha;
      const lift = -36 - Math.min(1, p * 3.4) * 34;
      ctx.translate(0, lift);
      const burst = Math.exp(-Math.pow((p - 0.16) * 7, 2));
      if (hasSprite) {
        softBackdrop(0, 6, 74, 62, 0.32 * (1 - p * 0.5));
        glowRing(0, 0, 56 + p * 38, 56 + p * 38, '#f5d278', 2.2 * (1 - p * 0.6), 0.55 * (1 - p));
        sprite(0, 0, 146 * (0.72 + 0.32 * punch), { glow: burst * 0.55 });
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6 + p * 1.4;
          const r = 52 + p * 44;
          ellipse(Math.cos(a) * r, Math.sin(a) * r, 2.2, 2.2, i % 2 ? '#ffe399' : '#6df7c7');
        }
        break;
      }
      // 无头/加载前程序化回退
      ctx.save();
      ctx.rotate(p * 0.65);
      ctx.strokeStyle = '#e7c56d';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10;
        line('#f5d57a', 2.5, [Math.cos(a) * 62, Math.sin(a) * 62, Math.cos(a) * 73, Math.sin(a) * 73]);
      }
      ctx.restore();
      // 双角
      ctx.fillStyle = '#c88c3a';
      ctx.strokeStyle = '#ffe599';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-22, -38); ctx.quadraticCurveTo(-40, -64, -26, -72); ctx.quadraticCurveTo(-18, -54, -12, -44); ctx.closePath();
      ctx.moveTo(22, -38); ctx.quadraticCurveTo(40, -64, 26, -72); ctx.quadraticCurveTo(18, -54, 12, -44); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // 赤褐木雕面具主体（棱角分明，非平涂圆脸）
      ctx.fillStyle = '#6e231c';
      ctx.strokeStyle = '#e8bd63';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -46);
      ctx.lineTo(34, -30);
      ctx.lineTo(38, 6);
      ctx.lineTo(22, 42);
      ctx.lineTo(0, 50);
      ctx.lineTo(-22, 42);
      ctx.lineTo(-38, 6);
      ctx.lineTo(-34, -30);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // 朱漆裂纹与额间金纹
      line('#ff5947', 2, [-20, -30, -10, -18, -16, -6]);
      line('#ff5947', 2, [22, -26, 14, -14, 20, 4]);
      line('#f6d47a', 3, [-12, -33, 0, -24, 12, -33]);
      // 木雕怒目眉峰与青金鬼眼
      line('#f6d47a', 5, [-30, -18, -12, -10, -4, -14]);
      line('#f6d47a', 5, [30, -18, 12, -10, 4, -14]);
      ellipse(-16, -6, 9, 4.5, '#190c0c');
      ellipse(16, -6, 9, 4.5, '#190c0c');
      ellipse(-16, -6, 4.2, 2.5, '#6df7c7');
      ellipse(16, -6, 4.2, 2.5, '#6df7c7');
      // 阔鼻与露齿獠牙
      line('#d49e48', 3, [0, -8, -7, 10, 7, 10, 0, -8]);
      ctx.fillStyle = '#1b0a0a';
      ctx.beginPath();
      ctx.moveTo(-20, 22); ctx.quadraticCurveTo(0, 16, 20, 22); ctx.quadraticCurveTo(0, 38, -20, 22); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.moveTo(-14, 21); ctx.lineTo(-10, 31); ctx.lineTo(-6, 22);
      ctx.moveTo(14, 21); ctx.lineTo(10, 31); ctx.lineTo(6, 22);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'ult_stele': {
      const fallT = Math.min(1, p * 5.2);
      const drop = (1 - fallT * fallT) * 190;
      const landed = p >= 0.19;
      const impact = landed ? Math.min(1, (p - 0.19) * 3.2) : 0;
      const squash = landed ? Math.exp(-(p - 0.19) * 11) * Math.sin((p - 0.19) * 28) : 0;
      if (landed) {
        softBackdrop(0, 2, 72 + 44 * impact, 24 + 14 * impact, 0.35 * (1 - impact * 0.6));
        glowRing(0, 0, 26 + 98 * impact, 10 + 32 * impact, '#f5d278', 4.2 * (1 - impact * 0.7), 0.85 * (1 - impact));
        glowRing(0, 0, 16 + 68 * impact, 6 + 22 * impact, '#fff1c2', 2.2 * (1 - impact * 0.7), 0.75 * (1 - impact));
      }
      const size = 160;
      if (!sprite(0, -drop - size * 0.42, size, {
        sx: 1 + 0.16 * squash,
        sy: 1 - 0.14 * squash,
        glow: landed ? Math.exp(-(p - 0.19) * 9) * 0.55 : 0,
      })) {
        if (landed) {
          for (let i = 0; i < 8; i++) {
            const a = i * TAU / 8;
            line('#d5bc8e', 2, [0, 0, Math.cos(a) * 45, Math.sin(a) * 18, Math.cos(a) * 88, Math.sin(a) * 34]);
          }
        }
        ctx.fillStyle = '#77766c'; ctx.strokeStyle = '#d3c5a0'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(-42,-drop-110); ctx.quadraticCurveTo(0,-drop-145,42,-drop-110); ctx.lineTo(42,-drop); ctx.lineTo(-42,-drop); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#3b3030'; ctx.font = 'bold 20px serif'; ctx.textAlign = 'center';
        [...'泰山石敢当'].forEach((c,i) => ctx.fillText(c,0,-drop-94+i*20));
      }
      break;
    }
    case 'ult_wangchuan': {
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
        break;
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
      break;
    }
    case 'ult_ribbon': {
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
        break;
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
      break;
    }
    case 'ult_paper_burst': {
      // 纸扎法师纸人爆裂：翡翠灵光爆发 + 手绘贴图弹性舒展旋转消散
      if (hasSprite) {
        const bloom = Math.min(1, p * 3.6);
        const burst = Math.exp(-p * 6);
        glowRing(0, -10, 24 + 86 * bloom, 16 + 52 * bloom, '#6df7c7', 3.0 * (1 - p * 0.6), 0.72 * (1 - p));
        sprite(0, -16 * p, 92 + 108 * bloom, { rot: p * 0.38, glow: burst * 0.6 });
        break;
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
      break;
    }
    case 'ult_judge_brush': {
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
      break;
    }
    case 'ult_bagua_array': {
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
      break;
    }
    case 'ult_ghost_gate': {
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
      break;
    }
    case 'ult_ninetails': {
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
      break;
    }
    case 'front_axe_cleave': {
      // 傩面武士近战鬼斧横扫：贴图加载时干净挥出翡翠斧芒 + 加色刀锋残影，不再叠旧粗弧线
      const rad = Math.max(0, effect.radius || 52);
      ctx.rotate(effect.angle ? effect.angle + Math.PI / 2 : 0);
      if (hasSprite) {
        const sz = rad * (effect.wide ? 2.15 : 1.75);
        const swing = -0.55 + Math.min(1, p * 2.4) * 1.1;
        sprite(0, -10, sz, { rot: swing, glow: Math.exp(-p * 5) * 0.65 });
        break;
      }
      const sweep = -Math.PI * 0.92 + p * Math.PI * 0.55;
      ctx.strokeStyle = 'rgba(77, 226, 168, 0.32)';
      ctx.lineWidth = 18 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.arc(0, 6, rad * (0.85 + p * 0.2), sweep - 0.55, sweep + 0.65);
      ctx.stroke();
      ctx.strokeStyle = effect.color || '#69f5c2';
      ctx.lineWidth = 6.5 * (1 - p * 0.35);
      ctx.beginPath();
      ctx.arc(0, 6, rad * (0.9 + p * 0.18), sweep - 0.5, sweep + 0.65);
      ctx.stroke();
      ctx.strokeStyle = '#fff3b8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 6, rad * (0.96 + p * 0.16), sweep - 0.32, sweep + 0.68);
      ctx.stroke();
      break;
    }
    case 'front_quake_slam': {
      // 石敢当普攻：贴图存在时压扁贴地冲击裂纹 + 金雷脉冲，彻底去掉粗糙灰方块
      const rad = Math.max(0, effect.radius || 60);
      const curR = rad * (0.42 + grow * 0.68);
      if (hasSprite) {
        ctx.save();
        ctx.scale(1, 0.54);
        sprite(0, 4, curR * 2.15, { rot: p * 0.15, glow: Math.exp(-p * 6) * 0.65 });
        ctx.restore();
        glowRing(0, 2, curR * 1.05, curR * 0.52, '#ffe082', 3.0 * (1 - p * 0.6), 0.7 * (1 - p));
        break;
      }
      ctx.fillStyle = `rgba(212, 169, 78, ${0.24 * (1 - p)})`;
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.arc(0, 12, curR, -Math.PI * 0.88, -Math.PI * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = effect.color || '#f2c96b';
      ctx.lineWidth = 4.5 * (1 - p * 0.45);
      ctx.beginPath();
      ctx.arc(0, 12, curR, -Math.PI * 0.88, -Math.PI * 0.12);
      ctx.stroke();
      break;
    }
    case 'stone_rebound_ring': {
      // 石敢当 T1B 磐石反震：从六角石壁向外弹出的短促锐利金石环
      const rad = Math.max(0, effect.radius || 86) * (0.35 + grow * 0.72);
      ctx.strokeStyle = '#ffe294';
      ctx.lineWidth = 5 * (1 - p * 0.6);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6 - Math.PI / 6;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad * 0.65;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(212, 169, 78, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.78, 0, TAU);
      ctx.stroke();
      break;
    }
    case 'taunt_mark': {
      // 被嘲讽/破甲目标头顶的简短醒目符印
      const pop = 1 + 0.3 * Math.exp(-p * 8);
      ctx.translate(0, -6 - p * 8);
      ctx.scale(pop, pop);
      ctx.fillStyle = 'rgba(14, 24, 20, 0.85)';
      ctx.strokeStyle = effect.color || '#69f5c2';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-14, -9, 28, 17, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = effect.color || '#69f5c2';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(effect.text || '傩', 0, 0);
      break;
    }
    case 'ground_pulse': {
      // 傩面 T3 请神金身：贴地低亮青金节拍波（不与头顶/护盾糊在一起）
      const rad = Math.max(0, effect.maxR || 94) * (0.28 + p * 0.75);
      ctx.scale(1, 0.45);
      ctx.strokeStyle = effect.color || 'rgba(110, 245, 198, 0.52)';
      ctx.lineWidth = 2.6 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, TAU);
      ctx.stroke();
      break;
    }
    case 'guard_pulse': {
      // 石敢当护佑生效：沿连线送一道亮金脉冲，并在被保护后排脚下闪六角石盾纹
      const tx = (effect.tx ?? 0) - x;
      const ty = (effect.ty ?? 0) - y;
      const px = tx * Math.min(1, p * 2.2);
      const py = ty * Math.min(1, p * 2.2);
      ctx.strokeStyle = `rgba(255, 224, 128, ${0.85 * (1 - p)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ellipse(px, py, 5.5, 5.5, '#fff3b8');
      // 受保护后排脚下六角盾纹闪光
      ctx.save();
      ctx.translate(tx, ty);
      ctx.scale(1, 0.55);
      ctx.strokeStyle = '#ffd966';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6;
        const hx = Math.cos(a) * (24 + p * 10);
        const hy = Math.sin(a) * (24 + p * 10);
        if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'kb_dust': {
      // 击退脚底拖尘轨迹，放大击退距离可读性
      const dy = (effect.toY ?? y - 24) - y;
      for (let i = 0; i < 4; i++) {
        const f = i / 3;
        const r = (5 - i * 0.7) * (1 + p * 0.6);
        ellipse((i % 2 === 0 ? -4 : 4) * (1 - f * 0.4), dy * f, r, r * 0.6, `rgba(225, 206, 165, ${0.55 * (1 - p)})`);
      }
      break;
    }
    case 'stele_shadow': {
      // 石敢当 T3 第二碑独立预落黑影（收缩聚焦预告砸落点）
      const shrink = 1.35 - p * 0.45;
      ctx.scale(shrink, shrink * 0.48);
      ctx.fillStyle = `rgba(10, 8, 6, ${0.22 + p * 0.45})`;
      ctx.strokeStyle = `rgba(245, 201, 98, ${0.4 + p * 0.5})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, TAU);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'hit_spark': {
      const size=effect.impact==='kill'?1.5:effect.impact==='crit'?1.25:1;ctx.rotate(effect.angle || 0);ctx.scale(size,size);
      line('#fff2c6',5,[-25,10,25,-10]);line('#ef654c',2,[-35,16,32,-13]);for(let i=0;i<9;i++){const a=i*TAU/9;line(i%2?'#f8ca67':'#b73c42',2,[Math.cos(a)*9,Math.sin(a)*9,Math.cos(a)*(20+p*20),Math.sin(a)*(20+p*20)]);}if(effect.impact==='crit'){line('#fff',3,[-30,0,30,0]);line('#fff',3,[0,-30,0,30]);}break;
    }
    case 'dmg_text': {
      const scale=(effect.isCrit?1.35:1)*(1+0.45*Math.exp(-p*7)*Math.sin(p*18));ctx.translate(0,-50*(1-(1-p)*(1-p)));ctx.scale(scale,scale);ctx.font='bold 25px sans-serif';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#1b1420';ctx.fillStyle=effect.isCrit?'#ffd365':effect.trueDmg?'#ff698b':'#fff';const text=String(effect.text ?? effect.damage ?? effect.value ?? '0');ctx.strokeText(text,0,0);ctx.fillText(text,0,0);break;
    }
  }
  ctx.restore();
  return true;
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
