/* Lago · démonstration isolée (v172)
   Chargé avant tout le reste, sans « defer ». Si l'onglet est en mode démonstration (sessionStorage « lago-demo »),
   le stockage de l'appli est détourné vers un espace séparé : localStorage passe par un préfixe « demo: »,
   IndexedDB par des bases nommées « demo-… ». Les données réelles de l'appareil ne sont ni lues ni modifiées,
   et aucune équipe (Firebase) n'est connectée puisque sa configuration est introuvable dans cet espace.
   La démonstration s'arrête en quittant le mode (bouton de la barre jaune) : l'espace est alors effacé. */
(function(){
  var W=window,on=false;
  try{on=sessionStorage.getItem('lago-demo')==='1'}catch(e){}
  W.__LAGO_DEMO=on;
  if(!on)return;
  var PFX='demo:',DBP='demo-',SHARED={'lago-lang':1,'lago-theme':1,'lago-navmini':1,'lago-anim':1};
  var real=W.localStorage,IP=W.IDBFactory&&IDBFactory.prototype;
  var dOpen=IP&&IP.open,dDel=IP&&IP.deleteDatabase,dList=IP&&IP.databases;
  function key(n){return SHARED[n]?n:PFX+n}
  function mine(){var o=[];for(var i=0;i<real.length;i++){var n=real.key(i);if(n&&n.indexOf(PFX)===0)o.push(n.slice(PFX.length))}return o}
  var api={
    getItem:function(n){return real.getItem(key(String(n)))},
    setItem:function(n,v){real.setItem(key(String(n)),String(v))},
    removeItem:function(n){real.removeItem(key(String(n)))},
    clear:function(){mine().forEach(function(n){real.removeItem(PFX+n)})},
    key:function(i){var m=mine();return i>=0&&i<m.length?m[i]:null}
  };
  var fac=new Proxy(api,{
    get:function(t,p){if(p==='length')return mine().length;if(p in t)return t[p];if(typeof p!=='string')return undefined;var v=real.getItem(key(p));return v===null?undefined:v},
    set:function(t,p,v){if(typeof p==='string')real.setItem(key(p),String(v));return true},
    deleteProperty:function(t,p){if(typeof p==='string')real.removeItem(key(p));return true},
    ownKeys:function(){return mine()},
    has:function(t,p){return p in t||(typeof p==='string'&&real.getItem(key(p))!==null)},
    getOwnPropertyDescriptor:function(t,p){if(typeof p!=='string')return undefined;var v=real.getItem(key(p));return v===null?undefined:{value:v,writable:true,enumerable:true,configurable:true}}
  });
  try{Object.defineProperty(W,'localStorage',{configurable:true,get:function(){return fac}})}catch(e){}
  if(IP){
    IP.open=function(n,v){n=DBP+n;return v===undefined?dOpen.call(this,n):dOpen.call(this,n,v)};
    IP.deleteDatabase=function(n){return dDel.call(this,DBP+n)};
    if(dList)IP.databases=function(){return dList.call(this).then(function(l){return l.filter(function(x){return x.name&&x.name.indexOf(DBP)===0}).map(function(x){return{name:x.name.slice(DBP.length),version:x.version}})})};
  }
  /* efface tout l'espace de démonstration (utilise les vraies méthodes, jamais le détournement) */
  function wipe(){
    try{var ks=[];for(var i=0;i<real.length;i++){var n=real.key(i);if(n&&n.indexOf(PFX)===0)ks.push(n)}ks.forEach(function(k){real.removeItem(k)})}catch(e){}
    try{
      var drop=function(n){try{dDel.call(W.indexedDB,n)}catch(e){}};
      if(dList)dList.call(W.indexedDB).then(function(l){l.forEach(function(x){if(x.name&&x.name.indexOf(DBP)===0)drop(x.name)})},function(){});
      drop(DBP+'lago-main');drop(DBP+'lago-bk');
    }catch(e){}
  }
  W.__lagoDemoWipe=wipe;
  /* nouvelle démonstration demandée : on repart d'un espace vide */
  try{if(sessionStorage.getItem('lago-demo-fresh')==='1'){sessionStorage.removeItem('lago-demo-fresh');wipe()}}catch(e){}
})();
