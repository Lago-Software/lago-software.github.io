const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();const errs=[];let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+String(x).slice(0,900):''))};
const boot=async(p)=>{await p.goto(base);await p.waitForSelector('.gw');
 await p.evaluate(()=>{sessionStorage.clear();sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1');sessionStorage.setItem('lago-demo-sector','parc-trampoline');sessionStorage.setItem('lago-demo-tour','off')});
 await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1500)};
const run=async(nm,w,h)=>{
 const ctx=await b.newContext({locale:'fr-FR',timezoneId:'Europe/Paris',viewport:{width:w,height:h},hasTouch:w<900});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(nm+':'+e.message));
 await boot(p);
 const home=async()=>{await p.evaluate(()=>{LAGO.api.go('accueil');LAGO.api.route()});await p.waitForSelector('.dbd-grid');await p.waitForTimeout(300)};
 await home();
 // 1. cohérence de l'équipe à plusieurs heures, sans attendre le minuteur
 let bad=[];
 for(const m of [6*60,9*60+30,10*60+30,14*60+15,18*60,21*60]){
  const r=await p.evaluate(async(m)=>{
    const A=LAGO.api,c=window.__LAGO_CLOCK;const t=new Date(A.today()+'T00:00:00');t.setHours(Math.floor(m/60),m%60,0,0);c.set(t.getTime());c.pause&&c.pause();
    const out={};const tn=A.teamNow();out.on=tn.on;out.planned=tn.planned;
    A.go('accueil');A.route();await new Promise(r=>setTimeout(r,300));
    const txt=s=>{const e=document.querySelector(s);return e?e.textContent.replace(/\s+/g,' ').trim():null};
    out.hero=txt('[data-po="hero"]');out.card=txt('.ponow[data-po="home"] h3');
    A.go('staff','sjour');A.route();await new Promise(r=>setTimeout(r,300));
    out.pst=txt('[data-po="pst"]');out.plan=txt('.ponow[data-po="plan"] .poh .pill');
    A.go('resa','apercu');A.route();await new Promise(r=>setTimeout(r,300));
    out.kpi=txt('[data-po="kpi"]');
    return out},m);
  const n=r.on;
  const heroOk=n? r.hero===n+' en poste maintenant' : /personne en poste|^0 en poste/.test(r.hero||'');
  const cardOk=(r.card||'').includes(n+' maintenant');
  const pstOk=(r.pst||'').startsWith(n+' en poste maintenant')&&(r.pst||'').includes(r.planned+' planifié');
  const planOk=r.plan==null||String(r.plan)===String(n);
  const kpiOk=r.kpi==null||r.kpi.startsWith(n+' / '+r.planned);
  if(!(heroOk&&cardOk&&pstOk&&planOk&&kpiOk))bad.push(m+' '+JSON.stringify(r)+' flags '+[heroOk,cardOk,pstOk,planOk,kpiOk]);
 }
 T(nm+' équipe : bandeau, carte, planning du jour, aperçu et tuile affichent le même chiffre à 6 heures différentes',bad.length===0,bad.join(' || '));
 // au chargement (rechargement à une heure donnée, sans minuteur)
 await p.evaluate(()=>{const A=LAGO.api,c=window.__LAGO_CLOCK;const t=new Date(A.today()+'T00:00:00');t.setHours(10,30,0,0);c.set(t.getTime())});
 await p.reload();await p.waitForSelector('#demobar');await p.waitForTimeout(1500);await home();
 const ld=await p.evaluate(()=>{const A=LAGO.api,tn=A.teamNow();const t=s=>{const e=document.querySelector(s);return e?e.textContent.replace(/\s+/g,' ').trim():''};return {on:tn.on,hero:t('[data-po="hero"]'),card:t('.ponow[data-po="home"] h3')}});
 T(nm+' équipe : cohérent dès le chargement',ld.hero===ld.on+' en poste maintenant'&&ld.card.includes(ld.on+' maintenant'),JSON.stringify(ld));
 // 2. widgets optionnels (affichés dans la démo)
 const ids=await p.evaluate(()=>[...document.querySelectorAll('.dbd-grid .dw')].map(e=>e.dataset.w));
 T(nm+' démo : objectifs, remplissage, acomptes, ventes par activité, comparaisons présents',['goal','fill','dep','act','cmp'].every(x=>ids.includes(x)),ids.join(','));
 // ventes par activité : somme des parts = total des lignes de la période (7 j)
 const act=await p.evaluate(()=>{const A=LAGO.api,td=A.today(),from=A.addDays(td,-6),fts=new Date(from+'T00:00:00').getTime();let tot=0;const byc={};(A.S.sales||[]).forEach(s=>{if(s.ts<fts)return;(s.lines||[]).forEach(l=>{const v=l.ttc!=null?l.ttc:(l.price||0)*(l.qty||1);tot+=v;byc[l.cat||'autre']=(byc[l.cat||'autre']||0)+v})});
   const top=Object.entries(byc).sort((a,b)=>b[1]-a[1])[0];const names={};A.CATS.forEach(c=>names[c.id]=c.name);
   const w=document.querySelector('.dw[data-w="act"]');const first=w.querySelector('.ac-r');return {topName:names[top[0]]||'Autre',topEur:A.eur(top[1]),shown:first?first.textContent.replace(/\s+/g,' '):''}});
 T(nm+' ventes par activité : la 1re catégorie et son montant correspondent aux ventes réelles',act.shown.includes(act.topName)&&act.shown.includes(act.topEur.replace(/\s/g,' ')),JSON.stringify(act));
 // comparaisons : hier
 const cm=await p.evaluate(()=>{const A=LAGO.api,td=A.today(),yd=A.addDays(td,-1);let t=0;(A.S.sales||[]).forEach(s=>{if(A.dkey(new Date(s.ts))===yd)t+=s.total||0});const w=document.querySelector('.dw[data-w="cmp"]');return {yd:A.eur(t),txt:w.querySelector('.cmp-r').textContent.replace(/\s+/g,' ')}});
 T(nm+' comparaisons : « Hier » = ventes réelles de la veille',cm.txt.includes(cm.yd.replace(/\s/g,' ')),JSON.stringify(cm));
 // remplissage : la 1re ligne = pic réel du jour (reste de la journée)
 const fl=await p.evaluate(()=>{const A=LAGO.api,td=A.today(),cap=A.S.settings.cap,nowQ=A.nowMin();let pk=0;A.QS.forEach(m=>{if(!A.openAt(td,m)||m<nowQ)return;pk=Math.max(pk,A.occ(td,m))});return {exp:Math.round(pk/cap*100),txt:document.querySelector('.dw[data-w="fill"] .fl-r .fl-v').textContent}});
 T(nm+' remplissage à venir : pic du jour = calcul indépendant',fl.txt.trim()===fl.exp+' %',JSON.stringify(fl));
 // objectifs : formulaire, pourcentage
 await p.locator('[data-dbd="goal"]').first().click();await p.waitForSelector('#goalform');
 await p.fill('#gl_day','1500');await p.fill('#gl_month','30000');await p.locator('#goalform [type="submit"]').click();await p.waitForTimeout(500);
 const g=await p.evaluate(()=>{const A=LAGO.api,td=A.today(),ca=(A.S.sales||[]).filter(s=>A.dkey(new Date(s.ts))===td).reduce((a,s)=>a+(s.total||0),0);return {pct:Math.round(ca/150000*100),txt:document.querySelector('.dw[data-w="goal"] .gl').textContent.replace(/\s+/g,' '),saved:JSON.stringify(A.S.settings.goals)}});
 T(nm+' objectifs : enregistrés, progression du jour exacte',g.saved==='{"day":150000,"month":3000000}'&&(g.pct>=100?/atteint/i.test(g.txt):g.txt.includes(g.pct+' %')),JSON.stringify(g));
 await p.screenshot({path:`/tmp/refonte2/p5_${nm}_widgets.png`,fullPage:true});
 // 3. optionnels masqués par défaut hors démo, et le restent quand on masque autre chose
 await p.evaluate(()=>{const A=LAGO.api;Object.keys(localStorage).filter(k=>k.startsWith('lago-dash-')||k.startsWith('lago-dirmode-')).forEach(k=>localStorage.removeItem(k));A.S.demoSector=''});
 await home();
 const ids2=await p.evaluate(()=>[...document.querySelectorAll('.dbd-grid .dw')].map(e=>e.dataset.w));
 T(nm+' hors démo : les 5 blocs optionnels sont masqués par défaut',!['goal','fill','dep','act','cmp'].some(x=>ids2.includes(x)),ids2.join(','));
 await p.locator('[data-dbd="edit"]').click();await p.waitForTimeout(300);
 const tray=await p.locator('.dbd-tray [data-dbd="show"]').allInnerTexts();
 T(nm+' « Personnaliser » propose de les ajouter',['Objectifs','Remplissage à venir','Acomptes','Ventes par activité','Comparaisons'].every(t=>tray.some(x=>x.includes(t))),tray.join('|'));
 await p.locator('.dw[data-w="occ"] [data-dw="hide"]').click();await p.waitForTimeout(300);
 const ids3=await p.evaluate(()=>[...document.querySelectorAll('.dbd-grid .dw')].map(e=>e.dataset.w));
 T(nm+' masquer un bloc ne fait pas apparaître les optionnels',!['goal','fill','dep','act','cmp'].some(x=>ids3.includes(x))&&!ids3.includes('occ'),ids3.join(','));
 await p.locator('.dbd-tray [data-dbd="show"]',{hasText:'Objectifs'}).click();await p.waitForTimeout(300);
 T(nm+' ajouter « Objectifs » le fait apparaître',(await p.evaluate(()=>[...document.querySelectorAll('.dbd-grid .dw')].map(e=>e.dataset.w))).includes('goal'));
 await p.locator('[data-dbd="done"]').click();await p.waitForTimeout(200);
 // 4. vue Direction
 await p.evaluate(()=>{Object.keys(localStorage).filter(k=>k.startsWith('lago-dash-')).forEach(k=>localStorage.removeItem(k));LAGO.api.S.demoSector='parc-trampoline'});
 await home();
 await p.locator('[data-dbd="mode"][data-v="dir"]').click();await p.waitForTimeout(400);
 const dir=await p.evaluate(()=>({ids:[...document.querySelectorAll('.dbd-grid.dir .dw')].map(e=>e.dataset.w),sizes:[...new Set([...document.querySelectorAll('.dbd-grid.dir .dw')].map(e=>e.dataset.s))].join(','),edit:!!document.querySelector('[data-dbd="edit"]'),ovf:document.documentElement.scrollWidth>document.documentElement.clientWidth+1}));
 T(nm+' vue Direction : l’essentiel en une colonne, sans mode édition',dir.ids[0]==='sales'&&dir.ids.includes('team')&&!dir.ids.includes('tiles')&&dir.sizes==='l'&&!dir.edit,JSON.stringify(dir));
 T(nm+' vue Direction : aucun reste de l’accueil d’origine sous la grille (tuiles, messages)',await p.evaluate(()=>!document.querySelector('.mtiles,section.board,.myw,.swhome')));
 T(nm+' vue Direction : aucun débordement horizontal',!dir.ovf);
 await p.screenshot({path:`/tmp/refonte2/p5_${nm}_direction.png`,fullPage:true});
 await p.reload();await p.waitForSelector('#demobar');await p.waitForTimeout(1500);await p.waitForSelector('.dbd-grid');
 T(nm+' vue Direction conservée après rechargement',await p.evaluate(()=>!!document.querySelector('.dbd-grid.dir')));
 await p.locator('[data-dbd="mode"][data-v="grid"]').click();await p.waitForTimeout(300);
 T(nm+' retour au tableau de bord',await p.evaluate(()=>!document.querySelector('.dbd-grid.dir')&&!!document.querySelector('[data-dbd="edit"]')));
 // 5. droits : un employé ne voit aucun chiffre d'argent ni la vue Direction
 await p.evaluate(()=>{window.__a=[LAGO.api.isAdmin,LAGO.api.noPos];LAGO.api.isAdmin=()=>false;LAGO.api.noPos=()=>true;localStorage.setItem('lago-dirmode-'+LAGO.api.ME.id,'1')});
 await home();
 const emp=await p.evaluate(()=>({ids:[...document.querySelectorAll('.dbd-grid .dw')].map(e=>e.dataset.w),mode:!!document.querySelector('[data-dbd="mode"]'),dir:!!document.querySelector('.dbd-grid.dir'),eur:/[0-9] ?€/.test(document.querySelector('.dbd-grid').textContent)}));
 T(nm+' employé : ni ventes, objectifs, acomptes, comparaisons, activité, ni vue Direction',!['sales','goal','dep','act','cmp','chart','fill','occ'].some(x=>emp.ids.includes(x))&&!emp.mode&&!emp.dir,JSON.stringify(emp));
 await p.evaluate(()=>{LAGO.api.isAdmin=window.__a[0];LAGO.api.noPos=window.__a[1];localStorage.removeItem('lago-dirmode-'+LAGO.api.ME.id)});
 await ctx.close();
};
await run('pc',1280,900);await run('tel',390,844);
console.log(errs.length?'ERREURS JS: '+[...new Set(errs)].join(' | '):'aucune erreur JS');console.log(ok?'TOUT OK':'ÉCHECS');await b.close();})();
