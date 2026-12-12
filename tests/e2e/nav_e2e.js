const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();const errs=[];let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
const ctx=await b.newContext({locale:'fr-FR',viewport:{width:1440,height:900}});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console:'+m.text())});
await p.goto(base);await p.waitForSelector('.gw');
await p.evaluate(()=>{sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1')});
await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1500);
T('kbd hint in bar',await p.locator('.gb-k').count()===1,await p.locator('.gb-k').innerText());
T('bell in bar',await p.locator('#ntfbtn').count()===1);
// Ctrl+K
await p.keyboard.press('Control+k');await p.waitForTimeout(300);
T('Ctrl+K focuses search',await p.evaluate(()=>document.activeElement&&document.activeElement.id==='gbq'));
T('quick actions shown',await p.locator('#gbr .gb-cmd').count()>=4,await p.locator('#gbr .gb-cmd').count());
await p.screenshot({path:'/tmp/refonte/lot3/cmdk.png'});
// keyboard nav + enter -> Nouvelle vente
await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await p.waitForTimeout(700);
T('Enter runs first action',await p.evaluate(()=>location.hash),await p.evaluate(()=>location.hash));
// filter
await p.keyboard.press('Control+k');await p.keyboard.type('clot');await p.waitForTimeout(300);
T('filter finds action',await p.locator('#gbr .gb-cmd').count()>=1,await p.locator('#gbr').innerText().then(t=>t.replace(/\n/g,' | ').slice(0,200)));
await p.keyboard.press('Escape');
// favorites via command
await p.keyboard.press('Control+k');await p.waitForTimeout(200);
await p.locator('#gbr [data-cmd="fav"]').click();await p.waitForTimeout(400);
T('favorite added in sidebar',await p.locator('#nav .navfav-b').count()===1,await p.locator('#nav .navfav-b').allInnerTexts());
const key=await p.evaluate(()=>Object.keys(localStorage));console.log('keys',key.filter(k=>/fav/.test(k)));
await p.evaluate(()=>{location.hash='#accueil'});await p.waitForTimeout(700);
T('favorite persists after nav',await p.locator('#nav .navfav-b').count()===1);
await p.locator('#nav .navfav-b').first().click();await p.waitForTimeout(600);
T('favorite click navigates',await p.evaluate(()=>location.hash)==='#caisse',await p.evaluate(()=>location.hash));
// bell
await p.locator('#ntfbtn').click();await p.waitForTimeout(300);
T('notif panel open',await p.locator('#ntf').count()===1);
const items=await p.locator('#ntf .ntf-i').allInnerTexts();console.log('notifs',items);
await p.screenshot({path:'/tmp/refonte/lot3/notif.png'});
if(items.length){await p.locator('#ntf .ntf-i').first().click();await p.waitForTimeout(500);T('notif click closes+navigates',await p.locator('#ntf').count()===0,await p.evaluate(()=>location.hash))}
await p.keyboard.press('Escape');
// remove favorite
await p.evaluate(()=>{location.hash='#accueil'});await p.waitForTimeout(600);
await p.locator('#nav .navfav-r').first().hover();await p.locator('#nav .navfav-x').first().click({force:true});await p.waitForTimeout(400);
T('favorite removed',await p.locator('#nav .navfav-b').count()===0);
// compact menu with favorite
await p.keyboard.press('Control+k');await p.locator('#gbr [data-cmd="fav"]').click();await p.waitForTimeout(300);
console.log('MODAL?',await p.evaluate(()=>{const m=document.querySelector('#modal');return m?m.innerText.slice(0,150):'none'}));await p.click('#navtog');await p.waitForTimeout(500);await p.screenshot({path:'/tmp/refonte/lot3/compact_fav.png'});
await p.click('#navtog');await p.waitForTimeout(300);
// dark
console.log('MODAL2?',await p.evaluate(()=>{const m=document.querySelector('#modal');return m?m.innerText.slice(0,150):'none'}));await p.click('[data-act="thtoggle"]');await p.waitForTimeout(400);
console.log('MODAL3?',await p.evaluate(()=>{const m=document.querySelector('#modal');return m?m.innerText.slice(0,150):'none'}));await p.screenshot({path:'/tmp/refonte/lot3/before_dark_bell.png'});await p.locator('#ntfbtn').click();await p.waitForTimeout(300);await p.screenshot({path:'/tmp/refonte/lot3/notif_dark.png'});
await p.keyboard.press('Escape');
console.log(errs.length?'ERRORS '+errs.join('\n'):'0 erreur JS');console.log(ok?'TOUT OK':'ECHEC');await b.close()})();
