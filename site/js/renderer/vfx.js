import { drawDeathDissolve } from './motion/monster-motion.js';
import { drawUltVfx } from './vfx/ult-backrow.js';
import { drawProjectileSprite } from './vfx/proj-vfx.js';
import { drawCommonEffect, drawReactionBurstSprite } from './vfx/common-vfx.js';
import { computeProjectileVisualPos, drawProjectileStyleOverlay } from './vfx/map-vfx.js';
import { TAU, JADE, finite, positive, unit, traceDiamond } from './math.js';

function drawElementProjectile(ctx, element, tail, phase) {
  const sway = Math.sin(phase);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (element) {
    case 'fire': {
      ctx.fillStyle = '#d9522ec9';
      ctx.beginPath();
      ctx.moveTo(-tail, sway * 3);
      ctx.quadraticCurveTo(-tail * 0.42, -5, 1, -4.6);
      ctx.quadraticCurveTo(10, -3, 7, 2);
      ctx.quadraticCurveTo(3, 8, -tail, sway * 3);
      ctx.fill();
      ctx.fillStyle = '#ffd680';
      ctx.beginPath();
      ctx.ellipse(2, 0, 5, 2.7, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffe9ac';
      ctx.fillRect(2, -0.9, 3, 1.8);
      ctx.fillStyle = '#ff9c4fae';
      if (tail > 9) {
        ctx.fillRect(-tail * 0.56, -3.8 - sway * 1.8, 2, 1.2);
        ctx.fillRect(-tail * 0.82, 3.2 + sway, 1.4, 1.4);
      }
      break;
    }
    case 'thunder': {
      const polarity = sway < 0 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(-tail, 0);
      ctx.lineTo(-tail * 0.72, -4 * polarity);
      ctx.lineTo(-tail * 0.52, 3 * polarity);
      ctx.lineTo(-tail * 0.34, -2 * polarity);
      ctx.lineTo(7, 0);
      ctx.strokeStyle = '#a887ffbc';
      ctx.lineWidth = 3.8;
      ctx.stroke();
      ctx.strokeStyle = '#fff0ae';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-2, -4 * polarity); ctx.lineTo(2, 0); ctx.lineTo(-1, 5 * polarity);
      ctx.stroke();
      break;
    }
    case 'frost': {
      ctx.fillStyle = '#75cef07f';
      ctx.beginPath();
      ctx.moveTo(-tail, sway * 2);
      ctx.quadraticCurveTo(-tail * 0.63, -5, 0, -2);
      ctx.lineTo(0, 3);
      ctx.quadraticCurveTo(-tail * 0.55, 5, -tail, sway * 2);
      ctx.fill();
      ctx.fillStyle = '#69cce8';
      ctx.beginPath();
      traceDiamond(ctx, 0, 0, 7, 4.4);
      if (tail > 12) traceDiamond(ctx, -tail * 0.58, sway * 3, 2.7, 1.6);
      ctx.fill();
      ctx.fillStyle = '#e9fcff';
      ctx.beginPath();
      ctx.moveTo(-6, 0); ctx.lineTo(0, -4.4); ctx.lineTo(6, 0);
      ctx.fill();
      break;
    }
    case 'soul': {
      ctx.strokeStyle = '#83b7e4c6';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      for (let i = 0; i < 3 && tail > (i + 1) * 6; i++) {
        const x = -6 - i * 6;
        const y = sway * (i + 1) * 0.8;
        ctx.moveTo(x + 3.6, y);
        ctx.ellipse(x, y, 3.6, i % 2 === 0 ? 2.2 : 1.3, 0, 0, TAU);
      }
      ctx.stroke();
      ctx.fillStyle = '#92ebcc';
      ctx.beginPath();
      ctx.moveTo(-4, -1);
      ctx.quadraticCurveTo(-1, -6, 7, -2 + sway);
      ctx.quadraticCurveTo(2, -1, 6, 3);
      ctx.quadraticCurveTo(-2, 6, -4, -1);
      ctx.fill();
      ctx.strokeStyle = '#2d6685';
      ctx.beginPath();
      ctx.moveTo(-0.5, -1.8); ctx.lineTo(2.5, -1.8);
      ctx.moveTo(1, -2.8); ctx.lineTo(1, 2.8); ctx.lineTo(3.1, 1.1);
      ctx.stroke();
      break;
    }
    default:
      return false;
  }
  return true;
}

