/* Non-régression : sur téléphone, le ticket doit s'ouvrir dans l'écran (jamais piégé dans la page) */
const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
for(const [nm,vp] of [['tel',{width:390,height:844}],['petit tel',{width:360,height:640}]]){
const ctx=await b.newContext({locale:'fr-FR',viewport:vp,isMobile:true,hasTouch:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(base);await p.waitForSelector('.gw');
await p.evaluate(()=>{sessionStorage.clear();sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1');sessionStorage.setItem('lago-demo-tour','off');sessionStorage.setItem('lago-demo-sector','parc-trampoline')});
await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1500);
await p.evaluate(()=>LAGO.api.go('caisse','cx_vente'));await p.waitForTimeout(700);
const inView=()=>p.evaluate(()=>{const c=document.querySelector('.cart');const r=c.getBoundingClientRect();const pay=c.querySelector('[data-act="pay"]');const pr=pay?pay.getBoundingClientRect():null;return {top:Math.round(r.top),bottom:Math.round(r.bottom),vh:innerHeight,x:Math.round(r.x),w:Math.round(r.width),vw:innerWidth,payVisible:!!pr&&pr.top>=0&&pr.bottom<=innerHeight&&pr.width>0}});
// 1. produit simple + barre « Voir le ticket »
const id=await p.evaluate(()=>LAGO.api.S.products.find(x=>/Accompagnateur/.test(x.name)).id);
await p.locator(`#main [data-act="add"][data-id="${id}"]`).first().click();await p.waitForTimeout(400);
await p.locator('#cartbar').click();await p.waitForTimeout(600);
let v=await inView();T(nm+' ticket ouvert par la barre : dans l’écran, pleine largeur',v.bottom<=v.vh+1&&v.top>=0&&v.x===0&&v.w===v.vw,JSON.stringify(v));
T(nm+' bouton Encaisser visible',v.payVisible);
await p.locator('.cart-scrim').click({position:{x:180,y:Math.round(v.top)-8}});   /* juste au-dessus du tiroir (sa hauteur dépend de son contenu) */await p.waitForTimeout(500);
T(nm+' ticket refermé par le voile',!(await p.evaluate(()=>document.body.classList.contains('cart-open'))));
// 2. réservation guidée (s'ouvre automatiquement)
const sid=await p.evaluate(()=>LAGO.api.S.products.find(x=>x.name==='Session 1 h').id);
await p.locator(`#main [data-act="add"][data-id="${sid}"]`).first().click();await p.waitForSelector('.bk-next');await p.locator('.bk-next').click();await p.waitForTimeout(700);
v=await inView();T(nm+' après réservation guidée : ticket dans l’écran',v.bottom<=v.vh+1&&v.top>=0&&v.x===0&&v.w===v.vw,JSON.stringify(v));
T(nm+' après réservation guidée : Encaisser visible',v.payVisible);
// 3. aucun ancêtre ne piège le ticket
const cb=await p.evaluate(()=>{const c=document.querySelector('.cart');const o=[];for(let e=c.parentElement;e&&e!==document.documentElement;e=e.parentElement){const s=getComputedStyle(e);if(s.transform!=='none'||s.filter!=='none'||s.translate!=='none')o.push(e.tagName+'.'+e.className)}return o});
T(nm+' aucun ancêtre du ticket ne crée de repère (transform/filter)',cb.length===0,cb.join(','));
T(nm+' aucune erreur JS',errs.length===0,errs.join('|').slice(0,200));
await ctx.close()}
console.log(ok?'TOUT OK':'ECHEC');await b.close()})();
