'use strict';

// ============================================================
// I18N — système de traduction bilingue FR/EN
// ============================================================
const I18N = {
  fr: {
    // Splash
    splash_init: "initialisation…",
    splash_articles: "enquêtes indexées",
    splash_places: "lieux cartographiés",
    splash_title_html: "Cartographie<br><em>des Enquêtes</em>",

    // Header
    stat_places: "Lieux",
    stat_investigations: "Enquêtes",
    stat_mentions: "Mentions",
    search_placeholder: "Lieu, personne, enquête…",
    layer_heatmap: "Heatmap",
    layer_points: "Points",
    layer_links: "Liens",
    layer_compare: "Compare",
    layer_tour: "Tour",
    header_index: "Index",
    header_index_title: "Index des personnes et organisations citées",
    about_title: "À propos · Méthodologie",
    search_places: "Lieux",
    search_entities: "Personnes & organisations",
    search_articles: "Enquêtes",
    entity_person: "Personne",
    entity_org: "Organisation",

    // Filterbar
    filter_category: "Catégorie",
    filter_language: "Langue",
    filter_reset: "Réinitialiser",
    filter_filters: "Filtres",
    filter_show: "Afficher",
    filter_countries: "Pays",
    filter_cat_short: "cat.",
    filter_lang_short: "lang.",

    // Top places
    top_places_title: "Lieux les plus mentionnés",
    top_places_emerging: "↑ Émergent",

    // Légende
    legend_title: "Légende",
    legend_density: "Zones les plus citées",
    legend_cooccurrence: "Co-occurrence",
    legend_link_one: "1 enquête",
    legend_link_many: "5+ enquêtes",
    legend_places: "Lieux",
    legend_standard: "Standard",
    legend_hotspot: "Hot spot",
    legend_emerging: "Émergent",
    legend_size: "Taille = nombre d'enquêtes",

    // Tour
    tour_label: "Tour guidé",
    tour_step_label: "étape",
    tour_stop: "Arrêter",

    // Timeline
    timeline_hint: "Glisse pour sélectionner · double-clic pour réinitialiser",
    timeline_scrub: "Scrub",
    timeline_scrub_hint: "Mode scrub : glisse le curseur pour voir l'état à une date",
    timeline_range: "Plage",
    timeline_coverage: "Couverture",
    timeline_range2: "Plage 2",
    timeline_scrub_label: "Scrub",
    timeline_scrub_state: "état de la cartographie à cette date",
    timeline_inv_one: "enquête",
    timeline_inv_many: "enquêtes",

    // Sidebar
    sidebar_tab_place: "Lieu",
    sidebar_tab_home: "Accueil",
    sidebar_tab_stats: "Statistiques",
    sidebar_intro: "Sélectionne un lieu pour voir les enquêtes qui le mentionnent.",
    sidebar_hint: "Clic sur un point ou dans le top 10",
    sidebar_featured: "À la une",
    sidebar_crumb: "Lieu sélectionné",
    sidebar_count_one: "enquête mentionne ce lieu",
    sidebar_count_many: "enquêtes mentionnent ce lieu",
    sidebar_count_total: "sans filtre",
    sidebar_emerging: "↑ Émergent",
    sidebar_copy_link: "Copier le lien",
    sidebar_period: "Période",
    group_layers: "Couches",
    group_modes: "Modes",
    sidebar_related_entities: "Personnes & organisations citées",
    sidebar_summary_label: "Synthèse générée par IA",
    sidebar_open_index: "VOIR L'INDEX",
    sidebar_copied: "Copié !",
    sidebar_read: "Lire l'enquête →",
    sidebar_no_articles_lang: "Aucune enquête disponible en français pour ce lieu.",
    sidebar_show_other_lang: "Voir les enquêtes dans d'autres langues",

    // Stats panel
    stats_section_monthly: "Enquêtes par mois",
    stats_section_categories: "Catégories",
    stats_section_countries: "Top 8 pays par mentions",
    stats_section_emerging: "Lieux émergents (sur la plage active)",
    stats_label_inv: "Enquêtes",
    stats_label_places: "Lieux",
    stats_label_mentions: "Mentions",
    stats_label_avg: "Mentions / lieu",

    // Tooltip
    tooltip_one: "enquête",
    tooltip_many: "enquêtes",
    tooltip_hotspot: "hot spot",
    tooltip_emerging: "↑ Émergent",
    tooltip_last: "Dernière",
    tooltip_appears: "Apparaît dans la 2e période",

    // Toasts
    toast_link_copied: "Lien copié dans le presse-papiers",
    toast_copy_failed: "Impossible de copier (HTTPS requis)",
    toast_compare_on: "Mode comparaison : 2 plages de dates",

    // Modale raccourcis
    shortcuts_title: "Raccourcis clavier",
    kbd_search: "Recherche",
    kbd_close: "Fermer panneau / désélectionner",
    kbd_heatmap: "Toggle Heatmap",
    kbd_markers: "Toggle Markers",
    kbd_links: "Toggle Liens (co-occurrence)",
    kbd_tour: "Lance/arrête le tour guidé",
    kbd_compare: "Mode comparaison de périodes",
    kbd_stats: "Onglet statistiques",
    kbd_countries: "Afficher / cacher les pays",
    kbd_reset: "Réinitialiser tous les filtres",
    kbd_help: "Afficher cette aide",

    // Accessibilité / erreurs
    aria_close: "Fermer",
    aria_collapse: "Réduire",
    aria_shortcuts_hint: "Raccourcis (touche ?)",
    load_error_title: "Les données de la carte n'ont pas pu être chargées",
    load_error_text: "Vérifiez votre connexion puis rechargez la page. Si le problème persiste, les enquêtes restent consultables sur alleyesonwagner.org.",
    load_error_retry: "Recharger",

    // Landing
    landing_eyebrow: "All Eyes On Wagner · INPACT",
    landing_title_html: "Cartographier les <em>enquêtes</em>",
    landing_sub: "Une cartographie bilingue des enquêtes",
    landing_stat_investigations: "Enquêtes",
    landing_stat_locations: "Lieux cartographiés",
    landing_stat_countries: "Pays couverts",
    landing_enter: "Explorer en français",
    landing_enter_map: "Explorer la carte",
    tutorial_label: "Comment l'utiliser",
    tutorial_click: "Cliquez sur un point pour voir les enquêtes qui mentionnent ce lieu",
    tutorial_heatmap: "La heatmap révèle les zones d'intérêt principales",
    tutorial_links: "Activez « Liens » pour voir les co-occurrences entre lieux",
    tutorial_timeline: "Glissez sur la timeline en bas pour filtrer par période",
    tutorial_countries: "Le bouton « Pays » affiche les mentions au niveau national",
    tutorial_index: 'Un <a href="./entities/" class="tutorial-link" target="_blank" rel="noopener">index des personnes &amp; organisations</a> citées est aussi disponible',
  },
  en: {
    splash_init: "initializing…",
    splash_articles: "investigations indexed",
    splash_places: "locations mapped",
    splash_title_html: "Mapping<br><em>the investigations</em>",

    stat_places: "Locations",
    stat_investigations: "Investigations",
    stat_mentions: "Mentions",
    search_placeholder: "Place, person, investigation…",
    layer_heatmap: "Heatmap",
    layer_points: "Points",
    layer_links: "Links",
    layer_compare: "Compare",
    layer_tour: "Tour",
    header_index: "Index",
    header_index_title: "Index of people and organizations cited",
    about_title: "About · Methodology",
    search_places: "Places",
    search_entities: "People & organizations",
    search_articles: "Investigations",
    entity_person: "Person",
    entity_org: "Organization",

    filter_category: "Category",
    filter_language: "Language",
    filter_reset: "Reset",
    filter_filters: "Filters",
    filter_show: "Show",
    filter_countries: "Countries",
    filter_cat_short: "cat.",
    filter_lang_short: "lang.",

    top_places_title: "Most mentioned locations",
    top_places_emerging: "↑ Emerging",

    legend_title: "Legend",
    legend_density: "Most cited areas",
    legend_cooccurrence: "Co-occurrence",
    legend_link_one: "1 investigation",
    legend_link_many: "5+ investigations",
    legend_places: "Locations",
    legend_standard: "Standard",
    legend_hotspot: "Hot spot",
    legend_emerging: "Emerging",
    legend_size: "Size = number of investigations",

    tour_label: "Guided tour",
    tour_step_label: "step",
    tour_stop: "Stop",

    timeline_hint: "Drag to select · double-click to reset",
    timeline_scrub: "Scrub",
    timeline_scrub_hint: "Scrub mode: drag the cursor to see the state at a given date",
    timeline_range: "Range",
    timeline_coverage: "Coverage",
    timeline_range2: "Range 2",
    timeline_scrub_label: "Scrub",
    timeline_scrub_state: "map state at this date",
    timeline_inv_one: "investigation",
    timeline_inv_many: "investigations",

    sidebar_tab_place: "Location",
    sidebar_tab_home: "Home",
    sidebar_tab_stats: "Statistics",
    sidebar_intro: "Select a location to see the investigations that mention it.",
    sidebar_hint: "Click a point or pick from the top 10",
    sidebar_featured: "Featured",
    sidebar_crumb: "Selected location",
    sidebar_count_one: "investigation mentions this location",
    sidebar_count_many: "investigations mention this location",
    sidebar_count_total: "unfiltered",
    sidebar_emerging: "↑ Emerging",
    sidebar_copy_link: "Copy link",
    sidebar_period: "Period",
    group_layers: "Layers",
    group_modes: "Modes",
    sidebar_related_entities: "People & organizations cited",
    sidebar_summary_label: "AI-generated summary",
    sidebar_open_index: "OPEN INDEX",
    sidebar_copied: "Copied!",
    sidebar_read: "Read the investigation →",
    sidebar_no_articles_lang: "No investigation available in English for this location.",
    sidebar_show_other_lang: "Show investigations in other languages",

    stats_section_monthly: "Investigations per month",
    stats_section_categories: "Categories",
    stats_section_countries: "Top 8 countries by mentions",
    stats_section_emerging: "Emerging locations (in active range)",
    stats_label_inv: "Investigations",
    stats_label_places: "Locations",
    stats_label_mentions: "Mentions",
    stats_label_avg: "Mentions / location",

    tooltip_one: "investigation",
    tooltip_many: "investigations",
    tooltip_hotspot: "hot spot",
    tooltip_emerging: "↑ Emerging",
    tooltip_last: "Latest",
    tooltip_appears: "Appears in the 2nd period",

    toast_link_copied: "Link copied to clipboard",
    toast_copy_failed: "Cannot copy (HTTPS required)",
    toast_compare_on: "Compare mode: 2 date ranges",

    shortcuts_title: "Keyboard shortcuts",
    kbd_search: "Search",
    kbd_close: "Close panel / deselect",
    kbd_heatmap: "Toggle Heatmap",
    kbd_markers: "Toggle Markers",
    kbd_links: "Toggle Links (co-occurrence)",
    kbd_tour: "Start/stop guided tour",
    kbd_compare: "Period comparison mode",
    kbd_stats: "Statistics tab",
    kbd_countries: "Show / hide countries",
    kbd_reset: "Reset all filters",
    kbd_help: "Show this help",

    aria_close: "Close",
    aria_collapse: "Collapse",
    aria_shortcuts_hint: "Shortcuts (? key)",
    load_error_title: "The map data could not be loaded",
    load_error_text: "Check your connection and reload the page. If the problem persists, the investigations are still available on alleyesonwagner.org.",
    load_error_retry: "Reload",

    landing_eyebrow: "All Eyes On Wagner · INPACT",
    landing_title_html: "Mapping the <em>investigations</em>",
    landing_sub: "A bilingual investigation map",
    landing_stat_investigations: "Investigations",
    landing_stat_locations: "Locations mapped",
    landing_stat_countries: "Countries covered",
    landing_enter: "Explore in English",
    landing_enter_map: "Open the map",
    tutorial_label: "How to use it",
    tutorial_click: "Click any point to see the investigations that mention it",
    tutorial_heatmap: "The heatmap reveals the main areas of interest",
    tutorial_links: '"Links" toggle shows co-occurrences between locations',
    tutorial_timeline: "Drag on the timeline below to filter by period",
    tutorial_countries: 'The "Countries" button shows mentions at the national level',
    tutorial_index: 'An <a href="./entities/" class="tutorial-link" target="_blank" rel="noopener">index of people &amp; organizations</a> cited is also available',
  }
};

