'use strict';

// ============================================================
// STATE
// ============================================================
const state = {
  entities: [],
  meta: {},
  filters: {
    types: new Set(),         // 'PERSON', 'ORG'
    langs: new Set(),          // 'fr', 'en', 'ru'
    onlySanctioned: false,
    hasRelations: false,
    search: '',
  },
  sort: 'count',
  selectedKey: null,
};

let sanctionsByKey = {};       // ../data/sanctions.json, uniquement status=confirmed
let delistedByKey = {};        // status=delisted : plus sur aucune liste (sanction levée)
let sanctionsMeta = {};
let egrulByKey = {};           // ../data/egrul.json : fiches du registre russe confirmées
let externalByKey = {};        // ../data/external.json : fiches Wikidata, War & Sanctions, Offshore Leaks confirmées
let articlesById = {};         // chargé depuis ../data/data.json pour avoir les titres/dates
let placesById = {};
let allPlaces = [];            // array de tous les lieux (pour recherche unifiée)
let allArticles = [];          // array de tous les articles (pour recherche unifiée)
let entitySummaries = {};      // chargé depuis ../data/entity_summaries.json (résumés Claude API)

// Langue active (synchronisée avec la carte via localStorage)
let LANG = 'fr';
try {
  const stored = localStorage.getItem('inpact_lang');
  if (stored === 'fr' || stored === 'en') LANG = stored;
} catch (e) {}

// Libellés de l'interface (FR / EN)
const UI = {
  fr: { person: 'Personne', org: 'Organisation', persons: 'Personnes', orgs: 'Organisations',
        mentions: 'Mentions', places: 'Lieux liés', ents: 'Entités liées', period: 'Période',
        langs: 'Langues', coPlaces: 'Lieux co-mentionnés', coEnts: 'Entités co-mentionnées',
        inv1: 'enquête', invN: 'enquêtes', back: '← Retour', print: 'Imprimer / PDF', copy: 'Copier le lien', ftm: 'Données (FtM)', ftmHint: 'Cette fiche au format FollowTheMoney : l’acteur, ses relations validées, les entités liées et les sources (Aleph, OpenSanctions)', printFooter: 'Index des entités · All Eyes On Wagner / INPACT', printDate: 'imprimé le', withRelations: 'Avec relations', sort: 'Tri', sortCount: 'Plus citées', sortAlpha: 'Alphabétique', sortRecent: 'Plus récentes', sortSanctioned: 'Sanctionnées d’abord', sortRelations: 'Plus de relations',
        copied: '✓ Copié', entities: 'entités', none: 'Aucune entité ne correspond aux filtres.',
        pick: 'Sélectionne une entité pour voir sa fiche, ses articles et ses liens.',
        search: 'Rechercher une personne, une organisation…',
        relations: 'Relations établies par les enquêtes', source: 'Source',
        relHint: 'Chaque relation est tirée d\'une enquête publiée et relue par l\'équipe.' },
  en: { person: 'Person', org: 'Organization', persons: 'People', orgs: 'Organizations',
        mentions: 'Mentions', places: 'Related places', ents: 'Related entities', period: 'Period',
        langs: 'Languages', coPlaces: 'Co-mentioned places', coEnts: 'Co-mentioned entities',
        inv1: 'investigation', invN: 'investigations', back: '← Back', print: 'Print / PDF', copy: 'Copy link', ftm: 'Data (FtM)', ftmHint: 'This profile in FollowTheMoney format: the actor, its validated relations, linked entities and sources (Aleph, OpenSanctions)', printFooter: 'Entity index · All Eyes On Wagner / INPACT', printDate: 'printed on', withRelations: 'With relations', sort: 'Sort', sortCount: 'Most cited', sortAlpha: 'Alphabetical', sortRecent: 'Most recent', sortSanctioned: 'Sanctioned first', sortRelations: 'Most relations',
        copied: '✓ Copied', entities: 'entities', none: 'No entity matches the filters.',
        pick: 'Select an entity to see its card, articles and links.',
        search: 'Search for a person, an organization…',
        relations: 'Relations established by the investigations', source: 'Source',
        relHint: 'Each relation comes from a published investigation and was reviewed by the team.' },
};
function u(k) { return (UI[LANG] || UI.fr)[k]; }

// Nom affiché selon la langue (name = français, name_en = anglais si différent)
function displayName(e) {
  return (LANG === 'en' && e && e.name_en) || (e && e.name) || '';
}

// ============================================================
// LOAD
// ============================================================
async function loadAll() {
  try {
    // Charge en parallèle : data/entities.json, data/data.json (titres articles + lieux), data/entity_summaries.json (résumés Claude API)
    const [entitiesResp, dataResp, summariesResp, sanctionsResp, externalResp, egrulResp] = await Promise.all([
      fetch('../data/entities.json').catch(() => null),
      fetch('../data/data.json').catch(() => null),
      fetch('../data/entity_summaries.json').catch(() => null),
      fetch('../data/sanctions.json').catch(() => null),
      fetch('../data/external.json').catch(() => null),
      fetch('../data/egrul.json').catch(() => null),
    ]);
    if (!entitiesResp || !entitiesResp.ok) {
      throw new Error("data/entities.json introuvable. Lance d'abord scripts/pipeline.py.");
    }
    const entitiesData = await entitiesResp.json();
    state.entities = entitiesData.entities || [];
    state.meta = entitiesData._meta || {};

    if (dataResp && dataResp.ok) {
      const data = await dataResp.json();
      allArticles = data.articles || [];
      allPlaces = data.places || [];
      articlesById = Object.fromEntries(allArticles.map(a => [a.id, a]));
      placesById = Object.fromEntries(allPlaces.map(p => [p.id, p]));
    }

    if (summariesResp && summariesResp.ok) {
      const sumData = await summariesResp.json();
      entitySummaries = sumData.summaries || {};
    }

    // Sanctions : on n'affiche QUE les correspondances validées à la main.
    // Les "candidate" (simple homonymie possible) restent dans revue/sanctions_review.md.
    if (sanctionsResp && sanctionsResp.ok) {
      const sData = await sanctionsResp.json();
      sanctionsMeta = sData._meta || {};
      Object.entries(sData.entities || {}).forEach(([k, v]) => {
        if (v && v.status === 'confirmed' && (v.matches || []).length) sanctionsByKey[k] = v;
        if (v && v.status === 'delisted') delistedByKey[k] = v;
      });
    }

    // Autres bases : seules les fiches confirmées (matches), jamais les candidates
    if (externalResp && externalResp.ok) {
      const x = await externalResp.json();
      Object.entries(x.entities || {}).forEach(([k, v]) => {
        const keep = {};
        Object.entries(v || {}).forEach(([src, r]) => { if (r && (r.matches || []).length) keep[src] = r.matches; });
        if (Object.keys(keep).length) externalByKey[k] = keep;
      });
    }

    if (egrulResp && egrulResp.ok) egrulByKey = (await egrulResp.json()).entities || {};

    initFilters();
    render();
  } catch (e) {
    document.getElementById('list-pane').innerHTML =
      `<div class="list-empty">⚠ Erreur de chargement<br><br>${escapeHtml(e.message)}</div>`;
  }
}

