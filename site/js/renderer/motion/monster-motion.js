import { MONSTER_CONFIGS } from '../../data/config.js';
import { TAU } from '../math.js';
import { GOLDEN_ANGLE, attackImpulse, unit } from './motion-math.js';

const MAX_HIT_FLASH = 0.88;
const ZOMBIE_HOP_SPEED = 7.2;

export function computeMonsterTransform(monster, t) {
  const phase = (monster.uid ?? 0) * GOLDEN_ANGLE;
  const hit = unit(monster.animHit);
  const windup = unit(monster.animWindup);
  const loose = 1 - windup * 0.84;
  const attack = attackImpulse(unit(monster.animAttack));
  let dx = 0;
  let dy = 0;
  let scaleX = 1;
  let scaleY = 1;
  let rotation = 0;
  let alpha = 1;

  switch (monster.type) {
    case 'ghost': {
      const wave = t * 2.9 + phase;
      dx = (Math.sin(wave) * 5.0 + Math.sin(wave * 2) * 1.2) * loose;
      dy = (Math.cos(wave * 1.5) * 3 - 4) * loose;
      scaleY += Math.sin(wave) * 0.065 * loose;
      rotation = Math.cos(wave) * 0.12 * loose;
      alpha = 0.81 + 0.09 * Math.sin(wave) + 0.04 * Math.sin(wave * 3);
      break;
    }
    case 'zombie': {
      const step = (t * ZOMBIE_HOP_SPEED + phase) / TAU;
      const cycle = step - Math.floor(step);
      const flight = unit((cycle - 0.17) / 0.64);
      const hop = 4 * flight * (1 - flight);
      const landing = unit(1 - Math.abs(cycle - 0.83) / 0.08);
      dx = Math.sin(step * Math.PI) * hop * 1.6 * loose;
      dy = (-10 * hop + 1.8 * landing) * loose;
      scaleX += landing * 0.045;
      scaleY += hop * 0.018 - landing * 0.055;
      rotation = 0.085 + (flight - 0.5) * hop * 0.14 + landing * 0.045;
      break;
    }
    case 'assassin': {
      const glide = t * 7.4 + phase;
      const skitter = Math.sin(glide);
      dx = skitter * Math.abs(skitter) * 5.4 * loose;
      dy = (Math.cos(glide * 2) * 1.8 - attack * 3) * loose;
      scaleX -= 0.06 + Math.cos(glide) * 0.038;
      scaleY += 0.06 + Math.cos(glide) * 0.042;
      rotation = skitter * 0.21 * loose + attack * 0.17;
      alpha = 0.93 + Math.cos(glide * 1.7) * 0.07;
      break;
    }
    case 'plague': {
      const waddle = t * 4.2 + phase;
      const plant = Math.max(0, Math.cos(waddle * 2)) ** 3;
      dx = Math.sin(waddle) * 4.5 * loose;
      dy = (plant * 3.4 - 1) * loose;
      scaleX += 0.075 + plant * 0.03;
      scaleY -= 0.065 + plant * 0.038;
      rotation = Math.sin(waddle + 0.35) * 0.16 * loose;
      break;
    }
    case 'elite': {
      const march = t * 3.9 + phase;
      const stomp = Math.max(0, Math.cos(march * 2)) ** 6;
      dx = Math.sin(march) * 2.4 * loose;
      dy = (stomp * 3.2 - 2.4) * loose + windup * 5;
      scaleX += stomp * 0.053 + windup * 0.15;
      scaleY -= stomp * 0.047 + windup * 0.09;
      rotation = Math.cos(march) * 0.074 * loose - windup * 0.1;
      break;
    }
    case 'boss': {
      const stride = t * 2.3 + phase;
      const stomp = Math.max(0, Math.cos(stride)) ** 6;
      dx = Math.sin(stride) * 3.0 * loose;
      dy = (-3 - Math.sin(stride) * 4.6 + stomp * 4.5) * loose + windup * 6;
      scaleX += stomp * 0.07 + windup * 0.11;
      scaleY -= stomp * 0.07 + windup * 0.073;
      rotation = Math.sin(stride) * 0.058 * loose - windup * 0.075;
      if (monster.enraged) {
        const tremor = Math.sin(t * 27 + phase);
        dx += tremor * 1.7;
        dy += Math.cos(t * 27 + phase) * 0.9;
        rotation += tremor * 0.024;
      }
      break;
    }
  }

  return {
    dx: dx + (monster.animRecoilX ?? 0),
    dy: dy + (monster.animRecoilY ?? 0) + attack * (monster.type === 'assassin' ? 9 : 5) + hit * 1.6,
    scaleX: scaleX + hit * 0.12 - attack * 0.055,
    scaleY: scaleY - hit * 0.13 + attack * 0.095,
    rotation,
    alpha: unit(alpha),
    flashAlpha: unit(MAX_HIT_FLASH * hit * hit),
  };
}

