/* Only inside existing Lab sheet; no devotional content or layout changes elsewhere. */
(function(){'use strict';
  function init(){var sheet=document.querySelector('.lab-sheet'),v=window.__awraadV2,off=window.__awraadOffline;if(!sheet||!v)return;
    var box=document.createElement('div');box.className='lab-row';box.style.display='block';box.innerHTML='<h3>Offline copy</h3><p class="lab-note" data-status role="status"></p><p class="lab-note" data-offline></p><button type="button" data-check>Check offline copy</button><h3>Backup</h3><p class="lab-note">Backup includes counts, daily sittings and weekly seals, not reading position, settings or active silence.</p><button type="button" data-export>Export backup</button> <label>Choose backup <input type="file" accept=".json,application/json" data-import></label><p class="lab-note" data-preview></p><button type="button" data-restore hidden>Replace counts and records</button> <button type="button" data-undo hidden>Undo last import</button>';
    sheet.appendChild(box);var q=function(s){return box.querySelector(s);},msg=q('[data-preview]'),file=q('[data-import]'),restore=q('[data-restore]'),undo=q('[data-undo]');
    function paint(){var s=v.status();q('[data-status]').textContent=s.state==='ready'?(s.pending?'Saving '+s.pending+' action(s)…':'Counts and sitting records stored locally.'):('Local records: '+s.state+'. Counting is unavailable until ready.');q('[data-export]').disabled=s.state!=='ready';file.disabled=s.state!=='ready';undo.hidden=!s.undoAvailable;undo.disabled=s.state!=='ready'||!!s.pending;}
    function offline(){var s=off&&off.status();q('[data-offline]').textContent=(s&&s.ready?'Offline copy ready on this phone.':('Offline copy not ready yet ('+(s?s.state:'not supported')+'). Add the book to your Home Screen, then reopen it.'))+(s&&s.updateWaiting?' An update is waiting: close the book after this sitting and reopen it.':'')+(s&&s.atCapacity?' This phone already keeps three versions of the book, so the next update may not be saved for offline use. Nothing is deleted; export a backup to be safe.':'');}
    window.addEventListener('awraad:state-status',paint);window.addEventListener('awraad:offline-status',offline);paint();offline();
    q('[data-check]').onclick=function(){if(off)off.check().then(offline);};
    q('[data-export]').onclick=function(){v.exportState().then(function(text){var a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.href=url;a.download='awraad-counts-backup.json';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1000);msg.textContent='Backup prepared. Keep it somewhere safe.';}).catch(function(){msg.textContent='Backup could not be exported.';});};
    var generation=0;file.onchange=function(){var gen=++generation;restore.hidden=true;v.clearPreview();var f=file.files&&file.files[0];if(!f)return;if(f.size>1000000){msg.textContent='Backup too large.';return;}var reader=new FileReader();reader.onload=function(){if(gen!==generation)return;v.prepare(String(reader.result)).then(function(p){if(gen!==generation)return;msg.textContent='Reviewed backup: '+p.changedCounters+' counters change; dates with sitting records '+p.currentSittings+' → '+p.sittings+'; sealed weeks '+p.currentWeeks+' → '+p.weeks+'. '+(p.identical?'Identical to saved progress.':'Replaces current counts and records; does not merge. Export a backup first.');restore.hidden=p.identical;}).catch(function(){if(gen===generation)msg.textContent='Invalid or incompatible backup.';});};reader.onerror=function(){msg.textContent='Cannot read backup.';};reader.readAsText(f);};
    restore.onclick=function(){restore.hidden=true;v.restore().then(function(z){if(z&&z.receipt.status==='applied'){msg.textContent='Backup restored. You may undo this import, including after reopening, until saved progress changes.';paint();}else msg.textContent=z&&z.receipt.status==='no-op'?'Backup already matches saved progress.':'Backup not restored. Review it again.';}).catch(function(){msg.textContent='Backup not restored.';});};
    undo.onclick=function(){undo.hidden=true;v.undoImport().then(function(z){msg.textContent=z&&z.receipt.status==='applied'?'Previous records restored.':'Undo refused: records may have changed.';}).catch(function(){msg.textContent='Undo unavailable.';});};
  }
  // Non-authoritative acknowledgment only when saving is noticeably slow. No optimistic count,
  // additional haptic, layout overlay or permanent mutation of the protected manuscript.
  function pendingHint(){var timer=null,shown=null,original=null;
    function clear(){if(timer!==null){clearTimeout(timer);timer=null;}if(shown){shown.textContent=original;shown=null;original=null;}}
    function paint(){var v=window.__awraadV2,s=v&&v.status(),focus=document.querySelector('.focus:not([hidden])');
      if(!focus||!s||s.state!=='ready'||!s.pending){clear();return;}
      var hint=focus.querySelector('.focus-hint');if(!hint){clear();return;}
      if(shown===hint||timer!==null)return;clear();
      timer=setTimeout(function(){timer=null;var now=v.status(),f=document.querySelector('.focus:not([hidden])');if(!f||f!==focus||now.state!=='ready'||!now.pending)return;original=hint.textContent;shown=hint;hint.textContent='Saving… Counts update after confirmation.';},100);
    }
    window.addEventListener('awraad:state-status',paint);document.addEventListener('zw:focus',paint);document.addEventListener('zw:focus-close',clear);
  }
  pendingHint();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
