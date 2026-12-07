import { WORLD } from '../engine/world.js';

export function createStageInput({
  canvas, ctx, stageWrap, engine, surface,
  onOpenTowerMenu, onOpenMonsterCapsule,
  isEntrustmentMode, onDispatchCommand,
}) {
  let dragState = null; // { heroUid, pointerId, x, y, hoverSlotId }

  const HERO_PICK_RADIUS = 32;
  const TOWER_TAP_RADIUS = 30;
  const SLOT_MAGNET_RADIUS = 52;

  function findNearestSlot(x, y, maxDist = SLOT_MAGNET_RADIUS) {
    let nearestSlot = null;
    let minD = maxDist;
    for (const s of WORLD.HERO_SLOTS) {
      const d = Math.hypot(x - s.x, y - s.y);
      if (d < minD) {
        minD = d;
        nearestSlot = s;
      }
    }
    return nearestSlot;
  }

  // ---------- Canvas 自适应 ----------
  function syncCanvasSize() {
    const rect = stageWrap.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const nextW = Math.max(1, Math.round(rect.width * dpr));
    const nextH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== nextW || canvas.height !== nextH) {
      canvas.width = nextW;
      canvas.height = nextH;
    }
    const scaleX = rect.width / WORLD.W;
    const scaleY = rect.height / WORLD.H;
    ctx.setTransform(dpr * scaleX, 0, 0, dpr * scaleY, 0, 0);
  }
  window.addEventListener('resize', syncCanvasSize);
  syncCanvasSize();

  function toWorldPos(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / (rect.width / WORLD.W),
      y: (clientY - rect.top) / (rect.height / WORLD.H),
    };
  }

  // ---------- 战场点击与拖拽（子弹时间换位） ----------
  canvas.addEventListener('pointerdown', e => {
    if (!surface.isBattleActive() || !e.isPrimary || e.button !== 0 || dragState) return;
    if (e.pointerType === 'touch' && e.cancelable) e.preventDefault();
    if (surface.hasBattlePanel()) {
      surface.set(null);
      return;
    }
    const pos = toWorldPos(e.clientX, e.clientY);

    if (engine.state === 'playing') {
      for (const h of engine.heroes) {
        if (!h.dead && Math.hypot(pos.x - h.x, pos.y - h.y) <= HERO_PICK_RADIUS) {
          if (surface.getCurrent() === surface.elements.monsterCapsule) surface.set(null);
          const hoverSlot = findNearestSlot(pos.x, pos.y);
          dragState = {
            heroUid: h.uid,
            pointerId: e.pointerId,
            x: pos.x,
            y: pos.y,
            hoverSlotId: hoverSlot?.id ?? null,
          };
          if (isEntrustmentMode?.() && onDispatchCommand) {
            onDispatchCommand({ type: 'SET_DRAG_STATE', payload: { active: true } });
          } else {
            engine.bulletTime = true;
            engine.uiBusy = true;
          }
          try { canvas.setPointerCapture(e.pointerId); } catch {}
          return;
        }
      }
    }

    for (const t of engine.towers) {
      if (Math.hypot(pos.x - t.x, pos.y - t.y) <= TOWER_TAP_RADIUS) {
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
    if (dragState?.pointerId !== e.pointerId) return;
    if (e.cancelable) e.preventDefault();
    const pos = toWorldPos(e.clientX, e.clientY);
    dragState.x = pos.x;
    dragState.y = pos.y;
    dragState.hoverSlotId = findNearestSlot(pos.x, pos.y)?.id ?? null;
  });

  function finishDrag(e) {
    if (dragState?.pointerId !== e.pointerId) return;
    const pos = toWorldPos(e.clientX, e.clientY);
    const nearestSlot = findNearestSlot(pos.x, pos.y);
    const useDispatch = Boolean(isEntrustmentMode?.() && onDispatchCommand);
    if (nearestSlot && e.type === 'pointerup' && engine.state === 'playing') {
      if (useDispatch) {
        onDispatchCommand({ type: 'SWAP_HERO', payload: { heroUid: dragState.heroUid, targetSlotId: nearestSlot.id } });
      } else {
        engine.swapHeroToSlot(dragState.heroUid, nearestSlot.id);
      }
    }
    if (canvas.hasPointerCapture?.(e.pointerId)) {
      try { canvas.releasePointerCapture(e.pointerId); } catch {}
    }
    dragState = null;
    if (useDispatch) {
      onDispatchCommand({ type: 'SET_DRAG_STATE', payload: { active: false } });
    } else {
      engine.bulletTime = false;
    }
    surface.syncBattlePause();
  }
  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);
  canvas.addEventListener('lostpointercapture', finishDrag);

  return {
    syncCanvasSize,
    getDragState: () => dragState,
    clearDragState: () => {
      const hadDrag = Boolean(dragState);
      if (dragState && canvas.hasPointerCapture?.(dragState.pointerId)) {
        try { canvas.releasePointerCapture(dragState.pointerId); } catch {}
      }
      dragState = null;
      if (hadDrag && isEntrustmentMode?.() && onDispatchCommand
        && engine.state !== 'idle' && engine.state !== 'ended'
        && (engine.bulletTime || engine.uiBusy)) {
        onDispatchCommand({ type: 'SET_DRAG_STATE', payload: { active: false } });
      } else {
        engine.bulletTime = false;
      }
    },
  };
}
