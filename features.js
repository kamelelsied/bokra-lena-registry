/* Bokra Lena registry - features v3: aid log, Excel/CSV import, printing, extra fields */
(function () {
  'use strict';
  var LS_AID = 'bokralena_aid';
  var LS_EXTRA = 'bokralena_extra';
  var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var BASE_TYPES = ['مساعدات غذائية', 'مساعدات عينية', 'مساعدة نقدية', 'علاج / كشف طبي', 'ملابس', 'أدوات مدرسية', 'كفالة يتيم', 'أخرى'];
  var VOL_FIELDS = [['name', 'الاسم'], ['phone', 'التليفون'], ['area', 'المنطقة'], ['role', 'النشاط'], ['notes', 'ملاحظات']];
  var BEN_FIELDS = [['code', 'كود المستفيد'], ['name', 'اسم المستفيد'], ['nid', 'الرقم القومي'], ['addr', 'العنوان'], ['phone', 'رقم الموبايل'], ['husband', 'اسم الزوج'], ['husbandNid', 'الرقم القومي للزوج'], ['husbandIncome', 'قبض الزوج'], ['marital', 'الحالة الاجتماعية'], ['opinion', 'رأي الباحث الاجتماعي'], ['researchDate', 'تاريخ البحث'], ['notes', 'ملاحظات']];
  var SYN = {
    name: ['اسم', 'name', 'متطوع', 'مستفيد'],
    nid: ['قومي', 'بطاقه', 'هويه', 'nid', 'national', 'id'],
    phone: ['تليفون', 'موبايل', 'محمول', 'هاتف', 'تلفون', 'phone', 'mobile', 'tel'],
    area: ['منطقه', 'area', 'حي', 'عنوان', 'address'],
    addr: ['عنوان', 'address', 'سكن', 'منطقه'],
    role: ['نشاط', 'دور', 'role', 'نوع'],
    family: ['افراد', 'اسره', 'family', 'عدد'],
    type: ['دعم', 'نوع', 'type', 'حاله'],
    notes: ['ملاحظ', 'notes', 'note', 'تعليق'],
    code: ['كود', 'code', 'مسلسل'],
    husband: ['زوج', 'husband'],
    husbandNid: ['قومي الزوج', 'بطاقه الزوج', 'قومي'],
    marital: ['اجتماعيه', 'حاله', 'marital'],
    opinion: ['راي', 'باحث', 'opinion'],
    researchDate: ['تاريخ البحث', 'تاريخ']
  };

  function $(id) { return document.getElementById(id); }
  function ld(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function sv(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  function E(s) { return esc(s); }
  function getAid() { return ld(LS_AID, []); }
  function getExtra() { var x = ld(LS_EXTRA, {}); x.vol = x.vol || []; x.ben = x.ben || []; return x; }
  function dayName(d) {
    if (!d) return '';
    var t = new Date(d + 'T12:00:00');
    return isNaN(t) ? '' : DAYS[t.getDay()];
  }
  function ymd(d) { return d.toISOString().slice(0, 10); }
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
  }
  function logoSrc() { var i = document.querySelector('.lock-card img'); return i ? i.src : ''; }

  /* ================= styles ================= */
  var css = document.createElement('style');
  css.textContent =
    '#print-area{display:none}.tabs button{font-size:13px;padding:12px 2px}' +
    '@media print{body.printing > *:not(#print-area){display:none!important}body.printing #print-area{display:block!important}' +
    '#print-area{font-family:"Segoe UI",Tahoma,Arial,sans-serif;color:#000;padding:0}' +
    '#print-area table{width:100%;border-collapse:collapse;font-size:12px}#print-area th,#print-area td{border:1px solid #444;padding:5px 6px;text-align:right;white-space:normal}' +
    '#print-area th{background:#e8f3f2!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}@page{margin:12mm}}' +
    '.pr-head{display:flex;align-items:center;gap:12px;border-bottom:2px solid #1f8a82;padding-bottom:8px;margin-bottom:10px}' +
    '.pr-head img{width:64px;height:64px;object-fit:contain;border-radius:50%}.pr-head h1{font-size:18px;color:#1f8a82}.pr-head p{font-size:12px;color:#333}' +
    '.pr-sub{font-size:13px;margin:8px 0;line-height:1.8}.pr-sign{display:flex;justify-content:space-between;margin-top:36px;font-size:13px}' +
    '.modal-bg{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:200;display:none;align-items:flex-start;justify-content:center;overflow:auto;padding:16px}' +
    '.modal{background:#fff;border-radius:16px;padding:16px;width:100%;max-width:720px;margin:auto}' +
    '.modal h2{font-size:17px;color:#1f8a82;margin-bottom:10px}.map-row{display:flex;align-items:center;gap:8px;margin-bottom:8px}' +
    '.map-row label{flex:0 0 38%;margin:0}.map-row select{flex:1}.chk{display:flex;gap:8px;align-items:center;font-size:14px;margin:8px 0}.chk input{width:auto}' +
    '.prev{overflow:auto;max-height:200px;border:1px solid #d6e8e6;border-radius:8px;margin:8px 0}.prev table{font-size:12px}' +
    '.row2{display:flex;gap:8px;margin-top:10px}.row2 .btn{flex:1;margin-top:0}.chip{display:inline-block;background:#e7f2f1;color:#1f8a82;border-radius:14px;padding:3px 10px;font-size:12px;margin-left:6px}' +
    '.filters{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px}.filters .full{grid-column:1/-1}' +
    '.tools-row{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}.tools-row .btn{flex:1;min-width:130px}';
  document.head.appendChild(css);

  var pa = document.createElement('div'); pa.id = 'print-area'; document.body.appendChild(pa);

  /* ================= printing ================= */
  function printHTML(title, sub, headers, rows, opts) {
    opts = opts || {};
    var h = '<div class="pr-head">' + (logoSrc() ? '<img src="' + logoSrc() + '">' : '') +
      '<div><h1>جمعية بُكرة لينا لتنمية المجتمع</h1><p>رقم الإشهار 4347/2023 — ' + E(title) + '</p></div></div>' +
      '<div class="pr-sub">' + (sub ? sub + '<br>' : '') + 'تاريخ الطباعة: ' + dayName(ymd(new Date())) + ' ' + ymd(new Date()) + ' — العدد: ' + rows.length + '</div>';
    h += '<table><thead><tr><th>م</th>' + headers.map(function (x) { return '<th>' + E(x) + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r, i) {
      h += '<tr><td>' + (i + 1) + '</td>' + r.map(function (c) { return '<td>' + E(c) + '</td>'; }).join('') + '</tr>';
    });
    h += '</tbody></table>';
    if (opts.sign !== false) h += '<div class="pr-sign"><span>أمين الصندوق / المسؤول: ........................</span><span>اعتماد رئيس مجلس الإدارة: ........................</span></div>';
    pa.innerHTML = h;
    document.body.classList.add('printing');
    setTimeout(function () { window.print(); }, 150);
  }
  window.__pr = { head: function (title, sub, count) {
    return '<div class="pr-head">' + (logoSrc() ? '<img src="' + logoSrc() + '">' : '') + '<div><h1>جمعية بُكرة لينا لتنمية المجتمع</h1><p>رقم الإشهار 4347/2023 — ' + E(title) + '</p></div></div><div class="pr-sub">' + (sub ? sub + '<br>' : '') + 'تاريخ الطباعة: ' + dayName(ymd(new Date())) + ' ' + ymd(new Date()) + (count != null ? ' — العدد: ' + count : '') + '</div>'; },
    show: function (h) { pa.innerHTML = h; document.body.classList.add('printing'); setTimeout(function () { window.print(); }, 500); } };
  window.addEventListener('afterprint', function () { document.body.classList.remove('printing'); pa.innerHTML = ''; });

  function filtered(kind) {
    var q = $(kind === 'vol' ? 'vol-search' : 'ben-search').value.trim();
    var ex = getExtra()[kind];
    var arr = ld(kind === 'vol' ? 'bokralena_volunteers' : 'bokralena_beneficiaries', []);
    return arr.filter(function (r) {
      if (!q) return true;
      var hay = Object.keys(r).map(function (k) { return typeof r[k] === 'object' ? JSON.stringify(r[k]) : r[k]; }).join(' ');
      return hay.indexOf(q) !== -1;
    });
  }
  window.printList = function (kind) {
    var F = kind === 'vol' ? VOL_FIELDS : BEN_FIELDS, ex = getExtra()[kind];
    var heads = F.map(function (f) { return f[1]; }).concat(ex);
    var rows = filtered(kind).map(function (r) {
      return F.map(function (f) { return r[f[0]]; }).concat(ex.map(function (l) { return (r.x || {})[l] || ''; }));
    });
    printHTML(kind === 'vol' ? 'كشف المتطوعين' : 'كشف المستفيدين', '', heads, rows);
  };

  /* ================= extra fields ================= */
  function xCollect(kind) {
    var o = {};
    getExtra()[kind].forEach(function (l, i) { var el = $('x-' + kind + '-' + i); if (el && el.value.trim()) o[l] = el.value.trim(); });
    return o;
  }
  function xClear(kind) { getExtra()[kind].forEach(function (l, i) { var el = $('x-' + kind + '-' + i); if (el) el.value = ''; }); }
  function xFill(kind, rec) { getExtra()[kind].forEach(function (l, i) { var el = $('x-' + kind + '-' + i); if (el) el.value = (rec.x || {})[l] || ''; }); }
  function renderExtraInputs() {
    ['vol'].forEach(function (kind) {
      var box = $('xbox-' + kind);
      if (!box) {
        var btn = $(kind === 'vol' ? 'vol-save' : 'ben-save');
        box = document.createElement('div'); box.id = 'xbox-' + kind; box.className = 'grid'; box.style.marginTop = '10px';
        btn.parentNode.insertBefore(box, btn);
      }
      var keep = {};
      getExtra()[kind].forEach(function (l, i) { var el = $('x-' + kind + '-' + i); if (el) keep[l] = el.value; });
      box.innerHTML = getExtra()[kind].map(function (l, i) {
        return '<div><label>' + E(l) + '</label><input id="x-' + kind + '-' + i + '" type="text" value="' + E(keep[l] || '') + '"></div>';
      }).join('');
    });
    window.renderVols(); window.renderBens();
  }
  function renderExtraManager() {
    var x = getExtra(), h = '';
    ['vol'].forEach(function (k) {
      h += '<p style="margin:6px 0;font-weight:700">' + (k === 'vol' ? 'المتطوعين' : 'المستفيدين') + ':</p><div style="margin-bottom:6px">';
      if (!x[k].length) h += '<span class="lock-hint">مفيش حقول إضافية</span>';
      x[k].forEach(function (l, i) { h += '<span class="chip">' + E(l) + ' <a href="#" onclick="delExtra(\'' + k + '\',' + i + ');return false" style="color:#b03a3a;text-decoration:none">✕</a></span>'; });
      h += '</div>';
    });
    $('extra-list').innerHTML = h;
  }
  window.addExtra = function () {
    var k = $('extra-kind').value, l = $('extra-label').value.trim();
    if (!l) { alert('اكتب اسم الحقل'); return; }
    var x = getExtra();
    var all = (k === 'vol' ? VOL_FIELDS : BEN_FIELDS).map(function (f) { return f[1]; }).concat(x[k]);
    if (all.indexOf(l) !== -1) { alert('الحقل ده موجود بالفعل'); return; }
    x[k].push(l); sv(LS_EXTRA, x); $('extra-label').value = '';
    renderExtraInputs(); renderExtraManager();
  };
  window.delExtra = function (k, i) {
    var x = getExtra();
    if (!confirm('مسح الحقل "' + x[k][i] + '" من الشاشة؟ البيانات اللي اتسجلت فيه هتفضل محفوظة ولو رجعته بنفس الاسم هتظهر تاني.')) return;
    x[k].splice(i, 1); sv(LS_EXTRA, x); renderExtraInputs(); renderExtraManager();
  };

  /* wrap core functions to carry extras */
  function wrapSave(kind, fn, lsKey, editVar) {
    var orig = window[fn];
    window[fn] = function () {
      var eid = window[editVar]; var before = ld(lsKey, []).length;
      var nameId = kind === 'vol' ? 'v-name' : 'b-name';
      var emptyName = !$(nameId).value.trim();
      orig();
      if (emptyName) return;
      var arr = ld(lsKey, []); var rec = null;
      if (eid) { arr.forEach(function (r) { if (r.id === eid) rec = r; }); } else if (arr.length > before) rec = arr[arr.length - 1];
      if (rec) { var x = xCollect(kind); if (Object.keys(x).length || rec.x) { rec.x = Object.assign(rec.x || {}, x); } sv(lsKey, arr); }
      xClear(kind); window.renderVols(); window.renderBens();
    };
  }
  function wrapEdit(kind, fn, lsKey) {
    var orig = window[fn];
    window[fn] = function (id) { orig(id); ld(lsKey, []).forEach(function (r) { if (r.id === id) xFill(kind, r); }); };
  }
  function wrapRender(kind, fn, tbodyId, lsKey) {
    var orig = window[fn];
    window[fn] = function () {
      orig();
      var ex = getExtra()[kind]; var tb = $(tbodyId); var tr0 = tb.parentNode.tHead.rows[0];
      Array.prototype.slice.call(tr0.querySelectorAll('.xh')).forEach(function (n) { n.remove(); });
      var last = tr0.lastElementChild;
      ex.forEach(function (l) { var th = document.createElement('th'); th.className = 'xh'; th.textContent = l; tr0.insertBefore(th, last); });
      var recs = {}; ld(lsKey, []).forEach(function (r) { recs[r.id] = r; });
      Array.prototype.forEach.call(tb.rows, function (tr) {
        var m = /'([^']+)'/.exec((tr.querySelector('button') || {}).getAttribute ? tr.querySelector('button').getAttribute('onclick') || '' : '');
        var rec = m ? recs[m[1]] : null; var lastTd = tr.lastElementChild;
        ex.forEach(function (l) { var td = document.createElement('td'); td.textContent = rec && rec.x ? (rec.x[l] || '') : ''; tr.insertBefore(td, lastTd); });
        if (kind === 'ben' && rec) {
          var ra = lastTd.querySelector('.row-actions');
          if (ra) { var b = document.createElement('button'); b.className = 'btn btn-ghost btn-sm'; b.textContent = 'المساعدات'; b.onclick = function () { aidFor(rec.id); }; ra.insertBefore(b, ra.firstChild); }
        }
      });
    };
  }

  /* ================= Aid log ================= */
  var aidEditId = null, aidBenFilter = '';
  var benMap = {};
  function benLabel(b) { return (b.code ? b.code + ' — ' : '') + b.name + (b.nid ? ' — ' + b.nid : (b.phone ? ' — ' + b.phone : '')); }
  function refreshBenList() {
    benMap = {}; var dl = $('ben-dl'); var h = '';
    ld('bokralena_beneficiaries', []).forEach(function (b) { var l = benLabel(b); benMap[l] = b; h += '<option value="' + E(l) + '"></option>'; });
    dl.innerHTML = h;
    var td = $('type-dl'), seen = {}, th = '';
    BASE_TYPES.concat(getAid().map(function (a) { return a.type; })).forEach(function (t) { if (t && !seen[t]) { seen[t] = 1; th += '<option value="' + E(t) + '"></option>'; } });
    td.innerHTML = th;
    var sel = $('aid-f-type'), cur = sel.value; var o = '<option value="">كل الأنواع</option>';
    Object.keys(seen).forEach(function (t) { o += '<option>' + E(t) + '</option>'; });
    sel.innerHTML = o; sel.value = cur;
  }
  function buildAidPage() {
    var tab = document.createElement('button'); tab.id = 'tab-aid'; tab.textContent = 'المساعدات'; tab.onclick = function () { switchTab('aid'); };
    var tabs = document.querySelector('.tabs'); tabs.insertBefore(tab, $('tab-backup'));
    var pg = document.createElement('div'); pg.id = 'page-aid'; pg.style.display = 'none';
    pg.innerHTML =
      '<div class="stats"><div class="stat"><div class="num" id="aid-n">0</div><div class="lbl">عملية صرف</div></div>' +
      '<div class="stat"><div class="num" id="aid-people">0</div><div class="lbl">مستفيد استلم</div></div></div>' +
      '<div class="card form-card"><h2 id="aid-title">تسجيل مساعدة لمستفيد</h2><div class="grid">' +
      '<div class="full"><label>المستفيد * (اكتب جزء من الاسم واختار)</label><input id="aid-ben" list="ben-dl" type="text" placeholder="ابحث بالاسم أو الرقم القومي" autocomplete="off"></div>' +
      '<div><label>التاريخ</label><input id="aid-date" type="date" oninput="aidDay()"></div>' +
      '<div><label>اليوم</label><input id="aid-day" type="text" readonly></div>' +
      '<div><label>نوع المساعدة *</label><input id="aid-type" list="type-dl" type="text" placeholder="اختار أو اكتب نوع جديد"></div>' +
      '<div><label>الكمية / القيمة</label><input id="aid-qty" type="text" placeholder="مثال: كرتونة، 500 جنيه"></div>' +
      '<div class="full"><label>ملاحظات</label><input id="aid-notes" type="text"></div></div>' +
      '<datalist id="ben-dl"></datalist><datalist id="type-dl"></datalist>' +
      '<button class="btn btn-primary" id="aid-save" onclick="saveAid()">حفظ المساعدة</button>' +
      '<div class="form-actions" id="aid-edit-actions" style="display:none"><button class="btn btn-ghost" onclick="cancelAid()">إلغاء التعديل</button></div></div>' +
      '<div class="card"><h2>سجل المساعدات</h2><div id="aid-chip"></div><div class="filters">' +
      '<div class="full"><input id="aid-search" type="search" placeholder="ابحث بالاسم أو النوع..." oninput="renderAid()"></div>' +
      '<div><label>نوع المساعدة</label><select id="aid-f-type" onchange="renderAid()"></select></div><div></div>' +
      '<div><label>من تاريخ</label><input id="aid-from" type="date" onchange="renderAid()"></div>' +
      '<div><label>إلى تاريخ</label><input id="aid-to" type="date" onchange="renderAid()"></div></div>' +
      '<div class="tools-row"><button class="btn btn-ghost btn-sm" onclick="printAid()">🖨 طباعة الكشف</button><button class="btn btn-ghost btn-sm" onclick="exportAid()">📊 تصدير Excel</button></div>' +
      '<div class="table-scroll"><table><thead><tr><th>المستفيد</th><th>اليوم</th><th>التاريخ</th><th>النوع</th><th>الكمية</th><th>ملاحظات</th><th class="no-print"></th></tr></thead><tbody id="aid-body"></tbody></table>' +
      '<div class="empty" id="aid-empty">لسه مفيش مساعدات مسجلة.</div></div></div>';
    document.querySelector('.wrap').insertBefore(pg, $('page-backup'));
    $('aid-date').value = ymd(new Date()); window.aidDay();
  }
  window.aidDay = function () { $('aid-day').value = dayName($('aid-date').value); };
  window.saveAid = function () {
    var b = benMap[$('aid-ben').value.trim()];
    var type = $('aid-type').value.trim(), date = $('aid-date').value;
    if (!b) { alert('اختار المستفيد من القايمة (لازم يكون مسجل في تبويب المستفيدين)'); return; }
    if (!type) { alert('اكتب نوع المساعدة'); return; }
    if (!date) { alert('اختار التاريخ'); return; }
    var rec = { id: aidEditId || uid(), benId: b.id, benName: b.name, nid: b.nid || '', date: date, type: type,
      qty: $('aid-qty').value.trim(), notes: $('aid-notes').value.trim(), by: currentUser(), ts: Date.now() };
    var arr = getAid();
    if (aidEditId) { arr = arr.map(function (a) { return a.id === aidEditId ? rec : a; }); } else arr.push(rec);
    sv(LS_AID, arr); window.cancelAid(); refreshBenList(); window.renderAid();
  };
  window.cancelAid = function () {
    aidEditId = null; ['aid-ben', 'aid-type', 'aid-qty', 'aid-notes'].forEach(function (i) { $(i).value = ''; });
    $('aid-date').value = ymd(new Date()); window.aidDay();
    $('aid-title').textContent = 'تسجيل مساعدة لمستفيد'; $('aid-save').textContent = 'حفظ المساعدة'; $('aid-edit-actions').style.display = 'none';
  };
  window.editAid = function (id) {
    getAid().forEach(function (a) {
      if (a.id !== id) return;
      var b = null; ld('bokralena_beneficiaries', []).forEach(function (x) { if (x.id === a.benId) b = x; });
      $('aid-ben').value = b ? benLabel(b) : a.benName; $('aid-date').value = a.date; window.aidDay();
      $('aid-type').value = a.type; $('aid-qty').value = a.qty || ''; $('aid-notes').value = a.notes || '';
      aidEditId = id; $('aid-title').textContent = 'تعديل مساعدة'; $('aid-save').textContent = 'حفظ التعديل';
      $('aid-edit-actions').style.display = ''; window.scrollTo(0, 0);
    });
  };
  window.delAid = function (id) {
    if (!confirm('متأكد إنك عايز تمسح العملية دي؟')) return;
    sv(LS_AID, getAid().filter(function (a) { return a.id !== id; })); refreshBenList(); window.renderAid();
  };
  function aidFiltered() {
    var q = norm($('aid-search').value), t = $('aid-f-type').value, f = $('aid-from').value, to = $('aid-to').value;
    return getAid().filter(function (a) {
      if (aidBenFilter && a.benId !== aidBenFilter) return false;
      if (t && a.type !== t) return false;
      if (f && a.date < f) return false;
      if (to && a.date > to) return false;
      if (q && norm(a.benName + ' ' + a.type + ' ' + a.nid + ' ' + a.qty + ' ' + a.notes).indexOf(q) === -1) return false;
      return true;
    }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts; });
  }
  window.renderAid = function () {
    var all = getAid(), arr = aidFiltered(), body = $('aid-body'); body.innerHTML = '';
    arr.forEach(function (a) {
      var tr = document.createElement('tr');
      tr.innerHTML = '<td>' + E(a.benName) + '</td><td>' + dayName(a.date) + '</td><td>' + E(a.date) + '</td><td>' + E(a.type) + '</td><td>' + E(a.qty) + '</td><td>' + E(a.notes) + '</td>' +
        '<td class="no-print"><div class="row-actions"><button class="btn btn-ghost btn-sm" onclick="editAid(\'' + a.id + '\')">تعديل</button><button class="btn btn-danger btn-sm" onclick="delAid(\'' + a.id + '\')">مسح</button></div></td>';
      body.appendChild(tr);
    });
    $('aid-empty').style.display = arr.length ? 'none' : '';
    var ppl = {}; all.forEach(function (a) { ppl[a.benId] = 1; });
    $('aid-n').textContent = all.length; $('aid-people').textContent = Object.keys(ppl).length;
    var chip = '';
    if (aidBenFilter) { var nm = ''; all.concat(ld('bokralena_beneficiaries', []).map(function (b) { return { benId: b.id, benName: b.name }; })).forEach(function (a) { if (a.benId === aidBenFilter) nm = a.benName; });
      chip = '<span class="chip">كشف: ' + E(nm) + '</span> <a href="#" onclick="aidFor(\'\');return false" style="font-size:13px">عرض الكل</a>'; }
    $('aid-chip').innerHTML = chip;
  };
  window.aidFor = function (benId) {
    aidBenFilter = benId || ''; switchTab('aid'); window.renderAid();
    if (benId) { ld('bokralena_beneficiaries', []).forEach(function (b) { if (b.id === benId) $('aid-ben').value = benLabel(b); }); }
    window.scrollTo(0, 0);
  };
  window.printAid = function () {
    var arr = aidFiltered(), sub = '';
    if (aidBenFilter) {
      ld('bokralena_beneficiaries', []).forEach(function (b) { if (b.id === aidBenFilter) sub = '<b>المستفيد:</b> ' + E(b.name) + (b.nid ? ' — الرقم القومي: ' + E(b.nid) : '') + (b.phone ? ' — ' + E(b.phone) : '') + (b.addr ? '<br><b>العنوان:</b> ' + E(b.addr) : ''); });
    }
    var f = $('aid-from').value, t = $('aid-to').value;
    if (f || t) sub += (sub ? '<br>' : '') + 'الفترة: ' + (f || '...') + ' إلى ' + (t || '...');
    if (aidBenFilter) {
      printHTML('كشف مساعدات مستفيد', sub, ['اليوم', 'التاريخ', 'النوع', 'الكمية', 'ملاحظات'], arr.map(function (a) { return [dayName(a.date), a.date, a.type, a.qty, a.notes]; }));
    } else {
      printHTML('كشف صرف المساعدات', sub, ['المستفيد', 'الرقم القومي', 'اليوم', 'التاريخ', 'النوع', 'الكمية', 'توقيع المستلم'],
        arr.map(function (a) { return [a.benName, a.nid, dayName(a.date), a.date, a.type, a.qty, '']; }));
    }
  };
  window.exportAid = function () {
    var rows = [['المستفيد', 'الرقم القومي', 'اليوم', 'التاريخ', 'نوع المساعدة', 'الكمية / القيمة', 'ملاحظات', 'سجّله']];
    aidFiltered().forEach(function (a) { rows.push([a.benName, a.nid, dayName(a.date), a.date, a.type, a.qty, a.notes, a.by]); });
    download('aid-log-' + today() + '.csv', '\uFEFF' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\n'), 'text/csv;charset=utf-8');
  };

  /* ================= Import (CSV / XLSX) ================= */
  var imp = { kind: 'ben', headers: [], rows: [] };
  function parseCSV(text) {
    text = text.replace(/^\uFEFF/, '');
    var first = text.split(/\r?\n/)[0] || '';
    var d = ',', best = (first.match(/,/g) || []).length;
    [';', '\t'].forEach(function (c) { var n = first.split(c).length - 1; if (n > best) { best = n; d = c; } });
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === d) { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (ch !== '\r') cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
  function inflate(data) {
    var ds = new DecompressionStream('deflate-raw');
    var w = ds.writable.getWriter(); w.write(data); w.close();
    return new Response(ds.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function unzip(buf) {
    var b = new Uint8Array(buf), eo = -1;
    for (var i = b.length - 22; i >= 0; i--) if (u32(b, i) === 0x06054b50) { eo = i; break; }
    if (eo < 0) throw new Error('not zip');
    var n = u16(b, eo + 10), p = u32(b, eo + 16), files = {};
    for (var k = 0; k < n; k++) {
      var method = u16(b, p + 10), cs = u32(b, p + 20), nl = u16(b, p + 28), el = u16(b, p + 30), cl = u16(b, p + 32), lo = u32(b, p + 42);
      var name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl));
      var ls = lo + 30 + u16(b, lo + 26) + u16(b, lo + 28);
      files[name] = { m: method, d: b.subarray(ls, ls + cs) };
      p += 46 + nl + el + cl;
    }
    return files;
  }
  function fileText(f) { return (f.m === 0 ? Promise.resolve(f.d) : inflate(f.d)).then(function (d) { return new TextDecoder().decode(d); }); }
  function colIdx(ref) { var s = /^[A-Z]+/.exec(ref)[0], n = 0; for (var i = 0; i < s.length; i++) n = n * 26 + s.charCodeAt(i) - 64; return n - 1; }
  function parseXLSX(buf) {
    var files = unzip(buf);
    var sheetName = files['xl/worksheets/sheet1.xml'] ? 'xl/worksheets/sheet1.xml' : Object.keys(files).filter(function (n) { return /^xl\/worksheets\/[^/]+\.xml$/.test(n); }).sort()[0];
    if (!sheetName) throw new Error('no sheet');
    var ssP = files['xl/sharedStrings.xml'] ? fileText(files['xl/sharedStrings.xml']) : Promise.resolve('');
    return Promise.all([ssP, fileText(files[sheetName])]).then(function (r) {
      var shared = [];
      if (r[0]) {
        var sd = new DOMParser().parseFromString(r[0], 'application/xml');
        Array.prototype.forEach.call(sd.getElementsByTagName('si'), function (si) {
          shared.push(Array.prototype.map.call(si.getElementsByTagName('t'), function (t) { return t.textContent; }).join(''));
        });
      }
      var doc = new DOMParser().parseFromString(r[1], 'application/xml'), rows = [];
      Array.prototype.forEach.call(doc.getElementsByTagName('row'), function (rw) {
        var row = [];
        Array.prototype.forEach.call(rw.getElementsByTagName('c'), function (c) {
          var t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], val = '';
          if (t === 's') val = v ? shared[parseInt(v.textContent, 10)] || '' : '';
          else if (t === 'inlineStr') val = Array.prototype.map.call(c.getElementsByTagName('t'), function (x) { return x.textContent; }).join('');
          else val = v ? v.textContent : '';
          row[colIdx(c.getAttribute('r'))] = val;
        });
        rows.push(row);
      });
      return rows;
    });
  }
  function readFile(file) {
    return file.arrayBuffer().then(function (buf) {
      var u = new Uint8Array(buf);
      if (u[0] === 0x50 && u[1] === 0x4B) return parseXLSX(buf);
      if (u[0] === 0xD0 && u[1] === 0xCF) throw new Error('xls');
      var txt;
      try { txt = new TextDecoder('utf-8', { fatal: true }).decode(u); } catch (e) { txt = new TextDecoder('windows-1256').decode(u); }
      return parseCSV(txt);
    });
  }
  function guess(fields, headers) {
    var used = {}, map = {};
    fields.forEach(function (f) {
      var best = -1, bs = 0;
      headers.forEach(function (h, i) {
        if (used[i]) return; var nh = norm(h), s = 0;
        if (nh.indexOf('زوج') !== -1 && f[0] !== 'husband' && f[0] !== 'husbandNid') return;
        if (f[0] === 'husbandNid' && nh.indexOf('زوج') === -1 && Object.keys(map).indexOf('nid') === -1) return;
        if (nh === norm(f[1])) s = 100;
        else (SYN[f[0]] || []).forEach(function (w, wi) { if (nh.indexOf(w) !== -1) s = Math.max(s, 50 - wi); });
        if (s > bs) { bs = s; best = i; }
      });
      if (best >= 0) { used[best] = 1; map[f[0]] = best; }
    });
    return { map: map, used: used };
  }
  function buildImportModal() {
    var m = document.createElement('div'); m.className = 'modal-bg'; m.id = 'imp-modal';
    m.innerHTML = '<div class="modal"><h2 id="imp-title">رفع شيت إكسيل</h2>' +
      '<p class="lock-hint" style="margin:0 0 8px">الملف بيتقري على جهازك بس ومبيترفعش على النت. يقبل ملفات Excel (xlsx) و CSV. أول صف لازم يكون عناوين الأعمدة.</p>' +
      '<input id="imp-file" type="file" accept=".xlsx,.csv,.txt,.tsv" onchange="impLoad(event)">' +
      '<div id="imp-body"></div><div class="row2"><button class="btn btn-ghost" onclick="impClose()">إغلاق</button></div></div>';
    document.body.appendChild(m);
  }
  window.impOpen = function (kind) {
    imp = { kind: kind, headers: [], rows: [] };
    $('imp-title').textContent = kind === 'vol' ? 'رفع شيت المتطوعين' : 'رفع شيت المستفيدين';
    $('imp-body').innerHTML = ''; $('imp-file').value = ''; $('imp-modal').style.display = 'flex';
  };
  window.impClose = function () { $('imp-modal').style.display = 'none'; };
  window.impLoad = function (ev) {
    var f = ev.target.files[0]; if (!f) return;
    $('imp-body').innerHTML = '<p>جاري قراءة الملف...</p>';
    readFile(f).then(function (rows) {
      rows = rows.filter(function (r) { return r && r.some(function (c) { return String(c == null ? '' : c).trim() !== ''; }); });
      if (rows.length < 2) { $('imp-body').innerHTML = '<p class="lock-error" style="display:block">الملف فاضي أو فيه صف عناوين بس.</p>'; return; }
      imp.headers = rows[0].map(function (h, i) { return String(h == null ? '' : h).trim() || ('عمود ' + (i + 1)); });
      var n = imp.headers.length;
      imp.rows = rows.slice(1).map(function (r) { var o = []; for (var i = 0; i < n; i++) o.push(String(r[i] == null ? '' : r[i]).trim()); return o; });
      impMapUI();
    }).catch(function (e) {
      var msg = e && e.message === 'xls' ? 'الملف ده بصيغة Excel قديمة (xls). افتحه في إكسيل واحفظه كـ xlsx أو CSV وارفعه تاني.' : 'معرفتش أقرا الملف ده. جرب تحفظه كـ xlsx أو CSV.';
      $('imp-body').innerHTML = '<p class="lock-error" style="display:block">' + msg + '</p>';
    });
  };
  function impMapUI() {
    var F = imp.kind === 'vol' ? VOL_FIELDS : BEN_FIELDS, g = guess(F, imp.headers); imp.guess = g;
    var h = '<h2 style="margin-top:12px">ربط الأعمدة</h2><p class="lock-hint" style="margin:0 0 8px">لقيت ' + imp.rows.length + ' صف. اختار كل خانة تتعبى من أنهي عمود.</p>';
    F.forEach(function (f) {
      h += '<div class="map-row"><label>' + f[1] + '</label><select id="map-' + f[0] + '" onchange="impPrev()"><option value="-1">— مش هستورد —</option>' +
        imp.headers.map(function (hd, i) { return '<option value="' + i + '"' + (g.map[f[0]] === i ? ' selected' : '') + '>' + E(hd) + '</option>'; }).join('') + '</select></div>';
    });
    h += '<div class="chk"><input type="checkbox" id="imp-extra" checked onchange="impPrev()"><label style="margin:0">الأعمدة اللي مش مربوطة تتضاف كحقول إضافية</label></div>' +
      '<div class="chk"><input type="checkbox" id="imp-dup" checked><label style="margin:0">المكرر (نفس الرقم القومي أو الاسم) بيتخطى دايما</label></div>' +
      '<h2>معاينة</h2><div class="prev" id="imp-prev"></div><p id="imp-sum" class="lock-hint"></p>' +
      '<button class="btn btn-primary" onclick="impRun()">استيراد البيانات</button>';
    $('imp-body').innerHTML = h; window.impPrev();
  }
  function curMap() {
    var F = imp.kind === 'vol' ? VOL_FIELDS : BEN_FIELDS, m = {};
    F.forEach(function (f) { var v = parseInt($('map-' + f[0]).value, 10); if (v >= 0) m[f[0]] = v; });
    return m;
  }
  function convert(row, m, extraCols, kind) {
    var rec = { id: uid(), date: today(), x: {} };
    (kind === 'vol' ? VOL_FIELDS : BEN_FIELDS).forEach(function (f) { rec[f[0]] = m[f[0]] != null ? row[m[f[0]]] : ''; });
    if (rec.phone && /^1\d{9}$/.test(rec.phone)) rec.phone = '0' + rec.phone;
    if (kind === 'ben' && rec.marital) { var nm = norm(rec.marital), mm = ''; [['متزوج', 'متزوجة'], ['ارمل', 'أرملة'], ['مطلق', 'مطلقة'], ['هجر', 'حالة هجر'], ['مرض', 'حالة مرضية'], ['مسجون', 'أسره مسجون']].forEach(function (p) { if (!mm && nm.indexOf(p[0]) !== -1) mm = p[1]; }); rec.marital = mm; }
    if (rec.nid) { var sn = String(rec.nid).trim(); if (/^[0-9.]+[eE]\+?[0-9]+$/.test(sn)) { var nn = Number(sn); if (isFinite(nn)) sn = nn.toFixed(0); } rec.nid = sn.replace(/\.0+$/, ''); if (window.__dupDigits) rec.nid = window.__dupDigits(rec.nid); }
    if (rec.husbandNid) { var hd = window.__dupDigits ? window.__dupDigits(String(rec.husbandNid).replace(/\.0+$/, '')) : String(rec.husbandNid); rec.husbandNid = hd.length === 14 ? hd : ''; }
    extraCols.forEach(function (i) { if (row[i]) rec.x[imp.headers[i]] = row[i]; });
    if (!Object.keys(rec.x).length) delete rec.x;
    return rec;
  }
  function extraCols(m) {
    if (!$('imp-extra').checked) return [];
    var used = {}; Object.keys(m).forEach(function (k) { used[m[k]] = 1; });
    return imp.headers.map(function (h, i) { return i; }).filter(function (i) { return !used[i]; });
  }
  window.impPrev = function () {
    var m = curMap(), ec = extraCols(m), F = imp.kind === 'vol' ? VOL_FIELDS : BEN_FIELDS;
    var h = '<table><thead><tr>' + F.filter(function (f) { return m[f[0]] != null; }).map(function (f) { return '<th>' + f[1] + '</th>'; }).join('') + ec.map(function (i) { return '<th>' + E(imp.headers[i]) + '</th>'; }).join('') + '</tr></thead><tbody>';
    imp.rows.slice(0, 5).forEach(function (r) {
      h += '<tr>' + F.filter(function (f) { return m[f[0]] != null; }).map(function (f) { return '<td>' + E(r[m[f[0]]]) + '</td>'; }).join('') + ec.map(function (i) { return '<td>' + E(r[i]) + '</td>'; }).join('') + '</tr>';
    });
    $('imp-prev').innerHTML = h + '</tbody></table>';
    $('imp-sum').textContent = m.name == null ? '⚠ لازم تربط خانة «الاسم».' : 'هيتستورد ' + imp.rows.length + ' صف (المعاينة أول 5 بس).';
  };
  function dupKeys(r, kind) { var k = [], nd = window.__dupDigits ? window.__dupDigits(r.nid) : (r.nid || ''), nk = window.__dupNameKey ? window.__dupNameKey(r.name) : norm(r.name); if (kind === 'ben' && nd) k.push('n' + nd); if (nk) k.push('m' + nk); return k; }
  window.impRun = function () {
    var m = curMap(); if (m.name == null) { alert('اربط خانة الاسم الأول'); return; }
    var ec = extraCols(m), kind = imp.kind, lsKey = kind === 'vol' ? 'bokralena_volunteers' : 'bokralena_beneficiaries';
    var arr = ld(lsKey, []), seen = {}; arr.forEach(function (r) { dupKeys(r, kind).forEach(function (x) { seen[x] = 1; }); });
    var added = 0, skipped = 0, empty = 0, badId = 0;
    imp.rows.forEach(function (row) {
      var rec = convert(row, m, ec, kind);
      if (!rec.name) { empty++; return; }
      if (kind === 'ben' && String(rec.nid || '').length !== 14) { badId++; return; }
      var ks = dupKeys(rec, kind);
      if (ks.some(function (x) { return seen[x]; })) { skipped++; return; }
      ks.forEach(function (x) { seen[x] = 1; }); arr.push(rec); added++;
    });
    if (!added) { alert('مفيش صفوف جديدة تتضاف' + (skipped ? ' (' + skipped + ' مكرر)' : '') + (badId ? ' (' + badId + ' رقم قومي مش 14 رقم)' : '')); return; }
    if (!confirm('هيتضاف ' + added + ' ' + (kind === 'vol' ? 'متطوع' : 'مستفيد') + (skipped ? ' (وهيتخطى ' + skipped + ' مكرر)' : '') + (badId ? ' (وهيتخطى ' + badId + ' رقمهم القومي مش 14 رقم)' : '') + '. تكمل؟')) return;
    var x = getExtra();
    ec.forEach(function (i) { var l = imp.headers[i]; if (kind === 'vol' && x[kind].indexOf(l) === -1 && !(kind === 'vol' ? VOL_FIELDS : BEN_FIELDS).some(function (f) { return f[1] === l; })) x[kind].push(l); });
    sv(LS_EXTRA, x); sv(lsKey, arr);
    renderExtraInputs(); renderExtraManager(); refreshBenList();
    $('imp-body').innerHTML = '<p style="color:#1f8a82;font-weight:700;font-size:16px;margin:14px 0">تم الاستيراد ✅<br>اتضاف ' + added + (skipped ? ' — اتخطى ' + skipped + ' مكرر' : '') + (badId ? ' — اتخطى ' + badId + ' رقمهم القومي مش 14 رقم' : '') + (empty ? ' — ' + empty + ' صف من غير اسم' : '') + '</p>';
  };

  /* ================= backup / export overrides ================= */
  var origBackupData = window.backupData;
  window.backupData = function () {
    var d = origBackupData(); d.version = 2; d.aid = getAid(); d.extra = getExtra(); return d;
  };
  window.importBackup = function (ev) {
    var file = ev.target.files[0]; if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        if (!data || !Array.isArray(data.volunteers) || !Array.isArray(data.beneficiaries)) { alert('الملف ده مش نسخة احتياطية صحيحة من البرنامج'); return; }
        if (!confirm('الاسترجاع هيستبدل البيانات الموجودة على الجهاز ده. متأكد؟')) return;
        sv('bokralena_volunteers', data.volunteers); sv('bokralena_beneficiaries', data.beneficiaries);
        if (Array.isArray(data.aid)) sv(LS_AID, data.aid);
        if (data.extra) sv(LS_EXTRA, data.extra);
        cancelEdit('vol'); cancelEdit('ben'); renderExtraInputs(); renderExtraManager(); refreshBenList(); window.renderAid();
        alert('تم الاسترجاع بنجاح: ' + data.volunteers.length + ' متطوع و ' + data.beneficiaries.length + ' مستفيد' + (data.aid ? ' و ' + data.aid.length + ' عملية صرف' : ''));
      } catch (e) { alert('حصلت مشكلة في قراءة الملف'); }
    };
    reader.readAsText(file); ev.target.value = '';
  };
  window.exportCSV = function (kind) {
    var F = kind === 'vol' ? VOL_FIELDS : BEN_FIELDS, ex = getExtra()[kind];
    var rows = [F.map(function (f) { return f[1]; }).concat(ex, ['تاريخ التسجيل'])];
    ld(kind === 'vol' ? 'bokralena_volunteers' : 'bokralena_beneficiaries', []).forEach(function (r) {
      rows.push(F.map(function (f) { return r[f[0]]; }).concat(ex.map(function (l) { return (r.x || {})[l] || ''; }), [r.date]));
    });
    download((kind === 'vol' ? 'volunteers-' : 'beneficiaries-') + today() + '.csv', '\uFEFF' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\n'), 'text/csv;charset=utf-8');
  };

  /* ================= wiring ================= */
  var origSwitch = window.switchTab;
  window.switchTab = function (t) {
    origSwitch(t);
    var pg = $('page-aid'); if (pg) { pg.style.display = t === 'aid' ? '' : 'none'; $('tab-aid').className = t === 'aid' ? 'active' : ''; }
    if (t === 'aid') { refreshBenList(); window.renderAid(); }
  };

  function init() {
    buildAidPage(); buildImportModal();
    wrapSave('vol', 'saveVol', 'bokralena_volunteers', 'editVolId');
    wrapEdit('vol', 'editVol', 'bokralena_volunteers');
    wrapRender('vol', 'renderVols', 'vol-body', 'bokralena_volunteers');
    var oc = window.cancelEdit; window.cancelEdit = function (k) { oc(k); xClear(k); };
    ['vol', 'ben'].forEach(function (k) {
      var row = $(k === 'vol' ? 'vol-search' : 'ben-search').parentNode, pb = row.querySelector('button');
      pb.textContent = '🖨 طباعة'; pb.onclick = function () { window.printList(k); };
      var ib = document.createElement('button'); ib.className = 'btn btn-ghost btn-sm no-print'; ib.textContent = '📥 رفع شيت';
      ib.onclick = function () { window.impOpen(k); }; row.appendChild(ib);
    });
    var bk = $('page-backup'), card = document.createElement('div'); card.className = 'card';
    card.innerHTML = '<h2>حقول إضافية</h2><p class="lock-hint" style="margin:0 0 8px">لو عايز تزود خانة جديدة في المتطوعين أو المستفيدين (مثلا: الحالة الاجتماعية، الوظيفة...). بتظهر في الفورم والجدول والطباعة والإكسيل.</p>' +
      '<div class="grid"><div><label>تضيف في</label><select id="extra-kind"><option value="vol">المتطوعين</option></select></div>' +
      '<div><label>اسم الحقل</label><input id="extra-label" type="text" placeholder="مثال: الحالة الاجتماعية"></div></div>' +
      '<button class="btn btn-primary" onclick="addExtra()">إضافة الحقل</button><div id="extra-list" style="margin-top:12px"></div>';
    bk.appendChild(card);
    renderExtraInputs(); renderExtraManager(); refreshBenList(); window.renderAid();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
