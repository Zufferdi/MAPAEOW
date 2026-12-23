'use strict';
// MAPAEOW — Recherche, boutons, tour guidé, comparaison, modales, raccourcis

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

  // Recherche insensible à la casse, aux accents et aux translittérations du russe :
  // « prigozhin » trouve Prigojine, « sergey » trouve Sergueï, « evgeny » trouve Evgueni.
  const fold = s => normalizeForMatch(s)
    .replace(/dzh|zh|dj/g, 'j').replace(/kh/g, 'h').replace(/ch/g, 'tch').replace(/ttch/g, 'tch')
    .replace(/gu(?=[ei])/g, 'g').replace(/ou/g, 'u').replace(/ye|ie/g, 'e').replace(/[yï]/g, 'i')
    .replace(/w/g, 'v').replace(/([a-z])\1+/g, '$1').replace(/e\b/g, '');
  // Accepte aussi la correspondance littérale, pour ne pas perdre de résultats en cours de frappe
  let qPlain = '';
  const has = (text, q) => fold(text).includes(q) || (qPlain && normalizeForMatch(text).includes(qPlain));

  function buildResults(query) {
    const q = fold(query);
    qPlain = normalizeForMatch(query);
    if (q.length < 2) return { places: [], entities: [], articles: [] };
    const { places } = getFilteredData();

    // Lieux : nom / pays match (les noms qui commencent par la saisie d'abord)
    const placesMatched = places
      .filter(p => has(p.name, q) || has(p.name_en, q) || has(p.country, q) || has(p.country_en, q))
      .sort((a, b) => (fold(b.name).startsWith(q) - fold(a.name).startsWith(q)) || (b.articles.length - a.articles.length))
      .slice(0, 5);

    // Entités : nom (FR ou EN) / notes match (depuis ENTITIES global)
    const entitiesMatched = ENTITIES && ENTITIES.entities
      ? ENTITIES.entities
          .filter(e => has(e.name, q) || has(e.name_en, q) || has(CURRENT_LANG === 'en' ? e.notes_en : e.notes, q))
          .slice(0, 5)
      : [];

    // Enquêtes : titre / chapeau, toutes langues ; une seule version par enquête
    const seenGroups = new Set();
    const articlesMatched = (DATA.articles || [])
      .filter(a => has(a.title, q) || has(a.excerpt, q))
      .map(a => preferredOf(groupMembers[groupOf(a)] || [a]))
      .filter(a => !seenGroups.has(groupOf(a)) && seenGroups.add(groupOf(a)))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);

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
        <span class="search-name">${escapeHtml(pName(p))}</span>
        <span class="search-meta">${escapeHtml(countryLabel(p.country))} · ${nInv(p)}</span>
      </button>`).join('');
    }
    if (entities.length) {
      html += `<div class="search-section-label">${t('search_entities')}</div>`;
      html += entities.map(e => {
        const dotClass = e.type === 'PERSON' ? 'person' : 'org';
        return `<button class="search-item" data-action="entity" data-key="${escapeHtml(e.key)}">
          <span class="search-icon-dot ${dotClass}"></span>
          <span class="search-name">${escapeHtml((CURRENT_LANG === 'en' && e.name_en) || e.name)}</span>
          <span class="search-meta">${e.type === 'PERSON' ? t('entity_person') : t('entity_org')} · ${e.count}</span>
        </button>`;
      }).join('');
    }
    if (articles.length) {
      html += `<div class="search-section-label">${t('search_articles')}</div>`;
      html += articles.map(a => `<button class="search-item" data-action="investigation" data-group="${escapeHtml(groupOf(a))}" title="${escapeHtml(t('inv_show_on_map'))}">
        <span class="search-icon">▢</span>
        <span class="search-name">${escapeHtml(a.title || '')}</span>
        <span class="search-meta">${escapeHtml(a.date.slice(0, 7))}</span>
      </button>`).join('');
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
        } else if (action === 'investigation') {
          openInvestigation(btn.dataset.group);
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
  // Clavier : flèches pour parcourir les résultats, Entrée pour ouvrir
  dropdown.addEventListener('keydown', e => {
    const items = [...dropdown.querySelectorAll('.search-item')];
    const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); (items[i + 1] || items[0])?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); i <= 0 ? input.focus() : items[i - 1].focus(); }
    else if (e.key === 'Escape') { dropdown.classList.remove('open'); input.focus(); }
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') {
      const first = dropdown.querySelector('.search-item');
      if (first && dropdown.classList.contains('open')) { e.preventDefault(); first.focus(); }
      return;
    }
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
    btn.classList.toggle('active', !!state.layers[btn.dataset.layer]);
    btn.addEventListener('click', () => {
      const layer = btn.dataset.layer;
      state.layers[layer] = !state.layers[layer];
      btn.classList.toggle('active', state.layers[layer]);
      // Couche de contexte allumée : la légende s'ouvre pour expliquer ce qu'on voit
      if (['gold', 'forest', 'incidents'].includes(layer) && state.layers[layer]) {
        const lg = document.getElementById('legend');
        if (lg && lg.classList.contains('collapsed')) document.getElementById('legend-header').click();
      }
      updateLayersCount();
      render();
      writeUrlState();
    });
  });
  // Menu « Couches »
  const menu = document.getElementById('layers-menu');
  const btn = document.getElementById('layers-btn');
  if (menu && btn) {
    if (window.L && L.DomEvent) L.DomEvent.disableClickPropagation(menu);
    btn.addEventListener('click', ev => {
      ev.stopPropagation();
      const open = menu.classList.toggle('open');
      btn.setAttribute('aria-expanded', open);
    });
    document.addEventListener('click', ev => { if (!menu.contains(ev.target)) { menu.classList.remove('open'); btn.setAttribute('aria-expanded', false); } });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { menu.classList.remove('open'); btn.setAttribute('aria-expanded', false); } });
  }
  updateLayersCount();
}
// Nombre de couches de contexte actives (or, déforestation), affiché sur le bouton
function updateLayersCount() {
  const el = document.getElementById('layers-count');
  if (!el) return;
  const n = ['gold', 'forest', 'incidents'].filter(k => state.layers[k]).length;
  el.textContent = n ? `+${n}` : '';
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
    state.focusGroup = null;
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

  // Sur téléphone, la légende et le classement couvriraient la carte : repliés au départ.
  // Sur un écran d'ordinateur peu haut (portable), la légende seule est repliée.
  if (window.matchMedia('(max-width: 600px)').matches) {
    legend.classList.add('collapsed');
    legendToggle.textContent = '+';
    tp.classList.add('collapsed');
    if (tpToggle) tpToggle.textContent = '+';
  } else if (window.matchMedia('(max-height: 860px)').matches) {
    legend.classList.add('collapsed');
    legendToggle.textContent = '+';
  }
}

// ============================================================
// TOUR GUIDÉ
// ============================================================
const TOUR_STEP_DURATION = 6500;

function startTour(visite) {
  // On garde le filtre de langue (version FR / EN) mais on retire les autres filtres
  state.filters.categories.clear();
  state.filters.dateRange = null;
  if (state.compareMode) toggleCompareMode();
  closeTourMenu();
  let steps;
  if (visite) {
    // Visite par thème : étapes écrites à la main (curation/visites.json)
    const byId = Object.fromEntries(DATA.places.map(p => [p.id, p]));
    steps = visite.etapes.filter(s => byId[s.place]).map(s => ({ place: byId[s.place], text: (CURRENT_LANG === 'en' && s.en) || s.fr }));
  } else {
    // Visite par défaut : les lieux les plus cités parmi ceux affichés
    steps = getFilteredData().places
      .filter(p => state.showCountries || !isCountry(p))
      .sort((a, b) => nInv(b) - nInv(a))
      .slice(0, 6)
      .map(p => ({ place: p, text: '' }));
  }
  if (steps.length < 2) { render(); return; }
  state.tour.active = true;
  state.tour.places = steps.map(s => s.place);
  state.tour.texts = steps.map(s => s.text);
  state.tour.duration = visite ? 11000 : TOUR_STEP_DURATION;
  state.tour.index = -1;
  const label = document.querySelector('#tour-indicator-text strong');
  if (label) label.textContent = visite ? ((CURRENT_LANG === 'en' && visite.titre.en) || visite.titre.fr) : t('tour_label');
  document.getElementById('tour-btn').classList.add('active');
  document.getElementById('tour-indicator').classList.add('active');
  document.getElementById('tour-indicator').classList.toggle('has-caption', !!visite);
  document.getElementById('tour-total').textContent = steps.length;
  render();
  tourNext();
}

function tourNext() {
  if (!state.tour.active) return;
  if (state.tour.timer) { clearTimeout(state.tour.timer); state.tour.timer = null; }
  state.tour.index++;
  if (state.tour.index >= state.tour.places.length) {
    stopTour();
    return;
  }
  const place = state.tour.places[state.tour.index];
  document.getElementById('tour-step').textContent = state.tour.index + 1;
  document.getElementById('tour-caption').textContent = (state.tour.texts || [])[state.tour.index] || '';
  selectPlace(place.id);
  state.tour.timer = setTimeout(tourNext, state.tour.duration || TOUR_STEP_DURATION);
}

function stopTour() {
  state.tour.active = false;
  if (state.tour.timer) { clearTimeout(state.tour.timer); state.tour.timer = null; }
  document.getElementById('tour-btn').classList.remove('active');
  document.getElementById('tour-indicator').classList.remove('active', 'has-caption');
  document.getElementById('tour-caption').textContent = '';
}

// Menu des visites : « Lieux les plus cités » + visites par thème
function openTourMenu() {
  const menu = document.getElementById('tour-menu');
  const btn = document.getElementById('tour-btn');
  const items = [`<div class="tour-menu-title">${escapeHtml(t('tour_menu_title'))}</div>`,
    `<button role="menuitem" data-visite="">${escapeHtml(t('tour_menu_top'))}<small>${escapeHtml(t('tour_menu_top_hint'))}</small></button>`]
    .concat(VISITES.map(v => `<button role="menuitem" data-visite="${escapeHtml(v.id)}">${escapeHtml((CURRENT_LANG === 'en' && v.titre.en) || v.titre.fr)}<small>${v.etapes.length} ${escapeHtml(t('tour_menu_steps'))}</small></button>`));
  menu.innerHTML = items.join('');
  const r = btn.getBoundingClientRect();
  menu.style.top = `${r.bottom + 6}px`;
  menu.style.left = `${Math.max(8, Math.min(window.innerWidth - 280, r.left))}px`;
  menu.style.position = 'fixed';
  menu.classList.add('open');
  menu.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    const v = VISITES.find(x => x.id === b.dataset.visite);
    startTour(v || null);
  }));
  const firstBtn = menu.querySelector('button');
  if (firstBtn) firstBtn.focus();
}
function closeTourMenu() {
  document.getElementById('tour-menu').classList.remove('open');
}

function setupTour() {
  document.getElementById('tour-btn').addEventListener('click', ev => {
    ev.stopPropagation();
    if (state.tour.active) { stopTour(); return; }
    const menu = document.getElementById('tour-menu');
    if (menu.classList.contains('open')) closeTourMenu();
    else if (VISITES.length) openTourMenu();
    else startTour();
  });
  // Le menu et le bandeau sont posés sur la carte : un clic dessus ne doit pas atteindre
  // la carte (qui désélectionnerait le lieu de l'étape)
  if (window.L && L.DomEvent) {
    L.DomEvent.disableClickPropagation(document.getElementById('tour-menu'));
    L.DomEvent.disableClickPropagation(document.getElementById('tour-indicator'));
  }
  document.getElementById('tour-stop').addEventListener('click', stopTour);
  document.getElementById('tour-next').addEventListener('click', tourNext);
  document.addEventListener('click', ev => {
    if (!ev.target.closest('#tour-menu')) closeTourMenu();
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeTourMenu(); });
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
    else if (k === 't') { if (state.tour.active) stopTour(); else if (VISITES.length) openTourMenu(); else startTour(); }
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
