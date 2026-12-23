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

// Listes reprises par OpenSanctions qui ne sont pas des sanctions au sens juridique
const OTHER_LIST_RE = /Screening List|End User|Entity List|Commodities|Denied Persons|Military|ESMA|Disqualified|Kleptocracy|Visa Restrictions|Blacklist|Terror|Exclusion|Politically Exposed|FinCEN|Investment Bans|Sanctions Map|War and Sanctions/i;
const isOtherList = d => OTHER_LIST_RE.test(d);
// Clé de fiche à partir d'un texte approché : sans accents ni ponctuation, puis distance d'édition ≤ 2
const normKey = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9а-я]+/g, ' ').trim();
function editDistance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
function resolveEntityKey(raw, entities) {
  const q = normKey(raw);
  if (!q) return null;
  const forms = e => [e.key, e.name, e.name_en, ...(e.aliases || [])].filter(Boolean).map(normKey);
  const exact = entities.find(e => forms(e).includes(q));
  if (exact) return exact.key;
  let best = null, bestD = 3;
  for (const e of entities) {
    for (const f of forms(e)) {
      const d = editDistance(q, f, 2);
      if (d < bestD || (d === bestD && best && e.count > best.count)) { best = e; bestD = d; }
    }
  }
  return best && bestD <= (q.length > 6 ? 2 : 1) ? best.key : null;
}

