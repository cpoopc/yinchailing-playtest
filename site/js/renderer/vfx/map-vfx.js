import { isSoulGustActive } from '../../gameplay/battle/chapters/hazards.js';

const TAU = Math.PI * 2;
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const phaseTime = (t) => finite(t) % 86400;

function projectileEffect(p) {
  switch (p?.projKind) {
    case 'pierce':
    case 'chain':
    case 'lob':
    case 'direct':
    case 'debuff':
      return p.projKind;
  }
  switch (p?.style) {
    case 'brush': return 'pierce';
    case 'chain':
    case 'chain_orb': return 'chain';
    case 'soup': return 'lob';
    case 'fox':
    case 'foxfire': return 'direct';
    case 'dark_orb': return 'debuff';
    default: return null;
  }
}

// Project the ground position onto the launch-to-target segment.
export function computeProjectileVisualPos(p) {
  const drawX = finite(p?.x);
  const drawY = finite(p?.y);
  const flat = { drawX, drawY, scale: 1 };
  if (projectileEffect(p) !== 'lob'
      || !Number.isFinite(p.x) || !Number.isFinite(p.y)
      || !Number.isFinite(p.sx) || !Number.isFinite(p.sy)
      || !Number.isFinite(p.tx) || !Number.isFinite(p.ty)) return flat;

  const dx = p.tx - p.sx;
  const dy = p.ty - p.sy;
  const length = Math.hypot(dx, dy);
  if (!Number.isFinite(length) || length === 0) return flat;

  const distance = (drawX - p.sx) * (dx / length) + (drawY - p.sy) * (dy / length);
  if (!Number.isFinite(distance) || distance <= 0 || distance >= length) return flat;

  const lift = Math.sin(Math.PI * (distance / length));
  flat.drawY -= 34 * lift;
  flat.scale += 0.32 * lift;
  return flat;
}

function drawInkBlade(ctx) {
  ctx.fillStyle = 'rgba(163,43,48,0.72)';
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.lineTo(-8, -4);
  ctx.lineTo(4, -1);
  ctx.lineTo(-6, 3);
  ctx.fill();
  ctx.strokeStyle = '#ff826b';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-24, 0.5);
  ctx.lineTo(2, -0.5);
  ctx.stroke();
}

function drawSpiritChain(ctx, t) {
  ctx.strokeStyle = '#c0f5fa';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let i = 1; i <= 5; i++) {
    const x = -i * 4.6;
    const y = Math.sin(t * 32 + i * 2.5) * 3.3;
    ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = '#91dce2';
  ctx.fillRect(-12, Math.sin(t * 30) * 4 - 1, 2, 2);
  ctx.fillRect(-21, Math.cos(t * 29) * 4, 1.5, 1.5);
}

function drawFoxTrail(ctx, t) {
  for (let strand = 0; strand < 2; strand++) {
    const sign = strand === 0 ? 1 : -1;
    ctx.strokeStyle = strand === 0 ? '#e86b87' : '#ffd389';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    let tipY = 0;
    for (let i = 1; i <= 6; i++) {
      tipY = sign * Math.sin(t * 21 - i * 0.85) * (2 + i * 0.58);
      ctx.lineTo(-i * 4, tipY);
    }
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fillRect(-25, tipY - 1, 2, 2);
  }
}

function drawHexSeal(ctx, t) {
  const radius = 9 + Math.sin(t * 8) * 1.8;
  ctx.fillStyle = 'rgba(61,27,86,0.42)';
  ctx.strokeStyle = '#9a6bc6';
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = finite(ctx.globalAlpha, 1) * (0.78 + Math.sin(t * 8) * 0.18);
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  for (let i = 1; i < 6; i++) {
    const a = i * TAU / 6;
    ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
  }
  ctx.lineTo(radius, 0);
  ctx.fill();
  ctx.stroke();
}