// ============================================================
// FILTERS
// ============================================================
function initFilters() {
  // Types : compte
  const typeCounts = { PERSON: 0, ORG: 0 };
  const langCounts = {};
  state.entities.forEach(e => {
    typeCounts[e.type] = (typeCounts[e.type] || 0) + 1;
    Object.keys(e.langs || {}).forEach(lang => {
      langCounts[lang] = (langCounts[lang] || 0) + 1;
    });
  });

  const typesEl = document.getElementById('type-chips');
  typesEl.innerHTML = '';
  [['PERSON', u('persons')], ['ORG', u('orgs')]].forEach(([key, label]) => {
    const btn = document.createElement('button');
    btn.className = 'chip';
    btn.dataset.type = key;
    btn.innerHTML = `<span>${label}</span><span class="chip-count">${typeCounts[key] || 0}</span>`;
    btn.addEventListener('click', () => {
      if (state.filters.types.has(key)) state.filters.types.delete(key);
      else state.filters.types.add(key);
      render();
    });
    typesEl.appendChild(btn);
  });

  const langsEl = document.getElementById('lang-chips');
  langsEl.innerHTML = '';
  const langLabels = { fr: 'FR', en: 'EN', ru: 'RU', ar: 'AR' };
  Object.entries(langCounts).sort((a,b) => b[1]-a[1]).forEach(([lang, count]) => {
    const btn = document.createElement('button');
    btn.className = 'chip';
    btn.dataset.lang = lang;
    btn.innerHTML = `<span>${langLabels[lang] || lang.toUpperCase()}</span><span class="chip-count">${count}</span>`;
    btn.addEventListener('click', () => {
      if (state.filters.langs.has(lang)) state.filters.langs.delete(lang);
      else state.filters.langs.add(lang);
      render();
    });
    langsEl.appendChild(btn);
  });


  // Sanctions chip
  const sanctionChip = document.querySelector('[data-sanctioned="1"]');
  const sanctionCount = state.entities.filter(e => sanctionsByKey[e.key]).length;
  document.getElementById('sanction-count').textContent = sanctionCount;
  if (!sanctionCount) {
    // Aucune sanction validée : on masque tout le groupe « Statut »
    ['status-divider', 'status-label', 'status-chips'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });
  }
  sanctionChip.addEventListener('click', () => {
    state.filters.onlySanctioned = !state.filters.onlySanctioned;
    render();
  });
  // « Avec relations »
  document.getElementById('relations-count').textContent = state.entities.filter(e => (e.relations || []).length).length;
  document.getElementById('relations-chip').addEventListener('click', () => {
    state.filters.hasRelations = !state.filters.hasRelations;
    render();
  });
  // Tri
  const sortSel = document.getElementById('sort-select');
  sortSel.value = state.sort;
  sortSel.addEventListener('change', () => { state.sort = sortSel.value; render(); });

  // Search
  const searchInput = document.getElementById('search-input');
  const searchClear = document.getElementById('search-clear');
  // Initialise depuis l'URL (permaliens)
  if (state.filters.search) {
    searchInput.value = state.filters.search;
    searchClear.classList.add('visible');
  }

  // Crée le dropdown unifié sous le champ de recherche
  let searchDropdown = document.getElementById('search-dropdown-unified');
  if (!searchDropdown) {
    searchDropdown = document.createElement('div');
    searchDropdown.id = 'search-dropdown-unified';
    searchDropdown.className = 'search-dropdown';
    searchInput.parentElement.appendChild(searchDropdown);
  }

  function buildUnifiedResults(query) {
    const q = query.toLowerCase().trim();
    if (q.length < 2) return { places: [], articles: [] };

    // Lieux : nom / pays
    const places = allPlaces
      .filter(p => p.name.toLowerCase().includes(q) || (p.country || '').toLowerCase().includes(q))
      .sort((a, b) => (b.articles?.length || 0) - (a.articles?.length || 0))
      .slice(0, 5);

    // Articles : titre / excerpt
    const articles = allArticles
      .filter(a => (a.title || '').toLowerCase().includes(q) || (a.excerpt || '').toLowerCase().includes(q))
      .slice(0, 4);

    return { places, articles };
  }

  function renderUnifiedDropdown(query) {
    const { places, articles } = buildUnifiedResults(query);
    if (places.length === 0 && articles.length === 0) {
      searchDropdown.classList.remove('open');
      searchDropdown.innerHTML = '';
      return;
    }
    let html = '';
    if (places.length) {
      const label = LANG === 'en' ? 'Places (open in map)' : 'Lieux (ouvrir sur la carte)';
      html += `<div class="search-section-label">${label}</div>`;
      html += places.map(p => `<a class="search-item" href="../#place=${encodeURIComponent(p.id)}" target="_blank" rel="noopener">
        <span class="search-item-icon">●</span>
        <span class="search-item-name">${escapeHtml(p.name)}</span>
        <span class="search-item-meta">${escapeHtml(p.country || '')} · ${p.articles?.length || 0}</span>
      </a>`).join('');
    }
    if (articles.length) {
      const label = LANG === 'en' ? 'Investigations' : 'Enquêtes';
      html += `<div class="search-section-label">${label}</div>`;
      html += articles.map(a => `<a class="search-item" href="${escapeHtml(a.url)}" target="_blank" rel="noopener">
        <span class="search-item-icon">▢</span>
        <span class="search-item-name">${escapeHtml(a.title || '')}</span>
        <span class="search-item-meta">${escapeHtml((a.lang || '').toUpperCase())} · ${escapeHtml((a.date || '').slice(0, 7))}</span>
      </a>`).join('');
    }
    searchDropdown.innerHTML = html;
    searchDropdown.classList.add('open');
  }

  searchInput.addEventListener('input', e => {
    state.filters.search = e.target.value.toLowerCase();
    searchClear.classList.toggle('visible', state.filters.search.length > 0);
    render();
    renderUnifiedDropdown(e.target.value);
  });
  searchInput.addEventListener('focus', e => {
    if (e.target.value.length >= 2) renderUnifiedDropdown(e.target.value);
  });
  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    state.filters.search = '';
    searchClear.classList.remove('visible');
    searchDropdown.classList.remove('open');
    searchInput.focus();
    render();
  });
  // Click outside : ferme dropdown (sans vider la recherche)
  document.addEventListener('click', e => {
    if (!searchInput.parentElement.contains(e.target)) {
      searchDropdown.classList.remove('open');
    }
  });
  // Slash pour focus search
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;  // raccourcis du navigateur
    if (e.key === '/' && document.activeElement !== searchInput) {
      e.preventDefault();
      searchInput.focus();
    }
    if (e.key === 'Escape') {
      if (searchDropdown.classList.contains('open')) {
        searchDropdown.classList.remove('open');
        return;
      }
      if (state.selectedKey) {
        state.selectedKey = null;
        render();
      }
    }
  });
}

