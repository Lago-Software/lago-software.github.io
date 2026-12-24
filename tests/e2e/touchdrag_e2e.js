const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
for(const [nm,vp] of [['tablette',{width:820,height:1180}],['tel',{width:390,height:844}]]){
const ctx=await b.newContext({locale:'fr-FR',viewport:vp,isMobile:true,hasTouch:true});const p=await ctx.newPage();const errs=[];
p.on('pageerror',e=>errs.push(e.message));
await p.goto(base);await p.waitForSelector('.gw');
await p.evaluate(()=>{sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1');sessionStorage.setItem('lago-demo-sector','parc-trampoline')});
await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1500);
await p.evaluate(()=>{LAGO.api.go('caisse','cx_vente')});await p.waitForTimeout(800);
// catégorie sans créneau pour avoir des dalles simples
await p.evaluate(()=>{LAGO.api.S.settings.posLay={ord:[],w:{}};LAGO.api.drawGrid()});
await p.evaluate(()=>{const b=document.querySelector('[data-tb=opts]'),m=document.getElementById('tillMore');if(b&&m&&!m.classList.contains('open'))b.click()});await p.waitForTimeout(200);await p.locator('[data-pp="org"]').first().tap();await p.waitForTimeout(300);
const ids=async()=>p.evaluate(()=>[...document.querySelectorAll('#grid .tile[data-act="add"]')].map(t=>t.dataset.id));
const o=await ids();
await p.evaluate(()=>{const g=document.querySelector('#grid');const y=g.getBoundingClientRect().top+scrollY-110;window.scrollTo(0,Math.max(0,y))});await p.waitForTimeout(250);
const vis=await p.evaluate(()=>[...document.querySelectorAll('#grid .tile[data-act="add"]')].filter(t=>{const r=t.getBoundingClientRect();if(r.top<0||r.bottom>innerHeight)return false;const e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);const e2=document.elementFromPoint(r.left+r.width*0.8,r.top+r.height/2);return e&&e2&&e.closest('.tile')===t&&e2.closest('.tile')===t}).map(t=>t.dataset.id));
console.log(nm,'dalles visibles et libres :',vis.length);
const pos=o.indexOf(vis[0]),tgt=vis[Math.min(3,vis.length-1)];
const rect=async id=>p.evaluate(id=>{const r=document.querySelector('#grid .tile[data-id="'+id+'"]').getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}},id);
const a=await rect(vis[0]),c=await rect(tgt);
const cdp=await ctx.newCDPSession(p);const sy0=await p.evaluate(()=>scrollY);const ref=vis[Math.min(vis.length-1,6)];const top0=await p.evaluate(id=>document.querySelector('#grid .tile[data-id="'+id+'"]').getBoundingClientRect().top,ref);
const tp=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
const sx=a.x+a.width/2,sy=a.y+a.height/2,ex=c.x+c.width*0.8,ey=c.y+c.height/2;
await tp('touchStart',sx,sy);await p.waitForTimeout(60);
for(let i=1;i<=10;i++){await tp('touchMove',sx+(ex-sx)*i/10,sy+(ey-sy)*i/10);await p.waitForTimeout(25)}
const ghost=await p.locator('.pe-ghost').count();
await tp('touchEnd');await p.waitForTimeout(400);
const o2=await ids();
T(nm+' doigt : une dalle fantôme suit le doigt pendant le glissement',ghost===1,ghost);
const exp=o.filter(x=>x!==vis[0]);exp.splice(exp.indexOf(tgt)+1,0,vis[0]);T(nm+' doigt : la dalle déposée passe juste après la cible',JSON.stringify(o2)===JSON.stringify(exp),o2.slice(0,5).join(',')+' ← '+o.slice(0,5).join(','));
T(nm+' doigt : aucune dalle ajoutée au ticket',(await p.evaluate(()=>LAGO.api.cart.lines.length))===0);
T(nm+' doigt : aucun produit perdu ni doublé',JSON.stringify(o2.slice().sort())===JSON.stringify(o.slice().sort()));
const sy1=await p.evaluate(()=>scrollY);const top1=await p.evaluate(id=>document.querySelector('#grid .tile[data-id="'+id+'"]').getBoundingClientRect().top,ref);T(nm+' doigt : les dalles restent à l’écran au même endroit après le dépôt (écart toléré : 20 px, panneau d’organisation qui s’ouvre au-dessus)',Math.abs(top1-top0)<20,'dalle témoin '+Math.round(top0)+' → '+Math.round(top1)+' px (défilement '+sy0+' → '+sy1+')');
const persisted=await p.evaluate(()=>JSON.stringify(LAGO.api.S.settings.posLay.ord.slice(0,4)));
T(nm+' doigt : ordre enregistré',persisted.length>5,persisted.slice(0,80));
await p.screenshot({path:'/tmp/refonte2/p7_'+nm+'_glisser_doigt.png'});
T(nm+' aucune erreur JS',errs.length===0,errs.join('|').slice(0,200));
await ctx.close()}
console.log(ok?'TOUT OK':'ECHEC');await b.close()})();
