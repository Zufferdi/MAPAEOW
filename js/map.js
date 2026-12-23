'use strict';
// MAPAEOW — Données, état, rendu de la carte et de la sidebar

// ============================================================
// LANDING PAGE
// ============================================================
function setupLanding() {
  // Année dans le footer
  const yearEl = document.getElementById('landing-year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // État initial : étape 1 active, étape 2 cachée
  showLandingStep(1);

  // ÉTAPE 1 → ÉTAPE 2 : un clic sur Français/English
  document.querySelectorAll('[data-choose-lang]').forEach(btn => {
    btn.addEventListener('click', () => {
      const lang = btn.dataset.chooseLang;
      // Applique la langue (UI + filtre auto via setLanguage)
      setLanguage(lang);
      // Transition step 1 → step 2
      transitionToStep2();
    });
  });

  // ÉTAPE 2 → CARTE : clic sur "Explorer la carte"
  const enterBtn = document.getElementById('enter-map-btn');
  if (enterBtn) {
    enterBtn.addEventListener('click', () => {
      hideLanding();
      // Lance le splash après avoir caché la landing
      if (typeof DATA !== 'undefined' && DATA) runSplash();
    });
  }
}

function showLandingStep(n) {
  const s1 = document.getElementById('landing-step-1');
  const s2 = document.getElementById('landing-step-2');
  if (n === 1) {
    if (s1) s1.classList.add('active');
    if (s2) s2.classList.remove('active', 'fade-in');
  } else {
    if (s1) s1.classList.remove('active');
    if (s2) {
      s2.classList.add('active', 'fade-in');
    }
  }
}

function transitionToStep2() {
  const s1 = document.getElementById('landing-step-1');
  if (!s1) { showLandingStep(2); return; }
  s1.classList.add('fade-out');
  setTimeout(() => {
    showLandingStep(2);
  }, 320);
}

function hideLanding() {
  const landing = document.getElementById('landing');
  if (landing) landing.classList.add('hidden');
  // Supprime du DOM après l'animation pour libérer le scroll
  setTimeout(() => {
    if (landing && landing.parentNode) landing.parentNode.removeChild(landing);
  }, 600);
}

function shouldSkipLanding() {
  if (document.documentElement.classList.contains('embed')) return true;
  // Skip si la langue est explicitement dans l'URL ou si le user a déjà choisi
  if (urlUiLang()) return true;
  try {
    if (localStorage.getItem('inpact_lang')) return true;
  } catch (e) {}
  return false;
}

function fillLandingStats(data) {
  const el = id => document.getElementById(id);
  el('landing-stat-articles').textContent = countInvestigations(data.articles);
  el('landing-stat-places').textContent = data.places.length;
  // Compte des pays uniques
  const countries = new Set(data.places.map(p => p.country).filter(c => c && c !== '—'));
  el('landing-stat-countries').textContent = countries.size;
  // Chiffres de la page « À propos », toujours à jour
  const about = { articles: data.articles.filter(a => !a.source).length, investigations: countInvestigations(data.articles),
                  places: data.places.length, entities: ENTITIES?.entities?.length };
  document.querySelectorAll('[data-about]').forEach(s => {
    const v = about[s.dataset.about];
    if (v) s.textContent = v;
  });
}

// Setup du switch dans le header
function setupLangSwitch() {
  document.querySelectorAll('[data-set-lang]').forEach(btn => {
    btn.addEventListener('click', () => setLanguage(btn.dataset.setLang));
    btn.classList.toggle('active', btn.dataset.setLang === CURRENT_LANG);
  });
}

// ============================================================
// LOAD DATA
// ============================================================
async function loadData() {
  try {
    const res = await fetch('./data/data.json', { cache: 'no-cache' });
    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.articles) && Array.isArray(data.places)) return data;
    }
  } catch (e) {}
  return null;  // l'appelant affiche un message d'erreur (jamais de données factices)
}

function showLoadError() {
  const box = document.createElement('div');
  box.className = 'load-error';
  box.setAttribute('role', 'alert');
  box.innerHTML = `
    <div class="load-error-card">
      <h2>${escapeHtml(t('load_error_title'))}</h2>
      <p>${escapeHtml(t('load_error_text'))}</p>
      <button type="button">${escapeHtml(t('load_error_retry'))}</button>
    </div>`;
  box.querySelector('button').addEventListener('click', () => window.location.reload());
  document.body.appendChild(box);
  const splash = document.getElementById('splash');
  if (splash) splash.classList.add('hidden');
  const landing = document.getElementById('landing');
  if (landing) landing.remove();
}

async function loadEntities() {
  try {
    const res = await fetch('./data/entities.json', { cache: 'no-cache' });
    if (res.ok) return await res.json();
  } catch (e) {}
  return null;  // data/entities.json optionnel : la carte marche sans
}

async function loadSummaries() {
  try {
    const res = await fetch('./data/place_summaries.json', { cache: 'no-cache' });
    if (res.ok) return await res.json();
  } catch (e) {}
  return null;  // data/place_summaries.json optionnel
}

// ============================================================
// STATE
// ============================================================
const state = {
  filters: {
    categories: new Set(),
    languages: new Set(),
    dateRange: null,        // primary range
    dateRange2: null,       // for compare mode
  },
  layers: { heat: true, markers: true, links: false, cats: true, gold: false, forest: false, incidents: false },
  focusGroup: null,       // vue d'une seule enquête (groupe de traductions)
  showCountries: false,   // pays atténués par défaut, toggle dans la filterbar
  selectedPlaceId: null,
  hotPlaceIds: new Set(),
  emergingPlaceIds: new Set(),  // calculé selon la plage
  initialLoad: true,
  tour: { active: false, index: 0, places: [], timer: null },
  compareMode: false,
  scrubMode: false,
  scrubDate: null,           // ISO date for the scrub cursor
  sidebarTab: 'place',       // 'place' | 'stats'
  sidebarStatsOpen: false,   // garde la sidebar ouverte sur stats si true
};

let DATA = null;
let ENTITIES = null;            // Optionnel : entités par lieu
let SUMMARIES = null;           // Optionnel : résumés thématiques par lieu
let entitiesByPlace = {};       // place_id -> [entities]
let articlesById = {};
let map;
const EMBED = document.documentElement.classList.contains('embed');   // carte intégrée (?embed=1)
let heatLayer = null;
let markerLayer;
let linkLayer;
let goldLayer;
let incidentsLayer = null;  // incidents armés UCDP (data/ucdp.json)
let UCDP = null;
let forestLayer = null;   // perte de couvert forestier (Global Forest Watch), créée à la demande
let forestYears = '';
let GOLD = null;
let PAYS = {};    // data/pays.json : pays qui ont une page (pays/<slug>.html)   // data/or.json (UN Comtrade), chargé par boot.js
let placeMarkers = {};
let cooccLinkRefs = [];   // pour highlight focus narrative

// ============================================================
// PLACE TYPE : pays vs lieu précis
// ============================================================
// Un lieu est considéré comme "pays" quand son nom = son champ country
// (insensible à la casse et aux accents légers comme États-Unis vs États-Unis d'Amérique)
// Minuscules, sans accents, apostrophes unifiées : « Nigéria » = « Nigeria »,
// « Côte d’Ivoire » = « Côte d'Ivoire »
function normalizeForMatch(s) {
  return (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[’`´]/g, "'").toLowerCase().trim();
}
// Noms de pays écrits différemment dans les enquêtes et chez Nominatim
const COUNTRY_NAME_EQUIV = {
  'bielorussie': 'belarus',
  'uzbekistan': 'ouzbekistan',
  'vatican': 'cite du vatican',
};
function isCountry(place) {
  if (!place) return false;
  // Si le pipeline fournit le type de lieu, il fait foi
  if (place.kind) return place.kind === 'country' || place.kind === 'region';
  // Grandes zones sans pays (Asie, Moyen-Orient, Golfe) : traitées comme les pays
  if (!place.country || place.country === '—') return true;
  let name = normalizeForMatch(place.name);
  const country = normalizeForMatch(place.country);
  name = COUNTRY_NAME_EQUIV[name] || name;
  if (name === country) return true;
  // Cas "États-Unis" name vs "États-Unis d'Amérique" country
  if (country.startsWith(name + ' ') || country.startsWith(name + '-')) return true;
  if (name.startsWith(country + ' ') || name.startsWith(country + '-')) return true;
  return false;
}

// ============================================================
// URL HASH SYNC (feature 1)
// ============================================================
function readUrlState() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  if (params.has('place')) state.selectedPlaceId = params.get('place');
  if (params.has('cat')) {
    params.get('cat').split(',').filter(Boolean).forEach(c => state.filters.categories.add(c));
  }
  if (params.has('lang')) {
    params.get('lang').split(',').filter(Boolean).forEach(l => state.filters.languages.add(l));
  }
  if (params.has('from') && params.has('to')) {
    state.filters.dateRange = [params.get('from'), params.get('to')];
  }
  if (params.has('layers')) {
    const ls = params.get('layers').split(',');
    state.layers.heat = ls.includes('heat');
    state.layers.markers = ls.includes('markers');
    state.layers.links = ls.includes('links');
    state.layers.cats = ls.includes('cats');
    state.layers.gold = ls.includes('gold');
    state.layers.forest = ls.includes('forest');
    state.layers.incidents = ls.includes('incidents');
  }
  if (params.has('inv')) state.focusGroup = params.get('inv');
  // Vue imposée (pages par pays) : « vue=lat,lng,zoom »
  if (params.has('vue')) {
    const [la, ln, z] = params.get('vue').split(',').map(Number);
    if (isFinite(la) && isFinite(ln)) state.initialView = [la, ln, isFinite(z) ? z : 5];
  }
  if (params.has('countries')) state.showCountries = params.get('countries') === '1';
  if (params.has('tab')) state.sidebarTab = params.get('tab') === 'stats' ? 'stats' : 'place';
}

let urlSyncPending = null;
function writeUrlState() {
  // Debounce
  if (urlSyncPending) cancelAnimationFrame(urlSyncPending);
  urlSyncPending = requestAnimationFrame(() => {
    urlSyncPending = null;
    const params = new URLSearchParams();
    params.set('ui', CURRENT_LANG);
    if (state.selectedPlaceId) params.set('place', state.selectedPlaceId);
    if (state.filters.categories.size) params.set('cat', [...state.filters.categories].join(','));
    if (state.filters.languages.size) params.set('lang', [...state.filters.languages].join(','));
    if (state.filters.dateRange) {
      params.set('from', state.filters.dateRange[0]);
      params.set('to', state.filters.dateRange[1]);
    }
    const layers = [];
    if (state.layers.heat) layers.push('heat');
    if (state.layers.markers) layers.push('markers');
    if (state.layers.links) layers.push('links');
    if (state.layers.cats) layers.push('cats');
    if (state.layers.gold) layers.push('gold');
    if (state.layers.forest) layers.push('forest');
    if (state.layers.incidents) layers.push('incidents');
    const defaultLayers = state.layers.heat && state.layers.markers && !state.layers.links && state.layers.cats && !state.layers.gold && !state.layers.forest && !state.layers.incidents;
    if (!defaultLayers) params.set('layers', layers.join(','));
    if (state.showCountries) params.set('countries', '1');
    if (state.sidebarTab === 'stats') params.set('tab', 'stats');
    if (state.focusGroup) params.set('inv', state.focusGroup);
    const hash = params.toString();
    if (EMBED) {
      const bar = document.getElementById('embed-bar');
      if (bar) bar.href = fullMapUrl(hash);
    }
    const newUrl = hash ? `#${hash}` : window.location.pathname + window.location.search;
    history.replaceState(null, '', newUrl);
  });
}

