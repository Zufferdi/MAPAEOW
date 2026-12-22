/*
 * Bouton favori « Actualiser la carte AEOW »
 * ==========================================
 * Chargé par le favori créé sur actualiser.html, et exécuté SUR alleyesonwagner.org :
 * le site lit sa propre API (même origine, pas de blocage du navigateur), puis les
 * articles sont envoyés au dépôt GitHub, ce qui déclenche la mise à jour de la carte.
 *
 * Rythme : au plus une requête toutes les 1,1 s vers le site (limite hébergeur < 2 req/s).
 * La clé GitHub est transmise par le favori, gardée en mémoire le temps de l'opération,
 * jamais enregistrée sur le site.
 */
(() => {
  const TOKEN = window.__MAPAEOW_TOKEN || '';
  try { delete window.__MAPAEOW_TOKEN; } catch (e) { window.__MAPAEOW_TOKEN = undefined; }
  const GH = window.__MAPAEOW_GH || 'https://api.github.com';     // surchargeable pour les tests
  const SITE_OK = window.__MAPAEOW_ANY_SITE || /(^|\.)alleyesonwagner\.org$/.test(location.hostname);
  const WP = `${location.origin}/wp-json/wp/v2`;
  const REPO = 'Zufferdi/MAPAEOW', BRANCH = 'main';
  // Champs gardés. Ne pas les demander via _fields : le proxy du site renvoie alors sa page d'accueil.
  const FIELDS = ['id', 'date', 'modified', 'link', 'slug', 'title', 'categories', 'content', 'excerpt', 'jetpack_featured_media_url'];
  const pick = (o, keys) => Object.fromEntries(keys.filter(k => k in o).map(k => [k, o[k]]));
  const PER_PAGE = 20, MIN_INTERVAL = 1100;

  if (document.getElementById('mapaeow-outil')) return;   // déjà ouvert

  // ---------- fenêtre (Shadow DOM : le style du site ne s'applique pas) ----------
  const host = document.createElement('div');
  host.id = 'mapaeow-outil';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      .bg { position: fixed; inset: 0; background: rgba(0,0,0,.55); display: flex; align-items: flex-start; justify-content: center; padding: 6vh 16px; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; }
      .box { width: 100%; max-width: 620px; max-height: 86vh; overflow: auto; background: #13151a; color: #e6e7ea; border: 1px solid #262932; border-radius: 10px; padding: 22px 24px; box-shadow: 0 12px 40px -12px rgba(0,0,0,.6); font-size: 15px; line-height: 1.5; }
      h2 { margin: 0 0 4px; font-size: 19px; }
      .sub { color: #a3a7b1; margin: 0 0 16px; font-size: 14px; }
      .status { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 13px; color: #a3a7b1; white-space: pre-wrap; min-height: 1.4em; }
      .ok { color: #9aff8a; } .err { color: #ff6b6b; }
      ul { list-style: none; padding: 0; margin: 12px 0 0; font-size: 14px; }
      li { padding: 6px 0; border-top: 1px solid #262932; display: flex; gap: 12px; }
      .d { font-family: ui-monospace, Menlo, monospace; font-size: 12px; color: #80848f; white-space: nowrap; padding-top: 2px; }
      .t { font-family: ui-monospace, Menlo, monospace; font-size: 11px; color: #ff8a3d; white-space: nowrap; padding-top: 3px; }
      .row { display: flex; gap: 10px; margin-top: 18px; justify-content: flex-end; }
      button { font: inherit; font-weight: 600; padding: 9px 16px; border-radius: 6px; border: 1px solid #262932; background: #1a1d24; color: #e6e7ea; cursor: pointer; }
      button.primary { background: #ff8a3d; border-color: #ff8a3d; color: #111; }
      button:disabled { opacity: .45; cursor: not-allowed; }
      a { color: #ff8a3d; }
    </style>
    <div class="bg"><div class="box" role="dialog" aria-modal="true" aria-label="Actualiser la carte AEOW">
      <h2>Actualiser la carte AEOW</h2>
      <p class="sub">Lecture des articles du site, puis envoi au dépôt GitHub de la carte.</p>
      <div class="status" id="st" role="status" aria-live="polite"></div>
      <ul id="list"></ul>
      <div class="row">
        <button type="button" id="close">Fermer</button>
        <button type="button" class="primary" id="send" disabled>Envoyer</button>
      </div>
    </div></div>`;
  document.body.appendChild(host);
  const $ = id => root.getElementById(id);
  const status = (t, k) => { const el = $('st'); el.textContent = t; el.className = 'status' + (k ? ' ' + k : ''); };
  $('close').onclick = () => host.remove();
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  if (!SITE_OK) { status('✗ Ce bouton s\'utilise sur alleyesonwagner.org : ouvrez le site, puis cliquez de nouveau sur le favori.', 'err'); return; }
  if (!TOKEN) { status('✗ Le favori ne contient pas de clé GitHub : recréez-le depuis la page Actualiser (étape « Bouton favori »).', 'err'); return; }

  // ---------- site (même origine) ----------
  let last = 0;
  async function wpGet(path, params) {
    const url = `${WP}/${path}?${new URLSearchParams(params)}`;
    let delay = 5000;
    for (let a = 0; a <= 4; a++) {
      const w = MIN_INTERVAL - (Date.now() - last); if (w > 0) await sleep(w); last = Date.now();
      let r;
      try { r = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'omit', cache: 'no-store' }); }
      catch (e) { if (a === 4) throw new Error('impossible de lire les articles du site.'); await sleep(delay); delay *= 2; continue; }
      if (r.status === 400) return [];
      if ((r.status === 429 || r.status === 503) && a < 4) {
        const ra = parseInt(r.headers.get('Retry-After') || '', 10);
        await sleep(Number.isFinite(ra) ? ra * 1000 : delay); delay *= 2; continue;
      }
      if (!r.ok) throw new Error(`le site a répondu ${r.status}.`);
      if (!(r.headers.get('content-type') || '').includes('json')) throw new Error('le site a renvoyé une page web au lieu des données.');
      return r.json();
    }
  }
  async function wpAll(path, params, onPage) {
    const items = [];
    for (let page = 1; ; page++) {
      const batch = await wpGet(path, { ...params, per_page: PER_PAGE, page });
      if (!batch.length) break;
      items.push(...batch); if (onPage) onPage(page, items.length);
      if (batch.length < PER_PAGE) break;
    }
    return items;
  }

  // ---------- GitHub ----------
  const ghH = extra => ({ 'X-GitHub-Api-Version': '2022-11-28', Authorization: `Bearer ${TOKEN}`, ...extra });
  function ghError(code) {
    return new Error({
      401: 'clé GitHub invalide ou expirée : recréez le favori avec une nouvelle clé (page Actualiser).',
      403: 'la clé GitHub n\'a pas le droit d\'écrire (Contents : Read and write sur Zufferdi/MAPAEOW).',
      404: 'dépôt introuvable avec cette clé.',
    }[code] || `GitHub a répondu ${code}.`);
  }
  const b64dec = b64 => { const bin = atob(b64.replace(/\s/g, '')); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder('utf-8').decode(u); };
  const b64enc = str => { const b = new TextEncoder().encode(str); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  async function ghFile(path) {
    const url = `${GH}/repos/${REPO}/contents/${path}?ref=${BRANCH}`;
    const m = await fetch(url, { cache: 'no-store', credentials: 'omit', headers: ghH({ Accept: 'application/vnd.github.object+json' }) });
    if (m.status === 404) return { sha: null, text: null };
    if (!m.ok) throw ghError(m.status);
    const info = await m.json();
    if (info.content && info.encoding === 'base64') return { sha: info.sha, text: b64dec(info.content) };
    const b = await fetch(`${GH}/repos/${REPO}/git/blobs/${info.sha}`, { cache: 'no-store', credentials: 'omit', headers: ghH({ Accept: 'application/vnd.github+json' }) });
    if (!b.ok) throw ghError(b.status);
    return { sha: info.sha, text: b64dec((await b.json()).content || '') };
  }
  async function ghPut(path, text, message) {
    for (let a = 0; a < 2; a++) {
      const { sha } = await ghFile(path);
      const r = await fetch(`${GH}/repos/${REPO}/contents/${path}`, {
        method: 'PUT', cache: 'no-store', credentials: 'omit',
        headers: ghH({ Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }),
        body: JSON.stringify({ message, content: b64enc(text), branch: BRANCH, ...(sha ? { sha } : {}) }),
      });
      if (r.ok) return;
      if (r.status === 409 && a === 0) continue;
      throw ghError(r.status);
    }
  }

  // ---------- déroulé ----------
  const rendered = v => (v && typeof v === 'object') ? (v.rendered || '') : String(v || '');
  const titleOf = p => { const d = document.createElement('div'); d.innerHTML = rendered(p.title); return d.textContent.trim(); };
  const fp = p => rendered(p.title) + '\u0000' + rendered(p.content);
  let posts, cats;

  (async () => {
    try {
      status('Lecture des articles déjà sur la carte…');
      const cur = await ghFile('cache/articles.json');
      const old = cur.text ? JSON.parse(cur.text) : [];
      if (!Array.isArray(old)) throw new Error('le fichier des articles du dépôt n\'a pas le format attendu.');
      const oldBySlug = new Map(old.map(p => [p.slug, p]));

      status('Lecture des articles du site (une requête par seconde)…');
      cats = (await wpAll('categories', {})).map(c => pick(c, ['id', 'name']));
      posts = (await wpAll('posts', {}, (pg, n) => status(`Lecture des articles du site… page ${pg} (${n} articles)`))).map(p => pick(p, FIELDS));

      if (old.length && posts.length < old.length) {
        status(`✗ Le site renvoie ${posts.length} articles, contre ${old.length} sur la carte. Rien ne sera envoyé : réessayez plus tard.`, 'err'); return;
      }
      const nouveaux = posts.filter(p => !oldBySlug.has(p.slug));
      const modifies = posts.filter(p => oldBySlug.has(p.slug) && fp(p) !== fp(oldBySlug.get(p.slug)));
      const add = (p, tag) => {
        const li = document.createElement('li');
        li.innerHTML = '<span class="d"></span><span class="t"></span><span class="x"></span>';
        li.querySelector('.d').textContent = (p.date || '').slice(0, 10);
        li.querySelector('.t').textContent = tag;
        li.querySelector('.x').textContent = titleOf(p);
        $('list').appendChild(li);
      };
      nouveaux.slice().sort((a, b) => (a.date || '').localeCompare(b.date || '')).forEach(p => add(p, 'nouveau'));
      modifies.forEach(p => add(p, 'modifié'));
      if (!nouveaux.length && !modifies.length) { status(`✓ ${posts.length} articles : la carte est déjà à jour.`, 'ok'); return; }

      status(`✓ ${posts.length} articles sur le site (${old.length} sur la carte) : ${nouveaux.length} nouveau(x), ${modifies.length} modifié(s).`, 'ok');
      $('send').disabled = false;
      $('send').onclick = async () => {
        $('send').disabled = true;
        try {
          status('Envoi au dépôt GitHub…');
          await ghPut('cache/categories.json', JSON.stringify(Object.fromEntries(cats.map(c => [String(c.id), c.name]))), '📰 Actualisation des catégories');
          await ghPut('cache/articles.json', JSON.stringify(posts), `📰 Actualisation des articles (${nouveaux.length} nouveau(x), ${modifies.length} modifié(s))`);
          $('st').className = 'status ok';
          $('st').innerHTML = '✓ Envoyé. La carte se met à jour (environ 10 minutes) : <a target="_blank" rel="noopener" href="https://github.com/Zufferdi/MAPAEOW/actions">suivre dans Actions</a>.';
          $('list').innerHTML = '';
        } catch (e) { status('✗ ' + e.message, 'err'); $('send').disabled = false; }
      };
    } catch (e) {
      status('✗ ' + e.message, 'err');
    }
  })();
})();
