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
      // 贴身斩煞：命中被自己阻挡的敌人时伤害 +40%
      const isBlockedHit = target.blockedBy === hero.uid;
      applyCommonOnHit(target, isBlockedHit ? 1.4 : 1.0);
      if (isBlockedHit && (!Number.isFinite(hero.lastExecuteFxAt) || engine.time >= hero.lastExecuteFxAt)) {
        hero.lastExecuteFxAt = engine.time + 0.65;
        engine.spawnEffect('text', target.x, target.y - 24, { text: '斩煞!', color: '#ffe082', maxLife: 0.55 });
      }
      // 斧斩首命中着力点：轻顿挫 + 明显后仰
      target.animRecoilY = Math.min(target.animRecoilY || 0, -9);
      engine.hitStopTimer = Math.max(engine.hitStopTimer, 0.022);
      // 斧芒落点沿挥砍方向前推至英雄与目标中点偏前，覆盖更长前排横扫距离
      const fxX = hero.x + (target.x - hero.x) * 0.55;
      const fxY = hero.y + (target.y - hero.y) * 0.55 - 8;
      engine.spawnEffect('front_axe_cleave', fxX, fxY, {
        color: elColor || '#69f5c2',
        radius: hasWide ? 102 : 76,
        angle: hero.animAttackAngle,
        wide: hasWide,
        maxLife: 0.34,
      });
      // 前排天生横扫顺劈：默认顺劈周围 2 敌，T1A 强化至 4 敌更大扇面
      const cleaveR = hasWide ? 104 : 82;
      const cleaveMax = hasWide ? 4 : 2;
      const cleaveMult = hasWide ? 0.8 : 0.6;
      const extra = engine.monsters.filter(m => m.uid !== target.uid && dist(target, m) <= cleaveR).slice(0, cleaveMax);
      for (const m of extra) applyCommonOnHit(m, cleaveMult, true);
    },

    castUlt(engine, hero, atk, uMult) {
      const hasT3 = hero.evo === 'B' || engine.hasSkill(hero, 'U01_T3');
      const shieldPct = hasT3 ? 0.55 : 0.3;
      hero.shield = hero.maxHp * shieldPct;
      hero.shieldTimer = 6;
      // 傩阵同步为灵脉注入护盾，真正保护灵脉血条
      const wallShieldAmt = engine.wallMaxHp * (hasT3 ? 0.14 : 0.08);
      const gainedWallShield = engine.addWallShield ? engine.addWallShield(wallShieldAmt) : 0;
      if (gainedWallShield > 0) {
        engine.spawnEffect('guard_pulse', hero.x, hero.y, { tx: WORLD.W / 2, ty: WORLD.WALL_Y - 12, maxLife: 0.52 });
        engine.spawnEffect('text', WORLD.W / 2, WORLD.WALL_Y - 30, {
          text: `🛡 灵脉护盾 +${gainedWallShield}`,
          color: '#7bf5d0',
          badge: true,
          maxLife: 1.05,
        });
      }
      // 嘲讽命中：在附近被拉怪头顶亮一次傩印，区别于护盾圈
      for (const m of engine.monsters) {
        if (dist(hero, m) <= 2.5 * WORLD.GRID) {
          engine.spawnEffect('taunt_mark', m.x, m.y - m.cfg.radius - 12, { text: '傩', color: '#69f5c2', maxLife: 0.85 });
        }
      }
      if (engine.hasSkill(hero, 'U01_T2')) {
        for (const m of [...engine.monsters]) {
          if (dist(hero, m) <= 165) {
            if (!m.cfg.isBoss) m.stunTimer = Math.max(m.stunTimer, 2.4);
            engine.damageMonster(m, atk * 1.4 * uMult, { sourceHero: hero });
          }
        }
        // T2 护盾爆裂改用单次金色冲击环，彻底与绿圈区分
        engine.spawnEffect('ring', hero.x, hero.y, { color: '#ffe066', maxR: 165, maxLife: 0.5 });
      }
      engine.spawnEffect('ult_mask', hero.x, hero.y, { maxLife: 1.15, scale: 0.92 });
      engine.spawnEffect('front_axe_cleave', hero.x, hero.y - 24, { color: '#69f5c2', radius: 118, wide: true, maxLife: 0.5 });
      engine.shake = Math.max(engine.shake, 4.5);
      // U01_T3 请神金身：护盾期间每 1s 贴地低亮节拍震荡并回复灵脉 1.5% 生命
      if (hasT3) {
        for (let k = 1; k <= 5; k++) {
          engine.delayedActions.push({
            delay: k * 1.0,
            fn: () => {
              if (hero.dead || hero.shieldTimer <= 0) return;
              engine.healWall(engine.wallMaxHp * 0.015);
              for (const m of [...engine.monsters]) {
                if (dist(hero, m) <= 150) engine.damageMonster(m, atk * 0.9, { sourceHero: hero });
              }
              engine.spawnEffect('ground_pulse', hero.x, hero.y + 14, { color: 'rgba(110, 245, 198, 0.55)', maxR: 150, maxLife: 0.55 });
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
      const rad = hasHeavy ? 108 : 78;
      const kb = hasHeavy ? 30 : 20;
      const hits = engine.monsters.filter(m => dist(target, m) <= rad).slice(0, hasHeavy ? 5 : 3);
      for (const m of hits) {
        applyCommonOnHit(m, 0.9);
        if (!m.cfg.isBoss) {
          const oldY = m.y;
          m.y = Math.max(30, m.y - kb);
          m.animRecoilY = -8;
          engine.spawnEffect('kb_dust', m.x, oldY + m.cfg.radius * 0.6, { toY: m.y + m.cfg.radius * 0.6, maxLife: 0.38 });
        }
      }
      // 震地冲击波在目标落点爆发，视觉反馈与扩大后的前排攻击距离严格对齐
      engine.spawnEffect('front_quake_slam', target.x, target.y, {
        color: elColor || '#f2c96b',
        radius: hasHeavy ? 110 : 82,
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
        if (dist(hero, m) <= 185) {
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
      // 泰山镇墙：直接为灵脉套上可吸收伤害的灵脉护盾，并震断当前全部灵脉蓄力红圈！
      const wallShieldAmt = engine.wallMaxHp * (allTeam ? 0.22 : 0.15);
      const gainedWallShield = engine.addWallShield ? engine.addWallShield(wallShieldAmt) : 0;
      if (gainedWallShield > 0) {
        engine.spawnEffect('guard_pulse', hero.x, hero.y, { tx: WORLD.W / 2, ty: WORLD.WALL_Y - 12, maxLife: 0.56 });
        engine.spawnEffect('text', WORLD.W / 2, WORLD.WALL_Y - 30, {
          text: `🛡 灵脉护盾 +${gainedWallShield}`,
          color: '#7bf5d0',
          badge: true,
          maxLife: 1.05,
        });
      }
      if (Array.isArray(engine.telegraphs) && engine.telegraphs.length > 0) {
        engine.interruptTelegraphs(null, 'hero', null, { sourceId: 'hero:U02', heroId: hero.id, heroUid: hero.uid });
        engine.spawnEffect('text', WORLD.W / 2, hero.y - 54, {
          text: '🪨 泰山震断蓄力!',
          color: '#ffe082',
          badge: true,
          maxLife: 1.05,
        });
      }
      if (hero.evo === 'B' || allTeam) engine.healWall(engine.wallMaxHp * 0.03);
      engine.spawnEffect('ult_stele', hero.x, hero.y - 36, { maxLife: 1.25, scale: 0.96 });
      engine.spawnEffect('front_quake_slam', hero.x, hero.y - 26, { color: '#f5c962', radius: 138, heavy: true, maxLife: 0.68 });
      if (hasT3) {
        // 第二碑独立预落黑影 + 0.32s 后错峰砸落与独立碎石爆点及二次范围伤害
        const stele2Y = hero.y - 124;
        engine.spawnEffect('stele_shadow', hero.x, stele2Y, { maxLife: 0.34 });
        engine.delayedActions.push({
          delay: 0.32,
          fn: () => {
            const impactCenter = { x: hero.x, y: stele2Y };
            for (const m of [...engine.monsters]) {
              if (dist(impactCenter, m) <= 145) {
                engine.damageMonster(m, atk * 1.4 * uMult, { sourceHero: hero });
                if (!m.cfg.isBoss) m.y = Math.max(30, m.y - 0.8 * WORLD.GRID);
              }
            }
            engine.spawnEffect('ult_stele', hero.x, stele2Y, { maxLife: 1.2, scale: 1.0 });
            engine.spawnEffect('front_quake_slam', hero.x, stele2Y + 6, { color: '#ffd978', radius: 132, heavy: true, maxLife: 0.7 });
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
