/* ===== Lago · moteur des pistes (bowling, et toute activité qui se joue sur des pistes numérotées) =====
   Fichier PARTAGÉ par l'appli (app.js) et la page publique de réservation (reserver.html) : aucune dépendance.
   - Une partie occupe une piste « minutes par joueur » × joueurs sur la piste × parties (arrondi à 5 min).
   - Un groupe trop grand pour une piste est réparti à parts égales (13 joueurs, 6 max par piste : 5 + 4 + 4).
   - Les pistes d'un même groupe peuvent être exigées côte à côte (numéros qui se suivent).
   - Les heures sont en minutes depuis minuit du JOUR D'OUVERTURE : 1 560 = 02:00 la nuit suivante.
   - L'occupation est une liste de [piste, début, fin] (fin exclue). */
(function(G){
'use strict';
const DEF={on:false,n:12,web:'',mpp:10,max:6,g:3,arr:15,end:5,step:5,adj:true,prod:'',prod2:'',ph:1080};
const int=(v,lo,hi,d)=>{v=Math.round(+v);return Number.isFinite(v)&&v>=lo&&v<=hi?v:d};
/* réglages nettoyés (valeurs hors limites remplacées par les valeurs par défaut) */
function norm(c){
  c=Object.assign({},DEF,c&&typeof c==='object'?c:{});
  return{on:c.on===true,n:int(c.n,1,60,12),web:String(c.web==null?'':c.web).slice(0,120),mpp:int(c.mpp,1,60,10),max:int(c.max,1,12,6),g:int(c.g,1,10,3),
    arr:int(c.arr,0,60,15),end:int(c.end,0,60,5),step:[5,10,15,20,30].includes(+c.step)?+c.step:5,adj:c.adj!==false,
    prod:String(c.prod||''),prod2:String(c.prod2||''),ph:int(c.ph,0,1800,1080)};
}
/* « 1-6, 9 » → [1,2,3,4,5,6,9] ; vide ou illisible → toutes les pistes */
function pool(spec,n){
  const out=new Set();
  String(spec||'').replace(/\s*-\s*/g,'-').split(/[,;\s]+/).forEach(p=>{const m=/^(\d+)(?:-(\d+))?$/.exec(p.trim());if(!m)return;let a=+m[1],b=m[2]?+m[2]:a;if(a>b){const x=a;a=b;b=x}for(let i=Math.max(1,a);i<=b&&i<=n;i++)out.add(i)});
  const L=[...out].sort((a,b)=>a-b);
  return L.length?L:Array.from({length:n},(_,i)=>i+1);
}
/* lecture stricte d'une saisie « 3 », « 5-6 », « 2, 7 » : null si illisible ou hors des pistes existantes */
function parse(spec,n){
  const t=String(spec||'').replace(/\s*-\s*/g,'-').trim();
  if(!/^\d+(-\d+)?([,;\s]+\d+(-\d+)?)*$/.test(t))return null;
  const L=pool(t,n),nums=t.split(/[,;\s]+/).flatMap(x=>x.split('-').map(Number));
  return nums.every(x=>x>=1&&x<=n)?L:null;
}
/* répartition d'un groupe : nombre minimum de pistes, joueurs répartis au plus juste (les plus grosses parts d'abord) */
function split(p,max){
  p=Math.max(1,Math.floor(+p)||1);max=Math.max(1,Math.floor(+max)||1);
  const k=Math.ceil(p/max),b=Math.floor(p/k),r=p%k;
  return Array.from({length:k},(_,i)=>b+(i<r?1:0));
}
const r5=m=>Math.ceil(m/5)*5;
/* durée d'occupation d'une piste pour n joueurs et g parties */
const dur=(n,g,c)=>r5(Math.max(1,n)*Math.max(1,g)*c.mpp);
/* durée de la réservation entière (la piste la plus chargée) */
const total=(p,g,c)=>Math.max(...split(p,c.max).map(n=>dur(n,g,c)));
const over=(a,b,x,y)=>a<y&&x<b;
function busy(occ,l,s,e){for(let i=0;i<occ.length;i++){const o=occ[i];if(o[0]===l&&o[1]<e&&s<o[2])return true}return false}
function gapBefore(occ,l,s){let x=-1e7;for(const o of occ)if(o[0]===l&&o[2]<=s&&o[2]>x)x=o[2];return s-x}
function gapAfter(occ,l,e){let x=1e7;for(const o of occ)if(o[0]===l&&o[1]>=e&&o[1]<x)x=o[1];return x-e}
/* préférence : la piste qui laisse le moins de temps perdu avant et après (on bouche les trous au lieu d'en créer),
   à égalité la piste au plus petit numéro */
const fit=(occ,l,s,e)=>Math.min(gapBefore(occ,l,s),1e6)+Math.min(gapAfter(occ,l,e),1e6)/1000;
/* placement d'une réservation qui commence à q.t : renvoie [{l,n,s,e}] ou null si impossible
   q = { p: joueurs, g: parties, t: départ, adj: pistes côte à côte } ; lanes = pistes autorisées (triées) */
function plan(occ,q,c,lanes){
  const parts=split(q.p,c.max),k=parts.length,t=q.t;
  if(!lanes||k>lanes.length)return null;
  const D=parts.map(n=>dur(n,q.g,c));
  if(q.adj&&k>1){
    let best=null,bs=Infinity;
    for(let i=0;i+k<=lanes.length;i++){
      if(lanes[i+k-1]-lanes[i]!==k-1)continue;
      let ok=true,sc=0;
      for(let j=0;j<k;j++){const l=lanes[i+j];if(busy(occ,l,t,t+D[j])){ok=false;break}sc+=fit(occ,l,t,t+D[j])}
      if(ok&&sc<bs){bs=sc;best=i}
    }
    if(best===null)return null;
    return parts.map((n,j)=>({l:lanes[best+j],n,s:t,e:t+D[j]}));
  }
  const used=new Set(),out=[];
  for(let j=0;j<k;j++){
    let bl=0,bs=Infinity;
    for(const l of lanes){if(used.has(l)||busy(occ,l,t,t+D[j]))continue;const sc=fit(occ,l,t,t+D[j]);if(sc<bs){bs=sc;bl=l}}
    if(!bl)return null;
    used.add(bl);out.push({l:bl,n:parts[j],s:t,e:t+D[j]});
  }
  return out.sort((a,b)=>a.l-b.l);
}
/* tous les départs possibles d'une journée : [{t, pl}] (pl = null quand c'est complet)
   o / cl : ouverture et fermeture (minutes) ; from : premier départ autorisé (délai de réservation, heure actuelle) */
function slots(occ,q,c,lanes,o,cl,from){
  const out=[],D=total(q.p,q.g,c),st=c.step;
  let t=o;if(from>o)t=o+Math.ceil((from-o)/st)*st;
  for(;t+D<=cl-c.end;t+=st)out.push({t,pl:plan(occ,{p:q.p,g:q.g,t,adj:q.adj},c,lanes)});
  return out;
}
/* compteurs publics d'une réservation en ligne : une case par piste et par tranche de 5 min (« p3_204 » = piste 3, 17:00) */
function cells(pl){const k=[];(pl||[]).forEach(x=>{for(let m=x.s;m<x.e;m+=5)k.push('p'+x.l+'_'+(m/5))});return k}
/* compteurs publics → occupation, tranches voisines fusionnées */
function fromCells(web){
  const by={};
  for(const k in (web||{})){const m=/^p(\d+)_(\d+)$/.exec(k);if(m&&+web[k]>0)(by[m[1]]=by[m[1]]||[]).push(+m[2]*5)}
  const occ=[];
  Object.keys(by).forEach(l=>{const L=by[l].sort((a,b)=>a-b);let s=L[0],e=s+5;for(let i=1;i<L.length;i++){if(L[i]===e)e+=5;else{occ.push([+l,s,e]);s=L[i];e=s+5}}occ.push([+l,s,e])});
  return occ;
}
const pad=n=>String(n).padStart(2,'0');
/* heure lisible, minuit et au-delà compris (1 560 → 02:00) */
const hm=m=>{m=((Math.round(m)%1440)+1440)%1440;return pad(Math.floor(m/60))+':'+pad(m%60)};
/* « Piste 3 », « Pistes 3 et 4 », « Pistes 3 à 6 », « Pistes 2, 5 et 9 » */
function names(L){
  L=[...new Set((L||[]).map(x=>typeof x==='object'?x.l:x))].sort((a,b)=>a-b);
  if(!L.length)return '';
  if(L.length===1)return 'Piste '+L[0];
  if(L.length>2&&L[L.length-1]-L[0]===L.length-1)return 'Pistes '+L[0]+' à '+L[L.length-1];
  return 'Pistes '+L.slice(0,-1).join(', ')+' et '+L[L.length-1];
}
/* durée lisible : 80 → « 1 h 20 » */
const durTxt=m=>m<60?m+' min':(m%60?Math.floor(m/60)+' h '+pad(m%60):(m/60)+' h');
G.LANES={DEF,norm,pool,parse,split,dur,total,over,busy,plan,slots,cells,fromCells,hm,names,durTxt};
})(typeof window!=='undefined'?window:globalThis);
