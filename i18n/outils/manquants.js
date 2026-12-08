#!/usr/bin/env node
/* Liste les textes français (i18n/fr.json) qui n'ont pas encore de traduction dans i18n/<code>.json
   Usage : node i18n/outils/manquants.js en        → affiche les manquants
           node i18n/outils/manquants.js zz --liste f.json → écrit la liste ordonnée (textes des pages publiques d'abord) à traduire
           node i18n/outils/manquants.js en --json → écrit i18n/<code>.a-traduire.json (clé: "")           */
const fs=require('fs'),path=require('path');
const dir=path.join(__dirname,'..');
const code=process.argv[2];
if(!code){console.error('Usage : node i18n/outils/manquants.js <code-langue> [--json]');process.exit(1)}
const frj=JSON.parse(fs.readFileSync(path.join(dir,'fr.json'),'utf8')),fr=Array.isArray(frj)?frj:Object.keys(frj);
let tr={};try{tr=JSON.parse(fs.readFileSync(path.join(dir,code+'.json'),'utf8'))}catch(e){}
/* on ignore le code, les sélecteurs et les mots isolés qui s'écrivent pareil dans toutes les langues */
const technique=t=>{const s=t.trim();if(!/\s/.test(s)&&!/[àâçéèêëîïôûùüÿœ]/i.test(s)&&!/^[A-ZÀ-Ý][a-zà-ÿ]+$/.test(s))return true;
  return /^(function|newData|\$|https?:|data-|select\[|label\[|input,|aria-|style=|var\(|rgb|color-mix|role=|id=|class=|\(max|\(min|meta\[|img\.|linear-gradient|box-shadow|href=|font-family)/.test(s)};
const manque=fr.filter(k=>!(k in tr)&&!technique(k));
if(process.argv.includes('--liste')){const pub=new Set(JSON.parse(fs.readFileSync(path.join(dir,'pub-fr.json'),'utf8')));const o=manque.filter(k=>pub.has(k)).concat(manque.filter(k=>!pub.has(k)));fs.writeFileSync(process.argv[process.argv.indexOf('--liste')+1],JSON.stringify(o));console.error(o.length+' textes');process.exit(0)}
if(process.argv.includes('--json')){const o={};manque.forEach(k=>o[k]='');
  fs.writeFileSync(path.join(dir,code+'.a-traduire.json'),JSON.stringify(o,null,0).replace(/",/g,'",\n'));console.log(manque.length+' textes à traduire → i18n/'+code+'.a-traduire.json')}
else{manque.forEach(k=>console.log(k.slice(0,140)));console.error('\n'+manque.length+' textes sans traduction ('+code+')')}