// Le lien d'un lieu passe par sa page d'aperçu (partage/<id>.html, générée à chaque run) :
// les réseaux affichent alors le nom du lieu et le nombre d'enquêtes. La page renvoie
// aussitôt vers la carte ouverte sur ce lieu.
function getShareUrl() {
  const id = state.selectedPlaceId;
  if (id && /^[a-z0-9][a-z0-9-]{0,80}$/.test(id)) {
    const base = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');
    return `${base}partage/${id}.html`;
  }
  return window.location.href;
}

async function copyShareUrl(btnEl) {
  const url = getShareUrl();
  try {
    await navigator.clipboard.writeText(url);
    if (btnEl) {
      btnEl.classList.add('copied');
      const labelEl = btnEl.querySelector('span');
      const original = labelEl.textContent;
      labelEl.textContent = t('sidebar_copied');
      setTimeout(() => {
        btnEl.classList.remove('copied');
        labelEl.textContent = original;
      }, 1600);
    }
    showToast(t('toast_link_copied'), 'success');
  } catch (e) {
    showToast(t('toast_copy_failed'));
  }
}

// ============================================================
// TOAST
// ============================================================
let toastTimer = null;
function showToast(message, kind = '') {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.className = `toast show ${kind}`;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
}

// ============================================================
// SPLASH
// ============================================================
function animateCounter(targetNum, label, duration = 1100) {
  return new Promise(resolve => {
    const numEl = document.getElementById('splash-counter-num');
    const labelEl = document.getElementById('splash-counter-label');
    labelEl.textContent = label;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      numEl.textContent = Math.round(eased * targetNum);
      if (t < 1) requestAnimationFrame(step); else resolve();
    };
    requestAnimationFrame(step);
  });
}

let splashStarted = false;
async function runSplash() {
  if (splashStarted) return;
  splashStarted = true;
  // Visiteur qui revient, ou lien vers un lieu : la carte tout de suite (plus de 4 s d'attente
  // avant). Première visite : un seul compteur, le nombre d'enquêtes, comme dans l'en-tête.
  const quick = !!state.selectedPlaceId || shouldSkipLanding();
  if (!quick) {
    await new Promise(r => setTimeout(r, 400));
    await animateCounter(countInvestigations(DATA.articles), t('splash_articles'), 900);
    await new Promise(r => setTimeout(r, 300));
  } else {
    await new Promise(r => setTimeout(r, 150));
  }
  document.getElementById('splash').classList.add('hidden');
  setTimeout(() => { state.initialLoad = false; }, 2000);
}

// ============================================================
// MAP INIT
// ============================================================
function initMap() {
  map = L.map('map', {
    center: state.initialView ? state.initialView.slice(0, 2) : [22, 12], zoom: state.initialView ? state.initialView[2] : 3, minZoom: 2, maxZoom: 12,
    worldCopyJump: true, zoomControl: false, attributionControl: true,
  });
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
    attribution: '© Esri · © OpenStreetMap · INPACT',
    maxZoom: 16,
  }).addTo(map);
  // Noms de villes et de pays : seulement à partir du zoom 4, pour une vue d'ensemble épurée
  const labels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 16, pane: 'shadowPane',
  });
  const syncLabels = () => {
    if (map.getZoom() >= 4) { if (!map.hasLayer(labels)) labels.addTo(map); }
    else if (map.hasLayer(labels)) map.removeLayer(labels);
  };
  map.on('zoomend', syncLabels);
  syncLabels();
  markerLayer = L.layerGroup().addTo(map);
  linkLayer = L.layerGroup();
  goldLayer = L.layerGroup();
  incidentsLayer = L.layerGroup();
  map.on('click', (e) => {
    if (!e.originalEvent.target.closest('.leaflet-marker-icon')) {
      clearSelection();
    }
  });
}

// ============================================================
// FILTRAGE
// ============================================================
// ------------------------------------------------------------
// Traductions : une enquête peut exister en FR, EN et RU (data/data.json → a.group).
// Chaque enquête compte une fois. On montre la version dans la langue choisie
// (puces de langue, sinon langue de l'interface), et à défaut une autre version.
// Un lieu cité dans une seule des versions reste visible.
// ------------------------------------------------------------
let groupMembers = {};
function groupOf(a) { return a.group || a.id; }
function indexGroups() {
  groupMembers = {};
  DATA.articles.forEach(a => { (groupMembers[groupOf(a)] = groupMembers[groupOf(a)] || []).push(a); });
}
function preferredOf(list, langs) {
  const order = [...(langs || state.filters.languages), CURRENT_LANG, 'en', 'fr', 'ru'];
  const rank = l => { const i = order.indexOf(l); return i < 0 ? 99 : i; };
  return list.slice().sort((x, y) => rank(x.lang) - rank(y.lang) || x.id.localeCompare(y.id))[0];
}
// Vrai si a est la version affichée de son enquête
function langOk(a, langs) {
  return preferredOf(groupMembers[groupOf(a)] || [a], langs) === a;
}
// Liste d'articles d'un lieu → une version par enquête (parmi celles qui citent le lieu)
function dedupeIds(ids, langs) {
  const byGroup = {};
  ids.forEach(id => { const a = articlesById[id]; if (a) (byGroup[groupOf(a)] = byGroup[groupOf(a)] || []).push(a); });
  return Object.values(byGroup).map(list => preferredOf(list, langs).id);
}
// Noms de lieux et de pays en anglais (data/data.json → name_en / country_en, voir scripts/translate_en.py)
let COUNTRY_EN = {};
function indexPlaceNames() {
  COUNTRY_EN = {};
  DATA.places.forEach(p => { if (p.country && p.country_en) COUNTRY_EN[p.country] = p.country_en; });
}
function pName(p) { return (CURRENT_LANG === 'en' && p.name_en) || p.name; }
function countryLabel(c) { return (CURRENT_LANG === 'en' && COUNTRY_EN[c]) || c || ''; }

// Couleurs des catégories (aucune ne reprend le cyan des lieux émergents)
const CAT_COLORS = {
  'AEOW': '#ff8a3d',
  'Hybrid Warfare': '#b48cff',
  'Russia & Partners': '#6f9dff',
  'Strategic arms and Disruptive Tech': '#f2d35b',
  'Livre': '#5fd3a0',
  'ONU': '#8fd1ff',
};
// Rapports des groupes d'experts de l'ONU : affichés dans la liste d'un lieu, mais ils ne
// comptent pas comme des enquêtes (taille des points, classements, frise)
function isUN(a) { return !!(a && a.source && a.source.type === 'onu'); }
const CAT_FALLBACK = '#c9ccd3';
function catColor(cat) { return CAT_COLORS[cat] || CAT_FALLBACK; }
// Catégorie principale d'un lieu : celle du plus grand nombre de ses enquêtes
function mainCategory(place) {
  const counts = {};
  const arts = place.articles.map(id => articlesById[id]).filter(Boolean);
  const own = arts.filter(a => !isUN(a));
  (own.length ? own : arts).forEach(a => { counts[a.category] = (counts[a.category] || 0) + 1; });
  return Object.entries(counts).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0]?.[0] || '';
}
function renderCategoryLegend() {
  const box = document.getElementById('legend-categories');
  if (!box) return;
  box.style.display = state.layers.cats && state.layers.markers ? '' : 'none';
  const cats = [...new Set(DATA.articles.map(a => a.category))].sort();
  document.getElementById('legend-cats').innerHTML = cats.map(c =>
    `<div class="legend-cat-row"><span class="legend-cat-dot" style="background:${catColor(c)}"></span><span>${escapeHtml(c)}</span></div>`).join('');
}

