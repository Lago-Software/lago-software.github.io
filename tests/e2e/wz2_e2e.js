const {chromium}=require('playwright');
const out='/tmp/refonte/lot2';
let fails=0;const ok=(c,m)=>{console.log((c?'OK  ':'FAIL')+' '+m);if(!c)fails++};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({locale:'fr-FR',viewport:{width:1280,height:900}});const A=await ctx.newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
 await A.goto('http://localhost:8874/index.html');await A.waitForSelector('.gw');
 // --- créer un établissement réel ---
 await A.click('[data-act="gw_new"]');await A.fill('#gn','Hugo Test');await A.fill('#gi','hugo');await A.fill('#gp','secret1');await A.click('.gbtn');
 await A.waitForSelector('.wz-steps',{timeout:8000});await A.screenshot({path:out+'/wz1.png'});
 ok(true,'assistant affiché après création');
 await A.click('.wz-card >> text=Salon de coiffure').catch(async()=>{const t=await A.$$eval('.wz-card b',e=>e.map(x=>x.textContent));console.log('cartes',t);await A.click('.wz-card >> nth=0')});
 await A.click('[data-act="wz_next"]');await A.waitForSelector('#wz_name');await A.fill('#wz_name','Salon Test');await A.screenshot({path:out+'/wz2.png'});
 await A.click('[data-act="wz_go"]');await A.waitForSelector('.ok-box',{timeout:10000});await A.screenshot({path:out+'/wz3.png'});
 const st=await A.evaluate(()=>{const S=LAGO.api.S;return {name:S.settings.name,prods:S.products.length,staff:S.staff.map(s=>s.name),wz:S.settings.setupWz,tpl:S.settings.tpl&&S.settings.tpl.id,sales:S.sales.length,guide:!!S.settings.guide}});
 console.log(JSON.stringify(st));
 ok(st.name==='Salon Test','nom appliqué');ok(st.prods>0,'produits du modèle');ok(st.staff.length===1&&st.staff[0]==='Hugo Test','équipe = administrateur seul');ok(st.wz&&st.wz.done,'assistant marqué terminé');ok(st.sales===0,'ventes de démo retirées');
 await A.click('[data-act="close"]');
 const real0=await A.evaluate(()=>({ls:Object.keys(localStorage).filter(k=>/lago-v5/.test(k)).length,name:LAGO.api.S.settings.name}));
 // --- démonstration isolée ---
 await A.evaluate(()=>{LAGO.api.save()});await A.waitForTimeout(800);
 const rawBefore=await A.evaluate(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=(localStorage.getItem(k)||'').length}return o});
 // se déconnecter pour retrouver l'écran (le compte existe → "Qui êtes-vous ?") : démo via lien depuis l'écran bienvenue impossible ; on lance la démo directement
 await A.evaluate(()=>{sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1')});
 await A.goto('http://localhost:8874/index.html');await A.waitForSelector('#demobar',{timeout:10000});await A.waitForTimeout(1200);
 const d=await A.evaluate(()=>({name:LAGO.api.S.settings.name,me:LAGO.api.ME&&LAGO.api.ME.name,demoBody:document.body.classList.contains('is-demo'),keys:Object.keys(localStorage),hash:location.hash,accs:LAGO.api.accs().length}));
 console.log(JSON.stringify(d));
 ok(d.demoBody,'barre démo visible');ok(d.name!=='Salon Test','données réelles non chargées en démo');ok(d.me==='Démo','connexion automatique du compte Démo');
 ok(!d.keys.some(k=>k==='lago-v5'),'clé réelle lago-v5 invisible en démo');
 await A.screenshot({path:out+'/demo_accueil.png'});
 // modifie la démo : ne doit rien changer au réel
 await A.evaluate(()=>{const S=LAGO.api.S;S.settings.name='Nom modifié en démo';LAGO.api.save()});await A.waitForTimeout(800);
 const rawDemo=await A.evaluate(()=>{const o=[];for(let i=0;i<window.localStorage.length;i++)o.push(localStorage.key(i));return o});
 // quitter la démo
 await A.click('[data-act="gw_demo_exit"]');await A.waitForTimeout(2500);
 const after=await A.evaluate(()=>({demoFlag:sessionStorage.getItem('lago-demo'),keys:Object.keys(localStorage),gate:!!document.querySelector('.gu,.gcard')}));
 console.log(JSON.stringify(after));
 ok(after.demoFlag===null,'drapeau démo retiré');
 const rawAfter=await A.evaluate(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=(localStorage.getItem(k)||'').length}return o});
 ok(!Object.keys(rawAfter).some(k=>k.startsWith('demo:')),'espace démo effacé');
 const realKeys=Object.keys(rawBefore).filter(k=>!k.startsWith('demo:')&&k!=='lago-v5-ts');
 ok(realKeys.every(k=>rawAfter[k]===rawBefore[k]||k.includes('sess')||k.includes('rem')||k.includes('lastacc')),'vraies clés inchangées après la démo');
 // les données réelles restent intactes (rechargées depuis IndexedDB)
 await A.waitForTimeout(1000);
 const real1=await A.evaluate(()=>LAGO.api.S.settings.name);
 ok(real1==='Salon Test','vraies données intactes ('+real1+')');
 console.log('erreurs JS',errs.length,errs.slice(0,3));console.log(fails?('ÉCHECS : '+fails):'TOUT OK');await b.close()})();
