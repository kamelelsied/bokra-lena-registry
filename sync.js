/* Bokra Lena registry - Google Sheet sync (v5). One-way: device -> owner's Google Sheet via Apps Script. Offline queue. */
(function () {
  'use strict';
  var K_CFG = 'bokralena_sync_cfg', K_Q = 'bokralena_syncq', K_ST = 'bokralena_sync_state', K_META = 'bokralena_sync_meta';
  var KEYS = { bokralena_volunteers: 'vol', bokralena_beneficiaries: 'ben', bokralena_aid: 'aid' };
  var INCOME = { takaful: 'معاش تكافل وكرامة', husband: 'معاش الزوج', child: 'معاش الولد', hincome: 'قبض الزوج' };
  function $(id) { return document.getElementById(id); }
  function ld(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  var rawSet = Storage.prototype.setItem;
  function sv(k, v) { rawSet.call(localStorage, k, JSON.stringify(v)); }
  function cfg() { return ld(K_CFG, {}); }
  function configured() { var c = cfg(); return !!(c.url && c.secret); }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h); }
  function nowISO() { return new Date().toISOString(); }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;'}[c]; }); }
  function fmtTime(iso) { if (!iso) return ''; var d = new Date(iso); return d.toLocaleString('ar-EG'); }

  /* ---------- Apps Script source shown to the owner ---------- */
  var SCRIPT = [
    "// جمعية بكرة لينا لتنمية المجتمع - استقبال البيانات من البرنامج",
    "var SECRET = 'غيّرني';  // اكتب هنا كلمة سر طويلة من اختيارك (نفس الكلمة هتكتبها في البرنامج)",
    "var NAMES = { ben: 'المستفيدين', vol: 'المتطوعين', aid: 'المساعدات' };",
    "function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }",
    "function doGet() { return out({ ok: true, info: 'running' }); }",
    "function doPost(e) {",
    "  var lock = LockService.getScriptLock();",
    "  lock.waitLock(25000);",
    "  try {",
    "    var d = JSON.parse(e.postData.contents);",
    "    if (SECRET === 'غيّرني' || d.secret !== SECRET) return out({ ok: false, error: 'auth' });",
    "    var ss = SpreadsheetApp.getActiveSpreadsheet();",
    "    if (d.ping) return out({ ok: true, ping: true });",
    "    if (d.action === 'nextcode') { var r = nextCode(ss, d.count); return out({ ok: true, from: r.from, to: r.to }); }",

    "    if (d.action === 'otpsend') return out(otpSend(d.email));",
    "    if (d.action === 'otpcheck') return out(otpCheck(d.email, d.code));",
    "    var items = d.items || [];",
    "    items.forEach(function (it) { upsert(ss, it, d); });",
    "    log(ss, items, d);",
    "    return out({ ok: true, n: items.length });",
    "  } catch (err) {",
    "    return out({ ok: false, error: String(err) });",
    "  } finally {",
    "    lock.releaseLock();",
    "  }",
    "}",
    "function nextCode(ss, count) {",
    "  count = Math.max(1, Math.min(200, parseInt(count, 10) || 1));",
    "  var mx = 0;",
    "  var sh = ss.getSheetByName(NAMES.ben);",
    "  if (sh && sh.getLastRow() > 1) {",
    "    var hs = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];",
    "    var ci = hs.indexOf('الكود');",
    "    if (ci >= 0) {",
    "      var vals = sh.getRange(2, ci + 1, sh.getLastRow() - 1, 1).getValues();",
    "      for (var i = 0; i < vals.length; i++) { var n = parseInt(String(vals[i][0]).replace(/[^0-9]/g, ''), 10); if (!isNaN(n) && n > mx) mx = n; }",
    "    }",
    "  }",
    "  var cs = ss.getSheetByName('العداد');",
    "  if (!cs) { cs = ss.insertSheet('العداد'); cs.getRange(1, 1).setValue('آخر كود'); cs.getRange(2, 1).setValue(0); cs.setRightToLeft(true); }",
    "  var cur = parseInt(String(cs.getRange(2, 1).getValue()), 10); if (isNaN(cur)) cur = 0;",
    "  var from = Math.max(mx, cur) + 1;",
    "  cs.getRange(2, 1).setValue(from + count - 1);",
    "  return { from: from, to: from + count - 1 };",
    "}",
    "function sheetFor(ss, name) {",
    "  var sh = ss.getSheetByName(name);",
    "  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1).setValue('id'); sh.setRightToLeft(true); sh.setFrozenRows(1); }",
    "  return sh;",
    "}",
    "function upsert(ss, it, d) {",
    "  var sh = sheetFor(ss, NAMES[it.k] || it.k);",
    "  var lastCol = Math.max(sh.getLastColumn(), 1);",
    "  var headers = sh.getRange(1, 1, 1, lastCol).getValues()[0];",
    "  var row = it.row || {};",
    "  row.id = it.id;",
    "  row['الجهاز'] = d.device || '';",
    "  row['المستخدم'] = d.user || '';",
    "  row['وقت التعديل'] = it.ts || '';",
    "  if (it.op === 'delete') { row['محذوف'] = 'نعم - ' + (it.ts || ''); }",
    "  Object.keys(row).forEach(function (k) {",
    "    if (headers.indexOf(k) === -1) { headers.push(k); sh.getRange(1, headers.length).setValue(k).setFontWeight('bold'); }",
    "  });",
    "  var n = sh.getLastRow();",
    "  var ids = n > 1 ? sh.getRange(2, 1, n - 1, 1).getValues() : [];",
    "  var at = -1;",
    "  for (var i = 0; i < ids.length; i++) { if (String(ids[i][0]) === String(it.id)) { at = i + 2; break; } }",
    "  var vals;",
    "  if (at === -1) { at = n + 1; vals = headers.map(function (h) { return row[h] == null ? '' : String(row[h]); }); }",
    "  else {",
    "    var old = sh.getRange(at, 1, 1, headers.length).getValues()[0];",
    "    vals = headers.map(function (h, j) { return row[h] == null ? (old[j] == null ? '' : old[j]) : String(row[h]); });",
    "  }",
    "  var rg = sh.getRange(at, 1, 1, headers.length);",
    "  rg.setNumberFormat('@');",
    "  rg.setValues([vals]);",
    "}",
    "function otpHexNum() { return parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 8), 16); }",
    "function otpSend(email) {",
    "  email = String(email || '').trim().toLowerCase();",
    "  if (!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(email)) return { ok: false, error: 'email' };",
    "  var p = PropertiesService.getScriptProperties(), k = 'otp_' + email, now = Date.now();",
    "  var o = JSON.parse(p.getProperty(k) || '{}');",
    "  o.sends = (o.sends || []).filter(function (t) { return now - t < 3600000; });",
    "  if (o.sends.length >= 3) return { ok: false, error: 'rate' };",
    "  if (o.sends.length && now - o.sends[o.sends.length - 1] < 60000) return { ok: false, error: 'wait' };",
    "  var code = String(100000 + (otpHexNum() % 900000));",
    "  o.sends.push(now); o.code = code; o.exp = now + 600000; o.tries = 0;",
    "  p.setProperty(k, JSON.stringify(o));",
    "  MailApp.sendEmail({ to: email, subject: 'كود التأكيد - جمعية بكرة لينا', body: 'كود التأكيد بتاعك: ' + code + '\\nالكود صالح 10 دقايق. لو انت مطلبتوش تجاهل الرسالة دي.' });",
    "  return { ok: true, sent: true };",
    "}",
    "function otpCheck(email, code) {",
    "  email = String(email || '').trim().toLowerCase();",
    "  var p = PropertiesService.getScriptProperties(), k = 'otp_' + email, now = Date.now();",
    "  var o = JSON.parse(p.getProperty(k) || '{}');",
    "  if (!o.code) return { ok: false, error: 'none' };",
    "  if (now > o.exp) { o.code = ''; p.setProperty(k, JSON.stringify(o)); return { ok: false, error: 'expired' }; }",
    "  if ((o.tries || 0) >= 5) return { ok: false, error: 'tries' };",
    "  if (String(code || '').trim() !== o.code) { o.tries = (o.tries || 0) + 1; p.setProperty(k, JSON.stringify(o)); return { ok: false, error: 'bad' }; }",
    "  o.code = ''; p.setProperty(k, JSON.stringify(o));",
    "  return { ok: true, verified: true };",
    "}",
    "function authorizeMail() { Logger.log(MailApp.getRemainingDailyQuota()); }",
    "function log(ss, items, d) {",
    "  var sh = ss.getSheetByName('السجل');",
    "  if (!sh) { sh = ss.insertSheet('السجل'); sh.appendRow(['الوقت', 'الجهاز', 'المستخدم', 'النوع', 'العملية', 'id']); sh.setRightToLeft(true); }",
    "  var rows = items.map(function (it) { return [it.ts || '', d.device || '', d.user || '', it.k, it.op, it.id]; });",
    "  if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, 6).setValues(rows);",
    "}"
  ].join('\n');

  /* ---------- flatten records for the sheet ---------- */
  function flat(kind, r) {
    var o = {}, x = r.x || {};
    if (kind === 'vol') {
      o = { 'الاسم': r.name, 'التليفون': r.phone, 'المنطقة': r.area, 'النشاط': r.role, 'ملاحظات': r.notes, 'تاريخ التسجيل': r.date };
    } else if (kind === 'ben') {
      var inc = Object.keys(INCOME).filter(function (k) { return r.income && r.income[k]; }).map(function (k) { return INCOME[k]; }).join(' + ');
      var np = 0; Object.keys(r.photos || {}).forEach(function (g) { np += (r.photos[g] || []).length; });
      o = { 'الكود': r.code, 'الاسم': r.name, 'الرقم القومي': r.nid, 'العنوان': r.addr, 'الموبايل': r.phone, 'اسم الزوج': r.husband, 'الرقم القومي للزوج': r.husbandNid,
        'الحالة الاجتماعية': r.marital, 'عدد الأولاد': (r.children || []).length,
        'الأولاد': (r.children || []).map(function (k) { return k.name + ' (' + (k.age || '؟') + ' سنة) ' + (k.nid || ''); }).join(' | '),
        'إثبات الدخل': inc, 'مبلغ معاش تكافل وكرامة': (r.incomeAmt || {}).takaful, 'مبلغ معاش الزوج': (r.incomeAmt || {}).husband, 'مبلغ معاش الولد': (r.incomeAmt || {}).child, 'قبض الزوج': r.husbandIncome, 'رأي الباحث': r.opinion, 'تاريخ البحث': r.researchDate, 'الباحث': r.researcher, 'نوع الدعم': r.type, 'عدد الأفراد': r.family, 'ملاحظات': r.notes,
        'تاريخ التسجيل': r.date, 'عدد الصور (على الجهاز)': np };
    } else {
      var code = '';
      ld('bokralena_beneficiaries', []).forEach(function (b) { if (b.id === r.benId) code = b.code || ''; });
      var days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], t = new Date(r.date + 'T12:00:00');
      o = { 'المستفيد': r.benName, 'كود المستفيد': code, 'الرقم القومي': r.nid, 'اليوم': isNaN(t) ? '' : days[t.getDay()], 'التاريخ': r.date, 'النوع': r.type, 'الكمية': r.qty, 'ملاحظات': r.notes, 'سجّله': r.by };
    }
    Object.keys(x).forEach(function (k) { o[k] = x[k]; });
    Object.keys(o).forEach(function (k) { if (o[k] == null) o[k] = ''; });
    return o;
  }

  /* ---------- change detection -> queue ---------- */
  var scanTimer = null;
  function scheduleScan() { clearTimeout(scanTimer); scanTimer = setTimeout(scan, 700); }
  Storage.prototype.setItem = function (k, v) {
    rawSet.apply(this, arguments);
    if (this === localStorage && KEYS[k]) scheduleScan();
  };
  function enqueue(items) {
    var q = ld(K_Q, []), idx = {};
    q.forEach(function (it, i) { idx[it.k + ':' + it.id] = i; });
    items.forEach(function (it) { var key = it.k + ':' + it.id; if (idx[key] != null) q[idx[key]] = it; else { idx[key] = q.length; q.push(it); } });
    sv(K_Q, q);
  }
  function scan() {
    if (!configured()) return;
    var st = ld(K_ST, {}), items = [], seen = {};
    Object.keys(KEYS).forEach(function (lk) {
      var kind = KEYS[lk];
      ld(lk, []).forEach(function (r) {
        var key = kind + ':' + r.id, h = hash(JSON.stringify(r)); seen[key] = 1;
        if (st[key] !== h) { st[key] = h; items.push({ k: kind, id: r.id, op: 'upsert', ts: nowISO(), row: flat(kind, r) }); }
      });
    });
    Object.keys(st).forEach(function (key) {
      if (!seen[key]) { var p = key.split(':'); items.push({ k: p[0], id: p[1], op: 'delete', ts: nowISO(), row: {} }); delete st[key]; }
    });
    if (items.length) { enqueue(items); sv(K_ST, st); }
    refreshUI(); flush();
  }
  function uploadAll() { rawSet.call(localStorage, K_ST, '{}'); scan(); }

  /* ---------- sending ---------- */
  var busy = false;
  function meta(m) { var cur = ld(K_META, {}); Object.keys(m).forEach(function (k) { cur[k] = m[k]; }); sv(K_META, cur); }
  function post(body) {
    var c = cfg();
    return fetch(c.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ secret: c.secret, device: c.device || '', user: sessionStorage.getItem('bl_current') || '' }, body)), redirect: 'follow' })
      .then(function (r) { return r.json(); });
  }
  function flush() {
    if (busy || !configured() || !navigator.onLine) return Promise.resolve();
    var q = ld(K_Q, []); if (!q.length) { refreshUI(); return Promise.resolve(); }
    busy = true;
    var batch = q.slice(0, 20);
    return post({ items: batch }).then(function (res) {
      busy = false;
      if (res && res.ok) {
        var cur = ld(K_Q, []), sent = {}; batch.forEach(function (it) { sent[it.k + ':' + it.id + ':' + it.ts] = 1; });
        sv(K_Q, cur.filter(function (it) { return !sent[it.k + ':' + it.id + ':' + it.ts]; }));
        meta({ lastOk: nowISO(), lastErr: '' }); refreshUI();
        if (ld(K_Q, []).length) return flush();
      } else {
        meta({ lastErr: res && res.error === 'auth' ? 'كلمة السر غلط أو السكربت لسه متظبطش' : 'السيرفر رد بخطأ' }); refreshUI();
      }
    }).catch(function () { busy = false; meta({ lastErr: 'مفيش اتصال، هيحاول تاني' }); refreshUI(); });
  }

  /* ---------- UI ---------- */
  function refreshUI() {
    var b = $('sync-badge'), q = ld(K_Q, []), m = ld(K_META, {});
    if (b) {
      if (!configured()) b.style.display = 'none';
      else { b.style.display = ''; b.textContent = q.length ? '☁ في الانتظار: ' + q.length : '☁ متزامن'; b.style.background = q.length ? 'rgba(255,200,0,.35)' : 'rgba(255,255,255,.2)'; }
    }
    var st = $('sync-status');
    if (st) {
      var c = cfg();
      st.innerHTML = (configured() ? '✅ الربط متسجل على الجهاز ده' : 'الربط لسه متظبطش') + '<br>في الانتظار: ' + q.length + (m.lastOk ? '<br>آخر إرسال ناجح: ' + fmtTime(m.lastOk) : '') + (m.lastErr ? '<br><span style="color:#b03a3a">' + esc(m.lastErr) + '</span>' : '');
    }
  }
  window.syncSave = function () {
    var url = $('sy-url').value.trim(), secret = $('sy-secret').value, dev = $('sy-dev').value.trim();
    if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/.test(url) && !/^https:\/\/script\.googleusercontent\.com\//.test(url)) { alert('الرابط لازم يبقى رابط Web app من جوجل وبيخلص بـ /exec'); return; }
    if (secret.length < 6) { alert('كلمة السر لازم تكون 6 حروف على الأقل'); return; }
    sv(K_CFG, { url: url, secret: secret, device: dev }); $('sy-secret').value = '';
    refreshUI(); alert('اتحفظ. دوس «اختبار الاتصال».');
  };
  window.syncTest = function () {
    if (!configured()) { alert('احفظ الرابط وكلمة السر الأول'); return; }
    $('sync-test-res').textContent = 'بيجرب...';
    post({ ping: true }).then(function (r) {
      $('sync-test-res').textContent = r && r.ok ? '✅ الاتصال شغال' : (r && r.error === 'auth' ? '❌ كلمة السر مش مطابقة للي في السكربت' : '❌ ' + JSON.stringify(r));
    }).catch(function () { $('sync-test-res').textContent = '❌ معرفتش أوصل. اتأكد من النت ومن إن النشر Anyone ومن الرابط.'; });
  };
  window.syncUploadAll = function () {
    if (!configured()) { alert('احفظ الرابط وكلمة السر الأول'); return; }
    if (!confirm('هيتبعت كل البيانات الموجودة على الجهاز ده للشيت. كمل؟')) return;
    uploadAll();
  };
  window.syncDisconnect = function () {
    if (!confirm('فصل الربط من الجهاز ده؟ اللي في الانتظار هيتمسح من الطابور (البيانات نفسها هتفضل على الجهاز).')) return;
    localStorage.removeItem(K_CFG); localStorage.removeItem(K_Q); localStorage.removeItem(K_ST); localStorage.removeItem(K_META);
    $('sy-url').value = ''; $('sy-dev').value = ''; refreshUI();
  };
  window.syncCopy = function () {
    var ta = $('sy-script');
    var done = function () { $('sync-copy-res').textContent = 'اتنسخ ✅ الصقه في Apps Script'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(SCRIPT).then(done, function () { ta.style.display = ''; ta.select(); document.execCommand('copy'); done(); });
    else { ta.style.display = ''; ta.select(); document.execCommand('copy'); done(); }
  };
  window.syncNow = function () { flush(); };
  window.syncLogEvent = function (ev) {
    if (!configured()) return;
    var t = nowISO();
    enqueue([{ k: 'سجل الدخول', id: t + '-' + Math.random().toString(36).slice(2, 6), op: 'upsert', ts: t, row: { 'الحدث': ev } }]);
    flush();
  };
  window.syncCanOtp = function () { return configured() && navigator.onLine; };
  window.syncOtp = function (action, email, code, cb) {
    if (!configured() || !navigator.onLine) { cb(null); return; }
    post({ action: action, email: email, code: code }).then(function (r) { cb(r || null); }).catch(function () { cb(null); });
  };
  window.syncNextCode = function (count, cb) {
    if (typeof cb !== 'function') return;
    if (!configured() || !navigator.onLine) { cb(null); return; }
    post({ action: 'nextcode', count: count || 1 }).then(function (r) {
      cb(r && r.ok && r.from ? { from: r.from, to: r.to } : null);
    }).catch(function () { cb(null); });
  };
  function build() {
    var pg = $('page-users');
    var card = document.createElement('div'); card.className = 'card'; card.id = 'sync-card';
    card.innerHTML = '<h2>الربط مع جوجل شيت (تجميع كل البيانات عندك)</h2>' +
      '<p class="lock-hint" style="margin:0 0 10px">كل تسجيل أو تعديل على أي جهاز بيتبعت تلقائيا لشيت في حساب جوجل بتاعك لما النت يكون موجود، ولو مفيش نت بيستنى. الإرسال في اتجاه واحد (من الأجهزة للشيت). الصور مش بتتبعت.</p>' +
      '<div class="note"><b>الإعداد (مرة واحدة من اللابتوب):</b><br>1) افتح sheets.new وانت داخل بحسابك وسمّي الشيت «جمعية بكرة لينا لتنمية المجتمع».<br>2) من فوق: Extensions (الإضافات) ← Apps Script.<br>3) امسح أي كود موجود، دوس «نسخ الكود» تحت والصقه.<br>4) في أول سطر غيّر كلمة «غيّرني» لكلمة سر طويلة من اختيارك واحفظها.<br>5) دوس Deploy ← New deployment ← النوع Web app ← Execute as: Me ← Who has access: Anyone ← Deploy.<br>6) دوس Authorize ← Advanced ← Go to … (unsafe) ← Allow.<br>7) انسخ رابط Web app (بيخلص بـ /exec) والصقه هنا مع كلمة السر على كل جهاز.</div>' +
      '<button class="btn btn-ghost" onclick="syncCopy()">📋 نسخ الكود</button> <span class="lock-hint" id="sync-copy-res"></span>' +
      '<textarea id="sy-script" readonly style="display:none;height:120px;margin-top:8px;direction:ltr;font-size:11px"></textarea>' +
      '<div class="grid" style="margin-top:12px"><div class="full"><label>رابط Web app</label><input id="sy-url" type="url" dir="ltr" placeholder="https://script.google.com/macros/s/.../exec"></div>' +
      '<div><label>كلمة السر</label><input id="sy-secret" type="password" autocomplete="off" placeholder="نفس اللي كتبتها في السكربت"></div>' +
      '<div><label>اسم الجهاز</label><input id="sy-dev" type="text" placeholder="مثال: تابلت المكتب"></div></div>' +
      '<div class="tools-row" style="margin-top:10px"><button class="btn btn-ghost btn-sm" onclick="syncSave()">حفظ</button><button class="btn btn-ghost btn-sm" onclick="syncTest()">اختبار الاتصال</button>' +
      '<button class="btn btn-ghost btn-sm" onclick="syncUploadAll()">رفع كل البيانات الحالية</button><button class="btn btn-ghost btn-sm" onclick="syncNow()">إرسال دلوقتي</button><button class="btn btn-danger btn-sm" onclick="syncDisconnect()">فصل الربط</button></div>' +
      '<p class="lock-hint" id="sync-test-res"></p><p class="lock-hint" id="sync-status"></p>';
    pg.appendChild(card);
    $('sy-script').value = SCRIPT;
    var c = cfg(); $('sy-url').value = c.url || ''; $('sy-dev').value = c.device || '';
    var hd = document.querySelector('header .offline-badge');
    if (hd) { var b = document.createElement('span'); b.id = 'sync-badge'; b.className = 'offline-badge'; b.style.cssText = 'margin-right:6px;display:none;cursor:pointer'; b.onclick = window.syncNow; hd.parentNode.appendChild(b); }
    refreshUI();
  }
  function init() {
    build();
    window.addEventListener('online', flush);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) flush(); });
    setInterval(flush, 60000);
    setTimeout(function () { scan(); }, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
