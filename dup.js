/* Bokra Lena registry - block duplicate national ID and duplicate name (beneficiaries + volunteers). */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function ld(k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } }
  function digits(s) {
    return String(s == null ? '' : s).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace(/\D/g, '');
  }
  function nameKey(s) {
    return String(s == null ? '' : s).replace(/[ً-ٰٟـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim().toLowerCase();
  }
  window.__dupNameKey = nameKey; window.__dupDigits = digits;
  function wrapBen() {
    var f = window.saveBen; if (typeof f !== 'function' || f.__dup) return;
    var w = function () {
      var name = nameKey(($('b-name') || {}).value), nid = digits(($('b-nid') || {}).value), code = (($('b-code') || {}).value || '').trim();
      var nidEl = $('b-nid'), hEl = $('b-hnid');
      if (nidEl) { nidEl.value = digits(nidEl.value); if (nidEl.value.length && nidEl.value.length !== 14) { alert('⛔ الرقم القومي لازم يكون 14 رقم بالظبط (الحالي: ' + nidEl.value.length + ' رقم). أو سيبه فاضي.'); nidEl.focus(); return; } nid = nidEl.value; }
      if (hEl && hEl.value.trim()) { hEl.value = digits(hEl.value); if (hEl.value.length !== 14) { alert('⛔ الرقم القومي للزوج لازم يكون 14 رقم بالظبط، أو سيبه فاضي.'); hEl.focus(); return; } }
      var kids = document.querySelectorAll('#kids .nidk');
      for (var q = 0; q < kids.length; q++) { if (kids[q].value.trim()) { var kd = digits(kids[q].value); if (kd.length !== 14) { alert('⛔ الرقم القومي لأحد الأولاد لازم يكون 14 رقم بالظبط، أو سيبه فاضي.'); kids[q].focus(); return; } if (kd !== kids[q].value) { kids[q].value = kd; kids[q].dispatchEvent(new Event('input')); } } }
      var arr = ld('bokralena_beneficiaries');
      for (var i = 0; i < arr.length; i++) {
        var b = arr[i];
        if (code && b.code === code) continue; // the record being edited
        if (nid && digits(b.nid) === nid) { alert('⛔ ده مسجل من قبل! الرقم القومي ده للمستفيد: ' + b.name + (b.code ? ' (كود ' + b.code + ')' : '') + '. مش هينفع يتسجل تاني.'); return; }
        if (name && nameKey(b.name) === name) { alert('⛔ ده مسجل من قبل! الاسم ده موجود: ' + b.name + (b.code ? ' (كود ' + b.code + ')' : '') + '. لو شخص تاني بنفس الاسم، زوّد اسم الأب أو العيلة عشان يختلف.'); return; }
      }
      return f.apply(this, arguments);
    };
    w.__dup = 1; window.saveBen = w;
  }
  function wrapVol() {
    var f = window.saveVol; if (typeof f !== 'function' || f.__dup) return;
    var w = function () {
      var name = nameKey(($('v-name') || {}).value), arr = ld('bokralena_volunteers');
      for (var i = 0; i < arr.length; i++) {
        if (window.editVolId && arr[i].id === window.editVolId) continue;
        if (name && nameKey(arr[i].name) === name) { alert('⛔ ده مسجل من قبل! المتطوع: ' + arr[i].name + '. لو شخص تاني بنفس الاسم، زوّد اسم الأب أو العيلة.'); return; }
      }
      return f.apply(this, arguments);
    };
    w.__dup = 1; window.saveVol = w;
  }

  /* live warning under the name / national id fields while typing */
  function liveBox(el, id) {
    var b = $(id); if (b) return b;
    b = document.createElement('div'); b.id = id; b.style.cssText = 'display:none;margin-top:4px;padding:6px 8px;border-radius:8px;background:#fdecec;color:#b03a3a;font-size:13px;font-weight:700';
    el.parentNode.appendChild(b); return b;
  }
  function liveCheck() {
    var n = $('b-name'), i = $('b-nid'), code = (($('b-code') || {}).value || '').trim();
    var arr = ld('bokralena_beneficiaries');
    function find(fn) { for (var k = 0; k < arr.length; k++) { if (code && arr[k].code === code) continue; if (fn(arr[k])) return arr[k]; } return null; }
    if (n) { var nb = liveBox(n, 'dup-live-name'), nk = nameKey(n.value), hit = nk ? find(function (b) { return nameKey(b.name) === nk; }) : null;
      nb.style.display = hit ? '' : 'none'; if (hit) nb.textContent = '⚠ ده مسجل من قبل: ' + hit.name + (hit.code ? ' (كود ' + hit.code + ')' : ''); }
    if (i) { var ib = liveBox(i, 'dup-live-nid'), nd = digits(i.value), h2 = nd.length >= 14 ? find(function (b) { return digits(b.nid) === nd; }) : null;
      ib.style.display = h2 ? '' : 'none'; if (h2) ib.textContent = '⚠ الرقم القومي ده مسجل من قبل للمستفيد: ' + h2.name + (h2.code ? ' (كود ' + h2.code + ')' : ''); }
  }
  document.addEventListener('input', function (e) { if (e.target && (e.target.id === 'b-name' || e.target.id === 'b-nid')) liveCheck(); });
  function wrap() { wrapBen(); wrapVol(); }
  wrap(); setTimeout(wrap, 500); setTimeout(wrap, 2000);
  // the page re-wraps after login (permissions), so wrap again after unlock
  var u = window.unlock; if (typeof u === 'function') window.unlock = function () { u.apply(this, arguments); setTimeout(wrap, 50); };
})();
