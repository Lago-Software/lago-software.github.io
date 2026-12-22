/* PDF du planning staff : la même grille que la vue Semaine (blocs, horaires, gestion, congés), en paysage, texte lisible par un lecteur PDF */
const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();const errs=[];let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
const ctx=await b.newContext({locale:'fr-FR',viewport:{width:1440,height:1000},acceptDownloads:true});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|ERR_/.test(m.text()))errs.push(m.text())});
await p.goto(base);await p.waitForSelector('.gw');
await p.evaluate(()=>{sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1');sessionStorage.setItem('lago-demo-tour','off')});
await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1500);
/* un planning daté avec un congé, une nuit prolongée et une personne en plus (le PDF doit les montrer comme l'écran) */
await p.evaluate(()=>{const A=LAGO.api,S=A.S,base=S.plans.find(x=>x.base),np=JSON.parse(JSON.stringify(base));
  np.id='pt';np.name='Vacances de test';np.base=false;np.from='2026-12-21';np.to='2027-01-03';np.rows[2]=7;np.cells[2][5]=Object.assign({},np.cells[2][4]);np.cells[2][6]=Object.assign({},np.cells[2][4]);
  S.plans.push(np);S.leaves.push({id:'lvt',staffId:S.staff[1].id,status:'ok',from:'2026-12-23',to:'2026-12-24',type:'cp'});A.go('staff','equipe')});
await p.waitForTimeout(800);
const pdfOf=async()=>{const [dl]=await Promise.all([p.waitForEvent('download',{timeout:15000}),p.click('[data-act="planpdf"]')]);const f='/tmp/lago-e2e/plan-'+Date.now()+'.pdf';await dl.saveAs(f);return {name:dl.suggestedFilename(),txt:require('fs').readFileSync(f,'latin1')}};
const words=t=>[...t.matchAll(/\(((?:[^()\\]|\\.)*)\) Tj/g)].map(m=>m[1].replace(/\\(.)/g,'$1'));
for(const pid of ['p0','pt']){
  await p.click(`[data-act="planset"][data-id="${pid}"]`);await p.waitForTimeout(500);
  const dated=pid==='pt';
  const scr=await p.$$eval('.wkt .wkb',e=>e.map(x=>({k:x.classList.contains('g')?'g':x.classList.contains('lv')?'lv':'w',t:x.textContent.replace(/\s+/g,'').replace(/Gest\./,'').replace(/–/g,'-')})));
  const names=await p.$$eval('.wkcard .pnm',e=>e.map(x=>x.textContent.trim()));
  const r=await pdfOf(),W=words(r.txt);
  T(pid+' : fichier PDF',r.txt.startsWith('%PDF')&&/\.pdf$/.test(r.name),r.name);
  T(pid+' : paysage A4',/\/MediaBox \[0 0 842 595\]/.test(r.txt));
  T(pid+' : une seule page',(r.txt.match(/\/Type \/Page /g)||[]).length===1);
  T(pid+' : toutes les personnes de l’écran',names.length>=8&&names.every(n=>W.includes(n)),names.join(','));
  T(pid+' : 7 jours en en-tête',['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'].every(d=>dated?W.includes(d):W.includes({Lun:'Lundi',Mar:'Mardi',Mer:'Mercredi',Jeu:'Jeudi',Ven:'Vendredi',Sam:'Samedi',Dim:'Dimanche'}[d])));
  /* chaque bloc affiché à l'écran est dans le PDF, avec le même horaire (et pas un de plus) */
  const want=scr.filter(x=>x.k!=='lv'||dated).map(x=>x.k==='lv'?'Congé':x.k==='g'?'Gest. '+x.t.replace(/^Gest/,'').replace(/^Gestion/,''):x.t);
  const norm=s=>s.replace(/\s+/g,'').replace(/^Gest\.?/,'G');
  const got=W.filter(w=>/^(Gest\. )?\d{1,2}h(\d\d)?-\d{1,2}h(\d\d)?$/.test(w)||w==='Congé');
  if(dated)got.splice(got.indexOf('Congé'),1); /* le mot « Congé » de la légende */
  const A=want.map(norm).sort().join('|'),B=got.map(norm).sort().join('|');
  T(pid+' : mêmes blocs qu’à l’écran ('+want.length+')',A===B,A===B?'':'écran='+A+'\n   pdf='+B);
  const lowTxt=await p.$$eval('.banner',e=>e.map(x=>x.textContent).filter(t=>/le minimum de/.test(t)));
  T(pid+' : plus de bandeau de minimum à l’écran',lowTxt.length===0,lowTxt.join('|').slice(0,80));
  T(pid+' : plus de bandeau de minimum dans le PDF',!W.some(w=>/le minimum de/.test(w)));
  T(pid+' : légende et couverture',W.includes('Présent')&&W.includes('Gestion')&&W.includes('Équipe'));
  T(pid+' : congé '+(dated?'affiché':'absent de la semaine type'),dated?W.includes('Congé'):!W.includes('Congé'));
  T(pid+' : plus de liste en texte (pas de ligne « Mon : 10h-12h »)',!W.some(w=>/^(10h-12h|12h-14h|14h-16h|16h-18h)$/.test(w)));
}
T('aucune erreur de page',errs.length===0,errs.join(' | ').slice(0,200));
await b.close();console.log(ok?'TOUT OK':'ECHEC');process.exit(ok?0:1)})();