let CURRENT_LANG = 'fr';
function t(key) {
  return (I18N[CURRENT_LANG] && I18N[CURRENT_LANG][key]) || I18N.fr[key] || key;
}

function applyI18n() {
  // Texte
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    const txt = t(key);
    if (txt.includes('<')) el.innerHTML = txt;
    else el.textContent = txt;
  });
  // Placeholder
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    el.placeholder = t(el.getAttribute('data-i18n-placeholder'));
  });
  // aria-label (lecteurs d'écran)
  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
  });
  // Title (tooltip natif)
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    el.title = t(el.getAttribute('data-i18n-title'));
  });
  // Splash titre (avec HTML)
  const splashLogo = document.getElementById('splash-logo');
  if (splashLogo) splashLogo.innerHTML = t('splash_title_html');
  // Landing titre (avec HTML)
  const landingTitle = document.getElementById('landing-title');
  if (landingTitle) landingTitle.innerHTML = t('landing_title_html');
  // Landing description : alterne FR/EN
  document.querySelectorAll('#landing-text [data-lang]').forEach(p => {
    p.style.display = p.dataset.lang === CURRENT_LANG ? '' : 'none';
  });
  // Lang attribute du document
  document.documentElement.lang = CURRENT_LANG;
}

function setLanguage(lang) {
  if (lang !== 'fr' && lang !== 'en') return;
  CURRENT_LANG = lang;
  try { localStorage.setItem('inpact_lang', lang); } catch (e) {}
  // Update les boutons switch
  document.querySelectorAll('[data-set-lang]').forEach(b => {
    b.classList.toggle('active', b.dataset.setLang === lang);
  });
  applyI18n();
  // Mode B : appliquer le filtre langue automatiquement
  // (on remplace le filtre langue, l'utilisateur peut toujours décocher la chip pour voir les deux)
  if (typeof state !== 'undefined' && state.filters) {
    state.filters.languages = new Set([lang]);
  }
  // Re-render TOUTE l'interface dynamique pour appliquer la nouvelle langue + le filtre
  if (typeof DATA !== 'undefined' && DATA) {
    render();
    if (typeof writeUrlState === 'function') writeUrlState();
  }
}

