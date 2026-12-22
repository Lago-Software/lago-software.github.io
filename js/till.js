/* Lago · module « look caisse » (v176) — l'écran de vente ressemble à une vraie caisse.
   Ajoute : une barre de caisse (établissement, vendeur, heure, connexion), un afficheur du total, deux touches de
   paiement directes (Espèces, Carte) et de petits sons (bip à l'ajout, « cling » à l'encaissement).
   Ne touche ni aux calculs, ni aux taxes, ni aux clôtures : les touches ouvrent la fenêtre d'encaissement habituelle.
   Tout se désactive avec « Look classique » (réglage gardé sur l'appareil : localStorage « lago-pos-… »). */
LAGO.register(function (A) {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = A.esc, ic = A.ic, B = document.body;
  var get = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  var put = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } };
  var ON = get('lago-pos-till', '1') === '1', SND = get('lago-pos-snd', '1') === '1', OPEN = false;   /* OPEN : menu « Options » ouvert (se referme au rechargement) */

  function onSell() { return A.view === 'caisse' && (!A.tab || !A.tab.caisse || A.tab.caisse === 'cx_vente') && !!$('.pos'); }

  /* ---------- sons : un petit bip, jamais plus fort qu'un clic ---------- */
  var ctx = null;
  function audio() {
    try {
      if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }
  function tone(f, t0, d, v, type) {
    var c = audio(); if (!c) return;
    try {
      var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0;
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + 0.02);
    } catch (e) { }
  }
  function beep() { if (SND) tone(1480, 0, 0.07, 0.05, 'square'); }
  function cling() { if (SND) { tone(1318, 0, 0.18, 0.07); tone(1760, 0.09, 0.5, 0.07); } }
  /* lecteur de code-barres (js/scan.js) : bip court si le produit est ajouté, deux sons graves si le code est inconnu */
  document.addEventListener('lago:scan', function (e) { if (e.detail && e.detail.ok) beep(); else if (SND) { tone(196, 0, 0.16, 0.07, 'sawtooth'); tone(147, 0.17, 0.26, 0.07, 'sawtooth'); } });

  /* ---------- barre de caisse ---------- */
  function clock() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  var spk = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.500v-13L7.500 9.500z"/>';
  function snd() { return spk + (SND ? '<path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>') + '</svg>'; }
  function stHtml(on) { return on ? '' : 'Hors ligne · les ventes sont gardées'; }
  function bar() {
    var st = (A.S && A.S.settings && A.S.settings.name) || 'Caisse', me = A.ME && A.ME.name ? A.ME.name : '';
    var on = navigator.onLine !== false;
    return '<div class="till-bar" role="status">'
      + '<span class="tb-id"><i class="tb-dot' + (on ? '' : ' off') + '" id="tbDot"></i><b>' + esc(st) + '</b><span class="tb-sep">·</span><span>Caisse</span></span>'
      + (me ? '<span class="tb-op">' + esc(me) + '</span>' : '')
      + '<span class="tb-st off" id="tbSt"' + (on ? ' hidden' : '') + '>' + stHtml(on) + '</span>'
      + '<span class="tb-clock" id="tbClock">' + clock() + '</span>'
      + '<button type="button" class="tb-b tb-opt" data-tb="opts" aria-expanded="' + (OPEN ? 'true' : 'false') + '" aria-controls="tillMore" title="Plein écran, mode Rush, quantités, organiser, sons…">' + ic('dots') + '<span>Options</span><b class="tb-mul" hidden></b></button></div>';
  }
  function sndBtn() { return '<button type="button" class="tb-b tb-i" data-tb="snd" aria-pressed="' + (SND ? 'true' : 'false') + '" aria-label="Sons de caisse" title="' + (SND ? 'Couper les sons de caisse' : 'Activer les sons de caisse') + '">' + snd() + '<span class="tb-t">Sons</span></button>'; }
  function lookBtn() { return '<button type="button" class="tb-b" data-tb="look" title="Revenir à l’affichage habituel">Classique</button>'; }
  function classicChip() {
    return '<div class="till-bar till-off"><span class="tb-id"><b>Affichage classique</b></span>'
      + '<button type="button" class="tb-b" data-tb="look">Look caisse</button></div>';
  }
  function mount() {
    B.classList.toggle('till', ON);
    compactNav();
    if (!onSell() || $('.till-bar')) return;
    var sec = $('.pos>section');
    if (ON && sec) { sec.insertAdjacentHTML('afterbegin', bar()); relocate(); return; }
    var p = $('.pos-tools') || $('.pos-perso') || $('.pos');
    if (p) p.insertAdjacentHTML('beforebegin', ON ? bar() : classicChip());
  }
  function remount() { try { A.go(A.view, A.tab && A.tab[A.view]); } catch (e) { var b = $('.till-bar'); if (b) b.remove(); mount(); drawKeys(); } }
  function net() {
    var o = navigator.onLine !== false, s = $('#tbSt'), d = $('#tbDot');
    if (s) { s.hidden = o; s.textContent = stHtml(o); }
    if (d) d.classList.toggle('off', !o);
  }
  setInterval(function () {
    var c = $('#tbClock'); if (c) c.textContent = clock();
    net();
  }, 5000);

  /* ---------- touches de paiement directes : Espèces / Carte ---------- */
  function drawKeys() {
    var tot = $('#cart .tot'); if (!tot) return;
    var old = tot.querySelector('.till-keys'); if (old) old.remove();
    if (!ON) return;
    var pay = tot.querySelector('.btn-pay'); if (!pay) return;
    var d = pay.disabled ? ' disabled' : '';
    pay.insertAdjacentHTML('beforebegin', '<div class="till-keys" role="group" aria-label="Encaisser avec">'
      + '<button type="button" class="tk" data-tk="cash"' + d + '>' + ic('cash') + '<span>Espèces</span></button>'
      + '<button type="button" class="tk" data-tk="card"' + d + '>' + ic('card') + '<span>Carte</span></button></div>');
  }
  A.hook('cart', function () { try { drawKeys(); } catch (e) { } });

  document.addEventListener('click', function (e) {
    var k = e.target.closest('[data-tk]');
    if (k) {
      var p = $('#cart [data-act="pay"]'); if (k.disabled || !p || p.disabled) return;
      p.click();                                         /* la fenêtre d'encaissement habituelle… */
      var m = $('#modal .methods [data-m="' + k.dataset.tk + '"]');
      if (m) m.click();                                  /* …avec le moyen déjà choisi (pavé des espèces, ou carte réglée) */
      return;
    }
    var t = e.target.closest('[data-tb]');
    if (t) {
      if (t.dataset.tb === 'opts') { var mo = $('#tillMore'); if (mo) { OPEN = mo.classList.toggle('open'); document.querySelectorAll('.tb-opt').forEach(function (x) { x.setAttribute('aria-expanded', OPEN ? 'true' : 'false'); }); } fitSoon(); }
      else if (t.dataset.tb === 'snd') { SND = !SND; put('lago-pos-snd', SND ? '1' : '0'); if (SND) tone(1480, 0, 0.07, 0.05, 'square'); remount(); }
      else if (t.dataset.tb === 'look') { ON = !ON; put('lago-pos-till', ON ? '1' : '0'); remount(); }
      return;
    }
    if (e.target.closest('.pos .tile')) beep();
  });

  /* « cling » quand une vente est enregistrée (la fenêtre de confirmation apparaît) */
  var md = $('#modal');
  if (md) new MutationObserver(function () { if (md.querySelector('.success') && !md.dataset.tillRang) { md.dataset.tillRang = '1'; cling(); } else if (!md.querySelector('.success')) delete md.dataset.tillRang; }).observe(md, { childList: true, subtree: true });

  /* les outils (plein écran, Rush, quantités, organiser…) et les tickets en attente se rangent dans le menu « Options » (écrans ≥ 901 px ; en dessous, ils restent affichés) */
  function more(sec) {
    var m = sec.querySelector(':scope>.till-more');
    if (!m) {
      m = document.createElement('div'); m.className = 'till-more' + (OPEN ? ' open' : ''); m.id = 'tillMore';
      m.innerHTML = '<div class="till-set">' + sndBtn() + lookBtn() + '<button type="button" class="tb-b tb-close" data-tb="opts" aria-label="Fermer les options">' + ic('x') + '<span class="tb-t">Fermer</span></button></div>';
      var bar = sec.querySelector(':scope>.till-bar'); sec.insertBefore(m, bar ? bar.nextElementSibling : sec.firstElementChild);
    }
    return m;
  }
  function relocate() {
    if (!ON || !onSell()) return;
    var sec = $('.pos>section'); if (!sec) return;
    var m = more(sec);
    ['.pos-tools', '.pos-perso'].forEach(function (q) { var n = $('#main>' + q); if (n) m.appendChild(n); });
    syncOpt();
  }
  /* un multiplicateur de quantité actif (×3…) ou le mode Rush reste visible sur le bouton Options, même menu fermé */
  function syncOpt() {
    var b = $('.tb-opt .tb-mul'); if (!b) return;
    var q = $('#tillMore .qk.on'), v = q ? q.textContent.trim() : (B.classList.contains('pos-rush') ? 'Rush' : '');
    b.hidden = !v; b.textContent = v;
  }
  A.hook('cart', function () { try { syncOpt(); } catch (e) { } });
  document.addEventListener('click', function () { setTimeout(syncOpt, 0); });
  /* un scanner (ou le clavier) : « Entrée » ajoute le produit quand la recherche n'en laisse qu'un */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !ON || e.target.id !== 'q') return;
    var md = document.querySelector('#modal'); if (md && md.children.length) return;   /* une fenêtre est ouverte (paiement…) : on n'ajoute rien derrière */
    var t = document.querySelectorAll('#grid .tile[data-act="add"]');
    if (t.length !== 1) return;
    e.preventDefault(); t[0].click();
    e.target.value = ''; e.target.dispatchEvent(new Event('input', { bubbles: true })); e.target.focus();
  });
  /* tablette : le menu de gauche passe en mode compact le temps de la vente (il se rouvre tout seul en changeant d'écran) */
  function compactNav() {
    if (ON && onSell() && window.innerWidth > 900 && window.innerWidth <= 1366) B.classList.add('navmini');
  }
  /* le ticket garde toujours son total et ses touches à l'écran : sa hauteur suit la place restante, ses lignes défilent */
  var raf = 0;
  function fit() {
    raf = 0;
    var c = $('.pos>.cart'), p = $('.pos'); if (!c || !p) return;
    if (!ON || window.innerWidth < 700) { p.style.removeProperty('--till-top'); return; }
    p.style.setProperty('--till-top', Math.max(12, Math.round(p.getBoundingClientRect().top)) + 'px');
  }
  function fitSoon() { if (!raf) raf = requestAnimationFrame(fit); }
  document.addEventListener('scroll', fitSoon, true);
  window.addEventListener('resize', fitSoon);
  A.hook('cart', function () { fitSoon(); });

  /* l'écran de vente est redessiné de zéro à chaque changement : on remet la barre */
  var main = $('#main');
  if (main) {
    var tm = null, mo = new MutationObserver(function () { try { relocate(); } catch (x) { } fitSoon(); clearTimeout(tm); tm = setTimeout(function () { try { mount(); relocate(); fitSoon(); } catch (x) { } }, 30); });
    mo.observe(main, { childList: true });
  }
  window.addEventListener('hashchange', function () { setTimeout(mount, 80); });
  window.addEventListener('online', net);
  window.addEventListener('offline', net);
  mount(); relocate(); fitSoon();
});
