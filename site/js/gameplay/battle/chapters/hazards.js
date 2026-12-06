import { WORLD, dist } from '../../../engine/world.js';

function hasBuiltLantern(engine) {
  return engine.towers.some(t => t.type === 'lantern' && t.level > 0);
}

function isRiverFogEffective(engine) {
  const hasLantern = hasBuiltLantern(engine);
  return engine.riverFogActive && !(engine.chapter.mechanics?.lanternClearsFog && hasLantern);
}

export function getChapterEnemySpeedMult(engine) {
  return isRiverFogEffective(engine) ? (engine.chapter.mechanics?.fogEnemySpeedMult || 1.0) : 1.0;
}

export function getChapterEnvMods(engine, hero) {
  const fogEffective = isRiverFogEffective(engine);
  const enemySpeedMult = fogEffective ? (engine.chapter.mechanics?.fogEnemySpeedMult || 1.0) : 1.0;

  let heroAspdMult = 1.0;
  if (fogEffective && engine.chapter.theme?.fogHeroAspdSlow > 0) {
    heroAspdMult *= 1 - engine.chapter.theme.fogHeroAspdSlow;
  }
  const inFrostMist = engine.zones.find(
    z => z.kind === 'frost_mist' && (!z.targetRow || hero.row === z.targetRow) && dist(hero, z) <= z.radius + 18,
  );
  if (inFrostMist) {
    heroAspdMult *= 1 - (inFrostMist.heroAspdSlow || 0.25);
  }
  return { enemySpeedMult, heroAspdMult: Math.max(0.45, heroAspdMult) };
}

export function triggerTideSurge(engine) {
  engine.riverFogActive = true;
  engine.riverFogTimer = Math.max(engine.riverFogTimer, engine.chapter.theme?.fogDuration || 7);
  engine.emitEncounterIntel('hazard', 'river_fog');
  engine.shake = Math.max(engine.shake, 9);
}

export function updateChapterHazards(engine, dt) {
  if (engine.chapter.theme?.hasRiverFog) {
    if (engine.riverFogActive) {
      engine.riverFogTimer -= dt;
      if (engine.riverFogTimer <= 0) {
        engine.riverFogActive = false;
        engine.riverFogCycleTimer = engine.chapter.theme.fogInterval || 26;
      }
    } else {
      engine.riverFogCycleTimer -= dt;
      if (engine.riverFogCycleTimer <= 0) {
        engine.riverFogActive = true;
        engine.riverFogTimer = engine.chapter.theme.fogDuration || 7;
        engine.emitEncounterIntel('hazard', 'river_fog');
        const hasLantern = hasBuiltLantern(engine);
        engine.playWarning(hasLantern ? 'lantern' : 'fog');
        engine.toast(hasLantern ? '🏮 阴河雾潮涌起，聚魂灯塔已驱散迷雾！' : '🌫 阴河雾潮涌起：敌军加速、我方攻速略降');
      }
    }
  }
  if (engine.chapter.mechanics?.hasFlankCurrent && !engine.flankCurrentTriggered && engine.waveIndex >= 1 && engine.waveIndex < engine.waves.length - 1) {
    const waveDur = engine.waves[engine.waveIndex]?.duration || 20;
    if (engine.waveTimer >= waveDur * 0.55) {
      engine.flankCurrentTriggered = true;
      engine.spawnMonster('drowned', true, WORLD.ROAD_LEFT + 18, 92);
      engine.spawnMonster('drowned', true, WORLD.ROAD_RIGHT - 18, 92);
      engine.playWarning('flank');
      engine.toast('🌊 渡口暗流涌动！左右侧翼浮尸突袭！');
    }
  }
}
