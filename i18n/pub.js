/* Moteur de traduction des pages publiques (réservation, paiement, inscription, écran TV).
   Fichier GÉNÉRÉ par `node i18n/outils/pub.js` à partir du moteur de app.js : ne pas modifier à la main.
   Dictionnaires : i18n/pub/<code>.json (uniquement les textes de ces pages). */
(function(){
'use strict';
var SC=document.currentScript,SEL=!(SC&&SC.getAttribute('data-sel')==='0'),AUTO=!(SC&&SC.getAttribute('data-auto')==='0');
const I18N={lang:'fr',loc:'fr-FR',map:null,pats:null,cache:new Map(),orig:new WeakMap(),done:new WeakMap(),av:new WeakMap(),dicts:{},list:[['fr','Français'],['en','English']],mo:null};
const LOCALES={fr:'fr-FR',en:'en-GB',es:'es-ES',de:'de-DE',it:'it-IT',pt:'pt-PT',nl:'nl-NL',pl:'pl-PL',ca:'ca-ES',sv:'sv-SE',da:'da-DK',nb:'nb-NO',fi:'fi-FI',el:'el-GR',ro:'ro-RO',cs:'cs-CZ',hu:'hu-HU',tr:'tr-TR',ru:'ru-RU',uk:'uk-UA',ar:'ar',he:'he-IL',ja:'ja-JP',zh:'zh-CN',ko:'ko-KR',id:'id-ID',vi:'vi-VN',th:'th-TH'};
const I18N_RTL=['ar','he','fa','ur'];
const I18N_ATTRS=['placeholder','title','aria-label','alt','data-tip','label'];
const I18N_SKIP='script,style,textarea,pre,code,[translate="no"],[data-notr]';
const I18N_NOATTR='[translate="no"],[data-notr]';
const i18nNorm=s=>s.replace(/\s+/g,' ');
const i18nEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function i18nBuild(dict){
  const map=new Map(),pats=new Map();
  const extra=[];
  /* « · 4 h de gestion » : le morceau sans le séparateur du début est aussi connu (les textes composés sont découpés sur les séparateurs) */
  const aug={};
  for(const k in dict){
    const v=dict[k];if(typeof v!=='string')continue;
    const a1=/^([·,:;+–—]\s*)([\s\S]+)$/.exec(k),a2=/^([·,:;+–—]\s*)([\s\S]+)$/.exec(v);
    if(a1&&a2&&a1[1].trim()===a2[1].trim()&&/[A-Za-zÀ-ÿ]/.test(a1[2])&&!(a1[2] in dict))aug[a1[2]]=a2[2];
  }
  /* « {3} · comparé à {4} » : la fin après la variable et le séparateur est aussi connue seule */
  for(const k in dict){
    const v=dict[k];if(typeof v!=='string')continue;
    const b1=/^(?:\{\d+\})+\s*([·—–:,])\s+([\s\S]+)$/.exec(k),b2=/^(?:\{\d+\})+\s*([·—–:,])\s+([\s\S]+)$/.exec(v);
    if(b1&&b2&&b1[1]===b2[1]&&/[A-Za-zÀ-ÿ]{3}/.test(b1[2])&&!(b1[2] in dict)&&!(b1[2] in aug))aug[b1[2]]=b2[2];
  }
  for(const k in aug)dict[k]=aug[k];
  for(const k in dict){
    const v=dict[k];if(typeof v!=='string'||!v)continue;
    if(/\{\d+\}/.test(k)){
      if(k===v)continue;
      const parts=k.split(/(\{\d+\})/),nums=[];
      parts.forEach(p=>{const m=/^\{(\d+)\}$/.exec(p);if(m)nums.push(+m[1])});
      /* garde-fous : un modèle qui commence ET finit par une variable avec très peu de lettres (« {0} de {1} ») attraperait n'importe quelle phrase ;
         une variable collée à un mot (« jour{1} ») est d'abord une marque d'accord (s, e, ées…) ; si rien ne correspond, 2e essai plus souple */
      const letters=k.replace(/\{\d+\}/g,'').replace(/[^A-Za-zÀ-ÿ]/g,'').length,contains=!parts[0].trim()&&!parts[parts.length-1].trim(),strict=contains&&letters<4;
      const prefixShort=!!parts[0].trim()&&!parts[parts.length-1].trim()&&letters<=4;
      let hasSfx=false;
      const build=relax=>{
        let src='^',seen=false;
        parts.forEach((p,i)=>{
          const m=/^\{(\d+)\}$/.exec(p);if(!m){if(p.trim())seen=true;src+=i18nEsc(i18nNorm(p));return}
          const sfx=/[A-Za-zÀ-ÿ)]$/.test(parts[i-1]||'')&&!(i===parts.length-2&&!parts[parts.length-1]&&letters>=6&&/\s/.test((parts[i-1]||'').trim()));
          if(sfx&&!relax){hasSfx=true;src+='((?:es|ées|ée|és|ents|ent|nt|aux|s|x|e|é)?|\\(s\\)|\\(e\\)|\\(es\\))'}
          else if(strict)src+='((?:\\d[^\\s]{0,10})?)';
          else if(contains&&!seen&&letters<10)src+='((?:\\d[\\d\\s.,:h€%/-]{0,12})?)';
          else if(parts[i+1]&&parts[i+1].trim()==='.'&&/^\{\d+\}$/.test(parts[i+2]||''))src+='([\\s\\S]*)';
          else if(prefixShort&&i===parts.length-2)src+='((?:[\\dA-ZÀ-Ý«“‘#(+±-]|n°|[\\w.+-]+@)[\\s\\S]*?)';
          else src+='([\\s\\S]*?)';
        });
        return new RegExp(src+'$');
      };
      let re,re2=null;try{re=build(false);if(hasSfx)re2=build(true)}catch(e){continue}
      const pre=i18nNorm(parts[0]).slice(0,1).toLowerCase(),lit=k.replace(/\{\d+\}/g,'').length;
      const b=pats.get(pre)||[];b.push({re,re2,v,nums,lit});pats.set(pre,b);
      /* variante sans la variable de début ou de fin (quand la valeur est un bloc HTML à part) */
      const tail=/\s*(\{\d+\})\s*$/.exec(k),head=/^\s*(\{\d+\})\s*/.exec(k);
      if(tail&&v.indexOf(tail[1])>=0){const k2=k.slice(0,tail.index),v2=v.replace(new RegExp('\\s*'+i18nEsc(tail[1])+'\\s*$'),'');if(/[A-Za-zÀ-ÿ]{2}/.test(k2)&&!/\{\d+\}/.test(k2)&&v2!==v)extra.push([i18nNorm(k2),v2])}
      if(head&&v.indexOf(head[1])>=0){const k2=k.slice(head[0].length),v2=v.replace(new RegExp('^\\s*'+i18nEsc(head[1])+'\\s*'),'');if(/[A-Za-zÀ-ÿ]{2}/.test(k2)&&!/\{\d+\}/.test(k2)&&v2!==v)extra.push([i18nNorm(k2),v2])}
    }else if(k!==v)map.set(i18nNorm(k),v);
  }
  extra.forEach(([k,v])=>{if(!map.has(k))map.set(k,v)});
  const all=pats.get('')||[];pats.forEach((b,k)=>{if(k!=='')pats.set(k,b.concat(all))});
  pats.forEach(b=>b.sort((a,c)=>c.lit-a.lit));
  return {map,pats};
}
/* valeur variable d'un modèle (ex. « Espèces » dans « {0} article{1} · {2} ») : traduite si c'est un texte connu */
function i18nArg(x,d){
  const D=I18N.map;if(!D||x.length>700||!/[A-Za-zÀ-ÿ]{2}/.test(x))return x;
  const m=/^(\s*)([\s\S]*?)(\s*)$/.exec(x),v=D.get(i18nNorm(m[2]));
  if(v!==undefined)return m[1]+v+m[3];
  const r=(d||0)<4?i18nLookup(i18nNorm(m[2]),(d||0)+1):null;
  return r===null?x:m[1]+r+m[3];
}
/* texte composé (phrases à la suite, « A · B · C », « Libellé : valeur », « → … ») : chaque morceau est traduit séparément, du séparateur le plus fort au plus faible */
const I18N_SEPS=[/[.!?…]\s+(?=[A-ZÀ-ÝÉ«“‘(→])/g,/\s[·—–|]\s/g,/\s:\s/g];
function i18nSplit(key,d){
  let m=/^([·—–→+•]\s+)([\s\S]+)$/.exec(key);
  if(m){const r=i18nLookup(m[2],d+1);return r===null?null:m[1]+r}
  m=/^([\s\S]+?)(\s+[·—–:])$/.exec(key);
  if(m){const r=i18nLookup(m[1],d+1);return r===null?null:r+m[2]}
  for(const sep of I18N_SEPS){
    const parts=[],seps=[];let last=0,x;sep.lastIndex=0;
    while((x=sep.exec(key))){
      if(/^[.!?…]/.test(x[0])){parts.push(key.slice(last,x.index+1));seps.push(x[0].slice(1))}
      else{parts.push(key.slice(last,x.index));seps.push(x[0]===' : '?': ':x[0])}
      last=x.index+x[0].length;
    }
    if(!parts.length)continue;
    parts.push(key.slice(last));
    let any=false;
    const out=parts.map(p=>{const r=p.trim()?i18nLookup(p,d+1):null;if(r!==null){any=true;return r}return p});
    if(any)return out.map((p,i)=>p+(seps[i]||'')).join('');
  }
  /* même texte sans (ou avec) le point final */
  m=/^([\s\S]*[^\s.!?…])([.!?…]+)$/.exec(key);
  if(m){const r=i18nLookup(m[1],d+1);if(r!==null)return r+m[2]}
  else if(d>0){const r=i18nLookup(key+'.',d+1);if(r!==null)return r.replace(/\.$/,'')}
  /* liste séparée par des virgules (« nom, SIRET, adresse ») : en dernier recours, chaque élément seul */
  if(d<=1&&/,\s/.test(key)){
    const it=key.split(/,\s+/);let any=false;
    const o=it.map(x=>{const r=i18nLookup(x,d+1);if(r!==null){any=true;return r}return x});
    if(any)return o.join(', ');
  }
  return null;
}
function i18nLookup(key,d){
  d=d||0;
  const D=I18N.map;let v=D.get(key);if(v!==undefined)return v;
  const b=key.slice(0,1).toLowerCase();
  const list=I18N.pats.get(b)||I18N.pats.get('');
  /* {N} = valeur ; {N|singulier|pluriel} = forme au singulier si la valeur est vide ou 1 (marque de pluriel « s » ou nombre), sinon au pluriel */
  const sub=(p,m)=>p.v.replace(/\{(\d+)(?:\|([^|{}]*)\|([^|{}]*))?\}/g,(x,n,a1,b1)=>{const i=p.nums.indexOf(+n);if(i<0)return x;if(a1!==undefined){const g=i18nNorm(m[i+1]).trim();return g===''||g==='1'?a1:b1}return i18nArg(m[i+1],d)});
  if(list){
    for(const p of list){const m=p.re.exec(key);if(m)return sub(p,m)}
    for(const p of list){if(!p.re2)continue;const m=p.re2.exec(key);if(m)return sub(p,m)}
  }
  return d<5?i18nSplit(key,d):null;
}
/* traduit un texte (renvoie le texte d'origine s'il n'y a pas de traduction) */
function tr(s){
  if(I18N.lang==='fr'||s==null||!I18N.map)return s;
  s=String(s);
  const m=/^(\s*)([\s\S]*?)(\s*)$/.exec(s);if(!m[2])return s;
  const key=i18nNorm(m[2]);
  let r=I18N.cache.get(key);
  if(r===undefined){r=i18nLookup(key);if(I18N.cache.size>6000)I18N.cache.clear();I18N.cache.set(key,r)}
  return r===null?s:m[1]+r+m[3];
}
/* traduction « exacte » : seulement si le texte entier est dans le dictionnaire (valeurs saisies, listes de choix) ; jamais de motif ni de découpe */
function trx(s){
  if(I18N.lang==='fr'||s==null||!I18N.map)return s;
  const t=String(s),m=/^(\s*)([\s\S]*?)(\s*)$/.exec(t);if(!m[2])return t;
  const v=I18N.map.get(i18nNorm(m[2]));
  return v===undefined||/\{\d/.test(v)?t:m[1]+v+m[3];
}
/* texte avec une donnée saisie (nom, motif, adresse) : pd() la met à l'abri, trq() traduit le libellé autour puis la remet en place */
const TRD=[];
const pd=v=>{TRD.push(String(v==null?'':v));return '\uE000'+(TRD.length-1)+'\uE001'};
const trq=s=>{const r=tr(s).replace(/\uE000(\d+)\uE001/g,(m,i)=>TRD[+i]!==undefined?TRD[+i]:'');TRD.length=0;return r};
/* vrai si le texte de l'élément est « fr » (ou sa traduction) : pour le code qui retrouve un titre à l'écran */
const isT=(el,fr)=>{const t=(el.textContent||'').trim();return t===fr||t===tr(fr)};
function i18nText(n){
  const v=n.nodeValue;if(!v||v.length<2||!/[A-Za-zÀ-ÿ]/.test(v))return;
  if(I18N.done.get(n)===v)return;
  const t=tr(v);if(t!==v){I18N.orig.set(n,v);I18N.done.set(n,t);n.nodeValue=t}
}
function i18nAttrs(el){
  for(const a of I18N_ATTRS){
    const v=el.getAttribute(a);if(!v)continue;
    let rec=I18N.av.get(el);if(rec&&rec[a]&&rec[a].t===v)continue;
    const t=tr(v);if(t!==v){if(!rec){rec={};I18N.av.set(el,rec)}rec[a]={o:v,t};el.setAttribute(a,t)}
  }
}
function i18nWalk(root){
  if(I18N.lang==='fr'||!I18N.map||!root)return;
  if(root.nodeType===3){const p=root.parentElement;if(!p||!p.closest(I18N_SKIP))i18nText(root);return}
  if(root.nodeType===1){if(root.tagName==='TEXTAREA'&&!root.closest(I18N_NOATTR))i18nAttrs(root);if(root.closest(I18N_SKIP))return;i18nAttrs(root)}
  else if(root.nodeType!==9&&root.nodeType!==11)return;
  const w=document.createTreeWalker(root,5,{acceptNode(n){if(n.nodeType===1){if(n.matches(I18N_SKIP)){if(n.tagName==='TEXTAREA'&&!n.closest(I18N_NOATTR))i18nAttrs(n);return 2}i18nAttrs(n);return 3}return 1}});
  let n;while((n=w.nextNode()))i18nText(n);
}
/* retour au texte d'origine (changement de langue) */
function i18nRestore(root){
  const w=document.createTreeWalker(root,5,null);let n;
  while((n=w.nextNode())){
    if(n.nodeType===3){const o=I18N.orig.get(n);if(o!==undefined&&I18N.done.get(n)===n.nodeValue){n.nodeValue=o;I18N.done.delete(n)}}
    else{const rec=I18N.av.get(n);if(rec){for(const a in rec)if(n.getAttribute(a)===rec[a].t)n.setAttribute(a,rec[a].o);I18N.av.delete(n)}}
  }
}
function i18nWatch(){
  if(I18N.mo||typeof MutationObserver==='undefined')return;
  I18N.mo=new MutationObserver(ms=>{
    if(I18N.lang==='fr')return;
    for(const m of ms){
      if(m.type==='childList')m.addedNodes.forEach(n=>i18nWalk(n));
      else if(m.type==='characterData')i18nWalk(m.target);
      else if(m.type==='attributes'&&m.target.nodeType===1&&!m.target.closest(m.target.tagName==='TEXTAREA'?I18N_NOATTR:I18N_SKIP))i18nAttrs(m.target);
    }
  });
  I18N.mo.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:I18N_ATTRS});
}


/* ---- choix de la langue ---- */
var LIST=[['fr','Français'],['en','English']];
function stored(){try{return localStorage.getItem('lago-lang-pub')||''}catch(e){return ''}}
function qlang(){try{return new URLSearchParams(location.search).get('lang')||''}catch(e){return ''}}
var ALIAS={no:'nb',nn:'nb',iw:'he'};
function norm(c){c=String(c||'').toLowerCase().slice(0,2);return ALIAS[c]||c}
function pick(list){
  var ok=function(c){return c&&list.some(function(l){return l[0]===c})};
  var q=norm(qlang());if(ok(q))return q;
  var s=stored();if(ok(s))return s;
  if(AUTO){var nl=(navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||'fr']);
    for(var i=0;i<nl.length;i++){var c=norm(nl[i]);if(ok(c))return c}}
  return 'fr';
}
async function load(lang){
  if(I18N.dicts[lang])return I18N.dicts[lang];
  try{var r=await fetch('i18n/pub/'+lang+'.json');if(!r.ok)return null;return I18N.dicts[lang]=i18nBuild(await r.json())}catch(e){return null}
}
function apply(lang,built){
  I18N.lang='fr';i18nRestore(document);I18N.cache.clear();
  if(lang==='fr'||!built){I18N.lang='fr';I18N.map=null;I18N.pats=null;I18N.loc='fr-FR'}
  else{I18N.map=built.map;I18N.pats=built.pats;I18N.lang=lang;I18N.loc=LOCALES[lang]||'fr-FR'}
  var de=document.documentElement;de.lang=I18N.lang;de.dir=I18N_RTL.indexOf(I18N.lang)>=0?'rtl':'ltr';
  window.__LOC=I18N.loc;window.__LANG=I18N.lang;
  if(I18N.lang!=='fr'){i18nWatch();i18nWalk(document)}
}
function menu(){
  var old=document.getElementById('lgmenu');if(old){old.remove();return}
  var m=document.createElement('div');m.id='lgmenu';m.setAttribute('translate','no');
  m.setAttribute('style','position:fixed;top:48px;right:10px;z-index:99999;background:#fff;color:#0E1A3A;border-radius:12px;box-shadow:0 8px 30px rgba(14,26,58,.25);padding:6px;max-height:70vh;overflow:auto;min-width:150px;font:14px/1.3 system-ui,sans-serif');
  LIST.forEach(function(l){
    var b=document.createElement('button');b.type='button';b.textContent=l[1]+(l[0]===I18N.lang?'  ✓':'');
    b.setAttribute('style','display:block;width:100%;text-align:left;border:0;background:none;padding:10px 12px;border-radius:8px;font:inherit;cursor:pointer;color:inherit'+(l[0]===I18N.lang?';font-weight:800':''));
    b.onclick=async function(){var bt=await load(l[0]);if(l[0]!=='fr'&&!bt)return;try{localStorage.setItem('lago-lang-pub',l[0])}catch(e){}apply(l[0],bt);m.remove();var s=document.getElementById('lgsel');if(s)s.firstChild.textContent=' '+l[0].toUpperCase();document.dispatchEvent(new CustomEvent('lago-lang',{detail:l[0]}))};
    m.appendChild(b)});
  document.body.appendChild(m);
  setTimeout(function(){document.addEventListener('click',function f(e){if(!m.contains(e.target)){m.remove();document.removeEventListener('click',f,true)}},true)},0);
}
function button(){
  if(!SEL||LIST.length<2||document.getElementById('lgsel'))return;
  var b=document.createElement('button');b.id='lgsel';b.type='button';b.setAttribute('translate','no');b.setAttribute('aria-label','Langue / Language');
  b.setAttribute('style','position:fixed;top:10px;right:10px;z-index:99998;display:flex;align-items:center;gap:6px;border:1.5px solid rgba(14,26,58,.18);background:rgba(255,255,255,.92);color:#0E1A3A;border-radius:999px;padding:7px 12px;font:700 13px system-ui,sans-serif;cursor:pointer;backdrop-filter:blur(6px)');
  b.innerHTML='<span> '+I18N.lang.toUpperCase()+'</span>';b.insertAdjacentHTML('afterbegin','<span aria-hidden="true">🌐</span>');
  b.onclick=function(e){e.stopPropagation();menu()};
  document.body.appendChild(b);
}
async function boot(){
  var lang='fr';
  try{
    try{var r=await fetch('i18n/langues.json');if(r.ok){var l=await r.json();if(Array.isArray(l)&&l.length)LIST=l.map(function(x){return [x.code,x.nom]})}}catch(e){}
    lang=pick(LIST);
    if(lang!=='fr'){var b=await load(lang);if(b)apply(lang,b);else lang='fr'}
    else{window.__LOC='fr-FR';window.__LANG='fr'}
    i18nWatch();
  }finally{document.documentElement.classList.remove('i18n-wait')}
  if(document.body)button();else document.addEventListener('DOMContentLoaded',button);
}
/* langue connue tout de suite (formats de dates et de montants), avant même le chargement du dictionnaire */
(function(){var q=norm(qlang()),s=stored(),c=q||s;if(!c&&AUTO)c=norm(navigator.language||'fr');
  window.__LOC=LOCALES[c]&&c!=='fr'?LOCALES[c]:'fr-FR';
  if(c&&c!=='fr'){document.documentElement.classList.add('i18n-wait');var st=document.createElement('style');st.textContent='html.i18n-wait body{visibility:hidden}';document.head.appendChild(st);setTimeout(function(){document.documentElement.classList.remove('i18n-wait')},4000)}})();
window.tr=tr;window.I18N=I18N;
boot();
})();
