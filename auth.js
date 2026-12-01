/* Bokra Lena registry - in-app accounts: users register themselves, admin only grants permissions. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var PAGES = { vol: 'المتطوعين', ben: 'المستفيدين', aid: 'المساعدات' };
  var LV = [['none', 'بدون'], ['view', 'عرض فقط'], ['edit', 'عرض وتعديل']];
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
    '.ul-card{border:1px solid #dcebe9;border-radius:12px;padding:10px;margin:8px 0;background:#fbfdfd}.ul-card .row span{width:auto;margin:0}.ul-card .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0}' +
    '.ul-card b{color:#1f8a82}.pend{background:#fff7e0;border-color:#f0d78a}';
  document.head.appendChild(st);

  /* ---- apply permissions to the UI ---- */
  function guard(name, key, need) {
    var f = window[name]; if (typeof f !== 'function' || f.__g) return;
    var w = function () {
      var p = me(), ok = key === 'backup' ? p.backup : (need === 'edit' ? p[key] === 'edit' : p[key] !== 'none');
      if (!ok) { alert('مفيش عندك صلاحية للحاجة دي'); return; }
      return f.apply(this, arguments);
    };
    w.__g = 1; window[name] = w;
  }
  function applyPerms() {
    var p = me();
    ['vol', 'ben', 'aid'].forEach(function (k) {
      document.body.classList.toggle('ro-' + k, p[k] === 'view');
      if (k === 'aid') document.body.classList.toggle('no-aid', p[k] === 'none');
      var t = $('tab-' + k); if (t) t.style.display = p[k] === 'none' ? 'none' : '';
    });
    document.body.classList.toggle('no-backup', !p.backup);
    var tb = $('tab-backup'); if (tb) tb.style.display = p.backup ? '' : 'none';
    [['saveVol', 'vol'], ['delVol', 'vol'], ['saveBen', 'ben'], ['delBen', 'ben'], ['saveAid', 'aid'], ['delAid', 'aid'], ['editVol', 'vol'], ['editBen', 'ben'], ['editAid', 'aid']].forEach(function (a) { guard(a[0], a[1], 'edit'); });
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
  window.unlock = function () { origUnlock(); applyPerms(); renderUsers(); setTimeout(applyPerms, 600); };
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
      '<label>كلمة السر</label><input id="rg-pass" type="password" autocomplete="new-password" placeholder="4 حروف أو أرقام على الأقل">' +
      '<label>تأكيد كلمة السر</label><input id="rg-pass2" type="password" autocomplete="new-password" placeholder="اكتبها تاني"></div>' +
      '<button class="btn btn-primary" onclick="regSubmit()">حفظ</button><p class="lock-hint"><a href="#" onclick="regBack();return false">رجوع لتسجيل الدخول</a></p>';
    card.appendChild(d);
    var li = $('lock-login');
    if (li) { var p = document.createElement('p'); p.className = 'lock-hint'; p.innerHTML = '<b>مستخدم جديد؟</b> <a href="#" onclick="regOpen(\'new\');return false">اعمل حسابك من هنا</a>'; li.appendChild(p); }
    var main = $('page-vol'); if (main) { var n = document.createElement('div'); n.id = 'no-perm'; n.className = 'note'; n.style.display = 'none'; n.textContent = 'حسابك لسه ملوش صلاحيات. اطلب من المدير يديك الصلاحية.'; main.parentNode.insertBefore(n, main); }
  }
  var origShowLock = window.showLock;
  window.showLock = function (mode) { origShowLock(mode); var r = $('lock-reg'); if (r) r.style.display = 'none'; };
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
        var e = $('login-error'); e.textContent = 'اتسجل طلبك ✅ استنى المدير يديك الصلاحيات وبعدها ادخل.'; e.style.display = ''; e.style.background = '#e4f6ee'; e.style.color = '#1b7a55';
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
  function selHtml(id, val) { return '<select class="perm-sel" id="' + id + '">' + LV.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'; }
  function renderUsers() {
    var host = $('auth-card'); if (!host) return;
    if (!isAdmin()) { host.innerHTML = ''; return; }
    var arr = getUsers(), html = '', pend = arr.filter(function (r) { return r.role === 'pending'; }).length;
    html += '<h2>المستخدمين والصلاحيات</h2><p class="lock-hint" style="margin:0 0 8px">كل واحد بيعمل حسابه وكلمة سره بنفسه من شاشة الدخول. إنت بس بتديله الصلاحيات هنا، ومش بتشوف كلمات السر. ' + (pend ? '<b style="color:#b07a00">فيه ' + pend + ' طلب مستني موافقتك.</b>' : '') + '</p>';
    arr.forEach(function (r, i) {
      if (r.role === 'admin') { html += '<div class="ul-card"><b>' + esc(r.u) + '</b> · مدير (كل الصلاحيات)' + (r.u === currentUser() ? ' · ده حسابك' : '') + '</div>'; return; }
      var p = perms(r), isP = r.role === 'pending';
      html += '<div class="ul-card' + (isP ? ' pend' : '') + '"><b>' + esc(r.u) + '</b> · ' + (isP ? 'مستني موافقة' : (r.reset ? 'مستني يختار كلمة سر جديدة' : 'مستخدم')) +
        '<div class="row"><span>المتطوعين</span>' + selHtml('pv' + i, p.vol) + '<span>المستفيدين</span>' + selHtml('pb' + i, p.ben) + '<span>المساعدات</span>' + selHtml('pa' + i, p.aid) +
        '<label style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="pk' + i + '"' + (p.backup ? ' checked' : '') + '> النسخ الاحتياطي والتصدير</label></div>' +
        '<div class="row"><button class="btn btn-primary btn-sm" onclick="authSave(' + i + ')">' + (isP ? 'موافقة وحفظ الصلاحيات' : 'حفظ الصلاحيات') + '</button>' +
        (isP ? '' : '<button class="btn btn-ghost btn-sm" onclick="authReset(' + i + ')">إعادة تعيين كلمة السر</button>') +
        '<button class="btn btn-ghost btn-sm" onclick="authViewer(' + i + ')">مشاهد: يشوف المستفيدين بس</button>' +
        '<button class="btn btn-danger btn-sm" onclick="authDel(' + i + ')">مسح</button></div></div>';
    });
    if (arr.length === 1) html += '<p class="lock-hint">لسه مفيش مستخدمين تانيين. خليهم يدوسوا «مستخدم جديد؟» في شاشة الدخول.</p>';
    host.innerHTML = html;
  }
  window.renderUsers = renderUsers;
  window.authSave = function (i) {
    if (!isAdmin()) return; var arr = getUsers(), r = arr[i]; if (!r || r.role === 'admin') return;
    r.perms = { vol: $('pv' + i).value, ben: $('pb' + i).value, aid: $('pa' + i).value, backup: $('pk' + i).checked };
    if (r.role === 'pending') r.role = 'user';
    saveUsers(arr); renderUsers(); alert('اتحفظت صلاحيات ' + r.u);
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
  function init() { buildLock(); buildAdmin(); if (sessionStorage.getItem('bl_unlocked')) { renderUsers(); applyPerms(); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
