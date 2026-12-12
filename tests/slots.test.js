/* Tests du moteur de créneaux : node tests/slots.test.js */
const assert = require('assert');
const L = require('../js/slots.js');
let n = 0; const ok = (nom, f) => { f(); n++; console.log('  ok  ' + nom); };

const QS = []; for (let m = 600; m <= 1140; m += 15) QS.push(m);   /* 10:00 à 19:00, toutes les 15 min */
const base = (o) => Object.assign({
  date: '2026-12-12', dates: ['2026-12-12', '2026-12-13', '2026-12-14'], slotsOf: () => QS,
  leftOf: () => 200, pastOf: () => false, startedOf: () => false, need: 1, more: 8
}, o || {});
const mm = (h, m) => h * 60 + m;

ok('premier créneau = ouverture quand rien n\'est passé', () => {
  const r = L.plan(base());
  assert.strictEqual(r.first.m, 600); assert.strictEqual(r.first.date, '2026-12-12'); assert.strictEqual(r.first.left, 200);
  assert.strictEqual(r.more.length, 8); assert.strictEqual(r.more[0].m, 615); assert.strictEqual(r.live, null);
});
ok('samedi 14h17 : 14h15 est en cours, le prochain est 14h30', () => {
  const now = mm(14, 17);
  const r = L.plan(base({ pastOf: (d, m) => m + 15 <= now, startedOf: (d, m) => m <= now }));
  assert.strictEqual(r.live.m, mm(14, 15)); assert.strictEqual(r.first.m, mm(14, 30)); assert.strictEqual(r.more[0].m, mm(14, 45));
});
ok('un créneau complet est sauté et les places restantes sont celles du créneau', () => {
  const r = L.plan(base({ leftOf: (d, m) => m === 600 ? 0 : m === 615 ? 3 : 50 }));
  assert.strictEqual(r.first.m, 615); assert.strictEqual(r.first.left, 3); assert.strictEqual(r.more[0].left, 50);
});
ok('le nombre de places nécessaires filtre (capacité respectée)', () => {
  const r = L.plan(base({ need: 5, leftOf: (d, m) => m < 660 ? 4 : 10 }));
  assert.strictEqual(r.first.m, 660);
  r.more.forEach(x => assert.ok(x.left >= 5));
});
ok('plus rien aujourd\'hui : le prochain est le lendemain à l\'ouverture', () => {
  const r = L.plan(base({ pastOf: (d, m) => d === '2026-12-12' }));
  assert.strictEqual(r.first.date, '2026-12-13'); assert.strictEqual(r.first.m, 600); assert.strictEqual(r.more.length, 8);
});
ok('établissement fermé le lendemain : on saute au jour suivant ouvert', () => {
  const r = L.plan(base({ pastOf: (d) => d === '2026-12-12', leftOf: (d) => d === '2026-12-13' ? 0 : 20 }));
  assert.strictEqual(r.first.date, '2026-12-14');
});
ok('aucune disponibilité sur toute la période : first = null', () => {
  const r = L.plan(base({ leftOf: () => 0 }));
  assert.strictEqual(r.first, null); assert.strictEqual(r.live, null); assert.deepStrictEqual(r.more, []);
});
ok('le créneau en cours complet n\'est pas proposé', () => {
  const now = mm(14, 17);
  const r = L.plan(base({ pastOf: (d, m) => m + 15 <= now, startedOf: (d, m) => m <= now, leftOf: (d, m) => m === mm(14, 15) ? 0 : 30 }));
  assert.strictEqual(r.live, null); assert.strictEqual(r.first.m, mm(14, 30));
});
ok('need <= 0 est ramené à 1 place', () => {
  const r = L.plan(base({ need: 0, leftOf: (d, m) => m === 600 ? 0 : 7 }));
  assert.strictEqual(r.first.m, 615);
});
ok('limite du nombre de créneaux proposés', () => {
  assert.strictEqual(L.plan(base({ more: 3 })).more.length, 3);
});
console.log(n + ' tests réussis');
