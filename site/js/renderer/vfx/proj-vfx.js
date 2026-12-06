export const PROJECTILE_SPRITE_PATHS = Object.freeze({
  sword: '../../../assets/vfx/proj_sword.png',
  brush: '../../../assets/vfx/proj_brush.png',
  crane: '../../../assets/vfx/proj_crane.png',
  soup: '../../../assets/vfx/proj_soup.png',
  chain: '../../../assets/vfx/proj_chain.png',
  foxfire: '../../../assets/vfx/proj_foxfire.png',
});

const ELEMENT_GLOW = {
  fire: '#ff6b3d',
  thunder: '#f5d26b',
  frost: '#6be4ff',
  soul: '#7cb8ff',
};

const sprites = new Map();
let assetVersion = null;

export function invalidateProjectileSpriteCache(version = Date.now()) {
  assetVersion = version;
  sprites.clear();
}

export function drawProjectileSprite(ctx, p, angle, t = 0) {
  const style = p?.style;
  if (typeof Image === 'undefined' || !Object.hasOwn(PROJECTILE_SPRITE_PATHS, style)
    || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return false;

  if (!sprites.has(style)) {
    const img = new Image();
    const url = new URL(PROJECTILE_SPRITE_PATHS[style], import.meta.url);
    if (assetVersion != null) url.searchParams.set('v', String(assetVersion));
    img.src = url.href;
    sprites.set(style, img);
  }

  const img = sprites.get(style);
  if (!(img && img.complete && img.naturalWidth > 0)) return false;

  const spins = style === 'soup';
  const rotation = spins ? t * 6 : angle;
  const size = (spins ? 28 : 42) * (p.sub ? 0.72 : 1);
  const glowColor = ELEMENT_GLOW[p.element] || p.color;
  ctx.save();
  try {
    ctx.translate(p.x, p.y);
    if (glowColor) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= p.element ? 0.45 : 0.22;
      ctx.fillStyle = glowColor;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0, size * 0.34), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.rotate(Number.isFinite(rotation) ? rotation : 0);
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    if (p.element) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= 0.28;
      ctx.drawImage(img, -size * 0.54, -size * 0.54, size * 1.08, size * 1.08);
    }
  } finally {
    ctx.restore();
  }
  return true;
}