// Call in world space before translating or scaling the projectile sprite.
export function drawProjectileStyleOverlay(ctx, p, angle, t) {
  if (!Number.isFinite(p?.x) || !Number.isFinite(p?.y)) return;
  const effect = projectileEffect(p);
  if (!effect) return;
  const time = phaseTime(t);
  ctx.save();
  ctx.translate(p.x, p.y);
  if (effect === 'lob') {
    ctx.fillStyle = 'rgba(8,7,12,0.48)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 3, 0, 0, TAU);
    ctx.fill();
  } else {
    ctx.rotate(finite(angle) % TAU);
    switch (effect) {
      case 'pierce': drawInkBlade(ctx); break;
      case 'chain': drawSpiritChain(ctx, time); break;
      case 'direct': drawFoxTrail(ctx, time); break;
      case 'debuff': drawHexSeal(ctx, time); break;
    }
  }
  ctx.restore();
}

const VILLAGE_LANTERNS = [[98, 245], [302, 245], [98, 342], [302, 342]];
const cycle = (value) => value - Math.floor(value);
const ambientPaint = new WeakMap();

function radial(ctx, inner, middle, outer) {
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(0.62, middle);
  gradient.addColorStop(1, outer);
  return gradient;
}

function getAmbientPaint(ctx, chapter) {
  let paint = ambientPaint.get(ctx);
  if (!paint) {
    const gold = radial(ctx, '#ffe4a8', 'rgba(224,146,63,0.27)', 'rgba(224,146,63,0)');
    paint = { gold };
    ambientPaint.set(ctx, paint);
  }
  if (chapter === 'ch1' && !paint.jade) {
    paint.jade = radial(ctx, 'rgba(115,226,179,0.78)', 'rgba(51,151,113,0.27)', 'rgba(51,151,113,0)');
    paint.blood = radial(ctx, 'rgba(119,18,43,0)', 'rgba(119,18,43,0)', 'rgba(119,18,43,0.94)');
  } else if (chapter === 'ch2' && !paint.fog) {
    paint.fog = radial(ctx, 'rgba(111,174,189,0.54)', 'rgba(66,128,151,0.31)', 'rgba(66,128,151,0)');
    paint.frost = radial(ctx, 'rgba(79,140,170,0)', 'rgba(79,140,170,0)', 'rgba(113,180,198,0.52)');
  }
  return paint;
}