function applyFilters(entities) {
  const f = state.filters;
  return entities.filter(e => {
    if (f.types.size && !f.types.has(e.type)) return false;
    if (f.langs.size) {
      const has = Object.keys(e.langs || {}).some(l => f.langs.has(l));
      if (!has) return false;
    }
    if (f.onlySanctioned && !sanctionsByKey[e.key]) return false;
    if (f.hasRelations && !(e.relations || []).length) return false;
    if (f.search) {
      const haystack = (e.name + ' ' + (e.name_en || '') + ' ' + ((LANG === 'en' ? e.notes_en : e.notes) || '')).toLowerCase();
      if (!haystack.includes(f.search)) return false;
    }
    return true;
  });
}

// Tri de la liste : plus citées (défaut), alphabétique, plus récentes, sanctionnées d'abord,
// plus de relations
function sortEntities(list) {
  const name = e => ((LANG === 'en' && e.name_en) || e.name || '').toLocaleLowerCase(LANG);
  const by = {
    count: (a, b) => b.count - a.count,
    alpha: (a, b) => name(a).localeCompare(name(b), LANG),
    recent: (a, b) => (b.last_seen || '').localeCompare(a.last_seen || '') || b.count - a.count,
    sanctioned: (a, b) => (sanctionsByKey[b.key] ? 1 : 0) - (sanctionsByKey[a.key] ? 1 : 0) || b.count - a.count,
    relations: (a, b) => (b.relations || []).length - (a.relations || []).length || b.count - a.count,
  }[state.sort] || ((a, b) => b.count - a.count);
  return list.slice().sort(by);
}

// ============================================================
// RENDER
// ============================================================
function render() {
  // Reflect chip active states
  document.querySelectorAll('[data-type]').forEach(c => {
    c.classList.toggle('active', state.filters.types.has(c.dataset.type));
  });
  document.querySelectorAll('[data-lang]').forEach(c => {
    c.classList.toggle('active', state.filters.langs.has(c.dataset.lang));
  });
  document.querySelector('[data-sanctioned="1"]').classList.toggle('active', state.filters.onlySanctioned);

  const filtered = sortEntities(applyFilters(state.entities));
  const relChip = document.querySelector('[data-has-relations="1"]');
  if (relChip) relChip.classList.toggle('active', state.filters.hasRelations);
  document.getElementById('filter-status').textContent =
    filtered.length === state.entities.length
      ? `${filtered.length} ${u('entities')}`
      : `${filtered.length} / ${state.entities.length} ${u('entities')}`;

  renderList(filtered);
  renderDetail();
  writeUrlState();
}

function renderList(entities) {
  const pane = document.getElementById('list-pane');
  if (!entities.length) {
    pane.innerHTML = `<div class="list-empty">${u('none')}</div>`;
    return;
  }
  // On limite l'affichage initial pour les perfs (mais le scroll va bien jusqu'à 5000)
  const max = 500;
  const slice = entities.slice(0, max);
  pane.innerHTML = slice.map(e => {
    const langPills = Object.keys(e.langs || {})
      .sort()
      .map(l => `<span class="lang-pill">${escapeHtml(l)}</span>`)
      .join('');
    const isSelected = e.key === state.selectedKey;
    const typeClass = e.type === 'PERSON' ? 'person' : 'org';
    const typeLetter = e.type === 'PERSON' ? 'P' : 'O';
    const sanctionFlag = sanctionsByKey[e.key]
      ? `<span class="sanction-flag">● ${LANG === 'en' ? 'sanctioned' : 'sanctionnée'}</span>` : '';
    return `<div class="entity-row${isSelected ? ' selected' : ''}" data-key="${escapeHtml(e.key)}">
      <div class="entity-type-badge ${typeClass}" title="${e.type}">${typeLetter}</div>
      <div class="entity-main">
        <div class="entity-name">${escapeHtml(displayName(e))}</div>
        <div class="entity-meta">
          <span>${e.type === 'PERSON' ? u('person') : u('org')}</span>
          ${e.first_seen ? `<span>${e.first_seen.slice(0,4)}${e.last_seen && e.last_seen.slice(0,4) !== e.first_seen.slice(0,4) ? '–' + e.last_seen.slice(0,4) : ''}</span>` : ''}
          ${sanctionFlag}
        </div>
      </div>
      <div class="entity-langs">${langPills}</div>
      <div class="entity-count">${e.count}</div>
    </div>`;
  }).join('') + (entities.length > max
    ? `<div class="list-empty">Plus de ${max} entités. Affine la recherche pour voir le reste.</div>`
    : '');
  pane.querySelectorAll('.entity-row').forEach(row => {
    row.addEventListener('click', () => {
      state.selectedKey = row.dataset.key;
      if (window.track) window.track('Fiche', row.dataset.key);
      render();
      // Sur mobile, afficher le detail-pane
      document.getElementById('detail-pane').classList.add('open');
    });
  });
}

