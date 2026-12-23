'use strict';
// MAPAEOW — Timeline (sélection de période, comparaison, scrub)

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
    // La frise commence au premier article d'All Eyes On Wagner : les rapports de l'ONU et
    // le livre (champ « source ») peuvent être plus anciens, sans laisser d'années vides devant
    const own = articles.filter(a => !a.source).map(a => a.date).sort();
    // … en gardant visible un repère tombé juste avant (invasion de l'Ukraine, 24 février 2022)
    let minDate = own[0] || sorted[0];
    const maxDate = sorted[sorted.length-1];
    const reps = (typeof REPERES !== 'undefined' ? REPERES : []).map(r => r.date).filter(Boolean).sort();
    const months = d => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
    const near = reps.filter(d => d < minDate && months(minDate) - months(d) <= 2);   // au plus 2 mois avant
    if (near.length) minDate = near[0];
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

  // Barres et total suivent les filtres catégorie + langue (pas la date) ;
  // on compte des enquêtes : les traductions d'une même enquête comptent une fois.
  function recount() {
    const seen = {};
    for (const a of DATA.articles) {
      if (state.filters.categories.size && !state.filters.categories.has(a.category)) continue;
      if (state.focusGroup && groupOf(a) !== state.focusGroup) continue;
      if (!langOk(a)) continue;
      if (a.source && a.source.type === 'onu') continue;   // rapports de l'ONU : pas des enquêtes
      const k = a.date.substring(0, 7);
      (seen[k] = seen[k] || new Set()).add((a.source && a.source.book) || groupOf(a));
    }
    bins.forEach(b => { b.count = seen[b.month] ? seen[b.month].size : 0; });
  }

  function draw() {
    if (!bins.length) return;
    recount();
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
      // Toujours coloré : sans filtre de date, toute la période est sélectionnée
      if (i >= leftIdx && i <= rightIdx) cls += ' in-range';
      else if (range2 && i >= leftIdx2 && i <= rightIdx2) cls += ' in-range-2';
      else cls += ' out-of-range';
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

    // Repères (événements clés) : trait pointillé + losange, libellé au survol
    const first = bins[0].startISO, last = bins[bins.length - 1].endISO;
    const markers = (typeof REPERES !== 'undefined' ? REPERES : []).filter(r => r.date >= first && r.date <= last).map(r => {
      const i = bins.findIndex(b => b.startISO <= r.date && b.endISO >= r.date);
      if (i < 0) return '';
      const day = parseInt(r.date.slice(8, 10), 10) || 1;
      const x = PAD_LEFT + (i + (day - 1) / 31) * barW;
      const label = escapeHtml((CURRENT_LANG === 'en' && r.en) || r.fr);
      const dateLbl = escapeHtml(fmtDate(r.date));
      return `<g class="timeline-marker"><title>${dateLbl} — ${label}</title>
        <line x1="${x.toFixed(1)}" y1="${PAD_TOP + 8}" x2="${x.toFixed(1)}" y2="${(PAD_TOP + innerH).toFixed(1)}" />
        <path d="M${x.toFixed(1)} ${PAD_TOP} l4 4 l-4 4 l-4 -4 z" />
        <rect class="timeline-marker-hit" x="${(x - 6).toFixed(1)}" y="${PAD_TOP - 2}" width="12" height="${(innerH + 2).toFixed(1)}" /></g>`;
    }).join('');

    svgEl.innerHTML = `
      <g class="bars">${bars}</g>
      <g class="markers">${markers}</g>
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
    const start = bins[leftIdx]?.month, end = bins[rightIdx]?.month;
    const filtersActive = state.filters.dateRange !== null;
    // Total exact (une enquête à cheval sur deux mois ne compte qu'une fois)
    const r = [bins[leftIdx]?.startISO, bins[rightIdx]?.endISO];
    const total1Exact = countInvestigations(DATA.articles.filter(a =>
      a.date >= r[0] && a.date <= r[1] &&
      (!state.filters.categories.size || state.filters.categories.has(a.category)) &&
      (!state.focusGroup || groupOf(a) === state.focusGroup) && langOk(a)));
    const lbl = filtersActive ? t('timeline_range') : t('timeline_coverage');
    let html = `${lbl} : <strong>${fmt(start)} → ${fmt(end)}</strong> · ${total1Exact} ${total1Exact > 1 ? t('timeline_inv_many') : t('timeline_inv_one')}`;
    if (state.compareMode && state.filters.dateRange2 && leftIdx2 >= 0) {
      const total2 = bins.slice(leftIdx2, rightIdx2 + 1).reduce((s, b) => s + b.count, 0);
      const s2 = bins[leftIdx2]?.month, e2 = bins[rightIdx2]?.month;
      const word2 = total2 > 1 ? t('timeline_inv_many') : t('timeline_inv_one');
      html += `<br>${t('timeline_range2')} : <strong class="range-2">${fmt(s2)} → ${fmt(e2)}</strong> · ${total2} ${word2}`;
    }
    if (state.scrubMode && state.scrubDate) {
      html = `${t('timeline_scrub_label')} : <strong>${fmt(state.scrubDate.slice(0,7))}</strong> · ${t('timeline_scrub_state')}`;
      // Pendant la lecture, le repère du mois s'affiche
      const month = state.scrubDate.slice(0, 7);
      const rep = (typeof REPERES !== 'undefined' ? REPERES : []).filter(r => r.date.slice(0, 7) === month);
      if (rep.length) html += ` · <span class="timeline-marker-now">◆ ${rep.map(r => escapeHtml((CURRENT_LANG === 'en' && r.en) || r.fr)).join(' · ')}</span>`;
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

  // Lecture animée : la carte se remplit mois après mois (mode scrub automatique)
  let playTimer = null;
  function setPlayLabel(playing) {
    const btn = document.getElementById('timeline-play-btn');
    if (!btn) return;
    btn.textContent = t(playing ? 'timeline_pause' : 'timeline_play');
    btn.classList.toggle('active', playing);
  }
  function stopPlay(finished) {
    clearInterval(playTimer);
    playTimer = null;
    setPlayLabel(false);
    if (finished) {
      state.scrubMode = false;
      document.getElementById('timeline-scrub-btn').classList.remove('active');
      document.getElementById('timeline-hint').textContent = t('timeline_hint');
      render();
    }
  }
  function togglePlay() {
    if (playTimer) { stopPlay(false); return; }
    let i = 0;
    // Reprend là où la lecture s'était arrêtée, sinon depuis le début
    if (state.scrubMode && state.scrubDate) {
      i = Math.max(0, bins.findIndex(b => b.startISO <= state.scrubDate && b.endISO >= state.scrubDate));
      if (i >= bins.length - 1) i = 0;
    }
    state.scrubMode = true;
    state.scrubDate = bins[i].startISO;
    document.getElementById('timeline-scrub-btn').classList.add('active');
    document.getElementById('timeline-hint').textContent = t('timeline_play_hint');
    setPlayLabel(true);
    render();
    playTimer = setInterval(() => {
      i++;
      if (i >= bins.length) { stopPlay(true); return; }
      state.scrubDate = bins[i].startISO;
      render();
    }, 350);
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

    document.getElementById('timeline-play-btn').addEventListener('click', togglePlay);

    // Bouton scrub
    document.getElementById('timeline-scrub-btn').addEventListener('click', () => {
      if (playTimer) stopPlay(false);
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
    return filteredFromBase(a =>
      (!state.filters.categories.size || state.filters.categories.has(a.category)) &&
      a.date.slice(0, 7) <= scrubMonth);
  }
  return _origGetFilteredData(range);
};

// ============================================================
// COMPARE BUTTON SETUP
// ============================================================
function setupCompareBtn() {
  document.getElementById('compare-btn').addEventListener('click', toggleCompareMode);
}
