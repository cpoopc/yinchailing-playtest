import { TAU } from '../math.js';

export const frontlineVfx = {
  ult_mask(ctx, { p, punch, hasSprite, sprite, softBackdrop, glowRing, line, ellipse }) {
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
      return;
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
  },

  ult_stele(ctx, { p, sprite, softBackdrop, glowRing, line }) {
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
  },

  front_axe_cleave(ctx, { effect, p, hasSprite, sprite }) {
    // 傩面武士近战鬼斧横扫：贴图加载时干净挥出翡翠斧芒 + 加色刀锋残影，不再叠旧粗弧线
    const rad = Math.max(0, effect.radius || 52);
    ctx.rotate(effect.angle ? effect.angle + Math.PI / 2 : 0);
    if (hasSprite) {
      const sz = rad * (effect.wide ? 2.15 : 1.75);
      const swing = -0.55 + Math.min(1, p * 2.4) * 1.1;
      sprite(0, -10, sz, { rot: swing, glow: Math.exp(-p * 5) * 0.65 });
      return;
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
  },

  front_quake_slam(ctx, { effect, p, grow, hasSprite, sprite, glowRing }) {
    // 石敢当普攻：贴图存在时压扁贴地冲击裂纹 + 金雷脉冲，彻底去掉粗糙灰方块
    const rad = Math.max(0, effect.radius || 60);
    const curR = rad * (0.42 + grow * 0.68);
    if (hasSprite) {
      ctx.save();
      ctx.scale(1, 0.54);
      sprite(0, 4, curR * 2.15, { rot: p * 0.15, glow: Math.exp(-p * 6) * 0.65 });
      ctx.restore();
      glowRing(0, 2, curR * 1.05, curR * 0.52, '#ffe082', 3.0 * (1 - p * 0.6), 0.7 * (1 - p));
      return;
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
  },

  stone_rebound_ring(ctx, { effect, p, grow }) {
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
  },

  taunt_mark(ctx, { effect, p }) {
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
  },

  ground_pulse(ctx, { effect, p }) {
    // 傩面 T3 请神金身：贴地低亮青金节拍波（不与头顶/护盾糊在一起）
    const rad = Math.max(0, effect.maxR || 94) * (0.28 + p * 0.75);
    ctx.scale(1, 0.45);
    ctx.strokeStyle = effect.color || 'rgba(110, 245, 198, 0.52)';
    ctx.lineWidth = 2.6 * (1 - p * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, TAU);
    ctx.stroke();
  },

  guard_pulse(ctx, { effect, p, x, y, ellipse }) {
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
  },

  kb_dust(ctx, { effect, p, y, ellipse }) {
    // 击退脚底拖尘轨迹，放大击退距离可读性
    const dy = (effect.toY ?? y - 24) - y;
    for (let i = 0; i < 4; i++) {
      const f = i / 3;
      const r = (5 - i * 0.7) * (1 + p * 0.6);
      ellipse((i % 2 === 0 ? -4 : 4) * (1 - f * 0.4), dy * f, r, r * 0.6, `rgba(225, 206, 165, ${0.55 * (1 - p)})`);
    }
  },

  stele_shadow(ctx, { p }) {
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
  },

  hit_spark(ctx, { effect, p, line }) {
    const size = effect.impact === 'kill' ? 1.5 : effect.impact === 'crit' ? 1.25 : 1;
    ctx.rotate(effect.angle || 0);
    ctx.scale(size, size);
    line('#fff2c6', 5, [-25, 10, 25, -10]);
    line('#ef654c', 2, [-35, 16, 32, -13]);
    for (let i = 0; i < 9; i++) {
      const a = i * TAU / 9;
      line(i % 2 ? '#f8ca67' : '#b73c42', 2, [
        Math.cos(a) * 9, Math.sin(a) * 9,
        Math.cos(a) * (20 + p * 20), Math.sin(a) * (20 + p * 20),
      ]);
    }
    if (effect.impact === 'crit') {
      line('#fff', 3, [-30, 0, 30, 0]);
      line('#fff', 3, [0, -30, 0, 30]);
    }
  },

  dmg_text(ctx, { effect, p }) {
    const scale = (effect.isCrit ? 1.35 : 1) * (1 + 0.45 * Math.exp(-p * 7) * Math.sin(p * 18));
    ctx.translate(0, -50 * (1 - (1 - p) * (1 - p)));
    ctx.scale(scale, scale);
    ctx.font = 'bold 25px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1b1420';
    ctx.fillStyle = effect.isCrit ? '#ffd365' : effect.trueDmg ? '#ff698b' : '#fff';
    const text = String(effect.text ?? effect.damage ?? effect.value ?? '0');
    ctx.strokeText(text, 0, 0);
    ctx.fillText(text, 0, 0);
  },
};
