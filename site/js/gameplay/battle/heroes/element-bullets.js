import { dist } from '../../../engine/world.js';

export function applyElementBullet(engine, hero, m, atk) {
  const el = hero?.elementBullet;
  if (!el || !m || m.hp <= 0) return;
  if (el === 'fire') {
    engine.emitAudio('elementProc', 'fire');
    engine.applyBurn(m, hero);
    for (const other of [...engine.monsters]) {
      if (other.uid !== m.uid && dist(m, other) <= 44) {
        engine.damageMonster(other, atk * 0.28, { sourceHero: hero });
        engine.applyBurn(other, hero);
      }
    }
    engine.spawnEffect('ring', m.x, m.y, { color: '#ff6b3d', maxR: 38, maxLife: 0.32 });
  } else if (el === 'thunder') {
    if (engine.rng.next() < 0.35) {
      engine.emitAudio('elementProc', 'thunder');
      const jumps = engine.monsters.filter(x => x.uid !== m.uid && dist(m, x) <= 125).slice(0, 2);
      let prev = m;
      for (const tm of jumps) {
        engine.damageMonster(tm, atk * 0.45, { sourceHero: hero });
        if (!tm.cfg.isBoss) tm.stunTimer = Math.max(tm.stunTimer, 0.95);
        engine.spawnEffect('lightning', prev.x, prev.y, { tx: tm.x, ty: tm.y, color: '#f5d26b', maxLife: 0.28 });
        prev = tm;
      }
    }
  } else if (el === 'frost') {
    engine.emitAudio('elementProc', 'frost');
    m.slowTimer = Math.max(m.slowTimer, 3.5);
    m.slowVal = Math.max(m.slowVal, 0.50);
    m.frostStacks = (m.frostStacks || 0) + 1;
    if (m.frostStacks >= 3) {
      m.frostStacks = 0;
      if (!m.cfg.isBoss) {
        m.freezeTimer = Math.max(m.freezeTimer, 2.0 * (engine.hasTaboo('T08') ? 2 : 1));
      } else {
        m.slowVal = Math.max(m.slowVal, 0.65);
      }
      engine.spawnEffect('ring', m.x, m.y, { color: '#6be4ff', maxR: 34, maxLife: 0.45 });
    }
  } else if (el === 'soul') {
    engine.emitAudio('elementProc', 'soul');
    engine.addSoulMark(m, 1, hero, { splash: true });
  }
}
