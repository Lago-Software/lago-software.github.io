const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();const errs=[];let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
const run=async(nm,w,h)=>{
 const ctx=await b.newContext({locale:'fr-FR',timezoneId:'Europe/Paris',viewport:{width:w,height:h},hasTouch:w<1000});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(nm+':'+e.message));
 await p.goto(base);await p.waitForSelector('.gw');
 await p.evaluate(()=>{sessionStorage.clear();sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1');sessionStorage.setItem('lago-demo-sector','parc-trampoline');sessionStorage.setItem('lago-demo-tour','off')});
 await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1500);
 const info=await p.evaluate(()=>{const A=LAGO.api,u=A.S.settings.upsell,r=u.rules[0];return {n:u.rules.length,trig:A.prod(r.trig.pid).name,sug:A.prod(r.sug.pid).name,sid:r.sug.pid,tid:r.trig.pid}});
 T(nm+' règle d’exemple présente dans la démo',info.n===1,JSON.stringify(info));
 const cartQty=(pid)=>p.evaluate(id=>{const l=LAGO.api.cart.lines.find(x=>x.pid===id);return l?l.qty:0},pid);
 const addSessions=async(n)=>{await p.evaluate(()=>LAGO.api.go('caisse','cx_vente'));await p.waitForTimeout(500);
   await p.locator(`#main [data-act="add"][data-id="${info.tid}"]`).click();await p.waitForSelector('.bk-next');
   for(let i=1;i<n;i++)await p.locator('[data-act="bk2q"][data-d="1"]').click();
   await p.locator('.bk-next').click();await p.waitForTimeout(400)};
 await addSessions(2);
 T(nm+' 2 sessions : pas de suggestion',(await p.locator('.ups').count())===0);
 await p.evaluate(()=>{document.body.classList.remove('cart-open');LAGO.api.cart.lines.length=0;LAGO.api.drawCart()});
 await p.evaluate(()=>{const A=LAGO.api;A.cart.slotM=null});
 await addSessions(3);
 const ban=await p.evaluate(()=>{const e=document.querySelector('.ups');return e?e.innerText.replace(/\n/g,' | '):null});
 T(nm+' 3 sessions : suggestion affichée',!!ban&&/Proposer 3 ×/.test(ban),ban);
 T(nm+' rien n’est ajouté automatiquement',(await cartQty(info.sid))===0);
 await p.screenshot({path:`/tmp/refonte2/p3_${nm}_suggestion.png`});
 await p.locator('[data-act="up_add"]').first().click();await p.waitForTimeout(300);
 T(nm+' « Ajouter » : 3 articles ajoutés après validation',(await cartQty(info.sid))===3);
 T(nm+' la suggestion disparaît une fois acceptée',(await p.locator('.ups').count())===0);
 // ignorer
 await p.evaluate(()=>{LAGO.api.cart.lines.length=0;LAGO.api.cart.upDismiss=[];LAGO.api.cart.slotM=null;LAGO.api.drawCart()});await p.evaluate(()=>document.body.classList.remove('cart-open'));
 await addSessions(3);await p.locator('[data-act="up_no"]').first().click();await p.waitForTimeout(250);
 T(nm+' « Ignorer » masque la suggestion pour ce ticket',(await p.locator('.ups').count())===0&&(await cartQty(info.sid))===0);
 // réglages
 await p.evaluate(()=>{document.body.classList.remove('cart-open');LAGO.api.go('gestion','upsell')});await p.waitForTimeout(600);
 const lst=await p.locator('.ups-r').count();T(nm+' réglages : la règle est listée',lst===1);
 await p.screenshot({path:`/tmp/refonte2/p3_${nm}_reglages.png`});
 await p.locator('[data-up="tog"]').uncheck();await p.waitForTimeout(250);
 const off=await p.evaluate(()=>LAGO.api.S.settings.upsell.rules[0].on);T(nm+' règle désactivable',off===false);
 await p.locator('[data-up="tog"]').check();await p.waitForTimeout(200);
 // nouvelle règle par le formulaire : catégorie bar, à partir de 2, propose 1 article fixe
 await p.locator('[data-act="up_new"]').click();await p.waitForSelector('#upform');
 await p.selectOption('#up_tk','cat');await p.selectOption('#up_tcat','park');await p.fill('#up_min','2');
 const o=await p.evaluate(()=>{const s=document.querySelector('#up_spid');return [...s.options].filter(x=>x.value).slice(0,1).map(x=>x.value)[0]});
 await p.selectOption('#up_spid',o);await p.selectOption('#up_mode','fixed');await p.fill('#up_n','1');
 await p.locator('.up_day[value="6"]').check();
 await p.screenshot({path:`/tmp/refonte2/p3_${nm}_formulaire.png`});
 await p.locator('#upform [type="submit"]').click();await p.waitForTimeout(400);
 T(nm+' nouvelle règle enregistrée (jours : samedi)',await p.evaluate(()=>{const r=LAGO.api.S.settings.upsell.rules;return r.length===2&&JSON.stringify(r[1].days)==='[6]'&&r[1].trig.cat==='park'}));
 await p.reload();await p.waitForSelector('#demobar');await p.waitForTimeout(1500);
 T(nm+' règles conservées après rechargement',await p.evaluate(()=>LAGO.api.S.settings.upsell.rules.length===2));
 // système désactivé
 await p.evaluate(()=>LAGO.api.go('gestion','upsell'));await p.waitForTimeout(500);await p.locator('[data-up="global"]').uncheck();await p.waitForTimeout(250);
 await p.evaluate(()=>{LAGO.api.cart.lines.length=0;LAGO.api.cart.slotM=null});await addSessions(3);
 T(nm+' système désactivé : aucune suggestion',(await p.locator('.ups').count())===0);
 await ctx.close();
};
await run('pc',1280,800);await run('tel',390,844);
console.log(errs.length?'ERREURS JS: '+[...new Set(errs)].join(' | '):'aucune erreur JS');console.log(ok?'TOUT OK':'ÉCHECS');await b.close();})();
