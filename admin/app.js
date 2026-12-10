/* W ArtSound Lab · 최고 관리자 대시보드 (2026-12-10)
   - 관리자 비밀번호·시크릿은 이 파일에 없다. 로그인은 서버가 발급한 12시간 서명 세션만 쓴다.
   - 데이터는 모두 라이브 D1(wal-license-api)에서 읽고, 수집기가 없는 지표는 '수집 연동 대기'로 둔다. */
'use strict';

const API = 'https://wal-license-api.gumiartsound.workers.dev';
const SESSION_KEY = 'wal.admin.session';
const THEME_KEY = 'wal.admin.theme';

const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

const S = {
  token: '', exp: 0,
  stats: null, health: null, latency: null,
  catalog: null,
  keys: { items: [], total: 0, counts: {}, status: '', product: '', q: '', limit: 20, loaded: false },
  lic: { items: [], total: 0, counts: {}, filter: 'all', product: '', q: '', limit: 20, loaded: false },
  recentKeys: [], feedback: [], logs: null,
  byKey: {}, sheetKey: '', lastIssued: null, busy: false
};

const FALLBACK = {
  products: [
    { id: 'wsp', name: 'W Sound Plot' }, { id: 'wsm', name: 'W Stage Meet' },
    { id: 'wstp', name: 'W Stage Plot' }, { id: 'wstlk', name: 'W Stage Talk' },
    { id: 'wrf', name: 'W RF Plot' }, { id: 'wlp', name: 'W Light Plot' },
    { id: 'wcl', name: 'W Com Log' }, { id: 'all', name: 'All-in-One' },
    { id: 'beta', name: '베타 테스터' }
  ],
  periods: [{ id: 'rent7', name: '1주일 렌트', days: 7 }, { id: 'lifetime', name: '평생 소장', days: 0 }]
};

const nf = new Intl.NumberFormat('ko-KR');

/* ───────────── 작은 도구 ───────────── */
function esc(v) {
  return String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function icon(name, cls) {
  return '<svg class="' + (cls || '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
}
function fmtDT(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
}
function fmtD(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
function fmtExpiry(iso) {
  if (!iso) return '평생';
  return fmtD(iso) + ' 까지';
}
function ago(iso) {
  if (!iso) return '—';
  const t = Date.parse(iso);
  if (!t) return '—';
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return '방금 전';
  if (s < 3600) return Math.floor(s / 60) + '분 전';
  if (s < 86400) return Math.floor(s / 3600) + '시간 전';
  if (s < 86400 * 7) return Math.floor(s / 86400) + '일 전';
  return fmtD(iso);
}
function statusPill(it) {
  if (it.status === 'revoked') return '<span class="pill gray">중지</span>';
  if (it.status === 'expired') return '<span class="pill orange">만료</span>';
  return '<span class="pill green">사용 중</span>';
}
function planTag(plan) {
  if (plan === 'rent7') return '<span class="tag">1주일 렌트</span>';
  if (plan === 'lifetime') return '<span class="tag">평생 소장</span>';
  return '<span class="tag">—</span>';
}
function catalog() { return S.catalog || FALLBACK; }
function prodStat(id) {
  const list = (S.stats && S.stats.byProduct) || [];
  const hit = list.filter(function (x) { return x.product === id; })[0];
  return hit || { product: id, name: '', total: 0, active: 0, revoked: 0, expired: 0, rent: 0, lifetime: 0, devices: 0 };
}

function toast(msg, isErr) {
  const el = $('#toast');
  el.textContent = msg;
  el.className = 'toast on' + (isErr ? ' err' : '');
  clearTimeout(toast._t);
  toast._t = setTimeout(function () { el.className = 'toast' + (isErr ? ' err' : ''); }, 2600);
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('복사했습니다.');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('복사했습니다.'); } catch (e2) { toast('복사하지 못했습니다.', true); }
    ta.remove();
  }
}

/* ───────────── 세션 · API ───────────── */
function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return false;
    const j = JSON.parse(raw);
    if (j && j.token && Number(j.exp) > Date.now() + 30000) {
      S.token = j.token; S.exp = Number(j.exp);
      return true;
    }
  } catch (e) {}
  return false;
}
function saveSession(token, exp) {
  S.token = token; S.exp = exp;
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: token, exp: exp })); } catch (e) {}
  clearTimeout(saveSession._t);
  const ms = Math.max(1000, Math.min(2147000000, exp - Date.now()));
  saveSession._t = setTimeout(function () { endSession('세션이 만료되었습니다. 다시 로그인해 주세요.'); }, ms);
}
function endSession(msg) {
  S.token = ''; S.exp = 0;
  S.stats = null; S.logs = null; S.keys.loaded = false; S.lic.loaded = false;
  try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
  const app = $('#app');
  app.classList.add('hidden');
  app.classList.remove('on');
  $('#login').classList.remove('hidden');
  const m = $('#loginMsg');
  if (m) m.textContent = msg || '';
  const pw = $('#pw');
  if (pw) { pw.value = ''; setTimeout(function () { pw.focus(); }, 60); }
}

