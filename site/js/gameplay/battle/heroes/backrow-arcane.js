import { WORLD, dist } from '../../../engine/world.js';

// 道门羁绊落雷
export function applyDaomenLightning(engine, hero, monster, atk, synergies) {
  if (hero.cfg.faction !== 'daomen' || !(synergies.daomen >= 2)) return;
  const procChance = synergies.daomen >= 3 ? 0.25 : 0.12;
  if (!(engine.rng.next() < procChance)) return;

  const boltDmg = atk * 0.8 * (1 + engine.getBuffStack('F07') * 0.6);
  const targets = [monster];
  if (synergies.daomen >= 3) {
    targets.push(...engine.monsters.filter(other => other.uid !== monster.uid).slice(0, 2));
  }
  for (const target of targets) {
    engine.damageMonster(target, boltDmg, { sourceHero: hero });
    if (engine.getBuffStack('F07') > 0 && !target.cfg.isBoss) target.stunTimer = Math.max(target.stunTimer, 1.2);
    engine.spawnEffect('lightning', target.x, target.y - 80, { tx: target.x, ty: target.y, color: '#f0c85a' });
  }
}

export const arcaneSkills = {
  // 孟婆
  U03: {
    basicAttack(engine, hero, target, { elColor, applyCommonOnHit }) {
      const bowls = engine.hasSkill(hero, 'U03_T1A') ? 2 : 1;
      const mult = bowls === 2 ? 0.72 : 0.85;
      const targets = [target];
      if (bowls === 2) {
        const second = engine.monsters.find(m => m.uid !== target.uid) || target;
        targets.push(second);
      }
      for (const tg of targets) {
        engine.spawnProjectile(hero, tg, elColor || '#ff7b47', 'soup', () => {
          for (const m of [...engine.monsters]) {
            if (dist(tg, m) <= WORLD.GRID) {
              applyCommonOnHit(m, mult);
              engine.applyBurn(m, hero);
            }
          }
          if (engine.hasSkill(hero, 'U03_T1B')) {
            const splinters = engine.monsters.filter(m => m.uid !== tg.uid && dist(tg, m) <= 115).slice(0, 3);
            for (const sp of splinters) {
              engine.spawnProjectile(tg, sp, '#ff9a47', 'foxfire', () => {
                applyCommonOnHit(sp, 0.45, true);
                engine.applyBurn(sp, hero);
              }, { element: hero.elementBullet, sub: true });
            }
          }
          engine.spawnEffect('ring', tg.x, tg.y, { color: elColor || '#ff7b47', maxR: WORLD.GRID * 0.85 });
        });
      }
    },

    castUlt(engine, hero, atk, uMult) {
      const hasT3 = hero.evo === 'B' || engine.hasSkill(hero, 'U03_T3');
      const hasT2 = engine.hasSkill(hero, 'U03_T2');
      const center = engine.monsters[0] ? [...engine.monsters].sort((a, b) => b.y - a.y)[0] : { x: WORLD.W / 2, y: 260 };
      engine.zones.push({
        x: center.x, y: center.y, radius: hasT3 ? 124 : 92, life: hasT3 ? 7 : 5, maxLife: hasT3 ? 7 : 5, kind: 'soup',
        dps: atk * 0.7 * uMult, slow: hasT3 ? 0.70 : hasT2 ? 0.62 : 0.48,
        tickTimer: 0.1, sourceHero: hero, applyBurn: true, freeze: hasT3,
      });
      engine.spawnEffect('seal', center.x, center.y, { text: '忘川', color: hasT3 ? '#5ecbff' : '#e86a3a' });
      engine.spawnEffect('ring', center.x, center.y, { color: hasT3 ? '#5ecbff' : '#ff7b47', maxR: hasT3 ? 124 : 96 });
    },
  },

  // 纸扎法师
  U05: {
    basicAttack(engine, hero, target, { atk, elColor, applyCommonOnHit }) {
      const count = engine.hasSkill(hero, 'U05_T1A') ? 2 : 1;
      const mult = count === 2 ? 0.72 : 1.0;
      for (let i = 0; i < count; i++) {
        const tg = i === 0 ? target : (engine.monsters.find(m => m.uid !== target.uid) || target);
        engine.spawnProjectile(hero, tg, elColor || '#78e0b8', 'crane', () => {
          applyCommonOnHit(tg, mult);
          if (engine.hasSkill(hero, 'U05_T1A')) {
            const behind = engine.monsters.find(m => m.uid !== tg.uid && Math.abs(m.x - tg.x) < 42 && m.y < tg.y);
            if (behind) applyCommonOnHit(behind, mult * 0.8, true);
          }
          if (engine.hasSkill(hero, 'U05_T1B')) {
            for (const other of [...engine.monsters]) {
              if (other.uid !== tg.uid && dist(tg, other) <= 54) {
                applyCommonOnHit(other, 0.55, true);
              }
            }
            engine.spawnEffect('ring', tg.x, tg.y, { color: '#78e0b8', maxR: 50, maxLife: 0.35 });
          }
        });
      }
      const dollEvery = engine.hasSkill(hero, 'U05_T2') ? 3 : 4;
      if (hero.atkCount % dollEvery === 0) {
        engine.dolls.push({
          x: hero.x, y: hero.y - 20, dmg: atk * 0.85, radius: 56, sourceHero: hero, leaveFire: false,
        });
      }
    },

    castUlt(engine, hero, atk, uMult) {
      const hasT3 = hero.evo === 'A' || engine.hasSkill(hero, 'U05_T3');
      const count = hasT3 ? 6 : 3;
      engine.spawnEffect('ult_paper_burst', hero.x, hero.y - 24, { maxLife: 0.9, scale: hasT3 ? 1.0 : 0.8 });
      for (let i = 0; i < count; i++) {
        engine.dolls.push({
          x: hero.x + (i - (count - 1) / 2) * 24, y: hero.y - 24,
          dmg: atk * 1.6 * uMult, radius: hasT3 ? 104 : 74, sourceHero: hero, leaveFire: hasT3,
        });
      }
    },
  },

  // 钟馗
  U07: {
    basicAttack(engine, hero, target, { elColor, applyCommonOnHit }) {
      const extraSlash = engine.hasSkill(hero, 'U07_T1B') && engine.rng.next() < 0.5 ? 1 : 0;
      const shots = 1 + extraSlash + (engine.getBuffStack('B05') > 0 && engine.rng.next() < 0.3 * engine.getBuffStack('B05') ? 1 : 0);
      const widePierce = engine.hasSkill(hero, 'U07_T1A');
      for (let s = 0; s < shots; s++) {
        engine.spawnProjectile(hero, target, elColor || '#ffd166', 'sword', () => {
          target.defShred = Math.min(0.45, target.defShred + (widePierce ? 0.30 : 0.15));
          target.defShredTimer = 4;
          applyCommonOnHit(target, s === 0 ? 1.05 : 0.72);
          if (widePierce) {
            const behind = engine.monsters.filter(m => m.uid !== target.uid && Math.abs(m.x - target.x) < 54 && m.y < target.y).slice(0, 2);
            for (const bm of behind) {
              bm.defShred = Math.min(0.45, bm.defShred + 0.30);
              bm.defShredTimer = 4;
              applyCommonOnHit(bm, 0.85, true);
            }
          }
        });
      }
    },

    castUlt(engine, hero, atk, uMult) {
      const hasT3 = hero.evo === 'A' || engine.hasSkill(hero, 'U07_T3');
      const bolts = engine.hasSkill(hero, 'U07_T3') ? 10 : hasT3 ? 8 : 5;
      const primary = [...engine.monsters].sort((a, b) => b.hp - a.hp)[0];
      engine.spawnEffect('ult_bagua_array', hero.x, hero.y - 10, { maxLife: 1.25, scale: hasT3 ? 0.95 : 0.82 });
      if (primary) {
        // 错峰劈落多道天雷，增强节奏感与层次感
        for (let i = 0; i < bolts; i++) {
          engine.delayedActions.push({
            delay: i * 0.065,
            fn: () => {
              if (engine.monsters.length === 0) return;
              const target = primary.hp > 0 ? primary : engine.rng.pick(engine.monsters);
              if (!target) return;
              const bossMult = (target.cfg.isBoss || target.cfg.isElite) ? (engine.hasSkill(hero, 'U07_T3') ? 1.4 : 1.35) : 1.0;
              engine.damageMonster(target, atk * 1.2 * uMult * bossMult, { sourceHero: hero, canCrit: true });
              if (hasT3 && engine.rng.next() < 0.3 && !target.cfg.isBoss) {
                target.stunTimer = Math.max(target.stunTimer, 1.5 * (engine.hasTaboo('T08') ? 2 : 1));
              }
              engine.spawnEffect('lightning', target.x + (engine.rng.next() - 0.5) * 44, 20, { tx: target.x, ty: target.y, color: '#f5b942' });
              engine.shake = Math.max(engine.shake, 4.5);
              engine.emitAudio('thunder');
            },
          });
        }
      }
    },
  },

  // 火狐仙
  U09: {
    basicAttack(engine, hero, target, { atk, elColor, applyCommonOnHit }) {
      const count = (hero.evo === 'A' || engine.hasSkill(hero, 'U09_T1A')) ? 2 : 1;
      const mult = count === 2 ? 0.72 : 0.95;
      for (let i = 0; i < count; i++) {
        engine.spawnProjectile(hero, target, elColor || '#ff5d8f', 'foxfire', () => {
          const wasBurning = target.burnStacks > 0;
          applyCommonOnHit(target, mult);
          engine.applyBurn(target, hero);
          if (engine.hasSkill(hero, 'U09_T1B')) {
            const splits = engine.monsters.filter(m => m.uid !== target.uid && dist(target, m) <= 130).slice(0, 3);
            for (const sp of splits) {
              engine.spawnProjectile(target, sp, elColor || '#ff83a8', 'foxfire', () => {
                applyCommonOnHit(sp, 0.45, true);
                engine.applyBurn(sp, hero);
              }, { element: hero.elementBullet, sub: true });
            }
          }
          if (engine.hasSkill(hero, 'U09_T2') && wasBurning) {
            for (const other of [...engine.monsters]) {
              if (dist(target, other) <= 60) engine.damageMonster(other, atk * 0.85, { sourceHero: hero });
            }
            engine.spawnEffect('ring', target.x, target.y, { color: '#ff5d8f', maxR: 56, maxLife: 0.36 });
          }
        });
      }
    },

    castUlt(engine, hero, atk, uMult) {
      const hasT3 = engine.hasSkill(hero, 'U09_T3');
      const orbs = hasT3 ? 16 : hero.evo === 'A' ? 14 : 9;
      engine.spawnEffect('ult_ninetails', hero.x, hero.y - 8, { maxLife: 1.05, scale: hasT3 ? 0.86 : 0.72 });
      // 九尾狐火错峰连珠轰炸
      for (let i = 0; i < orbs; i++) {
        engine.delayedActions.push({
          delay: i * 0.055,
          fn: () => {
            if (engine.monsters.length === 0) return;
            const burning = engine.monsters.filter(m => m.burnStacks > 0);
            const pool = burning.length > 0 ? burning : engine.monsters;
            const m = engine.rng.pick(pool);
            if (!m) return;
            engine.damageMonster(m, atk * 1.1 * uMult, { sourceHero: hero, canCrit: true });
            engine.applyBurn(m, hero);
            if ((hero.evo === 'B' || hasT3) && m.burnStacks >= 3) {
              const blast = m.cfg.isBoss ? Math.min(atk * 4.5, m.maxHp * 0.12) : m.maxHp * 0.12;
              const blastRad = 1.5 * WORLD.GRID;
              for (const other of [...engine.monsters]) {
                if (dist(m, other) <= blastRad) {
                  engine.damageMonster(other, blast, { sourceHero: hero, trueDmg: true });
                }
              }
            }
            engine.spawnEffect('ring', m.x, m.y, { color: '#ff5d8f', maxR: 36 });
          },
        });
      }
    },
  },
};
