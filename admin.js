/* حضور قشطة ورز بلبن — admin */
(function () {
  'use strict';
  var SB = 'https://rugabyiqwftprwyviixj.supabase.co';
  var KEY = 'sb_publishable_mtUlQfqLcpEufOnhtjpJWw_rZltHi87';
  var T = null, BR = [];
  var APP_URL = 'https://qeshta-eg.github.io/attendance/';

  function $(id) { return document.getElementById(id); }
  function rpc(fn, args) {
    return fetch(SB + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { 'apikey': KEY, 'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(args || {})
    }).then(function (r) { return r.json(); });
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hm(ts) { if (!ts) return '—'; var d = new Date(ts); return d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function money(v) { return v == null ? '—' : Number(v).toLocaleString('ar-EG'); }
  function newPin() { var a = new Uint32Array(1); crypto.getRandomValues(a); return String(100000 + (a[0] % 900000)); }
  function cleanPhone(v) { var n = String(v || '').replace(/\D/g, ''); if (n.slice(0,2)==='00') n=n.slice(2); if (n.slice(0,2)==='01') n='2'+n; return n; }
  function waLink(phone, name, username, pin) {
    var text = 'أهلاً ' + name + '، دي بيانات دخولك على تطبيق الحضور والانصراف:\n\nاليوزر: ' + username + '\nالباسورد: ' + pin + '\nرابط التطبيق: ' + APP_URL;
    return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(text);
  }
  function coordsFromMaps(raw) {
    var u; try { u = new URL(raw); } catch(e) { return null; }
    if (!/(^|\.)google\.[^/]+$|^maps\.app\.goo\.gl$|^goo\.gl$/.test(u.hostname)) return null;
    var candidates = [u.searchParams.get('q'),u.searchParams.get('query'),u.searchParams.get('ll')];
    var m = u.href.match(/@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/) || u.href.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/);
    if (m) return [+m[1],+m[2]];
    for (var i=0;i<candidates.length;i++) { if (!candidates[i]) continue; var c=candidates[i].match(/^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/); if(c) return [+c[1],+c[2]]; }
    return null;
  }

  function token() {
    return localStorage.getItem('mol-dash') || localStorage.getItem('at-admin') || '';
  }

  function start() {
    T = token();
    if (!T) return gate();
    rpc('at_admin_staff_list', { p_token: T }).then(function (r) {
      if (!r || !r.ok) return gate();
      $('gate').classList.add('hide'); $('app').classList.remove('hide'); $('btn-logout').classList.remove('hide');
      loadBranches().then(function () { loadReport(); loadStaff(); restoreTab(); });
    }).catch(gate);
  }

  function showGateMode(mode) {
    var lc = $('login-card');
    if (lc) lc.classList.toggle('hide', mode === 'setup');
    var su = $('setup');
    if (su) su.classList.toggle('hide', mode !== 'setup');
  }

  function gate() {
    $('gate').classList.remove('hide'); $('app').classList.add('hide');
    $('sub').textContent = 'محتاج تسجيل دخول';
    showGateMode('login');
    // No bootstrap probe here: the endpoint reports validation errors for blank
    // input even when an administrator exists. Default to login; first-run users
    // can explicitly switch to setup, whose server response guards duplicates.
  }

  var ssEl = $('show-setup');
  if (ssEl) ssEl.addEventListener('click', function () { showGateMode('setup'); $('su-msg').textContent = ''; });
  var slEl = $('show-login');
  if (slEl) slEl.addEventListener('click', function () { showGateMode('login'); $('gerr').textContent = ''; });

  $('su-btn').addEventListener('click', function () {
    var u = $('su-user').value.trim(), p = $('su-pin').value.trim(), n = $('su-name').value.trim();
    $('su-msg').textContent = 'بنعمل الحساب...';
    rpc('at_bootstrap', { p_username: u, p_pin: p, p_name: n }).then(function (r) {
      if (!r || !r.ok) { if (r && r.error === 'already') { showGateMode('login'); $('gerr').textContent = 'في حساب مسؤول بالفعل. سجّل دخولك.'; } else { $('su-msg').textContent = 'مش اتعمل. تأكد من اليوزر والباسورد (٤ أرقام على الأقل).'; } return; }
      $('su-msg').textContent = '';
      rpc('at_login', { p_username: u, p_pin: p }).then(function (l) {
        if (l && l.ok) { localStorage.setItem('at-admin', l.token); start(); }
      });
    });
  });

  $('gbtn').addEventListener('click', function () {
    var u = $('gu').value.trim(), p = $('gp').value.trim();
    $('gerr').textContent = '';
    rpc('at_login', { p_username: u, p_pin: p }).then(function (r) {
      if (!r || !r.ok) { $('gerr').textContent = 'اليوزر أو الباسورد غلط.'; return; }
      if (r.role !== 'manager') { $('gerr').textContent = 'الحساب ده مش مسؤول.'; return; }
      localStorage.setItem('at-admin', r.token);
      start();
    });
  });
  $('btn-logout').addEventListener('click', function () {
    localStorage.removeItem('at-admin'); localStorage.removeItem('mol-dash'); location.reload();
  });

  function showTab(k, updateUrl) {
    if (['report','staff','pay','branch'].indexOf(k) < 0) k = 'report';
    document.querySelectorAll('.tab').forEach(function (t) {
      var active = t.dataset.tab === k; t.classList.toggle('on', active); $('tab-' + t.dataset.tab).classList.toggle('hide', !active);
    });
    if (updateUrl && location.hash !== '#' + k) history.replaceState(null, '', location.pathname + location.search + '#' + k);
  }
  function restoreTab() { showTab((location.hash || '#report').slice(1), false); }
  document.querySelectorAll('.tab').forEach(function (t) { t.addEventListener('click', function () { showTab(t.dataset.tab, true); }); });
  window.addEventListener('hashchange', restoreTab);

  /* ---------- branches ---------- */
  function loadBranches() {
    return rpc('at_admin_branch_list', { p_token: T }).then(function (r) {
      BR = (r && r.branches) || [];
      var sel = $('r-branch');
      sel.innerHTML = '<option value="">كل الفروع</option>' + BR.map(function (b) {
        return '<option value="' + esc(b.branch_key) + '">' + esc(b.name) + '</option>';
      }).join('');
      renderBranches();
    });
  }

  function renderBranches() {
    $('b-list').innerHTML = BR.map(function (b) {
      return '<div class="card" data-b="' + esc(b.branch_key) + '">' +
        '<div class="flex" style="justify-content:space-between"><h3 style="margin:0">' + esc(b.name) + ' <span class="pill p-ok">' + (b.brand === 'rz' ? 'رز بلبن' : 'قشطة') + '</span></h3>' +
        '<span class="muted">' + (b.staff || 0) + ' موظف</span></div>' +
        '<div class="grid" style="margin-top:10px">' +
        '<div><label class="muted">اسم الفرع</label><input class="b-name" value="' + esc(b.name || '') + '"></div>' +
        '<div><label class="muted">رابط Google Maps</label><input class="b-maplink" type="url" placeholder="الصق رابط الموقع من خرائط Google"><button type="button" class="btn sm ghost b-parse">استخراج الإحداثيات</button><span class="muted b-mapmsg"></span></div>' +
        '<div><label class="muted">خط العرض</label><input class="b-lat" value="' + (b.lat == null ? '' : b.lat) + '"></div>' +
        '<div><label class="muted">خط الطول</label><input class="b-lon" value="' + (b.lon == null ? '' : b.lon) + '"></div>' +
        '<div><label class="muted">النطاق (متر)</label><input class="b-rad" type="number" value="' + (b.radius_m || 150) + '"></div>' +
        '<div><label class="muted">بداية الشغل</label><input class="b-start" type="time" value="' + (b.work_start || '12:00').slice(0, 5) + '"></div>' +
        '<div><label class="muted">البراند</label><select class="b-brand"><option value="qeshta"' + (b.brand !== 'rz' ? ' selected' : '') + '>قشطة</option><option value="rz"' + (b.brand === 'rz' ? ' selected' : '') + '>رز بلبن</option></select></div>' +
        '<div><label class="muted">خصم مشتريات الموظف %</label><input class="b-pct" type="number" min="0" max="100" step="0.5" value="' + (b.purchase_pct == null ? 10 : b.purchase_pct) + '"></div>' +
        '</div>' +
        '<div class="flex" style="margin-top:10px">' +
        '<button class="btn sm b-here">موقعي الحالي</button>' +
        '<a class="btn sm ghost b-mapopen" target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + encodeURIComponent((b.lat == null ? '' : b.lat) + ',' + (b.lon == null ? '' : b.lon)) + '">فتح على Google Maps</a>' +
        '<button class="btn sm ghost b-save">حفظ</button>' +
        '<span class="muted b-msg"></span></div></div>';
    }).join('');
    document.querySelectorAll('#b-list .card').forEach(function (c) {
      var k = c.dataset.b;
      c.querySelector('.b-parse').onclick = function () {
        var pt = coordsFromMaps(c.querySelector('.b-maplink').value.trim()), msg = c.querySelector('.b-mapmsg');
        if (!pt) { var shortLink = /maps\.app\.goo\.gl|goo\.gl/i.test(c.querySelector('.b-maplink').value); msg.textContent = shortLink ? 'الرابط مختصر. الصق رابط Google Maps الكامل اللي فيه الإحداثيات، أو استخدم «موقعي الحالي».' : 'الرابط لازم يكون رابط Google Maps كامل وفيه الإحداثيات. افتح مشاركة الموقع واختار نسخ الرابط الكامل.'; return; }
        c.querySelector('.b-lat').value = pt[0].toFixed(6); c.querySelector('.b-lon').value = pt[1].toFixed(6);
        c.querySelector('.b-mapopen').href = 'https://www.google.com/maps?q=' + pt[0] + ',' + pt[1];
        msg.textContent = 'تم استخراج الموقع، راجعه على الخريطة قبل الحفظ.';
      };
      c.querySelector('.b-here').onclick = function () {
        var m = c.querySelector('.b-msg'); m.textContent = 'بنجيب موقعك...';
        navigator.geolocation.getCurrentPosition(function (p) {
          c.querySelector('.b-lat').value = p.coords.latitude.toFixed(6);
          c.querySelector('.b-lon').value = p.coords.longitude.toFixed(6);
          m.textContent = 'دقة ' + Math.round(p.coords.accuracy) + ' م';
        }, function () { m.textContent = 'مش قادرين نجيب الموقع'; }, { enableHighAccuracy: true, timeout: 20000 });
      };
      c.querySelector('.b-save').onclick = function () {
        var m = c.querySelector('.b-msg');
        rpc('at_admin_branch_save', {
          p_token: T, p_branch: k,
          p_lat: parseFloat(c.querySelector('.b-lat').value) || null,
          p_lon: parseFloat(c.querySelector('.b-lon').value) || null,
          p_radius: parseInt(c.querySelector('.b-rad').value, 10) || 150,
          p_start: c.querySelector('.b-start').value || null,
          p_grace: 15, p_name: c.querySelector('.b-name').value.trim(), p_brand: c.querySelector('.b-brand').value,
          p_purchase_pct: parseFloat(c.querySelector('.b-pct').value) || 0
        }).then(function (r) {
          m.textContent = r && r.ok ? 'اتحفظ' : 'مش اتحفظ';
          loadBranches();
        });
      };
    });
  }

  /* ---------- report ---------- */
  $('r-day').value = today();
  $('r-refresh').addEventListener('click', loadReport);
  $('r-branch').addEventListener('change', loadReport);

  function loadReport() {
    var day = $('r-day').value || today(), br = $('r-branch').value || null;
    $('sub').textContent = 'تقرير ' + day;
    rpc('at_admin_report', { p_token: T, p_from: day, p_to: day, p_branch: br }).then(function (r) {
      var rows = (r && r.rows) || [];
      var present = rows.filter(function (x) { return x.first_in; }).length;
      var missing = rows.filter(function (x) { return x.first_in && !x.last_out; }).length;
      var absent = rows.filter(function (x) { return !x.first_in; }).length;
      var approx = rows.reduce(function (a, x) { return a + (x.approx || 0); }, 0);
      $('r-tiles').innerHTML =
        tile(present, 'حضروا') + tile(missing, 'نسيو الانصراف') + tile(absent, 'ماغيروش') + tile(approx, 'تسجيلات بموقع تقديري');
      var tb = $('r-table').querySelector('tbody');
      tb.innerHTML = rows.map(function (x) {
        var hrs = '—';
        if (x.first_in && x.last_out) hrs = ((new Date(x.last_out) - new Date(x.first_in)) / 3600000).toFixed(1);
        var tags = '';
        if (x.first_in && !x.last_out) tags += '<span class="pill p-bad">مفيش انصراف</span>';
        if (!x.first_in) tags += '<span class="pill p-warn">غايب</span>';
        if (x.approx) tags += '<span class="pill p-warn">موقع تقديري ×' + x.approx + '</span>';
        if (x.nobio) tags += '<span class="pill p-warn">بدون بصمة ×' + x.nobio + '</span>';
        if (x.offl) tags += '<span class="pill p-warn">أوفلاين ×' + x.offl + '</span>';
        if (x.manual) tags += '<span class="pill p-warn">يدوي ×' + x.manual + '</span>';
        return '<tr><td>' + esc(x.name) + '</td><td>' + esc(x.branch_name || x.branch_key) + '</td>' +
          '<td class="num">' + hm(x.first_in) + '</td><td class="num">' + hm(x.last_out) + '</td>' +
          '<td class="num">' + hrs + '</td><td>' + (tags || '<span class="pill p-ok">تمام</span>') + '</td></tr>';
      }).join('') || '<tr><td colspan="6" class="muted">مفيش بيانات</td></tr>';
    });

    rpc('at_admin_punches', { p_token: T, p_day: day, p_branch: br }).then(function (r) {
      var ps = (r && r.punches) || [];
      var tb = $('p-table').querySelector('tbody');
      tb.innerHTML = ps.map(function (p) {
        var img = p.photo ? '<img class="face sm" src="' + p.photo + '" alt="">' : '<span class="muted">—</span>';
        var tags = '';
        if (p.geo && p.geo !== 'inside') tags += '<span class="pill p-warn">تقديري</span>';
        if (p.offline) tags += '<span class="pill p-warn">أوفلاين</span>';
        if (!p.bio) tags += '<span class="pill p-warn">بدون بصمة</span>';
        if (p.source === 'manual') tags += '<span class="pill p-warn">يدوي</span>';
        return '<tr><td class="num">' + hm(p.ts) + '</td><td>' + esc(p.name) + '</td>' +
          '<td>' + (p.kind === 'in' ? 'حضور' : 'انصراف') + '</td>' +
          '<td>' + img + '</td><td class="num">' + (p.dist == null ? '—' : p.dist + ' م') + '</td>' +
          '<td class="num">' + (p.acc == null ? '—' : '±' + p.acc + ' م') + '</td><td>' + (tags || '—') + '</td></tr>';
      }).join('') || '<tr><td colspan="7" class="muted">مفيش تسجيلات النهاردة</td></tr>';
    });
  }
  function tile(n, l) { return '<div class="tile"><div class="n">' + n + '</div><div class="l">' + l + '</div></div>'; }


  /* ---------- payroll ---------- */
  function monthVal() {
    if (!$('p-month').value) {
      var d = new Date();
      $('p-month').value = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2);
    }
    return $('p-month').value + '-01';
  }
  $('p-refresh').addEventListener('click', loadPayroll);
  $('p-export').addEventListener('click', exportPayrollXlsx);
  $('p-savediv').addEventListener('click', function () {
    rpc('at_admin_setting_save', { p_token: T, p_key: 'day_divisor', p_value: String(parseInt($('p-div').value, 10) || 30) })
      .then(function () { loadPayroll(); });
  });

  function loadPayroll() {
    var m = monthVal();
    rpc('at_admin_payroll', { p_token: T, p_month: m }).then(function (r) {
      if (!r || !r.ok) return;
      $('p-div').value = r.day_divisor || 30;
      var rows = r.rows || [];
      var tb = $('p-table').querySelector('tbody');
      tb.innerHTML = rows.map(function (x) {
        var div = x.day_divisor || r.day_divisor || 30;
        var sh = Number(x.shift_hours) || 10;
        var sal = Number(x.salary) || 0;
        var daily = sal / div, hourly = daily / sh;
        var absenceCost = (x.absence || 0) * daily;
        var diff = (x.ot_hours || 0) - (x.late_hours || 0);
        var diffPay = diff >= 0 ? diff * hourly : (x.late_policy === 'deduct' ? diff * hourly : 0);
        var net = sal - absenceCost + diffPay - (x.advances || 0) - (x.purchases || 0) + (x.bonus || 0);
        var diffTxt = (diff >= 0 ? '+' : '') + diff.toFixed(2) + ' س';
        return '<tr><td>' + esc(x.name) + '</td>' +
          '<td class="num">' + (x.attended || 0) + '</td>' +
          '<td class="num">' + (x.absence || 0) + '</td>' +
          '<td class="num">' + (x.leave || 0) + '</td>' +
          '<td class="num">' + (x.late_hours || 0) + '</td>' +
          '<td class="num">' + (x.ot_hours || 0) + '</td>' +
          '<td class="num">' + money(x.salary) + '</td>' +
          '<td class="num">' + money(Math.round(absenceCost)) + '</td>' +
          '<td class="num">' + diffTxt + ' (' + money(Math.round(diffPay)) + ')</td>' +
          '<td class="num">' + money(x.advances) + '</td>' +
          '<td class="num">' + money(x.purchases) + '</td>' +
          '<td class="num" style="font-weight:900;color:#ffe9a8">' + money(Math.round(net)) + '</td>' +
          '<td><button class="btn ghost sm p-add" data-id="' + x.staff_id + '" data-name="' + esc(x.name) + '">سلفة</button></td></tr>';
      }).join('') || '<tr><td colspan="13" class="muted">مفيش موظفين</td></tr>';
      document.querySelectorAll('.p-add').forEach(function (b) {
        b.onclick = function () { addPay(b.dataset.id, b.dataset.name); };
      });
    });
    rpc('at_admin_pay_list', { p_token: T, p_month: m }).then(function (r) {
      var items = (r && r.items) || [];
      $('p-items').innerHTML = items.length ? items.map(function (y) {
        return '<div class="row" style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid rgba(216,178,106,.12)">' +
          '<span>' + esc(y.name) + ' · ' + (y.kind === 'purchase' ? 'مشتريات' : y.kind === 'bonus' ? 'حافز' : 'سلفة') + (y.note ? ' · ' + esc(y.note) : '') + '</span>' +
          '<span class="num">' + money(y.amount) + ' <button class="btn danger sm p-del" data-id="' + y.id + '">حذف</button></span></div>';
      }).join('') : '<div class="muted">مفيش حركات الشهر ده</div>';
      document.querySelectorAll('.p-del').forEach(function (b) {
        b.onclick = function () {
          rpc('at_admin_pay_del', { p_token: T, p_id: Number(b.dataset.id) }).then(loadPayroll);
        };
      });
    });
    renderPurchases();
  }


  function renderPurchases() {
    rpc('at_admin_purchase_report', { p_token: T, p_month: monthVal() }).then(function (r) {
      if (!r || !r.ok) return;
      var bs = (r.branches || []).filter(function (x) { return Number(x.cnt) > 0; });
      var anchor = $('p-items') ? $('p-items').closest('.card') : null;
      if (!anchor) return;
      var host = $('p-purch');
      if (!host) { host = document.createElement('div'); host.id = 'p-purch'; host.className = 'card'; anchor.insertAdjacentElement('afterend', host); }
      if (!bs.length) { host.innerHTML = '<h3>مشتريات الموظفين في الشهر</h3><div class="muted">مفيش مشتريات الشهر ده</div>'; return; }
      var tot = bs.reduce(function (a, x) { a.g += Number(x.gross) || 0; a.n += Number(x.net) || 0; a.d += Number(x.discount) || 0; return a; }, { g: 0, n: 0, d: 0 });
      host.innerHTML = '<h3>مشتريات الموظفين في الشهر</h3>' +
        '<div class="muted" style="margin-bottom:8px">قيمة المشتريات بسعر الفرع، وخصم الموظفين هو اللي الفرع بيستحمله.</div>' +
        '<div style="overflow:auto"><table><thead><tr><th>الفرع</th><th>عدد</th><th>قيمة المشتريات</th><th>خصم الموظفين</th><th>المدفوع من الموظف</th></tr></thead><tbody>' +
        bs.map(function (x) {
          return '<tr><td>' + esc(x.name) + '</td><td class="num">' + x.cnt + '</td><td class="num">' + money(x.gross) + '</td><td class="num">' + money(x.discount) + '</td><td class="num">' + money(x.net) + '</td></tr>';
        }).join('') +
        '<tr><td><b>الإجمالي</b></td><td></td><td class="num"><b>' + money(tot.g) + '</b></td><td class="num"><b>' + money(tot.d) + '</b></td><td class="num"><b>' + money(tot.n) + '</b></td></tr>' +
        '</tbody></table></div>';
    });
  }

  function exportPayrollXlsx() {
    var month = monthVal(), day = month.slice(0, 7), parts = day.split('-'), y = Number(parts[0]), mo = Number(parts[1]);
    var from = day + '-01', last = new Date(Date.UTC(y, mo, 0)).getUTCDate(), to = day + '-' + String(last).padStart(2, '0');
    var button = $('p-export'); button.disabled = true; button.textContent = 'بنجّهز الملف...';
    Promise.all([
      rpc('at_admin_payroll', { p_token: T, p_month: month }),
      rpc('at_admin_report', { p_token: T, p_from: from, p_to: to, p_branch: null })
    ]).then(function (results) {
      var payroll = results[0], report = results[1];
      if (!payroll || !payroll.ok || !report || !report.ok) throw new Error('تعذر تحميل بيانات الشهر');
      var hours = Object.create(null);
      (report.rows || []).forEach(function (r) {
        if (!r.first_in || !r.last_out) return;
        var h = Math.max(0, (new Date(r.last_out) - new Date(r.first_in)) / 3600000);
        hours[r.staff_id] = (hours[r.staff_id] || 0) + h;
      });
      var rows = [['الموظف', 'الفرع', 'أيام الشهر المحتسبة', 'أيام الحضور', 'ساعات بين الحضور والانصراف', 'سلف', 'مشتريات', 'ساعات إضافي', 'خصم']];
      var totals = ['الإجمالي', '', 0, 0, 0, 0, 0, 0, 0];
      (payroll.rows || []).forEach(function (x) {
        var divisor = Number(x.day_divisor || payroll.day_divisor || 30);
        var shift = Number(x.shift_hours) || 10;
        var hourly = (Number(x.salary) || 0) / divisor / shift;
        var absenceCost = (Number(x.absence) || 0) * (Number(x.salary) || 0) / divisor;
        var diff = (Number(x.ot_hours) || 0) - (Number(x.late_hours) || 0);
        var diffPay = diff >= 0 ? diff * hourly : (x.late_policy === 'deduct' ? diff * hourly : 0);
        var deduction = absenceCost + Math.max(0, -diffPay);
        var present = Number(x.attended) || 0;
        var worked = Number(hours[x.staff_id] || 0);
        var br = BR.filter(function (b) { return b.branch_key === x.branch_key; })[0];
        var values = [x.name || '', br ? br.name : (x.branch_key || ''), Number(x.counted_days) || 0, present, Number(worked.toFixed(2)), Number(x.advances) || 0, Number(x.purchases) || 0, Number(x.ot_hours) || 0, Number(deduction.toFixed(2))];
        rows.push(values);
        for (var c = 2; c < values.length; c++) totals[c] += Number(values[c]) || 0;
      });
      rows.push(totals);
      downloadXlsx(rows, 'إقفال-المرتبات-' + day + '.xlsx');
    }).catch(function (e) { alert(e.message || 'تعذر إنشاء ملف الإكسل'); })
      .finally(function () { button.disabled = false; button.textContent = 'تصدير إقفال الشهر Excel'; });
  }

  function xmlEscape(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]; }); }
  function worksheetXml(rows) {
    var cols = [24,28,18,14,28,14,14,16,16];
    function colName(n) { var x=''; while(n){var r=(n-1)%26;x=String.fromCharCode(65+r)+x;n=Math.floor((n-1)/26);}return x; }
    var out = rows.map(function(row,ri){
      var cells = row.map(function(v,ci){
        var ref=colName(ci+1)+(ri+1), style=(ri===0||ri===rows.length-1)?' s="1"':'';
        if (typeof v === 'number') return '<c r="'+ref+'"'+style+'><v>'+v+'</v></c>';
        return '<c r="'+ref+'" t="inlineStr"'+style+'><is><t xml:space="preserve">'+xmlEscape(v)+'</t></is></c>';
      }).join('');
      return '<row r="'+(ri+1)+'">'+cells+'</row>';
    }).join('');
    var widthXml=cols.map(function(w,i){return '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>';}).join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews><cols>'+widthXml+'</cols><sheetData>'+out+'</sheetData><autoFilter ref="A1:I'+rows.length+'"/></worksheet>';
  }
  function crc32(bytes) {
    var table=crc32.table||(crc32.table=(function(){var t=[];for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);t[n]=c>>>0;}return t;})());
    var crc=0xffffffff;for(var i=0;i<bytes.length;i++)crc=table[(crc^bytes[i])&255]^(crc>>>8);return (crc^0xffffffff)>>>0;
  }
  function zipStore(files) {
    var enc=new TextEncoder(), locals=[], centrals=[], offset=0;
    files.forEach(function(f){var name=enc.encode(f.name), data=enc.encode(f.data), crc=crc32(data), l=new Uint8Array(30+name.length+data.length),v=new DataView(l.buffer);
      v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x0800,true);v.setUint16(8,0,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,name.length,true);l.set(name,30);l.set(data,30+name.length);locals.push(l);
      var c=new Uint8Array(46+name.length),d=new DataView(c.buffer);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x0800,true);d.setUint16(10,0,true);d.setUint32(16,crc,true);d.setUint32(20,data.length,true);d.setUint32(24,data.length,true);d.setUint16(28,name.length,true);d.setUint32(42,offset,true);c.set(name,46);centrals.push(c);offset+=l.length;
    });
    var centralSize=centrals.reduce(function(a,c){return a+c.length;},0), end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);
    var total=offset+centralSize+22,all=new Uint8Array(total),pos=0;locals.concat(centrals,[end]).forEach(function(x){all.set(x,pos);pos+=x.length;});return all;
  }
  function downloadXlsx(rows, filename) {
    var files=[
      {name:'[Content_Types].xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'},
      {name:'_rels/.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
      {name:'xl/workbook.xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets><sheet name="إقفال الشهر" sheetId="1" r:id="rId1"/></sheets></workbook>'},
      {name:'xl/_rels/workbook.xml.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'},
      {name:'xl/styles.xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B5257"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'},
      {name:'xl/worksheets/sheet1.xml',data:worksheetXml(rows)}
    ];
    var bytes=zipStore(files), blob=new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}), a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href);},30000);
  }

  function addPay(id, name) {
    modal('<h3>سلفة / مشتريات · ' + esc(name) + '</h3>' +
      '<div class="field"><label>النوع</label><select id="y-kind"><option value="advance">سلفة</option><option value="purchase">مشتريات من الفرع</option><option value="bonus">حافز (يضاف)</option></select></div>' +
      '<div class="field"><label>المبلغ</label><input id="y-amt" type="number"></div>' +
      '<div class="field"><label>ملاحظة</label><input id="y-note"></div>' +
      '<div class="flex"><button class="btn" id="y-save">حفظ</button><button class="btn ghost" onclick="document.getElementById(\'modal\').classList.remove(\'on\')">إلغاء</button></div>');
    $('y-save').onclick = function () {
      var kind = $('y-kind').value, amt = parseFloat($('y-amt').value) || 0;
      rpc('at_admin_pay_save', { p_token: T, p_staff_id: Number(id), p_month: monthVal(), p_kind: kind, p_amount: amt, p_note: $('y-note').value.trim() || null })
        .then(function (r) {
          $('modal').classList.remove('on');
          if (kind === 'purchase' && r && r.ok) {
            var msg = 'اتسجلت مشتريات قيمتها ' + money(r.gross) + ' — الموظف بيدفع ' + money(r.amount);
            if (Number(r.pct) > 0) msg += ' (خصم ' + r.pct + '% على الفرع)';
            alert(msg);
          }
          loadPayroll();
        });
    };
  }

  /* ---------- staff ---------- */
  function loadStaff() {
    rpc('at_admin_staff_list', { p_token: T }).then(function (r) {
      var ss = (r && r.staff) || [];
      var tb = $('s-table').querySelector('tbody');
      tb.innerHTML = ss.map(function (s) {
        var ph = s.has_photo ? '<button class="btn ghost sm s-photo" data-id="' + s.id + '">صورة</button>' : '<span class="muted">—</span>';
        return '<tr><td>' + ph + '</td><td>' + esc(s.name) + '</td><td class="num">' + esc(s.username) + '</td>' +
          '<td>' + esc(s.branch_name || s.branch_key) + '</td><td class="num">' + money(s.salary) + '</td>' +
          '<td class="num">' + esc(s.phone || '—') + '</td>' +
          '<td>' + (s.active ? '<span class="pill p-ok">شغال</span>' : '<span class="pill p-bad">موقوف</span>') +
          (s.devices ? '<span class="pill p-ok">موبايل ×' + s.devices + '</span>' : '<span class="pill p-warn">مفيش موبايل</span>') + '</td>' +
          '<td><button class="btn ghost sm s-edit" data-id="' + s.id + '">تعديل</button> ' +
          '<button class="btn danger sm s-reset" data-id="' + s.id + '">شيل الموبايل</button> ' +
          '<button class="btn sm s-whatsapp" style="background:#1faa59;color:white;font-weight:900" data-id="' + s.id + '">واتساب · بيانات الدخول</button>' +
          (!s.phone ? '<div class="muted" style="color:#ffd0a8">أضف رقم الموبايل أولاً</div>' : '') + '</td></tr>';
      }).join('') || '<tr><td colspan="8" class="muted">مفيش موظفين</td></tr>';
      document.querySelectorAll('.s-edit').forEach(function (b) {
        b.onclick = function () { var s = ss.filter(function (x) { return x.id == b.dataset.id; })[0]; editStaff(s); };
      });
      document.querySelectorAll('.s-reset').forEach(function (b) {
        b.onclick = function () {
          if (!confirm('هيتشال الموبايل المربوط بالحساب ويحتاج يفعل من جديد. تكمل؟')) return;
          rpc('at_admin_reset_device', { p_token: T, p_staff_id: Number(b.dataset.id) }).then(loadStaff);
        };
      });
      document.querySelectorAll('.s-whatsapp').forEach(function (b) {
        b.onclick = function () {
          var s = ss.filter(function (x) { return x.id == b.dataset.id; })[0];
          var phone = cleanPhone(s && s.phone);
          if (!phone) { alert('أضف رقم موبايل الموظف واحفظه أولاً.'); return; }
          var tab = window.open('about:blank', '_blank');
          if (!tab) { alert('اسمح بفتح نافذة واتساب من المتصفح ثم جرّب مرة أخرى.'); return; }
          b.disabled = true; b.textContent = 'بنجهز البيانات...';
          var pin = newPin();
          rpc('at_admin_staff_save', { p_token:T, p_id:Number(s.id), p_name:s.name, p_username:s.username, p_pin:pin, p_branch:s.branch_key, p_role:s.role || 'employee', p_active:s.active, p_salary:s.salary, p_phone:s.phone || null, p_photo:null, p_shift_start:s.shift_start || null, p_shift_end:s.shift_end || null, p_shift_hours:s.shift_hours || null, p_day_divisor:s.day_divisor || null, p_late_policy:s.late_policy || null })
            .then(function(r) {
              if (!r || !r.ok) { tab.close(); alert('مقدرناش نغيّر الباسورد. حاول تاني.'); return; }
              tab.location.href = waLink(phone, s.name, s.username, pin);
            }).catch(function() { tab.close(); alert('النت مش شغال. الباسورد ما اتغيرش.'); })
            .finally(function() { pin = ''; b.disabled = false; b.textContent = 'واتساب · بيانات الدخول'; });
        };
      });
      document.querySelectorAll('.s-photo').forEach(function (b) {
        b.onclick = function () {
          rpc('at_admin_photo', { p_token: T, p_staff_id: Number(b.dataset.id) }).then(function (r) {
            modal('<h3>صورة الموظف</h3>' + (r && r.photo ? '<img src="' + r.photo + '" style="width:100%;border-radius:14px">' : '<p class="muted">مفيش صورة</p>') +
              '<div style="height:12px"></div><button class="btn" onclick="document.getElementById(\'modal\').classList.remove(\'on\')">تمام</button>');
          });
        };
      });
    });
  }

  function modal(html) { $('mbox').innerHTML = html; $('modal').classList.add('on'); }
  $('modal').addEventListener('click', function (e) { if (e.target.id === 'modal') $('modal').classList.remove('on'); });

  $('s-add').addEventListener('click', function () { editStaff(null); });

  function editStaff(s) {
    var isNew = !s;
    s = s || { name: '', username: '', branch_key: BR[0] ? BR[0].branch_key : '', salary: '', phone: '', role: 'employee', active: true };
    var photo = null;
    modal('<h3>' + (isNew ? 'موظف جديد' : 'تعديل موظف') + '</h3>' +
      '<div class="field"><label>الاسم</label><input id="m-name" value="' + esc(s.name) + '"></div>' +
      '<div class="field"><label>اليوزر</label><input id="m-user" autocapitalize="none" value="' + esc(s.username) + '"></div>' +
      '<div class="field"><label>الباسورد (أرقام' + (isNew ? '' : ' — سيبه فاضي لو مش هتغيره') + ')</label><input id="m-pin" inputmode="numeric"></div>' +
      '<div class="field"><label>الفرع</label><select id="m-branch">' + BR.map(function (b) {
        return '<option value="' + esc(b.branch_key) + '"' + (b.branch_key === s.branch_key ? ' selected' : '') + '>' + esc(b.name) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field"><label>الراتب</label><input id="m-salary" type="number" value="' + (s.salary == null ? '' : s.salary) + '"></div>' +
      '<div class="field"><label>الموبايل</label><input id="m-phone" value="' + esc(s.phone || '') + '"></div>' +
      '<div class="grid"><div class="field"><label>بداية الشيفت</label><input id="m-sh" type="time" value="' + ((s.shift_start || '12:00').slice(0, 5)) + '"></div>' +
      '<div class="field"><label>نهاية الشيفت</label><input id="m-se" type="time" value="' + ((s.shift_end || '22:00').slice(0, 5)) + '"></div>' +
      '<div class="field"><label>ساعات الشيفت</label><input id="m-shh" type="number" step="0.5" value="' + (s.shift_hours || 10) + '"></div>' +
      '<div class="field"><label>عدد أيام الشهر</label><input id="m-div" type="number" value="' + (s.day_divisor || 30) + '"></div></div>' +
      '<div class="field"><label>لو التأخير أكبر من الإضافي</label><select id="m-lp"><option value="deduct"' + (s.late_policy === 'deduct' ? ' selected' : '') + '>يتخصم من الراتب بالساعة</option><option value="forgive"' + (s.late_policy === 'forgive' ? ' selected' : '') + '>يتسامح فيه</option></select></div>' +
      '<div class="field"><label>صورة الموظف</label><input id="m-photo" type="file" accept="image/*" capture="user">' +
      '<div class="muted" id="m-photo-msg">' + (s.has_photo ? 'في صورة محفوظة. اختار صورة جديدة لو عايز تغيرها.' : 'مفيش صورة') + '</div></div>' +
      '<div class="field"><label>الحالة</label><select id="m-active"><option value="1"' + (s.active ? ' selected' : '') + '>شغال</option><option value="0"' + (!s.active ? ' selected' : '') + '>موقوف</option></select></div>' +
      '<div class="flex"><button class="btn" id="m-save">حفظ</button><button class="btn ghost" onclick="document.getElementById(\'modal\').classList.remove(\'on\')">إلغاء</button></div>' +
      '<div class="muted" id="m-msg" style="margin-top:8px"></div>');

    $('m-photo').onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        var img = new Image();
        img.onload = function () {
          var side = Math.min(img.width, img.height);
          var c = document.createElement('canvas'); c.width = 480; c.height = 480;
          c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 480, 480);
          photo = c.toDataURL('image/jpeg', 0.7);
          $('m-photo-msg').textContent = 'الصورة جاهزة للحفظ';
        };
        img.src = r.result;
      };
      r.readAsDataURL(f);
    };

    $('m-save').onclick = function () {
      $('m-msg').textContent = 'بنحفظ...';
      rpc('at_admin_staff_save', {
        p_token: T, p_id: isNew ? null : s.id,
        p_name: $('m-name').value.trim(), p_username: $('m-user').value.trim(), p_pin: $('m-pin').value.trim(),
        p_branch: $('m-branch').value, p_role: 'employee', p_active: $('m-active').value === '1',
        p_salary: parseFloat($('m-salary').value) || null, p_phone: $('m-phone').value.trim() || null,
        p_photo: photo, p_shift_start: $('m-sh').value || null, p_shift_end: $('m-se').value || null,
        p_shift_hours: parseFloat($('m-shh').value) || null, p_day_divisor: parseInt($('m-div').value, 10) || null,
        p_late_policy: $('m-lp').value
      }).then(function (r) {
        if (!r || !r.ok) {
          $('m-msg').textContent = r && r.error === 'dup_user' ? 'اليوزر مستخدم قبل كده' : 'مش اتحفظ (' + (r && r.error) + ')';
          return;
        }
        $('modal').classList.remove('on'); loadStaff();
      }).catch(function () { $('m-msg').textContent = 'النت مش شغال'; });
    };
  }

  start();
})();
