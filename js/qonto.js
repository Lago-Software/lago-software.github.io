/* Lago · connexion Qonto (lecture seule) */
LAGO.register(function(A){
  'use strict';
  var API='https://lago-cloud.leherice-h.workers.dev/v1/qonto/';
  var state={connected:false,configured:false,accounts:[],transactions:[],busy:false,error:'',loaded:false};
  var esc=A.esc;
  function auth(){var c=A.cloudCfg&&A.cloudCfg();return c&&c.r&&c.o?{r:c.r,o:c.o}:null}
  async function post(name,data){
    var a=auth();if(!a)throw Error('Connectez-vous à Lago avec le compte propriétaire.');
    var r=await fetch(API+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({},a,data||{}))});
    var j=await r.json().catch(function(){return{}});
    if(!r.ok)throw Error(j.error||'La demande a échoué.');return j
  }
  function render(){
    var root=document.querySelector('#sub');if(!root)return;
    if(!A.isAdmin()){root.innerHTML='<div class="qonto-card"><h3>Qonto</h3><p>Cette connexion est réservée au propriétaire de l’établissement.</p></div>';return}
    root.innerHTML='<section class="qonto-card"><div class="qonto-head"><div><h3>Connexion Qonto</h3><p>Consultez vos comptes et vos dernières transactions directement dans Lago.</p></div><span class="qonto-status '+(state.connected?'on':'')+'">'+(state.connected?'Connecté':'Non connecté')+'</span></div>'+
      (state.error?'<p class="qonto-error">'+esc(state.error)+'</p>':'')+
      (!state.configured?'<p class="qonto-note">La connexion sera disponible après la configuration de l’accès partenaire Qonto.</p>':'')+
      '<div class="qonto-actions">'+(!state.connected?'<button class="btn primary" data-qonto="connect" '+(!state.configured||state.busy?'disabled':'')+'>Connecter Qonto</button>':'<button class="btn" data-qonto="disconnect" '+(state.busy?'disabled':'')+'>Déconnecter</button>')+
      (state.connected?'<button class="btn" data-qonto="refresh" '+(state.busy?'disabled':'')+'>Actualiser les comptes</button>':'')+'</div>'+
      (state.accounts.length?'<div class="qonto-transactions"><label for="qonto-account">Compte bancaire</label><select id="qonto-account">'+state.accounts.map(function(a){return '<option value="'+esc(a.id)+'">'+esc(a.name)+' · '+esc(a.currency)+'</option>'}).join('')+'</select><button class="btn primary" data-qonto="transactions" '+(state.busy?'disabled':'')+'>Voir les transactions</button></div>':'')+
      (state.transactions.length?'<div class="qonto-list"><h4>Transactions récentes</h4>'+state.transactions.map(function(t){var d=t.date?new Date(t.date).toLocaleDateString('fr-FR'):'—',n=(Math.abs(t.amount_cents)/100).toLocaleString('fr-FR',{style:'currency',currency:t.currency||'EUR'}),sign=t.side==='debit'?'−':'+';
        return '<div class="qonto-row"><span><b>'+esc(t.label||'Transaction')+'</b><small>'+esc(d)+' · '+esc(t.status)+'</small></span><strong>'+sign+esc(n)+'</strong></div>'}).join('')+'</div>':'')+'</section>';
  }
  async function status(){
    if(!A.isAdmin())return;
    state.error='';try{var s=await post('status');state.connected=s.connected;state.configured=s.configured;
      if(state.connected){var a=await post('accounts');state.accounts=a.accounts||[]}
    }catch(e){state.error=e.message}state.loaded=true;state.busy=false;render()
  }
  document.addEventListener('click',async function(e){
    var b=e.target.closest&&e.target.closest('[data-qonto]');if(!b)return;
    var action=b.dataset.qonto;state.busy=true;state.error='';render();
    try{
      if(action==='connect'){var x=await post('connect');location.assign(x.url);return}
      if(action==='disconnect'){await post('disconnect');state.connected=false;state.accounts=[];state.transactions=[]}
      if(action==='refresh'){var a=await post('accounts');state.accounts=a.accounts||[];state.transactions=[]}
      if(action==='transactions'){var sel=document.querySelector('#qonto-account');if(!sel)throw Error('Choisissez un compte bancaire.');var t=await post('transactions',{account:sel.value});state.transactions=t.transactions||[]}
    }catch(err){state.error=err.message}
    state.busy=false;render()
  });
  A.TABS.params.push(['qonto','Qonto']);
  A.SUBS.qonto=function(){render();if(!state.loaded&&!state.busy){state.busy=true;post('status').then(async function(s){state.connected=s.connected;state.configured=s.configured;if(state.connected){var a=await post('accounts');state.accounts=a.accounts||[]}}).catch(function(e){state.error=e.message}).finally(function(){state.loaded=true;state.busy=false;render()})}};
  if(new URLSearchParams(location.search).has('qonto')){
    var result=new URLSearchParams(location.search).get('qonto');
    history.replaceState(null,'',location.pathname+'#params');
    setTimeout(function(){A.go('params','qonto');if(result==='connected')A.toast('Qonto est connecté');else A.toast('Connexion Qonto non terminée')},0)
  }
  var st=document.createElement('style');st.textContent='.qonto-card{max-width:760px;padding:20px;border:1px solid var(--line,#E3E8F2);border-radius:16px;background:var(--card,#fff)}.qonto-card h3{margin:0 0 6px}.qonto-card p{color:var(--muted,#5A6B8C);margin:0 0 12px}.qonto-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.qonto-status{white-space:nowrap;padding:6px 10px;border-radius:20px;background:#F1F4F8;color:#526078;font-size:12px}.qonto-status.on{background:#E7F7EF;color:#16764B}.qonto-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}.qonto-note,.qonto-error{margin-top:12px!important}.qonto-error{color:#B3261E!important}.qonto-transactions{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:20px;padding-top:16px;border-top:1px solid var(--line,#E3E8F2)}.qonto-transactions label{width:100%;font-weight:600}.qonto-transactions select{min-width:220px;max-width:100%;padding:10px;border:1px solid var(--line,#E3E8F2);border-radius:8px}.qonto-list{margin-top:22px}.qonto-list h4{margin:0 0 8px}.qonto-row{display:flex;justify-content:space-between;gap:14px;padding:11px 0;border-top:1px solid var(--line,#E3E8F2)}.qonto-row span{min-width:0}.qonto-row b,.qonto-row small{display:block}.qonto-row b{overflow:hidden;text-overflow:ellipsis}.qonto-row small{color:var(--muted,#5A6B8C);margin-top:3px}.qonto-row strong{white-space:nowrap}';document.head.appendChild(st);
});