// Langue de l'interface demandée par l'URL : #ui=fr|en.
// Compatibilité : les anciens liens n'avaient que #lang=fr|en (une seule langue),
// qui servait à la fois de langue d'interface et de filtre.
function urlUiLang() {
  try {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const ui = params.get('ui');
    if (ui === 'fr' || ui === 'en') return ui;
    const legacy = params.get('lang');
    if (legacy === 'fr' || legacy === 'en') return legacy;
  } catch (e) {}
  return null;
}

function detectInitialLang() {
  // 1. URL #ui= (ou ancien #lang=)
  const fromUrl = urlUiLang();
  if (fromUrl) return fromUrl;
  // 2. localStorage
  try {
    const saved = localStorage.getItem('inpact_lang');
    if (saved === 'fr' || saved === 'en') return saved;
  } catch (e) {}
  // 3. navigator.language
  const nav = (navigator.language || 'fr').toLowerCase();
  return nav.startsWith('en') ? 'en' : 'fr';
}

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
  // Skip si la langue est explicitement dans l'URL ou si le user a déjà choisi
  if (urlUiLang()) return true;
  try {
    if (localStorage.getItem('inpact_lang')) return true;
  } catch (e) {}
  return false;
}

function fillLandingStats(data) {
  const el = id => document.getElementById(id);
  el('landing-stat-articles').textContent = data.articles.length;
  el('landing-stat-places').textContent = data.places.length;
  // Compte des pays uniques
  const countries = new Set(data.places.map(p => p.country).filter(c => c && c !== '—'));
  el('landing-stat-countries').textContent = countries.size;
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
    const res = await fetch('./data.json', { cache: 'no-store' });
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
    const res = await fetch('./entities.json', { cache: 'no-store' });
    if (res.ok) return await res.json();
  } catch (e) {}
  return null;  // entities.json optionnel : la carte marche sans
}

async function loadSummaries() {
  try {
    const res = await fetch('./place_summaries.json', { cache: 'no-store' });
    if (res.ok) return await res.json();
  } catch (e) {}
  return null;  // place_summaries.json optionnel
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
  layers: { heat: true, markers: true, links: false },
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
let heatLayer = null;
let markerLayer;
let linkLayer;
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
    const defaultLayers = state.layers.heat && state.layers.markers && !state.layers.links;
    if (!defaultLayers) params.set('layers', layers.join(','));
    if (state.showCountries) params.set('countries', '1');
    if (state.sidebarTab === 'stats') params.set('tab', 'stats');
    const hash = params.toString();
    const newUrl = hash ? `#${hash}` : window.location.pathname + window.location.search;
    history.replaceState(null, '', newUrl);
  });
}

function getShareUrl() {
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
  await new Promise(r => setTimeout(r, 1200));
  await animateCounter(DATA.articles.length, t('splash_articles'));
  await new Promise(r => setTimeout(r, 250));
  await animateCounter(DATA.places.length, t('splash_places'));
  await new Promise(r => setTimeout(r, 600));
  document.getElementById('splash').classList.add('hidden');
  setTimeout(() => { state.initialLoad = false; }, 2000);
}

// ============================================================
// MAP INIT
// ============================================================
function initMap() {
  map = L.map('map', {
    center: [22, 12], zoom: 3, minZoom: 2, maxZoom: 12,
    worldCopyJump: true, zoomControl: false, attributionControl: true,
  });
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
    attribution: '© Esri · © OpenStreetMap · INPACT',
    maxZoom: 16,
  }).addTo(map);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 16, pane: 'shadowPane',
  }).addTo(map);
  markerLayer = L.layerGroup().addTo(map);
  linkLayer = L.layerGroup();
  map.on('click', (e) => {
    if (!e.originalEvent.target.closest('.leaflet-marker-icon')) {
      clearSelection();
    }
  });
}

// ============================================================
// FILTRAGE
// ============================================================
function articleMatchesFilters(a, range) {
  if (state.filters.categories.size && !state.filters.categories.has(a.category)) return false;
  if (state.filters.languages.size && !state.filters.languages.has(a.lang)) return false;
  const r = range !== undefined ? range : state.filters.dateRange;
  if (r) {
    const [s, e] = r;
    if (a.date < s || a.date > e) return false;
  }
  return true;
}

function getFilteredData(range) {
  const validArticleIds = new Set(
    DATA.articles.filter(a => articleMatchesFilters(a, range)).map(a => a.id)
  );
  const places = DATA.places
    .map(p => ({ ...p, articles: p.articles.filter(id => validArticleIds.has(id)) }))
    .filter(p => p.articles.length > 0);
  return { validArticleIds, places };
}

