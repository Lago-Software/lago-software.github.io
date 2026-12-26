/* Code-barres (v177) : champ dans la fiche produit, refus des doublons, scan rapide à la caisse (hors champ, dans la recherche), code inconnu, produit masqué, fenêtre ouverte */
const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();const errs=[];let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
const boot=async(p)=>{await p.goto(base);await p.waitForSelector('.gw');
  await p.evaluate(()=>{sessionStorage.clear();sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1');sessionStorage.setItem('lago-demo-tour','off');sessionStorage.setItem('lago-demo-sector','parc-trampoline')});
  await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1200)};
const nLines=p=>p.evaluate(()=>LAGO.api.cart.lines.reduce((s,l)=>s+(l.qty||1),0));
const toastTxt=p=>p.evaluate(()=>document.querySelector('#toast').textContent);
/* simule une douchette : touches espacées de 8 ms puis Entrée, sans cliquer dans un champ */
const scan=async(p,code)=>{await p.keyboard.type(code,{delay:8});await p.keyboard.press('Enter');await p.waitForTimeout(300)};
const ctx=await b.newContext({locale:'fr-FR',viewport:{width:1280,height:800}});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|ERR_/.test(m.text()))errs.push(m.text())});
await boot(p);
T('module code-barres chargé',await p.evaluate(()=>typeof window.LagoScan==='object'&&typeof LagoScan.find==='function'));

/* ---------- fiche produit ---------- */
await p.evaluate(()=>LAGO.api.go('gestion','produits'));await p.waitForTimeout(700);
const ids=await p.evaluate(()=>{const f=n=>LAGO.api.S.products.find(x=>x.name===n);return{eau:f('Eau 50 cl')&&f('Eau 50 cl').id,acc:f('Accompagnateur')&&f('Accompagnateur').id}});
T('produits de démo trouvés',!!ids.eau&&!!ids.acc,JSON.stringify(ids));
await p.locator(`[data-act="editprod"][data-id="${ids.eau}"]`).click();await p.waitForSelector('#pform');
T('champ « Code-barres » dans la fiche produit',await p.locator('#pbc').count()===1);
await p.locator('#pbc').fill('3760020507350');
await p.locator('#pbc').press('Enter');await p.waitForTimeout(250);
T('Entrée dans le champ (douchette) ne valide pas la fiche',await p.locator('#pform').count()===1);
await p.locator('#pform button[type=submit]').click();await p.waitForTimeout(500);
T('code enregistré sur le produit',await p.evaluate(id=>LAGO.api.S.products.find(x=>x.id===id).bc,ids.eau)==='3760020507350');
T('code visible dans la liste des produits',(await p.locator(`[data-act="editprod"][data-id="${ids.eau}"]`).textContent()).includes('3760020507350'));
/* norme : clé de contrôle, caractères, aide en direct */
await p.locator(`[data-act="editprod"][data-id="${ids.acc}"]`).click();await p.waitForSelector('#pform');
await p.locator('#pbc').fill('4006381333930');
T('aide en direct : clé fausse signalée avec la clé attendue',/Clé de contrôle incorrecte.*1/.test(await p.locator('#pbcHint').textContent()),await p.locator('#pbcHint').textContent());
await p.locator('#pform button[type=submit]').click();await p.waitForTimeout(400);
T('clé de contrôle fausse : enregistrement refusé',await p.locator('#pform').count()===1&&/Clé de contrôle/.test(await toastTxt(p))&&await p.evaluate(id=>!LAGO.api.S.products.find(x=>x.id===id).bc,ids.acc),await toastTxt(p));
await p.locator('#pbc').fill('4006381333931');
T('aide en direct : EAN-13 valide',/EAN-13 valide/.test(await p.locator('#pbcHint').textContent()));
await p.locator('#pbc').fill('&é"\'(');
T('caractères d’un clavier mal réglé refusés',(await p.locator('#pbcHint').textContent()).includes('Caractères non admis'));
await p.locator('#pform button[type=submit]').click();await p.waitForTimeout(400);
T('caractères non admis : enregistrement refusé',await p.locator('#pform').count()===1);
await p.locator('#pbc').fill('INT-001');
T('aide en direct : code interne accepté',/Code interne/.test(await p.locator('#pbcHint').textContent()));
await p.locator('#pform button[type=submit]').click();await p.waitForTimeout(500);
T('code interne alphanumérique enregistré',await p.evaluate(id=>LAGO.api.S.products.find(x=>x.id===id).bc,ids.acc)==='INT-001');
/* doublon refusé */
await p.locator(`[data-act="editprod"][data-id="${ids.acc}"]`).click();await p.waitForSelector('#pform');
await p.locator('#pbc').fill('03760020507350');
await p.locator('#pform button[type=submit]').click();await p.waitForTimeout(400);
T('doublon refusé : la fiche reste ouverte avec un message',await p.locator('#pform').count()===1&&/déjà celui de/.test(await toastTxt(p)),await toastTxt(p));
T('doublon refusé : l’ancien code reste inchangé',await p.evaluate(id=>LAGO.api.S.products.find(x=>x.id===id).bc,ids.acc)==='INT-001');
await p.locator('#pbc').fill(' 4006381333931 ');
await p.locator('#pform button[type=submit]').click();await p.waitForTimeout(500);
T('espaces retirés à l’enregistrement',await p.evaluate(id=>LAGO.api.S.products.find(x=>x.id===id).bc,ids.acc)==='4006381333931');
/* vider le code */
await p.locator(`[data-act="editprod"][data-id="${ids.acc}"]`).click();await p.waitForSelector('#pform');
T('le champ se pré-remplit avec le code existant',await p.locator('#pbc').inputValue()==='4006381333931');
await p.locator('#pbc').fill('');await p.locator('#pform button[type=submit]').click();await p.waitForTimeout(500);
T('code vidé = produit sans code',await p.evaluate(id=>!('bc' in LAGO.api.S.products.find(x=>x.id===id))||LAGO.api.S.products.find(x=>x.id===id).bc===undefined,ids.acc));
await p.locator(`[data-act="editprod"][data-id="${ids.acc}"]`).click();await p.waitForSelector('#pform');
await p.locator('#pbc').fill('4006381333931');await p.locator('#pform button[type=submit]').click();await p.waitForTimeout(500);

