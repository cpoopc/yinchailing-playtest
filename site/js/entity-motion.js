const TAU = Math.PI * 2;
const GOLDEN_ANGLE = 2.399963;
const MAX_HIT_FLASH = 0.88;

const HERO_BREATH = {
  tank: { speed: 1.9, lift: 1.3, stretch: 0.031, lean: 0.025, lunge: 9 },
  mage: { speed: 2.7, lift: 3.3, stretch: 0.047, lean: 0.043, lunge: 6 },
  marksman: { speed: 3.8, lift: 1.8, stretch: 0.029, lean: 0.038, lunge: 8.5 },
  support: { speed: 2.3, lift: 2.5, stretch: 0.038, lean: 0.033, lunge: 5.5 },
};

const HERO_AMBIENT = {
  daomen: { color: '#f6cf78', speed: 2.1, radius: 24 },
  xiangxi: { color: '#a1f4cf', speed: -1.4, radius: 23 },
  yinsi: { color: '#a2d4ff', speed: 1.6, radius: 22 },
  minghuo: { color: '#ff9263', speed: -2.3, radius: 24 },
};

function unit(value = 0) {
  return Math.max(0, Math.min(1, value));
}

function attackImpulse(remaining) {
  // 前段冲出，后段轻微回弹，然后归位。
  return remaining * remaining - 0.27 * Math.sin(Math.PI * remaining);
}

export function computeHeroTransform(hero, t, isDragging) {
  const { speed, lift, stretch, lean, lunge } = HERO_BREATH[hero.cfg?.role ?? hero.role] ?? HERO_BREATH.mage;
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
  const impulse = attackImpulse(attack);
  const rise = ult * (2 - ult);
  const flinch = hit * Math.cos((1 - hit) * 8);

  return {
    dx: sway * lean * 30 * idle + aimX * impulse * lunge - facing * flinch * 2.7,
    dy: -breath * lift * idle + aimY * impulse * lunge - rise * 9 + hit * 1.2,
    scaleX: 1 - breath * stretch * idle + rise * 0.062 + hit * 0.065
      + impulse * (0.11 * aimX * aimX - 0.05 * aimY * aimY),
    scaleY: 1 + breath * stretch * idle + rise * 0.088 - hit * 0.07
      + impulse * (0.11 * aimY * aimY - 0.05 * aimX * aimX),
    rotation: sway * lean * idle + aimX * impulse * 0.15 - facing * flinch * 0.08,
    glowAlpha: (0.11 + 0.04 * sway) * idle + rise * 0.54,
  };
}

// drawX/drawY 是应用平移后的画布坐标。精灵旋转和缩放由渲染器应用。
export function drawHeroAmbient(ctx, hero, drawX, drawY, t) {
  if (hero.dead) return;
  const faction = hero.cfg?.faction ?? hero.faction;
  const ambient = HERO_AMBIENT[faction];
  if (!ambient) return;

  const phase = t * ambient.speed + (hero.uid ?? 0) * GOLDEN_ANGLE;
  const tierOffset = 2 * ((hero.tier ?? 1) - 1);
  const ult = unit(hero.animUlt);
  const opacity = ctx.globalAlpha;
  ctx.save();
  ctx.translate(drawX, drawY - 6);
  ctx.fillStyle = ambient.color;
  for (let i = 0; i < 3; i++) {
    const angle = phase + i * TAU / 3;
    const height = Math.sin(angle);
    const x = Math.cos(angle) * (ambient.radius + tierOffset);
    const y = height * 13 - 3;
    ctx.globalAlpha = opacity * (0.31 + height * 0.14 + ult * 0.22);
    ctx.beginPath();
    if (faction === 'yinsi') {
      ctx.arc(x, y, 1.55 + height * 0.4, 0, TAU);
    } else if (faction === 'xiangxi') {
      ctx.moveTo(x - 3, y - 2);
      ctx.lineTo(x + 4, y + height);
      ctx.lineTo(x - 1, y + 2);
      ctx.lineTo(x, y);
      ctx.closePath();
    } else {
      const width = faction === 'minghuo' ? 1.5 + Math.sin(angle * 4) * 0.45 : 2.3;
      ctx.ellipse(x, y, width, faction === 'minghuo' ? 3.1 : 1.0, angle, 0, TAU);
    }
    ctx.fill();
  }

  if (ult > 0) {
    const radius = ambient.radius + tierOffset + 6 + (1 - ult) * 15;
    ctx.globalAlpha = opacity * ult * 0.62;
    ctx.strokeStyle = ambient.color;
    ctx.lineWidth = 1 + ult;
    ctx.beginPath();
    ctx.ellipse(0, 5, radius, radius * 0.59, 0, phase, phase + Math.PI * 1.42);
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const angle = phase + i * TAU / 5;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius * 0.59 + 5;
      ctx.moveTo(x + 1.5, y);
      ctx.arc(x, y, 1.5, 0, TAU);
    }
    ctx.fill();
  }
  ctx.restore();
}

