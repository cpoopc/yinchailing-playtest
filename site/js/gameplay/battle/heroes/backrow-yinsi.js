import { WORLD, dist } from '../../../engine/world.js';

// 阴司羁绊 / 黑无常 A 分支或 T3 挂勾魂
export function applyYinsiSoulMark(engine, hero, monster, synergies) {
  const hasYinsiSynergy = hero.cfg.faction === 'yinsi' && synergies.yinsi >= 2;
  if (hasYinsiSynergy || (hero.hasteBuffTimer > 0 &&
    engine.heroes.some(ally => ally.id === 'U08' && (ally.evo === 'A' || engine.hasSkill(ally, 'U08_T3'))))) {
    engine.addSoulMark(monster, 1, hero);
  }
}

// 黑白双煞被动联动
function triggerPartnerAttack(engine, partnerId) {
  const partner = engine.heroes.find(hero => !hero.dead && hero.id === partnerId);
  if (partner && engine.monsters[0]) {
    engine.performBasicAttack(partner, engine.monsters[0]);
  }
}

export function castJudgeUlt(engine, hero, dmg) {
  if (engine.monsters.length === 0) return;
  const target = [...engine.monsters].sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
  const execThresh = target.cfg.isBoss ? 0.12 : 0.25;
  engine.spawnEffect('ult_judge_brush', target.x, target.y, { maxLife: 1.0, scale: 0.78 });
  engine.shake = 7;
  engine.hitStopTimer = Math.max(engine.hitStopTimer, 0.045);
  engine.emitAudio('heavyImpact');

  const preHp = target.hp;
  let killed = false;
  if (target.hp / target.maxHp <= execThresh) {
    engine.damageMonster(target, target.hp + 10, { sourceHero: hero, trueDmg: true });
    killed = true;
  } else {
    const dealt = engine.damageMonster(target, dmg, { sourceHero: hero, canCrit: true });
    if (target.hp <= 0) {
      killed = true;
      const overflow = Math.max(0, dealt - preHp);
      if (overflow > 0) {
        for (const other of [...engine.monsters]) {
          if (dist(target, other) <= 2 * WORLD.GRID) {
            engine.damageMonster(other, overflow, { sourceHero: hero });
          }
        }
      }
    }
  }
  if (killed) {
    const maxChain = engine.hasSkill(hero, 'U06_T3') ? 4 : hero.evo === 'A' ? 3 : 0;
    if (maxChain > 0 && hero.chainKillsThisWave < maxChain && engine.monsters.length > 0) {
      hero.chainKillsThisWave += 1;
      engine.castJudgeUlt(hero, dmg * 0.9);
    } else {
      engine.addRage(hero, 50);
    }
  }
}

