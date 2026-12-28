/* iPhone (v180) : (1) Safari n'a pas « BarcodeDetector » → le lecteur de secours js/qrscan.js lit la carte wallet d'un client avec la caméra ;
   (2) sur un petit téléphone, les sous-catégories tiennent sur une ligne et les produits sont visibles sans défiler. La caméra est simulée par une vidéo de QR code. */
const {chromium}=require('playwright');const {execSync}=require('child_process');const fs=require('fs');
const base='http://localhost:8874/index.html';
(async()=>{
  fs.mkdirSync('/tmp/lago-cam',{recursive:true});
  execSync(`python3 - <<'PY'
import cv2,numpy as np
p=cv2.QRCodeEncoder_Params();p.correction_level=1
q=cv2.QRCodeEncoder_create(p).encode('LAGO:CL-camx1')
q=cv2.copyMakeBorder(q,24,24,24,24,cv2.BORDER_CONSTANT,value=255)
q=cv2.resize(q,(300,300),interpolation=cv2.INTER_NEAREST)
c=np.full((480,640),205,np.uint8);c[90:390,170:470]=q
M=cv2.getRotationMatrix2D((320,240),9,1.0);c=cv2.warpAffine(c,M,(640,480),borderValue=205);c=cv2.GaussianBlur(c,(0,0),0.9)
cv2.imwrite('/tmp/lago-cam/qr.png',c)
PY
ffmpeg -y -loglevel error -loop 1 -i /tmp/lago-cam/qr.png -t 3 -r 10 -pix_fmt yuv420p /tmp/lago-cam/qr.y4m`);
  const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-video-capture=/tmp/lago-cam/qr.y4m']});
  let ok=true;const T=(n,c,x)=>{if(!c)ok=false;console.log((c?'OK  ':'FAIL')+' '+n+(x!==undefined?' → '+x:''))};
  const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
  const boot=async(p)=>{await p.goto(base);await p.waitForSelector('.gw');
    await p.evaluate(()=>{sessionStorage.clear();sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1');sessionStorage.setItem('lago-demo-tour','off')});
    await p.goto(base);await p.waitForSelector('#demobar');await p.waitForTimeout(1500)};
  /* 1. caméra sans BarcodeDetector */
  {const ctx=await b.newContext({locale:'fr-FR',viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:UA,permissions:['camera']});
   await ctx.addInitScript(()=>{try{delete window.BarcodeDetector}catch(e){}});
   const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await boot(p);
   T('BarcodeDetector absent (comme Safari)',await p.evaluate(()=>typeof window.BarcodeDetector==='undefined'));
   T('lecteur de secours chargé',await p.evaluate(()=>typeof window.LagoQR==='object'&&typeof window.LagoQR.detector==='function'));
   await p.evaluate(()=>{const A=LAGO.api;A.S.clients[0].id='camx1';A.S.clients[0].name='Camille Essai';A.S.settings.wallet={on:true,key:'ww_live_testkey123'}});
   await p.evaluate(()=>LAGO.api.go('caisse','cx_vente'));await p.waitForTimeout(700);
   const id=await p.evaluate(()=>LAGO.api.S.products.find(x=>/Accompagnateur/.test(x.name)).id);
   await p.locator(`#main [data-act="add"][data-id="${id}"]`).first().click();await p.waitForTimeout(300);
   await p.locator('#cartbar').click();await p.waitForTimeout(600);
   await p.locator('[data-act="pickclient"]:visible').first().click();await p.waitForTimeout(500);
   const btn=p.locator('[data-act="wal_scan"]');
   T('bouton « Scanner la carte du client » proposé sur iPhone',await btn.count()===1);
   await btn.click();
   let got=false;for(let i=0;i<40&&!got;i++){await p.waitForTimeout(250);got=await p.evaluate(()=>LAGO.api.cart.clientId==='camx1')}
   T('la carte wallet lue par la caméra rattache le client au ticket',got,await p.evaluate(()=>String(LAGO.api.cart.clientId)));
   T('caméra arrêtée après la lecture',await p.evaluate(()=>!document.querySelector('#x3v')));
   const src=await p.evaluate(()=>fetch('app.js').then(r=>r.text()));
   T('le message au client précise « Safari » pour l’iPhone',/function walTxt[^\n]*Safari/.test(src));
   T('aucune erreur JS',errs.length===0,errs.join('|').slice(0,200));await ctx.close()}
  /* 2. petit téléphone : les produits sont visibles */
  {const ctx=await b.newContext({locale:'fr-FR',viewport:{width:375,height:667},isMobile:true,hasTouch:true,userAgent:UA});
   const p=await ctx.newPage();await boot(p);await p.evaluate(()=>LAGO.api.go('caisse','cx_vente'));await p.waitForTimeout(800);
   const m=await p.evaluate(()=>{const t=document.querySelector('#grid .tile,#grid [data-act="add"]'),s=document.getElementById('subchips');const r=t?t.getBoundingClientRect():null;
     return {tileTop:r?Math.round(r.top):-1,vh:innerHeight,subH:s&&!s.hidden?Math.round(s.getBoundingClientRect().height):0,sw:document.documentElement.scrollWidth,vw:innerWidth}});
   T('sous-catégories sur une seule ligne (hauteur ≤ 64 px)',m.subH<=64,JSON.stringify(m));
   T('premier produit visible sans défiler (haut < 70 % de l’écran)',m.tileTop>0&&m.tileTop<m.vh*0.7,JSON.stringify(m));
   T('aucun débordement horizontal',m.sw<=m.vw,JSON.stringify(m));await ctx.close()}
  console.log(ok?'TOUT OK':'ECHEC');await b.close();process.exit(ok?0:1)})();
