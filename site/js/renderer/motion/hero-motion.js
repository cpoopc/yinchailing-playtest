import { GOLDEN_ANGLE, attackImpulse, unit } from './motion-math.js';

const HERO_BREATH = {
  tank: { speed: 1.9, lift: 1.3, stretch: 0.031, lean: 0.025, lunge: 9 },
  mage: { speed: 2.7, lift: 3.3, stretch: 0.047, lean: 0.043, lunge: 6 },
  marksman: { speed: 3.8, lift: 1.8, stretch: 0.029, lean: 0.038, lunge: 8.5 },
  support: { speed: 2.3, lift: 2.5, stretch: 0.038, lean: 0.033, lunge: 5.5 },
};

// 向目标的位移、垂直提振、旋身和反冲分别对应各自的出手节奏。
const HERO_CAST = {
  U01: { reach: 10, lift: 2.5, twist: 0.12, recoil: 0.24, snap: 2.2, ultLift: 6, ultTilt: 0.09, stretch: -0.02 },
  U02: { reach: 8, lift: -2, twist: -0.08, recoil: 0.38, snap: 3.3, ultLift: 2, ultTilt: -0.05, stretch: -0.06 },
  U03: { reach: 5, lift: 6, twist: 0.19, recoil: 0.18, snap: 1.5, ultLift: 12, ultTilt: 0.06, stretch: 0.03 },
  U04: { reach: 11, lift: 2, twist: -0.17, recoil: 0.15, snap: 1.7, ultLift: 7, ultTilt: -0.17, stretch: 0.07 },
  U05: { reach: 4, lift: 8, twist: 0.26, recoil: 0.12, snap: 1.8, ultLift: 17, ultTilt: 0.12, stretch: 0.10 },
  U06: { reach: 7, lift: 0, twist: -0.25, recoil: 0.25, snap: 3.1, ultLift: 3, ultTilt: -0.13, stretch: -0.04 },
  U07: { reach: 13, lift: 3, twist: 0.32, recoil: 0.28, snap: 2.6, ultLift: 10, ultTilt: 0.20, stretch: 0.05 },
  U08: { reach: 8, lift: -3, twist: -0.20, recoil: 0.42, snap: 2.2, ultLift: -2, ultTilt: -0.08, stretch: -0.08 },
  U09: { reach: 10, lift: 5, twist: 0.23, recoil: 0.32, snap: 3.5, ultLift: 14, ultTilt: 0.15, stretch: 0.08 },
};

const HERO_AMBIENT = {
  daomen: { color: '#f6cf78', speed: 2.1, radius: 24 },
  xiangxi: { color: '#a1f4cf', speed: -1.4, radius: 23 },
  yinsi: { color: '#a2d4ff', speed: 1.6, radius: 22 },
  minghuo: { color: '#ff9263', speed: -2.3, radius: 24 },
};

const HERO_SIGNATURE = {
  U01: { color: '#8ab79d', speed: 1.35, radius: 26, height: 11, brace: -1.6 }, // 傩面獠牙
  U02: { color: '#b8a371', speed: -0.95, radius: 27, height: 8, brace: -2.7 }, // 镇岳石印
  U03: { color: '#d28c61', speed: 1.45, radius: 27, height: 13, brace: 2.0 }, // 忘川汤碗
  U04: { color: '#c2d6d9', speed: -2.05, radius: 29, height: 15, brace: 1.3 }, // 引魂幡
  U05: { color: '#a0c4a2', speed: 2.40, radius: 28, height: 16, brace: 3.0 }, // 纸鹤
  U06: { color: '#cf7163', speed: 1.80, radius: 26, height: 12, brace: -0.8 }, // 朱砂笔锋
  U07: { color: '#d6b879', speed: -1.75, radius: 29, height: 13, brace: 0.7 }, // 铜剑
  U08: { color: '#829dc1', speed: -1.30, radius: 27, height: 9, brace: -1.8 }, // 索魂环
  U09: { color: '#e39086', speed: 2.75, radius: 28, height: 17, brace: 2.5 }, // 狐火尾焰
};

