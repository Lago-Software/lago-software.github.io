/* Lago · réservation et paiement en ligne sur votre site : une seule ligne à coller.
   <script src="https://lago-software.github.io/embed.js" data-lago="CODE" async></script>
   Options (facultatives) :
     data-mode="inline"  (défaut) la réservation s’affiche à l’endroit où vous collez la ligne
     data-mode="popup"   un bouton flottant « Réserver » ouvre la réservation dans une fenêtre
     data-label="Réserver"  texte du bouton flottant ; data-color="#F76300" sa couleur ; data-button="none" pour ne pas l’afficher
     data-page="payer"   affiche la page de paiement au lieu de la réservation
   Sur votre site, tout lien ou bouton qui porte l’attribut data-lago-open (ou dont l’adresse est #reserver) ouvre aussi la fenêtre.
   Quand une réservation est confirmée, l’événement « lago:booked » est émis sur la page (statistiques, pixel…). */
(function(){
  var O='https://lago-software.github.io',s=document.currentScript;
  if(!s){var a=document.querySelectorAll('script[data-lago]');s=a[a.length-1]}
  if(!s||window.__lagoEmbed)return;
  var c=s.getAttribute('data-lago')||'';
  if(!/^[A-Za-z0-9_-]{20,}$/.test(c))return;
  window.__lagoEmbed=1;
  var mode=s.getAttribute('data-mode')==='popup'?'popup':'inline',
      page=s.getAttribute('data-page')==='payer'?'/payer.html':'/reserver.html',
      src=O+page+'?c='+c,
      label=(s.getAttribute('data-label')||'Réserver').slice(0,30),
      color=/^#[0-9a-fA-F]{6}$/.test(s.getAttribute('data-color')||'')?s.getAttribute('data-color'):'#F76300';
  function frame(h){
    var f=document.createElement('iframe');
    f.src=src;f.title=label;f.loading='lazy';f.setAttribute('allow','payment; clipboard-write');
    f.style.cssText='width:100%;border:0;display:block;'+(h||'min-height:760px');
    return f;
  }
  var inline=null;
  if(mode==='inline'){
    inline=frame();
    s.parentNode.insertBefore(inline,s.nextSibling);
  }
  var box=null,btn=null,prev=null;
  function close(){if(!box)return;box.style.display='none';document.documentElement.style.overflow=box._ov||'';if(prev&&prev.focus)try{prev.focus()}catch(e){}}
  function open(){
    if(!box){
      box=document.createElement('div');box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',label);
      box.style.cssText='position:fixed;inset:0;z-index:2147483000;background:rgba(10,20,45,.55);display:flex;align-items:center;justify-content:center;padding:12px';
      var w=document.createElement('div');w.style.cssText='position:relative;width:100%;max-width:560px;height:min(94vh,920px);background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.35)';
      var x=document.createElement('button');x.type='button';x.setAttribute('aria-label','Fermer');x.textContent='×';
      x.style.cssText='position:absolute;top:8px;right:8px;z-index:2;width:40px;height:40px;border:0;border-radius:50%;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.15);font:28px/1 system-ui,sans-serif;cursor:pointer;color:#14284b';
      x.onclick=close;
      var f=frame('height:100%');w.appendChild(f);w.appendChild(x);box.appendChild(w);
      box.addEventListener('click',function(e){if(e.target===box)close()});
      document.body.appendChild(box);box._x=x;
    }
    prev=document.activeElement;box._ov=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';box.style.display='flex';
    try{box._x.focus()}catch(e){}
  }
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&box&&box.style.display!=='none')close()});
  document.addEventListener('click',function(e){
    var t=e.target.closest&&e.target.closest('[data-lago-open],a[href="#reserver"]');
    if(t){e.preventDefault();open()}
  });
  if(mode==='popup'&&s.getAttribute('data-button')!=='none'){
    btn=document.createElement('button');btn.type='button';btn.textContent=label;
    btn.style.cssText='position:fixed;right:18px;bottom:18px;z-index:2147482000;border:0;border-radius:999px;padding:14px 24px;font:700 16px/1 system-ui,-apple-system,Segoe UI,sans-serif;color:#fff;background:'+color+';box-shadow:0 6px 20px rgba(0,0,0,.28);cursor:pointer';
    btn.onclick=open;document.body.appendChild(btn);
  }
  window.addEventListener('message',function(e){
    if(e.origin!==O||!e.data||typeof e.data!=='object')return;
    if(inline&&e.source===inline.contentWindow&&+e.data.lagoHeight>0)inline.style.height=Math.min(+e.data.lagoHeight,6000)+'px';
    if(e.data.lagoBooked)try{window.dispatchEvent(new CustomEvent('lago:booked'))}catch(x){}
  });
})();
