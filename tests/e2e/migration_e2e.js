/* Migration : des données créées avec la v172 (main) doivent s'ouvrir telles quelles dans la nouvelle version,
   la numérotation et le chaînage des tickets doivent continuer sans trou. */
const {chromium}=require('playwright');const {spawn,execSync}=require('child_process');const fs=require('fs');
const PORT=8877,PROF='/tmp/t/migr_profile';
const V172=process.env.LAGO_OLD||'/tmp/t/v172',NEW=require('path').join(__dirname,'..','..');
/* LAGO_OLD = dossier de l'ancienne version (ex. : git worktree add /tmp/t/v172 <commit>) ; lancer : LAGO_OLD=/tmp/t/v172 node tests/e2e/migration_e2e.js */
let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
const serve=dir=>{const s=spawn('python3',['-m','http.server',String(PORT)],{cwd:dir,stdio:'ignore'});return new Promise(r=>setTimeout(()=>r(s),1000))};
const sale=async(p)=>{ // une vente en espèces au comptoir, par l'interface
  await p.evaluate(()=>LAGO.api.go('caisse','cx_vente'));await p.waitForTimeout(700);
  await p.locator('#chips .cat',{hasText:'Soins et produits'}).click();await p.waitForTimeout(400);
  const n=await p.locator('#main [data-act="add"]').count();
  for(let i=0;i<n;i++){await p.evaluate(()=>LAGO.api.closeModal());await p.locator('#main [data-act="add"]').nth(i).click({timeout:3000}).catch(()=>{});await p.waitForTimeout(250);
    if(await p.evaluate(()=>{const b=document.querySelector('#main [data-act="pay"]');return !!b&&/[1-9]/.test(b.innerText)}))break}
  await p.locator('#main [data-act="pay"]').first().click();await p.waitForTimeout(500);
  await p.locator('#modal [data-act="pcash"]').click();await p.waitForTimeout(700);
  await p.locator('#modal button',{hasText:'Montant exact'}).click();await p.waitForTimeout(200);
  await p.locator('#modal button',{hasText:'Valider'}).last().click({timeout:5000});await p.waitForTimeout(1000);
  await p.locator('#modal button',{hasText:'Terminer'}).click({timeout:5000});await p.waitForTimeout(1200)};
