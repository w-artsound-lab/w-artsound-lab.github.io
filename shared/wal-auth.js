/* ============================================================
   W ArtSound Lab · 공통 로그인 · 내 계정 · 기기 간 동기화  (shared/wal-auth.js)
   ------------------------------------------------------------
   한 줄로 붙인다:
     <script src="https://w-artsound-lab.github.io/shared/wal-auth.js?v=1"></script>

   되는 일
     · 로그인 모달 — Google · Apple · 이메일(6자리 인증코드)
     · 로그인 세션 유지 (같은 도메인의 모든 앱이 함께 씀)
     · 내 계정 시트 — 라이선스(시리얼 키) 연결·확인, 동기화 상태, 로그아웃
     · 기기 간 자동 동기화 — localStorage ↔ 서버(D1) 양방향, updated_at 기준 최신 판정 + 병합

   쓰는 법 (앱 쪽)
     WALAuth.onChange(function(u){ ... });              // 로그인/로그아웃 알림
     WALAuth.openLogin();  WALAuth.openAccount();        // 화면 열기
     WALAuth.sync.register('wsp_projects', {
        apply: function(data){ ... },                    // 서버 → 이 기기
        collect: function(){ return currentData; },      // 이 기기 → 서버(지금 값)
        merge: function(local, server){ return merged; } // 충돌 때 합치기(없으면 서버 것을 씀)
     });
     WALAuth.sync.save('wsp_projects', data);            // 무언가 바뀔 때마다 부르면 알아서 올린다
     WALAuth.sync.pull('wsp_projects');                  // 수동으로 지금 맞추기

   서버: https://wal-license-api.gumiartsound.workers.dev  (Cloudflare Worker + D1)
   ============================================================ */
