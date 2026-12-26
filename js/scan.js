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

  /* Normes : GS1 General Specifications. GTIN-8 (EAN-8), GTIN-12 (UPC-A), GTIN-13 (EAN-13) et GTIN-14 (ITF-14) finissent par une clé de contrôle
     « modulo 10 » ; GTIN-8/12/13 sont équivalents à un GTIN-14 complété de zéros à gauche. Les préfixes 020-029 et 200-299 sont réservés
     aux numéros d'usage restreint (codes internes d'un magasin). Les autres codes (lettres, tirets…) sont des codes internes sans norme EAN. */
  var GTIN_LEN = { 8: 'EAN-8', 12: 'UPC-A', 13: 'EAN-13', 14: 'GTIN-14' };
  var MAXLEN = 40;

  /* code saisi ou lu → texte propre : sans espaces ni caractères de contrôle (dont le séparateur GS1 FNC1) ni identifiant de symbologie AIM ( « ]E0 », « ]C1 »… ) */
  function clean(s) {
    var c = String(s == null ? '' : s).replace(/[\s\u0000-\u001f\u007f]+/g, '');
    return c.replace(/^\][A-Za-z][0-9A-Za-z]/, '');
  }
  /* clé de contrôle GS1 d'un code sans sa dernière position (poids 3,1,3,1… en partant de la droite) */
  function checkDigit(body) {
    var s = 0, w = 3;
    for (var i = body.length - 1; i >= 0; i--) { s += (+body.charAt(i)) * w; w = w === 3 ? 1 : 3; }
    return (10 - s % 10) % 10;
  }
  /* code numérique de longueur GTIN → { kind, ok, expected } ; sinon null */
  function gtin(code) {
    var c = clean(code);
    if (!/^\d+$/.test(c) || !GTIN_LEN[c.length]) return null;
    var exp = checkDigit(c.slice(0, -1));
    return { kind: GTIN_LEN[c.length], ok: exp === +c.slice(-1), expected: exp, digits: c };
  }
  /* forme comparable : un GTIN est complété à 14 chiffres (UPC-A lu comme EAN-13 = même produit) ; le reste est comparé tel quel, lettres en majuscules */
  function canon(s) {
    var c = clean(s);
    if (/^\d+$/.test(c)) return GTIN_LEN[c.length] ? ('00000000000000' + c).slice(-14) : c;
    return c.toUpperCase();
  }
  /* contrôle d'un code saisi dans la fiche produit : { ok, kind, msg } */
  function validate(code) {
    var c = clean(code);
    if (!c) return { ok: true, kind: '', msg: '' };
    if (c.length > MAXLEN) return { ok: false, kind: '', msg: 'Code trop long (' + MAXLEN + ' caractères au maximum).' };
    if (!/^[A-Za-z0-9\-._\/+$%]+$/.test(c))
      return { ok: false, kind: '', msg: 'Caractères non admis : chiffres, lettres sans accent et - . _ / + $ % uniquement. Si vous avez scanné, la douchette est peut-être réglée sur un autre clavier.' };
    var g = gtin(c);
    if (g) {
      if (!g.ok) return { ok: false, kind: g.kind, msg: 'Clé de contrôle incorrecte : un code ' + g.kind + ' de ' + c.length + ' chiffres doit se terminer par ' + g.expected + '. Vérifiez la saisie.' };
      var internal = (g.kind === 'EAN-13' && /^2/.test(c)) || (g.kind === 'UPC-A' && /^2/.test(c)) || (g.kind === 'EAN-8' && /^[02]/.test(c));
      return { ok: true, kind: g.kind, msg: g.kind + ' valide' + (internal ? ' (code interne réservé aux magasins)' : '') };
    }
    return { ok: true, kind: 'interne', msg: /^\d+$/.test(c) ? 'Code interne (numéro hors norme EAN), lu uniquement par votre caisse' : 'Code interne (Code 128 ou 39), lu uniquement par votre caisse' };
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
  /* lecteur : distingue un lecteur (touches espacées de moins de GAP ms) d'une frappe humaine.
     Fin de lecture : Entrée ou Tab (les deux suffixes courants des douchettes). `code` = KeyboardEvent.code : sur un clavier AZERTY,
     une douchette réglée en QWERTY envoie « &é"'( » à la place de 12345 ; on garde aussi la version « touches chiffres » dans `alt`. */
  function createReader(o) {
    o = o || {};
    var MIN = o.min || 4, GAP = o.gap || 80, buf = '', alt = '', altOk = true, last = 0;
    function reset() { buf = ''; alt = ''; altOk = true; }
    return {
      feed: function (key, t, code) {
        if (key === 'Enter' || key === 'Tab') {
          var ok = buf.length >= MIN && (t - last) <= GAP, c = buf, a = altOk ? alt : '';
          reset(); return ok ? { kind: 'scan', code: c, alt: a && a !== c ? a : '' } : null;
        }
        if (typeof key !== 'string' || key.length !== 1) return null;   /* Maj, flèches… : ignorées, la série continue */
        if (buf && (t - last) > GAP) reset();
        buf += key; last = t;
        var m = /^(?:Digit|Numpad)(\d)$/.exec(code || '');
        if (m) alt += m[1]; else altOk = false;
        return { kind: 'char' };
      },
      reset: reset
    };
  }
  var api = { clean: clean, canon: canon, checkDigit: checkDigit, gtin: gtin, validate: validate, find: find, clash: clash, createReader: createReader };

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
    function handle(raw, alt) {
      var code = clean(raw), p = find(A.S.products, code) || (alt ? find(A.S.products, alt) : null);
      if (!p) {
        var g = gtin(code), ga = alt ? gtin(alt) : null, shown = ga && ga.ok ? alt : code;
        sig(false);
        if (!(ga && ga.ok) && g && !g.ok) A.toast('Code mal lu (clé de contrôle incorrecte) : scannez à nouveau');
        else A.toast('Code-barres inconnu : ' + shown);
        return false;
      }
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
      var r = reader.feed(e.key, e.timeStamp || Date.now(), e.code);
      if (r && r.kind === 'scan') {                                   /* passage de lecteur */
        e.preventDefault(); e.stopPropagation();
        handle(r.code, r.alt); if (isQ) clearQ();
        return;
      }
      if (isQ && e.key === 'Enter') {                                  /* code tapé à la main dans la recherche, puis Entrée */
        var typed = clean(t.value);
        if (typed && find(A.S.products, typed)) { e.preventDefault(); e.stopPropagation(); handle(typed); clearQ(); }
      }
    }, true);

    /* fiche produit : le champ se sélectionne en entier (un nouveau scan remplace l'ancien code) et indique au fur et à mesure si le code respecte la norme */
    function showHint(el) {
      var h = $('#pbcHint'); if (!h) return;
      var v = validate(el.value);
      if (!clean(el.value)) { h.textContent = h.getAttribute('data-def') || ''; h.style.color = ''; return; }
      h.textContent = (v.ok ? '✓ ' : '⚠ ') + v.msg;
      h.style.color = v.ok ? 'var(--ok)' : 'var(--bad)';
    }
    document.addEventListener('focusin', function (e) { if (e.target && e.target.id === 'pbc') { try { e.target.select(); } catch (x) { } } });
    document.addEventListener('input', function (e) { if (e.target && e.target.id === 'pbc') showHint(e.target); });
    document.addEventListener('change', function (e) { if (e.target && e.target.id === 'pbc') showHint(e.target); });
  });

  return api;
});
