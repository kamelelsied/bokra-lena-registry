/* Bokra Lena registry - in-app accounts: users register themselves, admin only grants permissions. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var PAGES = { vol: 'المتطوعين', ben: 'المستفيدين', aid: 'المساعدات' };
  var LV = [['none', 'بدون'], ['add', 'إضافة فقط (من غير ما يشوف حاجة)'], ['view', 'عرض فقط'], ['edit', 'عرض وتعديل']];
  function perms(rec) {
    if (!rec) return { vol: 'none', ben: 'none', aid: 'none', backup: false };
    if (rec.role === 'admin') return { vol: 'edit', ben: 'edit', aid: 'edit', backup: true };
    if (rec.role === 'pending') return { vol: 'none', ben: 'none', aid: 'none', backup: false };
    var p = rec.perms || { vol: 'edit', ben: 'edit', aid: 'edit', backup: true };
    return { vol: p.vol || 'none', ben: p.ben || 'none', aid: p.aid || 'none', backup: !!p.backup };
  }
  function me() { return perms(findUser(currentUser())); }

  /* ---- styles for read-only mode ---- */
  var st = document.createElement('style');
  st.textContent =
    'body.ro-vol #page-vol .form-card,body.ro-ben #page-ben .form-card,body.ro-aid #page-aid .form-card{display:none!important}' +
    'body.ro-vol #page-vol button[onclick*="editVol"],body.ro-vol #page-vol button[onclick*="delVol"],' +
    'body.ro-ben #page-ben button[onclick*="editBen"],body.ro-ben #page-ben button[onclick*="delBen"],' +
    'body.ro-aid #page-aid button[onclick*="editAid"],body.ro-aid #page-aid button[onclick*="delAid"],body.ro-aid #page-ben button[onclick*="aidFor"],body.ro-aid #prof button[onclick*="aidFor"],' +
    'body.ro-ben #page-ben button[onclick*="impOpen"],body.ro-ben #page-ben button[onclick*="aidFor"],body.ro-ben #prof-modal button[onclick*="editBen"],body.no-aid #page-ben button[onclick*="aidFor"],body.ro-vol #page-vol button[onclick*="impOpen"],' +
    'body.no-backup button[onclick*="exportCSV"],body.no-backup button[onclick*="exportAid"],' +
    'body.ro-vol #page-vol .imp-btn,body.ro-ben #page-ben .imp-btn,.hide-by-perm{display:none!important}' +
    '.perm-sel{width:auto!important;min-width:110px;padding:6px;border:1px solid #cfe0de;border-radius:8px;font-family:inherit;font-size:13px;max-width:100%}' +
    'body.ao-vol #page-vol .stats,body.ao-vol #page-vol>.card:not(.form-card),body.ao-ben #page-ben .stats,body.ao-ben #page-ben>.card:not(.form-card),body.ao-ben #num-card,body.ao-vol .imp-btn,body.ao-ben .imp-btn{display:none!important}' +
    '.ul-card{border:1px solid #dcebe9;border-radius:12px;padding:10px;margin:8px 0;background:#fbfdfd}.ul-card .row span{width:auto;margin:0}.ul-card .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0}' +
    '.ul-card b{color:#1f8a82}.pend{background:#fff7e0;border-color:#f0d78a}';
  document.head.appendChild(st);

  /* ---- add-only users: never reveal who is already registered ---- */
  function isAddOnly() { var p = me(); return p.vol === 'add' || p.ben === 'add'; }
  var rawAlert = window.alert;
  window.alert = function (m) {
    if (isAddOnly() && /ده مسجل من قبل/.test(String(m))) m = '⛔ ده مسجل من قبل! متسجلوش تاني.';
    return rawAlert.call(window, m);
  };
  document.addEventListener('input', function (e) {
    if (!isAddOnly() || !e.target || (e.target.id !== 'b-name' && e.target.id !== 'b-nid' && e.target.id !== 'v-name')) return;
    setTimeout(function () { document.querySelectorAll('[id^="dup-live"],[class*="dup-live"]').forEach(function (b) { if (b.textContent) b.textContent = '⚠ ده مسجل من قبل'; }); }, 0);
  });
  /* ---- apply permissions to the UI ---- */
  function guard(name, key, need) {
    var f = window[name]; if (typeof f !== 'function' || f.__g) return;
    var w = function () {
      var p = me(), ok = key === 'backup' ? p.backup : (need === 'save' ? (p[key] === 'edit' || p[key] === 'add') : need === 'edit' ? p[key] === 'edit' : p[key] !== 'none');
      if (!ok) { alert('مفيش عندك صلاحية للحاجة دي'); return; }
      return f.apply(this, arguments);
    };
    w.__g = 1; window[name] = w;
  }
  function applyPerms() {
    var p = me();
    ['vol', 'ben', 'aid'].forEach(function (k) {
      document.body.classList.toggle('ro-' + k, p[k] === 'view');
      document.body.classList.toggle('ao-' + k, p[k] === 'add');
      if (k === 'aid') document.body.classList.toggle('no-aid', p[k] === 'none');
      var t = $('tab-' + k); if (t) t.style.display = p[k] === 'none' ? 'none' : '';
    });
    document.body.classList.toggle('no-backup', !p.backup);
    var tb = $('tab-backup'); if (tb) tb.style.display = p.backup ? '' : 'none';
    [['delVol', 'vol'], ['delBen', 'ben'], ['saveAid', 'aid'], ['delAid', 'aid'], ['editVol', 'vol'], ['editBen', 'ben'], ['editAid', 'aid']].forEach(function (a) { guard(a[0], a[1], 'edit'); });
    [['saveVol', 'vol'], ['saveBen', 'ben']].forEach(function (a) { guard(a[0], a[1], 'save'); });
    var bc = $('b-code'); if (bc && bc.parentNode) bc.parentNode.style.display = p.ben === 'add' ? 'none' : '';
    ['exportBackup', 'importBackup', 'gmailBackup', 'exportCSV', 'exportAid'].forEach(function (n) { guard(n, 'backup'); });
    ['vol', 'ben'].forEach(function (k) {
      var pg = $('page-' + k); if (!pg) return;
      pg.querySelectorAll('button').forEach(function (b) { if (/استيراد/.test(b.textContent)) b.classList.add('imp-btn'); });
    });
    var first = ['vol', 'ben', 'aid'].filter(function (k) { return p[k] !== 'none'; })[0] || (p.backup ? 'backup' : 'vol');
    var cur = ['vol', 'ben', 'aid', 'backup'].filter(function (k) { var e = $('page-' + k); return e && e.style.display !== 'none'; })[0];
    var okCur = cur === 'backup' ? p.backup : (cur && p[cur] !== 'none');
    if (!okCur) switchTab(first);
    var nope = $('no-perm'); if (nope) nope.style.display = (!p.backup && !['vol', 'ben', 'aid'].some(function (k) { return p[k] !== 'none'; })) ? '' : 'none';
  }
  var origUnlock = window.unlock;
  var LS_ACT = 'bokralena_actlog';
  function actLog(ev) {
    var l; try { l = JSON.parse(localStorage.getItem(LS_ACT)) || []; } catch (e) { l = []; }
    var dev = ''; try { dev = (JSON.parse(localStorage.getItem('bokralena_sync_cfg')) || {}).device || ''; } catch (e) {}
    l.push({ t: new Date().toISOString(), u: currentUser(), e: ev, d: dev }); if (l.length > 300) l = l.slice(-300);
    localStorage.setItem(LS_ACT, JSON.stringify(l));
    try { if (window.syncLogEvent) window.syncLogEvent(ev); } catch (e) {}
  }
  window.unlock = function () { origUnlock(); actLog('دخول'); applyPerms(); renderUsers(); setTimeout(applyPerms, 600); };
  var origLockApp = window.lockApp;
  window.lockApp = function () { if (sessionStorage.getItem('bl_unlocked')) actLog('خروج'); origLockApp(); };
  var origSwitch = window.switchTab;
  window.switchTab = function (t) { origSwitch(t); setTimeout(function () { if (sessionStorage.getItem('bl_unlocked')) applyPerms2(); }, 0); };
  function applyPerms2() { // keep read-only classes and import buttons in sync after tab rendering
    ['vol', 'ben'].forEach(function (k) { var pg = $('page-' + k); if (pg) pg.querySelectorAll('button').forEach(function (b) { if (/استيراد/.test(b.textContent)) b.classList.add('imp-btn'); }); });
  }

  /* ---- lock screen: register / set password ---- */
  var regMode = 'new', regUser = '';
  function buildLock() {
    var card = document.querySelector('.lock-card'); if (!card) return;
    var d = document.createElement('div'); d.id = 'lock-reg'; d.style.display = 'none';
    d.innerHTML = '<h1 id="reg-title">حساب جديد</h1><p class="sub" id="reg-sub">اختار اسم مستخدم وكلمة سر بتاعتك انت. المدير مش هيشوفها، هو بس هيديك الصلاحيات.</p>' +
      '<div class="lock-error" id="reg-error"></div><div style="text-align:right"><label>اسم المستخدم</label><input id="rg-user" type="text" autocomplete="username">' +
      '<div id="rg-email-wrap"><label>الإيميل (هيجيلك عليه كود تأكيد)</label><input id="rg-email" type="email" dir="ltr" autocomplete="email" placeholder="name@gmail.com"></div>' +
      '<label>كلمة السر</label><input id="rg-pass" type="password" autocomplete="new-password" placeholder="4 حروف أو أرقام على الأقل">' +
      '<label>تأكيد كلمة السر</label><input id="rg-pass2" type="password" autocomplete="new-password" placeholder="اكتبها تاني"></div>' +
      '<div id="rg-otp" style="display:none;text-align:right"><p class="sub">بعتنالك كود من 6 أرقام على إيميلك (شوف الـ Spam كمان). الكود صالح 10 دقايق.</p><label>كود التأكيد</label><input id="rg-code" type="text" inputmode="numeric" maxlength="6" dir="ltr" autocomplete="one-time-code"><button class="btn btn-primary" onclick="regVerify()">تأكيد الكود</button><p class="lock-hint"><a href="#" onclick="regResend();return false">ابعت الكود تاني</a></p></div>' +
      '<button class="btn btn-primary" onclick="regSubmit()">حفظ</button><p class="lock-hint"><a href="#" onclick="regBack();return false">رجوع لتسجيل الدخول</a></p>';
    card.appendChild(d);
    var li = $('lock-login');
    if (li) { li.querySelectorAll('.lock-hint').forEach(function (h) { if (/نسيت/.test(h.textContent)) h.innerHTML = '<b>نسيت كلمة السر؟</b><br>لو انت مستخدم عادي: اطلب من المدير «إعادة تعيين كلمة السر».<br>لو انت المدير: <a href="#" onclick="recOpen();return false">استرجاع بكود الاسترجاع</a>'; }); }
    var rc = document.createElement('div'); rc.id = 'lock-rec'; rc.style.display = 'none';
    rc.innerHTML = '<h1>استرجاع حساب المدير</h1><p class="sub">اكتب كود الاسترجاع اللي كنت كتبته على ورقة، واختار كلمة سر جديدة. البيانات كلها هتفضل زي ما هي ومش هتتمسح.</p>' +
      '<div class="lock-error" id="rec-error"></div><div style="text-align:right"><label>كود الاسترجاع</label><input id="rc-code" type="text" dir="ltr" autocomplete="off" placeholder="XXXX-XXXX-XXXX">' +
      '<label>كلمة السر الجديدة</label><input id="rc-pass" type="password" autocomplete="new-password" placeholder="4 حروف أو أرقام على الأقل">' +
      '<label>تأكيد كلمة السر</label><input id="rc-pass2" type="password" autocomplete="new-password" placeholder="اكتبها تاني"></div>' +
      '<button class="btn btn-primary" onclick="recSubmit()">حفظ ودخول</button><p class="lock-hint"><a href="#" onclick="regBack();return false">رجوع لتسجيل الدخول</a></p>';
    card.appendChild(rc);
    if (li) { var p = document.createElement('p'); p.className = 'lock-hint'; p.innerHTML = '<b>مستخدم جديد؟</b> <a href="#" onclick="regOpen(\'new\');return false">اعمل حسابك من هنا</a>'; li.appendChild(p); }
    var main = $('page-vol'); if (main) { var n = document.createElement('div'); n.id = 'no-perm'; n.className = 'note'; n.style.display = 'none'; n.textContent = 'حسابك لسه ملوش صلاحيات. اطلب من المدير يديك الصلاحية.'; main.parentNode.insertBefore(n, main); }
  }
  var origShowLock = window.showLock;
  window.showLock = function (mode) { origShowLock(mode); var r = $('lock-reg'); if (r) r.style.display = 'none'; var r2 = $('lock-rec'); if (r2) r2.style.display = 'none'; };
  window.regOpen = function (mode, user) {
    regMode = mode; regUser = user || '';
    $('lock-login').style.display = 'none'; $('lock-setup').style.display = 'none'; $('lock-reg').style.display = '';
    $('rg-user').value = user || ''; $('rg-user').readOnly = mode === 'reset'; $('rg-pass').value = ''; $('rg-pass2').value = ''; showErr('reg-error', '');
    $('reg-title').textContent = mode === 'reset' ? 'اختار كلمة سر جديدة' : 'حساب جديد';
    $('reg-sub').textContent = mode === 'reset' ? 'المدير فعّل حسابك. اكتب كلمة سر بتاعتك انت.' : 'اختار اسم مستخدم وكلمة سر بتاعتك انت. المدير مش هيشوفها، هو بس هيديك الصلاحيات.';
  };
  window.regBack = function () { showLock('login'); };
  window.regSubmit = function () {
    var u = $('rg-user').value.trim(), p = $('rg-pass').value, p2 = $('rg-pass2').value;
    if (u.length < 3) { showErr('reg-error', 'اسم المستخدم لازم يكون 3 حروف على الأقل'); return; }
    if (p.length < 4) { showErr('reg-error', 'كلمة السر لازم تكون 4 حروف أو أرقام على الأقل'); return; }
    if (p !== p2) { showErr('reg-error', 'كلمتا السر مش متطابقتين'); return; }
    var salt = randomSalt();
    if (regMode === 'new') {
      if (findUser(u)) { showErr('reg-error', 'اسم المستخدم ده موجود بالفعل، اختار اسم تاني'); return; }
      sha256(u + ':' + salt + ':' + p).then(function (h) {
        var arr = getUsers(); arr.push({ u: u, salt: salt, h: h, role: 'pending', created: new Date().toISOString() }); saveUsers(arr);
        showLock('login'); showErr('login-error', '');
        var e = $('login-error'); e.textContent = 'اتسجل طلبك ✅ استنى المدير يديك الصلاحيات وبعدها ادخل.'; e.style.display = 'block'; e.style.background = '#e4f6ee'; e.style.color = '#1b7a55';
      });
    } else {
      var rec = findUser(regUser); if (!rec || !rec.reset) { showErr('reg-error', 'الحساب ده مش مفعّل لإعادة التعيين'); return; }
      sha256(regUser + ':' + salt + ':' + p).then(function (h) {
        var arr = getUsers(); arr.forEach(function (r) { if (r.u === regUser) { r.salt = salt; r.h = h; delete r.reset; } }); saveUsers(arr);
        sessionStorage.setItem('bl_current', regUser); unlock();
      });
    }
  };
  window.doLogin = function () {
    var users = getUsers(); if (!users.length) { showLock('setup'); return; }
    var u = $('li-user').value.trim(), p = $('li-pass').value, rec = findUser(u);
    var e = $('login-error'); e.style.background = ''; e.style.color = '';
    if (!rec) { showErr('login-error', 'اسم المستخدم أو كلمة السر غلط'); return; }
    if (rec.reset) { regOpen('reset', u); return; }
    sha256(u + ':' + rec.salt + ':' + p).then(function (h) {
      if (h !== rec.h) { showErr('login-error', 'اسم المستخدم أو كلمة السر غلط'); return; }
      if (rec.role === 'pending') { showErr('login-error', 'حسابك لسه مستني موافقة المدير. ارجع كمان شوية.'); return; }
      showErr('login-error', ''); $('li-pass').value = ''; sessionStorage.setItem('bl_current', u); unlock();
    });
  };

  /* ---- admin screen ---- */

  /* ---- email OTP at sign-up (code sent from the owner's Apps Script, free) ---- */
  var regPend = null, OTP_ERR = { email: 'الإيميل مش مظبوط', rate: 'طلبت كود كتير. جرب بعد ساعة.', wait: 'استنى دقيقة قبل ما تطلب كود تاني.', expired: 'الكود انتهى. دوس «ابعت الكود تاني».', tries: 'محاولات غلط كتير. دوس «ابعت الكود تاني».', bad: 'الكود غلط', none: 'مفيش كود مبعوت. دوس «ابعت الكود تاني».' };
  var origRegOpen = window.regOpen;
  window.regOpen = function (mode, user) {
    origRegOpen(mode, user); regPend = null;
    var w = $('rg-email-wrap'); if (w) w.style.display = mode === 'new' ? '' : 'none';
    var e = $('rg-email'); if (e) e.value = '';
    var o = $('rg-otp'); if (o) o.style.display = 'none';
  };
  var origRegSubmit = window.regSubmit;
  function createPending(verified) {
    var d = regPend; if (!d) return;
    var salt = randomSalt();
    sha256(d.u + ':' + salt + ':' + d.p).then(function (h) {
      var arr = getUsers(); if (findUser(d.u)) { showErr('reg-error', 'اسم المستخدم ده موجود بالفعل'); return; }
      arr.push({ u: d.u, salt: salt, h: h, role: 'pending', email: d.email, emailVerified: !!verified, created: new Date().toISOString() }); saveUsers(arr);
      regPend = null; showLock('login'); showErr('login-error', '');
      var e = $('login-error'); e.style.display = 'block'; e.style.background = '#e4f6ee'; e.style.color = '#1b7a55';
      e.textContent = verified ? 'الإيميل اتأكد ✅ واتسجل طلبك. استنى المدير يديك الصلاحيات وبعدها ادخل.' : 'اتسجل طلبك ✅ (الإيميل لسه متأكدش منه لأن مفيش اتصال). استنى المدير يديك الصلاحيات.';
    });
  }
  function sendCode() {
    window.syncOtp('otpsend', regPend.email, '', function (r) {
      if (r && r.ok && r.sent) { $('rg-otp').style.display = ''; showErr('reg-error', ''); $('rg-code').value = ''; $('rg-code').focus(); return; }
      if (r && r.ok === false && OTP_ERR[r.error]) { showErr('reg-error', OTP_ERR[r.error]); return; }
      createPending(false); // no connection / old script: save as unverified, admin sees the warning
    });
  }
  window.regSubmit = function () {
    if (regMode !== 'new') return origRegSubmit();
    var u = $('rg-user').value.trim(), p = $('rg-pass').value, p2 = $('rg-pass2').value, em = ($('rg-email').value || '').trim().toLowerCase();
    if (u.length < 3) { showErr('reg-error', 'اسم المستخدم لازم يكون 3 حروف على الأقل'); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { showErr('reg-error', 'اكتب إيميل مظبوط'); return; }
    if (p.length < 4) { showErr('reg-error', 'كلمة السر لازم تكون 4 حروف أو أرقام على الأقل'); return; }
    if (p !== p2) { showErr('reg-error', 'كلمتا السر مش متطابقتين'); return; }
    if (findUser(u)) { showErr('reg-error', 'اسم المستخدم ده موجود بالفعل، اختار اسم تاني'); return; }
    regPend = { u: u, p: p, email: em };
    if (window.syncCanOtp && window.syncCanOtp()) sendCode(); else createPending(false);
  };
  window.regResend = function () { if (regPend) sendCode(); };
  window.regVerify = function () {
    if (!regPend) return; var c = ($('rg-code').value || '').trim();
    if (!/^\d{6}$/.test(c)) { showErr('reg-error', 'الكود 6 أرقام'); return; }
    window.syncOtp('otpcheck', regPend.email, c, function (r) {
      if (r && r.ok && r.verified) { createPending(true); return; }
      showErr('reg-error', r && OTP_ERR[r.error] ? OTP_ERR[r.error] : 'مقدرتش أتأكد دلوقتي. جرب تاني.');
    });
  };
  function emailTag(r) { return r.email ? ' · <span dir="ltr">' + esc(r.email) + '</span> ' + (r.emailVerified ? '<span style="color:#1b7a55">✅ متأكد</span>' : '<span style="color:#b07a00">⚠ مش متأكد منه</span>') : ''; }
  function selHtml(id, val, noAdd) { return '<select class="perm-sel" id="' + id + '">' + LV.filter(function (o) { return !(noAdd && o[0] === 'add'); }).map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'; }

  /* ---- admin recovery code (device-local, never touches the data) ---- */
  var LS_REC = 'bokralena_recovery';
  function normCode(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function getRec() { try { return JSON.parse(localStorage.getItem(LS_REC)); } catch (e) { return null; } }
  function newCode() {
    var al = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', a = new Uint8Array(12), o = '';
    crypto.getRandomValues(a);
    for (var i = 0; i < 12; i++) { o += al[a[i] % al.length]; if (i % 4 === 3 && i < 11) o += '-'; }
    return o;
  }
  window.recOpen = function () {
    var ad = getUsers().filter(function (r) { return r.role === 'admin'; })[0];
    $('lock-login').style.display = 'none'; $('lock-setup').style.display = 'none'; $('lock-reg').style.display = 'none'; $('lock-rec').style.display = '';
    $('rc-code').value = ''; $('rc-pass').value = ''; $('rc-pass2').value = '';
    showErr('rec-error', getRec() ? '' : 'الجهاز ده مفيهوش كود استرجاع متعمل قبل كده، فمش هينفع تسترجع من هنا.');
  };
  var recFails = 0, recBlockUntil = 0;
  window.recSubmit = function () {
    var rec = getRec(), code = normCode($('rc-code').value), p = $('rc-pass').value, p2 = $('rc-pass2').value;
    if (!rec) { showErr('rec-error', 'الجهاز ده مفيهوش كود استرجاع متعمل قبل كده'); return; }
    if (Date.now() < recBlockUntil) { showErr('rec-error', 'محاولات غلط كتير، استنى دقيقة وحاول تاني'); return; }
    if (code.length !== 12) { showErr('rec-error', 'الكود 12 حرف ورقم (XXXX-XXXX-XXXX)'); return; }
    if (p.length < 4) { showErr('rec-error', 'كلمة السر لازم تكون 4 حروف أو أرقام على الأقل'); return; }
    if (p !== p2) { showErr('rec-error', 'كلمتا السر مش متطابقتين'); return; }
    sha256('rec:' + rec.salt + ':' + code).then(function (h) {
      if (h !== rec.h) { recFails++; if (recFails >= 5) { recBlockUntil = Date.now() + 60000; recFails = 0; } showErr('rec-error', 'كود الاسترجاع غلط'); return; }
      var arr = getUsers(), ad = arr.filter(function (r) { return r.role === 'admin'; })[0];
      if (!ad) { showErr('rec-error', 'مفيش حساب مدير على الجهاز'); return; }
      var salt = randomSalt();
      sha256(ad.u + ':' + salt + ':' + p).then(function (h2) {
        ad.salt = salt; ad.h = h2; delete ad.reset; saveUsers(arr); recFails = 0;
        sessionStorage.setItem('bl_current', ad.u); unlock();
        alert('تمام. كلمة السر اتغيرت وبياناتك زي ما هي. اسم المدير: ' + ad.u + '\nمن «المستخدمين» اعمل كود استرجاع جديد وسيبه معاك.');
      });
    });
  };
  window.authMakeRecovery = function () {
    if (!isAdmin()) return;
    if (getRec() && !confirm('فيه كود استرجاع قديم. لو عملت جديد القديم هيبطل. كمل؟')) return;
    var code = newCode(), salt = randomSalt();
    sha256('rec:' + salt + ':' + normCode(code)).then(function (h) {
      localStorage.setItem(LS_REC, JSON.stringify({ salt: salt, h: h, at: new Date().toISOString() }));
      renderUsers();
      var b = $('rec-show'); if (b) { b.style.display = ''; b.innerHTML = 'كود الاسترجاع بتاعك (هيظهر مرة واحدة بس، اكتبه على ورقة دلوقتي):<div dir="ltr" style="font-size:24px;font-weight:700;letter-spacing:2px;margin:8px 0">' + code + '</div>احتفظ بالورقة في مكان آمن. أي حد معاه الكود ده يقدر يغير كلمة سر المدير.'; }
    });
  };
  window.authChangeOwn = function () {
    if (!isAdmin()) return;
    var p = prompt('اكتب كلمة السر الجديدة (4 حروف أو أرقام على الأقل):'); if (p === null) return;
    if (p.length < 4) { alert('كلمة السر قصيرة'); return; }
    var p2 = prompt('اكتبها تاني للتأكيد:'); if (p2 !== p) { alert('كلمتا السر مش متطابقتين'); return; }
    var arr = getUsers(), r = findUser(currentUser()), salt = randomSalt();
    sha256(r.u + ':' + salt + ':' + p).then(function (h) {
      arr.forEach(function (x) { if (x.u === r.u) { x.salt = salt; x.h = h; } }); saveUsers(arr); alert('كلمة السر اتغيرت');
    });
  };
  function recBlock() {
    var has = !!getRec();
    return '<div class="ul-card' + (has ? '' : ' pend') + '"><b>كود استرجاع المدير</b> · ' + (has ? 'متعمل ✅' : '<span style="color:#b07a00">لسه متعملش ⚠</span>') +
      '<p class="lock-hint" style="margin:6px 0">لو نسيت كلمة سر المدير، الكود ده بس هو اللي يرجعهالك من غير ما تتمسح أي بيانات. اعمله مرة واكتبه على ورقة.</p>' +
      '<div id="rec-show" class="note" style="display:none"></div>' +
      '<div class="row"><button class="btn btn-primary btn-sm" onclick="authMakeRecovery()">' + (has ? 'اعمل كود جديد' : 'اعمل كود استرجاع') + '</button>' +
      '<button class="btn btn-ghost btn-sm" onclick="authChangeOwn()">غيّر كلمة سري</button></div></div>';
  }

  function actBlock() {
    var l; try { l = JSON.parse(localStorage.getItem(LS_ACT)) || []; } catch (e) { l = []; }
    var last = {}; l.forEach(function (x) { if (x.e === 'دخول') last[x.u] = x.t; });
    var h = '<div class="ul-card"><b>مين فتح البرنامج</b><p class="lock-hint" style="margin:6px 0">سجل دخول المستخدمين على الجهاز ده. لو الربط بالشيت شغال بيتسجل كمان في شيت «سجل الدخول» من كل الأجهزة، والتعديلات (مين أضاف/عدّل/مسح) في شيت «السجل».</p>';
    var us = Object.keys(last);
    if (us.length) h += '<div class="row">' + us.map(function (n) { return '<span><b>' + esc(n) + '</b>: آخر دخول ' + new Date(last[n]).toLocaleString('ar-EG') + '</span>'; }).join('') + '</div>';
    var rec = l.slice(-15).reverse();
    h += rec.length ? '<table style="width:100%;font-size:13px"><tr><th>الوقت</th><th>المستخدم</th><th>الحدث</th></tr>' + rec.map(function (x) { return '<tr><td>' + new Date(x.t).toLocaleString('ar-EG') + '</td><td>' + esc(x.u) + '</td><td>' + esc(x.e) + '</td></tr>'; }).join('') + '</table>' : '<p class="lock-hint">لسه مفيش دخول متسجل.</p>';
    return h + '</div>';
  }
  function renderUsers() {
    var host = $('auth-card'); if (!host) return;
    if (!isAdmin()) { host.innerHTML = ''; return; }
    var arr = getUsers(), html = '', pend = arr.filter(function (r) { return r.role === 'pending'; }).length;
    html += '<h2>المستخدمين والصلاحيات</h2><p class="lock-hint" style="margin:0 0 8px">كل واحد بيعمل حسابه وكلمة سره بنفسه من شاشة الدخول. إنت بس بتديله الصلاحيات هنا، ومش بتشوف كلمات السر. ' + (pend ? '<b style="color:#b07a00">فيه ' + pend + ' طلب مستني موافقتك.</b>' : '') + '</p>';
    arr.forEach(function (r, i) {
      if (r.role === 'admin') { html += '<div class="ul-card"><b>' + esc(r.u) + '</b> · مدير (كل الصلاحيات)' + (r.u === currentUser() ? ' · ده حسابك' : '') + '</div>'; return; }
      var p = perms(r), isP = r.role === 'pending';
      html += '<div class="ul-card' + (isP ? ' pend' : '') + '"><b>' + esc(r.u) + '</b>' + emailTag(r) + ' · ' + (isP ? 'مستني موافقة' : (r.reset ? 'مستني يختار كلمة سر جديدة' : 'مستخدم')) +
        '<div class="row"><span>المتطوعين</span>' + selHtml('pv' + i, p.vol) + '<span>المستفيدين</span>' + selHtml('pb' + i, p.ben) + '<span>المساعدات</span>' + selHtml('pa' + i, p.aid, true) +
        '<label style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="pk' + i + '"' + (p.backup ? ' checked' : '') + '> النسخ الاحتياطي والتصدير</label></div>' +
        '<div class="row"><button class="btn btn-primary btn-sm" onclick="authSave(' + i + ')">' + (isP ? 'موافقة وحفظ الصلاحيات' : 'حفظ الصلاحيات') + '</button>' +
        (isP ? '' : '<button class="btn btn-ghost btn-sm" onclick="authReset(' + i + ')">إعادة تعيين كلمة السر</button>') +
        '<button class="btn btn-ghost btn-sm" onclick="authViewer(' + i + ')">مشاهد: يشوف المستفيدين بس</button>' +
        '<button class="btn btn-ghost btn-sm" onclick="authAddOnly(' + i + ')">تسجيل فقط (يضيف من غير ما يشوف)</button>' +
        '<button class="btn btn-danger btn-sm" onclick="authDel(' + i + ')">مسح</button></div></div>';
    });
    if (arr.length === 1) html += '<p class="lock-hint">لسه مفيش مستخدمين تانيين. خليهم يدوسوا «مستخدم جديد؟» في شاشة الدخول.</p>';
    var keep = $('rec-show') && $('rec-show').style.display !== 'none' ? $('rec-show').innerHTML : '';
    host.innerHTML = html + recBlock() + actBlock();
    if (keep) { var rs = $('rec-show'); rs.innerHTML = keep; rs.style.display = ''; }
  }
  window.renderUsers = renderUsers;
  window.authSave = function (i) {
    if (!isAdmin()) return; var arr = getUsers(), r = arr[i]; if (!r || r.role === 'admin') return;
    if (r.role === 'pending' && r.email && !r.emailVerified && !confirm('الإيميل بتاع "' + r.u + '" لسه متأكدش منه. تفعّل الحساب برضه؟')) return;
    r.perms = { vol: $('pv' + i).value, ben: $('pb' + i).value, aid: $('pa' + i).value, backup: $('pk' + i).checked };
    if (r.role === 'pending') r.role = 'user';
    saveUsers(arr); renderUsers(); alert('اتحفظت صلاحيات ' + r.u);
  };
  window.authAddOnly = function (i) {
    if (!isAdmin()) return; var arr = getUsers(), r = arr[i]; if (!r || r.role === 'admin') return;
    if (r.role === 'pending' && r.email && !r.emailVerified && !confirm('الإيميل بتاع "' + r.u + '" لسه متأكدش منه. تفعّل الحساب برضه؟')) return;
    r.perms = { vol: 'add', ben: 'add', aid: 'none', backup: false };
    if (r.role === 'pending') r.role = 'user';
    saveUsers(arr); renderUsers(); alert(r.u + ' بقى يسجل متطوعين ومستفيدين جداد بس، ومش بيشوف أي قوايم أو بيانات تانية');
  };
  window.authViewer = function (i) {
    if (!isAdmin()) return; var arr = getUsers(), r = arr[i]; if (!r || r.role === 'admin') return;
    r.perms = { vol: 'none', ben: 'view', aid: 'none', backup: false };
    if (r.role === 'pending') r.role = 'user';
    saveUsers(arr); renderUsers(); alert(r.u + ' بقى يشوف المستفيدين بس (من غير تعديل ولا أي حاجة تانية)');
  };
  window.authReset = function (i) {
    if (!isAdmin()) return; var arr = getUsers(), r = arr[i]; if (!r) return;
    if (!confirm('هيتمسح كلمة سر "' + r.u + '" ويختار هو كلمة جديدة أول ما يدخل. كمل؟')) return;
    r.reset = true; delete r.h; delete r.salt; saveUsers(arr); renderUsers();
  };
  window.authDel = function (i) {
    if (!isAdmin()) return; var arr = getUsers(), r = arr[i]; if (!r || r.role === 'admin') return;
    if (!confirm('متأكد إنك عايز تمسح "' + r.u + '"؟')) return; arr.splice(i, 1); saveUsers(arr); renderUsers();
  };
  function buildAdmin() {
    var pg = $('page-users'); if (!pg) return;
    pg.querySelectorAll('.card').forEach(function (c) { if (c.id !== 'sync-card') c.style.display = 'none'; });
    var n = pg.querySelector('.note'); if (n) n.style.display = 'none';
    var card = document.createElement('div'); card.className = 'card'; card.id = 'auth-card'; pg.insertBefore(card, pg.firstChild);
    var note = document.createElement('div'); note.className = 'note';
    note.innerHTML = 'الحسابات متخزنة على كل جهاز لوحده. اللي هيدخل من جهاز تاني لازم يعمل حسابه على الجهاز ده، وإنت تديله الصلاحيات على نفس الجهاز.';
    pg.insertBefore(note, card.nextSibling);
  }
  /* ---- faint logo watermark behind the beneficiaries table and reports (screen + print) ---- */
  function watermark() {
    var im = document.querySelector('.lock-card img'); if (!im || !im.src) return;
    document.documentElement.style.setProperty('--wm-logo', 'url("' + im.src + '")');
    var s = document.createElement('style');
    s.textContent =
      '#page-ben .table-scroll,#page-rep .table-scroll,#page-rep #rep-sumtbl{background:linear-gradient(rgba(255,255,255,.945),rgba(255,255,255,.945)),var(--wm-logo) center center/min(300px,70%) no-repeat;border-radius:10px}' +
      '#page-ben .table-scroll td,#page-rep .table-scroll td{background:transparent}' +
      '@media print{body.printing #print-area::before{content:"";position:fixed;left:0;top:0;right:0;bottom:0;z-index:-1;background:var(--wm-logo) center center/55% no-repeat;opacity:.07;-webkit-print-color-adjust:exact;print-color-adjust:exact}}';
    document.head.appendChild(s);
  }
  function init() { watermark(); buildLock(); buildAdmin(); if (sessionStorage.getItem('bl_unlocked')) { renderUsers(); applyPerms(); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
