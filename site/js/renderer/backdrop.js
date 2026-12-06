import { WAVES } from '../data/config.js';
import { WORLD } from '../engine/world.js';
import { drawChapterAmbientVfx } from './vfx/map-vfx.js';
import { JADE, GOLD, positive, unit, cycle } from './math.js';

const WALL_SEALS = ['鎮', '敕', '封', '令', '鎮'];
const WALL_CRACKS = [
  [30, 0, 34, 5, 31, 8, 39, 13, 37, 17],
  [103, -1, 98, 5, 101, 9, 94, 14, 96, 18],
  [69, -1, 72, 5, 67, 10, 73, 13, 69, 19],
  [134, 0, 138, 6, 134, 9, 141, 13, 139, 18],
];

export const backdropMethods = {
  drawBackdrop(ctx, engine, t) {
    let paint = this.backdropPaint.get(ctx);
    if (!paint) {
      const base = ctx.createLinearGradient(0, 0, 0, WORLD.H);
      base.addColorStop(0, '#19222b');
      base.addColorStop(0.55, '#1d2738');
      base.addColorStop(1, '#121824');

      const edge = ctx.createRadialGradient(200, 275, 110, 200, 275, 350);
      edge.addColorStop(0, 'rgba(6, 10, 16, 0)');
      edge.addColorStop(0.66, 'rgba(6, 10, 16, 0.34)');
      edge.addColorStop(1, 'rgba(6, 10, 16, 0.92)');

      const boss = ctx.createRadialGradient(200, 242, 105, 200, 242, 325);
      boss.addColorStop(0, 'rgba(40, 9, 19, 0)');
      boss.addColorStop(0.76, 'rgba(40, 9, 19, 0.28)');
      boss.addColorStop(1, 'rgba(71, 15, 28, 0.72)');

      const mist = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      mist.addColorStop(0, 'rgba(143, 213, 194, 0.35)');
      mist.addColorStop(0.48, 'rgba(95, 167, 157, 0.14)');
      mist.addColorStop(1, 'rgba(95, 167, 157, 0)');
      paint = { base, edge, boss, mist };
      this.backdropPaint.set(ctx, paint);
    }

    const chapterId = engine.chapterId || 'ch1';
    const chapterBg = this.bgImgs[chapterId] || (this.lazy ? this.ensureBackdrop?.(chapterId) : null) || this.bgImgs.ch1;
    if (chapterBg?.ready) {
      ctx.drawImage(chapterBg.img, 0, 0, WORLD.W, WORLD.H);
    } else if (this.bgReady && this.bgImg) {
      ctx.drawImage(this.bgImg, 0, 0, WORLD.W, WORLD.H);
    } else {
      ctx.fillStyle = paint.base;
      ctx.fillRect(0, 0, WORLD.W, WORLD.H);
    }

    const totalWaves = engine.waves?.length || WAVES.length;
    const wave = unit(engine.waveIndex / Math.max(1, totalWaves - 1));
    ctx.save();
    ctx.globalAlpha = unit(0.22 + wave * 0.22);
    ctx.fillStyle = paint.edge;
    ctx.fillRect(0, 0, WORLD.W, WORLD.H);
    ctx.restore();

    drawChapterAmbientVfx(ctx, engine, t, WORLD);
  },

  drawWellAura(ctx, t) {
    const x = WORLD.W / 2;
    const y = 48;
    const mist = this.backdropPaint.get(ctx)?.mist;
    if (mist) {
      for (let i = 0; i < 3; i++) {
        const drift = t * 0.68 + i * 2.1;
        const width = positive(57 + i * 13 + Math.sin(drift) * 9);
        const height = positive(14 + i * 4);
        ctx.save();
        ctx.translate(x + Math.sin(drift) * (8 + i * 14), y + i * 12);
        ctx.scale(width, height);
        ctx.globalAlpha = unit(0.66 - i * 0.16);
        ctx.fillStyle = mist;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      }
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.52);
    const breath = unit(0.9 + Math.sin(t * 1.4) * 0.1);
    for (let i = 0; i < 3; i++) {
      const phase = cycle(t * 0.32 + i / 3);
      const start = t * 0.22 + i * 2.1;
      const radius = positive(12 + phase * 37);
      ctx.globalAlpha = unit(Math.sin(phase * Math.PI) * 0.31 * breath);
      ctx.lineWidth = positive(1.4 - phase * 0.72);
      ctx.strokeStyle = i === 1 ? '#6baca0' : JADE;
      ctx.beginPath();
      ctx.arc(0, 0, radius, start, start + Math.PI * 1.18);
      ctx.moveTo(Math.cos(start + 3.9) * radius, Math.sin(start + 3.9) * radius);
      ctx.arc(0, 0, radius, start + 3.9, start + 5.12);
      ctx.stroke();
    }
    ctx.restore();
  },

  drawAmbientForeground(ctx, t) {
    for (const w of this.wisps) {
      const phase = cycle(w.offset + t * (w.kind === 0 ? 0.032 : 0.026));
      const sway = Math.sin(t * 1.7 + w.phase);
      const x = w.x + sway * 7;
      const y = 30 + (w.kind === 0 ? phase : 1 - phase) * (WORLD.WALL_Y - 53);
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = unit(Math.sin(phase * Math.PI) * (0.25 + sway * 0.1));

      if (w.kind === 0) {
        // 纸钱翻面时收窄，中孔用细墨线刻出。
        ctx.rotate(sway * 0.8 + w.phase);
        ctx.scale(positive(0.26 + Math.abs(sway) * 0.74), 1);
        ctx.fillStyle = '#ccb071';
        ctx.fillRect(-2, -3, 4, 6);
        ctx.fillStyle = '#3c3029';
        ctx.fillRect(-0.7, -0.7, 1.4, 1.4);
      } else if (w.kind === 1) {
        ctx.fillStyle = '#a19a92';
        ctx.fillRect(-0.7, 0, 1.4, 1.4);
        ctx.fillRect(2, 3, 0.8, 0.8);
      } else {
        ctx.fillStyle = '#74d5b5';
        ctx.beginPath();
        ctx.moveTo(-1.6, 0);
        ctx.quadraticCurveTo(-1.8, -2, sway * 1.4, -5);
        ctx.quadraticCurveTo(2.5, -0.4, 1.4, 1);
        ctx.quadraticCurveTo(0, 2.6, -1.6, 0);
        ctx.fill();
      }
      ctx.restore();
    }
  },

  drawWallBarrier(ctx, engine, t) {
    const damage = unit(1 - engine.wallHp / engine.wallMaxHp);
    const flash = unit(engine.wallFlash);
    const warning = unit((damage - 0.55) / 0.45);
    const breath = unit(0.68 + Math.sin(t * 3.2) * 0.32);
    const width = positive(WORLD.ROAD_RIGHT - WORLD.ROAD_LEFT - 12);
    ctx.save();
    ctx.translate(WORLD.ROAD_LEFT + 6, WORLD.WALL_Y);
    ctx.fillStyle = `rgba(104, 12, 23, ${unit(damage * 0.17 + warning * breath * 0.24 + flash * 0.39)})`;
    ctx.fillRect(0, -6, width, 24);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#271d17';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(width, 0);
    ctx.stroke();
    ctx.strokeStyle = damage > 0.55 || flash > 0 ? '#ee6c59' : GOLD;
    ctx.globalAlpha = unit(0.43 + breath * 0.21 + flash * 0.35);
    ctx.lineWidth = 1.25;
    ctx.stroke();

    if (engine.wallShield > 0) {
      const shieldRatio = unit(engine.wallShield / (engine.wallMaxHp * 0.35));
      ctx.save();
      ctx.globalAlpha = unit(0.42 + breath * 0.28);
      ctx.strokeStyle = '#7bf5d0';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(width * Math.max(0.18, shieldRatio), -4);
      ctx.stroke();
      ctx.fillStyle = 'rgba(110, 245, 200, 0.14)';
      ctx.fillRect(0, -8, width, 10);
      ctx.restore();
    }

    ctx.font = 'bold 10px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ec8266';
    for (let i = 0; i < WALL_SEALS.length; i++) {
      const x = (i + 0.5) * width / WALL_SEALS.length;
      const lit = unit(0.5 + Math.sin(t * 3 - i * 1.38) * 0.5);
      ctx.globalAlpha = unit(0.39 + lit * 0.42 + flash * 0.18);
      ctx.fillText(WALL_SEALS[i], x, 8);
      ctx.fillRect(x - 7, 12, 3, 0.65);
      ctx.fillRect(x + 4, 3, 3, 0.65);
    }

    for (let i = 0; i < WALL_CRACKS.length; i++) {
      const intensity = unit((damage - (0.08 + i * 0.15)) * 4);
      if (intensity === 0) break;
      const crack = WALL_CRACKS[i];
      ctx.beginPath();
      ctx.moveTo(crack[0], crack[1]);
      for (let j = 2; j < crack.length; j += 2) ctx.lineTo(crack[j], crack[j + 1]);
      ctx.moveTo(crack[4], crack[5]);
      ctx.lineTo(crack[4] + 6, crack[5] + 1);
      ctx.lineTo(crack[4] + 9, crack[5] + 5);
      ctx.globalAlpha = unit(intensity * 0.89);
      ctx.strokeStyle = '#120b0e';
      ctx.lineWidth = 2.1;
      ctx.stroke();
      ctx.globalAlpha = unit(intensity * (0.24 + warning * breath * 0.39 + flash * 0.56));
      ctx.strokeStyle = '#f17457';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.restore();
  },
};
