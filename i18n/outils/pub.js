#!/usr/bin/env node
/* Génère le moteur et les dictionnaires des pages publiques :
     i18n/pub.js            moteur (copie du moteur de app.js + sélecteur de langue)
     i18n/pub/<code>.json   uniquement les textes de ces pages (liste : i18n/pub-fr.json)
   Usage : node i18n/outils/pub.js   (à relancer après chaque changement de texte ou de traduction) */
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..','..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const a=app.indexOf('const I18N={'),b=app.indexOf('let fmt=new Intl.NumberFormat');
if(a<0||b<0)throw new Error('repères du moteur introuvables dans app.js');
let core=app.slice(a,b);
/* le chargement du dictionnaire est propre aux pages publiques */
core=core.replace(/async function i18nFetch[\s\S]*$/,'');
core=core.replace(/const LOC=\(\)=>I18N\.loc;\n/,'');
let modele=fs.readFileSync(path.join(__dirname,'pub-modele.js'),'utf8');
fs.writeFileSync(path.join(root,'i18n','pub.js'),modele.replace('//@@MOTEUR@@',()=>core+'\n'));
const keys=JSON.parse(fs.readFileSync(path.join(root,'i18n','pub-fr.json'),'utf8'));
fs.mkdirSync(path.join(root,'i18n','pub'),{recursive:true});
const langs=JSON.parse(fs.readFileSync(path.join(root,'i18n','langues.json'),'utf8'));
for(const l of langs){
  if(l.code==='fr')continue;
  let d;try{d=JSON.parse(fs.readFileSync(path.join(root,'i18n',l.code+'.json'),'utf8'))}catch(e){continue}
  const o={};let n=0;
  /* textes des pages + les morceaux utiles aux textes composés (ex. « {0} · {1} ») */
  const want=new Set();
  const segs=k=>{const q=[k];while(q.length){const x=q.pop().trim();if(!x||want.has(x))continue;want.add(x);
    const m=x.replace(/\s+[·—–:]$/,'');if(m!==x)q.push(m);
    const f=x.replace(/[.!?…]+$/,'');if(f!==x)q.push(f);
    x.split(/(?<=[.!?…])\s+(?=[A-ZÀ-ÝÉ«“‘(→])|\s[·—–|]\s|\s:\s/).forEach(y=>{if(y!==x)q.push(y)})}};
  keys.forEach(segs);
  for(const k of want){if(typeof d[k]==='string'){o[k]=d[k];n++}}
  fs.writeFileSync(path.join(root,'i18n','pub',l.code+'.json'),JSON.stringify(o,null,0));
  console.log(l.code,n+' (pages : '+keys.length+')','textes →','i18n/pub/'+l.code+'.json');
}
