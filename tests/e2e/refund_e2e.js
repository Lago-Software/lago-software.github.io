/* Remboursement partiel par avoir (v178) : propriétés sur 300 ventes aléatoires scellées + parcours à l'écran + double clic à l'encaissement.
   Tout se passe dans l'espace de démonstration : aucune donnée réelle n'est touchée. */
const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();const errs=[];let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
const ctx=await b.newContext({locale:'fr-FR',viewport:{width:1280,height:800}});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|ERR_/.test(m.text()))errs.push(m.text())});
await p.goto(base);await p.waitForSelector('.gw');
await p.evaluate(()=>{sessionStorage.clear();sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1');sessionStorage.setItem('lago-demo-tour','off');sessionStorage.setItem('lago-demo-sector','parc-trampoline')});
await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1200);
T('fonctions de remboursement exposées',await p.evaluate(()=>['cfRefund','cfRefPlan','cfRefState','cfCancel','cfSealOne','cfEns','cfVerify','cfAvOf'].every(k=>typeof LAGO.api[k]==='function')));

/* ---------- propriétés : 300 ventes aléatoires, remboursées par morceaux dans un ordre aléatoire ---------- */
const R=await p.evaluate(()=>{
  const A=LAGO.api,S=A.S;A.cfEns();
  let seed=20261226;const rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1)),pick=a=>a[ri(0,a.length-1)];
  const out={n:0,fail:[],sales:[]};
  const bad=m=>{if(out.fail.length<8)out.fail.push(m)};
  for(let k=0;k<300;k++){
    const nl=ri(1,5),L=[];let sub=0,jumpers=0;
    for(let i=0;i<nl;i++){const price=ri(50,4000),qty=ri(1,6),rate=pick([5.5,10,20,0]),jumper=rnd()<.2;L.push({pid:'tp'+k+'_'+i,name:'Article '+i,qty,price,rate,cat:'bar',jumper,t:price*qty});sub+=price*qty;if(jumper)jumpers+=qty}
    const disc=rnd()<.5?Math.round(sub*ri(1,30)/100):0,total=sub-disc;
    const raw=L.map(l=>sub?l.t*total/sub:0),shs=raw.map(Math.floor);let rest=total-shs.reduce((a,b)=>a+b,0);
    const ord=raw.map((r,i)=>[r-Math.floor(r),i]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]);for(let j=0;j<rest;j++)shs[ord[j][1]]++;
    const vat={};const lines=L.map((l,i)=>{const sh=shs[i],v=sh-Math.round(sh/(1+l.rate/100));(vat[l.rate]=vat[l.rate]||{ttc:0,tva:0});vat[l.rate].ttc+=sh;vat[l.rate].tva+=v;return{pid:l.pid,name:l.name,qty:l.qty,price:l.price,rate:l.rate,cat:l.cat,jumper:l.jumper,ttc:sh}});
    const np=ri(1,3),ms=['cash','card','ancv'].slice(0,np);let left=total;const pay=ms.map((m,i)=>{const amt=i===np-1?left:Math.min(left,ri(0,left));left-=amt;return{m,amt}}).filter(q=>q.amt>0);
    const sale={id:'tsale'+k,ts:Date.now()+k,lines,sub,disc,discLabel:'',total,vat,pay,clientId:null,slot:null,dur:0,jumpers};
    A.cfSealOne(sale,false);S.sales.push(sale);out.sales.push(sale.id);
    /* stock : on suit une ligne pour vérifier la remise en stock */
    S.stock=S.stock||{};S.stock[lines[0].pid]={q:100,min:0};
    /* remboursements par morceaux, ordre aléatoire */
    const total0=total;let guard=0,refunded=0;const qleft=lines.map(l=>l.qty);
    while(qleft.some(q=>q>0)&&guard++<40){
      const q=qleft.map(x=>rnd()<.5?ri(0,x):0);if(!q.some(x=>x>0)){const i=qleft.findIndex(x=>x>0);q[i]=1}
      const how=rnd()<.3?'auto':(rnd()<.5?'auto':pick(ms)),pl=A.cfRefPlan(sale,q,how);
      if(pl.err){ if(!/moyen de paiement/.test(pl.err))bad('plan '+k+' : '+pl.err); const pl2=A.cfRefund(sale.id,q,'test partiel','auto');if(pl2.err){bad('auto '+k+' : '+pl2.err);break} q.forEach((x,i)=>{qleft[i]-=x});refunded+=-pl2.total;continue}
      const av=A.cfRefund(sale.id,q,'test partiel',how);
      if(av.err){bad('refund '+k+' : '+av.err);break}
      if(!av.h||av.ty!=='av'||av.rfId!==sale.id)bad('avoir non scellé '+k);
      if(av.total!==-pl.R)bad('total avoir ≠ plan '+k);
      if(av.pay.reduce((a,x)=>a+x.amt,0)!==av.total)bad('règlements ≠ total '+k);
      if(av.lines.reduce((a,l)=>a+l.ttc,0)!==av.total)bad('lignes ≠ total '+k);
      const vt=Object.values(av.vat).reduce((a,v)=>a+v.ttc,0);if(vt!==av.total)bad('TVA ttc ≠ total '+k);
      q.forEach((x,i)=>{qleft[i]-=x});refunded+=-av.total;
    }
    /* au final : tout rembourse = exactement l'inverse du ticket */
    const avs=A.cfAvOf(sale);
    const sumT=avs.reduce((a,x)=>a+x.total,0);
    if(qleft.some(q=>q>0))bad('reste à rembourser '+k);
    if(sumT!==-total0)bad('somme des avoirs '+sumT+' ≠ -'+total0+' (vente '+k+')');
    Object.keys(vat).forEach(r=>{const t=avs.reduce((a,x)=>a+((x.vat[r]||{}).ttc||0),0),v=avs.reduce((a,x)=>a+((x.vat[r]||{}).tva||0),0);if(t!==-vat[r].ttc||v!==-vat[r].tva)bad('TVA '+r+'% '+k+' : '+t+'/'+v+' vs '+vat[r].ttc+'/'+vat[r].tva)});
    ms.forEach(m=>{const o=pay.filter(x=>x.m===m).reduce((a,x)=>a+x.amt,0),r=avs.reduce((a,x)=>a+x.pay.filter(y=>y.m===m).reduce((s,y)=>s+y.amt,0),0);if(r!==-o)bad('règlement '+m+' '+k+' : '+r+' vs '+o)});
    if(!sale.cx)bad('ticket non marqué soldé '+k);
    if(S.stock[lines[0].pid].q!==100+lines[0].qty)bad('stock '+k+' : '+S.stock[lines[0].pid].q);
    /* un ticket soldé ne se rembourse plus */
    const again=A.cfRefund(sale.id,lines.map(()=>1),'encore','auto');if(!again.err)bad('double remboursement accepté '+k);
    out.n++;
  }
  const v=A.cfVerify();out.verify={ok:v.ok,issues:v.iss.filter(i=>i.k==='bad').length,tk:v.n.tk};
  return out;
});
T('300 ventes aléatoires : toutes remboursées par morceaux au centime (TTC, TVA par taux, règlements, stock)',R.n===300&&R.fail.length===0,R.fail.slice(0,3).join(' | '));
T('chaîne d’intégrité (SHA-256) valide après ~'+R.verify.tk+' tickets et avoirs',R.verify.ok&&R.verify.issues===0,JSON.stringify(R.verify));

