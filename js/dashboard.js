/* Lago · module « tableau de bord » (v172)
   L'accueil est dessiné par l'appli comme avant (mêmes blocs, mêmes droits d'accès) ; ce module range ensuite ces blocs
   dans une grille de widgets que chacun peut personnaliser : déplacer, changer la taille (S / M / L), masquer, réafficher.
   Le choix est gardé par compte, sur l'appareil (localStorage « lago-dash-<id> »).
   Les widgets nouveaux (ventes du jour, clients présents, graphique, prochains événements, à faire) n'affichent que des données réelles
   calculées depuis les ventes, le planning et les événements de l'établissement : jamais d'estimation présentée comme un chiffre réel. */
LAGO.register(function(A){
  'use strict';
  var $=function(s,r){return (r||document).querySelector(s)};
  var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
  var esc=A.esc,ic=A.ic;
  var EDIT=false,CH='7',DM={},DRAG=null;

  var TITLE={sales:'Ventes du jour',occ:'Clients présents',team:'Équipe en poste',actions:'À faire',resa:'Réservations',chart:'Chiffre d’affaires',
    ctl:'Contrôle quotidien',leaves:'Congés à valider',next:'Prochains événements',board:'Messages de l’équipe',week:'Mon planning',sw:'Échanges de shifts',tiles:'Raccourcis'};
  var ORDER={admin:['sales','occ','team','actions','resa','chart','ctl','leaves','next','board','sw','week','tiles'],
             emp:['week','ctl','board','sw','team','actions','tiles']};
  var SIZE={sales:'s',occ:'s',team:'s',actions:'m',resa:'m',chart:'l',ctl:'s',leaves:'s',next:'s',board:'m',sw:'m',week:'l',tiles:'l'};
  var SIZE_EMP={week:'m',ctl:'m',board:'m',sw:'m',team:'m',actions:'m',tiles:'l'};
  var NEXT={s:'m',m:'l',l:'s'},SLAB={s:'S',m:'M',l:'L'};

  /* ---------- mise en page choisie par la personne ---------- */
  function lk(){return A.ME?'lago-dash-'+A.ME.id:null}
  function getL(){try{var k=lk(),o=k&&JSON.parse(localStorage.getItem(k)||'null');return o&&typeof o==='object'?o:{}}catch(e){return{}}}
  function setL(o){try{var k=lk();if(k)localStorage.setItem(k,JSON.stringify(o))}catch(e){}}
  function resetL(){try{var k=lk();if(k)localStorage.removeItem(k)}catch(e){}}
  function defSize(id){return (A.isAdmin()?SIZE:SIZE_EMP)[id]||SIZE[id]||'m'}
  function sizeOf(id,L){var s=L.size&&L.size[id];return s==='s'||s==='m'||s==='l'?s:defSize(id)}
  function arrange(avail){
    var L=getL(),base=A.isAdmin()?ORDER.admin:ORDER.emp;
    var def=avail.slice().sort(function(a,b){var x=base.indexOf(a),y=base.indexOf(b);return (x<0?99:x)-(y<0?99:y)});
    var order=(L.order||[]).filter(function(id){return avail.indexOf(id)>=0});
    def.forEach(function(id){if(order.indexOf(id)<0)order.push(id)});
    var hide=(L.hide||[]).filter(function(id){return avail.indexOf(id)>=0});
    return {order:order,hide:hide,L:L};
  }

  /* ---------- données réelles ---------- */
  function dayData(){
    var S=A.S,td=A.today(),cut=Date.now()-66*864e5,D={};
    (S.sales||[]).forEach(function(s){
      if(!s||s.ts<cut)return;
      var d=A.dkey(new Date(s.ts)),x=D[d]||(D[d]={ca:0,n:0,jp:0,L:[]});
      x.ca+=s.total||0;x.n++;x.jp+=s.jumpers||0;x.L.push(s);
    });
    return D;
  }
  var pct=function(a,b){return b>0?Math.round((a-b)/b*100):null};
  var dl=function(v){return v==null?'':'<span class="dd '+(v>=0?'up':'dn')+'">'+(v>=0?'▲ +':'▼ −')+Math.abs(v)+' %</span>'};
  var h3t=function(c){var h=c&&c.querySelector('h3');return h?h.textContent.trim():''};
  var plural=function(n,a,b){return n+' '+(n>1?b:a)};
  function openInfo(){
    var nm=A.nowMin(),q=A.qFloor(nm),open=q>=A.QSTART&&q<=A.QEND,cap=A.S.settings.cap||0,here=open?A.occ(A.today(),q):0;
    return {open:open,cap:cap,here:here};
  }

  /* ---------- widgets nouveaux ---------- */
  function salesW(ctx){
    if(!A.isAdmin()||A.noPos())return null;
    var td=ctx.td,D=ctx.D,t=D[td]||{ca:0,n:0},now=Date.now(),start0=new Date(td+'T00:00:00').getTime(),el=now-start0;
    var ly=A.addDays(td,-7),lyS=new Date(ly+'T00:00:00').getTime(),lyCa=0,lyAny=false;
    ((D[ly]||{}).L||[]).forEach(function(s){lyAny=true;if(s.ts-lyS<=el)lyCa+=s.total||0});
    var yd=D[A.addDays(td,-1)];
    var cmp=lyAny&&lyCa>0?dl(pct(t.ca,lyCa))+' <span class="muted">par rapport à la semaine dernière, à la même heure</span>'
      :'<span class="muted">Pas de ventes comparables la semaine dernière à cette heure.</span>';
    return '<div class="card dwc"><div class="dwh"><h3>Ventes du jour</h3></div><div class="dwv num">'+A.eur(t.ca)+'</div><p class="dwd">'+cmp+'</p>'
      +'<p class="dwf muted">'+(t.n?plural(t.n,'ticket','tickets')+' · panier moyen '+A.eur(t.ca/t.n):'Aucune vente pour l’instant')+(yd&&yd.ca?' · Hier : '+A.eur(yd.ca):'')+'</p></div>';
  }
  function occW(ctx){
    if(!A.isAdmin())return null;
    var o=ctx.o,t=ctx.D[ctx.td]||{jp:0},p=o.cap?Math.min(100,Math.round(o.here/o.cap*100)):0;
    var body=o.open?'<div class="dwv num">'+o.here+'<small> / '+o.cap+'</small></div><div class="bar" role="img" aria-label="Remplissage '+p+' %" style="margin:10px 0 8px"><i class="'+(p>=90?'warn':'')+'" style="width:'+p+'%"></i></div><p class="dwd muted">Remplissage '+p+' %</p>'
      :'<div class="dwv num dim">Fermé</div><p class="dwd muted">Ouverture de '+A.S.settings.open+' h à '+A.S.settings.close+' h.</p>';
    return '<div class="card dwc"><div class="dwh"><h3>Clients présents</h3></div>'+body+'<p class="dwf muted">'+(t.jp?plural(t.jp,'visiteur','visiteurs')+' vendus aujourd’hui':'Aucun visiteur vendu aujourd’hui')+'</p></div>';
  }
  function nextW(ctx){
    if(!A.isAdmin())return null;
    var td=ctx.td,L=(A.S.events||[]).filter(function(e){return e.date>=td}).sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:a.h-b.h}).slice(0,5);
    var rows=L.map(function(e){return '<button type="button" class="row rowbtn" data-act="evinfo" data-id="'+esc(e.id)+'"><span class="rt-time num"><b>'+(e.date===td?'Auj.':esc(A.dshort(e.date)))+'</b></span><span class="grow"><b>'+esc(e.title)+'</b><span class="muted">'+A.fm(Math.round(e.h*60))+' · '+plural(e.guests||0,'invité','invités')+'</span></span></button>'}).join('');
    return '<div class="card dwc"><div class="dwh"><h3>Prochains événements</h3></div>'+(rows||'<div class="empty"><span class="empty-ic">'+ic('calendar')+'</span><b>Aucun événement à venir</b><p>Les anniversaires et groupes réservés apparaîtront ici.</p></div>')+'</div>';
  }
  function chartW(ctx){
    if(!A.isAdmin()||A.noPos())return null;
    var R=A.stRange(CH),D=ctx.D,td=ctx.td;
    var cur=R.days.map(function(d){return (D[d]||{ca:0}).ca}),prv=R.pdays.map(function(d){return (D[d]||{ca:0}).ca});
    var tc=cur.reduce(function(a,b){return a+b},0),tp=prv.reduce(function(a,b){return a+b},0),mx=Math.max(1,Math.max.apply(null,cur.concat(prv)));
    var any=tc>0||tp>0,best=-1;cur.forEach(function(v,i){if(v>0&&(best<0||v>cur[best]))best=i});
    var bars=R.days.map(function(d,i){
      var lab=R.n<=7?new Date(d+'T12:00').toLocaleDateString(A.LOC(),{weekday:'short'}).replace('.',''):((i%5===0||d===td)?String(+d.slice(8)):'');
      return '<button type="button" class="dch-c'+(d===td?' td':'')+'" data-i="'+i+'" aria-label="'+esc(A.dshort(d))+' : '+esc(A.eurN(cur[i]))+'"><span class="dch-b"><i class="p" style="height:'+Math.round(prv[i]/mx*100)+'%"></i><i class="c" style="height:'+(cur[i]>0?Math.max(3,Math.round(cur[i]/mx*100)):0)+'%"></i></span><small>'+lab+'</small></button>';
    }).join('');
    ctx.chart={days:R.days,pdays:R.pdays,cur:cur,prv:prv,n:R.n,best:best};
    return '<div class="card dwc"><div class="dwh"><h3>Chiffre d’affaires</h3><div class="seg" role="group" aria-label="Période"><button type="button" data-dch="7" class="'+(CH==='7'?'on':'')+'">7 jours</button><button type="button" data-dch="30" class="'+(CH==='30'?'on':'')+'">30 jours</button></div></div>'
      +(any?'<p class="dch-sum"><b class="num">'+A.eur(tc)+'</b> '+(tp>0?dl(pct(tc,tp))+' <span class="muted">par rapport aux '+R.n+' jours d’avant ('+A.eur(tp)+')</span>':'<span class="muted">sur '+R.n+' jours</span>')+'</p>'
        +'<div class="dch" role="group" aria-label="Chiffre d’affaires par jour">'+bars+'</div>'
        +'<p class="dch-info muted" id="dchi" aria-live="polite">'+(best>=0?'Meilleur jour : '+esc(A.dshort(R.days[best]))+' · '+A.eur(cur[best])+'. Survolez ou touchez une barre pour le détail.':'Survolez ou touchez une barre pour le détail.')+'</p>'
        :'<div class="empty"><span class="empty-ic">'+ic('chart')+'</span><b>Pas encore de ventes sur cette période</b><p>Le graphique se remplit dès les premiers encaissements.</p></div>')+'</div>';
  }
  function actionsW(ctx){
    var L=(window.LAGO.notifItems?window.LAGO.notifItems():[]).filter(function(x){
      if(x.k==='ctl'&&ctx.has.ctl)return false;
      if(x.k==='lv'&&ctx.has.leaves)return false;
      if(x.k==='sw'&&ctx.has.sw)return false;
      if(x.k==='hl'&&ctx.sfbanBad)return false;
      return true;
    });
    if(ctx.health)L.push(ctx.health);
    var rows=L.map(function(x,i){return '<button type="button" class="row rowbtn dw-act dw-'+x.s+'" data-dgo="'+esc(x.v)+'|'+esc(x.tb||'')+'"><span class="ntf-ic">'+ic(x.i)+'</span><span class="grow"><b>'+esc(x.t)+'</b><span class="muted">'+esc(x.h)+'</span></span><span class="ntf-c">'+ic('chevron')+'</span></button>'}).join('');
    return '<div class="card dwc"><div class="dwh"><h3>À faire</h3>'+(L.length?'<span class="pill warn">'+L.length+'</span>':'')+'</div>'
      +(rows||'<div class="empty"><span class="empty-ic">'+ic('check')+'</span><b>Rien d’urgent</b><p>Tout est à jour pour le moment.</p></div>')+'</div>';
  }

  /* ---------- widgets qui reprennent les blocs existants de l'accueil ---------- */
  function wrapNode(el,extra){
    if(!el)return null;
    el.classList.add('dwc');
    if(extra){var h=el.querySelector('h3');if(h)h.insertAdjacentHTML('afterend',extra)}
    return el;
  }

  function build(m){
    var td=A.today(),ctx={td:td,D:dayData(),o:openInfo(),has:{},health:null,sfbanBad:false};
    /* 1. on détache les blocs de l'accueil d'origine */
    var cards=$$('.home > .card',m);
    var pick=function(f){var i=cards.findIndex(f);if(i<0)return null;return cards.splice(i,1)[0]};
    var cTeam=pick(function(c){return c.classList.contains('ponow')});
    var cCtl=pick(function(c){return /^Contrôle quotidien/.test(h3t(c))});
    var cLeaves=pick(function(c){return /^Congés à valider/.test(h3t(c))});
    var cDep=pick(function(c){var t=h3t(c),d=A.tv('departs');return t.indexOf(d)>=0});
    var board=$('section.board',m),myw=$('.myw',m),sw=$('.swhome',m),tiles=$('.mtiles',m);
    var sf=$('.sfban',m),ctlBan=$$(':scope > .banner:not(.sfban)',m);
    if(sf){
      if(sf.classList.contains('calm')){var tx=(sf.querySelector('span')||sf).textContent.trim();ctx.health={s:'info',i:'shield',t:tx.replace(/\.$/,''),h:'Paramètres › Santé du système',v:'params',tb:'psante',k:'hl0'};sf.remove()}
      else ctx.sfbanBad=true;
    }
    /* 2. widgets disponibles (ce que la personne a le droit de voir) */
    var W={};
    W.ctl=cCtl&&wrapNode(cCtl);if(W.ctl)ctlBan.forEach(function(b){b.remove()});
    W.leaves=cLeaves&&wrapNode(cLeaves);
    W.sw=sw&&wrapNode(sw);
    W.board=board&&wrapNode(board);
    W.week=myw&&wrapNode(myw);
    W.tiles=tiles;
    W.team=cTeam&&wrapNode(cTeam);
    if(cDep&&A.isAdmin()){
      var N=(A.S.sales||[]).filter(function(s){return s.slot&&s.slot.indexOf(td)===0}).length+A.evOn(td).length;
      W.resa=wrapNode(cDep,'<p class="dwd muted" style="margin:2px 0 6px">'+(N?plural(N,'réservation','réservations')+' aujourd’hui':'Aucune réservation aujourd’hui')+'</p>');
    }
    var html={};
    html.sales=salesW(ctx);html.occ=occW(ctx);html.next=nextW(ctx);html.chart=chartW(ctx);
    Object.keys(html).forEach(function(k){if(html[k])W[k]=html[k]});
    Object.keys(W).forEach(function(k){if(!W[k])delete W[k]});
    /* « à faire » vient en dernier : il ne répète pas ce qui a déjà son widget */
    var vis=arrange(Object.keys(W).concat(['actions'])).hide;
    var hid={};vis.forEach(function(k){hid[k]=1});
    ctx.has={};Object.keys(W).forEach(function(k){ctx.has[k]=!hid[k]});
    W.actions=actionsW(ctx);
    /* 3. on enlève ce qui reste de l'ancien accueil */
    $$('.kpis,.home',m).forEach(function(e){e.remove()});
    return {W:W,ctx:ctx};
  }

  function widgetEl(id,node,size,hidden,idx,n){
    var w=document.createElement('section');
    w.className='dw'+(hidden?' dw-off':'');w.dataset.w=id;w.dataset.s=size;
    var tt=TITLE[id]||id;
    w.innerHTML='<div class="dw-edit"><span class="dw-grip" draggable="true" title="Glisser pour déplacer" aria-hidden="true">'+ic('grip')+'</span><b>'+esc(tt)+'</b>'
      +'<span class="dw-ctl"><button type="button" data-dw="up" aria-label="Avancer : '+esc(tt)+'">'+ic('chevron')+'</button><button type="button" data-dw="down" aria-label="Reculer : '+esc(tt)+'">'+ic('chevron')+'</button>'
      +'<button type="button" data-dw="size" aria-label="Changer la taille : '+esc(tt)+'" title="Taille">'+SLAB[size]+'</button>'
      +'<button type="button" data-dw="hide" aria-label="Masquer : '+esc(tt)+'" title="Masquer">'+ic('eyeoff')+'</button></span></div><div class="dw-body"></div>';
    var b=$('.dw-body',w);
    if(typeof node==='string')b.innerHTML=node;else b.appendChild(node);
    return w;
  }

  function draw(m,B){
    var A0=arrange(Object.keys(B.W)),L=A0.L,grid=document.createElement('div');grid.className='dbd-grid';
    A0.order.forEach(function(id){
      if(A0.hide.indexOf(id)>=0)return;
      grid.appendChild(widgetEl(id,B.W[id],sizeOf(id,L)));
    });
    var hidden=A0.hide.filter(function(id){return B.W[id]});
    var bar=document.createElement('div');bar.className='dbd-bar';
    bar.innerHTML=EDIT
      ?'<p class="muted dbd-hint">Glissez les blocs (ou utilisez les flèches), changez leur taille, masquez ceux qui ne vous servent pas.</p><div class="dbd-act"><button type="button" class="btn" data-dbd="reset">Réinitialiser</button><button type="button" class="btn primary" data-dbd="done">Terminé</button></div>'
      :'<span></span><div class="dbd-act"><button type="button" class="btn" data-dbd="edit">'+ic('layout')+'Personnaliser</button></div>';
    var tray='';
    if(EDIT&&hidden.length)tray='<div class="dbd-tray"><b>Blocs masqués</b>'+hidden.map(function(id){return '<button type="button" class="btn" data-dbd="show" data-w="'+id+'">'+ic('plus')+esc(TITLE[id]||id)+'</button>'}).join('')+'</div>';
    var anchor=$('.hero',m)||m.firstChild,sfb=$('.sfban',m);
    var ref=sfb||anchor;
    if(ref&&ref.parentNode===m)ref.insertAdjacentElement('afterend',bar);else m.appendChild(bar);
    bar.insertAdjacentElement('afterend',grid);
    if(tray)grid.insertAdjacentHTML('afterend',tray);
    m.classList.toggle('is-edit',EDIT);
    /* ces trois blocs gardent leur rafraîchissement automatique (poRefresh cherche .ponow[data-po]) : on ne les recrée pas */
    wireChart(B.ctx);
    if(!grid.children.length){grid.innerHTML='<div class="empty" style="grid-column:1/-1"><span class="empty-ic">'+ic('layout')+'</span><b>Tous les blocs sont masqués</b><p>Touchez « Personnaliser » pour les réafficher.</p></div>'}
  }

  /* ---------- graphique : détail au survol ---------- */
  var CHD=null;
  function wireChart(ctx){CHD=ctx.chart||null}
  function chartInfo(i){
    var c=CHD,el=$('#dchi');if(!c||!el||i<0||i>=c.days.length)return;
    var d=c.days[i],D=DM,x=D[d]||{ca:0,n:0},w=D[A.addDays(d,-7)],t=[A.dshort(d),A.eur(x.ca)];
    t.push(x.n?plural(x.n,'ticket','tickets'):'aucune vente');
    var v=w&&w.ca>0?pct(x.ca,w.ca):null;
    if(v!=null)t.push((v>=0?'+':'−')+Math.abs(v)+' % par rapport au même jour la semaine précédente');
    if(c.prv[i]>0)t.push('période précédente : '+A.eur(c.prv[i]));
    el.textContent=t.join(' · ');
    $$('.dch-c').forEach(function(b,k){b.classList.toggle('sel',k===i)});
  }
  document.addEventListener('mouseover',function(e){var b=e.target.closest&&e.target.closest('.dch-c');if(b)chartInfo(+b.dataset.i)});
  document.addEventListener('focusin',function(e){var b=e.target.closest&&e.target.closest('.dch-c');if(b)chartInfo(+b.dataset.i)});

  /* ---------- actions de la personne ---------- */
  function domState(){
    var g=$('.dbd-grid');if(!g)return null;
    var L=getL(),order=$$('.dw',g).map(function(e){return e.dataset.w}),size={};
    $$('.dw',g).forEach(function(e){size[e.dataset.w]=e.dataset.s});
    var hide=(L.hide||[]).slice();
    return {order:order,size:size,hide:hide};
  }
  function persist(patch){var L=getL();Object.keys(patch).forEach(function(k){L[k]=patch[k]});setL(L)}
  function rerender(){var m=$('#main');if(m&&A.view==='accueil'){var f=A.VIEWS&&A.VIEWS.accueil;if(f)f(m)}}
  function saveOrder(){
    var st=domState();if(!st)return;
    var L=getL(),hidden=(L.hide||[]);
    var all=st.order.concat(hidden.filter(function(h){return st.order.indexOf(h)<0}));
    persist({order:all,size:Object.assign({},L.size||{},st.size)});
  }
  document.addEventListener('click',function(e){
    var g=e.target.closest('[data-dgo]');
    if(g){var p=g.dataset.dgo.split('|');A.go(p[0],p[1]||'');return}
    var ch=e.target.closest('[data-dch]');
    if(ch){CH=ch.dataset.dch==='30'?'30':'7';rerender();return}
    var d=e.target.closest('[data-dbd]');
    if(d){
      var a=d.dataset.dbd;
      if(a==='edit'){EDIT=true;rerender()}
      else if(a==='done'){EDIT=false;rerender()}
      else if(a==='reset'){resetL();rerender()}
      else if(a==='show'){var L=getL();persist({hide:(L.hide||[]).filter(function(x){return x!==d.dataset.w})});rerender()}
      return;
    }
    var c=e.target.closest('[data-dw]');
    if(c){
      var w=c.closest('.dw'),grid=w.parentNode,id=w.dataset.w,act=c.dataset.dw;
      if(act==='up'&&w.previousElementSibling&&w.previousElementSibling.classList.contains('dw'))grid.insertBefore(w,w.previousElementSibling);
      else if(act==='down'&&w.nextElementSibling&&w.nextElementSibling.classList.contains('dw'))grid.insertBefore(w.nextElementSibling,w);
      else if(act==='size'){w.dataset.s=NEXT[w.dataset.s]||'m';c.textContent=SLAB[w.dataset.s]}
      else if(act==='hide'){var L2=getL(),h=(L2.hide||[]).slice();if(h.indexOf(id)<0)h.push(id);saveOrder();persist({hide:h});rerender();return}
      saveOrder();
      var f=c;if(act==='up'||act==='down'){f=w.querySelector('[data-dw="'+act+'"]');if(f)f.focus()}
    }
  });
  /* glisser-déposer (ordinateur) : la poignée déplace le bloc ; au tactile on utilise les flèches */
  document.addEventListener('dragstart',function(e){
    var g=e.target.closest&&e.target.closest('.dw-grip');if(!g)return;
    var w=g.closest('.dw');DRAG=w;w.classList.add('dragging');
    try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',w.dataset.w);e.dataTransfer.setDragImage(w,20,20)}catch(x){}
  });
  document.addEventListener('dragover',function(e){
    if(!DRAG)return;var t=e.target.closest&&e.target.closest('.dw');
    if(!t||t===DRAG||t.parentNode!==DRAG.parentNode)return;
    e.preventDefault();
    var r=t.getBoundingClientRect(),after=(e.clientX-r.left)/r.width>.5&&(e.clientY-r.top)/r.height>.25||(e.clientY-r.top)/r.height>.75;
    $$('.dw.over').forEach(function(x){x.classList.remove('over','over-a','over-b')});
    t.classList.add('over',after?'over-a':'over-b');
  });
  document.addEventListener('drop',function(e){
    if(!DRAG)return;var t=e.target.closest&&e.target.closest('.dw');
    if(t&&t!==DRAG&&t.parentNode===DRAG.parentNode){
      e.preventDefault();
      if(t.classList.contains('over-a'))t.parentNode.insertBefore(DRAG,t.nextSibling);else t.parentNode.insertBefore(DRAG,t);
      saveOrder();
    }
  });
  document.addEventListener('dragend',function(){
    $$('.dw.over,.dw.dragging').forEach(function(x){x.classList.remove('over','over-a','over-b','dragging')});DRAG=null;
  });

  /* ---------- branchement sur l'accueil ---------- */
  A.hook('home',function(m){
    if(!m||!A.ME)return;
    if(m.querySelector('.hero')===null)return;      /* accueil particulier (ex. établissement) : on ne touche à rien */
    var B=build(m);DM=B.ctx.D;draw(m,B);
  });
});