async function api(path, opt) {
  opt = opt || {};
  const headers = { 'Content-Type': 'application/json' };
  if (S.token && opt.auth !== false) headers['X-Admin-Session'] = S.token;
  let res;
  try {
    res = await fetch(API + path, {
      method: opt.method || 'GET',
      headers: headers,
      body: opt.body ? JSON.stringify(opt.body) : undefined,
      cache: 'no-store'
    });
  } catch (e) {
    throw new Error('서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.');
  }
  let data = null;
  try { data = await res.json(); } catch (e) {}
  if (res.status === 401 && opt.auth !== false) {
    endSession('세션이 만료되었습니다. 다시 로그인해 주세요.');
    throw new Error('세션이 만료되었습니다.');
  }
  if (!res.ok || (data && data.ok === false)) {
    const msg = (data && data.message) || ('요청을 처리하지 못했습니다. (' + res.status + ')');
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data || {};
}

async function loadHealth() {
  const t0 = performance.now();
  try {
    const res = await fetch(API + '/api/health', { cache: 'no-store' });
    const d = await res.json();
    S.health = d && d.ok ? d : null;
    S.latency = Math.round(performance.now() - t0);
  } catch (e) {
    S.health = null;
    S.latency = null;
  }
}

/* ───────────── 로그인 · 셸 ───────────── */
function showLogin() {
  const app = $('#app');
  app.classList.add('hidden');
  app.classList.remove('on');
  $('#login').classList.remove('hidden');
  setTimeout(function () { const p = $('#pw'); if (p) p.focus(); }, 80);
}
function showApp() {
  $('#login').classList.add('hidden');
  const app = $('#app');
  app.classList.remove('hidden');
  app.classList.add('on');
}

async function doLogin(ev) {
  ev.preventDefault();
  const pwEl = $('#pw');
  const btn = $('#loginBtn');
  const msg = $('#loginMsg');
  const pw = pwEl.value;
  if (!pw) { msg.textContent = '비밀번호를 입력해 주세요.'; pwEl.focus(); return; }
  btn.disabled = true;
  const old = btn.textContent;
  btn.textContent = '확인 중…';
  msg.textContent = '';
  try {
    const d = await api('/api/admin/login', { method: 'POST', body: { password: pw }, auth: false });
    saveSession(d.token, d.exp);
    pwEl.value = '';
    showApp();
    toast('로그인되었습니다.');
    await route(true);
  } catch (e) {
    msg.textContent = e.message || '로그인하지 못했습니다.';
    pwEl.select();
  } finally {
    btn.disabled = false;
    btn.textContent = old;
  }
}

async function doLogout(silent) {
  if (!silent) {
    if (!confirm('로그아웃할까요? 이 브라우저에서 관리자 세션이 사라집니다.')) return;
    try { await api('/api/admin/logout', { method: 'POST' }); } catch (e) {}
  }
  endSession('');
  toast('로그아웃했습니다.');
}

/* ───────────── 라우팅 ───────────── */
const PAGES = {
  overview: { title: '개요', sub: '앱 · 라이선스 · 서버 현황', nav: 'overview' },
  keys: { title: '시리얼 키', sub: '발급 · 목록 · 상태 관리', nav: 'keys' },
  licenses: { title: '라이선스 현황', sub: '사용자 · 기기 · 만료', nav: 'licenses' },
  system: { title: '시스템 · 보안', sub: '서버 · D1 · 접속 기록', nav: 'system' },
  copy: { title: '문구 편집', sub: '앱 · 언어별 문구를 코드 배포 없이', nav: 'copy' },
  config: { title: '카드 · 배너', sub: '대문 카드 상태 · 전역 공지', nav: 'config' }
};
function currentRoute() {
  const h = (location.hash || '#/overview').replace(/^#\/?/, '');
  return PAGES[h] ? h : 'overview';
}
function setNav(name) {
  $$('[data-nav]').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-nav') === name); });
  const p = PAGES[name] || PAGES.overview;
  $('#pageTitle').textContent = p.title;
  $('#pageSub').textContent = p.sub;
  $('#miniSub').textContent = p.title;
}

let ROUTE_SEQ = 0;
async function route(force) {
  if (!S.token) return;
  /* 화면을 옮긴 뒤 늦게 끝난 예전 요청이 새 화면을 덮어쓰지 않게 한다. */
  const seq = ++ROUTE_SEQ;
  const name = currentRoute();
  setNav(name);
  const view = $('#view');
  if (name === 'overview') {
    if (!S.stats || force) { view.innerHTML = skeletonPage(); await loadOverview(); }
    if (seq !== ROUTE_SEQ) return;
    renderOverview();
  } else if (name === 'keys') {
    view.innerHTML = keysShell();
    renderKeysMeta();
    if (!S.keys.loaded || force) {
      $('#keyList').innerHTML = skeletonRows(3);
      try { await loadKeyList(true); } catch (e) { $('#keyList').innerHTML = errorBox(e.message); }
    }
    if (seq !== ROUTE_SEQ) return;
    renderKeyList();
  } else if (name === 'licenses') {
    view.innerHTML = licShell();
    renderLicMeta();
    if (!S.stats || !S.catalog) {
      try {
        S.stats = await api('/api/admin/stats');
        S.catalog = (S.stats && S.stats.catalog) || S.catalog || FALLBACK;
        renderLicMeta();
      } catch (e) { /* 요약은 비워 두고 목록은 그대로 시도한다 */ }
    }
    if (!S.lic.loaded || force) {
      $('#licList').innerHTML = skeletonRows(3);
      try { await loadLicList(true); } catch (e) { $('#licList').innerHTML = errorBox(e.message); }
    }
    if (seq !== ROUTE_SEQ) return;
    renderLicList();
  } else if (name === 'system') {
    view.innerHTML = skeletonPage();
    await loadSystem();
    if (seq !== ROUTE_SEQ) return;
    renderSystem();
  } else if (name === 'copy') {
    setNav('copy');
    await cpRenderPage();
  } else if (name === 'config') {
    setNav('config');
    await cpRenderConfigPage();
  }
}

/* ───────────── 개요 ───────────── */
async function loadOverview() {
  const out = await Promise.all([
    api('/api/admin/stats'),
    api('/api/admin/keys?limit=4').catch(function () { return { items: [] }; }),
    api('/api/admin/feedbacks?limit=3').catch(function () { return { items: [] }; })
  ]);
  S.stats = out[0];
  S.catalog = (S.stats && S.stats.catalog) || S.catalog || FALLBACK;
  S.recentKeys = out[1].items || [];
  S.feedback = out[2].items || [];
  S.recentKeys.forEach(function (it) { S.byKey[it.key] = it; });
  await loadHealth();
  const sv = $('#sideVersion');
  if (sv) sv.textContent = 'Worker ' + ((S.health && S.health.version) || S.stats.workerVersion || '—');
}

function kpi(label, ico, value, unit, detail) {
  return '<div class="kpi">' +
    '<div class="k">' + icon(ico) + esc(label) + '</div>' +
    '<div class="v num">' + esc(value) + (unit ? '<small>' + esc(unit) + '</small>' : '') + '</div>' +
    '<div class="d">' + detail + '</div>' +
    '</div>';
}

function renderOverview() {
  const view = $('#view');
  const s = S.stats;
  if (!s) { view.innerHTML = skeletonPage(); return; }
  const cat = catalog();
  const online = !!S.health;

  let maxTotal = 1;
  cat.products.forEach(function (p) { const r = prodStat(p.id); if (r.total > maxTotal) maxTotal = r.total; });

  /* 발급이 있는 앱을 먼저 보여 주고, 미발급 앱은 한 줄로 접는다. */
  function appRow(p, r) {
    const badges = (p.id === 'beta' ? '<span class="tag">베타</span>' : '') +
      (p.id === 'all' ? '<span class="tag">번들</span>' : '');
    const pct = Math.max(5, Math.round(r.total / maxTotal * 100));
    return '<div class="approw">' +
      '<div class="top"><span class="nm">' + esc(p.name) + '</span>' + badges +
        '<span class="sp"></span>' +
        '<span class="cnt num">' + nf.format(r.total) + '개</span></div>' +
      '<div class="meta"><span>사용 중 <b>' + r.active + '</b></span><span>·</span>' +
        '<span>기기 ' + r.devices + '대</span>' +
        (r.rent ? '<span>·</span><span>렌트 ' + r.rent + '</span>' : '') +
        (r.expired ? '<span>·</span><span>만료 ' + r.expired + '</span>' : '') + '</div>' +
      '<div class="bar"><i class="' + (p.id === 'beta' ? 'gold' : '') + '" style="width:' + pct + '%"></i></div>' +
      '</div>';
  }
  const all = cat.products.map(function (p) { return { p: p, r: prodStat(p.id) }; });
  const issued = all.filter(function (x) { return x.r.total > 0; }).sort(function (a, b) { return b.r.total - a.r.total; });
  const zeros = all.filter(function (x) { return !x.r.total; });
  const appRows = issued.length ? issued.map(function (x) { return appRow(x.p, x.r); }).join('')
    : '<div class="empty" style="padding:22px 0">' + icon('key') + '<b>아직 발급한 앱이 없습니다</b><span>시리얼 키 화면에서 첫 키를 발급하면 앱별로 보입니다.</span></div>';
  const zeroBlock = zeros.length ? (
    '<button type="button" class="row zerorow" data-act="toggle-zero" aria-expanded="' + (S.showZero ? 'true' : 'false') + '">' +
      '<div class="main"><div class="t">미발급 앱 ' + zeros.length + '개</div>' +
      '<div class="s">' + (S.showZero ? '접어서 숨기기' : zeros.map(function (x) { return esc(x.p.name); }).join(' · ')) + '</div></div>' +
      '<div class="end"><span class="chev' + (S.showZero ? ' up' : '') + '">' + icon('chev') + '</span></div></button>' +
    (S.showZero ? '<div class="zerolist">' + zeros.map(function (x) {
      return '<div class="approw zero"><div class="top"><span class="nm">' + esc(x.p.name) + '</span>' +
        (x.p.id === 'beta' ? '<span class="tag">베타</span>' : '') +
        (x.p.id === 'all' ? '<span class="tag">번들</span>' : '') +
        '<span class="sp"></span><span class="cnt">미발급</span></div></div>';
    }).join('') + '</div>' : '')) : '';

  const recent = S.recentKeys.length ? S.recentKeys.map(function (k) {
    return '<div class="row">' +
      '<div class="main"><div class="t mono">' + esc(k.key) + '</div>' +
        '<div class="s">' + esc(k.productName || '') + ' · ' + esc(k.planName || '이용권 미지정') + ' · ' + ago(k.createdAt) + '</div></div>' +
      '<div class="end">' + statusPill(k) +
        '<button class="btn icon" data-act="copy" data-key="' + esc(k.key) + '" aria-label="키 복사">' + icon('copy') + '</button></div>' +
      '</div>';
  }).join('') : '<div class="empty">' + icon('key') + '<b>아직 발급한 키가 없습니다</b><span>시리얼 키 화면에서 첫 키를 발급하세요.</span></div>';

  const fb = S.feedback.length ? S.feedback.map(function (f) {
    return '<div class="row"><div class="main"><div class="t" style="font-weight:550;white-space:normal">' + esc(f.message) + '</div>' +
      '<div class="s">' + esc(f.contact || '연락처 없음') + ' · ' + ago(f.createdAt) + '</div></div></div>';
  }).join('') : '<div class="empty">' + icon('msg') + '<b>새 피드백이 없습니다</b><span>앱에서 보낸 의견이 여기에 쌓입니다.</span></div>';

  view.innerHTML =
    '<div class="inline" style="justify-content:space-between;margin:2px 2px 10px">' +
      '<div class="small muted">' + esc(fmtDT(s.generatedAt)) + ' 기준</div>' +
      '<button class="btn small tint" data-act="refresh">' + icon('refresh') + '새로고침</button>' +
    '</div>' +

    '<div class="kpis">' +
      kpi('누적 사용자', 'users', nf.format(s.totalUsers || 0), '명',
        '오늘 <b>' + nf.format(s.activeToday || 0) + '명</b> · 7일 <b>' + nf.format(s.active7d || 0) + '명</b>') +
      kpi('사용 중 시리얼', 'key', nf.format(s.licenseActive || 0), '개',
        '전체 <b>' + nf.format(s.licenseCount || 0) + '개</b> · 중지 ' + nf.format(s.licenseRevoked || 0)) +
      kpi('활성화 기기', 'device', nf.format(s.devicesTotal || 0), '대',
        '키 1개당 최대 ' + (s.maxDevices || 2) + '대') +
      kpi('피드백', 'msg', nf.format(s.feedbackCount || 0), '건',
        '장비 태그 <b>' + nf.format(s.gearTagCount || 0) + '</b>종 · ' + nf.format(s.gearTagUses || 0) + '회') +
    '</div>' +

    '<div class="grid2 mt16">' +
      '<section class="card">' +
        '<div class="card-h"><h3>앱별 현황</h3><span class="sub">라이선스 · 기기</span><span class="sp"></span>' +
          '<a class="btn plain" href="#/keys">발급</a></div>' +
        appRows + zeroBlock +
        '<div class="legend"><span>' + (s.collectors && s.collectors.appUsage ? '앱별 실시간 사용량 집계 중' : '앱별 실시간 사용량 — 수집 연동 대기') + '</span></div>' +
      '</section>' +

      '<div class="stack">' +
        '<section class="card">' +
          '<div class="card-h"><h3>라이선스 요약</h3><span class="sp"></span><a class="btn plain" href="#/licenses">전체 보기</a></div>' +
          '<div class="statline"><span class="k">전체 시리얼</span><span class="v num">' + nf.format(s.licenseCount || 0) + '개</span></div>' +
          '<div class="statline"><span class="k">사용 중</span><span class="v num" style="color:var(--green)">' + nf.format(s.licenseActive || 0) + '개</span></div>' +
          '<div class="statline"><span class="k">1주일 렌트 · 평생 소장</span><span class="v num">' + nf.format(s.licenseRent || 0) + ' · ' + nf.format(s.licenseLifetime || 0) + '</span></div>' +
          '<div class="statline"><span class="k">7일 안에 만료</span><span class="v num" style="color:var(--orange)">' + nf.format(s.licenseExpiring7d || 0) + '개</span></div>' +
          '<div class="statline"><span class="k">만료 · 중지</span><span class="v num">' + nf.format(s.licenseExpired || 0) + ' · ' + nf.format(s.licenseRevoked || 0) + '</span></div>' +
          '<div class="statline"><span class="k">최근 7일 발급</span><span class="v num">' + nf.format(s.licenseIssued7d || 0) + '개</span></div>' +
        '</section>' +

        '<section class="card flush">' +
          '<div class="card-h"><h3>최근 발급</h3><span class="sp"></span><a class="btn plain" href="#/keys">시리얼 키</a></div>' +
          '<div class="rows" style="margin-top:6px">' + recent + '</div>' +
        '</section>' +
      '</div>' +
    '</div>' +

    '<div class="grid2 mt12">' +
      '<section class="card">' +
        '<div class="card-h"><h3>접속 · 트래픽</h3><span class="sub">실측값만 표시</span></div>' +
        '<div class="waitcard"><div class="ic">' + icon('wifi-off') + '</div><div><b>전 세계 실시간 방문자</b><span>Cloudflare 존 분석 수집기가 연결되면 표시됩니다.</span></div><div class="val">수집 연동 대기</div></div>' +
        '<div class="waitcard mt8"><div class="ic">' + icon('bolt') + '</div><div><b>오늘 트래픽</b><span>요청 수 · 전송량(GB)</span></div><div class="val">수집 연동 대기</div></div>' +
        '<div class="waitcard mt8"><div class="ic">' + icon('users') + '</div><div><b>국가별 접속</b><span>익명 기기 신호에는 국가 정보를 저장하지 않습니다.</span></div><div class="val">수집 연동 대기</div></div>' +
        '<p class="tiny dim mt12" style="margin-bottom:0">지어낸 숫자는 넣지 않습니다. 수집기를 붙이면 이 자리에 실측값이 채워집니다.</p>' +
      '</section>' +

      '<section class="card">' +
        '<div class="card-h"><h3>서버 상태</h3><span class="sub">wal-license-api</span><span class="sp"></span>' +
          '<span class="pill ' + (online ? 'green' : 'red') + '"><span class="dot"></span>' + (online ? '정상' : '응답 없음') + '</span></div>' +
        '<div class="statline"><span class="k">Worker 버전</span><span class="v mono">' + esc((S.health && S.health.version) || s.workerVersion || '—') + '</span></div>' +
        '<div class="statline"><span class="k">응답 시간</span><span class="v num">' + (S.latency === null ? '—' : S.latency + ' ms') + '</span></div>' +
        '<div class="statline"><span class="k">저장소</span><span class="v">D1 · ' + esc(s.storage || 'd1') + '</span></div>' +
        '<div class="statline"><span class="k">키당 기기</span><span class="v num">최대 ' + (s.maxDevices || 2) + '대</span></div>' +
        '<div class="statline"><span class="k">마지막 사용자 신호</span><span class="v">' + ago(s.lastPingAt) + '</span></div>' +
        '<div class="statline"><span class="k">마지막 발급</span><span class="v">' + ago(s.lastIssuedAt) + '</span></div>' +
      '</section>' +
    '</div>' +

    '<section class="card flush mt12">' +
      '<div class="card-h"><h3>최근 피드백</h3><span class="sp"></span><a class="btn plain" href="#/system">기록</a></div>' +
      '<div class="rows" style="margin-top:6px">' + fb + '</div>' +
    '</section>';
}

/* ───────────── 시리얼 키 ───────────── */
function keysShell() {
  const cat = catalog();
  const opts = cat.products.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>'; }).join('');
  const filterOpts = '<option value="">전체 앱</option>' + opts;
  return '' +
    '<div class="keys-layout">' +
    '<section class="card issuecard">' +
      '<div class="card-h"><h3>시리얼 키 발급</h3><span class="sub">1키 = 기기 2대</span></div>' +
      '<form id="issueForm" class="form" autocomplete="off">' +
        '<div class="two">' +
          '<div class="f"><label for="fProduct">앱</label><select id="fProduct" class="in">' + opts + '</select></div>' +
          '<div class="f"><label>기간</label>' +
            '<div class="seg" id="planSeg">' +
              '<button type="button" data-plan="rent7" class="on">1주일 렌트</button>' +
              '<button type="button" data-plan="lifetime">평생 소장</button>' +
            '</div></div>' +
        '</div>' +
        '<div class="two">' +
          '<div class="f"><label for="fCount">수량</label>' +
            '<div class="stepper"><button type="button" data-step="-1" aria-label="줄이기">−</button>' +
            '<input id="fCount" type="number" inputmode="numeric" min="1" max="50" value="1" aria-label="발급 수량">' +
            '<button type="button" data-step="1" aria-label="늘리기">＋</button></div></div>' +
          '<div class="f"><label for="fBuyer">구매자 (선택)</label><input id="fBuyer" class="in" placeholder="이름 · 상호 · 이메일" maxlength="80"></div>' +
        '</div>' +
        '<div class="f"><label for="fNote">메모 (선택)</label><input id="fNote" class="in" placeholder="예: 12월 베타 전환, 현장 판매" maxlength="200"></div>' +
        '<p class="hintline" id="planHint">1주일 렌트 키는 발급한 때부터 7일 뒤에 만료됩니다. 만료된 키는 앱에서 인증되지 않습니다.</p>' +
        '<button class="btn primary block" id="issueBtn" type="submit">' + icon('key') + '시리얼 키 발급</button>' +
        '<div id="issueResult"></div>' +
      '</form>' +
    '</section>' +

    '<div class="keys-main">' +
    '<div class="section-h"><h3>발급 목록</h3><span class="sub" id="keyCountSub"></span><span class="sp"></span>' +
      '<button class="btn plain" data-act="reloadKeys">' + icon('refresh') + '새로고침</button></div>' +
    '<div class="filterbar">' +
      '<div class="search">' + icon('search') + '<input id="keySearch" class="in" placeholder="키 · 구매자 · 메모 검색" value="' + esc(S.keys.q) + '"></div>' +
      '<select id="keyProduct" class="in">' + filterOpts + '</select>' +
    '</div>' +
    '<div class="seg" id="keyStatus">' +
      '<button data-kstatus="" class="' + (S.keys.status === '' ? 'on' : '') + '">전체</button>' +
      '<button data-kstatus="active" class="' + (S.keys.status === 'active' ? 'on' : '') + '">사용 중</button>' +
      '<button data-kstatus="revoked" class="' + (S.keys.status === 'revoked' ? 'on' : '') + '">중지</button>' +
      '<button data-kstatus="expired" class="' + (S.keys.status === 'expired' ? 'on' : '') + '">만료</button>' +
    '</div>' +
    '<section class="card flush mt12"><div class="rows" id="keyList">' + skeletonRows(3) + '</div></section>' +
    '<div class="inline mt12" style="justify-content:center"><button class="btn small" id="keyMore" data-act="moreKeys" style="display:none">더 보기</button></div>' +
    '</div></div>';
}

function renderKeysMeta() {
  const sub = $('#keyCountSub');
  if (!sub) return;
  const c = S.keys.counts || {};
  sub.textContent = (c.all ? '전체 ' + nf.format(c.all) + '개' : '') + (c.active ? ' · 사용 중 ' + nf.format(c.active) : '');
}

function keyRow(it) {
  return '<div class="row tap" role="button" tabindex="0" data-act="detail" data-key="' + esc(it.key) + '">' +
    '<div class="main">' +
      '<div class="t mono">' + esc(it.key) + '</div>' +
      '<div class="s">' + esc(it.productName || '') + ' · ' + esc(it.planName || '이용권 미지정') +
        (it.expiresAt ? ' · ' + esc(fmtD(it.expiresAt)) + ' 만료' : (it.plan === 'lifetime' ? ' · 평생' : '')) +
        (it.buyer ? ' · ' + esc(it.buyer) : '') + '</div>' +
    '</div>' +
    '<div class="end">' + statusPill(it) +
      '<span class="tiny dim num">' + (it.deviceCount || 0) + '/' + (it.maxDevices || 2) + '</span>' +
      '<button class="btn icon" tabindex="-1" data-act="copy" data-key="' + esc(it.key) + '" aria-label="키 복사">' + icon('copy') + '</button>' +
    '</div></div>';
}

function renderKeyList() {
  const box = $('#keyList');
  if (!box) return;
  const f = S.keys;
  if (!f.items.length) {
    box.innerHTML = '<div class="empty">' + icon('key') + '<b>조건에 맞는 키가 없습니다</b><span>검색어나 필터를 바꾸거나 새 키를 발급하세요.</span></div>';
  } else {
    box.innerHTML = f.items.map(keyRow).join('');
  }
  const more = $('#keyMore');
  if (more) more.style.display = f.items.length < f.total ? '' : 'none';
  renderKeysMeta();
}

async function loadKeyList(reset) {
  const f = S.keys;
  const qs = new URLSearchParams();
  qs.set('limit', String(f.limit));
  qs.set('offset', String(reset ? 0 : f.items.length));
  if (f.status) qs.set('status', f.status);
  if (f.product) qs.set('product', f.product);
  if (f.q) qs.set('q', f.q);
  const d = await api('/api/admin/keys?' + qs.toString());
  f.items = reset ? (d.items || []) : f.items.concat(d.items || []);
  f.total = d.total || 0;
  f.counts = d.counts || {};
  f.loaded = true;
  (d.items || []).forEach(function (it) { S.byKey[it.key] = it; });
}

function renderIssueResult(d) {
  const box = $('#issueResult');
  if (!box) return;
  const keys = d.keys || [];
  box.innerHTML = '<div class="keybox">' +
    '<div class="kb-h">' + icon('check') + '<b>' + keys.length + '개를 발급했습니다</b><span class="sp" style="flex:1"></span>' +
      '<button type="button" class="btn small tint" data-act="copy-all">전체 복사</button></div>' +
    '<div class="tiny muted" style="margin:-2px 0 8px">' + esc(d.productName) + ' · ' + esc(d.planName) + ' · ' + esc(fmtExpiry(d.expiresAt)) + '</div>' +
    '<div class="keylist">' + keys.map(function (k) {
      return '<div class="keyline"><code>' + esc(k) + '</code>' +
        '<button type="button" class="btn tint" data-act="copy" data-key="' + esc(k) + '">복사</button></div>';
    }).join('') + '</div>' +
    '<p class="tiny dim" style="margin:10px 0 0">키 1개당 기기 ' + (S.stats ? (S.stats.maxDevices || 2) : 2) + '대까지 인증됩니다. 고객에게 이 키를 그대로 전달하세요.</p>' +
    '</div>';
  S.lastIssued = keys;
}

async function doIssue(ev) {
  ev.preventDefault();
  if (S.busy) return;
  const btn = $('#issueBtn');
  const product = $('#fProduct').value;
  const plan = ($('#planSeg .on') || {}).dataset ? $('#planSeg .on').dataset.plan : 'lifetime';
  let count = parseInt($('#fCount').value, 10);
  if (!(count >= 1)) count = 1;
  if (count > 50) count = 50;
  const buyer = $('#fBuyer').value.trim();
  const note = $('#fNote').value.trim();
  if (count > 20 && !confirm(count + '개를 한 번에 발급할까요? 맞으면 확인을 눌러 주세요.')) return;

  S.busy = true;
  const old = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '발급 중…';
  try {
    const d = await api('/api/issue', { method: 'POST', body: { product: product, plan: plan, count: count, buyer: buyer, note: note } });
    renderIssueResult(d);
    toast(count + '개를 발급했습니다.');
    const box = $('#issueResult');
    if (box) setTimeout(function () { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 120);
    S.stats = null;
    await loadKeyList(true);
    renderKeyList();
    loadOverviewQuiet();
  } catch (e) {
    toast(e.message, true);
  } finally {
    S.busy = false;
    btn.disabled = false;
    btn.innerHTML = old;
  }
}
async function loadOverviewQuiet() {
  try { await loadOverview(); } catch (e) {}
}

/* ───────────── 라이선스 현황 ───────────── */
function licShell() {
  const cat = catalog();
  const opts = '<option value="">전체 앱</option>' + cat.products.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>'; }).join('');
  return '' +
    '<div class="grid-3" id="licSummary">' + summarySkel() + '</div>' +
    '<div class="section-h"><h3>등록된 라이선스</h3><span class="sub" id="licCountSub"></span><span class="sp"></span>' +
      '<button class="btn plain" data-act="reloadLic">' + icon('refresh') + '새로고침</button></div>' +
    '<div class="filterbar">' +
      '<div class="search">' + icon('search') + '<input id="licSearch" class="in" placeholder="키 · 구매자 · 메모 검색" value="' + esc(S.lic.q) + '"></div>' +
      '<select id="licProduct" class="in">' + opts + '</select>' +
    '</div>' +
    '<div class="seg" id="licFilter">' +
      '<button data-lfilter="all" class="' + (S.lic.filter === 'all' ? 'on' : '') + '">전체</button>' +
      '<button data-lfilter="lifetime" class="' + (S.lic.filter === 'lifetime' ? 'on' : '') + '">유료</button>' +
      '<button data-lfilter="rent" class="' + (S.lic.filter === 'rent' ? 'on' : '') + '">렌트</button>' +
      '<button data-lfilter="expired" class="' + (S.lic.filter === 'expired' ? 'on' : '') + '">만료</button>' +
    '</div>' +
    '<section class="card flush mt12"><div class="rows" id="licList">' + skeletonRows(3) + '</div></section>' +
    '<div class="inline mt12" style="justify-content:center"><button class="btn small" id="licMore" data-act="moreLic" style="display:none">더 보기</button></div>';
}

function summarySkel() {
  return '<div class="kpi"><div class="skel" style="width:60%"></div><div class="skel big mt8"></div></div>'.repeat(4);
}
function renderLicMeta() {
  const s = S.stats;
  const sum = $('#licSummary');
  if (sum && s) {
    sum.innerHTML =
      '<div class="kpi"><div class="k">' + icon('key') + '전체 시리얼</div><div class="v num">' + nf.format(s.licenseCount || 0) + '<small>개</small></div><div class="d">최근 7일 <b>' + nf.format(s.licenseIssued7d || 0) + '개</b></div></div>' +
      '<div class="kpi"><div class="k">' + icon('check') + '사용 중</div><div class="v num">' + nf.format(s.licenseActive || 0) + '<small>개</small></div><div class="d">중지 ' + nf.format(s.licenseRevoked || 0) + '개</div></div>' +
      '<div class="kpi"><div class="k">' + icon('clock') + '렌트 / 평생</div><div class="v num">' + nf.format(s.licenseRent || 0) + '<small>/</small>' + nf.format(s.licenseLifetime || 0) + '</div><div class="d">7일 내 만료 <b>' + nf.format(s.licenseExpiring7d || 0) + '개</b></div></div>' +
      '<div class="kpi"><div class="k">' + icon('device') + '인증 기기</div><div class="v num">' + nf.format(s.devicesTotal || 0) + '<small>대</small></div><div class="d">키 1개당 최대 ' + (s.maxDevices || 2) + '대</div></div>';
  }
  const sub = $('#licCountSub');
  if (sub) sub.textContent = S.lic.total ? nf.format(S.lic.total) + '개' : '';
}

function licRow(it) {
  return '<div class="row tap" role="button" tabindex="0" data-act="detail" data-key="' + esc(it.key) + '">' +
    '<div class="main">' +
      '<div class="t mono">' + esc(it.key) + '</div>' +
      '<div class="s">' + esc(it.productName || '') + ' · ' + esc(it.planName || '이용권 미지정') +
        (it.expiresAt ? ' · ' + esc(fmtD(it.expiresAt)) + ' 만료' : (it.plan === 'lifetime' ? ' · 평생' : '')) +
        (it.buyer ? ' · ' + esc(it.buyer) : '') + '</div>' +
    '</div>' +
    '<div class="end">' + statusPill(it) +
      '<span class="tiny dim num">' + (it.deviceCount || 0) + '/' + (it.maxDevices || 2) + '대</span>' +
      '<button class="btn icon" tabindex="-1" data-act="copy" data-key="' + esc(it.key) + '" aria-label="키 복사">' + icon('copy') + '</button>' +
    '</div></div>';
}
function renderLicList() {
  const box = $('#licList');
  if (!box) return;
  const f = S.lic;
  if (!f.items.length) {
    box.innerHTML = '<div class="empty">' + icon('users') + '<b>조건에 맞는 라이선스가 없습니다</b><span>필터를 바꾸거나 새 키를 발급하세요.</span></div>';
  } else {
    box.innerHTML = f.items.map(licRow).join('');
  }
  const more = $('#licMore');
  if (more) more.style.display = f.items.length < f.total ? '' : 'none';
  renderLicMeta();
}
async function loadLicList(reset) {
  const f = S.lic;
  const qs = new URLSearchParams();
  qs.set('limit', String(f.limit));
  qs.set('offset', String(reset ? 0 : f.items.length));
  if (f.filter === 'rent') qs.set('status', 'rent');
  else if (f.filter === 'lifetime') qs.set('status', 'lifetime');
  else if (f.filter === 'expired') qs.set('status', 'expired');
  if (f.product) qs.set('product', f.product);
  if (f.q) qs.set('q', f.q);
  const d = await api('/api/admin/keys?' + qs.toString());
  f.items = reset ? (d.items || []) : f.items.concat(d.items || []);
  f.total = d.total || 0;
  f.counts = d.counts || {};
  f.loaded = true;
  (d.items || []).forEach(function (it) { S.byKey[it.key] = it; });
}

/* ───────────── 상세 시트 ───────────── */
function openSheet(html) {
  const sheet = $('#sheet');
  sheet.innerHTML = '<div class="grip" id="sheetGrip" aria-hidden="true"></div>' + html;
  $('#backdrop').classList.add('on');
  sheet.classList.add('on');
  document.body.style.overflow = 'hidden';
  bindSheetGrip(sheet, $('#sheetGrip'), closeSheet);
}
function closeSheet() {
  const sheet = $('#sheet');
  $('#backdrop').classList.remove('on');
  sheet.classList.remove('on');
  sheet.classList.remove('wal-up');
  sheet.style.height = ''; sheet.style.maxHeight = ''; sheet.style.transform = '';
  sheet.style.transition = ''; sheet.style.willChange = '';
  document.body.style.overflow = '';
  S.sheetKey = '';
}
function sheetHead(title, sub) {
  return '<div class="sheet-ttl"><b>' + esc(title) + '</b>' +
    '<button class="x" type="button" data-act="close" aria-label="닫기">' + icon('x') + '</button></div>' +
    (sub ? '<p class="sheet-sub" style="padding:0 16px;margin:-4px 0 10px">' + sub + '</p>' : '');
}

/* ── 바텀시트 핸들: 위로 끌어 크게 열기(92vh) · 아래로 끌어 닫기 · 톡 눌러 닫기 ──
   다른 W ArtSound Lab 앱과 같은 동작 계약 (BRAND-UI-GUIDE §3-2) */
function bindSheetGrip(sheetEl, gripEl, onClose) {
  if (!sheetEl || !gripEl || gripEl.dataset.walGrip === '1') return;
  gripEl.dataset.walGrip = '1';
  const TAP_PX = 6, CLOSE_PX = 90, FLICK = 0.55, UP_PX = 60, EXPAND = 0.92, WIDE_PX = 768;
  let st = null, seq = 0;
  function swallowClick() {
    const kill = function (ev) { ev.stopPropagation(); ev.preventDefault(); };
    document.addEventListener('click', kill, true);
    setTimeout(function () { document.removeEventListener('click', kill, true); }, 400);
  }
  function reset() {
    sheetEl.classList.remove('wal-up');
    sheetEl.style.transition = ''; sheetEl.style.transform = ''; sheetEl.style.willChange = '';
    sheetEl.style.height = ''; sheetEl.style.maxHeight = '';
  }
  function baseHeight() {
    if (!sheetEl.classList.contains('wal-up')) return sheetEl.offsetHeight;
    sheetEl.classList.remove('wal-up'); sheetEl.style.height = '';
    const h = sheetEl.offsetHeight;
    sheetEl.classList.add('wal-up');
    return h;
  }
  function expandNow() {
    sheetEl.classList.add('wal-up');
    sheetEl.style.transition = ''; sheetEl.style.transform = ''; sheetEl.style.willChange = '';
    sheetEl.style.height = ''; sheetEl.style.maxHeight = '';
  }
  function collapseNow() {
    sheetEl.classList.remove('wal-up');
    sheetEl.style.transition = ''; sheetEl.style.transform = ''; sheetEl.style.willChange = '';
    sheetEl.style.height = ''; sheetEl.style.maxHeight = '';
  }
  function settle(px, ms, after) {
    const my = seq;
    sheetEl.style.transition = 'height ' + ms + 'ms cubic-bezier(.22,.9,.3,1), transform ' + ms + 'ms cubic-bezier(.22,.9,.3,1)';
    if (px) { sheetEl.style.maxHeight = px + 'px'; sheetEl.style.height = px + 'px'; }
    else { sheetEl.style.maxHeight = ''; sheetEl.style.height = ''; }
    sheetEl.style.transform = 'translateY(0px)';
    setTimeout(function () { if (my === seq) after(); }, ms);
  }
  function closeUp(s) {
    const my = seq;
    sheetEl.style.transition = 'transform .2s cubic-bezier(.4,0,.55,1)';
    sheetEl.style.transform = 'translateY(' + (Math.max(sheetEl.offsetHeight, s.h || 0) + 24) + 'px)';
    setTimeout(function () { if (my !== seq) return; reset(); swallowClick(); onClose(); }, 185);
  }
  gripEl.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (sheetEl.scrollTop > 2) return;
    const canUp = window.innerWidth < WIDE_PX;
    const h0 = sheetEl.offsetHeight;
    seq++;
    st = { id: e.pointerId, y0: e.clientY, t0: performance.now(), raw: 0, dy: 0, moved: false,
           up: canUp, exp: sheetEl.classList.contains('wal-up'), h0: h0, h: h0,
           def: canUp ? baseHeight() : h0, max: canUp ? Math.round(window.innerHeight * EXPAND) : h0 };
    sheetEl.style.transition = 'none';
    sheetEl.style.willChange = 'transform, height';
    try { gripEl.setPointerCapture(e.pointerId); } catch (err) {}
  });
  gripEl.addEventListener('pointermove', function (e) {
    if (!st || e.pointerId !== st.id) return;
    const raw = e.clientY - st.y0;
    if (Math.abs(raw) > TAP_PX) st.moved = true;
    st.raw = raw;
    if (!st.up || st.max <= st.def + 24) {
      const dy = raw < 0 ? 0 : raw;
      st.dy = dy; st.h = st.h0;
      sheetEl.style.transform = dy ? 'translateY(' + dy + 'px)' : '';
      return;
    }
    const h = Math.min(st.max, st.h0 - raw);
    sheetEl.style.maxHeight = st.max + 'px';
    if (h > st.def) {
      st.h = h; st.dy = 0;
      sheetEl.style.height = h + 'px';
      sheetEl.style.transform = '';
    } else {
      st.h = st.def; st.dy = st.def - h;
      sheetEl.style.height = st.def + 'px';
      sheetEl.style.transform = 'translateY(' + st.dy + 'px)';
    }
  });
  function finish(e) {
    if (!st || (e && e.pointerId !== undefined && e.pointerId !== st.id)) return;
    const s = st; st = null;
    const dur = Math.max(1, performance.now() - s.t0);
    const vy = s.raw / dur;
    sheetEl.style.willChange = '';
    if (!s.moved && dur < 600) { reset(); swallowClick(); onClose(); return; }
    const grew = s.up && s.h > s.def + 2;
    const shrank = s.up && s.exp && s.h0 - s.h > 24;
    if (s.dy > CLOSE_PX || (s.dy > 24 && vy > FLICK) || (shrank && vy > 1)) { closeUp(s); return; }
    if (grew && (s.h - s.def > UP_PX || vy < -FLICK)) { settle(s.max, 240, expandNow); return; }
    if (s.exp && !s.dy) { settle(s.max, 240, expandNow); return; }
    if (s.dy || grew || s.exp) settle(s.def || 0, 200, collapseNow);
  }
  gripEl.addEventListener('pointerup', finish);
  gripEl.addEventListener('pointercancel', function () { if (!st) return; st = null; seq++; reset(); });
  gripEl.addEventListener('lostpointercapture', finish);
}

async function openLicenseSheet(key) {
  S.sheetKey = key;
  const cached = S.byKey[key] || {};
  const keySub = '<span class="mono" style="word-break:break-all">' + esc(key) + '</span>';
  openSheet(
    sheetHead('라이선스 상세', keySub) +
    '<div class="sheet-body"><div class="skel big"></div><div class="skel mt12" style="width:80%"></div><div class="skel mt8" style="width:65%"></div></div>'
  );
  let d;
  try {
    d = await api('/api/admin/devices?key=' + encodeURIComponent(key));
  } catch (e) {
    openSheet(sheetHead('라이선스 상세', keySub) +
      '<div class="sheet-body"><p class="muted">' + esc(e.message) + '</p>' +
      '<button class="btn block mt16" data-act="close">닫기</button></div>');
    return;
  }
  const L = d.license || cached;
  const devices = d.devices || [];
  const expired = L.expiresAt && Date.parse(L.expiresAt) <= Date.now();
  const status = L.status === 'revoked' ? '중지' : (expired ? '만료' : '사용 중');
  const statusCls = L.status === 'revoked' ? 'gray' : (expired ? 'orange' : 'green');

  const devHtml = devices.length ? devices.map(function (dv) {
    return '<div class="dev"><div class="main"><div class="t">' + esc(dv.name || '이름 없는 기기') + '</div>' +
      '<div class="s mono">' + esc(dv.masked) + ' · 마지막 ' + esc(ago(dv.lastAt)) + '</div></div>' +
      '<button class="btn small danger" data-act="reset-one" data-key="' + esc(key) + '" data-device="' + esc(dv.id) + '">해제</button></div>';
  }).join('') : '<div class="empty" style="padding:18px 0">' + icon('device') + '<b>등록된 기기가 없습니다</b><span>고객이 앱에서 키를 인증하면 여기에 표시됩니다.</span></div>';

  openSheet(
    sheetHead('라이선스 상세', '<span class="pill ' + statusCls + '"><span class="dot"></span>' + status + '</span> ' +
      esc(L.productName || '') + ' · ' + esc(L.planName || '이용권 미지정')) +
    '<div class="sheet-body">' +
      '<div class="keyline" style="margin-bottom:14px"><code>' + esc(key) + '</code>' +
        '<button class="btn tint" data-act="copy" data-key="' + esc(key) + '">복사</button></div>' +
      '<dl class="kv">' +
        '<dt>앱</dt><dd>' + esc(L.productName || '—') + '</dd>' +
        '<dt>이용권</dt><dd>' + esc(L.planName || '—') + '</dd>' +
        '<dt>만료</dt><dd>' + esc(L.expiresAt ? fmtExpiry(L.expiresAt) : '평생 소장') + '</dd>' +
        '<dt>발급일</dt><dd>' + esc(fmtDT(L.createdAt)) + '</dd>' +
        '<dt>활성화일</dt><dd>' + esc(L.activatedAt ? fmtDT(L.activatedAt) : '아직 인증 전') + '</dd>' +
        '<dt>구매자</dt><dd>' + esc(L.buyer || '—') + '</dd>' +
        '<dt>메모</dt><dd>' + esc(L.note || '—') + '</dd>' +
      '</dl>' +
      '<div class="section-h" style="margin:18px 0 4px"><h3 style="font-size:14.5px">등록된 기기</h3><span class="sub">' + devices.length + ' / ' + (d.maxDevices || 2) + '대</span></div>' +
      devHtml +
      '<div class="inline mt16">' +
        (status === '중지'
          ? '<button class="btn tint" data-act="restore" data-key="' + esc(key) + '">' + icon('check') + '다시 사용</button>'
          : '<button class="btn danger" data-act="revoke" data-key="' + esc(key) + '">' + icon('x') + '사용 중지</button>') +
        '<button class="btn" data-act="reset-all" data-key="' + esc(key) + '"' + (devices.length ? '' : ' disabled') + '>기기 전체 초기화</button>' +
      '</div>' +
    '</div>'
  );
}

/* ───────────── 시스템 ───────────── */
async function loadSystem() {
  const out = await Promise.all([
    api('/api/admin/stats'),
    api('/api/admin/log?limit=40').catch(function () { return { items: [] }; }),
    api('/api/admin/users?limit=8').catch(function () { return { items: [] }; })
  ]);
  S.stats = out[0];
  S.catalog = (S.stats && S.stats.catalog) || S.catalog || FALLBACK;
  S.logs = out[1].items || [];
  S.members = out[2].items || [];
  await loadHealth();
  const sv = $('#sideVersion');
  if (sv) sv.textContent = 'Worker ' + ((S.health && S.health.version) || S.stats.workerVersion || '—');
}

const ACT = {
  login_ok: { label: '로그인', cls: 'green', ico: 'check' },
  login_fail: { label: '로그인 실패', cls: 'red', ico: 'x' },
  logout: { label: '로그아웃', cls: 'gray', ico: 'out' },
  issue: { label: '시리얼 발급', cls: 'blue', ico: 'key' },
  revoke: { label: '사용 중지', cls: 'orange', ico: 'x' },
  restore: { label: '다시 사용', cls: 'green', ico: 'check' },
  reset: { label: '기기 초기화', cls: 'gray', ico: 'refresh' }
};

/* 통합 로그인 회원 · 기기 간 동기화 (2026-12-10) */
function membersCard(s) {
  const list = S.members || [];
  const rows = list.length ? list.map(function (m) {
    const prov = m.provider === 'google' ? 'Google' : m.provider === 'apple' ? 'Apple' : '이메일';
    return '<div class="row"><div class="main"><div class="t">' + esc(m.email || m.id) +
      ' <span class="tag" style="font-weight:700">' + esc(prov) + '</span></div>' +
      '<div class="s">가입 ' + esc(ago(m.createdAt)) + ' · 최근 로그인 ' + esc(ago(m.lastLoginAt)) +
      ' · 라이선스 ' + (m.licenses || 0) + ' · 동기화 ' + (m.syncNamespaces || 0) + '종 ' + fmtBytes(m.syncBytes) +
      '</div></div><div class="end"><span class="small muted">' + (m.loginCount || 0) + '회</span></div></div>';
  }).join('') : '<div class="empty">' + icon('users') + '<b>아직 가입한 계정이 없습니다</b><span>대문에서 Google · Apple · 이메일로 로그인하면 여기에 쌓입니다.</span></div>';
  const prov = (s.authByProvider || []).map(function (p) {
    const n = p.provider === 'google' ? 'Google' : p.provider === 'apple' ? 'Apple' : '이메일';
    return n + ' ' + p.count;
  }).join(' · ') || '—';
  return '<section class="card mt12">' +
    '<div class="card-h"><h3>회원 · 기기 간 동기화</h3><span class="sub">통합 로그인</span><span class="sp"></span>' +
      '<button class="btn plain" data-act="refreshSystem">' + icon('refresh') + '새로고침</button></div>' +
    '<div class="grid2"><div>' +
      '<div class="statline"><span class="k">가입 계정</span><span class="v num">' + nf.format(s.accounts || 0) + '명</span></div>' +
      '<div class="statline"><span class="k">이번 주 신규 · 7일 로그인</span><span class="v num">' + nf.format(s.accountsNew7d || 0) + ' · ' + nf.format(s.accountsActive7d || 0) + '</span></div>' +
      '<div class="statline"><span class="k">로그인 유지(세션)</span><span class="v num">' + nf.format(s.authSessions || 0) + '개</span></div>' +
      '<div class="statline"><span class="k">로그인 방식</span><span class="v">' + esc(prov) + '</span></div>' +
    '</div><div>' +
      '<div class="statline"><span class="k">동기화 사용자</span><span class="v num">' + nf.format(s.syncUsers || 0) + '명</span></div>' +
      '<div class="statline"><span class="k">동기화 데이터</span><span class="v num">' + nf.format(s.syncRows || 0) + '종 · ' + fmtBytes(s.syncBytes) + '</span></div>' +
      '<div class="statline"><span class="k">계정에 연결된 시리얼</span><span class="v num">' + nf.format(s.linkedLicenses || 0) + '개</span></div>' +
      '<div class="statline"><span class="k">공연 공유</span><span class="v num">' + nf.format(s.shows || 0) + '개</span></div>' +
      '<div class="statline"><span class="k">참가 · 공유 자료</span><span class="v num">' + nf.format(s.showMembers || 0) + '명 · ' + nf.format(s.showPayloads || 0) + '종</span></div>' +
      '<div class="statline"><span class="k">최근 가입</span><span class="v">' + esc(list[0] ? ago(list[0].createdAt) : '—') + '</span></div>' +
    '</div></div>' +
    '<div class="rows" style="margin-top:8px;padding:0 16px 4px">' + rows + '</div>' +
    '<div style="padding:10px 16px 16px"><div class="f" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
      '<input id="otpEmail" class="in" type="email" placeholder="이메일 인증코드 확인 (메일 발송 설정 전)" style="flex:1;min-width:220px">' +
      '<button class="btn small tint" data-act="otpLookup">' + icon('key') + '코드 확인</button>' +
      '<span id="otpResult" class="small muted"></span></div>' +
      '<p class="tiny dim" style="margin:8px 0 0">메일 발송 API 키를 넣기 전에는 가입·로그인 테스트용으로 여기서 6자리 코드를 확인할 수 있습니다. 메일 발송이 켜지면 코드는 서버에 남지 않습니다.</p>' +
    '</div>' +
  '</section>';
}

function fmtBytes(n) {
  n = Number(n) || 0;
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(1) + ' MB';
}

function renderSystem() {
  const s = S.stats;
  const view = $('#view');
  if (!s) { view.innerHTML = skeletonPage(); return; }
  const online = !!S.health;
  const t = s.tables || {};
  const exp = S.exp ? new Date(S.exp).toISOString() : '';

  const logs = (S.logs || []).map(function (l) {
    const a = ACT[l.action] || { label: l.action, cls: 'gray', ico: 'clock' };
    return '<div class="logrow"><div class="ic">' + icon(a.ico) + '</div>' +
      '<div class="main"><div class="t">' + esc(a.label) + (l.detail ? ' · <span class="muted" style="font-weight:500">' + esc(l.detail) + '</span>' : '') + '</div>' +
      '<div class="s">' + esc(l.actor || '') + (l.ip ? ' · ' + esc(l.ip) : '') + '</div></div>' +
      '<div class="when">' + esc(ago(l.at)) + '</div></div>';
  }).join('') || '<div class="empty">' + icon('clock') + '<b>기록이 아직 없습니다</b><span>로그인·발급·중지가 여기에 남습니다.</span></div>';

  const tableRows = [
    ['licenses', '시리얼'], ['devices', '인증 기기'], ['active_devices', '익명 기기'],
    ['feedbacks', '피드백'], ['gear_tags', '장비 태그'], ['admin_log', '관리자 기록'],
    ['users', '계정'], ['auth_sessions', '로그인 세션'], ['sync_blobs', '동기화 데이터']
  ].map(function (pair) {
    return '<div class="statline"><span class="k mono">' + pair[0] + '</span><span class="v num">' + nf.format(t[pair[0]] || 0) + ' <span class="dim" style="font-weight:400">' + pair[1] + '</span></span></div>';
  }).join('');

  view.innerHTML =
    '<div class="inline" style="justify-content:space-between;margin:2px 2px 10px">' +
      '<div class="small muted">' + esc(fmtDT(s.generatedAt)) + ' 기준</div>' +
      '<button class="btn small tint" data-act="refreshSystem">' + icon('refresh') + '새로고침</button></div>' +

    '<div class="grid2">' +
      '<section class="card">' +
        '<div class="card-h"><h3>Worker · API</h3><span class="sub">wal-license-api</span><span class="sp"></span>' +
          '<span class="pill ' + (online ? 'green' : 'red') + '"><span class="dot"></span>' + (online ? '정상' : '응답 없음') + '</span></div>' +
        '<div class="statline"><span class="k">버전</span><span class="v mono">' + esc((S.health && S.health.version) || s.workerVersion || '—') + '</span></div>' +
        '<div class="statline"><span class="k">응답 시간</span><span class="v num">' + (S.latency === null ? '—' : S.latency + ' ms') + '</span></div>' +
        '<div class="statline"><span class="k">저장소</span><span class="v">Cloudflare D1 · ' + esc(s.storage || 'd1') + '</span></div>' +
        '<div class="statline"><span class="k">키당 기기</span><span class="v num">최대 ' + (s.maxDevices || 2) + '대</span></div>' +
        '<div class="statline"><span class="k">주소</span><span class="v mono" style="font-size:11.5px;word-break:break-all">wal-license-api.gumiartsound.workers.dev</span></div>' +
        '<div class="statline"><span class="k">마지막 사용자 신호</span><span class="v">' + esc(ago(s.lastPingAt)) + '</span></div>' +
        '<div class="statline"><span class="k">마지막 발급</span><span class="v">' + esc(ago(s.lastIssuedAt)) + '</span></div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="card-h"><h3>D1 현황</h3><span class="sub">wal-licenses</span><span class="sp"></span>' + icon('db') + '</div>' +
        tableRows +
        '<p class="tiny dim mt12" style="margin-bottom:0">D1 은 단일 주 저장소라 두 기기가 동시에 인증해도 2대 제한이 정확히 지켜집니다.</p>' +
      '</section>' +
    '</div>' +

    '<section class="card mt12">' +
      '<div class="card-h"><h3>보안 · 세션</h3><span class="sub">김현미 대표 · 우성민 님</span></div>' +
      '<div class="statline"><span class="k">현재 세션 만료</span><span class="v">' + esc(exp ? fmtDT(exp) : '—') + '</span></div>' +
      '<div class="statline"><span class="k">로그인 방식</span><span class="v">비밀번호 → 서버 서명 세션 (12시간)</span></div>' +
      '<div class="statline"><span class="k">비밀번호 보관</span><span class="v">Cloudflare Secret 에만 · 화면·저장소에 없음</span></div>' +
      '<div class="statline"><span class="k">로그인 제한</span><span class="v">같은 IP 10분에 8회</span></div>' +
      '<div class="statline"><span class="k">기록 IP</span><span class="v">앞 두 자리만 저장</span></div>' +
      '<div class="inline mt16"><button class="btn danger" data-act="logout">' + icon('out') + '로그아웃</button>' +
        '<span class="tiny dim">세션이 사라지고 로그인 화면으로 돌아갑니다.</span></div>' +
    '</section>' +

    membersCard(s) +

    '<section class="card flush mt12">' +
      '<div class="card-h"><h3>관리자 접속 · 발급 기록</h3><span class="sub">최근 ' + (S.logs || []).length + '건</span><span class="sp"></span>' +
        '<button class="btn plain" data-act="refreshSystem">' + icon('refresh') + '새로고침</button></div>' +
      '<div class="rows" style="margin-top:6px;padding:0 16px 8px">' + logs + '</div>' +
    '</section>' +

    '<p class="tiny dim mt16" style="text-align:center">W ArtSound Lab · 최고 관리자 대시보드 · 일반 사용자에게 공개하지 않는 주소입니다.</p>';
}

/* ───────────── 로딩 · 오류 ───────────── */
function skeletonRows(n) {
  let out = '';
  for (let i = 0; i < n; i++) {
    out += '<div class="row"><div class="main"><div class="skel" style="width:42%"></div><div class="skel mt8" style="width:72%;height:11px"></div></div><div class="skel" style="width:52px;height:22px;border-radius:99px"></div></div>';
  }
  return out;
}
function skeletonPage() {
  return '<div class="kpis">' + '<div class="kpi"><div class="skel" style="width:55%"></div><div class="skel big mt8"></div></div>'.repeat(4) + '</div>' +
    '<div class="card mt16"><div class="skel big"></div><div class="skel mt12" style="width:88%"></div><div class="skel mt8" style="width:70%"></div></div>';
}
function errorBox(msg) {
  return '<div class="empty">' + icon('wifi-off') + '<b>불러오지 못했습니다</b><span>' + esc(msg || '') + '</span>' +
    '<button class="btn small tint mt8" data-act="refresh">다시 시도</button></div>';
}

/* ───────────── 이벤트 ───────────── */
function bindOnce() {
  $('#loginForm').addEventListener('submit', doLogin);
  $('#pwToggle').addEventListener('click', function () {
    const p = $('#pw');
    const on = p.type === 'password';
    p.type = on ? 'text' : 'password';
    this.textContent = on ? '가리기' : '보기';
    this.setAttribute('aria-label', on ? '비밀번호 가리기' : '비밀번호 보기');
  });
  $$('[data-theme-switch]').forEach(function (b) { b.addEventListener('click', toggleTheme); });
  $('#logoutBtn').addEventListener('click', function () { doLogout(false); });
  $('#backdrop').addEventListener('click', closeSheet);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && $('#sheet').classList.contains('on')) { closeSheet(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('[data-act]')) {
      e.preventDefault();
      handleAction(e.target);
    }
  });
  window.addEventListener('hashchange', function () { route(false); });

  /* 발급 폼 */
  document.addEventListener('submit', function (e) {
    if (e.target && e.target.id === 'issueForm') doIssue(e);
  });
  document.addEventListener('click', function (e) {
    const step = e.target.closest('[data-step]');
    if (step) {
      const input = $('#fCount');
      let v = parseInt(input.value, 10) || 1;
      v += Number(step.dataset.step);
      v = Math.max(1, Math.min(50, v));
      input.value = String(v);
      return;
    }
    const plan = e.target.closest('[data-plan]');
    if (plan) {
      $$('#planSeg button').forEach(function (b) { b.classList.toggle('on', b === plan); });
      const hint = $('#planHint');
      if (hint) hint.textContent = plan.dataset.plan === 'rent7'
        ? '1주일 렌트 키는 발급한 때부터 7일 뒤에 만료됩니다. 만료된 키는 앱에서 인증되지 않습니다.'
        : '평생 소장 키는 만료되지 않습니다. 사용 중지하기 전까지 계속 인증됩니다.';
      return;
    }
    const kst = e.target.closest('[data-kstatus]');
    if (kst) {
      S.keys.status = kst.dataset.kstatus;
      $$('#keyStatus button').forEach(function (b) { b.classList.toggle('on', b === kst); });
      loadKeyList(true).then(renderKeyList).catch(function (err) { toast(err.message, true); });
      return;
    }
    const lf = e.target.closest('[data-lfilter]');
    if (lf) {
      S.lic.filter = lf.dataset.lfilter;
      $$('#licFilter button').forEach(function (b) { b.classList.toggle('on', b === lf); });
      loadLicList(true).then(renderLicList).catch(function (err) { toast(err.message, true); });
      return;
    }
    const act = e.target.closest('[data-act]');
    if (!act) return;
    handleAction(act);
  });

  /* 검색 · 앱 필터 */
  let t1 = 0;
  document.addEventListener('input', function (e) {
    if (e.target.id === 'keySearch') {
      clearTimeout(t1);
      t1 = setTimeout(function () {
        S.keys.q = e.target.value.trim();
        loadKeyList(true).then(renderKeyList).catch(function (err) { toast(err.message, true); });
      }, 320);
    } else if (e.target.id === 'licSearch') {
      clearTimeout(t1);
      t1 = setTimeout(function () {
        S.lic.q = e.target.value.trim();
        loadLicList(true).then(renderLicList).catch(function (err) { toast(err.message, true); });
      }, 320);
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'keyProduct') {
      S.keys.product = e.target.value;
      loadKeyList(true).then(renderKeyList).catch(function (err) { toast(err.message, true); });
    } else if (e.target.id === 'licProduct') {
      S.lic.product = e.target.value;
      loadLicList(true).then(renderLicList).catch(function (err) { toast(err.message, true); });
    }
  });

  /* 화면으로 돌아오면 조용히 새로고침 */
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && S.token && currentRoute() === 'overview' && S.stats) {
      loadOverview().then(renderOverview).catch(function () {});
    }
  });
}