/* ---------- garde-fous ---------- */
const G=await p.evaluate(()=>{
  const A=LAGO.api,S=A.S,o={};
  const mk=(id,lines,pay,extra)=>{const sub=lines.reduce((a,l)=>a+l.price*l.qty,0);const s={id,ts:Date.now(),lines:lines.map(l=>({...l,ttc:l.price*l.qty,rate:20,cat:'bar'})),sub,disc:0,discLabel:'',total:sub,vat:{20:{ttc:sub,tva:sub-Math.round(sub/1.2)}},pay,clientId:null,slot:null,dur:0,jumpers:0,...(extra||{})};A.cfSealOne(s,false);S.sales.push(s);return s};
  const s1=mk('g1',[{pid:'g_a',name:'A',qty:2,price:500},{pid:'g_b',name:'B',qty:1,price:300}],[{m:'cash',amt:700},{m:'card',amt:600}]);
  o.none=A.cfRefund('g1',[0,0],'motif','auto').err;
  o.tooMany=A.cfRefund('g1',[3,0],'motif','auto').err;
  o.noMotif=A.cfRefund('g1',[1,0],'  ','auto').err;
  o.badHow=A.cfRefund('g1',[2,1],'motif','gift|X').err;
  o.cashTooSmall=A.cfRefPlan(s1,[2,1],'cash').err;
  const a1=A.cfRefund('g1',[1,0],'motif','card');o.a1=a1.err||a1.pay;
  o.cardLeft=A.cfRefPlan(s1,[0,1],'card').err?'x':'ok';
  const a2=A.cfCancel('g1','solde');o.cancelRest=a2&&!a2.err?{total:a2.total,part:!!a2.part,cx:!!s1.cx}:null;
  o.sumAll=A.cfAvOf(s1).reduce((a,x)=>a+x.total,0);o.expect=-s1.total;
  /* annulation directe sans remboursement partiel : comportement d'avant conservé */
  const s2=mk('g2',[{pid:'g_c',name:'C',qty:3,price:200}],[{m:'cash',amt:600}]);
  const c2=A.cfCancel('g2','annulation entière');o.cancelFull={total:c2.total,part:!!c2.part,cx:!!s2.cx,lines:c2.lines.length,noLi:c2.lines.every(l=>l.li==null)};
  /* carnet : pas de remboursement partiel */
  const s3=mk('g3',[{pid:'g_d',name:'D',qty:2,price:900}],[{m:'cash',amt:1800}],{newPasses:['P1']});
  o.pass=A.cfRefPlan(s3,[1],'auto').err;
  /* avoir sur un avoir */
  o.avOnAv=A.cfRefund(a1.id,[1,0],'x','auto').err;
  return o;
});
T('aucune quantité : refusé',/au moins un article/.test(G.none),G.none);
T('quantité trop élevée : refusé',/Quantité trop élevée/.test(G.tooMany),G.tooMany);
T('motif obligatoire',/motif/i.test(G.noMotif),G.noMotif);
T('moyen de paiement inconnu : refusé',/moyen de paiement/.test(G.badHow),G.badHow);
T('remboursement en espèces limité à ce qui a été payé en espèces',/moyen de paiement/.test(G.cashTooSmall),G.cashTooSmall);
T('remboursement choisi en carte : 5,00 € en carte',Array.isArray(G.a1)&&G.a1.length===1&&G.a1[0].m==='card'&&G.a1[0].amt===-500,JSON.stringify(G.a1));
T('« rembourser le reste » après un partiel : solde seulement ce qui reste, ticket marqué soldé',G.cancelRest&&G.cancelRest.part===true&&G.cancelRest.cx===true&&G.cancelRest.total===-(1300-500),JSON.stringify(G.cancelRest));
T('total des deux avoirs = ticket d’origine (jamais de double remboursement)',G.sumAll===G.expect,G.sumAll+' vs '+G.expect);
T('annulation entière sans partiel : comportement d’avant (un avoir complet sans « li »)',G.cancelFull.total===-600&&!G.cancelFull.part&&G.cancelFull.cx&&G.cancelFull.noLi,JSON.stringify(G.cancelFull));
T('ticket avec carnet : remboursement partiel refusé',/carnet/.test(G.pass),G.pass);
T('un avoir ne se rembourse pas',/ne peut pas/.test(G.avOnAv),G.avOnAv);

