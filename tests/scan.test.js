/* Tests unitaires du module code-barres (js/scan.js) — node tests/scan.test.js */
const S = require('../js/scan.js');
let ok = 0, ko = 0;
function T(n, c) { if (c) ok++; else { ko++; console.log('ÉCHEC : ' + n); } }

/* nettoyage */
T('clean : espaces et retours retirés', S.clean(' 3 760\n020\t507 ') === '3760020507');
T('clean : null → vide', S.clean(null) === '' && S.clean(undefined) === '');
T('canon : zéros de tête ignorés pour les codes numériques', S.canon('0123456789012') === S.canon('123456789012'));
T('canon : lettres comparées sans casse', S.canon('ab-12') === S.canon('AB-12'));
T('canon : un numéro qui n’a pas une longueur GTIN est comparé tel quel (00123 ≠ 123)', S.canon('00123') !== S.canon('123') && S.canon('000') === '000');
T('canon : EAN-13, UPC-A et GTIN-14 du même produit sont égaux', S.canon('3760020507350') === S.canon('03760020507350') && S.canon('036000241457') === S.canon('0036000241457') && S.canon('036000241457') === S.canon('00036000241457'));
T('canon : EAN-8 complété à 14 chiffres', S.canon('96385074') === S.canon('00000096385074'));
T('canon : GTIN-14 à indicateur 1 (carton) ≠ unité', S.canon('13760020507357') !== S.canon('3760020507350'));
T('clean : identifiant de symbologie AIM retiré (]E0, ]E4, ]C1)', S.clean(']E03760020507350') === '3760020507350' && S.clean(']C1ABC-12') === 'ABC-12' && S.clean(']E496385074') === '96385074');
T('clean : séparateur GS1 (FNC1) retiré', S.clean('0137600205073500\u001d10AB') === '0137600205073500' + '10AB');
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

/* clé de contrôle et formats (GS1) */
T('checkDigit : exemple GS1 UK 501234567000 → 3', S.checkDigit('501234567000') === 3);
T('checkDigit : EAN-13 3760020507350', S.checkDigit('376002050735') === 0);
T('gtin : EAN-13 valide', (g => g && g.kind === 'EAN-13' && g.ok)(S.gtin('4006381333931')));
T('gtin : EAN-13 Coca-Cola 5449000000996 valide', S.gtin('5449000000996').ok);
T('gtin : UPC-A 036000241457 valide', (g => g.kind === 'UPC-A' && g.ok)(S.gtin('036000241457')));
T('gtin : EAN-8 96385074 valide', (g => g.kind === 'EAN-8' && g.ok)(S.gtin('96385074')));
T('gtin : GTIN-14 valide', (g => g.kind === 'GTIN-14' && g.ok)(S.gtin('03760020507350')));
T('gtin : ISBN-13 9780306406157 valide', S.gtin('9780306406157').ok);
T('gtin : un chiffre faux est détecté et la clé attendue est donnée', (g => !g.ok && g.expected === 0)(S.gtin('3760020507351')));
T('gtin : permutation de deux chiffres voisins détectée', !S.gtin('3760020507530').ok);
T('gtin : longueur non GTIN → null', S.gtin('12345') === null && S.gtin('ABC') === null && S.gtin('') === null);
T('validate : vide accepté', S.validate('').ok && S.validate('   ').ok);
T('validate : EAN-13 valide', (v => v.ok && v.kind === 'EAN-13')(S.validate('3760020507350')));
T('validate : EAN-13 à clé fausse refusé, avec la clé attendue', (v => !v.ok && /0/.test(v.msg) && /Clé de contrôle/.test(v.msg))(S.validate('3760020507351')));
T('validate : EAN-8 / UPC-A à clé fausse refusés', !S.validate('96385075').ok && !S.validate('036000241458').ok);
T('validate : code interne alphanumérique accepté', (v => v.ok && v.kind === 'interne')(S.validate('CHIPS-01')));
T('validate : numéro interne de 6 chiffres accepté', (v => v.ok && v.kind === 'interne')(S.validate('123456')));
T('validate : accents et symboles refusés (clavier mal réglé)', !S.validate('&é"\'(-è_çà').ok && !S.validate('abc é').ok);
T('validate : trop long refusé', !S.validate('A'.repeat(41)).ok && S.validate('A'.repeat(40)).ok);
T('validate : préfixe 2 signalé comme code interne de magasin', /interne/.test(S.validate('2000000000008').msg));
T('validate : espaces et retours ignorés', S.validate(' 3760020507350\n').ok);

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

/* Tab comme fin de lecture, clavier AZERTY */
r = S.createReader();
{ let tt = 0; for (const ch of '3760020507350') { r.feed(ch, tt, 'Digit' + ch); tt += 10; } o = r.feed('Tab', tt); }
T('lecteur : Tab en fin de lecture = scan', o && o.kind === 'scan' && o.code === '3760020507350' && o.alt === '');
r = S.createReader();
{ const keys = ['&', 'é', '"', "'", '(', '-', 'è', '_', 'ç', 'à'], codes = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0']; let tt = 0; keys.forEach((k, i) => { r.feed(k, tt, codes[i]); tt += 10; }); o = r.feed('Enter', tt); }
T('lecteur : douchette QWERTY sur clavier AZERTY → version « touches chiffres » dans alt', o && o.code === '&é"\'(-è_çà' && o.alt === '1234567890');
r = S.createReader();
{ let tt = 0; for (const [k, c] of [['C', 'KeyC'], ['H', 'KeyH'], ['I', 'KeyI'], ['-', 'Digit6'], ['0', 'Digit0'], ['1', 'Digit1']]) { r.feed(k, tt, c); tt += 10; } o = r.feed('Enter', tt); }
T('lecteur : un code avec lettres n’a pas de version alt (pas de réécriture)', o && o.code === 'CHI-01' && o.alt === '');
r = S.createReader();
{ let tt = 0; for (const ch of '12345') { r.feed(ch, tt, 'Digit' + ch); tt += 10; } o = r.feed('Enter', tt); }
T('lecteur : chiffres déjà corrects → pas de alt', o && o.code === '12345' && o.alt === '');

console.log(ok + ' OK' + (ko ? ', ' + ko + ' ÉCHEC' : ''));
process.exit(ko ? 1 : 0);
