import { TALISMAN_CONFIGS } from '../../../data/config.js';
import { WORLD } from '../../../engine/world.js';
import { snapshotActiveTelegraphs } from '../monsters/wave.js';
import { recordTalismanCast } from '../tactical-feedback.js';

export const TALISMAN_STRATEGIES = Object.freeze({
  __proto__: null,
  S01(engine) {
    const activeTelegraphs = snapshotActiveTelegraphs(engine);
    const dur = 3.5 * (engine.hasTaboo('T08') ? 2 : 1);
    for (const m of engine.monsters) {
      if (m.cfg.isBoss) {
        m.slowTimer = Math.max(m.slowTimer, dur);
        m.slowVal = Math.max(m.slowVal, 0.6);
      } else {
        m.stunTimer = Math.max(m.stunTimer, dur);
      }
    }
    engine.interruptTelegraphs('定身符打断蓄力！', 'talisman', activeTelegraphs, {
      sourceId: 'talisman:S01', talismanId: 'S01',
    });
    engine.spawnEffect('seal', WORLD.W / 2, 260, { text: '定', color: '#f0c85a' });
  },
  S02(engine) {
    const activeTelegraphs = snapshotActiveTelegraphs(engine);
    const stunDur = 1.0 * (engine.hasTaboo('T08') ? 2 : 1);
    for (const m of [...engine.monsters]) {
      engine.damageMonster(m, 280, { trueDmg: true });
      if (!m.cfg.isBoss) m.stunTimer = Math.max(m.stunTimer, stunDur);
      engine.spawnEffect('lightning', m.x, 20, { tx: m.x, ty: m.y, color: '#ffe57f' });
    }
    engine.interruptTelegraphs('五雷符打断蓄力！', 'talisman', activeTelegraphs, {
      sourceId: 'talisman:S02', talismanId: 'S02',
    });
    engine.spawnEffect('seal', WORLD.W / 2, 260, { text: '雷', color: '#ffe57f' });
  },
  S03(engine) {
    engine.healWall(engine.wallMaxHp * 0.20);
    for (const h of engine.heroes) {
      if (!h.dead) {
        h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.50);
        engine.addRage(h, 30);
      }
    }
    engine.spawnEffect('seal', WORLD.W / 2, 420, { text: '春', color: '#4de2a8' });
  },
  S04(engine) {
    engine.soulfire += 60;
    engine.talismanBuffTimer = 10;
    engine.spawnEffect('seal', WORLD.W / 2, 300, { text: '聚', color: '#4de2a8' });
  },
});

export function castTalisman() {
  if (this.state !== 'playing' || this.talismanCount <= 0 || this.talismanCd > 0) return false;
  const cfg = TALISMAN_CONFIGS[this.talismanId];
  this.talismanCount -= 1;
  this.talismanCd = cfg.cd;
  this.shake = 8;
  recordTalismanCast(this.tactical);
  this.emitEvent('TALISMAN_CAST', { talismanId: this.talismanId, remaining: this.talismanCount });

  if (typeof this.talismanId === 'string') {
    TALISMAN_STRATEGIES[this.talismanId]?.(this);
  }
  const talentRage = this.metaModifiers.talentBonuses?.talismanRageGain || 0;
  if (talentRage > 0) {
    for (const h of this.heroes) {
      if (!h.dead) this.addRage(h, talentRage);
    }
  }
  this.toast(`祭出【${cfg.name}】！`);
  this.emitHud();
  return true;
}