/* ---------- places libérées sur le créneau ---------- */
const J=await p.evaluate(()=>{
  const A=LAGO.api,S=A.S;
  const s={id:'jj1',ts:Date.now(),lines:[{pid:'j_e',name:'Entrée',qty:4,price:1500,rate:20,cat:'park',jumper:true,ttc:6000},{pid:'j_s',name:'Chaussettes',qty:4,price:300,rate:20,cat:'boutique',jumper:false,ttc:1200}],sub:7200,disc:0,discLabel:'',total:7200,vat:{20:{ttc:7200,tva:1200}},pay:[{m:'card',amt:7200}],clientId:null,slot:'2026-12-27|600',dur:60,jumpers:4};
  A.cfSealOne(s,false);S.sales.push(s);
  const r1=A.cfRefund('jj1',[1,0],'un enfant absent','auto');
  const after1={jumpers:s.jumpers,slot:s.slot,jumpers0:s.jumpers0,avSlot:r1.slot,avJ:r1.jumpers};
  const r2=A.cfRefund('jj1',[3,0],'tous absents','auto');
  return{after1,final:{jumpers:s.jumpers,slot:s.slot,slot0:s.slot0},tot:r1.total+r2.total};
});
T('un joueur remboursé : 3 places restent réservées, l’avoir ne crée pas de réservation',J.after1.jumpers===3&&J.after1.slot==='2026-12-27|600'&&J.after1.jumpers0===4&&J.after1.avSlot==null&&J.after1.avJ===0,JSON.stringify(J.after1));
T('tous les joueurs remboursés : le créneau est libéré',J.final.jumpers===0&&J.final.slot===null&&J.final.slot0==='2026-12-27|600',JSON.stringify(J.final));