// Image d'article : version réduite via le CDN de WordPress.com quand c'est possible
// Vignettes : servies par le CDN de WordPress (i0.wp.com, Jetpack), redimensionnées et en
// cache. Chargées directement depuis alleyesonwagner.org, une partie était refusée par le
// pare-feu du site (429 Too Many Requests) dès que la carte en affichait plusieurs à la fois.
function thumbUrl(url, w) {
  if (!url) return '';
  if (/^https:\/\/i\d\.wp\.com\//.test(url)) return url.split('?')[0] + `?w=${w}`;
  const m = url.match(/^https?:\/\/((?:www\.)?alleyesonwagner\.org\/wp-content\/uploads\/[^?#]+)/);
  if (m) return `https://i0.wp.com/${m[1]}?w=${w}`;
  return url;
}
// Image introuvable : on retire la vignette au lieu d'afficher une image cassée
document.addEventListener('error', ev => {
  const img = ev.target;
  if (!(img instanceof HTMLImageElement) || !img.matches('.article-thumb, .featured-thumb')) return;
  const card = img.closest('.has-image');
  if (card) card.classList.remove('has-image');
  img.remove();
}, true);

// Les chapitres d'un livre comptent pour une seule source
// Repères de la frise et visites guidées (curation/reperes.json, curation/visites.json)
let REPERES = [];
let VISITES = [];

// Nombre d'enquêtes d'un lieu (filtré ou non)
function nInv(p) {
  return p.nInv != null ? p.nInv : countInvestigations(dedupeIds(p.articles).map(id => articlesById[id]).filter(Boolean));
}
function countInvestigations(articles) {
  return new Set(articles.filter(a => !isUN(a)).map(a => (a.source && a.source.book) || groupOf(a))).size;
}
// « Livre · p. 176–184 » pour un chapitre de livre
function bookPagesLabel(a, placeName) {
  if (isUN(a)) {
    const pp = placeName && (a.source.place_pages || {})[placeName];
    return `${a.source.symbol}${pp && pp.length ? ` · p. ${pp.join(', ')}` : ''}`;
  }
  return `p. ${a.source.pages}`;
}
// Lien d'un rapport de l'ONU : le PDF, ouvert à la première page où le lieu apparaît
function sourceUrl(a, placeName) {
  if (!isUN(a)) return a.url;
  const pp = placeName && (a.source.place_pages || {})[placeName];
  return (a.source.pdf || a.url) + (pp && pp.length ? `#page=${pp[0]}` : '');
}
function sourceTitle(a) {
  return isUN(a) && CURRENT_LANG === 'en' && a.source.title_en ? a.source.title_en : a.title;
}

function articleMatchesFilters(a, range) {
  if (state.filters.categories.size && !state.filters.categories.has(a.category)) return false;
  if (!langOk(a)) return false;
  const r = range !== undefined ? range : state.filters.dateRange;
  if (r) {
    const [s, e] = r;
    if (a.date < s || a.date > e) return false;
  }
  return true;
}

// Filtres catégorie + date (sans la langue)
function articleMatchesBase(a, range) {
  if (state.focusGroup && groupOf(a) !== state.focusGroup) return false;
  if (state.filters.categories.size && !state.filters.categories.has(a.category)) return false;
  const r = range !== undefined ? range : state.filters.dateRange;
  if (r) {
    const [s, e] = r;
    if (a.date < s || a.date > e) return false;
  }
  return true;
}

function filteredFromBase(baseOk) {
  const base = new Set(DATA.articles.filter(baseOk).map(a => a.id));
  const validArticleIds = new Set([...base].filter(id => langOk(articlesById[id])));
  const places = DATA.places
    .map(p => {
      const articles = dedupeIds(p.articles.filter(id => base.has(id)));
      // nInv : nombre d'enquêtes (les chapitres du livre comptent pour une seule source)
      return { ...p, articles, nInv: countInvestigations(articles.map(id => articlesById[id]).filter(Boolean)) };
    })
    .filter(p => p.articles.length > 0);
  return { validArticleIds, places };
}

// Vue d'une enquête : la carte ne montre que ses lieux
function openInvestigation(groupId) {
  if (!groupMembers[groupId]) return;
  state.focusGroup = groupId;
  state.selectedPlaceId = null;
  state.filters.dateRange = null;
  state.filters.categories.clear();
  render();
  const { places } = getFilteredData();
  if (places.length) {
    const b = L.latLngBounds(places.map(p => [p.lat, p.lng]));
    map.flyToBounds(b.pad(0.3), { maxZoom: 6, duration: 0.8 });
  }
  writeUrlState();
}
function closeInvestigation() {
  state.focusGroup = null;
  render();
  writeUrlState();
}
function renderFocusBanner() {
  let el = document.getElementById('focus-banner');
  if (!state.focusGroup || !groupMembers[state.focusGroup]) {
    if (el) el.remove();
    return;
  }
  const a = preferredOf(groupMembers[state.focusGroup]);
  const { places } = getFilteredData();
  if (!el) {
    el = document.createElement('div');
    el.id = 'focus-banner';
    el.className = 'focus-banner';
    document.getElementById('map').appendChild(el);
    L.DomEvent.disableClickPropagation(el);
    L.DomEvent.disableScrollPropagation(el);
  }
  el.innerHTML = `
    <span class="focus-label">${t('inv_focus')}</span>
    <a class="focus-title" href="${escapeHtml(a.url)}" target="_blank" rel="noopener">${escapeHtml(a.title)}</a>
    <span class="focus-meta">${fmtDate(a.date)} · ${places.length} ${t('inv_places')}</span>
    <button class="focus-close" aria-label="×">×</button>`;
  el.querySelector('.focus-close').addEventListener('click', closeInvestigation);
}

function getFilteredData(range) {
  return filteredFromBase(a => articleMatchesBase(a, range));
}

// ============================================================
// HOT + EMERGING
// ============================================================
function computeHotPlaces(filteredPlaces) {
  // Recalculé à chaque render selon les filtres actifs (langues, catégories, dates)
  // Un lieu est "hot" s'il est dans le top 5% des mentions sur la vue filtrée
  // (les pays et grandes zones n'entrent dans le calcul que s'ils sont affichés)
  const source = (filteredPlaces || DATA.places).filter(p => state.showCountries || !isCountry(p));
  const sorted = [...source].sort((a, b) => nInv(b) - nInv(a));
  const cutoff = Math.max(1, Math.ceil(sorted.length * 0.05));
  state.hotPlaceIds = new Set(sorted.slice(0, cutoff).map(p => p.id));
}

// Calcule les lieux émergents : ceux dont la fréquence augmente significativement
// sur la dernière moitié de la plage active vs la première moitié
function computeEmergingPlaces() {
  state.emergingPlaceIds.clear();
  const range = state.filters.dateRange;
  if (!range) return;
  const [start, end] = range;
  // Coupe la plage en deux moitiés
  const startD = new Date(start), endD = new Date(end);
  const midMs = (startD.getTime() + endD.getTime()) / 2;
  const midISO = new Date(midMs).toISOString().slice(0, 10);

  // Pour chaque lieu, compte les mentions sur chaque moitié (ne tenant compte que des filtres cat/lang)
  const eligible = id => {
    const a = articlesById[id];
    if (!a) return false;
    if (state.filters.categories.size && !state.filters.categories.has(a.category)) return false;
    if (!langOk(a)) return false;
    return true;
  };

  for (const p of DATA.places) {
    let countFirst = 0, countSecond = 0;
    for (const aid of p.articles) {
      if (!eligible(aid)) continue;
      const a = articlesById[aid];
      if (a.date >= start && a.date < midISO) countFirst++;
      else if (a.date >= midISO && a.date <= end) countSecond++;
    }
    // Émergent si : au moins 2 mentions sur la 2e moitié, et au moins 2x plus que sur la 1ere
    if (countSecond >= 2 && countSecond >= countFirst * 2 && countFirst < countSecond) {
      state.emergingPlaceIds.add(p.id);
    }
  }
}

// ============================================================
// CO-OCCURRENCE
// ============================================================
function computeLinks(filteredPlaces) {
  const articleToPlaces = {};
  for (const p of filteredPlaces) {
    for (const aid of p.articles) {
      (articleToPlaces[aid] = articleToPlaces[aid] || []).push(p);
    }
  }
  const linkMap = new Map();
  for (const aid of Object.keys(articleToPlaces)) {
    const places = articleToPlaces[aid];
    if (places.length < 2) continue;
    for (let i = 0; i < places.length; i++) {
      for (let j = i + 1; j < places.length; j++) {
        const [a, b] = places[i].id < places[j].id ? [places[i], places[j]] : [places[j], places[i]];
        const key = `${a.id}|${b.id}`;
        if (!linkMap.has(key)) linkMap.set(key, { a, b, articles: new Set() });
        linkMap.get(key).articles.add(aid);
      }
    }
  }
  const MAX_LINKS = 120;
  return [...linkMap.values()]
    .map(l => ({ ...l, weight: l.articles.size }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, MAX_LINKS);
}

// Set des IDs de lieux connectés au lieu sélectionné (pour focus narrative)
function getConnectedPlaceIds(placeId, filteredPlaces) {
  const connected = new Set([placeId]);
  const place = filteredPlaces.find(p => p.id === placeId);
  if (!place) return connected;
  // Pour chaque article du lieu sélectionné, ajoute tous les autres lieux qui partagent cet article
  const placeArticles = new Set(place.articles);
  for (const p of filteredPlaces) {
    if (p.id === placeId) continue;
    if (p.articles.some(a => placeArticles.has(a))) connected.add(p.id);
  }
  return connected;
}

// ============================================================
// RENDER : HEATMAP
// ============================================================
function renderHeatmap(filteredPlaces) {
  if (heatLayer) { map.removeLayer(heatLayer); heatLayer = null; }
  if (!state.layers.heat || !filteredPlaces.length) return;
  if (state.compareMode) return;  // en mode compare, on n'affiche pas la heatmap mixte
  // Heatmap : on inclut les pays uniquement si showCountries est activé
  // (sinon ils dominent la visualisation, masquent les lieux précis)
  const placesForHeat = state.showCountries
    ? filteredPlaces
    : filteredPlaces.filter(p => !isCountry(p));
  if (!placesForHeat.length) return;
  const points = placesForHeat.map(p => [p.lat, p.lng, Math.min(nInv(p), 10)]);
  heatLayer = L.heatLayer(points, {
    radius: 30, blur: 30, maxZoom: 8, minOpacity: 0.22, max: 10,
    gradient: { 0.0: '#6b3412', 0.4: '#c2611f', 0.75: '#ff8a3d', 1.0: '#ffd2a8' },
  }).addTo(map);
}

// ============================================================
// TOOLTIP enrichi (feature 6)
// ============================================================
function buildTooltipHtml(place) {
  // Le tooltip reflète la langue (ou les langues) sélectionnée(s) dans les filtres.
  // Si aucune langue cochée → on prend tous les articles
  const articles = dedupeIds(place.articles).map(aid => articlesById[aid]).filter(Boolean);
  if (!articles.length) return `<strong>${escapeHtml(pName(place))}</strong>`;

  // Sparkline par année
  const years = {};
  let minYear = 9999, maxYear = 0;
  articles.forEach(a => {
    const y = parseInt(a.date.slice(0,4), 10);
    if (y < minYear) minYear = y;
    if (y > maxYear) maxYear = y;
    years[y] = (years[y] || 0) + 1;
  });
  const yearRange = [];
  for (let y = minYear; y <= maxYear; y++) yearRange.push(y);
  const max = Math.max(...Object.values(years), 1);
  const sparkline = yearRange.map(y => {
    const h = (years[y] || 0) / max * 18;
    return `<span style="height:${Math.max(1,h)}px"></span>`;
  }).join('');
  const last = articles.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  const isHot = state.hotPlaceIds.has(place.id);
  const isEmerging = state.emergingPlaceIds.has(place.id);
  const nArt = countInvestigations(articles);
  const word = nArt > 1 ? t('tooltip_many') : t('tooltip_one');
  const tags = [`${nArt} ${word}`, escapeHtml(countryLabel(place.country))];
  if (isHot) tags.push(t('tooltip_hotspot'));
  let html = `<strong>${escapeHtml(pName(place))}</strong>`;
  if (isEmerging) html += `<span class="tooltip-emerging" style="display:block;font-family:var(--mono);font-size:11px;text-transform:uppercase;letter-spacing:.1em;margin-top:2px">${t('tooltip_emerging')}</span>`;
  html += `<div class="meta">${tags.join(' · ')}</div>`;
  if (yearRange.length > 1) {
    html += `<div class="tooltip-sparkline">${sparkline}</div>`;
    html += `<div style="display:flex;justify-content:space-between;font-family:var(--mono);font-size:11px;color:var(--text-faint);margin-top:2px"><span>${minYear}</span><span>${maxYear}</span></div>`;
  }
  if (last) {
    html += `<div class="tooltip-recent">${t('tooltip_last')} : « ${escapeHtml(last.title.slice(0, 70))}${last.title.length > 70 ? '…' : ''} »</div>`;
  }
  return html;
}

// ============================================================
// TAILLE DES POINTS : la surface suit le nombre d'enquêtes (racine carrée),
// pour que Moscou (27) se distingue vraiment d'Alabuga (5).
// ============================================================
function markerSize(count) {
  return Math.round(Math.min(7 + 4 * Math.sqrt(Math.max(count, 1) - 1), 38));
}

// ============================================================
// RENDER : MARKERS (avec focus narrative + emerging)
// ============================================================
function renderMarkers(filteredPlaces) {
  markerLayer.clearLayers();
  placeMarkers = {};
  if (!state.layers.markers) {
    if (map.hasLayer(markerLayer)) map.removeLayer(markerLayer);
    return;
  }
  if (!map.hasLayer(markerLayer)) markerLayer.addTo(map);

  // Pour focus narrative
  const connected = state.selectedPlaceId
    ? getConnectedPlaceIds(state.selectedPlaceId, filteredPlaces)
    : null;

  const sorted = [...filteredPlaces].sort((a, b) => nInv(b) - nInv(a));
  sorted.forEach((place, idx) => {
    const count = nInv(place);
    const placeIsCountry = isCountry(place);
    // Si pays et toggle off : on saute carrément (pas de marker du tout)
    if (placeIsCountry && !state.showCountries) return;
    const size = markerSize(count);
    const isHot = state.hotPlaceIds.has(place.id);
    const isEmerging = state.emergingPlaceIds.has(place.id);
    const isSelected = place.id === state.selectedPlaceId;
    const classes = ['place-marker'];
    if (placeIsCountry) classes.push('country');
    if (isHot) classes.push('hot');
    if (isEmerging && !isSelected) classes.push('emerging');
    if (isSelected) classes.push('selected');
    if (state.initialLoad) classes.push('drop-in');
    const color = state.layers.cats ? catColor(mainCategory(place)) : '';
    if (color) classes.push('cat-colored');
    if (connected) {
      if (connected.has(place.id) && !isSelected) classes.push('connected');
      else if (!connected.has(place.id)) classes.push('dimmed');
    }
    const delay = state.initialLoad ? Math.min(idx * 25, 1500) : 0;
    const icon = L.divIcon({
      className: '',
      html: `<div class="${classes.join(' ')}" style="width:${size}px;height:${size}px;${color ? `--mc:${color};` : ''}${state.initialLoad ? `animation-delay:${delay}ms;` : ''}"></div>`,
      iconSize: [size, size],
      iconAnchor: [size/2, size/2],
    });
    const label = `${pName(place)} — ${count} ${count > 1 ? t('tooltip_many') : t('tooltip_one')}`;
    const marker = L.marker([place.lat, place.lng], { icon, riseOnHover: true, title: label, alt: label, keyboard: true });
    marker.bindTooltip(buildTooltipHtml(place), { direction: 'top', offset: [0, -size/2] });
    marker.on('click', () => {
      if (state.tour.active) stopTour();
      selectPlace(place.id);
    });
    placeMarkers[place.id] = marker;
    marker.addTo(markerLayer);
  });
}

// ============================================================
// RENDER : LINKS (avec highlight focus narrative)
// ============================================================
// ─── Couche « Or » : flux d'or déclarés (UN Comtrade, data/or.json) ──────────────
// Année affichée : la fin de la période choisie sur la frise, sinon la dernière disponible.
function goldYear() {
  const years = [...new Set(GOLD.flows.map(f => f.year))].sort();
  if (!years.length) return null;
  const want = state.filters.dateRange ? parseInt(state.filters.dateRange[1].slice(0, 4), 10) : years[years.length - 1];
  return years.filter(y => y <= want).pop() || years[0];
}
function fmtUsd(v) {
  const fr = CURRENT_LANG !== 'en';
  if (v >= 1e9) return `${(v / 1e9).toLocaleString(fr ? 'fr-FR' : 'en-GB', { maximumFractionDigits: 2 })} ${fr ? 'Md$' : 'bn $'}`;
  return `${(v / 1e6).toLocaleString(fr ? 'fr-FR' : 'en-GB', { maximumFractionDigits: 1 })} ${fr ? 'M$' : 'm $'}`;
}
function arcPoints(a, b, n = 32) {
  // Courbe douce entre deux points (décalée vers le nord), pour distinguer aller et retour
  const [la1, lo1] = a, [la2, lo2] = b;
  const mx = (la1 + la2) / 2, my = (lo1 + lo2) / 2;
  const dx = la2 - la1, dy = lo2 - lo1;
  const c = [mx - dy * 0.18, my + dx * 0.18];
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([(1 - t) ** 2 * la1 + 2 * (1 - t) * t * c[0] + t ** 2 * la2,
              (1 - t) ** 2 * lo1 + 2 * (1 - t) * t * c[1] + t ** 2 * lo2]);
  }
  return pts;
}
function renderGold() {
  const btn = document.getElementById('gold-btn');
  if (btn) btn.hidden = !GOLD;
  const legend = document.getElementById('legend-gold');
  if (!goldLayer) return;
  goldLayer.clearLayers();
  if (!GOLD || !state.layers.gold) {
    if (map.hasLayer(goldLayer)) map.removeLayer(goldLayer);
    if (legend) legend.style.display = 'none';
    return;
  }
  if (!map.hasLayer(goldLayer)) goldLayer.addTo(map);
  const year = goldYear();
  const flows = GOLD.flows.filter(f => f.year === year).sort((a, b) => a.usd - b.usd);
  const max = Math.max(1, ...flows.map(f => f.usd));
  const C = GOLD.countries;
  const name = iso => (C[iso] && (CURRENT_LANG === 'en' ? C[iso].en : C[iso].fr)) || iso;
  for (const f of flows) {
    const a = C[f.from], b = C[f.to];
    if (!a || !b) continue;
    const w = 1.2 + 9 * Math.sqrt(f.usd / max);
    const line = L.polyline(arcPoints([a.lat, a.lng], [b.lat, b.lng]), {
      color: '#f2c14e', weight: w, opacity: 0.75, className: 'gold-flow', interactive: true,
    });
    const tons = f.kg ? ` · ${(f.kg / 1000).toLocaleString(CURRENT_LANG === 'en' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: 1 })} t` : '';
    // Qualité de la déclaration : poids absent, ou prix au kilo hors de la fourchette plausible de l'or
    const perKg = f.kg ? f.usd / f.kg : 0;
    const warn = !f.kg ? t('gold_no_weight') : (perKg < 20000 || perKg > 150000) ? t('gold_odd_weight') : '';
    line.bindTooltip(`<strong>${escapeHtml(name(f.from))} → ${escapeHtml(name(f.to))}</strong>
      <div class="meta">${f.year} : ${fmtUsd(f.usd)}${tons}</div>
      ${warn ? `<div class="meta gold-warn">⚠ ${escapeHtml(warn)}</div>` : ''}
      <div class="meta">${t(f.reported_by === 'exporter' ? 'gold_by_exporter' : 'gold_by_importer')}</div>`, { sticky: true });
    line.addTo(goldLayer);
  }
  if (legend) {
    legend.style.display = '';
    const total = flows.reduce((s, f) => s + f.usd, 0);
    // Année incomplète : nettement moins de flux déclarés que d'habitude (déclarations en retard)
    const counts = {};
    GOLD.flows.forEach(f => { counts[f.year] = (counts[f.year] || 0) + 1; });
    const ns = Object.values(counts).sort((x, y) => x - y);
    const median = ns.length ? ns[Math.floor(ns.length / 2)] : 0;
    const partial = median && (counts[year] || 0) < 0.6 * median;
    document.getElementById('legend-gold-text').innerHTML =
      `${t('gold_year')} ${year} · ${fmtUsd(total)} ${t('gold_total')}`
      + (partial ? `<div class="legend-gold-note gold-warn">⚠ ${escapeHtml(t('gold_partial'))}</div>` : '')
      + `<div class="legend-gold-note">${escapeHtml(t('gold_note'))}</div>`;
  }
}

// ─── Couche « Incidents » : UCDP (Uppsala), événements de violence armée ─────────────
// Événements où un camp, la dyade ou le titre de la source cite Wagner, l'Africa Corps ou des
// forces russes (scripts/fetch_ucdp.py). Filtrés par la période choisie sur la frise.
const UCDP_TYPE = { state: 'incident_state', nonstate: 'incident_nonstate', onesided: 'incident_onesided' };
function renderIncidents() {
  const btn = document.getElementById('incidents-btn');
  if (btn) btn.hidden = !UCDP;
  const legend = document.getElementById('legend-incidents');
  if (!incidentsLayer) return;
  incidentsLayer.clearLayers();
  if (!UCDP || !state.layers.incidents) {
    if (map.hasLayer(incidentsLayer)) map.removeLayer(incidentsLayer);
    if (legend) legend.style.display = 'none';
    return;
  }
  if (!map.hasLayer(incidentsLayer)) incidentsLayer.addTo(map);
  const [d0, d1] = state.filters.dateRange || ['0000', '9999'];
  const evs = UCDP.events.filter(e => e.date >= d0 && e.date <= d1);
  const lang = CURRENT_LANG === 'en' ? 'en-GB' : 'fr-FR';
  const countries = (UCDP._meta && UCDP._meta.countries) || {};
  for (const e of evs) {
    const r = 3 + Math.min(14, Math.sqrt(e.deaths || 0) * 1.6);
    const civ = e.type === 'onesided';
    const m = L.circleMarker([e.lat, e.lng], {
      radius: r, color: civ ? '#ff4d6d' : '#ff9f43', weight: 1, opacity: 0.9,
      fillColor: civ ? '#ff4d6d' : '#ff9f43', fillOpacity: 0.35, className: 'ucdp-incident',
    });
    const c = countries[e.country_id] || [];
    const where = [e.where, CURRENT_LANG === 'en' ? c[1] : c[0]].filter(Boolean).join(' · ');
    const dates = e.date_end && e.date_end !== e.date
      ? `${new Date(e.date).toLocaleDateString(lang)} – ${new Date(e.date_end).toLocaleDateString(lang)}`
      : new Date(e.date).toLocaleDateString(lang);
    m.bindTooltip(`<strong>${escapeHtml(dates)}</strong>
      <div class="meta">${escapeHtml(where)}</div>
      <div class="meta">${escapeHtml(t(UCDP_TYPE[e.type] || 'incident_state'))} : ${escapeHtml(e.side_a)} / ${escapeHtml(e.side_b)}</div>
      <div class="meta">${escapeHtml(t('incident_deaths'))} : ${e.deaths}${e.deaths_civilians ? ` (${escapeHtml(t('incident_civilians'))} : ${e.deaths_civilians})` : ''}</div>
      <div class="meta">UCDP ${e.source === 'candidate' ? escapeHtml(t('incident_provisional')) : 'GED'} ${escapeHtml(e.version || '')}${e.precision > 2 ? ' · ' + escapeHtml(t('incident_approx')) : ''}</div>`, { sticky: true });
    m.addTo(incidentsLayer);
  }
  if (legend) {
    legend.style.display = '';
    const deaths = evs.reduce((s, e) => s + (e.deaths || 0), 0);
    document.getElementById('legend-incidents-text').innerHTML =
      `<span class="legend-incident-dot"></span>${evs.length} ${escapeHtml(t('incident_events'))} · ${deaths.toLocaleString(lang)} ${escapeHtml(t('incident_deaths_total'))}`
      + `<div class="legend-gold-note"><span class="legend-incident-dot civ"></span>${escapeHtml(t('incident_onesided'))}</div>`
      + `<div class="legend-gold-note">${escapeHtml(t('incident_note'))} <a href="https://ucdp.uu.se/" target="_blank" rel="noopener">UCDP</a></div>`;
  }
}

// ─── Couche « Déforestation » : Global Forest Watch (UMD tree cover loss) ─────────
// Tuiles publiques de GFW, où chaque pixel code l'année de la perte (bleu = année − 2000)
// et son intensité (rouge). On ne dessine que les pertes des années choisies sur la frise
// (sinon 2018 à aujourd'hui : l'arrivée de Wagner en Centrafrique).
const FOREST_URL = 'https://tiles.globalforestwatch.org/umd_tree_cover_loss/latest/dynamic/{z}/{x}/{y}.png';
function forestRange() {
  const last = new Date().getFullYear() - 1;
  if (state.filters.dateRange) {
    return [Math.max(2001, parseInt(state.filters.dateRange[0].slice(0, 4), 10)),
            Math.min(last, parseInt(state.filters.dateRange[1].slice(0, 4), 10))];
  }
  return [2018, last];
}
const ForestLayer = L.GridLayer.extend({
  createTile(coords, done) {
    const tile = document.createElement('canvas');
    const size = this.getTileSize();
    tile.width = size.x; tile.height = size.y;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const ctx = tile.getContext('2d');
        ctx.drawImage(img, 0, 0, size.x, size.y);
        const px = ctx.getImageData(0, 0, size.x, size.y);
        const d = px.data;
        const [y0, y1] = forestRange();
        const b0 = y0 - 2000, b1 = y1 - 2000;
        for (let i = 0; i < d.length; i += 4) {
          const yr = d[i + 2], inten = d[i];
          if (d[i + 3] && yr >= b0 && yr <= b1 && inten > 0) {
            d[i] = 224; d[i + 1] = 69; d[i + 2] = 123;
            d[i + 3] = Math.min(235, 70 + inten * 1.6);
          } else {
            d[i + 3] = 0;
          }
        }
        ctx.putImageData(px, 0, 0);
        done(null, tile);
      } catch (e) { done(e, tile); }
    };
    img.onerror = () => done(null, tile);
    // Tuiles de 512 px : à un zoom z de la carte, la grille est celle du zoom z − 1 en 256 px
    const z = coords.z - 1;
    img.src = FOREST_URL.replace('{z}', z).replace('{x}', coords.x).replace('{y}', coords.y);
    return tile;
  },
});
function renderForest() {
  const legend = document.getElementById('legend-forest');
  if (!map) return;
  if (!state.layers.forest) {
    if (forestLayer && map.hasLayer(forestLayer)) map.removeLayer(forestLayer);
    if (legend) legend.style.display = 'none';
    return;
  }
  if (!forestLayer) {
    forestLayer = new ForestLayer({ tileSize: 512, minZoom: 2, maxNativeZoom: 13, opacity: 0.9,
      attribution: 'Hansen / UMD / Google / USGS / NASA · <a href="https://www.globalforestwatch.org/" target="_blank" rel="noopener">Global Forest Watch</a>' });
  }
  const years = forestRange().join('-');
  if (!map.hasLayer(forestLayer)) { forestYears = years; forestLayer.addTo(map); }
  else if (years !== forestYears) { forestYears = years; forestLayer.redraw(); }
  if (legend) {
    legend.style.display = '';
    const [a, b] = forestRange();
    document.getElementById('legend-forest-text').innerHTML =
      `<span class="legend-forest-swatch"></span>${t('forest_period')} ${a}–${b}<div class="legend-gold-note">${escapeHtml(t('forest_note'))}</div>`;
  }
}

function renderLinks(filteredPlaces) {
  linkLayer.clearLayers();
  cooccLinkRefs = [];
  if (!state.layers.links) {
    if (map.hasLayer(linkLayer)) map.removeLayer(linkLayer);
    return;
  }
  if (!map.hasLayer(linkLayer)) linkLayer.addTo(map);
  const links = computeLinks(filteredPlaces);
  if (!links.length) return;
  const maxWeight = Math.max(...links.map(l => l.weight));
  const sel = state.selectedPlaceId;
  for (const link of links) {
    const t = link.weight / maxWeight;
    const opacity = 0.18 + t * 0.5;
    const weight = 0.8 + t * 2.2;
    let className = 'cooccurrence-link';
    if (sel) {
      if (link.a.id === sel || link.b.id === sel) className += ' highlighted';
      else className += ' dimmed';
    }
    const polyline = L.polyline(
      [[link.a.lat, link.a.lng], [link.b.lat, link.b.lng]],
      { color: '#ff8a3d', weight, opacity, smoothFactor: 1.5,
        className, interactive: true }
    );
    polyline.bindTooltip(
      `<strong>${escapeHtml(pName(link.a))} ↔ ${escapeHtml(pName(link.b))}</strong><div class="meta">${link.weight} ${link.weight > 1 ? t('tooltip_many') : t('tooltip_one')}</div>`,
      { sticky: true }
    );
    polyline.addTo(linkLayer);
    cooccLinkRefs.push({ link, polyline });
  }
}

// ============================================================
// RENDER : COMPARE MODE — affiche deux jeux de markers superposés
// ============================================================
function renderCompareLayers() {
  if (!state.compareMode) return;
  const r1 = state.filters.dateRange;
  const r2 = state.filters.dateRange2;
  if (!r1 || !r2) return;
  // Reset markerLayer (renderMarkers a déjà tourné, on superpose un calque vert pour r2)
  // Calcule places visibles dans r1 et r2
  const ids1 = new Set(getFilteredData(r1).places.map(p => p.id));
  const ids2 = new Set(getFilteredData(r2).places.map(p => p.id));
  const onlyIn2 = [...ids2].filter(id => !ids1.has(id));
  // Pour les lieux uniquement présents dans r2, ajoute un marker vert
  for (const id of onlyIn2) {
    const place = DATA.places.find(p => p.id === id);
    if (!place) continue;
    const icon = L.divIcon({
      className: '',
      html: `<div class="place-marker emerging" style="width:11px;height:11px;"></div>`,
      iconSize: [11, 11], iconAnchor: [5.5, 5.5],
    });
    const marker = L.marker([place.lat, place.lng], { icon });
    marker.bindTooltip(`<strong>${escapeHtml(pName(place))}</strong><div class="meta tooltip-emerging">${t('tooltip_appears')}</div>`, { direction: 'top' });
    marker.addTo(markerLayer);
  }
}

// ============================================================
// RENDER : STATS HEADER
// ============================================================
function renderStats(filteredPlaces, validArticleIds) {
  const totalMentions = filteredPlaces.reduce((acc, p) => acc + p.articles.length, 0);
  const filtersActive = state.filters.categories.size > 0 || state.filters.languages.size > 0 || state.filters.dateRange !== null;
  document.getElementById('stat-places').textContent = filteredPlaces.length;
  document.getElementById('stat-articles').textContent =
    countInvestigations([...validArticleIds].map(id => articlesById[id]).filter(Boolean));
  document.getElementById('stat-mentions').textContent = totalMentions;
  document.querySelectorAll('.stats strong').forEach(el => el.classList.toggle('filtered', filtersActive));
}

// ============================================================
// RENDER : FILTER BAR (compteurs dynamiques — feature 2)
// ============================================================
function renderFilterBar() {
  // Pour compteurs dynamiques, on calcule les comptes en simulant chaque filtre seul retiré
  // Mais simpler version : sur le subset actuel post-autres-filtres
  const articleEligibleForCat = a => {
    if (!langOk(a)) return false;
    if (state.filters.dateRange) {
      const [s, e] = state.filters.dateRange;
      if (a.date < s || a.date > e) return false;
    }
    return true;
  };
  const articleEligibleForLang = a => {
    if (state.filters.categories.size && !state.filters.categories.has(a.category)) return false;
    if (state.filters.dateRange) {
      const [s, e] = state.filters.dateRange;
      if (a.date < s || a.date > e) return false;
    }
    return true;
  };

  // Catégories : compteur dynamique + total absolu en fade
  const categoryEl = document.getElementById('category-chips');
  const totalByCat = {}, dynByCat = {};
  for (const a of DATA.articles) {
    if (langOk(a)) totalByCat[a.category] = (totalByCat[a.category] || 0) + 1;   // enquêtes, pas articles
    if (articleEligibleForCat(a)) dynByCat[a.category] = (dynByCat[a.category] || 0) + 1;
  }
  const cats = Object.keys(totalByCat).sort();
  categoryEl.innerHTML = cats.map(cat => {
    const isActive = state.filters.categories.has(cat);
    const dyn = dynByCat[cat] || 0;
    const total = totalByCat[cat];
    const isZero = dyn === 0 && !isActive;
    const countHtml = `<span class="count">${isActive ? total : dyn}</span>`;
    return `<button class="chip${isActive ? ' active' : ''}${isZero ? ' zero-results' : ''}" data-cat="${escapeHtml(cat)}" title="${dyn} / ${total}">
              <span class="chip-dot" style="background:${catColor(cat)}"></span>${escapeHtml(cat)}${countHtml}
            </button>`;
  }).join('');
  categoryEl.querySelectorAll('.chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.cat;
      if (state.filters.categories.has(cat)) state.filters.categories.delete(cat);
      else state.filters.categories.add(cat);
      render();
      writeUrlState();
    });
  });

  // Langues
  const langEl = document.getElementById('language-chips');
  const totalByLang = {}, dynByLang = {};
  for (const a of DATA.articles) {
    totalByLang[a.lang] = (totalByLang[a.lang] || 0) + 1;
    // Compteur = articles publiés dans cette langue (les enquêtes sans
    // version dans la langue choisie restent affichées dans leur langue d'origine)
    if (articleEligibleForLang(a)) dynByLang[a.lang] = (dynByLang[a.lang] || 0) + 1;
  }
  const langLabels = { fr: 'FR', en: 'EN', ru: 'RU', ar: 'AR' };
  const langs = Object.keys(totalByLang).sort();
  langEl.innerHTML = langs.map(lang => {
    const isActive = state.filters.languages.has(lang);
    const dyn = dynByLang[lang] || 0;
    const total = totalByLang[lang];
    const isZero = dyn === 0 && !isActive;
    const countHtml = `<span class="count">${isActive ? total : dyn}</span>`;
    return `<button class="chip lang${isActive ? ' active' : ''}${isZero ? ' zero-results' : ''}" data-lang="${escapeHtml(lang)}" title="${dyn} / ${total}">
              ${langLabels[lang] || lang.toUpperCase()}${countHtml}
            </button>`;
  }).join('');
  langEl.querySelectorAll('.chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const lang = btn.dataset.lang;
      if (state.filters.languages.has(lang)) state.filters.languages.delete(lang);
      else state.filters.languages.add(lang);
      render();
      writeUrlState();
    });
  });

  // Status
  const status = document.getElementById('filter-status');
  const filtersActive = state.filters.categories.size > 0 || state.filters.languages.size > 0 || state.filters.dateRange !== null;
  if (filtersActive) {
    const parts = [];
    if (state.filters.dateRange) {
      parts.push(`<strong>${state.filters.dateRange[0].slice(0,7)}</strong> → <strong>${state.filters.dateRange[1].slice(0,7)}</strong>`);
    }
    status.innerHTML = parts.join(' · ');
  } else {
    status.innerHTML = '';
  }
  document.getElementById('reset-btn').disabled = !filtersActive;
}

