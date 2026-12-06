import { WORLD } from '../engine/world.js';

export function createStageInput({
  canvas, ctx, stageWrap, engine, surface,
  onOpenTowerMenu, onOpenMonsterCapsule,
}) {
  let dragState = null; // { heroUid, pointerId, x, y }

  // ---------- Canvas 自适应 ----------
  function resizeCanvas() {
    const rect = stageWrap.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    const scaleX = rect.width / WORLD.W;
    const scaleY = rect.height / WORLD.H;
    ctx.setTransform(dpr * scaleX, 0, 0, dpr * scaleY, 0, 0);
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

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
    if (surface.hasBattlePanel()) {
      surface.set(null);
      return;
    }
    const pos = toWorldPos(e.clientX, e.clientY);

    if (engine.state === 'playing') {
      for (const h of engine.heroes) {
        if (!h.dead && Math.hypot(pos.x - h.x, pos.y - h.y) <= 28) {
          if (surface.getCurrent() === surface.elements.monsterCapsule) surface.set(null);
          dragState = { heroUid: h.uid, pointerId: e.pointerId, x: pos.x, y: pos.y };
          engine.bulletTime = true;
          engine.uiBusy = true;
          canvas.setPointerCapture(e.pointerId);
          return;
        }
      }
    }

    for (const t of engine.towers) {
      if (Math.hypot(pos.x - t.x, pos.y - t.y) <= 26) {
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
    const pos = toWorldPos(e.clientX, e.clientY);
    dragState.x = pos.x;
    dragState.y = pos.y;
  });

  function finishDrag(e) {
    if (dragState?.pointerId !== e.pointerId) return;
    const pos = toWorldPos(e.clientX, e.clientY);
    let nearestSlot = null;
    let minD = 44;
    for (const s of WORLD.HERO_SLOTS) {
      const d = Math.hypot(pos.x - s.x, pos.y - s.y);
      if (d < minD) {
        minD = d;
        nearestSlot = s;
      }
    }
    if (nearestSlot && e.type === 'pointerup' && engine.state === 'playing') {
      engine.swapHeroToSlot(dragState.heroUid, nearestSlot.id);
    }
    dragState = null;
    engine.bulletTime = false;
    surface.syncBattlePause();
  }
  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);
  canvas.addEventListener('lostpointercapture', finishDrag);

  return {
    getDragState: () => dragState,
    clearDragState: () => { dragState = null; },
  };
}
