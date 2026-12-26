/* Injection HTML (XSS) : on piège ~500 champs saisis (noms, titres, notes, e-mails, téléphones…) puis on parcourt tous les écrans (ordinateur ou téléphone).
   Une injection exécutée = test en échec. Un témoin positif prouve que le détecteur voit bien une injection. Espace de démonstration uniquement. */
const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
for(const [nm,W] of [['ordinateur',{width:1280,height:900}],['téléphone',{width:396,height:857}]]){
  const ctx=await b.newContext({locale:'fr-FR',viewport:W});const p=await ctx.newPage();const errs=[];
  p.on('pageerror',e=>errs.push(e.message.slice(0,100)));p.on('dialog',d=>d.dismiss());
  await p.goto(base);await p.waitForSelector('.gw');
  await p.evaluate(()=>{sessionStorage.clear();sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1');sessionStorage.setItem('lago-demo-tour','off');sessionStorage.setItem('lago-demo-sector','parc-trampoline')});
  await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1500);
  /* témoin positif : un HTML non protégé injecté volontairement DOIT être vu par le détecteur */
  await p.evaluate(()=>{LAGO.api.showModal('<img src=x onerror=(window.__x=window.__x||[]).push("temoin")>')});await p.waitForTimeout(300);
  const ctrl=await p.evaluate(()=>{const r=(window.__x||[]).includes('temoin');window.__x=[];LAGO.api.closeModal();return r});
  T(nm+' : témoin positif (le détecteur voit une injection)',ctrl);
  const n=await p.evaluate(()=>{
    const A=LAGO.api,S=A.S,F=/^(name|nom|title|note|notes|text|desc|label|email|mail|phone|tel|obs|comment|who|info|cgv|ticketMsg|contact|addr|city|motif|pb|sol|comm|msg|body|pre|zone|room|place|org|sujet|subject)$/;
    const skip=new Set(['sales','zs','jrn','regs','anc','cf']);let c=0;
    const walk=(o,path,d)=>{if(!o||typeof o!=='object'||d>5)return;
      for(const k of Object.keys(o)){const v=o[k];
        if(typeof v==='string'&&F.test(k)){const id=(path+'.'+k).replace(/[^A-Za-z0-9.]/g,'_').replace(/\.\d+/g,'.N');o[k]='"><img src=x onerror=(window.__x=window.__x||[]).push(\''+id+'\')>'+v.slice(0,12);c++}
        else if(v&&typeof v==='object'&&!(d===0&&skip.has(k)))walk(v,path+'.'+k,d+1)}};
    walk(S,'S',0);
    S.stock=S.stock||{};S.products.slice(0,3).forEach(x=>{S.stock[x.id]={q:0,min:5}});
    return c});
  T(nm+' : plus de 300 champs piégés',n>300,n);
  const tabs=await p.evaluate(()=>{const T=LAGO.api.TABS,o=[];for(const v of Object.keys(T)){const t=T[v];if(Array.isArray(t))t.forEach(x=>o.push([v,x[0]]));else o.push([v,''])}return o});
  for(const [v,t] of tabs){try{await p.evaluate(([v,t])=>LAGO.api.go(v,t||undefined),[v,t]);await p.waitForTimeout(220);await p.evaluate(()=>{const m=document.querySelector('#modal');if(m&&m.children.length)LAGO.api.closeModal()})}catch(e){errs.push('go '+v+'/'+t+' : '+String(e.message).slice(0,60))}}
  /* fenêtres ouvertes par des boutons : liste d'inventaire, ticket, fiche produit */
  await p.evaluate(()=>{document.body.insertAdjacentHTML('beforeend','<button id="zz1" data-act="invlist">x</button>');document.querySelector('#zz1').click()});await p.waitForTimeout(300);
  await p.evaluate(()=>{const m=document.querySelector('#modal');if(m&&m.children.length)LAGO.api.closeModal()});
  await p.evaluate(()=>{const A=LAGO.api;document.body.insertAdjacentHTML('beforeend','<button id="zz2" data-act="editprod" data-id="'+A.S.products[0].id+'">x</button>');document.querySelector('#zz2').click()});await p.waitForTimeout(300);
  await p.evaluate(()=>{const m=document.querySelector('#modal');if(m&&m.children.length)LAGO.api.closeModal()});
  const hits=await p.evaluate(()=>[...new Set(window.__x||[])]);
  T(nm+' : '+tabs.length+' écrans parcourus, aucune injection exécutée',hits.length===0,hits.slice(0,5).join(', '));
  T(nm+' : aucune erreur JavaScript',errs.length===0,errs.slice(0,2).join(' | '));
  await ctx.close();
}
console.log(ok?'TOUT OK':'ECHEC');await b.close();process.exit(ok?0:1)})();
