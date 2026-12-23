'use strict';
// MAPAEOW — Traductions FR/EN et langue de l'interface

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
    layer_gold: "Or",
    country_page: "Page pays",
    landing_countries_link: "Pays",
    embed_open: "Carte des enquêtes · All Eyes On Wagner",
    embed_see: "Voir les enquêtes",
    embed_title: "Carte des enquêtes All Eyes On Wagner / INPACT",
    share_embed: "Intégrer",
    share_embed_hint: "Copier le code pour intégrer cette vue de la carte dans un article",
    share_embed_copied: "Code copié",
    report_error: "Signaler une erreur",
    report_hint: "Un lieu mal placé, une enquête manquante, une erreur ? Ouvre un formulaire de signalement",
    group_layers_btn: "Couches",
    layers_investigations: "Enquêtes",
    layers_context: "Contexte",
    layer_gold_src: "UN Comtrade",
    layer_incidents: "Incidents",
    layer_incidents_title: "Incidents armés où un camp ou la source cite Wagner, l'Africa Corps ou des forces russes (UCDP, Université d'Uppsala), sur la période choisie",
    legend_incidents: "Incidents armés (UCDP)",
    incident_state: "Combat entre forces armées",
    incident_nonstate: "Combat entre groupes armés",
    incident_onesided: "Violence contre des civils",
    incident_deaths: "Morts (estimation UCDP)",
    incident_civilians: "dont civils",
    incident_provisional: "données mensuelles provisoires",
    incident_approx: "lieu approximatif",
    incident_events: "événements",
    incident_deaths_total: "morts estimés",
    incident_note: "Événements où un camp ou la source cite Wagner, l'Africa Corps ou des forces russes ; au moins un mort. Source :",
    layer_forest: "Déforestation",
    layer_forest_title: "Perte de couvert forestier, année par année, sur la période choisie (Global Forest Watch / Université du Maryland)",
    legend_forest: "Perte de couvert forestier (Global Forest Watch)",
    forest_period: "Pertes de",
    forest_note: "Données Hansen / UMD / Google / USGS / NASA. Zoomer pour voir le détail.",
    layer_gold_title: "Flux d'or déclarés au départ des pays où opèrent Wagner et l'Africa Corps (UN Comtrade)",
    legend_gold: "Flux d'or déclarés (UN Comtrade)",
    gold_year: "Année",
    gold_total: "au total",
    gold_by_importer: "déclaré par le pays acheteur",
    gold_by_exporter: "déclaré par le pays d'origine",
    gold_no_weight: "Poids non déclaré",
    gold_odd_weight: "Poids douteux (prix au kilo hors de la fourchette de l'or)",
    gold_partial: "Données incomplètes pour cette année : une partie des pays n'a pas encore déclaré.",
    gold_note: "Or non monétaire (SH 7108). Écart possible avec l'or réellement sorti : une partie n'est pas déclarée.",
    layer_cats: "Catégories",
    legend_categories: "Couleur = catégorie principale",
    timeline_play: "▶ Lecture",
    timeline_pause: "❚❚ Pause",
    timeline_play_hint: "Lecture : la carte se remplit mois après mois",
    inv_focus: "Enquête",
    inv_show_on_map: "Voir sur la carte",
    inv_read: "Lire l'enquête",
    inv_places: "lieux",
    stats_section_export: "Données",
    export_places: "Lieux (CSV)",
    export_investigations: "Enquêtes (CSV)",
    export_hint: "Selon les filtres actifs · source : INPACT / All Eyes On Wagner",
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
    core_tag: "Au cœur",
    archive_link: "Copie archivée",
    archive_hint: "Copie de l'enquête sur la Wayback Machine (Internet Archive), consultable même si la page disparaît",
    core_one: "enquête porte sur ce lieu",
    core_many: "enquêtes portent sur ce lieu",
    core_hint: "Lieu cité dans le titre ou le chapeau, ou au moins 5 fois dans l'enquête. Les autres le mentionnent en passant.",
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
    sidebar_show_other_lang: "Autres versions (traductions, republications)",
    book_label: "Livre",
    landing_status_link: "État de la base",
    landing_sources_label: "Sources",
    landing_source_web: "Enquêtes en ligne",
    landing_source_web_text: "Les enquêtes publiées sur alleyesonwagner.org depuis 2022, en français, en anglais et en russe, avec leurs rapports PDF.",
    landing_source_book: "Livre",
    landing_source_book_text: "Lou Osborn et Dimitri Zufferey, Éditions du Faubourg, 2025. Ses 22 chapitres sont référencés par lieu et par acteur, avec les pages ; le texte n'est pas publié en ligne.",
    tour_next: "Suivant",
    tour_menu_title: "Visites guidées",
    tour_menu_top: "Les lieux les plus cités",
    tour_menu_top_hint: "6 étapes, selon les filtres",
    tour_menu_steps: "étapes",
    book_read: "Voir le livre (non publié en ligne) →",
    un_read: "Ouvrir le rapport de l'ONU (PDF) →",
    un_excerpt: "Rapport public d'un groupe d'experts du Conseil de sécurité. Source complémentaire, non comptée parmi les enquêtes.",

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
    layer_gold: "Gold",
    country_page: "Country page",
    landing_countries_link: "Countries",
    embed_open: "Investigations map · All Eyes On Wagner",
    embed_see: "See the investigations",
    embed_title: "All Eyes On Wagner / INPACT investigations map",
    share_embed: "Embed",
    share_embed_hint: "Copy the code to embed this view of the map in an article",
    share_embed_copied: "Code copied",
    report_error: "Report an error",
    report_hint: "Misplaced location, missing investigation, an error? Opens a report form",
    group_layers_btn: "Layers",
    layers_investigations: "Investigations",
    layers_context: "Context",
    layer_gold_src: "UN Comtrade",
    layer_incidents: "Incidents",
    layer_incidents_title: "Armed incidents where a party or the source names Wagner, Africa Corps or Russian forces (UCDP, Uppsala University), over the selected period",
    legend_incidents: "Armed incidents (UCDP)",
    incident_state: "Fighting between armed forces",
    incident_nonstate: "Fighting between armed groups",
    incident_onesided: "Violence against civilians",
    incident_deaths: "Deaths (UCDP estimate)",
    incident_civilians: "civilians",
    incident_provisional: "provisional monthly data",
    incident_approx: "approximate location",
    incident_events: "events",
    incident_deaths_total: "estimated deaths",
    incident_note: "Events where a party or the source names Wagner, Africa Corps or Russian forces; at least one death. Source:",
    layer_forest: "Deforestation",
    layer_forest_title: "Tree cover loss, year by year, over the selected period (Global Forest Watch / University of Maryland)",
    legend_forest: "Tree cover loss (Global Forest Watch)",
    forest_period: "Loss",
    forest_note: "Hansen / UMD / Google / USGS / NASA data. Zoom in for detail.",
    layer_gold_title: "Declared gold flows from countries where Wagner and Africa Corps operate (UN Comtrade)",
    legend_gold: "Declared gold flows (UN Comtrade)",
    gold_year: "Year",
    gold_total: "in total",
    gold_by_importer: "reported by the buying country",
    gold_by_exporter: "reported by the origin country",
    gold_no_weight: "Weight not declared",
    gold_odd_weight: "Doubtful weight (price per kilo outside the range for gold)",
    gold_partial: "Incomplete data for this year: some countries have not reported yet.",
    gold_note: "Non-monetary gold (HS 7108). Actual outflows may be higher: part of the gold is not declared.",
    layer_cats: "Categories",
    legend_categories: "Colour = main category",
    timeline_play: "▶ Play",
    timeline_pause: "❚❚ Pause",
    timeline_play_hint: "Play: the map fills up month by month",
    inv_focus: "Investigation",
    inv_show_on_map: "Show on map",
    inv_read: "Read the investigation",
    inv_places: "places",
    stats_section_export: "Data",
    export_places: "Places (CSV)",
    export_investigations: "Investigations (CSV)",
    export_hint: "Follows the active filters · source: INPACT / All Eyes On Wagner",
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
    core_tag: "Central",
    archive_link: "Archived copy",
    archive_hint: "Copy of the investigation on the Wayback Machine (Internet Archive), available even if the page disappears",
    core_one: "investigation is about this place",
    core_many: "investigations are about this place",
    core_hint: "Place named in the title or standfirst, or at least 5 times in the investigation. The others mention it in passing.",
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
    sidebar_show_other_lang: "Other versions (translations, reposts)",
    book_label: "Book",
    landing_status_link: "Database status",
    landing_sources_label: "Sources",
    landing_source_web: "Online investigations",
    landing_source_web_text: "The investigations published on alleyesonwagner.org since 2022, in French, English and Russian, with their PDF reports.",
    landing_source_book: "Book",
    landing_source_book_text: "Lou Osborn and Dimitri Zufferey, Éditions du Faubourg, 2025 (in French). Its 22 chapters are referenced by place and by actor, with page numbers; the text is not published online.",
    tour_next: "Next",
    tour_menu_title: "Guided tours",
    tour_menu_top: "Most cited places",
    tour_menu_top_hint: "6 stops, based on filters",
    tour_menu_steps: "stops",
    book_read: "About the book (not published online) →",
    un_read: "Open the UN report (PDF, in French) →",
    un_excerpt: "Public report by a UN Security Council panel of experts. Additional source, not counted among the investigations.",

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
  // La langue de l'interface choisit la version affichée de chaque enquête ;
  // elle ne filtre plus les enquêtes (voir langOk / preferredOf dans map.js).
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
