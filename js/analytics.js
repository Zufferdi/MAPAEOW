// Mesure d'audience respectueuse de la vie privée — désactivée tant qu'aucun service n'est choisi.
//
// Deux services possibles, sans cookie, sans donnée personnelle, sans bandeau de consentement :
//  - Plausible (plausible.io, payant, hébergé dans l'UE) : créer le site « zufferdi.github.io »
//    dans Plausible, puis mettre PROVIDER = 'plausible'.
//  - GoatCounter (goatcounter.com, gratuit pour un usage non commercial) : créer un compte,
//    choisir un code (ex. « mapaeow »), puis PROVIDER = 'goatcounter' et GOATCOUNTER_CODE = 'mapaeow'.
//
// On compte les pages vues, et deux événements : l'ouverture d'un lieu et celle d'une fiche
// (identifiant du lieu ou de l'entité seulement). Les visiteurs qui ont activé « Ne pas me
// suivre » (Do Not Track / Global Privacy Control) ne sont pas comptés.
(function () {
  'use strict';
  const PROVIDER = '';                          // '', 'plausible' ou 'goatcounter'
  const PLAUSIBLE_DOMAIN = 'zufferdi.github.io';
  const GOATCOUNTER_CODE = '';

  const optOut = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === 'file:';
  const ownSite = location.hostname === 'zufferdi.github.io';
  window.track = function () {};
  if (!PROVIDER || optOut || local || !ownSite) return;

  const s = document.createElement('script');
  s.defer = true;
  if (PROVIDER === 'plausible') {
    s.src = 'https://plausible.io/js/script.js';
    s.setAttribute('data-domain', PLAUSIBLE_DOMAIN);
    window.plausible = window.plausible || function () { (window.plausible.q = window.plausible.q || []).push(arguments); };
    window.track = (name, id) => window.plausible(name, { props: { id: String(id).slice(0, 80) } });
  } else if (PROVIDER === 'goatcounter' && GOATCOUNTER_CODE) {
    s.src = 'https://gc.zgo.at/count.js';
    s.setAttribute('data-goatcounter', `https://${GOATCOUNTER_CODE}.goatcounter.com/count`);
    window.track = (name, id) => {
      if (window.goatcounter && window.goatcounter.count) {
        window.goatcounter.count({ path: `${name.toLowerCase()}/${String(id).slice(0, 80)}`, title: name, event: true });
      }
    };
  } else {
    return;
  }
  document.head.appendChild(s);
})();
