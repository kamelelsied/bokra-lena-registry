/* Bokra Lena registry - association papers page: registration certificate, bylaws photos, board and members. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var LS_B = 'bokralena_board';
  var DEFAULT_BOARD = [
    ['هند رجب عبد السلام', 'رئيس مجلس الإدارة', 'board'],
    ['محمد طارق', 'الأمين العام', 'board'],
    ['عمر عثمان', 'أمين الصندوق', 'board'],
    ['محمد علي', 'عضو', 'member'],
    ['باسم محمد', 'عضو', 'member'],
    ['ندي جمال', 'عضو', 'member']
  ];
  var PAGES = ['الغلاف', 'صفحة 1'];
  for (var n = 2; n <= 17; n++) PAGES.push('صفحة ' + n);
  var KEYS = PAGES.map(function (t, i) { return 'b' + (i < 10 ? '0' : '') + i; });
  var CHUNKS = ['docs-a.js', 'docs-b.js', 'docs-c.js', 'docs-d.js', 'docs-e.js', 'docs-f.js', 'docs-g.js', 'docs-h.js'];
  function srcOf(k) { return (window.BL_DOCS && window.BL_DOCS[k]) || ('docs/' + k + '.webp'); }
  var IMGS = KEYS.map(srcOf);
  var docsState = 0, docsWait = [];
  function loadDocs() {
    if (window.BL_DOCS) { docsState = 2; return; }
    if (docsState === 1) return;
    docsState = 1;
    var n = 0, total = CHUNKS.length;
    function one() { if (++n < total) return; docsState = 2; var q = docsWait; docsWait = []; q.forEach(function (f) { try { f(); } catch (e) {} }); }
    CHUNKS.forEach(function (s) { var e = document.createElement('script'); e.src = s; e.onload = one; e.onerror = one; document.head.appendChild(e); });
  }
  function loadIsh() {
    var s = srcOf('ishhar'), im = new Image();
    im.onload = function () { $('as-ish').innerHTML = '<img src="' + s + '" style="max-width:100%;border:1px solid #dcebe9;border-radius:8px;cursor:pointer" onclick="asOpenIsh()">'; };
    im.onerror = function () { $('as-ish').innerHTML = '<p class="lock-hint">لسه ما اتضافتش صورة الإشهار.</p>'; };
    im.src = s;
  }

  function board() { try { var b = JSON.parse(localStorage.getItem(LS_B)); if (Array.isArray(b) && b.length) return b; } catch (e) {} return DEFAULT_BOARD; }
  function canSee() {
    try {
      var u = findUser(currentUser()); if (!u) return false; if (u.role === 'admin') return true; if (u.role === 'pending') return false;
      var p = u.perms; if (!p) return true;
      return p.vol !== 'none' || p.aid !== 'none' || !!p.backup;
    } catch (e) { return false; }
  }
  function amAdmin() { try { return isAdmin(); } catch (e) { return false; } }

  var st = document.createElement('style');
  st.textContent = '.as-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px}.as-th{cursor:pointer;text-align:center;font-size:12px;color:#456}.as-th img{width:100%;aspect-ratio:3/4;object-fit:cover;border:1px solid #dcebe9;border-radius:8px;background:#f2f7f7}' +
    '.as-tbl{width:100%;border-collapse:collapse}.as-tbl td,.as-tbl th{border-bottom:1px solid #e3eeee;padding:8px;text-align:right}.as-tbl th{background:#e8f3f2;color:#1f8a82}' +
    '.as-vw{position:fixed;left:0;top:0;width:100vw;height:100vh;box-sizing:border-box;background:rgba(0,0,0,.88);z-index:300;display:none;flex-direction:column;align-items:center}.as-vw .bar{display:flex;gap:8px;align-items:center;justify-content:center;padding:10px;color:#fff;width:100%}.as-vw .bar button{padding:8px 14px;border:0;border-radius:8px;font-family:inherit;font-size:14px}' +
    '.as-vw .sc{flex:1;overflow:auto;width:100%;text-align:center}.as-vw img{max-width:100%;height:auto}.as-badge{display:inline-block;background:#e8f3f2;color:#1f8a82;border-radius:8px;padding:4px 10px;font-weight:700}' +
    '@media print{#page-assoc .as-edit,#page-assoc .no-print{display:none!important}}';
  document.head.appendChild(st);

  var idx = 0;
  function build() {
    if ($('page-assoc')) return;
    var tab = document.createElement('button'); tab.id = 'tab-assoc'; tab.textContent = 'ملف الجمعية'; tab.style.display = 'none'; tab.onclick = function () { switchTab('assoc'); };
    document.querySelector('.tabs').insertBefore(tab, $('tab-backup'));
    var pg = document.createElement('div'); pg.id = 'page-assoc'; pg.style.display = 'none';
    pg.innerHTML =
      '<div class="card"><h2>بيانات الجمعية</h2><table class="as-tbl"><tbody>' +
      '<tr><th>الاسم</th><td>جمعية بُكرة لينا لتنمية المجتمع</td></tr>' +
      '<tr><th>رقم القيد (الإشهار)</th><td><span class="as-badge">4347 / 2023</span></td></tr>' +
      '<tr><th>اللائحة</th><td>لائحة النظام الأساسي، طبقا لقانون تنظيم ممارسة العمل الأهلي رقم 149 لسنة 2019</td></tr>' +
      '<tr><th>الجهة الإدارية</th><td>مديرية التضامن الاجتماعي، محافظة الإسكندرية</td></tr></tbody></table></div>' +
      '<div class="card"><h2>مجلس الإدارة</h2><div id="as-board"></div>' +
      '<h2 style="margin-top:14px">الأعضاء</h2><div id="as-members"></div>' +
      '<div class="as-edit" id="as-edit-box" style="display:none;margin-top:12px"><label>عدل الأسماء (كل سطر: الاسم | الصفة، والصفة «عضو» لو من الأعضاء)</label><textarea id="as-ta" style="min-height:140px"></textarea>' +
      '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" onclick="asSave()">حفظ الأسماء</button><button class="btn btn-ghost btn-sm" onclick="asReset()">رجوع للأسماء الأصلية</button></div></div>' +
      '<div class="as-edit" id="as-edit-btn" style="display:none;margin-top:10px"><button class="btn btn-ghost btn-sm" onclick="asEdit()">✏️ تعديل الأسماء</button></div></div>' +
      '<div class="card"><h2>شهادة الإشهار</h2><div id="as-ish"><p class="lock-hint">لسه ما اتضافتش صورة الإشهار.</p></div></div>' +
      '<div class="card"><h2>اللائحة (النظام الأساسي)</h2><p class="lock-hint" style="margin:0 0 10px">دوس على أي صفحة عشان تكبرها وتقلب بينها.</p><div class="as-list" id="as-list"></div></div>';
    document.querySelector('.wrap').insertBefore(pg, $('page-backup'));
    var vw = document.createElement('div'); vw.className = 'as-vw'; vw.id = 'as-vw';
    vw.innerHTML = '<div class="bar"><button onclick="asNav(1)">◀ التالي</button><span id="as-vt"></span><button onclick="asNav(-1)">السابق ▶</button><button style="background:#b03a3a;color:#fff" onclick="asClose()">إغلاق ✕</button></div><div class="sc"><img id="as-vi" alt=""></div>';
    document.body.appendChild(vw);
    var h = ''; KEYS.forEach(function (k, i) { h += '<div class="as-th" onclick="asOpen(' + i + ')"><img loading="lazy" data-k="' + k + '" src="' + srcOf(k) + '" alt="' + PAGES[i] + '">' + PAGES[i] + '</div>'; });
    $('as-list').innerHTML = h;
    renderBoard();
    loadDocs();
    docsWait.push(function () {
      IMGS = KEYS.map(srcOf);
      var ims = $('as-list').querySelectorAll('img');
      for (var j = 0; j < ims.length; j++) { var kk = ims[j].getAttribute('data-k'); if (kk) ims[j].src = srcOf(kk); }
      if ($('as-vw').style.display === 'flex') show();
    });
    loadIsh();
  }
  function renderBoard() {
    var b = board(), bh = '', mh = '';
    b.forEach(function (r) {
      var row = '<tr><td>' + E(r[0]) + '</td><td>' + E(r[1]) + '</td></tr>';
      if (r[1].replace(/\s/g, '') === 'عضو') mh += row; else bh += row;
    });
    $('as-board').innerHTML = '<table class="as-tbl"><thead><tr><th>الاسم</th><th>الصفة</th></tr></thead><tbody>' + bh + '</tbody></table>';
    $('as-members').innerHTML = '<table class="as-tbl"><thead><tr><th>الاسم</th><th>الصفة</th></tr></thead><tbody>' + (mh || '<tr><td colspan="2">—</td></tr>') + '</tbody></table>';
  }
  function show() { var i = $('as-vi'); i.src = IMGS[idx]; $('as-vt').textContent = PAGES[idx] + ' (' + (idx + 1) + '/' + IMGS.length + ')'; }
  window.asOpen = function (i) { idx = i; show(); $('as-vw').style.display = 'flex'; };
  window.asOpenIsh = function () { $('as-vi').src = srcOf('ishhar'); $('as-vt').textContent = 'شهادة الإشهار'; $('as-vw').style.display = 'flex'; };
  window.asNav = function (d) { idx = (idx + d + IMGS.length) % IMGS.length; show(); };
  window.asClose = function () { $('as-vw').style.display = 'none'; };
  window.asEdit = function () { $('as-ta').value = board().map(function (r) { return r[0] + ' | ' + r[1]; }).join('\n'); $('as-edit-box').style.display = ''; };
  window.asSave = function () {
    if (!amAdmin()) return;
    var rows = $('as-ta').value.split('\n').map(function (l) { return l.split('|').map(function (x) { return x.trim(); }); }).filter(function (p) { return p[0]; }).map(function (p) { return [p[0], p[1] || 'عضو', 'x']; });
    if (!rows.length) { alert('اكتب اسم واحد على الأقل'); return; }
    localStorage.setItem(LS_B, JSON.stringify(rows)); $('as-edit-box').style.display = 'none'; renderBoard();
  };
  window.asReset = function () { if (!amAdmin()) return; if (!confirm('ترجع الأسماء للأصلية؟')) return; localStorage.removeItem(LS_B); $('as-edit-box').style.display = 'none'; renderBoard(); };

  function sync() {
    var t = $('tab-assoc'); if (!t) return;
    var ok = !!sessionStorage.getItem('bl_unlocked') && canSee();
    t.style.display = ok ? '' : 'none';
    var eb = $('as-edit-btn'); if (eb) eb.style.display = amAdmin() ? '' : 'none';
    if (!ok && $('page-assoc').style.display !== 'none') switchTab('ben');
  }
  var origSwitch = window.switchTab;
  window.switchTab = function (t) {
    if (t === 'assoc' && !canSee()) { alert('مفيش عندك صلاحية للحاجة دي'); return; }
    origSwitch(t);
    var on = t === 'assoc';
    if ($('page-assoc')) { $('page-assoc').style.display = on ? '' : 'none'; $('tab-assoc').className = on ? 'active' : ''; }
  };
  var origUnlock = window.unlock;
  window.unlock = function () { origUnlock(); setTimeout(sync, 700); setTimeout(sync, 1500); };
  function init() { build(); sync(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
