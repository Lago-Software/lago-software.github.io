/* Lago · module « caisse » (v172) — confort de saisie, sans toucher aux calculs, taxes, paiements ni clôtures.
   Ajoute au-dessus de l'écran de vente : plein écran, mode Rush (grandes dalles, sans recherche), main gauche / droite,
   et des raccourcis clavier (/ : rechercher · F2 : encaisser · F4 : mettre le ticket en attente).
   Les choix sont gardés sur l'appareil (localStorage « lago-pos-… »). */
LAGO.register(function(A){
  'use strict';
  var $=function(s,r){return (r||document).querySelector(s)};
  var esc=A.esc,ic=A.ic,B=document.body;
  var get=function(k,d){try{var v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}};
  var put=function(k,v){try{localStorage.setItem(k,v)}catch(e){}};
  var RUSH=get('lago-pos-rush','0')==='1',LEFT=get('lago-pos-hand','r')==='l',FULL=false;

  function apply(){
    B.classList.toggle('pos-rush',RUSH);
    B.classList.toggle('pos-left',LEFT);
    B.classList.toggle('pos-full',FULL);
    var t=$('.pos-tools');if(t)t.outerHTML=tools();
  }
  function onSell(){return A.view==='caisse'&&(!A.tab||!A.tab.caisse||A.tab.caisse==='cx_vente')&&!!$('.pos')}
  function btn(act,icon,label,on,hint){
    return '<button type="button" class="pt-b'+(on?' on':'')+'" data-pt="'+act+'" aria-pressed="'+(on?'true':'false')+'" title="'+esc(hint||label)+'">'+ic(icon)+'<span>'+esc(label)+'</span></button>';
  }
  function tools(){
    return '<div class="pos-tools" role="toolbar" aria-label="Confort de caisse">'
      +btn('full','maximize','Plein écran',FULL,'Cacher le menu pour vendre plus vite (Échap pour quitter)')
      +btn('rush','bolt','Mode Rush',RUSH,'Grandes dalles, sans recherche : pour les heures de pointe')
      +btn('hand','panel',LEFT?'Panier à gauche':'Panier à droite',LEFT,'Mettre le panier du côté de la main qui encaisse')
      +'<button type="button" class="pt-b pt-i" data-pt="keys" aria-label="Raccourcis clavier" title="Raccourcis clavier">'+ic('command')+'</button>'
      +(function(){try{return window.LAGO&&LAGO.posToolsX?LAGO.posToolsX()||'':''}catch(e){return ''}})()+'</div>';
  }
  function mount(){
    if(!onSell()){if(FULL){FULL=false;apply();exitFs()}return}
    if($('.pos-tools'))return;
    var p=$('.pos-perso')||$('.pos');if(p)p.insertAdjacentHTML('beforebegin',tools());
  }

  function enterFs(){try{var e=document.documentElement;if(e.requestFullscreen&&!document.fullscreenElement)e.requestFullscreen().catch(function(){})}catch(x){}}
  function exitFs(){try{if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(function(){})}catch(x){}}
  /* un autre module (caisse-perso) a changé ses boutons de la barre : on la redessine */
  document.addEventListener('lago:postools',function(){var t=$('.pos-tools');if(t)t.outerHTML=tools()});
  document.addEventListener('fullscreenchange',function(){if(!document.fullscreenElement&&FULL){FULL=false;apply()}});

  function keysModal(){
    var rows=[['/','Rechercher un produit'],['F2','Encaisser'],['F4','Mettre le ticket en attente'],['Échap','Fermer la fenêtre ou quitter le plein écran']];
    A.showModal('<h3>Raccourcis clavier</h3><div class="pt-keys">'+rows.map(function(r){return '<div class="row"><kbd class="gb-k">'+esc(r[0])+'</kbd><span class="grow">'+esc(r[1])+'</span></div>'}).join('')+'</div><div class="acts" style="margin-top:12px"><button type="button" class="btn primary" data-act="close">Fermer</button></div>');
  }

  document.addEventListener('click',function(e){
    var b=e.target.closest('[data-pt]');if(!b)return;
    var a=b.dataset.pt;
    if(a==='full'){FULL=!FULL;apply();if(FULL)enterFs();else exitFs()}
    else if(a==='rush'){RUSH=!RUSH;put('lago-pos-rush',RUSH?'1':'0');apply()}
    else if(a==='hand'){LEFT=!LEFT;put('lago-pos-hand',LEFT?'l':'r');apply()}
    else if(a==='keys')keysModal();
  });

  document.addEventListener('keydown',function(e){
    if(!onSell()||e.ctrlKey||e.metaKey||e.altKey)return;
    var t=e.target,typing=t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t&&t.isContentEditable;
    if(document.querySelector('#modal .modal'))return;
    if(e.key==='/'&&!typing){var q=$('#q');if(q){e.preventDefault();q.focus();q.select()}}
    else if(e.key==='F2'){var p=$('.cart [data-act="pay"]');if(p&&!p.disabled){e.preventDefault();p.click()}}
    else if(e.key==='F4'){var h=$('.cart [data-act="chold"]');if(h&&!h.disabled){e.preventDefault();h.click()}}
    else if(e.key==='Escape'&&FULL){FULL=false;apply();exitFs()}
  });

  /* l'écran de vente est redessiné de zéro à chaque changement : on remet la barre d'outils */
  var main=$('#main');
  if(main){
    var tm=null,mo=new MutationObserver(function(){clearTimeout(tm);tm=setTimeout(function(){try{mount()}catch(x){}},30)});
    mo.observe(main,{childList:true});
  }
  window.addEventListener('hashchange',function(){setTimeout(mount,80)});
  apply();mount();
});
