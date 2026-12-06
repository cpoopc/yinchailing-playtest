export const HERO_PROJECTILE_PROFILES = {
  U01: { kind: 'melee', label: '近战', bypassBlock: true, arcHeight: 0 },
  U02: { kind: 'melee', label: '近战', bypassBlock: true, arcHeight: 0 },
  U03: { kind: 'lob', label: '高抛', bypassBlock: true, arcHeight: 34 },
  U04: { kind: 'chain', label: '弹射', bypassBlock: true, arcHeight: 0 },
  U05: { kind: 'summon', label: '召唤', bypassBlock: true, arcHeight: 0 },
  U06: { kind: 'pierce', label: '穿透', bypassBlock: true, arcHeight: 0 },
  U07: { kind: 'sky', label: '天降', bypassBlock: true, arcHeight: 0 },
  U08: { kind: 'debuff', label: '易伤', bypassBlock: false, arcHeight: 0 },
  U09: { kind: 'direct', label: '直射', bypassBlock: false, arcHeight: 0 },
};

export function initMonsterTraitState(monster) {
  monster.directHitCounter = 0;
  monster.dodgeCharges = monster.type === 'assassin' ? 1 : 0;
  monster.frostShell = monster.type === 'drowned' ? 2 : 0;
  return monster;
}

export function getMonsterSpeedMult(monster) {
  if (monster.type === 'ghost' && monster.hp / monster.maxHp < 0.35) return 1.35;
  if (monster.type === 'boss' && monster.enraged) return 1.15;
  return 1;
}

export function resolveMonsterHitModifiers(monster, dmg, opts = {}) {
  const { projKind = 'direct', trueDmg = false, isUlt = false, isDot = false } = opts;
  const hit = {
    dmg, dodged: false, blocked: false, shellHit: false, shellBroken: false,
    label: null, color: null,
  };

  if (!trueDmg && !isDot) {
    if (monster.type === 'assassin' && !isUlt && projKind === 'direct' && monster.dodgeCharges > 0) {
      monster.dodgeCharges -= 1;
      return { ...hit, dmg: 0, dodged: true, label: '闪避!', color: '#f38bc2' };
    }

    if (projKind === 'direct' || projKind === 'debuff') {
      if (monster.type === 'zombie') {
        monster.directHitCounter = (monster.directHitCounter ?? 0) + 1;
        if (monster.directHitCounter % 3 === 0) {
          return { ...hit, dmg: Math.max(1, Math.round(dmg * 0.25)), blocked: true, label: '格挡!', color: '#d4b483' };
        }
      }
      if (monster.type === 'ferryman' && monster.enraged) {
        return { ...hit, dmg: Math.max(1, Math.round(dmg * 0.60)), blocked: true, label: '水幕', color: '#56cddd' };
      }
    }
  }

  if (monster.type === 'drowned' && monster.frostShell > 0) {
    monster.frostShell -= 1;
    const shellBroken = monster.frostShell === 0;
    return {
      ...hit, dmg: Math.max(1, Math.round(dmg * 0.35)), shellHit: true, shellBroken,
      label: shellBroken ? '破壳!' : '水盾', color: '#75dbf6',
    };
  }

  return hit;
}

export function createBattleStatsTracker() {
  const sources = new Map();

  function getRow(sourceKey, meta = {}) {
    const key = sourceKey || 'other';
    let row = sources.get(key);
    if (!row) {
      row = {
        key,
        name: key.startsWith('hero:') ? key.slice(5) : key,
        kind: key.split(':', 1)[0],
        icon: null,
        damage: 0,
        kills: 0,
        ultCasts: 0,
        tanked: 0,
        supportValue: 0,
      };
      sources.set(key, row);
    }
    row.name = meta.name ?? row.name;
    row.kind = meta.kind ?? row.kind;
    row.icon = meta.icon ?? row.icon;
    return row;
  }

  function recordDamage(sourceKey, amount, meta) {
    if (Number.isFinite(amount) && amount > 0) getRow(sourceKey, meta).damage += amount;
  }

  function recordKill(sourceKey, meta) {
    getRow(sourceKey, meta).kills += 1;
  }

  function recordUlt(heroId, name) {
    getRow(`hero:${heroId}`, { name }).ultCasts += 1;
  }

  function recordTanked(heroId, name, amount) {
    if (Number.isFinite(amount) && amount > 0) getRow(`hero:${heroId}`, { name }).tanked += amount;
  }

  function recordSupport(heroId, name, value) {
    if (Number.isFinite(value) && value > 0) getRow(`hero:${heroId}`, { name }).supportValue += value;
  }

  function getSummary(elapsedSec = 1) {
    const seconds = Number.isFinite(elapsedSec) && elapsedSec > 0 ? elapsedSec : 1;
    let totalDamage = 0;
    let mvp = null;
    let tank = null;
    for (const row of sources.values()) {
      totalDamage += row.damage;
      if (!row.key.startsWith('hero:')) continue;
      if (row.damage > (mvp?.damage ?? 0)) mvp = row;
      if (row.tanked > (tank?.tanked ?? 0)) tank = row;
    }
    const mvpKey = mvp?.key ?? null;
    const tankKey = tank?.key ?? null;

    const rows = [...sources.values()]
      .sort((a, b) => b.damage - a.damage)
      .map(row => {
        const badges = [];
        if (row.key === mvpKey) badges.push('🏆 功首');
        if (row.key === tankKey) badges.push('🛡 铁壁');
        return {
          ...row, sharePct: totalDamage > 0 ? row.damage / totalDamage * 100 : 0,
          dps: row.damage / seconds, badges,
        };
      });
    return { totalDamage, rows, mvpKey, tankKey };
  }

  function reset() {
    sources.clear();
  }

  return { recordDamage, recordKill, recordUlt, recordTanked, recordSupport, getSummary, reset };
}