// ============================================================
// HOT + EMERGING
// ============================================================
function computeHotPlaces(filteredPlaces) {
  // Recalculé à chaque render selon les filtres actifs (langues, catégories, dates)
  // Un lieu est "hot" s'il est dans le top 5% des mentions sur la vue filtrée
  // (les pays et grandes zones n'entrent dans le calcul que s'ils sont affichés)
  const source = (filteredPlaces || DATA.places).filter(p => state.showCountries || !isCountry(p));
  const sorted = [...source].sort((a, b) => b.articles.length - a.articles.length);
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
    if (state.filters.languages.size && !state.filters.languages.has(a.lang)) return false;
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
  const points = placesForHeat.map(p => [p.lat, p.lng, Math.min(p.articles.length, 10)]);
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
  const langFilter = state.filters.languages;
  const articlesAll = place.articles.map(aid => articlesById[aid]).filter(Boolean);
  const articles = (langFilter && langFilter.size > 0)
    ? articlesAll.filter(a => langFilter.has(a.lang))
    : articlesAll;
  if (!articles.length) return `<strong>${escapeHtml(place.name)}</strong>`;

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
  const word = articles.length > 1 ? t('tooltip_many') : t('tooltip_one');
  const tags = [`${articles.length} ${word}`, escapeHtml(place.country)];
  if (isHot) tags.push(t('tooltip_hotspot'));
  let html = `<strong>${escapeHtml(place.name)}</strong>`;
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

  const sorted = [...filteredPlaces].sort((a, b) => b.articles.length - a.articles.length);
  sorted.forEach((place, idx) => {
    const count = place.articles.length;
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
    if (connected) {
      if (connected.has(place.id) && !isSelected) classes.push('connected');
      else if (!connected.has(place.id)) classes.push('dimmed');
    }
    const delay = state.initialLoad ? Math.min(idx * 25, 1500) : 0;
    const icon = L.divIcon({
      className: '',
      html: `<div class="${classes.join(' ')}" style="width:${size}px;height:${size}px;${state.initialLoad ? `animation-delay:${delay}ms;` : ''}"></div>`,
      iconSize: [size, size],
      iconAnchor: [size/2, size/2],
    });
    const marker = L.marker([place.lat, place.lng], { icon, riseOnHover: true });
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
      `<strong>${escapeHtml(link.a.name)} ↔ ${escapeHtml(link.b.name)}</strong><div class="meta">${link.weight} ${link.weight > 1 ? t('tooltip_many') : t('tooltip_one')}</div>`,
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
    marker.bindTooltip(`<strong>${escapeHtml(place.name)}</strong><div class="meta tooltip-emerging">${t('tooltip_appears')}</div>`, { direction: 'top' });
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
  document.getElementById('stat-articles').textContent = validArticleIds.size;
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
    if (state.filters.languages.size && !state.filters.languages.has(a.lang)) return false;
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
    totalByCat[a.category] = (totalByCat[a.category] || 0) + 1;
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
              ${escapeHtml(cat)}${countHtml}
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
    .sort((a, b) => b.articles.length - a.articles.length)
    .slice(0, 10);
  list.innerHTML = top.map((p, idx) => {
    const isSelected = p.id === state.selectedPlaceId;
    const isEmerging = state.emergingPlaceIds.has(p.id);
    return `<button class="top-place-row${isSelected ? ' selected' : ''}" data-place-id="${escapeHtml(p.id)}">
      <span class="top-place-rank">${String(idx + 1).padStart(2, '0')}</span>
      <span class="top-place-name-wrap">
        <span class="top-place-name">${escapeHtml(p.name)}${isEmerging ? `<span class="top-place-emerging-badge">${t('top_places_emerging')}</span>` : ''}</span>
        <span class="top-place-country">${escapeHtml(p.country)}</span>
      </span>
      <span class="top-place-count">${p.articles.length}</span>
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
  renderStats(places, validArticleIds);
  renderFilterBar();
  renderTopPlaces(places);
  renderTimelineSelection();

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
  renderSidebar(place);
  writeUrlState();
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
  const allArticles = place.articles.map(aid => articlesById[aid]).filter(Boolean);
  const articlesInLang = allArticles
    .filter(a => a.lang === CURRENT_LANG)
    .sort((a, b) => b.date.localeCompare(a.date));
  const articlesOtherLang = allArticles
    .filter(a => a.lang !== CURRENT_LANG)
    .sort((a, b) => b.date.localeCompare(a.date));

  const totalForPlace = (DATA.places.find(p => p.id === place.id) || {}).articles?.length || allArticles.length;
  const filtersActive = state.filters.categories.size > 0 || state.filters.languages.size > 0 || state.filters.dateRange !== null;
  const totalLine = filtersActive ? `<span class="total">/ ${totalForPlace} ${t('sidebar_count_total')}</span>` : '';
  const isEmerging = state.emergingPlaceIds.has(place.id);
  const countWord = articlesInLang.length === 1 ? t('sidebar_count_one') : t('sidebar_count_many');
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
    <li>
      <a class="article-card" href="${escapeHtml(a.url)}" target="_blank" rel="noopener">
        <div class="meta-row">
          <span class="category">${escapeHtml(a.category)}</span>
          <span class="date">${fmtDate(a.date)}</span>
        </div>
        <h3>${escapeHtml(a.title)}</h3>
        <p class="excerpt">${escapeHtml(a.excerpt || '')}</p>
        <span class="arrow">${t('sidebar_read')}</span>
      </a>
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

  // Résumé thématique (généré par Claude API via generate_summaries.py)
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
      <h2>${escapeHtml(place.name)}${isEmerging ? `<span class="emerging-tag">${t('sidebar_emerging')}</span>` : ''}</h2>
      <div class="country">${escapeHtml(place.country)}</div>
      ${periodLine}
      <div class="count">
        <strong>${articlesInLang.length}</strong>
        <span>${countWord}</span>
        ${totalLine}
      </div>
      <div class="share-row">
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
  const inLang = DATA.articles.filter(a => a.lang === CURRENT_LANG).sort((a, b) => b.date.localeCompare(a.date));
  const recent = (inLang.length >= 3 ? inLang : DATA.articles.slice().sort((a, b) => b.date.localeCompare(a.date))).slice(0, 3);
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
          <a class="featured-card" href="${escapeHtml(a.url)}" target="_blank" rel="noopener">
            <div class="featured-meta">
              <span class="cat">${escapeHtml(a.category)}</span>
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
    .sort((a, b) => b.articles.length - a.articles.length)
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
                <div class="stats-bar-name">${escapeHtml(c)}</div>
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
                  <div class="stats-bar-name" style="color:var(--emerging)">↑ ${escapeHtml(p.name)}</div>
                  <div class="top-place-country">${escapeHtml(p.country)}</div>
                </div>
                <div class="stats-bar-count" style="color:var(--emerging)">${p.articles.length}</div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
    </div>`;
  attachTabHandlers();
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
// SEARCH (avec raccourci /)
// ============================================================
function setupSearch() {
  const input = document.getElementById('search');
  const wrap = input.closest('.search-wrap');

  // Crée le dropdown s'il n'existe pas
  let dropdown = document.getElementById('search-dropdown');
  if (!dropdown) {
    dropdown = document.createElement('div');
    dropdown.id = 'search-dropdown';
    dropdown.className = 'search-dropdown';
    wrap.appendChild(dropdown);
  }

  // Recherche insensible à la casse et aux accents (« geneve » trouve Genève)
  const fold = normalizeForMatch;
  const has = (text, q) => fold(text).includes(q);

  function buildResults(query) {
    const q = fold(query);
    if (q.length < 2) return { places: [], entities: [], articles: [] };
    const { places } = getFilteredData();

    // Lieux : nom / pays match (les noms qui commencent par la saisie d'abord)
    const placesMatched = places
      .filter(p => has(p.name, q) || has(p.country, q))
      .sort((a, b) => (fold(b.name).startsWith(q) - fold(a.name).startsWith(q)) || (b.articles.length - a.articles.length))
      .slice(0, 5);

    // Entités : nom (FR ou EN) / notes match (depuis ENTITIES global)
    const entitiesMatched = ENTITIES && ENTITIES.entities
      ? ENTITIES.entities
          .filter(e => has(e.name, q) || has(e.name_en, q) || has(e.notes, q))
          .slice(0, 5)
      : [];

    // Articles : titre / excerpt match
    const articlesMatched = (DATA.articles || [])
      .filter(a => has(a.title, q) || has(a.excerpt, q))
      .slice(0, 4);

    return { places: placesMatched, entities: entitiesMatched, articles: articlesMatched };
  }

  function renderDropdown(query) {
    const { places, entities, articles } = buildResults(query);
    if (places.length === 0 && entities.length === 0 && articles.length === 0) {
      dropdown.classList.remove('open');
      dropdown.innerHTML = '';
      return;
    }
    let html = '';
    if (places.length) {
      html += `<div class="search-section-label">${t('search_places')}</div>`;
      html += places.map(p => `<button class="search-item" data-action="place" data-id="${escapeHtml(p.id)}">
        <span class="search-icon">●</span>
        <span class="search-name">${escapeHtml(p.name)}</span>
        <span class="search-meta">${escapeHtml(p.country || '')} · ${p.articles.length}</span>
      </button>`).join('');
    }
    if (entities.length) {
      html += `<div class="search-section-label">${t('search_entities')}</div>`;
      html += entities.map(e => {
        const dotClass = e.type === 'PERSON' ? 'person' : 'org';
        return `<button class="search-item" data-action="entity" data-key="${escapeHtml(e.key)}">
          <span class="search-icon-dot ${dotClass}"></span>
          <span class="search-name">${escapeHtml(e.name)}</span>
          <span class="search-meta">${e.type === 'PERSON' ? t('entity_person') : t('entity_org')} · ${e.count}</span>
        </button>`;
      }).join('');
    }
    if (articles.length) {
      html += `<div class="search-section-label">${t('search_articles')}</div>`;
      html += articles.map(a => `<a class="search-item" href="${escapeHtml(a.url)}" target="_blank" rel="noopener">
        <span class="search-icon">▢</span>
        <span class="search-name">${escapeHtml(a.title || '')}</span>
        <span class="search-meta">${escapeHtml(a.lang.toUpperCase())} · ${escapeHtml(a.date.slice(0, 7))}</span>
      </a>`).join('');
    }
    dropdown.innerHTML = html;
    dropdown.classList.add('open');

    // Attach handlers
    dropdown.querySelectorAll('button.search-item').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        if (action === 'place') {
          selectPlace(btn.dataset.id);
          input.value = '';
          dropdown.classList.remove('open');
        } else if (action === 'entity') {
          window.open(`./entities/?#entity=${encodeURIComponent(btn.dataset.key)}`, '_blank');
        }
      });
    });
  }

  input.addEventListener('input', e => {
    renderDropdown(e.target.value);
  });
  input.addEventListener('focus', e => {
    if (e.target.value.length >= 2) renderDropdown(e.target.value);
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const q = fold(e.target.value);
      if (q.length < 2) return;  // champ vide : ne sélectionne rien
      const match = buildResults(q).places[0];
      if (match) {
        selectPlace(match.id);
        input.value = match.name;
        dropdown.classList.remove('open');
      }
    }
    if (e.key === 'Escape') {
      input.value = '';
      input.blur();
      dropdown.classList.remove('open');
      clearSelection();
    }
  });
  // Click outside : ferme dropdown
  document.addEventListener('click', e => {
    if (!wrap.contains(e.target)) dropdown.classList.remove('open');
  });
}