/* ---------- caisse ---------- */
await p.evaluate(()=>LAGO.api.go('caisse','pos'));await p.waitForTimeout(900);
T('ticket vide au départ',await nLines(p)===0);
await scan(p,'3760020507350');
T('scan rapide (curseur nulle part) : Eau 50 cl ajoutée',await nLines(p)===1&&await p.evaluate(()=>LAGO.api.cart.lines[0].pid)===ids.eau);
await scan(p,'3760020507350');
T('second scan : quantité 2',await nLines(p)===2);
await scan(p,'4006381333931');
T('autre code : Accompagnateur ajouté',await nLines(p)===3);
T('un scan ne laisse pas la recherche remplie',await p.locator('#q').inputValue()==='');
/* code inconnu */
const before=await nLines(p);
await scan(p,'9780306406157');
T('code inconnu : rien ajouté',await nLines(p)===before);
T('code inconnu : message',/inconnu/i.test(await toastTxt(p)),await toastTxt(p));
/* code lu de travers (clé de contrôle fausse) : on demande de rescanner */
await scan(p,'9999999999999');
T('code mal lu (clé fausse) : rien ajouté + « scannez à nouveau »',await nLines(p)===before&&/mal lu/i.test(await toastTxt(p)),await toastTxt(p));
/* préfixe de symbologie AIM et fin « Tab » */
await p.keyboard.type(']E03760020507350',{delay:8});await p.keyboard.press('Enter');await p.waitForTimeout(300);
T('préfixe AIM ]E0 ignoré : produit ajouté',await nLines(p)===before+1);
await p.keyboard.type('3760020507350',{delay:8});await p.keyboard.press('Tab');await p.waitForTimeout(300);
T('douchette qui finit par Tab : produit ajouté',await nLines(p)===before+2);
/* douchette QWERTY sur clavier AZERTY : touches « &é"\'( » à la place des chiffres */
await p.evaluate(()=>{const K=[['&','Digit3'],['é','Digit7'],['"','Digit6'],['à','Digit0'],['à','Digit0'],['é','Digit2'],['à','Digit0'],["(",'Digit5'],['à','Digit0'],['é','Digit7'],['&','Digit3'],["(",'Digit5'],['à','Digit0']];
  K.forEach(([key,code])=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key,code,bubbles:true,cancelable:true})));
  document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true,cancelable:true}))});await p.waitForTimeout(300);
