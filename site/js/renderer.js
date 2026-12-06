import { TOWER_CONFIGS, FACTIONS, HERO_CONFIGS, MONSTER_CONFIGS } from './config.js';
import { WORLD } from './engine.js';
import {
  computeHeroTransform,
  drawHeroAmbient,
  computeMonsterTransform,
  drawMonsterPersonality,
  drawDeathDissolve,
} from './entity-motion.js';
import { drawUltVfx } from './ult-vfx.js';

const TAU = Math.PI * 2;
const JADE = '#a2dfc9';
const GOLD = '#e1bd79';

// 先天八卦沿圆周排列，复用线段路径。
const TRIGRAMS = [0b111, 0b110, 0b101, 0b100, 0b000, 0b001, 0b010, 0b011];

// 定制暗黑中式民俗水墨渲染器（支持真实精灵贴图 + 6种专属弹道）
export class BattleRenderer {
  constructor() {
    this.bgImg = new Image();
    this.bgReady = false;
    this.bgImg.onload = () => { this.bgReady = true; };
    this.bgImg.src = './assets/bg-village.jpg?v=2';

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

    // 环境漂浮鬼火与枯井入口薄雾粒子（薄雾集中在出怪口两侧，保持中央通道清晰可读）
    this.wisps = Array.from({ length: 14 }, () => ({
      x: Math.random() < 0.5 ? 18 + Math.random() * 88 : WORLD.W - 106 + Math.random() * 88,
      y: 60 + Math.random() * (WORLD.WALL_Y - 80),
      r: 1.1 + Math.random() * 1.9,
      vy: -7 - Math.random() * 11,
      phase: Math.random() * Math.PI * 2,
      color: Math.random() < 0.72 ? '#59dfb8' : '#d6b267',
    }));

    this.mists = [
      // 枯井口缓慢升腾的阴冷微雾
      { x: WORLD.W * 0.5, y: 54, w: 98, h: 17, alpha: 0.064 },
      { x: WORLD.W * 0.48, y: 74, w: 115, h: 18, alpha: 0.042 },
      // 入口两侧白幡与石墙边缘薄雾
      { x: 64, y: 108, w: 150, h: 26, alpha: 0.10 },
      { x: WORLD.W - 64, y: 116, w: 150, h: 26, alpha: 0.10 },
    ];
  }

  preloadSprites() {
    const keys = [
      ...Object.keys(HERO_CONFIGS).map(id => `hero_${id}`),
      ...Object.keys(MONSTER_CONFIGS).map(id => `monster_${id}`),
      ...Object.keys(TOWER_CONFIGS).map(id => `tower_${id}`),
    ];
    for (const key of keys) {
      const img = new Image();
      const entry = { img, ready: false };
      img.onload = () => { entry.ready = true; };
      img.src = `./assets/sprites/${key}.png?v=3`;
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
    this.drawTelegraphs(ctx, engine, nowSec);
    this.drawHeroes(ctx, engine, dragState, nowSec);
    this.drawDolls(ctx, engine, nowSec);
    this.drawMonsters(ctx, engine, nowSec);
    this.drawProjectiles(ctx, engine, nowSec);
    this.drawEffects(ctx, engine, nowSec);
    this.drawAmbientForeground(ctx, nowSec);

    if (engine.bulletTime) {
      ctx.fillStyle = 'rgba(8, 18, 26, 0.28)';
      ctx.fillRect(0, 0, WORLD.W, WORLD.H);
      ctx.save();
      ctx.fillStyle = 'rgba(12, 18, 24, 0.88)';
      ctx.strokeStyle = '#4de2a8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(WORLD.W / 2 - 96, 356, 192, 24, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4de2a8';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⏱ 子弹时间 · 拖至发光槽位换位', WORLD.W / 2, 368);
      ctx.restore();
    }

    ctx.restore();
  }

  drawBackdrop(ctx, engine, t) {
    if (this.bgReady) {
      ctx.drawImage(this.bgImg, 0, 0, WORLD.W, WORLD.H);
      // 克制的荒村冷灰暮雾层次：边缘略沉、中央青石道保持明度以突出角色/血条/预警
      const veil = ctx.createLinearGradient(0, 0, 0, WORLD.H);
      veil.addColorStop(0, 'rgba(10, 15, 22, 0.14)');
      veil.addColorStop(0.24, 'rgba(12, 18, 26, 0.02)');
      veil.addColorStop(0.82, 'rgba(10, 16, 24, 0.04)');
      veil.addColorStop(1, 'rgba(8, 12, 20, 0.18)');
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, WORLD.W, WORLD.H);
    } else {
      const bgGrad = ctx.createLinearGradient(0, 0, 0, WORLD.H);
      bgGrad.addColorStop(0, '#19222b');
      bgGrad.addColorStop(0.55, '#1d2738');
      bgGrad.addColorStop(1, '#121824');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, WORLD.W, WORLD.H);
    }