// ============================================================
// LAYER TOGGLES
// ============================================================
function setupToggles() {
  document.querySelectorAll('[data-layer]').forEach(btn => {
    btn.addEventListener('click', () => {
      const layer = btn.dataset.layer;
      state.layers[layer] = !state.layers[layer];
      btn.classList.toggle('active', state.layers[layer]);
      render();
      writeUrlState();
    });
  });
}

// ============================================================
// RESET
// ============================================================
function setupReset() {
  document.getElementById('reset-btn').addEventListener('click', () => {
    state.filters.categories.clear();
    state.filters.languages.clear();
    state.filters.dateRange = null;
    state.filters.dateRange2 = null;
    state.showCountries = false;
    document.getElementById('toggle-countries').classList.remove('active');
    if (state.compareMode) toggleCompareMode();
    render();
    writeUrlState();
  });
}

function setupCountriesToggle() {
  const btn = document.getElementById('toggle-countries');
  if (!btn) return;
  btn.classList.toggle('active', state.showCountries);
  btn.addEventListener('click', () => {
    state.showCountries = !state.showCountries;
    btn.classList.toggle('active', state.showCountries);
    render();
    writeUrlState();
  });
}

// ============================================================
// COLLAPSIBLES
// ============================================================
function setupCollapsibles() {
  const legend = document.getElementById('legend');
  const legendHeader = document.getElementById('legend-header');
  const legendToggle = document.getElementById('legend-toggle');
  legendHeader.addEventListener('click', () => {
    const collapsed = legend.classList.toggle('collapsed');
    legendToggle.textContent = collapsed ? '+' : '−';
  });

  const tp = document.getElementById('top-places');
  const tpHeader = tp.querySelector('.top-places-header');
  const tpToggle = document.getElementById('top-places-toggle');
  tpHeader.addEventListener('click', () => {
    const collapsed = tp.classList.toggle('collapsed');
    if (tpToggle) tpToggle.textContent = collapsed ? '+' : '−';
  });
}

// ============================================================
// TOUR GUIDÉ
// ============================================================
const TOUR_STEP_DURATION = 6500;

function startTour() {
  // On garde le filtre de langue (version FR / EN) mais on retire les autres filtres,
  // puis on visite les lieux les plus cités parmi ceux affichés sur la carte.
  state.filters.categories.clear();
  state.filters.dateRange = null;
  if (state.compareMode) toggleCompareMode();
  const top = getFilteredData().places
    .filter(p => state.showCountries || !isCountry(p))
    .sort((a, b) => b.articles.length - a.articles.length)
    .slice(0, 6);
  if (top.length < 2) { render(); return; }
  state.tour.active = true;
  state.tour.places = top;
  state.tour.index = -1;
  document.getElementById('tour-btn').classList.add('active');
  document.getElementById('tour-indicator').classList.add('active');
  document.getElementById('tour-total').textContent = top.length;
  render();
  tourNext();
}

function tourNext() {
  if (!state.tour.active) return;
  state.tour.index++;
  if (state.tour.index >= state.tour.places.length) {
    stopTour();
    return;
  }
  const place = state.tour.places[state.tour.index];
  document.getElementById('tour-step').textContent = state.tour.index + 1;
  selectPlace(place.id);
  state.tour.timer = setTimeout(tourNext, TOUR_STEP_DURATION);
}

function stopTour() {
  state.tour.active = false;
  if (state.tour.timer) { clearTimeout(state.tour.timer); state.tour.timer = null; }
  document.getElementById('tour-btn').classList.remove('active');
  document.getElementById('tour-indicator').classList.remove('active');
}

function setupTour() {
  document.getElementById('tour-btn').addEventListener('click', () => {
    if (state.tour.active) stopTour();
    else startTour();
  });
  document.getElementById('tour-stop').addEventListener('click', stopTour);
}

// ============================================================
// COMPARE MODE
// ============================================================
function toggleCompareMode() {
  state.compareMode = !state.compareMode;
  document.getElementById('compare-btn').classList.toggle('active', state.compareMode);
  if (state.compareMode) {
    // Initialise avec deux moitiés de la plage de données
    const allDates = DATA.articles.map(a => a.date).sort();
    if (!allDates.length) { state.compareMode = false; return; }
    const first = allDates[0], last = allDates[allDates.length-1];
    const midMs = (new Date(first).getTime() + new Date(last).getTime()) / 2;
    const midISO = new Date(midMs).toISOString().slice(0, 10);
    state.filters.dateRange = [first, midISO];
    state.filters.dateRange2 = [midISO, last];
    showToast(t('toast_compare_on'));
  } else {
    state.filters.dateRange2 = null;
  }
  render();
  writeUrlState();
}

// ============================================================
// MODALE RACCOURCIS
// ============================================================
function setupShortcutsModal() {
  const modal = document.getElementById('shortcuts-modal');
  const open = () => modal.classList.add('open');
  const close = () => modal.classList.remove('open');
  // Accès depuis la fenêtre « À propos » (le bouton ? de l'en-tête a été retiré)
  document.querySelectorAll('.open-shortcuts').forEach(btn => btn.addEventListener('click', () => {
    document.getElementById('about-modal').classList.remove('open');
    open();
  }));
  document.getElementById('shortcuts-close').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
}

// ============================================================
// MODALE À PROPOS / MÉTHODOLOGIE
// ============================================================
function setupAboutModal() {
  const modal = document.getElementById('about-modal');
  const open = () => {
    // Sync le contenu avec la langue active
    modal.querySelectorAll('[data-lang-content]').forEach(el => {
      el.style.display = el.getAttribute('data-lang-content') === CURRENT_LANG ? '' : 'none';
    });
    modal.classList.add('open');
  };
  const close = () => modal.classList.remove('open');
  document.getElementById('about-btn').addEventListener('click', open);
  document.getElementById('about-close').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
}

