/* Lago · module « caisse-perso » (v173) — personnaliser l'écran de vente sans toucher aux calculs, taxes, paiements ni clôtures.
   • Favoris propres à chaque utilisateur (puce « Favoris »).
   • Organiser : ordre des dalles (glisser-déposer ou flèches), taille normale/large, couleur — réservé à l'administrateur.
   • Raccourcis de quantité (×2 ×3 ×5 ×10 ou autre) appliqués à la prochaine dalle touchée.
   • Packs : plusieurs produits ajoutés d'un seul geste, aux prix habituels (puce « Packs », réglage Gestion › Packs).
   • Tickets en attente toujours visibles au-dessus de la grille.
   Rien n'est ajouté au ticket sans un geste explicite de l'utilisateur. Sans ce module, la caisse fonctionne comme avant. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.LagoPos = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- logique pure (testée sous Node) ---------- */

  /* trie la liste selon l'ordre mémorisé ; les produits absents de l'ordre restent à la suite, dans leur ordre d'origine */
  function sortBy(list, ord) {
    if (!ord || !ord.length) return list;
    var ix = {}, n = ord.length;
    ord.forEach(function (id, i) { if (ix[id] == null) ix[id] = i; });
    return list.map(function (p, i) { return [p, i]; }).sort(function (a, b) {
      var x = ix[a[0].id], y = ix[b[0].id];
      x = x == null ? n + a[1] : x; y = y == null ? n + b[1] : y;
      return x - y;
    }).map(function (a) { return a[0]; });
  }

  /* nouvel ordre complet après avoir placé `id` avant/après `targetId` (allIds = tous les produits actifs, dans l'ordre d'origine) */
  function moveInOrder(ord, allIds, id, targetId, after) {
    var objs = allIds.map(function (x) { return { id: x }; });
    var base = sortBy(objs, ord).map(function (o) { return o.id; });
    if (base.indexOf(id) < 0 || id === targetId) return base;
    base = base.filter(function (x) { return x !== id; });
    var i = base.indexOf(targetId);
    if (i < 0) base.push(id); else base.splice(i + (after ? 1 : 0), 0, id);
    return base;
  }

  /* voisin visible pour les flèches : dir -1 (avancer) ou +1 (reculer) → {target, after} ou null */
  function neighbour(visible, id, dir) {
    var i = visible.indexOf(id);
    if (i < 0) return null;
    var j = i + (dir < 0 ? -1 : 1);
    if (j < 0 || j >= visible.length) return null;
    return { target: visible[j], after: dir > 0 };
  }

  function toggle(list, id) {
    list = (list || []).slice();
    var i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1); else list.push(id);
    return list;
  }

  /* un pack = {id, name, on, tcol, items:[{pid, qty}]} ; aucun prix propre : les produits gardent leur prix */
  function packTotal(pack, priceOf) {
    return (pack.items || []).reduce(function (a, it) { return a + (+priceOf(it.pid) || 0) * (it.qty || 0); }, 0);
  }
  function packCount(pack) {
    return (pack.items || []).reduce(function (a, it) { return a + (it.qty || 0); }, 0);
  }
  /* contrôle : au moins un produit, produits actifs, pas d'événement, un seul produit à créneau */
  function packCheck(pack, prodOf) {
    if (!pack || !String(pack.name || '').trim()) return { ok: false, msg: 'Donnez un nom au pack' };
    var items = pack.items || [];
    if (!items.length) return { ok: false, msg: 'Ajoutez au moins un produit' };
    var slots = {}, seen = {};
    for (var i = 0; i < items.length; i++) {
      var it = items[i], p = prodOf(it.pid);
      if (!p || p.active === false) return { ok: false, msg: 'Un produit du pack n’existe plus ou est désactivé' };
      if (p.event) return { ok: false, msg: 'Un produit « événement » ne peut pas faire partie d’un pack' };
      if (!(it.qty >= 1 && it.qty <= 99)) return { ok: false, msg: 'Quantité entre 1 et 99' };
      if (seen[it.pid]) return { ok: false, msg: 'Un même produit apparaît deux fois' };
      seen[it.pid] = 1;
      if (p.jumper) slots[it.pid] = 1;
    }
    if (Object.keys(slots).length > 1) return { ok: false, msg: 'Un pack ne peut contenir qu’un seul produit à créneau' };
    return { ok: true, msg: '' };
  }
  /* ce que fait un tap sur le pack : les articles sans créneau s'ajoutent, le produit à créneau passe par la réservation guidée */
  function packPlan(pack, prodOf) {
    var chk = packCheck(pack, prodOf);
    if (!chk.ok) return { ok: false, msg: chk.msg, now: [], slot: null };
    var now = [], slot = null;
    pack.items.forEach(function (it) {
      if (prodOf(it.pid).jumper) slot = { pid: it.pid, qty: it.qty };
      else now.push({ pid: it.pid, qty: it.qty });
    });
    return { ok: true, msg: '', now: now, slot: slot };
  }

  var api = { sortBy: sortBy, moveInOrder: moveInOrder, neighbour: neighbour, toggle: toggle, packTotal: packTotal, packCount: packCount, packCheck: packCheck, packPlan: packPlan };

  /* ---------- interface ---------- */
  if (typeof window === 'undefined' || !window.LAGO || typeof window.LAGO.register !== 'function') return api;

  window.LAGO.register(function (A) {
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var esc = A.esc, ic = A.ic;
    var ORG = false, SEL = null, MUL = 1, LASTCAT = 'all', D = null, NOCLICK = 0;
    var SW = [['#31ACF0', 'Bleu ciel'], ['#206EA8', 'Bleu'], ['#0F3B66', 'Marine'], ['#1FA971', 'Vert'], ['#F5C400', 'Jaune'], ['#F76300', 'Orange'], ['#E5484D', 'Rouge'], ['#E5509B', 'Rose'], ['#8B5CF6', 'Violet'], ['#5A6B8C', 'Ardoise']];

    var st = function () { var s = A.S.settings = A.S.settings || {}; return s; };
    var lay = function () { var s = st(); if (!s.posLay) s.posLay = { ord: [], w: {} }; if (!s.posLay.ord) s.posLay.ord = []; if (!s.posLay.w) s.posLay.w = {}; return s.posLay; };
    var me = function () { var m = A.ME; return m && (m.id || m.ident || m.name) || 'local'; };
    var favs = function () { var f = st().posFav; return (f && f[me()]) || []; };
    var setFavs = function (l) { var s = st(); s.posFav = s.posFav || {}; s.posFav[me()] = l; };
    var packs = function () { var p = st().packs; return Array.isArray(p) ? p : []; };
    var admin = function () { try { return !!A.isAdmin(); } catch (e) { return false; } };
    var onSell = function () { return A.view === 'caisse' && (!A.tab || !A.tab.caisse || A.tab.caisse === 'cx_vente') && !!$('.pos'); };
    var price = function (pid) { var p = A.prod(pid); return p ? p.price : 0; };
    var prodOf = function (pid) { return A.prod(pid); };
    var livePacks = function () { return packs().filter(function (k) { return k.on !== false && packCheck(k, prodOf).ok; }); };

    /* ----- points d'extension appelés par app.js ----- */
    var L = window.LAGO;
    L.gridList = function (list, ctx) {
      LASTCAT = ctx.fcat;
      var out = list;
      if (ctx.fcat === 'packs' && !ctx.nq) return [];
      if (ctx.fcat === 'fav' && !ctx.nq) { var f = favs(); out = list.filter(function (p) { return f.indexOf(p.id) >= 0; }); }
      return sortBy(out, lay().ord);
    };
    L.tileX = function (p) {
      var c = '', h = '';
      if (lay().w[p.id] > 1) c += ' pe-w2';
      if (ORG) {
        var fav = favs().indexOf(p.id) >= 0;
        c += ' pe' + (SEL === p.id ? ' pe-sel' : '') + (fav ? ' pe-fav' : '');
        h = '<span class="pe-g" aria-hidden="true">' + (admin() ? ic('grip') : '') + '</span>' + (fav ? '<span class="pe-s" aria-hidden="true">' + ic('star') + '</span>' : '');
      }
      return { cls: c, html: h };
    };
    L.chipsPre = function (fcat) {
      if (!favs().length && !ORG && fcat !== 'fav') return '';
      return '<button type="button" class="cat' + (fcat === 'fav' ? ' on' : '') + '" style="--cat:var(--orange)" data-act="fcat" data-id="fav">★ Favoris</button>';
    };
    L.chipsPost = function (fcat) {
      if (!livePacks().length && fcat !== 'packs') return '';
      return '<button type="button" class="cat' + (fcat === 'packs' ? ' on' : '') + '" style="--cat:var(--blue)" data-act="fcat" data-id="packs">Packs</button>';
    };
    L.gridExtra = function (ctx) {
      if (ctx.nq) return '';
      var out = '';
      if (ctx.fcat === 'all' || ctx.fcat === 'packs') {
        out += livePacks().map(function (k) {
          var col = /^#[0-9a-f]{6}$/i.test(k.tcol || '') ? k.tcol : '#206EA8';
          var n = packCount(k);
          return '<button type="button" class="tile ct pk' + (ORG ? ' pe' : '') + '" data-pk="' + esc(k.id) + '" style="--tc:' + col + ';--tt:#FFFFFF" title="' + esc(k.items.map(function (it) { return it.qty + ' × ' + prodOf(it.pid).name; }).join(', ')) + '">' +
            '<span class="n">' + esc(k.name) + '</span><span class="pkn">' + n + ' article' + (n > 1 ? 's' : '') + '</span><span class="p num">' + A.eur(packTotal(k, price)) + '</span></button>';
        }).join('');
      }
      if (ctx.fcat === 'fav' && !ctx.n) out += '<div class="empty" style="grid-column:1/-1">Aucun favori pour l’instant. Touchez « Organiser », choisissez une dalle puis ★.</div>';
      if (ctx.fcat === 'packs' && !out) out += '<div class="empty" style="grid-column:1/-1">Aucun pack. Ils se créent dans Gestion › Packs.</div>';
      return out;
    };
    L.posMul = function () { return MUL; };
    L.posMulDone = function () { if (MUL !== 1) { MUL = 1; renderBar(); } };

    /* ----- barre au-dessus de la grille ----- */
    function held() { return A.S.held || []; }
    function cartHas() { var c = A.cart; return !!(c && c.lines && c.lines.length); }
    function heldShown() { return !!(held().length || cartHas()); }
    function heldHtml() {
      var h = held(), hasLines = cartHas();
      if (!h.length && !hasLines) return '';
      if (!h.length) return '<span class="ph-l">' + ic('clock') + 'En attente</span><span class="muted ph-n">Aucun ticket en attente</span><button type="button" class="ph-hold" data-act="chold">Mettre ce ticket en attente</button>';
      var chips = h.slice(0, 6).map(function (x) {
        var T = A.totals(x.cart), who = x.cart.clientId ? A.clientName(x.cart.clientId).split(' ')[0] : '';
        return '<button type="button" class="ph-c" data-act="hresume" data-id="' + esc(x.id) + '" title="Reprendre ce ticket' + (hasLines ? ' (le ticket en cours passe en attente)' : '') + '">' +
          '<b class="num">' + A.eur(T.total) + '</b><span>' + T.items + ' art. · ' + esc(A.hm(x.ts)) + (who ? ' · ' + esc(who) : '') + '</span></button>';
      }).join('');
      return '<span class="ph-l">' + ic('clock') + 'En attente (' + h.length + ')</span>' + chips + (h.length > 6 ? '<button type="button" class="ph-c ph-more" data-act="chold">+' + (h.length - 6) + '</button>' : '') +
        (hasLines ? '<button type="button" class="ph-hold" data-act="chold">Mettre ce ticket en attente</button>' : '');
    }
    function qkHtml() {
      var q = [2, 3, 5, 10];
      return '<div class="pos-qk" role="group" aria-label="Quantité de la prochaine dalle"><span class="qk-l">Quantité</span>' +
        q.map(function (n) { return '<button type="button" class="qk' + (MUL === n ? ' on' : '') + '" data-pp="mul" data-n="' + n + '" aria-pressed="' + (MUL === n) + '">×' + n + '</button>'; }).join('') +
        '<button type="button" class="qk' + (q.indexOf(MUL) < 0 && MUL > 1 ? ' on' : '') + '" data-pp="mulx" aria-label="Autre quantité">' + (q.indexOf(MUL) < 0 && MUL > 1 ? '×' + MUL : '…') + '</button></div>';
    }
    function panelHtml() {
      if (!ORG) return '';
      var p = SEL ? A.prod(SEL) : null, isA = admin();
      var hint = isA ? 'Touchez une dalle pour la choisir, puis déplacez-la (glisser-déposer ou flèches), changez sa taille ou sa couleur.' : 'Touchez une dalle puis ★ pour la mettre dans vos favoris.';
      if (!p) return '<div class="pos-org"><p class="po-h">' + hint + '</p></div>';
      var fav = favs().indexOf(p.id) >= 0, w2 = lay().w[p.id] > 1, cur = /^#[0-9a-f]{6}$/i.test(p.tcol || '') ? p.tcol.toUpperCase() : '';
      return '<div class="pos-org"><div class="po-r"><b class="po-n">' + esc(p.name) + '</b>' +
        '<button type="button" class="pt-b' + (fav ? ' on' : '') + '" data-pp="fav" aria-pressed="' + fav + '">' + ic('star') + '<span>' + (fav ? 'Retirer de mes favoris' : 'Ajouter à mes favoris') + '</span></button>' +
        (isA ? '<span class="po-sep"></span><button type="button" class="pt-b" data-pp="mv" data-d="-1" aria-label="Avancer la dalle">' + ic('left') + '<span>Avancer</span></button>' +
          '<button type="button" class="pt-b" data-pp="mv" data-d="1" aria-label="Reculer la dalle"><span>Reculer</span>' + ic('right') + '</button>' +
          '<span class="po-sep"></span><button type="button" class="pt-b' + (w2 ? ' on' : '') + '" data-pp="w" aria-pressed="' + w2 + '"><span>' + (w2 ? 'Dalle large' : 'Dalle normale') + '</span></button>' : '') + '</div>' +
        (isA ? '<div class="po-r"><span class="po-t">Couleur</span><div class="tcolpick">' +
          '<button type="button" class="tcsw none" data-pp="col" data-c="" aria-label="Couleur de la catégorie" title="Couleur de la catégorie" aria-pressed="' + (!cur) + '"></button>' +
          SW.map(function (c) { return '<button type="button" class="tcsw" style="background:' + c[0] + '" data-pp="col" data-c="' + c[0] + '" aria-label="' + c[1] + '" title="' + c[1] + '" aria-pressed="' + (cur === c[0]) + '"></button>'; }).join('') + '</div></div>' : '') +
        (isA ? '<p class="po-h">' + hint + '</p>' : '') + '</div>';
    }
    /* ajoutés à la barre d'outils du module caisse.js (même ligne que Plein écran, Rush…) */
    L.posToolsX = function () {
      return '<button type="button" class="pt-b' + (ORG ? ' on' : '') + '" data-pp="org" aria-pressed="' + ORG + '" title="Favoris, ordre, taille et couleur des dalles">' + ic('layout') + '<span>' + (ORG ? 'Terminer' : 'Organiser') + '</span></button>' + qkHtml();
    };
    /* sous la barre : panneau Organiser et tickets en attente */
    function barHtml() {
      return '<div class="pos-perso' + (ORG ? ' org' : '') + '">' + panelHtml() + '<div class="pos-held" role="region" aria-label="Tickets en attente"' + (heldShown() ? '' : ' hidden') + '>' + heldHtml() + '</div></div>';
    }
    function renderBar() {
      document.body.classList.toggle('pos-org', ORG && onSell());
      var b = $('.pos-perso'); if (b) b.outerHTML = barHtml();
      document.dispatchEvent(new CustomEvent('lago:postools'));
    }
    function refreshHeld() {
      var el = $('.pos-held'); if (!el) return;
      var h = heldHtml(); if (el.dataset.k === h) return;
      el.dataset.k = h; el.innerHTML = h; el.hidden = !heldShown();
    }
    function mount() {
      if (!onSell()) { if (ORG) { ORG = false; SEL = null; document.body.classList.remove('pos-org'); } return; }
      if (!$('.pos-perso')) { var p = $('.pos'); if (p) p.insertAdjacentHTML('beforebegin', barHtml()); }
      /* la barre d'outils existe sans nos boutons (créée avant nous) : on la redessine, une seule fois */
      if ($('.pos-tools') && !$('.pos-tools [data-pp="org"]')) document.dispatchEvent(new CustomEvent('lago:postools'));
      refreshHeld();
    }
    A.hook('cart', function () { try { refreshHeld(); } catch (e) { } });

    /* ----- actions ----- */
    function visibleIds() { return [].map.call(document.querySelectorAll('#grid .tile[data-act="add"]'), function (t) { return t.dataset.id; }); }
    function moveTo(id, target, after) {
      var all = A.S.products.filter(function (p) { return p.active; }).map(function (p) { return p.id; });
      lay().ord = moveInOrder(lay().ord, all, id, target, after);
      A.save(); A.drawGrid();
    }
    function askQty() {
      A.showModal(A.mh('Quantité de la prochaine dalle') + '<form id="ppqf"><div class="field"><label for="ppq">Nombre d’exemplaires (1 à 99)</label><input id="ppq" type="number" min="1" max="99" inputmode="numeric" value="' + (MUL > 1 ? MUL : 6) + '" required></div>' +
        '<div class="acts"><button type="submit" class="btn primary">Valider</button><button type="button" class="btn" data-act="close">Annuler</button></div></form>');
      setTimeout(function () { var i = $('#ppq'); if (i) { i.focus(); i.select(); } }, 30);
    }
    function runPack(id) {
      var k = packs().find(function (x) { return x.id === id; });
      if (!k) return;
      var plan = packPlan(k, prodOf);
      if (!plan.ok) { A.toast(plan.msg); return; }
      MUL = 1;
      plan.now.forEach(function (it) { for (var i = 0; i < it.qty; i++) A.addLineQuiet(it.pid); });
      A.drawCart(); A.drawGrid();
      if (plan.slot) { A.tapProduct(plan.slot.pid, plan.slot.qty); A.toast('Pack · choisissez l’heure de départ'); }
      else A.toast('Pack « ' + k.name + ' » ajouté');
      renderBar();
    }

    document.addEventListener('click', function (e) {
      var pp = e.target.closest('[data-pp]');
      if (pp) {
        var a = pp.dataset.pp;
        if (a === 'org') { ORG = !ORG; if (!ORG) SEL = null; renderBar(); A.drawGrid(); }
        else if (a === 'mul') { var n = +pp.dataset.n; MUL = MUL === n ? 1 : n; renderBar(); }
        else if (a === 'mulx') askQty();
        else if (a === 'fav' && SEL) { setFavs(toggle(favs(), SEL)); A.save(); renderBar(); A.drawChips(); A.drawGrid(); }
        else if (a === 'mv' && SEL && admin()) {
          var nb = neighbour(visibleIds(), SEL, +pp.dataset.d);
          if (!nb) A.toast(+pp.dataset.d < 0 ? 'Déjà en première position' : 'Déjà en dernière position'); else moveTo(SEL, nb.target, nb.after);
        }
        else if (a === 'w' && SEL && admin()) { var w = lay().w; if (w[SEL] > 1) delete w[SEL]; else w[SEL] = 2; A.save(); renderBar(); A.drawGrid(); }
        else if (a === 'col' && SEL && admin()) { var p = A.prod(SEL); if (p) { p.tcol = pp.dataset.c || undefined; A.save(); renderBar(); A.drawGrid(); } }
        return;
      }
      var pk = e.target.closest('#grid [data-pk]');
      if (pk) {
        e.stopImmediatePropagation(); e.preventDefault();
        if (ORG) { if (admin() && A.go) { ORG = false; SEL = null; A.go('gestion', 'packs'); } return; }
        runPack(pk.dataset.pk); return;
      }
      var t = e.target.closest('#grid .tile[data-act="add"]');
      if (t && ORG) {
        e.stopImmediatePropagation(); e.preventDefault();
        if (NOCLICK && Date.now() - NOCLICK < 400) return;
        SEL = t.dataset.id; renderBar(); A.drawGrid();
        return;
      }
      /* un seul geste de plus : le multiplicateur ne s'applique qu'aux dalles du ticket */
      if (!t && MUL > 1 && e.target.closest('#grid')) { /* clic dans le vide : on garde */ }
    }, true);

    document.addEventListener('submit', function (e) {
      var f = e.target;
      if (f && f.id === 'ppqf') {
        e.preventDefault(); var v = Math.floor(+($('#ppq') || {}).value);
        if (v >= 1 && v <= 99) { MUL = v; A.closeModal(); renderBar(); } else A.toast('Entre 1 et 99');
      }
    });

    /* ----- glisser-déposer (souris, doigt, stylet) : réservé à l'administrateur ----- */
    document.addEventListener('pointerdown', function (e) {
      if (!ORG || !admin() || (e.pointerType === 'mouse' && e.button !== 0)) return;
      var t = e.target.closest('#grid .tile[data-act="add"]'); if (!t) return;
      D = { id: t.dataset.id, x: e.clientX, y: e.clientY, el: t, on: false, over: null, after: false };
    });
    document.addEventListener('pointermove', function (e) {
      if (!D) return;
      if (!D.on) {
        if (Math.hypot(e.clientX - D.x, e.clientY - D.y) < 8) return;
        D.on = true; var r = D.el.getBoundingClientRect(), g = D.el.cloneNode(true);
        g.className += ' pe-ghost'; g.style.cssText += ';position:fixed;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;pointer-events:none;z-index:400;margin:0';
        document.body.appendChild(g); D.g = g; D.dx = e.clientX - r.left; D.dy = e.clientY - r.top; D.el.classList.add('pe-lift');
      }
      D.g.style.left = (e.clientX - D.dx) + 'px'; D.g.style.top = (e.clientY - D.dy) + 'px';
      var o = document.elementFromPoint(e.clientX, e.clientY), tt = o && o.closest('#grid .tile[data-act="add"]');
      document.querySelectorAll('.pe-b,.pe-a').forEach(function (x) { x.classList.remove('pe-b', 'pe-a'); });
      if (tt && tt.dataset.id !== D.id) {
        var r2 = tt.getBoundingClientRect(); D.after = e.clientX > r2.left + r2.width / 2; D.over = tt.dataset.id;
        tt.classList.add(D.after ? 'pe-a' : 'pe-b');
      } else D.over = null;
    });
    function endDrag(ok) {
      var d = D; D = null; if (!d || !d.on) return;
      if (d.g) d.g.remove();
      document.querySelectorAll('.pe-b,.pe-a,.pe-lift').forEach(function (x) { x.classList.remove('pe-b', 'pe-a', 'pe-lift'); });
      NOCLICK = Date.now();
      if (ok && d.over) { SEL = d.id; moveTo(d.id, d.over, d.after); renderBar(); }
    }
    /* les images des dalles ne doivent pas lancer le glisser-déposer natif du navigateur (il annulerait le nôtre) */
    document.addEventListener('dragstart', function (e) { if (ORG && e.target.closest && e.target.closest('#grid')) e.preventDefault(); });
    document.addEventListener('pointerup', function () { endDrag(true); });
    document.addEventListener('pointercancel', function () { endDrag(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && D) endDrag(false); });

    /* ----- réglage Gestion › Packs ----- */
    function cfgPacks() { var s = st(); if (!Array.isArray(s.packs)) s.packs = []; return s.packs; }
    function render(el) {
      var C = cfgPacks();
      el.innerHTML = '<div class="card"><h3>Packs</h3><p class="muted" style="margin:0">Un pack ajoute plusieurs produits au ticket d’un seul geste, aux prix habituels de chaque produit. Il apparaît dans la puce « Packs » de la caisse. Exemple : 3 sessions + 3 paires de chaussettes.</p></div>' +
        '<div class="card ups-list">' + (C.length ? C.map(function (k) {
          var chk = packCheck(k, prodOf);
          return '<div class="row ups-r' + (k.on === false ? ' off' : '') + '"><label class="wchk"><input type="checkbox" data-pkc="tog" data-id="' + esc(k.id) + '" ' + (k.on === false ? '' : 'checked') + ' aria-label="Activer ce pack"></label>' +
            '<span class="grow"><b>' + esc(k.name) + '</b><span class="muted">' + k.items.map(function (it) { var p = prodOf(it.pid); return it.qty + ' × ' + esc(p ? p.name : 'produit supprimé'); }).join(' + ') + ' · ' + A.eur(packTotal(k, price)) +
            (chk.ok ? '' : '<br><span class="warn-t">' + esc(chk.msg) + ' : le pack n’est pas proposé en caisse.</span>') + '</span></span>' +
            '<button type="button" class="btn" data-act="pk_edit" data-id="' + esc(k.id) + '">Modifier</button></div>';
        }).join('') : '<p class="muted" style="margin:0">Aucun pack pour l’instant.</p>') + '</div>' +
        '<button type="button" class="btn primary" data-act="pk_new">' + ic('plus') + 'Créer un pack</button>';
    }
    function refreshSet() { var s = $('#sub'); if (s && A.view === 'gestion' && A.tab.gestion === 'packs') render(s); }
    function prodOpts(sel) {
      var out = '<option value="">Choisir…</option>';
      A.CATS.forEach(function (c) {
        var l = A.S.products.filter(function (p) { return p.active && !p.event && p.cat === c.id; });
        if (!l.length) return;
        out += '<optgroup label="' + esc(c.name) + '">' + l.map(function (p) { return '<option value="' + esc(p.id) + '" ' + (p.id === sel ? 'selected' : '') + '>' + esc(p.name) + ' · ' + A.eur(p.price) + '</option>'; }).join('') + '</optgroup>';
      });
      return out;
    }
    function rowHtml(it) {
      return '<div class="pk-row"><select class="pk_p" aria-label="Produit">' + prodOpts(it && it.pid) + '</select><input class="pk_q" type="number" min="1" max="99" inputmode="numeric" value="' + ((it && it.qty) || 1) + '" aria-label="Quantité">' +
        '<button type="button" class="ix" data-act="pk_rm" aria-label="Retirer ce produit">' + ic('x') + '</button></div>';
    }
    function form(id) {
      var k = id ? cfgPacks().find(function (x) { return x.id === id; }) : null;
      k = k || { id: '', name: '', on: true, tcol: '', items: [] };
      var rows = (k.items.length ? k.items : [null, null]).map(rowHtml).join('');
      A.showModal(A.mh(id ? 'Modifier le pack' : 'Nouveau pack') + '<form id="pkform" data-id="' + esc(k.id) + '">' +
        '<div class="field"><label for="pk_name">Nom du pack</label><input id="pk_name" value="' + esc(k.name) + '" placeholder="Pack famille" maxlength="40" autocomplete="off" required></div>' +
        '<div class="field"><label>Produits du pack</label><div id="pk_rows">' + rows + '</div><button type="button" class="btn" data-act="pk_row">' + ic('plus') + 'Ajouter un produit</button></div>' +
        '<div class="field"><label>Couleur de la dalle</label><input type="hidden" id="pk_col" value="' + esc(k.tcol || '') + '"><div class="tcolpick">' +
        '<button type="button" class="tcsw none" data-act="pk_col" data-c="" aria-label="Couleur par défaut" aria-pressed="' + (!k.tcol) + '"></button>' +
        SW.map(function (c) { return '<button type="button" class="tcsw" style="background:' + c[0] + '" data-act="pk_col" data-c="' + c[0] + '" aria-label="' + c[1] + '" aria-pressed="' + (k.tcol === c[0]) + '"></button>'; }).join('') + '</div></div>' +
        '<p class="muted" id="pk_tot" style="margin:0 0 8px"></p><p class="warn-t" id="pk_err" hidden></p>' +
        '<div class="acts"><button type="submit" class="btn primary">Enregistrer</button>' + (id ? '<button type="button" class="btn" data-act="pk_del" data-id="' + esc(id) + '">Supprimer</button>' : '') + '</div></form>');
      pkTotal();
    }
    function readItems(f) {
      return [].map.call(f.querySelectorAll('.pk-row'), function (r) { return { pid: r.querySelector('.pk_p').value, qty: Math.floor(+r.querySelector('.pk_q').value) || 0 }; })
        .filter(function (it) { return it.pid; });
    }
    function pkTotal() {
      var f = $('#pkform'), t = $('#pk_tot'); if (!f || !t) return;
      var items = readItems(f), k = { name: 'x', items: items };
      t.textContent = items.length ? 'Total du pack : ' + A.eur(packTotal(k, price)) + ' (' + packCount(k) + ' article' + (packCount(k) > 1 ? 's' : '') + ')' : '';
    }
    A.TABS.gestion.push(['packs', 'Packs']);
    A.SUBS.packs = render;

    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act^="pk_"]'); if (!b || b.disabled) return;
      var a = b.dataset.act, C = cfgPacks();
      if (a === 'pk_new') form('');
      else if (a === 'pk_edit') form(b.dataset.id);
      else if (a === 'pk_row') { $('#pk_rows').insertAdjacentHTML('beforeend', rowHtml(null)); }
      else if (a === 'pk_rm') { var r = b.closest('.pk-row'); if (r && $('#pk_rows').children.length > 1) r.remove(); pkTotal(); }
      else if (a === 'pk_col') { $('#pk_col').value = b.dataset.c; document.querySelectorAll('#pkform [data-act="pk_col"]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }
      else if (a === 'pk_del') { var i = C.findIndex(function (x) { return x.id === b.dataset.id; }); if (i >= 0) C.splice(i, 1); A.save(); A.closeModal(); refreshSet(); A.drawChips && A.drawChips(); A.toast('Pack supprimé'); }
    });
    document.addEventListener('change', function (e) {
      var t = e.target;
      if (t.dataset && t.dataset.pkc === 'tog') { var k = cfgPacks().find(function (x) { return x.id === t.dataset.id; }); if (k) { k.on = t.checked; A.save(); refreshSet(); } }
      if (t.classList && (t.classList.contains('pk_p') || t.classList.contains('pk_q'))) pkTotal();
    });
    document.addEventListener('input', function (e) { if (e.target.classList && e.target.classList.contains('pk_q')) pkTotal(); });
    document.addEventListener('submit', function (e) {
      var f = e.target; if (!f || f.id !== 'pkform') return;
      e.preventDefault();
      var k = { id: f.dataset.id || A.uid(), on: true, name: ($('#pk_name').value || '').trim().slice(0, 40), tcol: $('#pk_col').value || '', items: readItems(f) };
      var chk = packCheck(k, prodOf), er = $('#pk_err');
      if (!chk.ok) { er.textContent = chk.msg; er.hidden = false; return; }
      var C = cfgPacks(), i = C.findIndex(function (x) { return x.id === k.id; });
      if (i >= 0) { k.on = C[i].on; C[i] = k; } else C.push(k);
      A.save(); A.closeModal(); refreshSet(); A.toast('Pack enregistré');
    });

    /* l'écran de vente est redessiné de zéro à chaque changement : on remet la barre */
    var main = $('#main');
    if (main) {
      var tm = null, mo = new MutationObserver(function () { clearTimeout(tm); tm = setTimeout(function () { try { mount(); } catch (x) { } }, 30); });
      mo.observe(main, { childList: true });
    }
    window.addEventListener('hashchange', function () { setTimeout(mount, 80); });
    mount();
  });

  return api;
});
