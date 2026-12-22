/* Look « vraie caisse » (v176) : barre de caisse, afficheur du total, touches Espèces/Carte qui ouvrent le vrai encaissement, sons, retour au look classique */
const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();const errs=[];let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
const boot=async(p)=>{await p.goto(base);await p.waitForSelector('.gw');
  await p.evaluate(()=>{sessionStorage.clear();sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1');sessionStorage.setItem('lago-demo-tour','off');sessionStorage.setItem('lago-demo-sector','parc-trampoline')});
  await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1200);
  await p.evaluate(()=>{LAGO.api.go('caisse','pos')});await p.waitForTimeout(900)};
const add=async(p,name)=>{await p.locator('#grid .tile',{hasText:name}).first().click({force:true});await p.waitForTimeout(350)};
const nSales=p=>p.evaluate(()=>LAGO.api.S.sales.length);

/* ---------- tablette ---------- */
{const ctx=await b.newContext({locale:'fr-FR',viewport:{width:1280,height:800}});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|ERR_/.test(m.text()))errs.push(m.text())});
 await boot(p);
 T('look caisse actif',await p.evaluate(()=>document.body.classList.contains('till')));
 T('barre de caisse en tête des produits',await p.locator('.pos>section>.till-bar').count()===1);
 T('titre de page masqué',!(await p.locator('#main>header.top').isVisible()));
 T('outils de caisse conservés (plein écran, Rush…)',await p.locator('.pos-tools [data-pt="rush"]').count()===1);
 T('heure affichée',/^\d\d:\d\d$/.test(await p.locator('#tbClock').textContent()));
 const keysEmpty=await p.$$eval('.till-keys .tk',e=>e.map(x=>x.disabled));
 T('touches Espèces/Carte présentes, grisées sur ticket vide',keysEmpty.length===2&&keysEmpty.every(Boolean),keysEmpty.join(','));
 await add(p,'Accompagnateur');
 const keys=await p.$$eval('.till-keys .tk',e=>e.map(x=>x.disabled));
 T('touches actives dès qu’il y a un article',keys.every(x=>!x),keys.join(','));
 const geo=await p.evaluate(()=>{const t=document.querySelector('.tot .r.big').getBoundingClientRect(),k=document.querySelector('.till-keys').getBoundingClientRect(),pay=document.querySelector('.btn-pay').getBoundingClientRect();return{totBottom:t.bottom,keysBottom:k.bottom,payBottom:pay.bottom,vh:innerHeight}});
 T('total, touches et « Encaisser » visibles sans défiler',geo.payBottom<=geo.vh+1,JSON.stringify(geo));
 const lcd=await p.evaluate(()=>{const e=document.querySelector('.tot .r.big>span:last-child'),c=getComputedStyle(e);return{fill:c.webkitTextFillColor,color:c.color,txt:e.textContent.trim()}});
 T('afficheur lisible (chiffres vert clair, pas transparents)',lcd.fill==='rgb(124, 255, 178)',JSON.stringify(lcd));
 /* Espèces → la fenêtre d'encaissement habituelle, directement sur le pavé des espèces */
 const n0=await nSales(p),tot=await p.evaluate(()=>document.querySelector('.tot .r.big>span:last-child').textContent.trim());
 await p.click('.till-keys [data-tk="cash"]');await p.waitForTimeout(500);
 T('Espèces : pavé des espèces ouvert d’un seul toucher',(await p.locator('#modal h2').first().textContent()).trim()==='Espèces'&&await p.locator('#modal .kp').count()===1);
 T('Espèces : le montant à encaisser est celui du ticket',(await p.locator('#modal .cc .num').first().textContent()).trim()===tot,tot);
 await p.click('#modal [data-act="pexact"]');await p.click('#modal [data-act="pcashok"]');await p.waitForTimeout(300);
 await p.click('#payok');await p.waitForTimeout(700);
 T('Espèces : vente enregistrée',await nSales(p)===n0+1&&await p.locator('#modal .success').count()===1);
 await p.click('#modal [data-act="close"]');await p.waitForTimeout(500);
 T('ticket vidé après la vente',await p.evaluate(()=>LAGO.api.cart.lines.length)===0);
 /* Carte */
 await add(p,'Accompagnateur');
 await p.click('.till-keys [data-tk="card"]');await p.waitForTimeout(500);
 T('Carte : paiement par carte posé sur le total',(await p.locator('#modal .prow2 .pm').allTextContents()).join('|')==='Carte bancaire'&&await p.locator('#payok').count()===1,(await p.locator('#modal .prow2 .pm').allTextContents()).join('|'));
 await p.click('#modal [data-act="close"]');await p.waitForTimeout(400);
 T('Carte : fermer sans terminer ne vend rien',await nSales(p)===n0+1);
 /* « Encaisser » habituel toujours là et fonctionnel */
 await p.click('#cart .btn-pay');await p.waitForTimeout(400);
 T('bouton « Encaisser » habituel : choix des moyens',await p.locator('#modal .methods .meth').count()>=2);
 await p.click('#modal [data-act="close"]');await p.waitForTimeout(300);
 /* sons */
 await p.click('[data-tb="snd"]');await p.waitForTimeout(700);
 T('Sons : coupés et retenus',await p.evaluate(()=>localStorage.getItem('lago-pos-snd'))==='0'&&(await p.getAttribute('[data-tb="snd"]','aria-pressed'))==='false');
 T('le ticket survit au rechargement de l’écran',await p.evaluate(()=>LAGO.api.cart.lines.length)===1);
 await p.click('[data-tb="snd"]');await p.waitForTimeout(500);
 /* look classique */
 await p.click('[data-tb="look"]');await p.waitForTimeout(800);
 T('Look classique : ancien affichage (titre de page, pas de touches)',!(await p.evaluate(()=>document.body.classList.contains('till')))&&await p.locator('#main>header.top').isVisible()&&await p.locator('.till-keys').count()===0);
 T('Look classique : bouton pour revenir',await p.locator('.till-bar.till-off [data-tb="look"]').count()===1);
 T('Look classique : outils de caisse à leur place',await p.locator('#main>.pos-tools').count()===1);
 await p.click('.till-off [data-tb="look"]');await p.waitForTimeout(800);
 T('retour au look caisse',await p.evaluate(()=>document.body.classList.contains('till'))&&await p.locator('.till-keys').count()===1);
 /* hors ligne */
 await ctx.setOffline(true);await p.evaluate(()=>window.dispatchEvent(new Event('offline')));await p.waitForTimeout(300);
 T('hors ligne : avertissement visible',await p.locator('#tbSt').isVisible());
 await ctx.setOffline(false);await p.evaluate(()=>window.dispatchEvent(new Event('online')));await p.waitForTimeout(300);
 T('retour en ligne : avertissement masqué',!(await p.locator('#tbSt').isVisible()));
 await ctx.close()}

