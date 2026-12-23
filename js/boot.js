'use strict';
// MAPAEOW — Démarrage de l'application

// ============================================================
// BOOT
// ============================================================
(async function init() {
  // 1. Détermine la langue initiale et applique avant le 1er rendu
  CURRENT_LANG = detectInitialLang();
  applyI18n();

  // 2. Charge les données (data/data.json + data/entities.json + summaries.json en parallèle)
  const [dataResult, entitiesResult, summariesResult, reperes, visites, gold, pays, ucdp] = await Promise.all([
    loadData(),
    loadEntities(),
    loadSummaries(),
    fetch('./curation/reperes.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null),
    fetch('./curation/visites.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null),
    fetch('./data/or.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null),
    fetch('./data/pays.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null),
    fetch('./data/ucdp.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null),
  ]);
  // Repères de la frise et visites guidées par thème (fichiers de curation, optionnels)
  REPERES = (reperes && reperes.reperes) || [];
  VISITES = (visites && visites.visites) || [];
  GOLD = gold && (gold.flows || []).length ? gold : null;
  PAYS = (pays && pays.pays) || {};
  UCDP = ucdp && (ucdp.events || []).length ? ucdp : null;   // incidents armés UCDP, optionnel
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
    // Pas de filtre de langue par défaut : toutes les enquêtes et tous les lieux sont
    // visibles ; chaque enquête est montrée dans la langue de l'interface si possible.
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

  // Carte intégrée : lien vers la carte complète, et bulle du lieu demandé
  if (EMBED) {
    const bar = document.getElementById('embed-bar');
    if (bar) bar.href = fullMapUrl(location.hash.replace(/^#/, ''));
    if (state.selectedPlaceId) setTimeout(() => selectPlace(state.selectedPlaceId), 300);
    const v = new URLSearchParams(location.search).get('visite');
    const visite = v && VISITES.find(x => x.id === v);
    if (visite) setTimeout(() => startTour(visite), 800);
  }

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