/* ---------- à l'écran : ticket → Rembourser une partie ---------- */
await p.evaluate(()=>{const A=LAGO.api,S=A.S;
  const s={id:'ui1',ts:Date.now(),lines:[{pid:'u_a',name:'Boisson test',qty:3,price:250,rate:10,cat:'bar',ttc:750},{pid:'u_b',name:'Snack test',qty:2,price:400,rate:5.5,cat:'bar',ttc:800}],sub:1550,disc:0,discLabel:'',total:1550,vat:{10:{ttc:750,tva:68},5.5:{ttc:800,tva:42}},pay:[{m:'cash',amt:1550}],clientId:null,slot:null,dur:0,jumpers:0};
  A.cfSealOne(s,false);S.sales.push(s);
  document.body.insertAdjacentHTML('beforeend','<button id="openui1" data-act="ticket" data-id="ui1" style="position:fixed;left:0;top:0">t</button>')});
await p.evaluate(()=>document.querySelector('#openui1').click());await p.waitForSelector('#modal .receipt');
T('écran du ticket : bouton « Rembourser une partie »',await p.locator('#modal [data-act="cf_refund"]').count()===1);
await p.locator('#modal [data-act="cf_refund"]').click();await p.waitForSelector('#rff');
T('fenêtre de remboursement : une ligne par article',await p.locator('#rff .cfrr').count()===2);
T('rien de choisi : bouton désactivé, montant 0',await p.locator('#rfok').isDisabled()&&/^0,00/.test((await p.locator('#rftot').innerText()).replace(/\s/g,' ')));
await p.locator('#rff [data-rf="+"][data-i="0"]').click();await p.locator('#rff [data-rf="+"][data-i="0"]').click();
T('2 boissons choisies : 5,00 €',/5,00/.test(await p.locator('#rftot').innerText())&&!(await p.locator('#rfok').isDisabled()),await p.locator('#rftot').innerText());
await p.locator('#rff [data-rf="+"][data-i="0"]').click();await p.locator('#rff [data-rf="+"][data-i="0"]').click();
T('on ne dépasse pas la quantité vendue (3)',(await p.locator('#rfq0').innerText())==='3');
await p.locator('#rff [data-rf="-"][data-i="0"]').click();
await p.locator('#rfok').click();await p.waitForTimeout(400);
T('motif vide : refusé, la fenêtre reste ouverte',await p.locator('#rff').count()===1&&/motif/i.test(await p.evaluate(()=>document.querySelector('#toast').textContent)));
await p.locator('#rfm').fill('Boissons renversées');await p.locator('#rfok').click();await p.waitForSelector('#modal .receipt');await p.waitForTimeout(300);
const txt=await p.locator('#modal').innerText();
T('avoir de 5,00 € établi, présenté comme un remboursement du ticket',/Avoir de 5,00/.test(txt)&&/remboursement du ticket/.test(txt),txt.replace(/\s+/g,' ').slice(0,160));
T('avoir : lignes en négatif',/-2|−2/.test(txt)||/2 ×/.test(txt));
await p.evaluate(()=>LAGO.api.closeModal());
await p.evaluate(()=>document.querySelector('#openui1').click());await p.waitForSelector('#modal .receipt');
T('ticket d’origine : bandeau « REMBOURSÉ EN PARTIE »',/REMBOURSÉ EN PARTIE/.test(await p.locator('#modal').innerText()));
T('bouton devenu « Rembourser le reste »',/Rembourser le reste/.test(await p.locator('#modal [data-act="cf_cancel"]').innerText()));
await p.locator('#modal [data-act="cf_cancel"]').click();await p.waitForSelector('#askv');await p.locator('#askv').fill('Reste du ticket');await p.locator('#askform button[type=submit]').click();await p.waitForTimeout(500);
T('le reste est remboursé : avoir de 10,50 €',/Avoir de 10,50/.test(await p.locator('#modal').innerText()),(await p.locator('#modal').innerText()).replace(/\s+/g,' ').slice(0,120));
await p.evaluate(()=>LAGO.api.closeModal());
await p.evaluate(()=>document.querySelector('#openui1').click());await p.waitForSelector('#modal .receipt');
T('ticket soldé : « ENTIÈREMENT REMBOURSÉ », plus de bouton de remboursement',/ENTIÈREMENT REMBOURSÉ/.test(await p.locator('#modal').innerText())&&await p.locator('#modal [data-act="cf_refund"]').count()===0&&await p.locator('#modal [data-act="cf_cancel"]').count()===0);
await p.evaluate(()=>LAGO.api.closeModal());
const v=await p.evaluate(()=>{const r=LAGO.api.cfVerify();return{ok:r.ok,bad:r.iss.filter(i=>i.k==='bad').length}});
T('intégrité toujours valide après les remboursements à l’écran',v.ok&&v.bad===0,JSON.stringify(v));