const snap=p=>p.evaluate(()=>{const S=LAGO.api.S;const s=S.sales[S.sales.length-1]||{};return {name:S.settings.name,tpl:S.settings.tpl&&S.settings.tpl.id,prods:S.products.length,sales:S.sales.length,staff:S.staff.length,no:s.no,total:s.total,hash:s.hash||s.h||null,prev:s.prev||s.ph||null,ts:s.ts,seal:!!(s.hash||s.seal||s.h)}});
(async()=>{
 try{execSync('rm -rf '+PROF)}catch(e){}
 // ---- 1. création avec la v172 ----
 let srv=await serve(V172);
 let ctx=await chromium.launchPersistentContext(PROF,{locale:'fr-FR',viewport:{width:1280,height:900}});let p=ctx.pages()[0]||await ctx.newPage();
 await p.goto('http://localhost:'+PORT+'/index.html');await p.waitForSelector('.gw');
 await p.click('[data-act="gw_new"]');await p.fill('#gn','Hugo Test');await p.fill('#gi','hugo');await p.fill('#gp','secret1');await p.click('.gbtn');
 await p.waitForSelector('.wz-steps',{timeout:8000});
 await p.click('.wz-card >> text=Salon de coiffure');await p.click('[data-act="wz_next"]');await p.waitForSelector('#wz_name');await p.fill('#wz_name','Salon Migration');
 await p.click('[data-act="wz_go"]');await p.waitForSelector('.ok-box',{timeout:10000});await p.click('[data-act="close"]');await p.waitForTimeout(600);
 const ver0=await p.evaluate(()=>(document.querySelector('script[src*="app.js"]')||{}).src);
 await sale(p);
 const before=await snap(p);console.log('v172 :',JSON.stringify(before));
 T('v172 : une vente scellée créée',before.sales===1&&before.seal&&!!before.no,before.no);
 await p.waitForTimeout(1500);await ctx.close();srv.kill();await new Promise(r=>setTimeout(r,500));
 // ---- 2. ouverture avec la nouvelle version, mêmes données (même origine) ----
 srv=await serve(NEW);
 ctx=await chromium.launchPersistentContext(PROF,{locale:'fr-FR',viewport:{width:1280,height:900}});p=ctx.pages()[0]||await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:'+PORT+'/index.html');await p.waitForTimeout(3000);
 const needLogin=await p.evaluate(()=>!(window.LAGO&&LAGO.api&&LAGO.api.ME));
 console.log('écran de connexion affiché :',needLogin,'| URL :',p.url());
 if(needLogin){
   if(await p.locator('[data-act="g_other"]').count())await p.click('[data-act="g_other"]');
   if(await p.locator('#gi').count()){await p.fill('#gi','hugo');await p.fill('#gp','secret1');await p.click('.gbtn');await p.waitForTimeout(2500)}
   else console.log('écran :',await p.evaluate(()=>document.body.innerText.slice(0,200).replace(/\n/g,' | ')));
 }
 await p.waitForFunction(()=>window.LAGO&&LAGO.api&&LAGO.api.S&&LAGO.api.S.settings&&LAGO.api.S.settings.name,null,{timeout:10000});
 const after=await snap(p);console.log('nouvelle :',JSON.stringify(after));
 T('mêmes données : établissement, produits, équipe',after.name===before.name&&after.prods===before.prods&&after.staff===before.staff,after.name+' / '+after.prods+' produits');
 T('même vente scellée (n°, total, empreinte, date)',after.sales===1&&after.no===before.no&&after.total===before.total&&after.hash===before.hash&&after.ts===before.ts);
 T('les nouveaux réglages ont des valeurs par défaut sans toucher aux anciennes données',await p.evaluate(()=>{const s=LAGO.api.S.settings;return !s.posLay||(!(s.posLay.ord||[]).length)}));
 // écrans principaux sans erreur
 for(const [v,t] of [['accueil'],['caisse','cx_vente'],['gestion','packs'],['gestion','upsell'],['statistiques']]){await p.evaluate(([v,t])=>{try{LAGO.api.go(v,t)}catch(e){}},[v,t]);await p.waitForTimeout(500)}
 T('écrans (accueil, caisse, packs, suggestions, statistiques) sans erreur JS',errs.length===0,errs.join('|').slice(0,200));
 // 3. nouvelle vente : numérotation et chaînage
 await sale(p);
 const after2=await snap(p);console.log('2e vente :',JSON.stringify(after2));
 const noP=await p.evaluate(()=>{const S=LAGO.api.S;return [S.sales[0].no,S.sales[1].no]});
 const n1=+String(noP[0]).split('-').pop(),n2=+String(noP[1]).split('-').pop();
 T('2e vente enregistrée (2 ventes au total)',after2.sales===2);
 T('numérotation continue sans trou ('+noP[0]+' → '+noP[1]+')',n2===n1+1);
 // vérification d'intégrité officielle de l'appli (chaîne de hachage de tous les tickets, clôtures et journal)
 await p.evaluate(()=>{const b=document.createElement('button');b.id='tmp_cfv';b.dataset.act='cf_verify';b.hidden=true;document.body.appendChild(b);b.click()});await p.waitForTimeout(1500);
 const vf=await p.evaluate(()=>({ok:LAGO.api.S.cf&&LAGO.api.S.cf.lastVerify&&LAGO.api.S.cf.lastVerify.ok,txt:(document.querySelector('#modal')||{innerText:''}).innerText.slice(0,260).replace(/\n/g,' | ')}));
 console.log('vérification d’intégrité :',JSON.stringify(vf));
 T('vérification d’intégrité de l’appli : aucune anomalie sur les 2 tickets (celui de la v172 + le nouveau)',vf.ok===true,vf.txt);
 await ctx.close();srv.kill();
 console.log(ok?'TOUT OK':'ECHEC');
})();
