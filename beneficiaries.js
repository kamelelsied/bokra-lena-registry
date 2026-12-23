/* Bokra Lena registry - beneficiary file module (v4) */
(function () {
  'use strict';
  var LS = 'bokralena_beneficiaries';
  var MARITAL = ['متزوجة', 'أرملة', 'مطلقة', 'حالة هجر', 'حالة مرضية', 'أسره مسجون'];
  var INCOME = [['takaful', 'معاش تكافل وكرامة'], ['husband', 'معاش الزوج'], ['child', 'معاش الولد'], ['hincome', 'قبض الزوج']];
  function amtId(key) { return key === 'hincome' ? 'b-hincome' : 'inc-amt-' + key; }
  function amtOf(b, key) {
    if (key === 'hincome') return b && b.husbandIncome ? String(b.husbandIncome) : '';
    var a = (b && b.incomeAmt) || {};
    return a[key] == null ? '' : String(a[key]);
  }
  var SHORT = { takaful: 'تكافل وكرامة', husband: 'معاش الزوج', child: 'معاش الولد', hincome: 'قبض الزوج' };
  function incSummary(b) {
    var parts = [];
    INCOME.forEach(function (i) { var v = amtOf(b, i[0]); if (v) parts.push(SHORT[i[0]] + ': ' + v); });
    return parts.join(' | ');
  }
  function incomeRow(i) {
    var key = i[0], id = amtId(key);
    return '<div style="margin-bottom:10px"><label><input type="checkbox" id="inc-' + key + '">' + i[1] + '</label>' +
      '<input id="' + id + '" type="text" inputmode="decimal" style="width:100%;box-sizing:border-box;margin-top:4px" placeholder="المبلغ بالجنيه (اختياري)" oninput="hincNum(this)"></div>';
  }
  var PH = [['personal', 'الصورة الشخصية للمستفيد'], ['ids', 'صور البطاقة الشخصية (المستفيد والزوج)'], ['births', 'شهادات الميلاد / بطاقات الأولاد'], ['pension', 'صورة إثبات المعاش']];
  var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  function $(id) { return document.getElementById(id); }
  function E(s) { return esc(s); }
  function ld(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function sv(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  function bens() { return ld(LS, []); }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim(); }
  function dayName(d) { var t = new Date(d + 'T12:00:00'); return isNaN(t) ? '' : DAYS[t.getDay()]; }

  /* ---------- photo store (IndexedDB) ---------- */
  var dbp;
  function db() {
    if (!dbp) dbp = new Promise(function (res, rej) {
      var r = indexedDB.open('bokralena_photos', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('p'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction('p', mode), st = t.objectStore('p'), out = fn(st);
        t.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }
  function pput(id, v) { return tx('readwrite', function (s) { return s.put(v, id); }); }
  function pget(id) { return tx('readonly', function (s) { return s.get(id); }); }
  function pdel(id) { return tx('readwrite', function (s) { return s.delete(id); }); }
  function pall() {
    return db().then(function (d) {
      return new Promise(function (res) {
        var o = {}, c = d.transaction('p').objectStore('p').openCursor();
        c.onsuccess = function () { var cur = c.result; if (cur) { o[cur.key] = cur.value; cur.continue(); } else res(o); };
        c.onerror = function () { res(o); };
      });
    });
  }
  function resize(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), im = new Image(), done = false;
      var to = setTimeout(function () { if (done) return; done = true; try { URL.revokeObjectURL(url); } catch (e) {} rej(new Error('timeout')); }, 20000);
      im.onload = function () {
        if (done) return; done = true; clearTimeout(to);
        var m = 1000, s = Math.min(1, m / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.72));
      };
      im.onerror = function () { if (done) return; done = true; clearTimeout(to); URL.revokeObjectURL(url); rej(new Error('decode')); };
      im.src = url;
    });
  }
  var pickTimer = null;
  function pickStart(group) {
    try { localStorage.setItem('bokralena_pickwait', JSON.stringify({ g: group, ts: Date.now() })); } catch (e) {}
    var t0 = Date.now();
    pstat(group, 'فتحت اختيار الصور… جاري الانتظار');
    clearInterval(pickTimer);
    pickTimer = setInterval(function () {
      var sec = Math.round((Date.now() - t0) / 1000);
      pstat(group, 'مستني الصورة… (' + sec + ' ثانية)');
      if (sec === 60) pmsg(group, 'اختيار الصور فتح ومفيش صورة رجعت للبرنامج. جرّب تختار الصورة من «الملفات» بدل «جوجل فوتوز»، أو صوّرها بالكاميرا من هنا.');
    }, 3000);
  }
  function pickDone() { clearInterval(pickTimer); pickTimer = null; try { localStorage.removeItem('bokralena_pickwait'); } catch (e) {} }
  window.blPickDone = pickDone;

  function pmsg(group, txt) { var b = $('pmsg-' + group); if (!b) return; b.textContent = txt || ''; b.style.display = txt ? 'block' : 'none'; }
  function pstat(group, txt) { var b = $('pstat-' + group); if (!b) return; b.textContent = txt; }

  /* ---------- codes / migration ---------- */
  function nextCode(arr) {
    var mx = 0; (arr || bens()).forEach(function (b) { var n = parseInt(String(b.code || '').replace(/\D/g, ''), 10); if (!isNaN(n) && n > mx) mx = n; });
    return ('0000' + (mx + 1)).slice(-4);
  }
  function ensureCodes() {
    var arr = bens(), ch = false;
    arr.forEach(function (b) {
      if (!b.code) { b.code = nextCode(arr); ch = true; }
      if (!b.children) { b.children = []; ch = true; }
      if (!b.income) { b.income = {}; ch = true; }
      if (!b.photos) { b.photos = { personal: [], ids: [], births: [], pension: [] }; ch = true; }
    });
    if (ch) sv(LS, arr);
  }

  /* ---------- styles ---------- */
  var css = document.createElement('style');
  css.textContent =
    '.sec{border:1px solid #d6e8e6;border-radius:12px;padding:12px;margin-bottom:12px;background:#fbfdfd}.sec h3{font-size:14px;color:#1f8a82;margin-bottom:10px}' +
    '.kid{display:grid;grid-template-columns:2fr 1fr 2fr auto;gap:6px;margin-bottom:6px;align-items:center}.kid input{padding:8px;font-size:14px}' +
    '.chks label{display:flex;gap:8px;align-items:center;font-weight:600;margin-bottom:6px}.chks input{width:auto}' +
    '.ths{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.th{position:relative;width:84px;height:84px;border-radius:8px;overflow:hidden;border:1px solid #c9dedb}.th img{width:100%;height:100%;object-fit:cover;cursor:zoom-in}' +
    '.th button{position:absolute;top:2px;left:2px;background:rgba(176,58,58,.9);color:#fff;border:none;border-radius:50%;width:22px;height:22px;font-size:12px;cursor:pointer}' +
    '.pf-g{display:grid;grid-template-columns:1fr 1fr;gap:6px 14px;font-size:14px}.pf-g b{color:#33514e}' +
    '.phs img{width:48%;max-height:260px;object-fit:contain;border:1px solid #bbb;margin:2px;border-radius:6px}.phs.personal img{width:130px;height:150px;object-fit:cover}' +
    '.pmsg{display:none;margin-top:6px;padding:6px 8px;border-radius:8px;background:#fdecec;color:#b03a3a;font-size:13px;font-weight:700;line-height:1.7}' +
    '.pstat{margin-top:4px;font-size:12px;color:#6b8b88;line-height:1.6}' +
    '.nm{color:#1f8a82;font-weight:700;cursor:pointer}.nm:hover{text-decoration:underline}.acts-m{display:none;flex-wrap:wrap;gap:6px;margin-top:6px}@media(max-width:760px){.act-col{display:none}.acts-m{display:flex}td.nm-cell{padding-top:8px;padding-bottom:8px}}' +
    '.pr-sec{margin:10px 0;page-break-inside:avoid}.pr-sec h3{font-size:14px;background:#e8f3f2;padding:4px 8px;margin-bottom:6px;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    '.pr-kv{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px;font-size:13px;line-height:1.8}' +
    '#big-photo{position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:300;display:none;align-items:center;justify-content:center}#big-photo img{max-width:95%;max-height:95%}' +
    '@media print{.pr-kv{display:grid}.phs img{width:48%}}' +
    '@media(max-width:560px){.kid{grid-template-columns:1fr 70px}.pf-g,.pr-kv{grid-template-columns:1fr}}';
  document.head.appendChild(css);
  var big = document.createElement('div'); big.id = 'big-photo'; big.onclick = function () { big.style.display = 'none'; };
  big.innerHTML = '<img>'; document.body.appendChild(big);
  window.showBig = function (src) { big.firstChild.src = src; big.style.display = 'flex'; };

  /* ---------- form state ---------- */
  var F = { id: null, children: [], photos: { personal: [], ids: [], births: [], pension: [] }, added: [], old: null };
  function resetF() { F = { id: null, children: [], photos: { personal: [], ids: [], births: [], pension: [] }, added: [], old: null }; }

  function buildPage() {
    var pg = $('page-ben');
    pg.innerHTML =
      '<div class="stats"><div class="stat"><div class="num" id="stat-ben">0</div><div class="lbl">مستفيد مسجل</div></div>' +
      '<div class="stat"><div class="num" id="stat-kids">0</div><div class="lbl">إجمالي الأولاد</div></div></div>' +
      '<div class="card form-card"><h2 id="ben-form-title">إضافة مستفيد جديد</h2>' +
      '<div class="sec"><h3>بيانات المستفيد</h3><div class="grid">' +
      '<div><label>كود المستفيد</label><input id="b-code" type="text"></div>' +
      '<div><label>اسم المستفيد *</label><input id="b-name" type="text" placeholder="الاسم بالكامل"></div>' +
      '<div><label>الرقم القومي</label><input id="b-nid" type="text" inputmode="numeric" maxlength="14" placeholder="14 رقم"></div>' +
      '<div><label>رقم الموبايل</label><input id="b-phone" type="tel" inputmode="tel" placeholder="01xxxxxxxxx"></div>' +
      '<div class="full"><label>العنوان</label><input id="b-addr" type="text" placeholder="الشارع والمنطقة"></div></div></div>' +
      '<div class="sec"><h3>بيانات الزوج</h3><div class="grid">' +
      '<div><label>اسم الزوج</label><input id="b-husband" type="text"></div>' +
      '<div><label>الرقم القومي للزوج</label><input id="b-hnid" type="text" inputmode="numeric" maxlength="14"></div></div></div>' +
      '<div class="sec"><h3>الحالة الاجتماعية</h3><select id="b-marital"><option value="">اختار...</option>' + MARITAL.map(function (m) { return '<option>' + m + '</option>'; }).join('') + '</select></div>' +
      '<div class="sec"><h3>الأولاد (الاسم والسن والرقم القومي)</h3><div id="kids"></div><button class="btn btn-ghost btn-sm" type="button" onclick="addKid()">+ إضافة ولد</button></div>' +
      '<div class="sec chks"><h3>إثبات الدخل (المبالغ بالجنيه)</h3>' + INCOME.map(incomeRow).join('') + '</div>' +
      '<div class="sec"><h3>الصور والمستندات</h3><p class="lock-hint" style="margin:0 0 8px">الصور بتتصغر تلقائيا وبتتحفظ على الجهاز بس. على الموبايل تقدر تصور بالكاميرا أو تختار من المعرض.</p>' +
      PH.map(function (p) { return '<div style="margin-bottom:12px"><label>' + p[1] + '</label><input type="file" accept="image/*" multiple onchange="addPhotos(\'' + p[0] + '\',this)"><div class="pmsg" id="pmsg-' + p[0] + '"></div><div class="pstat" id="pstat-' + p[0] + '">لسه ما اخترتش صورة.</div><div class="ths" id="ths-' + p[0] + '"></div></div>'; }).join('') + '</div>' +
      '<div class="sec"><h3>رأي الباحث الاجتماعي</h3><div class="grid"><div class="full"><label>الرأي</label><textarea id="b-opinion" placeholder="رأي الباحث الاجتماعي"></textarea></div>' +
      '<div><label>تاريخ البحث</label><input id="b-rdate" type="date"></div><div><label>اسم الباحث (للتوقيع)</label><input id="b-researcher" type="text"></div></div></div>' +
      '<div class="sec"><h3>بيانات إضافية (اختياري)</h3><div class="grid"><div><label>نوع الدعم</label><input id="b-type" type="text" list="b-type-dl"></div>' +
      '<datalist id="b-type-dl"><option>كفالة يتيم</option><option>أسر المطلقات</option><option>أسر المسجونين</option><option>أسر المرضى</option><option>الأسر المهجورة</option><option>مساعدات غذائية وعينية</option></datalist>' +
      '<div><label>عدد أفراد الأسرة</label><input id="b-family" type="number" inputmode="numeric" min="1"></div>' +
      '<div class="full"><label>ملاحظات</label><textarea id="b-notes"></textarea></div></div></div>' +
      '<button class="btn btn-primary" id="ben-save" onclick="saveBen()">حفظ المستفيد</button>' +
      '<div class="form-actions" id="ben-edit-actions" style="display:none"><button class="btn btn-ghost" onclick="cancelEdit(\'ben\')">إلغاء التعديل</button></div></div>' +
      '<div class="card"><div class="search-row"><input id="ben-search" type="search" placeholder="ابحث بالكود أو الاسم أو الرقم القومي أو التليفون..." oninput="renderBens()"></div>' +
      '<div class="tools-row"><button class="btn btn-ghost btn-sm" onclick="printList(\'ben\')">🖨 طباعة الكشف</button><button class="btn btn-ghost btn-sm" onclick="impOpen(\'ben\')">📥 رفع شيت</button><button class="btn btn-ghost btn-sm" onclick="exportCSV(\'ben\')">📊 تصدير Excel</button></div>' +
      '<div class="table-scroll"><table><thead><tr><th>الكود</th><th>الاسم</th><th>الرقم القومي</th><th>التليفون</th><th>الحالة</th><th>الأولاد</th><th>مبالغ إثبات الدخل</th><th>ملاحظات</th><th class="no-print"></th></tr></thead><tbody id="ben-body"></tbody></table>' +
      '<div class="empty" id="ben-empty">لسه مفيش مستفيدين مسجلين. ابدأ بإضافة أول مستفيد فوق.</div></div></div>';
    renderKids(); setCode();
  }
  function setCode() {
    var c = $('b-code'); if (!c || F.id) return;
    c.value = nextCode();
    var guess = c.value;
    if (window.codeNext) window.codeNext(function (code) {
      var f = $('b-code');
      if (f && !F.id && f.value === guess && code) f.value = code;
    });
  }

  /* kids */
  function renderKids() {
    var h = '';
    F.children.forEach(function (k, i) {
      h += '<div class="kid"><input placeholder="اسم الولد" value="' + E(k.name) + '" oninput="kidChg(' + i + ',\'name\',this.value)">' +
        '<input placeholder="السن" inputmode="numeric" value="' + E(k.age) + '" oninput="kidChg(' + i + ',\'age\',this.value)">' +
        '<input class="nidk" placeholder="الرقم القومي" inputmode="numeric" maxlength="14" value="' + E(k.nid) + '" oninput="kidChg(' + i + ',\'nid\',this.value)">' +
        '<button class="btn btn-danger btn-sm" type="button" onclick="delKid(' + i + ')">✕</button></div>';
    });
    $('kids').innerHTML = h || '<span class="lock-hint">مفيش أولاد مضافين</span>';
  }
  window.addKid = function () { F.children.push({ name: '', age: '', nid: '' }); renderKids(); var ins = $('kids').querySelectorAll('.kid'); if (ins.length) ins[ins.length - 1].querySelector('input').focus(); };
  window.kidChg = function (i, k, v) { F.children[i][k] = v; };
  window.delKid = function (i) { F.children.splice(i, 1); renderKids(); };

  /* قبض الزوج: أرقام بس (مع سماح بفاصلة عشرية واحدة) */
  window.hincNum = function (el) {
    if (!el) return;
    var v = String(el.value == null ? '' : el.value)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); })
      .replace(/\u066B/g, '.')
      .replace(/[^0-9.]/g, '');
    var i = v.indexOf('.');
    if (i !== -1) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, '');
    if (v.charAt(0) === '.') v = '0' + v;
    if (el.value !== v) el.value = v;
  };

  /* photos */
  function renderThumbs(group) {
    var box = $('ths-' + group); box.innerHTML = '';
    F.photos[group].forEach(function (pid) {
      var d = document.createElement('div'); d.className = 'th'; d.innerHTML = '<img><button type="button">✕</button>'; box.appendChild(d);
      d.querySelector('button').onclick = function () { rmPhoto(group, pid); };
      pget(pid).then(function (v) { var im = d.querySelector('img'); im.src = v || ''; im.onclick = function () { showBig(v); }; })
        .catch(function () { d.innerHTML = '<span style="font-size:11px;color:#b03a3a;padding:4px;display:block;text-align:center">صورة مش مقروءة</span>'; });
    });
  }
  window.addPhotos = function (group, inp) {
    var files = Array.prototype.slice.call(inp.files || []);
    try { inp.value = ''; } catch (e) {}
    pickDone();
    pmsg(group, '');
    pstat(group, files.length ? ('وصل ' + files.length + ' ملف — جاري التجهيز…') : 'مفيش ملف وصل للبرنامج من اختيار الصور.');
    if (!files.length) {
      pmsg(group, 'الصورة ما وصلتش للبرنامج. جرّب تختارها من «الملفات» أو «المعرض» بدل «جوجل فوتوز»، ولو نفس الحكاية جرّب تصوّرها بالكاميرا من هنا.');
      return;
    }
    var ok = 0, bad = [], quota = false;
    files.reduce(function (p, f) {
      return p.then(function () {
        return resize(f).then(function (url) {
          if (!url || url.length < 100) throw new Error('empty');
          var pid = 'p' + uid();
          return pput(pid, url).then(function () { F.photos[group].push(pid); F.added.push(pid); ok++; });
        }).catch(function (e) {
          if (e && /Quota/i.test(String(e.name || '') + String(e.message || ''))) quota = true;
          bad.push((f.name || 'صورة') + ' (' + Math.round((f.size || 0) / 1024) + ' ك.ب، ' + (f.type || 'نوع غير معروف') + ')');
        });
      });
    }, Promise.resolve()).then(function () {
      try { renderThumbs(group); } catch (e) {}
      pstat(group, 'تمت إضافة ' + ok + ' صورة' + (bad.length ? ' وفشل ' + bad.length : '') + ' — ' + new Date().toLocaleTimeString('ar-EG'));
      if (bad.length) {
        pmsg(group, (quota ? 'مساحة التخزين على الجهاز مليانة. ' : 'مقدرتش أضيف: ' + bad.join(' / ') + '. ') +
          (quota ? 'امسح صور قديمة أو اعمل نسخة احتياطية وبعدين جرّب تاني.' : 'جرّب صورة تانية، أو صوّرها بالكاميرا من هنا.'));
      }
    });
  };
  function rmPhoto(group, pid) {
    F.photos[group] = F.photos[group].filter(function (p) { return p !== pid; });
    if (F.added.indexOf(pid) !== -1) { pdel(pid); F.added = F.added.filter(function (p) { return p !== pid; }); }
    renderThumbs(group);
  }

  /* save / edit / delete */
  function val(id) { return $(id).value.trim(); }
  window.saveBen = function () {
    var name = val('b-name');
    if (!name) { alert('اكتب اسم المستفيد الأول'); return; }
    var arr = bens(), code = val('b-code') || nextCode(arr);
    for (var i = 0; i < arr.length; i++) if (arr[i].code === code && arr[i].id !== F.id) { alert('الكود ده مستخدم لمستفيد تاني'); return; }
    var old = null; arr.forEach(function (b) { if (b.id === F.id) old = b; });
    var rec = Object.assign({}, old || {}, {
      id: F.id || uid(), code: code, name: name, nid: val('b-nid'), phone: val('b-phone'), addr: val('b-addr'),
      husband: val('b-husband'), husbandNid: val('b-hnid'), marital: $('b-marital').value,
      children: F.children.filter(function (k) { return k.name || k.age || k.nid; }),
      husbandIncome: val('b-hincome'),
      income: { takaful: $('inc-takaful').checked, husband: $('inc-husband').checked, child: $('inc-child').checked, hincome: $('inc-hincome').checked },
      incomeAmt: { takaful: val('inc-amt-takaful'), husband: val('inc-amt-husband'), child: val('inc-amt-child') },
      photos: F.photos, opinion: val('b-opinion'), researchDate: $('b-rdate').value, researcher: val('b-researcher'),
      type: val('b-type'), family: val('b-family'), notes: val('b-notes'), date: old ? old.date : new Date().toISOString().slice(0, 10)
    });
    if (old) {
      var keep = {}; PH.forEach(function (p) { rec.photos[p[0]].forEach(function (x) { keep[x] = 1; }); });
      PH.forEach(function (p) { ((old.photos || {})[p[0]] || []).forEach(function (x) { if (!keep[x]) pdel(x); }); });
      arr = arr.map(function (b) { return b.id === old.id ? rec : b; });
    } else arr.push(rec);
    try { sv(LS, arr); } catch (e) { alert('مساحة التخزين مليانة. اعمل نسخة احتياطية وامسح بيانات قديمة.'); return; }
    F.added = []; resetF(); fillForm(null); window.renderBens();
  };
  function fillForm(b) {
    b = b || {};
    var set = function (id, v) { $(id).value = v == null ? '' : v; };
    set('b-code', b.code || ''); set('b-name', b.name); set('b-nid', b.nid); set('b-phone', b.phone); set('b-addr', b.addr);
    set('b-husband', b.husband); set('b-hnid', b.husbandNid); set('b-marital', b.marital || '');
    set('b-hincome', b.husbandIncome);
    var ia = b.incomeAmt || {};
    ['takaful', 'husband', 'child'].forEach(function (k) { set('inc-amt-' + k, ia[k]); });
    set('b-opinion', b.opinion); set('b-rdate', b.researchDate); set('b-researcher', b.researcher);
    set('b-type', b.type); set('b-family', b.family); set('b-notes', b.notes);
    INCOME.forEach(function (i) { $('inc-' + i[0]).checked = !!(b.income && b.income[i[0]]); });
    if (b.id) { F.id = b.id; F.children = JSON.parse(JSON.stringify(b.children || [])); F.photos = JSON.parse(JSON.stringify(b.photos || { personal: [], ids: [], births: [], pension: [] })); PH.forEach(function (p) { F.photos[p[0]] = F.photos[p[0]] || []; }); }
    renderKids(); PH.forEach(function (p) { renderThumbs(p[0]); });
    $('ben-form-title').textContent = b.id ? 'تعديل بيانات مستفيد' : 'إضافة مستفيد جديد';
    $('ben-save').textContent = b.id ? 'حفظ التعديل' : 'حفظ المستفيد';
    $('ben-edit-actions').style.display = b.id ? '' : 'none';
    if (!b.id) setCode();
  }
  window.editBen = function (id) {
    closeProf(); switchTab('ben');
    bens().forEach(function (b) { if (b.id === id) { resetF(); fillForm(b); window.scrollTo(0, 0); } });
  };
  var origCancel = window.cancelEdit;
  window.cancelEdit = function (k) {
    if (k !== 'ben') return origCancel(k);
    F.added.forEach(function (p) { pdel(p); }); resetF(); fillForm(null);
  };
  window.delBen = function (id) {
    if (!confirm('متأكد إنك عايز تمسح المستفيد ده وكل صوره؟ (سجل مساعداته هيفضل محفوظ)')) return;
    bens().forEach(function (b) { if (b.id === id) PH.forEach(function (p) { ((b.photos || {})[p[0]] || []).forEach(pdel); }); });
    sv(LS, bens().filter(function (b) { return b.id !== id; })); window.renderBens();
  };

  /* list */
  window.renderBens = function () {
    var arr = bens(), q = norm($('ben-search').value), body = $('ben-body'); body.innerHTML = '';
    var shown = 0, kids = 0;
    arr.forEach(function (b) {
      kids += (b.children || []).length;
      var hay = norm([b.code, b.name, b.nid, b.phone, b.addr, b.husband, b.husbandNid, b.marital, b.type, b.notes].concat((b.children || []).map(function (k) { return k.name + ' ' + k.nid; })).join(' '));
      if (q && hay.indexOf(q) === -1) return;
      shown++;
      var tr = document.createElement('tr');
      var acts = '<button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();viewBen(\'' + b.id + '\')">الملف</button>' +
        '<button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();aidFor(\'' + b.id + '\')">المساعدات</button>' +
        '<button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();editBen(\'' + b.id + '\')">تعديل</button>' +
        '<button class="btn btn-danger btn-sm" onclick="event.stopPropagation();delBen(\'' + b.id + '\')">مسح</button>';
      tr.innerHTML = '<td>' + E(b.code) + '</td>' +
        '<td class="nm-cell" onclick="viewBen(\'' + b.id + '\')"><span class="nm">' + E(b.name) + '</span><div class="acts-m">' + acts + '</div></td>' +
        '<td>' + E(b.nid) + '</td><td>' + E(b.phone) + '</td><td>' + E(b.marital) + '</td><td>' + (b.children || []).length + '</td><td>' + E(incSummary(b)) + '</td>' +
        '<td title="' + E(b.notes || '') + '" style="max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + E(b.notes || '') + '</td>' +
        '<td class="no-print act-col"><div class="row-actions">' + acts + '</div></td>';
      body.appendChild(tr);
    });
    var be = $('ben-empty'), sb = $('stat-ben'), sk = $('stat-kids');
    if (be) be.style.display = shown ? 'none' : '';
    if (sb) sb.textContent = arr.length;
    if (sk) sk.textContent = kids;
  };

  /* ---------- profile (view + print) ---------- */
  function kv(l, v) { return '<div><b>' + l + ':</b> ' + E(v || '—') + '</div>'; }
  function profileHTML(b, imgs) {
    var incRows = INCOME.filter(function (i) { return (b.income && b.income[i[0]]) || amtOf(b, i[0]); })
      .map(function (i) { return '<tr><td>' + i[1] + '</td><td>' + E(amtOf(b, i[0]) || '—') + '</td></tr>'; }).join('');
    var h = '<div class="pr-sec"><h3>بيانات المستفيد</h3><div class="pr-kv">' + kv('الكود', b.code) + kv('الاسم', b.name) + kv('الرقم القومي', b.nid) + kv('رقم الموبايل', b.phone) + kv('العنوان', b.addr) + kv('الحالة الاجتماعية', b.marital) + '</div></div>';
    h += '<div class="pr-sec"><h3>بيانات الزوج</h3><div class="pr-kv">' + kv('اسم الزوج', b.husband) + kv('الرقم القومي للزوج', b.husbandNid) + '</div></div>';
    h += '<div class="pr-sec"><h3>الأولاد</h3>';
    if ((b.children || []).length) {
      h += '<table><thead><tr><th>م</th><th>الاسم</th><th>السن</th><th>الرقم القومي</th></tr></thead><tbody>' + b.children.map(function (k, i) { return '<tr><td>' + (i + 1) + '</td><td>' + E(k.name) + '</td><td>' + E(k.age) + '</td><td>' + E(k.nid) + '</td></tr>'; }).join('') + '</tbody></table>';
    } else h += '<div>لا يوجد</div>';
    h += '</div><div class="pr-sec"><h3>إثبات الدخل (بالجنيه)</h3>' + (incRows ? '<table><thead><tr><th>البند</th><th>المبلغ</th></tr></thead><tbody>' + incRows + '</tbody></table>' : '<div>لا يوجد</div>') + '</div>';
    if (b.type || b.family || b.notes) h += '<div class="pr-sec"><h3>بيانات إضافية</h3><div class="pr-kv">' + kv('نوع الدعم', b.type) + kv('عدد أفراد الأسرة', b.family) + kv('ملاحظات', b.notes) + '</div></div>';
    if (b.x && Object.keys(b.x).length) h += '<div class="pr-sec"><h3>بيانات من الشيت</h3><div class="pr-kv">' + Object.keys(b.x).map(function (k) { return kv(k, b.x[k]); }).join('') + '</div></div>';
    h += '<div class="pr-sec"><h3>رأي الباحث الاجتماعي</h3><div style="white-space:pre-wrap;min-height:40px">' + E(b.opinion || '') + '</div><div class="pr-kv" style="margin-top:6px">' + kv('تاريخ البحث', b.researchDate) + kv('الباحث الاجتماعي', b.researcher) + '</div></div>';
    var any = false, ph = '';
    PH.forEach(function (p) {
      var ids = (b.photos || {})[p[0]] || []; if (!ids.length) return; any = true;
      ph += '<div style="margin-bottom:8px"><b>' + p[1] + '</b><div class="phs ' + p[0] + '">' + ids.map(function (id) { return imgs[id] ? '<img src="' + imgs[id] + '" onclick="showBig(this.src)">' : ''; }).join('') + '</div></div>';
    });
    if (any) h += '<div class="pr-sec"><h3>الصور والمستندات</h3>' + ph + '</div>';
    var aid = ld('bokralena_aid', []).filter(function (a) { return a.benId === b.id; }).sort(function (a, c) { return a.date < c.date ? 1 : -1; });
    h += '<div class="pr-sec"><h3>سجل المساعدات (' + aid.length + ')</h3>';
    h += aid.length ? '<table><thead><tr><th>اليوم</th><th>التاريخ</th><th>النوع</th><th>الكمية</th><th>ملاحظات</th></tr></thead><tbody>' + aid.map(function (a) { return '<tr><td>' + dayName(a.date) + '</td><td>' + E(a.date) + '</td><td>' + E(a.type) + '</td><td>' + E(a.qty) + '</td><td>' + E(a.notes) + '</td></tr>'; }).join('') + '</tbody></table>' : '<div>لا توجد مساعدات مسجلة</div>';
    h += '</div>';
    return h;
  }
  function loadImgs(b) {
    var ids = []; PH.forEach(function (p) { ids = ids.concat((b.photos || {})[p[0]] || []); });
    var imgs = {};
    return Promise.all(ids.map(function (id) { return pget(id).then(function (v) { imgs[id] = v; }); })).then(function () { return imgs; });
  }
  var profId = null;
  function buildProfModal() {
    var m = document.createElement('div'); m.className = 'modal-bg'; m.id = 'prof-modal';
    m.innerHTML = '<div class="modal"><h2 id="prof-title"></h2><div id="prof-body"></div>' +
      '<div class="row2"><button class="btn btn-primary" onclick="printProf()">🖨 طباعة</button><button class="btn btn-ghost" onclick="editBen(profId_())">تعديل</button><button class="btn btn-ghost" onclick="closeProf()">إغلاق</button></div></div>';
    document.body.appendChild(m);
  }
  window.profId_ = function () { return profId; };
  window.closeProf = function () { var m = $('prof-modal'); if (m) m.style.display = 'none'; };
  window.viewBen = function (id) {
    var b = null; bens().forEach(function (x) { if (x.id === id) b = x; }); if (!b) return;
    profId = id; $('prof-title').textContent = 'ملف المستفيد: ' + b.name; $('prof-body').innerHTML = 'جاري التحميل...'; $('prof-modal').style.display = 'flex';
    loadImgs(b).then(function (imgs) { $('prof-body').innerHTML = profileHTML(b, imgs); });
  };
  window.printProf = function () {
    var b = null; bens().forEach(function (x) { if (x.id === profId) b = x; }); if (!b) return;
    loadImgs(b).then(function (imgs) {
      var h = __pr.head('الملف الكامل للمستفيد — كود ' + b.code, '', null) + profileHTML(b, imgs).replace(/onclick="[^"]*"/g, '') +
        '<div class="pr-sign"><span>توقيع الباحث الاجتماعي: ........................</span><span>توقيع المستفيد: ........................</span></div>' +
        '<div class="pr-sign"><span></span><span>اعتماد رئيس مجلس الإدارة: ........................</span></div>';
      __pr.show(h);
    });
  };

  /* ---------- print list / CSV / backup ---------- */
  var origPrintList = window.printList;
  window.printList = function (kind) {
    if (kind !== 'ben') return origPrintList(kind);
    var q = norm($('ben-search').value);
    var rows = bens().filter(function (b) { return !q || norm([b.code, b.name, b.nid, b.phone, b.addr, b.husband, b.marital].join(' ')).indexOf(q) !== -1; })
      .map(function (b) { return [b.code, b.name, b.nid, b.phone, b.addr, b.husband, b.marital, (b.children || []).length, incSummary(b), b.notes || '']; });
    var h = __pr.head('كشف المستفيدين', '', rows.length) + '<table><thead><tr><th>م</th><th>الكود</th><th>الاسم</th><th>الرقم القومي</th><th>التليفون</th><th>العنوان</th><th>الزوج</th><th>الحالة</th><th>الأولاد</th><th>مبالغ إثبات الدخل</th><th>ملاحظات</th></tr></thead><tbody>' +
      rows.map(function (r, i) { return '<tr><td>' + (i + 1) + '</td>' + r.map(function (c) { return '<td>' + E(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>' +
      '<div class="pr-sign"><span>أمين الصندوق / المسؤول: ........................</span><span>اعتماد رئيس مجلس الإدارة: ........................</span></div>';
    __pr.show(h);
  };
  var origCSV = window.exportCSV;
  window.exportCSV = function (kind) {
    if (kind !== 'ben') return origCSV(kind);
    var rows = [['الكود', 'اسم المستفيد', 'الرقم القومي', 'العنوان', 'رقم الموبايل', 'اسم الزوج', 'الرقم القومي للزوج', 'الحالة الاجتماعية', 'الأولاد (الاسم - السن - الرقم القومي)', 'إثبات الدخل', 'مبلغ معاش تكافل وكرامة', 'مبلغ معاش الزوج', 'مبلغ معاش الولد', 'قبض الزوج', 'رأي الباحث', 'تاريخ البحث', 'الباحث', 'نوع الدعم', 'عدد الأفراد', 'ملاحظات', 'تاريخ التسجيل']];
    bens().forEach(function (b) {
      rows.push([b.code, b.name, b.nid, b.addr, b.phone, b.husband, b.husbandNid, b.marital,
        (b.children || []).map(function (k) { return k.name + ' - ' + k.age + ' - ' + k.nid; }).join(' | '),
        INCOME.filter(function (i) { return b.income && b.income[i[0]]; }).map(function (i) { return i[1]; }).join(' | '),
        amtOf(b, 'takaful'), amtOf(b, 'husband'), amtOf(b, 'child'), b.husbandIncome, b.opinion, b.researchDate, b.researcher, b.type, b.family, b.notes, b.date]);
    });
    download('beneficiaries-' + today() + '.csv', '\uFEFF' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\n'), 'text/csv;charset=utf-8');
  };
  var origBackupData = window.backupData;
  window.backupData = function () { var d = origBackupData(); d.version = 3; return d; };
  window.exportFullBackup = function () {
    pall().then(function (ph) {
      var d = window.backupData(); d.photoData = ph;
      download('bokra-lena-backup-with-photos-' + today() + '.json', JSON.stringify(d), 'application/json');
    });
  };
  var origImport = window.importBackup;
  window.importBackup = function (ev) {
    var file = ev.target.files[0]; if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var data = null; try { data = JSON.parse(reader.result); } catch (e) {}
      var ph = data && data.photoData;
      var fake = { target: { files: [new File([reader.result], 'b.json')], value: '' } };
      origImport(fake);
      if (ph) Object.keys(ph).forEach(function (k) { pput(k, ph[k]); });
      setTimeout(function () { ensureCodes(); window.renderBens(); }, 400);
    };
    reader.readAsText(file); ev.target.value = '';
  };
  var origImpRun = window.impRun;
  window.impRun = function () { origImpRun(); ensureCodes(); window.renderBens(); };

  function init() {
    ensureCodes(); buildPage(); buildProfModal();
    var bk = $('page-backup').querySelector('.backup-btns');
    if (bk) {
      var b = document.createElement('button'); b.className = 'btn btn-ghost'; b.textContent = 'نسخة احتياطية كاملة بالصور (ملف كبير)'; b.onclick = window.exportFullBackup;
      bk.insertBefore(b, bk.children[2]);
      var n = document.createElement('p'); n.className = 'lock-hint'; n.textContent = 'ملحوظة: نسخة الجيميل والتصدير العادي بيحفظوا كل البيانات من غير الصور (عشان حجم الملف). عشان تنقل الصور لجهاز تاني استخدم «النسخة الكاملة بالصور».'; bk.parentNode.appendChild(n);
    }
    window.renderBens();
    PH.forEach(function (pp) {
      var inp = document.getElementById('page-ben').querySelector('input[onchange*="' + pp[0] + '"]');
      if (inp) inp.addEventListener('click', function () { pickStart(pp[0]); });
    });
    try {
      var pw = JSON.parse(localStorage.getItem('bokralena_pickwait') || 'null');
      if (pw && pw.g && (Date.now() - pw.ts) < 900000) {
        pmsg(pw.g, 'الصفحة قفلت وفتحت وانت بتختار الصورة، فالصورة ما وصلتش للبرنامج. جرّب تختارها تاني، ولو نفس الحكاية كل مرة اختارها من «الملفات» بدل «جوجل فوتوز».');
        pstat(pw.g, 'آخر محاولة: رجعت من غير صورة (' + new Date(pw.ts).toLocaleTimeString('ar-EG') + ')');
      }
      localStorage.removeItem('bokralena_pickwait');
    } catch (e) {}
    try {
      var ft = document.querySelector('footer'), sp = ft && ft.querySelector('span'); if (sp) sp.textContent = 'نسخة 35';
      if (ft && !document.getElementById('bl-upd')) {
        var ub = document.createElement('button');
        ub.id = 'bl-upd'; ub.type = 'button'; ub.textContent = '🔄 حدّث البرنامج';
        ub.style.cssText = 'margin:6px;padding:6px 12px;border:1px solid #1f8a82;background:#fff;color:#1f8a82;border-radius:10px;font-family:inherit;font-size:13px;font-weight:700;cursor:pointer';
        ub.onclick = function () { window.blForceUpdate(); };
        ft.insertBefore(ub, ft.firstChild);
        var ls = document.getElementById('lock-screen');
        if (ls && !document.getElementById('bl-upd-lock')) {
          var u2 = ub.cloneNode(true); u2.id = 'bl-upd-lock';
          u2.style.cssText = 'position:fixed;bottom:14px;left:50%;transform:translateX(-50%);z-index:400;padding:8px 16px;border:1px solid #1f8a82;background:#fff;color:#1f8a82;border-radius:12px;font-family:inherit;font-size:14px;font-weight:700;cursor:pointer';
          u2.onclick = function () { window.blForceUpdate(); };
          ls.appendChild(u2);
        }
      }
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
document.addEventListener('DOMContentLoaded',function(){var f=document.querySelector('footer'),s=f&&f.querySelector('span');if(s)s.textContent='نسخة 35';});

/* «حدّث البرنامج»: drop the service worker and every cache, then reload fresh.
   Records live in localStorage/IndexedDB and are never touched by this. */
window.blForceUpdate = function () {
  var done = function () {
    var u = location.href.split('#')[0].split('?')[0] + '?v=' + Date.now();
    location.replace(u);
  };
  var jobs = [];
  try { if ('serviceWorker' in navigator) jobs.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); })); } catch (e) {}
  try { if (window.caches) jobs.push(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); })); } catch (e) {}
  if (!jobs.length) { done(); return; }
  Promise.all(jobs).then(done).catch(done);
  setTimeout(done, 1500);
};
/* الصق الصورة: طريق بديل لاختيار الصور */
(function(){var G=["personal","ids","births","pension"];function b(){G.forEach(function(g){var i=document.querySelector("#page-ben input[onchange*='"+g+"']");if(!i||document.getElementById("pb-"+g))return;var d=document.createElement("div");d.id="pb-"+g;d.className="pastebox";d.setAttribute("contenteditable","true");d.setAttribute("data-g",g);d.textContent="انسخ الصورة من المعرض (نسخ صورة)، ارجع هنا، والصقها في الصندوق ده";d.style.cssText="min-height:40px;border:1px dashed #1f8a82;border-radius:8px;padding:8px;color:#1f8a82;font-size:13px;text-align:center;margin-top:6px;background:#f4fbfa";i.parentNode.insertBefore(d,i.nextSibling);});}document.addEventListener("paste",function(e){var t=e.target;if(!t||!t.closest||!t.closest(".pastebox"))return;var g=t.getAttribute("data-g"),it=(e.clipboardData&&e.clipboardData.items)||[],fs=[];for(var i=0;i<it.length;i++){if(it[i].kind==="file"){var f=it[i].getAsFile();if(f)fs.push(f);}}var m=document.getElementById("pmsg-"+g);if(!fs.length){if(m){m.textContent="مفيش صورة في الحافظة. انسخ الصورة الأول من المعرض (نسخ صورة) وبعدين الصقها هنا.";m.style.display="block";}return;}e.preventDefault();var inp=document.querySelector("#page-ben input[onchange*='"+g+"']");if(!inp)return;var dt=new DataTransfer();fs.forEach(function(f){dt.items.add(f);});inp.files=dt.files;inp.dispatchEvent(new Event("change",{bubbles:true}));});document.addEventListener("DOMContentLoaded",b);setTimeout(b,1500);setInterval(b,5000);})();
