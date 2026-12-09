/* Lab state kernel. No UI integration or production storage migration. ES2020. */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AwraadState=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
  function fail(s){throw Error(s);}
  function own(o,k){return Object.prototype.hasOwnProperty.call(o,k);}
  function integer(v,min,max){return Number.isSafeInteger(v)&&v>=min&&v<=max;}
  function dict(o){var d=Object.create(null);Object.keys(o||{}).forEach(function(k){d[k]=o[k];});return d;}
  function initial(targets,legacy){var values=dict(),versions=dict();Object.keys(targets).forEach(function(k){if(!integer(targets[k],1,100000))fail('invalid target');values[k]=0;versions[k]=0;});
    if(legacy!==undefined){if(!legacy||typeof legacy!=='object'||Array.isArray(legacy))fail('invalid legacy snapshot');Object.keys(legacy).forEach(function(k){if(!own(targets,k)||!integer(legacy[k],0,targets[k]))fail('unrecognized or invalid legacy count: '+k);values[k]=legacy[k];});}
    return {schema:1,revision:0,values:values,versions:versions};}
  function validate(s,targets){if(!s||s.schema!==1||!integer(s.revision,0,Number.MAX_SAFE_INTEGER-1)||!s.values||!s.versions)fail('invalid state');var keys=Object.keys(targets);if(Object.keys(s.values).length!==keys.length||Object.keys(s.versions).length!==keys.length)fail('unexpected keys');keys.forEach(function(k){if(!own(s.values,k)||!own(s.versions,k)||!integer(s.values[k],0,targets[k])||!integer(s.versions[k],0,s.revision))fail('invalid state key');});return s;}
  function reduce(s,op,targets){validate(s,targets);if(!op||typeof op.id!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(op.id))fail('invalid operation id');
    var keys, values=dict(s.values), versions=dict(s.versions), before=dict(), after=dict(), status='applied';
    if(op.kind==='delta'){if(!own(targets,op.key)||!(op.delta===1||op.delta===-1))fail('invalid delta');keys=[op.key];values[op.key]=Math.min(targets[op.key],Math.max(0,values[op.key]+op.delta));}
    else if(op.kind==='reset'){if(!Array.isArray(op.keys)||!op.keys.length||new Set(op.keys).size!==op.keys.length||op.keys.some(function(k){return !own(targets,k);}))fail('invalid reset keys');keys=op.keys.slice();keys.forEach(function(k){values[k]=0;});}
    else if(op.kind==='undo-reset'){var receipt=op.receipt;if(!receipt||receipt.kind!=='reset'||!receipt.before||!receipt.afterVersion)fail('invalid reset receipt');keys=Object.keys(receipt.before);if(!keys.length||keys.some(function(k){return !own(targets,k)||!integer(receipt.before[k],0,targets[k])||!integer(receipt.afterVersion[k],0,s.revision);}))fail('invalid receipt keys');
      if(keys.some(function(k){return versions[k]!==receipt.afterVersion[k];})){status='conflict';keys=[];}else keys.forEach(function(k){values[k]=receipt.before[k];});}
    else fail('invalid operation');
    var changed=keys.filter(function(k){return values[k]!==s.values[k];});var rev=s.revision+(changed.length?1:0);changed.forEach(function(k){before[k]=s.values[k];versions[k]=rev;after[k]=rev;});
    if(!changed.length&&status==='applied')status='no-op';return {state:{schema:1,revision:rev,values:values,versions:versions},receipt:{id:op.id,kind:op.kind,status:status,before:before,afterVersion:after,revision:rev}};
  }
  // One database per isolated lab. Do not use until integration tests approve original ritual/sitting semantics.
  // IDB transactions serialize writes to these same stores. Receipts retained for idempotence; no silent truncation.
  function open(name,targets,legacy){if(!/^awraad-frontier-lab[-a-z0-9]*$/.test(name))return Promise.reject(Error('lab DB name required'));
    var seed;try{seed=initial(targets,legacy);}catch(e){return Promise.reject(e);}
    return new Promise(function(resolve,reject){var req=indexedDB.open(name,1);req.onupgradeneeded=function(){var db=req.result;db.createObjectStore('state');db.createObjectStore('receipts',{keyPath:'id'});};req.onerror=function(){reject(req.error);};req.onblocked=function(){reject(Error('database upgrade blocked'));};req.onsuccess=function(){var db=req.result;db.onversionchange=function(){db.close();};var tx=db.transaction('state','readwrite'),os=tx.objectStore('state'),r=os.get('current'),err; r.onsuccess=function(){try{if(r.result===undefined)os.put(seed,'current');else validate(r.result,targets);}catch(e){err=e;tx.abort();}};tx.oncomplete=function(){resolve(adapter(db,targets));};tx.onabort=function(){db.close();reject(err||tx.error||Error('migration failed'));};};});}
  function adapter(db,targets){return {close:function(){db.close();},read:function(){return new Promise(function(resolve,reject){var tx=db.transaction('state','readonly'),req=tx.objectStore('state').get('current');req.onsuccess=function(){try{resolve(validate(req.result,targets));}catch(e){reject(e);}};req.onerror=function(){reject(req.error);};});},apply:function(op){return new Promise(function(resolve,reject){var tx=db.transaction(['state','receipts'],'readwrite'),ss=tx.objectStore('state'),rs=tx.objectStore('receipts'),result,err;
    function abort(e){err=e;tx.abort();}var r=rs.get(op&&op.id);r.onsuccess=function(){try{if(r.result){if(r.result.fingerprint!==JSON.stringify(op))return abort(Error('operation ID reused with different payload'));result={receipt:r.result.receipt,duplicate:true};return;}var s=ss.get('current');s.onsuccess=function(){try{var actual=op;
      if(op.kind==='undo-reset'){var rr=rs.get(op.resetId);rr.onsuccess=function(){try{if(!rr.result)fail('reset receipt missing');actual={id:op.id,kind:op.kind,receipt:rr.result.receipt};commit(s.result,actual);}catch(e){abort(e);}};}else commit(s.result,actual);
    }catch(e){abort(e);}};}catch(e){abort(e);}};
    function commit(state,actual){var z=reduce(state,actual,targets);ss.put(z.state,'current');rs.add({id:op.id,fingerprint:JSON.stringify(op),receipt:z.receipt});result=z;}
    tx.oncomplete=function(){resolve(result);};tx.onabort=function(){reject(err||tx.error||Error('transaction aborted'));};});}};}
  return {initial:initial,validate:validate,reduce:reduce,open:open};
});
