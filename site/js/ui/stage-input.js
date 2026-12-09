import { WORLD, dist } from '../engine/world.js';
import {
  clientToWorld, computeDraggedHeroRenderPos, computeDragLiftWorldY,
  getDragStartThreshold, getWorldScale, resolveHoverSlot,
} from './hero-drag-snap.js';

const HERO_PICK_RADIUS = 32;
const TOWER_TAP_RADIUS = 30;

export function createStageInput({
  canvas, ctx, stageWrap, engine, surface,
  onOpenTowerMenu, onOpenMonsterCapsule,
  isEntrustmentMode, onDispatchCommand,
}) {
  let pendingDrag = null;
  let dragState = null;

  // ---------- Canvas 自适应 ----------
  let sizeDirty = true;
  let cachedSize = null;
  const invalidateSize = () => { sizeDirty = true; };
  const hasResizeObserver = typeof ResizeObserver === 'function';
  if (hasResizeObserver) new ResizeObserver(invalidateSize).observe(stageWrap);
  if (typeof MutationObserver === 'function') {
    const observer = new MutationObserver(invalidateSize);
    for (let el = stageWrap; el && el.nodeType === 1; el = el.parentElement) {
      observer.observe(el, { attributes: true, attributeFilter: ['style', 'class'] });
    }
  }
  for (const event of ['transitionrun', 'transitionend', 'animationstart', 'animationend']) {
    stageWrap.addEventListener?.(event, invalidateSize, { passive: true });
  }
  window.visualViewport?.addEventListener?.('resize', invalidateSize);
  window.addEventListener('orientationchange', invalidateSize);
  if (typeof document !== 'undefined') document.addEventListener?.('visibilitychange', invalidateSize);
  function syncCanvasSize() {
    const dpr = window.devicePixelRatio || 1;
    if (hasResizeObserver && !sizeDirty && cachedSize && dpr === cachedSize.dpr
      && cachedSize.width > 0 && cachedSize.height > 0
      && canvas.width === cachedSize.nextW && canvas.height === cachedSize.nextH) {
      ctx.setTransform(dpr * cachedSize.scaleX, 0, 0, dpr * cachedSize.scaleY, 0, 0);
      return;
    }
    const rect = stageWrap.getBoundingClientRect();
    const nextW = Math.max(1, Math.round(rect.width * dpr));
    const nextH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== nextW || canvas.height !== nextH) {
      canvas.width = nextW;
      canvas.height = nextH;
    }
    const { scaleX, scaleY } = getWorldScale(rect);
    cachedSize = { width: rect.width, height: rect.height, dpr, scaleX, scaleY, nextW, nextH };
    sizeDirty = false;
    ctx.setTransform(dpr * scaleX, 0, 0, dpr * scaleY, 0, 0);
  }
  window.addEventListener('resize', () => { invalidateSize(); syncCanvasSize(); });
  syncCanvasSize();

  function getPointerPosition(e) {
    const rect = canvas.getBoundingClientRect();
    const scale = getWorldScale(rect);
    return { ...clientToWorld(e.clientX, e.clientY, rect, scale), ...scale };
  }

  function clearDragState() {
    const activeDrag = dragState;
    const gesture = activeDrag ?? pendingDrag;
    if (!gesture) return false;

    pendingDrag = null;
    dragState = null;
    if (canvas.hasPointerCapture?.(gesture.pointerId)) {
      try { canvas.releasePointerCapture(gesture.pointerId); } catch {}
    }
    if (activeDrag) {
      if (activeDrag.dispatchedActive && engine.state !== 'idle' && engine.state !== 'ended') {
        if (engine.bulletTime || engine.uiBusy) {
          onDispatchCommand({ type: 'SET_DRAG_STATE', payload: { active: false } });
        }
      } else {
        engine.bulletTime = false;
        engine.uiBusy = false;
      }
    }
    return true;
  }

  // ---------- 战场点击与拖拽（子弹时间换位） ----------
  canvas.addEventListener('pointerdown', e => {
    if (!surface.isBattleActive() || !e.isPrimary || e.button !== 0) return;
    if (e.cancelable && e.pointerType === 'touch') e.preventDefault();
    if (surface.hasBattlePanel()) {
      surface.set(null);
      return;
    }
    const pos = getPointerPosition(e);

    if (engine.state === 'playing' && !pendingDrag && !dragState) {
      let hero = null;
      let nearestDistance = Infinity;
      for (const candidate of engine.heroes) {
        if (candidate.dead) continue;
        const distance = dist(pos, candidate);
        if (distance <= HERO_PICK_RADIUS && distance < nearestDistance) {
          hero = candidate;
          nearestDistance = distance;
        }
      }
      if (hero) {
        if (surface.getCurrent() === surface.elements.monsterCapsule) surface.set(null);
        pendingDrag = {
          heroUid: hero.uid, originSlotId: hero.slotId, pointerId: e.pointerId, pointerType: e.pointerType,
          startClientX: e.clientX, startClientY: e.clientY, startWorldX: pos.x, startWorldY: pos.y,
        };
        try { canvas.setPointerCapture(e.pointerId); } catch {}
        return;
      }
    }

    for (const t of engine.towers) {
      if (dist(pos, t) <= TOWER_TAP_RADIUS) {
        onOpenTowerMenu(t.id);
        return;
      }
    }

    if (engine.state !== 'playing') return;
    const monster = engine.pickMonsterAt(pos.x, pos.y, 14);
    if (monster) onOpenMonsterCapsule(monster);
    else if (surface.getCurrent() === surface.elements.monsterCapsule) surface.set(null);
  });

  canvas.addEventListener('pointermove', e => {
    const gesture = dragState ?? pendingDrag;
    if (gesture?.pointerId !== e.pointerId) return;
    if (engine.state !== 'playing') {
      const wasActive = Boolean(dragState);
      clearDragState();
      if (wasActive) surface.syncBattlePause();
      return;
    }
    if (e.cancelable) e.preventDefault();

    const { pointerType, startClientX, startClientY } = gesture;
    const displacement = Math.hypot(e.clientX - startClientX, e.clientY - startClientY);
    const promoting = Boolean(pendingDrag);
    if (promoting) {
      if (displacement < getDragStartThreshold(pointerType)) return;

      const dispatchedActive = Boolean(isEntrustmentMode?.() && onDispatchCommand);
      if (dispatchedActive) {
        if (onDispatchCommand({ type: 'SET_DRAG_STATE', payload: { active: true } }) === false) {
          clearDragState();
          return;
        }
      } else {
        engine.bulletTime = true;
        engine.uiBusy = true;
      }
      dragState = { ...pendingDrag, hoverSlotId: pendingDrag.originSlotId, dispatchedActive };
      pendingDrag = null;
    }

    const pos = getPointerPosition(e);
    dragState.pointerX = pos.x;
    dragState.pointerY = pos.y;
    dragState.liftWorldY = computeDragLiftWorldY(displacement, pos.scaleY, pointerType);
    dragState.hoverSlotId = resolveHoverSlot(pos, dragState.hoverSlotId, { ...pos, pointerType });
    dragState.outsideZone = dragState.hoverSlotId === null;
    const targetSlot = WORLD.HERO_SLOTS.find(slot => slot.id === dragState.hoverSlotId);
    const renderPos = computeDraggedHeroRenderPos(dragState, targetSlot, !(engine.swapCd > 0));
    Object.assign(dragState, renderPos);
    if (promoting) surface.syncBattlePause();
  });

  function finishDrag(e) {
    if ((dragState ?? pendingDrag)?.pointerId !== e.pointerId) return;
    const activeDrag = dragState;
    try {
      if (!activeDrag || e.type !== 'pointerup' || engine.state !== 'playing' || engine.swapCd > 0) return;
      const pos = getPointerPosition(e);
      const { heroUid, originSlotId, hoverSlotId, pointerType, dispatchedActive } = activeDrag;
      const targetSlotId = resolveHoverSlot(pos, hoverSlotId, { ...pos, pointerType });
      if (targetSlotId === null || targetSlotId === originSlotId) return;
      if (dispatchedActive) {
        onDispatchCommand({ type: 'SWAP_HERO', payload: { heroUid, targetSlotId } });
      } else {
        engine.swapHeroToSlot(heroUid, targetSlotId);
      }
    } finally {
      clearDragState();
      if (activeDrag) surface.syncBattlePause();
    }
  }
  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);
  canvas.addEventListener('lostpointercapture', finishDrag);

  return { syncCanvasSize, getDragState: () => dragState, clearDragState };
}
