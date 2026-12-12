/* Lago · moteur de créneaux (fonctions pures)
   Aucun accès au DOM, aux ventes ni aux réglages : l'appli fournit les fonctions
   « places restantes », « créneau passé » et « créneau commencé ». Le moteur ne fait que
   choisir, donc il se teste seul (voir tests/slots.test.js). */
(function (root) {
  'use strict';

  /* Les créneaux utilisables d'une journée, dans l'ordre, avec leurs places restantes.
     need = nombre de places nécessaires (personnes déjà au ticket + celles qu'on ajoute). */
  function scan(slots, left, usable, need, limit) {
    var out = [], i, m, l;
    for (i = 0; i < slots.length && out.length < limit; i++) {
      m = slots[i];
      if (!usable(m)) continue;
      l = left(m);
      if (l > 0 && l >= need) out.push({ m: m, left: l });
    }
    return out;
  }

  /* Plan de la sélection rapide pour la date choisie :
       live  : le départ en cours (déjà commencé mais encore vendable), s'il a de la place
       first : le prochain créneau disponible (ce jour, sinon le premier jour suivant qui en a)
       more  : les créneaux suivants du même jour que first
     o = { date, dates[], slotsOf(d), leftOf(d,m), pastOf(d,m), startedOf(d,m), need, more } */
  function plan(o) {
    var need = Math.max(1, o.need | 0), more = o.more == null ? 8 : o.more;
    var all = scan(o.slotsOf(o.date), function (m) { return o.leftOf(o.date, m); },
      function (m) { return !o.pastOf(o.date, m); }, need, 999);
    var live = null, upcoming = [], i;
    for (i = 0; i < all.length; i++) {
      if (o.startedOf(o.date, all[i].m)) { if (!live) live = all[i]; } else upcoming.push(all[i]);
    }
    var first = null, rest = [];
    if (upcoming.length) {
      first = { date: o.date, m: upcoming[0].m, left: upcoming[0].left };
      rest = upcoming.slice(1, 1 + more);
    } else {
      var idx = o.dates.indexOf(o.date), d, r;
      for (i = idx + 1; i < o.dates.length && !first; i++) {
        d = o.dates[i];
        r = scan(o.slotsOf(d), function (m) { return o.leftOf(d, m); },
          function (m) { return !o.pastOf(d, m); }, need, 1 + more);
        if (r.length) { first = { date: d, m: r[0].m, left: r[0].left }; rest = r.slice(1); }
      }
    }
    return { live: live ? { date: o.date, m: live.m, left: live.left } : null, first: first, more: rest };
  }

  root.LagoSlots = { scan: scan, plan: plan };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.LagoSlots;
})(typeof window !== 'undefined' ? window : globalThis);
