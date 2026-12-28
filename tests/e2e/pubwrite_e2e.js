/* Écritures du gérant dans pub/<clé> : par le serveur Lago Cloud quand l'appareil a le jeton, sinon (ou si le serveur échoue) directement dans Firebase. Réseau entièrement simulé : aucune donnée réelle. */
const {chromium}=require('playwright');
const base='http://localhost:8874/index.html';
(async()=>{const b=await chromium.launch();let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
const ctx=await b.newContext({locale:'fr-FR',viewport:{width:1280,height:800}});const p=await ctx.newPage();const errs=[];
p.on('pageerror',e=>errs.push(e.message));
const W='lago-test.workers.dev',F='lago-test-default-rtdb.europe-west1.firebasedatabase.app';const seen=[];let mode='ok';
await ctx.route(/^https:\/\/(lago-test\.workers\.dev|lago-test-default-rtdb\.europe-west1\.firebasedatabase\.app)\//,async r=>{
  const q=r.request(),u=new URL(q.url());seen.push({h:u.host,path:u.pathname,m:q.method(),body:q.postData()});
  if(u.host===W){
    if(mode==='ok')return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"n":1}',headers:{'access-control-allow-origin':'*'}});
    if(mode==='500')return r.fulfill({status:500,contentType:'application/json',body:'{"error":"x"}',headers:{'access-control-allow-origin':'*'}});
    if(mode==='403')return r.fulfill({status:403,contentType:'application/json',body:'{"error":"Ce site est déjà relié à un autre espace."}',headers:{'access-control-allow-origin':'*'}});
    return r.abort('failed');
  }
  if(mode==='fbdeny')return r.fulfill({status:401,body:'{"error":"Permission denied"}',headers:{'access-control-allow-origin':'*'}});
  return r.fulfill({status:200,contentType:'application/json',body:'null',headers:{'access-control-allow-origin':'*','access-control-allow-methods':'*','access-control-allow-headers':'*'}});
});
await ctx.route('**/*',r=>r.fallback());
await p.goto(base);await p.waitForSelector('.gw');
await p.evaluate(()=>{sessionStorage.clear();sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1');sessionStorage.setItem('lago-demo-tour','off');sessionStorage.setItem('lago-demo-sector','parc-trampoline')});
await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1000);
const K='abcdefghij0123456789';
const cfg=o=>p.evaluate(({o,K})=>{const A=LAGO.api;localStorage.setItem('lago-cloud',JSON.stringify(o));A.S.settings.web=Object.assign({},A.S.settings.web||{},{k:K});return true},{o,K});
const run=async(ops)=>{seen.length=0;const r=await p.evaluate(ops=>LAGO.api.pubWrite(ops),ops);return{r,seen:seen.slice()}};
const owner={u:'https://'+F,r:'c/abcdefghijklmnopqrstuv',o:'JETON-PROPRIETAIRE',m:1,w:'https://'+W};
const ops=[{m:'PATCH',p:'',v:{cfg:{v:1,name:'Salle'},base:{'2026-12-30':{o:600,c:1380,l:[0,1]}}}}];

await cfg(owner);
let x=await run(ops);
T('propriétaire : une seule requête, vers le serveur',x.seen.length===1&&x.seen[0].h===W&&x.seen[0].path==='/v1/pub/write'&&x.seen[0].m==='POST',JSON.stringify(x.seen.map(s=>s.h+s.path)));
const sent=JSON.parse(x.seen[0].body||'{}');
T('le serveur reçoit espace, jeton, clé et opérations',sent.r===owner.r&&sent.o===owner.o&&sent.k===K&&JSON.stringify(sent.ops)===JSON.stringify(ops),Object.keys(sent).join(','));
T('résultat : ok, par le serveur, rien envoyé directement à Firebase',x.r.ok&&x.r.via==='srv'&&!x.seen.some(s=>s.h===F));

mode='500';x=await run(ops);
T('serveur en erreur : repli sur l’écriture directe (PATCH sur pub/<clé>/)',x.r.ok&&x.r.via==='fb'&&x.seen.length===2&&x.seen[1].h===F&&x.seen[1].m==='PATCH'&&x.seen[1].path==='/pub/'+K+'/.json'&&JSON.stringify(JSON.parse(x.seen[1].body))===JSON.stringify(ops[0].v),JSON.stringify(x.seen.map(s=>s.h+':'+s.m+s.path)));
mode='403';x=await run(ops);
T('serveur qui refuse (clé d’un autre espace) : repli direct',x.r.ok&&x.r.via==='fb'&&x.seen[0].h===W&&x.seen[1].h===F);
mode='down';x=await run(ops);
T('serveur injoignable : repli direct',x.r.ok&&x.r.via==='fb');
mode='fbdeny';x=await run(ops);
T('règles Firebase durcies et serveur indisponible : échec signalé avec le code (pas de faux succès)',!x.r.ok&&x.r.status===401&&x.r.via==='fb',JSON.stringify(x.r));

mode='ok';
await cfg({...owner,o:undefined});
x=await run(ops);
T('appareil sans jeton (employé) : direct seulement, aucun appel au serveur',x.r.ok&&x.r.via==='fb'&&x.seen.length===1&&x.seen[0].h===F);
await cfg({u:'https://'+F,r:'room'});
x=await run(ops);
T('base personnelle (pas de Lago Cloud) : direct seulement',x.r.ok&&x.r.via==='fb'&&x.seen.every(s=>s.h===F));
await cfg(owner);await p.evaluate(()=>{LAGO.api.S.settings.web.k='courte123'});
x=await run(ops);
T('clé trop courte : pas d’appel au serveur',x.r.via==='fb'&&!x.seen.some(s=>s.h===W));
await p.evaluate(K=>{LAGO.api.S.settings.web.k=K},K);

/* suppression : pas de corps, méthode DELETE ; plusieurs opérations dans l'ordre */
await cfg({...owner,o:undefined});
x=await run([{m:'DELETE',p:'req/demande0001'},{m:'DELETE',p:'req/demande0002'},{m:'PUT',p:'pay',v:{b:'{}',s:'s',t:1}},{m:'PUT',p:'web',v:null}]);
const fb=x.seen.filter(s=>s.h===F&&s.m!=='OPTIONS');
T('direct : DELETE sans corps, PUT avec corps, dans l’ordre',fb.map(s=>s.m+' '+s.path.replace('/pub/'+K+'/','')).join(' | ')==='DELETE req/demande0001.json | DELETE req/demande0002.json | PUT pay.json | PUT web.json'&&fb[0].body===null&&fb[3].body==='null',fb.map(s=>s.m+' '+s.path).join(' | '));

/* chemins réels de l'appli */
await cfg(owner);
const real=await p.evaluate(async K=>{
  const A=LAGO.api,w=A.S.settings.web;Object.assign(w,{on:true,k:K,pub:{kty:'RSA'},priv:{kty:'RSA'}});
  return{ready:typeof A.cloudOn==='function'?A.cloudOn():null}
},K);
T('l’espace de test est reconnu comme connecté',real.ready===true);
if(real.ready){
  seen.length=0;const pub=await p.evaluate(()=>LAGO.api.webPublish?LAGO.api.webPublish(true):'absent');
  const srv=seen.filter(s=>s.h===W);
  T('publication de la réservation : par le serveur, avec cfg et base dans une seule opération',pub===true&&srv.length===1&&(()=>{const o=JSON.parse(srv[0].body).ops;return o.length===1&&o[0].m==='PATCH'&&o[0].p===''&&o[0].v.cfg&&'base' in o[0].v})(),pub==='absent'?'webPublish non exporté':srv.length+' appels');
}
T('aucune erreur JavaScript',errs.length===0,errs.slice(0,2).join(' | '));
console.log(ok?'TOUT OK':'ECHEC');await b.close();process.exit(ok?0:1)})();
