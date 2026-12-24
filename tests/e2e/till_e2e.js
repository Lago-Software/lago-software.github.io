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
 T('outils de caisse conservés (plein écran, Rush…) mais rangés dans « Options »',await p.locator('.pos-tools [data-pt="rush"]').count()===1&&!(await p.locator('.pos-tools').isVisible()));
 T('barre de recherche générale (Ctrl+K, cloche) conservée',await p.locator('#gbar').isVisible());
 T('menu de gauche en mode compact pendant la vente (tablette)',await p.evaluate(()=>document.body.classList.contains('navmini')));
 const lay=await p.evaluate(()=>{const g=document.querySelector('#grid'),cb=document.querySelector('#cbar'),cg=g.getBoundingClientRect(),cc=cb.getBoundingClientRect();return{gridScrolls:g.scrollHeight>g.clientHeight+4,cbarBelowGrid:cc.top>=cg.bottom-1,cbarInScreen:cc.bottom<=innerHeight+1,pageFits:document.documentElement.scrollHeight<=innerHeight+((document.querySelector('#demobar')||{}).offsetHeight||0)+4,over:getComputedStyle(g).overflowY}});
 T('écran fixe : la grille défile seule, la barre de fonctions reste en bas',lay.gridScrolls&&lay.cbarBelowGrid&&lay.cbarInScreen&&lay.pageFits,JSON.stringify(lay));
 T('une seule ligne de catégories sans retour à la ligne',await p.evaluate(()=>{const c=document.querySelector('#chips');return getComputedStyle(c).flexWrap==='nowrap'}));
 T('pas de bouton « Payer » en double dans la barre du bas',await p.locator('#cbar .go').isHidden());
 T('ticket vide : pas de ligne « Ajouter un client » ni de lien remise',!(await p.locator('#cart .pick').first().isVisible().catch(()=>false)));
 T('heure affichée',/^\d\d:\d\d$/.test(await p.locator('#tbClock').textContent()));
 const keysEmpty=await p.$$eval('.till-keys .tk',e=>e.map(x=>x.disabled));
 T('touches Espèces/Carte présentes, grisées sur ticket vide',keysEmpty.length===2&&keysEmpty.every(Boolean),keysEmpty.join(','));
 await add(p,'Accompagnateur');
 const keys=await p.$$eval('.till-keys .tk',e=>e.map(x=>x.disabled));
 T('touches actives dès qu’il y a un article',keys.every(x=>!x),keys.join(','));
 /* barre de fonctions : Remise ouvre les remises (et le code promo), Client ouvre le choix du client */
 await p.click('#cbar [data-act="tdisc"]');await p.waitForTimeout(300);
 T('Remise (barre du bas) : les remises s’affichent dans le ticket',await p.locator('#cart .tot .disc').isVisible());
 await p.click('#cbar [data-act="tdisc"]');await p.waitForTimeout(300);
 T('Remise : se referme',await p.locator('#cart .tot .disc').count()===0);
 await p.click('#cbar [data-act="pickclient"]');await p.waitForTimeout(400);
 T('Client (barre du bas) : le choix du client s’ouvre',await p.locator('#modal').getAttribute('class').then(()=>p.locator('#modal h2').first().isVisible()));
 await p.click('#modal [data-act="close"]').catch(()=>p.keyboard.press('Escape'));await p.waitForTimeout(300);
 /* Entrée dans la recherche : ajoute le produit quand il est seul (lecteur de codes-barres ou clavier) */
 const nl=await p.evaluate(()=>LAGO.api.cart.lines.length);
 await p.fill('#q','Accompagnateur');await p.waitForTimeout(250);
 const oneTile=await p.locator('#grid .tile[data-act="add"]').count();
 await p.press('#q','Enter');await p.waitForTimeout(350);
 const q1=await p.evaluate(()=>({qty:(LAGO.api.cart.lines.find(l=>/Accompagnateur/.test(LAGO.api.S.products.find(x=>x.id===l.pid).name))||{}).qty,val:document.querySelector('#q').value}));
 T('Entrée dans la recherche : ajoute le produit unique et vide le champ',oneTile===1&&q1.qty===2&&q1.val==='',JSON.stringify({oneTile,...q1}));
 await p.evaluate(()=>{const q=document.querySelector('#q');q.value='';q.dispatchEvent(new Event('input',{bubbles:true}))});await p.waitForTimeout(200);
 await p.click('#cart [data-act="qty"][data-d="-1"]');await p.waitForTimeout(300);
 /* menu Options : ouvre les outils ; un multiplicateur actif reste visible menu fermé */
 await p.click('[data-tb="opts"]');await p.waitForTimeout(300);
 T('Options : les outils (Rush, Organiser, quantités) apparaissent',await p.locator('.pos-tools [data-pt="rush"]').isVisible()&&await p.locator('#tillMore [data-pp="mul"][data-n="3"]').isVisible());
 await p.click('#tillMore [data-pp="mul"][data-n="3"]');await p.waitForTimeout(250);
 await p.click('[data-tb="opts"]');await p.waitForTimeout(250);
 T('Options fermé : le multiplicateur ×3 reste affiché sur le bouton',(await p.locator('.tb-mul').isVisible())&&(await p.locator('.tb-mul').textContent()).trim()==='×3');
 await p.click('[data-tb="opts"]');await p.click('#tillMore [data-pp="mul"][data-n="3"]');await p.waitForTimeout(250);   /* ×3 de nouveau désactivé */
 await p.click('[data-tb="opts"]');await p.waitForTimeout(200);
 T('multiplicateur retiré : plus d’indicateur',!(await p.locator('.tb-mul').isVisible()));
 const geo=await p.evaluate(()=>{const t=document.querySelector('.tot .r.big').getBoundingClientRect(),k=document.querySelector('.till-keys').getBoundingClientRect(),pay=document.querySelector('.btn-pay').getBoundingClientRect();return{totBottom:t.bottom,keysBottom:k.bottom,payBottom:pay.bottom,vh:innerHeight}});
 T('total, touches et « Encaisser » visibles sans défiler',geo.payBottom<=geo.vh+1,JSON.stringify(geo));
 T('ticket : « Accompagnateur » tient sur une ligne (pas de coupure en milieu de mot)',await p.evaluate(()=>{const n=[...document.querySelectorAll('#cart .cl-n')].find(e=>/Accompagnateur/.test(e.textContent)),r=document.createRange();r.selectNodeContents(n);return r.getClientRects().length===1}));
 const lcd=await p.evaluate(()=>{const e=document.querySelector('.tot .r.big>span:last-child'),c=getComputedStyle(e),bg=getComputedStyle(document.querySelector('.tot .r.big')).backgroundColor;const L=s=>{const m=s.match(/[\d.]+/g).map(Number);const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])};const a=L(c.webkitTextFillColor),b=L(bg),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);return{fill:c.webkitTextFillColor,bg,contraste:Math.round(k*10)/10,txt:e.textContent.trim()}});
 T('total lisible : chiffres foncés sur fond clair, contraste ≥ 7, ni transparent ni vert fluo',lcd.contraste>=7&&lcd.fill!=='rgba(0, 0, 0, 0)'&&lcd.fill!=='rgb(124, 255, 178)',JSON.stringify(lcd));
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
 await p.click('[data-tb="opts"]');await p.waitForTimeout(200);
 await p.click('#tillMore [data-tb="snd"]');await p.waitForTimeout(700);
 T('Sons : coupés et retenus',await p.evaluate(()=>localStorage.getItem('lago-pos-snd'))==='0'&&(await p.getAttribute('#tillMore [data-tb="snd"]','aria-pressed'))==='false');
 T('le ticket survit au rechargement de l’écran',await p.evaluate(()=>LAGO.api.cart.lines.length)===1);
 await p.click('#tillMore [data-tb="snd"]');await p.waitForTimeout(500);
 /* look classique */
 await p.click('#tillMore [data-tb="look"]');await p.waitForTimeout(800);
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

