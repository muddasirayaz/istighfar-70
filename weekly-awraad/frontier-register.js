/* Lab-only offline status. No skipWaiting, claim, forced reload or private data transfer. */
(function(){'use strict';
  var status={state:'unsupported',ready:false}, registration=null, guard='pending', checking=null;
  function set(s){status=Object.assign({updateWaiting:!!(registration&&registration.waiting)},s);window.dispatchEvent(new CustomEvent('awraad:offline-status',{detail:status}));}
  window.__awraadOffline={status:function(){return Object.assign({},status);},check:check};
  function check(){if(checking)return checking;if(guard!=='clear')return Promise.resolve(Object.assign({},status));checking=new Promise(function(resolve){
    if(!navigator.serviceWorker||!navigator.serviceWorker.controller){var s={state:'not-controlled',ready:false};set(s);resolve(status);return;}
    var ctrl=navigator.serviceWorker.controller;if(new URL(ctrl.scriptURL).href!==new URL('./frontier-sw.js',location.href).href){set({state:'foreign-controller',ready:false});resolve(status);return;}
    var ch=new MessageChannel(), timer=setTimeout(function(){ch.port1.close();set({state:'timeout',ready:false});resolve(status);},20000);
    ch.port1.onmessage=function(e){clearTimeout(timer);ch.port1.close();set(Object.assign({state:'checked'},e.data));resolve(status);};
    try{ctrl.postMessage({type:'AWRAAD_FRONTIER_STATUS'},[ch.port2]);}catch(e){clearTimeout(timer);ch.port1.close();set({state:'inspection-failed',ready:false});resolve(status);}
  }).finally(function(){checking=null;});return checking;}
  if(!('serviceWorker' in navigator)||!window.isSecureContext)return;
  if(navigator.serviceWorker.controller&&new URL(navigator.serviceWorker.controller.scriptURL).href!==new URL('./frontier-sw.js',location.href).href){guard='blocked';set({state:'foreign-controller',ready:false});return;}
  set({state:'installing',ready:false});
  window.AwraadBoundedV3.previousExists().then(function(previous){if(previous){guard='blocked';throw Error('previous-edition-found');}guard='clear';return navigator.serviceWorker.register('./frontier-sw.js',{scope:'./',updateViaCache:'none'});}).then(function(reg){registration=reg;
    function inspect(){if(navigator.serviceWorker.controller)check();else set({state:reg.waiting?'update-waiting':'installed-reopen-to-verify',ready:false});}
    function watch(w){if(w)w.addEventListener('statechange',function(){if(w.state==='installed'||w.state==='activated'||w.state==='redundant')inspect();});}
    reg.addEventListener('updatefound',function(){watch(reg.installing);});watch(reg.installing);
    navigator.serviceWorker.addEventListener('controllerchange',inspect);
    if(navigator.serviceWorker.controller)check();else navigator.serviceWorker.ready.then(inspect);
  }).catch(function(e){set({state:e&&e.message==='previous-edition-found'?'previous-edition-found':'installation-failed',ready:false});});
})();
