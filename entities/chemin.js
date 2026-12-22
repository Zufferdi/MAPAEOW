'use strict';
// Chemin entre deux acteurs : plus courts enchaînements de relations validées (sources à
// l'appui). Sans chemin par les relations, on propose celui des enquêtes communes, en le
// signalant comme tel : être cité dans la même enquête n'établit pas de lien.
let LANG = 'fr';
try { const s = localStorage.getItem('inpact_lang'); if (s === 'fr' || s === 'en') LANG = s; } catch (e) {}
const T = {
  fr: { title: 'Chemin <em>entre deux acteurs</em>', intro: 'Comment deux personnes ou organisations sont-elles reliées ? Les plus courts enchaînements de relations établies par les enquêtes, chacune avec sa source.',
        from: 'De', to: 'À', go: 'Chercher', swap: 'Inverser', index: 'Index', map: 'Carte',
        unknown: 'Acteur introuvable dans l’index', same: 'Choisissez deux acteurs différents.',
        found: n => `${n} chemin${n > 1 ? 's' : ''} le${n > 1 ? 's' : ''} plus court${n > 1 ? 's' : ''}`, steps: n => `${n} étape${n > 1 ? 's' : ''}`,
        path: 'Chemin', none: 'Aucun chemin par des relations établies.', coTitle: 'Par les enquêtes communes (pas une relation établie)',
        coNote: 'Ces acteurs sont cités ensemble dans des enquêtes, ce qui ne prouve aucun lien entre eux.',
        co: n => `cités ensemble dans ${n} enquête${n > 1 ? 's' : ''}`, source: 'Source', book: 'Livre « La Méthode Wagner »', read: 'lire',
        note: 'Seules les relations validées à la main comptent. Un chemin montre comment des acteurs sont reliés dans les enquêtes publiées ; il ne dit rien de leurs intentions.' },
  en: { title: 'Path <em>between two actors</em>', intro: 'How are two people or organisations connected? The shortest chains of relations established by the investigations, each with its source.',
        from: 'From', to: 'To', go: 'Search', swap: 'Swap', index: 'Index', map: 'Map',
        unknown: 'Actor not found in the index', same: 'Choose two different actors.',
        found: n => `${n} shortest path${n > 1 ? 's' : ''}`, steps: n => `${n} step${n > 1 ? 's' : ''}`,
        path: 'Path', none: 'No path through established relations.', coTitle: 'Through shared investigations (not an established relation)',
        coNote: 'These actors are cited together in investigations, which does not prove any link between them.',
        co: n => `cited together in ${n} investigation${n > 1 ? 's' : ''}`, source: 'Source', book: 'Book “La Méthode Wagner”', read: 'read',
        note: 'Only relations checked by hand count. A path shows how actors are connected in the published investigations; it says nothing about their intentions.' },
};
const t = k => T[LANG][k];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let ENTS = {}, META = {}, NAME_TO_KEY = {};
const nm = k => { const e = ENTS[k]; return (LANG === 'en' && e && e.name_en) || (e && e.name) || k; };
function verb(type, dir) {
  const R = (META.relation_types || {})[type] || {};
  return dir === 'out' ? (R[LANG] || R.fr || type) : (R[LANG + '_inv'] || R.fr_inv || type);
}

// Tous les plus courts chemins (BFS par couches), 5 au plus
function shortestPaths(from, to, neighbours, max = 5) {
  const dist = { [from]: 0 }, preds = {};
  let frontier = [from];
  while (frontier.length && !(to in dist)) {
    const next = [];
    for (const u of frontier) {
      for (const v of neighbours(u)) {
        if (!(v in dist)) { dist[v] = dist[u] + 1; preds[v] = [u]; next.push(v); }
        else if (dist[v] === dist[u] + 1) preds[v].push(u);
      }
    }
    frontier = next;
    if (frontier.length > 4000) break;
  }
  if (!(to in dist)) return [];
  const out = [];
  const walk = (node, acc) => {
    if (out.length >= max) return;
    if (node === from) { out.push([from, ...acc]); return; }
    for (const p of preds[node] || []) walk(p, [node, ...acc]);
  };
  walk(to, []);
  return out;
}

function relsBetween(a, b) {
  return ((ENTS[a] || {}).relations || []).filter(r => r.other === b);
}