function renderDetail() {
  const pane = document.getElementById('detail-pane');
  const ent = state.entities.find(e => e.key === state.selectedKey);
  if (!ent) {
    pane.classList.add('empty');
    pane.classList.remove('open');
    pane.innerHTML = `<div class="detail-empty-text">${u('pick')}</div>`;
    return;
  }
  pane.classList.remove('empty');

  // Articles enrichis (titre, date, catégorie, langue, url) via articlesById
  const articles = (ent.articles || [])
    .map(id => articlesById[id])
    .filter(Boolean)
    .sort((a, b) => b.date.localeCompare(a.date));

  // Lieux co-mentionnés
  const coPlaces = ent.co_places || [];
  // Entités co-mentionnées
  const coEntities = ent.co_entities || [];

  const langPills = Object.entries(ent.langs || {})
    .sort((a,b) => b[1]-a[1])
    .map(([l, c]) => `<span class="lang-pill">${escapeHtml(l)} · ${c}</span>`)
    .join(' ');

  const dateRange = ent.first_seen
    ? (ent.first_seen === ent.last_seen
        ? formatDate(ent.first_seen)
        : `${formatDate(ent.first_seen)} → ${formatDate(ent.last_seen)}`)
    : '—';

  pane.innerHTML = `
    <button class="detail-back" id="detail-back">${u('back')}</button>
    <div class="detail-inner">
      <div class="detail-eyebrow">${ent.type === 'PERSON' ? u('person') : u('org')}</div>
      <h1 class="detail-name">${escapeHtml(displayName(ent))}</h1>

      <div class="detail-stats">
        <div>
          <div class="detail-stat-num">${ent.count}</div>
          <div class="detail-stat-label">${u('mentions')}</div>
        </div>
        <div>
          <div class="detail-stat-num">${(coPlaces).length}</div>
          <div class="detail-stat-label">${u('places')}</div>
        </div>
        <div>
          <div class="detail-stat-num">${coEntities.length}</div>
          <div class="detail-stat-label">${u('ents')}</div>
        </div>
        <div style="flex:1"></div>
        <div style="text-align:right">
          <div class="detail-stat-label" style="margin-bottom:4px">${u('period')}</div>
          <div style="font-family:var(--mono);font-size:12px;color:var(--text-dim)">${dateRange}</div>
        </div>
      </div>

      ${(LANG === 'en' ? ent.notes_en : ent.notes) ? `
      <div class="detail-section">
        <div class="detail-section-title"${LANG === 'en' ? ' title="Translated from the French editorial note"' : ''}>${LANG === 'en' ? 'Editorial note' : 'Note éditoriale'}</div>
        <div class="detail-notes">${escapeHtml(LANG === 'en' ? ent.notes_en : ent.notes)}</div>
      </div>` : ''}

      ${(() => {
        const sum = entitySummaries[ent.key];
        if (!sum) return '';
        // Récupère le résumé dans la langue active, fallback sur l'autre
        const text = sum[LANG] || sum.fr || sum.en;
        if (!text) return '';
        const label = LANG === 'en' ? 'AI-generated summary' : 'Synthèse générée par IA';
        return `
        <div class="detail-section">
          <div class="detail-section-title">${label}</div>
          <div class="detail-summary">${escapeHtml(text)}</div>
        </div>`;
      })()}

      ${(() => {
        const old = delistedByKey[ent.key];
        if (!old || sanctionsByKey[ent.key]) return '';
        const en = LANG === 'en';
        const lists = [...new Set((old.matches || []).flatMap(m => m.datasets || []))];
        return `
        <div class="detail-section">
          <div class="detail-section-title">${en ? 'Formerly sanctioned' : 'Anciennement sanctionné(e)'}</div>
          <div class="sanction-delisted">
            ${en ? 'No longer on any sanctions list tracked by OpenSanctions' : 'Ne figure plus sur aucune liste de sanctions suivie par OpenSanctions'}
            ${old.since ? `(${en ? 'noted on' : 'constaté le'} ${escapeHtml(old.since)})` : ''}.
            ${lists.length ? `<br>${en ? 'Last known lists' : 'Dernières listes connues'} : ${lists.map(escapeHtml).join(', ')}` : ''}
          </div>
          <div class="sanction-source">${en ? 'Source' : 'Source'} : <a href="https://www.opensanctions.org/" target="_blank" rel="noopener">OpenSanctions</a> (CC BY-NC 4.0)</div>
        </div>`;
      })()}

      ${(() => {
        const sanc = sanctionsByKey[ent.key];
        if (!sanc) return '';
        const en = LANG === 'en';
        return `
        <div class="detail-section">
          <div class="detail-section-title">${en ? 'Sanctions' : 'Sanctions'}</div>
          <div class="sanction-list">
            ${sanc.matches.map(m => `
              <a class="sanction-card" href="${escapeHtml(m.url)}" target="_blank" rel="noopener">
                <div class="sanction-card-name">${escapeHtml(m.name)}</div>
                <div class="sanction-card-lists">${(m.datasets || []).map(escapeHtml).join('<br>')}</div>
              </a>`).join('')}
          </div>
          <div class="sanction-source">
            ${en ? 'Source' : 'Source'} : <a href="https://www.opensanctions.org/" target="_blank" rel="noopener">OpenSanctions</a>
            (CC BY-NC 4.0)${sanctionsMeta.generated ? ` · ${en ? 'checked' : 'vérifié le'} ${escapeHtml(sanctionsMeta.generated)}` : ''}
          </div>
        </div>`;
      })()}

      ${renderExternal(ent)}

      ${langPills ? `
      <div class="detail-section">
        <div class="detail-section-title">${u('langs')}</div>
        ${langPills}
      </div>` : ''}

      ${renderEgoGraph(ent)}

      ${(ent.relations || []).length ? `
      <div class="detail-section">
        <div class="detail-section-title" title="${escapeHtml(u('relHint'))}">${u('relations')}</div>
        ${relationYearSelect(ent.relations)}
        <ul class="relations-list">
          ${ent.relations.slice().sort((x, y) => x.type.localeCompare(y.type) || (y.start || y.end || '').localeCompare(x.start || x.end || '') || x.other_name.localeCompare(y.other_name)).map(r => {
            const T = (state.meta.relation_types || {})[r.type] || {};
            const verb = r.dir === 'out' ? (T[LANG] || T.fr || r.type) : (T[LANG + '_inv'] || T.fr_inv || r.type);
            const otherEnt = state.entities.find(x => x.key === r.other);
            const otherName = (LANG === 'en' && r.other_name_en) || r.other_name;
            const [lo, hi] = relationYears(r);
            return `<li class="relation" data-lo="${lo ?? ''}" data-hi="${hi ?? ''}">
              <span class="relation-verb">${escapeHtml(verb)}</span>
              <button class="related-pill entity" data-type="${otherEnt ? otherEnt.type : 'ORG'}" data-jump-key="${escapeHtml(r.other)}">${escapeHtml(otherName)}</button>
              ${relationPeriodLabel(r) ? `<span class="relation-period" title="${escapeHtml(r.period || '')}">${escapeHtml(relationPeriodLabel(r))}</span>` : ''}
              <details class="relation-source">
                <summary>${u('source')} : ${escapeHtml(r.article_title || r.article)}${r.page ? `, p. ${escapeHtml(String(r.page))}` : r.from ? (LANG === 'en' ? ' (PDF report)' : ' (rapport PDF)') : ''}</summary>
                <blockquote>${escapeHtml(r.evidence)}</blockquote>
                ${r.book ? `<span class="relation-book">${LANG === 'en' ? 'Book (not published online)' : 'Livre (non publié en ligne)'}</span>` : r.article_url ? `<a href="${escapeHtml(r.article_url)}" target="_blank" rel="noopener">${LANG === 'en' ? 'Read the investigation' : 'Lire l\'enquête'} →</a>` : ''}
              </details>
            </li>`;
          }).join('')}
        </ul>
      </div>` : ''}

      ${coPlaces.length ? `
      <div class="detail-section">
        <div class="detail-section-title">${u('coPlaces')}</div>
        <div class="related-pills">
          ${coPlaces.slice(0, 20).map(cp => `
            <a class="related-pill" href="../#place=${encodeURIComponent(cp.place_id || '')}" target="_blank" rel="noopener">
              ${escapeHtml((LANG === 'en' && cp.place_en) || cp.place)}
              <span class="count">${cp.count}</span>
            </a>
          `).join('')}
        </div>
      </div>` : ''}

      ${coEntities.length ? `
      <div class="detail-section">
        <div class="detail-section-title">${u('coEnts')}</div>
        <div class="related-pills">
          ${coEntities.slice(0, 15).map(ce => {
            const otherEnt = state.entities.find(x => x.key === ce.key);
            const otherType = otherEnt ? otherEnt.type : 'PERSON';
            return `<button class="related-pill entity" data-type="${otherType}" data-jump-key="${escapeHtml(ce.key)}">
              ${escapeHtml(displayName(otherEnt) || ce.name)}
              <span class="count">${ce.count}</span>
            </button>`;
          }).join('')}
        </div>
      </div>` : ''}

      <div class="detail-section">
        <div class="detail-section-title">${articles.length} ${articles.length === 1 ? u('inv1') : u('invN')}</div>
        <div class="detail-articles">
          ${articles.map(a => `
            ${(() => {
              // Rapport de l'ONU : PDF ouvert à la première page où l'acteur apparaît
              const un = a.source && a.source.type === 'onu';
              const pp = un ? ((a.source.entity_pages || {})[ent.key] || []) : [];
              const href = un ? (a.source.pdf || a.url) + (pp.length ? `#page=${pp[0]}` : '') : a.url;
              const extra = un ? ` · ${escapeHtml(a.source.symbol || '')}${pp.length ? ` · p. ${pp.join(', ')}` : ''}` : '';
              return `<a class="article-card" href="${escapeHtml(href)}" target="_blank" rel="noopener">
              <div class="article-meta">
                <span class="article-category">${escapeHtml(a.category || '—')}</span>
                <span>${formatDate(a.date)} · ${escapeHtml((a.lang || '').toUpperCase())}${extra}</span>`;
            })()}
              </div>
              <div class="article-title">${escapeHtml(a.title || '(sans titre)')}</div>
            </a>
          `).join('')}
        </div>
      </div>

      <div class="detail-actions">
        <button class="action-btn primary" id="action-print">${u('print')}</button>
        <button class="action-btn" id="action-ftm" title="${escapeHtml(u('ftmHint'))}">${u('ftm')}</button>
        <button class="action-btn" id="action-copy">${u('copy')}</button>
      </div>
    </div>
  `;

  // Wire actions
  document.getElementById('action-print').addEventListener('click', () => {
    // À l'impression, les passages sources des relations sont dépliés
    document.querySelectorAll('.detail-pane details').forEach(d => d.setAttribute('open', ''));
    window.print();
  });
  document.getElementById('action-ftm').addEventListener('click', () => exportEntityFtm(ent));
  document.getElementById('action-copy').addEventListener('click', () => {
    const url = `${window.location.origin}${window.location.pathname}#entity=${encodeURIComponent(ent.key)}`;
    navigator.clipboard.writeText(url).then(() => {
      const btn = document.getElementById('action-copy');
      const original = btn.textContent;
      btn.textContent = u('copied');
      setTimeout(() => { btn.textContent = original; }, 1500);
    }).catch(() => {});
  });
  document.getElementById('detail-back').addEventListener('click', () => {
    pane.classList.remove('open');
  });
  pane.querySelectorAll('[data-jump-key]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.selectedKey = btn.dataset.jumpKey;
      render();
      pane.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
}

// ============================================================
// HELPERS
// ============================================================
function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const monthsFR = ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUIN', 'JUIL', 'AOÛT', 'SEPT', 'OCT', 'NOV', 'DÉC'];
function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  if (!y || !m) return iso;
  const monthIdx = parseInt(m, 10) - 1;
  const month = monthsFR[monthIdx] || m;
  return `${parseInt(d || '1', 10)} ${month} ${y}`;
}