// 先画残影，再以精灵中心为原点绘制阴气和蓄力提示。
export function drawMonsterPersonality(ctx, monster, mx, my, size, t, sprite) {
  const { type, trail, enraged } = monster;
  size = Number.isFinite(size) ? Math.max(0, size) : 0;
  if (size === 0) return;

  const hit = unit(monster.animHit);
  const windup = unit(monster.animWindup);
  const phase = (monster.uid ?? 0) * GOLDEN_ANGLE;
  const opacity = ctx.globalAlpha;
  const isGhost = type === 'ghost';
  const elite = type === 'elite';
  const boss = type === 'boss';
  ctx.save();
  if ((isGhost || type === 'assassin') && sprite && trail?.length) {
    for (let i = Math.max(0, trail.length - (isGhost ? 2 : 3)); i < trail.length; i++) {
      const point = trail[i];
      ctx.globalAlpha = unit(opacity * unit(point.alpha) * (isGhost ? 0.25 : 0.34));
      ctx.drawImage(sprite, point.x - size / 2, point.y - size / 2 - 4, size, size);
    }
  }
  ctx.translate(mx, my - 4);

  if (type === 'zombie') {
    // 符纸固定在额侧，纸尾随僵跳的落地节拍甩动。
    const step = t * ZOMBIE_HOP_SPEED + phase;
    const flutter = Math.sin(step - 0.7) * 3;
    const x = size * 0.33;
    const y = -size * 0.23;
    ctx.globalAlpha = unit(opacity * 0.82);
    ctx.fillStyle = '#b5a36a';
    ctx.beginPath();
    ctx.moveTo(x - 2, y);
    ctx.lineTo(x + 3, y - 1);
    ctx.lineTo(x + flutter + 7, y + 11);
    ctx.lineTo(x + flutter + 2, y + 13);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#963d34';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 2, y + 3);
    ctx.lineTo(x + flutter * 0.6 + 4, y + 9);
    ctx.moveTo(x + flutter * 0.35 + 1, y + 6);
    ctx.lineTo(x + flutter * 0.5 + 5, y + 5);
    ctx.stroke();

    const cycle = step / TAU;
    const skid = unit(1 - Math.abs(cycle - Math.floor(cycle) - 0.86) / 0.13);
    if (skid > 0) {
      const ground = size * 0.39;
      ctx.globalAlpha = unit(opacity * skid * 0.36);
      ctx.strokeStyle = '#7c8271';
      ctx.beginPath();
      ctx.moveTo(-size * 0.24, ground);
      ctx.quadraticCurveTo(-size * 0.39, ground + 3, -size * 0.46 - skid * 4, ground - 2);
      ctx.stroke();
    }
  } else if (isGhost || type === 'assassin') {
    // 游魂拖出圆润雾尾，画皮鬼甩出窄长的纸皮残片。
    const bend = Math.sin(t * (isGhost ? 3.5 : 7.4) + phase);
    const x = size * 0.36;
    ctx.globalAlpha = unit(opacity * ((isGhost ? 0.22 : 0.32) + bend * 0.08));
    ctx.strokeStyle = isGhost ? '#84b6ab' : '#b77b88';
    ctx.lineWidth = Math.max(0, isGhost ? 1.25 : 1.05);
    ctx.beginPath();
    for (let side = -1; side <= 1; side += 2) {
      ctx.moveTo(side * x, size * 0.04);
      ctx.quadraticCurveTo(side * (x + 8) + bend * 3, size * 0.23,
        side * (x + (isGhost ? 3 : 12)) + bend * 4, size * (isGhost ? 0.41 : 0.18));
    }
    ctx.stroke();
  } else if (type === 'plague' || elite || boss) {
    const count = boss ? (enraged ? 6 : 4) : 3;
    const speed = boss ? 0.82 + Number(!!enraged) * 0.38 : elite ? 0.78 : 0.51;
    ctx.fillStyle = boss ? '#cb8060' : elite ? '#ac85c6' : '#8d9f62';
    ctx.globalAlpha = unit(opacity * (boss ? 0.52 : elite ? 0.42 : 0.3) * (1 - windup * 0.34));
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const tick = t * speed + phase + i / count;
      const rise = tick - Math.floor(tick);
      const envelope = 4 * rise * (1 - rise);
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * size * (0.39 + rise * (elite ? 0.06 : 0.15));
      const y = size * (0.36 - rise * (boss ? 0.9 : elite ? 0.81 : 0.45));
      const radius = Math.max(0, (boss ? 3.3 : elite ? 2.5 : 3.1) * envelope);
      if (elite || boss) {
        ctx.moveTo(x, y + radius);
        ctx.quadraticCurveTo(x - radius * 1.8, y, x + side * radius, y - radius * 2.4);
        ctx.quadraticCurveTo(x + radius * 1.5, y + radius, x, y + radius);
      } else {
        ctx.moveTo(x + radius, y);
        ctx.ellipse(x, y, radius, radius * 0.58, 0, 0, TAU);
      }
    }
    ctx.fill();
  }

  if (windup > 0) {
    // 朱砂弧随实际读条收紧，末段加亮。
    const radius = Math.max(0, size * (0.62 - windup * 0.13));
    const arc = 0.44 + windup * 0.58;
    ctx.globalAlpha = unit(opacity * (0.25 + windup * 0.6));
    ctx.strokeStyle = windup > 0.78 ? '#ffb28b' : '#d7614d';
    ctx.lineWidth = Math.max(0, 1.3 + windup * 0.85);
    ctx.beginPath();
    for (let side = 0; side < 2; side++) {
      const angle = side * Math.PI;
      ctx.moveTo(Math.cos(angle - arc) * radius, 5 + Math.sin(angle - arc) * radius * 0.68);
      ctx.ellipse(0, 5, radius, radius * 0.68, 0, angle - arc, angle + arc);
    }
    ctx.stroke();
  }

  if (hit > 0) {
    ctx.globalAlpha = unit(opacity * MAX_HIT_FLASH * hit * hit);
    ctx.strokeStyle = hit > 0.63 ? '#fff4df' : '#ff7256';
    ctx.lineWidth = Math.max(0, 1 + hit * 1.7);
    const radius = Math.max(0, size * (0.48 + (1 - hit) * 0.09));
    ctx.beginPath();
    ctx.arc(0, 0, radius, -0.62, 0.67);
    ctx.moveTo(Math.cos(2.51) * radius, Math.sin(2.51) * radius);
    ctx.arc(0, 0, radius, 2.51, 3.81);
    ctx.stroke();
  }
  ctx.restore();
}