(function () {
  'use strict';

  var VERSION = '1.1.0';
  var API = (window.WAL_AUTH_API || 'https://wal-license-api.gumiartsound.workers.dev').replace(/\/+$/, '');
  var K = {
    token: 'wal_auth_token_v1',
    user: 'wal_auth_user_v1',
    device: 'wal_device_id_v1',
    lang: 'wal_lang_v1',
    meta: 'wal_sync_meta_v1'
  };
  var CACHE_PREFIX = 'wal_sync_cache_';

  /* ---------- 언어 ---------- */
  var LANGS = ['ko', 'en', 'ja', 'zh'];
  var T = {
    ko: {
      login: '로그인', account: '내 계정', signInTitle: 'W ArtSound Lab 로그인',
      signInSub: '어느 기기에서든 이어 쓰려면 로그인하세요. 공연 데이터와 보유 장비가 기기끼리 이어집니다.',
      google: 'Google로 계속하기', apple: 'Apple로 계속하기', email: '이메일로 계속하기',
      or: '또는', back: '뒤로', close: '닫기',
      emailTitle: '이메일로 로그인', emailSub: '인증코드 6자리만 보내 드립니다. 비밀번호는 없습니다.',
      emailPh: 'name@example.com', sendCode: '인증코드 받기', codeTitle: '인증코드 입력',
      codeSub: '메일로 받은 6자리를 입력하세요.', codePh: '6자리 숫자', verify: '로그인',
      resend: '다시 받기', resendIn: '초 뒤 다시 받기', sentTo: '보낸 곳',
      fallbackNote: '메일 발송이 아직 설정되지 않아 대표(관리자)만 인증코드를 확인할 수 있습니다.',
      notReady: '아직 준비 중입니다. 서버에 클라이언트 ID를 등록하면 열립니다.',
      terms: '계속하면 이용약관과 개인정보 처리방침에 동의하는 것으로 봅니다.',
      myAccount: '내 계정', license: '라이선스', noLicense: '연결된 시리얼 키가 없습니다.',
      addKey: '시리얼 키 등록', keyPh: 'WAL-XXXX-XXXX-CCCC', register: '등록',
      keyAdded: '라이선스를 연결했습니다.', keyExists: '이미 다른 계정에 연결된 키입니다.',
      sync: '기기 간 동기화', syncEmpty: '아직 동기화된 데이터가 없습니다.',
      syncNow: '지금 동기화', synced: '동기화됨', syncing: '동기화 중…',
      device: '이 기기', logout: '로그아웃', logoutAll: '모든 기기에서 로그아웃',
      logoutDone: '로그아웃했습니다.', justNow: '방금', minAgo: '분 전', hourAgo: '시간 전', dayAgo: '일 전',
      provider_email: '이메일', provider_google: 'Google', provider_apple: 'Apple',
      expire: '만료', devices: '대', licenseActive: '사용 중', licenseExpired: '기간 만료',
      errNet: '서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
      errCode: '인증코드가 맞지 않습니다.', errEmail: '이메일 주소를 확인해 주세요.',
      tooSoon: '잠시 뒤 다시 받을 수 있습니다.', loading: '잠시만요…'
    },
    en: {
      login: 'Sign in', account: 'My Account', signInTitle: 'Sign in to W ArtSound Lab',
      signInSub: 'Sign in to continue on any device. Shows and gear follow you between devices.',
      google: 'Continue with Google', apple: 'Continue with Apple', email: 'Continue with email',
      or: 'or', back: 'Back', close: 'Close',
      emailTitle: 'Sign in with email', emailSub: 'We send a 6-digit code. No password.',
      emailPh: 'name@example.com', sendCode: 'Send code', codeTitle: 'Enter your code',
      codeSub: 'Type the 6 digits we emailed you.', codePh: '6-digit code', verify: 'Sign in',
      resend: 'Resend', resendIn: 's to resend', sentTo: 'Sent to',
      fallbackNote: 'Email delivery is not set up yet, so only the owner (admin) can read the code.',
      notReady: 'Not ready yet. It opens once a client ID is registered on the server.',
      terms: 'By continuing you agree to the Terms and Privacy Policy.',
      myAccount: 'My Account', license: 'License', noLicense: 'No serial key linked yet.',
      addKey: 'Add serial key', keyPh: 'WAL-XXXX-XXXX-CCCC', register: 'Add',
      keyAdded: 'License linked.', keyExists: 'This key is already linked to another account.',
      sync: 'Device sync', syncEmpty: 'Nothing synced yet.',
      syncNow: 'Sync now', synced: 'Synced', syncing: 'Syncing…',
      device: 'This device', logout: 'Sign out', logoutAll: 'Sign out everywhere',
      logoutDone: 'Signed out.', justNow: 'just now', minAgo: 'm ago', hourAgo: 'h ago', dayAgo: 'd ago',
      provider_email: 'Email', provider_google: 'Google', provider_apple: 'Apple',
      expire: 'expires', devices: 'devices', licenseActive: 'Active', licenseExpired: 'Expired',
      errNet: 'Could not reach the server. Please try again.', errCode: 'That code is not right.',
      errEmail: 'Please check the email address.', tooSoon: 'You can ask again shortly.',
      loading: 'One moment…'
    },
    ja: {
      login: 'ログイン', account: 'マイアカウント', signInTitle: 'W ArtSound Lab ログイン',
      signInSub: 'どの端末でも続けられるようにログインしてください。公演データと機材が端末間でつながります。',
      google: 'Google で続ける', apple: 'Apple で続ける', email: 'メールで続ける',
      or: 'または', back: '戻る', close: '閉じる',
      emailTitle: 'メールでログイン', emailSub: '6桁の認証コードだけ送ります。パスワードはありません。',
      emailPh: 'name@example.com', sendCode: 'コードを送る', codeTitle: 'コードを入力',
      codeSub: 'メールで届いた6桁を入力してください。', codePh: '6桁の数字', verify: 'ログイン',
      resend: '再送', resendIn: '秒後に再送', sentTo: '送信先',
      fallbackNote: 'メール送信が未設定のため、代表（管理者）だけがコードを確認できます。',
      notReady: 'まだ準備中です。サーバーにクライアントIDを登録すると使えます。',
      terms: '続行すると利用規約とプライバシーポリシーに同意したものとみなします。',
      myAccount: 'マイアカウント', license: 'ライセンス', noLicense: '連携されたシリアルキーはありません。',
      addKey: 'シリアルキーを登録', keyPh: 'WAL-XXXX-XXXX-CCCC', register: '登録',
      keyAdded: 'ライセンスを連携しました。', keyExists: 'このキーは別のアカウントに連携済みです。',
      sync: '端末間の同期', syncEmpty: 'まだ同期されたデータはありません。',
      syncNow: '今すぐ同期', synced: '同期済み', syncing: '同期中…',
      device: 'この端末', logout: 'ログアウト', logoutAll: 'すべての端末でログアウト',
      logoutDone: 'ログアウトしました。', justNow: 'たった今', minAgo: '分前', hourAgo: '時間前', dayAgo: '日前',
      provider_email: 'メール', provider_google: 'Google', provider_apple: 'Apple',
      expire: '期限', devices: '台', licenseActive: '使用中', licenseExpired: '期限切れ',
      errNet: 'サーバーに接続できませんでした。', errCode: '認証コードが違います。',
      errEmail: 'メールアドレスを確認してください。', tooSoon: 'しばらくしてから再送できます。',
      loading: '少々お待ちください…'
    },
    zh: {
      login: '登录', account: '我的账户', signInTitle: '登录 W ArtSound Lab',
      signInSub: '登录后可在任何设备上继续使用，演出数据与设备会在设备之间同步。',
      google: '使用 Google 继续', apple: '使用 Apple 继续', email: '使用邮箱继续',
      or: '或', back: '返回', close: '关闭',
      emailTitle: '邮箱登录', emailSub: '只发送 6 位验证码，无需密码。',
      emailPh: 'name@example.com', sendCode: '获取验证码', codeTitle: '输入验证码',
      codeSub: '请输入邮件中的 6 位数字。', codePh: '6 位数字', verify: '登录',
      resend: '重新发送', resendIn: '秒后可重发', sentTo: '已发送至',
      fallbackNote: '邮件发送尚未设置，只有代表（管理员）可以查看验证码。',
      notReady: '尚未就绪。在服务器登记客户端 ID 后即可使用。',
      terms: '继续即表示同意服务条款与隐私政策。',
      myAccount: '我的账户', license: '许可证', noLicense: '尚未绑定序列号。',
      addKey: '登记序列号', keyPh: 'WAL-XXXX-XXXX-CCCC', register: '登记',
      keyAdded: '许可证已绑定。', keyExists: '该序列号已绑定其他账户。',
      sync: '设备同步', syncEmpty: '尚未同步任何数据。',
      syncNow: '立即同步', synced: '已同步', syncing: '同步中…',
      device: '本设备', logout: '退出登录', logoutAll: '在所有设备退出',
      logoutDone: '已退出登录。', justNow: '刚刚', minAgo: '分钟前', hourAgo: '小时前', dayAgo: '天前',
      provider_email: '邮箱', provider_google: 'Google', provider_apple: 'Apple',
      expire: '到期', devices: '台', licenseActive: '使用中', licenseExpired: '已过期',
      errNet: '无法连接服务器，请稍后再试。', errCode: '验证码不正确。',
      errEmail: '请检查邮箱地址。', tooSoon: '请稍后再获取。',
      loading: '请稍候…'
    }
  };

  function lang() {
    var l = '';
    try { l = localStorage.getItem(K.lang) || ''; } catch (e) {}
    if (!l) l = (document.documentElement.lang || navigator.language || 'ko').slice(0, 2).toLowerCase();
    if (LANGS.indexOf(l) < 0) l = (l === 'zh' ? 'zh' : 'ko');
    return l;
  }
  function t(key) { var d = T[lang()] || T.ko; return d[key] !== undefined ? d[key] : (T.ko[key] || key); }

  /* ---------- 저장소 ---------- */
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function readJson(k, dflt) { var s = lsGet(k); if (!s) return dflt; try { return JSON.parse(s); } catch (e) { return dflt; } }

  var deviceId = (function () {
    var id = lsGet(K.device);
    if (id && id.length >= 6) return id;
    var rnd = '';
    try {
      var a = new Uint8Array(12); crypto.getRandomValues(a);
      for (var i = 0; i < a.length; i++) rnd += ('0' + a[i].toString(16)).slice(-2);
    } catch (e) { rnd = String(Date.now()) + Math.random().toString(16).slice(2); }
    id = 'd_' + rnd;
    lsSet(K.device, id);
    return id;
  })();
  function deviceName() {
    var ua = navigator.userAgent || '';
    var os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Web';
    var br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /Firefox\//.test(ua) ? 'Firefox' : 'Browser';
    return os + ' · ' + br;
  }

  /* ---------- 상태 ---------- */
  var state = {
    token: lsGet(K.token) || '',
    user: readJson(K.user, null),
    config: null,
    listeners: [],
    busy: false
  };

  function emit() {
    var u = state.user;
    for (var i = 0; i < state.listeners.length; i++) {
      try { state.listeners[i](u); } catch (e) {}
    }
    document.dispatchEvent(new CustomEvent('wal-auth:change', { detail: { user: u } }));
  }

  function setSession(token, user) {
    state.token = token || '';
    state.user = user || null;
    if (token) lsSet(K.token, token); else lsDel(K.token);
    if (user) lsSet(K.user, JSON.stringify(user)); else lsDel(K.user);
    emit();
  }

  /* ---------- 서버 호출 ---------- */
  function api(path, opts) {
    opts = opts || {};
    var headers = { 'Content-Type': 'application/json' };
    if (opts.auth !== false && state.token) headers['Authorization'] = 'Bearer ' + state.token;
    if (opts.headers) for (var h in opts.headers) if (opts.headers.hasOwnProperty(h)) headers[h] = opts.headers[h];
    var init = { method: opts.method || 'GET', headers: headers, cache: 'no-store' };
    if (opts.body !== undefined) init.body = JSON.stringify(opts.body);
    return fetch(API + path, init).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        data = data || {};
        if (!res.ok && data.ok !== false) data.ok = false;
        if (!res.ok) data._status = res.status;
        return data;
      });
    }).catch(function () {
      return { ok: false, code: 'network', message: t('errNet') };
    });
  }

  function loadConfig(force) {
    if (state.config && !force) return Promise.resolve(state.config);
    return api('/api/auth/config', { auth: false }).then(function (d) {
      if (d && d.ok) state.config = d;
      return state.config;
    });
  }

  function refresh() {
    if (!state.token) return Promise.resolve(null);
    return api('/api/auth/me').then(function (d) {
      if (d && d.ok && d.user) {
        setSession(state.token, d.user);
        state.me = d;
        return d;
      }
      if (d && (d.code === 'login_required' || d.code === 'session_expired')) setSession('', null);
      return d;
    });
  }

  /* ---------- 스타일 ---------- */
  var CSS = ''
    + '.wala-ov{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;'
    + 'background:rgba(4,10,28,.55);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);opacity:0;transition:opacity .22s ease}'
    + '.wala-ov.open{opacity:1}'
    + '.wala-sheet{width:min(420px,calc(100vw - 28px));max-height:min(86vh,760px);overflow:auto;-webkit-overflow-scrolling:touch;'
    + 'background:#fff;color:#0A1432;border-radius:26px;box-shadow:0 40px 90px -30px rgba(0,0,0,.6);'
    + 'font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Segoe UI",Roboto,sans-serif;'
    + 'transform:translateY(10px) scale(.985);transition:transform .26s cubic-bezier(.22,1,.36,1);padding:0}'
    + '@media(max-width:520px){.wala-ov{align-items:flex-end}.wala-sheet{width:100%;max-height:90vh;border-radius:26px 26px 0 0;padding-bottom:env(safe-area-inset-bottom)}}'
    + '.wala-ov.open .wala-sheet{transform:none}'
    + '[data-theme="light"] .wala-sheet{background:#fff;color:#0A1432}'
    + '.wala-head{display:flex;align-items:center;gap:10px;padding:18px 20px 4px}'
    + '.wala-head h3{font-size:17px;font-weight:800;margin:0;letter-spacing:-.01em;flex:1;line-height:1.3}'
    + '.wala-x{width:30px;height:30px;flex:none;border:0;border-radius:50%;background:#F1F3F8;color:#5A6B8C;font-size:15px;'
    + 'line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}'
    + '.wala-x:hover{background:#E7EAF2}'
    + '.wala-body{padding:6px 20px 22px}'
    + '.wala-sub{font-size:12.5px;line-height:1.55;color:#5A6B8C;margin:2px 0 16px}'
    + '.wala-btn{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;height:48px;border-radius:14px;'
    + 'font-size:14.5px;font-weight:700;cursor:pointer;border:1px solid transparent;transition:filter .15s,background .15s;margin:0 0 10px}'
    + '.wala-btn:active{filter:brightness(.96)}'
    + '.wala-btn svg{width:18px;height:18px;flex:none}'
    + '.wala-btn.g{background:#fff;color:#1C1C1E;border-color:#D9DCE3;box-shadow:0 1px 2px rgba(16,24,40,.06)}'
    + '.wala-btn.a{background:#000;color:#fff}'
    + '.wala-btn.e{background:#0F8FA8;color:#fff}'
    + '.wala-btn.o{background:#F3F5FA;color:#0A1432}'
    + '.wala-btn.dark{background:#0A1432;color:#fff}'
    + '.wala-btn:disabled{opacity:.55;cursor:default}'
    + '.wala-or{display:flex;align-items:center;gap:10px;color:#98A4BD;font-size:11px;margin:14px 0}'
    + '.wala-or::before,.wala-or::after{content:"";height:1px;flex:1;background:#E6E9F0}'
    + '.wala-input{width:100%;height:48px;border-radius:13px;border:1px solid #DCE0E8;background:#FBFCFE;color:#0A1432;'
    + 'font-size:15px;padding:0 14px;box-sizing:border-box;font-family:inherit;outline:none}'
    + '.wala-input:focus{border-color:#13A9BE;box-shadow:0 0 0 3px rgba(19,198,214,.16);background:#fff}'
    + '.wala-input.code{letter-spacing:.42em;text-align:center;font-size:20px;font-weight:800;font-variant-numeric:tabular-nums}'
    + '.wala-note{font-size:11.5px;line-height:1.5;color:#8A6A1F;background:#FFF6E3;border:1px solid #F3E2BC;border-radius:10px;padding:8px 10px;margin:10px 0 0}'
    + '.wala-err{font-size:12px;color:#C0392B;margin:8px 0 0;min-height:15px;line-height:1.45}'
    + '.wala-terms{font-size:10.5px;line-height:1.5;color:#98A4BD;margin:14px 0 0;text-align:center}'
    + '.wala-foot{display:flex;align-items:center;gap:8px;margin:4px 0 14px}'
    + '.wala-back{border:0;background:none;color:#0F8FA8;font-size:12.5px;font-weight:700;cursor:pointer;padding:0}'
    + '.wala-codeinfo{font-size:12px;color:#5A6B8C;margin:0 0 10px;word-break:break-all}'
    + '.wala-resend{border:0;background:none;color:#0F8FA8;font-size:12.5px;font-weight:700;cursor:pointer;padding:6px 0;margin-top:4px}'
    + '.wala-resend:disabled{color:#9AA6BD;cursor:default}'
    + '.wala-profile{display:flex;align-items:center;gap:12px;padding:6px 0 16px;border-bottom:1px solid #EEF0F5;margin-bottom:14px}'
    + '.wala-av{width:46px;height:46px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;'
    + 'background:linear-gradient(135deg,#F1B846,#13C6D6);color:#06132F;font-weight:900;font-size:17px;overflow:hidden}'
    + '.wala-av img{width:100%;height:100%;object-fit:cover}'
    + '.wala-nm{font-size:15px;font-weight:800;line-height:1.3;word-break:break-all}'
    + '.wala-em{font-size:12px;color:#5A6B8C;line-height:1.4;word-break:break-all}'
    + '.wala-chip{display:inline-block;font-size:9.5px;font-weight:800;letter-spacing:.04em;color:#0B7C96;background:#E4F7FA;'
    + 'border-radius:999px;padding:2px 7px;margin-left:6px;vertical-align:1px}'
    + '.wala-sec{margin:0 0 16px}'
    + '.wala-sec h4{font-size:11px;font-weight:800;letter-spacing:.06em;color:#8A97B0;text-transform:uppercase;margin:0 0 8px}'
    + '.wala-row{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid #EEF0F5;border-radius:12px;background:#FBFCFE;margin-bottom:7px}'
    + '.wala-row .m{flex:1;min-width:0}'
    + '.wala-row .t{font-size:12.5px;font-weight:700;line-height:1.35}'
    + '.wala-row .s{font-size:11px;color:#7A87A2;line-height:1.4;margin-top:1px;word-break:break-all}'
    + '.wala-tag{font-size:9.5px;font-weight:800;padding:3px 7px;border-radius:999px;background:#E7F8EC;color:#137A3C;flex:none}'
    + '.wala-tag.off{background:#FDECEA;color:#B03A2E}'
    + '.wala-empty{font-size:12px;color:#8A97B0;padding:10px 2px 12px}'
    + '.wala-keyrow{display:flex;gap:7px;margin-top:6px}'
    + '.wala-keyrow .wala-input{height:42px;font-size:13px;letter-spacing:.04em}'
    + '.wala-keyrow button{height:42px;padding:0 14px;border-radius:12px;border:0;background:#0A1432;color:#fff;font-size:12.5px;font-weight:800;cursor:pointer;flex:none}'
    + '.wala-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%) translateY(12px);z-index:2147483001;'
    + 'background:#0A1432;color:#fff;font-size:12.5px;font-weight:600;padding:11px 16px;border-radius:12px;'
    + 'box-shadow:0 12px 30px -10px rgba(0,0,0,.6);opacity:0;transition:opacity .2s,transform .2s;max-width:86vw;text-align:center;line-height:1.45}'
    + '.wala-toast.on{opacity:1;transform:translateX(-50%) translateY(0)}'
    + '@media(prefers-color-scheme:dark){html:not([data-theme="light"]) .wala-sheet{background:#0D1836;color:#EEF3FF}'
    + 'html:not([data-theme="light"]) .wala-sub{color:#9DAAC8}html:not([data-theme="light"]) .wala-x{background:rgba(255,255,255,.1);color:#C8D2E8}'
    + 'html:not([data-theme="light"]) .wala-input{background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.16);color:#EEF3FF}'
    + 'html:not([data-theme="light"]) .wala-btn.g{background:#fff;color:#111}html:not([data-theme="light"]) .wala-btn.o{background:rgba(255,255,255,.09);color:#EEF3FF}'
    + 'html:not([data-theme="light"]) .wala-profile{border-color:rgba(255,255,255,.1)}html:not([data-theme="light"]) .wala-row{background:rgba(255,255,255,.04);border-color:rgba(255,255,255,.1)}'
    + 'html:not([data-theme="light"]) .wala-row .s,html:not([data-theme="light"]) .wala-em{color:#9DAAC8}'
    + 'html:not([data-theme="light"]) .wala-keyrow button{background:#13C6D6;color:#06132F}}';

  function ensureStyle() {
    if (document.getElementById('wala-css')) return;
    var s = document.createElement('style');
    s.id = 'wala-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ---------- 작은 DOM 도우미 ---------- */
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html !== undefined) n.innerHTML = html;
    return n;
  }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var G_LOGO = '<svg viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.6 9.2c0-.6-.1-1.2-.2-1.7H9v3.3h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.7-1.6 2.7-3.9 2.7-6.5z"/><path fill="#34A853" d="M9 18c2.4 0 4.5-.8 6-2.2l-2.9-2.2c-.8.5-1.8.9-3.1.9-2.4 0-4.4-1.6-5.1-3.8H.9v2.3A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.9 10.7a5.4 5.4 0 0 1 0-3.4V5H.9a9 9 0 0 0 0 8l3-2.3z"/><path fill="#EA4335" d="M9 3.6c1.3 0 2.5.5 3.4 1.3l2.6-2.6A9 9 0 0 0 .9 5l3 2.3C4.6 5.2 6.6 3.6 9 3.6z"/></svg>';
  var A_LOGO = '<svg viewBox="0 0 16 18" aria-hidden="true" fill="currentColor"><path d="M13.1 9.6c0-2.2 1.8-3.3 1.9-3.4-1-1.5-2.6-1.7-3.2-1.7-1.4-.1-2.6.8-3.3.8-.7 0-1.7-.8-2.8-.8C4.2 4.5 2.7 5.4 1.9 6.8c-1.5 2.6-.4 6.5 1.1 8.6.7 1 1.6 2.1 2.7 2.1 1.1 0 1.5-.7 2.8-.7 1.3 0 1.6.7 2.8.7 1.1 0 1.8-1 2.5-2 .8-1.2 1.1-2.3 1.1-2.4-.1 0-2.8-1.1-2.8-3.5zM11 2.6c.6-.7 1-1.7.9-2.6-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.5 1 .1 2-.5 2.5-1.2z"/></svg>';
  var E_LOGO = '<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2.2" y="4.2" width="15.6" height="11.6" rx="2.4"/><path d="m3.2 6 6.8 5 6.8-5"/></svg>';
  var U_LOGO = '<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="6.6" r="3.4"/><path d="M3.4 17c.6-3.4 3.3-5.4 6.6-5.4s6 2 6.6 5.4"/></svg>';

  /* ---------- 토스트 ---------- */
  var toastTimer = null;
  function toast(msg) {
    ensureStyle();
    var n = document.getElementById('wala-toast');
    if (!n) { n = el('div', 'wala-toast'); n.id = 'wala-toast'; document.body.appendChild(n); }
    n.textContent = msg;
    requestAnimationFrame(function () { n.classList.add('on'); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { n.classList.remove('on'); }, 2600);
  }

  /* ---------- 모달 뼈대 ---------- */
  var ui = { ov: null, view: '', email: '', cooldown: 0, timer: null };

  function closeModal() {
    if (!ui.ov) return;
    ui.ov.classList.remove('open');
    var ov = ui.ov;
    setTimeout(function () { if (ov && ov.parentNode) ov.parentNode.removeChild(ov); }, 240);
    ui.ov = null;
    clearInterval(ui.timer);
    document.documentElement.style.overflow = '';
  }

  function openModal(title, bodyNode) {
    ensureStyle();
    if (ui.ov) closeModal();
    var ov = el('div', 'wala-ov');
    var sheet = el('div', 'wala-sheet');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', title);
    var head = el('div', 'wala-head');
    head.appendChild(el('h3', '', esc(title)));
    var x = el('button', 'wala-x', '✕');
    x.type = 'button';
    x.setAttribute('aria-label', t('close'));
    x.addEventListener('click', closeModal);
    head.appendChild(x);
    sheet.appendChild(head);
    var body = el('div', 'wala-body');
    body.appendChild(bodyNode);
    sheet.appendChild(body);
    ov.appendChild(sheet);
    ov.addEventListener('click', function (e) { if (e.target === ov) closeModal(); });
    document.body.appendChild(ov);
    document.documentElement.style.overflow = 'hidden';
    requestAnimationFrame(function () { ov.classList.add('open'); });
    ui.ov = ov;
    var first = sheet.querySelector('input');
    if (first) setTimeout(function () { try { first.focus(); } catch (e) {} }, 260);
    return sheet;
  }

  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ui.ov) closeModal(); });

  /* ---------- 로그인 화면 ---------- */
  function openLogin(provider) {
    loadConfig().then(function (cfg) {
      if (provider === 'email') return renderEmailStep();
      renderLoginHome();
    });
  }

  function renderLoginHome() {
    var box = el('div');
    box.appendChild(el('p', 'wala-sub', esc(t('signInSub'))));
    var cfg = state.config || { providers: {} };
    var gOn = !!(cfg.providers && cfg.providers.google && cfg.providers.google.enabled);
    var aOn = !!(cfg.providers && cfg.providers.apple && cfg.providers.apple.enabled);

    var g = el('button', 'wala-btn g', G_LOGO + '<span>' + esc(t('google')) + '</span>');
    g.type = 'button';
    g.addEventListener('click', function () { if (gOn) startGoogle(); else notReady(); });
    var a = el('button', 'wala-btn a', A_LOGO + '<span>' + esc(t('apple')) + '</span>');
    a.type = 'button';
    a.addEventListener('click', function () { if (aOn) startApple(); else notReady(); });
    box.appendChild(g);
    box.appendChild(a);
    box.appendChild(el('div', 'wala-or', '<span>' + esc(t('or')) + '</span>'));
    var e = el('button', 'wala-btn e', E_LOGO + '<span>' + esc(t('email')) + '</span>');
    e.type = 'button';
    e.addEventListener('click', function () { renderEmailStep(); });
    box.appendChild(e);
    box.appendChild(el('p', 'wala-terms', esc(t('terms'))));
    var err = el('p', 'wala-err');
    err.id = 'wala-err';
    box.appendChild(err);
    openModal(t('signInTitle'), box);

    function notReady() {
      var n = document.getElementById('wala-err');
      if (n) { n.style.color = '#8A6A1F'; n.textContent = t('notReady'); }
    }
  }

  /* Google — 공식 버튼을 우리 모달 안에 그려서 누르게 한다(팝업 차단 회피) */
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.async = true; s.defer = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('script')); };
      document.head.appendChild(s);
    });
  }

  function startGoogle() {
    var cfg = state.config || {};
    var clientId = (cfg.providers && cfg.providers.google && cfg.providers.google.clientId) || '';
    var box = el('div');
    box.appendChild(el('p', 'wala-sub', esc(t('google'))));
    var holder = el('div');
    holder.id = 'wala-gsi';
    holder.style.minHeight = '48px';
    box.appendChild(holder);
    box.appendChild(el('p', 'wala-err', '').cloneNode(false));
    var err = el('p', 'wala-err'); box.appendChild(err);
    var back = el('button', 'wala-back', '← ' + esc(t('back')));
    back.type = 'button';
    back.style.marginTop = '12px';
    back.addEventListener('click', renderLoginHome);
    box.appendChild(back);
    openModal(t('signInTitle'), box);
    loadScript('https://accounts.google.com/gsi/client').then(function () {
      try {
        google.accounts.id.initialize({
          client_id: clientId,
          ux_mode: 'popup',
          auto_select: false,
          cancel_on_tap_outside: true,
          callback: function (resp) {
            if (!resp || !resp.credential) { err.textContent = t('errNet'); return; }
            exchange('google', { credential: resp.credential });
          }
        });
        google.accounts.id.renderButton(holder, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', width: 320 });
      } catch (e) { err.textContent = t('notReady'); }
    }).catch(function () { err.textContent = t('errNet'); });
  }

  function startApple() {
    var cfg = state.config || {};
    var p = (cfg.providers && cfg.providers.apple) || {};
    var box = el('div');
    box.appendChild(el('p', 'wala-sub', esc(t('apple'))));
    var err = el('p', 'wala-err');
    var btn = el('button', 'wala-btn a', A_LOGO + '<span>' + esc(t('apple')) + '</span>');
    btn.type = 'button';
    box.appendChild(btn); box.appendChild(err);
    var back = el('button', 'wala-back', '← ' + esc(t('back')));
    back.type = 'button'; back.style.marginTop = '12px';
    back.addEventListener('click', renderLoginHome);
    box.appendChild(back);
    openModal(t('signInTitle'), box);
    loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js').then(function () {
      btn.addEventListener('click', function () {
        try {
          AppleID.auth.init({
            clientId: p.clientId, scope: 'name email',
            redirectURI: p.redirectUri || (location.origin + '/'), usePopup: true
          });
          AppleID.auth.signIn().then(function (res) {
            var idt = res && res.authorization && res.authorization.id_token;
            var name = '';
            try { name = (res.user && res.user.name && (res.user.name.firstName || '')) || ''; } catch (e) {}
            if (!idt) { err.textContent = t('errNet'); return; }
            exchange('apple', { identityToken: idt, name: name });
          }).catch(function () {});
        } catch (e) { err.textContent = t('notReady'); }
      });
    }).catch(function () { err.textContent = t('errNet'); });
  }

  /* ---------- 이메일 ---------- */
  function renderEmailStep() {
    var box = el('div');
    box.appendChild(el('p', 'wala-sub', esc(t('emailSub'))));
    var input = el('input', 'wala-input');
    input.type = 'email'; input.inputMode = 'email'; input.autocomplete = 'email';
    input.placeholder = t('emailPh');
    input.value = ui.email || '';
    box.appendChild(input);
    var err = el('p', 'wala-err');
    box.appendChild(err);
    var go = el('button', 'wala-btn e', esc(t('sendCode')));
    go.type = 'button'; go.style.marginTop = '12px';
    box.appendChild(go);
    var back = el('button', 'wala-back', '← ' + esc(t('back')));
    back.type = 'button'; back.style.marginTop = '4px'; back.style.display = 'block';
    back.addEventListener('click', renderLoginHome);
    box.appendChild(back);

    function submit() {
      var email = (input.value || '').trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { err.textContent = t('errEmail'); return; }
      go.disabled = true; go.textContent = t('loading');
      api('/api/auth/email/send-code', { method: 'POST', auth: false, body: { email: email, lang: lang() } }).then(function (d) {
        go.disabled = false; go.textContent = t('sendCode');
        if (!d.ok) { err.textContent = d.message || t('errNet'); return; }
        ui.email = email;
        renderCodeStep(email, d);
      });
    }
    go.addEventListener('click', submit);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
    openModal(t('emailTitle'), box);
  }

  function renderCodeStep(email, meta) {
    var box = el('div');
    box.appendChild(el('p', 'wala-sub', esc(t('codeSub'))));
    box.appendChild(el('p', 'wala-codeinfo', '<b>' + esc(t('sentTo')) + '</b> · ' + esc(email)));
    if (meta && meta.sent === false) box.appendChild(el('p', 'wala-note', esc(t('fallbackNote'))));
    var input = el('input', 'wala-input code');
    input.type = 'text'; input.inputMode = 'numeric'; input.autocomplete = 'one-time-code';
    input.maxLength = 6; input.placeholder = '••••••';
    box.appendChild(input);
    var err = el('p', 'wala-err');
    box.appendChild(err);
    var go = el('button', 'wala-btn dark', esc(t('verify')));
    go.type = 'button'; go.style.marginTop = '12px';
    box.appendChild(go);
    var resend = el('button', 'wala-resend', esc(t('resend')));
    resend.type = 'button'; resend.disabled = true;
    box.appendChild(resend);
    var back = el('button', 'wala-back', '← ' + esc(t('back')));
    back.type = 'button'; back.style.display = 'block'; back.style.marginTop = '6px';
    back.addEventListener('click', renderEmailStep);
    box.appendChild(back);

    ui.cooldown = (meta && meta.resendInSec) || 60;
    clearInterval(ui.timer);
    tick();
    ui.timer = setInterval(tick, 1000);
    function tick() {
      ui.cooldown--;
      if (ui.cooldown <= 0) { resend.disabled = false; resend.textContent = t('resend'); clearInterval(ui.timer); }
      else resend.textContent = ui.cooldown + t('resendIn');
    }

    function verify() {
      var code = (input.value || '').replace(/\D/g, '');
      if (code.length !== 6) { err.textContent = t('errCode'); return; }
      go.disabled = true; go.textContent = t('loading');
      api('/api/auth/email/verify', { method: 'POST', auth: false, body: { email: email, code: code, lang: lang(), deviceId: deviceId, deviceName: deviceName() } }).then(function (d) {
        go.disabled = false; go.textContent = t('verify');
        if (!d.ok) { err.textContent = d.message || t('errCode'); return; }
        setSession(d.token, d.user);
        closeModal();
        toast(t('login') + ' · ' + (d.user && d.user.email ? d.user.email : ''));
        syncAll('login');
      });
    }
    go.addEventListener('click', verify);
    input.addEventListener('input', function () { if (input.value.replace(/\D/g, '').length === 6) verify(); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') verify(); });

    resend.addEventListener('click', function () {
      if (resend.disabled) return;
      resend.disabled = true;
      api('/api/auth/email/send-code', { method: 'POST', auth: false, body: { email: email, lang: lang() } }).then(function (d) {
        if (d.ok) { ui.cooldown = d.resendInSec || 60; clearInterval(ui.timer); ui.timer = setInterval(tick, 1000); tick(); toast(t('sendCode')); }
        else { resend.disabled = false; err.textContent = d.message || t('errNet'); }
      });
    });
    openModal(t('codeTitle'), box);
  }

  /* ---------- Google/Apple 토큰 → 세션 ---------- */
  function exchange(provider, body) {
    body.lang = lang();
    body.deviceId = deviceId;
    body.deviceName = deviceName();
    api('/api/auth/' + provider, { method: 'POST', auth: false, body: body }).then(function (d) {
      if (!d.ok) {
        var n = document.getElementById('wala-err');
        if (n) n.textContent = d.message || t('errNet');
        toast(d.message || t('errNet'));
        return;
      }
      setSession(d.token, d.user);
      closeModal();
      toast(t('login') + ' · ' + (d.user && d.user.email ? d.user.email : ''));
      syncAll('login');
    });
  }

  /* ---------- 내 계정 ---------- */
  function openAccount() {
    if (!state.token) return openLogin();
    var box = el('div');
    box.appendChild(el('p', 'wala-sub', t('loading')));
    openModal(t('myAccount'), box);
    refresh().then(function () { renderAccount(box); });
  }

  function rel(iso) {
    if (!iso) return '';
    var d = Date.now() - Date.parse(iso);
    if (!isFinite(d) || d < 0) return t('justNow');
    var m = Math.floor(d / 60000);
    if (m < 1) return t('justNow');
    if (m < 60) return m + t('minAgo');
    var h = Math.floor(m / 60);
    if (h < 24) return h + t('hourAgo');
    return Math.floor(h / 24) + t('dayAgo');
  }
  function fmtBytes(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1024 / 1024).toFixed(1) + ' MB';
  }

  var NS_LABEL = {
    wsp_projects: 'W Sound Plot · 공연', wsp_gear: 'W Sound Plot · 보유 장비', wsp_state: 'W Sound Plot · 설정',
    wsp_plot_presets: 'W Sound Plot · 배치도 프리셋',
    wsm_state: 'W Stage Meet', wst_state: 'W Stage Talk', wstp_state: 'W Stage Plot',
    wstage_plot: 'W Stage Plot · 공연',
    wrf_state: 'W RF Plot', wlp_state: 'W Light Plot', wstage_state: 'W Stage Master',
    wcl_state: 'W Com Log', user_profile: '프로필', user_settings: '공통 설정'
  };

  function renderAccount(box) {
    box.innerHTML = '';
    var me = state.me || {};
    var u = (me.user || state.user) || {};
    var initial = (u.name || u.email || 'W').slice(0, 1).toUpperCase();
    var prof = el('div', 'wala-profile');
    var av = el('div', 'wala-av');
    if (u.picture) av.innerHTML = '<img src="' + esc(u.picture) + '" alt="">';
    else av.textContent = initial;
    prof.appendChild(av);
    var m = el('div', 'm');
    m.appendChild(el('div', 'wala-nm', esc(u.name || (u.email || '').split('@')[0]) +
      '<span class="wala-chip">' + esc(t('provider_' + (u.provider || 'email'))) + '</span>'));
    m.appendChild(el('div', 'wala-em', esc(u.email || '')));
    prof.appendChild(m);
    box.appendChild(prof);

    /* 라이선스 */
    var lic = el('div', 'wala-sec');
    lic.appendChild(el('h4', '', esc(t('license'))));
    var items = me.licenses || [];
    if (!items.length) lic.appendChild(el('div', 'wala-empty', esc(t('noLicense'))));
    items.forEach(function (x) {
      var row = el('div', 'wala-row');
      var mm = el('div', 'm');
      mm.appendChild(el('div', 't', esc(x.productName || x.product || '') + ' · ' + esc(x.planName || '')));
      mm.appendChild(el('div', 's mono', esc(x.key) + (x.expiresAt ? ' · ' + t('expire') + ' ' + esc(String(x.expiresAt).slice(0, 10)) : '') +
        ' · ' + (x.deviceCount || 0) + '/' + (me.maxDevices || 2) + t('devices')));
      row.appendChild(mm);
      var tag = el('span', 'wala-tag' + (x.expired ? ' off' : ''), esc(x.expired ? t('licenseExpired') : t('licenseActive')));
      row.appendChild(tag);
      lic.appendChild(row);
    });
    var keyrow = el('div', 'wala-keyrow');
    var kin = el('input', 'wala-input');
    kin.placeholder = t('keyPh'); kin.autocomplete = 'off';
    var kbtn = el('button', '', esc(t('register')));
    kbtn.type = 'button';
    kbtn.addEventListener('click', function () {
      var key = (kin.value || '').trim();
      if (key.length < 10) { toast(t('keyPh')); return; }
      kbtn.disabled = true;
      api('/api/account/activate-key', { method: 'POST', body: { key: key, deviceId: deviceId, deviceName: deviceName() } }).then(function (d) {
        kbtn.disabled = false;
        if (!d.ok) { toast(d.message || t('errNet')); return; }
        kin.value = '';
        toast(t('keyAdded'));
        refresh().then(function () { renderAccount(box); });
      });
    });
    keyrow.appendChild(kin); keyrow.appendChild(kbtn);
    lic.appendChild(keyrow);
    box.appendChild(lic);

    /* 동기화 */
    var sy = el('div', 'wala-sec');
    var h = el('h4', '', esc(t('sync')));
    sy.appendChild(h);
    var nss = (me.sync && me.sync.namespaces) || [];
    if (!nss.length) sy.appendChild(el('div', 'wala-empty', esc(t('syncEmpty'))));
    nss.forEach(function (n) {
      var row = el('div', 'wala-row');
      var mm = el('div', 'm');
      mm.appendChild(el('div', 't', esc(NS_LABEL[n.namespace] || n.namespace)));
      mm.appendChild(el('div', 's', fmtBytes(n.bytes) + ' · ' + rel(n.updatedAt) + ' · v' + (n.version || 1)));
      row.appendChild(mm);
      row.appendChild(el('span', 'wala-tag', esc(t('synced'))));
      sy.appendChild(row);
    });
    var sbtn = el('button', 'wala-btn o', esc(t('syncNow')));
    sbtn.type = 'button'; sbtn.style.marginTop = '8px';
    sbtn.addEventListener('click', function () {
      sbtn.disabled = true; sbtn.textContent = t('syncing');
      syncAll('manual').then(function () {
        refresh().then(function () { renderAccount(box); });
      });
    });
    sy.appendChild(sbtn);
    box.appendChild(sy);

    /* 기기 · 로그아웃 */
    var dv = el('div', 'wala-sec');
    dv.appendChild(el('h4', '', esc(t('device'))));
    dv.appendChild(el('div', 'wala-row', '<div class="m"><div class="t">' + esc((me.session && me.session.deviceName) || deviceName()) +
      '</div><div class="s">' + esc(u.email || '') + '</div></div>'));
    var lo = el('button', 'wala-btn o', esc(t('logout')));
    lo.type = 'button';
    lo.addEventListener('click', function () { doLogout(false); });
    dv.appendChild(lo);
    var loa = el('button', 'wala-btn o', esc(t('logoutAll')));
    loa.type = 'button';
    loa.addEventListener('click', function () { doLogout(true); });
    dv.appendChild(loa);
    box.appendChild(dv);
  }

  function doLogout(all) {
    api('/api/auth/logout', { method: 'POST', body: { all: !!all } }).then(function () {
      setSession('', null);
      state.me = null;
      closeModal();
      toast(t('logoutDone'));
    });
  }

  /* ---------- 기기 간 동기화 ---------- */
  var syncReg = {};   // namespace -> { apply, collect, merge, timer }
  var syncBusy = {};

  function metaAll() { return readJson(K.meta, {}) || {}; }
  function metaGet(ns) { return metaAll()[ns] || null; }
  function metaSet(ns, obj) {
    var all = metaAll();
    if (obj) all[ns] = obj; else delete all[ns];
    lsSet(K.meta, JSON.stringify(all));
  }
  function cacheGet(ns) { return readJson(CACHE_PREFIX + ns, null); }
  function cacheSet(ns, obj) { lsSet(CACHE_PREFIX + ns, JSON.stringify(obj)); }

  function applyRemote(ns, payload, meta) {
    var reg = syncReg[ns];
    if (reg && typeof reg.apply === 'function') {
      try { reg.apply(payload); } catch (e) {}
    }
    cacheSet(ns, { payload: payload, updatedAt: meta.updatedAt, version: meta.version });
    metaSet(ns, { serverUpdatedAt: meta.updatedAt, version: meta.version });
  }

  function push(ns, data, baseUpdatedAt, fromMerge) {
    if (!state.token) return Promise.resolve({ ok: false, code: 'login_required' });
    if (syncBusy[ns]) return Promise.resolve({ ok: false, code: 'busy' });
    syncBusy[ns] = true;
    var meta = metaGet(ns) || {};
    var base = baseUpdatedAt !== undefined ? baseUpdatedAt : (meta.serverUpdatedAt || null);
    return api('/api/sync/' + encodeURIComponent(ns), {
      method: 'PUT',
      body: { payload: data, deviceId: deviceId, baseUpdatedAt: base }
    }).then(function (d) {
      syncBusy[ns] = false;
      if (d && d.ok) {
        metaSet(ns, { serverUpdatedAt: d.updatedAt, version: d.version });
        cacheSet(ns, { payload: data, updatedAt: d.updatedAt, version: d.version });
        /* 두 기기 것을 합쳐 올린 경우에는 합친 결과를 화면에도 반영한다 */
        if (fromMerge) {
          var rg = syncReg[ns];
          if (rg && typeof rg.apply === 'function') { try { rg.apply(data); } catch (e) {} }
        }
        return d;
      }
      if (d && d.code === 'conflict' && d.server) {
        var reg = syncReg[ns];
        var merged = null;
        if (reg && typeof reg.merge === 'function') {
          try { merged = reg.merge(data, d.server.payload); } catch (e) { merged = null; }
        }
        if (merged !== null && merged !== undefined) {
          /* 합친 결과를 다시 올린다 (서버 최신 시각을 기준으로) */
          return push(ns, merged, d.server.updatedAt, true);
        }
        applyRemote(ns, d.server.payload, d.server);
        return { ok: false, code: 'conflict', applied: 'server' };
      }
      if (d && (d.code === 'login_required' || d.code === 'session_expired')) {
        setSession('', null);
      }
      return d || { ok: false, code: 'network' };
    });
  }

  function pull(ns) {
    if (!state.token) return Promise.resolve(null);
    return api('/api/sync/' + encodeURIComponent(ns)).then(function (d) {
      if (!d || !d.ok) return d;
      var local = metaGet(ns);
      if (d.empty) {
        var reg = syncReg[ns];
        var localData = null;
        if (reg && typeof reg.collect === 'function') { try { localData = reg.collect(); } catch (e) {} }
        if (localData !== null && localData !== undefined) return push(ns, localData, null);
        return d;
      }
      var remoteAt = Date.parse(d.updatedAt || '') || 0;
      var localAt = local ? (Date.parse(local.serverUpdatedAt || '') || 0) : 0;
      if (remoteAt > localAt) {
        applyRemote(ns, d.payload, d);
        return d;
      }
      return d;
    });
  }

  function reconcile(ns) {
    var meta = metaGet(ns);
    var cached = cacheGet(ns);
    var reg = syncReg[ns];
    if (!meta) {
      /* 이 기기가 처음 로그인 — 로컬 값이 있으면 올리고, 없으면 서버 값을 받는다 */
      return pull(ns);
    }
    var localAt = Date.parse(meta.serverUpdatedAt || '') || 0;
    var fresh = null;
    if (reg && typeof reg.collect === 'function') { try { fresh = reg.collect(); } catch (e) {} }
    var cachedAt = cached ? (Date.parse(cached.updatedAt || '') || 0) : 0;
    if (cachedAt > localAt && fresh !== null) {
      /* 이 기기에서 마지막으로 저장한 것이 서버보다 새로우면 먼저 올린다 */
      return push(ns, fresh, meta.serverUpdatedAt || null).then(function () { return pull(ns); });
    }
    return pull(ns);
  }

  var lastSyncAt = 0;
  function syncAll(reason) {
    if (!state.token) return Promise.resolve();
    var names = [];
    for (var n in syncReg) if (syncReg.hasOwnProperty(n)) names.push(n);
    if (!names.length) return Promise.resolve();
    lastSyncAt = Date.now();
    return names.reduce(function (p, ns) {
      return p.then(function () { return reconcile(ns); });
    }, Promise.resolve());
  }

  function register(ns, opts) {
    ns = String(ns || '').trim().toLowerCase();
    if (!/^[a-z0-9_]{2,40}$/.test(ns)) throw new Error('WALAuth.sync: namespace 는 a-z0-9_ 2~40자');
    syncReg[ns] = opts || {};
    if (state.token) reconcile(ns);
    return api;
  }

  function save(ns, data) {
    ns = String(ns || '').trim().toLowerCase();
    var now = new Date().toISOString();
    cacheSet(ns, { payload: data, updatedAt: now, localOnly: true });
    var reg = syncReg[ns];
    if (!reg) syncReg[ns] = reg = {};
    clearTimeout(reg.timer);
    reg.timer = setTimeout(function () {
      if (!state.token) return;
      push(ns, data);
    }, 1100);
  }

  function getCached(ns) {
    var c = cacheGet(String(ns || '').trim().toLowerCase());
    return c ? c.payload : null;
  }

  /* ---------- 훅 ---------- */
  window.addEventListener('storage', function (e) {
    if (!e.key) return;
    if (e.key === K.token) {
      state.token = e.newValue || '';
      state.user = readJson(K.user, null);
      emit();
      if (state.token) syncAll('storage');
    } else if (e.key === K.lang) {
      emit();
    }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && state.token && Date.now() - lastSyncAt > 60000) syncAll('visible');
  });

  /* 시작: 저장된 세션 살아 있는지 조용히 확인 */
  var ready = loadConfig().then(function () {
    if (!state.token) return null;
    return refresh().then(function (d) {
      if (d && d.ok) syncAll('boot');
      return d;
    });
  });

  /* ---------- 공연 단위 참가자 공유 ----------
     한 앱에서 공연을 만들면 8자리 공연 코드가 생긴다. 다른 앱에서 같은 공연을 고르면
     제목·날짜·공연장이 같을 때 같은 공연으로 묶이고, 참가자끼리는 앱마다 자기 namespace 만
     읽고 쓰면서도 서로의 최신 자료(회의록·음향·무대·RF)를 볼 수 있다. */

  function showPath(k, rest) { return '/api/shows/' + encodeURIComponent(k) + (rest || ''); }

  function getMyShows() {
    return api('/api/shows/my').then(function (d) { return (d && d.ok) ? (d.shows || []) : []; });
  }

  /* 공연 코드로 참가하거나, 같은 공연명·날짜·장소면 자동으로 같은 공연에 묶인다.
     opts: {showKey} | {title, date, time?, venue?, hall?, role?, part?} */
  function joinShow(opts) {
    return api('/api/shows/join', { method: 'POST', body: opts || {} });
  }

  function getShow(showKey) { return api(showPath(showKey)); }

  /* 공유 링크(?show=코드)로 로그인 없이 보는 읽기 전용 자료.
     공연 코드가 열쇠이고, 서버는 이메일·계정 id 를 빼고 돌려준다. 저장은 되지 않는다. */
  function getShowViewer(showKey) {
    return api(showPath(showKey, '/viewer'), { auth: false });
  }

  /* 그 공연의 참가자·자료 목록. namespace 를 주면 그 앱 자료만. */
  function pullShowData(showKey, namespace) {
    var q = namespace ? ('?namespace=' + encodeURIComponent(namespace)) : '';
    return api(showPath(showKey, '/sync') + q).then(function (d) {
      if (d && d.ok) {
        d.byNamespace = {};
        (d.payloads || []).forEach(function (p) { d.byNamespace[p.namespace] = p; });
      }
      return d;
    });
  }

  function pushShowData(showKey, namespace, data, baseUpdatedAt) {
    return api(showPath(showKey, '/sync/' + encodeURIComponent(namespace)), {
      method: 'PUT',
      body: { payload: data, baseUpdatedAt: baseUpdatedAt || undefined, deviceId: deviceId }
    });
  }

  function leaveShow(showKey) { return api(showPath(showKey, '/leave'), { method: 'POST', body: {} }); }

  /* 앱이 공연 하나 + 자기 namespace 를 붙여 두고 계속 쓰는 도우미.
       var link = WALAuth.shows.attach(showKey, 'wsp_sound', {
         apply: function (data, meta) { ... },        // 다른 사람/다른 앱이 저장한 최신 자료
         merge: function (local, server) { ... },     // 둘 다 고쳤을 때
         onMembers: function (members) { ... }        // 참가자 목록이 바뀔 때
       });
       link.pull();            // 지금 최신 자료 받기
       link.save(data);        // 바뀔 때마다 (1.1초 모아서 올림)
       link.push(data);        // 바로 올리기 */
  function attachShow(showKey, namespace, handlers) {
    handlers = handlers || {};
    var base = null;
    var timer = null;
    var busy = false;

    function pull() {
      return pullShowData(showKey).then(function (d) {
        if (!d || !d.ok) return d;
        var mine = (d.byNamespace || {})[namespace];
        if (mine) {
          base = mine.updatedAt || base;
          if (typeof handlers.apply === 'function') { try { handlers.apply(mine.payload, mine); } catch (e) {} }
        }
        if (typeof handlers.onMembers === 'function') { try { handlers.onMembers(d.members || []); } catch (e) {} }
        return d;
      });
    }

    function push(data) {
      if (busy) return Promise.resolve({ ok: false, code: 'busy' });
      busy = true;
      return pushShowData(showKey, namespace, data, base).then(function (d) {
        busy = false;
        if (d && d.ok) { base = d.updatedAt; return d; }
        if (d && d.code === 'conflict' && d.server) {
          var merged = null;
          if (typeof handlers.merge === 'function') { try { merged = handlers.merge(data, d.server.payload); } catch (e) { merged = null; } }
          if (merged !== null && merged !== undefined) {
            base = d.server.updatedAt;
            return pushShowData(showKey, namespace, merged, base).then(function (r) {
              if (r && r.ok) {
                base = r.updatedAt;
                if (typeof handlers.apply === 'function') { try { handlers.apply(merged, r); } catch (e) {} }
              }
              return r;
            });
          }
          base = d.server.updatedAt;
          if (typeof handlers.apply === 'function') { try { handlers.apply(d.server.payload, d.server); } catch (e) {} }
          return { ok: false, code: 'conflict', applied: 'server' };
        }
        return d || { ok: false, code: 'network' };
      });
    }

    function save(data) {
      clearTimeout(timer);
      timer = setTimeout(function () { push(data); }, 1100);
    }

    return { showKey: showKey, namespace: namespace, pull: pull, push: push, save: save, base: function () { return base; } };
  }

  /* 앱에 이미 있는 공연 정보로 공유에 연결 (없으면 이 사람이 만든 공연이 된다) */
  function linkShow(show) {
    show = show || {};
    return joinShow({
      showKey: show.showKey || show.key || '',
      title: show.title || show.name || '',
      date: show.date || '', time: show.time || '', venue: show.venue || '', hall: show.hall || '',
      role: show.role || '', part: show.part || ''
    });
  }

  /* ---------- 공개 ---------- */
  window.WALAuth = {
    version: VERSION,
    apiBase: API,
    ready: ready,
    lang: lang,
    setLang: function (l) {
      if (LANGS.indexOf(l) < 0) return;
      lsSet(K.lang, l);
      if (ui.ov) {
        /* 열려 있는 화면은 닫고 다시 연다 (문구 언어 반영) */
        var wasAccount = !!(state.me && document.querySelector('.wala-profile'));
        closeModal();
        if (wasAccount) openAccount();
      }
    },
    onChange: function (fn) {
      if (typeof fn === 'function') { state.listeners.push(fn); try { fn(state.user); } catch (e) {} }
      return function () {
        var i = state.listeners.indexOf(fn);
        if (i >= 0) state.listeners.splice(i, 1);
      };
    },
    user: function () { return state.user; },
    token: function () { return state.token; },
    isLoggedIn: function () { return !!state.token; },
    config: function () { return state.config; },
    limit: function () { return null; },
    refresh: refresh,
    fetch: api,
    openLogin: openLogin,
    openAuthModal: openLogin,
    openAccount: openAccount,
    close: closeModal,
    loginWithEmail: renderEmailStep,
    activateKey: function (key) {
      return api('/api/account/activate-key', { method: 'POST', body: { key: key, deviceId: deviceId, deviceName: deviceName() } });
    },
    licenses: function () { return api('/api/account/licenses'); },
    logout: function (all) {
      return api('/api/auth/logout', { method: 'POST', body: { all: !!all } }).then(function () {
        setSession('', null); state.me = null;
      });
    },
    toast: toast,
    deviceId: function () { return deviceId; },
    getMyShows: getMyShows,
    joinShow: joinShow,
    getShow: getShow,
    showViewer: getShowViewer,
    pullShowData: pullShowData,
    pushShowData: pushShowData,
    leaveShow: leaveShow,
    shows: {
      my: getMyShows,
      join: joinShow,
      get: getShow,
      viewer: getShowViewer,
      link: linkShow,
      pull: pullShowData,
      push: pushShowData,
      attach: attachShow,
      leave: leaveShow
    },
    sync: {
      register: register,
      save: save,
      pull: pull,
      push: function (ns, data) { return push(String(ns).toLowerCase(), data); },
      reconcile: function (ns) { return reconcile(String(ns).toLowerCase()); },
      all: syncAll,
      cached: getCached,
      configured: function () { return Object.keys(syncReg); }
    }
  };

  /* 내 계정 버튼을 원하는 자리에 붙이는 도우미 (헤더 등) */
  window.WALAuth.mountButton = function (container, opts) {
    opts = opts || {};
    if (!container) return null;
    ensureStyle();
    var b = el('button', opts.className || 'wala-mountbtn');
    b.type = 'button';
    function paint(u) {
      b.innerHTML = U_LOGO + '<span>' + esc(u ? t('account') : t('login')) + '</span>';
      b.setAttribute('aria-label', u ? t('account') : t('login'));
      b.dataset.state = u ? 'in' : 'out';
    }
    paint(state.user);
    b.addEventListener('click', function () { if (state.token) openAccount(); else openLogin(); });
    window.WALAuth.onChange(paint);
    container.appendChild(b);
    return b;
  };

})();