// ============================================================
// URL STATE SYNC (lecture / écriture pour permaliens)
// ============================================================
function readUrlState() {
  // Hash : entity sélectionnée (utilise # pour ne pas casser le partage)
  const params = new URLSearchParams(window.location.hash.slice(1));
  if (params.has('entity')) {
    state.selectedKey = params.get('entity');
  }
  // Query string : filtres
  const qparams = new URLSearchParams(window.location.search);
  if (qparams.has('type')) {
    qparams.get('type').split(',').forEach(t => {
      if (t === 'PERSON' || t === 'ORG') state.filters.types.add(t);
    });
  }
  if (qparams.has('lang')) {
    qparams.get('lang').split(',').forEach(l => {
      if (l) state.filters.langs.add(l);
    });
  }

  if (qparams.get('sanctioned') === '1') {
    state.filters.onlySanctioned = true;
  }
  if (qparams.has('q')) {
    state.filters.search = qparams.get('q').toLowerCase();
  }
}

function writeUrlState() {
  const qparams = new URLSearchParams();
  if (state.filters.types.size) {
    qparams.set('type', [...state.filters.types].join(','));
  }
  if (state.filters.langs.size) {
    qparams.set('lang', [...state.filters.langs].join(','));
  }

  if (state.filters.onlySanctioned) {
    qparams.set('sanctioned', '1');
  }
  if (state.filters.search) {
    qparams.set('q', state.filters.search);
  }
  const search = qparams.toString();
  const hash = state.selectedKey ? `#entity=${encodeURIComponent(state.selectedKey)}` : '';
  const newUrl = window.location.pathname
    + (search ? '?' + search : '')
    + hash;
  // Évite les history.pushState qui spam l'historique du browser
  window.history.replaceState(null, '', newUrl);
}