// ============================================================
// RENDER : TOP 10 PANEL (avec badge émergent)
// ============================================================
function renderTopPlaces(filteredPlaces) {
  const list = document.getElementById('top-places-list');
  // Le top 10 montre les lieux précis ; les pays apparaissent seulement si le toggle est on
  const eligible = state.showCountries
    ? filteredPlaces
    : filteredPlaces.filter(p => !isCountry(p));
  const top = [...eligible]
    .sort((a, b) => nInv(b) - nInv(a))
    .slice(0, 10);
  list.innerHTML = top.map((p, idx) => {
    const isSelected = p.id === state.selectedPlaceId;
    const isEmerging = state.emergingPlaceIds.has(p.id);
    return `<button class="top-place-row${isSelected ? ' selected' : ''}" data-place-id="${escapeHtml(p.id)}">
      <span class="top-place-rank">${String(idx + 1).padStart(2, '0')}</span>
      <span class="top-place-name-wrap">
        <span class="top-place-name">${escapeHtml(pName(p))}${isEmerging ? `<span class="top-place-emerging-badge">${t('top_places_emerging')}</span>` : ''}</span>
        <span class="top-place-country">${escapeHtml(countryLabel(p.country))}</span>
      </span>
      <span class="top-place-count">${nInv(p)}</span>
    </button>`;
  }).join('');
  list.querySelectorAll('.top-place-row').forEach(row => {
    row.addEventListener('click', () => {
      if (state.tour.active) stopTour();
      selectPlace(row.dataset.placeId);
    });
  });
}

