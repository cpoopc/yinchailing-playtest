import { TOWER_CONFIGS } from '../data/config.js';
import { WORLD } from '../engine/world.js';
import { drawZoneSprite, drawTelegraphSprite } from './vfx/common-vfx.js';
import { TAU, JADE, GOLD, finite, positive, unit, cycle } from './math.js';

export const fieldMethods = {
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
  },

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
  },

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
  },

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
  },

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
  },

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
  },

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
  },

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
  },
};