async function handleAction(el) {
  const act = el.dataset.act;
  const key = el.dataset.key;
  try {
    if (act === 'copy') { await copyText(key); return; }
    if (act === 'copy-all') { await copyText((S.lastIssued || []).join('\n')); return; }
    if (act === 'close') { closeSheet(); return; }
    if (act === 'toggle-zero') { S.showZero = !S.showZero; renderOverview(); return; }
    if (act === 'logout') { await doLogout(false); return; }
    if (act === 'otpLookup') {
      const inp = $('#otpEmail');
      const out = $('#otpResult');
      const email = inp ? inp.value.trim() : '';
      if (!email) { if (out) out.textContent = '이메일을 적어 주세요.'; return; }
      const d = await api('/api/admin/auth/otp?email=' + encodeURIComponent(email));
      if (out) {
        out.textContent = d.found
          ? (d.code ? '코드 ' + d.code + ' · ' + (d.active ? '사용 가능' : '만료됨') : '메일로 발송됨 (서버에 남기지 않음)')
          : '요청된 코드가 없습니다.';
      }
      return;
    }

    if (act === 'refresh') {
      $('#view').innerHTML = skeletonPage();
      await loadOverview(); renderOverview(); toast('새로고침했습니다.');
      return;
    }
    if (act === 'refreshSystem') {
      S.logs = null; S.stats = null;
      await loadSystem(); renderSystem(); toast('새로고침했습니다.');
      return;
    }
    if (act === 'reloadKeys') {
      $('#keyList').innerHTML = skeletonRows(3);
      await loadKeyList(true); renderKeyList();
      return;
    }
    if (act === 'reloadLic') {
      $('#licList').innerHTML = skeletonRows(3);
      await loadLicList(true); renderLicList();
      return;
    }
    if (act === 'moreKeys') {
      await loadKeyList(false); renderKeyList(); return;
    }
    if (act === 'moreLic') {
      await loadLicList(false); renderLicList(); return;
    }
    if (act === 'detail') { await openLicenseSheet(key); return; }

    if (act === 'revoke') {
      if (!confirm('이 키의 사용을 중지할까요?\n이미 인증한 기기는 다음 인증부터 차단됩니다.')) return;
      await api('/api/admin/revoke', { method: 'POST', body: { key: key } });
      toast('사용을 중지했습니다.');
      await afterChange(); return;
    }
    if (act === 'restore') {
      await api('/api/admin/revoke', { method: 'POST', body: { key: key, restore: true } });
      toast('다시 사용할 수 있게 했습니다.');
      await afterChange(); return;
    }
    if (act === 'reset-all') {
      if (!confirm('이 키에 등록된 기기를 모두 지울까요?\n고객이 다시 인증해야 합니다.')) return;
      await api('/api/admin/reset', { method: 'POST', body: { key: key } });
      toast('기기 등록을 비웠습니다.');
      await afterChange(); return;
    }
    if (act === 'reset-one') {
      const dev = el.dataset.device;
      if (!confirm('이 기기의 등록을 해제할까요?\n그 기기에서는 다시 인증해야 합니다.')) return;
      await api('/api/admin/reset', { method: 'POST', body: { key: key, deviceId: dev } });
      toast('기기 1대를 해제했습니다.');
      await afterChange(); return;
    }
  } catch (e) {
    toast(e.message || '처리하지 못했습니다.', true);
  }
}

