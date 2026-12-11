/* Moteur de traduction des pages publiques (réservation, paiement, inscription, écran TV).
   Fichier GÉNÉRÉ par `node i18n/outils/pub.js` à partir du moteur de app.js : ne pas modifier à la main.
   Dictionnaires : i18n/pub/<code>.json (uniquement les textes de ces pages). */
(function(){
'use strict';
var SC=document.currentScript,SEL=!(SC&&SC.getAttribute('data-sel')==='0'),AUTO=!(SC&&SC.getAttribute('data-auto')==='0');
//@@MOTEUR@@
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
