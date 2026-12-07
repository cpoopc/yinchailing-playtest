import { TOWER_CONFIGS } from '../../../data/config.js';
import { WORLD, dist } from '../../../engine/world.js';
import { isSoulGustActive } from '../chapters/hazards.js';
import { recordHazardCountered } from '../tactical-feedback.js';

export const TOWER_STRATEGIES = Object.freeze({
  __proto__: null,
  lantern(engine, t, cfg) {
    engine.emitAudio('cue', 'lantern');
    const mult = engine.metaModifiers.towerBonuses?.lantern?.effectMult || 1;
    const gain = cfg.ragePerTick[t.level - 1] * mult;
    for (const h of engine.heroes) {
      if (!h.dead) engine.addRage(h, gain);
    }
    engine.spawnEffect('ring', t.x, t.y, { color: cfg.color, maxR: 48 });
  },
  thunder(engine, t, cfg, inRange, towerMult) {
    const dmg = cfg.dmg[t.level - 1] * towerMult;
    const chains = cfg.chains[t.level - 1];
    let prev = t;
    for (let i = 0; i < Math.min(chains, inRange.length); i++) {
      const m = inRange[i];
      engine.damageMonster(m, dmg, { element: 'thunder' });
      m.defShred = Math.max(m.defShred, 0.2);
      m.defShredTimer = Math.max(m.defShredTimer, 3);
      engine.spawnEffect('lightning', prev.x, prev.y, { tx: m.x, ty: m.y, color: cfg.color });
      prev = m;
    }
  },
  censer(engine, t, cfg, inRange, towerMult, rangePx) {
    engine.emitAudio('cue', 'censer');
    const dmg = cfg.dmg[t.level - 1] * towerMult;
    const slow = Math.min(0.75, cfg.slow[t.level - 1] * towerMult);
    for (const m of inRange) {
      engine.damageMonster(m, dmg, {
        projKind: 'sky', isDot: true, element: 'frost', sourceKey: 'tower:censer', sourceName: cfg.name,
      });
      m.slowTimer = Math.max(m.slowTimer, 2.2);
      m.slowVal = Math.max(m.slowVal, slow);
    }
    engine.spawnEffect('ring', t.x, t.y, { color: cfg.color, maxR: rangePx * 0.55 });
  },
  bell(engine, t, cfg, inRange, towerMult, rangePx) {
    engine.emitAudio('cue', 'bell');
    const dmg = cfg.dmg[t.level - 1] * towerMult;
    const kb = cfg.knockback[t.level - 1] * WORLD.GRID;
    for (const m of inRange) {
      engine.damageMonster(m, dmg, { projKind: 'sky', sourceKey: 'tower:bell', sourceName: cfg.name });
      if (!m.cfg.isBoss) m.y = Math.max(30, m.y - kb);
    }
    if (t.level >= 3 && engine.telegraphs.length > 0 && inRange.some(m => m.cfg.isElite || m.cfg.isBoss)) {
      engine.interruptTelegraphs('🔔 镇尸铜钟 Lv.3 震断了敌人蓄力！', 'bell', null, {
        sourceId: 'tower:bell:lv3', towerSlotId: t.id, towerType: t.type, towerLevel: t.level,
      });
    }
    engine.spawnEffect('ring', t.x, t.y, { color: cfg.color, maxR: rangePx * 0.7 });
  },
});

export function getBuiltTowerCount() {
  return this.towers.filter(t => Boolean(t.type)).length;
}

export function getTowerCost(typeId, levelIndex) {
  const cfg = TOWER_CONFIGS[typeId];
  if (!cfg || !Number.isFinite(cfg.costs[levelIndex])) return 9999;
  const costMult = this.metaModifiers.towerBonuses?.[typeId]?.costMult || 1;
  return Math.max(1, Math.round(cfg.costs[levelIndex] * costMult));
}

export function buildOrUpgradeTower(slotId, typeId) {
  const tower = this.towers.find(t => t.id === slotId);
  if (!tower) return false;
  const isBuild = !tower.type;
  if (isBuild) {
    if (this.getBuiltTowerCount() >= this.maxTowers) {
      this.toast(`镇物机关已达上限（${this.maxTowers}/${this.maxTowers}）`);
      return false;
    }
    if (!Object.hasOwn(TOWER_CONFIGS, typeId)) return false;
    const cfg = TOWER_CONFIGS[typeId];
    const cost = this.getTowerCost(typeId, 0);
    if (this.soulfire < cost) return false;
    this.soulfire -= cost;
    const firstOfType = !this.towers.some(t => t.type === typeId && t.level > 0);
    tower.type = typeId;
    tower.level = 1;
    this.emitAudio('cue', 'build');
    const clearsFog = tower.type === 'lantern' && this.riverFogActive && this.chapter.mechanics?.lanternClearsFog;
    const calmsGust = tower.type === this.chapter.mechanics?.soulGust?.counterTower && isSoulGustActive(this);
    if (clearsFog) {
      if (firstOfType) recordHazardCountered(this.tactical, 'river_fog');
      this.playWarning('lantern');
    }
    if (calmsGust && firstOfType) recordHazardCountered(this.tactical, 'soul_gust');
    tower.cdTimer = 0.2;
    this.spawnEffect('ring', tower.x, tower.y, { color: cfg.color, maxR: 42 });
    const counterSuffix = clearsFog ? ' · 阴河雾潮已驱散！' : calmsGust ? ' · 残桥阴风已平息！' : '';
    this.toast(`建成 ${cfg.name} Lv.1（${this.getBuiltTowerCount()}/${this.maxTowers}）${counterSuffix}`);
  } else {
    const cfg = TOWER_CONFIGS[tower.type];
    if (tower.level >= 3) return false;
    const cost = this.getTowerCost(tower.type, tower.level);
    if (this.soulfire < cost) return false;
    this.soulfire -= cost;
    tower.level += 1;
    this.emitAudio('cue', 'upgrade');
    this.spawnEffect('ring', tower.x, tower.y, { color: cfg.color, maxR: 52 });
    this.toast(`${cfg.name} 升至 Lv.${tower.level}`);
  }
  this.emitEvent(isBuild ? 'TOWER_BUILT' : 'TOWER_UPGRADED', {
    slotId, typeId: tower.type, level: tower.level,
  });
  this.emitHud();
  return true;
}

export function updateTowers(dt) {
  for (const t of this.towers) {
    if (!t.type || t.level <= 0) continue;
    const cfg = TOWER_CONFIGS[t.type];
    t.cdTimer -= dt;
    if (t.cdTimer > 0) continue;

    if (t.type === 'lantern') {
      t.cdTimer = cfg.cd;
      TOWER_STRATEGIES.lantern(this, t, cfg);
      continue;
    }

    const rangePx = cfg.range * WORLD.GRID;
    const inRange = this.monsters.filter(m => dist(t, m) <= rangePx);
    if (inRange.length === 0) continue;
    inRange.sort((a, b) => b.y - a.y);

    t.cdTimer = cfg.cd;
    const towerMult = this.metaModifiers.towerBonuses?.[t.type]?.effectMult || 1;
    if (typeof t.type === 'string') {
      TOWER_STRATEGIES[t.type]?.(this, t, cfg, inRange, towerMult, rangePx);
    }
  }
}
