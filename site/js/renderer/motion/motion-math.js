export const GOLDEN_ANGLE = 2.399963;

export function unit(value = 0) {
  return Math.max(0, Math.min(1, value || 0));
}

export function attackImpulse(remaining) {
  // 前段冲出，后段轻微回弹，然后归位。
  return remaining * remaining - 0.27 * Math.sin(Math.PI * remaining);
}