export const vfxMethods = {
  // 6 种专属实感弹道渲染
  drawProjectiles(ctx, engine, t) {
    for (const p of engine.projectiles) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
      const angle = Math.atan2(finite(p.ty, p.y) - p.y, finite(p.tx, p.x) - p.x);
      const tail = Math.min(31, positive(p.speed * p.age));
      drawProjectileStyleOverlay(ctx, p, angle, t);
      const vis = computeProjectileVisualPos(p);
      const visScale = (p.sub ? 0.72 : 1) * vis.scale;
      ctx.save();
      ctx.translate(vis.drawX, vis.drawY);
      if (visScale !== 1) ctx.scale(visScale, visScale);

      if (p.element) {
        if (drawProjectileSprite(ctx, { ...p, x: 0, y: 0, sub: false }, angle, t)) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha *= 0.65;
          ctx.rotate(angle);
          drawElementProjectile(ctx, p.element, tail, finite(finite(t) * 43 + p.x * 0.17));
          ctx.restore();
          ctx.restore();
          continue;
        }
        ctx.save();
        ctx.rotate(angle);
        const drawn = drawElementProjectile(ctx, p.element, tail, finite(finite(t) * 43 + p.x * 0.17));
        ctx.restore();
        if (drawn) {
          ctx.restore();
          continue;
        }
      }

      // 新发射的弹道尾端留在发射点，飞行后逐渐展开。
      if (tail > 2) {
        ctx.save();
        ctx.rotate(angle);
        const glow = ctx.createLinearGradient(-tail, 0, 4, 0);
        glow.addColorStop(0, 'transparent');
        glow.addColorStop(0.68, p.color || JADE);
        glow.addColorStop(1, '#fff4d7');
        ctx.globalAlpha = 0.58;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.moveTo(-tail, 0);
        ctx.quadraticCurveTo(-tail * 0.26, -3.8, 4, -1.5);
        ctx.lineTo(4, 1.5);
        ctx.quadraticCurveTo(-tail * 0.26, 3.8, -tail, 0);
        ctx.fill();
        ctx.restore();
      }

      if (drawProjectileSprite(ctx, { ...p, x: 0, y: 0, sub: false }, angle, t)) {
        ctx.restore();
        continue;
      }

      if (p.style === 'sword') {
        // 钟馗：金色斩鬼弯月剑气
        ctx.rotate(angle);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(-4, 0, 14, -1.05, 1.05);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(-2, 0, 13, -0.85, 0.85);
        ctx.stroke();
      } else if (p.style === 'brush') {
        // 判官：飞旋朱砂墨刃 + 黑红墨迹
        ctx.rotate(angle);
        ctx.strokeStyle = 'rgba(255, 59, 59, 0.45)';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-18, 0); ctx.lineTo(8, 0);
        ctx.stroke();
        ctx.fillStyle = '#ff3b3b';
        ctx.beginPath();
        ctx.moveTo(11, 0); ctx.lineTo(-4, -5); ctx.lineTo(-9, 0); ctx.lineTo(-4, 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#14080a';
        ctx.beginPath();
        ctx.arc(-2, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.style === 'crane') {
        // 纸扎法师：发光青玉纸鹤
        ctx.rotate(angle);
        const flap = Math.sin(t * 28) * 3;
        ctx.fillStyle = '#e8fff5';
        ctx.strokeStyle = '#4de2a8';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(-6, -10 + flap);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-6, 10 - flap);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.style === 'soup') {
        // 孟婆：翻滚炽橙忘川汤碗
        ctx.rotate(p.age * 14);
        ctx.fillStyle = '#3c2520';
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = '#ff7b47';
        ctx.beginPath();
        ctx.ellipse(0, 0, 7.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(-2, -3, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.style === 'chain') {
        // 黑无常：幽蓝勾魂链钩
        ctx.rotate(angle);
        ctx.strokeStyle = '#70b5ff';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(-22, 0); ctx.lineTo(4, 0);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = '#d9eeff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(5, 0, 5, -1.3, 1.3);
        ctx.stroke();
      } else if (p.style === 'foxfire') {
        // 火狐仙：粉金狐火彗星
        ctx.rotate(angle);
        const grad = ctx.createLinearGradient(-20, 0, 8, 0);
        grad.addColorStop(0, 'rgba(255, 93, 143, 0)');
        grad.addColorStop(0.6, '#ff5d8f');
        grad.addColorStop(1, '#fff3b0');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.quadraticCurveTo(-4, -7, -20, 0);
        ctx.quadraticCurveTo(-4, 7, 10, 0);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  },

  drawEffects(ctx, engine, nowSec = 0) {
    for (const e of engine.effects) {
      if (!e || !Number.isFinite(e.x) || !Number.isFinite(e.y)
        || (e.life != null && !Number.isFinite(e.life))) continue;
      const maxLife = positive(e.maxLife ?? 1);
      const t = unit(finite(e.life, maxLife) / maxLife);
      if (t === 0) continue;

      // 外部构造的 VFX 也共用这个入口，异常几何参数在进入绘制前丢弃。
      if ((e.radius != null && (!Number.isFinite(e.radius) || e.radius < 0))
        || (e.size != null && (!Number.isFinite(e.size) || e.size < 0))
        || (e.scale != null && (!Number.isFinite(e.scale) || e.scale < 0))
        || (e.seed != null && !Number.isFinite(e.seed))
        || (e.angle != null && !Number.isFinite(e.angle))
        || (e.toY != null && !Number.isFinite(e.toY))
        || (e.kind !== 'ring' && e.maxR != null && (!Number.isFinite(e.maxR) || e.maxR < 0))
        || (e.tx != null && !Number.isFinite(e.tx))
        || (e.ty != null && !Number.isFinite(e.ty))) continue;

      if (e.kind === 'death_dissolve') {
        drawDeathDissolve(ctx, e);
        continue;
      }
      if (drawCommonEffect(ctx, e, t, finite(nowSec))) continue;
      if (drawUltVfx(ctx, e, finite(nowSec))) continue;
      ctx.save();
      const hasReactionSprite = e.kind === 'reaction_burst' && drawReactionBurstSprite(ctx, e, t);
      ctx.globalAlpha = t;
      if (e.kind === 'lightning' && Number.isFinite(e.tx) && Number.isFinite(e.ty)) {
        const mx1 = e.x * 0.65 + e.tx * 0.35 + (Math.random() - 0.5) * 18;
        const my1 = e.y * 0.65 + e.ty * 0.35;
        const mx2 = e.x * 0.30 + e.tx * 0.70 + (Math.random() - 0.5) * 18;
        const my2 = e.y * 0.30 + e.ty * 0.70;
        ctx.strokeStyle = e.color || '#f0c85a';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y); ctx.lineTo(mx1, my1); ctx.lineTo(mx2, my2); ctx.lineTo(e.tx, e.ty);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else if (e.kind === 'ring') {
        const r = positive((1 - t) * positive(finite(e.maxR, 60)));
        ctx.strokeStyle = e.color || '#e0b45c';
        ctx.lineWidth = 3 * t + 1;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.kind === 'slash') {
        ctx.strokeStyle = e.color || '#fff';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 20, -0.9, 1.2);
        ctx.stroke();
      } else if (e.kind === 'seal') {
        const scale = 1 + (1 - t) * 0.15 + (t > 0.75 ? (t - 0.75) * 3 : 0);
        ctx.translate(e.x, e.y);
        ctx.scale(scale, scale);
        ctx.strokeStyle = e.color || '#ff3b3b';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-26, -26, 52, 52);
        ctx.fillStyle = 'rgba(20, 8, 10, 0.58)';
        ctx.fillRect(-26, -26, 52, 52);
        ctx.fillStyle = e.color || '#ff3b3b';
        ctx.font = 'bold 34px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(e.text, 0, 2);
      } else if (e.kind === 'reaction_burst') {
        const progress = 1 - t;
        const maxR = positive(e.maxR || 80);
        const rOuter = positive(maxR * (0.28 + progress * 0.72));

        if (hasReactionSprite) {
          ctx.restore();
          continue;
        }

        const rInner = positive(maxR * (0.14 + progress * 0.56));
        ctx.translate(e.x, e.y);

        // 中心瞬闪光晕
        if (t > 0.45) {
          ctx.save();
          ctx.globalAlpha = unit((t - 0.45) * 1.15);
          const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, rOuter * 0.85);
          halo.addColorStop(0, '#fff9e6');
          halo.addColorStop(0.45, e.color || '#ff944d');
          halo.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, 0, rOuter * 0.85, 0, TAU);
          ctx.fill();
          ctx.restore();
        }

        // 双色扩散冲击环
        ctx.strokeStyle = e.color || '#ff944d';
        ctx.lineWidth = positive(3.4 * t + 1.2);
        ctx.beginPath();
        ctx.arc(0, 0, rOuter, 0, TAU);
        ctx.stroke();

        ctx.strokeStyle = e.secondary || '#6be4ff';
        ctx.lineWidth = positive(2.4 * t + 0.8);
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, rInner, progress * 2.2, progress * 2.2 + TAU);
        ctx.stroke();
        ctx.setLineDash([]);

        // 8 道放射灵芒火花
        ctx.strokeStyle = '#fff3d1';
        ctx.lineWidth = positive(1.8 * t + 0.6);
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = (i * TAU) / 8 + progress * 0.5;
          const x0 = Math.cos(ang) * (rInner * 0.65);
          const y0 = Math.sin(ang) * (rInner * 0.65);
          const x1 = Math.cos(ang) * (rOuter * 1.06);
          const y1 = Math.sin(ang) * (rOuter * 1.06);
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
        }
        ctx.stroke();
      } else if (e.kind === 'impact') {
        this.drawImpact(ctx, e, t);
      } else if (e.kind === 'text') {
        if (e.badge) {
          const pop = t > 0.78 ? 1 + (1 - (t - 0.78) / 0.22) * 0.16 : 1;
          ctx.translate(e.x, e.y);
          ctx.scale(pop, pop);
          ctx.font = 'bold 13px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const measured = ctx.measureText ? ctx.measureText(e.text) : null;
          const tw = Math.max(66, (measured?.width ?? String(e.text || '').length * 10) + 14);
          ctx.fillStyle = 'rgba(18, 12, 16, 0.88)';
          ctx.strokeStyle = e.color || '#ffd27d';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(-tw / 2, -10, tw, 20, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fff8e8';
          ctx.fillText(e.text, 0, 0.5);
        } else {
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
          ctx.strokeText(e.text, e.x, e.y);
          ctx.fillStyle = e.color || '#fff';
          ctx.fillText(e.text, e.x, e.y);
        }
      }
      ctx.restore();
    }
  },

  drawImpact(ctx, effect, remaining) {
    const opacity = unit(remaining);
    if (opacity === 0 || !Number.isFinite(effect.x) || !Number.isFinite(effect.y)) return;
    const progress = 1 - opacity;
    const hit = effect.impact === 'hit';
    const kill = effect.impact === 'kill';
    const spread = positive((hit ? 13 : kill ? 28 : 25) * (1 - opacity * opacity));
    const count = hit ? 3 : 6;
    const lift = kill ? 15 : 6;
    const seed = finite(effect.seed) % TAU;
    ctx.translate(effect.x, effect.y);

    if (!hit) {
      // 暴击为金色锐芒，击杀为向上升散的青白碎光。
      ctx.strokeStyle = kill ? '#a9edcc' : '#ffd17c';
      ctx.globalAlpha = unit(opacity * 0.58);
      ctx.lineWidth = positive(0.8 + opacity * 0.7);
      ctx.beginPath();
      const radius = positive(4 + spread * 0.82);
      ctx.ellipse(0, 0, radius, radius * 0.63, 0, seed, seed + 1.32);
      ctx.moveTo(Math.cos(seed + 2.9) * radius, Math.sin(seed + 2.9) * radius * 0.63);
      ctx.ellipse(0, 0, radius, radius * 0.63, 0, seed + 2.9, seed + 4.67);
      ctx.stroke();
    }

    ctx.globalAlpha = opacity;
    ctx.fillStyle = hit ? JADE : kill ? '#b7f1d5' : '#ffe09b';
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const angle = seed + i * 2.4;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const x = dx * spread * (0.68 + i * 0.08);
      const y = dy * spread * 0.72 - progress * lift;
      const length = positive((hit ? 3.4 : 6.8) * opacity);
      ctx.moveTo(x + dx * length, y + dy * length);
      ctx.lineTo(x - dy * 1.35, y + dx * 1.35);
      ctx.lineTo(x - dx * 1.7, y - dy * 1.7);
      ctx.lineTo(x + dy * 1.35, y - dx * 1.35);
      ctx.closePath();
    }
    ctx.fill();

    if (!hit && opacity > 0.67) {
      ctx.fillStyle = kill ? '#d8f8e8' : '#fff5ca';
      ctx.globalAlpha = unit((opacity - 0.67) * 2);
      ctx.beginPath();
      traceDiamond(ctx, 0, -1, 6, 7.5);
      ctx.fill();
    }
  },
};