function readyPulse(hero, phase) {
  return hero.rage >= 100 ? 0.72 + Math.sin(phase) * 0.28 : 0;
}

export function computeHeroTransform(hero, t, isDragging) {
  const { speed, lift, stretch, lean, lunge } = HERO_BREATH[hero.cfg?.role ?? hero.role] ?? HERO_BREATH.mage;
  const id = hero.id ?? hero.cfg?.id;
  const signature = HERO_SIGNATURE[id];
  const phase = t * speed + (hero.uid ?? 0) * GOLDEN_ANGLE;
  const breath = Math.sin(phase) * 0.8 + Math.sin(phase * 2) * 0.2;
  const sway = Math.cos(phase);
  const facing = hero.facing ?? 1;
  const idle = hero.dead ? 0 : isDragging ? 0.45 : 1;
  const action = Number(!hero.dead && !isDragging);
  const attack = unit(hero.animAttack) * action;
  const ult = unit(hero.animUlt) * action;
  const hit = unit(hero.animHit) * action;
  const direction = hero.animAttackAngle ?? -Math.PI / 2;
  const aimX = Math.cos(direction);
  const aimY = Math.sin(direction);
  const cast = HERO_CAST[id];
  const recoil = cast && attack > 0 ? Math.sin(Math.PI * attack) * cast.recoil : 0;
  const impulse = cast ? attack ** cast.snap - recoil : attackImpulse(attack);
  const reach = cast?.reach ?? lunge;
  const rise = ult * (2 - ult);
  const flinch = hit * Math.cos((1 - hit) * 8);
  const ready = readyPulse(hero, phase) * action * (1 - Math.max(attack, ult));

  return {
    dx: sway * lean * 30 * idle + aimX * impulse * reach - facing * flinch * 2.7,
    dy: -breath * lift * idle + aimY * impulse * reach
      - (cast?.lift ?? 0) * attack ** 2 - rise * (cast?.ultLift ?? 9) - ready * (signature?.brace ?? 0) + hit * 1.2,
    scaleX: 1 - breath * stretch * idle + rise * 0.062 + hit * 0.065 - ready * 0.022
      + impulse * (0.11 * aimX * aimX - 0.05 * aimY * aimY),
    scaleY: 1 + breath * stretch * idle + rise * (0.088 + (cast?.stretch ?? 0)) - hit * 0.07
      + impulse * (0.11 * aimY * aimY - 0.05 * aimX * aimX),
    rotation: sway * lean * idle + aimX * impulse * 0.15 - facing * flinch * 0.08
      + facing * (impulse * (cast?.twist ?? 0) + rise * (cast?.ultTilt ?? 0)),
    glowAlpha: unit((0.11 + 0.04 * sway) * idle + rise * 0.54 + ready * 0.24),
  };
}

