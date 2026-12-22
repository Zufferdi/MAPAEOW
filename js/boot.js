'use strict';
// MAPAEOW — Démarrage de l'application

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
  indexGroups();
  indexPlaceNames();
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
          notes_en: e.notes_en || '',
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
