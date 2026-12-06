import { FACTIONS } from '../data/config.js';
import { WORLD } from '../engine/world.js';
import { computeHeroTransform, drawHeroAmbient } from './motion/hero-motion.js';
import { computeMonsterTransform, drawMonsterPersonality } from './motion/monster-motion.js';
import { TAU, JADE, GOLD, finite, positive, unit, cycle } from './math.js';

export const entityMethods = {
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
  },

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
  },
};