// Date AAAA, AAAA-MM ou AAAA-MM-JJ en toutes lettres (décès, relecture d'une note)
function fmtDeathDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  if (!m) return String(y);
  try {
    return new Date(Date.UTC(y, m - 1, d || 1)).toLocaleDateString(LANG === 'en' ? 'en-GB' : 'fr-FR',
      d ? { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' } : { month: 'long', year: 'numeric', timeZone: 'UTC' });
  } catch (_) { return iso; }
}
let sanctionsByKey = {};       // ../data/sanctions.json, uniquement status=confirmed
let delistedByKey = {};        // status=delisted : plus sur aucune liste (sanction levée)
let sanctionsMeta = {};
let reperes = [];             // ../curation/reperes.json : repères communs à la carte
let profilesByKey = {};        // ../data/profiles.json : identité Wikidata (naissance, fonctions, siège, site, logo…)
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
    const [entitiesResp, dataResp, summariesResp, sanctionsResp, externalResp, egrulResp, reperesResp, profilesResp] = await Promise.all([
      fetch('../data/entities.json').catch(() => null),
      fetch('../data/data.json').catch(() => null),
      fetch('../data/entity_summaries.json').catch(() => null),
      fetch('../data/sanctions.json').catch(() => null),
      fetch('../data/external.json').catch(() => null),
      fetch('../data/egrul.json').catch(() => null),
      fetch('../curation/reperes.json').catch(() => null),
      fetch('../data/profiles.json').catch(() => null),
    ]);
    if (!entitiesResp || !entitiesResp.ok) {
      throw new Error("data/entities.json introuvable. Lance d'abord scripts/pipeline.py.");
    }
    const entitiesData = await entitiesResp.json();
    state.entities = entitiesData.entities || [];
    // Lien vers une clé inconnue (faute de frappe, ancienne clé, nom affiché) : fiche la plus proche
    if (state.selectedKey && !state.entities.some(e => e.key === state.selectedKey)) {
      const k = resolveEntityKey(state.selectedKey, state.entities);
      if (k) {
        state.selectedKey = k;
        history.replaceState(null, '', `${location.pathname}${location.search}#entity=${encodeURIComponent(k)}`);
      }
    }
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
    if (profilesResp && profilesResp.ok) profilesByKey = (await profilesResp.json()).profiles || {};
    if (reperesResp && reperesResp.ok) reperes = (await reperesResp.json()).reperes || [];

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
      const haystack = (e.name + ' ' + (e.name_en || '') + ' ' + (e.aliases || []).join(' ') + ' ' + ((LANG === 'en' ? e.notes_en : e.notes) || '')).toLowerCase();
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
    return `<div class="entity-row${isSelected ? ' selected' : ''}" data-key="${escapeHtml(e.key)}" role="button" tabindex="0" aria-pressed="${isSelected}">
      <div class="entity-type-badge ${typeClass}" title="${e.type}">${typeLetter}</div>
      <div class="entity-main">
        <div class="entity-name">${escapeHtml(displayName(e))}${e.deceased ? ' <span class="deceased-mark" title="' + (LANG === 'en' ? 'Deceased' : 'Décédé(e)') + '">†</span>' : ''}</div>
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
    // Clavier : Entrée ou Espace ouvre la fiche
    row.addEventListener('keydown', ev => {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); row.click(); }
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
  // Une enquête et sa traduction ne comptent qu'une fois : on montre la version dans la langue
  // de la page (enquêtes en anglais sur la fiche anglaise), sinon celle qui existe
  if (!window.__byGroup) {
    window.__byGroup = {};
    Object.values(articlesById).forEach(a => { (window.__byGroup[a.group || a.id] ||= []).push(a); });
  }
  const seenGroups = new Set();
  const articles = (ent.articles || [])
    .map(id => articlesById[id])
    .filter(Boolean)
    .map(a => {
      const g = a.group || a.id;
      if (seenGroups.has(g)) return null;
      seenGroups.add(g);
      return (window.__byGroup[g] || []).find(x => x.lang === LANG) || a;
    })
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
      ${renderIdentity(ent)}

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
        ${ent.verifie ? `<div class="detail-verified">${LANG === 'en' ? 'Note checked on' : 'Note vérifiée le'} ${escapeHtml(fmtDeathDate(ent.verifie))}</div>` : ''}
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
                ${(() => {
                  // Listes de sanctions proprement dites, puis listes sans portée de sanction
                  // (contrôle des exportations, filtrage, listes antiterroristes ou de vigilance)
                  const ds = m.datasets || [];
                  const off = ds.filter(d => !isOtherList(d)), oth = ds.filter(isOtherList);
                  const li = l => `<span class="sl">${escapeHtml(l)}</span>`;
                  return `<div class="sanction-card-lists">${off.map(li).join('') || '—'}</div>`
                    + (oth.length ? `<div class="sanction-card-other"><span class="sco-label">${en ? 'Other lists (export control, screening, watch lists)' : 'Autres listes (contrôle des exportations, filtrage, vigilance)'}</span>${oth.map(li).join('')}</div>` : '');
                })()}
              </a>`).join('')}
          </div>
          ${sanc.note_public ? `<div class="sanction-note">${escapeHtml(sanc.note_public)}</div>` : ''}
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

      ${renderTimeline(ent)}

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
                ${r.period_url ? `<div class="relation-date-src">${LANG === 'en' ? 'Date' : 'Date'} : <a href="${escapeHtml(r.period_url)}" target="_blank" rel="noopener">${LANG === 'en' ? 'source of the period' : 'source de la période'}</a></div>` : ''}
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
        <a class="action-btn action-report" target="_blank" rel="noopener" href="${escapeHtml(`https://github.com/Zufferdi/MAPAEOW/issues/new?title=${encodeURIComponent('[Signalement] fiche : ' + ent.name)}&body=${encodeURIComponent(`Page : ${location.origin}${location.pathname}#entity=${encodeURIComponent(ent.key)}\n\nCe qui est faux ou manque :\n\n\nSource qui permet de corriger (lien, document) :\n`)}&labels=signalement`)}" title="${LANG === 'en' ? 'Something wrong or missing? Opens a report form' : 'Une erreur, un oubli ? Ouvre un formulaire de signalement'}">⚑ ${LANG === 'en' ? 'Report an error' : 'Signaler une erreur'}</a>
      </div>
    </div>
  `;

  // Sections repliables (fiches longues) : on ne déroule que ce qu'on veut lire
  foldSections(pane);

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
  // Réseau : construit quand sa section est dépliée (calcul évité sinon)
  const egSvg = document.getElementById('eg-svg');
  if (egSvg) {
    const fold = egSvg.closest('details.fold');
    egState = null;
    if (!fold || fold.open) egInit(ent.key);
    if (fold) fold.addEventListener('toggle', () => { if (fold.open && (!egState || egState.root !== ent.key)) egInit(ent.key); });
  }
}

// ─── Sections repliables ───────────────────────────────────────────────────────
// Chaque section de la fiche devient un menu qu'on déroule (élément <details>), avec dans
// son titre ce qu'elle contient (nombre de relations, d'enquêtes…). Note, résumé et
// sanctions sont ouverts d'office ; le choix de l'utilisateur est retenu d'une fiche à l'autre.
const FOLD_OPEN = ['note', 'summary', 'sanctions'];
function foldKey(title) {
  const t = title.toLowerCase();
  if (/note/.test(t)) return 'note';
  if (/synth|summary/.test(t)) return 'summary';
  if (/sanction/.test(t)) return 'sanctions';
  if (/autres bases|other databases/.test(t)) return 'bases';
  if (/chronolog|timeline/.test(t)) return 'timeline';
  if (/réseau|network/.test(t)) return 'network';
  if (/relation/.test(t)) return 'relations';
  if (/lieux|places/.test(t)) return 'places';
  if (/entités|entities/.test(t)) return 'entities';
  if (/enquête|investigation/.test(t)) return 'articles';
  if (/langue|language/.test(t)) return 'langs';
  return t.replace(/[^a-z]+/g, '-');
}
function foldPrefs() { try { return JSON.parse(localStorage.getItem('mapaeow_fold') || '{}'); } catch (e) { return {}; } }
function foldSections(pane) {
  const inner = pane.querySelector('.detail-inner');
  if (!inner) return;
  const prefs = foldPrefs();
  const sections = [...inner.querySelectorAll(':scope > .detail-section')];
  sections.forEach(sec => {
    const title = sec.querySelector(':scope > .detail-section-title');
    if (!title) return;
    const key = foldKey(title.textContent);
    // Ce que contient la section, affiché dans le titre replié
    const n = key === 'relations' ? sec.querySelectorAll('li.relation').length
      : key === 'articles' ? 0
      : (key === 'places' || key === 'entities') ? sec.querySelectorAll('.related-pill').length : 0;
    const det = document.createElement('details');
    det.className = 'detail-section fold';
    det.dataset.fold = key;
    if (sec.id) { det.id = sec.id; sec.removeAttribute('id'); }
    det.open = key in prefs ? prefs[key] : FOLD_OPEN.includes(key);
    const sum = document.createElement('summary');
    sum.className = 'fold-summary';
    title.classList.add('fold-title');
    sum.appendChild(title);
    if (n) { const c = document.createElement('span'); c.className = 'fold-count'; c.textContent = n; title.appendChild(c); }
    det.appendChild(sum);
    while (sec.firstChild) det.appendChild(sec.firstChild);
    [...sec.attributes].forEach(a => { if (a.name.startsWith('data-')) det.setAttribute(a.name, a.value); });
    sec.replaceWith(det);
    det.addEventListener('toggle', () => {
      const p = foldPrefs(); p[key] = det.open;
      try { localStorage.setItem('mapaeow_fold', JSON.stringify(p)); } catch (e) {}
    });
  });
  // Lien « voir toutes les relations » de la fiche d'identité : déplie la section et y descend
  pane.querySelectorAll('[data-open-fold]').forEach(b => b.addEventListener('click', () => {
    const d = inner.querySelector(`details.fold[data-fold="${b.dataset.openFold}"]`);
    if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }));
  // Tout déplier / tout replier
  const folds = [...inner.querySelectorAll(':scope > details.fold')];
  if (folds.length > 2) {
    const en = LANG === 'en';
    const bar = document.createElement('div');
    bar.className = 'fold-bar';
    bar.innerHTML = `<button class="fold-all" data-open="1">${en ? 'Expand all' : 'Tout déplier'}</button><button class="fold-all" data-open="0">${en ? 'Collapse all' : 'Tout replier'}</button>`;
    folds[0].before(bar);
    bar.addEventListener('click', ev => {
      const b = ev.target.closest('.fold-all'); if (!b) return;
      folds.forEach(d => { d.open = b.dataset.open === '1'; });
    });
  }
}
window.addEventListener('beforeprint', () => document.querySelectorAll('.detail-pane details').forEach(d => { d.open = true; }));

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

const monthsEN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEPT', 'OCT', 'NOV', 'DEC'];
const monthsFR = ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUIN', 'JUIL', 'AOÛT', 'SEPT', 'OCT', 'NOV', 'DÉC'];
function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  if (!y || !m) return iso;
  const monthIdx = parseInt(m, 10) - 1;
  const month = (LANG === 'en' ? monthsEN : monthsFR)[monthIdx] || m;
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
  const cLabel = document.getElementById('header-link-countries-label');
  if (cLabel) cLabel.textContent = LANG === 'en' ? 'Countries' : 'Pays';
  const pathLabel = document.getElementById('header-link-path-label');
  if (pathLabel) pathLabel.textContent = LANG === 'en' ? 'Path' : 'Chemin';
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
    const text = await fetch('../export/mapaeow.ftm.json', { cache: 'no-cache' }).then(r => r.text());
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


// ─── Fiche d'identité (en-tête de la fiche) ─────────────────────────────────────
// Ce que l'on sait de l'entité, présenté comme une fiche : identité (Wikidata, pour les
// personnes et organisations publiques), rôles établis par les enquêtes (relations validées),
// identifiants. Chaque ligne indique sa source.
function renderIdentity(ent) {
  const en = LANG === 'en';
  const P = profilesByKey[ent.key] || {};
  const L = o => o ? escapeHtml((en ? o.en : o.fr) || o.fr || o.en || '') : '';
  const fmtD = d => d ? escapeHtml(fmtDeathDate(d)) : '';
  const yrs = r => (r.start || r.end) ? ` <span class="id-when">${escapeHtml([r.start ? r.start.slice(0, 4) : '…', r.end ? r.end.slice(0, 4) : (en ? 'today' : 'auj.')].join('–'))}</span>` : '';
  const src = {
    wd: P.wikidata ? `<a class="id-src" href="https://www.wikidata.org/wiki/${escapeHtml(P.wikidata)}" target="_blank" rel="noopener">Wikidata</a>` : '',
    inv: `<span class="id-src">${en ? 'investigations' : 'enquêtes'}</span>`,
    egrul: `<span class="id-src">${en ? 'Russian register' : 'registre russe'}</span>`,
  };
  const rows = [];
  const row = (label, html, source) => { if (html) rows.push(`<dt>${escapeHtml(label)}</dt><dd>${html}${source ? ' ' + source : ''}</dd>`); };
  const pill = (key, name, type) => `<button class="related-pill entity" data-type="${type || 'ORG'}" data-jump-key="${escapeHtml(key)}">${escapeHtml(name)}</button>`;
  // Rôles établis par les enquêtes (relations validées)
  const T = state.meta.relation_types || {};
  const rel = (dir, types) => (ent.relations || []).filter(r => r.dir === dir && types.includes(r.type));
  const relHtml = list => list.slice(0, 6).map(r => {
    const t = T[r.type] || {};
    const verb = r.dir === 'out' ? (t[LANG] || t.fr) : (t[LANG + '_inv'] || t.fr_inv);
    const o = state.entities.find(x => x.key === r.other);
    return `<span class="id-rel">${escapeHtml(verb || r.type)} ${pill(r.other, (en && r.other_name_en) || r.other_name, o && o.type)}${relationPeriodLabel(r) ? ` <span class="id-when">${escapeHtml(relationPeriodLabel(r))}</span>` : ''}</span>`;
  }).join('') + (list.length > 6 ? `<button class="id-more" data-open-fold="relations">${en ? `and ${list.length - 6} more — see all relations` : `et ${list.length - 6} autres — voir toutes les relations`}</button>` : '');
  // Autre langue et variantes du nom
  const other = en ? ent.name : (ent.name_en || '');
  const shown = new Set([displayName(ent), other, P.native].filter(Boolean).map(x => x.toLowerCase()));
  const aliases = (ent.aliases || []).filter(a => /[A-ZА-Я]/.test(a[0] || '') && !/['’]s$/.test(a) && !shown.has(a.toLowerCase()))
    .filter((a, i, arr) => arr.findIndex(b => b.toLowerCase() === a.toLowerCase()) === i).slice(0, 6);
  if (other && other !== displayName(ent)) row(en ? 'In French' : 'En anglais', escapeHtml(other));
  row(en ? 'Original name' : "Nom d'origine", P.native ? `<span lang="ru">${escapeHtml(P.native)}</span>` : '', src.wd);
  row(en ? 'Also known as' : 'Alias connus', aliases.map(escapeHtml).join(' · '));
  const eg = (egrulByKey[ent.key] || [])[0];
  if (ent.type === 'PERSON') {
    row(en ? 'Born' : 'Naissance', [fmtD(P.born), L(P.birth_place)].filter(Boolean).join(en ? ', ' : ', à '), src.wd);
    const died = P.died || ent.deceased;
    row(en ? 'Died' : 'Décès', [fmtD(died), L(P.death_place)].filter(Boolean).join(en ? ', ' : ', à '), P.died ? src.wd : '');
    row(en ? 'Nationality' : 'Nationalité', (P.citizenship || []).map(L).join(', '), src.wd);
    row(en ? 'Occupation' : 'Profession', (P.occupation || []).slice(0, 4).map(L).join(', '), src.wd);
    row(en ? 'Positions held' : 'Fonctions', (P.positions || []).slice(0, 6).map(r => `<span class="id-rel">${L(r)}${yrs(r)}</span>`).join(''), src.wd);
    row(en ? 'Party' : 'Parti', (P.party || []).map(L).join(', '), src.wd);
    row(en ? 'Roles (investigations)' : 'Rôles (enquêtes)', relHtml(rel('out', ['dirige', 'travaille_pour', 'membre_de', 'a_cree', 'actionnaire_de', 'controle', 'finance', 'recrute_pour'])), src.inv);
  } else {
    row(en ? 'Type' : 'Nature', (P.nature || []).slice(0, 3).map(L).join(', '), src.wd);
    row(en ? 'Founded' : 'Création', fmtD(P.inception), src.wd);
    row(en ? 'Dissolved' : 'Dissolution', fmtD(P.dissolved), src.wd);
    row(en ? 'Headquarters' : 'Siège', [L(P.hq), (P.country || []).map(L).join(', ')].filter(Boolean).join(' — '), src.wd);
    row(en ? 'Website' : 'Site web', P.website ? `<a href="${escapeHtml(P.website)}" target="_blank" rel="noopener nofollow">${escapeHtml(P.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>` : '', src.wd);
    row(en ? 'Founders' : 'Fondateurs', (P.founders || []).map(L).join(', '), src.wd);
    row(en ? 'Leaders' : 'Dirigeants', (P.leaders || []).map(L).join(', '), src.wd);
    row(en ? 'Parent organisation' : 'Maison mère', (P.parent || []).map(L).join(', '), src.wd);
    row(en ? 'People (investigations)' : 'Personnes (enquêtes)', relHtml(rel('in', ['dirige', 'a_cree', 'controle', 'travaille_pour', 'actionnaire_de', 'finance'])), src.inv);
    row(en ? 'Links (investigations)' : 'Rattachement (enquêtes)', relHtml(rel('out', ['membre_de', 'controle', 'travaille_pour', 'soutient'])), src.inv);
    row(en ? 'Registration' : 'Immatriculation', eg ? [eg.ogrn ? `OGRN ${escapeHtml(eg.ogrn)}` : '', eg.inn ? `INN ${escapeHtml(eg.inn)}` : '', eg.status ? escapeHtml(eg.status) : ''].filter(Boolean).join(' · ') : '', src.egrul);
  }
  // Pastilles de statut
  const badges = [];
  if (sanctionsByKey[ent.key]) badges.push(`<span class="id-badge sanction">${en ? 'Sanctioned' : (ent.type === 'PERSON' ? 'Sanctionné(e)' : 'Sanctionnée')}</span>`);
  if (ent.deceased || P.died) badges.push(`<span class="id-badge">† ${en ? 'Deceased' : 'Décédé(e)'}</span>`);
  if (P.dissolved) badges.push(`<span class="id-badge">${en ? 'Dissolved' : 'Dissoute'}</span>`);
  const descr = P.descr ? escapeHtml((en ? P.descr.en : P.descr.fr) || P.descr.fr || P.descr.en || '') : '';
  const logo = ent.type === 'ORG' && P.logo
    ? `<a class="id-logo" href="${escapeHtml(P.logo_page || P.logo)}" target="_blank" rel="noopener" title="Logo : Wikimedia Commons"><img src="${escapeHtml(P.logo)}" alt="${escapeHtml((en ? 'Logo of ' : 'Logo de ') + displayName(ent))}" loading="lazy" onerror="this.parentNode.remove()"></a>` : '';
  return `
    <div class="id-card">
      <div class="id-head">
        <div class="id-head-text">
          <div class="detail-eyebrow">${ent.type === 'PERSON' ? u('person') : u('org')}${badges.join('')}</div>
          <h1 class="detail-name">${escapeHtml(displayName(ent))}</h1>
          ${descr ? `<div class="id-descr">${descr}</div>` : ''}
        </div>
        ${logo}
      </div>
      ${rows.length ? `<dl class="id-grid">${rows.join('')}</dl>` : ''}
    </div>`;
}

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
      <a class="ext-name" href="${escapeHtml(m.url)}" target="_blank" rel="noopener"${m.name_main ? ` title="${escapeHtml(m.name_main)}"` : ""}>${escapeHtml(m.name)}</a>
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
      <a class="ext-name" href="${escapeHtml(m.url)}" target="_blank" rel="noopener"${m.name_main ? ` title="${escapeHtml(m.name_main)}"` : ""}>${escapeHtml(m.name)}</a>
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


// ─── Réseau de l'acteur : explorateur ───────────────────────────────────────────────────
// Au départ : l'acteur, ses relations validées (trait plein, flèche dans le sens de la
// relation) et les entités souvent citées avec lui (pointillés). Un clic sur un nœud déploie
// SES relations dans le même graphe (de proche en proche) et le sélectionne ; le panneau sous
// le graphe permet d'ouvrir sa fiche ou de chercher le chemin qui le relie à l'acteur de départ.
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
function entName(k) {
  const e = entByKey(k);
  return (LANG === 'en' && e && e.name_en) || (e && e.name) || k;
}

const EG_MAX_NODES = 90;
let egState = null;     // graphe en cours (une fiche à la fois)

function renderEgoGraph(ent) {
  const rels = ent.relations || [], co = ent.co_entities || [];
  if (rels.length + co.length < 2) return '';
  const en = LANG === 'en';
  return `
    <div class="detail-section eg-section" id="eg-section" data-root="${escapeHtml(ent.key)}">
      <div class="detail-section-title">${en ? 'Network' : 'Réseau'}
        <span class="eg-hint">${en ? 'click a node to unfold its own relations' : 'cliquer sur un nœud déploie ses propres relations'}</span></div>
      <div class="eg-wrap">
        <svg class="ego-graph" id="eg-svg" role="img" aria-label="${escapeHtml((en ? 'Network of ' : 'Réseau de ') + entName(ent.key))}"></svg>
        <div class="eg-tools">
          <button class="eg-tool" id="eg-co-toggle" aria-pressed="true" title="${en ? 'Show entities cited together' : 'Afficher les entités citées ensemble'}">${en ? 'Cited together' : 'Cités ensemble'}</button>
          <button class="eg-tool" id="eg-reset" title="${en ? 'Back to the start' : 'Revenir au départ'}">↺</button>
          <button class="eg-tool" id="eg-full" title="${en ? 'Larger' : 'Agrandir'}">⤢</button>
        </div>
      </div>
      <div class="eg-panel" id="eg-panel"></div>
      <div class="eg-legend">
        <span><i class="eg-l-rel"></i>${en ? 'relation established by an investigation' : 'relation établie par une enquête'}</span>
        <span><i class="eg-l-co"></i>${en ? 'cited together' : 'cités ensemble'}</span>
        <span><i class="eg-l-p"></i>${en ? 'person' : 'personne'}</span>
        <span><i class="eg-l-o"></i>${en ? 'organisation' : 'organisation'}</span>
        <span><i class="eg-l-s"></i>${en ? 'sanctioned' : 'sanctionné'}</span>
        <span><i class="eg-l-x"></i>${en ? 'unfolded' : 'déployé'}</span>
      </div>
    </div>`;
}

function egInit(rootKey) {
  const svg = document.getElementById('eg-svg');
  if (!svg) { egState = null; return; }
  egState = { root: rootKey, nodes: new Map(), edges: new Map(), showCo: true, selected: rootKey, raf: 0, full: false };
  egAddNode(rootKey, 0, 0, 0);
  egState.nodes.get(rootKey).fixed = true;
  egExpand(rootKey, true);
  egSimulate(260, true);
  egBind();
  egPanel();
}

function egAddNode(key, x, y, depth) {
  if (egState.nodes.has(key)) return egState.nodes.get(key);
  if (egState.nodes.size >= EG_MAX_NODES) return null;
  const n = { key, x, y, vx: 0, vy: 0, depth, expanded: false, co: false };
  egState.nodes.set(key, n);
  return n;
}
function egEdgeKey(a, b, kind) { return kind === 'co' ? `co|${[a, b].sort().join('|')}` : `rel|${a}|${b}`; }

// Ajoute les relations validées d'un nœud (et, pour l'acteur de départ, ses co-mentions)
function egExpand(key, withCo) {
  const src = entByKey(key), base = egState.nodes.get(key);
  if (!src || !base) return 0;
  base.expanded = true;
  let added = 0;
  const rels = src.relations || [];
  rels.forEach((r, i) => {
    const a = (Math.PI * 2 * i) / Math.max(rels.length, 1);
    const had = egState.nodes.has(r.other);
    const n = egAddNode(r.other, base.x + 60 * Math.cos(a), base.y + 60 * Math.sin(a), base.depth + 1);
    if (!n) return;
    if (!had) added++;
    n.co = false;
    const [from, to] = r.dir === 'out' ? [key, r.other] : [r.other, key];
    const ek = egEdgeKey(from, to, 'rel');
    const e = egState.edges.get(ek) || { from, to, kind: 'rel', rels: [] };
    if (!e.rels.some(x => x.id === r.id)) e.rels.push(r);
    egState.edges.set(ek, e);
  });
  if (withCo) {
    (src.co_entities || []).filter(c => c.key !== key && !egState.nodes.has(c.key)).slice(0, 10).forEach((c, i) => {
      const a = (Math.PI * 2 * (i + 0.5)) / 10;
      const n = egAddNode(c.key, base.x + 120 * Math.cos(a), base.y + 120 * Math.sin(a), base.depth + 1);
      if (!n) return;
      n.co = true;
      egState.edges.set(egEdgeKey(key, c.key, 'co'), { from: key, to: c.key, kind: 'co', count: c.count });
    });
  }
  // Relations validées entre nœuds déjà présents (le réseau se referme)
  egState.nodes.forEach((n, k) => {
    ((entByKey(k) || {}).relations || []).forEach(r => {
      if (r.dir === 'out' && egState.nodes.has(r.other)) {
        const ek = egEdgeKey(k, r.other, 'rel');
        const e = egState.edges.get(ek) || { from: k, to: r.other, kind: 'rel', rels: [] };
        if (!e.rels.some(x => x.id === r.id)) e.rels.push(r);
        egState.edges.set(ek, e);
        egState.nodes.get(r.other).co = false;
      }
    });
  });
  return added;
}

function egVisible() {
  const nodes = [...egState.nodes.values()].filter(n => egState.showCo || !n.co);
  const ok = new Set(nodes.map(n => n.key));
  const edges = [...egState.edges.values()].filter(e => ok.has(e.from) && ok.has(e.to) && (egState.showCo || e.kind !== 'co'));
  return { nodes, edges };
}

// Disposition par forces (répulsion entre nœuds, ressorts sur les liens), sans bibliothèque
function egStep(alpha) {
  const { nodes, edges } = egVisible();
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      let dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1; }
      const f = (6500 / d2) * alpha, d = Math.sqrt(d2);
      const fx = (dx / d) * f, fy = (dy / d) * f;
      a.vx -= fx; a.vy -= fy; b.vx += fx; b.vy += fy;
    }
  }
  const byKey = new Map(nodes.map(n => [n.key, n]));
  edges.forEach(e => {
    const a = byKey.get(e.from), b = byKey.get(e.to);
    if (!a || !b) return;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    const target = e.kind === "co" ? 170 : 125;
    const k = (e.kind === 'co' ? 0.02 : 0.05) * alpha;
    const f = (d - target) * k;
    const fx = (dx / d) * f, fy = (dy / d) * f;
    a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
  });
  nodes.forEach(n => {
    n.vx -= n.x * 0.004 * alpha; n.vy -= n.y * 0.004 * alpha;     // légère gravité vers le centre
    if (n.fixed) { n.vx = n.vy = 0; n.x = 0; n.y = 0; return; }
    n.vx *= 0.6; n.vy *= 0.6;
    n.x += Math.max(-30, Math.min(30, n.vx));
    n.y += Math.max(-30, Math.min(30, n.vy));
  });
}

function egSimulate(ticks, instant) {
  cancelAnimationFrame(egState.raf);
  if (instant) {
    for (let i = 0; i < ticks; i++) egStep(1 - i / ticks * 0.7);
    egDraw();
    return;
  }
  let i = 0;
  const frame = () => {
    for (let s = 0; s < 3 && i < ticks; s++, i++) egStep(1 - i / ticks * 0.7);
    egDraw();
    if (i < ticks) egState.raf = requestAnimationFrame(frame);
  };
  egState.raf = requestAnimationFrame(frame);
}

function egDraw() {
  const svg = document.getElementById('eg-svg');
  if (!svg || !egState) return;
  const { nodes, edges } = egVisible();
  const byKey = new Map(nodes.map(n => [n.key, n]));
  const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y);
  const pad = 90;
  const minX = Math.min(...xs) - pad, maxX = Math.max(...xs) + pad, minY = Math.min(...ys) - 40, maxY = Math.max(...ys) + 40;
  const w = Math.max(maxX - minX, 420), h = Math.max(maxY - minY, 300);
  svg.setAttribute('viewBox', `${(minX + maxX - w) / 2} ${(minY + maxY - h) / 2} ${w} ${h}`);
  const sel = egState.selected, esc = escapeHtml;
  const short = s => (s || '').length > 24 ? s.slice(0, 22) + '…' : (s || '');
  const touches = e => e.from === sel || e.to === sel;
  const lines = edges.map(e => {
    const a = byKey.get(e.from), b = byKey.get(e.to);
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, r = 12;
    const x1 = a.x + dx * r / L, y1 = a.y + dy * r / L, x2 = b.x - dx * r / L, y2 = b.y - dy * r / L;
    const hot = touches(e) ? ' eg-hot' : '';
    if (e.kind === 'co') {
      return `<line class="eg-edge eg-co${hot}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><title>${esc(entName(e.from))} — ${esc(entName(e.to))} : ${e.count} ${LANG === 'en' ? 'shared investigations' : 'enquêtes communes'}</title></line>`;
    }
    const verbs = [...new Set(e.rels.map(r => relVerb({ ...r, dir: 'out' })))];
    const title = verbs.map(v => `${entName(e.from)} ${v} ${entName(e.to)}`).join('\n');
    const label = touches(e) ? `<text class="eg-verb" x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 4}">${esc(short(verbs.join(' · ')))}</text>` : '';
    return `<line class="eg-edge eg-rel${hot}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" marker-end="url(#eg-arrow)"><title>${esc(title)}</title></line>${label}`;
  });
  const ordered = nodes.slice().sort((a, b) => (a.key === egState.root) - (b.key === egState.root) || (a.key === sel) - (b.key === sel));
  const circles = ordered.map(n => {
    const e = entByKey(n.key) || {};
    const cls = ['eg-node', e.type === 'PERSON' ? 'eg-person' : 'eg-org', n.key === egState.root ? 'eg-root' : '',
      n.co ? 'eg-ring2' : '', sanctionsByKey[n.key] ? 'eg-sanctioned' : '', n.expanded && n.key !== egState.root ? 'eg-expanded' : '',
      n.key === sel ? 'eg-selected' : ''].filter(Boolean).join(' ');
    const r = n.key === egState.root ? 12 : n.co ? 5.5 : 8;
    const label = n.key === egState.root || n.key === sel || !n.co || nodes.length < 30 ? `<text x="${n.x}" y="${n.y + r + 12}" text-anchor="middle">${esc(short(entName(n.key)))}</text>` : '';
    return `<g class="${cls}" data-eg-key="${esc(n.key)}" tabindex="0" role="button"><title>${esc(entName(n.key))}${sanctionsByKey[n.key] ? (LANG === 'en' ? ' · sanctioned' : ' · sanctionné(e)') : ''}</title><circle cx="${n.x}" cy="${n.y}" r="${r}"/>${label}</g>`;
  });
  svg.innerHTML = `<defs><marker id="eg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z"/></marker></defs>
    <g>${lines.join('')}</g><g>${circles.join('')}</g>`;
}

