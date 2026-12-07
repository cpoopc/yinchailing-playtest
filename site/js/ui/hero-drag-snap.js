import { WORLD, clamp, dist } from '../engine/world.js';

export const DRAG_START_CSS_PX = Object.freeze({ touch: 8, mouse: 5, pen: 5 });
export const TOUCH_LIFT_CSS_PX = Object.freeze({ touch: 22, mouse: 0, pen: 0 });

const FORMATION_BOUNDS = { minX: 68, maxX: 332, minY: 416, maxY: 606 };

export function getWorldScale({ width, height }) {
  return { scaleX: width / WORLD.W, scaleY: height / WORLD.H };
}

export function clientToWorld(clientX, clientY, rect, { scaleX, scaleY } = getWorldScale(rect)) {
  return { x: (clientX - rect.left) / scaleX, y: (clientY - rect.top) / scaleY };
}

export function getDragStartThreshold(pointerType) {
  return DRAG_START_CSS_PX[pointerType] ?? DRAG_START_CSS_PX.mouse;
}

export function computeDragLiftWorldY(displacementCss, scaleY, pointerType) {
  const liftCss = TOUCH_LIFT_CSS_PX[pointerType] ?? 0;
  if (!liftCss) return 0;
  const progress = clamp((displacementCss - getDragStartThreshold(pointerType)) / 20, 0, 1);
  const eased = progress * progress * (3 - 2 * progress);
  return clamp(liftCss / (scaleY || 1), 16, 32) * eased;
}

export function resolveHoverSlot(worldPos, currentSlotId, { scaleX, scaleY, pointerType }) {
  const { x, y } = worldPos;
  const { minX, maxX, minY, maxY } = FORMATION_BOUNDS;
  if (!(x >= minX && x <= maxX && y >= minY && y <= maxY)) return null;

  let best;
  let bestDistance = Infinity;
  let currentDistance = Infinity;
  for (const slot of WORLD.HERO_SLOTS) {
    const distance = dist(worldPos, slot);
    if (distance < bestDistance) {
      best = slot;
      bestDistance = distance;
    }
    if (slot.id === currentSlotId) currentDistance = distance;
  }

  const avgScale = Math.max(0.25, ((scaleX || 1) + (scaleY || 1)) / 2);
  const hysteresisCss = pointerType === 'touch' ? 10 : 7;
  const hysteresisWorld = clamp(hysteresisCss / avgScale, 8, 14);
  return currentDistance - bestDistance > hysteresisWorld ? best.id : currentSlotId;
}

export function computeDraggedHeroRenderPos(dragState, targetSlot, canDrop) {
  const { pointerX, pointerY, liftWorldY, originSlotId } = dragState;
  const y = clamp(pointerY - liftWorldY, 28, WORLD.H - 28);
  if (!canDrop || !targetSlot || targetSlot.id === originSlotId) return { x: pointerX, y };
  return {
    x: pointerX + (targetSlot.x - pointerX) * 0.22,
    y: y + (targetSlot.y - y) * 0.22,
  };
}
