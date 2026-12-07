import { getMonsterSpeedMult } from '../combat-mechanics.js';
import { WORLD, dist, clamp } from '../../../engine/world.js';
import { getChapterEnemySpeedMult, triggerTideSurge } from '../chapters/hazards.js';

export const monsterAiMethods = {
  // ---------- 怪物更新与阻挡 ----------
  updateMonsters(dt) {
    const frontHeroes = new Map(this.heroes.filter(h => h.row === 'front').map(h => [h.uid, h]));
    const blockCounts = new Map();
    const blockDurationMult = 1 + 0.25 * this.getBuffStack('B11');

    // 每步更新现有挡位，释放的容量可供同一帧后续怪物使用。
    for (const m of this.monsters) {
      m.blockImmunityTimer = Math.max(0, m.blockImmunityTimer - dt);
      if (m.hp <= 0 || !m.blockedBy) continue;

      const blocker = frontHeroes.get(m.blockedBy);
      const releaseRange = blocker?.id === 'U01' && blocker.shieldTimer > 0 ? 2.6 : 2.15;
      if (!blocker || dist(m, blocker) > releaseRange * WORLD.GRID) {
        m.blockedBy = null;
        m.blockHoldTimer = 0;
        continue;
      }

      // 阻挡按战斗时间计时，冻结和定身期间也只扣一次。
      this.stats.recordTanked(blocker.id, blocker.cfg.name, m.cfg.atk * Math.min(dt, m.blockHoldTimer));
      m.blockHoldTimer = Math.max(0, m.blockHoldTimer - dt);
      if (m.blockHoldTimer <= 0) {
        m.blockedHeroes.add(blocker.uid);
        m.blockImmunityTimer = 1.6;
        m.blockedBy = null;
        if (blocker.id === 'U02') {
          // 寒铁重压在突破瞬间完整生效（不在阻挡期间白白倒计时）：4.0s 55% 强减速 + 啃墙攻速削弱
          m.slowTimer = Math.max(m.slowTimer || 0, 4.0);
          m.slowVal = Math.max(m.slowVal || 0, 0.55);
          m.atkSlowTimer = Math.max(m.atkSlowTimer || 0, 4.0);
          this.spawnEffect('taunt_mark', m.x, m.y - m.cfg.radius - 10, {
            text: '重压',
            color: '#80dcff',
            maxLife: 0.78,
          });
          this.spawnEffect('ground_pulse', m.x, m.y + 8, {
            color: 'rgba(128, 220, 255, 0.7)',
            maxR: 44,
            maxLife: 0.4,
          });
        } else if (blocker.cfg.role === 'tank') {
          // 其他前排突破后仍带 2.0s 35% 拖滞减速，避免瞬间冲墙
          m.slowTimer = Math.max(m.slowTimer || 0, 2.0);
          m.slowVal = Math.max(m.slowVal || 0, 0.35);
        }
        this.spawnEffect('text', m.x, m.y - 16, { text: '突破', color: '#ecd691' });
      } else {
        blockCounts.set(blocker.uid, (blockCounts.get(blocker.uid) || 0) + 1);
      }
    }

    for (const m of [...this.monsters]) {
      if (m.hp <= 0) continue;

      if (m.defShredTimer > 0) {
        m.defShredTimer -= dt;
        if (m.defShredTimer <= 0) m.defShred = 0;
      }
      if (m.vulnTimer > 0) m.vulnTimer -= dt;
      if (m.slowTimer > 0) {
        m.slowTimer -= dt;
        if (m.slowTimer <= 0) m.slowVal = 0;
      }
      if (m.atkSlowTimer > 0) m.atkSlowTimer -= dt;

      // 灼烧结算
      if (m.burnStacks > 0) {
        m.burnTimer -= dt;
        m.burnTick -= dt;
        if (m.burnTick <= 0) {
          m.burnTick = 1.0;
          const mult = 1 + this.getBuffStack('F03') * 0.5;
          this.damageMonster(m, m.burnDps * m.burnStacks * mult, {});
        }
        if (m.burnTimer <= 0) m.burnStacks = 0;
        if (m.hp <= 0) continue;
      }

      // 精英 & Boss 蓄力轰击灵脉
      if (m.cfg.isElite && m.stunTimer <= 0) {
        m.specialCd -= dt;
        if (m.specialCd <= 0) {
          const tg = m.cfg.telegraph;
          if (tg) {
            m.specialCd = tg.cooldown || 9.0;
            this.spawnTelegraph(m, tg.count || 1, tg.damage || 560, tg.label || '煞气重砸', tg.windup || 2.5);
          } else {
            m.specialCd = 9.0;
            this.spawnTelegraph(m, 1, 520, '煞气重砸');
          }
        }
        // 鬼新娘远程灵弹
        if (m.cfg.spiritBolt && !m.blockedBy && m.freezeTimer <= 0) {
          m.boltTimer -= dt;
          const range = Math.max(m.cfg.spiritBolt.range * 2, 220);
          if (m.boltTimer <= 0 && WORLD.WALL_Y - m.y <= range) {
            m.boltTimer = m.cfg.spiritBolt.interval || 2.2;
            const target = { x: clamp(m.x, WORLD.ROAD_LEFT + 28, WORLD.ROAD_RIGHT - 28), y: WORLD.WALL_Y };
            this.spawnProjectile(m, target, m.cfg.color, 'orb', () => {
              this.damageWall(Math.round(m.cfg.atk * 0.6), false, 'bolt');
            }, { element: 'soul', sub: true, fixedTarget: true });
          }
        }
      }
      if (m.cfg.isBoss) {
        const phases = m.cfg.phases;
        if (Array.isArray(phases) && phases.length > 0) {
          const hpRatio = m.hp / Math.max(1, m.maxHp);
          const p2 = phases[1];
          const inP2 = Boolean(p2 && hpRatio <= p2.hpRatio);
          if (inP2 && !m.enraged) {
            m.enraged = true;
            this.playWarning('bossPhase');
            this.toast(p2.tideSurge
              ? `🌊 ${m.cfg.name}唤起阴河怒潮，进入二阶段！`
              : `🔥 ${m.cfg.name}煞气暴涨，进入二阶段！`);
            if (p2.tideSurge && !m.tideSurgeUsed) {
              m.tideSurgeUsed = true;
              triggerTideSurge(this);
            }
          }
          const activePhase = inP2 ? p2 : phases[0];
          const summonDef = activePhase.summon || phases[0].summon;
          if (summonDef) {
            m.bossSummonTimer -= dt;
            if (m.bossSummonTimer <= 0) {
              m.bossSummonTimer = summonDef.interval || 11;
              const cnt = summonDef.count || 3;
              for (let k = 0; k < cnt; k++) {
                this.spawnMonster(summonDef.type || 'drowned', true, clamp(m.x + (k - 1) * 35, WORLD.ROAD_LEFT + 20, WORLD.ROAD_RIGHT - 20), m.y + 12);
              }
            }
          }
          if (m.stunTimer <= 0 && activePhase.telegraph) {
            const tg = activePhase.telegraph;
            m.specialCd -= dt;
            if (m.specialCd <= 0) {
              m.specialCd = tg.cooldown || (inP2 ? 7.0 : 8.0);
              this.spawnTelegraph(m, tg.count || 1, tg.damage || 800, tg.label || '冥灯锁魂', tg.windup || 2.5);
            }
          }
        } else {
          if (!m.enraged && m.hp <= m.maxHp * 0.5) {
            m.enraged = true;
            this.playWarning('bossPhase');
            this.toast('🔥 百年尸王进入半血狂暴！攻速大增！');
          }
          m.bossSummonTimer -= dt;
          if (m.bossSummonTimer <= 0) {
            m.bossSummonTimer = 11;
            for (let k = 0; k < 3; k++) {
              this.spawnMonster('ghost', true, clamp(m.x + (k - 1) * 35, WORLD.ROAD_LEFT + 20, WORLD.ROAD_RIGHT - 20), m.y + 12);
            }
          }
          if (m.stunTimer <= 0) {
            m.specialCd -= dt;
            if (m.specialCd <= 0) {
              m.specialCd = m.enraged ? 6.5 : 8.0;
              this.spawnTelegraph(m, 2, 780, '血煞陨落');
            }
          }
        }
      }

      if (m.freezeTimer > 0) {
        m.freezeTimer = Math.max(0, m.freezeTimer - dt);
        if (m.stunTimer > 0) m.stunTimer = Math.max(0, m.stunTimer - dt);
        continue;
      }
      if (m.stunTimer > 0) {
        m.stunTimer -= dt;
        continue;
      }

      // 恐惧后退
      if (m.fearTimer > 0) {
        m.fearTimer -= dt;
        m.y = Math.max(20, m.y - 45 * dt);
        continue;
      }

      // 寻找阻挡前排
      if (!m.blockedBy && m.blockImmunityTimer <= 0) {
        for (const h of frontHeroes.values()) {
          if (m.blockedHeroes.has(h.uid)) continue;
          const cap = h.cfg.role === 'tank' ? h.cfg.block : 2;
          const used = blockCounts.get(h.uid) || 0;
          const interceptR = (h.shieldTimer > 0 && h.id === 'U01') ? 2.35 * WORLD.GRID : 1.85 * WORLD.GRID;
          if (used < cap && Math.abs(m.y - h.y) <= 48 && Math.abs(m.x - h.x) <= interceptR) {
            if (m.cfg.dashBack && !m.dashed) {
              // 傩面武士大招傩阵期间识破画皮鬼绕后，强行拉住定身！
              if (h.id === 'U01' && h.shieldTimer > 0) {
                m.dashed = true;
                m.stunTimer = Math.max(m.stunTimer, 2.2);
                const holdSec = 4.0 * blockDurationMult;
                m.blockedBy = h.uid;
                m.blockHoldTimer = m.blockHoldMax = holdSec;
                blockCounts.set(h.uid, used + 1);
                this.spawnEffect('text', m.x, m.y - 18, { text: '识破!', color: '#69f5c2' });
                this.onMonsterBlocked(h, m);
                if (m.hp <= 0) blockCounts.set(h.uid, used);
              } else {
                // 画皮鬼首次遇到普通前排时绕行
                m.dashed = true;
                m.y = Math.min(WORLD.WALL_Y - 35, h.y + 72);
                this.spawnEffect('text', m.x, m.y - 16, { text: '绕后!', color: '#e85d9e' });
              }
            } else {
              // 梯度阻挡时长：石敢当对普通怪 6.4s 近乎完全封死，对精英/Boss 保持合理拉扯窗口
              const baseHold = h.id === 'U02' ? 6.4 : h.cfg.role === 'tank' ? 4.0 : 2.4;
              const holdSec = baseHold * blockDurationMult;
              const tierFactor = m.cfg.isBoss
                ? (h.id === 'U02' ? 0.50 : 0.55)
                : m.cfg.isElite
                  ? (h.id === 'U02' ? 0.60 : 0.65)
                  : 1.0;
              m.blockedBy = h.uid;
              m.blockHoldTimer = m.blockHoldMax = +(Math.max(1.5, holdSec * tierFactor)).toFixed(2);
              blockCounts.set(h.uid, used + 1);
              this.onMonsterBlocked(h, m);
              if (m.hp <= 0) blockCounts.set(h.uid, used);
            }
            break;
          }
        }
      }

      if (m.blockedBy) continue;

      // 否则向下移动至灵脉
      const globalSlow = this.getBuffStack('B17') * 0.15;
      const totalSlow = Math.min(0.80, m.slowVal + globalSlow);
      const tabooSpeed = this.hasTaboo('T01') ? 1.25 : 1.0;
      const fogSpeed = getChapterEnemySpeedMult(this);
      const traitSpeed = getMonsterSpeedMult(m);
      const movePx = m.cfg.speed * WORLD.GRID * (1 - totalSlow) * tabooSpeed * fogSpeed * traitSpeed;

      if (m.y < WORLD.WALL_Y - m.cfg.radius) {
        m.y += movePx * dt;
      } else {
        // 啃咬灵脉
        m.atkTimer -= dt * (m.atkSlowTimer > 0 ? 0.75 : 1) * (m.enraged ? 1.4 : 1);
        if (m.atkTimer <= 0) {
          m.atkTimer = 1.0;
          m.animAttack = 1;
          this.damageWall(m.cfg.atk);
          if (this.state === 'ended') return;
        }
      }
    }
  },

  onMonsterBlocked(hero, monster) {
    if (hero.id === 'U01' && this.hasSkill(hero, 'U01_T1B')) {
      const nearby = this.monsters.filter(m => dist(hero, m) <= 130).slice(0, 2);
      for (const m of nearby) {
        const ang = Math.atan2(m.y - hero.y, m.x - hero.x);
        const edgeFrom = { x: hero.x + Math.cos(ang) * 28, y: hero.y + Math.sin(ang) * 28, elementBullet: hero.elementBullet };
        this.spawnProjectile(edgeFrom, m, '#5ef2c2', 'crane', () => {
          m.defShred = Math.min(0.45, m.defShred + 0.15);
          m.defShredTimer = 3;
          this.damageMonster(m, this.getHeroAtk(hero) * 0.9, { sourceHero: hero });
          this.spawnEffect('taunt_mark', m.x, m.y - m.cfg.radius - 10, { text: '破甲', color: '#ffd166', maxLife: 0.65 });
        }, { element: hero.elementBullet, sub: true });
      }
    } else if (hero.id === 'U02' && this.hasSkill(hero, 'U02_T1B') && this.rng.next() < 0.35) {
      for (const m of [...this.monsters]) {
        if (dist(hero, m) <= 95) {
          this.damageMonster(m, this.getHeroAtk(hero) * 1.2, { sourceHero: hero });
          m.slowTimer = Math.max(m.slowTimer, 3.5);
          m.slowVal = Math.max(m.slowVal, 0.3);
        }
      }
      // 磐石反震改用六角石环，与普攻前向扇形石浪彻底区分
      this.spawnEffect('stone_rebound_ring', hero.x, hero.y, { radius: 92, maxLife: 0.42 });
      this.shake = Math.max(this.shake, 3);
    }

    if (monster.hp <= 0) return;
    if (hero.id === 'U01') {
      hero.blockCount += 1;
      // 镇道破甲 · 拦截充能：阻挡即挂 25% 破甲 (4s) 并为全队回怒 +4
      monster.defShred = Math.max(monster.defShred || 0, 0.25);
      monster.defShredTimer = Math.max(monster.defShredTimer || 0, 4.0);
      this.spawnEffect('taunt_mark', monster.x, monster.y - monster.cfg.radius - 10, {
        text: '破甲',
        color: '#ffb347',
        maxLife: 0.72,
      });
      const showFeedFx = !Number.isFinite(hero.lastRageFeedFxAt) || this.time >= hero.lastRageFeedFxAt;
      if (showFeedFx) {
        hero.lastRageFeedFxAt = this.time + 0.75;
        this.spawnEffect('text', hero.x, hero.y - 28, { text: '全队怒+4', color: '#69f5c2', maxLife: 0.7 });
      }
      for (const ally of this.heroes) {
        if (!ally.dead) {
          this.addRage(ally, 4);
          if (showFeedFx && ally.uid !== hero.uid) {
            this.spawnEffect('guard_pulse', hero.x, hero.y, { tx: ally.x, ty: ally.y, maxLife: 0.42 });
          }
        }
      }
      if (hero.shieldTimer > 0) {
        const reflection = this.getHeroAtk(hero) * 0.45 + this.getHeroDef(hero) * 0.15;
        this.damageMonster(monster, reflection * (hero.evo === 'A' ? 2 : 1), { sourceHero: hero, trueDmg: true });
      }
      if (hero.blockCount % 5 === 0 && !monster.cfg.isBoss) {
        monster.stunTimer = Math.max(monster.stunTimer, 2.0 * (this.hasTaboo('T08') ? 2 : 1));
      }
    } else if (hero.id === 'U02') {
      // 阻挡瞬间展示完全截停震荡，真正减速/削攻在突破防线时完整结算（避免阻挡期白白倒计时）
      this.spawnEffect('taunt_mark', monster.x, monster.y - monster.cfg.radius - 10, {
        text: '镇压',
        color: '#ffe082',
        maxLife: 0.72,
      });
      this.spawnEffect('ground_pulse', monster.x, monster.y + 8, {
        color: 'rgba(245, 207, 110, 0.7)',
        maxR: 42,
        maxLife: 0.36,
      });
    }

    if (monster.hp <= 0) return;
    if (this.getBuffStack('B12') > 0) {
      this.damageMonster(monster, monster.cfg.atk * 0.35, { sourceHero: hero, trueDmg: true });
      monster.atkSlowTimer = 3;
    }

    if (monster.hp <= 0 || monster.cfg.isBoss || hero.cfg.faction !== 'xiangxi') return;
    const xiangxiCount = this.getSynergies().xiangxi;
    if (xiangxiCount >= 2 && this.rng.next() < (xiangxiCount >= 3 ? 0.30 : 0.15)) {
      monster.stunTimer = Math.max(monster.stunTimer, 1.8 * (this.hasTaboo('T08') ? 2 : 1));
      if (this.getBuffStack('F05') > 0) {
        hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * 0.08);
        this.addRage(hero, 10);
      }
    }
  },
};