/* ---------- téléphone ---------- */
{const ctx=await b.newContext({locale:'fr-FR',viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(e.message));
 await boot(p);
 T('téléphone : barre de caisse',await p.locator('.till-bar').isVisible());
 /* sur téléphone la barre du ticket recouvre les dalles du bas : on ajoute par l'API, comme un toucher */
 await p.evaluate(()=>{const A=LAGO.api,pr=A.S.products.find(x=>/Accompagnateur/.test(x.name));A.tapProduct(pr.id)});await p.waitForTimeout(400);
 await p.evaluate(()=>document.body.classList.add('cart-open'));await p.waitForTimeout(500);
 const vis=await p.evaluate(()=>{const r=e=>{const x=document.querySelector(e);if(!x)return null;const b=x.getBoundingClientRect();return{top:b.top,bottom:b.bottom}};return{keys:r('.till-keys'),pay:r('.btn-pay'),vh:innerHeight}});
 T('téléphone : touches et « Encaisser » dans l’écran',vis.keys&&vis.pay&&vis.pay.bottom<=vis.vh+1&&vis.keys.top>0,JSON.stringify(vis));
 const n0=await nSales(p);
 await p.click('.till-keys [data-tk="cash"]');await p.waitForTimeout(500);
 await p.click('#modal [data-act="pexact"]');await p.click('#modal [data-act="pcashok"]');await p.waitForTimeout(300);
 await p.click('#payok');await p.waitForTimeout(700);
 T('téléphone : Espèces → vente enregistrée',await nSales(p)===n0+1);
 await ctx.close()}

T('aucune erreur de page',errs.length===0,errs.join(' | ').slice(0,200));
await b.close();console.log(ok?'TOUT OK':'ECHEC');process.exit(ok?0:1)})();
