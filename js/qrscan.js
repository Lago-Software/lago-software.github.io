/* Lago · lecteur de QR code par la caméra pour les navigateurs qui n'ont pas « BarcodeDetector » (iPhone et iPad : Safari).
   Sert à scanner la carte de fidélité d'un client (Apple Wallet / Google Wallet), un billet, un carnet ou un QR d'entrée.
   Lit les QR codes de version 1 à 10 (jusqu'à 174 caractères), niveaux de correction L, M, Q et H, tournés, de biais, noirs sur blanc ou l'inverse.
   Rien n'est envoyé nulle part : l'image est analysée dans l'appareil, puis oubliée.
   Normes : ISO/IEC 18004 (structure, masques, informations de format, correction d'erreurs Reed-Solomon sur GF(256), polynôme 0x11D).
   Si ce lecteur ne trouve pas le code, la saisie du code à la main et la douchette restent disponibles. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.LagoQR = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- corps de Galois GF(256) ---------- */
  var EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  (function () { var x = 1; for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
  function mul(a, b) { return a && b ? EXP[LOG[a] + LOG[b]] : 0; }
  function inv(a) { return EXP[255 - LOG[a]]; }

  /* correction d'erreurs : cw = mots de données puis de correction ; renvoie le tableau corrigé ou null */
  function rsDecode(cw, nsym) {
    var n = cw.length, S = [], bad = false, i, j;
    for (i = 0; i < nsym; i++) { var s = 0; for (j = 0; j < n; j++) s = mul(s, EXP[i]) ^ cw[j]; S.push(s); if (s) bad = true; }
    if (!bad) return cw;
    var C = [1], B = [1], L = 0, m = 1, b = 1;
    for (i = 0; i < nsym; i++) {
      var d = S[i]; for (j = 1; j <= L; j++) d ^= mul(C[j] || 0, S[i - j]);
      if (d === 0) { m++; continue; }
      var T = C.slice(), coef = mul(d, inv(b));
      while (C.length < B.length + m) C.push(0);
      for (j = 0; j < B.length; j++) C[j + m] ^= mul(coef, B[j]);
      if (2 * L <= i) { L = i + 1 - L; B = T; b = d; m = 1; } else m++;
    }
    if (L * 2 > nsym) return null;
    var pos = [];
    for (var p = 0; p < n; p++) {
      var v = 0; for (j = 0; j < C.length; j++) if (C[j]) v ^= EXP[(LOG[C[j]] + ((255 - p % 255) % 255) * j) % 255];
      if (v === 0) pos.push(p);
    }
    if (pos.length !== L) return null;
    var om = []; for (i = 0; i < nsym; i++) { var o = 0; for (j = 0; j <= i; j++) if (C[j]) o ^= mul(C[j], S[i - j]); om.push(o); }
    var out = cw.slice();
    for (var k = 0; k < pos.length; k++) {
      var X = EXP[pos[k] % 255], Xi = inv(X), num = 0, den = 0;
      for (j = 0; j < om.length; j++) if (om[j]) num ^= mul(om[j], EXP[(LOG[Xi] * j) % 255]);
      for (j = 1; j < C.length; j += 2) if (C[j]) den ^= mul(C[j], EXP[(LOG[Xi] * (j - 1)) % 255]);
      if (!den) return null;
      out[n - 1 - pos[k]] ^= mul(X, mul(num, inv(den)));
    }
    for (i = 0; i < nsym; i++) { var t = 0; for (j = 0; j < n; j++) t = mul(t, EXP[i]) ^ out[j]; if (t) return null; }
    return out;
  }

  /* ---------- tables de la norme (versions 1 à 10) : [mots de correction par bloc, [[nombre de blocs, mots de données]…]] pour L, M, Q, H ---------- */
  var EC = {
    1: [[7, [[1, 19]]], [10, [[1, 16]]], [13, [[1, 13]]], [17, [[1, 9]]]],
    2: [[10, [[1, 34]]], [16, [[1, 28]]], [22, [[1, 22]]], [28, [[1, 16]]]],
    3: [[15, [[1, 55]]], [26, [[1, 44]]], [18, [[2, 17]]], [22, [[2, 13]]]],
    4: [[20, [[1, 80]]], [18, [[2, 32]]], [26, [[2, 24]]], [16, [[4, 9]]]],
    5: [[26, [[1, 108]]], [24, [[2, 43]]], [18, [[2, 15], [2, 16]]], [22, [[2, 11], [2, 12]]]],
    6: [[18, [[2, 68]]], [16, [[4, 27]]], [24, [[4, 19]]], [28, [[4, 15]]]],
    7: [[20, [[2, 78]]], [18, [[4, 31]]], [18, [[2, 14], [4, 15]]], [26, [[4, 13], [1, 14]]]],
    8: [[24, [[2, 97]]], [22, [[2, 38], [2, 39]]], [22, [[4, 18], [2, 19]]], [26, [[4, 14], [2, 15]]]],
    9: [[30, [[2, 116]]], [22, [[3, 36], [2, 37]]], [20, [[4, 16], [4, 17]]], [24, [[4, 12], [4, 13]]]],
    10: [[18, [[2, 68], [2, 69]]], [26, [[4, 43], [1, 44]]], [24, [[6, 19], [2, 20]]], [28, [[6, 15], [2, 16]]]]
  };
  var ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };
  var ECBITS = [1, 0, 3, 2]; /* L, M, Q, H dans les 2 bits de l'information de format */

  /* 32 informations de format valides (5 bits de données + 10 bits BCH, masque 0x5412) */
  var FMT = [];
  (function () {
    for (var d = 0; d < 32; d++) { var r = d << 10; for (var i = 14; i >= 10; i--) if ((r >> i) & 1) r ^= 0x537 << (i - 10); FMT.push((((d << 10) | r) ^ 0x5412)); }
  })();
  function popcount(x) { var c = 0; while (x) { c += x & 1; x >>>= 1; } return c; }
  function readFormat(bits) {
    var best = -1, bd = 99;
    for (var d = 0; d < 32; d++) { var h = popcount(bits ^ FMT[d]); if (h < bd) { bd = h; best = d; } }
    if (bd > 3) return null;
    var e = best >> 3, ec = ECBITS.indexOf(e);
    return { ec: ec, mask: best & 7 };
  }

  /* masque des modules de structure (repères, alignement, synchronisation, formats, version) */
  function functionMask(ver) {
    var size = 17 + ver * 4, f = [], x, y, i, j;
    for (y = 0; y < size; y++) f.push(new Uint8Array(size));
    function rect(x0, y0, x1, y1) { for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) if (yy >= 0 && yy < size && xx >= 0 && xx < size) f[yy][xx] = 1; }
    rect(0, 0, 8, 8); rect(size - 8, 0, size - 1, 8); rect(0, size - 8, 8, size - 1);
    for (i = 0; i < size; i++) { f[6][i] = 1; f[i][6] = 1; }
    var a = ALIGN[ver], last = a.length - 1;
    for (i = 0; i < a.length; i++) for (j = 0; j < a.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) continue;
      rect(a[i] - 2, a[j] - 2, a[i] + 2, a[j] + 2);
    }
    if (ver >= 7) { rect(size - 11, 0, size - 9, 5); rect(0, size - 11, 5, size - 9); }
    return f;
  }
  function maskBit(m, x, y) {
    switch (m) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return (x * y) % 2 + (x * y) % 3 === 0;
      case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
      default: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
    }
  }

  /* matrice de modules (tableau de lignes, 1 = noir) → texte, ou null */
  function decodeMatrix(M, ver) {
    var size = 17 + ver * 4;
    function g(x, y) { return M[y][x] ? 1 : 0; }
    var i, f1 = 0, f2 = 0;
    for (i = 0; i <= 5; i++) f1 |= g(8, i) << i;
    f1 |= g(8, 7) << 6; f1 |= g(8, 8) << 7; f1 |= g(7, 8) << 8;
    for (i = 9; i < 15; i++) f1 |= g(14 - i, 8) << i;
    for (i = 0; i < 8; i++) f2 |= g(size - 1 - i, 8) << i;
    for (i = 8; i < 15; i++) f2 |= g(8, size - 15 + i) << i;
    var fm = readFormat(f1) || readFormat(f2);
    if (!fm) return null;
    var fn = functionMask(ver), bits = [], right, vert, j, x, y;
    for (right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (vert = 0; vert < size; vert++) for (j = 0; j < 2; j++) {
        x = right - j; y = (((right + 1) & 2) === 0) ? size - 1 - vert : vert;
        if (!fn[y][x]) bits.push(g(x, y) ^ (maskBit(fm.mask, x, y) ? 1 : 0));
      }
    }
    var cws = [];
    for (i = 0; i + 7 < bits.length; i += 8) { var v = 0; for (j = 0; j < 8; j++) v = (v << 1) | bits[i + j]; cws.push(v); }
    var tab = EC[ver][fm.ec], per = tab[0], groups = tab[1], lens = [];
    groups.forEach(function (gr) { for (var k = 0; k < gr[0]; k++) lens.push(gr[1]); });
    var total = 0; lens.forEach(function (l) { total += l + per; });
    if (cws.length < total) return null;
    var blocks = lens.map(function () { return { d: [], e: [] }; }), p = 0, maxd = Math.max.apply(null, lens), b;
    for (i = 0; i < maxd; i++) for (b = 0; b < lens.length; b++) if (i < lens[b]) blocks[b].d.push(cws[p++]);
    for (i = 0; i < per; i++) for (b = 0; b < lens.length; b++) blocks[b].e.push(cws[p++]);
    var data = [];
    for (b = 0; b < blocks.length; b++) {
      var r = rsDecode(blocks[b].d.concat(blocks[b].e), per);
      if (!r) return null;
      for (i = 0; i < lens[b]; i++) data.push(r[i]);
    }
    return parseData(data, ver);
  }

  /* flux de bits → texte (numérique, alphanumérique, octets en UTF-8 ou Latin-1, ECI ignoré) */
  var ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
  function parseData(data, ver) {
    var pos = 0, nb = data.length * 8, out = '', bytes = [];
    function rd(n) { var v = 0; for (var i = 0; i < n; i++) { var by = data[pos >> 3]; v = (v << 1) | ((by >> (7 - (pos & 7))) & 1); pos++; } return v; }
    function flush() { if (bytes.length) { out += utf8(bytes); bytes = []; } }
    while (pos + 4 <= nb) {
      var mode = rd(4);
      if (mode === 0) break;
      if (mode === 7) { var e = rd(8); if (e & 0x80) rd(e & 0x40 ? 16 : 8); continue; }
      var cb = mode === 1 ? (ver < 10 ? 10 : 12) : mode === 2 ? (ver < 10 ? 9 : 11) : mode === 4 ? (ver < 10 ? 8 : 16) : 0;
      if (!cb) return null;
      var n = rd(cb), i;
      if (mode === 1) {
        flush();
        for (i = 0; i < n;) { var k = Math.min(3, n - i), w = rd(k === 3 ? 10 : k === 2 ? 7 : 4); out += String(w).padStart(k, '0'); i += k; }
      } else if (mode === 2) {
        flush();
        for (i = 0; i < n;) { if (n - i >= 2) { var w2 = rd(11); out += ALNUM[Math.floor(w2 / 45)] + ALNUM[w2 % 45]; i += 2; } else { out += ALNUM[rd(6)]; i++; } }
      } else {
        for (i = 0; i < n; i++) { if (pos + 8 > nb) return null; bytes.push(rd(8)); }
        flush();
      }
    }
    flush();
    return out;
  }
  function utf8(b) {
    try { return decodeURIComponent(escape(String.fromCharCode.apply(null, b))); }
    catch (e) { return String.fromCharCode.apply(null, b); }
  }

  /* ---------- image : noir et blanc ---------- */
  /* seuil local (moyenne d'une fenêtre) : tient bon avec un éclairage inégal ou un reflet sur l'écran du client */
  function binarize(gray, w, h, invert) {
    var win = Math.max(15, (Math.round(Math.min(w, h) / 8) | 1)), r = win >> 1, I = new Float64Array((w + 1) * (h + 1)), x, y;
    for (y = 0; y < h; y++) { var row = 0; for (x = 0; x < w; x++) { row += gray[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
    var out = new Uint8Array(w * h);
    for (y = 0; y < h; y++) {
      var y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for (x = 0; x < w; x++) {
        var x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
        var s = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
        var mean = s / ((x1 - x0) * (y1 - y0)), v = gray[y * w + x];
        var dark = v < mean * 0.92 - 4;
        out[y * w + x] = (invert ? !dark && v > mean * 1.08 + 4 : dark) ? 1 : 0;
      }
    }
    return out;
  }

  /* ---------- les trois grands carrés (rapport 1:1:3:1:1) ---------- */
  function checkRatio(c) {
    var t = c[0] + c[1] + c[2] + c[3] + c[4];
    if (t < 7) return 0;
    var m = t / 7, v = m * 0.55;
    if (Math.abs(c[0] - m) < v && Math.abs(c[1] - m) < v && Math.abs(c[2] - 3 * m) < 3 * v && Math.abs(c[3] - m) < v && Math.abs(c[4] - m) < v) return m;
    return 0;
  }
  /* compte les 5 plages autour de (x,y) dans la direction (dx,dy) ; renvoie la taille du module ou 0 */
  function crossCheck(bin, w, h, x, y, dx, dy, maxTotal) {
    var c = [0, 0, 0, 0, 0], cx = x, cy = y;
    function at(px, py) { return px >= 0 && py >= 0 && px < w && py < h ? bin[py * w + px] : 0; }
    while (at(cx, cy) === 1) { c[2]++; cx -= dx; cy -= dy; if (c[2] > maxTotal) return 0; }
    while (at(cx, cy) === 0 && cx >= 0 && cy >= 0 && cx < w && cy < h) { c[1]++; cx -= dx; cy -= dy; if (c[1] > maxTotal) return 0; }
    while (at(cx, cy) === 1) { c[0]++; cx -= dx; cy -= dy; if (c[0] > maxTotal) return 0; }
    cx = x + dx; cy = y + dy;
    while (at(cx, cy) === 1) { c[2]++; cx += dx; cy += dy; if (c[2] > maxTotal) return 0; }
    while (at(cx, cy) === 0 && cx >= 0 && cy >= 0 && cx < w && cy < h) { c[3]++; cx += dx; cy += dy; if (c[3] > maxTotal) return 0; }
    while (at(cx, cy) === 1) { c[4]++; cx += dx; cy += dy; if (c[4] > maxTotal) return 0; }
    return checkRatio(c);
  }
  function findFinders(bin, w, h) {
    var cands = [], y, x, step = h > 400 ? 2 : 1;
    for (y = 0; y < h; y += step) {
      var runs = [], st = 0, cur = bin[y * w];
      for (x = 1; x <= w; x++) {
        var v = x < w ? bin[y * w + x] : 2;
        if (v !== cur) { runs.push([cur, st, x - st]); cur = v; st = x; }
      }
      for (var i = 0; i + 4 < runs.length; i++) {
        if (runs[i][0] !== 1) continue;
        var c = [runs[i][2], runs[i + 1][2], runs[i + 2][2], runs[i + 3][2], runs[i + 4][2]], m = checkRatio(c);
        if (!m) continue;
        var cxp = Math.round(runs[i + 2][1] + runs[i + 2][2] / 2 - 0.5), mx = Math.round(m * 9);
        var mv = crossCheck(bin, w, h, cxp, y, 0, 1, mx * 2); if (!mv) continue;
        var mh = crossCheck(bin, w, h, cxp, y, 1, 0, mx * 2); if (!mh) continue;
        /* centre vertical réel : milieu de la plage centrale en colonne */
        var up = y, dn = y;
        while (up > 0 && bin[(up - 1) * w + cxp] === 1) up--;
        while (dn < h - 1 && bin[(dn + 1) * w + cxp] === 1) dn++;
        var cyp = (up + dn) / 2, cxm = cxp;
        var l = cxp, r = cxp;
        while (l > 0 && bin[Math.round(cyp) * w + l - 1] === 1) l--;
        while (r < w - 1 && bin[Math.round(cyp) * w + r + 1] === 1) r++;
        cxm = (l + r) / 2;
        var mod = (m + mv + mh) / 3, found = false;
        for (var k = 0; k < cands.length; k++) {
          var q = cands[k];
          if (Math.abs(q.x - cxm) < mod * 2.5 && Math.abs(q.y - cyp) < mod * 2.5 && q.m / mod < 1.6 && mod / q.m < 1.6) {
            q.x = (q.x * q.n + cxm) / (q.n + 1); q.y = (q.y * q.n + cyp) / (q.n + 1); q.m = (q.m * q.n + mod) / (q.n + 1); q.n++; found = true; break;
          }
        }
        if (!found) cands.push({ x: cxm, y: cyp, m: mod, n: 1 });
      }
    }
    return cands.filter(function (q) { return q.n >= 2; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 9);
  }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  /* meilleurs triplets de repères, du plus plausible au moins plausible */
  function triples(c) {
    var out = [], i, j, k;
    for (i = 0; i < c.length; i++) for (j = i + 1; j < c.length; j++) for (k = j + 1; k < c.length; k++) {
      var t = [c[i], c[j], c[k]], ms = t.map(function (q) { return q.m; }), mx = Math.max.apply(null, ms), mn = Math.min.apply(null, ms);
      if (mx / mn > 1.7) continue;
      var d = [dist(t[0], t[1]), dist(t[0], t[2]), dist(t[1], t[2])], idx = [[0, 1, 2], [0, 2, 1], [1, 2, 0]];
      /* le coin = le point opposé au plus grand côté */
      var order = [0, 1, 2].sort(function (a, b) { return d[b] - d[a]; }), hyp = d[order[0]], s1 = d[order[1]], s2 = d[order[2]];
      if (Math.abs(s1 - s2) / Math.max(s1, s2) > 0.25) continue;
      var err = Math.abs(s1 * s1 + s2 * s2 - hyp * hyp) / (hyp * hyp);
      if (err > 0.25) continue;
      var tl = idx[order[0]][2], others = [0, 1, 2].filter(function (q) { return q !== tl; }), A = t[tl], P = t[others[0]], Q = t[others[1]];
      var cr = (P.x - A.x) * (Q.y - A.y) - (P.y - A.y) * (Q.x - A.x);
      out.push({ tl: A, tr: cr > 0 ? P : Q, bl: cr > 0 ? Q : P, err: err + Math.abs(s1 - s2) / Math.max(s1, s2) + (mx / mn - 1) * 0.3 - (t[0].n + t[1].n + t[2].n) * 0.002 });
    }
    return out.sort(function (a, b) { return a.err - b.err; }).slice(0, 4);
  }

  /* ---------- transformation module → pixel (homographie à 4 points) ---------- */
  function homography(src, dst) {
    var A = [], i;
    for (i = 0; i < 4; i++) {
      var x = src[i][0], y = src[i][1], u = dst[i][0], v = dst[i][1];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
    }
    for (var c = 0; c < 8; c++) {
      var p = c; for (i = c + 1; i < 8; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i;
      if (Math.abs(A[p][c]) < 1e-12) return null;
      var t = A[c]; A[c] = A[p]; A[p] = t;
      for (i = 0; i < 8; i++) if (i !== c) { var f = A[i][c] / A[c][c]; for (var j = c; j < 9; j++) A[i][j] -= f * A[c][j]; }
    }
    var h = []; for (i = 0; i < 8; i++) h.push(A[i][8] / A[i][i]);
    return function (x, y) { var d = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / d, (h[3] * x + h[4] * y + h[5]) / d]; };
  }

  /* lit une matrice de modules à partir des trois repères et d'une taille supposée */
  function sample(bin, w, h, tri, dim, fine) {
    var tl = tri.tl, tr = tri.tr, bl = tri.bl, span = dim - 7;
    function aff(u, v) { return [tl.x + (tr.x - tl.x) * (u - 3.5) / span + (bl.x - tl.x) * (v - 3.5) / span, tl.y + (tr.y - tl.y) * (u - 3.5) / span + (bl.y - tl.y) * (v - 3.5) / span]; }
    function px(p) { var x = Math.round(p[0]), y = Math.round(p[1]); return x >= 0 && y >= 0 && x < w && y < h ? bin[y * w + x] : 0; }
    var T = aff;
    if (dim >= 25 && fine) {
      /* motif d'alignement (en bas à droite) : sert de 4e point pour corriger la perspective */
      var ac = dim - 6.5, pred = aff(ac, ac), mpx = Math.hypot(tr.x - tl.x, tr.y - tl.y) / span, best = -1, bp = pred, dx, dy;
      for (dy = -2.5; dy <= 2.5; dy += 0.5) for (dx = -2.5; dx <= 2.5; dx += 0.5) {
        var cx = pred[0] + dx * mpx, cy = pred[1] + dy * mpx, sc = 0;
        for (var a = -2; a <= 2; a++) for (var b = -2; b <= 2; b++) {
          var q = aff(ac + a, ac + b), want = Math.max(Math.abs(a), Math.abs(b)) === 1 ? 0 : 1;
          if (px([q[0] + (cx - pred[0]), q[1] + (cy - pred[1])]) === want) sc++;
        }
        if (sc > best) { best = sc; bp = [cx, cy]; }
      }
      if (best >= 22) {
        var Hm = homography([[3.5, 3.5], [dim - 3.5, 3.5], [3.5, dim - 3.5], [ac, ac]], [[tl.x, tl.y], [tr.x, tr.y], [bl.x, bl.y], bp]);
        if (Hm) T = Hm;
      }
    }
    var M = [], i, j, off = [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]];
    for (j = 0; j < dim; j++) {
      var row = new Uint8Array(dim);
      for (i = 0; i < dim; i++) { var s = 0; for (var o = 0; o < off.length; o++) s += px(T(i + 0.5 + off[o][0], j + 0.5 + off[o][1])); row[i] = s >= 3 ? 1 : 0; }
      M.push(row);
    }
    return M;
  }
  function transpose(M) { var n = M.length, T = []; for (var y = 0; y < n; y++) { var r = new Uint8Array(n); for (var x = 0; x < n; x++) r[x] = M[x][y]; T.push(r); } return T; }

  function tryBin(bin, w, h) {
    var cands = findFinders(bin, w, h);
    if (cands.length < 3) return null;
    var tris = triples(cands);
    for (var t = 0; t < tris.length; t++) {
      var tri = tris[t], ang = Math.atan2(tri.tr.y - tri.tl.y, tri.tr.x - tri.tl.x), ca = Math.abs(Math.cos(ang)), sa = Math.abs(Math.sin(ang));
      var mpx = (tri.tl.m + tri.tr.m + tri.bl.m) / 3 * Math.max(ca, sa); /* le rapport est mesuré en ligne : on le ramène dans l'axe du code */
      var est = (dist(tri.tl, tri.tr) + dist(tri.tl, tri.bl)) / 2 / mpx + 7, d0 = Math.round((est - 17) / 4) * 4 + 17;
      var dims = [d0, d0 - 4, d0 + 4];
      for (var di = 0; di < dims.length; di++) {
        var dim = dims[di]; if (dim < 21 || dim > 57) continue;
        var ver = (dim - 17) / 4;
        for (var fine = 0; fine < 2; fine++) {
          if (fine && dim < 25) continue;
          var M = sample(bin, w, h, tri, dim, fine === 1), r = decodeMatrix(M, ver);
          if (r === null) r = decodeMatrix(transpose(M), ver);
          if (r !== null && r !== '') return r;
        }
      }
    }
    return null;
  }

  /* image en niveaux de gris (Uint8Array w×h) → texte du QR code, ou null */
  function decodeGray(gray, w, h) {
    var r = tryBin(binarize(gray, w, h, false), w, h);
    if (r !== null) return r;
    return tryBin(binarize(gray, w, h, true), w, h);
  }
  function grayFromRGBA(d, w, h) {
    var g = new Uint8Array(w * h);
    for (var i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
    return g;
  }

  /* ---------- caméra : même interface que BarcodeDetector ---------- */
  function detector() {
    var cv = null, cx = null;
    return {
      detect: function (video) {
        return new Promise(function (resolve) {
          try {
            var vw = video.videoWidth, vh = video.videoHeight;
            if (!vw || !vh) { resolve([]); return; }
            var sc = Math.min(1, 640 / Math.max(vw, vh)), w = Math.round(vw * sc), h = Math.round(vh * sc);
            if (!cv) { cv = document.createElement('canvas'); }
            if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cx = cv.getContext('2d', { willReadFrequently: true }); }
            cx.drawImage(video, 0, 0, w, h);
            var id = cx.getImageData(0, 0, w, h), t = decodeGray(grayFromRGBA(id.data, w, h), w, h);
            resolve(t ? [{ rawValue: t, format: 'qr_code' }] : []);
          } catch (e) { resolve([]); }
        });
      }
    };
  }
  /* vrai si la caméra peut lire des QR codes ici : lecteur du navigateur, ou ce lecteur de secours */
  function camOK() {
    return !!(typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && (typeof window !== 'undefined' && (window.BarcodeDetector || typeof document !== 'undefined')));
  }
  function make() { return (typeof window !== 'undefined' && window.BarcodeDetector) ? new window.BarcodeDetector({ formats: ['qr_code'] }) : detector(); }

  return { decodeGray: decodeGray, decodeMatrix: decodeMatrix, rsDecode: rsDecode, grayFromRGBA: grayFromRGBA, detector: detector, camOK: camOK, make: make, _EC: EC, _functionMask: functionMask };
});