T('clavier AZERTY mal réglé : le produit est quand même reconnu',await nLines(p)===before+3,await nLines(p));
const before2=await nLines(p);
/* frappe humaine lente = pas un scan */
await p.keyboard.type('4006',{delay:250});await p.keyboard.press('Enter');await p.waitForTimeout(300);
T('frappe lente hors champ : pas de scan',await nLines(p)===before2);
/* dans la recherche */
await p.locator('#q').click();await p.keyboard.type('3760020507350',{delay:8});await p.keyboard.press('Enter');await p.waitForTimeout(350);
T('scan avec le curseur dans la recherche : ajouté et recherche vidée',await nLines(p)===before2+1&&await p.locator('#q').inputValue()==='');
await p.locator('#q').fill('4006381333931');await p.waitForTimeout(250);
T('le code tapé dans la recherche filtre la grille sur le produit',await p.locator('#grid .tile').count()===1);
await p.locator('#q').press('Enter');await p.waitForTimeout(350);
T('code tapé à la main puis Entrée : ajouté',await nLines(p)===before2+2&&await p.locator('#q').inputValue()==='');
await p.locator('#q').fill('Eau gazeuse');await p.waitForTimeout(250);const nT=await p.locator('#grid .tile').count();await p.locator('#q').press('Enter');await p.waitForTimeout(350);
T('recherche par nom + Entrée : comportement inchangé (1 produit → ajouté)',nT===1&&await nLines(p)===before2+3,'tuiles '+nT);
await p.locator('#q').fill('');await p.locator('#q').dispatchEvent('input');await p.waitForTimeout(200);
/* produit masqué */
await p.evaluate(id=>{LAGO.api.S.products.find(x=>x.id===id).active=false},ids.acc);
const b2=await nLines(p);await scan(p,'4006381333931');
T('produit masqué en caisse : rien ajouté + message',await nLines(p)===b2&&/masqu/i.test(await toastTxt(p)),await toastTxt(p));
await p.evaluate(id=>{LAGO.api.S.products.find(x=>x.id===id).active=true},ids.acc);
/* fenêtre ouverte : on n'ajoute rien derrière le paiement */
await p.evaluate(()=>{LAGO.api.showModal('<div class="modal"><p>test</p></div>')});await p.waitForTimeout(200);
const b3=await nLines(p);await scan(p,'3760020507350');
T('fenêtre ouverte : le scan n’ajoute rien',await nLines(p)===b3);
await p.evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'})));await p.waitForTimeout(200);
/* autre écran */
await p.evaluate(()=>LAGO.api.go('gestion','produits'));await p.waitForTimeout(600);
const b4=await nLines(p);await scan(p,'3760020507350');
T('hors écran de vente : le scan n’ajoute rien',await nLines(p)===b4);
/* l'encaissement reste normal */
await p.evaluate(()=>LAGO.api.go('caisse','pos'));await p.waitForTimeout(800);
const total=await p.evaluate(()=>LAGO.api.cart.lines.length>0);
T('le ticket construit au scanner est encaissable (bouton Encaisser actif)',total&&await p.locator('#cart [data-act="pay"]').isEnabled());
T('aucune erreur JavaScript',errs.length===0,errs.slice(0,3).join(' | ').slice(0,200));
await b.close();process.exit(ok?0:1)})();
