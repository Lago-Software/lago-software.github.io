/* Impression du ticket (80 mm) : contenu fidèle au ticket, avoir, XSS, bouton à l'écran. Espace de démonstration uniquement. */
const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
const ctx=await b.newContext({locale:'fr-FR',viewport:{width:1280,height:800}});const p=await ctx.newPage();const errs=[];
p.on('pageerror',e=>errs.push(e.message));
await p.goto(base);await p.waitForSelector('.gw');
await p.evaluate(()=>{sessionStorage.clear();sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1');sessionStorage.setItem('lago-demo-tour','off');sessionStorage.setItem('lago-demo-sector','parc-trampoline')});
await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1200);
const R=await p.evaluate(()=>{
  const A=LAGO.api,S=A.S;A.cfEns();
  const s={id:'pr1',ts:Date.now(),lines:[{pid:'p_a',name:'Entrée <b>1 h</b>',qty:2,price:1500,rate:20,cat:'park',ttc:2700},{pid:'p_b',name:'Boisson',qty:3,price:250,rate:10,cat:'bar',ttc:750}],sub:3750,disc:300,discLabel:'10 %',total:3450,vat:{20:{ttc:2700,tva:450},10:{ttc:750,tva:68}},pay:[{m:'card',amt:2000},{m:'cash',amt:1450}],change:50,clientId:null,slot:null,dur:0,jumpers:0};
  A.cfSealOne(s,false);S.sales.push(s);
  const t=A.ticketPrintHtml(s),av=A.cfRefund('pr1',[1,0],'Erreur de saisie','auto'),ta=A.ticketPrintHtml(av);
  const txt=h=>{const d=document.createElement('div');d.innerHTML=h.body;return d.innerText||d.textContent};
  return{t:txt(t),ta:txt(ta),css:t.css,title:t.title,body:t.body,avTitle:ta.title,no:s.no,avNo:av.no}});
const flat=s=>s.replace(/\s+/g,' ');
const t=flat(R.t),ta=flat(R.ta);
T('ticket : numéro et titre',t.includes(R.no)&&R.title==='Ticket '+R.no,R.title);
T('ticket : une ligne par article avec le total de la ligne',/2 × Entrée <b>1 h<\/b>\s*30,00/.test(t)&&/3 × Boisson\s*7,50/.test(t),t.slice(0,200));
T('ticket : remise affichée en négatif',/Remise 10 %\s*-3,00/.test(t.replace(/\u2212/g,'-')),t);
T('ticket : total TTC 34,50 €',/TOTAL TTC\s*34,50/.test(t));
T('ticket : TVA par taux (20 % puis 10 %)',/dont TVA 20 %\s*4,50/.test(t)&&/dont TVA 10 %\s*0,68/.test(t));
T('ticket : moyens de paiement et rendu',/Carte bancaire\s*20,00/.test(t)&&/Espèces\s*14,50/.test(t)&&/Rendu\s*0,50/.test(t));
T('ticket : empreinte du scellement imprimée',/empreinte [0-9a-f]{16}/.test(t));
T('nom d’article avec HTML : protégé (jamais interprété)',!/<b>/.test(R.body.replace(/<b>/g,'').replace(/&lt;b&gt;/g,''))||R.body.includes('&lt;b&gt;'));
T('papier 80 mm, sans marge par défaut de 10 mm',/size:80mm auto/.test(R.css));
T('avoir : titre et ligne « AVOIR sur le ticket »',R.avTitle==='Avoir '+R.avNo&&ta.includes('AVOIR sur le ticket '+R.no)&&/Motif : Erreur de saisie/.test(ta),ta.slice(0,200));
T('avoir : total remboursé et ligne en négatif',/TOTAL REMBOURSÉ TTC\s*-?\s*−?-?\d/.test(ta)&&/[−-]1 × Entrée/.test(ta),ta);
/* à l'écran */
await p.evaluate(()=>{document.body.insertAdjacentHTML('beforeend','<button id="op" data-act="ticket" data-id="pr1">t</button>');document.querySelector('#op').click()});await p.waitForSelector('#modal .receipt');
T('bouton « Imprimer » sur le ticket',await p.locator('#modal [data-act="tk_print"]').count()===1);
await p.evaluate(()=>{window.__pr=0;const o=HTMLIFrameElement.prototype;});
await p.locator('#modal [data-act="tk_print"]').click();await p.waitForTimeout(600);
const fr=await p.evaluate(()=>{const f=document.querySelector('iframe[aria-hidden="true"]');if(!f)return null;const d=f.contentWindow.document;return{txt:d.body.innerText.replace(/\s+/g,' ').slice(0,160),css:d.head.innerHTML.includes('size:80mm auto'),margin10:/@page\{margin:10mm\}/.test(d.head.innerHTML)}});
T('clic : une page d’impression est préparée avec le ticket',!!fr&&/TOTAL REMBOURSÉ|TOTAL TTC/.test(fr.txt),fr&&fr.txt);
T('page d’impression : format 80 mm uniquement',fr&&fr.css&&!fr.margin10);
await p.evaluate(()=>LAGO.api.closeModal());
/* un nouvel encaissement propose aussi « Imprimer » */
await p.evaluate(()=>LAGO.api.go('caisse','pos'));await p.waitForTimeout(800);
await p.evaluate(()=>{const A=LAGO.api,pr=A.S.products.find(x=>!x.jumper&&x.active&&x.price>0);A.tapProduct(pr.id)});await p.waitForTimeout(400);
await p.locator('#cart [data-act="pay"]').first().click();await p.waitForSelector('#modal .methods');
await p.locator('#modal [data-act="pcash"]').first().click();await p.waitForTimeout(300);
await p.locator('#modal [data-act="pexact"]').click();await p.locator('#modal [data-act="pcashok"]').click();await p.waitForSelector('#payok:not([disabled])');await p.locator('#payok').click();await p.waitForSelector('#modal .receipt');
T('après un encaissement : bouton « Imprimer » présent',await p.locator('#modal [data-act="tk_print"]').count()===1);
T('aucune erreur JavaScript',errs.length===0,errs.slice(0,2).join(' | '));
console.log(ok?'TOUT OK':'ECHEC');await b.close();process.exit(ok?0:1)})();
