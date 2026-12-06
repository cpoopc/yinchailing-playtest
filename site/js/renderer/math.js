export const TAU = Math.PI * 2;
export const JADE = '#a2dfc9';
export const GOLD = '#e1bd79';

// 先天八卦沿圆周排列，复用线段路径。
export const TRIGRAMS = [0b111, 0b110, 0b101, 0b100, 0b000, 0b001, 0b010, 0b011];

export const finite = (value, fallback = 0) => (Number.isFinite(value) ? value : fallback);
export const positive = value => Math.max(0, finite(value));
export const unit = value => Math.min(1, positive(value));
export const cycle = value => ((value % 1) + 1) % 1;

export function traceDiamond(ctx, x, y, rx, ry) {
  ctx.moveTo(x - rx, y);
  ctx.lineTo(x, y - ry);
  ctx.lineTo(x + rx, y);
  ctx.lineTo(x, y + ry);
  ctx.closePath();
}
