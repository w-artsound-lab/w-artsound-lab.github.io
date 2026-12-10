/* ══════════════════════════════════════════════════════════════════════
   W ArtSound Lab — 앱 공통 2단계: 로그인 알약 · 공연 단위 참가자 공유
   ─────────────────────────────────────────────────────────────────────
   shared/wal-auth.js(로그인·기기 동기화·공연 공유 API) 위에 얹는 얇은 층입니다.
     · 헤더에 [로그인 / 내 계정] 알약 + [공연 코드] 알약을 붙인다 (대문과 같은 Apple 스타일)
     · 로그인하면 앱의 개인 데이터를 계정에 동기화한다 (WALAuth.sync)
     · 지금 앱에서 열려 있는 공연을 자동으로 shared_shows 에 참가 등록하고,
       그 공연의 이 앱 자료를 서버와 주고받는다 (WALAuth.shows.attach)
       → 다른 기기·다른 사람·다른 앱에서 같은 공연을 열면 최신 자료가 따라온다

   앱에서 쓰는 법 (앱 스크립트 맨 뒤):
     WALShare.setup({
       app: 'w-rf-plot',
       langs: ['ko','en','ja','zh'],          // 앱이 지원하는 언어
       lang: function () { return currentLang(); },
       role: function () { return 'RF 엔지니어'; },
       personal: [ { ns:'wrf_state', apply, collect, merge } ],
       show: {
         ns: 'wrf_live',
         current: function () { return { title, date, time, venue, hall } | null; },
         savedAt: function () { return ms; },              // 이 기기에서 마지막으로 고친 때
         payload: function () { return { ...this app data }; },
         apply: function (payload, meta) { ... },          // 다른 참가자 자료 → 앱
         merge: function (local, server) { return merged; },
         create: function (show) { return localId; },      // 다른 앱이 만든 공연을 이 앱에 만들기
         open: function (localId) { },                     // 그 공연 열기
         list: function () { return [{id,title,date,venue}]; }
       }
     });
     앱이 저장할 때마다:  WALShare.touch();
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.WALShare) return;

  var SDK_URL = 'https://w-artsound-lab.github.io/shared/wal-auth.js?v=6';
  var TICK_MS = 1500;
  var PULL_MS = 30000;

  /* ── 공연 자료 이름표 ─────────────────────────────── */
  var NS_META = {
    wsm_meeting: { app: 'W Stage Meet', ko: '회의록', en: 'Meeting notes', ja: '会議メモ', zh: '会议记录' },
    wsp_sound:   { app: 'W Sound Plot', ko: '음향',   en: 'Sound',          ja: '音響',     zh: '音响' },
    wstage_plot: { app: 'W Stage Plot', ko: '무대',   en: 'Stage',          ja: '舞台',     zh: '舞台' },
    wrf_live:    { app: 'W RF Plot',    ko: 'RF',     en: 'RF',             ja: 'RF',       zh: 'RF' },
    wst_talk:    { app: 'W Stage Talk', ko: '소통',   en: 'Talk',           ja: '連絡',     zh: '沟通' },
    wlp_light:   { app: 'W Light Plot', ko: '조명',   en: 'Light',          ja: '照明',     zh: '灯光' },
    wcl_log:     { app: 'W Com Log',    ko: '전사',   en: 'Com log',        ja: '記録',     zh: '记录' },
    show_info:   { app: '',             ko: '공연 정보', en: 'Show info',   ja: '公演情報', zh: '演出信息' }
  };

  /* ── 문구 ─────────────────────────────────────────── */
  var TXT = {
    ko: {
      login: '로그인', account: '내 계정', show: '공연', link: '공연 연결',
      code: '공연 코드', copy: '복사', copied: '공연 코드를 복사했어요.', ppl: '명',
      members: '참가자', noMembers: '아직 참가자가 없습니다.',
      data: '이 공연의 자료', noData: '아직 올라온 자료가 없습니다.',
      syncNow: '지금 동기화', synced: '동기화됨', syncing: '동기화 중…',
      myShows: '참가 중인 공연', noShows: '참가 중인 공연이 없습니다.',
      joinTitle: '공연 코드로 참가', joinPh: '8자리 공연 코드', joinBtn: '참가',
      open: '이 앱에서 열기', create: '이 앱에 만들기',
      now: '지금 이 앱의 공연', none: '공연을 열면 참가자와 자동으로 이어집니다.',
      loginHint: '로그인하면 이 공연이 참가자·다른 앱과 자동으로 이어집니다.',
      close: '닫기', updated: '최근 갱신', justNow: '방금', minAgo: '분 전', hourAgo: '시간 전', dayAgo: '일 전',
      errNet: '서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
      errCode: '공연 코드를 찾지 못했습니다.', notMember: '이 공연의 참가자가 아닙니다.',
      joined: '공연에 참가했습니다.', left: '공연 연결을 해제했습니다.', leave: '이 공연에서 나가기',
      offline: '로그인하면 이 공연의 자료가 다른 기기와 이어집니다.',
      share: '공유', shareTitle: '공연 공유', shareCopied: '공유 링크와 공연 코드를 복사했어요.',
      shareHint: '스태프에게 공연 코드와 링크를 보내면, 로그인한 사람은 바로 참가하고 로그인 전에도 읽기 전용으로 열립니다.',
      viewerBar: '읽기 전용 · 수정·저장하려면 로그인', viewerLogin: '로그인', viewerBadge: '읽기 전용',
      viewerJoin: '로그인하면 이 공연에 자동으로 참가되어 함께 수정할 수 있습니다.',
      gateTitle: '로그인이 필요합니다', gateBody: '로그인하면 기기·스태프와 바로 저장·공유됩니다.',
      gateSave: '이 공연을 저장하려면 로그인하세요.', gateNew: '새 공연을 만들려면 로그인하세요.',
      gateImport: '파일·라이더·도면을 불러오려면 로그인하세요.', gateExport: '내보내려면 로그인하세요.',
      gateShare: '공연 코드를 공유하려면 로그인하세요.', gateSync: '서버와 동기화하려면 로그인하세요.',
      cancel: '취소', later: '나중에', roleTitle: '이 공연에서 내 역할', roleHint: '로그인한 이름으로 참가자 목록에 표시됩니다.'
    },
    en: {
      login: 'Sign in', account: 'My Account', show: 'Show', link: 'Link show',
      code: 'Show code', copy: 'Copy', copied: 'Show code copied.', ppl: '',
      members: 'Participants', noMembers: 'No participants yet.',
      data: 'Data for this show', noData: 'Nothing shared yet.',
      syncNow: 'Sync now', synced: 'Synced', syncing: 'Syncing…',
      myShows: 'My shows', noShows: 'No shows joined yet.',
      joinTitle: 'Join with a show code', joinPh: '8-character show code', joinBtn: 'Join',
      open: 'Open in this app', create: 'Create in this app',
      now: 'This app’s show', none: 'Open or create a show to link it with participants.',
      loginHint: 'Sign in to link this show with participants and other apps.',
      close: 'Close', updated: 'Updated', justNow: 'just now', minAgo: 'm ago', hourAgo: 'h ago', dayAgo: 'd ago',
      errNet: 'Could not reach the server. Please try again.', errCode: 'Show code not found.',
      notMember: 'You are not a participant of this show.',
      joined: 'Joined the show.', left: 'Show link removed.', leave: 'Leave this show',
      offline: 'Sign in to carry this show’s data across devices.',
      share: 'Share', shareTitle: 'Share show', shareCopied: 'Share link and show code copied.',
      shareHint: 'Send the code and link to your crew — anyone signed in joins right away, and anyone else can open it read-only.',
      viewerBar: 'Read-only · Sign in to edit and save', viewerLogin: 'Sign in', viewerBadge: 'Read-only',
      viewerJoin: 'Sign in and you join this show automatically to edit it together.',
      gateTitle: 'Sign in to continue', gateBody: 'Sign in to save and share with your devices and crew right away.',
      gateSave: 'Sign in to save this show.', gateNew: 'Sign in to create a new show.',
      gateImport: 'Sign in to import files, riders or drawings.', gateExport: 'Sign in to export.',
      gateShare: 'Sign in to share the show code.', gateSync: 'Sign in to sync with the server.',
      cancel: 'Cancel', later: 'Later', roleTitle: 'Your role in this show', roleHint: 'Your signed-in name appears in the participant list.'
    },
    ja: {
      login: 'ログイン', account: 'マイアカウント', show: '公演', link: '公演を連携',
      code: '公演コード', copy: 'コピー', copied: '公演コードをコピーしました。', ppl: '名',
      members: '参加者', noMembers: '参加者はまだいません。',
      data: 'この公演の資料', noData: 'まだ共有された資料はありません。',
      syncNow: '今すぐ同期', synced: '同期済み', syncing: '同期中…',
      myShows: '参加中の公演', noShows: '参加中の公演はありません。',
      joinTitle: '公演コードで参加', joinPh: '8桁の公演コード', joinBtn: '参加',
      open: 'このアプリで開く', create: 'このアプリに作成',
      now: 'このアプリの公演', none: '公演を開くと参加者と自動でつながります。',
      loginHint: 'ログインすると、この公演が参加者や他のアプリと自動でつながります。',
      close: '閉じる', updated: '更新', justNow: 'たった今', minAgo: '分前', hourAgo: '時間前', dayAgo: '日前',
      errNet: 'サーバーに接続できませんでした。', errCode: '公演コードが見つかりません。',
      notMember: 'この公演の参加者ではありません。',
      joined: '公演に参加しました。', left: '公演の連携を解除しました。', leave: 'この公演から退出',
      offline: 'ログインすると、この公演の資料が端末間でつながります。',
      share: '共有', shareTitle: '公演を共有', shareCopied: '共有リンクと公演コードをコピーしました。',
      shareHint: '公演コードとリンクをスタッフに送ると、ログイン済みの人はすぐ参加でき、未ログインでも閲覧のみで開けます。',
      viewerBar: '閲覧のみ · 編集・保存にはログイン', viewerLogin: 'ログイン', viewerBadge: '閲覧のみ',
      viewerJoin: 'ログインするとこの公演に自動で参加し、一緒に編集できます。',
      gateTitle: 'ログインが必要です', gateBody: 'ログインすると端末・スタッフとすぐ保存・共有できます。',
      gateSave: 'この公演を保存するにはログインしてください。', gateNew: '新しい公演を作るにはログインしてください。',
      gateImport: 'ファイル・ライダー・図面を読み込むにはログインしてください。', gateExport: '書き出すにはログインしてください。',
      gateShare: '公演コードを共有するにはログインしてください。', gateSync: 'サーバーと同期するにはログインしてください。',
      cancel: 'キャンセル', later: '後で', roleTitle: 'この公演での役割', roleHint: 'ログインした名前が参加者一覧に表示されます。'
    },
    zh: {
      login: '登录', account: '我的账户', show: '演出', link: '关联演出',
      code: '演出代码', copy: '复制', copied: '已复制演出代码。', ppl: '人',
      members: '参与者', noMembers: '还没有参与者。',
      data: '该演出的资料', noData: '还没有共享资料。',
      syncNow: '立即同步', synced: '已同步', syncing: '同步中…',
      myShows: '我的演出', noShows: '还没有加入演出。',
      joinTitle: '用演出代码加入', joinPh: '8 位演出代码', joinBtn: '加入',
      open: '在此应用中打开', create: '在此应用中创建',
      now: '本应用的演出', none: '打开或创建演出后会自动与参与者关联。',
      loginHint: '登录后，该演出会自动与参与者和其他应用关联。',
      close: '关闭', updated: '更新', justNow: '刚刚', minAgo: '分钟前', hourAgo: '小时前', dayAgo: '天前',
      errNet: '无法连接服务器，请稍后再试。', errCode: '找不到该演出代码。',
      notMember: '您不是该演出的参与者。',
      joined: '已加入演出。', left: '已解除演出关联。', leave: '退出该演出',
      offline: '登录后，该演出的资料会在设备之间同步。',
      share: '分享', shareTitle: '分享演出', shareCopied: '已复制分享链接和演出代码。',
      shareHint: '把演出代码和链接发给工作人员——已登录的人可直接加入，未登录也能以只读方式打开。',
      viewerBar: '只读 · 登录后可编辑和保存', viewerLogin: '登录', viewerBadge: '只读',
      viewerJoin: '登录后将自动加入该演出，可一起编辑。',
      gateTitle: '需要登录', gateBody: '登录后可立即与设备、同事保存和分享。',
      gateSave: '保存该演出需要登录。', gateNew: '创建新演出需要登录。',
      gateImport: '导入文件、清单或图纸需要登录。', gateExport: '导出需要登录。',
      gateShare: '分享演出代码需要登录。', gateSync: '与服务器同步需要登录。',
      cancel: '取消', later: '以后', roleTitle: '你在这场演出中的角色', roleHint: '登录后的名字会显示在参与者列表中。'
    }
  };

  var cfg = null;
  var st = {
    logged: false, show: null, members: [], link: null, key: '', busy: false,
    applying: false, err: '', lastSent: 0, lastPull: 0, sheet: null, data: null, myShows: null, ticking: false,
    viewer: false, pending: '', forceKey: '', viewerBar: null, gateOpen: false, claiming: ''
  };

  function L() {
    var langs = (cfg && cfg.langs) || ['ko', 'en'];
    var v = 'ko';
    try { v = cfg && typeof cfg.lang === 'function' ? String(cfg.lang() || 'ko') : 'ko'; } catch (e) { v = 'ko'; }
    if (langs.indexOf(v) < 0) v = langs.indexOf('en') >= 0 ? 'en' : langs[0];
    return v;
  }
  function t(k) {
    var d = TXT[L()] || TXT.ko;
    return d[k] !== undefined ? d[k] : (TXT.ko[k] !== undefined ? TXT.ko[k] : k);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function rel(iso) {
    var at = Date.parse(iso || '') || 0;
    if (!at) return '';
    var d = Math.max(0, Date.now() - at);
    if (d < 60000) return t('justNow');
    if (d < 3600000) return Math.floor(d / 60000) + t('minAgo');
    if (d < 86400000) return Math.floor(d / 3600000) + t('hourAgo');
    return Math.floor(d / 86400000) + t('dayAgo');
  }
  function bytes(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }
  function toast(msg) {
    try { if (window.WALAuth && WALAuth.toast) { WALAuth.toast(msg); return; } } catch (e) {}
    try {
      var n = document.getElementById('wal-share-toast');
      if (!n) { n = document.createElement('div'); n.id = 'wal-share-toast'; document.body.appendChild(n); }
      n.textContent = msg; n.className = 'on';
      setTimeout(function () { n.className = ''; }, 2400);
    } catch (e) {}
  }
  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  }

  /* ── 로그인 여부 (SDK 가 아직 안 떠도 저장된 토큰으로 바로 안다) ── */
  function loggedIn() {
    try { if (window.WALAuth && window.WALAuth.isLoggedIn()) return true; } catch (e) {}
    try { return !!localStorage.getItem('wal_auth_token_v1'); } catch (e) { return false; }
  }

  /* ── 공유 링크 · 공유 시트 ────────────────────────── */
  function shareBase() {
    var u = String(location.origin + location.pathname);
    return u.replace(/[?#].*$/, '');
  }
  function shareUrlFor(code) {
    return shareBase() + '?show=' + encodeURIComponent(String(code || '').toUpperCase());
  }
  /* 날짜에 이미 시간이 들어 있으면(예: '2026.12.11 19:00') 시간을 한 번만 보여 준다 */
  function showMetaLine(show) {
    show = show || {};
    var date = String(show.date || '').trim();
    var time = String(show.time || '').trim();
    var parts = [];
    if (date) parts.push(date);
    if (time && date.indexOf(time) < 0) parts.push(time);
    [show.venue, show.hall].forEach(function (v) { if (v) parts.push(v); });
    return parts.join(' · ');
  }
  function shareTextFor(show, code) {
    show = show || {};
    var lines = [];
    if (show.title) lines.push(show.title);
    var meta = showMetaLine(show);
    if (meta) lines.push(meta);
    lines.push(t('code') + ' ' + String(code || '').toUpperCase());
    lines.push(shareUrlFor(code));
    return lines.join('\n');
  }
  function copyText(v) {
    function legacy() {
      try {
        var ta = document.createElement('textarea');
        ta.value = v; ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.left = '-9999px';
        document.body.appendChild(ta); ta.select();
        var ok = document.execCommand('copy');
        ta.parentNode.removeChild(ta);
        return ok;
      } catch (e) { return false; }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        var pr = navigator.clipboard.writeText(v);
        if (pr && pr.catch) pr.catch(function () { legacy(); });
        return true;
      }
    } catch (e) {}
    return legacy();
  }
  /* 공연 코드 + 공유 링크를 보낸다 — 모바일은 기본 공유 시트(카카오톡 등), 데스크톱은 복사 + 안내 */
  function doShare(code) {
    code = String(code || (st.show && st.show.showKey) || '').toUpperCase();
    if (!code) { openSheet(); return false; }
    var show = st.show || {};
    var url = shareUrlFor(code);
    var text = shareTextFor(show, code);
    var fallback = function () {
      copyText(text);
      toast(t('shareCopied'));
    };
    try {
      if (navigator.share) {
        navigator.share({ title: show.title || 'W ArtSound Lab', text: text, url: url }).catch(function (err) {
          if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) return;
          fallback();
        });
        return true;
      }
    } catch (e) {}
    fallback();
    return true;
  }

  /* ── 로그인 유도 (구경은 자유롭게, 저장·공유 같은 행동에서만) ── */
  function gateMessage(reason) {
    var m = {
      save: t('gateSave'), createshow: t('gateNew'), new: t('gateNew'), import: t('gateImport'),
      export: t('gateExport'), share: t('gateShare'), sync: t('gateSync')
    };
    return m[reason] || '';
  }
  function openGate(reason) {
    ensureCSS();
    if (st.gateOpen) { try { window.WALAuth && window.WALAuth.openLogin(); } catch (e) {} return; }
    st.gateOpen = true;
    var ov = document.createElement('div');
    ov.className = 'wal-share-ov';
    ov.addEventListener('click', function (e) { if (e.target === ov) closeGate(); });
    var sh = document.createElement('div');
    sh.className = 'wal-share-sheet';
    var line = gateMessage(reason);
    sh.innerHTML = '<div class="wal-sh"><h3>' + esc(t('gateTitle')) + '</h3>'
      + '<button class="x" type="button" data-x="1" aria-label="' + esc(t('close')) + '">✕</button></div>'
      + '<div class="wal-sb"><p class="wal-note">' + esc(t('gateBody')) + '</p>'
      + (line ? '<div class="wal-gate-note">' + esc(line) + '</div>' : '')
      + '<button class="wal-btn2" type="button" data-act="login" style="margin-top:12px;background:#0F8FA8;color:#fff;border:0;height:46px;font-size:13.5px">' + esc(t('viewerLogin')) + '</button>'
      + '<button class="wal-btn2" type="button" data-act="later">' + esc(t('later')) + '</button></div>';
    ov.appendChild(sh);
    document.body.appendChild(ov);
    st.gateOpen = { ov: ov };
    sh.querySelector('[data-x]').onclick = closeGate;
    sh.querySelector('[data-act="later"]').onclick = closeGate;
    sh.querySelector('[data-act="login"]').onclick = function () {
      closeGate();
      try { if (window.WALAuth) window.WALAuth.openLogin(); } catch (e) {}
    };
    function closeGate() {
      try { ov.parentNode.removeChild(ov); } catch (e) {}
      st.gateOpen = false;
    }
    st._closeGate = closeGate;
  }
  function closeGate() {
    try { if (typeof st._closeGate === 'function') st._closeGate(); } catch (e) {}
    st.gateOpen = false;
  }
  /* 앱이 저장·생성·불러오기·내보내기·공유를 누르는 순간 부른다.
     로그인했으면 true(그대로 진행), 아니면 로그인 창을 띄우고 false. */
  function requireLogin(reason) {
    if (loggedIn()) return true;
    openGate(reason || 'save');
    return false;
  }

  /* ── 읽기 전용 안내 바 ──────────────────────────── */
  function showViewerBar() {
    ensureCSS();
    if (st.viewerBar) return;
    var bar = document.createElement('div');
    bar.className = 'wal-viewbar';
    bar.setAttribute('role', 'status');
    bar.innerHTML = '<span class="vb-dot"></span><span class="vb-t">' + esc(t('viewerBar')) + '</span>'
      + '<button type="button">' + esc(t('viewerLogin')) + '</button>';
    bar.querySelector('button').onclick = function () {
      try { if (window.WALAuth) window.WALAuth.openLogin(); } catch (e) {}
    };
    document.body.appendChild(bar);
    try { document.body.classList.add('wal-viewer-on'); } catch (e) {}
    st.viewerBar = bar;
  }
  function hideViewerBar() {
    try { if (st.viewerBar && st.viewerBar.parentNode) st.viewerBar.parentNode.removeChild(st.viewerBar); } catch (e) {}
    try { document.body.classList.remove('wal-viewer-on'); } catch (e) {}
    st.viewerBar = null;
  }

  /* ── ?show=코드 공유 링크 ───────────────────────── */
  function shareCodeFromUrl() {
    try {
      var m = /[?&]show=([A-Za-z0-9]{4,20})/.exec(location.search || '');
      return m ? String(m[1]).toUpperCase() : '';
    } catch (e) { return ''; }
  }
  function openSharedAsViewer(code) {
    if (!window.WALAuth || !window.WALAuth.showViewer) return;
    st.viewer = true;
    window.WALAuth.showViewer(code).then(function (d) {
      st.claiming = '';
      if (!d || !d.ok) { st.viewer = false; toast(t('errCode')); return; }
      st.show = d.show || null;
      st.members = d.members || [];
      st.data = {};
      (d.payloads || []).forEach(function (p) { st.data[p.namespace] = p; });
      var mine = st.data[cfg.show.ns];
      try {
        /* 앱이 viewer 를 주면 그 공연을 읽기 전용으로 열어 준다.
           없으면 이 앱의 자료는 시트 목록에만 보여 준다(내 공연 데이터를 덮어쓰지 않는다). */
        if (cfg.show.viewer) cfg.show.viewer(mine ? mine.payload : null, mine || {}, d.show || null);
      } catch (e) {}
      showViewerBar();
      paint();
      if (st.sheet) renderSheet();
    }).catch(function () { st.viewer = false; });
  }
  function openSharedAsMember(code) {
    if (!window.WALAuth) return;
    window.WALAuth.shows.join({ showKey: code, role: roleOf() }).then(function (r) {
      if (!r || !r.ok) { st.claiming = ''; openSharedAsViewer(code); return; }
      st.forceKey = code;
      st.show = r.show || st.show;
      st.members = r.members || [];
      var loc = localFor(r.show || {});
      try {
        if (loc) { if (cfg.show.open) cfg.show.open(loc.id); }
        else {
          var id = cfg.show.create ? cfg.show.create(r.show || {}) : null;
          if (id && cfg.show.open) cfg.show.open(id);
        }
      } catch (e) {}
      setTimeout(function () {
        st.claiming = '';
        var d = desc();
        if (!d) { st.forceKey = code; attach(); paint(); return; }
        /* 앱이 아직 그 공연을 열지 않았으면 엉뚱한 공연을 이 코드에 붙이지 않는다 */
        var want = String((r.show && r.show.title) || '').trim();
        if (want && String(d.title || '').trim() !== want) { st.forceKey = code; return; }
        linkNow(d, descKey(d));
      }, 350);
    }).catch(function () { openSharedAsViewer(code); });
  }
  /* 지금 공연에서 내 역할만 바꿔 다시 참가 — 참가자 목록에 새 역할이 바로 반영된다 */
  function joinAsRole(role) {
    var code = (st.show && st.show.showKey) || st.forceKey || '';
    if (!code || !window.WALAuth) return Promise.resolve(null);
    return window.WALAuth.shows.join({ showKey: code, role: String(role || '') }).then(function (r) {
      if (r && r.ok) {
        st.show = r.show || st.show;
        st.members = r.members || st.members;
        paint();
        if (st.sheet) renderSheet();
      }
      return r;
    }).catch(function () { return null; });
  }

  function bootstrapSharedLink(code) {
    code = String(code || '').toUpperCase();
    if (!code) return;
    st.pending = code;
    st.claiming = code;
    Promise.resolve(window.WALAuth ? window.WALAuth.ready : null).then(function () {
      if (loggedIn()) openSharedAsMember(code);
      else openSharedAsViewer(code);
    });
  }

  /* ── SDK 불러오기 ─────────────────────────────────── */
  function loadSDK() {
    if (window.WALAuth) return Promise.resolve(window.WALAuth);
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = SDK_URL; s.async = true;
      s.onload = function () { resolve(window.WALAuth || null); };
      s.onerror = function () { resolve(null); };
      document.head.appendChild(s);
    });
  }

  /* ── 스타일 ───────────────────────────────────────── */
  var CSS = ''
    + '.wal-auth-slot{display:inline-flex;align-items:center;gap:5px;flex:none;vertical-align:middle}'
    + '.wal-pill{display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 10px 0 8px;border:0;border-radius:999px;'
    + 'background:#fff;color:#08132F;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Pretendard Variable",Pretendard,"Segoe UI",Roboto,sans-serif;'
    + 'font-size:10.5px;font-weight:800;letter-spacing:.01em;line-height:1;cursor:pointer;white-space:nowrap;flex:none;'
    + 'box-shadow:0 1px 2px rgba(0,0,0,.18);transition:background .18s,color .18s,box-shadow .18s}'
    + '.wal-pill:hover{background:#F2F5FA}'
    + '.wal-pill svg{width:12px;height:12px;flex:none}'
    + '.wal-pill.wal-acct[data-state="in"]{background:rgba(19,198,214,.18);color:#EAFBFD;box-shadow:inset 0 0 0 1px rgba(19,198,214,.55)}'
    + 'html[data-theme="light"] .wal-pill{background:#0A1432;color:#fff;box-shadow:0 1px 2px rgba(16,24,40,.22)}'
    + 'html[data-theme="light"] .wal-pill:hover{background:#16224A}'
    + 'html[data-theme="light"] .wal-pill.wal-acct[data-state="in"]{background:rgba(11,124,150,.12);color:#0B7C96;box-shadow:inset 0 0 0 1px rgba(11,124,150,.4)}'
    + '.wal-pill.wal-show{background:rgba(255,255,255,.14);color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.22);backdrop-filter:blur(8px)}'
    + '.wal-pill.wal-show:hover{background:rgba(255,255,255,.22)}'
    + '.wal-pill.wal-show b{font-variant-numeric:tabular-nums;letter-spacing:.06em}'
    + 'html[data-theme="light"] .wal-pill.wal-show{background:rgba(10,20,50,.06);color:#0A1432;box-shadow:inset 0 0 0 1px rgba(10,20,50,.14)}'
    + '@media (max-width:430px){.wal-pill{height:24px;padding:0 8px;font-size:10px;gap:0}'
    + '.wal-pill svg{display:none}'
    + '.wal-pill.wal-show{display:none !important}'
    + '.wal-pill.wal-share-pill{padding:0 6px}'
    + '.wal-pill.wal-share-pill svg{display:block;width:13px;height:13px}'
    + '.wal-pill.wal-share-pill .wal-share-tx{display:none}'
    + '.wal-acct-row .wala-section{display:none}}'
    /* 공연 시트 */
    + '.wal-share-ov{position:fixed;inset:0;z-index:2147482500;display:flex;align-items:center;justify-content:center;'
    + 'background:rgba(4,10,28,.55);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}'
    + '.wal-share-sheet{width:min(440px,calc(100vw - 24px));max-height:min(88vh,780px);overflow:auto;-webkit-overflow-scrolling:touch;'
    + 'background:#fff;color:#0A1432;border-radius:24px;box-shadow:0 40px 90px -30px rgba(0,0,0,.6);padding:0 0 18px;'
    + 'font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Pretendard Variable",Pretendard,"Segoe UI",Roboto,sans-serif}'
    + '@media (max-width:520px){.wal-share-ov{align-items:flex-end}.wal-share-sheet{width:100%;max-height:92vh;border-radius:24px 24px 0 0;padding-bottom:calc(18px + env(safe-area-inset-bottom))}}'
    + 'html[data-theme="dark"] .wal-share-sheet{background:#0D1836;color:#EEF3FF}'
    + '.wal-sh{display:flex;align-items:center;gap:10px;padding:16px 18px 6px}'
    + '.wal-sh h3{flex:1;margin:0;font-size:15.5px;font-weight:900;letter-spacing:-.01em;line-height:1.35}'
    + '.wal-sh .x{width:30px;height:30px;flex:none;border:0;border-radius:50%;background:#F1F3F8;color:#5A6B8C;font-size:14px;cursor:pointer}'
    + 'html[data-theme="dark"] .wal-sh .x{background:rgba(255,255,255,.1);color:#C8D2E8}'
    + '.wal-sb{padding:2px 18px 0}'
    + '.wal-cur{border:1px solid #E6E9F0;border-radius:16px;padding:12px 13px;margin:8px 0 14px;background:#FBFCFE}'
    + 'html[data-theme="dark"] .wal-cur{background:rgba(255,255,255,.04);border-color:rgba(255,255,255,.12)}'
    + '.wal-cur .t{font-size:14px;font-weight:900;line-height:1.35;word-break:keep-all}'
    + '.wal-cur .m{font-size:11.5px;color:#5A6B8C;margin-top:3px;line-height:1.5}'
    + 'html[data-theme="dark"] .wal-cur .m{color:#9DAAC8}'
    + '.wal-code{display:flex;align-items:center;gap:8px;margin-top:10px}'
    + '.wal-code b{font-size:16px;font-weight:900;letter-spacing:.14em;font-variant-numeric:tabular-nums}'
    + '.wal-code button{height:28px;padding:0 10px;border-radius:9px;border:0;background:#0A1432;color:#fff;font-size:11px;font-weight:800;cursor:pointer}'
    + 'html[data-theme="dark"] .wal-code button{background:#13C6D6;color:#06132F}'
    + '.wal-sec{margin:0 0 14px}'
    + '.wal-sec h4{font-size:10.5px;font-weight:900;letter-spacing:.06em;color:#8A97B0;text-transform:uppercase;margin:0 0 7px}'
    + '.wal-row{display:flex;align-items:center;gap:9px;padding:9px 11px;border:1px solid #EEF0F5;border-radius:12px;background:#FBFCFE;margin-bottom:6px}'
    + 'html[data-theme="dark"] .wal-row{background:rgba(255,255,255,.04);border-color:rgba(255,255,255,.1)}'
    + '.wal-row .mm{flex:1;min-width:0}'
    + '.wal-row .t{font-size:12.5px;font-weight:800;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.wal-row .s{font-size:10.5px;color:#7A87A2;line-height:1.45;margin-top:1px}'
    + 'html[data-theme="dark"] .wal-row .s{color:#9DAAC8}'
    + '.wal-row .k{font-size:9.5px;font-weight:900;color:#0B7C96;background:#E4F7FA;border-radius:999px;padding:2px 7px;flex:none}'
    + 'html[data-theme="dark"] .wal-row .k{background:rgba(19,198,214,.18);color:#7FE7F4}'
    + '.wal-row .btn{height:28px;padding:0 10px;border-radius:9px;border:1px solid #D9DCE3;background:#fff;color:#0A1432;'
    + 'font-size:11px;font-weight:800;cursor:pointer;flex:none;white-space:nowrap}'
    + 'html[data-theme="dark"] .wal-row .btn{background:rgba(255,255,255,.09);border-color:rgba(255,255,255,.16);color:#EEF3FF}'
    + '.wal-empty{font-size:11.5px;color:#8A97B0;padding:4px 2px 8px;line-height:1.5}'
    + '.wal-chips{display:flex;flex-wrap:wrap;gap:6px}'
    + '.wal-chip{display:inline-flex;align-items:center;gap:5px;border-radius:999px;background:#F1F3F8;color:#31405F;'
    + 'font-size:11px;font-weight:700;padding:5px 9px;line-height:1.2}'
    + 'html[data-theme="dark"] .wal-chip{background:rgba(255,255,255,.09);color:#DCE5F7}'
    + '.wal-chip i{width:6px;height:6px;border-radius:50%;background:#13C6D6;flex:none}'
    + '.wal-join{display:flex;gap:6px;margin-top:6px}'
    + '.wal-join input{flex:1;height:38px;border-radius:11px;border:1px solid #DCE0E8;background:#FBFCFE;color:inherit;'
    + 'font-size:13px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;padding:0 12px;font-family:inherit;outline:none}'
    + 'html[data-theme="dark"] .wal-join input{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.16)}'
    + '.wal-join button{height:38px;padding:0 14px;border-radius:11px;border:0;background:#0F8FA8;color:#fff;font-size:12.5px;font-weight:800;cursor:pointer;flex:none}'
    + '.wal-btn2{display:block;width:100%;height:42px;border-radius:12px;border:1px solid #D9DCE3;background:#fff;color:#0A1432;'
    + 'font-size:12.5px;font-weight:800;cursor:pointer;margin-top:6px}'
    + 'html[data-theme="dark"] .wal-btn2{background:rgba(255,255,255,.07);border-color:rgba(255,255,255,.16);color:#EEF3FF}'
    + '.wal-note{font-size:11.5px;line-height:1.55;color:#5A6B8C;margin:2px 0 10px}'
    + 'html[data-theme="dark"] .wal-note{color:#9DAAC8}'
    + '.wal-share-pill{background:rgba(19,198,214,.22);color:#EAFBFD;box-shadow:inset 0 0 0 1px rgba(19,198,214,.55)}'
    + '.wal-share-pill:hover{background:rgba(19,198,214,.34)}'
    + 'html[data-theme="light"] .wal-share-pill{background:rgba(11,124,150,.12);color:#0B7C96;box-shadow:inset 0 0 0 1px rgba(11,124,150,.4)}'
    + '.wal-viewbar{position:fixed;left:0;right:0;top:0;z-index:2147482400;display:flex;align-items:center;gap:8px;'
    + 'padding:0 12px;height:34px;box-sizing:border-box;background:rgba(10,20,50,.9);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);'
    + 'color:#EEF3FF;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Pretendard Variable",Pretendard,"Segoe UI",Roboto,sans-serif;'
    + 'font-size:11.5px;font-weight:700;letter-spacing:-.01em;border-bottom:1px solid rgba(255,255,255,.12)}'
    + 'html[data-theme="light"] .wal-viewbar{background:rgba(250,251,254,.94);color:#0A1432;border-bottom:1px solid rgba(10,20,50,.1)}'
    + '.wal-viewbar .vb-dot{width:7px;height:7px;border-radius:50%;background:#F1B846;flex:none;box-shadow:0 0 0 3px rgba(241,184,70,.18)}'
    + '.wal-viewbar .vb-t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.wal-viewbar button{height:23px;padding:0 11px;border:0;border-radius:999px;background:#13C6D6;color:#06132F;'
    + 'font-size:11px;font-weight:900;cursor:pointer;flex:none;font-family:inherit}'
    + 'body.wal-viewer-on{padding-top:34px !important}'
    + 'body.wal-viewer-on header.head,body.wal-viewer-on .head,body.wal-viewer-on .top,body.wal-viewer-on .topbar{top:34px !important}'
    + '.wal-gate-note{font-size:11.5px;line-height:1.6;color:#5A6B8C;background:#F6F8FC;border:1px solid #E6E9F0;border-radius:12px;padding:10px 12px;margin:10px 0 0}'
    + 'html[data-theme="dark"] .wal-gate-note{background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.12);color:#9DAAC8}'
    + '#wal-share-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%) translateY(12px);z-index:2147483001;'
    + 'background:#0A1432;color:#fff;font-size:12.5px;font-weight:700;padding:11px 16px;border-radius:12px;opacity:0;'
    + 'pointer-events:none;transition:opacity .2s,transform .2s;max-width:86vw;text-align:center}'
    + '#wal-share-toast.on{opacity:1;transform:translateX(-50%) translateY(0)}';

  function ensureCSS() {
    if (document.getElementById('wal-share-css')) return;
    var s = document.createElement('style');
    s.id = 'wal-share-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ── 헤더 알약 ─────────────────────────────────────── */
  var U_ICO = '<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="10" cy="6.6" r="3.3"/><path d="M3.6 16.8c.6-3.3 3.2-5.2 6.4-5.2s5.8 1.9 6.4 5.2"/></svg>';
  var S_ICO = '<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.4" width="14" height="11.2" rx="2.4"/><path d="M3 8.4h14"/><path d="M6.6 11.6h4"/></svg>';
  var SH_ICO = '<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="15" cy="5" r="2.3"/><circle cx="5" cy="10" r="2.3"/><circle cx="15" cy="15" r="2.3"/><path d="M7.1 8.9 12.9 6.1M7.1 11.1 12.9 13.9"/></svg>';

  function mountSlots() {
    var slots = document.querySelectorAll('[data-wal-auth-slot]');
    for (var i = 0; i < slots.length; i++) {
      var slot = slots[i];
      if (slot.getAttribute('data-wal-ready') === '1') continue;
      slot.setAttribute('data-wal-ready', '1');
      slot.classList.add('wal-auth-slot');
      var acct = document.createElement('button');
      acct.type = 'button'; acct.className = 'wal-pill wal-acct'; acct.id = 'walAcctBtn' + (i ? '_' + i : '');
      acct.setAttribute('data-wal-acct', '1');
      acct.innerHTML = U_ICO + '<span class="wal-tx"></span>';
      acct.addEventListener('click', function () {
        try {
          if (window.WALAuth) { if (WALAuth.isLoggedIn()) WALAuth.openAccount(); else WALAuth.openLogin(); return; }
          /* 아직 SDK 를 불러오는 중이면 다 불러온 뒤에 연다 (느린 회선에서 첫 탭이 먹히지 않게) */
          loadSDK().then(function (W) { if (!W) return; if (W.isLoggedIn()) W.openAccount(); else W.openLogin(); });
        } catch (e) {}
      });
      var share = document.createElement('button');
      share.type = 'button'; share.className = 'wal-pill wal-share-pill'; share.setAttribute('data-wal-sharebtn', '1');
      share.innerHTML = SH_ICO + '<span class="wal-tx wal-share-tx"></span>';
      share.addEventListener('click', function (e) { e.preventDefault(); doShare(''); });
      var show = document.createElement('button');
      show.type = 'button'; show.className = 'wal-pill wal-show'; show.setAttribute('data-wal-show', '1');
      show.innerHTML = S_ICO + '<span class="wal-tx wal-show-tx"></span>';
      show.addEventListener('click', function () { openSheet(); });
      slot.appendChild(acct);
      slot.appendChild(share);
      slot.appendChild(show);
    }
    paint();
  }

  function paint() {
    var logged = !!(window.WALAuth && window.WALAuth.isLoggedIn());
    var accts = document.querySelectorAll('[data-wal-acct]');
    for (var i = 0; i < accts.length; i++) {
      var a = accts[i];
      var label = logged ? t('account') : t('login');
      a.setAttribute('data-state', logged ? 'in' : 'out');
      a.setAttribute('aria-label', label); a.setAttribute('title', label);
      var tx = a.querySelector('.wal-tx'); if (tx) tx.textContent = label;
    }
    var shows = document.querySelectorAll('[data-wal-show]');
    for (var j = 0; j < shows.length; j++) {
      var b = shows[j];
      var label2 = '';
      if (st.show) {
        label2 = t('show') + ' <b>' + esc(st.show.showKey || '') + '</b>';
        b.setAttribute('title', (st.show.title || '') + ' · ' + t('code') + ' ' + (st.show.showKey || ''));
        b.style.display = '';
      } else if (logged || desc()) {
        label2 = t('link');
        b.setAttribute('title', t('link'));
        b.style.display = '';
      } else {
        b.style.display = 'none';
      }
      var tx2 = b.querySelector('.wal-show-tx');
      if (tx2) tx2.innerHTML = label2;
    }
    var shares = document.querySelectorAll('[data-wal-sharebtn]');
    var code = (st.show && st.show.showKey) || '';
    for (var k = 0; k < shares.length; k++) {
      var sb = shares[k];
      var stx = sb.querySelector('.wal-share-tx');
      if (stx) stx.textContent = t('share');
      sb.setAttribute('aria-label', t('share'));
      sb.setAttribute('title', t('shareTitle'));
      /* 공연 코드가 있을 때만 — 없으면 공유할 것이 없다 */
      sb.style.display = code ? '' : 'none';
    }
  }

  /* ── 공연 연결 ─────────────────────────────────────── */
  function desc() {
    try {
      var d = cfg.show.current();
      if (!d) return null;
      if (!d.showKey && !String(d.title || '').trim()) return null;
      return d;
    } catch (e) { return null; }
  }
  function descKey(d) {
    if (!d) return '';
    return [d.showKey || '', String(d.title || '').trim(), String(d.date || '').trim(),
      String(d.venue || '').trim(), String(d.hall || '').trim()].join('|');
  }
  function localSavedAt() {
    try { var v = cfg.show.savedAt ? cfg.show.savedAt() : 0; return Number(v) || 0; } catch (e) { return 0; }
  }
  function payloadNow() {
    try { return cfg.show.payload ? cfg.show.payload() : null; } catch (e) { return null; }
  }
  function applyRemote(payload, meta) {
    if (!payload || !cfg.show || !cfg.show.apply) return;
    var srvAt = Date.parse(payload.savedAt || (meta && meta.updatedAt) || '') || 0;
    var locAt = localSavedAt();
    /* 이 기기 공연이 비어 있으면(공유 링크로 방금 만든 공연) 서버 자료를 그대로 받는다 */
    var localEmpty = false;
    try { localEmpty = cfg.show.isEmpty ? !!cfg.show.isEmpty(payloadNow()) : false; } catch (e) {}
    if (locAt && srvAt && locAt > srvAt + 3000 && !localEmpty) {
      /* 이 기기가 더 최근 — 서버 것으로 덮지 않고 이 기기 것을 올린다 (첫 pull 전이면 pull 뒤로 미룬다) */
      if (st.pulled) pushLocal();
      else st.pendingPush = true;
      return;
    }
    st.applying = true;
    try { cfg.show.apply(payload, meta || {}); } catch (e) {}
    st.applying = false;
    st.lastSent = locSavedAfterApply();
    paint();
  }
  function locSavedAfterApply() {
    try { return Number((st.show && cfg.show.savedAt && cfg.show.savedAt()) || 0) || 0; } catch (e) { return 0; }
  }
  function mergeData(local, server) {
    try {
      if (cfg.show.merge) return cfg.show.merge(local, server);
    } catch (e) {}
    var ls = Date.parse((local && local.savedAt) || '') || 0;
    var ss = Date.parse((server && server.savedAt) || '') || 0;
    return (ls >= ss ? local : server) || local || server;
  }
  function detach() {
    st.link = null; st.show = null; st.members = []; st.key = ''; st.data = null;
    paint();
  }
  function linkNow(d, key) {
    if (st.busy) return;
    if (!window.WALAuth) return;
    st.busy = true;
    var forced = st.forceKey || d.showKey || '';
    st.forceKey = '';   /* 한 번만 — 그 뒤에는 지금 열려 있는 공연 기준으로 붙는다 */
    var opts = forced
      ? { showKey: forced, role: roleOf() }
      : { title: d.title, date: d.date, time: d.time || '', venue: d.venue || '', hall: d.hall || '', role: roleOf() };
    Promise.resolve(window.WALAuth.ready)
      .then(function () { return window.WALAuth.shows.join(opts); })
      .then(function (r) {
        st.busy = false;
        if (!r || !r.ok) {
          st.err = (r && (r.code || r.message)) || 'err';
          if (r && (r.code === 'login_required' || r.code === 'session_expired')) detach();
          paint();
          return;
        }
        st.err = '';
        st.show = r.show || st.show;
        st.key = key;
        st.members = r.members || [];
        attach();
        paint();
        if (st.sheet) renderSheet();
      })
      .catch(function () { st.busy = false; });
  }
  function roleOf() {
    try { return cfg.role ? String(cfg.role() || '') : ''; } catch (e) { return ''; }
  }
  function attach() {
    if (!st.show || !window.WALAuth) return;
    /* 첫 pull 이 끝나기 전에는 이 기기 자료를 올리지 않는다 — 방금 만든 빈 공연이
       서버의 공연 자료를 덮어쓰는 사고를 막는다 */
    st.pulled = false;
    st.link = window.WALAuth.shows.attach(st.show.showKey, cfg.show.ns, {
      apply: function (payload, meta) { applyRemote(payload, meta); },
      merge: function (local, server) { return mergeData(local, server); },
      onMembers: function (list) {
        st.members = list || [];
        paint();
        if (st.sheet) renderSheet();
      }
    });
    st.lastPull = Date.now();
    st.link.pull()
      .then(function (d) {
        if (d && d.ok && d.show) { st.show = d.show; }
        if (d && d.ok && d.byNamespace) st.data = d.byNamespace;
        /* 이 공연에 우리 앱 자료가 아직 없으면 이 기기 것을 올린다 (로그인 후 첫 연결) */
        try {
          var mine = st.data && st.data[cfg.show.ns];
          if (d && d.ok && !mine && st.logged) {
            var p0 = payloadNow();
            if (p0) pushLocal(true);
          }
        } catch (e) {}
        paint();
        if (st.sheet) renderSheet();
        st.pulled = true;
        if (st.pendingPush) { st.pendingPush = false; pushLocal(true); }
      })
      .catch(function () { st.pulled = true; });
  }
  function pushLocal(force) {
    if (!st.link || !st.logged || st.applying) return;
    if (!st.pulled) return;   /* 아직 서버 자료를 받기 전 — 올리지 않는다 */
    /* 지금 앱에 열려 있는 공연이 연결된 공연과 다르면 올리지 않는다
       (다른 공연 자료가 이 공연 코드로 올라가는 사고 방지) */
    try {
      var dNow = desc();
      if (st.key && (!dNow || descKey(dNow) !== st.key)) return;
    } catch (e) {}
    var at = localSavedAt();
    if (!force && at && at === st.lastSent) return;
    var p = payloadNow();
    if (!p) return;
    st.lastSent = at;
    st.link.save(p);
  }
  function tick() {
    if (st.ticking) return;
    st.ticking = true;
    try {
      ensureCSS();
      mountSlots();
      var logged = !!(window.WALAuth && window.WALAuth.isLoggedIn());
      if (logged !== st.logged) {
        st.logged = logged;
        if (logged) {
          registerPersonal();
          if (st.viewer && st.pending) {
            st.viewer = false;
            hideViewerBar();
            try { if (cfg.show.viewerExit) cfg.show.viewerExit(); } catch (e) {}
            openSharedAsMember(st.pending);
          }
        } else { detach(); }
        paint();
      }
      if (!logged) {
        if (st.viewer && !st.viewerBar) showViewerBar();
        return;
      }
      /* 공유 링크(?show=)로 들어와 그 공연을 여는 중이면, 앱에 열려 있던 다른 공연을 붙이지 않는다 */
      if (st.claiming) return;
      var d = desc();
      if (!d) { if (st.show) { st.show = null; st.link = null; st.members = []; paint(); } return; }
      var key = descKey(d);
      if (key !== st.key || !st.link) linkNow(d, key);
      else if (Date.now() - st.lastPull > PULL_MS && document.visibilityState === 'visible' && st.link) {
        st.lastPull = Date.now();
        st.link.pull().then(function (r) {
          if (r && r.ok && r.byNamespace) { st.data = r.byNamespace; if (st.sheet) renderSheet(); }
        }).catch(function () {});
      }
    } catch (e) {
      /* 조용히 넘어간다 — 앱 화면은 그대로 동작해야 한다 */
    } finally {
      st.ticking = false;
    }
  }

  /* ── 개인 기기 동기화 ─────────────────────────────── */
  var personalOn = false;
  /* 이 기기에서 처음 로그인한 namespace 는 서버 값으로 기기 값을 덮지 않고 합친다
     (앱을 쓰던 사람이 로그인하는 순간 기기에 있던 공연이 사라지지 않게) */
  function isFirstSync(ns) {
    try {
      var meta = JSON.parse(localStorage.getItem('wal_sync_meta_v1') || '{}') || {};
      return !meta[ns];
    } catch (e) { return false; }
  }
  function registerPersonal() {
    if (personalOn || !cfg || !cfg.personal || !window.WALAuth) return;
    personalOn = true;
    (cfg.personal || []).forEach(function (p) {
      try {
        window.WALAuth.sync.register(p.ns, {
          apply: function (data) {
            if (!data || !p.apply) return;
            var out = data;
            if (isFirstSync(p.ns) && p.collect && p.merge) {
              try {
                var local = p.collect();
                if (local) {
                  out = p.merge(local, data) || data;
                  try { window.WALAuth.sync.push(p.ns, out); } catch (e) {}
                }
              } catch (e) { out = data; }
            }
            st.applying = true;
            try { p.apply(out); } catch (e) {}
            st.applying = false;
          },
          collect: function () { try { return p.collect ? p.collect() : null; } catch (e) { return null; } },
          merge: function (local, server) {
            try { return p.merge ? p.merge(local, server) : (server || local); } catch (e) { return server || local; }
          }
        });
      } catch (e) {}
    });
  }

  /* ── 공연 시트 ─────────────────────────────────────── */
  function openSheet() {
    ensureCSS();
    if (st.sheet) return;
    var ov = document.createElement('div');
    ov.className = 'wal-share-ov';
    ov.addEventListener('click', function (e) { if (e.target === ov) closeSheet(); });
    var sh = document.createElement('div');
    sh.className = 'wal-share-sheet';
    ov.appendChild(sh);
    document.body.appendChild(ov);
    st.sheet = { ov: ov, node: sh };
    renderSheet();
    /* 참가자·자료는 열 때마다 새로 받는다 */
    if (st.link) { st.lastPull = Date.now(); st.link.pull().then(function (d) { if (d && d.ok && d.byNamespace) { st.data = d.byNamespace; if (st.sheet) renderSheet(); } }).catch(function () {}); }
  }
  function closeSheet() {
    if (!st.sheet) return;
    var s = st.sheet; st.sheet = null;
    try { s.ov.parentNode.removeChild(s.ov); } catch (e) {}
  }
  function renderSheet() {
    if (!st.sheet) return;
    var box = st.sheet.node;
    var d = desc();
    var logged = !!(window.WALAuth && window.WALAuth.isLoggedIn());
    var html = '<div class="wal-sh"><h3>' + esc(t('show')) + ' · ' + esc(t('code')) + '</h3>'
      + '<button class="x" type="button" data-x="1" aria-label="' + esc(t('close')) + '">✕</button></div><div class="wal-sb">';

    /* 지금 이 앱의 공연 */
    html += '<div class="wal-sec"><h4>' + esc(t('now')) + '</h4>';
    if (d) {
      var meta = showMetaLine(d);
      html += '<div class="wal-cur"><div class="t">' + esc(d.title || '—') + '</div>'
        + (meta ? '<div class="m">' + esc(meta) + '</div>' : '');
      if (st.show && st.show.showKey) {
        html += '<div class="wal-code"><b>' + esc(st.show.showKey) + '</b>'
          + '<button type="button" data-copy="' + esc(st.show.showKey) + '">' + esc(t('copy')) + '</button>'
          + '<button type="button" data-share="' + esc(st.show.showKey) + '">' + esc(t('share')) + '</button></div>';
        if (!st.viewer) html += '<div class="wal-note" style="margin-top:8px">' + esc(t('shareHint')) + '</div>';
      }
      html += '</div>';
    } else {
      html += '<div class="wal-empty">' + esc(t('none')) + '</div>';
    }
    if (st.viewer) {
      html += '<div class="wal-note">' + esc(t('viewerJoin')) + '</div>'
        + '<button class="wal-btn2" type="button" data-act="login" style="background:#0F8FA8;color:#fff;border:0">' + esc(t('viewerLogin')) + '</button>';
    } else if (!logged) html += '<div class="wal-note">' + esc(t('loginHint')) + '</div>';
    html += '</div>';

    if ((logged || st.viewer) && st.show) {
      /* 참가자 */
      html += '<div class="wal-sec"><h4>' + esc(t('members')) + (st.members.length ? ' · ' + st.members.length : '') + '</h4>';
      if (st.members.length) {
        html += '<div class="wal-chips">';
        st.members.forEach(function (m) {
          var nm = m.name || (m.email || '').split('@')[0] || '—';
          var rl = m.role ? ' · ' + m.role : '';
          html += '<span class="wal-chip"><i></i>' + esc(nm + rl) + '</span>';
        });
        html += '</div>';
      } else html += '<div class="wal-empty">' + esc(t('noMembers')) + '</div>';
      html += '</div>';

      /* 이 공연의 앱별 자료 */
      html += '<div class="wal-sec"><h4>' + esc(t('data')) + '</h4>';
      var by = (st.data && st.data) || {};
      var keys = Object.keys(by);
      if (keys.length) {
        keys.sort().forEach(function (ns) {
          var it = by[ns] || {};
          var meta2 = NS_META[ns] || { app: ns, ko: ns, en: ns };
          var label = meta2.app ? (meta2.app + ' · ' + (meta2[L()] || meta2.ko)) : (meta2[L()] || meta2.ko);
          var mine = ns === cfg.show.ns;
          html += '<div class="row wal-row"><div class="mm"><div class="t">' + esc(label) + '</div>'
            + '<div class="s">' + bytes(it.bytes) + ' · ' + rel(it.updatedAt) + (it.updatedByName ? ' · ' + esc(it.updatedByName) : '') + '</div></div>'
            + (mine ? '<span class="k">' + esc(t('synced')) + '</span>' : '') + '</div>';
        });
      } else html += '<div class="wal-empty">' + esc(t('noData')) + '</div>';
      if (!st.viewer) html += '<button class="wal-btn2" type="button" data-act="sync">' + esc(t('syncNow')) + '</button>';
      html += '</div>';
    }

    /* 참가 중인 공연 */
    if (logged) {
      html += '<div class="wal-sec"><h4>' + esc(t('myShows')) + '</h4>';
      if (st.myShows === null) html += '<div class="wal-empty">…</div>';
      else if (!st.myShows.length) html += '<div class="wal-empty">' + esc(t('noShows')) + '</div>';
      else {
        st.myShows.forEach(function (s) {
          var line = [s.date, s.venue].filter(Boolean).join(' · ');
          var cnt = (s.memberCount || s.members || 0);
          html += '<div class="row wal-row"><div class="mm"><div class="t">' + esc(s.title || s.showKey) + '</div>'
            + '<div class="s">' + esc(s.showKey) + (line ? ' · ' + esc(line) : '') + (cnt ? ' · ' + cnt + t('ppl') : '') + '</div></div>'
            + '<button class="btn" type="button" data-open="' + esc(s.showKey) + '">' + esc(localFor(s) ? t('open') : t('create')) + '</button></div>';
        });
      }
      /* 공연 코드로 참가 */
      html += '<h4 style="margin-top:14px">' + esc(t('joinTitle')) + '</h4>'
        + '<div class="wal-join"><input type="text" data-join-input maxlength="12" placeholder="' + esc(t('joinPh')) + '" autocapitalize="characters">'
        + '<button type="button" data-act="join">' + esc(t('joinBtn')) + '</button></div>';
      if (st.show) html += '<button class="wal-btn2" type="button" data-act="leave">' + esc(t('leave')) + '</button>';
      html += '</div>';
    }

    html += '</div>';
    box.innerHTML = html;

    var x = box.querySelector('[data-x]'); if (x) x.onclick = closeSheet;
    var cp = box.querySelector('[data-copy]');
    if (cp) cp.onclick = function () {
      var v = cp.getAttribute('data-copy') || '';
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v);
        else {
          var ta = document.createElement('textarea'); ta.value = v; document.body.appendChild(ta);
          ta.select(); document.execCommand('copy'); ta.remove();
        }
        toast(t('copied'));
      } catch (e) {}
    };
    box.querySelectorAll('[data-share]').forEach(function (b) {
      b.onclick = function () { doShare(b.getAttribute('data-share')); };
    });
    var lg = box.querySelector('[data-act="login"]');
    if (lg) lg.onclick = function () { try { window.WALAuth && window.WALAuth.openLogin(); } catch (e) {} };
    var sy = box.querySelector('[data-act="sync"]');
    if (sy) sy.onclick = function () {
      if (!requireLogin('sync')) return;
      sy.textContent = t('syncing');
      syncShow().then(function () { sy.textContent = t('syncNow'); renderSheet(); });
    };
    box.querySelectorAll('[data-open]').forEach(function (b) {
      b.onclick = function () { openMyShow(b.getAttribute('data-open')); };
    });
    var jb = box.querySelector('[data-act="join"]');
    if (jb) jb.onclick = function () {
      var inp = box.querySelector('[data-join-input]');
      var code = (inp && inp.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length < 4) return;
      joinByCode(code);
    };
    var lv = box.querySelector('[data-act="leave"]');
    if (lv) lv.onclick = function () {
      if (!st.show || !window.WALAuth) return;
      window.WALAuth.shows.leave(st.show.showKey).catch(function () {});
      detach(); toast(t('left')); renderSheet();
    };
    if (logged && st.myShows === null) loadMyShows();
  }
  function syncShow() {
    if (!st.show || !window.WALAuth) return Promise.resolve();
    var d = desc();
    if (d && st.link) pushLocal(true);
    return Promise.resolve(window.WALAuth.shows.pull(st.show.showKey))
      .then(function (d2) {
        if (d2 && d2.ok) {
          st.show = d2.show || st.show;
          st.members = d2.members || st.members;
          st.data = d2.byNamespace || st.data;
          var mine = st.data && st.data[cfg.show.ns];
          if (mine && mine.payload) applyRemote(mine.payload, mine);
        }
      }).catch(function () {});
  }
  function loadMyShows() {
    if (!window.WALAuth) return;
    Promise.resolve(window.WALAuth.getMyShows()).then(function (list) {
      st.myShows = list || [];
      if (st.sheet) renderSheet();
    }).catch(function () { st.myShows = []; if (st.sheet) renderSheet(); });
  }
  function norm(s) {
    return String(s || '').toLowerCase().replace(/[\s()\[\]{}<>「」『』（）]/g, '').replace(/[^0-9a-z가-힣ㄱ-ㅎ]/g, '');
  }
  /* '2026.12.11 19:00' 과 '2026-12-11' 을 같은 날짜로 본다 */
  function dateKey(v) {
    var m = String(v == null ? '' : v).match(/(\d{4})\D{0,3}(\d{1,2})\D{0,3}(\d{1,2})/);
    return m ? (m[1] + ('0' + m[2]).slice(-2) + ('0' + m[3]).slice(-2)) : '';
  }
  function localFor(s) {
    try {
      var list = (cfg.show.list && cfg.show.list()) || [];
      for (var i = 0; i < list.length; i++) {
        if (norm(list[i].title) && norm(list[i].title) === norm(s.title) &&
            (!s.date || !list[i].date || (dateKey(list[i].date) && dateKey(list[i].date) === dateKey(s.date)))) return list[i];
      }
    } catch (e) {}
    return null;
  }
  function openMyShow(key) {
    var s = (st.myShows || []).filter(function (x) { return x.showKey === key; })[0];
    if (!s) return;
    var loc = localFor(s);
    try {
      if (loc) { cfg.show.open && cfg.show.open(loc.id); }
      else {
        var id = cfg.show.create ? cfg.show.create(s) : null;
        if (id && cfg.show.open) cfg.show.open(id);
      }
      if (cfg.show.forceKey) cfg.show.forceKey(s.showKey);
    } catch (e) {}
    closeSheet();
    setTimeout(function () {
      var d = desc();
      if (d) linkNow(d, descKey(d));
    }, 400);
  }
  function joinByCode(code) {
    if (!window.WALAuth) return;
    window.WALAuth.shows.join({ showKey: code, role: roleOf() }).then(function (r) {
      if (!r || !r.ok) { toast(t('errCode')); return; }
      toast(t('joined'));
      st.show = r.show; st.members = r.members || [];
      /* 이 공연을 앱에 만들거나 열고 연결한다 */
      var loc = localFor(r.show);
      try {
        if (loc) { cfg.show.open && cfg.show.open(loc.id); }
        else {
          var id = cfg.show.create ? cfg.show.create(r.show) : null;
          if (id && cfg.show.open) cfg.show.open(id);
        }
        if (cfg.show.forceKey) cfg.show.forceKey(r.show.showKey);
      } catch (e) {}
      setTimeout(function () {
        var d = desc();
        if (d) linkNow(d, descKey(d));
        else { attach(); }
        renderSheet();
      }, 400);
    }).catch(function () { toast(t('errNet')); });
  }

  /* ── 계정 시트 안에 [공연] 줄을 붙인다 ─────────────────
     좁은 화면(≤430px)에서는 헤더의 공연 알약을 숨기므로,
     내 계정 시트에서 공연 코드·참가자·자료 화면으로 바로 갈 수 있게 한다. */
  function hookAccount() {
    if (!window.WALAuth || window.__walShareHooked) return;
    window.__walShareHooked = true;
    var orig = window.WALAuth.openAccount;
    window.WALAuth.openAccount = function () {
      var r = orig.apply(this, arguments);
      setTimeout(injectAccountRow, 280);
      return r;
    };
  }
  function injectAccountRow() {
    try {
      var body = document.querySelector('.wala-sheet .wala-body');
      if (!body || body.querySelector('[data-wal-showrow]')) return;
      var d = desc();
      var logged = !!(window.WALAuth && window.WALAuth.isLoggedIn());
      if (!d && !st.show) return;
      var sec = document.createElement('div');
      sec.className = 'wala-sec wal-acct-row';
      sec.setAttribute('data-wal-showrow', '1');
      var nm = d ? (d.title || '') : ((st.show && st.show.title) || '');
      var sub = st.show ? (t('code') + ' ' + st.show.showKey + (st.members.length ? ' · ' + t('members') + ' ' + st.members.length : ''))
        : (logged ? t('link') : t('loginHint'));
      sec.innerHTML = '<h4>' + esc(t('show')) + '</h4>'
        + '<div class="wala-row" style="cursor:pointer" data-wal-open-show="1">'
        + '<div class="m"><div class="t">' + esc(nm || t('show')) + '</div><div class="s">' + esc(sub) + '</div></div>'
        + '<span class="wala-tag">' + esc(t('show')) + '</span></div>';
      var row = sec.querySelector('[data-wal-open-show]');
      if (row) row.onclick = function () {
        try { window.WALAuth.close(); } catch (e) {}
        setTimeout(openSheet, 260);
      };
      body.insertBefore(sec, body.firstChild);
    } catch (e) {}
  }

  /* ── 공개 ────────────────────────────────────────── */
  window.WALShare = {
    version: '1.0.0',
    setup: function (options) {
      if (cfg) return window.WALShare;
      cfg = options || {};
      ready(function () {
        ensureCSS();
        /* ?show= 로 들어왔으면 SDK 가 뜨기 전부터 '공유 공연을 여는 중'으로 둔다 */
        try { var __c = shareCodeFromUrl(); if (__c) { st.claiming = __c; st.pending = __c; } } catch (e) {}
        loadSDK().then(function (W) {
          if (!W) return;
          mountSlots();
          try { hookAccount(); } catch (e) {}
          try { W.onChange(function () { setTimeout(tick, 30); }); } catch (e) {}
          try {
            W.ready.then(function () {
              tick();
              var code = shareCodeFromUrl();
              if (code) setTimeout(function () { bootstrapSharedLink(code); }, 300);
            });
          } catch (e) {}
          setInterval(tick, TICK_MS);
          document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') tick(); });
        });
      });
      return window.WALShare;
    },
    touch: function () { try { pushLocal(false); } catch (e) {} },
    /* 앱이 직접 부르는 계정 동기화 저장 (로그아웃 상태면 SDK 가 그냥 넘어간다) */
    saveSync: function (ns, data) {
      try { if (window.WALAuth) window.WALAuth.sync.save(ns, data); } catch (e) {}
    },
    flush: function () { try { pushLocal(true); } catch (e) {} },
    applying: function () { return !!st.applying; },
    show: function () { return st.show; },
    members: function () { return st.members; },
    state: function () { return { logged: st.logged, show: st.show, members: st.members, err: st.err }; },
    open: function () { openSheet(); },
    close: function () { closeSheet(); },
    refresh: function () { tick(); },
    myShows: function () { loadMyShows(); return st.myShows; },
    /* 공유 · 로그인 유도 · 읽기 전용 */
    share: function (code) { return doShare(code); },
    shareUrl: function (code) { return shareUrlFor(code || (st.show && st.show.showKey) || ''); },
    shareText: function (code) { return shareTextFor(st.show || {}, code || (st.show && st.show.showKey) || ''); },
    requireLogin: requireLogin,
    gate: requireLogin,
    loggedIn: loggedIn,
    isViewer: function () { return !!st.viewer; },
    viewerShow: function () { return st.viewer ? st.show : null; },
    pendingCode: function () { return st.pending; },
    showCode: function () { return (st.show && st.show.showKey) || ''; },
    openGate: openGate,
    setRole: joinAsRole
  };
})();