function glow(ctx, paint, x, y, rx, ry, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = paint;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function hasLivingBoss(monsters) {
  for (let i = (monsters?.length ?? 0) - 1; i >= 0; i--) {
    const monster = monsters[i];
    if (monster?.cfg?.isBoss && Number.isFinite(monster.hp) && monster.hp > 0) return true;
  }
  return false;
}

function drawVillage(ctx, engine, t, w, h, paint) {
  if (hasLivingBoss(engine.monsters)) {
    // Extend the glow rectangle past the corners of the viewport.
    const corner = Math.SQRT2 / 2;
    glow(ctx, paint.blood, w / 2, h / 2, w * corner, h * corner, 0.69 + Math.sin(t * 2.8) * 0.2);
  }

  const waveTimer = finite(engine.waveTimer, 4);
  const surge = 1 - Math.min(4, Math.max(0, waveTimer)) / 4;
  const wellX = w / 2;
  glow(ctx, paint.jade, wellX, 24, 32 + surge * 16, 15 + surge * 10, 0.48 + surge * 0.42);
  ctx.lineWidth = 1.25;
  for (let i = 0; i < 3; i++) {
    const drift = cycle(t * 0.38 + i / 3);
    const radius = 8 + drift * (27 + surge * 8);
    const start = t * 1.8 + i * 2.1;
    ctx.globalAlpha = Math.sin(drift * Math.PI) * (0.38 + surge * 0.45);
    ctx.strokeStyle = i === 1 ? '#b0f3d6' : '#5bc39b';
    ctx.beginPath();
    ctx.ellipse(wellX, 24, radius, radius * 0.46, 0.02, start, start + 3.8);
    ctx.stroke();
  }

  for (let i = 0; i < 12; i++) {
    const drift = cycle(t * (0.03 + (i % 3) * 0.008) + i * 0.618);
    const inset = 22 + (i * 29 % 64) + Math.sin(t * 0.87 + i) * 8;
    const x = i % 2 === 0 ? inset : w - inset;
    const y = h * (0.09 + drift * 0.82);
    const ember = i % 3 === 0;
    ctx.globalAlpha = Math.sin(drift * Math.PI) * (ember ? 0.72 : 0.28);
    ctx.fillStyle = ember ? '#c7ffe5' : '#e8ddbc';
    if (ember) {
      ctx.beginPath();
      ctx.arc(x, y, 1.45, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillRect(x, y, 2.6, 1.35);
    }
  }

  for (let i = 0; i < VILLAGE_LANTERNS.length; i++) {
    const lantern = VILLAGE_LANTERNS[i];
    const breath = Math.sin(t * 2.2 + i * 1.1);
    glow(ctx, paint.gold, lantern[0], lantern[1], 24 + breath * 4, 20 + breath * 3, 0.43 + breath * 0.13);
  }
}

function drawRiver(ctx, t, left, right, riverHeight, paint) {
  const width = right - left;
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = '#63aeb5';
  for (let i = 0; i < 9; i++) {
    const drift = cycle(t * 0.17 + i / 9);
    const x = left + width * (0.15 + (i * 3 % 7) * 0.1);
    const y = drift * riverHeight;
    const half = width * (0.045 + (i % 3) * 0.02);
    ctx.globalAlpha = Math.sin(drift * Math.PI) * (0.16 + (i % 3) * 0.08);
    ctx.beginPath();
    ctx.moveTo(x - half, y);
    ctx.lineTo(x, y + 2);
    ctx.lineTo(x + half, y);
    ctx.stroke();
  }

  for (let i = 0; i < 4; i++) {
    const drift = cycle(t * (0.027 + i * 0.003) + i * 0.25);
    const x = left + width * (0.24 + i * 0.17 + Math.sin(t * 0.73 + i * 2) * 0.055);
    const y = drift * riverHeight;
    const alpha = Math.sin(drift * Math.PI);
    glow(ctx, paint.gold, x, y, 13, 8, alpha * 0.53);
    ctx.globalAlpha = alpha * 0.82;
    ctx.fillStyle = '#f5c586';
    ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
}

function drawRiverFog(ctx, towers, t, w, h, paint) {
  for (let i = 0; i < 3; i++) {
    const drift = cycle(t * 0.07 + i / 3);
    const x = w * (0.5 + Math.sin(t * 0.45 + i * 1.8) * 0.2);
    const y = h * drift;
    const opacity = Math.sin(drift * Math.PI) * (0.48 + i * 0.09);
    glow(ctx, paint.fog, x, y, w * 0.84, h * (0.15 + i * 0.027), opacity);
  }
  const corner = Math.SQRT2 / 2;
  glow(ctx, paint.frost, w / 2, h / 2, w * corner, h * corner, 0.8);

  for (let i = 0, count = towers?.length ?? 0; i < count; i++) {
    const tower = towers[i];
    if (tower?.type !== 'lantern' || !Number.isFinite(tower.level) || tower.level <= 0
        || !Number.isFinite(tower.x) || !Number.isFinite(tower.y)) continue;
    const breath = Math.sin(t * 3 + i);
    const radius = 34 + breath * 2;
    glow(ctx, paint.gold, tower.x, tower.y, radius * 1.22, radius * 0.85, 0.57);
    ctx.globalAlpha = 0.69 + breath * 0.15;
    ctx.strokeStyle = '#f4ca82';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(tower.x, tower.y, radius, radius * 0.62, 0, 0, TAU);
    ctx.stroke();
  }
}

function drawFlankCurrent(ctx, engine, t, left, right, riverHeight) {
  const waves = engine.waves;
  const index = engine.waveIndex;
  if (!engine.chapter?.mechanics?.hasFlankCurrent || !waves
      || !Number.isInteger(index) || index < 1 || index >= waves.length - 1
      || right - left < 28) return;

  const duration = waves[index]?.duration ?? 20;
  if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(engine.waveTimer)) return;
  const secondsFromRush = Math.abs(engine.waveTimer - duration * 0.55);
  if (secondsFromRush > 1.5) return;

  const strength = 1 - secondsFromRush / 1.5;
  ctx.globalAlpha = (0.28 + strength * 0.52) * (0.81 + Math.sin(t * 12) * 0.19);
  ctx.strokeStyle = '#c8fcff';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const y = riverHeight * (0.08 + cycle(t * 0.62 + i / 6) * 0.82);
    ctx.moveTo(left + 8, y - 4);
    ctx.lineTo(left + 14, y + 2);
    ctx.lineTo(left + 20, y - 4);
    ctx.moveTo(right - 20, y - 4);
    ctx.lineTo(right - 14, y + 2);
    ctx.lineTo(right - 8, y - 4);
  }
  ctx.stroke();
}

function drawBridgeAtmosphere(ctx, engine, time, w, h) {
  ctx.fillStyle = engine.chapter?.theme?.fogColor || 'rgba(106,24,41,0.34)';
  ctx.globalAlpha = 0.24;
  ctx.fillRect(0, 0, w, h);

  if (!isSoulGustActive(engine)) return;
  const counterTower = engine.chapter?.mechanics?.soulGust?.counterTower || 'censer';
  const countered = Array.isArray(engine.towers) && engine.towers.some(t => t.type === counterTower && t.level > 0);
  ctx.strokeStyle = countered ? 'rgba(123, 227, 208, 0.34)' : 'rgba(239, 171, 88, 0.56)';
  ctx.lineWidth = countered ? 1.1 : 1.8;
  ctx.globalAlpha = countered ? 0.42 : 0.78;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const progress = ((time * (countered ? 0.55 : 1.15) + i * 0.13) % 1);
    const x = -40 + progress * (w + 80);
    const y = 64 + ((i * 63) % Math.max(120, h - 140)) + Math.sin(time * 2.4 + i) * 6;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (countered ? 22 : 38), y - 6);
  }
  ctx.stroke();
}

