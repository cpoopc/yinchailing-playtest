import { FACTIONS } from '../data/config.js';
import { WORLD } from '../engine/world.js';
import { ELEMENT_META } from '../gameplay/battle/reactions.js';
import { computeDraggedHeroRenderPos } from '../ui/hero-drag-snap.js';
import { computeHeroTransform, drawHeroAmbient } from './motion/hero-motion.js';
import { computeMonsterTransform, drawMonsterPersonality } from './motion/monster-motion.js';
import { TAU, JADE, GOLD, finite, positive, unit, cycle } from './math.js';

function drawMonsterControlEffects(ctx, m, mx, my, r, size, t) {
  // 1. 贴地减速环（寒阴香炉 / 石敢当重压 / Boss 减速）
  if (m.slowTimer > 0 && m.slowVal > 0 && m.freezeTimer <= 0) {
    const intensity = unit(m.slowVal / 0.55);
    const rx = r + 7;
    const ry = rx * 0.44;
    const footY = m.y + r * 0.72;
    ctx.save();
    ctx.translate(mx, footY);
    ctx.fillStyle = `rgba(88, 210, 255, ${(0.14 + intensity * 0.16).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = `rgba(128, 232, 255, ${(0.52 + intensity * 0.35).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, t * 1.4, t * 1.4 + TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 2. 前排阻挡：粗亮倒计时锁环 + 4 向铁扣卡齿
  if (m.blockedBy && m.blockHoldMax > 0) {
    const start = -Math.PI / 2;
    const ratio = unit(m.blockHoldTimer / m.blockHoldMax);
    ctx.save();
    ctx.strokeStyle = 'rgba(20, 32, 26, 0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(mx, my - 4, r + 6, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#69f5c2';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(mx, my - 4, r + 6, start, start + TAU * ratio);
    ctx.stroke();
    ctx.fillStyle = '#ffe082';
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + Math.PI / 4;
      ctx.fillRect(mx + Math.cos(a) * (r + 6) - 1.5, my - 4 + Math.sin(a) * (r + 6) - 1.5, 3, 3);
    }
    ctx.restore();
  }

  // 3. 冰冻：立体六棱寒冰晶棺 + 高光折射面 + 脚底冰霜圈
  if (m.freezeTimer > 0) {
    ctx.save();
    ctx.translate(mx, my - 2);
    ctx.fillStyle = 'rgba(110, 234, 255, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.78, r + 9, (r + 9) * 0.42, 0, 0, TAU);
    ctx.fill();

    const w = r + 7;
    const h = r + 10;
    ctx.fillStyle = 'rgba(104, 226, 255, 0.42)';
    ctx.strokeStyle = '#d4fbff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(w * 0.85, -h * 0.35);
    ctx.lineTo(w, h * 0.45);
    ctx.lineTo(0, h * 0.9);
    ctx.lineTo(-w, h * 0.45);
    ctx.lineTo(-w * 0.85, -h * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 冰晶斜向高光折射面
    ctx.fillStyle = 'rgba(235, 254, 255, 0.48)';
    ctx.beginPath();
    ctx.moveTo(0, -h + 2);
    ctx.lineTo(w * 0.52, -h * 0.2);
    ctx.lineTo(-w * 0.25, h * 0.25);
    ctx.lineTo(-w * 0.65, -h * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 4. 定身 / 眩晕：胸前朱砂黄符 + 头顶旋转金紫定身星环
  if (m.stunTimer > 0) {
    ctx.save();
    // 胸前镇压黄符
    const talX = mx + r * 0.35;
    const talY = my - 4;
    ctx.fillStyle = '#f5d26b';
    ctx.strokeStyle = '#8a231b';
    ctx.lineWidth = 1.2;
    ctx.fillRect(talX - 4.5, talY - 8, 9, 16);
    ctx.strokeRect(talX - 4.5, talY - 8, 9, 16);
    ctx.fillStyle = '#c42424';
    ctx.fillRect(talX - 2, talY - 4, 4, 2);
    ctx.fillRect(talX - 1, talY - 2, 2, 7);

    // 头顶旋转金紫眩晕星环
    const haloY = my - size * 0.36;
    const haloRx = r + 5;
    const haloRy = 5.5;
    ctx.strokeStyle = 'rgba(255, 224, 118, 0.82)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(mx, haloY, haloRx, haloRy, 0, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = t * 5.2 + i * (TAU / 3);
      const sx = mx + Math.cos(a) * haloRx;
      const sy = haloY + Math.sin(a) * haloRy;
      ctx.fillStyle = i === 0 ? '#fff6cc' : '#d896ff';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.8, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // 5. 恐惧：幽紫扩散惊恐波纹 + 颤抖惊叹符
  if (m.fearTimer > 0) {
    const wave = (t * 2.4) % 1;
    const fy = my - size * 0.34;
    ctx.save();
    ctx.strokeStyle = `rgba(212, 118, 255, ${(1 - wave) * 0.85})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(mx, fy, 6 + wave * (r + 12), 0, TAU);
    ctx.stroke();
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f2a6ff';
    ctx.strokeStyle = '#240b36';
    ctx.lineWidth = 2.6;
    const jitter = Math.sin(t * 36) * 2.5;
    ctx.strokeText('!!', mx + jitter, fy - 4);
    ctx.fillText('!!', mx + jitter, fy - 4);
    ctx.restore();
  }
}

const MAX_FILTER_CACHE_BYTES = 16 * 1024 * 1024;
const spriteIds = new WeakMap();
const filterCache = new Map();
let nextSpriteId = 0;
let filterCacheBytes = 0;
let deferredReleaseBytes = 0;
let renderPassSeq = 0;
let lastChapterId;
let currentPassDeferredRelease = [];
let prevPassDeferredRelease = [];

function releaseFilterCanvas(canvas) {
  canvas.width = 0;
  canvas.height = 0;
}

function flushDeferredRelease(queue) {
  for (const item of queue) {
    releaseFilterCanvas(item.canvas);
    deferredReleaseBytes -= item.bytes;
  }
}

function evictFilterCacheEntry(entry) {
  filterCache.delete(entry.key);
  filterCacheBytes -= entry.bytes;
  if (entry.lastPass === renderPassSeq) {
    // Keep live backing counted in the global budget until released on a later pass.
    currentPassDeferredRelease.push({ canvas: entry.canvas, bytes: entry.bytes });
    deferredReleaseBytes += entry.bytes;
  } else {
    releaseFilterCanvas(entry.canvas);
  }
}

function beginMonsterRenderPass(chapterId) {
  renderPassSeq++;
  flushDeferredRelease(prevPassDeferredRelease);
  prevPassDeferredRelease = currentPassDeferredRelease;
  currentPassDeferredRelease = [];

  if (chapterId && lastChapterId && chapterId !== lastChapterId) {
    for (const entry of [...filterCache.values()]) evictFilterCacheEntry(entry);
  }
  if (chapterId) lastChapterId = chapterId;
}

function resolveHitFlashVariant(flashAlpha) {
  if (flashAlpha >= 0.58) return ['flash_4', 'brightness(2.04)'];
  if (flashAlpha >= 0.39) return ['flash_3', 'brightness(1.75)'];
  if (flashAlpha >= 0.24) return ['flash_2', 'brightness(1.48)'];
  return ['flash_1', 'brightness(1.24)'];
}

function getFilteredSpriteVariant(sprite, variantKey, filterValue) {
  const width = sprite.naturalWidth || sprite.width;
  const height = sprite.naturalHeight || sprite.height;
  if (!width || !height) return sprite;
  const bytes = width * height * 4;
  if (bytes > MAX_FILTER_CACHE_BYTES) return null;

  let spriteId = spriteIds.get(sprite);
  if (spriteId === undefined) {
    spriteId = ++nextSpriteId;
    spriteIds.set(sprite, spriteId);
  }
  const key = `${spriteId}:${variantKey}`;
  const cached = filterCache.get(key);
  if (cached) {
    cached.lastPass = renderPassSeq;
    filterCache.delete(key);
    filterCache.set(key, cached);
    return cached.canvas;
  }

  // Evict only entries from earlier passes so canvases drawn earlier in this pass stay intact.
  if (filterCacheBytes + deferredReleaseBytes + bytes > MAX_FILTER_CACHE_BYTES) {
    for (const entry of [...filterCache.values()]) {
      if (filterCacheBytes + deferredReleaseBytes + bytes <= MAX_FILTER_CACHE_BYTES) break;
      if (entry.lastPass < renderPassSeq) evictFilterCacheEntry(entry);
    }
  }
  // If all remaining live backing is pinned to the current/deferred pass, decline admission safely.
  if (filterCacheBytes + deferredReleaseBytes + bytes > MAX_FILTER_CACHE_BYTES) {
    return null;
  }

  const canvas = globalThis.document?.createElement?.('canvas');
  if (!canvas) return null;
  const offCtx = canvas.getContext?.('2d');
  if (!offCtx || !('filter' in offCtx)) {
    releaseFilterCanvas(canvas);
    return null;
  }

  canvas.width = width;
  canvas.height = height;
  offCtx.filter = filterValue;
  offCtx.drawImage(sprite, 0, 0);
  filterCache.set(key, { key, canvas, bytes, lastPass: renderPassSeq });
  filterCacheBytes += bytes;
  return canvas;
}

export const entityMethods = {
  drawHeroSlots(ctx, engine, dragState) {
    const dragHero = dragState ? engine.heroes.find(h => h.uid === dragState.heroUid) : null;
    const canDrop = dragHero && !(engine.swapCd > 0);
    const origin = WORLD.HERO_SLOTS.find(slot => slot.id === dragState?.originSlotId);
    const originId = origin?.id ?? dragHero?.slotId;
    const targetId = canDrop ? dragState.hoverSlotId : null;
    const target = WORLD.HERO_SLOTS.find(slot => slot.id === targetId && slot.id !== originId);
    if (origin && target && engine.heroes.some(h => h.slotId === target.id && h.uid !== dragHero.uid)) {
      ctx.save();
      ctx.strokeStyle = GOLD;
      ctx.globalAlpha = 0.76;
      ctx.lineWidth = 1.75;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(target.x, target.y + 12);
      ctx.quadraticCurveTo(
        (target.x + origin.x) / 2 - (origin.y - target.y) * 0.45,
        (target.y + origin.y) / 2 + 12 + (origin.x - target.x) * 0.45,
        origin.x, origin.y + 12,
      );
      ctx.stroke();
      ctx.restore();
    }

    for (const s of WORLD.HERO_SLOTS) {
      const isFront = s.row === 'front';
      const occupant = engine.heroes.find(h => h.slotId === s.id);
      const available = canDrop && s.id !== originId;
      const targeted = available && s.id === targetId;
      const color = available ? (occupant ? GOLD : JADE) : occupant ? '#a48b62' : isFront ? GOLD : JADE;
      const strength = targeted ? 1 : available ? 0.78 : occupant ? 0.42 : 0.56;
      this.drawFormation(ctx, s.x, s.y + 12, {
        size: targeted ? 1.13 : 1.04, tilt: 0.54, angle: isFront ? 0 : Math.PI / 8,
        color, strength: s.id === origin?.id ? 0.22 : strength, seal: true,
      });
      if (targeted) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = origin ? 2.25 : 1.35;
        ctx.globalAlpha = unit(0.76 + Math.sin(finite(engine.time) * 18) * 0.22);
        ctx.beginPath();
        ctx.ellipse(s.x, s.y + 12, 32, 17, 0, 0, TAU);
        ctx.stroke();
        if (origin) {
          ctx.strokeStyle = '#fff1ce';
          ctx.lineWidth = 2.5;
          for (const angle of [0, Math.PI]) {
            ctx.beginPath();
            ctx.ellipse(s.x, s.y + 12, 36, 20, 0, angle - 0.32, angle + 0.32);
            ctx.stroke();
          }
        }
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
  },

  drawHeroes(ctx, engine, dragState, t) {
    const battleDrag = dragState?.originSlotId != null;
    const dragHero = battleDrag ? engine.heroes.find(h => h.uid === dragState.heroUid) : null;
    const canDrop = dragHero && !(engine.swapCd > 0);
    const target = canDrop
      ? WORLD.HERO_SLOTS.find(slot => slot.id === dragState.hoverSlotId && slot.id !== dragState.originSlotId)
      : null;
    const heroes = dragHero ? [...engine.heroes.filter(h => h !== dragHero), dragHero] : engine.heroes;
    for (const h of heroes) {
      const isDragging = dragState && dragState.heroUid === h.uid;
      const tr = computeHeroTransform(h, t, isDragging);
      const position = isDragging
        ? battleDrag ? computeDraggedHeroRenderPos(dragState, target, canDrop) : dragState
        : h;
      const { x: baseX, y: baseY } = position;
      const drawX = baseX + tr.dx;
      const drawY = baseY + tr.dy;

      ctx.save();
      if (isDragging && dragState.outsideZone) ctx.globalAlpha *= 0.72;
      if (isDragging && target) {
        ctx.strokeStyle = 'rgba(160, 244, 209, 0.56)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(drawX, drawY + 10);
        ctx.lineTo(target.x, target.y + 12);
        ctx.stroke();
      } else if (target && h.slotId === target.id) {
        ctx.strokeStyle = 'rgba(255, 221, 149, 0.62)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(drawX, drawY - 4, 28, 29, 0, 0, TAU);
        ctx.stroke();
      }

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

      // 前排阻挡范围微光 + 牵制灵索 + 实时阻挡计数
      if (h.row === 'front') {
        const held = engine.monsters ? engine.monsters.filter(m => m.blockedBy === h.uid && m.hp > 0) : [];
        const activeColor = h.id === 'U02' ? '#f5cf6e' : '#5ef2c2';
        ctx.strokeStyle = h.shield > 0
          ? 'rgba(94, 242, 194, 0.55)'
          : held.length > 0
            ? (h.id === 'U02' ? 'rgba(245, 207, 110, 0.45)' : 'rgba(94, 242, 194, 0.42)')
            : 'rgba(224, 180, 92, 0.22)';
        ctx.lineWidth = held.length > 0 || h.shield > 0 ? 1.8 : 1.2;
        ctx.beginPath();
        ctx.ellipse(baseX, baseY + 12, isDragging ? h.cfg.range * WORLD.GRID : 52, isDragging ? h.cfg.range * WORLD.GRID * 0.58 : 22, 0, 0, TAU);
        ctx.stroke();

        // 从前排向每个被阻挡的怪物连一道牵制灵索
        if (held.length > 0) {
          ctx.save();
          ctx.strokeStyle = activeColor;
          ctx.globalAlpha = 0.58 + Math.sin(t * 6) * 0.16;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 3]);
          for (const m of held) {
            ctx.beginPath();
            ctx.moveTo(baseX, baseY + 2);
            ctx.lineTo(m.x, m.y);
            ctx.stroke();
          }
          ctx.setLineDash([]);
          ctx.restore();

          // 脚下实时阻挡数徽章（如 挡2/4）
          const cap = h.cfg.role === 'tank' ? h.cfg.block : 2;
          ctx.save();
          ctx.font = 'bold 8.5px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const tag = `挡${held.length}/${cap}`;
          ctx.fillStyle = 'rgba(14, 18, 22, 0.88)';
          ctx.strokeStyle = activeColor;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.roundRect(baseX - 18, baseY + 23, 36, 13, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = activeColor;
          ctx.fillText(tag, baseX, baseY + 29.5);
          ctx.restore();
        }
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
  },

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
  },

  drawMonsters(ctx, engine, t, inspectedMonsterId) {
    beginMonsterRenderPass(engine?.chapterId);
    // 按 Y 排序保证前后遮挡自然
    const sorted = [...engine.monsters].sort((a, b) => a.y - b.y);
    if (sorted.length === 0) return;
    ctx.save();
    for (const m of sorted) {
      const tr = computeMonsterTransform(m, t);
      const mx = m.x + tr.dx;
      const my = m.y + tr.dy;
      const r = positive(m.cfg.radius);
      const sprite = this.getSprite(`monster_${m.type}`);
      const size = m.cfg.isBoss ? 124 : m.cfg.isElite ? 68 : r * 3.1;

      // Draw each shadow in Y order so it still darkens any body or shadow behind it.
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
        let body = sprite;
        let fallbackFilter = null;
        if (m.stunTimer > 0) {
          const filterValue = 'hue-rotate(180deg) brightness(1.15)';
          body = getFilteredSpriteVariant(sprite, 'stun', filterValue);
          if (!body) {
            body = sprite;
            fallbackFilter = filterValue;
          }
        } else if (tr.flashAlpha > 0.12) {
          const [variantKey, filterValue] = resolveHitFlashVariant(tr.flashAlpha);
          body = getFilteredSpriteVariant(sprite, variantKey, filterValue);
          if (!body) {
            body = sprite;
            fallbackFilter = filterValue;
          }
        }
        if (fallbackFilter && 'filter' in ctx) ctx.filter = fallbackFilter;
        ctx.drawImage(body, -size / 2, -size / 2, size, size);
      } else {
        ctx.fillStyle = tr.flashAlpha > 0.25 ? '#fff3d6' : m.cfg.color;
        ctx.beginPath();
        ctx.arc(0, 4, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 控制效果可视化（减速圈、阻挡锁环、冰冻晶棺、定身黄符与星环、恐惧波纹）
      drawMonsterControlEffects(ctx, m, mx, my, r, size, t);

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
      const bw = m.cfg.isBoss ? 92 : m.cfg.isElite ? 52 : 30;
      const bh = m.cfg.isBoss ? 6 : 4.5;
      const barY = my - size * 0.48 - 6;
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillRect(mx - bw / 2, barY, bw, bh);
      ctx.fillStyle = m.cfg.isBoss ? '#ff3355' : m.cfg.isElite ? '#c480ff' : '#e04a36';
      ctx.fillRect(mx - bw / 2, barY, bw * unit(m.hp / m.maxHp), bh);

      // 怪物头顶四系元素附着印记 + 前排破甲/重压状态徽标
      const badgeY = barY - 8;
      const hasAura = Boolean(m.elemAura && m.elemAuraUntil > finite(engine.time) && ELEMENT_META[m.elemAura]);
      if (hasAura) {
        const meta = ELEMENT_META[m.elemAura];
        ctx.save();
        ctx.fillStyle = meta.bg;
        ctx.strokeStyle = meta.color;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(mx, badgeY, 6.8, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = meta.color;
        ctx.fillText(meta.label, mx, badgeY + 0.5);
        ctx.restore();
      }
      if (m.defShred > 0 || m.atkSlowTimer > 0) {
        const debuffX = hasAura ? mx + 14 : mx;
        const isShred = m.defShred > 0;
        const color = isShred ? '#ffb347' : '#80dcff';
        ctx.save();
        ctx.fillStyle = 'rgba(20, 14, 14, 0.9)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(debuffX - 6.5, badgeY - 6, 13, 12, 3);
        ctx.fill();
        ctx.stroke();
        ctx.font = 'bold 7.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        ctx.fillText(isShred ? '破' : '压', debuffX, badgeY + 0.5);
        ctx.restore();
      }

      // 硬控醒目状态胶囊（血条上方，优先级：冰冻 > 定身 > 恐惧）
      const hardCc = m.freezeTimer > 0
        ? { label: '❄ 冰冻', bg: 'rgba(12, 48, 72, 0.94)', border: '#80ecff', color: '#e6fcff' }
        : m.stunTimer > 0
          ? { label: '⚡ 定身', bg: 'rgba(48, 22, 64, 0.94)', border: '#ffe078', color: '#fff3c4' }
          : m.fearTimer > 0
            ? { label: '👻 恐惧', bg: 'rgba(46, 16, 56, 0.94)', border: '#e594ff', color: '#fce8ff' }
            : null;
      if (hardCc) {
        const ccY = barY - 21;
        ctx.save();
        ctx.fillStyle = hardCc.bg;
        ctx.strokeStyle = hardCc.border;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(mx - 20, ccY - 6.5, 40, 13, 6);
        ctx.fill();
        ctx.stroke();
        ctx.font = 'bold 8.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = hardCc.color;
        ctx.fillText(hardCc.label, mx, ccY + 0.5);
        ctx.restore();
      }

      // 状态角标（含溺魂水鬼寒水护壳、勾魂、灼烧）
      if (m.soulMarks > 0 || m.burnStacks > 0 || m.frostShell > 0) {
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        ctx.lineWidth = 2.5;
        ctx.fillStyle = '#fff';
        const st = `${m.frostShell > 0 ? `🛡${m.frostShell}` : ''}${m.soulMarks > 0 ? `魂${m.soulMarks}` : ''}${m.burnStacks > 0 ? `🔥${m.burnStacks}` : ''}`;
        ctx.strokeText(st, mx, m.y + r + 11);
        ctx.fillText(st, mx, m.y + r + 11);
      }
    }
    ctx.restore();
  },
};
