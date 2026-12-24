const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();const errs=[];let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
const run=async(nm,w,h,touch)=>{
 const ctx=await b.newContext({locale:'fr-FR',timezoneId:'Europe/Paris',viewport:{width:w,height:h},hasTouch:!!touch});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(nm+':'+e.message));
 await p.goto(base);await p.waitForSelector('.gw');
 await p.evaluate(()=>{sessionStorage.clear();sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1');sessionStorage.setItem('lago-demo-sector','parc-trampoline');sessionStorage.setItem('lago-demo-tour','off')});
 await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1500);
 const ids=await p.evaluate(()=>{const A=LAGO.api;const s=A.S.products.find(x=>/chauss/i.test(x.name)),t=A.S.products.find(x=>x.jumper);return {sock:s.id,ses:t.id,all:A.S.products.filter(x=>x.active).map(x=>x.id)}});
 const goSell=async()=>{await p.evaluate(()=>{document.body.classList.remove('cart-open');LAGO.api.go('caisse','cx_vente')});await p.waitForSelector('#grid .tile');await p.waitForTimeout(400);await p.evaluate(()=>{const b=document.querySelector('[data-tb=opts]'),m=document.getElementById('tillMore');if(b&&m&&!m.classList.contains('open'))b.click()});await p.waitForTimeout(150)};
 const qty=(pid)=>p.evaluate(id=>{const l=LAGO.api.cart.lines.find(x=>x.pid===id);return l?l.qty:0},pid);
 const tile=(id)=>p.locator(`#grid .tile[data-id="${id}"]`);
 const closeCart=()=>p.evaluate(()=>document.body.classList.remove('cart-open'));
 await goSell();
 T(nm+' barre perso présente (Organiser + quantités)',(await p.locator('.pos-tools [data-pp="org"]').count())===1&&(await p.locator('.pos-tools .pos-qk .qk').count())===5);
 T(nm+' attente masquée quand rien à signaler',await p.locator('.pos-held').isHidden());
 // --- quantité
 await p.locator('[data-pp="mul"][data-n="3"]').click();
 T(nm+' ×3 armé',(await p.locator('.qk.on').innerText()).includes('3'));
 await tile(ids.sock).click();await p.waitForTimeout(250);await closeCart();
 T(nm+' ×3 + dalle sans créneau → 3 articles',(await qty(ids.sock))===3);
 T(nm+' le multiplicateur se réarme à ×1',(await p.locator('.qk.on').count())===0);
 await tile(ids.sock).click();await p.waitForTimeout(200);await closeCart();
 T(nm+' dalle suivante : +1 seulement',(await qty(ids.sock))===4);
 // quantité + produit à créneau
 await p.evaluate(()=>{LAGO.api.cart.lines.length=0;LAGO.api.cart.slotM=null;LAGO.api.drawCart()});await closeCart();
 await p.locator('[data-pp="mul"][data-n="5"]').click();await tile(ids.ses).click();await p.waitForSelector('.bk-next');
 T(nm+' ×5 + session → réservation ouverte avec 5 personnes',/5/.test(await p.locator('#modal .bk-quick').innerText().catch(()=>'')+await p.locator('#modal').innerText()));
 await p.locator('.bk-next').click();await p.waitForTimeout(300);await closeCart();
 T(nm+' 5 sessions au ticket',(await qty(ids.ses))===5);
 // --- attente
 T(nm+' ticket en cours : bouton « Mettre en attente » visible',await p.locator('.pos-held .ph-hold').isVisible());
 await p.locator('.pos-held .ph-hold').click();await p.waitForTimeout(300);await closeCart();
 T(nm+' ticket mis en attente, ticket vide',(await qty(ids.ses))===0&&(await p.evaluate(()=>LAGO.api.S.held.length))===1);
 const chipTxt=await p.locator('.pos-held .ph-c').first().innerText();
 T(nm+' ticket en attente visible avec total et heure',/€/.test(chipTxt)&&/art\./.test(chipTxt),chipTxt.replace(/\n/g,' | '));
 await tile(ids.sock).click();await p.waitForTimeout(200);await closeCart();
 await p.locator('.pos-held .ph-c').first().click();await p.waitForTimeout(400);await closeCart();
 T(nm+' reprise du ticket en attente en 1 geste',(await qty(ids.ses))===5);
 T(nm+' le ticket en cours est passé en attente (rien perdu)',(await p.evaluate(()=>LAGO.api.S.held.length))===1&&(await p.evaluate((s)=>LAGO.api.S.held[0].cart.lines.some(l=>l.pid===s),ids.sock)));
 await p.evaluate(()=>{LAGO.api.S.held=[];LAGO.api.cart.lines.length=0;LAGO.api.cart.slotM=null;LAGO.api.drawCart()});await closeCart();
 // --- organiser
 await p.locator('[data-pp="org"]').click();await p.waitForTimeout(200);
 const before=await qty(ids.sock);
 const order0=await p.evaluate(()=>[...document.querySelectorAll('#grid .tile[data-act="add"]')].map(t=>t.dataset.id));
 await tile(order0[1]).click();await p.waitForTimeout(250);
 T(nm+' mode Organiser : toucher une dalle ne l’ajoute pas au ticket',(await qty(order0[1]))===0&&(await p.evaluate(()=>LAGO.api.cart.lines.length))===0);
 T(nm+' dalle choisie + panneau',(await p.locator('#grid .tile.pe-sel').count())===1&&(await p.locator('.pos-org .po-n').innerText()).length>0);
 await p.screenshot({path:`/tmp/refonte2/p4_${nm}_organiser.png`});
 // favori
 await p.locator('[data-pp="fav"]').click();await p.waitForTimeout(250);
 T(nm+' favori ajouté, puce « Favoris » apparue',(await p.locator('#chips .cat',{hasText:'Favoris'}).count())===1&&(await p.evaluate(()=>{const A=LAGO.api,f=A.S.settings.posFav;return Object.values(f)[0].length}))===1);
 // flèche : avancer
 await p.locator('[data-pp="mv"][data-d="-1"]').click();await p.waitForTimeout(250);
 const order1=await p.evaluate(()=>[...document.querySelectorAll('#grid .tile[data-act="add"]')].map(t=>t.dataset.id));
 T(nm+' « Avancer » : la dalle passe devant sa voisine',order1[0]===order0[1]&&order1[1]===order0[0],order1.slice(0,3).join(','));
 await p.locator('[data-pp="mv"][data-d="-1"]').click();await p.waitForTimeout(150);
 T(nm+' « Avancer » en première position : rien ne casse',(await p.evaluate(()=>[...document.querySelectorAll('#grid .tile[data-act="add"]')][0].dataset.id))===order0[1]);
 // taille
 const w0=(await tile(order0[1]).boundingBox()).width;
 await p.locator('[data-pp="w"]').click();await p.waitForTimeout(250);
 const w1=(await tile(order0[1]).boundingBox()).width;
 T(nm+' dalle large : plus large que les autres',w1>w0*1.6,Math.round(w0)+' → '+Math.round(w1));
 // couleur
 await p.locator('[data-pp="col"][data-c="#E5484D"]').click();await p.waitForTimeout(200);
 T(nm+' couleur personnalisée appliquée à la dalle',await p.evaluate(id=>{const t=document.querySelector('#grid .tile[data-id="'+id+'"]');return /#E5484D/i.test(t.getAttribute('style'))&&LAGO.api.prod(id).tcol==='#E5484D'},order0[1]));
 // persistance
 await p.reload();await p.waitForSelector('#demobar');await p.waitForTimeout(1500);await goSell();
 const order2=await p.evaluate(()=>[...document.querySelectorAll('#grid .tile[data-act="add"]')].map(t=>t.dataset.id));
 T(nm+' ordre, taille, couleur et favoris conservés après rechargement',order2[0]===order0[1]&&(await tile(order0[1]).evaluate(t=>t.classList.contains('pe-w2')))&&(await p.locator('#chips .cat',{hasText:'Favoris'}).count())===1);
 await p.locator('#chips .cat',{hasText:'Favoris'}).click();await p.waitForTimeout(250);
 T(nm+' puce Favoris : seulement les favoris',(await p.locator('#grid .tile[data-act="add"]').count())===1);
 // favoris propres à chaque utilisateur
 await p.evaluate(()=>{const A=LAGO.api;A.S.settings.posFav={'quelqu-un-d-autre':['x1']};A.drawChips();A.drawGrid()});
 T(nm+' les favoris d’un autre utilisateur ne sont pas les miens',(await p.locator('#chips .cat',{hasText:'Favoris'}).count())===0||(await p.locator('#grid .tile[data-act="add"]').count())===0);
 await p.evaluate(()=>{const A=LAGO.api;A.S.settings.posFav={};});await p.locator('#chips .cat',{hasText:'Park'}).click();await p.waitForTimeout(200);
 // droits : un non-administrateur ne change ni ordre, ni taille, ni couleur
 await p.evaluate(()=>{window.__isA=LAGO.api.isAdmin;LAGO.api.isAdmin=()=>false});
 await p.evaluate(()=>{const A=LAGO.api;A.drawChips();A.drawGrid()});await goSell();
 await p.locator('[data-pp="org"]').click();await p.waitForTimeout(200);
 await tile(order0[2]).click();await p.waitForTimeout(200);
 T(nm+' non-administrateur : seul le favori est proposé (pas de déplacement, taille, couleur)',(await p.locator('[data-pp="fav"]').count())===1&&(await p.locator('[data-pp="mv"],[data-pp="w"],[data-pp="col"]').count())===0);
 await p.evaluate(()=>{LAGO.api.isAdmin=window.__isA});
 await p.locator('[data-pp="org"]').click().catch(()=>{});
 // glisser-déposer (souris)
 if(!touch){
  await goSell();await p.evaluate(()=>{});if(!(await p.locator('[data-pp="org"][aria-pressed="true"]').count()))await p.locator('[data-pp="org"]').click();await p.waitForTimeout(200);
  await p.evaluate(()=>{const A=LAGO.api;A.S.settings.posLay={ord:[],w:{}};A.drawGrid()});await p.waitForTimeout(200);
  const o=await p.evaluate(()=>[...document.querySelectorAll('#grid .tile[data-act="add"]')].map(t=>t.dataset.id));
  const a=await tile(o[0]).boundingBox(),c=await tile(o[3]).boundingBox();
  await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down();await p.mouse.move(a.x+a.width/2+30,a.y+a.height/2+10,{steps:4});
  await p.mouse.move(c.x+c.width*0.8,c.y+c.height/2,{steps:8});await p.mouse.up();await p.waitForTimeout(300);
  const o2=await p.evaluate(()=>[...document.querySelectorAll('#grid .tile[data-act="add"]')].map(t=>t.dataset.id));
  T(nm+' glisser-déposer : la 1re dalle passe après la 4e',JSON.stringify(o2.slice(0,4))===JSON.stringify([o[1],o[2],o[3],o[0]]),o2.slice(0,4).join(',')+' ← '+o.slice(0,4).join(','));
  T(nm+' glisser-déposer : aucune dalle ajoutée au ticket',(await p.evaluate(()=>LAGO.api.cart.lines.length))===0);
  T(nm+' glisser-déposer : aucun produit perdu ni doublé',JSON.stringify(o2.slice().sort())===JSON.stringify(o.slice().sort()));
  await p.screenshot({path:`/tmp/refonte2/p4_${nm}_glisser.png`});
 }
 await p.evaluate(()=>{LAGO.api.S.settings.posLay={ord:[],w:{}};});
 // --- packs
 await p.evaluate(()=>{document.body.classList.remove('cart-open');LAGO.api.go('gestion','packs')});await p.waitForTimeout(600);
 T(nm+' réglages › Packs : le pack d’exemple est listé',(await p.locator('#sub .ups-r').count())>=1);
 await p.screenshot({path:`/tmp/refonte2/p4_${nm}_packs.png`});
 // nouveau pack sans créneau : 2 chaussettes + 1 autre produit sans créneau
 const other=await p.evaluate(sid=>{const A=LAGO.api;const o=A.S.products.find(x=>x.active&&!x.jumper&&!x.event&&x.id!==sid);return o.id},ids.sock);
 await p.locator('[data-act="pk_new"]').click();await p.waitForSelector('#pkform');
 await p.fill('#pk_name','Goûter');
 const sels=p.locator('#pkform .pk_p');await sels.nth(0).selectOption(ids.sock);await sels.nth(1).selectOption(other);
 await p.locator('#pkform .pk_q').nth(0).fill('2');
 await p.screenshot({path:`/tmp/refonte2/p4_${nm}_packform.png`});
 await p.locator('#pkform [type="submit"]').click();await p.waitForTimeout(400);
 T(nm+' pack « Goûter » créé',await p.evaluate(()=>LAGO.api.S.settings.packs.some(k=>k.name==='Goûter')));
 // pack invalide : deux produits à créneau
 const ses2=await p.evaluate(()=>LAGO.api.S.products.filter(x=>x.active&&x.jumper).slice(0,2).map(x=>x.id));
 if(ses2.length===2){await p.locator('[data-act="pk_new"]').click();await p.waitForSelector('#pkform');await p.fill('#pk_name','Mauvais');
  const s2=p.locator('#pkform .pk_p');await s2.nth(0).selectOption(ses2[0]);await s2.nth(1).selectOption(ses2[1]);await p.locator('#pkform [type="submit"]').click();await p.waitForTimeout(200);
  T(nm+' pack à deux produits à créneau refusé avec un message',(await p.locator('#pk_err').isVisible())&&!(await p.evaluate(()=>LAGO.api.S.settings.packs.some(k=>k.name==='Mauvais'))));await p.evaluate(()=>LAGO.api.closeModal())}
 // caisse : puce Packs, tap
 await goSell();
 T(nm+' puce « Packs » présente',(await p.locator('#chips .cat',{hasText:'Packs'}).count())===1);
 await p.locator('#chips .cat',{hasText:'Packs'}).click();await p.waitForTimeout(250);
 T(nm+' vue Packs : dalles de packs',(await p.locator('#grid .tile.pk').count())>=2);
 await p.screenshot({path:`/tmp/refonte2/p4_${nm}_packs_caisse.png`});
 const priceOf=(id)=>p.evaluate(i=>LAGO.api.prod(i).price,id);
 await p.locator('#grid .tile.pk',{hasText:'Goûter'}).click();await p.waitForTimeout(300);await closeCart();
 const tot1=await p.evaluate(()=>LAGO.api.totals(LAGO.api.cart).total);
 const exp1=2*(await priceOf(ids.sock))+(await priceOf(other));
 T(nm+' pack « Goûter » : lignes ajoutées en 1 geste, aux prix habituels',(await qty(ids.sock))===2&&(await qty(other))===1&&tot1===exp1,tot1+' = '+exp1);
 await p.evaluate(()=>{LAGO.api.cart.lines.length=0;LAGO.api.cart.slotM=null;LAGO.api.drawCart()});await closeCart();
 await p.locator('#grid .tile.pk',{hasText:'Pack groupe'}).click();await p.waitForSelector('.bk-next');
 T(nm+' pack avec session : articles sans créneau déjà au ticket, réservation guidée ouverte',(await qty(ids.sock))===3&&(await qty(ids.ses))===0);
 await p.locator('.bk-next').click();await p.waitForTimeout(350);await closeCart();
 const tot2=await p.evaluate(()=>LAGO.api.totals(LAGO.api.cart).total),exp2=3*(await priceOf(ids.ses))+3*(await priceOf(ids.sock));
 T(nm+' pack groupe : 3 sessions + 3 chaussettes, total = somme des prix, créneau valide',(await qty(ids.ses))===3&&tot2===exp2&&await p.evaluate(()=>LAGO.api.slotOk(LAGO.api.totals(LAGO.api.cart))),tot2+' = '+exp2);
 // suppression d'un pack
 await p.evaluate(()=>{const A=LAGO.api;A.S.settings.packs=A.S.settings.packs.filter(k=>k.name!=='Goûter');A.drawChips();A.drawGrid()});
 T(nm+' pack supprimé : disparaît de la caisse',(await p.locator('#grid .tile.pk',{hasText:'Goûter'}).count())===0);
 // clair / sombre
 await p.evaluate(()=>{document.body.classList.remove('cart-open');LAGO.api.cart.lines.length=0;LAGO.api.drawCart()});
 await p.evaluate(()=>{document.documentElement.setAttribute('data-theme','dark')});await goSell();await p.locator('#chips .cat',{hasText:'Park'}).click();await p.waitForTimeout(250);
 await p.locator('[data-pp="org"]').click();await p.waitForTimeout(200);await p.locator('#grid .tile[data-act="add"]').nth(1).click();await p.waitForTimeout(200);
 await p.screenshot({path:`/tmp/refonte2/p4_${nm}_sombre.png`});
 await ctx.close();
};
await run('pc',1280,800,false);await run('tab',820,1100,true);await run('tel',390,844,true);
console.log(errs.length?'ERREURS JS: '+[...new Set(errs)].join(' | '):'aucune erreur JS');console.log(ok?'TOUT OK':'ÉCHECS');await b.close();})();
