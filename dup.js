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
      if (nidEl) { nidEl.value = digits(nidEl.value); if (nidEl.value.length !== 14) { alert('⛔ الرقم القومي لازم يكون 14 رقم بالظبط (الحالي: ' + nidEl.value.length + ' رقم).'); nidEl.focus(); return; } nid = nidEl.value; }
      if (hEl && hEl.value.trim()) { hEl.value = digits(hEl.value); if (hEl.value.length !== 14) { alert('⛔ الرقم القومي للزوج لازم يكون 14 رقم بالظبط، أو سيبه فاضي.'); hEl.focus(); return; } }
      var kids = document.querySelectorAll('#kids .nidk');
      for (var q = 0; q < kids.length; q++) { if (kids[q].value.trim()) { var kd = digits(kids[q].value); if (kd.length !== 14) { alert('⛔ الرقم القومي لأحد الأولاد لازم يكون 14 رقم بالظبط، أو سيبه فاضي.'); kids[q].focus(); return; } if (kd !== kids[q].value) { kids[q].value = kd; kids[q].dispatchEvent(new Event('input')); } } }
      var arr = ld('bokralena_beneficiaries');
      for (var i = 0; i < arr.length; i++) {
        var b = arr[i];
        if (code && b.code === code) continue; // the record being edited
        if (nid && digits(b.nid) === nid) { alert('⛔ الرقم القومي ده مسجل قبل كده للمستفيد: ' + b.name + (b.code ? ' (كود ' + b.code + ')' : '') + '. مش هينفع يتسجل تاني.'); return; }
        if (name && nameKey(b.name) === name) { alert('⛔ الاسم ده مسجل قبل كده: ' + b.name + (b.code ? ' (كود ' + b.code + ')' : '') + '. لو شخص تاني بنفس الاسم، زوّد اسم الأب أو العيلة عشان يختلف.'); return; }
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
        if (name && nameKey(arr[i].name) === name) { alert('⛔ المتطوع ده مسجل قبل كده: ' + arr[i].name + '. لو شخص تاني بنفس الاسم، زوّد اسم الأب أو العيلة.'); return; }
      }
      return f.apply(this, arguments);
    };
    w.__dup = 1; window.saveVol = w;
  }
  function wrap() { wrapBen(); wrapVol(); }
  wrap(); setTimeout(wrap, 500); setTimeout(wrap, 2000);
  // the page re-wraps after login (permissions), so wrap again after unlock
  var u = window.unlock; if (typeof u === 'function') window.unlock = function () { u.apply(this, arguments); setTimeout(wrap, 50); };
})();
