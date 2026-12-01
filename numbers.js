/* Bokra Lena registry - beneficiary numbering: sheet-issued blocks (unique across devices), offline fallback, and the duplicate/temporary audit card. */
(function () {
  'use strict';
  var LS = 'bokralena_beneficiaries', LS_BLK = 'bokralena_numblock', LS_TAG = 'bokralena_devtag', LS_TMP = 'bokralena_tmpseq', LS_CFG = 'bokralena_sync_cfg';
  function $(id) { return document.getElementById(id); }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function bens() { try { return JSON.parse(localStorage.getItem(LS)) || []; } catch (e) { return []; } }
  function save(arr) { localStorage.setItem(LS, JSON.stringify(arr)); }
  function numOf(c) { var n = parseInt(String(c || '').replace(/\D/g, ''), 10); return isNaN(n) ? 0 : n; }
  function pad(n) { return ('0000' + n).slice(-4); }
  function pad3(n) { return ('000' + n).slice(-3); }
  function maxCode(arr) { var mx = 0; arr.forEach(function (b) { var n = numOf(b.code); if (n > mx) mx = n; }); return mx; }
  function syncOn() { try { var c = JSON.parse(localStorage.getItem(LS_CFG)) || {}; return !!(c.url && c.secret); } catch (e) { return false; } }
  function online() { return navigator.onLine !== false; }

  /* ---------- numbers issued by the sheet, in reserved blocks ---------- */
  function block() { try { return JSON.parse(localStorage.getItem(LS_BLK)) || null; } catch (e) { return null; } }
  function setBlock(b) { localStorage.setItem(LS_BLK, JSON.stringify(b)); }
  function takeFromBlock() {
    var b = block(); if (!b) return null;
    var n = b.next || b.from; if (n > b.to) return null;
    b.next = n + 1; setBlock(b);
    return pad(n);
  }
  function reserve(count, cb) {
    if (!window.syncNextCode) { cb(false); return; }
    window.syncNextCode(count || 50, function (r) {
      if (!r) { cb(false); return; }
      setBlock({ from: r.from, to: r.to, next: r.from });
      cb(true);
    });
  }
  function devTag() {
    var t = localStorage.getItem(LS_TAG);
    if (!t) { t = Math.random().toString(36).slice(2, 5).toUpperCase(); localStorage.setItem(LS_TAG, t); }
    return t;
  }
  function tmpCode() {
    var n = parseInt(localStorage.getItem(LS_TMP) || '0', 10) + 1;
    localStorage.setItem(LS_TMP, String(n));
    return 'T' + devTag() + '-' + pad3(n);
  }
  window.codeNext = function (cb) {
    if (typeof cb !== 'function') return;
    if (!syncOn()) { cb(null); return; }
    var c = takeFromBlock();
    if (c) { cb(c); return; }
    if (!online()) { cb(tmpCode()); return; }
    reserve(50, function (ok) {
      if (!ok) { cb(tmpCode()); return; }
      cb(takeFromBlock() || tmpCode());
    });
  };

  /* ---------- audit: duplicate codes and temporary codes ---------- */
  function dupGroups() {
    var arr = bens(), by = {}, order = [];
    arr.forEach(function (b, i) {
      var c = String(b.code || '').trim();
      if (!c || c.charAt(0) === 'T') return;
      if (!by[c]) { by[c] = []; order.push(c); }
      by[c].push({ i: i, b: b });
    });
    return order.filter(function (c) { return by[c].length > 1; }).map(function (c) { return { code: c, recs: by[c] }; });
  }
  function tempRecs() {
    var out = [];
    bens().forEach(function (b, i) { if (String(b.code || '').charAt(0) === 'T') out.push({ i: i, b: b }); });
    return out;
  }

  function renderCard() {
    var pg = $('page-ben'); if (!pg) return;
    var gs = dupGroups(), ts = tempRecs(), card = $('num-card');
    if (!gs.length && !ts.length) { if (card) card.remove(); return; }
    if (!card) {
      card = document.createElement('div');
      card.id = 'num-card'; card.className = 'card no-print';
      pg.insertBefore(card, pg.firstChild);
    }
    var h = '';
    if (ts.length) {
      h += '<h2 style="color:#b06a00">⚠ ' + ts.length + ' مستفيد بكود مؤقت</h2>' +
        '<p class="lock-hint" style="margin:0 0 8px">الأكواد اللي بتبدأ بحرف T اتاخدت والجهاز مش متصل بالنت، فهي مؤقتة. أول ما النت يرجع دوس «رقّمهم من الشيت» وهياخدوا أرقام حقيقية.</p>' +
        '<div class="table-scroll"><table><thead><tr><th>الكود المؤقت</th><th>المستفيد</th></tr></thead><tbody>' +
        ts.map(function (r) { return '<tr><td>' + E(r.b.code) + '</td><td>' + E(r.b.name) + '</td></tr>'; }).join('') +
        '</tbody></table></div>' +
        '<div class="form-actions" style="margin:8px 0 14px"><button class="btn btn-primary btn-sm" onclick="fixTemps()">رقّمهم من الشيت</button></div>';
    }
    if (gs.length) {
      var n = 0, list = '';
      gs.forEach(function (g) {
        g.recs.forEach(function (r, k) { if (k === 0) return; n++; });
        list += '<tr><td>' + E(g.code) + '</td><td>' + g.recs.map(function (r) { return E(r.b.name); }).join(' / ') + '</td></tr>';
      });
      h += '<h2 style="color:#b03a3a">⚠ ترقيم مكرر: ' + n + ' مستفيد</h2>' +
        '<p class="lock-hint" style="margin:0 0 8px">الأكواد دي موجودة لأكتر من مستفيد. التطبيق مش بيغيّر حاجة لوحده - دوس «صلّح الترقيم» وهو يدّي كل واحد كود جديد ويوريك القديم والجديد.</p>' +
        '<div class="table-scroll"><table><thead><tr><th>الكود المكرر</th><th>المستفيدين</th></tr></thead><tbody>' + list + '</tbody></table></div>' +
        '<div class="form-actions" style="margin-top:8px"><button class="btn btn-primary btn-sm" onclick="fixCodes()">صلّح الترقيم</button></div>';
    }
    card.innerHTML = h;
  }

  window.fixCodes = function () {
    var arr = bens(), gs = dupGroups();
    if (!gs.length) { renderCard(); return; }
    var next = maxCode(arr) + 1, changes = [];
    gs.forEach(function (g) {
      g.recs.forEach(function (r, k) {
        if (k === 0) return;
        var old = r.b.code, nc = pad(next++);
        arr[r.i].code = nc;
        changes.push((r.b.name || '') + ': ' + old + ' ← ' + nc);
      });
    });
    save(arr);
    var fld = $('b-code');
    if (fld) {
      var v = String(fld.value || '').trim(), taken = false;
      for (var i = 0; i < arr.length; i++) if (String(arr[i].code) === v) { taken = true; break; }
      if (!v || taken) fld.value = pad(maxCode(arr) + 1);
    }
    if (window.renderBens) window.renderBens();
    renderCard();
    alert('اتصلح ترقيم ' + changes.length + ' مستفيد:\n' + changes.join('\n'));
  };

  window.fixTemps = function () {
    var arr = bens(), ts = tempRecs();
    if (!ts.length) { renderCard(); return; }
    if (!syncOn()) { alert('الترقيم من الشيت محتاج الربط بالشيت يكون متظبط على الجهاز ده.'); return; }
    if (!online()) { alert('محتاج نت عشان يجيب أرقام من الشيت.'); return; }
    reserve(Math.max(ts.length + 5, 10), function (ok) {
      if (!ok) { alert('معرفتش أجيب أرقام من الشيت. اتأكد من النت ومن إن السكربت متحدث، وجرب تاني.'); return; }
      var changes = [];
      ts.forEach(function (r) {
        var nc = takeFromBlock(); if (!nc) return;
        var old = arr[r.i].code; arr[r.i].code = nc;
        changes.push((arr[r.i].name || '') + ': ' + old + ' ← ' + nc);
      });
      save(arr);
      var fld = $('b-code');
      if (fld && String(fld.value || '').charAt(0) === 'T') fld.value = takeFromBlock() || '';
      if (window.renderBens) window.renderBens();
      renderCard();
      alert('اترقم ' + changes.length + ' مستفيد من الشيت:\n' + changes.join('\n'));
    });
  };

  /* ---------- wiring ---------- */
  function hook() {
    if (window.renderBens && !window.renderBens.__num) {
      var orig = window.renderBens;
      var w = function () { var r = orig.apply(this, arguments); try { renderCard(); } catch (e) {} return r; };
      w.__num = 1; window.renderBens = w;
    }
  }
  var origUnlock = window.unlock;
  window.unlock = function () {
    origUnlock();
    setTimeout(function () {
      hook(); renderCard();
      if (syncOn() && online()) {
        var b = block();
        if (!b || (b.next || b.from) > b.to) reserve(50, function () { renderCard(); });
      }
    }, 800);
  };
  window.addEventListener('storage', function (e) { if (e.key === LS) renderCard(); });
  function init() { hook(); renderCard(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