// ============================================================
// MASTER RENDER
// ============================================================
function render() {
  const { validArticleIds, places } = getFilteredData();
  if (state.selectedPlaceId && !places.some(p => p.id === state.selectedPlaceId)) {
    state.selectedPlaceId = null;
    if (state.sidebarTab !== 'stats') renderEmptySidebar();
  }
  // Recalcul dynamique : hot spots et émergents selon les filtres actifs
  computeHotPlaces(places);
  computeEmergingPlaces();
  renderHeatmap(places);
  renderMarkers(places);
  renderCompareLayers();
  renderLinks(places);
  renderGold();
  renderForest();
  renderIncidents();
  renderStats(places, validArticleIds);
  renderFilterBar();
  renderTopPlaces(places);
  renderTimelineSelection();
  renderCategoryLegend();
  renderFocusBanner();

  // Sidebar : selon onglet et sélection
  if (state.sidebarTab === 'stats') {
    renderStatsPanel(places, validArticleIds);
  } else if (state.selectedPlaceId) {
    const placeFiltered = places.find(p => p.id === state.selectedPlaceId);
    if (placeFiltered) renderSidebar(placeFiltered);
  } else {
    renderEmptySidebar();
  }
}

// ============================================================
// SIDEBAR : sélection lieu
// ============================================================
function selectPlace(placeId) {
  if (placeId && placeId !== state.selectedPlaceId && window.track) window.track('Lieu', placeId);
  const { places } = getFilteredData();
  const place = places.find(p => p.id === placeId);
  if (!place) return;
  state.selectedPlaceId = placeId;
  state.sidebarTab = 'place';
  // re-render markers and links for focus narrative
  renderMarkers(places);
  renderLinks(places);
  document.querySelectorAll('.top-place-row').forEach(row => {
    row.classList.toggle('selected', row.dataset.placeId === placeId);
  });
  map.flyTo([place.lat, place.lng], Math.max(map.getZoom(), 5), { duration: 0.6 });
  if (EMBED) {
    // Pas de panneau dans la carte intégrée : une bulle avec le lien vers la carte complète
    const n = nInv(place);
    L.popup({ className: 'embed-popup', offset: [0, -6] }).setLatLng([place.lat, place.lng])
      .setContent(`<strong>${escapeHtml(pName(place))}</strong><br>${n} ${t(n > 1 ? 'sidebar_count_many' : 'sidebar_count_one')}<br>
        <a href="${escapeHtml(fullMapUrl(`place=${encodeURIComponent(place.id)}`))}" target="_blank" rel="noopener">${t('embed_see')} ↗</a>`).openOn(map);
  } else {
    renderSidebar(place);
  }
  writeUrlState();
}
// Signaler une erreur : ouvre un ticket prérempli sur GitHub (compte GitHub nécessaire).
// Si REPORT_EMAIL est renseigné, un courriel prérempli est proposé à la place.
const REPORT_EMAIL = '';
function reportUrl(kind, name, url) {
  const title = `[Signalement] ${kind} : ${name}`;
  const body = `Page : ${url}\n\nCe qui est faux ou manque :\n\n\nSource qui permet de corriger (lien, document) :\n`;
  if (REPORT_EMAIL) return `mailto:${REPORT_EMAIL}?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
  return `https://github.com/Zufferdi/MAPAEOW/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}&labels=signalement`;
}
// Adresse de la carte complète (depuis la carte intégrée)
function fullMapUrl(hash) {
  const base = location.origin + location.pathname;
  return hash ? `${base}#${hash}` : base;
}
// Code à coller pour intégrer la vue actuelle dans un article
function embedCode() {
  const h = location.hash.replace(/^#/, '').split('&').filter(p => p && !p.startsWith('ui=')).join('&');
  const src = `${location.origin}${location.pathname}?embed=1${h ? `#${h}&ui=${CURRENT_LANG}` : `#ui=${CURRENT_LANG}`}`;
  return `<iframe src="${src}" width="100%" height="520" style="border:0" loading="lazy" title="${escapeHtml(t('embed_title'))}"></iframe>`;
}

function fmtDate(d) {
  const [y, m, day] = d.split('-');
  const monthsFR = ['JAN','FÉV','MAR','AVR','MAI','JUN','JUL','AOÛ','SEP','OCT','NOV','DÉC'];
  const monthsEN = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
  const months = CURRENT_LANG === 'en' ? monthsEN : monthsFR;
  return `${day} ${months[parseInt(m,10)-1]} ${y}`;
}
function fmtMonth(d) {
  const [y, m] = d.split('-');
  const monthsFR = ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
  const monthsEN = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${(CURRENT_LANG === 'en' ? monthsEN : monthsFR)[parseInt(m, 10) - 1]} ${y}`;
}
function fmtCoord(v, pos, neg) {
  return `${Math.abs(v).toFixed(4)}° ${v >= 0 ? pos : neg}`;
}

function buildSidebarTabs() {
  const placeLabel = state.selectedPlaceId ? t('sidebar_tab_place') : t('sidebar_tab_home');
  return `
    <div class="sidebar-tabs">
      <button class="sidebar-tab${state.sidebarTab === 'place' ? ' active' : ''}" data-tab="place">${placeLabel}</button>
      <button class="sidebar-tab${state.sidebarTab === 'stats' ? ' active' : ''}" data-tab="stats">${t('sidebar_tab_stats')}</button>
    </div>`;
}

function attachTabHandlers() {
  document.querySelectorAll('.sidebar-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      state.sidebarTab = btn.dataset.tab;
      writeUrlState();
      render();
    });
  });
}

function renderSidebar(place) {
  // Articles dans la langue active
  // Une carte par enquête, dans la langue de l'interface quand elle existe
  // (place.articles est déjà dédoublonné : une version par enquête)
  const allArticles = dedupeIds(place.articles).map(aid => articlesById[aid]).filter(Boolean);
  // Enquêtes centrées sur ce lieu (titre, chapeau ou mentions répétées) en premier
  const coreGroups = new Set(((DATA.places.find(p => p.id === place.id) || {}).core || [])
    .map(id => articlesById[id]).filter(Boolean).map(groupOf));
  const isCore = a => coreGroups.has(groupOf(a));
  const articlesInLang = allArticles.slice()
    .sort((a, b) => (isCore(b) - isCore(a)) || b.date.localeCompare(a.date));
  const nCore = articlesInLang.filter(isCore).length;
  // Les autres versions (traductions) des mêmes enquêtes, repliées en bas
  const shown = new Set(articlesInLang.map(a => a.id));
  const articlesOtherLang = articlesInLang
    .flatMap(a => (groupMembers[groupOf(a)] || []).filter(m => !shown.has(m.id)))
    .sort((a, b) => b.date.localeCompare(a.date));

  const fullPlace = DATA.places.find(p => p.id === place.id);
  const totalForPlace = countInvestigations((fullPlace ? dedupeIds(fullPlace.articles) : allArticles.map(a => a.id)).map(id => articlesById[id]).filter(Boolean));
  const filtersActive = state.filters.categories.size > 0 || state.filters.languages.size > 0 || state.filters.dateRange !== null;
  const totalLine = filtersActive ? `<span class="total">/ ${totalForPlace} ${t('sidebar_count_total')}</span>` : '';
  const isEmerging = state.emergingPlaceIds.has(place.id);
  const countWord = countInvestigations(articlesInLang) === 1 ? t('sidebar_count_one') : t('sidebar_count_many');
  const sidebar = document.getElementById('sidebar');

  // Période couverte par les enquêtes qui citent le lieu (remplace les coordonnées)
  const datesSorted = allArticles.map(a => a.date).sort();
  let periodLine = '';
  if (datesSorted.length) {
    const first = fmtMonth(datesSorted[0]);
    const last = fmtMonth(datesSorted[datesSorted.length - 1]);
    periodLine = `<div class="period"><strong>${t('sidebar_period')}</strong>${first === last ? first : `${first} → ${last}`}</div>`;
  }

  // Helper pour rendre une carte article
  const articleCard = a => `
    <li class="article-item">
      <a class="article-card${a.image ? ' has-image' : ''}${isUN(a) ? ' is-un' : ''}" href="${escapeHtml(sourceUrl(a, place.name))}" target="_blank" rel="noopener">
        ${a.image ? `<img class="article-thumb" src="${escapeHtml(thumbUrl(a.image, 640))}" alt="" loading="lazy">` : ''}
        <div class="meta-row">
          <span class="category">${escapeHtml(a.category)}</span>
          ${isCore(a) ? `<span class="core-tag" title="${escapeHtml(t('core_hint'))}">${t('core_tag')}</span>` : ''}
          <span class="date">${isUN(a) ? `${fmtDate(a.date)} · ` : ''}${a.source ? escapeHtml(bookPagesLabel(a, place.name)) : fmtDate(a.date)}</span>
        </div>
        <h3>${escapeHtml(sourceTitle(a))}</h3>
        <p class="excerpt">${isUN(a) ? escapeHtml(t('un_excerpt')) : escapeHtml(a.excerpt || '')}</p>
        <span class="arrow">${isUN(a) ? t('un_read') : a.source ? t('book_read') : t('sidebar_read')}</span>
      </a>
      <div class="article-actions">
        <button class="show-on-map" data-group="${escapeHtml(groupOf(a))}">◎ ${t('inv_show_on_map')}</button>
        ${a.archive && !a.source ? `<a class="archive-link" href="${escapeHtml(a.archive)}" target="_blank" rel="noopener" title="${escapeHtml(t('archive_hint'))}">⧉ ${t('archive_link')}</a>` : ''}
      </div>
    </li>`;

  // Section "autre langue" si fallback
  let otherLangSection = '';
  if (articlesInLang.length === 0 && articlesOtherLang.length > 0) {
    otherLangSection = `
      <div style="padding: 32px 24px; text-align: center; border-bottom: 1px solid var(--border-soft);">
        <p style="font-family: var(--serif); font-style: italic; color: var(--text-dim); margin: 0 0 14px;">
          ${t('sidebar_no_articles_lang')}
        </p>
        <button class="share-btn" id="show-other-lang-btn" style="margin: 0 auto;">
          <span>${t('sidebar_show_other_lang')}</span>
        </button>
      </div>`;
  } else if (articlesInLang.length > 0 && articlesOtherLang.length > 0) {
    // S'il y a des articles dans les 2 langues, propose un toggle discret en bas
    otherLangSection = `
      <div style="padding: 16px 24px; text-align: center; border-top: 1px solid var(--border-soft);">
        <button class="share-btn" id="show-other-lang-btn" style="margin: 0 auto;">
          <span>+ ${articlesOtherLang.length} ${t('sidebar_show_other_lang').toLowerCase()}</span>
        </button>
      </div>`;
  }

  // Section "Entités liées" : personnes/orgs co-mentionnées dans les articles de ce lieu
  const placeEntities = (entitiesByPlace[place.id] || []).slice(0, 12);
  let entitiesSection = '';
  if (placeEntities.length > 0) {
    const baseHref = './entities/';
    entitiesSection = `
      <div class="place-entities-section">
        <div class="place-entities-title">
          <span>${t('sidebar_related_entities')}</span>
          <a href="${baseHref}" target="_blank" rel="noopener" class="place-entities-link">${t('sidebar_open_index')} ↗</a>
        </div>
        <div class="place-entities-list">
          ${placeEntities.map(e => `
            <a href="${baseHref}#entity=${encodeURIComponent(e.key)}" target="_blank" rel="noopener" class="place-entity-pill" data-type="${e.type}">
              <span class="place-entity-dot"></span>
              <span class="place-entity-name">${escapeHtml((CURRENT_LANG === 'en' && e.name_en) || e.name)}</span>
              <span class="place-entity-count">${e.count_at_place}</span>
            </a>
          `).join('')}
        </div>
      </div>`;
  }

  // Résumé thématique (généré par Claude API via scripts/generate_summaries.py)
  let summarySection = '';
  if (SUMMARIES && SUMMARIES.summaries && SUMMARIES.summaries[place.id]) {
    const entry = SUMMARIES.summaries[place.id];
    // Résumé dans la langue active si dispo, sinon fallback sur la première langue dispo
    const summaryText = entry[CURRENT_LANG] || entry.fr || entry.en;
    if (summaryText) {
      summarySection = `
        <div class="place-summary">
          <div class="place-summary-label">${t('sidebar_summary_label')}</div>
          <div class="place-summary-text">${escapeHtml(summaryText)}</div>
        </div>`;
    }
  }

  sidebar.innerHTML = `
    ${buildSidebarTabs()}
    <div class="sidebar-header">
      <button class="close-btn" id="sidebar-close" aria-label="${t('aria_close')}">✕</button>
      <div class="crumb">${t('sidebar_crumb')}</div>
      <h2>${escapeHtml(pName(place))}${isEmerging ? `<span class="emerging-tag">${t('sidebar_emerging')}</span>` : ''}</h2>
      <div class="country">${escapeHtml(countryLabel(place.country))}${PAYS[place.country] ? ` · <a class="country-page" href="pays/${encodeURIComponent(PAYS[place.country])}${CURRENT_LANG === 'en' ? '.en' : ''}.html">${t('country_page')} →</a>` : ''}</div>
      ${periodLine}
      <div class="count">
        <strong>${countInvestigations(articlesInLang)}</strong>
        <span>${countWord}</span>
        ${totalLine}
      </div>
      ${nCore ? `<div class="core-line" title="${escapeHtml(t('core_hint'))}"><span class="core-dot"></span>${nCore} ${t(nCore > 1 ? 'core_many' : 'core_one')}</div>` : ''}
      <div class="share-row">
        <button class="share-btn" id="embed-code-btn" title="${escapeHtml(t('share_embed_hint'))}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 18l6-6-6-6"/><path d="M8 6l-6 6 6 6"/></svg>
          <span>${t('share_embed')}</span>
        </button>
        <a class="share-btn report-link" href="${escapeHtml(reportUrl('lieu', pName(place), fullMapUrl('place=' + encodeURIComponent(place.id))))}" target="_blank" rel="noopener" title="${escapeHtml(t('report_hint'))}">
          <span>⚑ ${t('report_error')}</span>
        </a>
        <button class="share-btn" id="copy-link-btn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
          <span>${t('sidebar_copy_link')}</span>
        </button>
      </div>
    </div>
    ${summarySection}
    <ul class="articles-list" id="articles-list-primary">
      ${articlesInLang.map(articleCard).join('')}
    </ul>
    ${otherLangSection}
    <ul class="articles-list" id="articles-list-other" style="display:none">
      ${articlesOtherLang.map(articleCard).join('')}
    </ul>
    ${entitiesSection}`;
  sidebar.classList.add('open');
  attachTabHandlers();
  document.getElementById('sidebar-close').addEventListener('click', clearSelection);
  document.getElementById('copy-link-btn').addEventListener('click', e => copyShareUrl(e.currentTarget));
  document.getElementById('embed-code-btn').addEventListener('click', async e => {
    const btn = e.currentTarget, span = btn.querySelector('span'), orig = span.textContent;
    try { await navigator.clipboard.writeText(embedCode()); span.textContent = t('share_embed_copied'); }
    catch (err) { window.prompt(t('share_embed'), embedCode()); }
    setTimeout(() => { span.textContent = orig; }, 1800);
  });
  sidebar.querySelectorAll('.show-on-map').forEach(b => b.addEventListener('click', () => openInvestigation(b.dataset.group)));
  const showOther = document.getElementById('show-other-lang-btn');
  if (showOther) {
    showOther.addEventListener('click', () => {
      const otherList = document.getElementById('articles-list-other');
      if (otherList.style.display === 'none') {
        otherList.style.display = 'block';
        showOther.querySelector('span').textContent = '−';
      } else {
        otherList.style.display = 'none';
        showOther.querySelector('span').textContent = `+ ${articlesOtherLang.length} ${t('sidebar_show_other_lang').toLowerCase()}`;
      }
    });
  }
}

function clearSelection() {
  state.selectedPlaceId = null;
  const { places } = getFilteredData();
  renderMarkers(places);
  renderLinks(places);
  document.querySelectorAll('.top-place-row').forEach(row => row.classList.remove('selected'));
  if (state.sidebarTab === 'stats') renderStatsPanel(places, getFilteredData().validArticleIds);
  else renderEmptySidebar();
  writeUrlState();
}

function renderEmptySidebar() {
  // "À la une" : on prend de préférence des articles dans la langue active
  const recent = DATA.articles.filter(a => langOk(a)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const sidebar = document.getElementById('sidebar');
  sidebar.innerHTML = `
    ${buildSidebarTabs()}
    <div class="sidebar-empty">
      <div class="sidebar-intro">
        <div class="icon">◈</div>
        <p>${t('sidebar_intro')}</p>
        <span class="hint">${t('sidebar_hint')}</span>
      </div>
      <div class="sidebar-features">
        <div class="sidebar-features-label">${t('sidebar_featured')}</div>
        ${recent.map(a => `
          <a class="featured-card${a.image ? ' has-image' : ''}" href="${escapeHtml(a.url)}" target="_blank" rel="noopener">
            ${a.image ? `<img class="featured-thumb" src="${escapeHtml(thumbUrl(a.image, 640))}" alt="" loading="lazy">` : ''}
            <div class="featured-meta">
              <span class="cat" style="color:${catColor(a.category)}">${escapeHtml(a.category)}</span>
              <span>${fmtDate(a.date)}</span>
            </div>
            <h4>${escapeHtml(a.title)}</h4>
          </a>
        `).join('')}
      </div>
    </div>`;
  sidebar.classList.remove('open');
  attachTabHandlers();
}

// ============================================================
// SIDEBAR : ONGLET STATS (feature 4)
// ============================================================
function renderStatsPanel(filteredPlaces, validArticleIds) {
  const articles = DATA.articles.filter(a => validArticleIds.has(a.id));
  const totalMentions = filteredPlaces.reduce((acc, p) => acc + p.articles.length, 0);
  const avgMentions = filteredPlaces.length ? (totalMentions / filteredPlaces.length).toFixed(1) : '0';

  // Distribution par catégorie
  const catCounts = {};
  for (const a of articles) catCounts[a.category] = (catCounts[a.category] || 0) + 1;
  const catSorted = Object.entries(catCounts).sort((a, b) => b[1] - a[1]);
  const maxCat = Math.max(...Object.values(catCounts), 1);

  // Distribution par pays (top 8)
  const countryCounts = {};
  for (const p of filteredPlaces) {
    if (!p.country || p.country === '—') continue;
    countryCounts[p.country] = (countryCounts[p.country] || 0) + p.articles.length;
  }
  const countrySorted = Object.entries(countryCounts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const maxCountry = Math.max(...countrySorted.map(([_, n]) => n), 1);

  // Distribution par mois
  const monthCounts = {};
  let minMonth = '9999-99', maxMonth = '0000-00';
  for (const a of articles) {
    const m = a.date.slice(0, 7);
    monthCounts[m] = (monthCounts[m] || 0) + 1;
    if (m < minMonth) minMonth = m;
    if (m > maxMonth) maxMonth = m;
  }
  // Génère la liste continue de mois entre min et max
  const months = [];
  if (minMonth !== '9999-99' && maxMonth !== '0000-00') {
    let [y, m] = minMonth.split('-').map(Number);
    const [eY, eM] = maxMonth.split('-').map(Number);
    while (y < eY || (y === eY && m <= eM)) {
      const k = `${y}-${String(m).padStart(2,'0')}`;
      months.push({ key: k, count: monthCounts[k] || 0 });
      m++;
      if (m > 12) { m = 1; y++; }
    }
  }
  const maxMonthCount = Math.max(...months.map(m => m.count), 1);

  // Émergents
  const emergingList = [...state.emergingPlaceIds]
    .map(id => DATA.places.find(p => p.id === id))
    .filter(Boolean)
    .filter(p => filteredPlaces.some(fp => fp.id === p.id))
    .sort((a, b) => nInv(b) - nInv(a))
    .slice(0, 5);

  const sidebar = document.getElementById('sidebar');
  sidebar.innerHTML = `
    ${buildSidebarTabs()}
    <div class="stats-panel">
      <div class="stats-bigfig">
        <div class="stats-bigfig-card">
          <div class="stats-bigfig-num">${articles.length}</div>
          <div class="stats-bigfig-label">${t('stats_label_inv')}</div>
        </div>
        <div class="stats-bigfig-card">
          <div class="stats-bigfig-num">${filteredPlaces.length}</div>
          <div class="stats-bigfig-label">${t('stats_label_places')}</div>
        </div>
        <div class="stats-bigfig-card">
          <div class="stats-bigfig-num">${totalMentions}</div>
          <div class="stats-bigfig-label">${t('stats_label_mentions')}</div>
        </div>
        <div class="stats-bigfig-card">
          <div class="stats-bigfig-num">${avgMentions}</div>
          <div class="stats-bigfig-label">${t('stats_label_avg')}</div>
        </div>
      </div>

      <div class="stats-section">
        <div class="stats-section-label">${t('stats_section_monthly')}</div>
        <div class="stats-mini-timeline">
          ${months.map(m => `<div class="stats-mini-timeline-bar" style="height:${(m.count/maxMonthCount)*100}%" title="${m.key} · ${m.count}"></div>`).join('')}
        </div>
        <div class="stats-mini-timeline-axis">
          <span>${months[0]?.key.slice(0,7) || '—'}</span>
          <span>${months[months.length-1]?.key.slice(0,7) || '—'}</span>
        </div>
      </div>

      <div class="stats-section">
        <div class="stats-section-label">${t('stats_section_categories')}</div>
        <div class="stats-bars">
          ${catSorted.map(([cat, n]) => `
            <div class="stats-bar-row" data-filter-cat="${escapeHtml(cat)}">
              <div>
                <div class="stats-bar-name">${escapeHtml(cat)}</div>
                <div class="stats-bar-track"><div class="stats-bar-fill" style="width:${(n/maxCat)*100}%"></div></div>
              </div>
              <div class="stats-bar-count">${n}</div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="stats-section">
        <div class="stats-section-label">${t('stats_section_countries')}</div>
        <div class="stats-bars">
          ${countrySorted.map(([c, n]) => `
            <div class="stats-bar-row">
              <div>
                <div class="stats-bar-name">${escapeHtml(countryLabel(c))}</div>
                <div class="stats-bar-track"><div class="stats-bar-fill" style="width:${(n/maxCountry)*100}%"></div></div>
              </div>
              <div class="stats-bar-count">${n}</div>
            </div>
          `).join('')}
        </div>
      </div>

      ${emergingList.length ? `
        <div class="stats-section">
          <div class="stats-section-label">${t('stats_section_emerging')}</div>
          <div class="stats-bars">
            ${emergingList.map(p => `
              <div class="stats-bar-row" data-place-id="${escapeHtml(p.id)}">
                <div>
                  <div class="stats-bar-name" style="color:var(--emerging)">↑ ${escapeHtml(pName(p))}</div>
                  <div class="top-place-country">${escapeHtml(countryLabel(p.country))}</div>
                </div>
                <div class="stats-bar-count" style="color:var(--emerging)">${nInv(p)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
      <div class="stats-section">
        <div class="stats-section-label">${t('stats_section_export')}</div>
        <div class="export-row">
          <button class="export-btn" data-export="places">↓ ${t('export_places')}</button>
          <button class="export-btn" data-export="investigations">↓ ${t('export_investigations')}</button>
        </div>
        <div class="export-hint">${t('export_hint')}</div>
      </div>
    </div>`;
  attachTabHandlers();
  sidebar.querySelectorAll('[data-export]').forEach(b => b.addEventListener('click', () => exportCsv(b.dataset.export)));
  // click sur catégorie → toggle filtre
  sidebar.querySelectorAll('[data-filter-cat]').forEach(row => {
    row.addEventListener('click', () => {
      const cat = row.dataset.filterCat;
      if (state.filters.categories.has(cat)) state.filters.categories.delete(cat);
      else state.filters.categories.add(cat);
      render(); writeUrlState();
    });
  });
  // click sur lieu émergent → sélectionner
  sidebar.querySelectorAll('[data-place-id]').forEach(row => {
    row.addEventListener('click', () => selectPlace(row.dataset.placeId));
  });
}

// ============================================================
// EXPORT CSV (selon les filtres actifs)
// ============================================================
function exportCsv(kind) {
  const { validArticleIds, places } = getFilteredData();
  const esc = v => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  let rows;
  if (kind === 'places') {
    rows = [['id', 'name', 'name_en', 'country', 'country_en', 'lat', 'lng', 'investigations', 'main_category', 'investigation_urls']];
    places.forEach(p => {
      const full = DATA.places.find(x => x.id === p.id) || p;
      rows.push([p.id, p.name, full.name_en || '', p.country || '', full.country_en || '', p.lat, p.lng,
        nInv(p), mainCategory(p), p.articles.map(id => articlesById[id]?.url).filter(Boolean).join(' ')]);
    });
  } else {
    rows = [['date', 'title', 'lang', 'category', 'url', 'places']];
    const placesByArticle = {};
    places.forEach(p => p.articles.forEach(id => { (placesByArticle[id] = placesByArticle[id] || []).push(p.name); }));
    DATA.articles.filter(a => validArticleIds.has(a.id)).sort((a, b) => b.date.localeCompare(a.date))
      .forEach(a => rows.push([a.date, a.title, a.lang, a.category, a.url, (placesByArticle[a.id] || []).join(' | ')]));
  }
  const csv = '\ufeff' + rows.map(r => r.map(esc).join(',')).join('\n') +
    `\n# Source : INPACT / All Eyes On Wagner — ${location.origin}${location.pathname} — ${new Date().toISOString().slice(0, 10)}\n`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `mapaeow-${kind === 'places' ? (CURRENT_LANG === 'en' ? 'places' : 'lieux') : (CURRENT_LANG === 'en' ? 'investigations' : 'enquetes')}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
