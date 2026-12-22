/* Lago · module « code-barres » (v177) — champ « Code-barres » sur les produits + lecteur à la caisse.
   • Un lecteur USB / Bluetooth se comporte comme un clavier : il « tape » le code très vite, puis Entrée.
     Sur l'écran de vente, ce passage rapide ajoute le produit au ticket, où que soit le curseur (hors fenêtre ouverte
     et hors autre champ de saisie). Code inconnu ou produit masqué : un message et un bip grave, rien n'est ajouté.
   • Dans la recherche de la caisse, taper un code puis Entrée fait la même chose.
   • Dans la fiche produit, « Entrée » ne valide plus le formulaire quand on scanne dans le champ Code-barres.
   Rien n'est modifié dans les calculs, taxes, paiements ni clôtures : l'ajout passe par la même fonction que le toucher d'une dalle. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.LagoScan = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* code saisi → texte propre (sans espaces ni caractères de contrôle) */
  function clean(s) { return String(s == null ? '' : s).replace(/[\s\u0000-\u001f\u007f]+/g, ''); }
  /* forme comparable : un code tout en chiffres perd ses zéros de tête (EAN-13 « 0… » = UPC-A), le reste est en majuscules */
  function canon(s) {
    var c = clean(s);
    return /^\d+$/.test(c) ? c.replace(/^0+(?=\d)/, '') : c.toUpperCase();
  }
  /* produit portant ce code (les produits visibles en caisse passent avant les masqués) */
  function find(products, code) {
    var k = canon(code); if (!k) return null;
    var hit = null;
    (products || []).forEach(function (p) {
      if (!p || !p.bc || canon(p.bc) !== k) return;
      if (!hit || (p.active && !hit.active)) hit = p;
    });
    return hit;
  }
  /* produit déjà titulaire de ce code (hors le produit qu'on enregistre) — sert à refuser les doublons */
  function clash(products, code, selfId) {
    var k = canon(code); if (!k) return null;
    return (products || []).find(function (p) { return p && p.id !== selfId && p.bc && canon(p.bc) === k; }) || null;
  }
  /* lecteur : distingue un lecteur (touches espacées de moins de GAP ms) d'une frappe humaine */
  function createReader(o) {
    o = o || {};
    var MIN = o.min || 4, GAP = o.gap || 80, buf = '', last = 0;
    return {
      feed: function (key, t) {
        if (key === 'Enter') {
          var ok = buf.length >= MIN && (t - last) <= GAP, code = buf;
          buf = ''; return ok ? { kind: 'scan', code: code } : null;
        }
        if (typeof key !== 'string' || key.length !== 1) return null;   /* Maj, Tab… : ignorées, la série continue */
        if (buf && (t - last) > GAP) buf = '';
        buf += key; last = t; return { kind: 'char' };
      },
      reset: function () { buf = ''; }
    };
  }
  var api = { clean: clean, canon: canon, find: find, clash: clash, createReader: createReader };

  if (typeof window === 'undefined' || !window.LAGO || typeof window.LAGO.register !== 'function') return api;

  window.LAGO.register(function (A) {
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var reader = createReader();

    function onSell() {
      if (A.view !== 'caisse' || !$('#grid')) return false;
      var m = $('#modal'); return !(m && m.children.length);          /* une fenêtre ouverte (paiement, créneau…) : on n'ajoute rien */
    }
    function sig(ok) { try { document.dispatchEvent(new CustomEvent('lago:scan', { detail: { ok: ok } })); } catch (e) { } }
    function clearQ() {
      var q = $('#q'); if (!q || !q.value) return;
      q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true }));
    }
    /* ajoute le produit du code ; renvoie true si un produit a été trouvé et ajouté */
    function handle(raw) {
      var code = clean(raw), p = find(A.S.products, code);
      if (!p) { sig(false); A.toast('Code-barres inconnu : ' + code); return false; }
      if (!p.active) { sig(false); A.toast('Produit masqué en caisse : ' + p.name); return false; }
      A.tapProduct(p.id); sig(true); return true;
    }

    document.addEventListener('keydown', function (e) {
      var t = e.target || document.body, id = t.id;
      /* fiche produit : le lecteur finit par « Entrée », qui ne doit pas valider le formulaire */
      if (id === 'pbc') { if (e.key === 'Enter') e.preventDefault(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!onSell()) { reader.reset(); return; }
      var tag = (t.tagName || '').toLowerCase(), isQ = id === 'q';
      if (!isQ && (tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable)) { reader.reset(); return; }
      var r = reader.feed(e.key, e.timeStamp || Date.now());
      if (r && r.kind === 'scan') {                                   /* passage de lecteur */
        e.preventDefault(); e.stopPropagation();
        handle(r.code); if (isQ) clearQ();
        return;
      }
      if (isQ && e.key === 'Enter') {                                  /* code tapé à la main dans la recherche, puis Entrée */
        var typed = clean(t.value);
        if (typed && find(A.S.products, typed)) { e.preventDefault(); e.stopPropagation(); handle(typed); clearQ(); }
      }
    }, true);

    /* fiche produit : le champ se sélectionne en entier, un nouveau scan remplace l'ancien code */
    document.addEventListener('focusin', function (e) { if (e.target && e.target.id === 'pbc') { try { e.target.select(); } catch (x) { } } });
  });

  return api;
});
