const {chromium}=require('playwright');
(async()=>{
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:1280,height:800},serviceWorkers:'allow'});
  const p=await ctx.newPage();const errs=[];
  p.on('pageerror',e=>errs.push('pageerror '+e.message));
  p.on('console',m=>{if(m.type()==='error')errs.push('console '+m.text())});
  const bad=[];p.on('response',r=>{if(r.status()>=400)bad.push(r.status()+' '+r.url())});
  await p.goto('http://localhost:8874/index.html',{waitUntil:'load'});
  await p.waitForSelector('.gw,#gn',{timeout:15000});
  console.log('écran de bienvenue :',await p.locator('.gw').count()>0?'oui':'non');
  await p.waitForTimeout(2500);
  const sw=await p.evaluate(async()=>{const k=await caches.keys();const out={};for(const n of k){const c=await caches.open(n);out[n]=(await c.keys()).length}return out});
  console.log('caches SW :',JSON.stringify(sw));
  const names=await p.evaluate(async()=>{const c=await caches.open((await caches.keys()).find(k=>/^lago-v/.test(k)));return (await c.keys()).map(r=>new URL(r.url).pathname).filter(x=>/ui\.css|js\//.test(x))});
  console.log('fichiers refonte en cache :',names.join(', '));
  // démonstration
  await p.click('[data-act="gw_demo"]');await p.waitForSelector('.dm-card');console.log('choix du métier de démo :',await p.locator('.dm-card').count(),'métiers');await p.locator('.dm-card').first().click();
  await p.waitForSelector('.dbd-grid, .dw',{timeout:15000});
  console.log('démo -> accueil widgets :',await p.locator('.dw').count());
  console.log('version affichée :',await p.evaluate(()=>(document.querySelector('.gv')||{}).textContent||'?'));
  console.log('erreurs JS :',errs.length?errs.join(' | '):'aucune');
  console.log('réponses >=400 :',bad.length?bad.join(' | '):'aucune');
  await b.close();
})().catch(e=>{console.error('ECHEC',e.message);process.exit(1)});
