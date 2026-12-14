/* Bounded transactional receipts, independent of wall-clock time. Lab v3 uses a NEW database;
   transfer from v2 only by explicitly reviewed backup, on a separate origin. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./state-v2.js'));else root.AwraadBoundedV3=factory(root.AwraadStateV2);})(typeof globalThis!=='undefined'?globalThis:this,function(S){'use strict';
  var CAP=1024, MAX=999999999999, ID=/^e(\d{12})_([a-f0-9]{32})$/;
  function fail(s){throw Error(s);}
  function prefix(e){return 'e'+String(e).padStart(12,'0')+'_';}
  function epoch(id){var m=ID.exec(id);if(!m)fail('invalid or obsolete receipt ID');return +m[1];}
  function validLedger(l){if(!l||!Number.isSafeInteger(l.epoch)||l.epoch<0||l.epoch>MAX||!Number.isInteger(l.used)||l.used<0||l.used>CAP)fail('invalid receipt ledger');return l;}
  function copy(x){return JSON.parse(JSON.stringify(x));}
  async function fingerprint(op){var x=copy(op);delete x.id;var c=S.canon(x);if(op.kind!=='import')return c;if(c.length>1100000)fail('import too large');var h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(c));return 'sha256:'+Array.from(new Uint8Array(h),function(b){return b.toString(16).padStart(2,'0');}).join('');}
  // Probe the older lab DB without creating or modifying it. On engines without databases(),
  // abort the initial upgrade transaction; an existing DB is opened and immediately closed.
  var probeFlight=null;
  function previousExists(){if(probeFlight)return probeFlight;probeFlight=probePrevious().finally(function(){probeFlight=null;});return probeFlight;}
  function probePrevious(){return new Promise(function(resolve,reject){var req,absent=false,blocked=false;try{req=indexedDB.open('awraad-frontier-v2-lab');}catch(e){reject(e);return;}req.onupgradeneeded=function(){absent=true;req.transaction.abort();};req.onblocked=function(){blocked=true;reject(Error('previous database probe blocked'));};req.onerror=function(){if(absent&&req.error&&req.error.name==='AbortError')resolve(false);else reject(req.error||Error('previous database probe failed'));};req.onsuccess=function(){req.result.close();if(!blocked)resolve(true);};});}
  function open(name,t,legacy,r){if(!/^awraad-frontier-v3-lab[-a-z0-9]*$/.test(name))return Promise.reject(Error('fresh v3 lab DB required'));var seed,seedFingerprint;try{seed=S.initial(t,legacy,r);seedFingerprint=S.canon(S.payload(seed,t));if(seedFingerprint.length>1000000)fail('legacy seed too large');}catch(e){return Promise.reject(e);}
    return new Promise(function(resolve,reject){var req,blocked=false;try{req=indexedDB.open(name,1);}catch(e){reject(e);return;}req.onupgradeneeded=function(){var db=req.result;db.createObjectStore('state');db.createObjectStore('receipts',{keyPath:'id'});};req.onerror=function(){reject(req.error);};req.onblocked=function(){blocked=true;reject(Error('database upgrade blocked'));};req.onsuccess=function(){var db=req.result;if(blocked){db.close();return;}db.onversionchange=function(){db.close();};var tx;try{tx=db.transaction('state','readwrite');}catch(e){db.close();reject(e);return;}var os=tx.objectStore('state'),q=os.get('current'),err;
      function abort(e){err=e;tx.abort();}q.onsuccess=function(){try{if(q.result===undefined){os.put(seed,'current');os.put(seedFingerprint,'legacy-seed');os.put({epoch:0,used:0},'ledger');}else{S.validate(q.result,t);var m=os.get('legacy-seed'),l=os.get('ledger');m.onsuccess=function(){if(m.result!==seedFingerprint)abort(Error('legacy snapshot changed after migration'));};l.onsuccess=function(){try{validLedger(l.result);}catch(e){abort(e);}};}}catch(e){abort(e);}};tx.oncomplete=function(){resolve(adapter(db,t));};tx.onabort=function(){db.close();reject(err||tx.error||Error('migration failed'));};};});}
  function adapter(db,t){
    // One bounded durable checkpoint, in the same transaction as import and receipt.
    // Only its revision is exposed to the UI; restoring requires matching the reviewed revision.
    function readView(){return new Promise(function(resolve,reject){var tx=db.transaction('state','readonly'),os=tx.objectStore('state'),q=os.get('current'),u=os.get('import-undo-revision'),v,checkpoint,err;q.onsuccess=function(){try{v=S.validate(q.result,t);}catch(e){err=e;tx.abort();}};u.onsuccess=function(){try{checkpoint=validateUndoRevision(u.result);}catch(e){err=e;tx.abort();}};tx.oncomplete=function(){resolve({state:v,undoRevision:checkpoint});};tx.onabort=function(){reject(err||tx.error||Error('read aborted'));};});}
    function read(){return readView().then(function(v){return v.state;});}
    function validateUndoRevision(u){if(u===undefined)return null;if(!Number.isSafeInteger(u)||u<1)fail('invalid import checkpoint revision');return u;}
    function validateUndo(p){if(!p||S.canon(p).length>1000000)fail('invalid or oversized import checkpoint');S.validatePayload(p,t);return p;}
    async function transact(input,issue){var op=copy(input);if(issue){if(!/^[a-f0-9]{32}$/.test(op.id))fail('invalid intent nonce');}else epoch(op.id);if(op.kind==='undo-import'&&(!Number.isSafeInteger(op.expectedRevision)||op.expectedRevision<1||Object.keys(op).length!==3))fail('invalid import undo');var fp=await fingerprint(op);
      return new Promise(function(resolve,reject){var tx;try{tx=db.transaction(['state','receipts'],'readwrite',{durability:'strict'});}catch(e){tx=db.transaction(['state','receipts'],'readwrite');}var ss=tx.objectStore('state'),rs=tx.objectStore('receipts'),result,err,l;function abort(e){err=e;tx.abort();}var q=ss.get('ledger');
        q.onsuccess=function(){try{l=validLedger(q.result);if(issue){var next=l.used===CAP?l.epoch+1:l.epoch;if(next>MAX)fail('receipt ledger exhausted');op.id=prefix(next)+op.id;}else if(epoch(op.id)<l.epoch-1||epoch(op.id)>l.epoch)fail('receipt expired or from future; action not applied');var prior=rs.get(op.id);prior.onsuccess=function(){try{if(prior.result&&prior.result.fingerprint!==fp)fail('operation ID reused');if(!issue&&!prior.result)fail('unknown receipt; replay not applied');var st=ss.get('current');st.onsuccess=function(){try{var s=S.validate(st.result,t);if(prior.result){var cp=ss.get('import-undo-revision');cp.onsuccess=function(){try{var u=validateUndoRevision(cp.result);result={state:s,receipt:prior.result.receipt,duplicate:true,undoRevision:u};}catch(e){abort(e);}};return;}if(l.used===CAP){if(l.epoch===MAX)fail('receipt ledger exhausted');l={epoch:l.epoch+1,used:0};if(epoch(op.id)<l.epoch-1)fail('receipt expired; action not applied');if(l.epoch>=2){var p=prefix(l.epoch-2);rs.delete(IDBKeyRange.bound(p,p+'\uffff'));}}
          if(op.kind==='undo-reset'||op.kind==='undo-seal'){if(typeof op.receiptId!=='string'||!ID.test(op.receiptId)||epoch(op.receiptId)<l.epoch-1||epoch(op.receiptId)>l.epoch)fail('undo receipt expired; action not applied');var rr=rs.get(op.receiptId);rr.onsuccess=function(){try{commit(s,rr.result&&rr.result.receipt);}catch(e){abort(e);}};}else commit(s);}catch(e){abort(e);}};}catch(e){abort(e);}};}catch(e){abort(e);}};
        function commit(s,prior){var q=ss.get('import-undo-revision');q.onsuccess=function(){try{var u=validateUndoRevision(q.result),z;
          if(op.kind==='undo-import'){
            if(u===null||u!==op.expectedRevision||s.revision!==u){finish({state:s,receipt:{id:op.id,kind:op.kind,status:'conflict',revision:s.revision,changes:{},sitting:null}},u);}
            else {var b=ss.get('import-undo');b.onsuccess=function(){try{z=S.reduce(s,{id:op.id,kind:'import',expectedRevision:u,payload:validateUndo(b.result)},t);z.receipt.kind='undo-import';if(z.receipt.status!=='applied')fail('inconsistent checkpoint');finish(z,u);}catch(e){abort(e);}};}
          }else finish(S.reduce(s,op,t,prior),u);
        }catch(e){abort(e);}};}
        function finish(z,u){
          if(z.receipt.status==='applied'){
            if(op.kind==='import'){var snapshot=validateUndo(z.receipt.previous);u=z.state.revision;ss.put(snapshot,'import-undo');ss.put(u,'import-undo-revision');}
            else if(u!==null){ss.delete('import-undo');ss.delete('import-undo-revision');u=null;}
            ss.put(z.state,'current');
          }
          l.used++;ss.put(l,'ledger');var receipt=copy(z.receipt);delete receipt.previous;
          rs.add({id:op.id,fingerprint:fp,receipt:receipt});result=Object.assign(z,{undoRevision:u});
        }
        tx.oncomplete=function(){resolve(result);};tx.onabort=function(){reject(err||tx.error||Error('transaction aborted'));};});}
    return {close:function(){db.close();},read:read,readView:readView,submit:function(op){return transact(op,true);},apply:function(op){return transact(op,false);}};
  }
  return {open:open,previousExists:previousExists,capacity:CAP};
});
