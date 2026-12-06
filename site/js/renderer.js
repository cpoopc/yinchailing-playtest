import { TOWER_CONFIGS, FACTIONS, HERO_CONFIGS, MONSTER_CONFIGS, WAVES } from './config.js';
import { CHAPTERS, getAllMonsterConfigs } from './chapters.js';
import { WORLD } from './engine.js';
import {
  computeHeroTransform,
  drawHeroAmbient,
  computeMonsterTransform,
  drawMonsterPersonality,
  drawDeathDissolve,
} from './entity-motion.js';
import { drawUltVfx } from './ult-vfx.js';
import { drawProjectileSprite } from './proj-vfx.js';
import { drawCommonEffect, drawZoneSprite, drawTelegraphSprite } from './common-vfx.js';
import {
  drawChapterAmbientVfx,
  computeProjectileVisualPos,
  drawProjectileStyleOverlay,
} from './map-vfx.js';

const TAU = Math.PI * 2;
const JADE = '#a2dfc9';
const GOLD = '#e1bd79';
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const positive = (value) => Math.max(0, finite(value));
const unit = (value) => Math.min(1, positive(value));
const cycle = (value) => ((value % 1) + 1) % 1;
const VILLAGE_LANTERNS = [[98, 245], [302, 245], [98, 342], [302, 342]];
const WALL_SEALS = ['鎮', '敕', '封', '令', '鎮'];
const WALL_CRACKS = [
  [30, 0, 34, 5, 31, 8, 39, 13, 37, 17],
  [103, -1, 98, 5, 101, 9, 94, 14, 96, 18],
  [69, -1, 72, 5, 67, 10, 73, 13, 69, 19],
  [134, 0, 138, 6, 134, 9, 141, 13, 139, 18],
];

function traceDiamond(ctx, x, y, rx, ry) {
  ctx.moveTo(x - rx, y);
  ctx.lineTo(x, y - ry);
  ctx.lineTo(x + rx, y);
  ctx.lineTo(x, y + ry);
  ctx.closePath();
}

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

// 先天八卦沿圆周排列，复用线段路径。
const TRIGRAMS = [0b111, 0b110, 0b101, 0b100, 0b000, 0b001, 0b010, 0b011];

// 定制暗黑中式民俗水墨渲染器（支持真实精灵贴图 + 6种专属弹道）
export class BattleRenderer {
  constructor() {
    this.bgImgs = {};
    this.bgReady = false;
    for (const ch of CHAPTERS) {
      const img = new Image();
      const entry = { img, ready: false };
      img.onload = () => {
        entry.ready = true;
        if (ch.id === 'ch1') this.bgReady = true;
      };
      img.src = `${ch.bgImg}?v=2`;
      this.bgImgs[ch.id] = entry;
    }
    this.bgImg = this.bgImgs.ch1.img;

    this.sprites = {};
    this.preloadSprites();
    this.trigrams = new Path2D();
    TRIGRAMS.forEach((trigram, i) => {
      const angle = i * TAU / 8;
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      const line = (from, to, y) => {
        this.trigrams.moveTo(from * cos - y * sin, from * sin + y * cos);
        this.trigrams.lineTo(to * cos - y * sin, to * sin + y * cos);
      };
      for (let row = 0; row < 3; row++) {
        const y = -21 + row * 2.35;
        if (trigram & (1 << row)) {
          line(-3.7, 3.7, y);
        } else {
          line(-3.7, -0.95, y);
          line(0.95, 3.7, y);
        }
      }
    });

    this.backdropPaint = new WeakMap();
    // 粒子沿路缘漂移，位置随时间计算，纸钱与符灰共享固定数量的粒子。
    this.wisps = Array.from({ length: 15 }, (_, i) => ({
      x: i % 2 === 0 ? 23 + (i * 17 % 73) : WORLD.W - 23 - (i * 17 % 73),
      offset: i * 0.618,
      phase: i * 2.4,
      kind: i % 3,
    }));
  }

