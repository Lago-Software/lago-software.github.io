/* Lago · démonstration commerciale (v173)
   Tout ce fichier ne change rien hors démonstration : l'horloge simulée est installée par js/boot-demo.js uniquement
   dans un onglet en mode démo, et les données fictives sont créées dans l'espace « demo: » (effacé en quittant).
   Contenu :
   - choix du métier avant la démonstration (12 modèles de l'appli) ;
   - données fictives cohérentes avec l'heure simulée (par défaut : samedi 14 h 15) : ventes, réservations de départs,
     clients, événements, équipe, contrôle du jour, clôtures ;
   - barre de démonstration : horloge simulée clairement identifiée, changement de métier, visite guidée,
     bouton « Créer mon établissement gratuitement » ;
   - visite guidée facultative en cinq étapes. */
LAGO.register(function (A) {
  'use strict';
  var demo = !!window.__LAGO_DEMO, CK = window.__LAGO_CLOCK;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var K = { sector: 'lago-demo-sector', tour: 'lago-demo-tour', go: 'lago-go', wz: 'lago-wz-sector' };
  function ss(k, v) {
    try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {}
    return null;
  }
  var BRAND = {
    'parc-trampoline': 'Jump Arena', 'parc-indoor': 'Pirouette Indoor', 'accrobranche': 'Cimes Aventure', 'bowling': 'Strike Bowling',
    'laser-game': 'Laser Zone', 'escape-game': 'Escape Lab', 'karting': 'Kart Indoor', 'salle-d-escalade': 'Bloc & Co',
    'coiffeur': 'Salon Maison', 'institut-de-beaute': 'Institut Éclat', 'restaurant': 'Le Comptoir', 'boutique': 'Boutique Atelier'
  };

  /* ---------- choix du métier ---------- */
  function pickHtml(cur, inGate) {
    return (inGate ? '<h2>Quel est votre métier ?</h2>' : A.mh('Quel est votre métier ?')) +
      '<p class="muted dm-lead">La démonstration prend la forme de votre activité : produits, réservations, clients et statistiques fictifs, calés sur un samedi à 14 h 15.</p>' +
      '<div class="dm-grid">' + A.TPLS.map(function (t) {
        return '<button type="button" class="dm-card' + (cur === t.id ? ' on' : '') + '" data-act="dm_pick" data-id="' + A.esc(t.id) + '"><b>' + A.esc(t.label) +
          '</b><span>' + A.esc(t.resume) + '</span></button>';
      }).join('') + '</div>';
  }
  function pickInGate() {
    A.gateShell(pickHtml('', true) + '<div class="gfoot"><button type="button" class="btn" data-act="gw_back">Retour</button></div>');
  }
  window.LAGO.demoPick = pickInGate;
  function startDemo(id) {
    ss(K.sector, id); ss(K.tour, null); ss('lago-demo', '1'); ss('lago-demo-fresh', '1');
    location.replace(location.pathname);
  }

  /* ---------- créer son établissement depuis la démonstration ---------- */
  function createFromDemo() {
    var cur = demo ? ss(K.sector) : '';
    try { if (window.__lagoDemoWipe) window.__lagoDemoWipe(); } catch (e) {}
    ss('lago-demo', null); ss('lago-demo-fresh', null); ss(K.tour, null); ss(K.sector, null);
    ss(K.go, 'new'); if (cur) ss(K.wz, cur);
    setTimeout(function () { location.replace(location.pathname); }, 250);
  }

  /* ---------- données fictives ---------- */
  function rng(seed) { var r = seed % 2147483647; if (r <= 0) r += 2147483646; return function () { r = r * 16807 % 2147483647; return (r - 1) / 2147483646; }; }
  function hash(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 2147483647; return h; }
  var FN = ['Camille', 'Lucas', 'Inès', 'Hugo', 'Léa', 'Nathan', 'Manon', 'Théo', 'Chloé', 'Maxime', 'Jade', 'Louis', 'Sarah', 'Noah', 'Emma', 'Gabriel'];
  var LN = ['Martin', 'Bernard', 'Dubois', 'Petit', 'Moreau', 'Roux', 'Fournier', 'Girard', 'Lambert', 'Mercier', 'Faure', 'Blanc', 'Garnier', 'Chevalier', 'Perrin', 'Lemaire'];
  var EVT = {
    kids: ['Anniversaire de Léo', 'Anniversaire de Jade', 'Anniversaire de Noé', 'Sortie centre de loisirs', 'Anniversaire d’Emma', 'Anniversaire de Gabin'],
    corp: ['Team building Atelier Nord', 'Anniversaire de Léo', 'Soirée de fin d’année Dumas', 'Séminaire Sogimex', 'Anniversaire de Jade', 'Enterrement de vie de garçon']
  };
  var CORP = { 'escape-game': 1, 'bowling': 1, 'karting': 1, 'salle-d-escalade': 1, 'restaurant': 1, 'institut-de-beaute': 1, 'coiffeur': 1 };

  function seed(id) {
    var S = A.S, t = A.tplGet(id) || A.TPLS[0]; id = t.id;
    A.tplApply(id, { mode: 'replace', name: (BRAND[id] || t.label) + ' (démo)', clearDemo: false, quiet: true });
    var st = S.settings, cap = Math.max(1, +st.cap || 30), td = A.today();
    var now = new Date(), nowMs = now.getTime(), nowM = now.getHours() * 60 + now.getMinutes();
    var rnd = rng(hash(id + td)), floor = Math.floor;
    var at = function (ds, min) { var d = new Date(ds + 'T12:00:00'); d.setHours(0, 0, 0, 0); return d.getTime() + min * 60000; };
    var pick = function (a) { return a[floor(rnd() * a.length)]; };

    /* équipe fictive (aucun vrai nom) et planning du jour */
    S.staff = [['e1', 'Sarah Lambert', 'resp'], ['e2', 'Mehdi Benali', 'accueil'], ['e3', 'Chloé Girard', 'mon'], ['e4', 'Yanis Moreau', 'mon'],
      ['e5', 'Emma Faure', 'anniv'], ['e6', 'Tom Leroy', 'mon'], ['e7', 'Inès Carpentier', 'mon'], ['e8', 'Lucas Perrin', 'mon']]
      .map(function (x, i) { return { id: x[0], name: x[1], role: x[2], color: A.PCOL[i % A.PCOL.length] }; });
    S.plans = [A.buildPlan('p0', 'Semaine type', '', '', true)];
    S.shifts = {}; S.leaves = A.seedLeaves(); S.mails = []; S.passes = []; S.stock = {};

    /* clients fictifs */
    var cl = [];
    for (var i = 0; i < 14; i++) {
      var nm = FN[i % FN.length] + ' ' + LN[(i * 5 + 3) % LN.length];
      cl.push({ id: A.uid(), name: nm, phone: '06 12 34 56 ' + String(10 + i), email: i % 4 === 3 ? '' : nm.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ /g, '.') + '@exemple.fr',
        optin: i % 4 !== 3, pts: 0, note: '', kid: '', rewards: [] });
    }
    S.clients = cl; S.sales = []; S.events = []; S.closures = [];

    /* produits utiles */
    var P = S.products.filter(function (p) { return p.active && p.price > 0; });
    var act = P.filter(function (p) { return p.jumper && !p.event; });
    var park = P.filter(function (p) { return p.cat === 'park' && !p.jumper && !p.event && p.price <= 3000; });
    var bar = P.filter(function (p) { return p.cat === 'bar' && p.price <= 2500; });
    var mainP = function () { return act.length ? act[floor(Math.pow(rnd(), 1.6) * act.length)] : null; };
    var gsize = function () { if (cap <= 6) return 1; var mx = cap < 30 ? 3 : cap < 100 ? 6 : 10; return 1 + floor(Math.pow(rnd(), 1.4) * mx); };
    var basket = function (m, g) {
      var L = [];
      if (m) {
        L.push({ pid: m.id, qty: g });
        if (park.length && rnd() < .35) L.push({ pid: pick(park).id, qty: Math.min(g, 1 + floor(rnd() * 3)) });
        if (bar.length && rnd() < .5) L.push({ pid: pick(bar).id, qty: 1 + floor(rnd() * Math.min(g, 3)) });
      } else {
        var pool = park.concat(bar); if (!pool.length) pool = P;
        var n = 1 + floor(rnd() * 3); for (var k = 0; k < n; k++) { var p = pick(pool); if (!L.some(function (l) { return l.pid === p.id; })) L.push({ pid: p.id, qty: 1 + floor(rnd() * 2) }); }
      }
      return L;
    };
    var mk = function (ds, slotM, ts, lines) {
      var cid = rnd() < .28 ? pick(cl).id : null;
      var c = { lines: lines, disc: { t: 'pct', v: rnd() < .08 ? 10 : 0 }, clientId: cid, rewardPal: null, event: null, slotDate: ds, slotM: slotM };
      var T = A.totals(c); if (!T.total) return null;
      var x = rnd(), pays = x < .6 ? [{ m: 'card', amt: T.total }] : x < .9 ? [{ m: 'cash', amt: T.total, given: T.total }] : [{ m: 'ancv', amt: T.total }];
      var s = A.finalize(c, pays, ts, true); S.sales.push(s); return s;
    };
    var daySlots = function (ds) { return A.QS.filter(function (m) { return A.openAt(ds, m); }); };
    var gauss = function () { return (rnd() + rnd() + rnd() - 1.5) / .8; };

    /* Départs planifiés pour une journée : on remplit chaque départ jusqu'à son taux d'occupation (creux le matin, pic en milieu
       de journée, plus chargé le week-end), sans jamais dépasser la capacité sur la durée d'une séance. L'historique et le
       jour simulé utilisent la même fonction, donc les volumes sont cohérents d'un jour à l'autre. */
    var dayF = function (ds) { var d = new Date(ds + 'T12:00:00').getDay(); return d === 6 ? .7 : d === 0 ? .6 : d === 3 ? .45 : .3; };
    var sc = 1;
    var plan = function (D) {
      var HD = A.hoursFor(D), out = [], live = [], step = A.STEP;
      if (HD.closed) return out;
      daySlots(D).forEach(function (m) {
        var x = (m - HD.o) / Math.max(60, HD.c - HD.o), bell = Math.exp(-Math.pow((x - .5) / .3, 2));
        var f = sc * dayF(D) * (.35 + .65 * bell) * (.88 + .24 * rnd());
        var target = Math.min(cap, floor(cap * f)), cur = 0, guard = 0;
        live.forEach(function (l) { if (l.s <= m && m < l.e) cur += l.g; });
        while (cur < target && guard++ < 40) {
          var pr = mainP(), g = Math.min(gsize(), target - cur); if (g < 1) break;
          var dur = pr.dur || 60, mx = 0;
          for (var t = m; t < m + dur; t += step) { var o = 0; live.forEach(function (l) { if (l.s <= t && t < l.e) o += l.g; }); if (o > mx) mx = o; }
          if (mx + g > cap) break;
          out.push({ m: m, pr: pr, g: g }); live.push({ s: m, e: m + dur, g: g }); cur += g;
        }
      });
      return out;
    };
    var HIST = 45;
    if (act.length) {
      /* le volume est borné pour que l'espace de démonstration reste léger (stockage du navigateur) */
      var W = 0; for (var z = 0; z < 7; z++) W += plan(A.addDays(td, z)).length;
      sc = Math.min(1, 2600 / Math.max(1, W * HIST / 7));
      for (var k = HIST; k >= 1; k--) {
        var dsH = A.addDays(td, -k), vac = k > 30 ? .92 : 1;
        plan(dsH).forEach(function (x) {
          if (rnd() >= vac) return;
          /* une partie des départs est réservée (et payée) en avance, comme pour le jour simulé */
          var lead = rnd() < .3 ? 20 * 60000 + floor(rnd() * 40 * 3600000) : floor(rnd() * 9) * 60000;
          mk(dsH, x.m, at(dsH, x.m) - lead, basket(x.pr, x.g));
        });
      }
      for (var dk = 0; dk < 7; dk++) {
        var D = A.addDays(td, dk);
        plan(D).forEach(function (x) {
          var slotMs = at(D, x.m), future = dk > 0 || x.m > nowM, ts, booked = true;
          if (future) {
            /* même règle que l'historique : seule une partie des départs futurs est déjà réservée et payée (30 %), selon son délai de réservation ;
               les départs de l'heure qui vient reçoivent en plus quelques réservations prises dans la matinée */
            ts = slotMs - (20 * 60000 + floor(rnd() * 72 * 3600000));
            booked = ts <= nowMs - 60000 && rnd() < .3;
            if (!booked && dk === 0 && x.m - nowM <= 180 && rnd() < .45) { booked = true; ts = nowMs - 60000 - floor(rnd() * 4 * 3600000); }
          } else ts = slotMs - (rnd() < .3 ? 20 * 60000 + floor(rnd() * 40 * 3600000) : floor(rnd() * 9) * 60000);
          if (!booked) return;
          if (ts > nowMs) ts = nowMs - 60000;
          mk(D, x.m, ts, basket(x.pr, x.g));
        });
      }
    } else {
      /* sans départs (boutique…) : des ventes réparties dans la journée */
      var WD = [.45, .55, 1.25, .6, .95, 1.75, 1.5], base = Math.max(6, Math.min(40, Math.round(8 + cap / 9)));
      for (var k2 = HIST; k2 >= 0; k2--) {
        var ds2 = A.addDays(td, -k2), H2 = A.hoursFor(ds2); if (H2.closed) continue;
        var share = k2 === 0 ? Math.max(0, Math.min(1, (nowM - H2.o) / Math.max(60, H2.c - H2.o))) : 1;
        var n2 = Math.max(k2 === 0 ? 2 : 3, Math.round(base * WD[(new Date(ds2 + 'T12:00:00').getDay() + 6) % 7] * share * (.8 + .5 * rnd())));
        for (var q = 0; q < n2; q++) {
          var hi = k2 === 0 ? Math.max(1, nowM - H2.o) : Math.max(30, H2.c - H2.o - 30);
          mk(ds2, null, at(ds2, H2.o + floor(rnd() * hi)), basket(null, 1));
        }
      }
    }
    S.sales = S.sales.filter(Boolean).sort(function (a, b) { return a.ts - b.ts; });

    /* fidélité : points calculés sur les achats rattachés */
    var spent = {}; S.sales.forEach(function (s) { if (s.clientId) spent[s.clientId] = (spent[s.clientId] || 0) + s.total; });
    cl.forEach(function (c, i) { c.pts = floor((spent[c.id] || 0) / 100 * (st.ppe || 1)) % 700; if (i % 5 === 0 && st.pal && st.pal[0] && c.pts >= st.pal[0].pts) c.rewards.push({ pal: st.pal[0].id, used: false }); });

    /* événements : un en cours, un cet après-midi, d'autres les jours suivants */
    var evp = S.products.filter(function (p) { return p.event && p.active; });
    if (evp.length) {
      var titles = EVT[CORP[id] ? 'corp' : 'kids'], hc = Math.floor(nowM / 60);
      [[0, hc], [0, hc + 2], [1, 14], [2, 10], [2, 16], [4, 15]].forEach(function (x, i) {
        var D = A.addDays(td, x[0]); if (!A.openAt(D, x[1] * 60) || !A.openAt(D, x[1] * 60 + 60)) return;
        var ep = evp[i % evp.length];
        S.events.push({ id: A.uid(), date: D, h: x[1], dur: 2, room: i % 2 ? 'orange' : 'bleue', title: titles[i % titles.length], guests: ep.guests || 10, pack: ep.name, clientId: cl[(i * 3) % cl.length].id });
      });
    }

    /* acomptes d'exemple pour les événements à venir (ligne « Acompte … », encaissée quelques jours avant) */
    var dpp = S.products.filter(function (p) { return p.active && /acompte|arrhes/i.test(p.name); })[0];
    if (dpp) S.events.filter(function (e) { return e.date > td; }).slice(0, 3).forEach(function (ev, i) {
      var c = { lines: [{ pid: dpp.id, qty: 1 }], disc: { t: 'pct', v: 0 }, clientId: ev.clientId || null, rewardPal: null, event: null, slotDate: td, slotM: null };
      var T = A.totals(c); if (!T.total) return;
      S.sales.push(A.finalize(c, [{ m: 'card', amt: T.total }], Date.now() - (2 + i * 3) * 864e5, true));
    });

    /* une suggestion de produit complémentaire d'exemple (désactivable dans Gestion › Suggestions) */
    var acc = park.concat(bar).filter(function (p) { return /chauss|gant|casque|gilet|eau|boisson/i.test(p.name); })[0] || park[0] || bar[0];
    S.settings.upsell = (act.length && acc && act[0].id !== acc.id)
      ? { on: true, rules: [{ id: A.uid(), on: true, name: 'Séances → accessoire', trig: { pid: act[0].id, min: 3 }, sug: { pid: acc.id, mode: 'same', n: 1 }, minTotal: 0, days: [], note: 'Pratique pour tout le groupe' }] }
      : { on: true, rules: [] };

    /* un pack d'exemple (modifiable dans Gestion › Packs) */
    S.settings.packs = (act.length && acc && act[0].id !== acc.id)
      ? [{ id: A.uid(), on: true, name: 'Pack groupe', tcol: '#206EA8', items: [{ pid: act[0].id, qty: 3 }, { pid: acc.id, qty: 3 }] }]
      : [];

    /* contrôle visuel du jour et clôtures des jours précédents */
    S.checks = A.seedChecks();
    var y = S.checks[A.addDays(td, -1)];
    if (y && nowM >= 9 * 60 + 40) S.checks[td] = { items: JSON.parse(JSON.stringify(y.items)), press: '', by: 'e2', ts: at(td, 9 * 60 + 28), done: true };
    S.closures = A.seedClosures();

    S.noDemo = true; S.seedDay = td; S.demoDay = td; S.demoSector = id; S.demoAnchor = CK.anchor;
    A.number(); A.save();
  }

  if (demo) {
    var want = ss(K.sector) || 'parc-trampoline';
    var S0 = A.S;
    if (S0.demoSector !== want || S0.demoDay !== A.today() || S0.demoAnchor !== CK.anchor) { try { seed(want); } catch (e) { try { console.warn('démo', e); } catch (_) {} } }
  }

  /* ---------- barre de démonstration ---------- */
  var DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  function clockTxt() {
    var d = new Date(), h = String(d.getHours()).padStart(2, '0'), m = String(d.getMinutes()).padStart(2, '0');
    return DAYS[d.getDay()] + ' ' + h + ':' + m;
  }
  function barHtml() {
    var t = A.tplGet(ss(K.sector) || (A.S && A.S.demoSector) || '') || {};
    return '<span class="dm-t"><b>Démonstration</b><em class="dm-sec">' + A.esc(t.label || '') + '</em><span class="dm-sub">· données fictives</span></span>' +
      '<button type="button" class="dm-clk" data-act="dm_clock" aria-label="Horloge de simulation : changer l’heure">' + A.ic('clock') + '<b id="dmclk">' + clockTxt() + '</b><i><span class="dm-l">horloge simulée</span><span class="dm-s">simulée</span></i></button>' +
      '<span class="dm-sp"></span>' +
      '<button type="button" class="dm-lnk" data-act="dm_tour">Visite guidée</button>' +
      '<button type="button" class="dm-lnk" data-act="dm_sector">Changer de métier</button>' +
      '<button type="button" class="dm-cta" data-act="dm_create"><span class="dm-long">Créer mon établissement gratuitement</span><span class="dm-short">Créer gratuitement</span></button>' +
      '<button type="button" class="dm-more" data-act="dm_more" aria-label="Plus d’actions">' + A.ic('dots') + '</button>' +
      '<button type="button" class="dm-lnk dm-exit" data-act="gw_demo_exit">Quitter</button>';
  }
  function renderBar() {
    if (!demo) return;
    document.body.classList.add('is-demo');
    var d = document.getElementById('demobar');
    if (!d) { d = document.createElement('div'); d.id = 'demobar'; d.setAttribute('role', 'status'); document.body.insertBefore(d, document.body.firstChild); }
    d.innerHTML = barHtml();
  }
  A.hook('chrome', function () { renderBar(); offerTour(); });
  if (demo) {
    renderBar();
    setInterval(function () { var e = document.getElementById('dmclk'); if (e) e.textContent = clockTxt(); }, 15000);
  }

  /* ---------- horloge : fenêtre de réglage ---------- */
  function clockModal() {
    var run = CK.run, S0 = CK.defaultStart(), D = 86400000;
    var sc = [['Samedi 14 h 15 (par défaut)', S0], ['Dimanche 11 h 00', S0 + D - 3 * 3600000 - 15 * 60000],
      ['Mercredi 15 h 00', S0 - 3 * D + 45 * 60000], ['Vendredi 18 h 30', S0 - D + 4 * 3600000 + 15 * 60000]];
    A.showModal(A.mh('Horloge de simulation') +
      '<div class="dm-note">' + A.ic('shield') + '<span>Cette horloge n’existe que dans la démonstration. <b>Votre établissement réel garde toujours l’heure et les horaires réels</b> ; rien de ce que vous faites ici n’y est enregistré.</span></div>' +
      '<div class="dm-now"><b>' + clockTxt() + '</b><span>' + (run ? 'L’heure avance normalement' : 'Horloge en pause') + '</span></div>' +
      '<div class="dm-row"><button type="button" class="btn" data-act="dm_cp">' + (run ? 'Mettre en pause' : 'Reprendre') + '</button>' +
      '<button type="button" class="btn" data-act="dm_c15">+ 15 min</button><button type="button" class="btn" data-act="dm_c60">+ 1 h</button></div>' +
      '<div class="lab">Autre scénario <small class="muted">(recrée les données fictives pour cet instant)</small></div>' +
      '<div class="dm-row dm-sc">' + sc.map(function (x) { return '<button type="button" class="btn" data-act="dm_sc" data-ms="' + x[1] + '">' + x[0] + '</button>'; }).join('') + '</div>');
  }
  function moreModal() {
    A.showModal(A.mh('Démonstration') +
      '<div class="dm-menu"><button type="button" class="btn primary" data-act="dm_create">Créer mon établissement gratuitement</button>' +
      '<button type="button" class="btn" data-act="dm_tour">Visite guidée</button><button type="button" class="btn" data-act="dm_sector">Changer de métier</button>' +
      '<button type="button" class="btn" data-act="gw_demo_exit">Quitter la démonstration</button></div>');
  }

  /* ---------- visite guidée : cinq étapes ---------- */
  var STEPS = [
    { t: 'Vendez en deux pressions', x: 'Touchez une activité, puis « Prochain créneau disponible » : le ticket est prêt à encaisser. Vous pouvez toujours choisir un autre jour ou une autre heure.', go: ['caisse', 'cx_vente'], sel: '#grid .tile' },
    { t: 'Le planning du jour', x: 'Les départs de la journée avec leurs places restantes, les événements et l’équipe en poste. Touchez un créneau pour voir ses réservations.', go: ['resa', 'apercu'], sel: '#sub' },
    { t: 'Votre journée en un coup d’œil', x: 'Ventes du jour, clients présents, équipe et tâches à faire. Chaque bloc se déplace, se redimensionne et se masque avec « Personnaliser ».', go: ['accueil'], sel: '.dbd-grid, #main' },
    { t: 'Vos chiffres', x: 'Chiffre d’affaires, fréquentation, panier moyen et ventes par activité : tout est calculé sur vos ventes, jamais estimé.', go: ['gestion', 'rapports'], sel: '#sub' },
    { t: 'À vous de jouer', x: 'Gratuit, sans carte bancaire. Vous gardez cette démonstration autant que vous voulez, puis vous créez votre établissement en deux minutes.', go: null, sel: null, last: true }
  ];
  var tour = { i: -1, off: false };
  function hl(sel) {
    document.querySelectorAll('.dm-hl').forEach(function (e) { e.classList.remove('dm-hl'); });
    if (!sel) return;
    setTimeout(function () { var e = $(sel); if (e) { e.classList.add('dm-hl'); try { e.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) {} } }, 380);
  }
  function tourClose(mark) {
    var e = document.getElementById('dmtour'); if (e) e.remove(); hl(null); tour.i = -1;
    if (mark) ss(K.tour, mark);
  }
  function tourShow(i) {
    var s = STEPS[i]; if (!s) { tourClose('done'); return; }
    tour.i = i; ss(K.tour, String(i));
    if (s.go) { try { A.go(s.go[0], s.go[1]); } catch (e) {} }
    var el = document.getElementById('dmtour');
    if (!el) { el = document.createElement('div'); el.id = 'dmtour'; el.className = 'dm-tour'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Visite guidée'); document.body.appendChild(el); }
    el.innerHTML = '<div class="dm-bar" aria-hidden="true">' + STEPS.map(function (_, k) { return '<span class="' + (k <= i ? 'on' : '') + '"></span>'; }).join('') + '</div>' +
      '<p class="dm-st">Étape ' + (i + 1) + ' sur ' + STEPS.length + '</p><h3>' + A.esc(s.t) + '</h3><p>' + A.esc(s.x) + '</p>' +
      (s.last ? '<button type="button" class="btn primary dm-big" data-act="dm_create">Créer mon établissement gratuitement</button><button type="button" class="btn" data-act="dm_tour_quit">Continuer la démonstration</button>'
        : '<div class="dm-ta">' + (i > 0 ? '<button type="button" class="btn" data-act="dm_prev">Précédent</button>' : '<span></span>') + '<button type="button" class="btn primary" data-act="dm_next">Suivant</button></div>') +
      (s.last ? '' : '<button type="button" class="dm-quit" data-act="dm_tour_quit">Quitter la visite</button>');
    hl(s.sel);
  }
  function offerTour() {
    if (!demo || tour.i >= 0 || document.getElementById('dmtour')) return;
    var v = ss(K.tour);
    if (v === null) {
      var el = document.createElement('div'); el.id = 'dmtour'; el.className = 'dm-tour dm-offer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Visite guidée');
      el.innerHTML = '<h3>Visite guidée de 1 minute ?</h3><p>Cinq étapes pour découvrir Lago. Facultatif : vous pouvez la quitter à tout moment.</p>' +
        '<div class="dm-ta"><button type="button" class="btn" data-act="dm_tour_no">Non merci</button><button type="button" class="btn primary" data-act="dm_tour_go">Commencer</button></div>';
      document.body.appendChild(el);
    }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act^="dm_"]'); if (!b) return;
    var a = b.dataset.act;
    if (a === 'dm_pick') { startDemo(b.dataset.id); return; }
    if (a === 'dm_sector') { A.showModal(pickHtml(ss(K.sector) || '', false)); return; }
    if (a === 'dm_create') { createFromDemo(); return; }
    if (a === 'dm_clock') { clockModal(); return; }
    if (a === 'dm_more') { moreModal(); return; }
    if (a === 'dm_cp') { if (CK.run) CK.pause(); else CK.resume(); clockModal(); return; }
    if (a === 'dm_c15' || a === 'dm_c60') {
      var before = new Date(), ms = a === 'dm_c15' ? 15 * 60000 : 3600000; CK.shift(ms);
      var after = new Date();
      if (after.toDateString() !== before.toDateString()) { location.reload(); return; }
      A.closeModal(); try { A.route(); A.chrome(); } catch (x) {} return;
    }
    if (a === 'dm_sc') { CK.set(+b.dataset.ms); ss(K.tour, ss(K.tour)); location.reload(); return; }
    if (a === 'dm_tour') { A.closeModal(); var o = document.getElementById('dmtour'); if (o) o.remove(); tourShow(0); return; }
    if (a === 'dm_tour_go') { var o2 = document.getElementById('dmtour'); if (o2) o2.remove(); tourShow(0); return; }
    if (a === 'dm_tour_no') { tourClose('off'); return; }
    if (a === 'dm_tour_quit') { tourClose('off'); return; }
    if (a === 'dm_next') { tourShow(tour.i + 1); return; }
    if (a === 'dm_prev') { tourShow(Math.max(0, tour.i - 1)); return; }
  });
});