function egBind() {
  const svg = document.getElementById('eg-svg');
  svg.addEventListener('click', ev => {
    const g = ev.target.closest('[data-eg-key]');
    if (!g) return;
    egSelect(g.dataset.egKey);
  });
  svg.addEventListener('keydown', ev => {
    const g = ev.target.closest && ev.target.closest('[data-eg-key]');
    if (g && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); egSelect(g.dataset.egKey); }
  });
  document.getElementById('eg-reset').addEventListener('click', () => egInit(egState.root));
  const coBtn = document.getElementById('eg-co-toggle');
  coBtn.addEventListener('click', () => {
    egState.showCo = !egState.showCo;
    coBtn.setAttribute('aria-pressed', egState.showCo);
    egSimulate(120, false);
  });
  document.getElementById('eg-full').addEventListener('click', () => {
    egState.full = !egState.full;
    document.getElementById('eg-section').classList.toggle('eg-large', egState.full);
    egDraw();
  });
}

function egSelect(key) {
  egState.selected = key;
  const n = egState.nodes.get(key);
  if (n && !n.expanded && key !== egState.root) {
    const added = egExpand(key, false);
    if (added) egSimulate(160, false); else egDraw();
  } else egDraw();
  egPanel();
}

function egPanel() {
  const box = document.getElementById('eg-panel');
  if (!box) return;
  const en = LANG === 'en', k = egState.selected, e = entByKey(k);
  if (!e || k === egState.root) {
    const n = egState.nodes.size;
    box.innerHTML = `<span class="eg-panel-muted">${n} ${en ? 'actors shown' : 'acteurs affichés'}${n >= EG_MAX_NODES ? (en ? ' (limit reached)' : ' (limite atteinte)') : ''}.</span>`;
    return;
  }
  const linkRels = [...egState.edges.values()].filter(x => x.kind === 'rel' && (x.from === k || x.to === k)).flatMap(x => x.rels.map(r => ({ ...r, from: x.from, to: x.to })));
  const typ = e.type === 'PERSON' ? (en ? 'Person' : 'Personne') : (en ? 'Organisation' : 'Organisation');
  box.innerHTML = `
    <div class="eg-panel-head"><strong>${escapeHtml(entName(k))}</strong>
      <span class="eg-panel-muted">${typ} · ${e.count} ${e.count > 1 ? u('invN') : u('inv1')}${sanctionsByKey[k] ? ` · <span class="eg-panel-sanc">${en ? 'sanctioned' : 'sanctionné(e)'}</span>` : ''}</span></div>
    <div class="eg-panel-actions">
      <button class="action-btn" data-jump-key="${escapeHtml(k)}">${en ? 'Open profile' : 'Ouvrir la fiche'} →</button>
      <a class="action-btn" href="chemin.html?de=${encodeURIComponent(egState.root)}&a=${encodeURIComponent(k)}">${en ? 'How is it linked to' : 'Chemin depuis'} ${escapeHtml(entName(egState.root))}</a>
    </div>
    ${linkRels.length ? `<ul class="eg-panel-rels">${linkRels.slice(0, 6).map(r => `<li>${escapeHtml(entName(r.from))} <em>${escapeHtml(relVerb({ ...r, dir: 'out' }))}</em> ${escapeHtml(entName(r.to))}${r.article_url ? ` · <a href="${escapeHtml(r.article_url)}" target="_blank" rel="noopener">${en ? 'source' : 'source'}</a>` : r.book ? ` · ${en ? 'book' : 'livre'}${r.page ? `, p. ${escapeHtml(String(r.page))}` : ''}` : ''}</li>`).join('')}</ul>` : ''}`;
  box.querySelectorAll('[data-jump-key]').forEach(btn => btn.addEventListener('click', () => {
    state.selectedKey = btn.dataset.jumpKey;
    render();
    document.getElementById('detail-pane').scrollTo({ top: 0, behavior: 'smooth' });
  }));
}