function traceHeroMotif(ctx, id, x, y, tilt) {
  switch (id) {
    case 'U01': // 傩面獠牙
      ctx.moveTo(x - 4, y - 2);
      ctx.lineTo(x - 2, y + 3);
      ctx.lineTo(x, y);
      ctx.lineTo(x + 2, y + 3);
      ctx.lineTo(x + 4, y - 2);
      break;
    case 'U02': // 石碑
      ctx.moveTo(x - 3, y + 3);
      ctx.lineTo(x - 3, y - 2);
      ctx.lineTo(x, y - 4);
      ctx.lineTo(x + 3, y - 2);
      ctx.lineTo(x + 3, y + 3);
      ctx.closePath();
      break;
    case 'U03': // 汤碗和热气
      ctx.moveTo(x - 4, y);
      ctx.quadraticCurveTo(x, y + 7, x + 4, y);
      ctx.moveTo(x, y - 1);
      ctx.quadraticCurveTo(x + tilt * 3, y - 3, x, y - 6);
      break;
    case 'U04': // 引魂幡
      ctx.moveTo(x - 2, y - 4);
      ctx.lineTo(x - 2, y + 5);
      ctx.moveTo(x - 2, y - 3);
      ctx.quadraticCurveTo(x + 1, y - 4 + tilt, x + 4, y - 2);
      ctx.lineTo(x + 2, y + 2 + tilt);
      break;
    case 'U05': // 纸鹤
      ctx.moveTo(x - 5, y - 2 + tilt * 2);
      ctx.lineTo(x, y + 2);
      ctx.lineTo(x + 2, y - 3);
      ctx.lineTo(x + 5, y - 2);
      ctx.lineTo(x, y + 2);
      break;
    case 'U06': // 朱砂笔锋
      ctx.moveTo(x - 4, y + 4);
      ctx.quadraticCurveTo(x - 2, y, x + 4, y - 4);
      ctx.moveTo(x - 1, y + 3);
      ctx.lineTo(x + 3, y + 2);
      break;
    case 'U07': // 铜剑
      ctx.moveTo(x - 3, y + 4);
      ctx.lineTo(x + 4, y - 5);
      ctx.moveTo(x - 3, y);
      ctx.lineTo(x + 2, y + 3);
      break;
    case 'U08': // 索魂环
      ctx.moveTo(x + 2, y - 3);
      ctx.quadraticCurveTo(x - 6, y - 3, x - 2, y + 3);
      ctx.quadraticCurveTo(x + 4, y + 4, x + 2, y - 1);
      break;
    case 'U09': // 狐火
      ctx.moveTo(x, y - 5);
      ctx.quadraticCurveTo(x + tilt * 4 + 4, y + 2, x, y + 4);
      ctx.quadraticCurveTo(x - 5, y + 1, x, y - 5);
      break;
    default:
      ctx.moveTo(x - 2, y);
      ctx.lineTo(x + 2, y);
  }
}

// drawX/drawY 是应用平移后的画布坐标。精灵旋转和缩放由渲染器应用。
export function drawHeroAmbient(ctx, hero, drawX, drawY, t) {
  if (hero.dead) return;
  const id = hero.id ?? hero.cfg?.id;
  const ambient = HERO_SIGNATURE[id] ?? HERO_AMBIENT[hero.cfg?.faction ?? hero.faction];
  if (!ambient) return;

  const phase = t * ambient.speed + (hero.uid ?? 0) * GOLDEN_ANGLE;
  const tierOffset = 4 * unit(((hero.tier ?? 1) - 1) / 2);
  const ult = unit(hero.animUlt);
  const ready = readyPulse(hero, phase) * (1 - ult);
  const radius = Math.max(0, ambient.radius + tierOffset + 3 * ready);
  const height = Math.max(0, ambient.height ?? 13);
  const opacity = ctx.globalAlpha;

  ctx.save();
  ctx.translate(drawX, drawY - 6);
  ctx.strokeStyle = ambient.color;
  ctx.lineWidth = Math.max(0, 1.15 + ready * 0.25);

  // 足边断弧给剪影留白，满怒时两侧符纹收亮。
  ctx.globalAlpha = unit(opacity * (0.24 + ready * 0.27));
  ctx.beginPath();
  ctx.ellipse(0, 10, radius, radius * 0.37, 0, 0.24, Math.PI - 0.24);
  ctx.stroke();

  ctx.globalAlpha = unit(opacity * (0.48 + ready * 0.24));
  ctx.beginPath();
  const wave = Math.sin(phase);
  const orbitX = radius * (0.88 + Math.cos(phase) * 0.18);
  traceHeroMotif(ctx, id, orbitX, 3 + wave * height, wave);
  traceHeroMotif(ctx, id, -orbitX, 3 - wave * height, -wave);
  ctx.stroke();

  if (ult > 0) {
    const flare = Math.max(0, radius + 6 + (1 - ult) * 15);
    ctx.globalAlpha = unit(opacity * ult * 0.62);
    ctx.lineWidth = Math.max(0, 1 + ult);
    ctx.beginPath();
    ctx.ellipse(0, 5, flare, flare * 0.59, 0, phase, phase + Math.PI * 1.42);
    ctx.stroke();
  }
  ctx.restore();
}
