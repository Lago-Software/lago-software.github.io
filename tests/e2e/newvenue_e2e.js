/* Parcours complet d'un NOUVEL établissement, sur deux appareils (téléphone + tablette, dans les deux sens) :
   création du compte administrateur → choix du métier → catalogue de départ → première vente → réservation de créneau →
   connexion de l'équipe (base partagée) → second appareil → synchronisation dans les deux sens.
   La base partagée est simulée en mémoire (mêmes appels que Firebase Realtime Database : lecture, écriture groupée, flux temps réel). */
const {chromium}=require('playwright');
const http=require('http');
const base='http://localhost:8874/index.html';

/* ---- faux Firebase Realtime Database ---- */
function startDb(){
  let store={},writes=0;const streams=new Set();
  const parts=p=>decodeURIComponent(p).replace(/\.json$/,'').split('/').filter(Boolean);
  const get=ps=>ps.reduce((o,k)=>(o==null||typeof o!=='object')?undefined:o[k],store);
  const set=(ps,v)=>{if(!ps.length){store=v==null?{}:v;return}let o=store;for(const k of ps.slice(0,-1)){if(o[k]==null||typeof o[k]!=='object')o[k]={};o=o[k]}if(v===null||v===undefined)delete o[ps.at(-1)];else o[ps.at(-1)]=v};
  const prune=o=>{if(o&&typeof o==='object')for(const k of Object.keys(o)){prune(o[k]);if(o[k]&&typeof o[k]==='object'&&!Object.keys(o[k]).length)delete o[k]}};
  const notify=(ps,v)=>{for(const s of streams){const b=s.ps;if(ps.length>=b.length&&b.every((k,i)=>k===ps[i]))s.res.write('event: put\ndata: '+JSON.stringify({path:'/'+ps.slice(b.length).join('/'),data:v===undefined?null:v})+'\n\n');else if(ps.length<b.length&&ps.every((k,i)=>k===b[i]))s.res.write('event: put\ndata: '+JSON.stringify({path:'/',data:get(b)??null})+'\n\n')}};
  const srv=http.createServer((req,res)=>{
    const u=new URL(req.url,'http://x'),ps=parts(u.pathname);
    const H={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,PUT,POST,PATCH,DELETE,OPTIONS'};
    if(req.method==='OPTIONS'){res.writeHead(204,H);return res.end()}
    if(req.method==='GET'&&/event-stream/.test(req.headers.accept||'')){
      res.writeHead(200,{...H,'content-type':'text/event-stream','cache-control':'no-cache',connection:'keep-alive'});
      const s={res,ps};streams.add(s);res.write('event: put\ndata: '+JSON.stringify({path:'/',data:get(ps)??null})+'\n\n');
      const ka=setInterval(()=>res.write('event: keep-alive\ndata: null\n\n'),15000);req.on('close',()=>{streams.delete(s);clearInterval(ka)});return}
    let body='';req.on('data',d=>body+=d);req.on('end',()=>{
      let j;try{j=body?JSON.parse(body):null}catch(e){res.writeHead(400,H);return res.end('{"error":"json"}')}
      if(req.method==='GET'){res.writeHead(200,{...H,'content-type':'application/json'});const v=get(ps);return res.end(JSON.stringify(v===undefined?null:v))}
      writes++;
      if(req.method==='PUT'||req.method==='POST'){set(ps,j);prune(store);notify(ps,j)}
      else if(req.method==='PATCH'){for(const [k,v] of Object.entries(j||{})){const kp=ps.concat(k.split('/').filter(Boolean));set(kp,v);notify(kp,v)}prune(store)}
      else if(req.method==='DELETE'){set(ps,null);prune(store);notify(ps,null)}
      res.writeHead(200,{...H,'content-type':'application/json'});res.end(u.searchParams.get('print')==='silent'?'':JSON.stringify(j))});
  });
  return new Promise(ok=>srv.listen(0,'127.0.0.1',()=>ok({url:'http://localhost:'+srv.address().port,close:()=>{streams.forEach(s=>s.res.end());srv.close()},dump:()=>store,writes:()=>writes})));
}

(async()=>{
  const db=await startDb();const b=await chromium.launch();let ok=true;const errs=[];
  const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
  const PHONE={w:390,h:844,mobile:true},TAB={w:820,h:1180,mobile:false};
  const mk=async(nm,d)=>{
    const ctx=await b.newContext({locale:'fr-FR',timezoneId:'Europe/Paris',viewport:{width:d.w,height:d.h},isMobile:d.mobile,hasTouch:true,bypassCSP:true}); /* bypassCSP : seulement pour joindre la fausse base en local */
    const p=await ctx.newPage();p.nm=nm;p.d=d;p.on('pageerror',e=>errs.push(nm+' : '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_TUNNEL|ERR_PROXY|workers.dev/.test(m.text()))errs.push(nm+' console : '+m.text().slice(0,160))});return p};
  const S=(p,f,a)=>p.evaluate(f,a);
  const noOverflow=p=>p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
  const waitFor=async(p,f,a,ms=15000)=>{try{await p.waitForFunction(f,a,{timeout:ms,polling:200});return true}catch(e){return false}};
  const tap=(p,sel,opt)=>p.locator(sel).first().tap(opt);
  /* ouvre le ticket sur téléphone (barre « Voir le ticket »), rien à faire sur tablette */
  const openTicket=async p=>{if(await p.evaluate(()=>document.body.classList.contains('cart-open')))return;const bar=p.locator('#cartbar');if(await bar.isVisible().catch(()=>false)){await bar.tap();await p.waitForTimeout(500)}};
  const payCash=async p=>{
    await openTicket(p);await p.locator('.cart [data-act="pay"]').first().tap();await p.waitForSelector('#modal [data-act="pcash"]');
    await p.locator('#modal [data-act="pcash"]').tap();await p.waitForTimeout(500);
    await p.locator('#modal button',{hasText:'Montant exact'}).tap();await p.waitForTimeout(200);
    await p.locator('#modal button',{hasText:'Valider'}).last().tap();await p.waitForTimeout(700);
    await p.locator('#modal button',{hasText:'Terminer'}).tap();await p.waitForTimeout(1200)};
  const closeModals=async p=>{for(let i=0;i<3;i++){await p.evaluate(()=>{try{LAGO.api.closeModal()}catch(e){}});await p.waitForTimeout(150)}};

  for(const [title,dA,dB] of [['téléphone puis tablette',PHONE,TAB],['tablette puis téléphone',TAB,PHONE]]){
    console.log('\n=== '+title+' ===');
    const A=await mk('A',dA);
    /* 1. création du compte administrateur */
    await A.goto(base);await A.waitForSelector('.gw');
    T('accueil : trois parcours proposés',(await A.locator('.gw [data-act]').count())>=3);T('accueil : aucun débordement horizontal',await noOverflow(A));
    await tap(A,'[data-act="gw_new"]');await A.fill('#gn','Hugo Test');await A.fill('#gi','hugo');await A.fill('#gp','secret1');
    T('création : formulaire sans débordement',await noOverflow(A));
    await tap(A,'.gbtn');await A.waitForSelector('.wz-steps',{timeout:10000});
    T('assistant de démarrage affiché après la création',true);
    /* 2. métier et établissement */
    T('assistant : 12 métiers proposés',(await A.locator('.wz-card').count())===12);
    T('assistant : « Continuer » désactivé tant qu’aucun métier n’est choisi',await A.locator('[data-act="wz_next"]').isDisabled());
    await tap(A,'.wz-card >> text=Parc de trampolines');await tap(A,'[data-act="wz_next"]');await A.waitForSelector('#wz_name');
    const recap=await A.locator('.tps').innerText();
    await A.fill('#wz_name','Trampoline Test');await tap(A,'[data-act="wz_go"]');await A.waitForSelector('.ok-box',{timeout:10000});
    const st=await S(A,()=>{const S=LAGO.api.S;return {name:S.settings.name,tpl:S.settings.tpl&&S.settings.tpl.id,prods:S.products.map(p=>p.name),staff:S.staff.map(s=>s.name),wz:S.settings.setupWz&&S.settings.setupWz.done,sales:S.sales.length,clients:(S.clients||[]).length}});
    T('métier : nom et modèle appliqués',st.name==='Trampoline Test'&&st.tpl==='parc-trampoline',JSON.stringify([st.name,st.tpl]));
    T('métier : catalogue de départ non vide',st.prods.length>=3,st.prods.join(' / '));
    T('métier : exemples fictifs retirés (ni vente, ni client, équipe = administrateur)',st.sales===0&&st.clients===0&&st.staff.length===1&&st.staff[0]==='Hugo Test');
    T('métier : le récapitulatif annonce des produits réellement créés',st.prods.some(n=>recap.includes(n))&&!/Mini sauteur/.test(recap)||st.prods.every(n=>recap.includes(n)),'annoncé « '+recap.replace(/\s+/g,' ').slice(0,200)+' » ; créés : '+st.prods.join(', '));
    T('métier : écran « prêt » sans débordement',await noOverflow(A));
    await closeModals(A);
    /* 3. première vente (produit simple, espèces) */
    await S(A,()=>LAGO.api.go('caisse','cx_vente'));await A.waitForTimeout(700);
    T('caisse : sans débordement',await noOverflow(A));
    const eau=await S(A,()=>{const p=LAGO.api.S.products.find(x=>!x.jumper&&x.price>0);return {id:p.id,price:p.price,cat:p.cat,name:p.name}});
    const catBtn=A.locator('#main [data-act="fcat"]',{hasText:/^\s*Bar\s*$/});if(eau.cat==='bar'&&await catBtn.count())await catBtn.first().tap();
    await A.locator(`#main [data-act="add"][data-id="${eau.id}"]`).first().tap();await A.waitForTimeout(500);
    T('caisse : produit ajouté au ticket',(await S(A,()=>LAGO.api.cart.lines.length))===1);
    await payCash(A);
    const s1=await S(A,()=>{const S=LAGO.api.S;const x=S.sales[S.sales.length-1];return x&&{n:S.sales.length,total:x.total,no:x.no,pay:(x.pay||[]).map(q=>q.m||q.k||q.t).join(','),lines:(x.lines||[]).length}});
    T('première vente enregistrée, numérotée, au bon montant',s1&&s1.n===1&&s1.total===eau.price&&!!s1.no,JSON.stringify(s1));
    await closeModals(A);
    /* 4. réservation d'un créneau (réservation guidée → vente avec créneau → planning) */
    const sess=await S(A,()=>{const p=LAGO.api.S.products.find(x=>x.jumper);return p&&{id:p.id,name:p.name,dur:p.dur||60}});
    T('réservation : un produit à créneau existe dans le catalogue de départ',!!sess,sess&&sess.name);
    await S(A,()=>{LAGO.api.cart.lines.length=0;LAGO.api.route()});await A.waitForTimeout(300);
    const parkBtn=A.locator('#main [data-act="fcat"]',{hasText:/^\s*Park\s*$/});if(await parkBtn.count())await parkBtn.first().tap();
    await A.locator(`#main [data-act="add"][data-id="${sess.id}"]`).first().tap();await A.waitForSelector('.bk-next',{timeout:8000});
    T('réservation : fenêtre des créneaux sans débordement',await noOverflow(A));
    const nxt=await S(A,()=>{const e=document.querySelector('.bk-next');return {t:e.querySelector('b').textContent,d:e.dataset.d,m:+e.dataset.m}});
    await A.locator('[data-act="bkplus"],.bk-q [data-act]',{hasText:'+'}).first().tap({timeout:1500}).catch(()=>{});
    await A.locator('.bk-next').tap();await A.waitForTimeout(500);
    await payCash(A);
    const s2=await S(A,()=>{const S=LAGO.api.S;const x=S.sales[S.sales.length-1];return {n:S.sales.length,slot:x.slot,j:x.jumpers,no:x.no}});
    T('réservation : vente à créneau enregistrée au bon départ',s2.n===2&&s2.slot===nxt.d+'|'+nxt.m&&s2.j>=1,JSON.stringify(s2)+' attendu '+nxt.d+'|'+nxt.m);
    await closeModals(A);
    await S(A,()=>LAGO.api.go('resa','apercu'));await A.waitForTimeout(900);
    const hh=String(Math.floor(nxt.m/60)).padStart(2,'0')+':'+String(nxt.m%60).padStart(2,'0');
    const planTxt=await A.locator('#main').innerText();
    T('réservation : le planning affiche le créneau réservé ('+hh+')',planTxt.includes(hh)||planTxt.includes(hh.replace(/^0/,'')),planTxt.replace(/\s+/g,' ').slice(0,160));
    T('réservation : planning sans débordement',await noOverflow(A));
    await S(A,()=>LAGO.api.go('resa','resas'));await A.waitForTimeout(600);
    T('réservation : la liste des réservations s’affiche sans débordement',await noOverflow(A));
    /* 5. connexion de l'équipe (base partagée) depuis Paramètres */
    await S(A,()=>LAGO.api.go('params','pstudio'));await A.waitForTimeout(800);
    await S(A,()=>{const d=document.querySelector('details[data-pz="equipe"]');if(d)d.open=true});await A.waitForTimeout(300);
    await A.locator('#z_url').scrollIntoViewIfNeeded();await A.fill('#z_url',db.url);await tap(A,'[data-act="z_gen"]');await A.waitForTimeout(500);
    T('équipe connectée : écran sans débordement',await noOverflow(A));
    await tap(A,'[data-act="z_go"]');
    const synced=await waitFor(A,()=>{const c=JSON.parse(localStorage.getItem('lago-cloud')||'null');return !!c&&!c.pending&&!c.fresh},null,20000);
    T('équipe connectée : connexion validée sur le premier appareil',synced);
    const root=Object.keys(db.dump())[0];
    const pushed=await new Promise(async r=>{for(let i=0;i<40;i++){const s=(db.dump()[root]||{}).sales;if(s&&Object.keys(s).length>=2)return r(true);await new Promise(x=>setTimeout(x,250))}r(false)});
    T('synchronisation : les 2 ventes sont dans la base partagée',pushed);
    const link=await S(A,()=>{const c=JSON.parse(localStorage.getItem('lago-cloud')||'null');return location.origin+location.pathname+'#cloud='+btoa(JSON.stringify({u:c.u,r:c.r})).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')});
    /* 6. second appareil : rejoindre avec le lien, se connecter avec le compte administrateur */
    const B=await mk('B',dB);
    await B.goto(link);await B.waitForSelector('.gu,.gcard',{timeout:15000});
    T('second appareil : « Qui êtes-vous ? » propose le compte administrateur',await B.locator('[data-act="g_pick"]',{hasText:'Hugo'}).count()===1);
    T('second appareil : écran de connexion sans débordement',await noOverflow(B));
    await B.locator('[data-act="g_pick"]',{hasText:'Hugo'}).first().tap();await B.fill('#gp','secret1');await B.locator('.gu button[type=submit],.gcard button[type=submit]').first().tap();
    const logged=await waitFor(B,()=>window.LAGO&&LAGO.api&&LAGO.api.ME&&LAGO.api.S&&LAGO.api.S.settings&&LAGO.api.S.settings.name==='Trampoline Test'&&LAGO.api.S.sales.length>=2,null,20000);
    T('second appareil : connecté, établissement, catalogue et 2 ventes reçus',logged,await S(B,()=>window.LAGO&&LAGO.api&&LAGO.api.S?JSON.stringify({n:LAGO.api.S.settings.name,p:LAGO.api.S.products.length,s:LAGO.api.S.sales.length}):'pas chargé'));
    await closeModals(B);
    const sB=await S(B,()=>{const S=LAGO.api.S;return {slotSale:S.sales.filter(x=>x.slot).length,nums:S.sales.map(x=>x.no).join(',')}});
    T('second appareil : la réservation du premier est là, tickets numérotés sans doublon',sB.slotSale===1&&new Set(sB.nums.split(',')).size===2,JSON.stringify(sB));
    await S(B,()=>LAGO.api.go('resa','apercu'));await B.waitForTimeout(900);
    T('second appareil : planning affiche le créneau du premier appareil',(await B.locator('#main').innerText()).includes(hh)||(await B.locator('#main').innerText()).includes(hh.replace(/^0/,'')));
    T('second appareil : planning sans débordement',await noOverflow(B));
    /* 7. une vente sur le second appareil arrive sur le premier */
    await S(B,()=>LAGO.api.go('caisse','cx_vente'));await B.waitForTimeout(700);
    const catB=B.locator('#main [data-act="fcat"]',{hasText:/^\s*Bar\s*$/});if(eau.cat==='bar'&&await catB.count())await catB.first().tap();
    await B.locator(`#main [data-act="add"][data-id="${eau.id}"]`).first().tap();await B.waitForTimeout(400);await payCash(B);
    const gotA=await waitFor(A,()=>LAGO.api.S.sales.length>=3,null,20000);
    T('synchronisation : la vente du second appareil arrive sur le premier',gotA,await S(A,()=>LAGO.api.S.sales.length));
    const nums=await S(A,()=>LAGO.api.S.sales.map(x=>x.no));
    T('synchronisation : numéros de ticket distincts sur les deux appareils',new Set(nums).size===nums.length,nums.join(','));
    /* 8. une modification faite sur le premier arrive sur le second (nom d'établissement) */
    await S(A,()=>{LAGO.api.S.settings.name='Trampoline Test 2';LAGO.api.save()});
    const gotB=await waitFor(B,()=>LAGO.api.S.settings.name==='Trampoline Test 2',null,20000);
    T('synchronisation : un réglage modifié sur le premier arrive sur le second',gotB);
    T('fin : aucun débordement horizontal sur les deux appareils',await noOverflow(A)&&await noOverflow(B));
    await A.context().close();await B.context().close();
    await new Promise(r=>{const s=db.dump();for(const k of Object.keys(s))delete s[k];r()});
  }
  console.log(errs.length?'\nERREURS JS : '+[...new Set(errs)].join(' | '):'\naucune erreur JS');
  if(errs.length)ok=false;
  console.log(ok?'TOUT OK':'ÉCHECS');db.close();await b.close();process.exit(ok?0:1);
})();