function render(fromKey, toKey) {
  const box = document.getElementById('ch-result');
  if (!fromKey || !toKey) { box.innerHTML = ''; return; }
  if (fromKey === toKey) { box.innerHTML = `<p class="ch-empty">${t('same')}</p>`; return; }
  const relN = k => [...new Set(((ENTS[k] || {}).relations || []).map(r => r.other))].filter(x => ENTS[x]);
  const paths = shortestPaths(fromKey, toKey, relN);
  const link = k => `<a class="ch-ent" href="./#entity=${encodeURIComponent(k)}">${esc(nm(k))}</a>`;
  let html = '';
  if (paths.length) {
    html += `<p class="ch-summary"><strong>${t('found')(paths.length)}</strong> · ${t('steps')(paths[0].length - 1)}</p>`;
    paths.forEach((p, i) => {
      const chain = [], steps = [];
      for (let s = 0; s < p.length - 1; s++) {
        const a = p[s], b = p[s + 1];
        const rs = relsBetween(a, b);
        const verbs = [...new Set(rs.map(r => verb(r.type, r.dir)))];
        chain.push(link(a), `<span class="ch-arrow">— ${esc(verbs.join(' · '))} →</span>`);
        rs.slice(0, 2).forEach(r => {
          const period = [r.start, r.end].filter(Boolean).join(' → ') || r.period || '';
          const src = r.article_url ? `<a href="${esc(r.article_url)}" target="_blank" rel="noopener">${esc(r.article_title || r.article)}</a>`
            : r.book ? `${t('book')}${r.page ? `, p. ${esc(r.page)}` : ''}` : esc(r.article_title || r.article || '');
          steps.push(`<li class="ch-step"><strong>${esc(nm(a))}</strong> ${esc(verb(r.type, r.dir))} <strong>${esc(nm(b))}</strong>${period ? ` <span class="src">(${esc(period)})</span>` : ''}
            ${r.evidence ? `<blockquote>« ${esc(r.evidence)} »</blockquote>` : ''}
            <div class="src">${t('source')} : ${src}</div></li>`);
        });
      }
      chain.push(link(p[p.length - 1]));
      html += `<div class="ch-path"><div class="ch-path-title">${t('path')} ${i + 1}</div><div class="ch-chain">${chain.join('')}</div><ol class="ch-steps">${steps.join('')}</ol></div>`;
    });
  } else {
    html += `<p class="ch-summary">${t('none')}</p>`;
    const coN = k => ((ENTS[k] || {}).co_entities || []).map(c => c.key).filter(x => ENTS[x]);
    const cp = shortestPaths(fromKey, toKey, coN, 1)[0];
    if (cp) {
      const steps = [];
      for (let s = 0; s < cp.length - 1; s++) {
        const c = ((ENTS[cp[s]] || {}).co_entities || []).find(x => x.key === cp[s + 1]) || {};
        steps.push(`<li class="ch-step co"><strong>${esc(nm(cp[s]))}</strong> — <strong>${esc(nm(cp[s + 1]))}</strong> <span class="src">${t('co')(c.count || 1)}</span></li>`);
      }
      html += `<div class="ch-path"><div class="ch-path-title">${t('coTitle')}</div><ol class="ch-steps">${steps.join('')}</ol><p class="ch-note">${t('coNote')}</p></div>`;
    }
  }
  html += `<p class="ch-note">${t('note')}</p>`;
  box.innerHTML = html;
}

function applyLang() {
  document.documentElement.lang = LANG;
  document.getElementById('ch-title').innerHTML = t('title');
  document.getElementById('ch-intro').textContent = t('intro');
  document.getElementById('ch-from-label').textContent = t('from');
  document.getElementById('ch-to-label').textContent = t('to');
  document.getElementById('ch-go').textContent = t('go');
  document.getElementById('ch-swap').title = t('swap');
  document.getElementById('ch-back-index').textContent = t('index');
  document.getElementById('ch-back-map').textContent = t('map');
  document.querySelectorAll('[data-set-lang]').forEach(b => b.classList.toggle('active', b.dataset.setLang === LANG));
  const dl = document.getElementById('ch-names');
  NAME_TO_KEY = {};
  dl.innerHTML = Object.values(ENTS).filter(e => (e.relations || []).length || (e.co_entities || []).length)
    .sort((a, b) => nm(a.key).localeCompare(nm(b.key), LANG))
    .map(e => { NAME_TO_KEY[nm(e.key).toLowerCase()] = e.key; NAME_TO_KEY[(e.name || '').toLowerCase()] = e.key; if (e.name_en) NAME_TO_KEY[e.name_en.toLowerCase()] = e.key; return `<option value="${esc(nm(e.key))}">`; }).join('');
}

function keyOf(v) { return NAME_TO_KEY[(v || '').trim().toLowerCase()] || (ENTS[(v || '').trim()] ? v.trim() : null); }

function run(push) {
  const fi = document.getElementById('ch-from'), ti = document.getElementById('ch-to');
  const a = keyOf(fi.value), b = keyOf(ti.value);
  fi.setCustomValidity(a ? '' : t('unknown')); ti.setCustomValidity(b ? '' : t('unknown'));
  if (!a || !b) { fi.reportValidity(); ti.reportValidity(); return; }
  render(a, b);
  if (push) history.replaceState(null, '', `?de=${encodeURIComponent(a)}&a=${encodeURIComponent(b)}`);
  if (window.track) window.track('Chemin', `${a} → ${b}`);
}

fetch('../data/entities.json').then(r => r.json()).then(d => {
  META = d._meta || {};
  (d.entities || []).forEach(e => { ENTS[e.key] = e; });
  applyLang();
  const q = new URLSearchParams(location.search);
  if (q.get('de')) document.getElementById('ch-from').value = nm(q.get('de'));
  if (q.get('a')) document.getElementById('ch-to').value = nm(q.get('a'));
  if (q.get('de') && q.get('a')) run(false);
});
document.getElementById('ch-form').addEventListener('submit', ev => { ev.preventDefault(); run(true); });
document.getElementById('ch-swap').addEventListener('click', () => {
  const fi = document.getElementById('ch-from'), ti = document.getElementById('ch-to');
  [fi.value, ti.value] = [ti.value, fi.value];
  if (fi.value && ti.value) run(true);
});
document.querySelectorAll('[data-set-lang]').forEach(b => b.addEventListener('click', () => {
  LANG = b.dataset.setLang;
  try { localStorage.setItem('inpact_lang', LANG); } catch (e) {}
  const fi = document.getElementById('ch-from'), ti = document.getElementById('ch-to');
  const a = keyOf(fi.value), c = keyOf(ti.value);
  applyLang();
  if (a) fi.value = nm(a);
  if (c) ti.value = nm(c);
  if (a && c) render(a, c);
}));