// ============================================================
// RACCOURCIS CLAVIER (feature 5)
// ============================================================
function setupKeyboardShortcuts() {
  document.addEventListener('keydown', e => {
    // Laisser passer les raccourcis du navigateur (Ctrl+C, Cmd+R, Ctrl+L…)
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Ne pas intercepter si dans un input
    if (e.target.matches('input, textarea, select')) {
      // Sauf Escape qui est géré par l'input lui-même
      return;
    }
    // Escape global : ferme modale puis désélection
    if (e.key === 'Escape') {
      const modal = document.getElementById('shortcuts-modal');
      if (modal.classList.contains('open')) { modal.classList.remove('open'); return; }
      const aboutModal = document.getElementById('about-modal');
      if (aboutModal.classList.contains('open')) { aboutModal.classList.remove('open'); return; }
      if (state.tour.active) { stopTour(); return; }
      if (state.selectedPlaceId) clearSelection();
      return;
    }
    // /
    if (e.key === '/') {
      e.preventDefault();
      document.getElementById('search').focus();
      return;
    }
    // ?
    if (e.key === '?') {
      e.preventDefault();
      document.getElementById('shortcuts-modal').classList.add('open');
      return;
    }
    const k = e.key.toLowerCase();
    if (k === 'h') { state.layers.heat = !state.layers.heat; document.querySelector('[data-layer="heat"]').classList.toggle('active', state.layers.heat); render(); writeUrlState(); }
    else if (k === 'm') { state.layers.markers = !state.layers.markers; document.querySelector('[data-layer="markers"]').classList.toggle('active', state.layers.markers); render(); writeUrlState(); }
    else if (k === 'l') { state.layers.links = !state.layers.links; document.querySelector('[data-layer="links"]').classList.toggle('active', state.layers.links); render(); writeUrlState(); }
    else if (k === 't') { if (state.tour.active) stopTour(); else startTour(); }
    else if (k === 'c') { toggleCompareMode(); }
    else if (k === 's') { state.sidebarTab = state.sidebarTab === 'stats' ? 'place' : 'stats'; render(); writeUrlState(); }
    else if (k === 'r') { document.getElementById('reset-btn').click(); }
    else if (k === 'p') { document.getElementById('toggle-countries').click(); }
  });
}

