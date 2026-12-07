import {
  FACTIONS, HERO_CONFIGS,
  BUFF_CARDS, FACTION_CARDS, TABOO_CARDS, ARTIFACT_CARDS,
} from '../data/config.js';
import {
  ELEMENT_BULLETS,
  getUnlockableSkillNodes,
  getSkillNodeById,
} from '../data/skill-tree.js';

export const draftMethods = {
  gainExp(amount) {
    this.exp += amount;
    let need = this.expThresholds[Math.min(this.level - 1, this.expThresholds.length - 1)];
    while (this.exp >= need) {
      this.exp -= need;
      this.level += 1;
      this.queueDraft('level');
      need = this.expThresholds[Math.min(this.level - 1, this.expThresholds.length - 1)];
    }
  },

  // ---------- 三选一肉鸽调度 ----------
  queueDraft(type) {
    this.pendingDrafts.push({ type });
  },

  processNextDraft() {
    if (this.pendingDrafts.length === 0) return;
    const req = this.pendingDrafts.shift();
    this.state = 'draft';
    this.currentDraft = {
      type: req.type,
      options: this.rollDraftOptions(req.type),
    };
    this.emitEvent('DRAFT_OPENED', {
      draftType: req.type, optionIds: Object.freeze(this.currentDraft.options.map(option => option.id)),
    });
    if (this.cb.onDraft) this.cb.onDraft(this.currentDraft);
  },

  refreshDraft() {
    if (!this.currentDraft || this.currentDraft.type === 'artifact') return false;
    if (this.freeRefreshes > 0) {
      this.freeRefreshes -= 1;
    } else if (this.soulfire >= 40) {
      this.soulfire -= 40;
    } else {
      return false;
    }
    this.currentDraft.options = this.rollDraftOptions(this.currentDraft.type);
    if (this.cb.onDraft) this.cb.onDraft(this.currentDraft);
    this.emitHud();
    return true;
  },

  rollDraftOptions(type) {
    if (type === 'artifact') {
      const avail = ARTIFACT_CARDS.filter(a => !this.hasArtifact(a.id));
      return this.rng.shuffle(avail).slice(0, 3).map(a => ({
        kind: 'artifact', id: a.id, name: a.name, rarity: 'gold', tag: '稀世法宝', desc: a.desc,
      }));
    }

    const heroCards = this.buildHeroCardPool();
    if (type === 'start') {
      // 开局首抽只给未上场的新灵将，确保开局拥有 2 名灵将（若队长是前排，优先保底至少 1 名后排输出）
      const ownedIds = new Set(this.heroes.map(h => h.id));
      const newHeroes = heroCards.filter(c => !ownedIds.has(c.heroId));
      const captainIsFront = this.heroes[0]?.cfg.row === 'front';
      if (captainIsFront) {
        const backPool = this.rng.shuffle(newHeroes.filter(c => HERO_CONFIGS[c.heroId].row === 'back'));
        const rest = this.rng.shuffle(newHeroes.filter(c => !backPool.slice(0, 2).includes(c)));
        return [...backPool.slice(0, 2), ...rest].slice(0, 3);
      }
      return this.rng.shuffle(newHeroes).slice(0, 3);
    }

    const pool = [...heroCards];

    // 灵将专属 3 层技能树节点（按前置解锁，类《下方了》/《僵尸开炮》核心构筑）
    const skillCards = [];
    for (const h of this.heroes) {
      const unlockable = getUnlockableSkillNodes(h);
      for (const node of unlockable) {
        const rarity = node.tier === 3 ? 'gold' : node.tier === 2 ? 'purple' : 'blue';
        const reqNames = (node.requiresAny || [])
          .map(rid => getSkillNodeById(rid)?.name)
          .filter(Boolean);
        const reqHint = reqNames.length > 0 ? ` · 前置已亮 ✓` : '';
        skillCards.push({
          kind: 'skill',
          id: `SKILL_${node.id}`,
          heroId: h.id,
          nodeId: node.id,
          tier: node.tier,
          name: `${h.cfg.name} · ${node.name}`,
          rarity,
          tag: `技能树 T${node.tier}${reqHint}`,
          desc: node.desc,
        });
      }
    }

    // 四大属性弹道改装卡（给尚未装配属性弹道的灵将注入元素弹幕）
    const elementCards = [];
    const elList = Object.values(ELEMENT_BULLETS);
    for (const h of this.heroes) {
      if (!h.elementBullet) {
        const el = this.rng.pick(elList);
        elementCards.push({
          kind: 'element',
          id: `ELEM_${h.id}_${el.id}`,
          heroId: h.id,
          elementId: el.id,
          name: `${h.cfg.name} · ${el.icon}${el.name}`,
          rarity: 'blue',
          tag: `${el.icon} 属性弹道`,
          desc: el.desc,
        });
      }
    }

    pool.push(...skillCards, ...elementCards);

    // 通用 Buff（保留精选词条）
    for (const b of BUFF_CARDS) {
      if (this.getBuffStack(b.id) < b.maxStack) {
        pool.push({ kind: 'buff', id: b.id, name: b.name, rarity: b.rarity, tag: '强化符箓', desc: b.desc });
      }
    }

    // 阵营卡（仅在满足生效门槛时刷出，并在卡面标明当前羁绊进度）
    const syn = this.getSynergies();
    for (const f of FACTION_CARDS) {
      const need = f.minCount || 1;
      if (syn[f.faction] >= need && this.getBuffStack(f.id) < f.maxStack) {
        const fname = FACTIONS[f.faction].name;
        const statusNote = `【${fname} ${syn[f.faction]}/3 · 当前已生效 ✓】`;
        pool.push({
          kind: 'buff', id: f.id, name: f.name, rarity: f.rarity,
          tag: `${fname} ${syn[f.faction]}人`,
          desc: `${f.desc} ${statusNote}`,
        });
      }
    }

    // 禁忌符箓（最多选2张）
    if (this.taboos.length < 2) {
      for (const t of TABOO_CARDS) {
        if (!this.hasTaboo(t.id)) {
          pool.push({ kind: 'taboo', id: t.id, name: t.name, rarity: 'taboo', tag: '禁忌符箓', pro: t.pro, con: t.con });
        }
      }
    }

    const picks = [];
    // 1. 保底至少 1 张「技能树 / 属性弹道」肉鸽改装卡，让每次升级都能肉眼感受到弹幕质变
    const treeAndElem = this.rng.shuffle([...skillCards, ...elementCards]);
    if (treeAndElem.length > 0) {
      picks.push(treeAndElem[0]);
    }
    // 2. 场上未满 3 人时保底 1 张请神/升阶卡；满 3 人时尽量再给 1 张技能树或升阶卡
    if (this.heroes.length < this.maxHeroes && heroCards.length > 0) {
      picks.push(this.rng.pick(heroCards));
    } else if (treeAndElem.length > 1) {
      const secondTree = treeAndElem.find(c => c.id !== picks[0]?.id && c.heroId !== picks[0]?.heroId) || treeAndElem[1];
      if (secondTree && !picks.some(p => p.id === secondTree.id)) picks.push(secondTree);
    }

    const usedIds = new Set(picks.map(p => p.id));
    const shuffled = this.rng.shuffle(pool.filter(c => !usedIds.has(c.id)));
    for (const c of shuffled) {
      if (picks.length >= 3) break;
      picks.push(c);
    }
    return picks;
  },

  buildHeroCardPool() {
    const out = [];
    const allowedSet = this.squadIds ? new Set(this.squadIds) : null;
    for (const cfg of Object.values(HERO_CONFIGS)) {
      const owned = this.heroes.find(h => h.id === cfg.id);
      if (owned) {
        if (owned.tier < 3) {
          const nextT = owned.tier === 1 ? '二阶' : '三阶';
          out.push({
            kind: 'hero', id: `HERO_${cfg.id}`, heroId: cfg.id,
            name: `${cfg.name} → ${nextT}`,
            rarity: owned.tier === 1 ? 'blue' : 'gold',
            tag: `${FACTIONS[cfg.faction].name}·升阶`,
            desc: `生命与攻击大幅提升（${owned.tier === 1 ? '1.6× 并解锁进化' : '2.5× 质变'}）`,
          });
        }
      } else if (this.heroes.length < this.maxHeroes && (!allowedSet || allowedSet.has(cfg.id))) {
        out.push({
          kind: 'hero', id: `HERO_${cfg.id}`, heroId: cfg.id,
          name: `请神 · ${cfg.name}`,
          rarity: cfg.rarity === 'SSR' ? 'gold' : cfg.rarity === 'SR' ? 'blue' : 'white',
          tag: `${FACTIONS[cfg.faction].name}·${cfg.row === 'front' ? '前排' : '后排'}`,
          desc: cfg.desc,
        });
      }
    }
    return out;
  },

  selectDraftOption(option) {
    if (!option) return;
    const draftType = this.currentDraft?.type ?? null;
    if (option.kind === 'hero') {
      this.deployHero(option.heroId);
    } else if (option.kind === 'skill') {
      const h = this.heroes.find(x => x.id === option.heroId);
      const node = getSkillNodeById(option.nodeId);
      if (h && node) {
        h.skills.add(node.id);
        this.spawnEffect('ring', h.x, h.y, { color: node.tier === 3 ? '#f5c962' : '#52f0be', maxR: 62 });
        this.toast(`🌿 ${h.cfg.name} 点亮【${node.name}】！`);
      }
    } else if (option.kind === 'element') {
      const h = this.heroes.find(x => x.id === option.heroId);
      const el = ELEMENT_BULLETS[option.elementId];
      if (h && el) {
        h.elementBullet = el.id;
        this.spawnEffect('ring', h.x, h.y, { color: el.color, maxR: 58 });
        this.toast(`${el.icon} ${h.cfg.name} 装配【${el.name}】！`);
      }
    } else if (option.kind === 'evo') {
      const h = this.heroes.find(x => x.id === option.heroId);
      if (h) {
        h.evo = option.branch;
        this.toast(`${h.cfg.name} 解锁进化【${option.name.split('·')[1]}】！`);
      }
    } else if (option.kind === 'buff') {
      this.buffs[option.id] = (this.buffs[option.id] || 0) + 1;
      if (option.id === 'B08') this.heroes.forEach(h => this.recalcHeroStats(h, true));
      if (option.id === 'B09') this.healWall(this.wallMaxHp * 0.20);
    } else if (option.kind === 'taboo') {
      this.taboos.push(option.id);
      if (option.id === 'T04') this.t04DrainAccum = 0;
      if (option.id === 'T02') {
        this.wallHp = Math.max(1, Math.round(this.wallHp * 0.70));
        this.wallNoHeal = true;
      } else if (option.id === 'T03') {
        this.maxHeroes = 4;
      } else if (option.id === 'T08') {
        this.wallMaxHp = Math.round(this.wallMaxHp * 0.5);
        this.wallHp = Math.min(this.wallHp, this.wallMaxHp);
      }
      this.toast(`🩸 签订禁忌符箓【${option.name}】！`);
    } else if (option.kind === 'artifact') {
      this.artifacts.push(option.id);
      if (option.id === 'A06') {
        this.freeRefreshes += 5;
        this.queueDraft('level');
      }
      this.toast(`✨ 获得法宝【${option.name}】！`);
    }

    this.currentDraft = null;
    this.state = 'playing';
    this.emitEvent('DRAFT_SELECTED', { draftType, optionId: option.id });
    this.emitHud();
    if (this.pendingDrafts.length > 0) this.processNextDraft();
  },
};
