import { WORLD, dist } from '../../../engine/world.js';

export const frontlineSkills = {
  // 傩面武士
  U01: {
    onShieldTick(hero, dt) {
      if (hero.evo === 'B') {
        hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * 0.04 * dt);
      }
    },

    basicAttack(engine, hero, target, { elColor, applyCommonOnHit }) {
      const hasWide = engine.hasSkill(hero, 'U01_T1A');
      applyCommonOnHit(target, 1.0);
      // 斧斩首命中着力点：轻顿挫 + 明显后仰
      target.animRecoilY = Math.min(target.animRecoilY || 0, -9);
      engine.hitStopTimer = Math.max(engine.hitStopTimer, 0.022);
      engine.spawnEffect('front_axe_cleave', hero.x, hero.y - 16, {
        color: elColor || '#69f5c2',
        radius: hasWide ? 74 : 50,
        angle: hero.animAttackAngle,
        wide: hasWide,
        maxLife: 0.34,
      });
      if (hasWide) {
        const extra = engine.monsters.filter(m => m.uid !== target.uid && dist(target, m) <= 72).slice(0, 2);
        for (const m of extra) applyCommonOnHit(m, 0.75, true);
      }
    },

    castUlt(engine, hero, atk, uMult) {
      const hasT3 = hero.evo === 'B' || engine.hasSkill(hero, 'U01_T3');
      const shieldPct = hasT3 ? 0.55 : 0.3;
      hero.shield = hero.maxHp * shieldPct;
      hero.shieldTimer = 6;
      // 嘲讽命中：在附近被拉怪头顶亮一次傩印，区别于护盾圈
      for (const m of engine.monsters) {
        if (dist(hero, m) <= 1.8 * WORLD.GRID) {
          engine.spawnEffect('taunt_mark', m.x, m.y - m.cfg.radius - 12, { text: '傩', color: '#69f5c2', maxLife: 0.85 });
        }
      }
      if (engine.hasSkill(hero, 'U01_T2')) {
        for (const m of [...engine.monsters]) {
          if (dist(hero, m) <= 110) {
            if (!m.cfg.isBoss) m.stunTimer = Math.max(m.stunTimer, 1.5);
            engine.damageMonster(m, atk * 1.4 * uMult, { sourceHero: hero });
          }
        }
        // T2 护盾爆裂改用单次金色冲击环，彻底与绿圈区分
        engine.spawnEffect('ring', hero.x, hero.y, { color: '#ffe066', maxR: 118, maxLife: 0.5 });
      }
      engine.spawnEffect('ult_mask', hero.x, hero.y, { maxLife: 1.15, scale: 0.92 });
      engine.spawnEffect('front_axe_cleave', hero.x, hero.y - 18, { color: '#69f5c2', radius: 92, wide: true, maxLife: 0.5 });
      engine.shake = Math.max(engine.shake, 4.5);
      // U01_T3 请神金身：护盾期间每 1s 贴地低亮节拍震荡并回血 4%
      if (hasT3) {
        for (let k = 1; k <= 5; k++) {
          engine.delayedActions.push({
            delay: k * 1.0,
            fn: () => {
              if (hero.dead || hero.shieldTimer <= 0) return;
              hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * 0.04);
              for (const m of [...engine.monsters]) {
                if (dist(hero, m) <= 96) engine.damageMonster(m, atk * 0.9, { sourceHero: hero });
              }
              engine.spawnEffect('ground_pulse', hero.x, hero.y + 14, { color: 'rgba(110, 245, 198, 0.55)', maxR: 96, maxLife: 0.55 });
            },
          });
        }
      }
    },
  },

  // 石敢当
  U02: {
    basicAttack(engine, hero, target, { elColor, applyCommonOnHit }) {
      const hasHeavy = engine.hasSkill(hero, 'U02_T1A');
      const rad = hasHeavy ? 76 : 48;
      const kb = hasHeavy ? 26 : 14;
      const hits = engine.monsters.filter(m => dist(target, m) <= rad).slice(0, hasHeavy ? 4 : 2);
      for (const m of hits) {
        applyCommonOnHit(m, 0.9);
        if (!m.cfg.isBoss) {
          const oldY = m.y;
          m.y = Math.max(30, m.y - kb);
          m.animRecoilY = -8;
          engine.spawnEffect('kb_dust', m.x, oldY + m.cfg.radius * 0.6, { toY: m.y + m.cfg.radius * 0.6, maxLife: 0.38 });
        }
      }
      engine.spawnEffect('front_quake_slam', hero.x, hero.y - 10, {
        color: elColor || '#f2c96b',
        radius: hasHeavy ? 84 : 58,
        heavy: hasHeavy,
        maxLife: 0.42,
      });
      if (hasHeavy) engine.shake = Math.max(engine.shake, 2.4);
    },

    castUlt(engine, hero, atk, uMult) {
      const hasT3 = hero.evo === 'A' || engine.hasSkill(hero, 'U02_T3');
      const kb = (hasT3 ? 2.4 : 1.2) * WORLD.GRID;
      const dmg = atk * (hasT3 ? 3.4 : 2.2) * uMult;
      for (const m of [...engine.monsters]) {
        if (dist(hero, m) <= 135) {
          engine.damageMonster(m, dmg, { sourceHero: hero });
          if (!m.cfg.isBoss) {
            const oldY = m.y;
            m.y = Math.max(30, m.y - kb);
            engine.spawnEffect('kb_dust', m.x, oldY + m.cfg.radius * 0.6, { toY: m.y + m.cfg.radius * 0.6, maxLife: 0.45 });
          }
        }
      }
      const allTeam = engine.hasSkill(hero, 'U02_T2');
      for (const ally of engine.heroes) {
        if (!ally.dead && (allTeam || ally.row === hero.row)) {
          ally.shield = Math.max(ally.shield, hero.maxHp * (allTeam ? 0.25 : 0.2));
          ally.shieldTimer = 5;
        }
      }
      if (hero.evo === 'B' || allTeam) engine.healWall(engine.wallMaxHp * 0.03);
      engine.spawnEffect('ult_stele', hero.x, hero.y - 36, { maxLife: 1.25, scale: 0.96 });
      engine.spawnEffect('front_quake_slam', hero.x, hero.y - 26, { color: '#f5c962', radius: 112, heavy: true, maxLife: 0.68 });
      if (hasT3) {
        // 第二碑独立预落黑影 + 0.32s 后错峰砸落与独立碎石爆点
        const stele2Y = hero.y - 118;
        engine.spawnEffect('stele_shadow', hero.x, stele2Y, { maxLife: 0.34 });
        engine.delayedActions.push({
          delay: 0.32,
          fn: () => {
            engine.spawnEffect('ult_stele', hero.x, stele2Y, { maxLife: 1.2, scale: 1.0 });
            engine.spawnEffect('front_quake_slam', hero.x, stele2Y + 6, { color: '#ffd978', radius: 118, heavy: true, maxLife: 0.7 });
            engine.shake = Math.max(engine.shake, 7.5);
            engine.emitAudio('heavyImpact');
          },
        });
      }
      engine.shake = Math.max(engine.shake, 6.5);
      engine.hitStopTimer = Math.max(engine.hitStopTimer, 0.035);
      engine.emitAudio('heavyImpact');
    },
  },
};