export function computeMonsterTransform(monster, t) {
  const phase = (monster.uid ?? 0) * GOLDEN_ANGLE;
  const hit = unit(monster.animHit);
  const windup = unit(monster.animWindup);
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
      dx = Math.sin(wave) * 5.6 + Math.sin(wave * 2) * 1.5;
      dy = Math.cos(wave * 2) * 2.5 - 3;
      rotation = Math.cos(wave) * 0.13;
      alpha = 0.77 + 0.11 * Math.sin(wave) + 0.058 * Math.sin(wave * 5);
      break;
    }
    case 'zombie': {
      const step = t * 7.2 + phase;
      const hop = Math.abs(Math.sin(step / 2));
      const landing = Math.max(0, Math.cos(step)) ** 10;
      dy = -8 * hop ** 1.3 + 1.3 * landing;
      scaleX += landing * 0.085;
      scaleY += hop * 0.037 - landing * 0.105;
      rotation = 0.085 + Math.sin(step) * 0.025;
      break;
    }
    case 'assassin': {
      const glide = t * 10 + phase;
      dx = Math.sin(glide) * 2.7 + Math.sin(glide * 3.4) * 0.85;
      dy = Math.cos(glide * 0.52) * 2 + Math.sin(glide * 2) * 1.2;
      scaleX -= 0.055 + Math.cos(glide) * 0.028;
      scaleY += 0.06 + Math.cos(glide) * 0.03;
      rotation = 0.18 + Math.sin(glide) * 0.09;
      alpha = 0.93 + Math.cos(glide * 1.7) * 0.07;
      break;
    }
    case 'plague': {
      const waddle = t * 4.2 + phase;
      const plant = Math.cos(waddle * 2);
      dx = Math.sin(waddle) * 4.2;
      dy = 1.8 + plant * 2.3;
      scaleX += 0.075 + plant * 0.03;
      scaleY -= 0.065 + plant * 0.038;
      rotation = Math.sin(waddle) * 0.14;
      break;
    }
    case 'elite': {
      const march = t * 3.9 + phase;
      const stomp = Math.abs(Math.sin(march));
      dx = Math.sin(march) * (2.1 - windup);
      dy = -3.8 * stomp + windup * 5;
      scaleX += (1 - stomp) * 0.04 + windup * 0.15;
      scaleY += stomp * 0.04 - windup * 0.09;
      rotation = Math.cos(march) * (0.065 - windup * 0.04);
      break;
    }
    case 'boss': {
      const stride = t * 2.3 + phase;
      const stomp = Math.max(0, Math.cos(stride)) ** 6;
      dx = Math.sin(stride) * 2.5;
      dy = -3 - Math.sin(stride) * 4.6 + stomp * 3.5;
      scaleX += stomp * 0.07 + windup * 0.08;
      scaleY -= stomp * 0.07;
      rotation = Math.sin(stride) * 0.045;
      if (monster.enraged) {
        dx += Math.sin(t * 45 + phase) * 2.7;
        dy += Math.cos(t * 38 + phase) * 1.6;
        rotation += Math.sin(t * 34 + phase) * 0.036;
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
    alpha,
    flashAlpha: MAX_HIT_FLASH * hit * hit,
  };
}

