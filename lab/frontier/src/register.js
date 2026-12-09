/* Optional diagnostics only: no forced reload, no account, no devotional data transfer. */
(function(){'use strict';
  var status={state:'unsupported',ready:false};
  function set(s){status=s;window.dispatchEvent(new CustomEvent('awraad:offline-status',{detail:s}));}
  window.__awraadOffline={status:function(){return Object.assign({},status);},check:check};
  function check(){return new Promise(function(resolve){
    if(!navigator.serviceWorker || !navigator.serviceWorker.controller){var s={state:'not-controlled',ready:false};set(s);resolve(s);return;}
    var ch=new MessageChannel(), timer=setTimeout(function(){ch.port1.close();var s={state:'timeout',ready:false};set(s);resolve(s);},20000);
    ch.port1.onmessage=function(e){clearTimeout(timer);ch.port1.close();var s=Object.assign({state:'checked'},e.data);set(s);resolve(s);};
    navigator.serviceWorker.controller.postMessage({type:'AWRAAD_FRONTIER_STATUS'},[ch.port2]);
  });}
  if(!('serviceWorker' in navigator)||!window.isSecureContext)return;
  // Never run within the known production path, even if someone copies the lab there.
  if(location.pathname.indexOf('/weekly-awraad/')===0){set({state:'blocked-production-path',ready:false});return;}
  set({state:'installing',ready:false});
  navigator.serviceWorker.register('./frontier-sw.js',{scope:'./',updateViaCache:'none'}).then(function(reg){
    if(reg.waiting)set({state:'update-waiting',ready:false});
    navigator.serviceWorker.addEventListener('controllerchange',function(){check();});
    if(navigator.serviceWorker.controller)check();else navigator.serviceWorker.ready.then(function(){set({state:'installed-reopen-to-verify',ready:false});});
  }).catch(function(){set({state:'installation-failed',ready:false});});
})();