// ─── Chronologie de l'acteur ────────────────────────────────────────────────────────────
// Trois lignes sur une même frise : les enquêtes qui le citent (par mois), ses relations
// (barre quand la période est connue, cercle creux à la date de l'enquête qui l'établit
// sinon), et ses sanctions (date de désignation lue dans la décision). Repères communs en fond.
function sanctionDates(k) {
  const out = [];
  ((sanctionsByKey[k] || {}).matches || []).forEach(m => {
    const txt = (m.sanctions || []).join(' ');
    const ds = [];
    for (const x of txt.matchAll(/\b(\d{2})\/(\d{2})\/((?:19|20)\d\d)\b/g)) ds.push(`${x[3]}-${x[2]}`);
    for (const x of txt.matchAll(/\b((?:19|20)\d\d)-(\d{2})-\d{2}\b/g)) ds.push(`${x[1]}-${x[2]}`);
    if (ds.length) out.push({ date: ds.sort()[0], label: m.name, lists: m.datasets || [] });
  });
  return out;
}
function renderTimeline(ent) {
  const en = LANG === 'en';
  const ym = d => { const [y, m] = (d || '').split('-'); return y ? +y + ((+m || 6) - 1) / 12 : null; };
  const arts = (ent.articles || []).map(id => articlesById[id]).filter(Boolean);
  const invs = arts.filter(a => !(a.source && a.source.type === 'onu'));
  const byMonth = {};
  invs.forEach(a => { const k = a.date.slice(0, 7); (byMonth[k] = byMonth[k] || []).push(a); });
  const rels = (ent.relations || []).map(r => ({ r, s: ym(r.start), e: ym(r.end), a: ym(r.attested) }));
  const sancs = sanctionDates(ent.key).map(s => ({ ...s, t: ym(s.date) }));
  const times = [...Object.keys(byMonth).map(ym), ...rels.flatMap(x => [x.s, x.e, x.a]), ...sancs.map(s => s.t)].filter(x => x != null);
  if (times.length < 2) return '';
  const now = new Date().getFullYear() + new Date().getMonth() / 12;
  const t0 = Math.floor(Math.min(...times)), t1 = Math.min(Math.ceil(Math.max(...times) + 0.01), Math.ceil(now));
  if (t1 - t0 < 1) return '';
  const W = 640, L = 92, R = 12, X = t => L + (t - t0) / (t1 - t0) * (W - L - R);
  const lanes = [[en ? 'Investigations' : 'Enquêtes', 24], [en ? 'Relations' : 'Relations', 0], [en ? 'Sanctions' : 'Sanctions', 0]];
  // Relations : une ligne par relation datée (barres), les autres groupées sur une ligne
  const dated = rels.filter(x => x.s != null || x.e != null);
  const undated = rels.filter(x => x.s == null && x.e == null && x.a != null);
  const rowH = 13, relRows = dated.length + (undated.length ? 1 : 0);
  const yInv = 28, yRel = 58, ySanc = yRel + Math.max(1, relRows) * rowH + 18, H = ySanc + 28;
  const esc = escapeHtml, nmo = x => (en && x.r.other_name_en) || x.r.other_name;
  const parts = [];
  for (let y = t0; y <= t1; y++) {
    parts.push(`<line class="tl-grid" x1="${X(y)}" x2="${X(y)}" y1="14" y2="${H - 14}"/><text class="tl-year" x="${X(y)}" y="10">${y}</text>`);
  }
  reperes.forEach(p => { const t = ym(p.date.slice(0, 7)); if (t >= t0 && t <= t1) parts.push(`<line class="tl-rep" x1="${X(t)}" x2="${X(t)}" y1="14" y2="${H - 14}"><title>${esc(p.date)} — ${esc((en && p.en) || p.fr)}</title></line>`); });
  parts.push(`<text class="tl-lane" x="4" y="${yInv + 4}">${lanes[0][0]}</text>`);
  Object.entries(byMonth).forEach(([k, list]) => {
    const r = Math.min(9, 2.5 + Math.sqrt(list.length) * 2);
    parts.push(`<circle class="tl-inv" cx="${X(ym(k))}" cy="${yInv}" r="${r}"><title>${esc(k)} : ${list.map(a => a.title).slice(0, 4).map(esc).join(' · ')}</title></circle>`);
  });
  parts.push(`<text class="tl-lane" x="4" y="${yRel + 4}">${lanes[1][0]}</text>`);
  dated.sort((a, b) => (a.s ?? a.e) - (b.s ?? b.e)).forEach((x, i) => {
    const y = yRel + i * rowH;
    const s = x.s ?? x.e, e = x.e ?? (x.r.ongoing ? Math.min(now, t1) : (x.s != null ? x.s : x.e));
    const title = `${relVerb(x.r)} ${nmo(x)} · ${x.r.period || [x.r.start, x.r.end].filter(Boolean).join(' → ')}`;
    parts.push(`<line class="tl-rel${x.r.ongoing ? ' tl-ongoing' : ''}" x1="${X(s)}" x2="${Math.max(X(e), X(s) + 4)}" y1="${y}" y2="${y}"><title>${esc(title)}</title></line>`);
    if (dated.length <= 10) {
      const xe = Math.max(X(e), X(s) + 4) + 4, room = W - R - xe;
      const lbl = esc((nmo(x) || '').slice(0, 26));
      parts.push(room > 110 ? `<text class="tl-rel-label" x="${xe}" y="${y + 3}">${lbl}</text>`
        : X(s) - L > 110 ? `<text class="tl-rel-label" x="${X(s) - 4}" y="${y + 3}" text-anchor="end">${lbl}</text>`
        : `<text class="tl-rel-label tl-in" x="${X(s) + 6}" y="${y + 3}">${lbl}</text>`);
    }
  });
  if (undated.length) {
    const y = yRel + dated.length * rowH;
    undated.forEach(x => parts.push(`<circle class="tl-att" cx="${X(x.a)}" cy="${y}" r="4"><title>${esc(`${relVerb(x.r)} ${nmo(x)} · ${en ? 'reported' : 'attestée'} ${x.r.attested}`)}</title></circle>`));
  }
  parts.push(`<text class="tl-lane" x="4" y="${ySanc + 4}">${lanes[2][0]}</text>`);
  sancs.filter(s => s.t != null).forEach(s => parts.push(`<path class="tl-sanc" d="M${X(s.t)} ${ySanc - 6} l6 6 l-6 6 l-6 -6 z"><title>${esc(s.date)} · ${esc(s.label)}</title></path>`));
  if (!sancs.length) parts.push(`<text class="tl-none" x="${L}" y="${ySanc + 4}">—</text>`);
  return `
    <div class="detail-section">
      <div class="detail-section-title">${en ? 'Timeline' : 'Chronologie'}</div>
      <svg class="actor-timeline" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(en ? 'Timeline' : 'Chronologie')}">${parts.join('')}</svg>
      <div class="eg-legend">
        <span><i class="tl-l-inv"></i>${en ? 'investigations citing the actor (per month)' : 'enquêtes qui le citent (par mois)'}</span>
        <span><i class="tl-l-rel"></i>${en ? 'relation, known period' : 'relation, période connue'}</span>
        <span><i class="tl-l-att"></i>${en ? 'relation, date of the investigation establishing it' : 'relation, date de l’enquête qui l’établit'}</span>
        <span><i class="tl-l-sanc"></i>${en ? 'sanction (designation date)' : 'sanction (date de désignation)'}</span>
      </div>
    </div>`;
}