// 引擎的死亡事件携带配置半径，size 仍可单独控制演出尺寸。
export function drawDeathDissolve(ctx, effect) {
  if (effect.kind !== 'death_dissolve' || effect.life <= 0) return;
  const maxLife = effect.maxLife > 0 ? effect.maxLife : 1;
  const remaining = unit((effect.life ?? maxLife) / maxLife);
  if (remaining === 0) return;

  const progress = 1 - remaining;
  const tier = effect.radius === MONSTER_CONFIGS.boss.radius ? 2
    : effect.radius === MONSTER_CONFIGS.elite.radius ? 1 : 0;
  const size = effect.size ?? (effect.radius == null ? 44 : effect.radius * 3.1);
  const spread = Number.isFinite(size) ? Math.max(0, Math.min(42, size * 0.42)) : 0;
  const seed = effect.seed ?? effect.x * 0.13 + effect.y * 0.06;
  const opacity = ctx.globalAlpha;
  ctx.save();
  ctx.translate(effect.x, effect.y - 4);

  // 起势的浓墨外散，颗粒随余寿收细成灰。
  ctx.globalAlpha = unit(opacity * remaining * (0.62 + tier * 0.09));
  ctx.fillStyle = '#231e28';
  ctx.beginPath();
  for (let i = 0; i < 6 + tier * 2; i++) {
    const angle = seed + i * GOLDEN_ANGLE;
    const x = Math.cos(angle) * spread * (0.19 + progress * 0.85);
    const y = Math.sin(angle) * spread * 0.43 - progress * (10 + i * 1.6);
    const radius = Math.max(0, (2.6 + (i % 3) * 0.95 + tier * 0.38) * remaining + 0.35);
    ctx.moveTo(x + radius, y);
    ctx.ellipse(x, y, radius, radius * 0.63, 0, 0, TAU);
  }
  ctx.fill();

  // 魂火先随墨烟显形，再上浮收成淡灰。
  ctx.globalAlpha = unit(opacity * remaining * (0.34 + progress * 0.86 + tier * 0.09));
  ctx.fillStyle = effect.color ?? '#a2c7b9';
  ctx.beginPath();
  for (let i = 0; i < 3 + tier; i++) {
    const angle = seed + i * GOLDEN_ANGLE;
    const x = Math.cos(angle + progress * 1.4) * spread * (0.25 + progress * 0.54);
    const y = Math.sin(angle) * spread * 0.32 - progress * (20 + tier * 7 + i * 3);
    const flame = Math.max(0, (2 + tier * 0.55) * remaining);
    ctx.moveTo(x, y - flame * 3.2);
    ctx.quadraticCurveTo(x + flame * 2.2, y, x, y + flame);
    ctx.quadraticCurveTo(x - flame * 1.5, y + flame * 0.1, x, y - flame * 3.2);
  }
  ctx.fill();

  const ash = unit((progress - 0.24) / 0.42) * remaining;
  if (ash > 0) {
    ctx.globalAlpha = unit(opacity * ash * 0.58);
    ctx.fillStyle = '#938b8a';
    ctx.beginPath();
    for (let i = 0; i < 3 + tier; i++) {
      const angle = seed + (i + 1) * GOLDEN_ANGLE;
      const x = Math.cos(angle) * spread * (0.6 + progress * 0.47);
      const y = Math.sin(angle) * spread * 0.34 - progress * (12 + i * 2);
      const grain = Math.max(0, 1.4 * remaining + 0.36);
      ctx.moveTo(x - grain, y);
      ctx.lineTo(x + grain * 1.4, y - grain);
      ctx.lineTo(x + grain, y + grain);
      ctx.closePath();
    }
    ctx.fill();
  }

  const stamp = unit(1 - progress / (0.26 + tier * 0.12));
  if (stamp > 0) {
    const radius = Math.max(0, spread * (0.61 + tier * 0.09 + progress * 0.45));
    ctx.globalAlpha = unit(opacity * stamp * (0.45 + tier * 0.16));
    ctx.strokeStyle = tier === 2 ? '#e28362' : '#b45849';
    ctx.lineWidth = Math.max(0, 1 + tier * 0.45);
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.71);
    ctx.lineTo(radius, 0);
    ctx.lineTo(0, radius * 0.71);
    ctx.lineTo(-radius, 0);
    ctx.closePath();
    ctx.moveTo(-radius * 0.36, -radius * 0.13);
    ctx.lineTo(radius * 0.34, -radius * 0.13);
    ctx.moveTo(0, -radius * 0.43);
    ctx.lineTo(0, radius * 0.39);
    if (tier > 0) {
      const rim = Math.max(0, radius * 1.17);
      ctx.moveTo(rim, 0);
      ctx.ellipse(0, 0, rim, rim * 0.79, 0, 0, TAU);
    }
    ctx.stroke();
  }
  ctx.restore();
}
