const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();const errs=[];let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
const mk=async(w,h)=>{const ctx=await b.newContext({locale:'fr-FR',timezoneId:'Europe/Paris',viewport:{width:w,height:h},hasTouch:w<1000});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));return {ctx,p}};
const enter=async(p,sector)=>{await p.goto(base);await p.waitForSelector('.gw');await p.evaluate(s=>{sessionStorage.clear();sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1');if(s)sessionStorage.setItem('lago-demo-sector',s)},sector);await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1800)};

// --- A. isolation : la démo ne touche pas aux données réelles, hors démo la date est native
{const {ctx,p}=await mk(1280,800);
 await p.goto(base);await p.waitForSelector('.gw');
 await p.evaluate(()=>localStorage.setItem('reel-test','VRAI'));
 const nat=await p.evaluate(()=>Function.prototype.toString.call(Date).includes('[native code]')&&!window.__LAGO_CLOCK);
 T('hors démonstration : Date native, aucune horloge simulée',nat);
 // choix du métier depuis l'écran d'accueil
 await p.click('[data-act="gw_demo"]');await p.waitForSelector('.dm-card');
 const nc=await p.locator('.dm-card').count();T('choix du métier : 12 métiers proposés',nc===12,nc);
 await p.locator('.dm-card[data-id="bowling"]').click();await p.waitForSelector('#demobar');await p.waitForTimeout(2000);
 const info=await p.evaluate(()=>{const A=LAGO.api,d=new Date();return {jour:d.getDay(),h:d.getHours(),m:d.getMinutes(),name:A.S.settings.name,tpl:A.S.settings.tpl&&A.S.settings.tpl.id,bar:document.getElementById('demobar').innerText.replace(/\n/g,' | '),reel:localStorage.getItem('reel-test'),real:Object.keys(window.__real||{}).length}});
 T('horloge par défaut : samedi 14:15',info.jour===6&&info.h===14&&info.m>=15&&info.m<=17,JSON.stringify([info.jour,info.h,info.m]));
 T('métier appliqué (bowling)',info.tpl==='bowling'&&/Strike Bowling/.test(info.name),info.name);
 T('barre : horloge simulée + créer gratuitement',/horloge simulée/.test(info.bar)&&/Créer mon établissement gratuitement/.test(info.bar),info.bar);
 await p.screenshot({path:'/tmp/refonte2/p2_bowling_pc.png'});
 // vérifications des données
 const dd=await p.evaluate(()=>{const A=LAGO.api,S=A.S,now=Date.now(),td=A.today();const ts=S.sales.filter(s=>new Date(s.ts).toDateString()===new Date().toDateString());
   const fut=S.sales.filter(s=>s.ts>now).length;const dem=S.sales.every(s=>s.demo);const nowM=new Date().getHours()*60+new Date().getMinutes();
   const open=A.occ(td,Math.floor(nowM/15)*15);const nx=[];for(const m of A.QS){if(m>=nowM&&A.leftFor(td,m,45)>=1){nx.push([m,A.leftFor(td,m,45)]);if(nx.length>2)break}}
   return {n:S.sales.length,today:ts.length,fut,dem,present:open,nx,ev:S.events.length,cl:S.clients.length,staff:S.staff.map(s=>s.name).join(','),cap:S.settings.cap}});
 T('ventes fictives (toutes marquées démo), aucune vente datée dans le futur',dd.n>300&&dd.dem&&dd.fut===0,JSON.stringify({n:dd.n,today:dd.today,fut:dd.fut}));
 T('clients présents cohérents avec 14:15 (0 < présents ≤ capacité)',dd.present>0&&dd.present<=dd.cap,dd.present+'/'+dd.cap);
 T('prochains créneaux libres existent',dd.nx.length>=2,JSON.stringify(dd.nx));
 T('équipe fictive, sans vrais noms',!/Johan|Hugo|Louis|Brice|Matteo|Lilou|Nana/.test(dd.staff),dd.staff);
 await p.evaluate(()=>LAGO.api.go('caisse','cx_vente'));await p.waitForTimeout(700);
 const jp=await p.evaluate(()=>LAGO.api.S.products.find(x=>x.active&&x.jumper).id);
 await p.locator(`#main [data-act="add"][data-id="${jp}"]`).click();await p.waitForSelector('.bk-next');
 await p.locator('.bk-next').click();await p.waitForTimeout(400);
 const sold=await p.evaluate(()=>{const A=LAGO.api;const T=A.totals(A.cart);return {j:T.jumpers,ok:A.slotOk(T),m:A.cart.slotM}});
 T('caisse démo : vente d’un départ en 2 pressions',sold.j>=1&&sold.ok,JSON.stringify(sold));
 // horloge
 await p.locator('#demobar [data-act="dm_clock"]').click();await p.waitForSelector('.dm-now');
 const t0=await p.locator('.dm-now b').innerText();await p.locator('[data-act="dm_c15"]').click();await p.waitForTimeout(500);
 const t1=await p.locator('#dmclk').innerText();
 T('horloge : +15 min',t0.includes('14:1')&&t1.includes('14:3'),t0+' → '+t1);
 await p.locator('#demobar [data-act="dm_clock"]').click();await p.waitForSelector('.dm-now');await p.locator('[data-act="dm_cp"]').click();await p.waitForTimeout(300);
 const run=await p.evaluate(()=>window.__LAGO_CLOCK.run);T('horloge : pause',run===false);
 await p.locator('[data-act="dm_sc"]').nth(1).click();await p.waitForSelector('#demobar');await p.waitForTimeout(2000);
 const sun=await p.evaluate(()=>({j:new Date().getDay(),h:new Date().getHours(),n:LAGO.api.S.sales.length,d:LAGO.api.S.demoDay}));
 T('scénario dimanche 11 h : données recréées',sun.j===0&&sun.h===11&&sun.n>300,JSON.stringify(sun));
 // visite guidée
 const offer=await p.locator('#dmtour.dm-offer').count();T('visite guidée proposée (facultative)',offer===1);
 await p.locator('[data-act="dm_tour_go"]').click();await p.waitForSelector('.dm-bar');
 for(let i=1;i<5;i++){const st=await p.locator('.dm-st').innerText();T('visite '+st,st.includes('Étape '+i+' sur 5'));await p.locator('[data-act="dm_next"]').click();await p.waitForTimeout(500)}
 T('visite : dernière étape avec « Créer mon établissement gratuitement »',(await p.locator('#dmtour .dm-big').innerText()).includes('gratuitement'));
 await p.screenshot({path:'/tmp/refonte2/p2_tour_last.png'});
 await p.locator('[data-act="dm_tour_quit"]').click();T('visite : on peut quitter',(await p.locator('#dmtour').count())===0);
 // créer mon établissement
 await p.locator('#demobar [data-act="dm_create"]').click();await p.waitForSelector('#gn,.gw',{timeout:15000});await p.waitForTimeout(800);
 const after=await p.evaluate(()=>({demo:sessionStorage.getItem('lago-demo'),form:!!document.querySelector('#gn'),reel:localStorage.getItem('reel-test'),dkeys:Object.keys(localStorage).filter(k=>k.startsWith('demo:')).length,native:Function.prototype.toString.call(Date).includes('[native code]')}));
 T('« Créer mon établissement » : démo quittée, formulaire de création ouvert',after.demo===null&&after.form,JSON.stringify(after));
 T('données réelles de l’appareil intactes, espace démo effacé, Date native',after.reel==='VRAI'&&after.dkeys===0&&after.native);
 await ctx.close();}
// --- B. tous les métiers
for(const id of ['parc-trampoline','parc-indoor','accrobranche','bowling','laser-game','escape-game','karting','salle-d-escalade','coiffeur','institut-de-beaute','restaurant','boutique']){
 const {ctx,p}=await mk(1280,800);await enter(p,id);
 const r=await p.evaluate(()=>{const A=LAGO.api,S=A.S,td=A.today(),nowM=new Date().getHours()*60+new Date().getMinutes();const ts=S.sales.filter(s=>new Date(s.ts).toDateString()===new Date().toDateString());
  const ca=ts.reduce((a,s)=>a+s.total,0);const jp=S.products.filter(x=>x.active&&x.jumper).length;let nx=null;for(const m of A.QS){if(m>=nowM&&A.leftFor(td,m,60)>=1){nx=m;break}}
  return {tpl:S.settings.tpl.id,n:S.sales.length,today:ts.length,ca:Math.round(ca/100),fut:S.sales.filter(s=>s.ts>Date.now()).length,jp,nx,ev:S.events.length,prod:S.products.length,sat:new Date().getDay()}});
 T(id+' : données cohérentes',r.tpl===id&&r.n>50&&r.today>=3&&r.fut===0&&r.sat===6&&(r.jp===0||r.nx!==null),JSON.stringify(r));
 await ctx.close();}
console.log(errs.length?'ERREURS JS: '+[...new Set(errs)].join(' | '):'aucune erreur JS');console.log(ok?'TOUT OK':'ÉCHECS');await b.close();})();
