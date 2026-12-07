import { WORLD, dist } from '../../../engine/world.js';
import { recordHazardTriggered, recordHazardUncounteredTick } from '../tactical-feedback.js';

function hasBuiltLantern(engine) {
  return engine.towers.some(t => t.type === 'lantern' && t.level > 0);
}

function isRiverFogEffective(engine) {
  const hasLantern = hasBuiltLantern(engine);
  return engine.riverFogActive && !(engine.chapter.mechanics?.lanternClearsFog && hasLantern);
}

// Battle time resets with the engine and stops during drafts, pauses, and hit stop.
const gustCycleAt = (time, interval) => Math.floor((time + 1e-9) / interval);

export function isSoulGustActive(engine) {
  const gust = engine.chapter.mechanics?.soulGust;
  if (!gust) return false;
  const cycle = gustCycleAt(engine.time, gust.interval);
  return cycle > 0 && engine.time + 1e-9 < cycle * gust.interval + gust.duration;
}

function hasSoulGustCounter(engine, gust) {
  return Boolean(gust && engine.towers.some(tower => tower.type === gust.counterTower && tower.level > 0));
}

export function isHazardCountered(engine, hazardId) {
  if (hazardId === 'river_fog') {
    return Boolean(engine.chapter?.mechanics?.lanternClearsFog && hasBuiltLantern(engine));
  }
  if (hazardId === 'soul_gust') {
    return hasSoulGustCounter(engine, engine.chapter?.mechanics?.soulGust);
  }
  return false;
}

function effectiveSoulGust(engine) {
  const gust = engine.chapter.mechanics?.soulGust;
  return isSoulGustActive(engine) && !hasSoulGustCounter(engine, gust) ? gust : null;
}

function warnOnSoulGust(engine, dt) {
  if (!isSoulGustActive(engine)) return;
  const gust = engine.chapter.mechanics.soulGust;
  const countered = hasSoulGustCounter(engine, gust);
  if (!countered) recordHazardUncounteredTick(engine.tactical, 'soul_gust', dt);
  if (gustCycleAt(engine.time - dt, gust.interval) === gustCycleAt(engine.time, gust.interval)) return;

  recordHazardTriggered(engine.tactical, 'soul_gust', countered);
  engine.emitEncounterIntel('hazard', 'soul_gust', countered ? { countered: true } : undefined);
  engine.playWarning(countered ? 'censer' : 'fog');
  engine.toast(countered ? '残桥阴风刮起，寒阴香炉已平息阴风。' : '残桥阴风刮起，敌方移速提高，灵将攻速降低。');
}

export function getChapterEnemySpeedMult(engine) {
  const fogMult = isRiverFogEffective(engine) ? (engine.chapter.mechanics?.fogEnemySpeedMult || 1.0) : 1.0;
  return fogMult * (effectiveSoulGust(engine)?.enemySpeedMult ?? 1.0);
}

export function getChapterEnvMods(engine, hero) {
  const fogEffective = isRiverFogEffective(engine);
  const fogMult = fogEffective ? (engine.chapter.mechanics?.fogEnemySpeedMult || 1.0) : 1.0;
  const gust = effectiveSoulGust(engine);
  const enemySpeedMult = fogMult * (gust?.enemySpeedMult ?? 1.0);

  let heroAspdMult = 1 - (gust?.heroAspdSlow ?? 0);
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
  const countered = isHazardCountered(engine, 'river_fog');
  recordHazardTriggered(engine.tactical, 'river_fog', countered);
  engine.emitEncounterIntel('hazard', 'river_fog', countered ? { countered: true } : undefined);
  engine.shake = Math.max(engine.shake, 9);
}

export function updateChapterHazards(engine, dt) {
  warnOnSoulGust(engine, dt);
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
        const hasLantern = hasBuiltLantern(engine);
        const countered = Boolean(engine.chapter.mechanics?.lanternClearsFog && hasLantern);
        recordHazardTriggered(engine.tactical, 'river_fog', countered);
        engine.emitEncounterIntel('hazard', 'river_fog', countered ? { countered: true } : undefined);
        engine.playWarning(hasLantern ? 'lantern' : 'fog');
        engine.toast(hasLantern ? '🏮 阴河雾潮涌起，聚魂灯塔已驱散迷雾！' : '🌫 阴河雾潮涌起：敌军加速、我方攻速略降');
      }
    }
    if (isRiverFogEffective(engine)) recordHazardUncounteredTick(engine.tactical, 'river_fog', dt);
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