    this.drawWellAura(ctx, t);

    // 两侧幽绿鬼火石灯克制呼吸微光
    const pulse = 0.84 + Math.sin(t * 2.2) * 0.16;
    const lanterns = [
      { x: 98, y: 245, color: 'rgba(82, 218, 178, 0.15)' },
      { x: 302, y: 245, color: 'rgba(82, 218, 178, 0.15)' },
      { x: 98, y: 342, color: 'rgba(82, 218, 178, 0.15)' },
      { x: 302, y: 342, color: 'rgba(82, 218, 178, 0.15)' },
    ];
    for (const l of lanterns) {
      const g = ctx.createRadialGradient(l.x, l.y, 2, l.x, l.y, 30 * pulse);
      g.addColorStop(0, l.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, 30 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawWellAura(ctx, t) {
    const x = WORLD.W / 2;
    const y = 48;
    const breath = 0.9 + Math.sin(t * 1.4) * 0.1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.56);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
    glow.addColorStop(0, 'rgba(152, 216, 200, 0.20)');
    glow.addColorStop(0.50, 'rgba(92, 159, 151, 0.10)');
    glow.addColorStop(1, 'rgba(92, 159, 151, 0)');
    ctx.globalAlpha = breath;
    ctx.fillStyle = glow;
    ctx.fillRect(-44, -44, 88, 88);
    ctx.strokeStyle = JADE;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      const phase = (t * 0.32 + i / 3) % 1;
      ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.27 * breath;
      ctx.beginPath();
      ctx.arc(0, 0, 11 + phase * 31, t * 0.22 + i, t * 0.22 + i + Math.PI * 1.45);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawAmbientForeground(ctx, t) {
    for (const m of this.mists) {
      const drift = Math.sin(t * 0.55 + m.y) * 18;
      const mx = m.x + drift;
      const g = ctx.createRadialGradient(mx, m.y, 6, mx, m.y, m.w * 0.55);
      g.addColorStop(0, `rgba(148, 186, 180, ${m.alpha})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(mx - m.w * 0.6, m.y - m.h, m.w * 1.2, m.h * 2);
    }

    for (const w of this.wisps) {
      w.y += w.vy * 0.016;
      if (w.y < 18) {
        w.y = WORLD.WALL_Y - 18;
        w.x = Math.random() < 0.5 ? 18 + Math.random() * 88 : WORLD.W - 106 + Math.random() * 88;
      }
      const wx = w.x + Math.sin(t * 2 + w.phase) * 6;
      ctx.save();
      ctx.globalAlpha = 0.22 + Math.sin(t * 2.8 + w.phase) * 0.16;
      ctx.fillStyle = w.color;
      ctx.beginPath();
      ctx.arc(wx, w.y, w.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawZones(ctx, engine, t) {
    for (const z of engine.zones) {
      const ratio = Math.min(1, z.life / z.maxLife);
      ctx.save();
      const baseColor = z.kind === 'poison' ? [140, 224, 56] : z.freeze ? [82, 184, 255] : [255, 106, 43];
      const g = ctx.createRadialGradient(z.x, z.y, 8, z.x, z.y, z.radius);
      g.addColorStop(0, `rgba(${baseColor[0]},${baseColor[1]},${baseColor[2]},${0.42 * ratio})`);
      g.addColorStop(0.75, `rgba(${baseColor[0]},${baseColor[1]},${baseColor[2]},${0.18 * ratio})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(${baseColor[0]},${baseColor[1]},${baseColor[2]},${0.5 * ratio})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius * (0.85 + Math.sin(t * 5) * 0.04), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawTowerRangePreview(ctx, engine, uiState, t) {
    if (uiState.activeTowerSlotId === null || uiState.activeTowerSlotId === undefined) return;
    const tower = engine.towers.find(x => x.id === uiState.activeTowerSlotId);
    if (!tower) return;
    const typeKey = tower.type || uiState.previewTowerType || 'censer';
    const cfg = TOWER_CONFIGS[typeKey];
    if (!cfg) return;
    const rangePx = cfg.range * WORLD.GRID;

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

  drawTelegraphs(ctx, engine, t) {
    for (const tg of engine.telegraphs) {
      const progress = 1 - Math.max(0, tg.timer / tg.maxTimer);
      ctx.save();
      const y = tg.y + 4;
      const caster = engine.monsters.find(m => m.uid === tg.casterUid);
      if (caster) {
        const originY = caster.y + caster.cfg.radius * 0.58;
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
        ctx.ellipse(caster.x, originY, caster.cfg.radius + 4, 7, 0, 0, TAU);
        ctx.stroke();
      }

      // 朱砂外环保留石道纹理，内侧弧线显示蓄力进度。
      ctx.beginPath();
      ctx.arc(tg.x, y, tg.radius, 0, TAU);
      ctx.fillStyle = `rgba(179, 36, 45, ${0.17 + progress * 0.25})`;
      ctx.fill();
      ctx.strokeStyle = '#ff776a';
      ctx.lineWidth = 1.7;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(tg.x, y, tg.radius - 5, -Math.PI / 2, -Math.PI / 2 + TAU * progress);
      ctx.strokeStyle = '#ffd0a4';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.translate(tg.x, y);
      ctx.rotate(t * 0.94);
      ctx.scale((tg.radius + 7) / 21, (tg.radius + 7) / 21);
      ctx.strokeStyle = '#ff988ba6';
      ctx.lineWidth = 0.8;
      ctx.stroke(this.trigrams);
      ctx.restore();

      // 倒计时警示文字
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.9)';
      ctx.lineWidth = 3;
      ctx.fillStyle = '#ffe066';
      const label = `⚠ ${tg.timer.toFixed(1)}s 躲避!`;
      ctx.strokeText(label, tg.x, tg.y - tg.radius - 6);
      ctx.fillText(label, tg.x, tg.y - tg.radius - 6);
      ctx.restore();
    }
  }

  drawWallBarrier(ctx, engine, t) {
    // 贴合底图金色结界门槛：平时柔光，受击时泛红闪光
    ctx.save();
    if (engine.wallFlash > 0) {
      ctx.fillStyle = `rgba(255, 72, 60, ${engine.wallFlash * 0.45})`;
      ctx.fillRect(WORLD.ROAD_LEFT, WORLD.WALL_Y - 8, WORLD.ROAD_RIGHT - WORLD.ROAD_LEFT, 22);
    }
    ctx.strokeStyle = engine.wallFlash > 0 ? '#ff6b6b' : `rgba(255, 224, 128, ${0.55 + Math.sin(t * 3) * 0.25})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(WORLD.ROAD_LEFT + 6, WORLD.WALL_Y);
    ctx.lineTo(WORLD.ROAD_RIGHT - 6, WORLD.WALL_Y);
    ctx.stroke();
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

  drawFormation(ctx, x, y, { size, tilt, angle, color, strength, seal = false }) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size * tilt);
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, TAU);
    ctx.fillStyle = `rgba(13, 22, 17, ${0.48 * strength})`;
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.globalAlpha = strength;
    ctx.lineWidth = 1.45;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, TAU);
    ctx.lineWidth = 0.85;
    ctx.stroke();

    if (seal) {
      // 双鱼压在符阵中心，保持端正以区别于旋转的卦纹。
      ctx.globalAlpha = strength * 0.7;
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
      ctx.globalAlpha = strength;
      ctx.fillStyle = '#151e17';
      ctx.beginPath();
      ctx.arc(0, 5, 1.5, 0, TAU);
      ctx.fill();
    }

    ctx.rotate(angle);
    ctx.globalAlpha = strength * 0.76;
    ctx.lineWidth = 1.05;
    ctx.stroke(this.trigrams);
    ctx.restore();
  }

  drawHeroSlots(ctx, engine, dragState) {
    const dragHero = dragState ? engine.heroes.find(h => h.uid === dragState.heroUid) : null;
    for (const s of WORLD.HERO_SLOTS) {
      const isFront = s.row === 'front';
      this.drawFormation(ctx, s.x, s.y + 12, {
        size: 1.04, tilt: 0.54, angle: isFront ? 0 : Math.PI / 8,
        color: (dragHero ? s.row === dragHero.cfg.row : !isFront) ? JADE : GOLD,
        strength: dragHero ? 1 : 0.56, seal: true,
      });
      if (!engine.heroes.some(h => h.slotId === s.id)) {
        ctx.save();
        ctx.fillStyle = dragHero ? '#fcf2d1' : '#dbd6bd';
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

      if (!h.dead && h.rage >= 100) {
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
      if (!h.dead && h.row === 'front') {
        ctx.strokeStyle = h.shield > 0 ? 'rgba(77, 226, 168, 0.45)' : 'rgba(224, 180, 92, 0.14)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(baseX, baseY, 44, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.globalAlpha = h.dead ? 0.35 : 1;

      // 脚底阴影（随呼吸/浮空微缩）
      const shadowScale = Math.max(0.65, 1 - Math.max(0, -tr.dy) * 0.025);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.beginPath();
      ctx.ellipse(baseX, baseY + 18, 20 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // 阵营灵气与开大升华光环
      if (!h.dead) {
        drawHeroAmbient(ctx, h, drawX, drawY, t);
      }

      // 角色精灵图（带呼吸挤压、普攻前冲、开大浮空、受击微颤）
      const sprite = this.getSprite(`hero_${h.id}`);
      const size = h.tier === 3 ? 62 : h.tier === 2 ? 58 : 54;
      ctx.save();
      ctx.translate(drawX, drawY - 6);
      ctx.rotate(tr.rotation);
      ctx.scale(tr.scaleX, tr.scaleY);
      if (sprite) {
        ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      } else {
        ctx.fillStyle = h.cfg.color;
        ctx.beginPath();
        ctx.arc(0, 6, 20, 0, Math.PI * 2);
        ctx.fill();
      }
      if (h.animHit > 0.05 && !h.dead) {
        ctx.fillStyle = `rgba(255, 120, 100, ${h.animHit * 0.32})`;
        ctx.beginPath();
        ctx.arc(0, 2, size * 0.34, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // 护盾结界（前排专属高辨识度荆棘符盾 / 六角石壁结界）
      if (h.shield > 0 && !h.dead) {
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
          const tauntP = (t * 0.75) % 1;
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

      // 石敢当前排护佑连光（视觉传达“替后排减伤 25%”）
      if (!h.dead && h.id === 'U02' && h.row === 'front') {
        const backAllies = engine.heroes.filter(a => !a.dead && a.row === 'back');
        if (backAllies.length > 0) {
          ctx.save();
          ctx.strokeStyle = `rgba(230, 191, 107, ${0.18 + Math.sin(t * 2.5) * 0.08})`;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 4]);
          for (const ally of backAllies) {
            ctx.beginPath();
            ctx.moveTo(baseX, baseY + 10);
            ctx.lineTo(ally.x, ally.y - 6);
            ctx.stroke();
          }
          ctx.restore();
        }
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

      // 阵亡倒计时或名字条
      if (h.dead) {
        ctx.fillStyle = 'rgba(10, 12, 18, 0.88)';
        ctx.beginPath();
        ctx.roundRect(drawX - 18, drawY - 6, 36, 15, 4);
        ctx.fill();
        ctx.fillStyle = '#ff8b7a';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText(`${Math.ceil(h.reviveTimer)}s`, drawX, drawY + 2);
      }

      // 血条 & 怒气条
      if (!h.dead) {
        const bw = 40;
        ctx.fillStyle = 'rgba(8, 10, 14, 0.9)';
        ctx.fillRect(baseX - bw / 2, baseY + 21, bw, 4.5);
        ctx.fillStyle = '#4de2a8';
        ctx.fillRect(baseX - bw / 2, baseY + 21, bw * Math.max(0, h.hp / h.maxHp), 4.5);
        ctx.fillStyle = h.rage >= 100 ? '#ffe57f' : '#e0a93e';
        ctx.fillRect(baseX - bw / 2, baseY + 26.5, bw * Math.min(1, h.rage / 100), 2.5);
      }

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

  drawMonsters(ctx, engine, t) {
    // 按 Y 排序保证前后遮挡自然
    const sorted = [...engine.monsters].sort((a, b) => a.y - b.y);
    for (const m of sorted) {
      ctx.save();
      const tr = computeMonsterTransform(m, t);
      const mx = m.x + tr.dx;
      const my = m.y + tr.dy;
      const r = m.cfg.radius;
      const sprite = this.getSprite(`monster_${m.type}`);
      const size = m.cfg.isBoss ? 86 : m.cfg.isElite ? 62 : r * 3.1;

      // 脚底阴影
      const shScale = Math.max(0.65, 1 - Math.max(0, -tr.dy) * 0.03);
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.ellipse(m.x + tr.dx * 0.5, m.y + r * 0.85, r * 0.9 * shScale, r * 0.35 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Boss 暗红旋转魔阵
      if (m.cfg.isBoss) {
        ctx.save();
        ctx.translate(mx, m.y + r * 0.5);
        ctx.scale(1, 0.5);
        ctx.rotate(-t * 1.6);
        this.traceOctagon(ctx, 0, 0, r + 16);
        ctx.strokeStyle = m.enraged ? 'rgba(255, 51, 85, 0.95)' : 'rgba(201, 59, 43, 0.7)';
        ctx.lineWidth = 2.5;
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
      ctx.globalAlpha = tr.alpha;
      ctx.translate(mx, my - 4);
      ctx.rotate(tr.rotation);
      ctx.scale(tr.scaleX, tr.scaleY);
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
      const bw = m.cfg.isBoss ? 68 : m.cfg.isElite ? 48 : 30;
      const barY = my - size * 0.48 - 6;
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillRect(mx - bw / 2, barY, bw, 4.5);
      ctx.fillStyle = m.cfg.isBoss ? '#ff3355' : m.cfg.isElite ? '#c480ff' : '#e04a36';
      ctx.fillRect(mx - bw / 2, barY, bw * Math.max(0, m.hp / m.maxHp), 4.5);

      // 状态角标
      if (m.soulMarks > 0 || m.burnStacks > 0 || m.stunTimer > 0 || m.freezeTimer > 0) {
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        ctx.lineWidth = 2.5;
        ctx.fillStyle = '#fff';
        const st = `${m.soulMarks > 0 ? `魂${m.soulMarks}` : ''}${m.burnStacks > 0 ? `🔥${m.burnStacks}` : ''}${m.freezeTimer > 0 ? '❄冻' : m.stunTimer > 0 ? '定' : ''}`;
        ctx.strokeText(st, mx, m.y + r + 11);
        ctx.fillText(st, mx, m.y + r + 11);
      }

      ctx.restore();
    }
  }

  // 6 种专属实感弹道渲染
  drawProjectiles(ctx, engine, t) {
    for (const p of engine.projectiles) {
      const angle = Math.atan2(p.ty - p.y, p.tx - p.x);
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.sub) ctx.scale(0.72, 0.72);

      // 属性弹道专属元素光晕与尾焰（冥火 / 阴雷 / 寒煞 / 勾魂）
      if (p.element) {
        ctx.save();
        ctx.rotate(angle);
        const elCols = {
          fire: ['#ff6b3d', '#ffd166'],
          thunder: ['#f5d26b', '#b88cff'],
          frost: ['#6be4ff', '#e4fbff'],
          soul: ['#7cb8ff', '#52f0be'],
        };
        const [c1, c2] = elCols[p.element] || ['#fff', '#fff'];
        const elGrad = ctx.createLinearGradient(-24, 0, 10, 0);
        elGrad.addColorStop(0, 'rgba(0,0,0,0)');
        elGrad.addColorStop(0.55, c1);
        elGrad.addColorStop(1, c2);
        ctx.strokeStyle = elGrad;
        ctx.lineWidth = p.element === 'thunder' ? 4.5 : 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-24, 0);
        if (p.element === 'thunder') {
          ctx.lineTo(-14, Math.sin(t * 45 + p.x) * 4);
          ctx.lineTo(-4, -Math.sin(t * 45 + p.y) * 4);
        }
        ctx.lineTo(8, 0);
        ctx.stroke();
        ctx.restore();
      }

      // 新发射的弹道尾端留在发射点，飞行后逐渐展开。
      const tail = Math.min(31, p.speed * p.age);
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
      if (e.kind === 'death_dissolve') {
        drawDeathDissolve(ctx, e);
        continue;
      }
      if (drawUltVfx(ctx, e, nowSec)) {
        continue;
      }
      const t = Math.max(0, Math.min(1, e.life / e.maxLife));
      ctx.save();
      ctx.globalAlpha = t;
      if (e.kind === 'lightning') {
        const mx1 = e.x + (e.tx - e.x) * 0.35 + (Math.random() - 0.5) * 18;
        const my1 = e.y + (e.ty - e.y) * 0.35;
        const mx2 = e.x + (e.tx - e.x) * 0.70 + (Math.random() - 0.5) * 18;
        const my2 = e.y + (e.ty - e.y) * 0.70;
        ctx.strokeStyle = e.color || '#f0c85a';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y); ctx.lineTo(mx1, my1); ctx.lineTo(mx2, my2); ctx.lineTo(e.tx, e.ty);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else if (e.kind === 'ring') {
        const r = (1 - t) * (e.maxR || 60);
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
    const progress = 1 - remaining;
    const hit = effect.impact === 'hit';
    const kill = effect.impact === 'kill';
    const spread = (hit ? 13 : kill ? 29 : 22) * (1 - remaining * remaining);
    const count = hit ? 3 : 6;
    const lift = kill ? 18 : 5;
    ctx.translate(effect.x, effect.y);
    ctx.fillStyle = hit ? JADE : kill ? '#b7f1d5' : '#ffe09b';
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const angle = effect.seed * 2.4 + i * 2.4;
      const x = Math.cos(angle) * spread * (0.65 + i * 0.06);
      const y = Math.sin(angle) * spread * 0.72 - progress * lift;
      const r = (i % 2 === 0 ? 1.3 : 2.2) * (0.55 + remaining * 0.45);
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();
    ctx.fillStyle = '#221613';
    for (let i = 0; i < (hit ? 2 : 4); i++) {
      const angle = effect.seed + i * 2.4;
      const x = Math.cos(angle) * spread * 0.7;
      const y = Math.sin(angle) * spread * 0.5 + progress * 9;
      ctx.fillRect(x, y, 1.6, 1.3);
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
