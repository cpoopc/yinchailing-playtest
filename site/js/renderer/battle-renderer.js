import { TOWER_CONFIGS, HERO_CONFIGS } from '../data/config.js';
import { CHAPTERS, getAllMonsterConfigs } from '../data/chapters.js';
import { WORLD } from '../engine/world.js';
import { getAssetPath } from '../data/asset-manifest.js';
import { TAU, TRIGRAMS } from './math.js';
import { backdropMethods } from './backdrop.js';
import { fieldMethods } from './field.js';
import { entityMethods } from './entities.js';
import { vfxMethods } from './vfx.js';

function getBulletTimeTip(engine, dragState) {
  if (engine.swapCd > 0) return `⏱ 换位冷却中 (${engine.swapCd.toFixed(1)}s)`;
  if (dragState?.originSlotId == null) return '⏱ 子弹时间 · 拖至发光槽位换位';
  if (dragState.hoverSlotId === null) return '⏱ 松手取消换位';
  if (dragState.hoverSlotId === dragState.originSlotId) return '⏱ 拖至其他槽位换位';
  const occupied = engine.heroes.some(h => h.slotId === dragState.hoverSlotId && h.uid !== dragState.heroUid);
  return occupied ? '⏱ 松手与目标灵将互换' : '⏱ 松手移至目标槽位';
}

// 定制暗黑中式民俗水墨渲染器（支持真实精灵贴图 + 6种专属弹道 + 按需懒加载）
export class BattleRenderer {
  constructor({ lazy = false } = {}) {
    this.lazy = Boolean(lazy);
    this.allMonsters = getAllMonsterConfigs();
    this.bgImgs = Object.create(null);
    this.bgReady = false;
    this.bgImg = null;
    this.sprites = Object.create(null);

    if (!this.lazy) {
      for (const ch of CHAPTERS) this.ensureBackdrop(ch.id);
      this.bgImg = this.bgImgs.ch1?.img || null;
      this.preloadSprites();
    }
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

  ensureBackdrop(chapterId = 'ch1') {
    if (this.bgImgs[chapterId]) return this.bgImgs[chapterId];
    const ch = CHAPTERS.find(item => item.id === chapterId) || CHAPTERS[0];
    if (!ch || typeof Image === 'undefined') return null;
    const img = new Image();
    const entry = { img, ready: false };
    img.onload = () => {
      entry.ready = true;
      if (ch.id === 'ch1') this.bgReady = true;
    };
    const manifestSrc = getAssetPath('backgrounds', ch.id) || ch.bgImg;
    img.src = `${manifestSrc}?v=2`;
    this.bgImgs[ch.id] = entry;
    if (ch.id === 'ch1') this.bgImg = img;
    return entry;
  }

  resolveSpriteSrc(key) {
    if (key.startsWith('hero_')) {
      return getAssetPath('heroes', key.slice(5)) || `./assets/sprites/${key}.png`;
    }
    if (key.startsWith('tower_')) {
      return getAssetPath('towers', key.slice(6)) || `./assets/sprites/${key}.png`;
    }
    if (key.startsWith('monster_')) {
      const id = key.slice(8);
      const monster = Object.prototype.hasOwnProperty.call(this.allMonsters, id) ? this.allMonsters[id] : null;
      return getAssetPath('monsters', id) || monster?.sprite || `./assets/sprites/${key}.png`;
    }
    return `./assets/sprites/${key}.png`;
  }

  loadSprite(key) {
    if (this.sprites[key] || typeof Image === 'undefined') return this.sprites[key] || null;
    const img = new Image();
    const entry = { img, ready: false };
    img.onload = () => { entry.ready = true; };
    img.src = `${this.resolveSpriteSrc(key)}?v=3`;
    this.sprites[key] = entry;
    return entry;
  }

  preloadSprites(keys = null) {
    const list = keys || [
      ...Object.keys(HERO_CONFIGS).map(id => `hero_${id}`),
      ...Object.keys(this.allMonsters).map(id => `monster_${id}`),
      ...Object.keys(TOWER_CONFIGS).map(id => `tower_${id}`),
    ];
    for (const key of list) {
      this.loadSprite(key);
    }
  }

  preloadChapter(chapterId = 'ch1', squadIds = null) {
    this.ensureBackdrop(chapterId);
    const ch = CHAPTERS.find(item => item.id === chapterId) || CHAPTERS[0];
    const monsterIds = new Set();
    for (const wave of ch?.waves || []) {
      for (const sp of wave.spawns || []) monsterIds.add(sp.type);
    }
    const scopedHeroes = Array.isArray(squadIds) && squadIds.length > 0
      ? [...new Set(squadIds.filter(id => typeof id === 'string' && Object.prototype.hasOwnProperty.call(HERO_CONFIGS, id)))]
      : [];
    const heroIds = scopedHeroes.length > 0 ? scopedHeroes : Object.keys(HERO_CONFIGS);
    this.preloadSprites([
      ...heroIds.map(id => `hero_${id}`),
      ...Object.keys(TOWER_CONFIGS).map(id => `tower_${id}`),
      ...[...monsterIds].map(id => `monster_${id}`),
    ]);
  }

  getSprite(key) {
    let s = this.sprites[key];
    if (!s && this.lazy) s = this.loadSprite(key);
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
      ctx.fillText(getBulletTimeTip(engine, dragState), WORLD.W / 2, tipY + 12);
      ctx.restore();
    }

    ctx.restore();
  }
}

Object.assign(
  BattleRenderer.prototype,
  backdropMethods,
  fieldMethods,
  entityMethods,
  vfxMethods,
);
