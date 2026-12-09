/* Lab sheet: turns each module on or off (kept on this device under a lab key) and previews the hour's light. */
(function () {
  'use strict';
  var KEY = 'lab-rs-mods', H = document.documentElement, btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'lab-btn'; btn.className = 'lab-fab'; btn.textContent = 'Lab'; btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', 'Lab features');
  document.body.appendChild(btn);
  var scrim = document.createElement('div'); scrim.className = 'lab-scrim'; scrim.hidden = true; scrim.setAttribute('aria-hidden', 'true'); document.body.appendChild(scrim);
  var MODS = [['light', 'Lighting', 'Paper, ink and gold take the hour’s light'], ['lectern', 'Lectern', 'The counting room as a page on a stand'], ['ring', 'Silence ring', 'Three minutes, kept through a reload; the lamp lowered around the silence'], ['steady', 'Steady counting', 'A held key counts once; other tabs stay in step'], ['open', 'Opening', 'The emblem draws itself, the basmala is written and lit: about seven seconds (next open)'], ['key', 'Sitting key', 'A twelve-pointed key for each kept sitting']];
  var HOURS = [['', 'Now'], ['dawn', 'Dawn'], ['day', 'Day'], ['dusk', 'Dusk'], ['night', 'Night']];
  var sheet = document.createElement('div'); sheet.className = 'lab-sheet'; sheet.hidden = true; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', 'Lab features');
  sheet.innerHTML = '<button type="button" class="lab-close">Done</button><h2>Lab</h2><p class="lab-note">Experimental features on a copy of the book. Your real counts are not touched.</p>' +
    MODS.map(function (m) { return '<div class="lab-row"><label for="lab-' + m[0] + '">' + m[1] + '<small>' + m[2] + '</small></label><input type="checkbox" id="lab-' + m[0] + '" data-mod="' + m[0] + '"></div>'; }).join('') +
    '<div class="lab-row" style="display:block;padding-top:.5rem"><span>Light of the hour</span><div class="lab-hours" role="group" aria-label="Preview the light">' +
    HOURS.map(function (h) { return '<button type="button" data-hour="' + h[0] + '">' + h[1] + '</button>'; }).join('') + '</div></div>';
  document.body.appendChild(sheet);
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function sync() {
    MODS.forEach(function (m) { sheet.querySelector('#lab-' + m[0]).checked = H.hasAttribute('data-mod-' + m[0]); });
    var lo = window.__labLightOff, li = sheet.querySelector('#lab-light'); if (lo && li) { li.disabled = true; li.closest('.lab-row').querySelector('small').textContent = 'Steps aside here: ' + lo + '.'; }
    [].forEach.call(sheet.querySelectorAll('.lab-hours button'), function (b) { b.setAttribute('aria-pressed', String((window.__labHour || '') === b.getAttribute('data-hour'))); });
  }
  sheet.addEventListener('change', function (e) {
    var k = e.target.getAttribute('data-mod'); if (!k) return;
    var st = load(); st[k] = e.target.checked ? 1 : 0; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (er) {}
    if (e.target.checked) H.setAttribute('data-mod-' + k, ''); else H.removeAttribute('data-mod-' + k);
    if (k === 'light' && window.__zwLightNow) window.__zwLightNow();
    document.dispatchEvent(new CustomEvent('lab:mods'));
  });
  sheet.addEventListener('click', function (e) {
    var b = e.target.closest('.lab-hours button'); if (b) { window.__labHour = b.getAttribute('data-hour') || null; if (window.__zwLightNow) window.__zwLightNow(); sync(); return; }
    if (e.target.closest('.lab-close')) close();
  });
  function open() { sync(); sheet.hidden = false; scrim.hidden = false; btn.setAttribute('aria-expanded', 'true'); var f = sheet.querySelector('input'); if (f) f.focus(); }
  function close() { sheet.hidden = true; scrim.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
  btn.addEventListener('click', function () { if (sheet.hidden) open(); else close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) close(); });
  scrim.addEventListener('click', function () { close(); });
  sheet.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab') return; var f = [].filter.call(sheet.querySelectorAll('button, input'), function (x) { return !x.disabled; }); if (!f.length) return;
    var i = f.indexOf(document.activeElement), j = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i < 0 || i === f.length - 1 ? 0 : i + 1); e.preventDefault(); f[j].focus();
  });
})();
