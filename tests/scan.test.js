/* Tests unitaires du module code-barres (js/scan.js) — node tests/scan.test.js */
const S = require('../js/scan.js');
let ok = 0, ko = 0;
function T(n, c) { if (c) ok++; else { ko++; console.log('ÉCHEC : ' + n); } }

/* nettoyage */
T('clean : espaces et retours retirés', S.clean(' 3 760\n020\t507 ') === '3760020507');
T('clean : null → vide', S.clean(null) === '' && S.clean(undefined) === '');
T('canon : zéros de tête ignorés pour les codes numériques', S.canon('0123456789012') === S.canon('123456789012'));
T('canon : lettres comparées sans casse', S.canon('ab-12') === S.canon('AB-12'));
T('canon : un code fait de zéros reste « 0 »', S.canon('000') === '0');
T('canon : vide', S.canon('  ') === '');

/* recherche */
const P = [
  { id: 'a', name: 'Eau', bc: '3760020507350', active: true },
  { id: 'b', name: 'Soda', bc: '5449000000996', active: false },
  { id: 'c', name: 'Sans code', active: true },
  { id: 'd', name: 'Chips', bc: 'CHIPS-01', active: true },
  { id: 'e', name: 'Soda (copie visible)', bc: '5449000000996', active: true }
];
T('find : code exact', S.find(P, '3760020507350').id === 'a');
T('find : espaces tolérés', S.find(P, ' 3760020507350\n').id === 'a');
T('find : zéro de tête (UPC-A lu en EAN-13)', S.find(P, '03760020507350').id === 'a');
T('find : inconnu → null', S.find(P, '1234567890123') === null);
T('find : vide → null', S.find(P, '') === null && S.find(P, '   ') === null);
T('find : produit visible avant le masqué à code identique', S.find(P, '5449000000996').id === 'e');
T('find : seul un produit masqué porte le code → il est renvoyé (la caisse dira « masqué »)', S.find(P.slice(0, 2), '5449000000996').id === 'b');
T('find : code alphanumérique sans casse', S.find(P, 'chips-01').id === 'd');
T('find : produits sans code jamais trouvés', S.find([{ id: 'x', name: 'x', active: true }], '0') === null);
T('find : liste vide / null', S.find([], '1') === null && S.find(null, '1') === null);

/* doublons */
T('clash : autre produit avec le même code', S.clash(P, '3760020507350', 'zz').id === 'a');
T('clash : le produit lui-même est exclu', S.clash(P, '3760020507350', 'a') === null);
T('clash : zéros de tête = même code', S.clash(P, '03760020507350', 'zz').id === 'a');
T('clash : code libre', S.clash(P, '999', 'zz') === null);
T('clash : code vide jamais en doublon', S.clash(P, '', 'zz') === null);

/* lecteur : rafale rapide + Entrée = scan */
function burst(r, code, t0, gap, enter) {
  let t = t0, out = null;
  for (const ch of code) { r.feed(ch, t); t += gap; }
  out = r.feed('Enter', enter == null ? t : enter);
  return out;
}
let r = S.createReader();
let o = burst(r, '3760020507350', 1000, 15);
T('lecteur : rafale de 13 touches à 15 ms puis Entrée = scan', o && o.kind === 'scan' && o.code === '3760020507350');
o = burst(r, '3760020507350', 5000, 200);
T('lecteur : frappe humaine (200 ms entre touches) ≠ scan', o === null);
o = burst(r, '12', 9000, 10);
T('lecteur : moins de 4 caractères ≠ scan', o === null);
o = burst(r, '3760020507350', 12000, 15, 12000 + 13 * 15 + 500);
T('lecteur : Entrée trop tardive (500 ms après la dernière touche) ≠ scan', o === null);
r = S.createReader();
r.feed('1', 100); r.feed('2', 110); r.feed('3', 120); r.feed('4', 130); r.feed('5', 140);
r.feed('Shift', 145);
o = r.feed('Enter', 150);
T('lecteur : une touche spéciale (Maj) dans la rafale ne casse pas la série', o && o.code === '12345');
r = S.createReader();
burst(r, '11111', 0, 10);
o = burst(r, '22222', 50, 10);
T('lecteur : deux scans à la suite sont indépendants', o && o.code === '22222');
r = S.createReader();
r.feed('9', 0); r.feed('9', 10); r.feed('9', 20); r.feed('9', 30);
r.reset();
T('lecteur : reset vide la série', r.feed('Enter', 40) === null);
r = S.createReader();
T('lecteur : Entrée seule = rien', r.feed('Enter', 0) === null);
T('lecteur : touche non textuelle = rien', r.feed(undefined, 0) === null && r.feed('ArrowDown', 1) === null);
r = S.createReader({ min: 8, gap: 50 });
T('lecteur : seuils réglables (min 8)', burst(r, '1234567', 0, 10) === null && burst(r, '12345678', 1000, 10) !== null);

console.log(ok + ' OK' + (ko ? ', ' + ko + ' ÉCHEC' : ''));
process.exit(ko ? 1 : 0);
