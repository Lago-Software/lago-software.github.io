/* Lago · module « bienvenue » (v172)
   - écran d'accueil de première utilisation : se connecter, créer mon établissement, rejoindre mon équipe, découvrir en démonstration ;
   - démonstration isolée (le stockage est détourné par js/boot-demo.js : rien n'est lu ni écrit dans l'espace réel) ;
   - assistant de configuration après la création d'un établissement : métier, nom, application du modèle (tplApply de l'appli).
   L'authentification n'est pas touchée : les formulaires, mots de passe et verrouillages restent ceux d'app.js. */
LAGO.register(function(A){
  'use strict';
  var $=function(s,r){return (r||document).querySelector(s)};
  var gateEl=function(){return A.gate()};
  var demo=!!window.__LAGO_DEMO;
  var flag={newEtab:false};

  /* ---------- écran de bienvenue ---------- */
  function path(act,icon,title,text){
    return '<button type="button" class="gw-path" data-act="'+act+'"><span class="gw-pi">'+A.ic(icon)+'</span><span class="gw-pt"><b>'+title+'</b><span>'+text+'</span></span><span class="gw-pc">'+A.ic('chevron')+'</span></button>';
  }
  function welcome(){
    var g=gateEl();if(!g)return;
    var pts=[['caisse','Une caisse rapide','Encaissement tactile, ventes en attente, clôtures et archives de caisse.'],
             ['calendar','Planning et réservations en ligne','Créneaux, capacité, acomptes et paiement en ligne.'],
             ['users','Équipe et conformité','Planning, congés, contrôles quotidiens et bulletins de paie.']];
    g.innerHTML='<div class="gw">'+
      '<aside class="gw-side"><div class="gw-logo">'+A.lagoLogo('d')+'</div>'+
        '<h1>Caisse, réservations et équipe, au même endroit.</h1>'+
        '<ul class="gw-pts">'+pts.map(function(p){return '<li><span class="gw-pi">'+A.ic(p[0])+'</span><span><b>'+p[1]+'</b><span>'+p[2]+'</span></span></li>'}).join('')+'</ul>'+
        '<p class="gw-foot">'+A.LAGO_V+' · Fonctionne aussi sans connexion</p></aside>'+
      '<main class="gw-main"><div class="gw-in"><h2>Bienvenue sur Lago</h2><p class="muted gw-sub">Que souhaitez-vous faire ?</p>'+
        '<div class="gw-paths">'+
          path('gw_login','user','Se connecter','J’ai déjà un compte sur cet appareil ou dans mon équipe.')+
          path('gw_new','home','Créer mon établissement','Je démarre : je crée le compte administrateur et je configure mon activité.')+
          path('gw_join','users','Rejoindre mon équipe','J’ai reçu un lien d’équipe de mon responsable.')+
        '</div>'+
        '<div class="gw-demo"><button type="button" class="btn" data-act="gw_demo">'+A.ic('eye')+'Découvrir en démonstration</button>'+
        '<p class="muted">Sans inscription. Les données sont fictives et séparées de vos vraies données : rien n’est conservé à la sortie.</p></div>'+
        A.langLink()+'</div></main></div>';
    g.hidden=false;
  }
  function back(){return '<div class="gfoot"><button type="button" class="btn" data-act="gw_back">Retour</button></div>'}

  /* première utilisation : aucun compte sur cet appareil */
  A.hook('gateSetup',function(){
    if(demo){demoLogin();return true}
    var g=gateEl();if(g)g.classList.add('gate-first');
    welcome();return true;
  });
  /* démonstration : le compte « Démo » est ouvert d'office, sans mot de passe à saisir (espace isolé, jamais relié à une équipe) */
  A.hook('gateStart',function(){
    if(!demo)return false;
    var a=A.accs().find(function(x){return x.ident==='demo'});
    if(a){A.login(a,false);return true}
    demoLogin();return true;
  });

  document.addEventListener('click',function(e){
    var b=e.target.closest('[data-act^="gw_"]');if(!b)return;
    var a=b.dataset.act;
    if(a==='gw_back'){flag.newEtab=false;A.gateStart();return}
    if(a==='gw_login'){
      A.gateShell('<h2>Se connecter</h2>'+(A.accs().length?'':'<div class="banner calm"><span>Aucun compte sur cet appareil pour l’instant. Si votre équipe utilise déjà Lago, <b>rejoignez-la d’abord</b> avec le lien d’équipe.</span><button type="button" class="btn" data-act="g_join">Rejoindre mon équipe</button></div>')+A.gform('other')+back());
      return;
    }
    if(a==='gw_new'){
      flag.newEtab=true;
      A.gateShell('<h2>Créer mon établissement</h2><p class="muted" style="text-align:center">Vous êtes l’administrateur : vous validerez ensuite les comptes de votre équipe. Aucune carte bancaire n’est demandée.</p>'+A.gform('setup')+back());
      return;
    }
    if(a==='gw_join'){flag.newEtab=false;A.gateJoin();return}
    if(a==='gw_demo'){startDemo();return}
    if(a==='gw_demo_exit'){exitDemo();return}
  });

  /* ---------- démonstration isolée ---------- */
  function startDemo(){
    try{sessionStorage.setItem('lago-demo','1');sessionStorage.setItem('lago-demo-fresh','1')}catch(e){A.toast('Votre navigateur refuse la démonstration (stockage bloqué).');return}
    location.replace(location.pathname);
  }
  function exitDemo(){
    try{if(window.__lagoDemoWipe)window.__lagoDemoWipe()}catch(e){}
    try{sessionStorage.removeItem('lago-demo');sessionStorage.removeItem('lago-demo-fresh')}catch(e){}
    setTimeout(function(){location.replace(location.pathname)},250);
  }
  async function demoLogin(){
    try{
      if(!A.accs().length){
        var id=A.uid(),pw=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():String(Math.random());
        var a={id:id,name:'Démo',ident:'demo',pwd:await A.hashPw(pw,id),status:'active',admin:true,profileId:'',staffId:'',ts:Date.now()};
        A.accs().push(a);A.save();A.login(a,false);
      }
    }catch(e){try{console.warn('démo',e)}catch(_){}}
  }
  function demoBar(){
    if(!demo)return;
    document.body.classList.add('is-demo');
    if(document.getElementById('demobar'))return;
    var d=document.createElement('div');d.id='demobar';d.setAttribute('role','status');
    d.innerHTML='<span><b>Démonstration</b> · données fictives, séparées de vos vraies données</span><button type="button" data-act="gw_demo_exit">Quitter la démonstration</button>';
    document.body.insertBefore(d,document.body.firstChild);
  }
  A.hook('chrome',function(){demoBar()});
  if(demo)demoBar();

  /* ---------- assistant de configuration (après « Créer mon établissement ») ---------- */
  var W={step:1,id:'',name:'',busy:false,full:false};
  function wzHead(n){
    return '<ol class="wz-steps" aria-label="Étapes">'+['Votre métier','Votre établissement','C’est prêt'].map(function(t,i){
      return '<li class="'+(i+1===n?'on':i+1<n?'done':'')+'"><span>'+(i+1<n?A.ic('check'):i+1)+'</span>'+t+'</li>'}).join('')+'</ol>';
  }
  function wzRender(){
    var m=$('#modal');if(!m)return;
    var h='';
    if(W.step===1){
      h=A.mh('Configurons votre établissement')+wzHead(1)+'<p class="muted" style="margin:0">Choisissez votre métier : Lago prépare les produits, catégories, horaires et réglages adaptés. Tout reste modifiable ensuite.</p>'+
        '<div class="wz-grid" role="radiogroup" aria-label="Métier">'+A.TPLS.map(function(t){
          return '<button type="button" role="radio" aria-checked="'+(W.id===t.id)+'" class="wz-card'+(W.id===t.id?' on':'')+'" data-act="wz_pick" data-id="'+A.esc(t.id)+'"><b>'+A.esc(t.label)+'</b><span>'+A.esc(t.resume)+'</span></button>'}).join('')+'</div>'+
        '<div class="acts"><button type="button" class="btn" data-act="wz_skip">Plus tard</button><button type="button" class="btn primary" data-act="wz_next"'+(W.id?'':' disabled')+'>Continuer</button></div>';
    }else if(W.step===2){
      var t=A.tplGet(W.id),s=A.tplSummary(t);
      h=A.mh(A.esc(t.label))+wzHead(2)+
        '<div class="field" style="margin:0"><label for="wz_name">Nom de votre établissement</label><input id="wz_name" maxlength="80" autocomplete="organization" placeholder="Ex. '+A.esc(t.label)+' Dupont" value="'+A.esc(W.name)+'"></div>'+
        '<div class="tps">'+
          '<div><b>Catégories</b><span>'+s.cats.map(function(c){return A.esc(c.n)+' ('+c.k+')'}).join(', ')+'</span></div>'+
          '<div><b>Produits</b><span>Un catalogue de départ, par exemple '+s.ex.map(A.esc).join(', ')+'</span></div>'+
          (s.hours?'<div><b>Horaires</b><span>'+A.esc(s.hours)+'</span></div>':'')+
          (s.cap?'<div><b>Capacité</b><span>'+s.cap+' personnes en même temps</span></div>':'')+
        '</div>'+
        '<label class="check" style="margin:0"><input type="checkbox" id="wz_full"'+(W.full?' checked':'')+'>Importer tout le catalogue du métier ('+t.products.length+' produits, prix indicatifs à adapter)</label>'+
        '<p class="muted" style="font-size:13px;margin:0">Sinon, Lago crée un catalogue de départ léger : vous ajoutez le reste quand vous voulez (Paramètres › Mon métier). Les exemples de démonstration (ventes, clients, planning fictifs) sont retirés.</p>'+
        '<div class="acts"><button type="button" class="btn" data-act="wz_prev">Retour</button><button type="button" class="btn primary" data-act="wz_go"'+(W.busy?' disabled':'')+'>Créer mon espace</button></div>';
    }else{
      h=A.mh('Votre espace est prêt')+wzHead(3)+
        '<div class="ok-box">'+A.ic('check')+'<span>Le modèle « '+A.esc((A.tplGet(W.id)||{}).label||'')+' » est appliqué à '+A.esc(W.name||'votre établissement')+'.</span></div>'+
        '<div class="wz-next">'+
          '<button type="button" class="row rowbtn" data-act="wz_goto" data-v="params" data-t="pguide"><span class="grow"><b>Suivre le guide de démarrage</b><span class="muted">Les étapes pour être prêt à encaisser</span></span>'+A.ic('chevron')+'</button>'+
          '<button type="button" class="row rowbtn" data-act="wz_goto" data-v="params" data-t="pteam"><span class="grow"><b>Ajouter mon équipe</b><span class="muted">Comptes, rôles et planning</span></span>'+A.ic('chevron')+'</button>'+
          '<button type="button" class="row rowbtn" data-act="wz_goto" data-v="caisse"><span class="grow"><b>Ouvrir la caisse</b><span class="muted">Vérifier les produits et encaisser</span></span>'+A.ic('chevron')+'</button>'+
        '</div><div class="acts"><button type="button" class="btn" data-act="close">Fermer</button></div>';
    }
    A.showModal(h);
    var i=$('#wz_name');if(i&&matchMedia('(pointer:fine)').matches)setTimeout(function(){i.focus()},30);
  }
  function wzOpen(){
    if(!A.ME||!A.ME.admin)return;
    var st=A.S.settings;if(st.setupWz&&st.setupWz.done)return;
    W={step:1,id:'',name:'',busy:false,full:false};wzRender();
  }
  async function wzApply(){
    if(W.busy)return;
    var inp=$('#wz_name'),fu=$('#wz_full'),name=inp?inp.value.trim():W.name;W.name=name;W.full=!!(fu&&fu.checked);
    if(!name){A.toast('Indiquez le nom de votre établissement');if(inp)inp.focus();return}
    W.busy=true;var btn=$('[data-act="wz_go"]');if(btn){btn.disabled=true;btn.textContent='Préparation…'}
    try{
      try{await A.bkSnap(false,'Avant le modèle « '+((A.tplGet(W.id)||{}).label||W.id)+' »')}catch(x){}
      var S=A.S,real=(S.sales||[]).some(function(x){return !x.demo});
      var ok=A.tplApply(W.id,{mode:real?'add':'replace',name:real?'':name,starter:!W.full});
      if(!ok)throw new Error('modèle');
      /* équipe de démonstration remplacée par l'administrateur seul (comme un nouvel espace), seulement si rien de réel n'existe */
      var demoStaff=(S.staff||[]).length&&(S.staff||[]).every(function(s){return /^e[1-9]$/.test(s.id)});
      if(!real&&demoStaff){
        var me=A.ME;S.staff=[{id:'e1',name:String(me.name||'Responsable').trim(),role:'resp',color:A.PCOL[0]}];me.staffId='e1';
        S.leaves=[];S.shifts={};S.plans=[A.buildPlan('p0','Semaine type','','',true)];
      }
      S.settings.guide={new:1,done:{}};S.settings.setupWz={done:true,id:W.id,ts:Date.now()};
      A.save();try{A.applySettings();A.renderNav();A.chrome()}catch(x){}
      try{A.render()}catch(x){}
      W.step=3;W.busy=false;wzRender();
    }catch(err){
      W.busy=false;A.toast('Impossible d’appliquer le modèle pour le moment. Réessayez, ou configurez plus tard dans Paramètres.');wzRender();
    }
  }
  document.addEventListener('click',function(e){
    var b=e.target.closest('[data-act^="wz_"]');if(!b)return;
    var a=b.dataset.act;
    if(a==='wz_pick'){W.id=b.dataset.id;wzRender();return}
    if(a==='wz_next'&&W.id){W.step=2;wzRender();return}
    if(a==='wz_prev'){var i=$('#wz_name'),f=$('#wz_full');if(i)W.name=i.value;if(f)W.full=f.checked;W.step=1;wzRender();return}
    if(a==='wz_go'){wzApply();return}
    if(a==='wz_skip'){var st=A.S.settings;st.setupWz={done:true,skipped:true,ts:Date.now()};A.save();A.closeModal();return}
    if(a==='wz_goto'){A.closeModal();A.go(b.dataset.v,b.dataset.t||'');return}
  });
  /* Entrée dans le champ du nom = valider */
  document.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target&&e.target.id==='wz_name'){e.preventDefault();wzApply()}});

  A.hook('login',function(a){
    var g=gateEl();if(g)g.classList.remove('gate-first');
    if(flag.newEtab&&a&&a.admin&&!demo&&A.accs().length===1){flag.newEtab=false;setTimeout(wzOpen,350)}
  });
});