  preloadSprites() {
    const allMonsters = getAllMonsterConfigs();
    const keys = [
      ...Object.keys(HERO_CONFIGS).map(id => `hero_${id}`),
      ...Object.keys(allMonsters).map(id => `monster_${id}`),
      ...Object.keys(TOWER_CONFIGS).map(id => `tower_${id}`),
    ];
    for (const key of keys) {
      const img = new Image();
      const entry = { img, ready: false };
      img.onload = () => { entry.ready = true; };
      const monsterId = key.startsWith('monster_') ? key.slice(8) : null;
      const customSrc = monsterId && allMonsters[monsterId]?.sprite;
      img.src = `${customSrc || `./assets/sprites/${key}.png`}?v=3`;
      this.sprites[key] = entry;
    }
  }

  getSprite(key) {
    const s = this.sprites[key];
    return s && s.ready ? s.img : null;
  }

  render(ctx, engine, dragState, nowSec, uiState = {}) {
    ctx.save();
    if (engine.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * engine.shake, (Math.random() - 0.5) * engine.shake);
    }

    this.drawBackdrop(ctx, engine, nowSec);
    this.drawZones(ctx, engine, nowSec);
    this.drawTowerRangePreview(ctx, engine, uiState, nowSec);
    this.drawWallBarrier(ctx, engine, nowSec);
    this.drawTowers(ctx, engine, nowSec);
    this.drawHeroSlots(ctx, engine, dragState, nowSec);
    this.drawHeroes(ctx, engine, dragState, nowSec);
    this.drawDolls(ctx, engine, nowSec);
    this.drawMonsters(ctx, engine, nowSec, uiState.inspectedMonsterId);
    this.drawProjectiles(ctx, engine, nowSec);
    this.drawTelegraphs(ctx, engine, nowSec);
    this.drawEffects(ctx, engine, nowSec);
    this.drawAmbientForeground(ctx, nowSec);

    if (engine.bulletTime) {
      const tipY = WORLD.HERO_SLOTS[0].y - 58;
      ctx.fillStyle = 'rgba(8, 18, 26, 0.28)';
      ctx.fillRect(0, 0, WORLD.W, WORLD.H);
      ctx.save();
      ctx.fillStyle = 'rgba(12, 18, 24, 0.88)';
      ctx.strokeStyle = '#4de2a8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(WORLD.W / 2 - 96, tipY, 192, 24, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4de2a8';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⏱ 子弹时间 · 拖至发光槽位换位', WORLD.W / 2, tipY + 12);
      ctx.restore();
    }