// ============================================================
// HELPERS
// ============================================================
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// ============================================================
// TIMELINE — avec brush, range2 (compare), scrub cursor
// ============================================================
const Timeline = (() => {
  let bins = [];
  let domain = null;
  let svgEl;
  const PAD_LEFT = 14, PAD_RIGHT = 14, PAD_TOP = 26, PAD_BOTTOM = 26;
  let dims = { w: 0, h: 0 };
  let dragging = null;

  function buildBins(articles) {
    if (!articles.length) return [];
    const sorted = articles.map(a => a.date).sort();
    const minDate = sorted[0], maxDate = sorted[sorted.length-1];
    let [y, m] = minDate.split('-').map(Number);
    const [endY, endM] = maxDate.split('-').map(Number);
    const counts = {};
    for (const d of sorted) {
      const k = d.substring(0, 7);
      counts[k] = (counts[k] || 0) + 1;
    }
    const result = [];
    while (y < endY || (y === endY && m <= endM)) {
      const key = `${y}-${String(m).padStart(2,'0')}`;
      const startISO = `${key}-01`;
      const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const endISO = `${key}-${String(lastDay).padStart(2,'0')}`;
      result.push({ month: key, count: counts[key] || 0, startISO, endISO });
      m++;
      if (m > 12) { m = 1; y++; }
    }
    return result;
  }

  function setupSize() {
    const wrap = document.getElementById('timeline-wrap');
    dims.w = wrap.clientWidth;
    dims.h = wrap.clientHeight;
    svgEl.setAttribute('viewBox', `0 0 ${dims.w} ${dims.h}`);
    svgEl.setAttribute('width', dims.w);
    svgEl.setAttribute('height', dims.h);
  }

  function binAtX(x) {
    const innerW = dims.w - PAD_LEFT - PAD_RIGHT;
    const rel = (x - PAD_LEFT) / innerW;
    return Math.max(0, Math.min(bins.length - 1, Math.floor(rel * bins.length)));
  }

  function rangeIndices(range) {
    if (!range) return [0, bins.length - 1];
    let leftIdx = 0, rightIdx = bins.length - 1;
    bins.forEach((b, i) => {
      if (b.startISO <= range[0]) leftIdx = Math.min(i, bins.length - 1);
      if (b.endISO <= range[1]) rightIdx = i;
    });
    return [leftIdx, rightIdx];
  }

  function draw() {
    if (!bins.length) return;
    setupSize();
    const innerW = dims.w - PAD_LEFT - PAD_RIGHT;
    const innerH = dims.h - PAD_TOP - PAD_BOTTOM;
    const maxCount = Math.max(...bins.map(b => b.count), 1);
    const barW = innerW / bins.length;

    const range1 = state.filters.dateRange || domain;
    const filtered = !!state.filters.dateRange || state.compareMode;
    const [leftIdx, rightIdx] = rangeIndices(range1);
    const range2 = state.filters.dateRange2;
    const [leftIdx2, rightIdx2] = range2 ? rangeIndices(range2) : [-1, -1];

    const bars = bins.map((b, i) => {
      const x = PAD_LEFT + i * barW + 0.5;
      const h = (b.count / maxCount) * innerH;
      const y = PAD_TOP + innerH - h;
      let cls = 'timeline-bar';
      if (filtered) {
        if (i >= leftIdx && i <= rightIdx) cls += ' in-range';
        else if (range2 && i >= leftIdx2 && i <= rightIdx2) cls += ' in-range-2';
        else cls += ' out-of-range';
      }
      return `<rect class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(barW - 1).toFixed(1)}" height="${h.toFixed(1)}" />`;
    }).join('');

    const tickYears = new Set();
    bins.forEach((b, i) => {
      const [yr, mo] = b.month.split('-');
      if (mo === '01' || i === 0) tickYears.add(`${i}|${yr}`);
    });
    const ticks = [...tickYears].map(t => {
      const [i, yr] = t.split('|');
      const x = PAD_LEFT + parseInt(i, 10) * barW;
      return `<text class="timeline-axis-tick" x="${x.toFixed(1)}" y="${(PAD_TOP + innerH + 19).toFixed(1)}" text-anchor="start">${yr}</text>`;
    }).join('');

    const handleW = 4, handleH = innerH + 12;
    const handleY = PAD_TOP - 6;

    // Range 1 selection
    const selXa = PAD_LEFT + leftIdx * barW;
    const selXb = PAD_LEFT + (rightIdx + 1) * barW;
    const selW = Math.max(2, selXb - selXa);
    let selRect = `<rect class="timeline-selection${filtered ? '' : ' full'}" data-range="1" x="${selXa.toFixed(1)}" y="${PAD_TOP - 4}" width="${selW.toFixed(1)}" height="${(innerH + 8).toFixed(1)}" />`;
    selRect += `<g class="handle-group" data-handle="left" data-range="1"><rect class="timeline-handle" x="${(selXa - handleW/2).toFixed(1)}" y="${handleY}" width="${handleW}" height="${handleH}" /></g>`;
    selRect += `<g class="handle-group" data-handle="right" data-range="1"><rect class="timeline-handle" x="${(selXb - handleW/2).toFixed(1)}" y="${handleY}" width="${handleW}" height="${handleH}" /></g>`;

    // Range 2 selection (compare mode)
    let sel2Rect = '';
    if (range2 && leftIdx2 >= 0) {
      const sel2Xa = PAD_LEFT + leftIdx2 * barW;
      const sel2Xb = PAD_LEFT + (rightIdx2 + 1) * barW;
      const sel2W = Math.max(2, sel2Xb - sel2Xa);
      sel2Rect = `<rect class="timeline-selection range-2" data-range="2" x="${sel2Xa.toFixed(1)}" y="${PAD_TOP - 4}" width="${sel2W.toFixed(1)}" height="${(innerH + 8).toFixed(1)}" />`;
      sel2Rect += `<g class="handle-group" data-handle="left" data-range="2"><rect class="timeline-handle range-2" x="${(sel2Xa - handleW/2).toFixed(1)}" y="${handleY}" width="${handleW}" height="${handleH}" /></g>`;
      sel2Rect += `<g class="handle-group" data-handle="right" data-range="2"><rect class="timeline-handle range-2" x="${(sel2Xb - handleW/2).toFixed(1)}" y="${handleY}" width="${handleW}" height="${handleH}" /></g>`;
    }

    // Scrub cursor
    let scrubMarkup = '';
    if (state.scrubMode && state.scrubDate) {
      let scrubBin = bins.findIndex(b => b.startISO <= state.scrubDate && b.endISO >= state.scrubDate);
      if (scrubBin < 0) scrubBin = 0;
      const scrubX = PAD_LEFT + (scrubBin + 0.5) * barW;
      scrubMarkup = `
        <line class="timeline-scrub-line" x1="${scrubX.toFixed(1)}" y1="${PAD_TOP - 6}" x2="${scrubX.toFixed(1)}" y2="${(PAD_TOP + innerH + 6).toFixed(1)}" />
        <circle class="timeline-scrub-handle" data-scrub="1" cx="${scrubX.toFixed(1)}" cy="${(PAD_TOP + innerH + 6).toFixed(1)}" r="6" />
      `;
    }

    svgEl.innerHTML = `
      <g class="bars">${bars}</g>
      <g class="ticks">${ticks}</g>
      <g class="selection">${selRect}${sel2Rect}${scrubMarkup}</g>`;
    attachHandlers();
    updateReadout(leftIdx, rightIdx, leftIdx2, rightIdx2);
  }

  function updateReadout(leftIdx, rightIdx, leftIdx2, rightIdx2) {
    const fmt = m => {
      if (!m) return '—';
      const [y, mo] = m.split('-');
      const monthsFR = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc'];
      const monthsEN = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      const months = CURRENT_LANG === 'en' ? monthsEN : monthsFR;
      return `${months[parseInt(mo,10)-1]} ${y}`;
    };
    const total1 = bins.slice(leftIdx, rightIdx + 1).reduce((s, b) => s + b.count, 0);
    const start = bins[leftIdx]?.month, end = bins[rightIdx]?.month;
    const filtersActive = state.filters.dateRange !== null;
    const lbl = filtersActive ? t('timeline_range') : t('timeline_coverage');
    const word1 = total1 > 1 ? t('timeline_inv_many') : t('timeline_inv_one');
    let html = `${lbl} : <strong>${fmt(start)} → ${fmt(end)}</strong> · ${total1} ${word1}`;
    if (state.compareMode && state.filters.dateRange2 && leftIdx2 >= 0) {
      const total2 = bins.slice(leftIdx2, rightIdx2 + 1).reduce((s, b) => s + b.count, 0);
      const s2 = bins[leftIdx2]?.month, e2 = bins[rightIdx2]?.month;
      const word2 = total2 > 1 ? t('timeline_inv_many') : t('timeline_inv_one');
      html += `<br>${t('timeline_range2')} : <strong class="range-2">${fmt(s2)} → ${fmt(e2)}</strong> · ${total2} ${word2}`;
    }
    if (state.scrubMode && state.scrubDate) {
      html = `${t('timeline_scrub_label')} : <strong>${fmt(state.scrubDate.slice(0,7))}</strong> · ${t('timeline_scrub_state')}`;
    }
    document.getElementById('timeline-readout').innerHTML = html;
  }

  function attachHandlers() {
    svgEl.querySelectorAll('.handle-group').forEach(g => {
      g.addEventListener('mousedown', startHandleDrag);
      g.addEventListener('touchstart', startHandleDrag, { passive: false });
    });
    svgEl.querySelectorAll('.timeline-selection').forEach(s => {
      s.addEventListener('mousedown', startMoveDrag);
      s.addEventListener('touchstart', startMoveDrag, { passive: false });
    });
    const scrubH = svgEl.querySelector('[data-scrub]');
    if (scrubH) {
      scrubH.addEventListener('mousedown', startScrubDrag);
      scrubH.addEventListener('touchstart', startScrubDrag, { passive: false });
    }
  }

  function getEventX(e) {
    const rect = svgEl.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    return ((clientX - rect.left) / rect.width) * dims.w;
  }

  function startHandleDrag(e) {
    e.preventDefault(); e.stopPropagation();
    const handle = e.currentTarget.dataset.handle;
    const rangeNum = e.currentTarget.dataset.range;
    const range = rangeNum === '2' ? state.filters.dateRange2 : (state.filters.dateRange || domain);
    dragging = { mode: handle, rangeNum, startX: getEventX(e), originalRange: [...range] };
    bindMoveEnd();
  }

  function startMoveDrag(e) {
    e.preventDefault(); e.stopPropagation();
    const rangeNum = e.currentTarget.dataset.range;
    const range = rangeNum === '2' ? state.filters.dateRange2 : (state.filters.dateRange || domain);
    dragging = { mode: 'move', rangeNum, startX: getEventX(e), originalRange: [...range] };
    bindMoveEnd();
  }

  function startScrubDrag(e) {
    e.preventDefault(); e.stopPropagation();
    dragging = { mode: 'scrub', startX: getEventX(e) };
    bindMoveEnd();
  }

  function startCreateDrag(e) {
    if (e.target.closest('.handle-group') || e.target.closest('.timeline-selection') || e.target.closest('[data-scrub]')) return;
    e.preventDefault();
    const x = getEventX(e);
    const idx = binAtX(x);
    // En mode scrub, click = positionne le scrub
    if (state.scrubMode) {
      state.scrubDate = bins[idx].startISO;
      dragging = { mode: 'scrub', startX: x };
      bindMoveEnd();
      render();
      return;
    }
    state.filters.dateRange = [bins[idx].startISO, bins[idx].endISO];
    dragging = { mode: 'create', rangeNum: '1', startX: x, anchorIdx: idx };
    bindMoveEnd();
    render();
    writeUrlState();
  }

  function bindMoveEnd() {
    document.addEventListener('mousemove', onDragMove);
    document.addEventListener('touchmove', onDragMove, { passive: false });
    document.addEventListener('mouseup', endDrag);
    document.addEventListener('touchend', endDrag);
  }

  function onDragMove(e) {
    if (!dragging) return;
    e.preventDefault();
    const x = getEventX(e);
    const idx = binAtX(x);

    if (dragging.mode === 'scrub') {
      state.scrubDate = bins[idx].startISO;
      render();
      return;
    }

    const isRange2 = dragging.rangeNum === '2';

    if (dragging.mode === 'left') {
      const rightDate = dragging.originalRange[1];
      const newStart = bins[idx].startISO;
      if (newStart <= rightDate) {
        if (isRange2) state.filters.dateRange2 = [newStart, rightDate];
        else state.filters.dateRange = [newStart, rightDate];
      }
    } else if (dragging.mode === 'right') {
      const leftDate = dragging.originalRange[0];
      const newEnd = bins[idx].endISO;
      if (newEnd >= leftDate) {
        if (isRange2) state.filters.dateRange2 = [leftDate, newEnd];
        else state.filters.dateRange = [leftDate, newEnd];
      }
    } else if (dragging.mode === 'move') {
      const innerW = dims.w - PAD_LEFT - PAD_RIGHT;
      const barW = innerW / bins.length;
      const deltaIdx = Math.round((x - dragging.startX) / barW);
      const origLeftIdx = bins.findIndex(b => b.startISO === dragging.originalRange[0]);
      const origRightIdx = bins.findIndex(b => b.endISO === dragging.originalRange[1]);
      let newLeft = origLeftIdx + deltaIdx;
      let newRight = origRightIdx + deltaIdx;
      if (newLeft < 0) { newRight -= newLeft; newLeft = 0; }
      if (newRight > bins.length - 1) { newLeft -= newRight - (bins.length - 1); newRight = bins.length - 1; }
      newLeft = Math.max(0, newLeft);
      newRight = Math.min(bins.length - 1, newRight);
      const r = [bins[newLeft].startISO, bins[newRight].endISO];
      if (isRange2) state.filters.dateRange2 = r;
      else state.filters.dateRange = r;
    } else if (dragging.mode === 'create') {
      const startIdx = Math.min(dragging.anchorIdx, idx);
      const endIdx = Math.max(dragging.anchorIdx, idx);
      state.filters.dateRange = [bins[startIdx].startISO, bins[endIdx].endISO];
    }
    if (!isRange2) {
      const r = state.filters.dateRange;
      if (r && r[0] === domain[0] && r[1] === domain[1]) state.filters.dateRange = null;
    }
    render();
    writeUrlState();
  }

  function endDrag() {
    dragging = null;
    document.removeEventListener('mousemove', onDragMove);
    document.removeEventListener('touchmove', onDragMove);
    document.removeEventListener('mouseup', endDrag);
    document.removeEventListener('touchend', endDrag);
  }

  function init() {
    svgEl = document.getElementById('timeline-svg');
    bins = buildBins(DATA.articles);
    if (!bins.length) return;
    domain = [bins[0].startISO, bins[bins.length - 1].endISO];
    svgEl.addEventListener('mousedown', startCreateDrag);
    svgEl.addEventListener('touchstart', startCreateDrag, { passive: false });
    svgEl.addEventListener('dblclick', () => {
      state.filters.dateRange = null;
      state.filters.dateRange2 = null;
      if (state.compareMode) toggleCompareMode();
      render();
      writeUrlState();
    });
    window.addEventListener('resize', () => draw());

    // Bouton scrub
    document.getElementById('timeline-scrub-btn').addEventListener('click', () => {
      state.scrubMode = !state.scrubMode;
      document.getElementById('timeline-scrub-btn').classList.toggle('active', state.scrubMode);
      if (state.scrubMode) {
        if (!state.scrubDate) state.scrubDate = bins[Math.floor(bins.length/2)].startISO;
        document.getElementById('timeline-hint').textContent = t('timeline_scrub_hint');
      } else {
        document.getElementById('timeline-hint').textContent = t('timeline_hint');
      }
      render();
    });

    draw();
  }
  return { init, draw };
})();

