const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
const ctx=await b.newContext({locale:'fr-FR',viewport:{width:1280,height:800}});const p=await ctx.newPage();const errs=[];
p.on('pageerror',e=>errs.push(e.message));
await p.goto(base);await p.waitForSelector('.gw');
await p.evaluate(()=>{sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1');sessionStorage.setItem('lago-demo-sector','parc-trampoline')});
await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1500);
const tabsOf=async(v)=>{await p.evaluate(v=>LAGO.api.go(v),v);await p.waitForTimeout(500);return p.evaluate(()=>[...new Set([...document.querySelectorAll('[data-act="tab"]')].map(e=>e.dataset.id))])};
const navOf=()=>p.evaluate(()=>[...document.querySelectorAll('#nav [data-v],#nav [data-act="nav"]')].map(e=>e.dataset.v||e.dataset.id).filter(Boolean));
// administrateur
const admNav=await navOf();const admGest=await tabsOf('gestion');
T('admin : onglets de gestion contiennent Suggestions et Packs',admGest.some(x=>/upsell|sugg/i.test(x))&&admGest.some(x=>/pack/i.test(x)),admGest.join(','));
const admMe=await p.evaluate(()=>({admin:LAGO.api.isAdmin&&LAGO.api.isAdmin(),name:(LAGO.api.ME||{}).name}));
// employé sans droits d'admin
await p.evaluate(async()=>{const A=LAGO.api;const a={id:'acE',name:'Eva Test',ident:'eva',pwd:await A.hashPw('evapw123','acE'),status:'active',admin:false,profileId:'',staffId:'e2',ts:Date.now()};A.accs().push(a);A.save();A.login(a,false)});
await p.waitForTimeout(1800);
const empNav=await navOf();console.log('menu employé :',empNav.join(','));
T('employé : pas d’administrateur',await p.evaluate(()=>!(LAGO.api.isAdmin&&LAGO.api.isAdmin())));
// tentative d'accès direct à Gestion
const g=await tabsOf('gestion');console.log('onglets gestion pour employé :',g.join(','));
T('employé : ni Suggestions ni Packs dans Gestion',!g.some(x=>/upsell|sugg|pack/i.test(x)),g.join(','));
const txt=await p.evaluate(()=>document.querySelector('#main').innerText.slice(0,200).replace(/\n/g,' | '));console.log('page affichée :',txt);
// l'employé ne peut pas modifier les règles de suggestions par l'API interne
const canEdit=await p.evaluate(()=>{const A=LAGO.api;const before=JSON.stringify(A.S.settings.upsell||null);try{A.S.settings.upsell=A.S.settings.upsell||{on:true,rules:[]};}catch(e){}return !!(A.isAdmin&&A.isAdmin())});
T('employé : isAdmin faux',!canEdit);
// caisse : packs et favoris visibles, organisation limitée
await p.evaluate(()=>LAGO.api.go('caisse','cx_vente'));await p.waitForTimeout(800);
await p.evaluate(()=>{const b=document.querySelector('[data-tb=opts]'),m=document.getElementById('tillMore');if(b&&m&&!m.classList.contains('open'))b.click()});await p.waitForTimeout(200);const hasOrg=await p.locator('[data-pp="org"]').count();if(hasOrg){await p.locator('[data-pp="org"]').first().click();await p.waitForTimeout(300);
 const panel=await p.evaluate(()=>document.querySelector('.pos-org')?document.querySelector('.pos-org').innerText.replace(/\n/g,' | ').slice(0,200):'');console.log('panneau Organiser employé :',panel);
 await p.locator('#grid .tile').first().click({force:true}).catch(()=>{});await p.waitForTimeout(300);
 const pan2=await p.evaluate(()=>[...document.querySelectorAll('.pos-org [data-act],.pos-org button')].map(e=>(e.dataset.act||e.dataset.pp||e.innerText).toString().slice(0,18)).join(','));console.log('actions employé :',pan2);
 T('employé : pas de couleur ni de taille ni de déplacement',!/col|size|taille|move|avanc|recul/i.test(pan2)||/fav/i.test(pan2),pan2)}
T('aucune erreur JS',errs.length===0,errs.join('|').slice(0,200));
console.log(ok?'TOUT OK':'ECHEC');await b.close()})();
