/* ============================================================
   W ArtSound Lab · 전 앱 문구 · 원격 설정 런타임  (2026-12-10, v1)
   ------------------------------------------------------------
   붙이는 방법 — 앱의 </body> 앞에 한 줄:
     <script src="https://w-artsound-lab.github.io/shared/wal-copy.js?v=1" defer></script>

   하는 일
     1) 서버(/api/copy)에서 그 앱·언어의 수정 문구를 받아 화면의 글자를 바꾼다.
        · 원문 텍스트 그대로 맞춰 바꾼다(텍스트 노드만, 안전하게).
        · placeholder · title · aria-label · alt · 버튼 value 도 바꾼다.
        · 앱이 나중에 그리는 모달·목록도 MutationObserver 로 따라가며 바꾼다.
        · data-i18n 키가 있으면 키로도 찾는다.
     2) 원격 설정(config)을 적용한다.
        · 배너: 대문·전 앱 상단 공지 (문구·링크·ON/OFF·대상 앱)
        · 카드: 대문 앱 카드의 배지·소개·순서·숨김·링크 상태
     3) ?edit_copy=1 로 열면 화면을 보면서 글자를 직접 고치는 편집 바가 뜬다.
        (관리자 대시보드에서 발급한 4시간 문구 편집 토큰 또는 관리자 로그인 사용)
   ============================================================ */