function renderTimelineSelection() { Timeline.draw(); }

// Override des filtres en mode scrub : on filtre par date <= scrubDate
const _origGetFilteredData = getFilteredData;
getFilteredData = function(range) {
  if (state.scrubMode && state.scrubDate && range === undefined) {
    // Filtre toutes les enquêtes parues avant ou pendant le mois scrub
    const scrubMonth = state.scrubDate.slice(0, 7);
    const validArticleIds = new Set(
      DATA.articles.filter(a => {
        if (state.filters.categories.size && !state.filters.categories.has(a.category)) return false;
        if (state.filters.languages.size && !state.filters.languages.has(a.lang)) return false;
        return a.date.slice(0, 7) <= scrubMonth;
      }).map(a => a.id)
    );
    const places = DATA.places
      .map(p => ({ ...p, articles: p.articles.filter(id => validArticleIds.has(id)) }))
      .filter(p => p.articles.length > 0);
    return { validArticleIds, places };
  }
  return _origGetFilteredData(range);
};

// ============================================================
// COMPARE BUTTON SETUP
// ============================================================
function setupCompareBtn() {
  document.getElementById('compare-btn').addEventListener('click', toggleCompareMode);
}

// ============================================================
// BOOT
// ============================================================
(async function init() {
  // 1. Détermine la langue initiale et applique avant le 1er rendu
  CURRENT_LANG = detectInitialLang();
  applyI18n();

  // 2. Charge les données (data.json + entities.json + summaries.json en parallèle)
  const [dataResult, entitiesResult, summariesResult] = await Promise.all([
    loadData(),
    loadEntities(),
    loadSummaries(),
  ]);
  if (!dataResult) { showLoadError(); return; }
  DATA = dataResult;
  ENTITIES = entitiesResult;
  SUMMARIES = summariesResult;
  articlesById = Object.fromEntries(DATA.articles.map(a => [a.id, a]));
  if (ENTITIES && ENTITIES.entities) {
    // Index pour lookup rapide par lieu
    entitiesByPlace = {};
    ENTITIES.entities.forEach(e => {
      (e.co_places || []).forEach(cp => {
        if (!entitiesByPlace[cp.place_id]) entitiesByPlace[cp.place_id] = [];
        entitiesByPlace[cp.place_id].push({
          key: e.key,
          name: e.name,
          name_en: e.name_en || '',
          type: e.type,
          count_at_place: cp.count,
          total_count: e.count,
          notes: e.notes,
          curated: e.curated,
        });
      });
    });
    // Tri par nb de mentions au lieu
    Object.values(entitiesByPlace).forEach(list =>
      list.sort((a, b) => b.count_at_place - a.count_at_place)
    );
  }
  readUrlState();

  // 3. Setup landing : remplit les chiffres
  setupLanding();
  fillLandingStats(DATA);
  // Si l'utilisateur a déjà choisi une langue (URL ou localStorage), on cache la landing
  // ET on applique le filtre langue correspondant (mode B : "version FR" ou "version EN")
  if (shouldSkipLanding()) {
    hideLanding();
    // Applique le filtre langue auto, sauf si l'URL contient déjà un filtre lang explicite
    // (cas du partage de lien personnalisé qui doit primer)
    if (state.filters.languages.size === 0) {
      state.filters.languages = new Set([CURRENT_LANG]);
    }
  }

  // 4. Init UI
  initMap();
  setupSearch();
  setupToggles();
  setupReset();
  setupCountriesToggle();
  setupCollapsibles();
  setupTour();
  setupCompareBtn();
  setupShortcutsModal();
  setupAboutModal();
  setupKeyboardShortcuts();
  setupLangSwitch();
  Timeline.init();

  // 5. Restaure l'état des couches selon URL
  document.querySelectorAll('[data-layer]').forEach(btn => {
    btn.classList.toggle('active', state.layers[btn.dataset.layer]);
  });

  // 6. Premier rendu
  render();

  // 7. Si une URL a une sélection, fly to
  if (state.selectedPlaceId) {
    setTimeout(() => {
      const place = DATA.places.find(p => p.id === state.selectedPlaceId);
      if (place) map.flyTo([place.lat, place.lng], 5, { duration: 0.6 });
    }, 100);
  }

  // 8. Le splash se cache TOUJOURS après son animation, indépendamment de la landing
  //    (la landing reste visible au-dessus si elle n'a pas été cachée)
  runSplash();
})();
