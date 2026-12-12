const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();const errs=[];let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
const run=async(nm,w,h)=>{
 const ctx=await b.newContext({locale:'fr-FR',timezoneId:'Europe/Paris',viewport:{width:w,height:h},hasTouch:w<1000});await ctx.clock.install({time:new Date('2026-12-12T14:17:00+01:00')});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(nm+':'+e.message));
 await p.goto(base);await p.waitForSelector('.gw');
 await p.evaluate(()=>{sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1')});
 await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1500);
 await p.evaluate(()=>LAGO.api.go('caisse','cx_vente'));await p.waitForTimeout(900);
 const jp=await p.evaluate(()=>{const A=LAGO.api;const p=A.S.products.filter(x=>x.active&&x.jumper)[0];return {id:p.id,dur:p.dur||60,name:p.name}});
 T(nm+' produit à créneau trouvé',!!jp.id,jp.name);
 let presses=0;
 // Pression 1 : la dalle
 await p.locator(`#main [data-act="add"][data-id="${jp.id}"]`).click();presses++;await p.waitForSelector('.bk-next');
 const nxt=await p.evaluate(()=>{const e=document.querySelector('.bk-next');return {t:e.querySelector('b').textContent,pl:e.querySelector('.bk-np').textContent,d:e.dataset.d,m:+e.dataset.m}});
 console.log(nm,'prochain créneau annoncé',JSON.stringify(nxt));
 const expect=await p.evaluate(({dur})=>{const A=LAGO.api;const t=A.today(),now=A.nowMin();for(const m of A.QS){if(m>now&&A.leftFor(t,m,dur)>=1)return {m,left:A.leftFor(t,m,dur)}}return null},{dur:jp.dur});console.log(nm,'heure simulée',await p.evaluate(()=>new Date().toString()));
 T(nm+' le prochain annoncé = premier départ libre à partir de maintenant',expect&&expect.m===nxt.m,JSON.stringify(expect));
 T(nm+' places restantes affichées exactes',expect&&nxt.pl.startsWith(expect.left+' place'),nxt.pl);
 // Pression 2 : prochain créneau
 await p.locator('.bk-next').click();presses++;await p.waitForTimeout(400);
 const st=await p.evaluate(()=>{const A=LAGO.api,c=A.cart,T=A.totals(c);return {m:c.slotM,d:c.slotDate,j:T.jumpers,ok:A.slotOk(T),modal:!!document.querySelector('.bk-next'),pay:!document.querySelector('.cart [data-act="pay"]').disabled}});
 T(nm+' vente prête en 2 pressions',presses===2&&st.j===1&&st.ok&&st.m===nxt.m&&!st.modal&&st.pay,JSON.stringify(st));
 await p.screenshot({path:`/tmp/refonte2/p1_${nm}_apres2.png`});
 await p.evaluate(()=>document.body.classList.remove('cart-open'));
 // 2e dalle du même produit : ajout direct sur le même départ (1 pression)
 await p.locator(`#main [data-act="add"][data-id="${jp.id}"]`).click();await p.waitForTimeout(300);
 const st2=await p.evaluate(()=>{const A=LAGO.api,T=A.totals(A.cart);return {j:T.jumpers,m:A.cart.slotM,modal:!!document.querySelector('.bk-next')}});
 T(nm+' 2e personne ajoutée au même départ sans fenêtre',st2.j===2&&st2.m===nxt.m&&!st2.modal,JSON.stringify(st2));
 // saturer un départ : le moteur ne doit plus le proposer
 await p.evaluate(()=>LAGO.api.cart.lines.length=0);
 await p.evaluate(()=>{const A=LAGO.api;A.cart.slotM=null;A.render&&0});
 const full=await p.evaluate(({id,dur})=>{const A=LAGO.api,S=A.S,t=A.today(),now=A.nowMin();let m0=null;for(const m of A.QS){if(m>now&&A.leftFor(t,m,dur)>=1){m0=m;break}}
   const cap=S.settings.cap;const left=A.leftFor(t,m0,dur);
   S.sales.push({id:'tstfull',no:'TST',ts:Date.now(),total:0,lines:[],pay:[],vat:{},jumpers:left,dur:dur,slot:t+'|'+m0});
   return {m0,left,cap}},{id:jp.id,dur:jp.dur});
 await p.evaluate(()=>{LAGO.api.cart.lines.length=0;LAGO.api.cart.slotM=null;LAGO.api.route()});await p.waitForTimeout(300);
 await p.locator(`#main [data-act="add"][data-id="${jp.id}"]`).click();await p.waitForSelector('.bk-next');
 const nx2=await p.evaluate(()=>+document.querySelector('.bk-next').dataset.m);
 T(nm+' un départ complet n’est plus proposé',nx2!==full.m0&&nx2>full.m0,`complet ${full.m0}, proposé ${nx2}`);
 // jour suivant : sélection manuelle toujours possible
 await p.locator('[data-act="bk2day"]').nth(1).click();await p.waitForTimeout(200);
 const day2=await p.evaluate(()=>({first:document.querySelector('.bk-next b').textContent,det:document.querySelector('.bk-man').tagName}));
 T(nm+' autre jour : le prochain créneau suit la date choisie',/^\d\d:\d\d$/.test(day2.first),day2.first);
 await p.locator('.bk-man summary').click();await p.waitForTimeout(150);
 const hh=p.locator('.bk-man [data-act="bk2hh"]:not([disabled])').first();await hh.click();
 const mq=p.locator('.bk-man [data-act="bk2m"]:not([disabled])').nth(1);await mq.click();
 await p.locator('[data-act="bkok"]').click();await p.waitForTimeout(300);
 const man=await p.evaluate(()=>{const A=LAGO.api;return {d:A.cart.slotDate,m:A.cart.slotM,ok:A.slotOk(A.totals(A.cart))}});
 T(nm+' sélection manuelle (jour, heure, quart d’heure) conservée',man.d>(await p.evaluate(()=>LAGO.api.today()))&&man.m!=null&&man.ok,JSON.stringify(man));
 await p.screenshot({path:`/tmp/refonte2/p1_${nm}_manuel.png`});
 await ctx.close();
};
await run('pc',1280,800);await run('tab',820,1180);await run('tel',390,844);
console.log(errs.length?'ERREURS JS: '+errs.join(' | '):'aucune erreur JS');console.log(ok?'TOUT OK':'ÉCHECS');await b.close();})();
