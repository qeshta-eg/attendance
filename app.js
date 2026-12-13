/* حضور قشطة ورز بلبن — employee app */
(function () {
  'use strict';

  var SB = 'https://rugabyiqwftprwyviixj.supabase.co';
  var KEY = 'sb_publishable_mtUlQfqLcpEufOnhtjpJWw_rZltHi87';
  var RPID = location.hostname; // moltina.github.io
  var S = { token: null, me: null, dev: null };

  function $(id) { return document.getElementById(id); }
  function enc(s) { return new TextEncoder().encode(s); }
  function b64(buf) { var b = new Uint8Array(buf), s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  function b64url(buf) { return b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64url(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

  function rpc(fn, args) {
    return fetch(SB + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { 'apikey': KEY, 'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(args || {})
    }).then(function (r) { return r.json().then(function (j) { return j; }); });
  }

  /* ---------- sheet ---------- */
  function sheet(html) { $('sheet-box').innerHTML = html; $('sheet').classList.add('on'); }
  function sheetSpin(title, sub) {
    sheet('<div class="spin"></div><h3>' + title + '</h3><div class="muted">' + (sub || '') + '</div>');
  }
  function sheetClose() { $('sheet').classList.remove('on'); }
  $('sheet').addEventListener('click', function (e) { if (e.target.id === 'sheet' && $('sheet').dataset.lock !== '1') sheetClose(); });

  /* ---------- device key (IndexedDB) ---------- */
  var DB = null;
  function idb() {
    if (DB) return Promise.resolve(DB);
    return new Promise(function (res, rej) {
      var r = indexedDB.open('at-dev', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('k', { keyPath: 'id' }); };
      r.onsuccess = function () { DB = r.result; res(DB); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function idbGet(id) {
    return idb().then(function (db) { return new Promise(function (res, rej) {
      var t = db.transaction('k', 'readonly').objectStore('k').get(id);
      t.onsuccess = function () { res(t.result || null); }; t.onerror = function () { rej(t.error); };
    }); });
  }
  function idbPut(o) {
    return idb().then(function (db) { return new Promise(function (res, rej) {
      var t = db.transaction('k', 'readwrite').objectStore('k').put(o);
      t.onsuccess = function () { res(true); }; t.onerror = function () { rej(t.error); };
    }); });
  }

  function hexBytes(hex) {
    var u = new Uint8Array(hex.length / 2);
    for (var i = 0; i < u.length; i++) u[i] = parseInt(hex.substr(i * 2, 2), 16);
    return u;
  }
  function hmacKey(secretHex) {
    return crypto.subtle.importKey('raw', hexBytes(secretHex), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  }

  function newDeviceId() {
    var a = crypto.getRandomValues(new Uint8Array(12));
    return 'd' + Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  }

  /* ---------- webauthn ---------- */
  function waSupported() {
    return !!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.create);
  }
  var PLAT = null;
  function platformReady() {
    if (PLAT !== null) return Promise.resolve(PLAT);
    if (!PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) { PLAT = true; return Promise.resolve(true); }
    return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().then(function (ok) { PLAT = ok; return ok; }).catch(function () { PLAT = true; return true; });
  }

  function waCreate(username, displayName) {
    var uid = crypto.getRandomValues(new Uint8Array(16));
    return navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { id: RPID, name: 'Moltina Attendance' },
      user: { id: uid, name: username, displayName: displayName },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
      timeout: 60000, attestation: 'none'
    } });
  }
  function waGet(credId) {
    var opt = { challenge: crypto.getRandomValues(new Uint8Array(32)), rpId: RPID, userVerification: 'required', timeout: 60000 };
    if (credId) opt.allowCredentials = [{ type: 'public-key', id: unb64url(credId) }];
    return navigator.credentials.get({ publicKey: opt });
  }

  /* ---------- geolocation ---------- */
  function geoOnce(opts) {
    return new Promise(function (res, rej) { navigator.geolocation.getCurrentPosition(res, rej, opts); });
  }
  function getLoc() {
    var opts = { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 };
    return geoOnce(opts).then(function (pos) {
      var best = pos;
      // try to improve for up to 8s
      return new Promise(function (resolve) {
        var done = false, w;
        function fin() { if (done) return; done = true; try { navigator.geolocation.clearWatch(w); } catch (e) {} resolve(best); }
        try {
          w = navigator.geolocation.watchPosition(function (p) {
            if (!best || p.coords.accuracy < best.coords.accuracy) best = p;
            if (p.coords.accuracy <= 25) fin();
          }, function () {}, opts);
        } catch (e) { return fin(); }
        setTimeout(fin, 8000);
      });
    }).then(function (pos) {
      return { lat: pos.coords.latitude, lon: pos.coords.longitude, acc: Math.round(pos.coords.accuracy || 9999) };
    });
  }


  /* ---------- camera ---------- */
  function capturePhoto(title, sub) {
    return new Promise(function (resolve) {
      sheet('<h3>' + title + '</h3><div class="muted">' + sub + '</div>' +
        '<video id="cam" autoplay playsinline muted style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:16px;margin:12px 0;background:#000"></video>' +
        '<button class="btn" id="cam-shot">التقط</button>');
      var v = $('cam'), stream = null, done = false;
      function fin(val) {
        if (done) return; done = true;
        try { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        resolve(val);
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { fin(null); return; }
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 } }, audio: false })
        .then(function (s) { stream = s; v.srcObject = s; })
        .catch(function () { fin(null); });
      $('cam-shot').onclick = function () {
        var w = v.videoWidth || 480, h = v.videoHeight || 480, side = Math.min(w, h);
        var c = document.createElement('canvas'); c.width = 480; c.height = 480;
        c.getContext('2d').drawImage(v, (w - side) / 2, (h - side) / 2, side, side, 0, 0, 480, 480);
        fin(c.toDataURL('image/jpeg', 0.6));
      };
    });
  }

  /* ---------- nonce stock + offline queue ---------- */
  function stock() { try { return JSON.parse(localStorage.getItem('at-n') || '[]'); } catch (e) { return []; } }
  function setStock(a) { localStorage.setItem('at-n', JSON.stringify(a)); }
  function queue() { try { return JSON.parse(localStorage.getItem('at-q') || '[]'); } catch (e) { return []; } }
  function setQueue(a) { localStorage.setItem('at-q', JSON.stringify(a)); }
  function refill() {
    return rpc('at_challenge', { p_token: S.token, p_count: 4 }).then(function (r) {
      if (r && r.ok) { var s = stock().concat(r.nonces); setStock(s); }
    }).catch(function () {});
  }

  /* ---------- session ---------- */
  function saveSession(o) { localStorage.setItem('at-s', JSON.stringify(o)); }
  function loadSession() { try { return JSON.parse(localStorage.getItem('at-s') || 'null'); } catch (e) { return null; } }

  function boot() {
    var s = loadSession();
    if (!s || !s.token) return showLogin();
    S.token = s.token;
    rpc('at_who', { p_token: S.token }).then(function (r) {
      if (!r || !r.ok) { localStorage.removeItem('at-s'); return showLogin(); }
      S.me = r; showHome();
    }).catch(function () { showLogin(); });
  }

  function showLogin() {
    $('v-login').classList.remove('hide'); $('v-home').classList.add('hide');
    $('hdr-sub').textContent = 'سجّل دخولك الأول';
  }

  function showHome() {
    $('v-login').classList.add('hide'); $('v-home').classList.remove('hide');
    $('hdr-sub').textContent = S.me.branch_name || '';
    $('me-name').textContent = S.me.name;
    $('me-branch').textContent = S.me.branch_name || '';
    idbGet('dev').then(function (d) {
      S.dev = d;
      var need = !d || !d.id;
      $('enroll-card').classList.toggle('hide', !need);
      $('punch-area').classList.toggle('hide', need);
      if (need) $('me-status').textContent = 'محتاج تفعيل الموبايل';
      else $('me-status').textContent = 'الموبايل متفعل';
    });
    refreshToday();
    if (navigator.onLine) { refill(); flush(); }
  }

  function refreshToday() {
    rpc('at_my_day', { p_token: S.token }).then(function (r) {
      var el = $('today-list');
      if (!r || !r.ok) { el.innerHTML = '<div class="muted">—</div>'; return; }
      if (!r.punches.length) { el.innerHTML = '<div class="muted">لسه مفيش تسجيل النهاردة</div>'; return; }
      var h = '';
      r.punches.forEach(function (p) {
        var d = new Date(p.ts);
        var t = d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
        var tags = '';
        if (p.geo && p.geo !== 'inside') tags += '<span class="pill p-warn">تقديري</span>';
        if (p.offline) tags += '<span class="pill p-warn">أوفلاين</span>';
        if (!p.bio) tags += '<span class="pill p-warn">بدون بصمة</span>';
        if (p.src === 'manual') tags += '<span class="pill p-warn">تسجيل يدوي</span>';
        h += '<div class="row"><span class="k">' + (p.kind === 'in' ? 'حضور' : 'انصراف') + tags + '</span><span class="v">' + t + '</span></div>';
      });
      el.innerHTML = h;
    });
  }

  /* ---------- enrollment ---------- */
  function enroll() {
    $('enroll-err').textContent = '';
    if (!waSupported()) { $('enroll-err').textContent = 'المتصفح ده مش بيدعم بصمة الموبايل. افتح الصفحة من Chrome أو Safari.'; return; }
    sheetSpin('بنجهز موبايلك', 'هنطلب بصمة أو وش الموبايل مرة واحدة');
    $('sheet').dataset.lock = '1';
    var cred = null, kp = null, pem = null, devId = newDeviceId();
    var p = platformReady().then(function (ok) { if (!ok) throw new Error('noplat'); return waCreate(S.me.name, S.me.name); });
    p
      .then(function (c) { cred = c; return rpc('at_register_device', { p_token: S.token, p_device_id: devId, p_cred_id: b64url(c.rawId), p_label: navigator.userAgent.slice(0, 60) }); })
      .then(function (r) {
        if (!r || !r.ok) throw new Error(r && r.error === 'too_many' ? 'too_many' : 'reg');
        return idbPut({ id: 'dev', devId: devId, secret: r.secret, credId: b64url(cred.rawId) });
        return capturePhoto('صورة الموظف', 'خد صورة واضحة لوشك. دي اللي هتظهر للمسؤول في التقرير.');
      })
      .then(function (ph) {
        if (ph) return rpc('at_register_photo', { p_token: S.token, p_photo: ph });
        return null;
      })
      .then(function () {
        sheet('<div class="big">✅</div><h3>الموبايل اتفعّل</h3><div class="muted">من دلوقتي تسجيل الحضور هيبقى ببصمة الموبايل ده.</div><div style="height:14px"></div><button class="btn" onclick="document.getElementById(\'sheet\').classList.remove(\'on\')">تمام</button>');
        S.dev = { id: 'dev', devId: devId };
        setTimeout(function () { sheetClose(); showHome(); }, 1200);
      })
      .catch(function (e) {
        delete $('sheet').dataset.lock; sheetClose();
        var m = String(e && e.message || e);
        if (m === 'idb') $('enroll-err').textContent = 'المتصفح مش قادر يخزن مفتاح الموبايل. جرّب تقفل الصفحة وتفتحها تاني.';
        else if (e && e.name === 'NotAllowedError') $('enroll-err').textContent = 'محتاج توافق على بصمة الموبايل عشان نكمل.';
        else if (m === 'too_many') $('enroll-err').textContent = 'الحساب ده عليه ٣ موبايلات. كلّم المسؤول يشيل واحد.';
        else if (m === 'noplat') $('enroll-err').textContent = 'الموبايل مش فيه بصمة أو قفل شاشة. فعّل قفل الشاشة الأول.';
        else $('enroll-err').textContent = 'مش عارفين نفعّل الموبايل. جرّب تاني.';
      });
  }

  /* ---------- punch ---------- */
  function punch(kind) {
    if (!S.dev || !S.dev.devId) { $('enroll-err').textContent = 'فعّل الموبايل الأول.'; return; }
    $('sheet').dataset.lock = '1';
    sheetSpin('بصمة الموبايل', 'بصمة أو وش الموبايل عشان نتأكد إنك إنت');
    var loc;
    idbGet('dev').then(function (d) {
      S.dev = d;
      return waGet(d.credId);
    }).then(function (assertion) {
      if (!assertion) throw new Error('bio');
      sheetSpin('بنحدد موقعك', 'استنى ثانية، بنجيب أدق قراءة GPS');
      return getLoc();
    }).then(function (l) {
      loc = l;
      return capturePhoto('صوّر نفسك', 'الصورة بتتحفظ مع تسجيل الحضور.');
    }).then(function (ph) {
      loc.photo = ph || '';
      return signAndSend(kind, loc);
    }).then(function (r) {
      delete $('sheet').dataset.lock;
      if (r && r.ok) {
        var t = new Date(r.ts).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
        var note = r.dup ? 'مسجل قبل كده' : (kind === 'in' ? 'تم تسجيل الحضور' : 'تم تسجيل الانصراف');
        var extra = '';
        if (r.offline) extra = '<div class="muted" style="margin-top:6px">اتسجل أوفلاين وهيتأكد لما النت يرجع.</div>';
        else if (r.geo === 'near') extra = '<div class="muted" style="margin-top:6px">الموقع تقديري (' + r.dist + ' متر من الفرع).</div>';
        sheet('<div class="big">✅</div><h3>' + note + '</h3><div style="font-size:26px;font-weight:900;color:#ffe9a8">' + t + '</div>' + extra +
          '<div style="height:14px"></div><button class="btn" onclick="document.getElementById(\'sheet\').classList.remove(\'on\')">تمام</button>');
        refreshToday();
      } else { throw new Error((r && r.error) || 'fail'); }
    }).catch(function (e) {
      delete $('sheet').dataset.lock;
      var m = String(e && e.message || e);
      var msg = 'مش عارفين نسجل. جرّب تاني.';
      if (m === 'far') msg = 'إنت بعيد عن الفرع، والتسجيل مش بيتحسب من بره الفرع.';
      if (m === 'bio') msg = 'البصمة مجتش. جرّب تاني.';
      if (e && e.name === 'NotAllowedError') msg = 'البصمة اتلغت أو مش متاحة. جرّب تاني.';
      if (m === 'nonce') msg = 'النت قطع في نص التسجيل. افتح الصفحة والنت شغال وجرب تاني.';
      if (m === 'queued') msg = 'مفيش نت، والتسجيل اتحفظ على الموبايل وهيتسجل أول ما النت يرجع.';
      sheet('<div class="big">' + (m === 'queued' ? '📶' : '⚠️') + '</div><h3>' + (m === 'queued' ? 'اتحفظ أوفلاين' : 'التسجيل لم يتم') + '</h3><div class="muted">' + msg + '</div><div style="height:14px"></div><button class="btn" onclick="document.getElementById(\'sheet\').classList.remove(\'on\')">تمام</button>');
    });
  }

  function signAndSend(kind, loc) {
    var n = stock();
    var nonce = n.shift() || '';
    setStock(n);
    if (!nonce) { refill(); throw new Error('nonce'); }
    var cts = new Date().toISOString();
    var payload = JSON.stringify({ v: 1, sid: S.me.staff_id, bk: S.me.branch_key, kind: kind, cts: cts, lat: loc.lat, lon: loc.lon, acc: loc.acc, n: nonce, bio: true, dev: S.dev.devId, photo: loc.photo || '' });
    return hmacKey(S.dev.secret).then(function (k) { return crypto.subtle.sign('HMAC', k, enc(payload)); }).then(function (sig) {
      var rec = { token: S.token, device_id: S.dev.devId, nonce: nonce, payload: payload, sig: b64(sig) };
      if (!navigator.onLine) { var q = queue(); q.push(rec); setQueue(q); throw new Error('queued'); }
      return rpc('at_punch', { p_token: rec.token, p_device_id: rec.device_id, p_nonce: rec.nonce, p_payload: rec.payload, p_sig: rec.sig })
        .then(function (r) {
          if (r && r.ok === false && r.error === 'nonce') { refill(); throw new Error('nonce'); }
          if (r && r.ok === false && r.error === 'device') throw new Error('device');
          return r;
        })
        .catch(function (e) {
          if (e && (e.name === 'TypeError' || e.name === 'NetworkError' || String(e.message) === 'Failed to fetch')) {
            var q2 = queue(); q2.push(rec); setQueue(q2); throw new Error('queued');
          }
          throw e;
        });
    });
  }

  function flush() {
    var q = queue(); if (!q.length) return;
    var rec = q[0];
    rpc('at_punch', { p_token: rec.token, p_device_id: rec.device_id, p_nonce: rec.nonce, p_payload: rec.payload, p_sig: rec.sig }).then(function (r) {
      if (r && (r.ok || r.error === 'nonce')) { var rest = queue(); rest.shift(); setQueue(rest); if (rest.length) flush(); }
    }).catch(function () {});
  }
  window.addEventListener('online', function () { flush(); refill(); });

  /* ---------- wiring ---------- */
  $('btn-login').addEventListener('click', function () {
    var u = $('u').value.trim(), p = $('p').value.trim();
    if (!u || !p) { $('login-err').textContent = 'اكتب اليوزر والباسورد.'; return; }
    $('login-err').textContent = '';
    $('btn-login').disabled = true;
    rpc('at_login', { p_username: u, p_pin: p }).then(function (r) {
      $('btn-login').disabled = false;
      if (!r || !r.ok) {
        $('login-err').textContent = r && r.error === 'locked' ? 'الحساب مقفول ١٠ دقايق بعد محاولات كتير.' :
          r && r.error === 'inactive' ? 'الحساب موقوف. كلّم المسؤول.' : 'اليوزر أو الباسورد غلط.';
        return;
      }
      S.token = r.token; S.me = r;
      saveSession({ token: r.token });
      $('p').value = '';
      showHome();
      if (navigator.onLine) refill();
    }).catch(function () { $('btn-login').disabled = false; $('login-err').textContent = 'النت مش شغال.'; });
  });
  $('p').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('btn-login').click(); });
  $('btn-enroll').addEventListener('click', enroll);
  $('btn-in').addEventListener('click', function () { punch('in'); });
  $('btn-out').addEventListener('click', function () { punch('out'); });
  $('btn-out-logout').addEventListener('click', function () { localStorage.removeItem('at-s'); S.token = null; S.me = null; showLogin(); });

  if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js').catch(function () {}); }
  boot();
})();
