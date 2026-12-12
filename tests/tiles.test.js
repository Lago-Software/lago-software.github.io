/* Non-régression de l'extraction du choix des photos de dalles (v173) : js/tiles.js
   node tests/tiles.test.js --baseline  → calcule l'empreinte avec le code d'origine d'app.js (à faire AVANT l'extraction)
   node tests/tiles.test.js             → vérifie que le module donne exactement les mêmes clés pour tous les produits de tous les modèles + des noms variés */
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path');
const root = path.join(__dirname, '..'), BASE = path.join(__dirname, 'baseline', 'tiles.json');
const sha = v => crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
const win = {}; vm.runInNewContext(fs.readFileSync(path.join(root, 'js/data-modeles.js'), 'utf8'), { window: win });
const modeles = win.LAGO_DATA.modeles;
const extra = ['Eau 50cl', 'Café', 'Café allongé', 'Coca-Cola', 'Ice tea', 'Pizza margherita', 'Burger', 'Bière', 'Vin rouge', 'Brushing', 'Coupe homme', 'Coupe enfant', 'Couleur', 'Gourde', 'Chaussettes antidérapantes', 'Session 1 h', 'Session 1h30', 'Jump 1h', 'Partie laser', 'Escape game 60 min', 'Anniversaire Essentiel', 'Anniversaire Premium', 'Carte cadeau', 'Sandwich jambon', 'Croque-monsieur', 'Gaufre', 'Crêpe sucre', 'Glace', 'Shampoing', 'Soin visage', 'Ceinture', 'Baskets', 'Produit inconnu', '', 'ÉCLAIR', 'eau', 'x'];
const names = [...new Set(modeles.flatMap(m => m.products.map(p => p.name)).concat(extra))];
const tids = [undefined, '', 'inconnu', 'parc-trampoline'].concat(modeles.map(m => m.id));
const run = (key) => { const out = []; for (const n of names) for (const t of tids) out.push(key(n, t)); return out; };

if (process.argv.includes('--baseline')) {
  const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8').split('\n');
  const a = src.findIndex(l => l.startsWith('const TILES={')), b = src.findIndex(l => l.startsWith('const TILE_POS='));
  if (a < 0 || b < 0) { console.log('bloc d’origine introuvable dans app.js'); process.exit(1); }
  const code = src.slice(a, b).join('\n');
  const f = new Function('S', code + '\n;return {TILES,TILE_RULES,tileKey};');
  const cur = { v: '' };
  const o = f({ settings: { tpl: { id: '' } } });
  const res = run((n, t) => o.tileKey(n, t === undefined ? '' : t));
  fs.writeFileSync(BASE, JSON.stringify({ n: res.length, nonEmpty: res.filter(Boolean).length, rules: o.TILE_RULES.length, tiles: Object.keys(o.TILES).length, tilesHash: sha(o.TILES), hash: sha(res), sample: { 'eau|parc-trampoline': o.tileKey('Eau 50cl', 'parc-trampoline'), 'brushing|coiffeur': o.tileKey('Brushing', 'coiffeur') } }, null, 1));
  console.log('baseline : ' + res.length + ' combinaisons, ' + res.filter(Boolean).length + ' avec photo, ' + o.TILE_RULES.length + ' règles, ' + Object.keys(o.TILES).length + ' photos'); process.exit(0);
}
let ok = 0, ko = 0; const t = (n, c, x) => { if (c) { ok++; console.log('  ok  ' + n); } else { ko++; console.log('  ÉCHEC ' + n + (x ? ' → ' + x : '')); } };
const B = JSON.parse(fs.readFileSync(BASE, 'utf8'));
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
t('app.js ne contient plus les règles de photos', !/^const TILE_RULES_V120=/m.test(app) && !/^const TILES=\{/m.test(app));
const w2 = {}; let L = null;
try { vm.runInNewContext(fs.readFileSync(path.join(root, 'js/tiles.js'), 'utf8'), { window: w2 }); L = w2.LagoTiles; } catch (e) { console.log(e.message); }
t('js/tiles.js se charge', !!L && typeof L.key === 'function');
if (L) {
  const res = run((n, tid) => L.key(n, tid === undefined ? '' : tid));
  t('mêmes clés pour ' + B.n + ' combinaisons (empreinte)', sha(res) === B.hash, res.length + ' ≠ ' + B.n);
  t('même nombre de photos trouvées', res.filter(Boolean).length === B.nonEmpty);
  t('mêmes règles (' + B.rules + ') et mêmes photos (' + B.tiles + ')', L.RULES.length === B.rules && Object.keys(L.TILES).length === B.tiles && sha(L.TILES) === B.tilesHash);
  t('cas connus', L.key('Eau 50cl', 'parc-trampoline') === B.sample['eau|parc-trampoline'] && L.key('Brushing', 'coiffeur') === B.sample['brushing|coiffeur']);
}
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
t('index.html charge tiles.js avant app.js', html.indexOf('js/tiles.js') > 0 && html.indexOf('js/tiles.js') < html.indexOf('src="app.js'));
t('sw.js met tiles.js en cache hors ligne', /js\/tiles\.js/.test(sw));
console.log(ko ? ko + ' échec(s)' : ok + ' tests réussis'); process.exit(ko ? 1 : 0);