/* ---------- iPad : paysage (1024×768) et portrait (820×1180) ---------- */
for(const [nm,w,h] of [['iPad paysage',1024,768],['iPad portrait',820,1180]]){
 const ctx=await b.newContext({locale:'fr-FR',viewport:{width:w,height:h},isMobile:true,hasTouch:true});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(e.message));
 await boot(p);
 await p.evaluate(()=>{const A=LAGO.api;for(const n of ['Accompagnateur','Pass 10','Eau 50'])A.tapProduct(A.S.products.find(x=>x.name.indexOf(n)===0).id)});await p.waitForTimeout(500);
 const g=await p.evaluate(()=>{const r=s=>{const e=document.querySelector(s);if(!e)return null;const b=e.getBoundingClientRect();return{t:b.top,b:b.bottom,l:b.left,r:b.right,h:b.height}};const nav=document.querySelector('.mnav,#mnav'),nt=nav&&getComputedStyle(nav).position==='fixed'&&nav.offsetHeight?nav.getBoundingClientRect().top:innerHeight;return{vh:innerHeight,navTop:nt,keys:r('.till-keys .tk'),pay:r('.btn-pay'),cbar:r('#cbar'),grid:r('#grid'),cart:r('.pos>.cart'),sw:document.documentElement.scrollWidth,iw:innerWidth,cols:getComputedStyle(document.querySelector('#grid')).gridTemplateColumns.split(' ').length}});
 T(nm+' : touches de paiement hautes (≥ 64 px) et dans l’écran',g.keys&&g.keys.h>=64&&g.pay.b<=g.navTop+1,JSON.stringify({kh:g.keys&&g.keys.h,payB:g.pay&&g.pay.b,navTop:g.navTop}));
 T(nm+' : barre de fonctions visible au-dessus du menu du bas',g.cbar&&g.cbar.b<=g.navTop+1&&g.cbar.h>=50,JSON.stringify(g.cbar));
 T(nm+' : pas de défilement horizontal',g.sw<=g.iw+1,g.sw+'/'+g.iw);
 T(nm+' : noms du ticket sans coupure en milieu de mot',await p.evaluate(()=>[...document.querySelectorAll('#cart .cl-n')].every(n=>{const r=document.createRange();r.selectNodeContents(n);return r.getClientRects().length===1})));
 T(nm+' : au moins 3 colonnes de produits',g.cols>=3,String(g.cols));
 await p.locator('.till-keys [data-tk="card"]').tap();await p.waitForTimeout(500);
 T(nm+' : touche Carte au toucher',(await p.locator('#modal .prow2 .pm').allTextContents()).join('|')==='Carte bancaire');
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
