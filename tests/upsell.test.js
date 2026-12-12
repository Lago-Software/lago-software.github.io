/* Tests des suggestions de produits complémentaires : node tests/upsell.test.js */
const assert = require('assert');
const U = require('../js/upsell.js');
let n = 0; const ok = (nom, f) => { f(); n++; console.log('  ok  ' + nom); };
const P = { s1: { id: 's1', cat: 'park', active: true, name: 'Session 1 h' }, s2: { id: 's2', cat: 'park', active: true }, ch: { id: 'ch', cat: 'bar', active: true, name: 'Chaussettes' }, off: { id: 'off', cat: 'bar', active: false } };
const ctx = (o) => Object.assign({ prod: (id) => P[id], total: 4200, dow: 6, dismissed: [] }, o || {});
const rule = (o) => Object.assign({ id: 'r1', on: true, trig: { pid: 's1', min: 3 }, sug: { pid: 'ch', mode: 'same', n: 1 } }, o || {});
const cfg = (...r) => ({ on: true, rules: r.length ? r : [rule()] });

ok('3 sessions => propose 3 paires de chaussettes (jamais ajoutées par le moteur)', () => {
  const lines = [{ pid: 's1', qty: 3 }];
  const s = U.suggest(cfg(), lines, ctx());
  assert.strictEqual(s.length, 1); assert.strictEqual(s[0].pid, 'ch'); assert.strictEqual(s[0].qty, 3);
  assert.deepStrictEqual(lines, [{ pid: 's1', qty: 3 }]);   /* le ticket n'est pas modifié */
});
ok('2 sessions : sous le seuil, aucune suggestion', () => assert.strictEqual(U.suggest(cfg(), [{ pid: 's1', qty: 2 }], ctx()).length, 0));
ok('déjà 3 paires au ticket : rien à proposer ; 1 paire : propose les 2 manquantes', () => {
  assert.strictEqual(U.suggest(cfg(), [{ pid: 's1', qty: 3 }, { pid: 'ch', qty: 3 }], ctx()).length, 0);
  assert.strictEqual(U.suggest(cfg(), [{ pid: 's1', qty: 3 }, { pid: 'ch', qty: 1 }], ctx())[0].qty, 2);
});
ok('quantité fixe', () => assert.strictEqual(U.suggest(cfg(rule({ sug: { pid: 'ch', mode: 'fixed', n: 2 } })), [{ pid: 's1', qty: 5 }], ctx())[0].qty, 2));
ok('désactivation : règle, ou système entier', () => {
  const l = [{ pid: 's1', qty: 3 }];
  assert.strictEqual(U.suggest(cfg(rule({ on: false })), l, ctx()).length, 0);
  assert.strictEqual(U.suggest({ on: false, rules: [rule()] }, l, ctx()).length, 0);
  assert.strictEqual(U.suggest(null, l, ctx()).length, 0);
});
ok('suggestion ignorée pour ce ticket', () => assert.strictEqual(U.suggest(cfg(), [{ pid: 's1', qty: 3 }], ctx({ dismissed: ['r1'] })).length, 0));
ok('condition : montant minimum du ticket', () => {
  const l = [{ pid: 's1', qty: 3 }], r = rule({ minTotal: 5000 });
  assert.strictEqual(U.suggest(cfg(r), l, ctx({ total: 4200 })).length, 0);
  assert.strictEqual(U.suggest(cfg(r), l, ctx({ total: 5000 })).length, 1);
});
ok('condition : jours de la semaine', () => {
  const l = [{ pid: 's1', qty: 3 }], r = rule({ days: [0, 6] });
  assert.strictEqual(U.suggest(cfg(r), l, ctx({ dow: 6 })).length, 1);
  assert.strictEqual(U.suggest(cfg(r), l, ctx({ dow: 2 })).length, 0);
});
ok('déclencheur par catégorie (somme des produits de la catégorie)', () => {
  const r = rule({ trig: { cat: 'park', min: 3 } });
  assert.strictEqual(U.suggest(cfg(r), [{ pid: 's1', qty: 2 }, { pid: 's2', qty: 1 }], ctx())[0].qty, 3);
});
ok('produit proposé supprimé ou désactivé : ignoré', () => {
  assert.strictEqual(U.suggest(cfg(rule({ sug: { pid: 'off', mode: 'same' } })), [{ pid: 's1', qty: 3 }], ctx()).length, 0);
  assert.strictEqual(U.suggest(cfg(rule({ sug: { pid: 'inconnu', mode: 'same' } })), [{ pid: 's1', qty: 3 }], ctx()).length, 0);
});
ok('un produit ne se propose pas lui-même', () => assert.strictEqual(U.suggest(cfg(rule({ sug: { pid: 's1', mode: 'same' } })), [{ pid: 's1', qty: 3 }], ctx()).length, 0));
ok('au plus 2 suggestions affichées', () => {
  const rs = [1, 2, 3].map(i => rule({ id: 'r' + i }));
  assert.strictEqual(U.suggest(cfg(...rs), [{ pid: 's1', qty: 3 }], ctx()).length, 2);
});
console.log(n + ' tests réussis');