async function afterChange() {
  S.stats = null;
  S.keys.loaded = false;
  S.lic.loaded = false;
  S.logs = null;
  try {
    if (S.sheetKey) await openLicenseSheet(S.sheetKey);
    const name = currentRoute();
    if (name === 'overview') { await loadOverview(); renderOverview(); }
    else if (name === 'keys') { await loadKeyList(true); renderKeyList(); }
    else if (name === 'licenses') { if (!S.stats) { try { S.stats = await api('/api/admin/stats'); } catch (e) {} } await loadLicList(true); renderLicList(); }
    else if (name === 'system') { await loadSystem(); renderSystem(); }
  } catch (e) { toast(e.message, true); }
}

/* ───────────── 테마 · 시작 ───────────── */
function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme');
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
  syncThemeIcon();
}
function syncThemeIcon() {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  $$('[data-theme-switch]').forEach(function (btn) {
    btn.setAttribute('aria-checked', dark ? 'true' : 'false');
    const light = $('[data-theme-label="light"]', btn);
    const d = $('[data-theme-label="dark"]', btn);
    if (light) light.classList.toggle('on', !dark);
    if (d) d.classList.toggle('on', dark);
  });
}

function boot() {
  syncThemeIcon();
  bindOnce();
  if (loadSession()) {
    showApp();
    route(true).catch(function (e) { toast(e.message || '불러오지 못했습니다.', true); });
  } else {
    showLogin();
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
}

document.addEventListener('DOMContentLoaded', boot);
