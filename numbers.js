/* Bokra Lena registry - beneficiary code audit: detects duplicate codes across devices and renumbers on demand. */
(function () {
  'use strict';
  var LS = 'bokralena_beneficiaries';
  function $(id) { return document.getElementById(id); }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function bens() { try { return JSON.parse(localStorage.getItem(LS)) || []; } catch (e) { return []; } }
  function save(arr) { localStorage.setItem(LS, JSON.stringify(arr)); }
  function numOf(c) { var n = parseInt(String(c || '').replace(/\D/g, ''), 10); return isNaN(n) ? 0 : n; }
  function pad(n) { return ('0000' + n).slice(-4); }
  function maxCode(arr) { var mx = 0; arr.forEach(function (b) { var n = numOf(b.code); if (n > mx) mx = n; }); return mx; }

  function groups() {
    var arr = bens(), by = {}, order = [];
    arr.forEach(function (b, i) {
      var c = String(b.code || '').trim();
      if (!c) return;
      if (!by[c]) { by[c] = []; order.push(c); }
      by[c].push({ i: i, b: b });
    });
    return order.filter(function (c) { return by[c].length > 1; }).map(function (c) { return { code: c, recs: by[c] }; });
  }

  function renderCard() {
    var pg = $('page-ben'); if (!pg) return;
    var gs = groups(), card = $('num-card');
    if (!gs.length) { if (card) card.remove(); return; }
    if (!card) {
      card = document.createElement('div');
      card.id = 'num-card'; card.className = 'card no-print';
      pg.insertBefore(card, pg.firstChild);
    }
    var n = 0, list = '';
    gs.forEach(function (g) {
      g.recs.forEach(function (r, k) { if (k === 0) return; n++; });
      list += '<tr><td>' + E(g.code) + '</td><td>' + g.recs.map(function (r) { return E(r.b.name); }).join(' / ') + '</td></tr>';
    });
    card.innerHTML = '<h2 style="color:#b03a3a">⚠ ترقيم مكرر: ' + n + ' مستفيد</h2>' +
      '<p class="lock-hint" style="margin:0 0 10px">الأكواد دي موجودة لأكتر من مستفيد، وده بيحصل لما أكتر من جهاز يسجل في نفس الوقت قبل ما يتزامنوا. التطبيق مش بيغيّر حاجة لوحده - دوس «صلّح الترقيم» وهو يدّي كل واحد كود جديد ويوريك القديم والجديد.</p>' +
      '<div class="table-scroll"><table><thead><tr><th>الكود المكرر</th><th>المستفيدين</th></tr></thead><tbody>' + list + '</tbody></table></div>' +
      '<div class="form-actions" style="margin-top:10px"><button class="btn btn-primary btn-sm" onclick="fixCodes()">صلّح الترقيم</button></div>';
  }

  window.fixCodes = function () {
    var arr = bens(), gs = groups();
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

  function hook() {
    if (window.renderBens && !window.renderBens.__num) {
      var orig = window.renderBens;
      var w = function () { var r = orig.apply(this, arguments); try { renderCard(); } catch (e) {} return r; };
      w.__num = 1; window.renderBens = w;
    }
  }
  var origUnlock = window.unlock;
  window.unlock = function () { origUnlock(); setTimeout(function () { hook(); renderCard(); }, 800); };
  window.addEventListener('storage', function (e) { if (e.key === LS) renderCard(); });
  function init() { hook(); renderCard(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
