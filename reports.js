/* Bokra Lena registry - aid reports: date range + item (البيان), print and Excel export. */
(function () {
  'use strict';
  var LS_AID = 'bokralena_aid';
  var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  function $(id) { return document.getElementById(id); }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ld(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dayName(d) { if (!d) return ''; var t = new Date(d + 'T12:00:00'); return isNaN(t) ? '' : DAYS[t.getDay()]; }
  function aidAll() { return ld(LS_AID, []); }
  function num(v) { var s = String(v == null ? '' : v).replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }).replace(/[,،\s]/g, '').replace(/جنيه|ج\.م|جنية/g, ''); if (!/^\d+(\.\d+)?$/.test(s)) return null; return parseFloat(s); }

  function canSee() {
    try {
      var u = findUser(currentUser()); if (!u) return false; if (u.role === 'admin') return true; if (u.role === 'pending') return false;
      var p = u.perms; if (!p) return true;
      return p.aid !== 'none';
    } catch (e) { return false; }
  }

  function typesList() {
    var seen = {}, out = [];
    aidAll().forEach(function (a) { var t = String(a.type || '').trim(); if (t && !seen[t]) { seen[t] = 1; out.push(t); } });
    return out.sort();
  }

  function normAr(s) {
    return String(s == null ? '' : s).replace(/[\u064B-\u0652\u0670]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function rows() {
    var f = $('rep-from') ? $('rep-from').value : '', t = $('rep-to') ? $('rep-to').value : '', ty = $('rep-type') ? normAr($('rep-type').value) : '';
    return aidAll().filter(function (a) {
      if (ty) { var hay = normAr(String(a.type || '') + ' ' + String(a.qty || '') + ' ' + String(a.notes || '')); if (hay.indexOf(ty) === -1) return false; }
      if (f && String(a.date || '') < f) return false;
      if (t && String(a.date || '') > t) return false;
      return true;
    }).sort(function (a, b) { return String(a.date) < String(b.date) ? -1 : String(a.date) > String(b.date) ? 1 : (a.ts || 0) - (b.ts || 0); });
  }

  function periodText() {
    var f = $('rep-from') ? $('rep-from').value : '', t = $('rep-to') ? $('rep-to').value : '';
    if (!f && !t) return 'كل الفترات';
    return 'من ' + (f || 'البداية') + ' إلى ' + (t || 'النهاية');
  }
  function itemText() { var ty = $('rep-type') ? String($('rep-type').value).trim() : ''; return ty ? ty : 'كل البيانات'; }

  function build() {
    if ($('page-rep') || !document.querySelector('.tabs')) return;
    var tab = document.createElement('button'); tab.id = 'tab-rep'; tab.textContent = 'التقارير'; tab.style.display = 'none';
    tab.onclick = function () { switchTab('rep'); };
    document.querySelector('.tabs').insertBefore(tab, $('tab-backup'));
    var pg = document.createElement('div'); pg.id = 'page-rep'; pg.style.display = 'none';
    pg.innerHTML =
      '<div class="card"><h2>تقرير المساعدات</h2><div class="grid">' +
      '<div><label>من تاريخ</label><input id="rep-from" type="date" onchange="repRender()"></div>' +
      '<div><label>إلى تاريخ</label><input id="rep-to" type="date" onchange="repRender()"></div>' +
      '<div class="full"><label>البيان (نوع المساعدة) - اكتبه بنفسك أو اختار من اللي اتسجل قبل كده</label><input id="rep-type" list="rep-type-dl" type="text" placeholder="مثال: مساعدات غذائية" oninput="repRender()" autocomplete="off"><datalist id="rep-type-dl"></datalist></div></div>' +
      '<div class="form-actions no-print" style="flex-wrap:wrap">' +
      '<button class="btn btn-ghost btn-sm" onclick="repQuick(\'month\')">الشهر الحالي</button>' +
      '<button class="btn btn-ghost btn-sm" onclick="repQuick(\'last\')">الشهر اللي فات</button>' +
      '<button class="btn btn-ghost btn-sm" onclick="repQuick(\'year\')">السنة دي</button>' +
      '<button class="btn btn-ghost btn-sm" onclick="repQuick(\'all\')">كل الفترات</button></div></div>' +
      '<div class="stats"><div class="stat"><div class="num" id="rep-n">0</div><div class="lbl">عملية صرف</div></div>' +
      '<div class="stat"><div class="num" id="rep-people">0</div><div class="lbl">مستفيد</div></div>' +
      '<div class="stat"><div class="num" id="rep-sum">0</div><div class="lbl">إجمالي القيم الرقمية</div></div></div>' +
      '<div class="card"><h2>النتيجة</h2><div class="table-scroll"><table><thead><tr><th>م</th><th>التاريخ</th><th>اليوم</th><th>المستفيد</th><th>الرقم القومي</th><th>البيان</th><th>الكمية / القيمة</th><th>ملاحظات</th></tr></thead><tbody id="rep-body"></tbody></table>' +
      '<div class="empty" id="rep-empty">مفيش مساعدات في الفترة دي.</div></div>' +
      '<div class="form-actions no-print" style="flex-wrap:wrap;margin-top:12px">' +
      '<button class="btn btn-primary" onclick="repPrint()">🖨 طباعة التقرير</button>' +
      '<button class="btn btn-ghost" onclick="repExcel()">📊 تصدير إكسيل (xlsx)</button>' +
      '<button class="btn btn-ghost" onclick="repCSV()">📄 تصدير CSV</button></div></div>' +
      '<div class="card"><h2>تجميع حسب المستفيد</h2><p class="lock-hint" style="margin:0 0 10px">كل مستفيد: صرف إيه، كام مرة، والإجمالي.</p><div class="table-scroll"><table><thead><tr><th>م</th><th>المستفيد</th><th>الرقم القومي</th><th>صرف إيه</th><th>عدد المرات</th><th>الإجمالي</th><th>آخر صرف</th></tr></thead><tbody id="rep-bbody"></tbody></table><div class="empty" id="rep-bempty">مفيش بيانات.</div></div></div>' +
      '<div class="card"><h2>ملخص حسب البيان</h2><div id="rep-sumtbl"></div></div>';
    document.querySelector('.wrap').insertBefore(pg, $('page-backup'));
    fillTypes();
    var d = new Date(); $('rep-from').value = ymd(new Date(d.getFullYear(), d.getMonth(), 1));
    $('rep-to').value = ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    repRender();
  }

  function fillTypes() {
    var dl = $('rep-type-dl'); if (!dl) return;
    dl.innerHTML = typesList().map(function (t) { return '<option value="' + E(t) + '"></option>'; }).join('');
  }

  function grouped(arr) {
    var map = {}, order = [];
    arr.forEach(function (a) {
      var k = a.benId || a.benName;
      if (!map[k]) { map[k] = { name: a.benName, nid: a.nid, n: 0, total: 0, anyNum: false, last: '', items: {}, iorder: [] }; order.push(k); }
      var g = map[k]; g.n++;
      if (String(a.date) > g.last) g.last = String(a.date);
      var t = String(a.type || '').trim() || '—';
      if (!g.items[t]) { g.items[t] = { c: 0, q: [] }; g.iorder.push(t); }
      g.items[t].c++;
      var q = String(a.qty || '').trim(); if (q && g.items[t].q.indexOf(q) === -1) g.items[t].q.push(q);
      var v = num(a.qty); if (v != null) { g.total += v; g.anyNum = true; }
    });
    return order.map(function (k) { return map[k]; });
  }
  function itemsText(g) {
    return g.iorder.map(function (t) { var it = g.items[t]; return t + (it.q.length ? ' (' + it.q.join(' / ') + ')' : '') + (it.c > 1 ? ' ×' + it.c : ''); }).join('، ');
  }

  window.repRender = function () {
    var arr = rows(), body = $('rep-body'); if (!body) return;
    var h = '', ppl = {}, sum = 0, anyNum = false;
    arr.forEach(function (a, i) {
      ppl[a.benId || a.benName] = 1;
      var n = num(a.qty); if (n != null) { sum += n; anyNum = true; }
      h += '<tr><td>' + (i + 1) + '</td><td>' + E(a.date) + '</td><td>' + dayName(a.date) + '</td><td>' + E(a.benName) + '</td><td>' + E(a.nid) + '</td><td>' + E(a.type) + '</td><td>' + E(a.qty) + '</td><td>' + E(a.notes) + '</td></tr>';
    });
    body.innerHTML = h;
    $('rep-empty').style.display = arr.length ? 'none' : '';
    $('rep-n').textContent = arr.length;
    $('rep-people').textContent = Object.keys(ppl).length;
    $('rep-sum').textContent = anyNum ? String(Math.round(sum * 100) / 100) : '—';
    var g = {}, order = [];
    arr.forEach(function (a) { var t = a.type || '—'; if (!g[t]) { g[t] = { n: 0, p: {}, q: '' }; order.push(t); } g[t].n++; g[t].p[a.benId || a.benName] = 1; });
    var sh = '<table><thead><tr><th>البيان</th><th>عدد العمليات</th><th>عدد المستفيدين</th></tr></thead><tbody>';
    order.forEach(function (t) { sh += '<tr><td>' + E(t) + '</td><td>' + g[t].n + '</td><td>' + Object.keys(g[t].p).length + '</td></tr>'; });
    sh += '</tbody></table>';
    $('rep-sumtbl').innerHTML = order.length ? sh : '<div class="empty">مفيش بيانات.</div>';
    var gs = grouped(arr), gh = '';
    gs.forEach(function (g, i) {
      gh += '<tr><td>' + (i + 1) + '</td><td>' + E(g.name) + '</td><td>' + E(g.nid) + '</td><td>' + E(itemsText(g)) + '</td><td>' + g.n + '</td><td>' + (g.anyNum ? (Math.round(g.total * 100) / 100) : '—') + '</td><td>' + E(g.last) + '</td></tr>';
    });
    $('rep-bbody').innerHTML = gh;
    $('rep-bempty').style.display = gs.length ? 'none' : '';
  };

  window.repQuick = function (kind) {
    var d = new Date(), f = '', t = '';
    if (kind === 'month') { f = ymd(new Date(d.getFullYear(), d.getMonth(), 1)); t = ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0)); }
    else if (kind === 'last') { f = ymd(new Date(d.getFullYear(), d.getMonth() - 1, 1)); t = ymd(new Date(d.getFullYear(), d.getMonth(), 0)); }
    else if (kind === 'year') { f = ymd(new Date(d.getFullYear(), 0, 1)); t = ymd(new Date(d.getFullYear(), 11, 31)); }
    $('rep-from').value = f; $('rep-to').value = t; window.repRender();
  };

  window.repPrint = function () {
    var arr = rows();
    var sub = '<b>الفترة:</b> ' + E(periodText()) + ' — <b>البيان:</b> ' + E(itemText());
    var n = 0, ppl = {}, sum = 0, anyNum = false;
    arr.forEach(function (a) { var v = num(a.qty); if (v != null) { sum += v; anyNum = true; } ppl[a.benId || a.benName] = 1; n++; });
    sub += '<br><b>عدد العمليات:</b> ' + n + ' — <b>عدد المستفيدين:</b> ' + Object.keys(ppl).length + (anyNum ? ' — <b>إجمالي القيم الرقمية:</b> ' + (Math.round(sum * 100) / 100) : '');
    var headers = ['التاريخ', 'اليوم', 'المستفيد', 'الرقم القومي', 'البيان', 'الكمية / القيمة', 'ملاحظات'];
    var body = arr.map(function (a) { return [a.date, dayName(a.date), a.benName, a.nid, a.type, a.qty, a.notes]; });
    if (window.__pr && window.__pr.head && window.__pr.show) {
      var gs = grouped(arr);
      var gHead = ['المستفيد', 'الرقم القومي', 'صرف إيه', 'عدد المرات', 'الإجمالي', 'آخر صرف'];
      var gRows = gs.map(function (g) { return [g.name, g.nid, itemsText(g), g.n, g.anyNum ? (Math.round(g.total * 100) / 100) : '—', g.last]; });
      window.__pr.show(window.__pr.head('تقرير المساعدات', sub, arr.length) +
        '<table><thead><tr><th>م</th>' + headers.map(function (x) { return '<th>' + E(x) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        body.map(function (r, i) { return '<tr><td>' + (i + 1) + '</td>' + r.map(function (c) { return '<td>' + E(c) + '</td>'; }).join('') + '</tr>'; }).join('') +
        '</tbody></table>' +
        '<h2 style="margin:18px 0 8px;font-size:16px">تجميع حسب المستفيد</h2>' +
        '<table><thead><tr><th>م</th>' + gHead.map(function (x) { return '<th>' + E(x) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        gRows.map(function (r, i) { return '<tr><td>' + (i + 1) + '</td>' + r.map(function (c) { return '<td>' + E(c) + '</td>'; }).join('') + '</tr>'; }).join('') +
        '</tbody></table>' +
        '<div class="pr-sign"><span>أمين الصندوق / المسؤول: ........................</span><span>اعتماد رئيس مجلس الإدارة: ........................</span></div>');
    } else { window.print(); }
  };

  /* ---------- export ---------- */
  function csvCell(v) { var s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function download(name, data, mime) {
    var b = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/octet-stream' });
    var u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 1500);
  }
  function fileTag() { return ymd(new Date()); }

  window.repCSV = function () {
    var arr = rows(), out = [['م', 'التاريخ', 'اليوم', 'المستفيد', 'الرقم القومي', 'البيان', 'الكمية / القيمة', 'ملاحظات', 'سجّله']];
    arr.forEach(function (a, i) { out.push([i + 1, a.date, dayName(a.date), a.benName, a.nid, a.type, a.qty, a.notes, a.by]); });
    download('تقرير-المساعدات-' + fileTag() + '.csv', '\uFEFF' + out.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n'), 'text/csv;charset=utf-8');
  };

  window.repExcel = function () {
    var arr = rows(), head = ['م', 'التاريخ', 'اليوم', 'المستفيد', 'الرقم القومي', 'البيان', 'الكمية / القيمة', 'ملاحظات', 'سجّله'];
    var aoa = [];
    aoa.push(['جمعية بُكرة لينا لتنمية المجتمع']);
    aoa.push(['تقرير المساعدات']);
    aoa.push(['رقم الإشهار', '4347/2023']);
    aoa.push(['الفترة', periodText()]);
    aoa.push(['البيان', itemText()]);
    aoa.push(['تاريخ الطباعة', fileTag()]);
    aoa.push([]);
    aoa.push(head);
    var ppl = {}, sum = 0, anyNum = false;
    arr.forEach(function (a, i) {
      ppl[a.benId || a.benName] = 1;
      var v = num(a.qty); if (v != null) { sum += v; anyNum = true; }
      aoa.push([i + 1, a.date, dayName(a.date), a.benName, a.nid, a.type, a.qty, a.notes, a.by]);
    });
    aoa.push([]);
    aoa.push(['عدد العمليات', arr.length]);
    aoa.push(['عدد المستفيدين', Object.keys(ppl).length]);
    if (anyNum) aoa.push(['إجمالي القيم الرقمية', Math.round(sum * 100) / 100]);
    var gs = grouped(arr);
    var g = [['جمعية بُكرة لينا لتنمية المجتمع'], ['تجميع حسب المستفيد'], ['الفترة', periodText()], ['البيان', itemText()], [], ['م', 'المستفيد', 'الرقم القومي', 'صرف إيه', 'عدد المرات', 'الإجمالي', 'آخر صرف']];
    gs.forEach(function (x, i) { g.push([i + 1, x.name, x.nid, itemsText(x), x.n, x.anyNum ? (Math.round(x.total * 100) / 100) : '', x.last]); });
    download('تقرير-المساعدات-' + fileTag() + '.xlsx', buildXLSXMulti([{ name: 'كشف الصرف', aoa: aoa }, { name: 'تجميع المستفيدين', aoa: g }]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  };

  /* ---------- minimal xlsx writer (stored zip, inline strings) ---------- */
  var CRCT = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = CRCT[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function utf8(s) { return new TextEncoder().encode(s); }
  function colName(n) { var s = ''; n++; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
  function xesc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ''); }
  function sheetXml(aoa) {
    var rows = '';
    aoa.forEach(function (row, ri) {
      var cells = '';
      (row || []).forEach(function (v, ci) {
        if (v == null || v === '') return;
        var ref = colName(ci) + (ri + 1);
        if (typeof v === 'number' && isFinite(v)) cells += '<c r="' + ref + '"><v>' + v + '</v></c>';
        else cells += '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xesc(v) + '</t></is></c>';
      });
      rows += '<row r="' + (ri + 1) + '">' + cells + '</row>';
    });
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="15"/>' +
      '<cols><col min="1" max="1" width="6" customWidth="1"/><col min="2" max="3" width="13" customWidth="1"/><col min="4" max="5" width="26" customWidth="1"/><col min="6" max="6" width="20" customWidth="1"/><col min="7" max="7" width="18" customWidth="1"/><col min="8" max="9" width="24" customWidth="1"/></cols>' +
      '<sheetData>' + rows + '</sheetData></worksheet>';
  }
  function zipStore(files) {
    var parts = [], central = [], off = 0;
    files.forEach(function (f) {
      var name = utf8(f.name), data = typeof f.data === 'string' ? utf8(f.data) : f.data, crc = crc32(data);
      var lh = new Uint8Array(30 + name.length);
      var dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true); dv.setUint16(8, 0, true);
      dv.setUint16(10, 0, true); dv.setUint16(12, 0, true); dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
      dv.setUint16(26, name.length, true); dv.setUint16(28, 0, true);
      lh.set(name, 30);
      parts.push(lh, data);
      var ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true); cv.setUint16(12, 0, true); cv.setUint16(14, 0, true); cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, name.length, true);
      cv.setUint32(42, off, true);
      ch.set(name, 46);
      central.push(ch);
      off += lh.length + data.length;
    });
    var cdSize = central.reduce(function (a, b) { return a + b.length; }, 0);
    var eocd = new Uint8Array(22), ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, off, true);
    var all = parts.concat(central, [eocd]);
    var total = all.reduce(function (a, b) { return a + b.length; }, 0), out = new Uint8Array(total), p = 0;
    all.forEach(function (b) { out.set(b, p); p += b.length; });
    return out;
  }
  function buildXLSX(sheetName, aoa) { return buildXLSXMulti([{ name: sheetName, aoa: aoa }]); }
  function buildXLSXMulti(sheets) {
    var n = sheets.length;
    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      sheets.map(function (sh, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>';
    var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    var wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets>' + sheets.map(function (sh, i) { return '<sheet name="' + xesc(sh.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>';
    var wbr = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map(function (sh, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
      '<Relationship Id="rId' + (n + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>' +
      '<fills count="1"><fill><patternFill patternType="none"/></fill></fills>' +
      '<borders count="1"><border/></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    var files = [
      { name: '[Content_Types].xml', data: ct },
      { name: '_rels/.rels', data: rels },
      { name: 'xl/workbook.xml', data: wb },
      { name: 'xl/_rels/workbook.xml.rels', data: wbr },
      { name: 'xl/styles.xml', data: styles }
    ];
    sheets.forEach(function (sh, i) { files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: sheetXml(sh.aoa) }); });
    return new Blob([zipStore(files)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  window.__repXLSX = buildXLSXMulti;

  function sync() {
    var t = $('tab-rep'); if (!t) return;
    var ok = !!sessionStorage.getItem('bl_unlocked') && canSee();
    t.style.display = ok ? '' : 'none';
    if (!ok && $('page-rep').style.display !== 'none') switchTab('ben');
  }
  var origSwitch = window.switchTab;
  window.switchTab = function (t) {
    if (t === 'rep' && !canSee()) { alert('مفيش عندك صلاحية للحاجة دي'); return; }
    origSwitch(t);
    var on = t === 'rep';
    if ($('page-rep')) { $('page-rep').style.display = on ? '' : 'none'; $('tab-rep').className = on ? 'active' : ''; }
    if (on) { fillTypes(); window.repRender(); }
  };
  var origUnlock = window.unlock;
  window.unlock = function () { origUnlock(); setTimeout(sync, 700); setTimeout(sync, 1500); };
  function init() { build(); sync(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