/* ---------- double clic sur « Valider l'encaissement » ---------- */
await p.evaluate(()=>LAGO.api.go('caisse','pos'));await p.waitForTimeout(900);
const n0=await p.evaluate(()=>LAGO.api.S.sales.length);
await p.evaluate(()=>{const A=LAGO.api,pr=A.S.products.find(x=>!x.jumper&&x.active&&x.price>0);A.tapProduct(pr.id)});await p.waitForTimeout(400);
await p.locator('#cart [data-act="pay"]').first().click();await p.waitForSelector('#modal .methods');
await p.locator('#modal [data-act="pcash"]').first().click();await p.waitForTimeout(400);
await p.locator('#modal [data-act="pexact"]').click();await p.waitForTimeout(250);await p.locator('#modal [data-act="pcashok"]').click();await p.waitForSelector('#payok:not([disabled])');
await p.locator('#payok').dblclick();await p.waitForTimeout(700);
const n1=await p.evaluate(()=>LAGO.api.S.sales.length);
T('double clic sur « Valider » : une seule vente enregistrée',n1===n0+1,n0+' → '+n1);
const nos=await p.evaluate(()=>{const L=LAGO.api.S.sales.filter(s=>s.h&&!s.id.startsWith('t')&&!s.id.startsWith('g')&&!s.id.startsWith('j')&&!s.id.startsWith('ui'));const m={};let d=0;L.forEach(s=>{if(m[s.no])d++;m[s.no]=1});return d});
T('aucun numéro de ticket en double',nos===0);
T('aucune erreur JavaScript',errs.length===0,errs.slice(0,3).join(' | ').slice(0,200));
console.log(ok?'TOUT OK':'ECHEC');await b.close();process.exit(ok?0:1)})();