// Draw after the base backdrop and before terrain overlays, actors and HUD.
export function drawChapterAmbientVfx(ctx, engine, t, world) {
  const chapter = engine?.chapterId ?? engine?.chapter?.id ?? 'ch1';
  const w = world?.W;
  const h = world?.H;
  if (!engine || (chapter !== 'ch1' && chapter !== 'ch2' && chapter !== 'ch3')
      || !Number.isFinite(w) || w <= 0 || !Number.isFinite(h) || h <= 0) return;

  const time = phaseTime(t);
  const paint = chapter === 'ch3' ? null : getAmbientPaint(ctx, chapter);
  ctx.save();
  if (chapter === 'ch1') {
    drawVillage(ctx, engine, time, w, h, paint);
  } else if (chapter === 'ch3') {
    drawBridgeAtmosphere(ctx, engine, time, w, h);
  } else {
    const left = world.ROAD_LEFT;
    const right = world.ROAD_RIGHT;
    const hasChannel = Number.isFinite(left) && Number.isFinite(right) && left >= 0 && right <= w && right > left;
    const riverHeight = Math.min(h, finite(world.WALL_Y, h));
    if (hasChannel && riverHeight > 0) drawRiver(ctx, time, left, right, riverHeight, paint);
    if (engine.riverFogActive) drawRiverFog(ctx, engine.towers, time, w, h, paint);
    if (hasChannel && riverHeight > 0) drawFlankCurrent(ctx, engine, time, left, right, riverHeight);
  }
  ctx.restore();
}
