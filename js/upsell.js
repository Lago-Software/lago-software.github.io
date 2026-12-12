/* Lago · produits complémentaires (ventes additionnelles) — v173
   Une règle dit : « quand le ticket contient au moins N de tel produit (ou de telle catégorie), proposer tel autre produit ».
   Règle de sécurité : le moteur ne fait que PROPOSER. Aucun article n'est ajouté au ticket sans que l'utilisateur appuie sur « Ajouter ».
   Réglages dans Gestion › Suggestions (désactivation d'une règle ou de tout le système), rien n'est imposé par défaut.
   Cette première partie est pure (aucun accès au DOM ni aux données de l'appli) : elle se teste seule (tests/upsell.test.js). */
(function (root) {
  'use strict';

  function qtyOf(lines, test) {
    var n = 0;
    for (var i = 0; i < lines.length; i++) if (test(lines[i])) n += lines[i].qty || 0;
    return n;
  }

  /* cfg = { on, rules:[{ id, on, name, trig:{pid|cat, min}, sug:{pid, mode:'same'|'fixed', n}, minTotal(centimes), days:[0..6], note }] }
     lines = [{ pid, qty }] ; ctx = { prod(id) -> produit|undefined, total(centimes), dow(0..6), dismissed:[id] }
     Retourne les suggestions à afficher : { rule, pid, qty, trigQty } (au plus 2). */
  function suggest(cfg, lines, ctx) {
    var out = [];
    if (!cfg || cfg.on === false || !Array.isArray(cfg.rules)) return out;
    var dismissed = ctx.dismissed || [];
    cfg.rules.forEach(function (r) {
      if (!r || r.on === false || dismissed.indexOf(r.id) >= 0) return;
      var t = r.trig || {}, s = r.sug || {};
      if (!s.pid) return;
      var sp = ctx.prod(s.pid); if (!sp || sp.active === false) return;
      var q = t.pid ? qtyOf(lines, function (l) { return l.pid === t.pid; })
        : t.cat ? qtyOf(lines, function (l) { var p = ctx.prod(l.pid); return p && p.cat === t.cat && (!t.scat || p.scat === t.scat); }) : 0;
      if (q < Math.max(1, t.min | 0)) return;
      if (r.minTotal && ctx.total < r.minTotal) return;
      if (Array.isArray(r.days) && r.days.length && r.days.indexOf(ctx.dow) < 0) return;
      var want = s.mode === 'fixed' ? Math.max(1, s.n | 0) : q;
      var have = qtyOf(lines, function (l) { return l.pid === s.pid; });
      /* le produit déclencheur lui-même n'est jamais proposé en boucle */
      if (t.pid && t.pid === s.pid) return;
      var missing = want - have;
      if (missing <= 0) return;
      out.push({ rule: r, pid: s.pid, qty: missing, trigQty: q });
    });
    return out.slice(0, 2);
  }

  var api = { suggest: suggest };
  root.LagoUpsell = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* ---------- partie interface (dans l'appli seulement) ---------- */
if (typeof LAGO !== 'undefined' && LAGO.register) LAGO.register(function (A) {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var DOW = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'], ORDER = [1, 2, 3, 4, 5, 6, 0];
  var cfg = function () { var st = A.S.settings; if (!st.upsell) st.upsell = { on: true, rules: [] }; return st.upsell; };
  var prod = function (id) { return A.prod(id); };

  /* ----- en caisse : la suggestion apparaît dans le ticket, sous les lignes ----- */
  function pending(T, cart) {
    var dis = cart.upDismiss || [];
    return LagoUpsell.suggest(cfg(), cart.lines, {
      prod: prod, total: T.sub, dow: new Date().getDay(), dismissed: dis
    });
  }
  window.LAGO.cartExtra = function (T, cart) {
    if (!cart || !cart.lines || !cart.lines.length) return '';
    return pending(T, cart).map(function (s) {
      var p = prod(s.pid), r = s.rule;
      var msg = r.note ? A.esc(r.note) : 'Avec ' + s.trigQty + ' ' + (s.trigQty > 1 ? 'articles' : 'article') + ' au ticket';
      return '<div class="ups" role="group" aria-label="Suggestion"><span class="ups-i">' + A.ic('plus') + '</span>' +
        '<span class="ups-t"><b>Proposer ' + (s.qty > 1 ? s.qty + ' × ' : '') + A.esc(p.name) + ' ?</b><small>' + A.eur(p.price * s.qty) + ' · ' + msg + '</small></span>' +
        '<button type="button" class="btn primary ups-a" data-act="up_add" data-rule="' + A.esc(r.id) + '">Ajouter</button>' +
        '<button type="button" class="ups-x" data-act="up_no" data-rule="' + A.esc(r.id) + '" aria-label="Ignorer cette suggestion">' + A.ic('x') + '</button></div>';
    }).join('');
  };

  /* ----- réglages : Gestion › Suggestions ----- */
  function trigText(r) {
    var t = r.trig || {}, p = t.pid ? prod(t.pid) : null;
    var cn = t.cat ? (A.CATS.find(function (c) { return c.id === t.cat; }) || {}).name : '';
    return (t.min > 1 ? t.min + ' ou plus de ' : '') + (p ? '« ' + A.esc(p.name) + ' »' : cn ? 'la catégorie « ' + A.esc(cn) + ' »' : '(produit supprimé)');
  }
  function sugText(r) {
    var s = r.sug || {}, p = s.pid ? prod(s.pid) : null;
    return (s.mode === 'fixed' ? (s.n || 1) + ' × ' : 'autant de ') + (p ? '« ' + A.esc(p.name) + ' »' : '(produit supprimé)');
  }
  function condText(r) {
    var c = [];
    if (r.minTotal) c.push('ticket d’au moins ' + A.eur(r.minTotal));
    if (r.days && r.days.length) c.push(ORDER.filter(function (d) { return r.days.indexOf(d) >= 0; }).map(function (d) { return DOW[d]; }).join(', '));
    return c.join(' · ');
  }
  function render(m) {
    var C = cfg();
    m.innerHTML = '<div class="card ups-set"><div class="mrow"><div><b>Suggestions en caisse</b>' +
      '<p class="muted" style="margin:4px 0 0">Quand un ticket remplit une règle, la caisse <b>propose</b> un produit complémentaire. Rien n’est jamais ajouté sans que vous appuyiez sur « Ajouter ».</p></div>' +
      '<label class="wchk"><input type="checkbox" data-up="global" ' + (C.on !== false ? 'checked' : '') + '> <b>Activées</b></label></div></div>' +
      '<div class="card ups-list">' + (C.rules.length ? C.rules.map(function (r) {
        return '<div class="row ups-r' + (r.on === false || C.on === false ? ' off' : '') + '"><label class="wchk"><input type="checkbox" data-up="tog" data-id="' + A.esc(r.id) + '" ' + (r.on === false ? '' : 'checked') + ' aria-label="Activer cette règle"></label>' +
          '<span class="grow"><b>' + (r.name ? A.esc(r.name) : 'Suggestion') + '</b><span class="muted">Si le ticket contient ' + trigText(r) + ' → proposer ' + sugText(r) + (condText(r) ? '<br>' + condText(r) : '') + '</span></span>' +
          '<button type="button" class="btn" data-act="up_edit" data-id="' + A.esc(r.id) + '">Modifier</button></div>';
      }).join('') : '<p class="muted" style="margin:0">Aucune suggestion pour l’instant. Exemple : à partir de 3 sessions, proposer 3 paires de chaussettes.</p>') + '</div>' +
      '<button type="button" class="btn primary" data-act="up_new">' + A.ic('plus') + 'Ajouter une suggestion</button>';
  }
  function opts(sel, cats) {
    var out = '';
    A.CATS.forEach(function (c) {
      var l = A.S.products.filter(function (p) { return p.active && p.cat === c.id; });
      if (!l.length) return;
      out += '<optgroup label="' + A.esc(c.name) + '">' + l.map(function (p) {
        return '<option value="' + A.esc(p.id) + '" ' + (p.id === sel ? 'selected' : '') + '>' + A.esc(p.name) + ' · ' + A.eur(p.price) + '</option>';
      }).join('') + '</optgroup>';
    });
    return out;
  }
  function form(id) {
    var C = cfg(), r = id ? C.rules.find(function (x) { return x.id === id; }) : null;
    r = r || { id: '', on: true, name: '', trig: { pid: '', min: 3 }, sug: { pid: '', mode: 'same', n: 1 }, minTotal: 0, days: [], note: '' };
    var t = r.trig || {}, s = r.sug || {}, byCat = !t.pid && t.cat;
    A.showModal(A.mh(id ? 'Modifier la suggestion' : 'Nouvelle suggestion') +
      '<form id="upform" data-id="' + A.esc(r.id) + '">' +
      '<div class="field"><label for="up_name">Nom (facultatif)</label><input id="up_name" value="' + A.esc(r.name || '') + '" placeholder="Sessions → chaussettes" autocomplete="off"></div>' +
      '<div class="field"><label for="up_tk">Quand le ticket contient</label><select id="up_tk"><option value="pid" ' + (byCat ? '' : 'selected') + '>un produit précis</option><option value="cat" ' + (byCat ? 'selected' : '') + '>un produit d’une catégorie</option></select></div>' +
      '<div class="field" id="up_tp" ' + (byCat ? 'hidden' : '') + '><label for="up_tpid">Produit</label><select id="up_tpid"><option value="">Choisir…</option>' + opts(t.pid) + '</select></div>' +
      '<div class="field" id="up_tc" ' + (byCat ? '' : 'hidden') + '><label for="up_tcat">Catégorie</label><select id="up_tcat">' + A.CATS.map(function (c) { return '<option value="' + c.id + '" ' + (t.cat === c.id ? 'selected' : '') + '>' + A.esc(c.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="up_min">À partir de (quantité)</label><input id="up_min" type="number" min="1" max="99" inputmode="numeric" value="' + (t.min || 1) + '"></div>' +
      '<div class="field"><label for="up_spid">Proposer</label><select id="up_spid" required><option value="">Choisir…</option>' + opts(s.pid) + '</select></div>' +
      '<div class="two"><div class="field"><label for="up_mode">Quantité proposée</label><select id="up_mode"><option value="same" ' + (s.mode === 'fixed' ? '' : 'selected') + '>La même que le produit déclencheur</option><option value="fixed" ' + (s.mode === 'fixed' ? 'selected' : '') + '>Une quantité fixe</option></select></div>' +
      '<div class="field" id="up_nf" ' + (s.mode === 'fixed' ? '' : 'hidden') + '><label for="up_n">Quantité</label><input id="up_n" type="number" min="1" max="99" inputmode="numeric" value="' + (s.n || 1) + '"></div></div>' +
      '<div class="field"><label for="up_tot">Ticket d’au moins (€, facultatif)</label><input id="up_tot" inputmode="decimal" value="' + (r.minTotal ? (r.minTotal / 100).toString().replace('.', ',') : '') + '" placeholder="0"></div>' +
      '<div class="field"><label>Jours (aucun coché = tous les jours)</label><div class="chips" role="group">' + ORDER.map(function (d) {
        return '<label class="chip ups-d"><input type="checkbox" class="up_day" value="' + d + '" ' + ((r.days || []).indexOf(d) >= 0 ? 'checked' : '') + '>' + DOW[d] + '</label>';
      }).join('') + '</div></div>' +
      '<div class="field"><label for="up_note">Message en caisse (facultatif)</label><input id="up_note" value="' + A.esc(r.note || '') + '" placeholder="Chaussettes antidérapantes obligatoires" autocomplete="off"></div>' +
      '<div class="acts"><button type="submit" class="btn primary">Enregistrer</button>' + (id ? '<button type="button" class="btn" data-act="up_del" data-id="' + A.esc(id) + '">Supprimer</button>' : '') + '</div></form>');
  }
  function refresh() { var s = $('#sub'); if (s && A.view === 'gestion' && A.tab.gestion === 'upsell') render(s); }

  A.TABS.gestion.push(['upsell', 'Suggestions']);
  A.SUBS.upsell = render;

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act^="up_"]'); if (!b || b.disabled) return;
    var a = b.dataset.act, C = cfg();
    if (a === 'up_new') { form(''); return; }
    if (a === 'up_edit') { form(b.dataset.id); return; }
    if (a === 'up_del') {
      C.rules = C.rules.filter(function (r) { return r.id !== b.dataset.id; }); A.save(); A.closeModal(); refresh(); A.toast('Suggestion supprimée'); return;
    }
    if (a === 'up_add' || a === 'up_no') {
      var cart = A.cart, T = A.totals(cart), s = pending(T, cart).find(function (x) { return x.rule.id === b.dataset.rule; });
      if (a === 'up_no') { cart.upDismiss = (cart.upDismiss || []).concat(b.dataset.rule); A.drawCart(); return; }
      if (!s) { A.drawCart(); return; }
      /* validation explicite : c'est ce clic qui ajoute l'article */
      var l = cart.lines.find(function (x) { return x.pid === s.pid; });
      if (l) l.qty += s.qty; else cart.lines.push({ pid: s.pid, qty: s.qty });
      A.drawCart(); A.drawGrid(); A.toast(s.qty + ' × ' + prod(s.pid).name + ' ajouté' + (s.qty > 1 ? 's' : ''));
    }
  });
  document.addEventListener('change', function (e) {
    var t = e.target, C = cfg();
    if (t.dataset && t.dataset.up === 'global') { C.on = t.checked; A.save(); refresh(); return; }
    if (t.dataset && t.dataset.up === 'tog') { var r = C.rules.find(function (x) { return x.id === t.dataset.id; }); if (r) { r.on = t.checked; A.save(); refresh(); } return; }
    if (t.id === 'up_tk') { $('#up_tp').hidden = t.value !== 'pid'; $('#up_tc').hidden = t.value !== 'cat'; }
    if (t.id === 'up_mode') $('#up_nf').hidden = t.value !== 'fixed';
  });
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!f || f.id !== 'upform') return;
    e.preventDefault();
    var C = cfg(), v = function (i) { return ($('#' + i, f) || {}).value || ''; };
    var byCat = v('up_tk') === 'cat', tp = v('up_tpid'), sp = v('up_spid');
    if (!sp) { A.toast('Choisissez le produit à proposer'); return; }
    if (!byCat && !tp) { A.toast('Choisissez le produit déclencheur'); return; }
    if (!byCat && tp === sp) { A.toast('Le produit proposé doit être différent du déclencheur'); return; }
    var tot = parseFloat(v('up_tot').replace(',', '.')) || 0;
    var r = {
      id: f.dataset.id || A.uid(), on: true, name: v('up_name').trim().slice(0, 60),
      trig: byCat ? { cat: v('up_tcat'), min: Math.max(1, parseInt(v('up_min'), 10) || 1) } : { pid: tp, min: Math.max(1, parseInt(v('up_min'), 10) || 1) },
      sug: { pid: sp, mode: v('up_mode') === 'fixed' ? 'fixed' : 'same', n: Math.max(1, parseInt(v('up_n'), 10) || 1) },
      minTotal: tot > 0 ? Math.round(tot * 100) : 0,
      days: Array.prototype.map.call(f.querySelectorAll('.up_day:checked'), function (x) { return +x.value; }),
      note: v('up_note').trim().slice(0, 80)
    };
    var i = C.rules.findIndex(function (x) { return x.id === r.id; });
    if (i >= 0) { r.on = C.rules[i].on; C.rules[i] = r; } else C.rules.push(r);
    A.save(); A.closeModal(); refresh(); A.toast('Suggestion enregistrée');
  });
});
