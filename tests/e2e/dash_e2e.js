const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();const errs=[];let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
const ctx=await b.newContext({locale:'fr-FR',viewport:{width:1440,height:1000}});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.type()+':'+m.text())});
await p.goto(base);await p.waitForSelector('.gw');
await p.evaluate(()=>{sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1')});
await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1800);
T('grille présente',await p.locator('.dbd-grid').count()===1);
const ids=await p.$$eval('.dw',e=>e.map(x=>x.dataset.w+':'+x.dataset.s));console.log('widgets',ids.join(' '));
T('ancien bloc KPI supprimé',await p.locator('.kpis').count()===0);
T('1 seul contrôle (pas de bandeau doublon)',await p.locator('.banner:not(.sfban)').count()===0||await p.locator('.dw[data-w="ctl"]').count()===0);
await p.screenshot({path:'/tmp/refonte/lot4/pc_admin.png',fullPage:true});
// graphique
await p.locator('.dch-c').nth(3).hover();await p.waitForTimeout(200);
console.log('info',await p.locator('#dchi').innerText());
await p.locator('[data-dch="30"]').click();await p.waitForTimeout(500);
T('graphique 30 j',await p.locator('.dch-c').count()===30,await p.locator('.dch-c').count());
// édition
await p.locator('[data-dbd="edit"]').click();await p.waitForTimeout(400);
T('mode édition',await p.locator('#main.is-edit').count()===1);
const first=await p.$$eval('.dw',e=>e.map(x=>x.dataset.w));
await p.locator('.dw').nth(0).locator('[data-dw="down"]').click();await p.waitForTimeout(200);
const second=await p.$$eval('.dw',e=>e.map(x=>x.dataset.w));
T('déplacer (flèche)',second[1]===first[0]&&second[0]===first[1],second.slice(0,3).join(','));
await p.locator('.dw').nth(2).locator('[data-dw="size"]').click();await p.waitForTimeout(150);
const sz=await p.$$eval('.dw',e=>e[2].dataset.s);console.log('taille w3',sz);
await p.locator('.dw[data-w="leaves"] [data-dw="hide"]').click();await p.waitForTimeout(400);
T('masquer',await p.locator('.dw[data-w="leaves"]').count()===0);
T('plateau des blocs masqués',await p.locator('.dbd-tray [data-w="leaves"]').count()===1);
await p.screenshot({path:'/tmp/refonte/lot4/pc_edit.png',fullPage:true});
// glisser-déposer
const src=p.locator('.dw').nth(0).locator('.dw-grip'),dst=p.locator('.dw').nth(2);await p.evaluate(()=>window.scrollTo(0,0));
const before=await p.$$eval('.dw',e=>e.map(x=>x.dataset.w));
await src.dragTo(dst,{targetPosition:{x:20,y:20}});await p.waitForTimeout(300);
const after=await p.$$eval('.dw',e=>e.map(x=>x.dataset.w));
T('glisser-déposer change l’ordre',JSON.stringify(before)!==JSON.stringify(after),after.join(','));
await p.locator('[data-dbd="done"]').click();await p.waitForTimeout(400);
const saved=await p.evaluate(()=>{const k=Object.keys(localStorage).find(k=>k.startsWith('lago-dash-'));return k?JSON.parse(localStorage.getItem(k)):null});
console.log('saved',JSON.stringify(saved));
T('layout sauvegardé',saved&&saved.order&&saved.hide&&saved.hide.includes('leaves'));
await p.reload();await p.waitForSelector('.dbd-grid');await p.waitForTimeout(800);
const afterReload=await p.$$eval('.dw',e=>e.map(x=>x.dataset.w));
T('ordre conservé après rechargement',JSON.stringify(afterReload)===JSON.stringify(after.filter(x=>x!=='leaves')),afterReload.join(','));
// réafficher + réinitialiser
await p.locator('[data-dbd="edit"]').click();await p.waitForTimeout(300);
await p.locator('.dbd-tray [data-w="leaves"]').click();await p.waitForTimeout(300);
T('réafficher',await p.locator('.dw[data-w="leaves"]').count()===1);
await p.locator('[data-dbd="reset"]').click();await p.waitForTimeout(300);
const reset=await p.$$eval('.dw',e=>e.map(x=>x.dataset.w+':'+x.dataset.s));T('réinitialiser',reset.join(' ')===ids.join(' '),reset.join(' '));
await p.locator('[data-dbd="done"]').click();
// poRefresh / actions
await p.waitForTimeout(500);
console.log(errs.length?'ERRORS\n'+errs.join('\n'):'0 erreur JS');console.log(ok?'TOUT OK':'ECHEC');await b.close()})();
