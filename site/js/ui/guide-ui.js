import { HERO_CONFIGS, TOWER_CONFIGS } from '../data/config.js';
import { isHazardCountered, isSoulGustActive } from '../gameplay/battle/chapters/hazards.js';
import {
  MONSTER_GUIDANCE_MAP, PROJECTILE_COUNTER_MATRIX, STATUS_EFFECT_GLOSSARY,
  describeMonsterInstance, getChapterMonsterGuide, getEncounterIntel,
} from '../data/combat-guidance.js';

function guideTag({ label, tone }) {
  return `<span class="guide-tag" data-tone="${tone}">${label}</span>`;
}

function heroNames(ids) {
  return ids.map(id => HERO_CONFIGS[id].name).join('、');
}

function towerThumb(type) {
  return `<img class="tower-thumb" src="./assets/sprites/tower_${type}.png" alt="" />`;
}

function guideGroup(title, entries, summary = '') {
  return `<section class="guide-group"><h3>${title}</h3>${summary ? `<p>${summary}</p>` : ''}${entries.join('')}</section>`;
}

export function createGuideUI({ engine, sfx, surface }) {
  const btnGuide = document.getElementById('btn-guide');
  const guideDrawer = document.getElementById('guide-drawer');
  const guideClose = document.getElementById('guide-close');
  const guideTabs = [...guideDrawer.querySelectorAll('[role="tab"]')];
  const intelBanner = document.getElementById('intel-banner');
  const intelCopy = document.getElementById('intel-copy');
  const intelDetails = document.getElementById('intel-details');
  const intelClose = document.getElementById('intel-close');
  const monsterCapsule = document.getElementById('monster-capsule');
  const monsterName = document.getElementById('monster-name');
  const monsterHp = document.getElementById('monster-hp');
  const monsterTags = document.getElementById('monster-tags');
  const monsterCounter = document.getElementById('monster-counter');
  const monsterGuide = document.getElementById('monster-guide');

  let inspectedMonsterId = null;
  let activeIntel = null;

  function renderMonsterGuide() {
    return getChapterMonsterGuide(engine.chapter.id, engine.seenMonsters).map(entry => {
      const names = [
        heroNames(entry.recommendHeroes),
        entry.recommendTowers.map(id => TOWER_CONFIGS[id].name).join('、'),
      ].filter(Boolean).join(' · ');
      return `
        <article class="guide-entry guide-monster" data-guide-id="${entry.id}">
          <img src="${entry.sprite}" alt="" />
          <div>
            <div class="guide-entry-heading">
              <h3>${entry.name}</h3>
              <span class="guide-role">${entry.tag}</span>
              <span class="guide-seen ${entry.encountered ? 'encountered' : ''}">${entry.encountered ? '已遭遇' : '未登场'}</span>
            </div>
            <div class="guide-tags">${entry.traits.map(guideTag).join('')}</div>
            <p>${entry.counter}</p>
            ${names ? `<strong class="guide-recommend">${names}</strong>` : ''}
          </div>
        </article>
      `;
    }).join('');
  }

  function renderCounterGuide() {
    const { bypassGroup, blockedGroup, towerCounters } = PROJECTILE_COUNTER_MATRIX;
    const projectileRow = (row, showTip) => `
      <div class="guide-entry">
        <strong>${row.label}</strong> · ${heroNames(row.heroIds)}
        ${showTip ? `<p>${row.desc}</p>` : ''}
      </div>
    `;
    return guideGroup('破格挡 / 破闪避', bypassGroup.map(row => projectileRow(row, false)), bypassGroup[0].desc)
      + guideGroup('易受阻弹道', blockedGroup.map(row => projectileRow(row, true)))
      + guideGroup('三塔克制速查', towerCounters.map(tower => `
        <div class="guide-entry guide-tower">${towerThumb(tower.id)}
          <div><strong>${tower.name}</strong><p>${tower.counter}</p></div>
        </div>`));
  }

  function renderStatusGuide() {
    const { enemyTraits, chapterHazards, heroDebuffs } = STATUS_EFFECT_GLOSSARY;
    const hazardTag = id => {
      if (id === 'river_fog') {
        const countered = isHazardCountered(engine, 'river_fog');
        if (engine.riverFogActive) return guideTag({ label: countered ? '已驱散' : '生效中', tone: countered ? 'jade' : 'cyan' });
        if (countered) return guideTag({ label: '灯塔已建', tone: 'jade' });
      }
      if (id === 'soul_gust') {
        const countered = isHazardCountered(engine, 'soul_gust');
        if (isSoulGustActive(engine)) return guideTag({ label: countered ? '已平息' : '生效中', tone: countered ? 'jade' : 'gold' });
        if (countered) return guideTag({ label: '香炉已建', tone: 'jade' });
      }
      return '';
    };
    const statusRow = entry => `
      <article class="guide-entry" data-guide-id="${entry.id}">
        <div class="guide-entry-heading">
          ${guideTag({ label: entry.name, tone: entry.tone })}
          ${hazardTag(entry.id)}
        </div>
        <p>${entry.desc}</p><p>${entry.counter}</p>
      </article>
    `;
    return guideGroup('敌方特性', enemyTraits.map(statusRow))
      + guideGroup('章节环境', chapterHazards.map(statusRow))
      + guideGroup('我方异常', heroDebuffs.map(statusRow));
  }

  const guideRenderers = {
    monsters: renderMonsterGuide,
    counters: renderCounterGuide,
    status: renderStatusGuide,
  };

  function selectGuideTab(tab, targetId) {
    for (const button of guideTabs) {
      const selected = button.dataset.tab === tab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      document.getElementById(button.getAttribute('aria-controls')).classList.toggle('hidden', !selected);
    }
    const body = document.getElementById(`guide-panel-${tab}`);
    body.innerHTML = guideRenderers[tab]();
    const target = targetId ? body.querySelector(`[data-guide-id="${targetId}"]`) : null;
    target?.classList.add('highlighted');
    body.scrollTop = target ? target.offsetTop - 4 : 0;
  }

  function openGuideDrawer(tab = 'monsters', targetId) {
    if (!surface.isBattleActive()) return;
    surface.set(guideDrawer);
    selectGuideTab(tab, targetId);
    guideClose.focus({ preventScroll: true });
  }

  function closeGuideDrawer() {
    surface.set(null);
    btnGuide.focus();
  }

  btnGuide.onclick = () => {
    if (surface.getCurrent() === guideDrawer) closeGuideDrawer();
    else openGuideDrawer();
  };
  guideClose.onclick = closeGuideDrawer;
  for (const [i, button] of guideTabs.entries()) {
    button.onclick = () => selectGuideTab(button.dataset.tab);
    button.onkeydown = e => {
      const next = {
        ArrowRight: (i + 1) % guideTabs.length,
        ArrowLeft: (i + guideTabs.length - 1) % guideTabs.length,
        Home: 0,
        End: guideTabs.length - 1,
      }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      guideTabs[next].click();
      guideTabs[next].focus();
    };
  }

  function renderIntelBanner(intel) {
    activeIntel = intel;
    intelBanner.classList.remove('fading');
    intelBanner.dataset.tone = intel.tone;
    intelBanner.dataset.kind = intel.kind;
    intelBanner.dataset.countered = intel.countered ? 'true' : 'false';
    intelBanner.querySelector('img').src = intel.sprite;
    intelCopy.innerHTML = `
      <strong class="battle-tip-heading">${intel.title}</strong>
      <p class="battle-tip-summary">${intel.summary}</p>
    `;
    surface.setTimer(() => {
      intelBanner.classList.add('fading');
      surface.setTimer(() => surface.set(null), 250);
    }, 3250);
  }

  function handleEncounterIntel(intel) {
    if (engine.state !== 'playing') return;
    surface.set(intelBanner);
    if (intel.kind === 'monster' && !['boss', 'ferryman'].includes(intel.id)) sfx.cue('intel');
    const resolved = intel.kind === 'hazard' && !intel.countered && isHazardCountered(engine, intel.id)
      ? getEncounterIntel('hazard', intel.id, { countered: true }) || intel
      : intel;
    renderIntelBanner(resolved);
  }

  function syncActiveIntel() {
    if (surface.getCurrent() !== intelBanner || activeIntel?.kind !== 'hazard') return;
    const countered = isHazardCountered(engine, activeIntel.id);
    if (countered === Boolean(activeIntel.countered)) return;
    const next = getEncounterIntel('hazard', activeIntel.id, countered ? { countered: true } : undefined);
    if (next) renderIntelBanner(next);
  }

  intelDetails.onclick = () => {
    if (activeIntel) openGuideDrawer(activeIntel.targetTab, activeIntel.targetId);
  };
  intelClose.onclick = () => surface.set(null);

  function syncMonsterCapsule() {
    if (inspectedMonsterId === null) return;
    const monster = engine.monsters.find(m => m.uid === inspectedMonsterId && m.hp > 0 && !m.dead);
    const detail = describeMonsterInstance(monster);
    if (!detail) {
      surface.set(null);
      return;
    }
    monsterHp.textContent = `${Math.ceil(detail.hp)} / ${Math.ceil(detail.maxHp)}`;
    const tags = detail.tags.map(guideTag).join('');
    if (monsterTags.innerHTML !== tags) monsterTags.innerHTML = tags;
  }

  function openMonsterCapsule(monster) {
    const entry = MONSTER_GUIDANCE_MAP[monster.type];
    if (!entry) return;
    surface.set(monsterCapsule);
    inspectedMonsterId = monster.uid;
    monsterName.textContent = entry.name;
    monsterCounter.textContent = entry.briefTip;
    monsterGuide.onclick = () => openGuideDrawer('monsters', entry.id);
    syncMonsterCapsule();
    surface.setTimer(() => surface.set(null), 5000);
  }

  return {
    openGuideDrawer,
    closeGuideDrawer,
    handleEncounterIntel,
    openMonsterCapsule,
    syncMonsterCapsule,
    syncActiveIntel,
    getInspectedMonsterId: () => inspectedMonsterId,
    clearMonsterInspection: () => { inspectedMonsterId = null; },
    clearActiveIntel: () => {
      activeIntel = null;
      delete intelBanner.dataset.kind;
      delete intelBanner.dataset.countered;
    },
  };
}