(function () {
  'use strict';
  if (window.WALCopy) return;

  var API = 'https://wal-license-api.gumiartsound.workers.dev';
  var VERSION = 1;
  var CACHE_PREFIX = 'wal.copy.v1.';

  /* 앱 이름 — 경로로 알아낸다(주소를 하나로 합쳐도 그대로 동작). */
  var APP_ROUTES = [
    ['/w-sound-plot', 'wsp'],
    ['/w-stage-meet', 'wsm'],
    ['/w-stage-plot', 'wstp'],
    ['/w-stage-master', 'wstm'],
    ['/w-rf-plot', 'wrf'],
    ['/w-stage-talk', 'wstlk'],
    ['/w-light-plot', 'wlp'],
    ['/w-com-log', 'wcl']
  ];
  var APP_NAMES = {
    hub: '대문', wsp: 'W Sound Plot', wsm: 'W Stage Meet', wstp: 'W Stage Plot',
    wstm: 'W Stage Master', wrf: 'W RF Plot', wstlk: 'W Stage Talk',
    wlp: 'W Light Plot', wcl: 'W Com Log'
  };
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];

  function detectApp() {
    var p = String(location.pathname || '/').toLowerCase();
    for (var i = 0; i < APP_ROUTES.length; i++) {
      if (p.indexOf(APP_ROUTES[i][0]) === 0) return APP_ROUTES[i][1];
    }
    return 'hub';
  }
  function normLang(v) {
    var s = String(v || '').toLowerCase();
    if (s.indexOf('ko') === 0) return 'ko';
    if (s.indexOf('zh') === 0) return 'zh';
    if (s.indexOf('ja') === 0) return 'ja';
    if (s.indexOf('en') === 0) return 'en';
    return 'ko';
  }
  function curLang() {
    var l = document.documentElement.getAttribute('lang');
    if (l) return normLang(l);
    try { var v = localStorage.getItem('wal_lang_v1') || localStorage.getItem('wal-hub-lang'); if (v) return normLang(v); } catch (e) {}
    return 'ko';
  }
  function hash(str) {
    var s = String(str == null ? '' : str), h = 2166136261;
    for (var i = 0; i < s.length; i++) { h = (h ^ s.charCodeAt(i)) >>> 0; h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function pickLang(v, lang) {
    if (v == null) return '';
    if (typeof v === 'string') return v;
    if (typeof v === 'object') return String(v[lang] || v.ko || v.en || '');
    return String(v);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ── 상태 ─────────────────────────────────────────── */
  var S = {
    app: detectApp(), lang: curLang(),
    items: [], byText: null, byKey: null,
    config: {}, loaded: false, loading: false,
    timer: 0, full: 0, lastSet: new WeakMap(), origOf: new WeakMap(), edit: false, applying: false
  };

  function buildMaps(items) {
    var t = Object.create(null), k = Object.create(null);
    (items || []).forEach(function (it) {
      var o = String(it.o == null ? '' : it.o), c = String(it.c == null ? '' : it.c);
      if (!o || !c || o === c) return;
      if (String(it.k || '').indexOf('k:') === 0) k[String(it.k).slice(2)] = c;
      else t[o] = c;
    });
    S.byText = t; S.byKey = k;
  }
  function lookup(text) {
    if (!S.byText || !text) return '';
    var c = S.byText[text];
    return typeof c === 'string' ? c : '';
  }

  /* ── 캐시 (즉시 그리기 → 백그라운드 최신화) ────────── */
  function cacheKey() { return CACHE_PREFIX + S.app + '.' + S.lang; }
  function readCache() {
    try {
      var raw = localStorage.getItem(cacheKey());
      if (!raw) return null;
      var j = JSON.parse(raw);
      if (!j || !j.at) return null;
      return j;
    } catch (e) { return null; }
  }
  function writeCache(data) {
    try {
      localStorage.setItem(cacheKey(), JSON.stringify({
        at: Date.now(), items: data.items || [], config: data.config || {}
      }));
    } catch (e) {}
    try { localStorage.removeItem('wal.copy.v0.' + S.app + '.' + S.lang); } catch (e) {}
  }

  /* ── 서버에서 받기 ────────────────────────────────── */
  function load() {
    if (S.loading) return;
    S.loading = true;
    var app = S.app, lang = S.lang;
    var url = API + '/api/copy?app=' + encodeURIComponent(app) + '&lang=' + encodeURIComponent(lang) + '&v=' + VERSION;
    fetch(url, { cache: 'default' }).then(function (r) { return r.json(); }).then(function (d) {
      S.loading = false;
      if (app !== S.app || lang !== S.lang) return;      /* 그사이 언어가 바뀌었으면 버린다 */
      if (!d || !d.ok) return;
      S.items = d.items || [];
      S.config = d.config || {};
      buildMaps(S.items);
      S.loaded = true;
      writeCache(d);
      /* 서버에서 지운 문구(복원)는 화면에 남은 수정본을 먼저 원래대로 되돌린 뒤 다시 입힌다. */
      restoreAllDom();
      runAll();
      startObserving();
    }).catch(function () { S.loading = false; });
  }

  /* ── 글자 바꾸기 ──────────────────────────────────── */
  function skipNode(node) {
    var p = node.parentNode;
    if (!p || p.nodeType !== 1) return true;
    var tag = p.nodeName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA') return true;
    if (p.closest && p.closest('[data-wc-ui]')) return true;
    if (p.isContentEditable) return true;
    return false;
  }
  function applyTextNode(node) {
    if (!S.byText) return;
    if (skipNode(node)) return;
    var raw = node.nodeValue || '';
    var t = raw.trim();
    if (!t) return;
    if (S.lastSet && S.lastSet.get(node) === raw) return;
    var c = lookup(t);
    if (!c || c === t) return;
    var i = raw.indexOf(t);
    var next = raw.slice(0, i) + c + raw.slice(i + t.length);
    try {
      S.origOf.set(node, t);
      node.nodeValue = next;
      S.lastSet.set(node, next);
      mirrorDataAttrs(node.parentNode, t, c);
    } catch (e) {}
  }
  /* 대문처럼 data-ko·data-en… 를 다시 textContent 로 그리는 앱은 그 속성도 같이 바꿔야
     언어를 바꿔도 수정본이 유지된다. */
  function mirrorDataAttrs(el, original, custom) {
    if (!el || el.nodeType !== 1) return;
    if (original === custom) return;
    var langs = ['ko', 'en', 'zh', 'ja'];
    for (var i = 0; i < langs.length; i++) {
      var a = 'data-' + langs[i];
      if (el.getAttribute && el.getAttribute(a) === original) { try { el.setAttribute(a, custom); } catch (e) {} }
    }
  }
  function applyAttrsIn(root) {
    if (!S.byText || !root || root.nodeType !== 1) return;
    var list;
    try { list = root.querySelectorAll('[placeholder],[title],[aria-label],[alt],input[type="submit"],input[type="button"]'); } catch (e) { return; }
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.closest && el.closest('[data-wc-ui]')) continue;
      for (var j = 0; j < ATTRS.length; j++) {
        var a = ATTRS[j], v = el.getAttribute(a);
        if (!v) continue;
        var t = v.trim(), c = lookup(t);
        if (!c || c === t) continue;
        var k = v.indexOf(t);
        try { el.setAttribute(a, v.slice(0, k) + c + v.slice(k + t.length)); } catch (e) {}
      }
      var tag = el.tagName, type = (el.getAttribute('type') || '').toLowerCase();
      if (tag === 'INPUT' && (type === 'submit' || type === 'button')) {
        var vv = el.value || '', tt = vv.trim(), cc = lookup(tt);
        if (cc && cc !== tt) { var kk = vv.indexOf(tt); try { el.value = vv.slice(0, kk) + cc + vv.slice(kk + tt.length); } catch (e) {} }
      }
    }
  }
  function walk(root) {
    if (!S.byText || !root) return;
    if (root.nodeType === 3) { applyTextNode(root); return; }
    if (root.nodeType !== 1) return;
    applyTextNode(root);                 /* 요소 앞뒤 공백 텍스트 노드 */
    try {
      var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      var n;
      while ((n = w.nextNode())) applyTextNode(n);
    } catch (e) {}
    applyAttrsIn(root);
  }
  function runAll() {
    if (!S.byText) return;
    walk(document.body);
    applyConfig();
  }

  /* ── 원격 설정: 배너 ──────────────────────────────── */
  var BANNER_ID = 'wal-copy-banner';
  function bannerDismissed(sig) {
    try { return localStorage.getItem('wal.copy.banner.dismiss') === sig; } catch (e) { return false; }
  }
  function applyBanner() {
    var b = S.config && S.config.banner;
    var old = document.getElementById(BANNER_ID);
    if (!b || b.on === false || b.on === 'off' || b.on === 0) { if (old && old.parentNode) old.parentNode.removeChild(old); return; }
    var apps = b.apps;
    if (apps && apps.length && apps.indexOf('*') < 0 && apps.indexOf(S.app) < 0) {
      if (old && old.parentNode) old.parentNode.removeChild(old);
      return;
    }
    var text = pickLang(b.text, S.lang);
    if (!text) { if (old && old.parentNode) old.parentNode.removeChild(old); return; }
    var href = String(b.href || '');
    var sig = String(hash(text + '|' + href) + '-' + (b.rev || 1));
    if (b.dismissible !== false && bannerDismissed(sig)) {
      if (old && old.parentNode) old.parentNode.removeChild(old);
      return;
    }
    if (old && old.getAttribute('data-sig') === sig) return;
    if (old && old.parentNode) old.parentNode.removeChild(old);

    var kind = b.kind === 'warn' ? 'warn' : (b.kind === 'urgent' ? 'urgent' : 'info');
    var bg = kind === 'urgent' ? 'linear-gradient(96deg,#E5484D,#B3261E)'
      : kind === 'warn' ? 'linear-gradient(96deg,#F1B846,#E39A1B)'
        : 'linear-gradient(96deg,#0E2A5A,#0A1F45)';
    var fg = kind === 'warn' ? '#231603' : '#F4F8FF';
    var el = document.createElement('div');
    el.id = BANNER_ID;
    el.setAttribute('data-wc-ui', '1');
    el.setAttribute('data-sig', sig);
    el.setAttribute('role', 'status');
    el.style.cssText = 'position:sticky;top:0;left:0;right:0;z-index:2147482000;display:flex;align-items:center;gap:10px;' +
      'padding:11px 14px calc(11px + env(safe-area-inset-bottom,0px));font:600 13.5px/1.45 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Pretendard",sans-serif;' +
      'background:' + bg + ';color:' + fg + ';box-shadow:0 6px 22px rgba(4,10,26,.28);' +
      'padding-bottom:11px;letter-spacing:-.2px;';
    var body = href
      ? '<a href="' + esc(href) + '" style="flex:1;min-width:0;color:inherit;text-decoration:none;display:flex;align-items:center;gap:8px;">' +
        '<span style="flex:1;min-width:0;">' + esc(text) + '</span><span style="opacity:.85;font-weight:800;">›</span></a>'
      : '<span style="flex:1;min-width:0;">' + esc(text) + '</span>';
    el.innerHTML = body + (b.dismissible === false ? '' :
      '<button type="button" aria-label="닫기" style="flex:none;border:0;background:transparent;color:inherit;font-size:17px;line-height:1;opacity:.8;padding:4px 6px;cursor:pointer;">✕</button>');
    var btn = el.querySelector('button');
    if (btn) btn.addEventListener('click', function () {
      try { localStorage.setItem('wal.copy.banner.dismiss', sig); } catch (e) {}
      if (el.parentNode) el.parentNode.removeChild(el);
    });
    if (document.body) document.body.insertBefore(el, document.body.firstChild);
  }

  /* ── 원격 설정: 대문 앱 카드 ──────────────────────── */
  var CARD_NAMES = {
    'w sound plot': 'wsp', 'w rf plot': 'wrf', 'w stage talk': 'wstlk', 'w com log': 'wcl',
    'w stage meet': 'wsm', 'w stage plot': 'wstp', 'w stage master': 'wstm', 'w light plot': 'wlp'
  };
  var BADGE_KINDS = { beta: 1, preview: 1, dev: 1, free: 1, guide: 1, soon: 1 };
  function cardId(el) {
    var id = el.getAttribute('data-app');
    if (id) return id;
    var t = el.querySelector('.t');
    var name = (t && t.textContent || '').trim().toLowerCase();
    return CARD_NAMES[name] || '';
  }
  function setBadge(el, c) {
    var badge = el.querySelector('.badge');
    var kind = String(c.badgeKind || '');
    var text = pickLang(c.badge, S.lang) || pickLang(c.badgeText, S.lang);
    if (kind === 'none') { if (badge && badge.parentNode) badge.parentNode.removeChild(badge); return; }
    if (!kind && !text) return;
    if (!badge) {
      var row = el.querySelector('.row');
      if (!row) return;
      badge = document.createElement('span');
      row.insertBefore(badge, row.firstChild);
    }
    /* 같은 값을 다시 쓰면 textContent 대입이 또 다른 DOM 변경을 만들어
       MutationObserver 와 핑퐁한다. 값이 다를 때만 쓴다. */
    var cls = kind && BADGE_KINDS[kind] ? 'badge ' + kind : badge.className;
    if (kind && BADGE_KINDS[kind] && badge.className !== cls) badge.className = cls;
    if (text && badge.textContent !== text) badge.textContent = text;
  }
  function setLink(el, c) {
    var state = String(c.link || '');
    var a = el.tagName === 'A' ? el : null;
    if (state === '' || state === 'auto') return;
    if (state === 'off') { el.style.display = 'none'; return; }
    if (state === 'on') {
      if (a && a.getAttribute('data-wc-href')) { a.setAttribute('href', a.getAttribute('data-wc-href')); a.removeAttribute('data-wc-href'); }
      el.removeAttribute('aria-disabled');
      el.classList.remove('soon');
      el.style.cursor = '';
      return;
    }
    var url = state === 'soon' ? '' : state;
    if (a) {
      if (!a.getAttribute('data-wc-href')) a.setAttribute('data-wc-href', a.getAttribute('href') || '');
      if (url) a.setAttribute('href', url);
      else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); }
    }
    el.classList.toggle('soon', !url);
    el.style.cursor = url ? 'pointer' : 'default';
    if (url && el.getAttribute('data-wc-nav') !== '1') {
      el.setAttribute('data-wc-nav', '1');
      el.addEventListener('click', function (e) {
        var cur = el.getAttribute('data-wc-href');
        if (!el.classList.contains('soon')) return;
        e.preventDefault();
      }, true);
    }
  }
  function applyCards() {
    var cfg = S.config && S.config.cards;
    if (!cfg || S.applying) return;
    var box = document.getElementById('links');
    if (!box) return;
    S.applying = true;
    try {
      var kids = Array.prototype.slice.call(box.children);
      for (var i = 0; i < kids.length; i++) {
        var el = kids[i];
        var id = cardId(el);
        if (!id || !cfg[id]) continue;
        var c = cfg[id] || {};
        var disp = c.hidden === true ? 'none' : '';
        if (el.style.display !== disp) el.style.display = disp;
        if (disp === 'none') continue;
        if (c.order !== undefined && c.order !== null && c.order !== '' && el.style.order !== String(Number(c.order) || 0)) {
          el.style.order = String(Number(c.order) || 0);
        }
        setBadge(el, c);
        var title = pickLang(c.title, S.lang);
        if (title) { var tEl = el.querySelector('.t'); if (tEl && tEl.textContent !== title) tEl.textContent = title; }
        var sub = pickLang(c.sub, S.lang);
        if (sub) { var sEl = el.querySelector('.s'); if (sEl && sEl.textContent !== sub) sEl.textContent = sub; }
        setLink(el, c);
      }
    } finally { S.applying = false; }
  }
  function applyConfig() {
    try { applyBanner(); } catch (e) {}
    try { applyCards(); } catch (e) {}
  }

  /* ── 지켜보기 ─────────────────────────────────────── */
  var mo = null;
  function schedule() {
    if (S.timer) return;
    S.timer = setTimeout(function () { S.timer = 0; runAll(); }, 60);
  }
  function startObserving() {
    if (mo || !document.body) return;
    if (!S.byText || !Object.keys(S.byText).length) {
      /* 바꿀 문구가 없어도 설정(배너·카드)이 있으면 지켜본다. */
      var hasCfg = S.config && (S.config.banner || S.config.cards);
      if (!hasCfg) return;
    }
    mo = new MutationObserver(function (muts) {
      if (!S.loaded || S.applying) return;
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'characterData') { applyTextNode(m.target); }
        else if (m.type === 'childList') {
          for (var j = 0; j < m.addedNodes.length; j++) {
            var n = m.addedNodes[j];
            if (n.nodeType !== 1) continue;
            if (n.getAttribute && n.getAttribute('data-wc-ui')) continue;
            if (n.closest && n.closest('[data-wc-ui]')) continue;
            walk(n);
          }
          if (S.config && S.config.cards) applyCards();
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    /* 언어 전환은 앱이 <html lang> 을 바꾼다 → 그때 그 언어 문구를 다시 받는다. */
    try {
      new MutationObserver(function () {
        var l = curLang();
        if (l === S.lang) return;
        S.lang = l;
        var c = readCache();
        if (c) { S.items = c.items || []; S.config = c.config || {}; buildMaps(S.items); restoreAllDom(); runAll(); applyConfig(); }
        load();
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    } catch (e) {}
  }

  /* ══════════════════════════════════════════════════
     앱 안 직접 수정 (관리자)
     ══════════════════════════════════════════════════ */
  function editToken() {
    /* 방금 비밀번호로 인증한 세션(sessionStorage)을 먼저 쓴다 — 대시보드가 준 토큰이 만료돼도 바로 이어서 고칠 수 있다. */
    try {
      return sessionStorage.getItem('wal.copy.session') || localStorage.getItem('wal.copy.token') || '';
    } catch (e) { return ''; }
  }
  function setSession(tok) {
    try { sessionStorage.setItem('wal.copy.session', tok); } catch (e) {}
  }
  function apiCall(method, path, body, withAuth) {
    var headers = { 'Content-Type': 'application/json' };
    if (withAuth) {
      var t = editToken();
      if (t) { headers['X-Copy-Token'] = t; headers['X-Admin-Session'] = t; }
    }
    return fetch(API + path, {
      method: method, headers: headers,
      body: body ? JSON.stringify(body) : undefined, cache: 'no-store'
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok || (d && d.ok === false)) {
          var e = new Error((d && d.message) || ('요청 실패 (' + r.status + ')'));
          e.status = r.status; throw e;
        }
        return d;
      });
    });
  }

  var editUI = null;
  function ui() {
    if (editUI) return editUI;
    var root = document.createElement('div');
    root.id = 'wal-copy-ui';
    root.setAttribute('data-wc-ui', '1');
    root.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147482500;pointer-events:none;' +
      'font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Pretendard",sans-serif;';
    root.innerHTML =
      '<div id="wc-pill" style="pointer-events:auto;position:fixed;right:14px;bottom:calc(16px + env(safe-area-inset-bottom,0px));' +
      'display:none;align-items:center;gap:8px;padding:10px 15px;border-radius:999px;border:1px solid rgba(241,184,70,.45);' +
      'background:rgba(6,16,38,.94);color:#F1B846;font-size:13px;font-weight:800;box-shadow:0 10px 30px rgba(0,0,0,.45);cursor:pointer;' +
      'backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);">문구 수정</div>' +
      '<div id="wc-bar" style="pointer-events:auto;display:none;position:fixed;left:0;right:0;bottom:0;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));' +
      'background:rgba(4,10,24,.97);border-top:1px solid rgba(241,184,70,.35);color:#E8EEF9;box-shadow:0 -12px 40px rgba(0,0,0,.5);' +
      'backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);">' +
      '<div style="display:flex;align-items:center;gap:10px;max-width:1100px;margin:0 auto;">' +
      '<b style="color:#F1B846;font-size:13px;white-space:nowrap;">문구 수정</b>' +
      '<span id="wc-where" style="font-size:11.5px;opacity:.72;white-space:nowrap;"></span>' +
      '<span id="wc-msg" style="flex:1;min-width:0;font-size:11.5px;opacity:.85;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></span>' +
      '<button id="wc-mode" type="button" style="border:1px solid rgba(19,198,214,.5);background:rgba(19,198,214,.14);color:#8FE9F2;border-radius:8px;padding:7px 11px;font-size:12px;font-weight:800;cursor:pointer;">수정 모드</button>' +
      '<button id="wc-list" type="button" style="border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#E8EEF9;border-radius:8px;padding:7px 11px;font-size:12px;font-weight:700;cursor:pointer;">목록</button>' +
      '<button id="wc-key" type="button" style="border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#E8EEF9;border-radius:8px;padding:7px 11px;font-size:12px;font-weight:700;cursor:pointer;">인증</button>' +
      '<button id="wc-close" type="button" aria-label="닫기" style="border:0;background:transparent;color:#9FB0CC;font-size:17px;cursor:pointer;padding:4px 6px;">✕</button>' +
      '</div></div>' +
      '<div id="wc-panel" style="pointer-events:auto;display:none;position:fixed;left:50%;transform:translateX(-50%);bottom:96px;width:min(560px,calc(100vw - 24px));' +
      'max-height:min(70vh,560px);overflow:auto;background:#0A1730;border:1px solid rgba(241,184,70,.35);border-radius:16px;color:#E8EEF9;' +
      'box-shadow:0 24px 60px rgba(0,0,0,.55);padding:14px;"></div>';
    document.body.appendChild(root);
    editUI = {
      root: root,
      pill: root.querySelector('#wc-pill'),
      bar: root.querySelector('#wc-bar'),
      panel: root.querySelector('#wc-panel'),
      msg: root.querySelector('#wc-msg'),
      where: root.querySelector('#wc-where'),
      modeBtn: root.querySelector('#wc-mode')
    };
    editUI.where.textContent = (APP_NAMES[S.app] || S.app) + ' · ' + S.lang.toUpperCase();
    editUI.pill.addEventListener('click', function () { toggleEdit(true); });
    root.querySelector('#wc-close').addEventListener('click', function () {
      editUI.bar.style.display = 'none';
      editUI.pill.style.display = 'flex';
      toggleEdit(false);
      try { localStorage.setItem('wal.copy.bar', '0'); } catch (e) {}
    });
    editUI.modeBtn.addEventListener('click', function () { toggleEdit(!S.edit); });
    root.querySelector('#wc-list').addEventListener('click', showList);
    root.querySelector('#wc-key').addEventListener('click', showAuth);
    return editUI;
  }
  function toast(text, err) {
    var u = ui();
    u.msg.textContent = text || '';
    u.msg.style.color = err ? '#FF9A9A' : '#9FE6B4';
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { u.msg.textContent = ''; }, 4200);
  }

  /* 수정 모드 — 마우스를 올린 글자에 테두리를 보여 주고, 누르면 그 글자를 고친다. */
  var hoverEl = null;
  function onMove(e) {
    if (!S.edit) return;
    var el = e.target;
    if (!el || el.nodeType !== 1 || (el.closest && el.closest('[data-wc-ui]'))) return;
    if (hoverEl === el) return;
    if (hoverEl) hoverEl.style.outline = '';
    hoverEl = el;
    if (el.style) el.style.outline = '2px dashed rgba(241,184,70,.85)';
  }
  function onClick(e) {
    if (!S.edit) return;
    var el = e.target;
    if (!el || (el.closest && el.closest('[data-wc-ui]'))) return;
    e.preventDefault(); e.stopPropagation();
    var node = textNodeAt(e.clientX, e.clientY) || firstTextNode(el);
    var original = '';
    if (node && node.nodeValue && node.nodeValue.trim()) original = node.nodeValue.trim();
    else if (el.textContent && el.textContent.trim()) original = el.textContent.trim();
    if (!original) return;
    openEditor(original, node, el);
  }
  function textNodeAt(x, y) {
    try {
      var r = null;
      if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(x, y);
      else if (document.caretPositionFromPoint) {
        var p = document.caretPositionFromPoint(x, y);
        if (p) return p.offsetNode;
      }
      if (r && r.startContainer && r.startContainer.nodeType === 3) return r.startContainer;
    } catch (e) {}
    return null;
  }
  function firstTextNode(el) {
    if (!el) return null;
    try {
      var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n;
      while ((n = w.nextNode())) { if (n.nodeValue && n.nodeValue.trim()) return n; }
    } catch (e) {}
    return null;
  }
  function toggleEdit(on) {
    S.edit = !!on;
    var u = ui();
    u.bar.style.display = 'flex';
    u.pill.style.display = 'none';
    u.modeBtn.textContent = S.edit ? '수정 모드 켜짐' : '수정 모드';
    u.modeBtn.style.background = S.edit ? 'rgba(241,184,70,.9)' : 'rgba(19,198,214,.14)';
    u.modeBtn.style.color = S.edit ? '#231603' : '#8FE9F2';
    if (S.edit) {
      u.bar.style.display = 'flex';
      toast('고칠 글자를 눌러 주세요.');
      document.addEventListener('mousemove', onMove, true);
      document.addEventListener('click', onClick, true);
    } else {
      if (hoverEl) { hoverEl.style.outline = ''; hoverEl = null; }
      document.removeEventListener('mousemove', onMove, true);
      document.removeEventListener('click', onClick, true);
    }
  }

  /* 편집 창 */
  function openEditor(original, node, el) {
    var u = ui();
    var current = lookup(original) || original;
    var panel = u.panel;
    panel.style.display = 'block';
    panel.innerHTML =
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">' +
      '<b style="color:#F1B846;font-size:13px;">문구 고치기</b>' +
      '<span style="font-size:11px;opacity:.7;">' + esc(APP_NAMES[S.app] || S.app) + ' · ' + S.lang.toUpperCase() + '</span></div>' +
      '<div style="font-size:11px;opacity:.6;margin-bottom:4px;">원래 문구</div>' +
      '<div style="font-size:12.5px;line-height:1.45;background:rgba(255,255,255,.05);border-radius:8px;padding:8px 10px;margin-bottom:10px;white-space:pre-wrap;">' + esc(original) + '</div>' +
      '<div style="font-size:11px;opacity:.6;margin-bottom:4px;">바꿀 문구</div>' +
      '<textarea id="wc-text" style="width:100%;box-sizing:border-box;min-height:76px;background:#040C1E;color:#EAF1FF;border:1px solid rgba(241,184,70,.45);border-radius:10px;padding:9px 10px;font-size:13.5px;line-height:1.5;resize:vertical;">' + esc(current) + '</textarea>' +
      '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">' +
      '<button id="wc-save" type="button" style="flex:1;min-width:120px;border:0;border-radius:10px;padding:11px 14px;background:linear-gradient(100deg,#F1B846,#E0A22F);color:#231603;font-weight:900;font-size:13px;cursor:pointer;">저장 &amp; 즉시 반영</button>' +
      '<button id="wc-reset" type="button" style="border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.06);color:#E8EEF9;border-radius:10px;padding:11px 12px;font-size:12.5px;font-weight:700;cursor:pointer;">원래대로</button>' +
      '<button id="wc-cancel" type="button" style="border:0;background:transparent;color:#9FB0CC;border-radius:10px;padding:11px 10px;font-size:12.5px;cursor:pointer;">취소</button>' +
      '</div>';
    var ta = panel.querySelector('#wc-text');
    setTimeout(function () { try { ta.focus(); ta.select(); } catch (e) {} }, 40);
    panel.querySelector('#wc-cancel').addEventListener('click', function () { panel.style.display = 'none'; });
    panel.querySelector('#wc-save').addEventListener('click', function () {
      saveCopy(original, ta.value, node, el);
    });
    panel.querySelector('#wc-reset').addEventListener('click', function () {
      saveCopy(original, '', node, el);
    });
  }
  function applyLocal(original, custom) {
    if (custom) S.byText[original] = custom;
    else delete S.byText[original];
    S.items = (S.items || []).filter(function (it) { return String(it.o) !== original; });
    if (custom) S.items.push({ o: original, c: custom, k: '' });
    restoreAllDom();
    runAll();
  }
  /* 우리가 바꿔 둔 텍스트 노드를 원문으로 되돌린다(그 위에 새 문구를 다시 입힌다). */
  function restoreAllDom() {
    if (!S.origOf) return;
    try {
      var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n;
      while ((n = w.nextNode())) {
        var o = S.origOf.get(n);
        if (o === undefined) continue;
        if ((n.nodeValue || '') !== o) n.nodeValue = o;
        S.origOf.delete(n);
        if (S.lastSet) S.lastSet.delete(n);
      }
    } catch (e) {}
  }
  function saveCopy(original, custom, node, el) {
    var text = String(custom == null ? '' : custom);
    if (!text.trim() && text !== '') text = '';
    var body = { app: S.app, lang: S.lang, items: [{ original: original, custom: text.trim() }] };
    apiCall('PUT', '/api/admin/copy', body, true).then(function (d) {
      /* 화면에 바로 반영 — 우리가 바꾼 노드를 원문으로 되돌린 뒤 새 문구를 다시 입힌다. */
      applyLocal(original, text.trim());
      if (!text.trim() && el) { var nt = firstTextNode(el); if (nt) nt.nodeValue = original; }
      ui().panel.style.display = 'none';
      toast(text.trim() ? '저장했습니다. 새로고침하면 전 세계 앱에 반영됩니다.' : '원래 문구로 되돌렸습니다.');
      try { writeCache({ items: S.items, config: S.config }); } catch (e) {}
    }).catch(function (e) {
      if (e && e.status === 401) { toast('관리자 인증이 필요합니다. [인증]을 눌러 주세요.', true); showAuth(); }
      else toast(e.message || '저장하지 못했습니다.', true);
    });
  }

  /* 인증 — 대시보드가 발급한 문구 편집 토큰 또는 관리자 비밀번호 */
  function showAuth() {
    var u = ui();
    var panel = u.panel;
    panel.style.display = 'block';
    panel.innerHTML =
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">' +
      '<b style="color:#F1B846;font-size:13px;">관리자 인증</b>' +
      '<span style="font-size:11px;opacity:.7;">문구만 고칠 수 있는 좁은 권한</span></div>' +
      '<div style="font-size:12px;opacity:.75;line-height:1.5;margin-bottom:10px;">' +
      '대시보드(<b>w-artsound-lab.github.io/admin/</b>) → [문구 편집] → <b>앱에서 직접 수정</b>을 누르면 이 화면이 토큰을 받은 채 열립니다.<br>' +
      '여기서 직접 인증하려면 관리자 비밀번호를 넣어 주세요(이 탭에만 남고 닫으면 사라집니다).</div>' +
      '<input id="wc-pw" type="password" autocomplete="current-password" placeholder="관리자 비밀번호" ' +
      'style="width:100%;box-sizing:border-box;background:#040C1E;color:#EAF1FF;border:1px solid rgba(241,184,70,.45);border-radius:10px;padding:11px 12px;font-size:14px;" />' +
      '<div style="display:flex;gap:8px;margin-top:10px;">' +
      '<button id="wc-auth" type="button" style="flex:1;border:0;border-radius:10px;padding:11px 14px;background:linear-gradient(100deg,#F1B846,#E0A22F);color:#231603;font-weight:900;font-size:13px;cursor:pointer;">인증</button>' +
      '<button id="wc-auth-cancel" type="button" style="border:0;background:transparent;color:#9FB0CC;padding:11px 10px;font-size:12.5px;cursor:pointer;">취소</button>' +
      '</div>';
    var pw = panel.querySelector('#wc-pw');
    setTimeout(function () { try { pw.focus(); } catch (e) {} }, 40);
    panel.querySelector('#wc-auth-cancel').addEventListener('click', function () { panel.style.display = 'none'; });
    panel.querySelector('#wc-auth').addEventListener('click', function () {
      var v = pw.value;
      if (!v) { pw.focus(); return; }
      apiCall('POST', '/api/admin/login', { password: v }, false).then(function (d) {
        setSession(d.token);
        toast('인증했습니다.');
        panel.style.display = 'none';
      }).catch(function (e) { toast(e.message || '인증하지 못했습니다.', true); });
    });
  }

  /* 목록 — 이 앱·언어에서 고친 문구 + 지금 화면의 문구 전부 */
  function screenTexts() {
    var out = [], seen = {};
    try {
      var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n;
      while ((n = w.nextNode())) {
        if (out.length >= 400) break;
        if (skipNode(n)) continue;
        var t = (n.nodeValue || '').trim();
        if (!t || t.length > 160) continue;
        if (seen[t]) continue;
        seen[t] = 1;
        out.push(t);
      }
    } catch (e) {}
    return out;
  }
  function showList() {
    var u = ui();
    var panel = u.panel;
    panel.style.display = 'block';
    var edited = (S.items || []).filter(function (it) { return String(it.o) !== String(it.c); });
    var screen = screenTexts();
    var html = '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">' +
      '<b style="color:#F1B846;font-size:13px;">문구 목록</b>' +
      '<span style="font-size:11px;opacity:.7;">' + esc(APP_NAMES[S.app] || S.app) + ' · ' + S.lang.toUpperCase() + ' · 고친 문구 ' + edited.length + '개</span>' +
      '<span style="flex:1"></span>' +
      '<button id="wc-lclose" type="button" style="border:0;background:transparent;color:#9FB0CC;font-size:16px;cursor:pointer;">✕</button></div>';
    html += '<input id="wc-search" placeholder="문구 검색" style="width:100%;box-sizing:border-box;margin-bottom:10px;background:#040C1E;color:#EAF1FF;border:1px solid rgba(255,255,255,.16);border-radius:9px;padding:9px 11px;font-size:13px;" />';
    if (edited.length) {
      html += '<div style="font-size:11px;color:#F1B846;font-weight:800;margin:6px 0 4px;">고친 문구</div><div id="wc-edited">';
      edited.forEach(function (it) {
        html += '<div class="wc-row" data-o="' + esc(it.o) + '" style="display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.08);">' +
          '<div style="flex:1;min-width:0;font-size:12px;line-height:1.4;"><div style="opacity:.55;text-decoration:line-through;">' + esc(it.o) + '</div>' +
          '<div style="color:#9FE6B4;">' + esc(it.c) + '</div></div>' +
          '<button class="wc-restore" data-o="' + esc(it.o) + '" type="button" style="flex:none;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#E8EEF9;border-radius:8px;padding:6px 9px;font-size:11.5px;cursor:pointer;">원래대로</button></div>';
      });
      html += '</div>';
    }
    html += '<div style="font-size:11px;color:#8FE9F2;font-weight:800;margin:12px 0 4px;">이 화면의 문구 (' + screen.length + ')</div><div id="wc-screen">';
    screen.forEach(function (t) {
      var c = lookup(t);
      html += '<div class="wc-row" data-o="' + esc(t) + '" style="display:flex;gap:8px;align-items:center;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.06);cursor:pointer;">' +
        '<span style="flex:1;min-width:0;font-size:12.2px;line-height:1.4;color:' + (c ? '#9FE6B4' : '#DCE6F5') + ';">' + esc(c || t) + '</span>' +
        '<span style="flex:none;font-size:10.5px;opacity:.5;">고치기</span></div>';
    });
    html += '</div>';
    panel.innerHTML = html;
    panel.querySelector('#wc-lclose').addEventListener('click', function () { panel.style.display = 'none'; });
    var search = panel.querySelector('#wc-search');
    search.addEventListener('input', function () {
      var q = search.value.toLowerCase();
      Array.prototype.forEach.call(panel.querySelectorAll('.wc-row'), function (row) {
        var o = (row.getAttribute('data-o') || '').toLowerCase();
        row.style.display = (!q || o.indexOf(q) >= 0) ? '' : 'none';
      });
    });
    Array.prototype.forEach.call(panel.querySelectorAll('.wc-restore'), function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        saveCopy(b.getAttribute('data-o'), '', null, null);
        panel.style.display = 'none';
      });
    });
    Array.prototype.forEach.call(panel.querySelectorAll('#wc-screen .wc-row'), function (row) {
      row.addEventListener('click', function () {
        openEditor(row.getAttribute('data-o'), null, null);
      });
    });
  }

  /* ── 시작 ─────────────────────────────────────────── */
  function boot() {
    var c = readCache();
    if (c && c.at && Date.now() - c.at < 1000 * 60 * 60 * 24 * 30) {
      S.items = c.items || [];
      S.config = c.config || {};
      buildMaps(S.items);
      S.loaded = true;
      runAll();
    }
    load();

    var q = String(location.search || '') + String(location.hash || '');
    var wantEdit = /(?:^|[?&#])edit_copy=1/.test(q) || /edit_copy/.test(q);
    var always = false;
    try { always = localStorage.getItem('wal.copy.on') === '1'; } catch (e) {}
    if (wantEdit || (always && editToken())) {
      var show = function () {
        var u = ui();
        if (wantEdit) {
          toggleEdit(false);
          u.bar.style.display = 'flex';
          u.pill.style.display = 'none';
        } else {
          u.bar.style.display = 'none';
          u.pill.style.display = 'flex';
        }
      };
      if (document.body) show();
      else document.addEventListener('DOMContentLoaded', show);
      window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && S.edit) toggleEdit(false);
        if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'e') { toggleEdit(!S.edit); }
      });
    }
  }

  window.WALCopy = {
    version: VERSION,
    app: function () { return S.app; },
    lang: function () { return S.lang; },
    items: function () { return S.items.slice(); },
    config: function () { return S.config; },
    refresh: load,
    apply: runAll,
    edit: function (on) { toggleEdit(on); },
    /* 대시보드가 앱을 열 때 쓴다: WALCopy.token('...') 후 ?edit_copy=1 */
    token: function (t) { try { localStorage.setItem('wal.copy.token', String(t || '')); } catch (e) {} }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