// 在精灵前绘制。轨迹使用世界坐标，光效围绕平移后的精灵中心。
export function drawMonsterPersonality(ctx, monster, mx, my, size, t, sprite) {
  const { type, trail, enraged } = monster;
  const hit = unit(monster.animHit);
  if (type === 'zombie' && hit === 0) return;

  const phase = (monster.uid ?? 0) * GOLDEN_ANGLE;
  const opacity = ctx.globalAlpha;
  const centerY = my - 4;
  ctx.save();
  if ((type === 'ghost' || type === 'assassin') && sprite && trail?.length) {
    for (let i = Math.max(0, trail.length - 4); i < trail.length; i++) {
      const point = trail[i];
      ctx.globalAlpha = opacity * unit(point.alpha) * (type === 'ghost' ? 0.34 : 0.44);
      ctx.drawImage(sprite, point.x - size / 2, point.y - size / 2 - 4, size, size);
    }
  }
  ctx.translate(mx, centerY);

  if (type === 'plague' || type === 'elite') {
    const elite = type === 'elite';
    ctx.strokeStyle = '#b5e580';
    ctx.fillStyle = '#c297ff';
    ctx.lineWidth = 1.15;
    for (let i = 0; i < 3; i++) {
      const rise = ((t * (elite ? 0.86 : 0.58) + phase + i / 3) % 1 + 1) % 1;
      const x = (i % 2 === 0 ? -1 : 1) * size * (0.38 + rise * 0.13) + Math.sin(rise * TAU + i) * 2;
      const y = size * (0.26 - rise * 0.76);
      ctx.globalAlpha = opacity * Math.sin(rise * Math.PI) * 0.63;
      ctx.beginPath();
      if (elite) {
        ctx.moveTo(x, y - 5);
        ctx.quadraticCurveTo(x + 6, y + 1, x, y + 3);
        ctx.quadraticCurveTo(x - 4, y + 1, x, y - 5);
        ctx.fill();
      } else {
        ctx.arc(x, y, 1.5 + rise * 2.1, 0, TAU);
        ctx.stroke();
      }
    }
    if (elite) {
      const windup = unit(monster.animWindup);
      ctx.globalAlpha = opacity * (0.2 + 0.15 * Math.sin(t * 5 + phase) + 0.38 * windup);
      ctx.strokeStyle = '#d9acff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, size * 0.12, size * (0.40 + windup * 0.08), size * 0.22, 0, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
  } else if (type === 'boss') {
    const count = enraged ? 8 : 5;
    for (let i = 0; i < count; i++) {
      const angle = t * (enraged ? 4.6 : 2.2) + phase + i * TAU / count;
      const pulse = Math.sin(angle * 3);
      const x = Math.cos(angle) * size * (0.42 + (enraged ? pulse * 0.11 : 0));
      const y = size * (-0.38 + Math.sin(angle) * 0.14);
      ctx.fillStyle = i % 2 ? '#f5c270' : '#ff694e';
      ctx.globalAlpha = opacity * (0.54 + pulse * 0.2);
      ctx.beginPath();
      ctx.ellipse(x, y, 1.6, 3.4 + pulse * 1.1, angle, 0, TAU);
      ctx.fill();
      if (enraged && i % 2 === 0) {
        ctx.strokeStyle = '#ff9476';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(x, y - 5);
        ctx.lineTo(x + pulse * 5, y - 9);
        ctx.lineTo(x + pulse * 3 + 2, y - 13);
        ctx.stroke();
      }
    }
  }

  if (hit > 0) {
    // 双弧从精灵两侧闪出，保留轮廓与附近角色的配色。
    ctx.globalAlpha = opacity * MAX_HIT_FLASH * hit * hit;
    ctx.strokeStyle = hit > 0.63 ? '#fff4df' : '#ff7256';
    ctx.lineWidth = 1 + hit * 1.7;
    const radius = size * (0.48 + (1 - hit) * 0.09);
    ctx.beginPath();
    ctx.arc(0, 0, radius, -0.62, 0.67);
    ctx.moveTo(Math.cos(2.51) * radius, Math.sin(2.51) * radius);
    ctx.arc(0, 0, radius, 2.51, 3.81);
    ctx.stroke();
  }
  ctx.restore();
}

// 生命周期沿用现有效果的 life/maxLife，size 为可选精灵尺寸。
export function drawDeathDissolve(ctx, effect) {
  if (effect.kind !== 'death_dissolve' || effect.life <= 0) return;
  const maxLife = effect.maxLife > 0 ? effect.maxLife : 1;
  const remaining = unit((effect.life ?? maxLife) / maxLife);
  if (remaining === 0) return;
  const progress = 1 - remaining;
  const spread = Math.min(34, (effect.size ?? 44) * 0.42);
  const seed = effect.seed ?? effect.x * 0.13 + effect.y * 0.06;
  const opacity = ctx.globalAlpha;

  ctx.save();
  ctx.translate(effect.x, effect.y - 4);
  ctx.globalAlpha = opacity * remaining * 0.69;
  ctx.fillStyle = '#201a23';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = seed + i * GOLDEN_ANGLE;
    const x = Math.cos(angle) * spread * (0.16 + progress);
    const y = Math.sin(angle) * spread * 0.38 - progress * (15 + i);
    const radius = 1 + (i % 3) * 1.1 + remaining * 1.8;
    ctx.moveTo(x + radius, y);
    ctx.ellipse(x, y, radius, radius * 0.62, 0, 0, TAU);
  }
  ctx.fill();

  ctx.globalAlpha = opacity * remaining * (0.28 + progress * 0.68);
  ctx.strokeStyle = effect.color ?? '#b5eadb';
  ctx.lineWidth = 1 + remaining;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const angle = seed + i * GOLDEN_ANGLE;
    const x = Math.cos(angle + progress) * spread * (0.24 + progress * 0.59);
    const y = Math.sin(angle) * 7 - progress * (23 + i * 4);
    const curl = Math.sin(angle) * (4 + progress * 5);
    ctx.moveTo(x, y + 6);
    ctx.quadraticCurveTo(x - curl, y + 1, x + curl, y - 8 - progress * 8);
  }
  ctx.stroke();
  ctx.restore();
}