// ============================================================
// LANGUAGE SWITCH (synchronisé avec la carte via localStorage)
// ============================================================
// ─── Période des relations (dates de début / fin calculées par scripts/build_relations.py) ───
const MONTHS_SHORT = {
  fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
function fmtPartialDate(d) {
  if (!d) return '';
  const [y, m] = d.split('-');
  return m ? `${MONTHS_SHORT[LANG === 'en' ? 'en' : 'fr'][+m - 1]} ${y}` : y;
}
function relationPeriodLabel(r) {
  const en = LANG === 'en';
  const s = r.start, e = r.end;
  if (s && e) return s === e ? fmtPartialDate(s) : `${fmtPartialDate(s)} – ${fmtPartialDate(e)}`;
  if (s) return (r.ongoing ? (en ? 'since ' : 'depuis ') : (en ? 'from ' : 'à partir de ')) + fmtPartialDate(s);
  if (e) return (en ? 'until ' : (e.length === 4 ? 'jusqu\'en ' : 'jusqu\'à ')) + fmtPartialDate(e);
  return r.period || '';   // période sans date (texte libre, en français)
}
// Années couvertes par une relation : [début, fin] (null = inconnu)
function relationYears(r) {
  const now = new Date().getFullYear();
  const lo = r.start ? +r.start.slice(0, 4) : null;
  let hi = r.end ? +r.end.slice(0, 4) : null;
  if (!r.end && r.start) hi = (r.ongoing || r.start !== r.end) ? now : lo;
  return [lo, hi];
}
function relationYearSelect(rels) {
  const dated = rels.map(relationYears).filter(([lo, hi]) => lo != null || hi != null);
  if (rels.length < 4 || dated.length < 2) return '';
  const lows = dated.map(([lo, hi]) => lo ?? hi), highs = dated.map(([lo, hi]) => hi ?? lo);
  const min = Math.min(...lows), max = Math.max(...highs);
  if (max - min > 40) return '';
  const years = [];
  for (let y = max; y >= min; y--) years.push(y);
  const en = LANG === 'en';
  return `<label class="relation-year">${en ? 'Situation in' : 'Situation en'}
    <select data-relation-year>
      <option value="">${en ? 'all periods' : 'toutes les périodes'}</option>
      ${years.map(y => `<option value="${y}">${y}</option>`).join('')}
    </select></label>`;
}
// Filtre « Situation en <année> » : ne garde que les relations attestées cette année-là
document.addEventListener('change', ev => {
  const sel = ev.target.closest && ev.target.closest('[data-relation-year]');
  if (!sel) return;
  const y = sel.value ? +sel.value : null;
  const list = sel.closest('.detail-section').querySelector('.relations-list');
  let shown = 0;
  list.querySelectorAll('.relation').forEach(li => {
    const lo = li.dataset.lo === '' ? null : +li.dataset.lo;
    const hi = li.dataset.hi === '' ? null : +li.dataset.hi;
    const ok = y == null || ((lo != null || hi != null) && (lo == null || lo <= y) && (hi == null || y <= hi));
    li.hidden = !ok;
    if (ok) shown++;
  });
  let note = list.parentElement.querySelector('.relation-year-empty');
  if (!shown && y != null) {
    if (!note) { note = document.createElement('div'); note.className = 'relation-year-empty'; list.after(note); }
    note.textContent = LANG === 'en' ? `No dated relation for ${y}.` : `Aucune relation datée en ${y}.`;
  } else if (note) note.remove();
});

function applyLanguageSwitch() {
  // Met à jour les boutons du switch
  document.querySelectorAll('[data-set-lang]').forEach(b => {
    b.classList.toggle('active', b.dataset.setLang === LANG);
  });

  // Met à jour le label "Carte" en EN
  const mapLabel = document.getElementById('header-link-map-label');
  if (mapLabel) mapLabel.textContent = LANG === 'en' ? 'Map' : 'Carte';
  const dataLabel = document.getElementById('header-link-data-label');
  if (dataLabel) dataLabel.textContent = LANG === 'en' ? 'Data' : 'Données';
  const statusLabel = document.getElementById('header-link-status-label');
  if (statusLabel) statusLabel.textContent = LANG === 'en' ? 'Status' : 'État';
  const dataLink = document.getElementById('header-link-data');
  if (dataLink) dataLink.title = LANG === 'en'
    ? 'Entities, investigations and validated relations in FollowTheMoney format (Aleph, OpenSanctions)'
    : 'Entités, enquêtes et relations validées au format FollowTheMoney (Aleph, OpenSanctions)';

  // Place les chips Type/Statut en EN si besoin (basique, pour le switch initial)
  document.querySelectorAll('.filter-label').forEach(el => {
    const txt = el.textContent.trim();
    if (LANG === 'en') {
      if (txt === 'Type') el.textContent = 'Type';
      else if (txt === 'Langue') el.textContent = 'Language';
      else if (txt === 'Statut') el.textContent = 'Status';
    } else {
      if (txt === 'Type') el.textContent = 'Type';
      else if (txt === 'Language') el.textContent = 'Langue';
      else if (txt === 'Status') el.textContent = 'Statut';
    }
  });

  // Tri et filtre « Avec relations »
  const sortLabel = document.getElementById('sort-label');
  if (sortLabel) sortLabel.textContent = u('sort');
  const relLabel = document.getElementById('relations-chip-label');
  if (relLabel) relLabel.textContent = u('withRelations');
  const sortSel = document.getElementById('sort-select');
  if (sortSel) {
    const lab = { count: 'sortCount', alpha: 'sortAlpha', recent: 'sortRecent', sanctioned: 'sortSanctioned', relations: 'sortRelations' };
    [...sortSel.options].forEach(o => { o.textContent = u(lab[o.value]); });
  }

  // Libellés des chips de type et du champ de recherche
  document.querySelectorAll('[data-type] > span:first-child').forEach(el => {
    const chip = el.parentElement;
    if (chip.classList.contains('chip')) el.textContent = chip.dataset.type === 'PERSON' ? u('persons') : u('orgs');
  });
  const searchEl = document.getElementById('search-input');
  if (searchEl) searchEl.placeholder = u('search');

  // Mémorise dans localStorage (sera lu par la carte)
  try { localStorage.setItem('inpact_lang', LANG); } catch (e) {}

  // Document lang attribute
  document.documentElement.lang = LANG;
}

function setupLanguageSwitch() {
  document.querySelectorAll('[data-set-lang]').forEach(btn => {
    btn.addEventListener('click', () => {
      LANG = btn.dataset.setLang;
      applyLanguageSwitch();
      render();  // re-render pour mettre à jour les résumés
    });
  });
  applyLanguageSwitch();
}

// ============================================================
// BOOT
// ============================================================
readUrlState();
setupLanguageSwitch();
loadAll();


// ─── Export FollowTheMoney d'une fiche ───────────────────────────────────────
// Reprend export/mapaeow.ftm.json (généré à chaque run) et n'en garde que l'acteur, ses
// relations validées, les entités et enquêtes qu'elles relient, et ses mentions.
async function sha1Hex(s) {
  const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function exportEntityFtm(ent) {
  const btn = document.getElementById('action-ftm');
  try {
    const myId = 'aeow-' + (await sha1Hex('entity|' + ent.key)).slice(0, 20);
    const text = await fetch('../export/mapaeow.ftm.json', { cache: 'no-store' }).then(r => r.text());
    const rows = text.split('\n').filter(Boolean).map(l => JSON.parse(l));
    const byId = Object.fromEntries(rows.map(r => [r.id, r]));
    const refs = r => Object.values(r.properties || {}).flat().filter(v => typeof v === 'string' && v.startsWith('aeow-'));
    const keep = new Set([myId]);
    rows.forEach(r => { if (r.id !== myId && refs(r).includes(myId)) { keep.add(r.id); refs(r).forEach(x => keep.add(x)); } });
    const out = [...keep].map(id => byId[id]).filter(Boolean);
    if (!out.length) throw new Error('absent');
    const blob = new Blob([out.map(r => JSON.stringify(r)).join('\n') + '\n'], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${ent.key.replace(/[^\w-]+/g, '-')}.ftm.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch (e) {
    if (btn) btn.textContent = LANG === 'en' ? 'Not available yet' : 'Pas encore disponible';
  }
}

// Pied de page imprimé : source, adresse et date
window.addEventListener('beforeprint', () => {
  let f = document.getElementById('print-footer');
  if (!f) { f = document.createElement('div'); f.id = 'print-footer'; f.className = 'print-footer'; document.body.appendChild(f); }
  const d = new Date().toLocaleDateString(LANG === 'en' ? 'en-GB' : 'fr-FR');
  f.textContent = `${u('printFooter')} — ${location.href} — ${u('printDate')} ${d}`;
});


// ─── Autres bases publiques (Wikidata, War & Sanctions, ICIJ Offshore Leaks) ─────────────
// Seules les correspondances vérifiées à la main (curation/external_curation.json) sont là.
function renderExternal(ent) {
  const x = externalByKey[ent.key] || {};
  const eg = egrulByKey[ent.key] || [];
  if (!Object.keys(x).length && !eg.length) return '';
  const en = LANG === 'en';
  const fmtD = d => d && d.length === 10 ? new Date(d + 'T12:00:00').toLocaleDateString(en ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : (d || '');
  const blocks = [];
  (x.wikidata || []).forEach(m => {
    const desc = (en && m.description_en) || m.description || '';
    const born = m.birth ? `${en ? 'born' : 'né(e) le'} ${fmtD(m.birth)}` : (m.inception ? `${en ? 'founded' : 'fondé(e)'} ${fmtD(m.inception)}` : '');
    const wiki = [m.wiki_fr && !en ? ['Wikipédia', m.wiki_fr] : null, m.wiki_en ? ['Wikipedia (en)', m.wiki_en] : null, m.wiki_fr && en ? ['Wikipédia (fr)', m.wiki_fr] : null].filter(Boolean);
    blocks.push(`<div class="ext-card">
      <div class="ext-src">Wikidata</div>
      <a class="ext-name" href="${escapeHtml(m.url)}" target="_blank" rel="noopener">${escapeHtml(m.label || m.id)} <span class="ext-id">${escapeHtml(m.id)}</span></a>
      ${desc || born ? `<div class="ext-desc">${escapeHtml([desc, born].filter(Boolean).join(' · '))}</div>` : ''}
      ${wiki.length ? `<div class="ext-links">${wiki.map(([l, h]) => `<a href="${escapeHtml(h)}" target="_blank" rel="noopener">${l}</a>`).join(' · ')}</div>` : ''}
    </div>`);
  });
  (x.war || []).forEach(m => {
    blocks.push(`<div class="ext-card">
      <div class="ext-src">War &amp; Sanctions · ${en ? 'Ukrainian Defence Intelligence' : 'renseignement militaire ukrainien'}</div>
      <a class="ext-name" href="${escapeHtml(m.url)}" target="_blank" rel="noopener">${escapeHtml(m.name)}</a>
      ${(m.notes || []).length ? `<div class="ext-desc">${escapeHtml(m.notes.join(' · ').slice(0, 280))}</div>` : ''}
    </div>`);
  });
  eg.forEach(r => {
    const verb = { dirige: en ? 'director' : 'dirigeant', actionnaire_de: en ? 'shareholder' : 'actionnaire' };
    const ppl = (r.linked || []).map(p => `<button class="related-pill entity" data-type="${p.schema === 'Person' ? 'PERSON' : 'ORG'}" data-jump-key="${escapeHtml(p.key)}">${escapeHtml(p.index_name)}</button> (${verb[p.role] || p.role}${p.start ? `, ${escapeHtml(p.start)}` : ''}${p.end ? ` → ${escapeHtml(p.end)}` : ''})`);
    blocks.push(`<div class="ext-card">
      <div class="ext-src">${en ? 'Russian company register (EGRUL)' : 'Registre russe des sociétés (EGRUL)'}</div>
      <a class="ext-name" href="${escapeHtml(r.url)}" target="_blank" rel="noopener">${escapeHtml(r.caption || r.id)}</a>
      <div class="ext-desc">${[r.ogrn ? `OGRN ${escapeHtml(r.ogrn)}` : '', r.inn ? `INN ${escapeHtml(r.inn)}` : '', r.status ? escapeHtml(r.status) : ''].filter(Boolean).join(' · ')}</div>
      ${ppl.length ? `<div class="ext-desc">${en ? 'In the index' : 'Dans l’index'} : ${ppl.join(', ')}</div>` : ''}
    </div>`);
  });
  (x.offshore || []).forEach(m => {
    const bits = [m.leak, m.jurisdiction, m.incorporation ? `${en ? 'incorporated' : 'créée'} ${m.incorporation}` : ''].filter(Boolean);
    blocks.push(`<div class="ext-card">
      <div class="ext-src">ICIJ Offshore Leaks</div>
      <a class="ext-name" href="${escapeHtml(m.url)}" target="_blank" rel="noopener">${escapeHtml(m.name)}</a>
      ${bits.length ? `<div class="ext-desc">${escapeHtml(bits.join(' · '))}</div>` : ''}
    </div>`);
  });
  const notes = [];
  if (x.war) notes.push(en ? 'War & Sanctions lists people and companies that support the war, sanctioned or not.' : 'War & Sanctions recense des personnes et sociétés qui soutiennent la guerre, sanctionnées ou non.');
  if (x.offshore) notes.push(en ? 'Appearing in the ICIJ Offshore Leaks database does not imply illegal conduct.' : 'Figurer dans la base Offshore Leaks de l’ICIJ ne signifie pas une activité illégale.');
  return `
    <div class="detail-section">
      <div class="detail-section-title">${en ? 'Other databases' : 'Autres bases'}</div>
      <div class="ext-list">${blocks.join('')}</div>
      <div class="sanction-source">${notes.map(escapeHtml).join(' ')}
        ${en ? 'Checked by hand. Sources' : 'Correspondances vérifiées à la main. Sources'} :
        ${x.wikidata ? 'Wikidata (CC0)' : ''}${eg.length ? `${x.wikidata ? ', ' : ''}EGRUL via OpenSanctions (CC BY-NC 4.0)` : ''}${x.war ? ', <a href="https://war-sanctions.gur.gov.ua/en" target="_blank" rel="noopener">War &amp; Sanctions</a> via OpenSanctions (CC BY-NC 4.0)' : ''}${x.offshore ? ', <a href="https://offshoreleaks.icij.org/" target="_blank" rel="noopener">ICIJ Offshore Leaks</a> (ODbL)' : ''}.
      </div>
    </div>`;
}


// ─── Réseau de l'acteur (graphe en étoile, généré pour chaque fiche) ────────────────────
// Au centre l'acteur ; premier cercle : les relations validées (trait plein, flèche dans le
// sens de la relation) ; second cercle, en retrait : les entités souvent citées avec lui
// sans relation établie (pointillés). Les relations validées entre voisins sont aussi
// tracées, pour voir les liens du réseau. Clic sur un nœud : sa fiche.
let entByKeyCache = null;
function entByKey(k) {
  if (!entByKeyCache || entByKeyCache._n !== state.entities.length) {
    entByKeyCache = Object.fromEntries(state.entities.map(e => [e.key, e]));
    entByKeyCache._n = state.entities.length;
  }
  return entByKeyCache[k];
}
function relVerb(r) {
  const T = (state.meta.relation_types || {})[r.type] || {};
  return r.dir === 'out' ? (T[LANG] || T.fr || r.type) : (T[LANG + '_inv'] || T.fr_inv || r.type);
}
function renderEgoGraph(ent) {
  const rels = ent.relations || [];
  const co = (ent.co_entities || []);
  if (rels.length + co.length < 2) return '';
  const en = LANG === 'en';
  const nm = e => (en && e && e.name_en) || (e && e.name) || '';
  // Voisins : relations (par entité), puis co-mentions sans relation
  const ring1 = new Map();
  rels.forEach(r => {
    const n = ring1.get(r.other) || { key: r.other, name: (en && r.other_name_en) || r.other_name, rels: [] };
    n.rels.push(r);
    ring1.set(r.other, n);
  });
  const MAX1 = 16, MAX2 = 10;
  const r1 = [...ring1.values()].sort((a, b) => b.rels.length - a.rels.length).slice(0, MAX1);
  const r2 = co.filter(c => !ring1.has(c.key) && c.key !== ent.key).slice(0, MAX2)
    .map(c => ({ key: c.key, name: nm(entByKey(c.key)) || c.name, count: c.count }));
  const W = 640, H = r2.length ? 500 : 420, cx = W / 2, cy = H / 2;
  const R1 = r2.length ? 150 : 165, R2 = 228;
  const pos = {};
  pos[ent.key] = [cx, cy];
  r1.forEach((n, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / r1.length; pos[n.key] = [cx + R1 * 1.25 * Math.cos(a), cy + R1 * 0.95 * Math.sin(a)]; });
  r2.forEach((n, i) => { const a = -Math.PI / 2 + (i + 0.5) * 2 * Math.PI / r2.length; pos[n.key] = [cx + R2 * 1.22 * Math.cos(a), cy + R2 * 0.95 * Math.sin(a)]; });
  const typeOf = k => (entByKey(k) || {}).type || 'ORG';
  const esc = escapeHtml;
  const short = s => (s || '').length > 24 ? s.slice(0, 22) + '…' : (s || '');
  // Arêtes entre voisins du premier cercle (relations validées entre eux)
  const inRing = new Set(r1.map(n => n.key));
  const lateral = [];
  r1.forEach(n => {
    ((entByKey(n.key) || {}).relations || []).forEach(r => {
      if (r.dir === 'out' && inRing.has(r.other) && r.other !== n.key) lateral.push([n.key, r.other, relVerb(r)]);
    });
  });
  const edge = (a, b, cls, title, arrow) => {
    const [x1, y1] = pos[a], [x2, y2] = pos[b];
    // raccourcit pour ne pas recouvrir les nœuds
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
    const s = 14 / L, e = 1 - 14 / L;
    return `<line class="eg-edge ${cls}" x1="${(x1 + dx * s).toFixed(1)}" y1="${(y1 + dy * s).toFixed(1)}" x2="${(x1 + dx * e).toFixed(1)}" y2="${(y1 + dy * e).toFixed(1)}"${arrow ? ' marker-end="url(#eg-arrow)"' : ''}><title>${esc(title)}</title></line>`;
  };
  const edges = [];
  r2.forEach(n => edges.push(edge(ent.key, n.key, 'eg-co', `${nm(ent)} — ${n.name} : ${en ? 'cited together in' : 'cités ensemble dans'} ${n.count} ${en ? 'investigations' : 'enquêtes'}`, false)));
  lateral.forEach(([a, b, v]) => edges.push(edge(a, b, 'eg-lat', `${nm(entByKey(a))} ${v} ${nm(entByKey(b))}`, true)));
  r1.forEach(n => {
    const verbs = [...new Set(n.rels.map(relVerb))];
    const out = n.rels.some(r => r.dir === 'out');
    const title = n.rels.map(r => r.dir === 'out' ? `${nm(ent)} ${relVerb(r)} ${n.name}` : `${n.name} ${relVerb({ ...r, dir: 'out' })} ${nm(ent)}`).join('\n');
    edges.push(out ? edge(ent.key, n.key, 'eg-rel', title, true) : edge(n.key, ent.key, 'eg-rel', title, true));
    const [x1, y1] = pos[ent.key], [x2, y2] = pos[n.key];
    // Verbe près du voisin (aux deux tiers du trait), pour que les libellés ne s'empilent pas au centre
    edges.push(`<text class="eg-verb" x="${(x1 + (x2 - x1) * 0.64).toFixed(1)}" y="${(y1 + (y2 - y1) * 0.64 - 4).toFixed(1)}">${esc(short(verbs.join(' · ')))}</text>`);
  });
  const node = (k, name, ring, extra = '') => {
    const [x, y] = pos[k];
    const t = typeOf(k);
    const sanc = sanctionsByKey[k] ? ' eg-sanctioned' : '';
    const anchor = x < cx - 8 ? 'end' : x > cx + 8 ? 'start' : 'middle';
    const lx = anchor === 'end' ? x - 12 : anchor === 'start' ? x + 12 : x;
    const ly = anchor === 'middle' ? (y < cy ? y - 14 : y + 22) : y + 4;
    const rad = ring === 0 ? 13 : ring === 1 ? 8 : 5.5;
    return `<g class="eg-node eg-ring${ring} eg-${t === 'PERSON' ? 'person' : 'org'}${sanc}"${ring ? ` data-jump-key="${esc(k)}" tabindex="0" role="button"` : ''}>
      <title>${esc(name)}${sanctionsByKey[k] ? (en ? ' · sanctioned' : ' · sanctionné(e)') : ''}${extra}</title>
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad}"/>
      <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${ring === 0 ? 'middle' : anchor}"${ring === 0 ? ` dy="${-rad - 8}"` : ''}>${esc(short(name))}</text>
    </g>`;
  };
  const nodes = [
    ...r2.map(n => node(n.key, n.name, 2, ` · ${n.count} ${en ? 'shared investigations' : 'enquêtes communes'}`)),
    ...r1.map(n => node(n.key, n.name, 1)),
    node(ent.key, nm(ent), 0),
  ];
  const more = ring1.size - r1.length;
  return `
    <div class="detail-section">
      <div class="detail-section-title">${en ? 'Network' : 'Réseau'}</div>
      <svg class="ego-graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc((en ? 'Network of ' : 'Réseau de ') + nm(ent))}">
        <defs><marker id="eg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z"/></marker></defs>
        <g class="eg-edges">${edges.join('')}</g>
        <g class="eg-nodes">${nodes.join('')}</g>
      </svg>
      <div class="eg-legend">
        <span><i class="eg-l-rel"></i>${en ? 'relation established by an investigation' : 'relation établie par une enquête'}</span>
        <span><i class="eg-l-co"></i>${en ? 'cited together' : 'cités ensemble'}</span>
        <span><i class="eg-l-p"></i>${en ? 'person' : 'personne'}</span>
        <span><i class="eg-l-o"></i>${en ? 'organisation' : 'organisation'}</span>
        <span><i class="eg-l-s"></i>${en ? 'sanctioned' : 'sanctionné'}</span>
        ${more > 0 ? `<span>+${more} ${en ? 'more relations below' : 'autres relations ci-dessous'}</span>` : ''}
      </div>
    </div>`;
}
