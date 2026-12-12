/* Extrait de app.js (et index.html) tous les textes français affichables → i18n/fr.json
   usage : node i18n/outils/extraire.js            (écrit i18n/fr.json et affiche les stats)
   Modèles : « {0} » remplace chaque ${expression} ; les balises HTML découpent le texte en segments. */
const fs=require('fs'),path=require('path'),cp=require('child_process');
const ts=require(path.join(cp.execSync('npm root -g').toString().trim(),'typescript'));
const root=path.join(__dirname,'..','..');
const src=fs.readFileSync(path.join(root,'app.js'),'utf8');
let sf=ts.createSourceFile('app.js',src,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
let curPub=false;const pubSet=new Set();
const out=new Map(); // texte -> {n, ex}
/* le moteur de traduction lui-même (entre ces deux repères dans app.js) n'est pas à traduire */
let L0=(src.slice(0,src.indexOf('langues : moteur de traduction')).match(/\n/g)||[]).length+1,L1=(src.slice(0,src.indexOf('/*i18n:fin*/')).match(/\n/g)||[]).length+1;
const ENT={'&nbsp;':' ','&middot;':'·','&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'",'&apos;':"'",'&hellip;':'…','&euro;':'€','&times;':'×','&rarr;':'→','&larr;':'←','&ndash;':'–','&mdash;':'—','&laquo;':'«','&raquo;':'»','&eacute;':'é','&egrave;':'è','&agrave;':'à'};
const dec=s=>s.replace(/&[#\w]+;/g,m=>ENT[m]||m);
const M0='\u0001',M1='\u0002';
const hasWord=s=>/[A-Za-zÀ-ÿ]{2,}/.test(s.replace(/\{\d+\}/g,' '));
function add(t,line,kind){
  t=t.replace(/\s+/g,' ').trim();if(!t)return;
  const bare=t.replace(/\{\d+\}/g,'').trim();
  if(!hasWord(t))return;
  if(/^&\w+;$/.test(t)||/^[a-z]{2}-[A-Z]{2}$/.test(t)||t==='use strict'||/^[A-Z]{2,6}$/.test(t)||/^[\w\/.-]+\.(xml|json|csv|png|jpg|svg|js|css|html|txt|pdf|zip)$/i.test(t))return;
  /* jetons techniques : iCalendar, attributs HTML, couleurs, polices, algorithmes, paramètres d'URL */
  if(/^(BEGIN|END|DTSTART|DTEND|DTSTAMP|UID|VERSION|PRODID|SUMMARY|LOCATION|DESCRIPTION)[:;]/.test(t)||/^(aria-[a-z-]+|class|href|role|data-[a-z-]+)=/.test(t)||/^(img\[|meta\[|RSA-|AES-|SHA-|color-mix|linear-gradient|box-shadow|var\(|rgba?\(|system-ui|ui-rounded|"Iowan|Europe\/|locale=|client_reference_id=|http \{|\{0\}&)/.test(t)||/^(Unidentified|Enter|NOM-DE-LA-BASE|RES-X+|RES-7KQ4M2)/.test(t)||/^[A-Z0-9]{24,}$/.test(t))return;
  // un seul mot minuscule sans accent = très probablement un identifiant
  if(/^[a-z0-9_\-:.#\/]+$/.test(bare)&&!/\s/.test(t))return;
  if(/^[a-z][a-zA-Z0-9]*$/.test(bare)&&!/\s/.test(t)&&bare.length<14)return;
  if(/^(https?:|data:|\/|\.(?!\s)|#|@|<|\{(?!\d+\})|\[)/.test(t))return;
  if(/[{};]\s*[-\w]+\s*:/.test(t)||/^[\w-]+\s*:\s*[^ ]+;/.test(t))return; // CSS
  if(/^[\w\-]+(\s*[,;|]\s*[\w\-]+)+$/.test(bare)&&!/[À-ÿ]/.test(t)&&t===t.toLowerCase())return;
  /* « {0}Envoyer » : l'icône ou la balise qui précède n'est pas du texte → le libellé seul (le même pour tous les écrans) */
  const hd=/^(\{\d+\})+(?=[A-ZÀ-Ý«“‘])/.exec(t);if(hd){const r=t.slice(hd[0].length);if(!/\{\d+\}/.test(r)&&hasWord(r))t=r}
  if(curPub)pubSet.add(t);
  const e=out.get(t);if(e){e.n++}else out.set(t,{n:1,ex:line,kind});
}
function fromHtml(str,line){
  // str : texte avec marqueurs M0 n M1 pour les expressions
  if(!/<[a-zA-Z\/!]/.test(str)){add(str.replace(new RegExp(M0+'(\\d+)'+M1,'g'),'{$1}'),line,'js');return}
  // attributs traduisibles
  str.replace(/\b(placeholder|title|aria-label|alt|data-tip|data-label|label)="([^"]*)"/g,(m,a,v)=>{add(dec(v.replace(new RegExp(M0+'(\\d+)'+M1,'g'),'{$1}')),line,'attr');return m});
  const noTags=str.replace(/<[^>]*>/g,'\u0003');
  noTags.split('\u0003').forEach(seg=>add(dec(seg.replace(new RegExp(M0+'(\\d+)'+M1,'g'),'{$1}')),line,'html'));
}
let nExpr=0;const eaten=new Set();
const isStr=n=>ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n);
/* aplatit une chaîne « a'+x+'b » : [{s:'a'},{e:x},{s:'b'}] */
function flat(n,acc,chain){
  chain=chain||[];
  if(ts.isParenthesizedExpression(n)&&ts.isBinaryExpression(n.expression)&&n.expression.operatorToken.kind===ts.SyntaxKind.PlusToken){chain.push(n);return flat(n.expression,acc,chain)}
  if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.PlusToken){chain.push(n);flat(n.left,acc,chain);flat(n.right,acc,chain);acc.chain=chain;return acc}
  if(isStr(n)){acc.push({s:n.text,n});return acc}
  if(ts.isTemplateExpression(n)){let t=n.head.text;const parts=[];n.templateSpans.forEach(sp=>{parts.push({s:t});parts.push({e:sp.expression});t=sp.literal.text});parts.push({s:t});parts.forEach(p=>acc.push(p));acc.push({tpl:n});return acc}
  acc.push({e:n});return acc;
}
function visit(n){
  const line=sf.getLineAndCharacterOfPosition(n.getStart()).line+1;
  if(line>=L0&&line<=L1)return;
  if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.PlusToken&&!eaten.has(n)){
    const acc=flat(n,[]);
    const hasS=acc.some(a=>a.s!==undefined),hasE=acc.some(a=>a.e);
    if(hasS&&hasE){
      let s='',i=0;acc.forEach(a=>{if(a.s!==undefined)s+=a.s;else if(a.e)s+=M0+(i++)+M1});
      fromHtml(s,line);
      // marque toutes les sous-expressions comme traitées (chaînes littérales et modèles inclus)
      (acc.chain||[n]).forEach(x=>eaten.add(x));
      acc.forEach(a=>{if(a.n)eaten.add(a.n);if(a.tpl)eaten.add(a.tpl)});
      // on visite quand même les opérandes non littéraux (ils peuvent contenir d'autres textes)
      acc.forEach(a=>{if(a.e)visit(a.e)});
      return;
    }
  }
  if(eaten.has(n)){return}
  if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n)){
    const p=n.parent;
    if(!(p&&ts.isImportDeclaration(p)))fromHtml(n.text,line);
  }else if(ts.isTemplateExpression(n)){
    let s=n.head.text,i=0;
    n.templateSpans.forEach(sp=>{s+=M0+(i++)+M1+sp.literal.text;nExpr++});
    fromHtml(s,line);
  }
  ts.forEachChild(n,visit);
}
visit(sf);
/* modules js/*.js (v173) : l'appli est découpée en modules ; leurs textes font partie du même catalogue.
   Les fichiers de données (modèles de métiers, images) et les règles de photos sont lus aussi : leurs libellés s'affichent à l'écran. */
{const L0m=L0,L1m=L1;L0=0;L1=-1;
 let mods=[];try{mods=fs.readdirSync(path.join(root,'js')).filter(f=>/\.js$/.test(f)).sort()}catch(e){}
 for(const m of mods){sf=ts.createSourceFile('js/'+m,fs.readFileSync(path.join(root,'js',m),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);visit(sf)}
 console.log('modules lus :',mods.join(', '));L0=L0m;L1=L1m}
/* pages publiques (réservation, paiement, inscription, écran client) : même catalogue, repérées dans pub-fr.json */
const PAGES=['reserver.html','payer.html','inscription.html','ecran.html'];
const L0b=L0,L1b=L1;L0=0;L1=-1;curPub=true;
for(const pg of PAGES){
  let h;try{h=fs.readFileSync(path.join(root,pg),'utf8')}catch(e){continue}
  (h.match(/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/g)||[]).forEach(sc=>{
    const body=sc.replace(/^<script[^>]*>/,'').replace(/<\/script>$/,'');
    sf=ts.createSourceFile(pg,body,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);visit(sf)});
  fromHtml(h.replace(/<script[\s\S]*?<\/script>/g,'').replace(/<style[\s\S]*?<\/style>/g,''),0);
}
curPub=false;L0=L0b;L1=L1b;
// index.html : texte statique
const html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script[\s\S]*?<\/script>/g,'').replace(/<style[\s\S]*?<\/style>/g,'');
fromHtml(html,0);
/* textes que l'analyse du code ne peut pas voir (assemblés à l'exécution) : i18n/outils/supplement.json */
try{JSON.parse(fs.readFileSync(path.join(root,'i18n','outils','supplement-pub.json'),'utf8')).forEach(t=>{pubSet.add(t);if(!out.has(t))out.set(t,{n:1,ex:0,kind:'supplément pages'})})}catch(e){}
try{JSON.parse(fs.readFileSync(path.join(root,'i18n','outils','supplement.json'),'utf8')).forEach(t=>{if(!out.has(t))out.set(t,{n:1,ex:0,kind:'supplément'})})}catch(e){}
fs.writeFileSync(path.join(root,'i18n','pub-fr.json'),JSON.stringify([...pubSet].sort((a,b)=>a.localeCompare(b,'fr')),null,1));
const list=[...out.entries()].sort((a,b)=>a[0].localeCompare(b[0],'fr')).map(([t,v])=>({t,n:v.n,l:v.ex,k:v.kind}));
fs.mkdirSync(path.join(root,'i18n'),{recursive:true});
fs.writeFileSync(path.join(root,'i18n','fr.json'),JSON.stringify(list.map(x=>x.t),null,1));
fs.writeFileSync('/tmp/catalogue-detail.json',JSON.stringify(list));
const withVar=list.filter(x=>/\{\d+\}/.test(x.t)).length;
console.log('textes uniques :',list.length,'dont modèles avec variables :',withVar,'| caractères :',list.reduce((a,x)=>a+x.t.length,0));
