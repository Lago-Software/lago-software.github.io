/* Lago · module « navigation » (v172)
   - Ctrl+K / Cmd+K : ouvre la recherche universelle EXISTANTE (barre du haut, avec l'IA quand elle est disponible) et lui ajoute
     des raccourcis (favoris, actions rapides contextuelles) et la navigation au clavier (↑ ↓ Entrée) ;
   - favoris personnalisables (par compte, sur cet appareil) : épinglés dans le menu de gauche, l'accueil et la recherche ;
   - centre de notifications : une cloche qui rassemble ce qui attend vraiment l'utilisateur (données réelles, selon ses droits) ;
   - menu compact : celui de l'appli (bouton « < » du menu), proposé aussi dans les actions rapides.
   Rien n'est inventé : chaque ligne mène à un écran ou à une action déjà présents dans Lago. */
LAGO.register(function(A){
  'use strict';
  var $=function(s,r){return (r||document).querySelector(s)};
  var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
  var esc=A.esc,ic=A.ic;
  var mac=/Mac|iPhone|iPad/.test(navigator.platform||navigator.userAgent||'');
  var KEY=mac?'⌘K':'Ctrl K';

  /* ---------- pages et favoris ---------- */
  function viewLabel(v){var n=A.NAV.find(function(x){return x[0]===v});return n?n[1]:v}
  function tabLabel(v,t){if(!t)return '';var l=(A.TABS[v]||[]).find(function(x){return x[0]===t});return l?l[1]:''}
  function pageNow(){
    var v=A.view,t=(A.tab&&A.tab[v])||'';
    if(!(A.TABS[v]||[]).some(function(x){return x[0]===t}))t='';
    var l=viewLabel(v)+(t&&tabLabel(v,t)?' › '+tabLabel(v,t):'');
    return {v:v,t:t,l:l};
  }
  function favKey(){return A.ME?'lago-fav-'+A.ME.id:null}
  function favGet(){try{var k=favKey();return k?JSON.parse(localStorage.getItem(k)||'[]').filter(function(x){return x&&x.v&&A.NAV.some(function(n){return n[0]===x.v})}):[]}catch(e){return[]}}
  function favSet(l){try{var k=favKey();if(k)localStorage.setItem(k,JSON.stringify(l.slice(0,12)))}catch(e){}}
  function favHas(p){return favGet().some(function(x){return x.v===p.v&&(x.t||'')===(p.t||'')})}
  function favToggle(p){
    var l=favGet(),i=l.findIndex(function(x){return x.v===p.v&&(x.t||'')===(p.t||'')});
    if(i>=0){l.splice(i,1);favSet(l);A.toast('Retiré des favoris')}
    else{if(l.length>=12){A.toast('12 favoris au maximum : retirez-en un');return}l.push({v:p.v,t:p.t||'',l:p.l});favSet(l);A.toast('Ajouté aux favoris')}
    drawFav();try{document.dispatchEvent(new CustomEvent('lago:fav'))}catch(e){}
  }
  var allowed=function(v){return v==='accueil'?true:(v==='params'?A.isAdmin():!A.opHidden(v))};
  var tabOk=function(v,t){return !t||A.tabsFor(v).some(function(x){return x[0]===t})};
  function favList(){return favGet().filter(function(x){return allowed(x.v)&&tabOk(x.v,x.t)})}
  window.LAGO.favList=favList;

  /* ---------- commandes (actions rapides) ---------- */
  function goClick(v,t,sel){A.go(v,t||'');if(sel)setTimeout(function(){var b=$(sel);if(b&&!b.disabled)b.click()},380)}
  function commands(){
    var admin=A.isAdmin(),L=[],cur=A.view;
    var add=function(id,label,hint,icon,run,ctx,ok){if(ok===false)return;L.push({id:id,label:label,hint:hint,icon:icon,run:run,ctx:ctx||[]})};
    add('sale','Nouvelle vente','Ouvrir la caisse','caisse',function(){A.go('caisse','cx_vente')},['accueil','resa','clients'],allowed('caisse'));
    add('resa','Réservations du jour','Planning','calendar',function(){A.go('resa','apercu')},['accueil','caisse'],allowed('resa'));
    add('newev','Réserver un événement','Anniversaire, groupe…','cake',function(){goClick('resa','events','[data-act="newev"]')},['resa'],allowed('resa'));
    add('newcl','Nouveau client','Fiche client','user',function(){goClick('clients','fiches','[data-act="newclient"]')},['clients','caisse'],allowed('clients'));
    add('ctl','Contrôle quotidien','Faire ou consulter le contrôle','shield',function(){A.go('controle','visuel')},['accueil','controle'],allowed('controle')&&!A.ctlOff());
    add('inc','Nouveau rapport d’incident','Contrôle › Mensuel','alert',function(){goClick('controle','mensuel','[data-act="m_incnew"]')},['controle'],allowed('controle')&&!A.ctlOff());
    add('plan',admin||A.canAll()?'Planning de l’équipe':'Mon planning','Mon équipe','clock',function(){A.go('staff',admin||A.canAll()?'equipe':'monplan')},['accueil','staff'],allowed('staff'));
    add('leave','Poser des congés','Mon équipe › Congés','calendar',function(){goClick('staff','conges','[data-act="newleave"]')},['staff'],allowed('staff'));
    add('chat','Chat de l’équipe','Messages','chat',function(){A.go('chat')},['accueil'],allowed('chat'));
    add('close','Clôture de caisse','Caisse › Clôture','cash',function(){A.go('caisse','cx_clo')},['caisse'],allowed('caisse')&&admin);
    add('stats','Statistiques','Chiffre d’affaires, fréquentation','chart',function(){A.go('stats')},['accueil'],allowed('stats'));
    add('prod','Produits et tarifs','Gestion › Produits','box',function(){A.go('gestion','produits')},['caisse'],allowed('gestion')&&admin);
    add('set','Paramètres','Réglages de l’établissement','gear',function(){A.go('params')},[],admin);
    var p=pageNow();
    add('fav',favHas(p)?'Retirer cette page des favoris':'Épingler cette page','« '+p.l+' »','star',function(){favToggle(pageNow())},['*']);
    add('mini',document.body.classList.contains('navmini')?'Étendre le menu':'Réduire le menu','Mode compact','panel',function(){var b=$('#navtog');if(b)b.click()},['*'],matchMedia('(min-width:901px)').matches);
    add('theme','Mode sombre / clair','Apparence','eye',function(){var b=$('[data-act="thtoggle"]');if(b)b.click()},['*'],!!$('[data-act="thtoggle"]'));
    /* l'ordre suit la page ouverte : ce qui concerne cet écran d'abord */
    L.forEach(function(c,i){c.o=(c.ctx.indexOf(cur)>=0?0:c.ctx.indexOf('*')>=0?2:1)*100+i});
    return L.sort(function(a,b){return a.o-b.o});
  }
  var CMD={};
  function cmdRow(c){CMD[c.id]=c;return '<button type="button" class="row rowbtn gb-cmd" data-cmd="'+c.id+'"><span class="gb-ri">'+ic(c.icon)+'</span><span class="grow"><b>'+esc(c.label)+'</b><span class="muted">'+esc(c.hint)+'</span></span></button>'}
  function favRows(){return favList().slice(0,6).map(function(f){return '<button type="button" class="row rowbtn gb-cmd" data-act="goto" data-v="'+esc(f.v)+'" data-t="'+esc(f.t||'')+'"><span class="gb-ri">'+ic('star')+'</span><span class="grow"><b>'+esc(f.l)+'</b><span class="muted">Favori</span></span></button>'}).join('')}
  function sectionHtml(q){
    var n=A.norm(q||''),cs=commands(),html='';
    if(!n){
      var fr=favRows();
      if(fr)html+='<p class="gb-h">Favoris</p>'+fr;
      var shown=cs.slice(0,6),pin=cs.find(function(c){return c.id==='fav'});if(pin&&shown.indexOf(pin)<0)shown.push(pin);
      html+='<p class="gb-h">Actions rapides</p>'+shown.map(cmdRow).join('');
    }else{
      var m=cs.filter(function(c){return A.norm(c.label+' '+c.hint).indexOf(n)>=0}).slice(0,4);
      var f=favList().filter(function(x){return A.norm(x.l).indexOf(n)>=0}).slice(0,3);
      if(f.length)html+='<p class="gb-h">Favoris</p>'+f.map(function(x){return '<button type="button" class="row rowbtn gb-cmd" data-act="goto" data-v="'+esc(x.v)+'" data-t="'+esc(x.t||'')+'"><span class="gb-ri">'+ic('star')+'</span><span class="grow"><b>'+esc(x.l)+'</b><span class="muted">Favori</span></span></button>'}).join('');
      if(m.length)html+='<p class="gb-h">Actions</p>'+m.map(cmdRow).join('');
    }
    return html?'<div class="cmdk-sec">'+html+'</div>':'';
  }
  function decorate(){
    var inp=$('#gbq');if(!inp)return;
    var h=sectionHtml(inp.value),p=$('#gbr');
    if(p&&!p.hidden){var o=$('.cmdk-sec',p);if(o)o.remove();if(h)p.insertAdjacentHTML('beforeend',h)}
    else if(h&&!inp.value.trim())A.gbPanel(h);
    kbd(0,true);
  }
  /* ---------- navigation au clavier dans la recherche ---------- */
  var idx=-1;
  function rows(){return $$('#gbr .rowbtn')}
  function kbd(d,reset){
    var r=rows();if(!r.length){idx=-1;return}
    if(reset){idx=-1}else idx=(idx+d+r.length)%r.length;
    r.forEach(function(x,i){x.classList.toggle('kbd-on',i===idx)});
    if(idx>=0&&r[idx].scrollIntoView)r[idx].scrollIntoView({block:'nearest'});
  }
  document.addEventListener('keydown',function(e){
    if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&String(e.key).toLowerCase()==='k'){
      var i=$('#gbq');if(!i)return;           /* pas d'écran de connexion : la barre n'existe pas */
      if(!A.ME)return;
      e.preventDefault();window.scrollTo({top:0});i.focus();i.select();decorate();return;
    }
    var inp=e.target&&e.target.id==='gbq';if(!inp)return;
    if(e.key==='ArrowDown'){e.preventDefault();kbd(1)}
    else if(e.key==='ArrowUp'){e.preventDefault();kbd(-1)}
    else if(e.key==='Enter'){var r=rows();if(idx>=0&&r[idx]){e.preventDefault();r[idx].click()}}
  });
  document.addEventListener('focusin',function(e){if(e.target&&e.target.id==='gbq')setTimeout(decorate,0)});
  document.addEventListener('input',function(e){if(e.target&&e.target.id==='gbq')decorate()});
  document.addEventListener('click',function(e){
    var b=e.target.closest('[data-cmd]');
    if(b){var c=CMD[b.dataset.cmd];A.gbClear();var i=$('#gbq');if(i)i.blur();if(c)c.run();return}
    var g=e.target.closest('#gbr .gb-cmd[data-act="goto"]');if(g){A.gbClear()}
  });

  /* ---------- barre du haut : indication du raccourci + cloche ---------- */
  function decorateBar(){
    var box=$('#gbar .gbox');if(!box)return;
    if(!$('.gb-k',box)){
      var mic=$('[data-act="gb_mic"]',box),k=document.createElement('kbd');k.className='gb-k';k.textContent=KEY;k.setAttribute('aria-hidden','true');
      (mic||box.lastElementChild)&&box.insertBefore(k,mic||box.lastElementChild);
    }
    if(!$('#ntfbtn',box)){
      var b=document.createElement('button');b.type='button';b.id='ntfbtn';b.className='gb-bell';b.setAttribute('aria-label','Notifications');b.setAttribute('aria-haspopup','true');
      b.innerHTML=ic('bell')+'<span class="gb-bn" hidden></span>';
      var anchor=$('.gb-k',box);box.insertBefore(b,anchor||box.lastElementChild);
    }
    bellRefresh();
  }

  /* ---------- centre de notifications ---------- */
  function items(){
    var L=[],S=A.S,admin=A.isAdmin(),n;
    try{n=A.chUnread();if(n>0&&allowed('chat'))L.push({s:'info',i:'chat',t:n+' nouveau'+(n>1?'x':'')+' message'+(n>1?'s':'')+' dans le chat',h:'Équipe',v:'chat',k:'chat'})}catch(e){}
    try{
      var sw=A.swNots().filter(function(x){return !x.read&&A.swMine().indexOf(x.to)>=0});
      if(sw.length)L.push({s:'info',i:'swap',t:sw.length>1?sw.length+' échanges de shifts à voir':sw[0].text,h:'Mon équipe › Échanges',v:'staff',tb:'echanges',k:'sw'});
    }catch(e){}
    if(admin){
      try{n=A.pendingCount();if(n>0)L.push({s:'warn',i:'user',t:n+' demande'+(n>1?'s':'')+' de compte à valider',h:'Paramètres › Comptes',v:'params',tb:'pacc',k:'acc'})}catch(e){}
      try{var lv=(S.leaves||[]).filter(function(l){return l.status==='pending'}).length;if(lv>0)L.push({s:'warn',i:'calendar',t:lv+' demande'+(lv>1?'s':'')+' de congés à valider',h:'Mon équipe › Congés',v:'staff',tb:'conges',k:'lv'})}catch(e){}
      try{var bad=A.healthQuick().filter(function(x){return x.lv==='bad'});if(bad.length)L.push({s:'bad',i:'alert',t:'À corriger : '+bad.slice(0,2).map(function(x){return x.t}).join(', ')+(bad.length>2?' et '+(bad.length-2)+' autre'+(bad.length>3?'s':''):''),h:'Santé du système',v:'params',tb:'psante',k:'hl'})}catch(e){}
      try{var low=Object.keys(S.stock||{}).filter(function(id){var s=S.stock[id];return s&&s.q<=s.min}).length;if(low>0&&allowed('gestion'))L.push({s:'warn',i:'box',t:low+' produit'+(low>1?'s':'')+' sous le seuil de stock',h:'Gestion › Inventaire',v:'gestion',tb:'inventaire',k:'st'})}catch(e){}
    }
    try{
      var c=A.checkToday(),open=(S.settings.open||10)*60;
      if(allowed('controle')&&!A.ctlOff()&&A.canCtl()&&!(c&&c.done)&&A.nowMin()>=open)L.push({s:'warn',i:'shield',t:'Le contrôle quotidien n’est pas validé',h:'Contrôle › Quotidien',v:'controle',tb:'visuel',k:'ctl'});
    }catch(e){}
    return L;
  }
  window.LAGO.notifItems=items;
  function bellRefresh(){
    var b=$('#ntfbtn');if(!b)return;
    var n=items().length,c=$('.gb-bn',b);
    if(c){c.hidden=!n;c.textContent=n>9?'9+':String(n)}
    b.setAttribute('aria-label',n?n+' notification'+(n>1?'s':''):'Aucune notification');
  }
  function ntfClose(){var p=$('#ntf');if(p)p.remove();var b=$('#ntfbtn');if(b)b.setAttribute('aria-expanded','false')}
  function ntfOpen(){
    ntfClose();
    var b=$('#ntfbtn');if(!b)return;
    var L=items(),p=document.createElement('div');p.id='ntf';p.setAttribute('role','dialog');p.setAttribute('aria-label','Notifications');
    p.innerHTML='<div class="ntf-h"><b>Notifications</b></div>'+(L.length?L.map(function(x,i){
      return '<button type="button" class="ntf-i '+x.s+'" data-ntf="'+i+'"><span class="ntf-ic">'+ic(x.i)+'</span><span class="grow"><b>'+esc(x.t)+'</b><span class="muted">'+esc(x.h)+'</span></span><span class="ntf-c">'+ic('chevron')+'</span></button>'}).join(''):
      '<div class="empty"><span class="empty-ic">'+ic('check')+'</span><b>Tout est à jour</b><p>Rien n’attend votre action pour le moment.</p></div>');
    document.body.appendChild(p);
    var r=b.getBoundingClientRect(),w=Math.min(380,window.innerWidth-16);
    p.style.width=w+'px';p.style.top=Math.round(r.bottom+8)+'px';p.style.left=Math.max(8,Math.min(window.innerWidth-w-8,r.right-w))+'px';
    b.setAttribute('aria-expanded','true');
    p._items=L;
  }
  document.addEventListener('click',function(e){
    var bell=e.target.closest('#ntfbtn');
    if(bell){e.preventDefault();e.stopPropagation();if($('#ntf'))ntfClose();else ntfOpen();return}
    var it=e.target.closest('#ntf [data-ntf]');
    if(it){var p=$('#ntf'),x=p&&p._items[+it.dataset.ntf];ntfClose();if(x)A.go(x.v,x.tb||'');return}
    if(!e.target.closest('#ntf'))ntfClose();
  },true);
  document.addEventListener('keydown',function(e){if(e.key==='Escape')ntfClose()});
  window.addEventListener('hashchange',function(){ntfClose();setTimeout(bellRefresh,300)});
  window.addEventListener('resize',ntfClose);

  /* ---------- favoris dans le menu de gauche ---------- */
  function drawFav(){
    var nav=$('#nav');if(!nav||!A.ME)return;
    var old=$('.navfav',nav);if(old)old.remove();
    var l=favList();if(!l.length)return;
    var acc=$('.navacc',nav);
    var h='<div class="ni navfav"><p class="navfav-h">Favoris</p>'+l.map(function(f){
      var on=A.view===f.v&&(!f.t||(A.tab&&A.tab[f.v]===f.t));
      return '<div class="navfav-r"><button type="button" class="navfav-b'+(on?' on':'')+'" data-act="goto" data-v="'+esc(f.v)+'" data-t="'+esc(f.t||'')+'" title="'+esc(f.l)+'">'+ic('star')+'<span>'+esc(f.l)+'</span></button><button type="button" class="navfav-x" data-favx="'+esc(f.v)+'|'+esc(f.t||'')+'" aria-label="Retirer des favoris">'+ic('x')+'</button></div>'}).join('')+'</div>';
    if(acc)acc.insertAdjacentHTML('beforebegin',h);else nav.insertAdjacentHTML('beforeend',h);
  }
  document.addEventListener('click',function(e){
    var x=e.target.closest('[data-favx]');if(!x)return;
    var p=x.dataset.favx.split('|');favToggle({v:p[0],t:p[1]||'',l:''});
  });
  /* le menu est reconstruit à chaque navigation : on remet les favoris et la cloche quand il change */
  var mo=null,tm=null;
  function watch(){
    var nav=$('#nav'),bar=$('#gbar');
    if(mo)mo.disconnect();
    mo=new MutationObserver(function(){clearTimeout(tm);tm=setTimeout(function(){mo.disconnect();try{if(nav&&!$('.navfav',nav))drawFav();decorateBar()}catch(e){}attach()},60)});
    function attach(){if(nav)mo.observe(nav,{childList:true});if(bar)mo.observe(bar,{childList:true,subtree:true})}
    attach();
  }
  A.hook('chrome',function(){setTimeout(function(){drawFav();decorateBar();watch()},0)});
  A.hook('login',function(){setTimeout(function(){drawFav();decorateBar();watch()},50)});
  setInterval(bellRefresh,5000);
  if(A.ME){drawFav();decorateBar();watch()}
});
