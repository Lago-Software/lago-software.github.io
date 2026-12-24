const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();const errs=[];let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
const run=async(nm,w,h)=>{
const ctx=await b.newContext({locale:'fr-FR',viewport:{width:w,height:h},hasTouch:w<1000});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(nm+':'+e.message));
await p.goto(base);await p.waitForSelector('.gw');
await p.evaluate(()=>{sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1')});
await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1500);
await p.evaluate(()=>LAGO.api.go('caisse','cx_vente'));await p.waitForTimeout(900);
T(nm+' barre d’outils',await p.locator('.pos-tools').count()===1);
await p.evaluate(()=>{const b=document.querySelector('[data-tb=opts]'),m=document.getElementById('tillMore');if(b&&m&&!m.classList.contains('open'))b.click()});await p.waitForTimeout(200);
await p.screenshot({path:`/tmp/refonte/lot5/${nm}_normal.png`});
const box=async()=>p.evaluate(()=>{const c=document.querySelector('.cart').getBoundingClientRect(),s=document.querySelector('.pos>section').getBoundingClientRect();return {cartLeft:Math.round(c.left),cartW:Math.round(c.width),secLeft:Math.round(s.left),vis:c.width>0&&c.bottom>0&&c.top<innerHeight}});
const b0=await box();console.log(nm,'panier',JSON.stringify(b0));
if(w>=700)T(nm+' panier visible sans tiroir',b0.vis&&b0.cartW>250);
await p.locator('[data-pt="hand"]').click();await p.waitForTimeout(300);
const b1=await box();if(w>=700)T(nm+' panier à gauche',b1.cartLeft<b1.secLeft,JSON.stringify(b1));
await p.screenshot({path:`/tmp/refonte/lot5/${nm}_gauche.png`});
await p.locator('[data-pt="hand"]').click();
await p.locator('[data-pt="rush"]').click();await p.waitForTimeout(300);
T(nm+' rush actif',await p.evaluate(()=>document.body.classList.contains('pos-rush')&&getComputedStyle(document.querySelector('.search')).display==='none'));
await p.screenshot({path:`/tmp/refonte/lot5/${nm}_rush.png`});
// persistance
await p.reload();await p.waitForSelector('#demobar');await p.waitForTimeout(1500);
await p.evaluate(()=>LAGO.api.go('caisse','cx_vente'));await p.waitForTimeout(800);
await p.evaluate(()=>{const b=document.querySelector('[data-tb=opts]'),m=document.getElementById('tillMore');if(b&&m&&!m.classList.contains('open'))b.click()});await p.waitForTimeout(200);
T(nm+' rush conservé après rechargement',await p.evaluate(()=>document.body.classList.contains('pos-rush')));
await p.locator('[data-pt="rush"]').click();
if(w>=1000){
 await p.locator('[data-pt="full"]').click();await p.waitForTimeout(300);
 T(nm+' plein écran masque le menu',await p.evaluate(()=>getComputedStyle(document.querySelector('.side')).display==='none'));
 await p.screenshot({path:`/tmp/refonte/lot5/${nm}_full.png`});
 await p.keyboard.press('Escape');await p.waitForTimeout(300);
 T(nm+' Échap quitte le plein écran',await p.evaluate(()=>!document.body.classList.contains('pos-full')));
 // raccourcis
 await p.keyboard.press('/');T(nm+' / ouvre la recherche',await p.evaluate(()=>document.activeElement&&document.activeElement.id==='q'));
 await p.evaluate(()=>document.activeElement.blur());
 await p.locator('#main [data-act="add"]').nth(3).click().catch(()=>{});await p.evaluate(()=>LAGO.api.closeModal());await p.waitForTimeout(200);
 const cnt=await p.locator('#main [data-act="add"]').count();
 for(let i=0;i<cnt;i++){await p.evaluate(()=>LAGO.api.closeModal());await p.locator('#main [data-act="add"]').nth(i).click({timeout:2000}).catch(()=>{});await p.waitForTimeout(200);if(!(await p.evaluate(()=>!!document.querySelector('#modal .modal'))))break}
 await p.evaluate(()=>LAGO.api.closeModal());
 await p.keyboard.press('F2');await p.waitForTimeout(500);
 T(nm+' F2 ouvre l’encaissement',/Encaisser/.test(await p.evaluate(()=>{const m=document.querySelector('#modal');return m?m.innerText:''})));
 await p.evaluate(()=>LAGO.api.closeModal());
}
await ctx.close()};
await run('pc',1440,900);await run('tab',820,1180);await run('tabl',1180,820);await run('tel',390,844);
console.log(errs.length?'ERRORS '+errs.join('\n'):'0 erreur JS');console.log(ok?'TOUT OK':'ECHEC');await b.close()})();
