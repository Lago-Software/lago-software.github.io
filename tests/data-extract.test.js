/* Non-régression de l'extraction des gros blocs de données hors d'app.js (v173).
   Usage : node tests/data-extract.test.js            → vérifie
           node tests/data-extract.test.js --baseline → (re)calcule l'empreinte depuis app.js tel qu'il est (à faire AVANT une extraction)
   Le test prouve que les modèles de métiers et les images de sessions sont strictement identiques avant / après. */
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path');
const root = path.join(__dirname, '..'), BASE = path.join(__dirname, 'baseline', 'data.json');
const sha = v => crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const lineOf = (src, start) => { const l = src.split('\n').find(x => x.startsWith(start)); return l || null; };
const rhs = l => l.slice(l.indexOf('=') + 1).replace(/;\s*$/, '');

function fromApp() {
  const t = lineOf(app, 'const TPL_DATA='), i = lineOf(app, 'const SESS_IMG=');
  if (!t || !/^const TPL_DATA=\[\{/.test(t) || !i || !/^const SESS_IMG=\{/.test(i)) return null;
  return { modeles: JSON.parse(rhs(t)), sessImg: vm.runInNewContext('(' + rhs(i) + ')') };
}
function fromFiles() {
  const win = {}; const ctx = vm.createContext({ window: win });
  ['js/data-modeles.js', 'js/data-images.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx));
  return win.LAGO_DATA ? { modeles: JSON.parse(JSON.stringify(win.LAGO_DATA.modeles)), sessImg: JSON.parse(JSON.stringify(win.LAGO_DATA.sessImg)) } : null;
}
let ok = 0, ko = 0;
const t = (n, c, x) => { if (c) { ok++; console.log('  ok  ' + n); } else { ko++; console.log('  ÉCHEC ' + n + (x ? ' → ' + x : '')); } };

if (process.argv.includes('--baseline')) {
  const d = fromApp(); if (!d) { console.log('app.js ne contient plus les blocs : baseline impossible'); process.exit(1); }
  fs.writeFileSync(BASE, JSON.stringify({ modeles: sha(d.modeles), sessImg: sha(d.sessImg), nModeles: d.modeles.length, nImg: Object.keys(d.sessImg).length, ids: d.modeles.map(m => m.id) }, null, 1));
  console.log('baseline écrite :', d.modeles.length, 'modèles,', Object.keys(d.sessImg).length, 'images'); process.exit(0);
}
const B = JSON.parse(fs.readFileSync(BASE, 'utf8'));
t('baseline présente (12 modèles)', B.nModeles === 12, B.nModeles);
const inApp = fromApp();
t('app.js ne contient plus les blocs de données', inApp === null);
const F = fromFiles();
t('js/data-modeles.js et js/data-images.js se chargent', !!F);
if (F) {
  t('modèles identiques à l’original (empreinte)', sha(F.modeles) === B.modeles);
  t('même liste de métiers, dans le même ordre', JSON.stringify(F.modeles.map(m => m.id)) === JSON.stringify(B.ids));
  t('images de sessions identiques à l’original (empreinte)', sha(F.sessImg) === B.sessImg);
  t('nombre d’images identique', Object.keys(F.sessImg).length === B.nImg);
}
t('app.js lit les données par window.LAGO_DATA', /const TPL_DATA=\(window\.LAGO_DATA/.test(app) && /const SESS_IMG=\(window\.LAGO_DATA/.test(app));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const pos = f => html.indexOf('js/' + f);
t('index.html charge les données avant app.js', pos('data-modeles.js') > 0 && pos('data-images.js') > 0 && pos('data-modeles.js') < html.indexOf('src="app.js') && pos('data-images.js') < html.indexOf('src="app.js'));
t('sw.js met les données en cache hors ligne', /js\/data-modeles\.js/.test(sw) && /js\/data-images\.js/.test(sw));
console.log(ko ? ko + ' échec(s)' : ok + ' tests réussis'); process.exit(ko ? 1 : 0);