export const yinsiSkills = {
  // 白无常
  U04: {
    basicAttack(engine, hero, target, { elColor, applyCommonOnHit }) {
      const hasBounce = hero.evo === 'A' || engine.hasSkill(hero, 'U04_T1A');
      const bounces = hasBounce ? 5 : 2;
      const roots = [target];
      if (engine.hasSkill(hero, 'U04_T1B')) {
        const alt = engine.monsters
          .filter(m => m.uid !== target.uid)
          .sort((a, b) => dist(hero, a) - dist(hero, b))[0];
        if (alt) roots.push(alt);
      }
      for (const root of roots) {
        const hitSet = new Set([root.uid]);
        let cur = root;
        let mult = roots.length > 1 ? 0.72 : 0.8;
        applyCommonOnHit(cur, mult);
        engine.spawnEffect('lightning', hero.x, hero.y, { tx: cur.x, ty: cur.y, color: elColor || '#d9e6f5' });
        for (let i = 0; i < bounces; i++) {
          const next = engine.monsters.find(m => !hitSet.has(m.uid) && dist(cur, m) <= 130);
          if (!next) break;
          hitSet.add(next.uid);
          if (!hasBounce) mult *= 0.85;
          applyCommonOnHit(next, mult);
          engine.spawnEffect('lightning', cur.x, cur.y, { tx: next.x, ty: next.y, color: elColor || '#d9e6f5' });
          cur = next;
        }
      }
    },

    castUlt(engine, hero, atk, uMult) {
      triggerPartnerAttack(engine, 'U08');
      const target = engine.monsters[0] ? [...engine.monsters].sort((a, b) => b.y - a.y)[0] : null;
      if (target) {
        const hasT3 = engine.hasSkill(hero, 'U04_T3');
        const grantsRage = hero.evo === 'B' || engine.hasSkill(hero, 'U04_T2');
        const width = hasT3 ? 92 : 58;
        const marks = hasT3 ? 3 : 2;
        const hits = hasT3 ? 2 : 1;
        let rageGranted = false;
        for (let k = 0; k < hits; k++) {
          engine.delayedActions.push({
            delay: k * 0.16,
            fn: () => {
              let hitAny = false;
              for (const m of [...engine.monsters]) {
                if (Math.abs(m.x - target.x) <= width) {
                  hitAny = true;
                  engine.damageMonster(m, atk * (hasT3 ? 1.8 : 2.4) * uMult, { sourceHero: hero, canCrit: true });
                  engine.addSoulMark(m, marks, hero);
                }
              }
              if (hitAny && grantsRage && !rageGranted) {
                rageGranted = true;
                for (const ally of engine.heroes) if (!ally.dead) engine.addRage(ally, 12);
              }
              engine.spawnEffect('ult_ribbon', target.x + (k === 1 ? 14 : 0), hero.y - 10, { maxLife: 0.85, scale: hasT3 ? 1.2 : 1.05 });
            },
          });
        }
        engine.shake = Math.max(engine.shake, 4);
      }
    },
  },

  // 判官
  U06: {
    getBasicHitMultiplier(monster) {
      return 1 + monster.judgeMarks * 0.10;
    },

    basicAttack(engine, hero, target, { atk, elColor, applyCommonOnHit }) {
      const baseShots = engine.hasSkill(hero, 'U06_T1A') ? 2 : 1;
      const shots = baseShots + (engine.getBuffStack('B05') > 0 && engine.rng.next() < 0.3 * engine.getBuffStack('B05') ? 1 : 0);
      const pierceCount = (hero.evo === 'B' || engine.hasSkill(hero, 'U06_T1B')) ? 2 : 0;
      for (let s = 0; s < shots; s++) {
        const sMult = baseShots === 2 ? 0.72 : (s === 0 ? 1.1 : 0.66);
        engine.spawnProjectile(hero, target, elColor || '#ff4545', 'brush', () => {
          const addMarks = pierceCount > 0 ? 2 : 1;
          const detonateJudgeMarks = m => {
            if (engine.hasSkill(hero, 'U06_T2') && m.judgeMarks >= 3) {
              m.judgeMarks = 0;
              for (const other of [...engine.monsters]) {
                if (dist(m, other) <= 68) engine.damageMonster(other, atk * 1.5, { sourceHero: hero });
              }
              engine.spawnEffect('ring', m.x, m.y, { color: '#ff3b3b', maxR: 64, maxLife: 0.38 });
            }
          };
          target.judgeMarks = Math.min(5, target.judgeMarks + addMarks);
          applyCommonOnHit(target, sMult);
          detonateJudgeMarks(target);
          if (pierceCount > 0) {
            const pierced = engine.monsters.filter(m => m.uid !== target.uid && Math.abs(m.x - target.x) < 46 && m.y < target.y).slice(0, pierceCount);
            for (const pm of pierced) {
              pm.judgeMarks = Math.min(5, pm.judgeMarks + addMarks);
              applyCommonOnHit(pm, sMult * 0.85, true);
              detonateJudgeMarks(pm);
            }
          }
        });
      }
    },

    castUlt(engine, hero, atk, uMult) {
      engine.castJudgeUlt(hero, atk * 4.2 * uMult);
    },
  },

  // 黑无常
  U08: {
    basicAttack(engine, hero, target, { elColor, applyCommonOnHit }) {
      const targets = [target];
      if (engine.hasSkill(hero, 'U08_T1A')) {
        const second = engine.monsters.find(m => m.uid !== target.uid);
        if (second) targets.push(second);
      }
      const hasBreak = engine.hasSkill(hero, 'U08_T1B');
      for (const tg of targets) {
        engine.spawnProjectile(hero, tg, elColor || '#70b5ff', 'chain', () => {
          tg.vulnTimer = hasBreak ? 6 : 4;
          tg.vulnBonus = Math.max(tg.vulnBonus || 0.12, hasBreak ? 0.24 : 0.12);
          if (hasBreak) {
            tg.slowTimer = Math.max(tg.slowTimer, 2.5);
            tg.slowVal = Math.max(tg.slowVal, 0.25);
          }
          applyCommonOnHit(tg, 0.9);
        });
      }
    },

    castUlt(engine, hero) {
      triggerPartnerAttack(engine, 'U04');
      const fullMap = hero.evo === 'A' || engine.hasSkill(hero, 'U08_T3');
      for (const ally of engine.heroes) {
        if (!ally.dead && (fullMap || dist(hero, ally) <= 2.6 * WORLD.GRID)) {
          ally.hasteBuffTimer = 6;
          engine.addRage(ally, 15);
        }
      }
      engine.spawnEffect('ult_ghost_gate', hero.x, hero.y - 20, { maxLife: 1.0, scale: fullMap ? 0.95 : 0.85 });
      engine.spawnEffect('ring', hero.x, hero.y, { color: '#70b5ff', maxR: 150 });
    },
  },
};