    ctx.restore();
  }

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

    const chapterBg = this.bgImgs[engine.chapterId || 'ch1'] || this.bgImgs.ch1;
    if (chapterBg?.ready) {
      ctx.drawImage(chapterBg.img, 0, 0, WORLD.W, WORLD.H);
    } else if (this.bgReady) {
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
  }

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
  }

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
  }

  drawZones(ctx, engine, t) {
    for (const z of engine.zones) {
      const ratio = unit(z.life / z.maxLife);
      const radius = positive(z.radius);
      if (ratio === 0 || radius === 0 || !Number.isFinite(z.x) || !Number.isFinite(z.y)) continue;
      if (drawZoneSprite(ctx, z, t)) continue;
      ctx.save();
      const baseColor = z.kind === 'poison'
        ? [140, 224, 56]
        : z.kind === 'frost_mist'
          ? [115, 220, 248]
          : z.freeze
            ? [82, 184, 255]
            : [255, 106, 43];
      const g = ctx.createRadialGradient(z.x, z.y, Math.min(8, radius * 0.5), z.x, z.y, radius);
      g.addColorStop(0, `rgba(${baseColor[0]},${baseColor[1]},${baseColor[2]},${0.42 * ratio})`);
      g.addColorStop(0.75, `rgba(${baseColor[0]},${baseColor[1]},${baseColor[2]},${0.18 * ratio})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(z.x, z.y, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(${baseColor[0]},${baseColor[1]},${baseColor[2]},${0.5 * ratio})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(z.x, z.y, positive(radius * (0.85 + Math.sin(t * 5) * 0.04)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawTowerRangePreview(ctx, engine, uiState, t) {
    const selectedSlotId = uiState.selectedTower?.id ?? uiState.selectedTower;
    const slotId = selectedSlotId ?? uiState.activeTowerSlotId;
    if (slotId == null) return;
    const tower = engine.towers.find(x => x.id === slotId);
    if (!tower) return;
    if (selectedSlotId != null) this.drawSelectedTowerAnchor(ctx, tower, t);
    const typeKey = tower.type || uiState.previewTowerType || 'censer';
    const cfg = TOWER_CONFIGS[typeKey];
    if (!cfg) return;
    const rangePx = positive(cfg.range * WORLD.GRID);

    ctx.save();
    ctx.beginPath();
    ctx.arc(tower.x, tower.y, rangePx, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(94, 242, 194, 0.12)';
    ctx.fill();
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -t * 18;
    ctx.strokeStyle = cfg.color || '#5ef2c2';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  drawSelectedTowerAnchor(ctx, tower, t) {
    const pulse = Math.sin(t * 2.8);
    const radiusX = (tower.type ? 38 : 34) + pulse * 1.5;
    const radiusY = (tower.type ? 38 : 27) + pulse * 1.5;
    const top = 14;

    ctx.save();
    ctx.strokeStyle = '#bdd69a';
    ctx.lineWidth = 1.3;
    ctx.globalAlpha *= 0.68 + pulse * 0.16;
    ctx.beginPath();
    ctx.ellipse(tower.x, tower.y, radiusX, radiusY, 0, 0, TAU);
    ctx.stroke();

    ctx.globalAlpha *= 0.72;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(tower.x, tower.y - radiusY - 3);
    ctx.lineTo(tower.x, top);
    ctx.stroke();

    ctx.fillStyle = '#d7df9e';
    ctx.beginPath();
    ctx.arc(tower.x, top, 2.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  drawTelegraphs(ctx, engine, t) {
    for (const tg of engine.telegraphs) {
      if (!Number.isFinite(tg.x) || !Number.isFinite(tg.y) || !Number.isFinite(tg.timer)) continue;
      const progress = 1 - unit(tg.timer / tg.maxTimer);
      const radius = positive(tg.radius);
      ctx.save();
      const y = tg.y + 4;
      const caster = engine.monsters.find(m => m.uid === tg.casterUid);
      if (caster) {
        const originY = caster.y + positive(caster.cfg.radius) * 0.58;
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = -t * 23;
        ctx.beginPath();
        ctx.moveTo(caster.x, originY);
        ctx.lineTo(tg.x, tg.y + 12);
        ctx.strokeStyle = '#2a0c12ac';
        ctx.lineWidth = 3.4;
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 148, 132, ${0.58 + progress * 0.34})`;
        ctx.lineWidth = 1.35;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.ellipse(caster.x, originY, positive(caster.cfg.radius) + 4, 7, 0, 0, TAU);
        ctx.stroke();
      }

      if (!drawTelegraphSprite(ctx, { ...tg, y }, progress, t)) {
        // 朱砂外环保留石道纹理，内侧弧线显示蓄力进度。
        ctx.beginPath();
        ctx.arc(tg.x, y, radius, 0, TAU);
        ctx.fillStyle = `rgba(179, 36, 45, ${0.17 + progress * 0.25})`;
        ctx.fill();
        ctx.strokeStyle = '#ff776a';
        ctx.lineWidth = 1.7;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(tg.x, y, positive(radius - 5), -Math.PI / 2, -Math.PI / 2 + TAU * progress);
        ctx.strokeStyle = '#ffd0a4';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.save();
        ctx.translate(tg.x, y);
        ctx.rotate(t * 0.94);
        ctx.scale((radius + 7) / 21, (radius + 7) / 21);
        ctx.strokeStyle = '#ff988ba6';
        ctx.lineWidth = 0.8;
        ctx.stroke(this.trigrams);
        ctx.restore();
      }

      // 倒计时警示文字
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.9)';
      ctx.lineWidth = 3;
      ctx.fillStyle = '#ffe066';
      const label = `⚠ ${tg.timer.toFixed(1)}s 轰击灵脉!`;
      const labelY = Math.min(WORLD.H - 8, y + radius + 8);
      ctx.strokeText(label, tg.x, labelY);
      ctx.fillText(label, tg.x, labelY);
      ctx.restore();
    }
  }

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
  }

  drawTowers(ctx, engine, t) {
    const builtCount = engine.getBuiltTowerCount ? engine.getBuiltTowerCount() : engine.towers.filter(x => x.type).length;
    const towerCap = engine.maxTowers ?? 2;
    const hasTowerSlotLeft = builtCount < towerCap;

    for (const tower of engine.towers) {
      const canNew = !tower.type && hasTowerSlotLeft && engine.soulfire >= 40;
      const canUp = tower.type && tower.level < 3 && engine.soulfire >= TOWER_CONFIGS[tower.type].costs[tower.level];

      ctx.save();
      ctx.translate(tower.x, tower.y);

      if (!tower.type) {
        if (!hasTowerSlotLeft) {
          // 已建满 2 座机关塔：其余石台静默熄灭，保持战场清爽
          ctx.restore();
          continue;
        }
        this.drawFormation(ctx, 0, 0, {
          size: 1.12, tilt: 0.82, angle: t * 0.34 + tower.id * 0.7,
          color: canNew ? JADE : '#ab9b71', strength: canNew ? 0.94 : 0.57,
        });
        ctx.fillStyle = canNew ? '#effbf0' : '#dfd4b7';
        ctx.strokeStyle = '#16231a';
        ctx.lineWidth = 2.6;
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const label = canNew ? '+机关' : '阵眼';
        ctx.strokeText(label, 0, 0);
        ctx.fillText(label, 0, 0);
      } else {
        if (tower.level === 3 || canUp) {
          this.drawFormation(ctx, 0, 8, {
            size: 1.16, tilt: 0.55, angle: -t * 0.36, color: GOLD,
            strength: (tower.level === 3 ? 0.74 : 0.44) + Math.sin(t * 3 + tower.id) * 0.12,
          });
        }
        const sprite = this.getSprite(`tower_${tower.type}`);
        const bob = Math.sin(t * 2.5 + tower.id) * 1.5;
        if (sprite) {
          ctx.drawImage(sprite, -31, -35 + bob, 62, 62);
        }
        this.drawTowerAura(ctx, tower, t, bob);
        // 六角铜牌沿内框压出铭文，两端以金属铆点收边。
        ctx.beginPath();
        ctx.moveTo(-17, 18); ctx.lineTo(17, 18);
        ctx.lineTo(21, 25); ctx.lineTo(17, 32);
        ctx.lineTo(-17, 32); ctx.lineTo(-21, 25);
        ctx.closePath();
        ctx.fillStyle = tower.level === 3 ? '#493820' : '#1c2118';
        ctx.fill();
        ctx.strokeStyle = tower.level === 3 ? GOLD : '#a18450';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.strokeStyle = '#94744983';
        ctx.strokeRect(-14, 20.5, 28, 9);
        ctx.fillStyle = GOLD;
        ctx.fillRect(-17.5, 24, 2, 2);
        ctx.fillRect(15.5, 24, 2, 2);
        ctx.fillStyle = '#f4e2ad';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`Lv.${tower.level}`, 0, 25);
      }

      ctx.restore();
    }
  }

  drawTowerAura(ctx, tower, t, bob) {
    const beat = t * 2.1 + tower.id;
    ctx.save();
    ctx.translate(0, bob);
    if (tower.type === 'censer') {
      ctx.strokeStyle = '#9be5d8';
      ctx.globalAlpha = unit(0.36 + Math.sin(beat) * 0.13);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 10, 26, 9, 0, 0.1, Math.PI - 0.1);
      for (let i = -1; i <= 1; i++) {
        const x = i * 15;
        const y = 19 - Math.abs(i) * 2;
        ctx.moveTo(x - 2, y); ctx.lineTo(x + 2, y);
      }
      ctx.stroke();

      ctx.lineWidth = 1.2;
      for (let i = 0; i < 2; i++) {
        const rise = cycle(t * 0.42 + i * 0.5 + tower.id * 0.17);
        const x = (i * 2 - 1) * 4;
        const y = -9 - rise * 24;
        ctx.globalAlpha = unit(Math.sin(rise * Math.PI) * 0.55);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x - 8, y - 4, x + 8, y - 8, x + Math.sin(beat) * 6, y - 13);
        ctx.stroke();
      }
    } else if (tower.type === 'lantern') {
      const sway = Math.sin(beat * 2.1);
      ctx.fillStyle = '#e7a75b';
      ctx.globalAlpha = unit(0.42 + sway * 0.13);
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.quadraticCurveTo(-10, -7, sway * 4, -22);
      ctx.quadraticCurveTo(1, -15, 6, -9);
      ctx.quadraticCurveTo(9, -4, 0, -1);
      ctx.fill();
      ctx.fillStyle = '#fff2bb';
      ctx.globalAlpha = unit(0.63 + sway * 0.17);
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.quadraticCurveTo(-5, -6, sway * 2, -14);
      ctx.quadraticCurveTo(6, -7, 0, -4);
      ctx.fill();

      ctx.strokeStyle = '#a7e6c9';
      ctx.lineWidth = 0.9;
      ctx.globalAlpha = unit(0.35 + Math.sin(beat) * 0.12);
      ctx.beginPath();
      for (let side = -1; side <= 1; side += 2) {
        ctx.moveTo(side * 26, 6 + sway * side * 4);
        ctx.quadraticCurveTo(side * 21, -21, side * 5, -13);
      }
      ctx.stroke();
    } else if (tower.type === 'bell') {
      const cooldown = TOWER_CONFIGS.bell.cd;
      const charge = 1 - unit(tower.cdTimer / cooldown);
      ctx.strokeStyle = '#ebc17d';
      ctx.globalAlpha = unit(0.22 + charge * (0.29 + Math.sin(beat) * 0.1));
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-12, -3);
      ctx.quadraticCurveTo(-13, -15, -5, -21);
      ctx.moveTo(-14, 5);
      ctx.quadraticCurveTo(-6, 9, 3, 8);
      ctx.stroke();

      const release = unit(1 - (cooldown - tower.cdTimer) / 0.44);
      if (release > 0 && release < 1) {
        for (let i = 0; i < 2; i++) {
          const spread = positive(1 - release - i * 0.23);
          if (spread === 0) continue;
          ctx.globalAlpha = unit(release * 0.68);
          ctx.beginPath();
          ctx.ellipse(0, 7, positive(21 + spread * 23), positive(6 + spread * 8), 0, 0, Math.PI);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  drawFormation(ctx, x, y, { size, tilt, angle, color, strength, seal = false }) {
    ctx.save();
    ctx.translate(x, y);
    const scale = positive(size);
    const opacity = unit(strength);
    ctx.scale(scale, scale * positive(tilt));
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, TAU);
    ctx.fillStyle = `rgba(13, 22, 17, ${unit(0.65 * opacity)})`;
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.globalAlpha = opacity;
    ctx.lineWidth = 1.45;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, TAU);
    ctx.lineWidth = 0.85;
    ctx.stroke();

    if (seal) {
      // 双鱼压在符阵中心，保持端正以区别于旋转的卦纹。
      ctx.globalAlpha = unit(opacity * 0.68);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, 10, -Math.PI / 2, Math.PI / 2);
      ctx.arc(0, 5, 5, Math.PI / 2, -Math.PI / 2);
      ctx.arc(0, -5, 5, Math.PI / 2, -Math.PI / 2, true);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -5, 1.5, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = opacity;
      ctx.fillStyle = '#151e17';
      ctx.beginPath();
      ctx.arc(0, 5, 1.5, 0, TAU);
      ctx.fill();
    }

    ctx.rotate(finite(angle));
    ctx.globalAlpha = unit(opacity * 0.44);
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const start = i * TAU / 4 + 0.13;
      const radius = 22.9;
      ctx.moveTo(Math.cos(start) * radius, Math.sin(start) * radius);
      ctx.arc(0, 0, radius, start, start + 1.31);
    }
    ctx.stroke();
    ctx.globalAlpha = unit(opacity * 0.78);
    ctx.lineWidth = 1.05;
    ctx.stroke(this.trigrams);
    ctx.restore();
  }

  drawHeroSlots(ctx, engine, dragState) {
    const dragHero = dragState ? engine.heroes.find(h => h.uid === dragState.heroUid) : null;
    const canDrop = dragHero && !(engine.swapCd > 0);
    let targetId = null;
    if (canDrop) {
      let nearest = 44;
      for (const s of WORLD.HERO_SLOTS) {
        const distance = Math.hypot(dragState.x - s.x, dragState.y - s.y);
        if (distance < nearest) {
          nearest = distance;
          targetId = s.id;
        }
      }
    }

    for (const s of WORLD.HERO_SLOTS) {
      const isFront = s.row === 'front';
      const occupant = engine.heroes.find(h => h.slotId === s.id);
      const available = canDrop && s.id !== dragHero.slotId;
      const targeted = available && s.id === targetId;
      const color = available ? (occupant ? GOLD : JADE) : occupant ? '#a48b62' : isFront ? GOLD : JADE;
      this.drawFormation(ctx, s.x, s.y + 12, {
        size: targeted ? 1.13 : 1.04, tilt: 0.54, angle: isFront ? 0 : Math.PI / 8,
        color, strength: targeted ? 1 : available ? 0.78 : occupant ? 0.42 : 0.56, seal: true,
      });
      if (targeted) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.35;
        ctx.globalAlpha = unit(0.76 + Math.sin(finite(engine.time) * 18) * 0.22);
        ctx.beginPath();
        ctx.ellipse(s.x, s.y + 12, 32, 17, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      if (!occupant) {
        ctx.save();
        ctx.fillStyle = available ? '#fcf2d1' : '#dbd6bd';
        ctx.strokeStyle = '#141812';
        ctx.lineWidth = 2;
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        const label = isFront ? '前阵' : '后阵';
        ctx.strokeText(label, s.x, s.y + 31);
        ctx.fillText(label, s.x, s.y + 31);
        ctx.restore();
      }
    }
  }

  drawHeroes(ctx, engine, dragState, t) {
    for (const h of engine.heroes) {
      const isDragging = dragState && dragState.heroUid === h.uid;
      const tr = computeHeroTransform(h, t, isDragging);
      const baseX = isDragging ? dragState.x : h.x;
      const baseY = isDragging ? dragState.y : h.y;
      const drawX = baseX + tr.dx;
      const drawY = baseY + tr.dy;

      ctx.save();

      if (h.rage >= 100) {
        this.drawFormation(ctx, baseX, baseY + 13, {
          size: 1.37, tilt: 0.52, angle: t * 0.82, color: '#ffdb91', strength: 1, seal: true,
        });
        ctx.strokeStyle = `rgba(255, 218, 128, ${0.35 + Math.sin(t * 4) * 0.16})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(baseX, baseY + 13, 37, 20, 0, 0, TAU);
        ctx.stroke();
      }

      // 前排阻挡范围微光
      if (h.row === 'front') {
        ctx.strokeStyle = h.shield > 0 ? 'rgba(77, 226, 168, 0.45)' : 'rgba(224, 180, 92, 0.14)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(baseX, baseY, 44, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 脚底阴影（随呼吸/浮空微缩）
      const shadowScale = Math.max(0.65, 1 - Math.max(0, -tr.dy) * 0.025);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.beginPath();
      ctx.ellipse(baseX, baseY + 18, 20 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // 阵营灵气与开大升华光环
      drawHeroAmbient(ctx, h, drawX, drawY, t);

      // 角色精灵图（带呼吸挤压、普攻前冲、开大浮空、受击微颤）
      const sprite = this.getSprite(`hero_${h.id}`);
      const size = h.tier === 3 ? 62 : h.tier === 2 ? 58 : 54;
      ctx.save();
      ctx.translate(drawX, drawY - 6);
      ctx.rotate(tr.rotation);
      ctx.scale(positive(tr.scaleX), positive(tr.scaleY));
      if (sprite) {
        ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      } else {
        ctx.fillStyle = h.cfg.color;
        ctx.beginPath();
        ctx.arc(0, 6, 20, 0, Math.PI * 2);
        ctx.fill();
      }
      if (h.animHit > 0.05) {
        ctx.fillStyle = `rgba(255, 120, 100, ${unit(h.animHit * 0.32)})`;
        ctx.beginPath();
        ctx.arc(0, 2, size * 0.34, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // 护盾结界（前排专属高辨识度荆棘符盾 / 六角石壁结界）
      if (h.shield > 0) {
        ctx.save();
        ctx.translate(drawX, drawY - 2);
        if (h.id === 'U01') {
          // 傩面武士：旋转青金荆棘符盾 + 嘲讽外扩波纹
          ctx.fillStyle = 'rgba(77, 226, 168, 0.13)';
          ctx.beginPath();
          ctx.arc(0, 0, 30, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = '#5ef2c2';
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.save();
          ctx.rotate(t * 2.1);
          ctx.strokeStyle = '#ffe58f';
          ctx.lineWidth = 2;
          for (let i = 0; i < 6; i++) {
            const a = (i * TAU) / 6;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 28, Math.sin(a) * 28);
            ctx.lineTo(Math.cos(a) * 36, Math.sin(a) * 36);
            ctx.stroke();
          }
          ctx.restore();
          // 周期性嘲讽扩散波（降低存在感，避免与护盾/金身叠糊）
          const tauntP = cycle(t * 0.75);
          ctx.strokeStyle = `rgba(94, 242, 194, ${(1 - tauntP) * 0.24})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(0, 0, 32 + tauntP * 44, 0, TAU);
          ctx.stroke();
        } else if (h.id === 'U02') {
          // 石敢当：厚重暗金六角石壁结界
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (i * TAU) / 6 - Math.PI / 6;
            const px = Math.cos(a) * 32;
            const py = Math.sin(a) * 32;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = 'rgba(212, 169, 78, 0.14)';
          ctx.fill();
          ctx.strokeStyle = '#f5c962';
          ctx.lineWidth = 2.6;
          ctx.stroke();
        } else {
          ctx.strokeStyle = '#4de2a8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 28, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 阶位星与进化角标
      const factionColor = FACTIONS[h.cfg.faction].color;
      ctx.fillStyle = factionColor;
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(0,0,0,0.9)';
      ctx.lineWidth = 2.5;
      const starLabel = `${'★'.repeat(h.tier)}${h.evo ? h.evo : ''}`;
      ctx.strokeText(starLabel, drawX, drawY - 32);
      ctx.fillText(starLabel, drawX, drawY - 32);

      // 灵将怒气条
      const bw = 36;
      ctx.fillStyle = 'rgba(8, 10, 14, 0.85)';
      ctx.fillRect(baseX - bw / 2, baseY + 22, bw, 3);
      ctx.fillStyle = h.rage >= 100 ? '#ffe57f' : '#e0a93e';
      ctx.fillRect(baseX - bw / 2, baseY + 22, bw * unit(h.rage / 100), 3);

      ctx.restore();
    }
  }

  drawDolls(ctx, engine, t) {
    for (const d of engine.dolls) {
      ctx.save();
      ctx.translate(d.x, d.y + Math.sin(t * 10) * 2.5);
      ctx.fillStyle = '#e8fff5';
      ctx.strokeStyle = '#3cb371';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e8fff5';
      ctx.beginPath();
      ctx.moveTo(-7, 2); ctx.lineTo(7, 2); ctx.lineTo(5, 11); ctx.lineTo(-5, 11);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff4d6d';
      ctx.fillRect(-3.5, -4.5, 2, 2);
      ctx.fillRect(1.5, -4.5, 2, 2);
      ctx.restore();
    }
  }

  drawMonsters(ctx, engine, t, inspectedMonsterId) {
    // 按 Y 排序保证前后遮挡自然
    const sorted = [...engine.monsters].sort((a, b) => a.y - b.y);
    for (const m of sorted) {
      ctx.save();
      const tr = computeMonsterTransform(m, t);
      const mx = m.x + tr.dx;
      const my = m.y + tr.dy;
      const r = positive(m.cfg.radius);
      const sprite = this.getSprite(`monster_${m.type}`);
      const size = m.cfg.isBoss ? 124 : m.cfg.isElite ? 68 : r * 3.1;

      // 脚底阴影
      const shScale = Math.max(0.65, 1 - Math.max(0, -tr.dy) * 0.03);
      const shRx = (m.cfg.isBoss ? r * 1.35 : r * 0.9) * shScale;
      const shRy = (m.cfg.isBoss ? r * 0.52 : r * 0.35) * shScale;
      const shY = m.y + (m.cfg.isBoss ? size * 0.36 : r * 0.85);
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.ellipse(m.x + tr.dx * 0.5, shY, shRx, shRy, 0, 0, Math.PI * 2);
      ctx.fill();

      // Boss 暗红旋转魔阵
      if (m.cfg.isBoss) {
        ctx.save();
        ctx.translate(mx, m.y + size * 0.24);
        ctx.scale(1, 0.5);
        ctx.rotate(-t * 1.6);
        this.traceOctagon(ctx, 0, 0, r + 28);
        ctx.strokeStyle = m.enraged ? 'rgba(255, 51, 85, 0.95)' : 'rgba(201, 59, 43, 0.75)';
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.restore();
      }

      // 怪物差异化个性表现（残影、毒瘴、紫焰、尸王余烬等）
      drawMonsterPersonality(ctx, m, mx, my - 4, size, t, sprite);

      // 灼烧火环
      if (m.burnStacks > 0) {
        ctx.strokeStyle = 'rgba(255, 106, 43, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mx, my, r + 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 怪物精灵图（应用差异化姿态、受击挤压、击退震颤与白闪）
      ctx.save();
      ctx.globalAlpha = unit(tr.alpha);
      ctx.translate(mx, my - 4);
      ctx.rotate(tr.rotation);
      ctx.scale(positive(tr.scaleX), positive(tr.scaleY));
      if (sprite) {
        if (m.stunTimer > 0) ctx.filter = 'hue-rotate(180deg) brightness(1.15)';
        else if (tr.flashAlpha > 0.12) ctx.filter = `brightness(${(1 + tr.flashAlpha * 1.45).toFixed(2)})`;
        ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
        ctx.filter = 'none';
      } else {
        ctx.fillStyle = tr.flashAlpha > 0.25 ? '#fff3d6' : m.cfg.color;
        ctx.beginPath();
        ctx.arc(0, 4, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (m.blockedBy && m.blockHoldMax > 0) {
        const start = -Math.PI / 2;
        ctx.beginPath();
        ctx.arc(mx, my - 4, r + 5, start, start + TAU * unit(m.blockHoldTimer / m.blockHoldMax));
        ctx.strokeStyle = '#afe5bc';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      if (m.uid === inspectedMonsterId && m.hp > 0 && !m.dead) {
        ctx.save();
        ctx.strokeStyle = GOLD;
        ctx.globalAlpha *= 0.78;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.arc(mx, my - 4, size * 0.5 + 3, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }

      // 血条
      if (m.freezeTimer > 0) {
        ctx.save();
        ctx.translate(mx, my - 2);
        ctx.fillStyle = 'rgba(107, 228, 255, 0.28)';
        ctx.strokeStyle = '#9cf0ff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -r - 7);
        ctx.lineTo(r + 5, 0);
        ctx.lineTo(0, r + 6);
        ctx.lineTo(-r - 5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      const bw = m.cfg.isBoss ? 92 : m.cfg.isElite ? 52 : 30;
      const bh = m.cfg.isBoss ? 6 : 4.5;
      const barY = my - size * 0.48 - 6;
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillRect(mx - bw / 2, barY, bw, bh);
      ctx.fillStyle = m.cfg.isBoss ? '#ff3355' : m.cfg.isElite ? '#c480ff' : '#e04a36';
      ctx.fillRect(mx - bw / 2, barY, bw * unit(m.hp / m.maxHp), bh);

      // 状态角标（含溺魂水鬼寒水护壳层数提示）
      if (m.soulMarks > 0 || m.burnStacks > 0 || m.stunTimer > 0 || m.freezeTimer > 0 || m.frostShell > 0) {
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        ctx.lineWidth = 2.5;
        ctx.fillStyle = '#fff';
        const st = `${m.frostShell > 0 ? `🛡${m.frostShell}` : ''}${m.soulMarks > 0 ? `魂${m.soulMarks}` : ''}${m.burnStacks > 0 ? `🔥${m.burnStacks}` : ''}${m.freezeTimer > 0 ? '❄冻' : m.stunTimer > 0 ? '定' : ''}`;
        ctx.strokeText(st, mx, m.y + r + 11);
        ctx.fillText(st, mx, m.y + r + 11);
      }

      ctx.restore();
    }
  }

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
  }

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
      } else if (e.kind === 'impact') {
        this.drawImpact(ctx, e, t);
      } else if (e.kind === 'text') {
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.strokeText(e.text, e.x, e.y);
        ctx.fillStyle = e.color || '#fff';
        ctx.fillText(e.text, e.x, e.y);
      }
      ctx.restore();
    }
  }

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
  }

  traceOctagon(ctx, cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
}
