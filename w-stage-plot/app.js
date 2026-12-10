/* ═══════════════════════════════════════════════════════════════
   W Stage Plot — 무대 기계·장치·도면 (1차 프로토타입)
   W ArtSound Lab · wsp-v1
   ─────────────────────────────────────────────────────────────
   4단계: ① 공연장·보유 설비 ② 도면·라이더 대조 ③ 시트·하중
          ④ 평면·단면 배치도 (+ 공연장 기술 자료 탭)
   데이터: w_artsound_project · 밑도면 w_artsound_base
   ═══════════════════════════════════════════════════════════════ */
'use strict';

/* ── 기본 ─────────────────────────────────────────────── */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const T = (ko, en) => (document.documentElement.lang === 'en' ? en : ko);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p) => (p || 'x') + '_' + Math.random().toString(36).slice(2, 8);
const num = (v, d) => { const n = parseFloat(v); return isFinite(n) ? n : (d == null ? 0 : d); };
const fmt = (n, d) => { const v = num(n); return v.toLocaleString('ko-KR', { minimumFractionDigits: d || 0, maximumFractionDigits: d == null ? 2 : d }); };
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
/* 오늘(Asia/Seoul) — 지난 공연 판단은 기기 시간대와 상관없이 이 기준 */
const kstToday = () => { const d = new Date(Date.now() + 9 * 3600 * 1000); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const LS = { store: 'wsp_store_v1', lang: 'wal_lang_v1', theme: 'wal_theme_v1', recentVenue: 'wsp_recent_venue_v1', venStock: 'wsp_venstock_v1' };
const API = 'https://wal-license-api.gumiartsound.workers.dev';
const VER = { ver: '1.4', build: 'wsp-v8', date: '2026-12-10' };

/* ── 현장 사진 실측(measure.js) — 단색 라인 아이콘과 열기 ── */
const PM_ICON = '<svg width="15" height="15" viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="currentColor" ' +
  'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14.2 14.2 4l5.8 5.8L9.8 20Z"/>' +
  '<path d="M8.2 10.4l1.8 1.8M11 7.6l1.8 1.8M5.6 13l1.8 1.8"/><path d="M2.6 7V4.4A1.4 1.4 0 0 1 4 3h2.6"/></svg>';
function pmOpen() {
  if (window.WSP_MEASURE) { window.WSP_MEASURE.open(); return; }
  toast(T('사진 실측을 불러오지 못했습니다. 새로고침해 주세요.', 'Could not load Photo Measure — reload the page.'));
}

/* ── 상태 ─────────────────────────────────────────────── */
let DB = { projects: {}, order: [], cur: '' };
let V = { view: 'top', tool: 'select', zoom: 1, sel: null, calib: [], calibMode: false, draftPath: [], pan: null, stockOpen: false, fix: null, vspecMsg: '', vspecSrc: '', vspecFix: null, vspecBusy: false, apiCaps: null, apiCapsTried: false, readerBusy: 0, reader429: 0 };

function blankStage() {
  return {
    venuePreset: { name: '', pw: 0, ph: 0, stageW: 0, stageD: 0, grid: 0, floor: 0,
      wings: { sl: 0, sr: 0 }, pit: { has: false, w: 0, d: 0 },
      loadIn: { doorW: 0, doorH: 0 }, maxCrew: 0, battenLen: 0, battenSWL: 0, note: '' },
    items: [], battens: [], scenes: [], nodes: [], paths: [], dims: [],
    base: { kind: 'none', url: '', w: 0, h: 0, pxPerM: 0, rot: 0, opacity: 0.35, locked: true, ox: 0, oy: 0, name: '', date: '' },
    checks: []
  };
}
function blankProject(title) {
  return {
    id: uid('p'), title: title || '', date: '', designer: '',
    venue: { name: '', region: '', hall: '', spec: {}, source: {} },
    kopis: { id: '', detail: '', hall: '' },
    stage: blankStage(),
    reqs: [],
    savedAt: null
  };
}
function P() { return DB.projects[DB.cur] || null; }
function stage() { const p = P(); return p ? p.stage : blankStage(); }

function loadDB() {
  try {
    const raw = localStorage.getItem(LS.store);
    if (!raw) return;
    const j = JSON.parse(raw);
    if (j && j.projects) { DB = { projects: j.projects, order: j.order || Object.keys(j.projects), cur: j.cur || '' }; }
  } catch (e) {}
  Object.keys(DB.projects).forEach(id => {
    const p = DB.projects[id];
    if (!p.stage.base) p.stage.base = blankStage().base;
    if (!Array.isArray(p.reqs)) p.reqs = [];
    if (!p.stage.dims) p.stage.dims = [];
  });
  if (!DB.projects[DB.cur]) DB.cur = DB.order[0] || '';
}
let saveT = 0;
function save(silent) {
  const p = P();
  if (p) p.savedAt = Date.now();
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    try { localStorage.setItem(LS.store, JSON.stringify(DB)); }
    catch (e) { toast(T('브라우저 저장 공간이 부족합니다. 프로젝트 JSON을 내려받아 두세요.', 'Storage is full — export the project JSON.')); }
    try { if (window.WALShare) WALShare.touch(); } catch (e) {}
  }, 180);
  if (!silent) flashSaved();
}
let flashT = 0;
function flashSaved() {
  const el = $('#saveFlag'); if (!el) return;
  el.textContent = T('저장됨', 'Saved'); el.classList.add('on');
  clearTimeout(flashT); flashT = setTimeout(() => el.classList.remove('on'), 1200);
}

/* ── 토스트·모달·시트 ─────────────────────────────────── */
let toastT = 0;
function toast(msg) {
  const el = $('#toast'); if (!el) return;
  el.textContent = msg; el.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2600);
}
function openModal(html, onOpen) {
  $('#msheet').innerHTML = html; $('#modal').hidden = false;
  if (onOpen) setTimeout(onOpen, 0);
}
function closeModal() { $('#modal').hidden = true; $('#msheet').innerHTML = ''; }
function openSheet(html, onOpen) {
  $('#sheetHost').innerHTML = '<div class="sheet">' + html + '</div>';
  $('#scrim').hidden = false;
  bindSheetGrip($('#sheetHost .sheet'), $('#sheetHost .sheet .grip'), closeSheet);
  if (onOpen) setTimeout(onOpen, 0);
}
/* ── 바텀시트 핸들: 위로 끌어 크게 열기(92vh) · 아래로 끌어 닫기 · 톡 눌러 닫기 ── */
/* 회색 핸들을 잡고
   · 위로 끌면 시트가 손가락을 따라 커지고 최대 92vh까지 열린다. 60px 넘게 올리거나 위로 튕기면 그 크기로 고정된다.
   · 아래로 끌면 확장 상태에서는 먼저 기본 크기로 줄고, 계속 내리면 시트째 내려간다. 90px 넘게 내리거나 빠르게 튕기면 닫힌다.
   · 모자라면 제자리로 돌아가고, 넓은 화면(768px 이상)은 가운데 카드로 뜨므로 늘리지 않고 아래로만 닫는다. */
function bindSheetGrip(sheetEl, gripEl, onClose) {
  if (!sheetEl || !gripEl || gripEl.dataset.walGrip === '1') return;
  gripEl.dataset.walGrip = '1';
  var TAP_PX = 6, CLOSE_PX = 90, FLICK = 0.55, UP_PX = 60, EXPAND = 0.92, WIDE_PX = 768, st = null, seq = 0;
  /* 닫힌 뒤 같은 자리에서 click이 발생해 뒤 화면 버튼이 눌리는 것을 막는다 */
  function swallowClick() {
    var kill = function (ev) { ev.stopPropagation(); ev.preventDefault(); };
    document.addEventListener('click', kill, true);
    setTimeout(function () { document.removeEventListener('click', kill, true); }, 400);
  }
  /* 우리가 건 인라인 값과 확장 클래스를 모두 지워 CSS 기본 상태로 되돌린다 */
  function reset() {
    sheetEl.classList.remove('wal-up');
    sheetEl.style.transition = ''; sheetEl.style.transform = ''; sheetEl.style.willChange = '';
    sheetEl.style.height = ''; sheetEl.style.maxHeight = '';
  }
  /* 확장 상태에서 '기본 크기'를 재려면 확장 클래스를 잠깐 뺐다가 다시 건다(그리는 사이가 없어 깜빡이지 않는다) */
  function baseHeight() {
    if (!sheetEl.classList.contains('wal-up')) return sheetEl.offsetHeight;
    sheetEl.classList.remove('wal-up'); sheetEl.style.height = '';
    var h = sheetEl.offsetHeight;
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
  /* px=0 이면 기본 크기로 */
  function settle(px, ms, after) {
    var my = seq;
    sheetEl.style.transition = 'height ' + ms + 'ms cubic-bezier(.22,.9,.3,1), transform ' + ms + 'ms cubic-bezier(.22,.9,.3,1)';
    if (px) { sheetEl.style.maxHeight = px + 'px'; sheetEl.style.height = px + 'px'; }
    else { sheetEl.style.maxHeight = ''; sheetEl.style.height = ''; }
    sheetEl.style.transform = 'translateY(0px)';
    setTimeout(function () { if (my === seq) after(); }, ms);
  }
  function closeUp(s) {
    var my = seq;
    sheetEl.style.transition = 'transform .2s cubic-bezier(.4,0,.55,1)';
    sheetEl.style.transform = 'translateY(' + (Math.max(sheetEl.offsetHeight, s.h || 0) + 24) + 'px)';
    setTimeout(function () { if (my !== seq) return; reset(); swallowClick(); onClose(); }, 185);
  }
  gripEl.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (sheetEl.scrollTop > 2) return;
    var canUp = window.innerWidth < WIDE_PX;
    var h0 = sheetEl.offsetHeight;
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
    var raw = e.clientY - st.y0;
    if (Math.abs(raw) > TAP_PX) st.moved = true;
    st.raw = raw;
    if (!st.up || st.max <= st.def + 24) {          /* 늘릴 여지가 없으면 아래로만 */
      var dy = raw < 0 ? 0 : raw;
      st.dy = dy; st.h = st.h0;
      sheetEl.style.transform = dy ? 'translateY(' + dy + 'px)' : '';
      return;
    }
    var h = Math.min(st.max, st.h0 - raw);          /* 위로 끌면 커진다 */
    sheetEl.style.maxHeight = st.max + 'px';
    if (h > st.def) {                               /* 커지는 중 · 줄어드는 중 */
      st.h = h; st.dy = 0;
      sheetEl.style.height = h + 'px';
      sheetEl.style.transform = '';
    } else {                                        /* 기본 크기 아래로는 시트째 내려간다 */
      st.h = st.def; st.dy = st.def - h;
      sheetEl.style.height = st.def + 'px';
      sheetEl.style.transform = 'translateY(' + st.dy + 'px)';
    }
  });
  function finish(e) {
    if (!st || (e && e.pointerId !== undefined && e.pointerId !== st.id)) return;
    var s = st; st = null;
    var dur = Math.max(1, performance.now() - s.t0);
    var vy = s.raw / dur;                           /* + 아래로 · − 위로 */
    sheetEl.style.willChange = '';
    if (!s.moved && dur < 600) { reset(); swallowClick(); onClose(); return; }
    var grew = s.up && s.h > s.def + 2;
    var shrank = s.up && s.exp && s.h0 - s.h > 24;
    /* 닫기 — 아래로 충분히 내렸거나 내리다 튕겼거나, 확장 상태에서 빠르게 내려 왔을 때 */
    if (s.dy > CLOSE_PX || (s.dy > 24 && vy > FLICK) || (shrank && vy > 1)) { closeUp(s); return; }
    /* 위로 충분히 올렸거나 위로 튕김 → 확장 크기로 고정 */
    if (grew && (s.h - s.def > UP_PX || vy < -FLICK)) { settle(s.max, 240, expandNow); return; }
    /* 아니면 제자리로 — 확장 상태였으면 확장 크기로, 처음이면 기본 크기로 */
    if (s.exp && !s.dy) { settle(s.max, 240, expandNow); return; }
    if (s.dy || grew || s.exp) settle(s.def || 0, 200, collapseNow);
  }
  gripEl.addEventListener('pointerup', finish);
  gripEl.addEventListener('pointercancel', function () { if (!st) return; st = null; seq++; reset(); });
  gripEl.addEventListener('lostpointercapture', finish);
}

function closeSheet() { $('#sheetHost').innerHTML = ''; if ($('#modal').hidden) $('#scrim').hidden = true; }
function closeTop() { if ($('#sheetHost').innerHTML) { closeSheet(); return; } if (!$('#modal').hidden) closeModal(); }

/* ── 커스텀 드롭다운 (안드로이드 기본 select 금지 · I-01) ── */
let cddOpen = null;
function cdd(id, value, opts, opt) {
  opt = opt || {};
  const cur = opts.find(o => String(o.v) === String(value));
  const ph = opt.ph || T('선택', 'Select');
  return '<div class="cdd" data-cdd="' + id + '">' +
    '<button class="cdd-btn" type="button" data-cdd-open="' + id + '" aria-haspopup="listbox" aria-expanded="false">' +
      '<span class="v' + (cur ? '' : ' ph') + '">' + esc(cur ? cur.l : ph) + '</span><span class="cv">›</span></button>' +
    '<div class="cdd-pop hide" role="listbox" aria-label="' + esc(opt.label || ph) + '"></div></div>';
}
function cddBind(root) {
  root.querySelectorAll('[data-cdd-open]').forEach(btn => {
    btn.addEventListener('click', ev => {
      ev.stopPropagation();
      const box = btn.closest('.cdd');
      const id = btn.dataset.cddOpen;
      const pop = box.querySelector('.cdd-pop');
      const opts = (window.__cddOpts || {})[id] || [];
      if (cddOpen && cddOpen !== pop) closeCdd();
      if (!pop.classList.contains('hide')) { closeCdd(); return; }
      pop.innerHTML = opts.map(o => '<button class="cdd-opt" type="button" role="option" data-v="' + esc(o.v) + '" aria-selected="' +
        (String(o.v) === btn.dataset.cur ? 'true' : 'false') + '">' +
        '<span class="grow">' + esc(o.l) + (o.s ? '<small>' + esc(o.s) + '</small>' : '') + '</span>' +
        (String(o.v) === btn.dataset.cur ? '<span class="tick">✓</span>' : '') + '</button>').join('');
      pop.classList.remove('hide');
      btn.setAttribute('aria-expanded', 'true');
      const r = btn.getBoundingClientRect();
      pop.style.minWidth = Math.min(Math.max(r.width, 180), window.innerWidth - 24) + 'px';
      pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - pop.offsetWidth - 12)) + 'px';
      /* 보이는 높이에 맞춰 위/아래를 고른다 — 긴 목록도 화면 밖으로 나가지 않게 */
      const vh = window.innerHeight;
      const spaceBelow = vh - r.bottom - 10;
      const spaceAbove = r.top - 10;
      pop.style.maxHeight = '70vh';
      const need = pop.offsetHeight;
      if (need <= spaceBelow) { pop.style.maxHeight = Math.min(need, vh * 0.7) + 'px'; pop.style.top = (r.bottom + 6) + 'px'; }
      else if (need <= spaceAbove) { pop.style.maxHeight = Math.min(need, vh * 0.7) + 'px'; pop.style.top = (r.top - need - 6) + 'px'; }
      else { pop.style.maxHeight = Math.max(160, Math.max(spaceBelow, spaceAbove)) + 'px'; pop.style.top = (spaceBelow >= spaceAbove ? r.bottom + 6 : 8) + 'px'; }
      cddOpen = pop;
      setTimeout(() => document.addEventListener('click', closeCddOnce, { once: true }), 0);
    });
  });
  root.querySelectorAll('.cdd-pop').forEach(pop => {
    pop.addEventListener('click', ev => {
      const o = ev.target.closest('.cdd-opt'); if (!o) return;
      const id = pop.closest('.cdd').dataset.cdd;
      if (window.__cddPick && window.__cddPick[id]) window.__cddPick[id](o.dataset.v);
      closeCdd();
    });
  });
}
function closeCdd() {
  if (!cddOpen) return;
  cddOpen.classList.add('hide'); cddOpen = null;
  $$('[data-cdd-open]').forEach(b => b.setAttribute('aria-expanded', 'false'));
}
function closeCddOnce(ev) { if (cddOpen && !cddOpen.contains(ev.target)) closeCdd(); }

/* ── 언어·테마 ────────────────────────────────────────── */
function setLang(l, keep) {
  document.documentElement.lang = l === 'en' ? 'en' : 'ko';
  try { localStorage.setItem(LS.lang, l); } catch (e) {}
  const b = $('#btnLang');
  if (b) {
    b.setAttribute('aria-checked', l === 'en' ? 'true' : 'false');
    b.children[0].classList.toggle('on', l !== 'en');
    b.children[2].classList.toggle('on', l === 'en');
  }
  if (!keep) { render(); }
}
function setTheme(t) {
  const dark = t !== 'light';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  try { localStorage.setItem(LS.theme, dark ? 'dark' : 'light'); } catch (e) {}
  const b = $('#btnTheme');
  if (b) {
    b.setAttribute('aria-checked', dark ? 'true' : 'false');
    b.children[0].classList.toggle('on', !dark);
    b.children[2].classList.toggle('on', dark);
  }
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.setAttribute('content', dark ? '#030C29' : '#F4F7FC');
  if (V.sel || location.hash.indexOf('#/s4') === 0) render();
}

/* ── 라우터 ───────────────────────────────────────────── */
function route() {
  const h = (location.hash || '#/home').replace(/^#\/?/, '');
  const [v, qs] = h.split('?');
  const q = {};
  (qs || '').split('&').forEach(kv => { if (!kv) return; const i = kv.indexOf('='); q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); });
  return { v: v || 'home', q };
}
const VIEWS = ['home', 'import', 'venue', 's1', 's2', 's3', 's4'];
function go(v) { location.hash = '#/' + v; }
function render() {
  const r = route();
  const view = VIEWS.indexOf(r.v) >= 0 ? r.v : 'home';
  if (VIEWS.indexOf(r.v) < 0) { go('home'); return; }
  /* 공연장 일정 가져오기는 공연이 없어도 열린다 */
  if (!P() && view !== 'home' && view !== 'import') { go('home'); return; }
  paintSteps(view);
  const app = $('#app');
  if (view === 'home') app.innerHTML = viewHome();
  else if (view === 'import') app.innerHTML = viewImport();
  else if (view === 'venue') app.innerHTML = viewVenue(r.q);
  else if (view === 's1') app.innerHTML = viewS1();
  else if (view === 's2') app.innerHTML = viewS2();
  else if (view === 's3') app.innerHTML = viewS3();
  else if (view === 's4') { app.innerHTML = viewS4(); mountCanvas(); }
  window.scrollTo(0, 0);
  cddBind(app);
}
function paintSteps(view) {
  const p = P();
  const steps = $('#steps');
  const warn = p ? countIssues().bad : 0;
  const items = [
    { v: 'venue', n: '◎', t: T('공연장 자료', 'Venue data') },
    { v: 's1', n: '1', t: T('보유 설비', 'Inventory') },
    { v: 's2', n: '2', t: T('도면·대조', 'Drawing') },
    { v: 's3', n: '3', t: T('시트·하중', 'Sheets') },
    { v: 's4', n: '4', t: T('배치도', 'Plot') }
  ];
  $('#steps').innerHTML = items.map(it =>
    '<a class="step-pill' + (view === it.v ? ' on' : '') + '" href="#/' + it.v + '">' +
      '<span class="n">' + it.n + '</span>' + esc(it.t) +
      (warn && (it.v === 's3') ? '<span class="warn-dot"></span>' : '') + '</a>').join('');
  /* 공연장 일정 가져오기는 공연이 정해지기 전 화면 — 단계 막대를 감춘다 */
  steps.style.display = view === 'import' ? 'none' : '';
}

/* ── 메뉴 · 이 앱에 대해서 ─────────────────────────────── */
function openMenu() {
  openSheet('<div class="grip"></div><h3>' + T('메뉴', 'Menu') + '</h3>' +
    '<div style="display:flex;flex-direction:column;gap:8px">' +
      '<button class="btn" data-act="new" style="justify-content:flex-start">' + T('새 공연', 'New show') + '</button>' +
      '<button class="btn" data-act="imp-venue" style="justify-content:flex-start">' + T('공연장 일정에서', 'From venue calendar') + '</button>' +
      '<button class="btn" data-act="imp-show" style="justify-content:flex-start">' + T('공연명으로', 'By show name') + '</button>' +
      '<button class="btn" data-act="go" data-v="venue" style="justify-content:flex-start">' + T('공연장 기술 자료', 'Venue data') + '</button>' +
      '<button class="btn" data-act="open-json" style="justify-content:flex-start">' + T('프로젝트 JSON 불러오기', 'Import project JSON') + '</button>' +
      '<button class="btn" data-act="export-json" style="justify-content:flex-start">' + T('프로젝트 JSON 내보내기', 'Export project JSON') + '</button>' +
      '<a class="btn" href="guide.html" style="justify-content:flex-start;text-decoration:none">' + T('사용 설명서 · 앱 소개', 'User guide · app intro') + '</a>' +
      '<button class="btn" data-act="about" style="justify-content:flex-start">' + T('이 앱에 대해서', 'About this app') + '</button>' +
      '<button class="btn" data-act="install" style="justify-content:flex-start">' + T('앱 설치', 'Install app') + '</button>' +
      '<a class="btn" href="https://w-artsound-lab.github.io/" target="_blank" rel="noopener" style="justify-content:flex-start;text-decoration:none">W ArtSound Lab</a>' +
    '</div>' +
    '<button class="close" data-act="close-sheet">' + T('닫기', 'Close') + '</button>');
}
function openAbout() {
  const ko = document.documentElement.lang !== 'en';
  const upd = ko ? [
    '공연장 일정에서 — 공연장 이름만 넣으면 그 공연장 홈페이지의 공연 일정을 긁어와 날짜·공연명·공연장 카드로 보여 줍니다. KOPIS에 등록되지 않은 대관·기획 공연도 여기서 들어오고, 한 건을 고르면 새 공연이 만들어지며 [공연장 자료]의 무대 제원 조회로 이어집니다.',
    '공연명으로 — KOPIS 공연 DB에서 찾은 공연 중 한 건을 고르면 제목·날짜·공연장이 채워진 새 공연이 만들어집니다.',
    '공연명·공연장 자동 추천 — 공연명을 넣으면 KOPIS 공연 DB에서 후보가 떠 날짜와 공연장을 함께 채우고, 공연장 이름을 넣으면 전국 목록에서 후보가 떠 고른 공연장의 무대 제원 조회로 이어집니다.',
    '무대 비품 가져오기 — 공연장 페이지·무대비품내역 문서(엑셀·CSV·HTML·PDF)에서 덧마루·보면대·의자 목록을 읽어 보유 설비로 등록하고, 공연장별로 저장합니다.',
    '공연장 제원 자동 조회 — 공연장을 고르면 공개 자료에서 프로시니엄·무대·피트·반입구·바튼 값을 찾아 입력칸을 채우고, 조회한 값은 기기에 저장합니다.',
    '4단계 무대 비품 도구 — 실제 규격 그대로 배치하고, 배치할 때마다 잔여 수량을 다시 계산해 보유 수량을 넘으면 경고합니다.',
    '공연장 기술 자료 — 이름으로 공연장을 찾고, 규격·바튼·도면 출처를 확인해 1단계로 세팅합니다.',
    '1단계 — 공연장 규격 프리셋과 바튼(번호·중심위치·길이·S.W.L.·구동), 보유 막·라이저·비품·대도구 등록.',
    '2단계 — 도면(PDF·이미지·DXF·DWG)을 얹고 두 점으로 축척을 맞춘 뒤, 라이더 요구와 보유 설비를 자동 대조합니다.',
    '3단계 — 바튼 행잉 스케줄과 하중 사용률(80% 주의·100% 초과), 장면별 트림 표를 만들고 CSV로 내보냅니다.',
    '4단계 — 평면도와 단면도를 오가며 막·라이저·비품·대도구·치수선·동선을 배치하고 밑도면 JSON을 발행합니다.'
  ] : [
    'From venue calendar — the venue name alone pulls that venue’s own performance calendar into date, title and venue cards. Rentals and in-house shows that KOPIS never lists come in here too, and picking one creates the show and leads into the stage spec lookup in [Venue data].',
    'By show name — pick a show found in the KOPIS show DB and its title, date and venue become a new show.',
    'Show and venue suggestions — typing a show title lists candidates from the KOPIS show DB and fills the date and venue with it; typing a venue lists the national venue index and leads into the stage spec lookup.',
    'Fixture import — read decks, music stands and chairs from a venue page or fixture document (Excel, CSV, HTML, PDF), register them as stock and keep them per venue.',
    'Venue spec lookup — picking a venue fills proscenium, stage, pit, load-in and batten values from published data and stores the result on the device.',
    'Fixture tool in step 4 — place at real size, recount remaining stock on every placement, and warn when the held quantity is passed.',
    'Venue data — find a theatre by name, check its spec, batten list and drawing sources, then set it into step 1.',
    'Step 1 — venue spec preset and battens (no., centre line, length, S.W.L., drive), plus masks, risers, fixtures and props.',
    'Step 2 — lay a drawing (PDF, image, DXF or DWG) under the stage, calibrate with two points, and compare rider requests with your stock.',
    'Step 3 — batten hanging schedule with load usage (80% caution, over 100% blocked), scene trim table, CSV export.',
    'Step 4 — switch between plan and side elevation, place masks, risers, fixtures, props, dimensions and paths, publish the base drawing JSON.'
  ];
  openModal('<h3>' + T('이 앱에 대해서', 'About this app') + '</h3>' +
    '<div class="row" style="gap:11px;margin-bottom:12px"><img src="icon-192.png" width="54" height="54" alt="" style="border-radius:14px" />' +
      '<div><div style="font-size:15px;font-weight:900">W Stage Plot</div>' +
      '<div style="font-size:11px;font-weight:700;color:var(--muted);margin-top:2px">' + T('무대 기계·장치 · 도면 · 하중 · 전환', 'Stage mechanics · drawings · loads · changes') + '</div></div></div>' +
    '<div class="row wrap-r" style="gap:6px;margin-bottom:12px">' +
      '<span class="chip"><b>v' + VER.ver + '</b></span><span class="chip">' + VER.date + '</span><span class="chip"><b>' + VER.build + '</b></span></div>' +
    '<div style="font-size:10.5px;font-weight:800;letter-spacing:.06em;color:var(--dim);margin-bottom:6px">' + T('마지막 업데이트', 'What changed') + '</div>' +
    upd.map(x => '<div class="row" style="align-items:flex-start;gap:8px;margin-bottom:6px"><span class="pdot" style="margin-top:5px"></span>' +
      '<span style="font-size:11.5px;font-weight:600;line-height:1.6;color:var(--muted)">' + esc(x) + '</span></div>').join('') +
    '<div style="border-top:1px solid var(--line2);margin:12px 0 10px"></div>' +
    '<div style="font-size:10.5px;font-weight:800;letter-spacing:.06em;color:var(--dim)">' + T('제작사', 'Made by') + '</div>' +
    '<div style="font-size:13px;font-weight:900;margin-top:4px">W ArtSound Lab</div>' +
    '<div style="font-size:10.5px;font-weight:700;color:var(--dim)">You &amp; You = W</div>' +
    '<div style="font-size:11px;font-weight:600;color:var(--muted);margin-top:6px">' + T('공연을 만드는 사람들을 위한 도구를 만듭니다.', 'Tools for the people who make live shows happen.') + '</div>' +
    '<a href="https://w-artsound-lab.github.io/" target="_blank" rel="noopener" style="display:flex;align-items:center;gap:8px;margin-top:10px;padding:10px 11px;border-radius:11px;background:var(--panel2);border:1px solid var(--line);text-decoration:none;font-size:11.5px;font-weight:800">' +
      '<span class="grow">' + T('공식 허브', 'Official hub') + ' · w-artsound-lab.github.io</span><span>→</span></a>' +
    '<div style="text-align:center;font-size:10.5px;font-weight:700;color:var(--dim);margin-top:12px">© <a class="wal-link" href="https://w-artsound-lab.github.io/" title="W ArtSound Lab">W ArtSound Lab</a></div>' +
    '<button class="btn primary wide" data-act="close-modal" style="margin-top:12px">' + T('확인', 'Got it') + '</button>');
}

/* ── 프로젝트 ─────────────────────────────────────────── */
function newProject() {
  V.npPick = null; V.npMeet = null;
  /* 메뉴 시트에서 열었을 때 시트가 입력 창을 가리지 않게 */
  if ($('#sheetHost').innerHTML) closeSheet();
  openModal('<h3>' + T('새 공연', 'New show') + '</h3>' +
    '<p class="sub">' + T('공연명을 넣으면 KOPIS 공연 DB에서 찾아 날짜·공연장까지 채웁니다. 나중에 고칠 수 있습니다.', 'Type a show title to fill the date and venue from the KOPIS show DB. All of it can be changed later.') + '</p>' +
    (wsmMeetings().length ? '<div class="sec-t" style="margin-top:2px"><h2>W Stage Meet ' + T('최근 회의', 'RECENT MEETINGS') + '</h2><span class="line"></span></div>' +
      '<div class="card" style="margin-bottom:10px;padding:8px 10px">' + wsmMeetings().map((m, i) => meetRowHTML(m, i, true)).join('') + '</div>' : '') +
    '<label class="lbl">' + T('공연명', 'Show title') + '</label>' +
    '<input class="field" id="npTitle" placeholder="' + T('KOPIS에서 공연명 찾기', 'Search a show title') + '" autocomplete="off" data-wac="show" data-wac-use="show-new" />' +
    '<label class="lbl" style="margin-top:10px">' + T('공연일', 'Show date') + '</label>' +
    '<input class="field" id="npDate" type="date" />' +
    '<label class="lbl" style="margin-top:10px">' + T('공연장', 'Venue') + '</label>' +
    '<input class="field" id="npVenue" placeholder="' + T('전국 공연장 목록에서 찾기', 'Search the venue list') + '" autocomplete="off" data-wac="venue" data-wac-use="venue-new" />' +
    '<div class="row" style="margin-top:14px"><button class="btn ghost sm" data-act="close-modal">' + T('취소', 'Cancel') + '</button><span class="grow"></span>' +
    '<button class="btn primary sm" data-act="np-create">' + T('만들기', 'Create') + '</button></div>');
  setTimeout(() => { const t = $('#npTitle'); if (t) t.focus(); }, 60);
}
function createProject() {
  const t = $('#npTitle').value.trim();
  const p = blankProject(t);
  p.date = $('#npDate').value || '';
  p.venue.name = $('#npVenue').value.trim();
  p.stage.venuePreset.name = p.venue.name;
  /* 자동 추천에서 고른 값 — KOPIS 공연 ID와 공연장 주소를 함께 남긴다 */
  const pick = V.npPick; V.npPick = null;
  if (pick) {
    if (pick.kopisId) p.kopis = { id: pick.kopisId, detail: pick.kopisDetail || '', hall: pick.hall || '' };
    if (p.venue.name && pick.name && normName(pick.name) === normName(p.venue.name)) {
      p.venue.region = pick.city || '';
      V.venuePick = { name: pick.name, city: pick.city || '', url: pick.url || '', source: pick.source || 'search' };
    }
  }
  const mtg = V.npMeet; V.npMeet = null;
  const mtN = mtg ? wsmImportInto(p, mtg) : 0;
  DB.projects[p.id] = p; DB.order.unshift(p.id); DB.cur = p.id;
  save(true); closeModal(); go('s1');
  toast(T('공연을 만들었습니다. 공연장 규격은 [공연장 자료]에서 확인하세요.', 'Show created — check the venue spec under [Venue data].') +
    (mtN ? ' · ' + T('무대 비품 ' + mtN + '종', mtN + ' fixtures') : ''));
}
function openProject() {
  const id = $('#openProjectSel').value;
  if (!id) return;
  if (DB.projects[id]) { DB.cur = id; save(true); closeModal(); go('s1'); }
}
function deleteProject(id) {
  const p = DB.projects[id]; if (!p) return;
  openModal('<h3>' + T('공연 삭제', 'Delete show') + '</h3>' +
    '<p class="sub">' + esc(p.title || T('이름 없는 공연', 'Untitled show')) + ' — ' + esc(p.date || '') + '</p>' +
    '<p class="sub">' + T('이 기기에서만 지웁니다. 내보낸 JSON 파일은 그대로 남습니다.', 'Removes it from this device only. Exported JSON files stay.') + '</p>' +
    '<div class="row"><button class="btn ghost sm" data-act="close-modal">' + T('취소', 'Cancel') + '</button><span class="grow"></span>' +
    '<button class="btn danger sm" data-act="del-do" data-id="' + id + '">' + T('삭제', 'Delete') + '</button></div>');
}

/* ── 홈 ───────────────────────────────────────────────── */
function viewHome() {
  const list = DB.order.map(id => DB.projects[id]).filter(Boolean);
  return '<div class="page">' +
    '<div class="hero"><div class="eyebrow">W ART SOUND LAB · ' + T('무대 파트', 'STAGE PART') + '</div>' +
      '<h1>' + T('도면 위에 무대를 세웁니다', 'Build the stage on the drawing') + '</h1>' +
      '<p>' + T('공연장 규격과 바튼에서 시작해, 막·라이저·대도구를 배치하고, 바튼에 걸린 무게와 장면 전환을 한 장으로 확인합니다.',
                 'Start from the venue spec and battens, place masks, risers and props, and keep every hanging load and scene change on one sheet.') + '</p></div>' +

    '<div class="home-grid">' +
      '<div class="card gold"><h3>' + T('이번 공연 준비', 'Prepare this show') + '</h3>' +
        '<p class="hint">' + T('공연장 이름만 넣으면 그 공연장 홈페이지의 공연 일정을 긁어와 KOPIS에 없는 대관·기획 공연까지 보여 줍니다. 공연명으로는 KOPIS 공연 DB에서 찾습니다.', 'The venue name brings that venue’s own calendar, including rentals and in-house shows KOPIS never lists; the show name searches the KOPIS show DB.') + '</p>' +
        '<div class="acts" style="margin-top:12px">' +
          '<button class="btn primary" data-act="imp-venue" style="min-height:64px"><span class="wrap2"><span>' + T('공연장 일정에서', 'From venue calendar') + '</span><span class="sub">' + T('공연장 이름만 넣으면', 'Just the venue name') + '</span></span></button>' +
          '<button class="btn primary" data-act="imp-show" style="min-height:64px"><span class="wrap2"><span>' + T('공연명으로', 'By show name') + '</span><span class="sub">' + T('KOPIS 제목으로 찾기', 'Search KOPIS titles') + '</span></span></button>' +
          '<button class="btn" data-act="new">' + T('새 공연', 'New show') + '</button>' +
          '<button class="btn" data-act="go" data-v="venue">' + T('공연장 기술 자료', 'Venue data') + '</button>' +
        '</div>' +
        '<p class="note-line" style="margin-top:9px">' + T('공연을 고르면 제목·날짜·공연장이 채워진 새 공연이 만들어지고, [공연장 자료]의 무대 제원 조회로 이어집니다.', 'Picking a show creates it with the title, date and venue, then goes on to the stage spec lookup in [Venue data].') + '</p></div>' +
      '<div class="card"><h3>' + T('최근 공연', 'Recent shows') + '</h3>' +
        (list.length ? list.map(p => '<div class="li"><span class="pdot" style="--c:var(--stage)"></span>' +
            '<span class="nm" data-act="open" data-id="' + p.id + '" style="cursor:pointer"><b>' + esc(p.title || T('이름 없는 공연', 'Untitled')) + '</b>' +
            '<span>' + esc([p.date, p.venue.name].filter(Boolean).join(' · ') || T('아직 비어 있음', 'Still empty')) + '</span></span>' +
            '<button class="btn xs" data-act="open" data-id="' + p.id + '">' + T('열기', 'Open') + '</button>' +
            '<button class="del" data-act="del" data-id="' + p.id + '" aria-label="' + T('삭제', 'Delete') + '" title="' + T('삭제', 'Delete') + '">✕</button></div>').join('')
          : '<p class="hint">' + T('아직 공연이 없습니다. [새 공연]으로 시작하세요.', 'No shows yet — start with [New show].') + '</p>') +
      '</div>' + meetCardHTML() + '</div>' +

    '<div class="sec-t"><h2>' + T('이 앱이 하는 일', 'WHAT IT DOES') + '</h2><span class="line"></span></div>' +
    '<div class="home-grid">' +
      '<div class="card"><div class="row" style="gap:8px"><span class="pdot" style="--c:var(--stage)"></span><h3>' + T('하중은 숫자로', 'Loads in numbers') + '</h3></div>' +
        '<p class="hint">' + T('바튼마다 매단 막·세트의 합계를 허용하중(S.W.L.)과 비교합니다. 80%에서 주의, 100%를 넘으면 빨간 배너로 고정됩니다.', 'Every batten totals what hangs on it against its S.W.L. — caution at 80%, a fixed red banner above 100%.') + '</p></div>' +
      '<div class="card"><div class="row" style="gap:8px"><span class="pdot" style="--c:var(--cyan)"></span><h3>' + T('평면과 단면, 같은 데이터', 'Plan and section, one dataset') + '</h3></div>' +
        '<p class="hint">' + T('평면에서 옮긴 세트가 단면의 깊이로 따라옵니다. 매단 것과 서 있는 것의 높이를 한 화면에서 비교합니다.', 'Move a set in plan and its depth follows in section, so hanging and standing heights compare in one view.') + '</p></div>' +
      '<div class="card"><div class="row" style="gap:8px"><span class="pdot" style="--c:var(--light)"></span><h3>' + T('도면은 불러와서 맞춘다', 'Bring the drawing, then calibrate') + '</h3></div>' +
        '<p class="hint">' + T('PDF·이미지·DXF·DWG를 깔고 아는 두 점으로 축척을 맞추면, 그 뒤 모든 치수·하중·반입 판정이 미터로 동작합니다.', 'Lay a PDF, image, DXF or DWG, calibrate on two known points, and every dimension, load and load-in check works in metres.') + '</p></div>' +
      '<div class="card"><div class="row" style="gap:8px"><span class="pdot" style="--c:var(--ok)"></span><h3>' + T('현장은 종이 한 장', 'The floor gets one sheet') + '</h3></div>' +
        '<p class="hint">' + T('바튼 스케줄·전환 시트를 CSV로, 배치도를 PNG로. 밑도면은 JSON으로 발행해 다른 파트 앱이 같은 좌표를 씁니다.', 'Batten schedule and change sheet as CSV, the plot as PNG, and the base drawing as JSON so other part apps share the same coordinates.') + '</p></div>' +
    '</div>' +
    '<p class="note-line" style="padding:6px 4px 0">' + T('이 앱은 무대기계의 제어반이 아닙니다. 승강·피트·호이스트를 움직이지 않고, 범위·잠금·허용하중을 기록하고 검증합니다.', 'This app is not a stage-machinery control desk: it records and checks ranges, locks and limits, it does not move lifts, pits or hoists.') + '</p>' +
    '</div>';
}

/* ═══════════════════════════════════════════════════════
   공연장 기술 자료 — 이름으로 찾고, 규격을 확인해 1단계로
   ═══════════════════════════════════════════════════════ */
const VENUE_REF = [
  { v: 'small', ko: '소극장 참고값', en: 'Small house (reference)', s: '프로시니엄 띠 · 바튼 10본',
    d: { pw: 9, ph: 5.4, stageW: 10, stageD: 7, grid: 8, floor: 0.6, wing: 2, pit: 0, doorW: 1.6, doorH: 2.2, bl: 9.6, bswl: 200 } },
  { v: 'mid', ko: '중극장 참고값', en: 'Mid house (reference)', s: '바튼 20본 · 피트 없음',
    d: { pw: 12, ph: 7, stageW: 14, stageD: 10, grid: 10.5, floor: 0.9, wing: 2.5, pit: 0, doorW: 2, doorH: 2.4, bl: 14, bswl: 300 } },
  { v: 'large', ko: '대극장 참고값', en: 'Large house (reference)', s: '바튼 28본 · 피트 있음',
    d: { pw: 16, ph: 9, stageW: 20, stageD: 14, grid: 13, floor: 1.1, wing: 3, pit: 3, doorW: 2.4, doorH: 2.6, bl: 18, bswl: 500 } }
];

function viewVenue(q) {
  const p = P();
  const sp = V.venueSpec || (V.venueSpec = {});
  const qq = (q && q.q) || '';
  const cur = (p && p.venue.name) || '';
  let picked = V.venuePick;
  if (!picked && qq) picked = { name: qq, city: '', url: '', source: 'search' };
  V.venuePick = picked;
  return '<div class="page">' +
    '<div class="hero" style="padding-top:2px"><div class="eyebrow">' + T('4단계 앞의 입구', 'BEFORE THE FOUR STEPS') + '</div>' +
      '<h1>' + T('공연장 이름으로 시작합니다', 'Start with the venue name') + '</h1>' +
      '<p>' + T('이름 일부를 넣으면 후보가 뜹니다. 규격·바튼·도면 출처를 확인해 내 공연에 세팅하세요. 값은 반드시 대관 안내서와 대조해 확정합니다.',
                 'Type part of a name to see candidates. Check the spec, battens and drawing sources, then set them into your show. Always confirm values against the rental guide.') + '</p></div>' +

    '<div class="card"><label class="lbl">' + T('공연장 이름', 'Venue name') + '</label>' +
      '<div class="search-box"><input class="field grow" id="vsQ" data-wac="venue" data-wac-use="venue-zero" autocomplete="off" autocapitalize="off" placeholder="' + T('공연장 이름 일부', 'Part of the venue name') + '" value="' + esc(qq || (picked ? picked.name : cur)) + '" />' +
        '<button class="btn sm" id="vsGo">' + T('찾기', 'Find') + '</button></div>' +
      '<p class="note-line" style="margin-top:7px">' + T('이름 일부를 넣으면 후보가 뜨고, 고르면 공개 자료에서 무대 제원을 바로 찾습니다.', 'Type part of a name for candidates — picking one looks up the stage spec right away.') + '</p>' +
      '<div id="vsRes" style="margin-top:8px"></div></div>' +

    '<div id="vsDetail">' + (picked ? venueDetailHTML(picked) : '') + '</div>' +

    '<div class="sec-t"><h2>' + T('자료가 있는 곳', 'WHERE THE DATA IS') + '</h2><span class="line"></span></div>' +
    '<div class="card"><div class="quick" style="gap:8px">' +
      '<a href="https://www.kocacadb.or.kr/" target="_blank" rel="noopener"><span class="pdot"></span>' + T('극장기술정보DB — 규격·상부설비·보유막·도면', 'Theatre tech DB — spec, fly system, masks, drawings') + '<span class="ar">→</span></a>' +
      '<a href="https://staffseoul.com/archive/theater-techinfo" target="_blank" rel="noopener"><span class="pdot" style="--c:var(--cyan)"></span>' + T('스탭서울 극장기술정보 아카이브 — 실측 CAD·PDF', 'Staff Seoul tech archive — measured CAD and PDF') + '<span class="ar">→</span></a>' +
      '<a href="https://www.kopis.or.kr/" target="_blank" rel="noopener"><span class="pdot" style="--c:var(--light)"></span>' + T('KOPIS 공연시설 — 주소·객석·무대 넓이', 'KOPIS venues — address, seats, stage area') + '<span class="ar">→</span></a>' +
    '</div>' +
    '<p class="note-line" style="margin-top:10px">' + T('자동 조회는 공개 자료에서 읽은 값입니다. 대관 안내서와 다르다면 안내서가 이깁니다. 도면(DWG)은 앱이 열지 않습니다 — PDF로 받아 4단계에서 깔아 씁니다.',
      'A lookup reads published data. Where the rental guide differs, the guide wins. DWG files are not opened — get a PDF and lay it in step 4.') + '</p></div>' +
    (p ? '<div class="row" style="margin-top:10px"><span class="grow"></span><button class="btn sm" data-act="go" data-v="s1">' + T('1단계로 →', 'To step 1 →') + '</button></div>' : '') +
    '</div>';
}

function venueDetailHTML(v) {
  const sp = V.venueSpec || {};
  const f = (k, lbl, unit, ph) => '<div><label class="lbl">' + lbl + (unit ? '<span class="unit">' + unit + '</span>' : '') + '</label>' +
    '<input class="field mono" id="vx_' + k + '" type="number" step="0.1" inputmode="decimal" value="' + (sp[k] == null ? '' : sp[k]) + '" placeholder="' + (ph || '') + '" onchange="vset(\'' + k + '\',this.value)" /></div>';
  return '<div class="card gold"><div class="row" style="align-items:flex-start;gap:10px">' +
      '<span class="pdot" style="--c:var(--stage);margin-top:6px"></span>' +
      '<div class="grow"><h3>' + esc(v.name) + '</h3>' +
        '<p class="hint" style="margin-top:3px">' + esc([v.city, v.hall, v.source === 'preset' ? T('확인된 목록', 'known list') : v.source === 'kopis' ? 'KOPIS' : T('검색 결과', 'search result')].filter(Boolean).join(' · ')) + '</p></div>' +
      (v.url ? '<a class="btn xs" href="' + esc(v.url) + '" target="_blank" rel="noopener">' + T('홈페이지', 'Site') + '</a>' : '') + '</div>' +

    '<div style="border-top:1px solid var(--line2);margin:11px 0"></div>' +
    '<div class="row wrap-r" style="gap:8px;margin-bottom:8px">' +
      '<button class="btn sm" data-act="vspec"' + (V.vspecBusy ? ' disabled' : '') + '>' + (V.vspecBusy ? T('찾는 중…', 'Looking up…') : T('무대 제원 찾기', 'Find stage spec')) + '</button>' +
      '<span class="note-line grow" id="vspecMsg">' + (V.vspecMsg ? esc(V.vspecMsg) : T('공연장을 고르면 공개 자료에서 제원을 찾아 채웁니다.', 'Picking a venue fills the spec from published data.')) +
        (V.vspecSrc ? ' · <a href="' + esc(V.vspecSrc) + '" target="_blank" rel="noopener" style="color:var(--cyan2)">' + T('출처', 'source') + '</a>' : '') + '</span></div>' +
    (V.vspecFix ? '<button class="btn sm wide" data-act="vspec-fixtures" style="justify-content:flex-start;margin-bottom:8px">' + T('이 자료의 무대 비품 ', 'Fixtures in this source ') + V.vspecFix.items.length + T('종 가져오기', ' — import') + '</button>' : '') +
    '<div class="row" style="justify-content:space-between"><div style="font-size:11px;font-weight:800;color:var(--dim)">' + T('규격 — 원본을 보고 확인합니다', 'SPEC — CONFIRM AGAINST THE SOURCE') + '</div>' +
      '<span class="badge ' + (V.vspecSrc ? 'gold' : '') + '">' + (V.vspecSrc ? T('자료에서 채움', 'from data') : T('직접입력', 'manual')) + '</span></div>' +
    '<div class="fgrid g3" style="margin-top:9px">' +
      f('pw', T('프로시니엄 폭', 'Proscenium W'), 'm') + f('ph', T('개구 높이', 'Opening H'), 'm') +
      f('stageW', T('무대 폭', 'Stage W'), 'm') + f('stageD', T('무대 깊이', 'Stage D'), 'm') +
      f('grid', T('그리드 높이', 'Grid H'), 'm') + f('floor', T('무대 바닥', 'Stage floor'), 'm') +
      f('wing', T('날개 폭', 'Wing W'), 'm') + f('pit', T('피트 깊이', 'Pit D'), 'm', '0') +
      f('doorW', T('반입구 폭', 'Load-in W'), 'm') + f('doorH', T('반입구 높이', 'Load-in H'), 'm') +
      f('bNo', T('바튼 수', 'Battens'), T('본', 'pcs'), '') + f('bLen', T('바튼 길이', 'Batten len'), 'm') +
      f('bSwl', T('1본당 S.W.L.', 'S.W.L. / batten'), 'kg') + f('bGap', T('바튼 간격', 'Spacing'), 'm') +
    '</div>' +
    '<label class="lbl" style="margin-top:10px">' + T('자료 기준일', 'Source date') + '</label>' +
    '<input class="field" id="vx_date" type="date" value="' + esc(sp.date || '') + '" onchange="vset(\'date\',this.value)" />' +
    '<p class="note-line" style="margin-top:8px">' + T('허용하중·방염 규정처럼 안전에 직결되는 값은 확인 없이 채우지 않습니다. 기준일이 없으면 세팅 버튼이 잠깁니다.',
      'Safety-critical values such as S.W.L. and flame rules are not filled without your check. With no source date the set button stays locked.') + '</p>' +
    '<div class="row wrap-r" style="margin-top:10px;gap:8px">' +
      '<button class="btn primary sm" data-act="vset-apply"' + ((sp.date) ? '' : ' disabled') + '>' + T('내 공연에 세팅', 'Set into my show') + '</button>' +
      '<button class="btn sm" data-act="vset-ref">' + T('참고값 보기', 'Reference values') + '</button></div></div>' +
    '<div class="card"><h3>' + T('규격을 옮겨 적을 때', 'When copying the spec') + '</h3>' +
      '<p class="hint">' + T('중심선 기준 거리로 적힌 자료는 ×2 해서 폭으로 넣습니다. 단위는 m, 영점선은 프로시니엄. 값이 대관 안내서와 다르면 안내서가 이깁니다.',
        'Some records give distances from the centre line — double them for a width. Units are metres, zero on the proscenium line. If a value differs from the rental guide, the guide wins.') + '</p></div>';
}

function vset(k, val) {
  V.venueSpec = V.venueSpec || {};
  V.venueSpec[k] = (k === 'date') ? val : (val === '' ? null : num(val));
  if (k === 'date') { const b = document.querySelector('[data-act="vset-apply"]'); if (b) b.disabled = !val; }
}
function venueSearch(q) {
  const box = $('#vsRes'); if (!box) return;
  const query = String(q || '').trim();
  if (query.length < 1) { box.innerHTML = '<p class="note-line">' + T('2자 이상 넣으면 전국 목록에서 찾습니다.', 'Type two letters to search the national list.') + '</p>'; return; }
  box.innerHTML = '<p class="note-line">' + T('찾는 중…', 'Looking…') + '</p>';
  const my = (V.vseq = (V.vseq || 0) + 1);
  fetch(API + '/api/venue-suggest?q=' + encodeURIComponent(query) + '&limit=8', { cache: 'no-store' })
    .then(r => r.json()).then(j => {
      if (my !== V.vseq) return;
      const items = (j && j.ok && j.items) || [];
      if (!items.length) { box.innerHTML = '<p class="note-line">' + T('맞는 공연장이 없습니다. 이름을 줄여 보세요.', 'No match — try a shorter name.') + '</p>'; return; }
      V.vres = items;
      box.innerHTML = items.map((it, i) => '<button class="li" style="width:100%;text-align:left" data-act="vpick" data-i="' + i + '">' +
        '<span class="pdot"></span><span class="nm"><b>' + esc(it.name) + '</b><span>' + esc(it.city || '') + '</span></span>' +
        '<span class="ar" style="color:var(--dim)">›</span></button>').join('');
    }).catch(() => { box.innerHTML = '<p class="note-line">' + T('지금은 목록을 불러올 수 없습니다. 이름은 그대로 입력해 두세요.', 'The list is unavailable now — you can still type the name.') + '</p>'; });
}

/* ═══════════════════════════════════════════════════════════
   공연장 · 공연명 자동 추천 (2026-12-10)
   -------------------------------------------------------------
   W Sound Plot · W Stage Meet과 같은 카드(.wac-pop)를 쓴다.
     · 공연장 — 최근·이 기기에 저장된 공연장은 바로, 나머지는 /api/venue-suggest
     · 공연명 — 2자 이상이면 /api/show-suggest (KOPIS 공연 DB)
   입력칸: data-wac="venue|show" · 다 고른 뒤 할 일: data-wac-use
   ═══════════════════════════════════════════════════════ */
const WAC = { pop: null, inp: null, kind: '', items: [], local: [], seq: 0, timer: 0, hov: -1, mute: 0 };

function wacRecent() {
  try {
    const a = JSON.parse(localStorage.getItem(LS.recentVenue) || '[]');
    return Array.isArray(a) ? a.filter(x => typeof x === 'string' && x).slice(0, 6) : [];
  } catch (e) { return []; }
}
function wacPushRecent(name) {
  const n = String(name || '').trim();
  if (!n) return;
  try {
    const a = wacRecent().filter(x => normName(x) !== normName(n));
    a.unshift(n);
    localStorage.setItem(LS.recentVenue, JSON.stringify(a.slice(0, 6)));
  } catch (e) {}
}
/* 이 기기에 이미 있는 공연장 — 최근, 이어 온 공연, 비품을 저장해 둔 공연장 */
function wacSavedVenues() {
  const out = [], seen = {};
  const add = n => { const k = normName(n); if (!k || seen[k]) return; seen[k] = 1; out.push(String(n).trim()); };
  (DB.order || []).forEach(id => { const p = DB.projects[id]; if (p && p.venue) add(p.venue.name); });
  const stock = venStockAll();
  Object.keys(stock).forEach(k => add((stock[k] && stock[k].name) || k));
  return out;
}
function wacLocalVenues(q) {
  const out = [], seen = {};
  const add = (name, source) => {
    const n = String(name || '').trim(), k = normName(n);
    if (!k || seen[k]) return;
    seen[k] = 1;
    out.push({ name: n, city: '', url: '', source: source });
  };
  const nq = normName(q);
  const hit = n => !nq || normName(n).indexOf(nq) >= 0;
  wacRecent().forEach(n => { if (hit(n)) add(n, 'recent'); });
  wacSavedVenues().forEach(n => { if (hit(n)) add(n, 'saved'); });
  return out.slice(0, 6);
}
function wacIsOpen() { return !!(WAC.pop && WAC.pop.classList.contains('open')); }
function wacClose() {
  clearTimeout(WAC.timer);
  WAC.seq++;
  WAC.hov = -1;
  if (WAC.pop) { WAC.pop.classList.remove('open'); WAC.pop.style.display = 'none'; }
}
function wacEnsure() {
  if (WAC.pop) return WAC.pop;
  const pop = document.createElement('div');
  pop.className = 'wac-pop';
  pop.setAttribute('role', 'listbox');
  pop.style.display = 'none';
  document.body.appendChild(pop);
  pop.addEventListener('pointerdown', ev => {
    const b = ev.target && ev.target.closest ? ev.target.closest('.wac-opt') : null;
    if (!b) return;
    ev.preventDefault();
    wacTake(b.dataset.i);
  });
  WAC.pop = pop;
  return pop;
}
/* 입력칸 바로 아래(또는 위)에 띄운다 — 좌우로 화면을 넘지 않게 폭을 맞춘다 */
function wacPlace() {
  const pop = WAC.pop, inp = WAC.inp;
  if (!pop || !inp) return;
  const r = inp.getBoundingClientRect();
  const vw = window.innerWidth || document.documentElement.clientWidth;
  const vh = window.innerHeight || document.documentElement.clientHeight;
  const host = inp.parentElement;
  const rowW = host ? host.getBoundingClientRect().width : r.width;
  const w = Math.max(280, Math.min(Math.max(r.width, rowW), vw - 16));
  pop.style.width = Math.round(w) + 'px';
  pop.style.visibility = 'hidden';
  pop.style.display = 'block';
  pop.classList.add('open');
  const ph = pop.offsetHeight;
  const below = vh - r.bottom - 10;
  const above = r.top - 10;
  const down = (ph <= below) || (below >= above);
  const maxH = Math.max(132, Math.min(320, down ? below : above));
  pop.style.maxHeight = Math.round(maxH) + 'px';
  const h = Math.min(ph, maxH);
  let top = down ? (r.bottom + 6) : (r.top - 6 - h);
  top = Math.max(8, Math.min(top, vh - h - 8));
  pop.style.top = Math.round(top) + 'px';
  pop.style.left = Math.round(Math.max(8, Math.min(r.left, vw - w - 8))) + 'px';
  pop.style.visibility = '';
}
function wacSourceText(it) {
  if (it.source === 'recent') return T('최근 찾은 공연장', 'recent venue');
  if (it.source === 'saved') return T('이 기기에 저장된 공연장', 'saved on this device');
  if (it.source === 'preset') return (it.city ? it.city + ' · ' : '') + T('확인된 공연장', 'known venue');
  if (it.source === 'kopis') return T('KOPIS 공연장', 'KOPIS venue');
  return (it.city ? it.city + ' · ' : '') + T('전국 공연장', 'venue');
}
function wacBadge(it) {
  if (it.source === 'recent') return T('최근', 'recent');
  if (it.source === 'saved') return T('저장', 'saved');
  if (it.source === 'preset') return T('확인', 'known');
  return T('전국', 'all');
}
function wacPaint(note) {
  const pop = wacEnsure();
  if (!WAC.items.length) {
    const msg = (note === undefined || note === null)
      ? (WAC.kind === 'venue' ? T('공연장 이름을 넣어 보세요', 'Start typing a venue name')
        : T('공연명을 2자 이상 넣어 보세요', 'Type at least 2 characters'))
      : note;
    pop.innerHTML = '<div class="wac-note">' + esc(msg) + '</div>';
    wacPlace();
    return;
  }
  pop.innerHTML = WAC.items.map((it, i) => {
    const isVenue = WAC.kind === 'venue';
    const sub = isVenue ? wacSourceText(it)
      : [String(it.date || '').slice(5).replace('-', '.'), it.venue || ''].filter(Boolean).join(' · ');
    const badge = isVenue ? wacBadge(it) : 'KOPIS';
    const on = isVenue && (it.source === 'preset' || it.source === 'saved');
    return '<button type="button" class="wac-opt' + (i === WAC.hov ? ' hov' : '') + '" role="option" data-i="' + i + '">' +
      '<span class="wac-opt-lab">' + esc(isVenue ? it.name : it.title) +
      '<span class="wac-sub">' + esc(sub) + '</span></span>' +
      '<span class="wac-badge' + (on ? ' on' : '') + '">' + esc(badge) + '</span></button>';
  }).join('');
  wacPlace();
}
function wacTake(i) {
  const it = WAC.items[Number(i)];
  if (!it) return;
  const inp = WAC.inp, kind = WAC.kind;
  const use = (inp && inp.getAttribute('data-wac-use')) || '';
  /* 고른 뒤 화면이 다시 그려지며 입력칸이 포커스를 받아도 바로 다시 열리지 않게 */
  WAC.mute = Date.now() + 900;
  wacClose();
  if (kind === 'venue') wacUseVenue(it, use);
  else wacUseShow(it, use);
}
/* 공연장 자료에서 공연장을 바꿈 — 카드를 세우고 제원 조회로 이어진다.
   다른 공연장으로 바꿨으면 앞 공연장에서 채운 제원은 버린다. */
function venuePickApply(pick) {
  const prev = V.venuePick && V.venuePick.name;
  V.venuePick = pick;
  if (prev && normName(prev) !== normName(pick.name)) V.venueSpec = {};
  V.vspecMsg = ''; V.vspecSrc = ''; V.vspecFix = null;
  if (location.hash.indexOf('?') > 0) location.hash = '#/venue';
  render();
  vSpecAuto();
}
function wacUseVenue(it, use) {
  const name = it.name || '';
  const pick = { name: name, city: it.city || '', url: it.url || '', source: it.source || 'search' };
  wacPushRecent(name);
  /* 공연장 자료 — 고르면 바로 제원 조회로 이어진다 */
  if (use === 'venue-zero') {
    venuePickApply(pick);
    return;
  }
  /* 공연장 일정에서 — 입력칸을 채우고 그 공연장의 홈페이지 일정을 부른다 */
  if (use === 'imp-venue') {
    if (WAC.inp) WAC.inp.value = name;
    const s = impS();
    s.mode = 'venue'; s.q = name;
    impFindVenue(name);
    return;
  }
  /* 새 공연 창 — 입력칸만 채운다 */
  if (use === 'venue-new') {
    V.npPick = Object.assign({}, V.npPick, pick);
    fillNewProject();
    return;
  }
  /* 상단 공연 메타 — 이 공연의 공연장 */
  const p = P();
  if (!p) return;
  V.venuePick = pick;
  p.venue.name = name;
  p.venue.region = pick.city || p.venue.region || '';
  p.stage.venuePreset.name = name;
  save(); render();
  toast(T('공연장을 넣었습니다. [공연장 자료]에서 무대 제원을 확인하세요.', 'Venue set — check the stage spec under [Venue data].'));
}
function wacUseShow(it, use) {
  const title = it.title || '', date = it.date || '', venue = it.venue || '';
  if (!use || use === 'show-meta') {
    const p = P();
    if (!p) return;
    p.title = title;
    if (date) p.date = date;
    if (venue) {
      p.venue.name = venue;
      p.stage.venuePreset.name = venue;
      V.venuePick = { name: venue, city: '', url: '', source: 'kopis' };
    }
    p.kopis = { id: it.id || '', detail: it.detail || '', hall: it.hall || '' };
    save(); render();
    toast(T('KOPIS에서 공연 정보를 채웠습니다. [공연장 자료]에서 무대 제원을 확인하세요.', 'Filled from the KOPIS show DB — check the stage spec under [Venue data].'));
    return;
  }
  /* 공연명으로 — 입력칸에 넣고 KOPIS 목록을 보여 준다 */
  if (use === 'imp-show') {
    if (WAC.inp) WAC.inp.value = title;
    const s = impS();
    s.mode = 'show'; s.showQ = title;
    impFindShow();
    return;
  }
  /* 새 공연 창 — 홈에서 골랐으면 창을 먼저 연다 */
  if (use === 'show-home') newProject();
  const next = Object.assign({}, V.npPick, {
    title: title, date: date, kopisId: it.id || '', kopisDetail: it.detail || '', hall: it.hall || '',
    source: 'kopis'
  });
  if (venue) next.name = venue;
  V.npPick = next;
  fillNewProject();
  toast(T('날짜·공연장을 함께 채웠습니다. [만들기]로 시작하세요.', 'Date and venue filled too — press Create.'));
}
function fillNewProject() {
  const pk = V.npPick || {};
  const t = $('#npTitle'), d = $('#npDate'), v = $('#npVenue');
  if (t && pk.title != null) t.value = pk.title;
  if (d && pk.date) d.value = pk.date;
  if (v && pk.name) v.value = pk.name;
}
function wacAsk(q) {
  const my = ++WAC.seq;
  const path = WAC.kind === 'venue' ? '/api/venue-suggest' : '/api/show-suggest';
  fetch(API + path + '?q=' + encodeURIComponent(q) + '&limit=8', { cache: 'no-store' })
    .then(r => r.json())
    .then(j => {
      if (my !== WAC.seq || !wacIsOpen()) return;
      if (!j || !j.ok || !Array.isArray(j.items)) return;
      if (WAC.kind === 'venue') {
        const merged = j.items.slice();
        WAC.local.forEach(it => { if (!merged.some(x => normName(x.name) === normName(it.name))) merged.push(it); });
        WAC.items = merged.slice(0, 10);
      } else {
        WAC.items = j.items.slice(0, 8);
      }
      if (!WAC.items.length) {
        wacPaint(WAC.kind === 'show'
          ? T('공연명을 찾지 못했어요. 그대로 써도 됩니다', 'No match — you can still type it')
          : T('맞는 공연장을 찾지 못했어요. 이름은 그대로 둘 수 있습니다', 'No venue match — you can keep the name'));
        return;
      }
      wacPaint();
    })
    .catch(() => { if (my === WAC.seq && WAC.kind === 'venue') wacPaint(); });
}
function wacQueue(input) {
  if (!input) return;
  WAC.inp = input;
  WAC.kind = input.getAttribute('data-wac') === 'show' ? 'show' : 'venue';
  const q = String(input.value || '').trim();
  clearTimeout(WAC.timer);
  WAC.seq++;
  WAC.hov = -1;
  if (WAC.kind === 'venue') {
    WAC.local = wacLocalVenues(q);
    WAC.items = WAC.local.slice();
    wacPaint(q ? T('공연장을 찾는 중…', 'Looking for venues…') : undefined);
    if (!q) return;
    WAC.timer = setTimeout(() => wacAsk(q), 130);
  } else {
    if (q.length < 2) { wacClose(); return; }
    WAC.items = [];
    wacPaint(T('KOPIS 공연 DB에서 찾는 중…', 'Searching the KOPIS database…'));
    WAC.timer = setTimeout(() => wacAsk(q), 280);
  }
}
function wacBind() {
  document.addEventListener('input', ev => {
    const t = ev.target;
    if (t && t.getAttribute && t.getAttribute('data-wac')) wacQueue(t);
  });
  document.addEventListener('focusin', ev => {
    const t = ev.target;
    if (Date.now() < WAC.mute) return;
    if (t && t.getAttribute && t.getAttribute('data-wac') && !wacIsOpen()) wacQueue(t);
  });
  document.addEventListener('pointerdown', ev => {
    if (!wacIsOpen()) return;
    if (WAC.pop && WAC.pop.contains(ev.target)) return;
    if (ev.target === WAC.inp) return;
    wacClose();
  });
  document.addEventListener('keydown', ev => {
    if (!wacIsOpen()) return;
    const t = ev.target;
    if (!t || !t.getAttribute || !t.getAttribute('data-wac')) return;
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      if (!WAC.items.length) return;
      ev.preventDefault(); ev.stopPropagation();
      WAC.hov = Math.max(0, Math.min(WAC.items.length - 1, WAC.hov + (ev.key === 'ArrowDown' ? 1 : -1)));
      wacPaint();
      return;
    }
    if (ev.key === 'Enter' && WAC.hov >= 0) { ev.preventDefault(); ev.stopPropagation(); wacTake(WAC.hov); return; }
    /* 후보를 고르지 않은 Enter는 앱의 [찾기]·입력 확정으로 넘긴다 */
    if (ev.key === 'Enter') { wacClose(); return; }
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); wacClose(); }
  }, true);
  window.addEventListener('resize', () => { if (wacIsOpen()) wacPlace(); });
  document.addEventListener('scroll', () => { if (wacIsOpen()) wacPlace(); }, true);
}

/* ═══════════════════════════════════════════════════════════
   공연장 일정에서 · 공연명으로 (2026-12-10)
   -------------------------------------------------------------
   W Sound Plot · W Stage Meet과 같은 구조로 맞춘 입구.
     · 공연장 일정에서 — 공연장 이름만 넣으면 그 공연장 홈페이지의 공연 일정을
       서버가 긁어와(/api/venue-events) 날짜·공연명·공연장으로 보여 준다.
       KOPIS에 등록되지 않은 대관·기획 공연도 여기서 들어온다.
     · 공연명으로 — /api/show-search (KOPIS 공연 DB)
   한 건을 고르면 제목·날짜·공연장이 채워진 새 공연이 만들어지고
   [공연장 자료](0단계)의 무대 제원 조회로 이어진다.
   ═══════════════════════════════════════════════════════ */
function impS() {
  if (!V.imp) V.imp = { mode: 'venue', q: '', loading: false, events: null, venue: null, cands: null, err: '', ym: null, pastShown: false,
    showQ: '', showList: null, showRes: null, showLoading: false, showErr: '' };
  return V.imp;
}
function impYM() { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() + 1 }; }
function impPost(path, body) {
  return fetch(API + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}), cache: 'no-store'
  }).then(r => r.json()).catch(() => null);
}
function impOpen(mode) {
  const s = impS();
  s.mode = mode === 'show' ? 'show' : 'venue';
  if (!s.ym) s.ym = impYM();
  closeSheet(); closeModal();
  if (location.hash === '#/import') render(); else go('import');
}
/* 기기에 이미 있는 공연장 — 최근 찾은 곳과 내 공연·비품에 저장된 곳 */
function impVenueChips() {
  const out = [], seen = {};
  const add = (n, recent) => {
    const k = normName(n);
    if (!k || seen[k]) return;
    seen[k] = 1; out.push({ q: String(n).trim(), recent: !!recent });
  };
  wacRecent().forEach(n => add(n, true));
  wacSavedVenues().forEach(n => add(n, false));
  return out.slice(0, 8);
}
function impSourceText(e) {
  const list = (e.checked && e.checked.length ? e.checked : [e.source || 'official']) || [];
  return list.filter(Boolean).map(x => x === 'official' ? T('공식', 'official') : x).join(' · ');
}
/* 일정 한 건 — 날짜 배지 · 공연명 · 시간·공연장 · 출처 (W Stage Meet과 같은 카드) */
function impEventRow(e, i, act) {
  const d = String(e.date || '');
  const when = [e.time || T('시간 확인 필요', 'time TBC'), e.venue || ''].filter(Boolean).join(' · ');
  const more = [impSourceText(e), (e.end && e.end !== e.date) ? String(e.end).slice(5).replace('-', '.') + T('까지', '') : ''].filter(Boolean).join(' · ');
  return '<div class="ev">' +
    '<div class="dt"><b>' + esc(d.slice(8, 10)) + '</b><span>' + esc(d.slice(5, 7)) + T('월', '') + '</span></div>' +
    '<div class="bd"><b>' + esc(e.title || T('(제목 없음)', '(untitled)')) + '</b>' +
      '<span>' + esc(when) + '</span>' +
      '<span style="font-size:10px;color:var(--dim)">' + esc(more) + '</span></div>' +
    '<button class="add" data-act="' + (act || 'imp-pick') + '" data-i="' + i + '" aria-label="' + T('이 공연으로 시작', 'Start this show') + '" title="' + T('이 공연으로 시작', 'Start this show') + '">＋</button></div>';
}
function impNotFound(s) {
  const cands = (s.cands || []).slice(0, 8);
  return '<div class="card" style="border-color:rgba(255,176,32,.35)">' +
    '<b style="font-size:13px;font-weight:900;color:#FFC861">' + T('공연일정 페이지를 자동으로 찾지 못했어요', 'Could not find the calendar automatically') + '</b>' +
    '<p class="hint" style="margin-top:6px">' + T('다른 후보를 눌러 보거나, 공식 공연일정 주소를 한 번만 넣어 주세요. 그 공연장은 다음부터 이름으로 바로 불러옵니다.', 'Try another candidate, or link the official calendar address once — next time the name alone works.') + '</p>' +
    (s.err ? '<p class="note-line" style="margin-top:6px">' + esc(s.err) + '</p>' : '') +
    (cands.length ? '<div style="display:flex;flex-direction:column;gap:6px;margin-top:9px">' + cands.map(u =>
      '<button class="btn sm" style="justify-content:flex-start;overflow:hidden" data-act="imp-cand" data-v="' + esc(u) + '">' +
        '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px">' + esc(String(u).replace(/^https?:\/\//, '').replace(/&amp;/g, '&').slice(0, 52)) + '</span></button>').join('') + '</div>' : '') +
    '</div>';
}
function viewImport() {
  const s = impS();
  const mode = s.mode === 'show' ? 'show' : 'venue';
  return '<div class="page">' +
    '<div class="row" style="margin-bottom:10px"><button class="back" data-act="imp-home">‹ ' + T('홈', 'Home') + '</button>' +
      '<span class="grow"></span><span class="badge">' + esc(VER.build) + '</span></div>' +
    '<div class="imp-hero"><div class="eyebrow">W ART SOUND LAB · ' + T('일정에서 시작', 'START FROM THE CALENDAR') + '</div>' +
      '<h1>' + (mode === 'show'
        ? T('공연명으로 찾아보세요', 'Search by show name')
        : T('공연장 이름만 넣어 주세요', 'Just the venue name')) + '</h1>' +
      '<p>' + (mode === 'show'
        ? T('KOPIS 공연 DB에서 찾습니다. 한 건을 고르면 제목·날짜·공연장이 채워진 새 공연이 만들어집니다.', 'Searches the KOPIS show DB. Picking one creates a show with its title, date and venue.')
        : T('공연장 공식 공연일정 페이지를 찾아 공연 목록을 가져옵니다. 주소를 몰라도 되고, KOPIS에 없는 대관·기획 공연도 함께 나옵니다.', 'It finds the venue’s official calendar for you — no address needed — and shows rentals and in-house shows KOPIS never lists.')) + '</p></div>' +
    '<div class="tabs">' +
      '<button class="tab ' + (mode === 'venue' ? 'on' : '') + '" data-act="imp-tab" data-v="venue">' + T('공연장 이름으로', 'By venue') + '</button>' +
      '<button class="tab ' + (mode === 'show' ? 'on' : '') + '" data-act="imp-tab" data-v="show">' + T('공연명으로', 'By show name') + '</button>' +
    '</div>' +
    (mode === 'venue' ? impVenuePane(s) : impShowPane(s)) +
    '</div>';
}
/* 지난 공연 접기 — 오늘(Asia/Seoul) 남은 공연부터 보여 주고 지난 공연은 토글로만.
   기간 공연은 끝나는 날(end)이 지나야 지난 공연이다. */
function impSplitPast(evs) {
  const t0 = kstToday();
  const endOf = e => { const d = String(e.date || ''), en = String(e.end || ''); return (en && en > d) ? en : d; };
  const up = [], past = [];
  evs.forEach(e => { const d = endOf(e); (d && d < t0 ? past : up).push(e); });
  return { up: up, past: past };
}
function impPastBtn(label, show) {
  return '<div style="text-align:center;margin:2px 0 4px">' +
    '<button class="btn sm ghost" data-act="imp-past" data-v="' + (show ? '1' : '0') + '" style="height:30px;font-size:11.5px;font-weight:600;color:var(--dim);white-space:nowrap;word-break:keep-all">' + esc(label) + '</button></div>';
}
/* 불러온 결과 알림 — 지난 공연을 숨겼을 때는 숨긴 건수도 말한다 */
function impLoadToast() {
  const s = impS();
  const sp = impSplitPast(s.events || []);
  const n = sp.past.length;
  if (!n) { toast(T(sp.up.length + '개 공연을 불러왔습니다', sp.up.length + ' shows loaded')); return; }
  if (!sp.up.length) { toast(T('이 달은 지난 공연 ' + n + '건뿐입니다', 'Only ' + n + ' past shows this month')); return; }
  toast(T(sp.up.length + '개 공연을 불러왔습니다 (지난 ' + n + '건은 숨김)', sp.up.length + ' shows loaded (' + n + ' past hidden)'));
}
function impVenuePane(s) {
  const ym = s.ym || (s.ym = impYM());
  const chips = impVenueChips();
  const all = s.events || [];
  const evs = all.slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  return '<div class="search-box">' +
      '<input class="field grow" id="impQ" data-wac="venue" data-wac-use="imp-venue" autocomplete="off" autocapitalize="off" value="' + esc(s.q || '') + '" placeholder="' + T('공연장 이름', 'Venue name') + '" />' +
      '<button class="btn primary" data-act="imp-find">' + T('찾기', 'Find') + '</button></div>' +
    (chips.length ? '<div class="venues">' + chips.map(c =>
      '<button class="chip' + (normName(s.q) === normName(c.q) ? ' on' : '') + '" data-act="imp-chip" data-v="' + esc(c.q) + '">' +
        (c.recent ? '<span class="pdot" style="--c:var(--cyan)"></span>' : '') + esc(c.q) + '</button>').join('') + '</div>' : '') +
    (s.loading ? '<div class="loading"><span class="spin"></span>' + T('공연 일정을 찾는 중…', 'Looking for shows…') + '</div>' : '') +
    ((s.venue || s.loading) ? '<div class="months">' +
      '<button data-act="imp-month" data-v="-1" aria-label="' + T('이전 달', 'Previous month') + '">‹</button>' +
      '<b>' + ym.y + T('년 ', ' / ') + ym.m + T('월', '') + '</b>' +
      '<button data-act="imp-month" data-v="1" aria-label="' + T('다음 달', 'Next month') + '">›</button></div>' : '') +
    (s.venue ? '<div class="card flat" style="display:flex;align-items:center;gap:9px">' +
        '<div class="grow" style="min-width:0"><b style="font-size:13px;font-weight:900">' + esc(s.venue.name || s.q) + '</b>' +
          '<div style="font-size:10.5px;color:var(--dim);margin-top:2px;word-break:break-all">' + esc(s.venue.url || '') + '</div></div>' +
        '<span class="badge ' + (s.venue.source === 'preset' || s.venue.source === 'manual' ? 'gold' : '') + '">' +
          (s.venue.source === 'preset' ? T('확인된 공연장', 'known venue') : s.venue.source === 'manual' ? T('직접 연결', 'linked') : T('자동 탐색', 'auto-found')) + '</span></div>' : '') +
    (s.events ? (evs.length
      ? (function () {
          const sp = impSplitPast(evs);
          const rows = arr => arr.map(e => impEventRow(e, all.indexOf(e), 'imp-pick')).join('');
          const n = sp.past.length;
          return (sp.up.length
              ? '<div class="sec-t"><h2>' + T('공연 ', 'SHOWS ') + sp.up.length + '</h2><span class="line"></span><span class="cnt">' + T('가까운 날짜순', 'nearest first') + '</span></div>' + rows(sp.up)
              : '<div class="empty" style="border-style:solid"><b>' + T('남은 예정 공연이 없습니다', 'No upcoming shows') + '</b>' + T('지난 공연 ' + n + '건', n + ' past') + '</div>') +
            (n ? (s.pastShown
              ? '<div class="sec-t"><h2>' + T('지난 공연 ', 'PAST ') + n + '</h2><span class="line"></span></div>' + rows(sp.past) + impPastBtn(T('지난 공연 접기', 'Hide past'), false)
              : impPastBtn(sp.up.length ? T('지난 공연 ' + n + '건 숨김 · 보기', n + ' past hidden · Show') : T('지난 공연 ' + n + '건 보기', 'Show ' + n + ' past'), true)) : '');
        })()
      : '<div class="empty"><b>' + T('이 달에는 공연이 없어요', 'No shows this month') + '</b>' + T('다른 달을 눌러 보세요.', 'Try another month.') + '</div>') : '') +
    ((s.err || (s.cands && !s.events)) ? impNotFound(s) : '') +
    '<div class="sec-t"><h2>' + T('다른 방법', 'OTHER WAYS') + '</h2><span class="line"></span></div>' +
    '<div class="card"><h3>' + T('공연일정 주소를 직접 넣기', 'Paste the calendar address') + '</h3>' +
      '<p class="hint">' + T('공연장 이름으로 찾지 못했을 때만 쓰세요. 공연장 홈페이지의 공연일정 페이지 주소를 넣으면 같은 방식으로 읽습니다.', 'Use this only when the name search fails — the venue’s own calendar page is read the same way.') + '</p>' +
      '<input class="field" id="impUrl" style="margin-top:9px" placeholder="https://…/calendar.do" />' +
      '<div class="row" style="margin-top:8px"><button class="btn sm" data-act="imp-url">' + T('이 주소로 불러오기', 'Load this address') + '</button></div></div>';
}
function impShowPane(s) {
  const shows = s.showList || [];
  return '<div class="search-box">' +
      '<input class="field grow" id="showQ" data-wac="show" data-wac-use="imp-show" autocomplete="off" autocapitalize="off" value="' + esc(s.showQ || '') + '" placeholder="' + T('공연명 일부', 'Part of the show title') + '" />' +
      '<button class="btn primary" data-act="imp-showfind">' + T('검색', 'Search') + '</button></div>' +
    (s.showLoading ? '<div class="loading"><span class="spin"></span>' + T('KOPIS 공연 DB에서 찾는 중…', 'Searching the KOPIS database…') + '</div>' : '') +
    (shows.length
      ? '<div class="sec-t"><h2>' + T('공연 ', 'SHOWS ') + shows.length + '</h2><span class="line"></span><span class="cnt">' + T('가까운 날짜순', 'nearest first') + '</span></div>' +
        shows.map((e, i) => impEventRow(e, i, 'imp-show-pick')).join('')
      : '') +
    ((s.showRes && !shows.length && !s.showLoading)
      ? '<div class="card" style="border-color:rgba(255,176,32,.35)">' +
          '<b style="font-size:13px;font-weight:900;color:#FFC861">' + T('공연을 찾지 못했어요', 'No show found') + '</b>' +
          '<p class="hint" style="margin-top:6px">' + T('공연명을 조금 줄여 다시 찾거나, [공연장 일정에서]로 그 공연장의 홈페이지 일정을 확인해 보세요.', 'Try a shorter title, or look at the venue’s own calendar in [From venue calendar].') + '</p></div>'
      : '') +
    (s.showErr && !shows.length ? '<p class="note-line" style="margin-top:6px">' + esc(s.showErr) + '</p>' : '');
}
/* ── 공연장 이름 → 그 공연장 홈페이지 일정 ── */
async function impFindVenue(name) {
  const s = impS();
  const inp = $('#impQ');
  /* 이름을 넘기지 않았으면 지금 입력칸에 적힌 값을 쓴다 (앞서 찾은 말이 남아 있지 않게) */
  const q = String(name || (inp && inp.value) || s.q || '').trim();
  if (!q) { toast(T('공연장 이름을 넣어 주세요', 'Type a venue name')); return; }
  s.mode = 'venue'; s.q = q;
  if (!s.ym) s.ym = impYM();
  wacPushRecent(q);
  s.loading = true; s.events = null; s.venue = null; s.cands = null; s.err = ''; s.pastShown = false;
  render();
  const r = await impPost('/api/venue-events', { venue: q, year: s.ym.y, month: s.ym.m });
  s.loading = false;
  if (r && r.ok && Array.isArray(r.events)) {
    s.events = r.events;
    s.venue = r.venue || { name: q, url: '', city: '', source: 'search' };
    render();
    impLoadToast();
    return;
  }
  s.err = (r && r.message) || '';
  const sr = await impPost('/api/venue-search', { q: q });
  const list = [].concat((r && r.candidates) || [], (sr && sr.candidates) || []).filter(Boolean);
  s.cands = Array.from(new Set(list)).slice(0, 12);
  render();
}
/* ── 공연일정 주소를 직접 넣어 불러오기 ── */
async function impByUrl(url, name) {
  const s = impS();
  const u = String(url || '').replace(/&amp;/g, '&').trim();
  if (!u) { toast(T('공연일정 주소를 넣어 주세요', 'Paste the calendar address')); return; }
  if (!s.ym) s.ym = impYM();
  s.mode = 'venue';
  s.loading = true; s.events = null; s.cands = null; s.err = ''; s.pastShown = false;
  render();
  const r = await impPost('/api/venue-events', { url: u, year: s.ym.y, month: s.ym.m });
  s.loading = false;
  if (r && r.ok && Array.isArray(r.events)) {
    s.events = r.events;
    s.venue = r.venue || { name: name || s.q || u, url: u, city: '', source: 'manual' };
    render();
    impLoadToast();
    return;
  }
  s.err = (r && r.message) || T('공연 일정을 불러오지 못했어요', 'Could not load the calendar');
  s.cands = (r && r.candidates) || [];
  render();
}
/* ── 보는 달 바꾸기 ── */
function impMonth(delta) {
  const s = impS();
  const ym = s.ym || (s.ym = impYM());
  let y = ym.y, m = ym.m + delta;
  if (m < 1) { m = 12; y--; } else if (m > 12) { m = 1; y++; }
  s.ym = { y: y, m: m };
  if (s.venue && s.venue.source === 'manual' && s.venue.url) { impByUrl(s.venue.url, s.venue.name || s.q); return; }
  const q = s.q || (s.venue && s.venue.name) || '';
  if (q) { impFindVenue(q); return; }
  render();
}
/* ── 공연명 → KOPIS 공연 DB ── */
async function impFindShow() {
  const s = impS();
  const inp = $('#showQ');
  /* 입력칸에 적힌 값이 있으면 그것으로 찾는다 (앞서 찾은 말이 남아 있지 않게) */
  const q = String((inp && inp.value) || s.showQ || '').trim();
  if (q.length < 2) { toast(T('공연명을 2자 이상 넣어 주세요', 'Type at least 2 characters')); return; }
  s.mode = 'show'; s.showQ = q;
  if (!s.ym) s.ym = impYM();
  s.showLoading = true; s.showRes = null; s.showList = null; s.showErr = '';
  render();
  const r = await impPost('/api/show-search', { query: q, year: s.ym.y, month: s.ym.m, limit: 40 });
  s.showLoading = false;
  const all = (r && Array.isArray(r.shows)) ? r.shows : [];
  const t0 = today();
  const fut = all.filter(e => e && e.date && ((e.end && e.end > e.date ? e.end : e.date) >= t0));
  s.showList = (fut.length ? fut : all).slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  s.showRes = { shows: s.showList, kopisUrl: (r && r.kopisUrl) || '' };
  s.showErr = s.showList.length ? '' : ((r && r.message) || T('공연을 찾지 못했어요', 'No show found'));
  render();
}
/* ── 고른 한 건 → 새 공연 (제목·날짜·공연장) + 0단계 공연장 자료 연결 ── */
function impCreate(o) {
  const title = String(o.title || '').trim();
  const date = String(o.date || '');
  const venueName = String(o.venueName || '').trim();
  const dup = DB.order.map(id => DB.projects[id])
    .find(p => p && p.date === date && normName(p.title) === normName(title));
  if (dup) {
    DB.cur = dup.id; save(true); closeModal();
    impLinkVenue(dup, o);
    go('venue');
    toast(T('이미 있는 공연입니다. 그 공연을 엽니다.', 'Already added — opening that show.'));
    return;
  }
  const p = blankProject(title);
  p.date = date;
  p.venue.name = venueName;
  p.venue.region = o.region || '';
  p.venue.hall = o.hall || '';
  p.stage.venuePreset.name = venueName;
  if (o.kopis) p.kopis = o.kopis;
  DB.projects[p.id] = p; DB.order.unshift(p.id); DB.cur = p.id;
  save(true); closeModal();
  impLinkVenue(p, o);
  go('venue');
  toast(T('공연을 만들었습니다 · 공연장 자료로 이어집니다', 'Show created · continuing to the venue data'));
  /* 이 기기에 제원을 이미 찾아 둔 공연장이면 바로 채운다 — 아니면 한 번 누를 때 찾는다 */
  const cached = V.venuePick && V.venuePick.name && vSpecCached(normName(V.venuePick.name));
  if (cached) setTimeout(() => { if (V.venuePick) vSpecAuto(); }, 120);
  else if (V.venuePick && V.venuePick.name) {
    V.vspecMsg = T('공연장을 연결했습니다 · [무대 제원 찾기]로 제원을 채우세요.', 'Venue linked — press [Find stage spec] to fill the values.');
    setTimeout(() => render(), 120);
  }
}
/* 공연에 공연장을 붙이고, [공연장 자료]가 그 공연장 카드로 열리게 한다 */
function impLinkVenue(p, o) {
  const name = String((p && p.venue.name) || o.venueName || '').trim();
  V.venueSpec = {};
  V.vspecMsg = ''; V.vspecSrc = ''; V.vspecFix = null;
  V.venuePick = name ? { name: name, city: (p && p.venue.region) || o.region || '', hall: (p && p.venue.hall) || o.hall || '', url: o.venueUrl || '', source: 'calendar' } : null;
  if (name) wacPushRecent(name);
}
/* 행사 표기가 '공연장 이름 + 홀'일 때 홀만 따로 — 공연장 제원 조회는 건물 이름으로 해야 한다 */
function impHallText(eventVenue, venueName) {
  const ev = String(eventVenue || '').trim(), vn = String(venueName || '').trim();
  if (!ev || !vn || ev === vn) return '';
  if (ev.indexOf(vn) === 0) return ev.slice(vn.length).trim();
  const parts = ev.split(/\s+/).filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1] : '';
}
function impPickEvent(i) {
  const s = impS();
  const e = (s.events || [])[Number(i)];
  if (!e) return;
  const v = s.venue || {};
  const venueName = String(v.name || s.q || e.venue || '').trim();
  impCreate({
    title: e.title || '', date: e.date || '',
    venueName: venueName,
    hall: e.hall || impHallText(e.venue, venueName),
    region: v.city || '', venueUrl: v.url || ''
  });
}
function impPickShow(i) {
  const s = impS();
  const e = (s.showList || [])[Number(i)];
  if (!e) return;
  impCreate({
    title: e.title || '', date: e.date || '',
    venueName: e.venue || '', region: '', venueUrl: '', hall: e.hall || '',
    kopis: { id: e.id || '', detail: e.detail || '', hall: e.hall || '' }
  });
}
/* 입력칸에서 Enter — 자동 추천 후보를 고르지 않았으면 바로 찾는다 */
document.addEventListener('keydown', ev => {
  if (ev.key !== 'Enter') return;
  const t = ev.target;
  if (!t || !t.id) return;
  if (t.id === 'impQ') { ev.preventDefault(); impFindVenue(); }
  else if (t.id === 'showQ') { ev.preventDefault(); impFindShow(); }
  else if (t.id === 'impUrl') { ev.preventDefault(); impByUrl(t.value); }
});

/* ── 공연장 제원 자동 조회 (서버 캐시 → 공개 자료 페이지) ──
   공연장을 고르면 프로시니엄·무대·그리드·반입구·바튼 값을 찾아 채운다.
   찾은 값은 이 기기에 캐시해 다음부터는 바로 뜬다.            */
const VSPEC_KEY = 'wsp_venuespec_v1';
const VSPEC_FIELDS = ['pw', 'ph', 'stageW', 'stageD', 'grid', 'floor', 'pit', 'doorW', 'doorH', 'bNo', 'bLen', 'bSwl'];

function vSpecCacheAll() {
  try { const j = JSON.parse(localStorage.getItem(VSPEC_KEY) || '{}'); return j && typeof j === 'object' ? j : {}; } catch (e) { return {}; }
}
function vSpecCached(key) {
  const it = vSpecCacheAll()[key];
  if (!it || !it.at) return null;
  if (Date.now() - it.at > 30 * 86400000) return null;
  return it;
}
function vSpecCacheSet(key, obj) {
  const all = vSpecCacheAll();
  all[key] = obj;
  try { localStorage.setItem(VSPEC_KEY, JSON.stringify(all)); } catch (e) {}
}
/* 원문에서 무대 제원을 읽는다 — 먼저 나온 값(주 공연장)을 쓴다 */
function specParseText(text) {
  const one = String(text || '').replace(/[\u00a0]/g, ' ').replace(/\s+/g, ' ');
  const f = {};
  const put = (k, v) => { const n = parseFloat(v); if (isFinite(n) && n > 0 && !f[k]) f[k] = Math.round(n * 100) / 100; };
  let m;
  m = one.match(/(?:프로[세시][니]?[엄움늄]|proscenium)[^\d]{0,25}(\d{1,2}(?:\.\d+)?)\s*(?:m|미터)?\s*[×xX*]\s*(\d{1,2}(?:\.\d+)?)/i);
  if (m) { put('pw', m[1]); put('ph', m[2]); }
  m = one.match(/폭\s*(\d{1,2}(?:\.\d+)?)\s*m?\s*[×xX]\s*(?:깊이|길이)\s*(\d{1,2}(?:\.\d+)?)/);
  if (m) { put('stageW', m[1]); put('stageD', m[2]); }
  if (!f.stageW) { m = one.match(/무대\s*폭\s*[:：]?\s*(\d{1,2}(?:\.\d+)?)\s*m/); if (m) put('stageW', m[1]); }
  if (!f.stageD) { m = one.match(/(?:무대\s*)?깊이\s*[:：]?\s*(\d{1,2}(?:\.\d+)?)\s*m/); if (m) put('stageD', m[1]); }
  m = one.match(/(?:그리드|grid)[^\d]{0,12}(\d{1,2}(?:\.\d+)?)\s*m/i); if (m) put('grid', m[1]);
  m = one.match(/(?:장치반입구|반입구|로딩도어|loading\s*door)[^\d]{0,20}폭\s*(\d{1,2}(?:\.\d+)?)\s*m?[^\d]{0,12}높이\s*(\d{1,2}(?:\.\d+)?)/i);
  if (!m) m = one.match(/(?:장치반입구|반입구)[^\d]{0,12}(\d{1,2}(?:\.\d+)?)\s*m?\s*[×xX]\s*(\d{1,2}(?:\.\d+)?)/);
  if (m) { put('doorW', m[1]); put('doorH', m[2]); }
  m = one.match(/(?:오케스트라\s*)?피트[^\d]{0,30}(\d{1,2}(?:\.\d+)?)\s*m?\s*[×xX]\s*(\d{1,2}(?:\.\d+)?)/);
  if (m) { put('pit', m[2]); }
  m = one.match(/(?:장치봉|플라이|배튼|바튼)[^\d]{0,30}(\d{1,3})\s*(?:개|본|대)/); if (m) put('bNo', m[1]);
  m = one.match(/(?:배튼|바튼|장치봉)\s*(?:의\s*)?길이[^\d]{0,8}(\d{1,2}(?:\.\d+)?)\s*m/); if (m) put('bLen', m[1]);
  m = one.match(/(?:허용하중|S\.?\s?W\.?\s?L\.?)[^\d]{0,12}(\d{1,3}(?:,\d{3})*)\s*(?:kg|㎏)/i); if (m) put('bSwl', String(m[1]).replace(/,/g, ''));
  m = one.match(/(?:무대\s*바닥|stage\s*floor)[^\d]{0,16}(\d(?:\.\d+)?)\s*m/i); if (m) put('floor', m[1]);
  return f;
}
function specFieldCount(f) { return VSPEC_FIELDS.filter(k => f && f[k] > 0).length; }
/* 서버 기능 확인 — 새 엔드포인트가 배포되어 있으면 그쪽(D1 캐시)을 먼저 쓴다 */
function apiCaps() {
  if (V.apiCaps || V.apiCapsTried) return;
  V.apiCapsTried = true;
  fetch(API + '/api/health', { cache: 'no-store' }).then(r => r.ok ? r.json() : null)
    .then(j => { if (j && j.ok) V.apiCaps = j; })
    .catch(() => {});
}
function vSpecFromServer(name) {
  if (!(V.apiCaps && V.apiCaps.stageVenueSpecs)) return Promise.resolve(null);
  return fetch(API + '/api/stage-venue-specs?venue=' + encodeURIComponent(name), { cache: 'no-store' })
    .then(r => r.ok ? r.json() : null)
    .then(j => (j && j.ok && j.spec && specFieldCount(j.spec) >= 2) ? { fields: j.spec, src: (j.source && j.source.url) || '', title: (j.source && j.source.title) || '', at: Date.now(), via: 'server' } : null)
    .catch(() => null);
}
function vSpecFromPages(name, url) {
  const fetchList = (q, limit, extraFirst) => fetch(API + '/api/venue-search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q: q }) })
    .then(r => r.json())
    .then(j => {
      const seen = {}, cands = [];
      const add = (u, first) => {
        u = String(u || '').replace(/&amp;/g, '&');
        if (!u || seen[u] || /\.(pdf|hwp|xlsx?|zip|jpe?g|png)$/i.test(u)) return;
        seen[u] = 1;
        if (first) cands.unshift(u); else cands.push(u);
      };
      if (extraFirst) add(extraFirst, true);
      ((j && j.candidates) || []).forEach(u => add(u, false));
      const score = u => (/culture\.go\.kr/.test(u) ? 4 : /contents\.do|menu_id=|mId=|시설|facility|venue|space/i.test(u) ? 3 : /kopis\.or\.kr/.test(u) ? 1 : 2);
      cands.sort((a, b) => score(b) - score(a));
      const pick = cands.slice(0, limit);
      if (!pick.length) return Promise.resolve(null);
      /* 순서대로 하나씩 읽고, 충분히 읽히면 거기서 멈춘다 (읽기 요청을 아낌) */
      return pick.reduce((p, u) => p.then(best => {
        if (best && best.n >= 4) return best;
        return fixFetch(u).then(r => {
          if (!r || !r.text) return best;
          const f = specParseText(r.text);
          const n = specFieldCount(f);
          if (n >= 2 && (!best || n > best.n)) return { fields: f, n: n, url: u, text: r.text };
          return best;
        }).catch(() => best);
      }), Promise.resolve(null));
    })
    .catch(() => null);
  return fetchList(name + ' 무대 제원', 4, url).then(best => {
    if (best) return best;
    /* 첫 검색에서 못 찾으면 시설현황으로 한 번 더 */
    return fetchList(name + ' 시설현황', 2, '');
  }).then(best => {
    if (!best) return null;
    let fixtures = [];
    try { fixtures = parseFixtureText(best.text).items || []; } catch (e) { fixtures = []; }
    return { fields: best.fields, src: best.url, title: '', at: Date.now(), via: 'page', fixtures: fixtures.length >= 2 ? fixtures : [] };
  });
}
function vSpecLookup(name, url, force) {
  const key = normName(name);
  if (!key) return Promise.resolve(null);
  if (!force) {
    const hit = vSpecCached(key);
    if (hit) return Promise.resolve(Object.assign({}, hit, { cached: true }));
  }
  return vSpecFromServer(name).then(r => r || vSpecFromPages(name, url)).then(r => {
    if (r) vSpecCacheSet(key, r);
    return r;
  });
}
function vSpecAuto(force) {
  const v = V.venuePick || null;
  const name = (v && v.name) || (($('#vsQ') || {}).value || '').trim();
  if (!name) { toast(T('공연장 이름을 넣어 주세요.', 'Enter the venue name.')); return; }
  if (V.vspecBusy && !force) return;
  V.vspecBusy = true;
  V.vspecMsg = T('무대 제원을 찾는 중…', 'Looking up the stage spec…');
  V.vspecSrc = '';
  V.vspecFix = null;
  V.reader429 = 0;
  render();
  const t0 = Date.now();
  vSpecLookup(name, v && v.url, force).then(r => {
    V.vspecBusy = false;
    if (!r) {
      V.vspecMsg = V.reader429
        ? T('자료를 읽는 서비스가 잠시 요청을 막았습니다. 1분 뒤 [무대 제원 찾기]를 다시 선택하거나, 표를 복사해 직접 입력하세요.', 'The page reader is rate-limiting requests. Try [Find stage spec] again in a minute, or copy the table and enter it directly.')
        : T('무대 제원을 찾지 못했습니다. 공연장 기술 자료에서 직접 옮겨 적으세요.', 'No spec found — copy the values from the venue data.');
      render(); return;
    }
    const sp = V.venueSpec || (V.venueSpec = {});
    let filled = 0, kept = 0;
    VSPEC_FIELDS.forEach(k => {
      if (!(r.fields[k] > 0)) return;
      if (sp[k] > 0) { kept++; return; }
      sp[k] = r.fields[k]; filled++;
    });
    if (!sp.date) sp.date = today();
    V.vspecSrc = r.src || '';
    if (r.fixtures && r.fixtures.length) V.vspecFix = { items: r.fixtures, src: r.src || '' };
    const secs = Math.max(0.1, (Date.now() - t0) / 1000).toFixed(1);
    V.vspecMsg = T(filled + '개 항목을 채웠습니다', filled + ' fields filled') +
      (kept ? T(' · 이미 있던 ' + kept + '개는 그대로', ' · ' + kept + ' kept') : '') +
      (r.cached || r.via === 'server' ? T(' · 저장된 값', ' · stored value') : ' · ' + secs + 's');
    render();
    toast(T('무대 제원 ', 'Stage spec ') + (r.cached ? T('저장된 값', 'from cache') : secs + 's'));
  }).catch(() => {
    V.vspecBusy = false;
    V.vspecMsg = T('무대 제원을 찾지 못했습니다.', 'Lookup failed.');
    render();
  });
}

/* ── 1단계 · 공연장 프리셋 & 보유 설비 ─────────────────── */
function viewS1() {
  const p = P(), st = p.stage, v = st.venuePreset;
  const masks = st.items.filter(i => i.cat === 'mask').length;
  return '<div class="page">' +
    showHead(p) +
    '<div class="sec-t"><h2>' + T('공연장 규격', 'VENUE SPEC') + '</h2><span class="line"></span></div>' +
    '<div class="card"><div class="row wrap-r" style="gap:8px;margin-bottom:10px">' +
      '<button class="btn sm" data-act="go" data-v="venue">' + T('기술 자료에서 가져오기', 'From venue data') + '</button>' +
      '<button class="btn sm" data-act="ref-preset">' + T('참고값', 'Reference') + '</button>' +
      '<button class="btn sm" data-act="photo-measure" title="' + T('현장 사진에 치수를 그려 제원을 잽니다', 'Draw dimensions on a site photo to measure the spec') + '">' +
        PM_ICON + T('사진 실측', 'Photo Measure') + '</button>' +
      '<span class="grow"></span><span class="note-line">' + (v.name ? esc(v.name) : T('아직 세팅 전', 'Not set yet')) + '</span></div>' +
      '<div class="fgrid g3">' +
        nf('venuePreset.pw', T('프로시니엄 폭', 'Proscenium W'), v.pw, 'm') +
        nf('venuePreset.ph', T('개구 높이', 'Opening H'), v.ph, 'm') +
        nf('venuePreset.stageW', T('무대 폭', 'Stage W'), v.stageW, 'm') +
        nf('venuePreset.stageD', T('무대 깊이', 'Stage D'), v.stageD, 'm') +
        nf('venuePreset.grid', T('그리드 높이', 'Grid H'), v.grid, 'm') +
        nf('venuePreset.floor', T('무대 바닥', 'Stage floor'), v.floor, 'm') +
        nf('venuePreset.wings.sl', T('날개 SL', 'Wing SL'), v.wings.sl, 'm') +
        nf('venuePreset.wings.sr', T('날개 SR', 'Wing SR'), v.wings.sr, 'm') +
        nf('venuePreset.pit.d', T('피트 깊이', 'Pit D'), v.pit.d, 'm') +
        nf('venuePreset.loadIn.doorW', T('반입구 폭', 'Load-in W'), v.loadIn.doorW, 'm') +
        nf('venuePreset.loadIn.doorH', T('반입구 높이', 'Load-in H'), v.loadIn.doorH, 'm') +
        nf('venuePreset.maxCrew', T('작업 인원', 'Crew'), v.maxCrew, T('명', 'ppl')) +
      '</div>' +
      '<div class="row wrap-r" style="margin-top:10px;gap:8px">' +
        '<label class="chk"><input type="checkbox" ' + (v.pit.has ? 'checked' : '') + ' onchange="sset(\'venuePreset.pit.has\',this.checked)" /> ' + T('오케스트라 피트', 'Orchestra pit') + '</label>' +
      '</div>' +
      '<p class="note-line" style="margin-top:8px">' + T('값은 공연장이 준 대관 안내서·기술 협약서를 그대로 옮깁니다. 앱은 제안만 하고 확정하지 않습니다.',
        'Copy the values from the venue’s rental guide or technical agreement — the app suggests, it does not confirm.') + '</p></div>' +
    fieldMeasureHTML(p) +

    '<div class="sec-t"><h2>' + T('상부 바튼', 'FLY BATTENS') + '</h2><span class="line"></span><span class="cnt">' + st.battens.length + '</span></div>' +
    (st.battens.length ? battenTable(st) : '<div class="card"><p class="hint">' + T('아직 바튼이 없습니다. 한 번에 만들거나 하나씩 추가하세요.', 'No battens yet — generate them at once or add one by one.') + '</p></div>') +
    '<div class="row wrap-r" style="gap:8px;margin:8px 0 4px">' +
      '<button class="btn sm" data-act="bgen">' + T('바튼 일괄 만들기', 'Generate battens') + '</button>' +
      '<button class="btn sm" data-act="badd">' + T('한 본 추가', 'Add one') + '</button></div>' +

    '<div class="sec-t"><h2>' + T('보유 막 · 라이저 · 비품 · 대도구', 'MASKS · RISERS · FIXTURES · PROPS') + '</h2><span class="line"></span><span class="cnt">' + st.items.length + ' · ' + T('막', 'mask') + ' ' + masks + '</span></div>' +
    (st.items.length ? itemList(st) : '<div class="card"><p class="hint">' + T('보유 자재를 등록하면 2단계 대조와 3단계 하중 계산이 여기서 값을 가져갑니다.', 'Registered stock feeds the step 2 comparison and step 3 load sheet.') + '</p></div>') +
    '<div class="row wrap-r" style="gap:8px;margin:8px 0 4px">' +
      '<button class="btn sm" data-act="iadd">' + T('보유 자재 추가', 'Add item') + '</button>' +
      '<button class="btn sm" data-act="items-import">' + T('CSV로 넣기', 'Import CSV') + '</button>' +
      '<button class="btn sm" data-act="items-csv">' + T('CSV 내려받기', 'Export CSV') + '</button></div>' +
    '<p class="note-line" style="padding:6px 4px 0">' + T('CSV 첫 줄: 분류,품명,규격W,규격D,규격H,수량,중량kg,방염증서,방염만료,비품종류', 'CSV header: cat,name,w,d,h,qty,weight,flameNo,flameUntil,sub') + '</p>' +

    '<div class="sec-t"><h2>' + T('무대 비품 가져오기', 'IMPORT FIXTURES') + '</h2><span class="line"></span></div>' +
    '<div class="card"><p class="hint">' + T('공연장 홈페이지·무대비품내역 문서에서 덧마루·보면대·의자 같은 비품 목록을 읽어 등록합니다. 등록한 비품은 4단계 배치도에서 실제 규격으로 그려지고, 배치할 때마다 잔여 수량이 줄어듭니다.', 'Read decks, music stands, chairs and other fixtures from a venue page or its fixture document. Each one then draws at its real size in the step 4 plot, and every placement uses one from stock.') + '</p>' +
      '<div class="row wrap-r" style="gap:8px;margin-top:10px">' +
        '<button class="btn primary sm" data-act="fix-import">' + T('무대 비품 가져오기', 'Import fixtures') + '</button>' +
        '<button class="btn sm" data-act="fix-db">' + T('공연장 비품 DB', 'Venue fixture DB') + '</button>' +
        (venStockCount() ? '<span class="chip">' + T('저장된 공연장 ', 'saved venues ') + '<b>' + venStockCount() + '</b></span>' : '') +
      '</div></div>' +

    '<div class="row" style="margin:16px 0 6px"><span class="grow"></span>' +
      '<button class="btn primary sm" data-act="go" data-v="s2">' + T('2단계 · 도면·대조 →', 'To step 2 · drawing →') + '</button></div>' +
    '</div>';
}

/* 현장 사진 실측으로 잰 값 — 제원 카드 아래 한 줄 요약 + 행 목록 */
function fieldMeasureHTML(p) {
  const fm = p && p.fieldMeasure;
  if (!fm || !Array.isArray(fm.items) || !fm.items.length) return '';
  const F = { pw: T('프로시니엄 폭', 'Proscenium W'), ph: T('개구 높이', 'Opening H'), stageW: T('무대 폭', 'Stage W'),
    stageD: T('무대 깊이', 'Stage D'), doorW: T('반입구 폭', 'Load-in W'), doorH: T('반입구 높이', 'Load-in H') };
  const rows = fm.items.slice(0, 12).map(it => {
    const nm = F[it.field] || it.label || T('거리', 'Distance');
    const tag = it.confirmed ? T('실측 확정', 'confirmed') : it.src === 'ar' ? 'AR' : T('사진', 'photo');
    return '<div class="li"><span class="pdot" style="--c:' + (it.confirmed ? 'var(--stage)' : 'var(--cyan)') + '"></span>' +
      '<span class="nm"><b>' + esc(nm) + '</b><span>' + esc(tag) + '</span></span>' +
      '<span class="rt">' + fmt(it.m, 2) + 'm</span></div>';
  }).join('');
  return '<div class="card" style="margin-top:10px">' +
    '<div class="row" style="gap:8px;align-items:flex-start">' +
      '<span class="pdot" style="--c:var(--cyan);margin-top:5px"></span>' +
      '<div class="grow"><h3>' + T('현장 실측 기록', 'Field measurements') + '</h3>' +
        '<p class="hint" style="margin-top:3px">' + esc([fm.venue, fm.date].filter(Boolean).join(' · ')) + '</p></div>' +
      '<button class="btn xs" data-act="photo-measure">' + T('열기', 'Open') + '</button></div>' +
    '<div style="border-top:1px solid var(--line2);margin:9px 0 2px"></div>' + rows +
    (fm.items.length > 12 ? '<p class="note-line" style="margin-top:6px">' + T('외 ', 'and ') + (fm.items.length - 12) + T('건', ' more') + '</p>' : '') +
    '<p class="note-line" style="margin-top:6px">' + T('사진 실측으로 잰 값입니다. 공연장 DB 값과 다르면 이 값을 확인한 뒤 쓰세요.',
      'Measured from photos — where it differs from the venue DB, check before use.') + '</p></div>';
}


/* ═══════════════════════════════════════════════════════════════
   W Stage Meet 최근 회의 → 무대 비품(structuredStage) 한 번에 가져오기
   ─────────────────────────────────────────────────────────────
   같은 도메인(w-artsound-lab.github.io)이라 W Stage Meet 이 저장한
   localStorage(wsm_state_v1)를 그대로 읽는다. 회의에서 정리한 무대 비품
   (덧마루·보면대·의자·반사판·스크린·피아노 …)을 1단계 보유 자재로 넣고,
   규격이 있으면 실제 치수로, 없으면 비품 기본 규격으로 채운다.
   ═══════════════════════════════════════════════════════════════ */
const WSM_KEY = 'wsm_state_v1';
function wsmState() {
  try { const d = JSON.parse(localStorage.getItem(WSM_KEY) || 'null'); return (d && Array.isArray(d.shows)) ? d : null; } catch (e) { return null; }
}
/* structuredStage 는 회의 앱이 어디에 담아 두어도 읽도록 — 배열 또는 {items:[…]} */
function wsmStructOf(show) {
  const cand = [show && show.structuredStage,
    show && show.parts && show.parts.stage && show.parts.stage.structuredStage,
    show && show.parts && show.parts.stage && show.parts.stage.structured,
    show && show.stage && show.stage.structuredStage,
    show && show.stage && show.stage.structured];
  for (let i = 0; i < cand.length; i++) {
    const c = cand[i];
    if (Array.isArray(c)) return c;
    if (c && Array.isArray(c.items)) return c.items;
    if (c && Array.isArray(c.fixtures)) return c.fixtures;
  }
  return [];
}
function wsmPick(o, keys) {
  for (let i = 0; i < keys.length; i++) { const v = o[keys[i]]; if (v != null && v !== '') return v; }
  return '';
}
function wsmMeetItem(raw) {
  if (raw == null) return null;
  if (typeof raw === 'string') raw = { name: raw };
  const name = String(wsmPick(raw, ['name', 'label', 'item', '품명', 'title']) || '').trim();
  if (!name) return null;
  const kind = fixKindOf(name) || 'other';
  const def = FIX_KIND[kind] || FIX_KIND.other;
  const qty = Math.max(1, Math.round(num(wsmPick(raw, ['qty', 'count', 'quantity', 'ea', '수량']), 1) || 1));
  const w = fixM(wsmPick(raw, ['w', 'width', 'W', '가로'])) || def.w;
  const d = fixM(wsmPick(raw, ['d', 'depth', 'D', '세로', '깊이'])) || def.d;
  const h = fixM(wsmPick(raw, ['h', 'height', 'H', '높이'])) || def.h;
  return { name: name, kind: kind, qty: qty, w: w, d: d, h: h,
    note: String(wsmPick(raw, ['note', 'memo', '비고', 'remark']) || '').trim() };
}
function wsmMeetings() {
  const st = wsmState();
  if (!st) return [];
  const rows = st.shows.slice().sort((a, b) => (num(b.updatedAt) || 0) - (num(a.updatedAt) || 0) ||
    String(b.date || '').localeCompare(String(a.date || '')));
  return rows.slice(0, 5).map(sh => {
    const raw = wsmStructOf(sh);
    const items = raw.map(wsmMeetItem).filter(Boolean);
    const mt = sh.meeting || {};
    return {
      id: sh.id || '', title: String(sh.title || '').trim(),
      date: String(mt.date || sh.date || '').slice(0, 10),
      place: String(mt.place || sh.venue || '').trim(),
      hall: String(sh.hall || '').trim(),
      items: items
    };
  }).filter(m => m.title || m.items.length);
}
function wsmImportInto(p, meet) {
  if (!p || !meet) return 0;
  const st = p.stage;
  let added = 0;
  (meet.items || []).forEach(it => {
    const exist = st.items.find(x => normName(x.name) === normName(it.name));
    if (exist) { exist.qty = num(exist.qty, 1) + it.qty; added++; return; }
    st.items.push({ id: uid('it'), cat: fixCatOf(it.kind), sub: it.kind, name: it.name,
      w: it.w, d: it.d, h: it.h, weight: 0, qty: it.qty,
      flameNo: '', flameUntil: '', note: it.note || (T('회의 ', 'Meeting ') + (meet.date || '')) });
    added++;
  });
  save(true);
  return added;
}
function meetRowHTML(m, i, inModal) {
  const n = m.items.length;
  const meta = [m.date, m.place].filter(Boolean).join(' · ') || T('회의록', 'Minutes');
  return '<div class="li"><span class="pdot" style="--c:var(--stage)"></span>' +
    '<span class="nm"><b>' + esc(m.title || T('이름 없는 회의', 'Untitled meeting')) + '</b>' +
      '<span>' + esc(meta) + '</span></span>' +
    (n ? '<span class="badge gold">' + T('무대 비품 ', 'Fixtures ') + n + '</span>' : '<span class="badge">' + T('비품 없음', 'No fixtures') + '</span>') +
    (inModal
      ? '<button class="btn xs" data-act="meet-pick" data-i="' + i + '">' + T('가져오기', 'Use') + '</button>'
      : '<button class="btn xs" data-act="meet-import" data-i="' + i + '" data-mode="new">' + T('새 공연', 'New show') + '</button>' +
        (P() ? '<button class="btn xs" data-act="meet-import" data-i="' + i + '" data-mode="cur"' + (n ? '' : ' disabled') + '>' + T('현재 공연에', 'Into the open show') + '</button>' : '')) +
    '</div>';
}
function meetCardHTML() {
  const rows = wsmMeetings();
  const body = rows.length
    ? rows.map((m, i) => meetRowHTML(m, i)).join('')
    : '<p class="hint">' + T('W Stage Meet에서 회의록을 저장하면 최근 5개가 여기에 뜹니다. 무대 파트에 적은 덧마루·보면대·의자·반사판·스크린·피아노가 비품 목록으로 들어옵니다.',
        'Meetings saved in W Stage Meet appear here (last five). What the stage part lists — decks, music stands, chairs, shells, screens, pianos — comes in as fixtures.') + '</p>';
  return '<div class="card"><div class="row" style="gap:8px;align-items:flex-start">' +
      '<span class="pdot" style="--c:var(--stage);margin-top:5px"></span>' +
      '<div class="grow"><h3>W Stage Meet · ' + T('최근 회의', 'Recent meetings') + '</h3>' +
        '<p class="hint" style="margin-top:3px">' + T('회의에서 정리한 무대 비품을 그대로 가져옵니다.', 'Brings the stage fixtures agreed in the meeting.') + '</p></div></div>' +
    (rows.length ? '<div style="border-top:1px solid var(--line2);margin:9px 0 2px"></div>' : '') + body +
    '<div class="row wrap-r" style="gap:8px;margin-top:9px">' +
      '<button class="btn sm" data-act="meet-json">' + T('회의 결과 .json 불러오기', 'Import minutes .json') + '</button>' +
    '</div></div>';
}
function meetImport(i, mode) {
  const m = wsmMeetings()[i];
  if (!m) return;
  if (mode === 'cur' && P()) {
    const n = wsmImportInto(P(), m);
    save(); closeModal(); closeSheet(); render();
    toast((m.title || '') + T(' — 무대 비품 ' + n + '종을 이 공연에 넣었습니다', ' — ' + n + ' fixtures added to this show'));
    go('s1'); return;
  }
  const p = blankProject(m.title || T('회의에서 만든 공연', 'Show from meeting'));
  p.date = m.date || '';
  p.venue.name = m.place || '';
  p.venue.hall = m.hall || '';
  p.stage.venuePreset.name = p.venue.name;
  const n = wsmImportInto(p, m);
  DB.projects[p.id] = p; DB.order.unshift(p.id); DB.cur = p.id;
  save(true); closeModal(); closeSheet(); go('s1');
  toast(n ? T('회의에서 공연을 만들었습니다 · 무대 비품 ' + n + '종', 'Show created from the meeting · ' + n + ' fixtures')
          : T('회의에서 공연을 만들었습니다. 무대 비품은 회의 앱에서 무대 항목을 정리하면 함께 들어옵니다.',
              'Show created from the meeting. Stage fixtures come in once the stage items are structured in the meeting app.'));
}
function meetPickIntoModal(i) {
  const m = wsmMeetings()[i];
  if (!m) return;
  V.npMeet = m;
  const t = $('#npTitle'), d = $('#npDate'), v = $('#npVenue');
  if (t) t.value = m.title || '';
  if (d) d.value = m.date || '';
  if (v) v.value = m.place || '';
  $$('[data-act="meet-pick"]').forEach(b => b.classList.toggle('gold', +b.dataset.i === i));
  toast(T('무대 비품 ' + m.items.length + '종을 함께 가져옵니다', m.items.length + ' fixtures will come with it'));
}

function showHead(p) {
  const kp = p.kopis || {};
  return '<div class="card" style="margin-bottom:4px"><div class="row" style="gap:10px">' +
    '<span class="pdot" style="--c:var(--stage)"></span>' +
    '<div class="grow"><input class="field" style="height:32px;background:none;border:0;padding:0;text-align:left;font-size:15px;font-weight:900" value="' + esc(p.title) + '" placeholder="' + T('공연명 — KOPIS에서 찾기', 'Show title — search KOPIS') + '" data-wac="show" data-wac-use="show-meta" autocomplete="off" onchange="pset(\'title\',this.value)" />' +
      '<div class="row wrap-r" style="gap:6px;margin-top:4px">' +
        '<input class="field mono" style="height:28px;width:auto;padding:0 8px;font-size:11px;background:var(--panel2)" type="date" value="' + esc(p.date) + '" onchange="pset(\'date\',this.value)" />' +
        '<input class="field" style="height:28px;width:auto;min-width:118px;max-width:210px;padding:0 8px;font-size:11px;background:var(--panel2)" value="' + esc(p.venue.name) + '" placeholder="' + T('공연장 — 전국 목록에서 찾기', 'Venue — search list') + '" data-wac="venue" data-wac-use="venue-meta" autocomplete="off" onchange="pset(\'venue.name\',this.value)" />' +
        (p.venue.name ? '<button class="btn xs" data-act="vopen">' + T('공연장 자료', 'Venue data') + '</button>' : '') +
        (p.venue.hall ? '<span class="chip">' + esc(p.venue.hall) + '</span>' : '') +
        (kp.id ? '<a class="badge gold" style="height:22px;text-decoration:none" href="' + esc(kp.detail || ('https://kopis.or.kr/mob/db/pblprfrView.do?mt20Id=' + encodeURIComponent(kp.id))) + '" target="_blank" rel="noopener" title="' + T('KOPIS에서 이 공연 보기', 'This show on KOPIS') + '">KOPIS</a>' : '') +
        '<span class="note-line" id="saveFlag" style="opacity:.35;transition:opacity .2s">' + T('자동 저장', 'Auto-save') + '</span></div>' +
      (!p.title ? '<p class="note-line" style="margin-top:6px">' + T('공연명·공연장 이름 일부를 넣으면 KOPIS 공연 DB와 전국 공연장 목록에서 후보가 뜹니다.', 'Type part of a show or venue name to see candidates from the KOPIS show DB and the national venue list.') + '</p>' : '') +
    '</div>' +
    '<button class="btn xs" data-act="export-json">' + T('JSON', 'JSON') + '</button></div></div>';
}
function nf(path, label, val, unit) {
  return '<div><label class="lbl">' + label + '<span class="unit">' + unit + '</span></label>' +
    '<input class="field mono" data-path="' + path + '" type="number" step="0.1" inputmode="decimal" value="' + (val === 0 ? '' : val) + '" placeholder="0" onchange="sset(\'' + path + '\',this.value)" /></div>';
}
function battenTable(st) {
  const rows = st.battens.map((b, i) => {
    const load = hangWeight(b);
    const pct = b.swl > 0 ? (load / b.swl) * 100 : 0;
    const cls = pct > 100 ? 'bad' : pct >= 80 ? 'warn' : 'ok';
    return '<tr><td class="first num"><input class="cell-in" style="width:44px" type="number" value="' + b.no + '" onchange="bset(' + i + ',\'no\',this.value)" /></td>' +
      '<td class="col-name"><input class="cell-in txt" style="width:88px" value="' + esc(b.name) + '" onchange="bset(' + i + ',\'name\',this.value)" placeholder="' + T('바튼', 'Batten') + '" /></td>' +
      '<td><input class="cell-in" style="width:58px" type="number" step="0.1" value="' + (b.zl || '') + '" onchange="bset(' + i + ',\'zl\',this.value)" /></td>' +
      '<td><input class="cell-in" style="width:58px" type="number" step="0.1" value="' + (b.len || '') + '" onchange="bset(' + i + ',\'len\',this.value)" /></td>' +
      '<td><input class="cell-in" style="width:64px" type="number" value="' + (b.swl || '') + '" onchange="bset(' + i + ',\'swl\',this.value)" /></td>' +
      '<td class="col-drive"><input class="cell-in txt" style="width:74px" value="' + esc(b.drive) + '" onchange="bset(' + i + ',\'drive\',this.value)" placeholder="P(WW)" /></td>' +
      '<td><input class="cell-in" style="width:56px" type="number" step="0.1" value="' + (b.trim || '') + '" onchange="bset(' + i + ',\'trim\',this.value)" /></td>' +
      '<td class="num"><span class="chip ' + cls + '"><b>' + fmt(pct, 0) + '%</b></span></td>' +
      '<td><button class="del" data-act="bdel" data-i="' + i + '" aria-label="' + T('삭제', 'Delete') + '">✕</button></td></tr>';
  }).join('');
  return '<div class="tbl-scroll"><table class="tbl"><thead><tr>' +
    '<th class="first">No</th><th class="col-name">' + T('이름', 'Name') + '</th><th>ZL<span class="unit">m</span></th><th>' + T('길이', 'Len') + '<span class="unit">m</span></th>' +
    '<th>S.W.L.<span class="unit">kg</span></th><th class="col-drive">' + T('구동', 'Drive') + '</th><th>' + T('트림', 'Trim') + '<span class="unit">m</span></th><th>' + T('하중', 'Load') + '</th><th></th></tr></thead>' +
    '<tbody>' + rows + '</tbody></table></div>' +
    '<p class="note-line" style="padding:6px 2px 0">' + T('ZL = 프로시니엄(영점선)에서 무대 쪽으로 잰 중심 위치. 구동 예: P(W) 수동, P(CW) 카운터웨이트, P(WW) 전동.', 'ZL = centre-line distance from the proscenium towards upstage. Drive: P(W) manual, P(CW) counterweight, P(WW) motorised.') + '</p>';
}
function itemList(st) {
  const cats = { mask: [T('막', 'Mask'), 'var(--stage)'], riser: [T('라이저', 'Riser'), 'var(--cyan)'], fixture: [T('무대 비품', 'Fixture'), 'var(--fix)'], prop: [T('대도구', 'Prop'), 'var(--light)'], rigging: [T('리깅', 'Rigging'), 'var(--house)'], other: [T('기타', 'Other'), 'var(--muted)'] };
  return '<div class="card" style="padding:6px 14px">' + st.items.map((it, i) => {
    const c = cats[it.cat] || cats.other;
    const dims = [it.w, it.d, it.h].filter(x => x).join(' × ');
    const flame = it.cat === 'mask' && it.flameUntil ? flameFlag(it.flameUntil, P().date) : '';
    const sub = it.cat === 'fixture' && it.sub && FIX_KIND[it.sub] ? fixSubLabel(it.sub) + ' · ' : '';
    return '<div class="li"><span class="pdot" style="--c:' + c[1] + '"></span>' +
      '<span class="nm"><b>' + esc(it.name || T('이름 없음', 'Untitled')) + '</b>' +
      '<span>' + esc(sub + c[0]) + (dims ? ' · ' + dims + 'm' : '') + (it.weight ? ' · ' + fmt(it.weight) + 'kg' : '') + (it.qty ? ' · ×' + it.qty : '') + '</span></span>' +
      flame + '<button class="del" data-act="idel" data-i="' + i + '" aria-label="' + T('삭제', 'Delete') + '">✕</button></div>';
  }).join('') + '</div>';
}
function flameFlag(until, showDate) {
  if (!until) return '';
  const t = new Date(until + 'T23:59:59').getTime();
  const ref = showDate ? new Date(showDate + 'T00:00:00').getTime() : Date.now();
  const days = Math.round((t - ref) / 86400000);
  if (!isFinite(days)) return '';
  if (days < 0) return '<span class="chip bad" style="margin-right:6px">' + T('만료', 'Expired') + '</span>';
  if (days <= 30) return '<span class="chip warn" style="margin-right:6px">D-' + days + '</span>';
  return '';
}
function hangWeight(b) {
  return (b.hang || []).reduce((s, h) => s + num(h.weight) * (num(h.qty, 1) || 1), 0);
}

/* ── 2단계 · 도면 & 대조 ──────────────────────────────── */
function viewS2() {
  const p = P(), st = p.stage, base = st.base;
  const cmp = compareReqs(p);
  return '<div class="page">' + showHead(p) +
    '<div class="sec-t"><h2>' + T('도면 불러오기', 'BASE DRAWING') + '</h2><span class="line"></span></div>' +
    '<div class="card">' +
      '<div class="row wrap-r" style="gap:8px">' +
        '<button class="btn sm primary" data-act="pick-drawing">' + T('도면 파일 선택', 'Choose drawing') + '</button>' +
        '<button class="btn sm" data-act="go" data-v="s4">' + T('4단계에서 축척 맞추기', 'Calibrate in step 4') + '</button></div>' +
      '<button class="dz" type="button" id="dz" data-act="pick-drawing">' +
        '<b>' + T('도면 파일을 이리로 끌어다 놓기', 'Drop a drawing file here') + '</b>' +
        '<span>' + T('또는 눌러서 고르기 · PDF · PNG/JPG · DXF · DWG', 'or tap to choose · PDF · PNG/JPG · DXF · DWG') + '</span></button>' +
      '<p class="note-line" style="margin-top:8px">' + T('PDF · PNG/JPG · DXF · DWG. DWG는 브라우저에서 직접 읽습니다 — 아주 새로운 버전이나 특수 객체는 캐드에서 DXF·PDF로 저장해 올리면 확실합니다. 불러온 도면은 4단계 캔버스의 밑그림이 됩니다.',
        'PDF, PNG/JPG, DXF and DWG. DWG is read in the browser; for very new versions or special objects, save it as DXF or PDF in the CAD program first. The file becomes the base layer of the step 4 canvas.') + '</p>' +
      (V.dwgMsg ? '<div class="banner warn" style="margin-top:8px"><span class="bar"></span><span class="t"><b>' + esc(V.dwgMsg.name || 'DWG') + '</b><br>' +
        (V.dwgMsg.net
          ? T('도면 엔진을 내려받지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도하거나, 캐드에서 DXF 또는 PDF로 저장해 올려 주세요.', 'The drawing engine could not be downloaded. Check the connection and try again, or save the file as DXF or PDF in the CAD program.')
          : T('이 .dwg 파일의 일부 버전/객체는 브라우저에서 직접 열리지 않습니다. 캐드에서 DXF 또는 PDF로 저장해 올려 주세요.', 'Some versions or objects in this .dwg cannot be opened in a browser. Save it as DXF or PDF in the CAD program.')) +
        '</span></div>' : '') +
      (base && base.kind !== 'none' ? '<div class="li" style="margin-top:6px"><span class="pdot"></span><span class="nm"><b>' + esc(base.name || T('밑그림', 'Base drawing')) +
        '</b><span>' + (base.kind === 'dxf' ? 'DXF' : base.kind === 'dwg' ? 'DWG' : 'PDF/IMAGE') + ' · ' + (base.pxPerM ? fmt(base.pxPerM, 1) + ' px/m · ' + T('축척 완료', 'calibrated') : T('축척 필요', 'needs calibration')) +
        (base.date ? ' · ' + esc(base.date) : '') + '</span></span>' +
        '<button class="btn xs" data-act="base-remove">' + T('빼기', 'Remove') + '</button></div>' : '') +
    '</div>' +

    '<div class="sec-t"><h2>' + T('라이더 · 요구사항', 'RIDER · REQUIREMENTS') + '</h2><span class="line"></span><span class="cnt">' + p.reqs.length + '</span></div>' +
    (p.reqs.length ? reqTable(p, cmp) : '<div class="card"><p class="hint">' + T('외부팀 라이더의 요구를 한 줄씩 넣으면 보유 설비와 자동으로 대조합니다. (예: 3단 라이저 ×2, 배경막 14×7m)', 'Add each rider request and it is compared with your stock (e.g. 3-step riser ×2, backdrop 14×7 m).') + '</p></div>') +
    '<div class="row wrap-r" style="gap:8px;margin:8px 0 4px"><button class="btn sm" data-act="radd">' + T('요구 추가', 'Add request') + '</button></div>' +
    (cmp.rows.length ? cmpBanners(cmp) : '') +
    '<p class="note-line" style="padding:6px 4px 0">' + T('대체·부족 판정은 분류·이름·치수로만 합니다. 실제 대체 가능 여부는 담당자가 확인하세요.', 'Substitution and shortage are judged on category, name and size only — a person confirms what really works.') + '</p>' +
    '<div class="row" style="margin:16px 0 6px"><button class="btn sm" data-act="go" data-v="s1">← ' + T('1단계', 'Step 1') + '</button><span class="grow"></span>' +
      '<button class="btn primary sm" data-act="go" data-v="s3">' + T('3단계 · 시트·하중 →', 'To step 3 · sheets →') + '</button></div></div>';
}
function reqTable(p, cmp) {
  const cats = [['mask', T('막', 'Mask')], ['riser', T('라이저', 'Riser')], ['fixture', T('무대 비품', 'Fixture')], ['prop', T('대도구', 'Prop')], ['rigging', T('리깅', 'Rigging')], ['other', T('기타', 'Other')]];
  const rows = p.reqs.map((r, i) => {
    const res = cmp.rows[i] || { st: 'bad', note: '' };
    const cls = res.st === 'ok' ? 'ok' : res.st === 'sub' ? 'warn' : 'bad';
    const label = res.st === 'ok' ? T('충족', 'Met') : res.st === 'sub' ? T('대체', 'Sub') : T('부족', 'Short');
    return '<tr><td class="first"><button class="cat-btn" data-act="req-cat" data-i="' + i + '">' + esc((cats.find(c => c[0] === r.cat) || cats[0])[1]) + '</button></td>' +
      '<td><input class="cell-in txt" style="width:120px" value="' + esc(r.name) + '" onchange="rset(' + i + ',\'name\',this.value)" placeholder="" /></td>' +
      '<td><input class="cell-in" style="width:46px" type="number" value="' + (r.qty || 1) + '" onchange="rset(' + i + ',\'qty\',this.value)" /></td>' +
      '<td><input class="cell-in" style="width:50px" type="number" step="0.1" value="' + (r.w || '') + '" onchange="rset(' + i + ',\'w\',this.value)" /></td>' +
      '<td><input class="cell-in" style="width:50px" type="number" step="0.1" value="' + (r.d || '') + '" onchange="rset(' + i + ',\'d\',this.value)" /></td>' +
      '<td><input class="cell-in" style="width:50px" type="number" step="0.1" value="' + (r.h || '') + '" onchange="rset(' + i + ',\'h\',this.value)" /></td>' +
      '<td><input class="cell-in" style="width:58px" type="number" value="' + (r.weight || '') + '" onchange="rset(' + i + ',\'weight\',this.value)" /></td>' +
      '<td><span class="chip ' + cls + '">' + label + '</span><div class="match-note" title="' + esc(res.note || '') + '">' + esc(res.note || '') + '</div></td>' +
      '<td><button class="del" data-act="rdel" data-i="' + i + '" aria-label="' + T('삭제', 'Delete') + '">✕</button></td></tr>';
  }).join('');
  return '<div class="tbl-scroll"><table class="tbl"><thead><tr><th class="first">' + T('분류', 'Cat') + '</th><th>' + T('요구', 'Request') + '</th><th>' + T('수량', 'Qty') + '</th>' +
    '<th>W<span class="unit">m</span></th><th>D<span class="unit">m</span></th><th>H<span class="unit">m</span></th><th>' + T('중량', 'kg') + '</th><th>' + T('대조', 'Match') + '</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>';
}
function compareReqs(p) {
  const st = p.stage, v = st.venuePreset;
  const rows = [], bad = [], warn = [];
  (p.reqs || []).forEach(r => {
    const same = st.items.filter(it => it.cat === r.cat);
    const exact = same.filter(it => normName(it.name) === normName(r.name));
    let res = { st: 'bad', note: T('같은 분류의 보유 자재가 없습니다', 'Nothing in this category') };
    if (exact.length) {
      const have = exact.reduce((s, it) => s + num(it.qty, 1), 0);
      res = have >= num(r.qty, 1) ? { st: 'ok', note: T('보유 ', 'Have ') + have } : { st: 'bad', note: T('보유 ', 'Have ') + have + ' / ' + num(r.qty, 1) };
    } else if (same.length) {
      const cand = same.slice().sort((a, b) => dimScore(a, r) - dimScore(b, r))[0];
      const short = [];
      if (num(r.w) > num(cand.w) + 0.01) short.push('W ' + fmt(num(cand.w) - num(r.w), 1));
      if (num(r.h) > num(cand.h) + 0.01) short.push('H ' + fmt(num(cand.h) - num(r.h), 1));
      res = { st: short.length ? 'bad' : 'sub', note: cand.name + (short.length ? ' · ' + T('부족 ', 'short ') + short.join(' ') + 'm' : ' · ' + T('대체 가능', 'can substitute')) };
    }
    if (v.pw > 0 && num(r.w) > v.pw) { res.st = 'bad'; res.note = T('세트 ', 'Set ') + fmt(num(r.w), 1) + 'm > ' + T('프로시니엄 ', 'proscenium ') + fmt(v.pw, 1) + 'm'; }
    if (v.loadIn.doorW > 0 && (num(r.w) > v.loadIn.doorW || num(r.h) > v.loadIn.doorH) && num(r.w) > 0) {
      res.st = 'bad'; res.note = T('반입 불가 — 문 ', 'Cannot load in — door ') + fmt(v.loadIn.doorW, 1) + '×' + fmt(v.loadIn.doorH, 1) + 'm';
    }
    rows.push(res);
    if (res.st === 'bad') bad.push((r.name || T('요구', 'item')) + ' — ' + res.note);
    else if (res.st === 'sub') warn.push((r.name || T('요구', 'item')) + ' — ' + res.note);
  });
  return { rows: rows, bad: bad, warn: warn };
}
function dimScore(it, r) { return Math.abs(num(it.w) - num(r.w)) + Math.abs(num(it.h) - num(r.h)) + Math.abs(num(it.d) - num(r.d)); }
function normName(s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); }
function cmpBanners(cmp) {
  return (cmp.bad.length ? '<div class="banner bad"><span class="bar"></span><span class="t"><b>' + T('확인 필요 ', 'Check ') + cmp.bad.length + '</b><br>' + cmp.bad.slice(0, 4).map(esc).join('<br>') + '</span></div>' : '') +
    (cmp.warn.length ? '<div class="banner warn"><span class="bar"></span><span class="t"><b>' + T('대체 ', 'Substitute ') + cmp.warn.length + '</b><br>' + cmp.warn.slice(0, 4).map(esc).join('<br>') + '</span></div>' : '') +
    (!cmp.bad.length && !cmp.warn.length && cmp.rows.length ? '<div class="banner ok"><span class="bar"></span><span class="t">' + T('모든 요구가 보유 설비로 충족됩니다.', 'Every request is met from stock.') + '</span></div>' : '');
}

/* ── 값 반영 헬퍼 ─────────────────────────────────────── */
function pset(k, v) { const p = P(); if (!p) return; setPath(p, k, v); if (k === 'venue.name') p.stage.venuePreset.name = v; save(); render(); }
function sset(path, v) {
  const st = stage();
  let val = v;
  if (v === true || v === 'true') val = true;
  else if (v === false || v === 'false') val = false;
  else if (typeof v === 'string' && v !== '' && isFinite(Number(v))) val = Number(v);
  setPath(st, path, val); save(); render();
}
function bset(i, k, v) { const st = stage(); if (!st.battens[i]) return; st.battens[i][k] = (k === 'name' || k === 'drive') ? v : num(v); save(); render(); }
function rset(i, k, v) { const p = P(); if (!p.reqs[i]) return; p.reqs[i][k] = (k === 'name' || k === 'cat') ? v : num(v); save(); render(); }
function setPath(o, path, v) {
  const parts = path.split('.');
  let t = o;
  for (let i = 0; i < parts.length - 1; i++) { if (!t[parts[i]]) t[parts[i]] = {}; t = t[parts[i]]; }
  t[parts[parts.length - 1]] = v;
}

function reqCatSheet(i) {
  const p = P(), r = p.reqs[i]; if (!r) return;
  const cats = [['mask', T('막', 'Mask')], ['riser', T('라이저', 'Riser')], ['fixture', T('무대 비품', 'Fixture')], ['prop', T('대도구', 'Prop')], ['rigging', T('리깅', 'Rigging')], ['other', T('기타', 'Other')]];
  openSheet('<div class="grip"></div><h3>' + T('분류', 'Category') + '</h3>' +
    cats.map(c => '<button class="li" style="width:100%;text-align:left" data-act="req-cat-do" data-i="' + i + '" data-v="' + c[0] + '">' +
      '<span class="pdot"></span><span class="nm"><b>' + c[1] + '</b></span>' + (r.cat === c[0] ? '<span class="badge gold">✓</span>' : '') + '</button>').join('') +
    '<button class="close" data-act="close-sheet">' + T('닫기', 'Close') + '</button>');
}

/* ── 액션 ─────────────────────────────────────────────── */
document.addEventListener('click', ev => {
  const a = ev.target.closest('[data-act]');
  if (!a) return;
  const act = a.dataset.act;
  if (act === 'go') { go(a.dataset.v); return; }
  if (act === 'new') { newProject(); return; }
  if (act === 'open') { DB.cur = a.dataset.id; save(true); go('s1'); return; }
  if (act === 'del') { deleteProject(a.dataset.id); return; }
  if (act === 'del-do') {
    const id = a.dataset.id;
    delete DB.projects[id]; DB.order = DB.order.filter(x => x !== id);
    if (DB.cur === id) DB.cur = DB.order[0] || '';
    save(true); closeModal(); render(); toast(T('삭제했습니다.', 'Deleted.')); return;
  }
  if (act === 'np-create') { createProject(); return; }
  if (act === 'imp-home') { go('home'); return; }
  if (act === 'imp-venue') { impOpen('venue'); return; }
  if (act === 'imp-show') { impOpen('show'); return; }
  if (act === 'imp-tab') { impS().mode = a.dataset.v === 'show' ? 'show' : 'venue'; render(); return; }
  if (act === 'imp-find') { impFindVenue(); return; }
  if (act === 'imp-chip') { impS().q = a.dataset.v; impFindVenue(a.dataset.v); return; }
  if (act === 'imp-month') { impMonth(+a.dataset.v); return; }
  if (act === 'imp-past') { impS().pastShown = a.dataset.v === '1'; render(); return; }
  if (act === 'imp-pick') { impPickEvent(a.dataset.i); return; }
  if (act === 'imp-show-pick') { impPickShow(a.dataset.i); return; }
  if (act === 'imp-cand') { impByUrl(a.dataset.v); return; }
  if (act === 'imp-url') { impByUrl(($('#impUrl') || {}).value); return; }
  if (act === 'imp-showfind') { impFindShow(); return; }
  if (act === 'close-modal') { closeModal(); return; }
  if (act === 'close-sheet') { closeSheet(); return; }
  if (act === 'about') { closeSheet(); openAbout(); return; }
  if (act === 'install') { installApp(); return; }
  if (act === 'open-json') { closeSheet(); pickJson(); return; }
  if (act === 'export-json') { if (!shareGate('export')) return; closeSheet(); exportProject(); return; }
  if (act === 'vpick') { const it = (V.vres || [])[+a.dataset.i]; if (it) { wacPushRecent(it.name); venuePickApply(it); } return; }
  if (act === 'vopen') {
    const p = P();
    const nm = (p && p.venue.name) || '';
    if (nm && (!V.venuePick || normName(V.venuePick.name) !== normName(nm))) {
      V.venuePick = { name: nm, city: (p.venue.region || ''), url: '', source: (p.kopis && p.kopis.id) ? 'kopis' : 'search' };
    }
    location.hash = '#/venue';
    return;
  }
  if (act === 'vspec') { vSpecAuto(true); return; }
  if (act === 'vspec-fixtures') {
    if (V.vspecFix) fixPreviewItems(V.vspecFix.items, { via: 'page', name: V.vspecFix.src || '' });
    return;
  }
  if (act === 'photo-measure') { pmOpen(); return; }
  if (act === 'meet-import') { meetImport(+a.dataset.i, a.dataset.mode || 'new'); return; }
  if (act === 'meet-pick') { meetPickIntoModal(+a.dataset.i); return; }
  if (act === 'meet-json') { closeSheet(); pickJson(); return; }
  if (act === 'vset-ref' || act === 'ref-preset') { refPresetSheet(); return; }
  if (act === 'vset-apply') { venueApply(); return; }
  if (act === 'ref-apply') { applyRefPreset(a.dataset.v); return; }
  if (act === 'vapply-do') { venueApplyDo(); return; }
  if (act === 'badd') { addBatten(); return; }
  if (act === 'bgen') { genBattens(); return; }
  if (act === 'bdel') { const st = stage(); st.battens.splice(+a.dataset.i, 1); save(); render(); return; }
  if (act === 'iadd') { addItemSheet(); return; }
  if (act === 'idel') { const st = stage(); st.items.splice(+a.dataset.i, 1); save(); render(); return; }
  if (act === 'ido') { itemAddDo(); return; }
  if (act === 'items-csv') { exportItemsCsv(); return; }
  if (act === 'items-import') { importItemsCsv(); return; }
  if (act === 'radd') { addReq(); return; }
  if (act === 'req-cat') { reqCatSheet(+a.dataset.i); return; }
  if (act === 'req-cat-do') {
    const p = P(); const r = p.reqs[+a.dataset.i];
    if (r) { r.cat = a.dataset.v; save(); closeSheet(); render(); }
    return;
  }
  if (act === 'rdel') { P().reqs.splice(+a.dataset.i, 1); save(); render(); return; }
  if (act === 'rdo') { reqAddDo(); return; }
  if (act === 'pick-drawing') { pickDrawing(); return; }
  if (act === 'fix-import') { fixImportSheet(); return; }
  if (act === 'fix-url-go') { fixFromUrl(); return; }
  if (act === 'fix-paste-go') { fixFromPaste(); return; }
  if (act === 'fix-file') { fixPickFile(); return; }
  if (act === 'fix-again') { fixImportSheet(); return; }
  if (act === 'fix-all') {
    if (V.fix) { const on = a.dataset.v === '1'; V.fix.rows.forEach(r => { r.on = on; }); fixPreviewSheet(); }
    return;
  }
  if (act === 'fix-do') { fixDoRegister(); return; }
  if (act === 'fix-db') { fixDbSheet(); return; }
  if (act === 'fix-db-load') { fixDbLoad(a.dataset.k); return; }
  if (act === 'fix-db-del') { fixDbDelete(a.dataset.k); return; }
  if (act === 'fix-db-save') {
    const venue = (stage().venuePreset.name || (P() && P().venue.name) || '').trim();
    if (!venue) { toast(T('먼저 공연장 이름을 넣어 주세요.', 'Enter the venue name first.')); return; }
    venStockSave(venue, stage().items); closeSheet(); render();
    toast(T(venue + ' 비품을 저장했습니다', 'Saved fixtures for ' + venue)); return;
  }
  if (act === 'stock-toggle') { V.stockOpen = !V.stockOpen; paintCanvas(); return; }
  if (act === 'base-remove') { stage().base = blankStage().base; save(); render(); return; }
});

document.addEventListener('change', ev => {
  const sel = ev.target.closest('[data-req-cat]');
  if (sel) { const i = +sel.dataset.reqCat; const p = P(); if (p && p.reqs[i]) { p.reqs[i].cat = sel.value; save(); render(); } }
  const on = ev.target.closest('[data-fix-on]');
  if (on && V.fix) {
    const r = V.fix.rows[+on.dataset.fixOn];
    if (r) { r.on = on.checked; const n = V.fix.rows.filter(x => x.on).length; const el = $('.fix-bar .note-line'); if (el) el.textContent = T('선택 ', 'selected ') + n; }
    return;
  }
  const q = ev.target.closest('[data-fix-qty]');
  if (q && V.fix) {
    const r = V.fix.rows[+q.dataset.fixQty];
    if (r) r.qty = Math.max(1, Math.round(num(q.value, 1)));
    return;
  }
});

$('#btnLang').addEventListener('click', () => setLang(document.documentElement.lang === 'en' ? 'ko' : 'en'));
$('#btnTheme').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'));
$('#btnMenu').addEventListener('click', openMenu);
$('#footAbout').addEventListener('click', openAbout);
$('#scrim').addEventListener('click', () => { closeCdd(); closeSheet(); });
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') { if (cddOpen) { closeCdd(); return; } closeTop(); }
});
window.addEventListener('hashchange', render);
window.addEventListener('resize', () => { if (location.hash.indexOf('#/s4') === 0) mountCanvas(); });

/* ── 설치 ─────────────────────────────────────────────── */
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); deferredPrompt = ev; });
function installApp() {
  closeSheet();
  if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; return; }
  openModal('<h3>' + T('앱 설치', 'Install') + '</h3>' +
    '<p class="sub">' + T('브라우저 메뉴에서 [홈 화면에 추가]를 고르면 주소창 없이 앱처럼 열립니다.', 'Choose “Add to Home screen” in the browser menu to open it like an app.') + '</p>' +
    '<button class="btn primary wide" data-act="close-modal">' + T('확인', 'Got it') + '</button>');
}
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js?v=1').catch(() => {}); });
}

/* ── JSON 내보내기·불러오기 ─────────────────────────────── */
function download(name, text, mime) {
  const blob = new Blob([text], { type: mime || 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
}
function projectJSON(p) {
  return JSON.stringify({
    type: 'w_artsound_project', app: 'w-stage-plot',
    savedAt: new Date().toISOString(),
    project: {
      id: p.id, title: p.title, date: p.date, venue: p.venue, designer: p.designer,
      stage: p.stage, checks: [], notes: []
    },
    inventory: (p.stage.items || []).map(i => ({ ...i, house: false }))
  }, null, 2);
}
/* 로그인 전에는 저장·공유 같은 '행동'에서만 로그인을 권한다 (구경은 자유) */
function shareGate(reason) {
  try { if (window.WALShare && WALShare.requireLogin) return WALShare.requireLogin(reason || 'save'); } catch (e) {}
  return true;
}

function exportProject() {
  const p = P(); if (!p) { toast(T('공연이 없습니다.', 'No show yet.')); return; }
  const name = (p.title || 'w-stage-plot').replace(/[\\/:*?"<>|]/g, '_');
  download(name + '.wstage.json', projectJSON(p));
  toast(T('프로젝트 JSON을 내려받았습니다.', 'Project JSON downloaded.'));
}
function pickJson() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => { const f = inp.files[0]; if (f) importJsonFile(f); };
  inp.click();
}
function importJsonFile(f) {
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const j = JSON.parse(rd.result);
      const pj = j.project || j;
      if (!pj || typeof pj !== 'object') throw new Error('bad');
      const p = blankProject(pj.title || '');
      p.id = pj.id || p.id;
      p.title = pj.title || p.title; p.date = pj.date || '';
      p.designer = pj.designer || '';
      if (typeof pj.venue === 'string') p.venue = { name: pj.venue, region: '', spec: {}, source: {} };
      else if (pj.venue) p.venue = pj.venue;
      if (pj.stage) p.stage = Object.assign(blankStage(), pj.stage);
      if (pj.reqs) p.reqs = pj.reqs;
      if (Array.isArray(j.inventory) && j.inventory.length) p.stage.items = Object.assign(p.stage.items || [], j.inventory);
      DB.projects[p.id] = p; DB.order = [p.id].concat(DB.order.filter(x => x !== p.id)); DB.cur = p.id;
      save(true); go('s1');
      toast(T('프로젝트를 불러왔습니다.', 'Project imported.'));
    } catch (e) { toast(T('이 파일은 열 수 없습니다. w_artsound_project JSON인지 확인하세요.', 'Cannot open this file — check it is w_artsound_project JSON.')); }
  };
  rd.readAsText(f);
}

/* ── 공연장 세팅 · 참고값 ─────────────────────────────── */
function refPresetSheet() {
  openSheet('<div class="grip"></div><h3>' + T('참고값 — 실제 공연장 값이 아닙니다', 'Reference values — not a real venue') + '</h3>' +
    '<p class="sub">' + T('규격을 아직 못 받았을 때 캔버스와 표를 먼저 세워 보는 용도입니다. 대관 안내서를 받으면 반드시 바꾸세요.',
      'Use these to stand up the canvas and sheets before the real spec arrives. Replace them once you have the rental guide.') + '</p>' +
    VENUE_REF.map(r => '<button class="btn" data-act="ref-apply" data-v="' + r.v + '" style="width:100%;height:auto;padding:12px;margin-bottom:8px;flex-direction:column;align-items:flex-start">' +
      '<span style="font-size:13px;font-weight:900">' + esc(T(r.ko, r.en)) + '</span>' +
      '<span class="note-line" style="margin-top:3px;font-weight:600">' + esc(r.s) + '</span></button>').join('') +
    '<button class="close" data-act="close-sheet">' + T('닫기', 'Close') + '</button>');
}
function applyRefPreset(v) {
  const r = VENUE_REF.find(x => x.v === v); if (!r) return;
  const st = stage(), d = r.d;
  const vp = st.venuePreset;
  vp.pw = d.pw; vp.ph = d.ph; vp.stageW = d.stageW; vp.stageD = d.stageD;
  vp.grid = d.grid; vp.floor = d.floor; vp.wings = { sl: d.wing, sr: d.wing };
  vp.pit.d = d.pit; vp.pit.has = d.pit > 0;
  vp.loadIn = { doorW: d.doorW, doorH: d.doorH };
  vp.battenLen = d.bl; vp.battenSWL = d.bswl;
  closeSheet();
  if (!st.battens.length) genBattens(false, 16, d.bl, d.bswl);
  save(); render();
  toast(T('참고값을 넣었습니다 — 실제 공연장 값으로 바꿔 주세요.', 'Reference values applied — replace them with the real venue values.'));
}
function venueApply() {
  const v = V.venuePick, sp = V.venueSpec || {};
  if (!v || !sp.date) return;
  const p = P();
  if (!p) { toast(T('먼저 공연을 만드세요.', 'Create a show first.')); return; }
  const vp = p.stage.venuePreset;
  const fill = [];
  const add = (label, cur, val, apply) => {
    if (val == null || val === '' || !isFinite(Number(val))) return;
    fill.push({ label: label, cur: cur, val: Number(val), skip: Number(cur) > 0, apply: apply });
  };
  add(T('프로시니엄 폭', 'Proscenium W'), vp.pw, sp.pw, () => { vp.pw = sp.pw; });
  add(T('개구 높이', 'Opening H'), vp.ph, sp.ph, () => { vp.ph = sp.ph; });
  add(T('무대 폭', 'Stage W'), vp.stageW, sp.stageW, () => { vp.stageW = sp.stageW; });
  add(T('무대 깊이', 'Stage D'), vp.stageD, sp.stageD, () => { vp.stageD = sp.stageD; });
  add(T('그리드', 'Grid'), vp.grid, sp.grid, () => { vp.grid = sp.grid; });
  add(T('바닥', 'Floor'), vp.floor, sp.floor, () => { vp.floor = sp.floor; });
  add(T('날개 SL', 'Wing SL'), vp.wings.sl, sp.wing, () => { vp.wings.sl = sp.wing; });
  add(T('날개 SR', 'Wing SR'), vp.wings.sr, sp.wing, () => { vp.wings.sr = sp.wing; });
  add(T('피트 깊이', 'Pit D'), vp.pit.d, sp.pit, () => { vp.pit.d = sp.pit; vp.pit.has = Number(sp.pit) > 0; });
  add(T('반입구 폭', 'Load-in W'), vp.loadIn.doorW, sp.doorW, () => { vp.loadIn.doorW = sp.doorW; });
  add(T('반입구 높이', 'Load-in H'), vp.loadIn.doorH, sp.doorH, () => { vp.loadIn.doorH = sp.doorH; });
  const mayBattens = p.stage.battens.length === 0 && Number(sp.bNo) > 0;
  const nNew = fill.filter(f => !f.skip).length;
  openModal('<h3>' + T('내 공연에 세팅', 'Set into my show') + '</h3>' +
    '<p class="sub">' + esc(v.name) + ' · ' + T('기준일 ', 'source ') + esc(sp.date) + '</p>' +
    '<div class="row wrap-r" style="gap:6px;margin-bottom:10px"><span class="chip ok">' + T('채울 항목 ', 'fill ') + '<b>' + nNew + '</b></span>' +
      '<span class="chip">' + T('이미 값이 있어 건너뜀 ', 'skip ') + '<b>' + (fill.length - nNew) + '</b></span>' +
      (mayBattens ? '<span class="chip">' + T('바튼 ', 'battens ') + '<b>' + sp.bNo + '</b></span>' : '') + '</div>' +
    fill.map(f => '<div class="li" style="padding:7px 0"><span class="nm"><b>' + esc(f.label) + '</b><span>' +
      (f.skip ? T('기존 ', 'existing ') + fmt(f.cur, 2) + ' → ' : '') + fmt(f.val, 2) + '</span></span>' +
      (f.skip ? '<span class="badge">' + T('건너뜀', 'skip') + '</span>' : '<span class="badge gold">' + T('채움', 'fill') + '</span>') + '</div>').join('') +
    '<p class="note-line" style="margin-top:8px">' + T('기존 값은 [적용]을 누를 때만 바뀝니다. 되돌리기는 적용 직전 한 번 제공됩니다.',
      'Existing values change only when you press Apply; one undo is kept from just before.') + '</p>' +
    '<div class="row" style="margin-top:12px"><button class="btn ghost sm" data-act="close-modal">' + T('취소', 'Cancel') + '</button><span class="grow"></span>' +
      '<button class="btn primary sm" data-act="vapply-do">' + T('적용', 'Apply') + '</button></div>');
  window.__vApply = { v: v, sp: sp, fill: fill, mayBattens: mayBattens };
}
function venueApplyDo() {
  const job = window.__vApply; if (!job) return;
  const p = P(), st = p.stage, vp = st.venuePreset;
  job.fill.forEach(f => { if (!f.skip) f.apply(); });
  vp.name = job.v.name;
  p.venue = { name: job.v.name, region: job.v.city || '', type: 'proscenium',
    spec: { pw: vp.pw, ph: vp.ph, depth: vp.stageD, grid: vp.grid, pit: vp.pit.has },
    source: { db: 'kocacadb', url: 'https://www.kocacadb.or.kr/', capturedAt: job.sp.date, verified: 'manual' } };
  if (job.mayBattens) {
    const n = Math.round(Number(job.sp.bNo)), gap = Number(job.sp.bGap) || 0;
    genBattens(true, n, Number(job.sp.bLen) || vp.stageW, Number(job.sp.bSwl) || 0, gap);
  }
  closeModal(); save(); go('s1');
  toast(T('세팅했습니다. 값은 대관 안내서와 대조해 확정하세요.', 'Set. Confirm each value against the rental guide.'));
}
function genBattens(force, n, len, swl, gap) {
  const st = stage();
  if (st.battens.length && !force) return;
  n = Math.round(Number(n) || 12); n = clamp(n, 1, 60);
  const L = Number(len) || st.venuePreset.stageW || 14;
  const S = Number(swl) || st.venuePreset.battenSWL || 300;
  let g = Number(gap);
  if (!g) {
    /* 무대 깊이 안에 고르게 — 첫 본 1.0m, 마지막 본이 무대 끝에 오도록 */
    const d = st.venuePreset.stageD || 10;
    g = n > 1 ? +(Math.max(0.3, (d - 1) / (n - 1))).toFixed(2) : 0;
  }
  st.battens = [];
  for (let i = 0; i < n; i++) {
    st.battens.push({ id: uid('b'), no: i + 1, name: T('장치봉 ', 'Batten ') + (i + 1), zl: +(1 + i * g).toFixed(2),
      len: L, swl: S, drive: 'P(WW)', speed: '', trim: 0, hang: [] });
  }
  save(); render();
}
function addBatten() {
  const st = stage(), last = st.battens[st.battens.length - 1];
  const no = last ? Number(last.no) + 1 : 1;
  st.battens.push({ id: uid('b'), no: no, name: T('장치봉 ', 'Batten ') + no,
    zl: last ? +(Number(last.zl) + 1.2).toFixed(2) : 1,
    len: last ? last.len : (st.venuePreset.stageW || 14), swl: last ? last.swl : (st.venuePreset.battenSWL || 300),
    drive: 'P(WW)', speed: '', trim: 0, hang: [] });
  save(); render();
}
function itemCatOpts() {
  return [{ v: 'mask', l: T('막', 'Mask') }, { v: 'riser', l: T('라이저', 'Riser') }, { v: 'fixture', l: T('무대 비품', 'Stage fixture') },
    { v: 'prop', l: T('대도구', 'Prop') }, { v: 'rigging', l: T('리깅', 'Rigging') }, { v: 'other', l: T('기타', 'Other') }];
}
function fixSubOpts() {
  return ['stand', 'chair', 'podium', 'piano', 'steps', 'floor', 'barrier', 'screen', 'shell', 'other'].map(k => ({ v: k, l: fixSubLabel(k) }));
}
function addItemSheet() {
  openSheet('<div class="grip"></div><h3>' + T('보유 자재 추가', 'Add item') + '</h3>' +
    '<label class="lbl">' + T('분류', 'Category') + '</label>' +
    cdd('icat', 'mask', itemCatOpts()) +
    '<label class="lbl" style="margin-top:10px">' + T('무대 비품 종류', 'Fixture kind') + '</label>' +
    cdd('isub', 'stand', fixSubOpts()) +
    '<label class="lbl" style="margin-top:10px">' + T('품명', 'Name') + '</label><input class="field" id="iname" placeholder="" />' +
    '<div class="fgrid g3" style="margin-top:10px"><div><label class="lbl">W<span class="unit">m</span></label><input class="field mono" id="iw" type="number" step="0.1" /></div>' +
      '<div><label class="lbl">D<span class="unit">m</span></label><input class="field mono" id="idn" type="number" step="0.1" /></div>' +
      '<div><label class="lbl">H<span class="unit">m</span></label><input class="field mono" id="ih" type="number" step="0.1" /></div></div>' +
    '<div class="fgrid" style="margin-top:10px"><div><label class="lbl">' + T('중량', 'Weight') + '<span class="unit">kg</span></label><input class="field mono" id="iwt" type="number" /></div>' +
      '<div><label class="lbl">' + T('수량', 'Qty') + '</label><input class="field mono" id="iqty" type="number" value="1" /></div></div>' +
    '<div class="fgrid" style="margin-top:10px"><div><label class="lbl">' + T('방염증서', 'Flame cert') + '</label><input class="field" id="ifl" placeholder="" /></div>' +
      '<div><label class="lbl">' + T('유효기간', 'Valid until') + '</label><input class="field" id="iflu" type="date" /></div></div>' +
    '<div class="row" style="margin-top:14px"><button class="btn sm ghost" data-act="close-sheet">' + T('취소', 'Cancel') + '</button><span class="grow"></span>' +
      '<button class="btn primary sm" data-act="ido">' + T('추가', 'Add') + '</button></div>', function () {
      V.newItemCat = 'mask';
      V.newItemSub = 'stand';
      window.__cddOpts = window.__cddOpts || {};
      window.__cddOpts.icat = itemCatOpts();
      window.__cddOpts.isub = fixSubOpts();
      window.__cddPick = window.__cddPick || {};
      window.__cddPick.icat = function (v) {
        V.newItemCat = v;
        const el = document.querySelector('[data-cdd="icat"] .cdd-btn .v');
        const lbl = (itemCatOpts().find(o => o.v === v) || {}).l || '';
        if (el) { el.textContent = lbl; el.classList.remove('ph'); }
      };
      window.__cddPick.isub = function (v) {
        V.newItemSub = v;
        const el = document.querySelector('[data-cdd="isub"] .cdd-btn .v');
        if (el) { el.textContent = fixSubLabel(v); el.classList.remove('ph'); }
      };
      cddBind($('#sheetHost'));
    });
}
function itemAddDo() {
  const st = stage();
  const it = { id: uid('it'), cat: V.newItemCat || 'mask', sub: V.newItemCat === 'fixture' ? (V.newItemSub || 'other') : '', name: $('#iname').value.trim(),
    w: num($('#iw').value), d: num($('#idn').value), h: num($('#ih').value),
    weight: num($('#iwt').value), qty: num($('#iqty').value, 1) || 1,
    flameNo: $('#ifl').value.trim(), flameUntil: $('#iflu').value || '' };
  if (!it.name) { toast(T('품명을 넣어 주세요.', 'Give it a name.')); return; }
  st.items.push(it); save(); closeSheet(); render();
}
function addReq() {
  openSheet('<div class="grip"></div><h3>' + T('라이더 요구 추가', 'Add rider request') + '</h3>' +
    '<label class="lbl">' + T('분류', 'Category') + '</label>' +
    cdd('rcat', 'riser', itemCatOpts()) +
    '<label class="lbl" style="margin-top:10px">' + T('품명', 'Name') + '</label><input class="field" id="rname" placeholder="" />' +
    '<div class="fgrid g3" style="margin-top:10px"><div><label class="lbl">W<span class="unit">m</span></label><input class="field mono" id="rw" type="number" step="0.1" /></div>' +
      '<div><label class="lbl">D<span class="unit">m</span></label><input class="field mono" id="rd" type="number" step="0.1" /></div>' +
      '<div><label class="lbl">H<span class="unit">m</span></label><input class="field mono" id="rh" type="number" step="0.1" /></div></div>' +
    '<div class="fgrid" style="margin-top:10px"><div><label class="lbl">' + T('수량', 'Qty') + '</label><input class="field mono" id="rqty" type="number" value="1" /></div>' +
      '<div><label class="lbl">' + T('중량', 'Weight') + '<span class="unit">kg</span></label><input class="field mono" id="rwt" type="number" /></div></div>' +
    '<div class="row" style="margin-top:14px"><button class="btn sm ghost" data-act="close-sheet">' + T('취소', 'Cancel') + '</button><span class="grow"></span>' +
      '<button class="btn primary sm" data-act="rdo">' + T('추가', 'Add') + '</button></div>', function () {
      V.newReqCat = 'riser';
      window.__cddOpts = window.__cddOpts || {};
      window.__cddOpts.rcat = itemCatOpts();
      window.__cddPick = window.__cddPick || {};
      window.__cddPick.rcat = function (v) {
        V.newReqCat = v;
        const el = document.querySelector('[data-cdd="rcat"] .cdd-btn .v');
        const lbl = (itemCatOpts().find(o => o.v === v) || {}).l || '';
        if (el) { el.textContent = lbl; el.classList.remove('ph'); }
      };
      cddBind($('#sheetHost'));
    });
}
function reqAddDo() {
  const p = P();
  const r = { cat: V.newReqCat || 'riser', name: $('#rname').value.trim(), w: num($('#rw').value), d: num($('#rd').value),
    h: num($('#rh').value), qty: num($('#rqty').value, 1) || 1, weight: num($('#rwt').value) };
  if (!r.name) { toast(T('품명을 넣어 주세요.', 'Give it a name.')); return; }
  p.reqs.push(r); save(); closeSheet(); render();
}

/* ── 자재 CSV ─────────────────────────────────────────── */
function exportItemsCsv() {
  const st = stage();
  const head = '분류,품명,규격W,규격D,규격H,수량,중량kg,방염증서,방염만료,비품종류';
  const rows = st.items.map(i => [i.cat, i.name, i.w, i.d, i.h, i.qty, i.weight, i.flameNo || '', i.flameUntil || '', i.sub || '']
    .map(x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"').join(','));
  download('w-stage-plot-items.csv', '\ufeff' + head + '\n' + rows.join('\n'), 'text/csv');
}
function importItemsCsv() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.csv,text/csv';
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      const st = stage();
      const lines = String(rd.result).replace(/^\ufeff/, '').split(/\r?\n/).filter(Boolean);
      let n = 0;
      lines.slice(1).forEach(line => {
        const c = line.split(',').map(s => s.replace(/^"|"$/g, '').trim());
        if (!c[1]) return;
        st.items.push({ id: uid('it'), cat: c[0] || 'other', sub: c[9] || '', name: c[1], w: num(c[2]), d: num(c[3]), h: num(c[4]),
          qty: num(c[5], 1) || 1, weight: num(c[6]), flameNo: c[7] || '', flameUntil: c[8] || '' });
        n++;
      });
      save(); render(); toast(T(n + '개 자재를 넣었습니다.', n + ' items imported.'));
    };
    rd.readAsText(f);
  };
  inp.click();
}

/* ── 도면 파일 (PDF · 이미지 · DXF) ───────────────────── */
function pickDrawing() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.pdf,.png,.jpg,.jpeg,.dxf,.dwg';
  inp.onchange = () => { const f = inp.files[0]; if (f) loadDrawingFile(f); };
  inp.click();
}
function loadDrawingFile(f) {
  const name = f.name || 'drawing';
  const ext = (name.split('.').pop() || '').toLowerCase();
  V.dwgMsg = null;
  if (ext === 'dwg') {
    toast(dwgLib ? T('캐드 도면을 읽는 중…', 'Reading the DWG…')
      : T('캐드 도면을 읽는 중… (처음 한 번은 도면 엔진을 내려받아 조금 걸립니다)', 'Reading the DWG… (the first time also downloads the drawing engine)'));
    const rd = new FileReader();
    rd.onload = () => {
      dwgToImage(rd.result).then(res => {
        if (!res) throw new Error('empty');
        setBase('dwg', res.url, res.w, res.h, name);
      }).catch(err => {
        V.dwgMsg = { name: name, net: !!(err && err.code === 'net') };
        render();
        toast(V.dwgMsg.net ? T('도면 엔진을 내려받지 못했습니다. 인터넷 연결을 확인해 주세요.', 'Could not download the drawing engine — check the connection.')
          : T('이 .dwg 파일은 브라우저에서 열지 못했습니다. DXF 또는 PDF로 저장해 올려 주세요.', 'This .dwg could not be opened here — save it as DXF or PDF.'));
      });
    };
    rd.onerror = () => toast(T('파일을 읽지 못했습니다.', 'Could not read the file.'));
    rd.readAsArrayBuffer(f);
    return;
  }
  toast(T('도면을 읽는 중…', 'Reading the drawing…'));
  if (ext === 'dxf') {
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const res = dxfToImage(String(rd.result));
        if (!res) throw new Error('empty');
        setBase('dxf', res.url, res.w, res.h, name);
      } catch (e) { toast(T('DXF를 읽지 못했습니다. 다른 파일로 시도해 주세요.', 'Could not read this DXF — try another file.')); }
    };
    rd.readAsText(f); return;
  }
  if (ext === 'pdf') {
    pdfToImage(f).then(res => setBase('pdf', res.url, res.w, res.h, name))
      .catch(() => toast(T('PDF를 그리지 못했습니다. 온라인 상태에서 다시 시도하거나 PNG로 내보내 주세요.', 'Could not render the PDF — retry online or export it as PNG.')));
    return;
  }
  const rd = new FileReader();
  rd.onload = () => {
    const img = new Image();
    img.onload = () => {
      shrinkImage(rd.result, img.naturalWidth, img.naturalHeight).then(r => setBase('image', r.url, r.w, r.h, name));
    };
    img.onerror = () => toast(T('이미지를 열지 못했습니다.', 'Could not open this image.'));
    img.src = rd.result;
  };
  rd.readAsDataURL(f);
}
/* 큰 도면은 기기에 저장할 수 있게 긴 변 2400px로 줄인다 */
function shrinkImage(dataUrl, w, h) {
  const MAX = 2400;
  const scale = Math.min(1, MAX / Math.max(w, h));
  if (scale >= 1) return Promise.resolve({ url: dataUrl, w: w, h: h });
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const g = c.getContext('2d');
  try { g.imageSmoothingQuality = 'high'; } catch (e) {}
  return new Promise(res => {
    const img = new Image();
    img.onload = () => { g.drawImage(img, 0, 0, c.width, c.height); res({ url: c.toDataURL('image/png'), w: c.width, h: c.height }); };
    img.onerror = () => res({ url: dataUrl, w: w, h: h });
    img.src = dataUrl;
  });
}
function setBase(kind, url, w, h, name) {
  const st = stage(), v = st.venuePreset;
  const base = blankStage().base;
  base.kind = kind; base.url = url; base.w = w; base.h = h; base.name = name;
  /* 화면 안에 들어오게 먼저 놓는다 — 정확한 축척은 두 점으로 확정한다 */
  const spanX = (v.stageW || 14) + 2 * Math.max(v.wings.sl || 0, v.wings.sr || 0, 1.5) + 1;
  const spanY = (v.stageD || 10) + (v.pit.has ? (v.pit.d || 0) : 0) + 3;
  const ppm = (w > 0 && h > 0) ? Math.min(w / spanX, h / spanY) : 0;
  base.pxPerM = ppm;
  base.ox = -(w / Math.max(ppm, 0.001)) / 2;
  base.oy = (v.stageD || 10) + 1;
  st.base = base;
  save();
  go('s4');
  setTimeout(() => {
    V.calibMode = true; V.calib = []; V.tool = 'select'; render();
    toast(T('도면에서 아는 두 점을 차례로 누르세요.', 'Tap two points you know the distance between.'));
  }, 260);
}
function pdfToImage(f) {
  const load = () => new Promise((res, rej) => {
    if (window.pdfjsLib) return res();
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    s.onload = () => { try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; } catch (e) {} res(); };
    s.onerror = rej; document.head.appendChild(s);
  });
  return load().then(() => f.arrayBuffer()).then(buf => window.pdfjsLib.getDocument({ data: buf }).promise)
    .then(pdf => pdf.getPage(1)).then(page => {
      const vp = page.getViewport({ scale: 2 });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      return page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.then(() => ({ url: c.toDataURL('image/png'), w: c.width, h: c.height }));
    });
}
/* 최소 DXF 리더 — LINE · LWPOLYLINE · POLYLINE/VERTEX · CIRCLE · ARC */
function dxfToImage(text) {
  const L = text.split(/\r?\n/);
  const segs = [];
  let i = 0, inEnt = false, cur = null;
  while (i < L.length - 1) {
    const code = (L[i++] || '').trim();
    const val = (L[i++] || '').trim();
    if (code === '0' && val === 'SECTION') continue;
    if (code === '0' && val === 'ENDSEC') { inEnt = false; continue; }
    if (code === '2' && val === 'ENTITIES' && !inEnt) { inEnt = true; continue; }
    if (!inEnt) continue;
    if (code === '0') {
      if (cur && cur.pts && cur.pts.length > 1) segs.push(cur);
      if (val === 'LINE') cur = { t: 'line', p: {} };
      else if (val === 'LWPOLYLINE') cur = { t: 'lw', pts: [] };
      else if (val === 'POLYLINE') cur = { t: 'poly', pts: [] };
      else if (val === 'CIRCLE') cur = { t: 'circle', p: {} };
      else if (val === 'ARC') cur = { t: 'arc', p: {} };
      else cur = { t: val };
      continue;
    }
    if (!cur) continue;
    if (cur.t === 'line') {
      if (code === '10') cur.p.x1 = num(val); if (code === '20') cur.p.y1 = num(val);
      if (code === '11') cur.p.x2 = num(val); if (code === '21') cur.p.y2 = num(val);
    } else if (cur.t === 'lw') {
      if (code === '10') cur.pts.push([num(val), null]);
      if (code === '20' && cur.pts.length) cur.pts[cur.pts.length - 1][1] = num(val);
    } else if (cur.t === 'poly') {
      if (code === '10') cur._x = num(val);
      if (code === '20' && cur._x != null) { cur.pts.push([cur._x, num(val)]); cur._x = null; }
    } else if (cur.t === 'circle' || cur.t === 'arc') {
      if (code === '10') cur.p.cx = num(val); if (code === '20') cur.p.cy = num(val);
      if (code === '40') cur.p.r = num(val);
      if (code === '50') cur.p.a1 = num(val); if (code === '51') cur.p.a2 = num(val);
    }
  }
  if (cur && cur.pts && cur.pts.length > 1) segs.push(cur);
  const out = [];
  segs.forEach(s => {
    if (s.t === 'line' && s.p.x1 != null) out.push([[s.p.x1, s.p.y1], [s.p.x2, s.p.y2]]);
    else if ((s.t === 'lw' || s.t === 'poly') && s.pts.length > 1) out.push(s.pts.filter(p => p[1] != null));
    else if (s.t === 'circle' && s.p.r) out.push(circlePts(s.p.cx, s.p.cy, s.p.r, 0, 360));
    else if (s.t === 'arc' && s.p.r) out.push(circlePts(s.p.cx, s.p.cy, s.p.r, s.p.a1 || 0, s.p.a2 || 360));
  });
  return segmentsToImage(out);
}
function circlePts(cx, cy, r, a1, a2) {
  const pts = []; let a = a1, end = a2;
  if (end < a) end += 360;
  const n = clamp(Math.round((end - a) / 6), 12, 96);
  for (let i = 0; i <= n; i++) { const t = (a + (end - a) * i / n) * Math.PI / 180; pts.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
  return pts;
}

/* 선·도형을 흰 바탕 도면 이미지로 그린다 — DXF·DWG 공통 */
function segmentsToImage(segs, labels) {
  if (!segs || !segs.length) return null;
  const boxOf = (pts) => {
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (!isFinite(p[0]) || !isFinite(p[1])) continue;
      if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0];
      if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1];
    }
    return a <= c && b <= d ? [a, b, c, d] : null;
  };
  const boxes = [];
  segs.forEach(pts => { const bb = boxOf(pts); if (bb) boxes.push(bb); });
  const labBox = (t) => { const w = Math.max(t.h || 0, 0) * 0.6 * String(t.t || '').length; return [t.x, t.y, t.x + w, t.y + (t.h || 0)]; };
  (labels || []).forEach(t => { if (isFinite(t.x) && isFinite(t.y)) boxes.push(labBox(t)); });
  if (!boxes.length) return null;

  /* 전체 범위 — 멀리 떨어진 찌꺼기 객체가 있으면 도면이 작아지므로,
     선마다의 범위를 5%씩 잘라낸 중심 범위와 비교해 크게 벌어진 경우 중심만 쓴다. */
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  boxes.forEach(b => { x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); });
  let keep = [x0, y0, x1, y1];
  if (boxes.length >= 8) {
    const q = (arr, p) => { const a = arr.slice().sort((u, v) => u - v); return a[clamp(Math.round(p * (a.length - 1)), 0, a.length - 1)]; };
    const lox = q(boxes.map(b => b[0]), 0.05), hix = q(boxes.map(b => b[2]), 0.95);
    const loy = q(boxes.map(b => b[1]), 0.05), hiy = q(boxes.map(b => b[3]), 0.95);
    if (hix > lox && hiy > loy && ((x1 - x0) > (hix - lox) * 4 || (y1 - y0) > (hiy - loy) * 4)) keep = [lox, loy, hix, hiy];
  }
  const mx = (keep[2] - keep[0]) * 0.03, my = (keep[3] - keep[1]) * 0.03;
  const inside = (b) => b[2] >= keep[0] - mx && b[0] <= keep[2] + mx && b[3] >= keep[1] - my && b[1] <= keep[3] + my;
  const draw = segs.filter(pts => { const bb = boxOf(pts); return bb && inside(bb); });
  const txt = (labels || []).filter(t => inside(labBox(t)));
  if (!draw.length) return null;

  x0 = 1e9; y0 = 1e9; x1 = -1e9; y1 = -1e9;
  const grow = (x, y) => {
    if (!isFinite(x) || !isFinite(y)) return;
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  };
  draw.forEach(pts => pts.forEach(p => grow(p[0], p[1])));
  txt.forEach(t => { grow(t.x, t.y); grow(t.x + Math.max(t.h || 0, 0) * 0.6 * String(t.t || '').length, t.y + (t.h || 0)); });
  if (!isFinite(x0) || !isFinite(x1) || (x1 - x0) + (y1 - y0) <= 0) return null;

  const span = Math.max(x1 - x0, y1 - y0) || 1;
  const S = 1800 / span;
  const W = Math.round((x1 - x0) * S) + 2, H = Math.round((y1 - y0) * S) + 2;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const X = x => (x - x0) * S + 1, Y = y => H - ((y - y0) * S) - 1;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#1d2b48'; g.lineWidth = Math.max(0.7, S * 0.01);
  g.lineJoin = 'round'; g.lineCap = 'round';
  draw.forEach(pts => {
    g.beginPath();
    for (let k = 0; k < pts.length; k++) { const p = pts[k]; k ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])); }
    g.stroke();
  });
  if (txt.length) {
    g.fillStyle = '#1d2b48';
    txt.forEach(t => {
      const size = (t.h || 0) * S;
      if (!(size >= 4) || size > 400) return;
      g.save();
      g.translate(X(t.x), Y(t.y));
      if (t.rot) g.rotate(-t.rot * Math.PI / 180);
      g.font = '600 ' + size.toFixed(1) + 'px "Malgun Gothic","Apple SD Gothic Neo",sans-serif';
      const tw = g.measureText(t.t).width;
      const ax = (t.al === 1 || t.al === 4) ? -tw / 2 : t.al === 2 ? -tw : 0;
      const ay = t.vl === 2 ? size * 0.36 : t.vl === 3 ? size * 0.82 : 0;
      g.fillText(t.t, ax, ay);
      g.restore();
    });
  }
  return { url: c.toDataURL('image/png'), w: W, h: H, drawn: draw.length, dropped: segs.length - draw.length };
}

/* ═══════════════════════════════════════════════════════
   DWG 직접 불러오기 — LibreDWG WASM (@mlightcad/libredwg-web, GPL-2.0)
   브라우저 안에서 .dwg 바이너리를 읽어 LINE · LWPOLYLINE · POLYLINE ·
   CIRCLE · ARC · ELLIPSE · SPLINE · SOLID · INSERT 안의 블록 · 문자를
   선·도형으로 바꾸고, DXF 와 같은 밑그림 파이프라인으로 넘긴다.
   ※ 엔진은 처음 DWG 를 열 때만 CDN 에서 한 번(약 8MB) 내려받는다.
   ═══════════════════════════════════════════════════════ */
const DWG_LIB = 'https://cdn.jsdelivr.net/npm/@mlightcad/libredwg-web@0.9.10/dist/libredwg-web.js';
const DWG_MAX = 260000;   /* 선 점 상한 — 너무 큰 도면에서 멈추지 않게 */
let dwgLib = null, dwgLibP = null;

function loadDwgLib() {
  if (dwgLib) return Promise.resolve(dwgLib);
  if (dwgLibP) return dwgLibP;
  dwgLibP = import(DWG_LIB)
    .then(mod => mod.LibreDwg.create().then(inst => (dwgLib = { mod: mod, lib: inst })))
    .catch(() => { dwgLibP = null; const e = new Error('net'); e.code = 'net'; throw e; });
  return dwgLibP;
}

/* 2D 아핀 — a 를 먼저, b 를 다음에 적용 */
function dwgMat(a, b) {
  return [b[0] * a[0] + b[2] * a[1], b[1] * a[0] + b[3] * a[1],
    b[0] * a[2] + b[2] * a[3], b[1] * a[2] + b[3] * a[3],
    b[0] * a[4] + b[2] * a[5] + b[4], b[1] * a[4] + b[3] * a[5] + b[5]];
}
function dwgMatPt(m, x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }

/* 호를 점열로 (라디안 · ccw) */
function dwgArcPts(cx, cy, r, a1, a2, ccw) {
  const s = a1; let d = a2 - a1;
  if (ccw) { while (d < 0) d += Math.PI * 2; } else { while (d > 0) d -= Math.PI * 2; }
  if (Math.abs(d) < 1e-9) d = ccw ? Math.PI * 2 : -Math.PI * 2;
  const n = clamp(Math.ceil(Math.abs(d) / (Math.PI / 24)), 3, 160);
  const out = [];
  for (let i = 0; i <= n; i++) { const t = s + d * i / n; out.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
  return out;
}
/* 폴리라인 bulge(호 볼록)를 점열로 */
function dwgBulgePts(p1, p2, b) {
  if (!b) return [p1, p2];
  const dx = p2[0] - p1[0], dy = p2[1] - p1[1], d = Math.hypot(dx, dy);
  if (d < 1e-9) return [p1];
  const al = 4 * Math.atan(b);
  const off = (d / 2) / Math.tan(al / 2);
  const cx = (p1[0] + p2[0]) / 2 - (dy / d) * off, cy = (p1[1] + p2[1]) / 2 + (dx / d) * off;
  const r = Math.hypot(p1[0] - cx, p1[1] - cy);
  const a1 = Math.atan2(p1[1] - cy, p1[0] - cx);
  const n = clamp(Math.ceil(Math.abs(al) / (Math.PI / 24)), 3, 96);
  const out = [];
  for (let i = 0; i <= n; i++) { const t = a1 + al * i / n; out.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
  return out;
}

/* DwgDatabase → 선점열 + 문자 위치 */
function dwgGeom(db) {
  const segs = [], labels = [];
  const blocks = new Map();
  ((db.tables && db.tables.BLOCK_RECORD && db.tables.BLOCK_RECORD.entries) || []).forEach(b => {
    if (b && b.name) blocks.set(String(b.name).toUpperCase(), b);
  });
  const hidden = new Set();
  ((db.tables && db.tables.LAYER && db.tables.LAYER.entries) || []).forEach(l => {
    if (l && l.name && (l.frozen || l.off)) hidden.add(String(l.name).toUpperCase());
  });
  let count = 0, points = 0;

  function emit(pts, m) {
    if (!pts || pts.length < 2 || points > DWG_MAX) return;
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const p = dwgMatPt(m, pts[i][0], pts[i][1]);
      if (isFinite(p[0]) && isFinite(p[1])) out.push(p);
    }
    if (out.length < 2) return;
    points += out.length; segs.push(out);
  }
  function label(text, p, h, rot, m, al, vl) {
    if (labels.length > 4000 || !p) return;
    const s = String(text == null ? '' : text)
      .replace(/\\P/g, ' ').replace(/[{}]/g, '').replace(/\\[A-Za-z][^;]*;/g, '').replace(/\s+/g, ' ').trim();
    if (!s) return;
    const w = dwgMatPt(m, num(p.x), num(p.y));
    const sc = Math.hypot(m[0], m[1]) || 1;
    const hh = Math.abs(num(h)) * sc;
    if (!(hh > 0)) return;
    labels.push({ t: s.slice(0, 80), x: w[0], y: w[1], h: hh, rot: num(rot) + Math.atan2(m[1], m[0]) * 180 / Math.PI, al: num(al), vl: num(vl) });
  }

  function walk(list, m, depth, seen) {
    if (!list || !list.length || depth > 8) return;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e || e.isVisible === false || e.isInPaperSpace) continue;
      if (e.layer && hidden.has(String(e.layer).toUpperCase())) continue;
      const t = String(e.type || '').toUpperCase();
      count++;

      if (t === 'LINE') {
        if (e.startPoint && e.endPoint) emit([[num(e.startPoint.x), num(e.startPoint.y)], [num(e.endPoint.x), num(e.endPoint.y)]], m);
        continue;
      }
      if (t === 'LWPOLYLINE' || t === 'POLYLINE2D') {
        const vs = e.vertices || [];
        if (vs.length < 2) continue;
        const pts = [];
        const closed = (num(e.flag) & 1) === 1;
        for (let k = 0; k < vs.length; k++) {
          const a = [num(vs[k].x), num(vs[k].y)];
          if (!k) pts.push(a);
          const nx = vs[k + 1] || (closed ? vs[0] : null);
          if (!nx) continue;
          if (Math.abs(num(vs[k].bulge)) > 1e-9) {
            const arc = dwgBulgePts(a, [num(nx.x), num(nx.y)], num(vs[k].bulge));
            for (let q = 1; q < arc.length; q++) pts.push(arc[q]);
          } else {
            pts.push([num(nx.x), num(nx.y)]);
          }
        }
        emit(pts, m);
        continue;
      }
      if (t === 'POLYLINE3D' || t === 'POLYLINE') {
        emit((e.vertices || []).map(v => [num(v.x), num(v.y)]), m);
        continue;
      }
      if (t === 'CIRCLE') {
        const r = num(e.radius);
        if (r > 0 && e.center) emit(dwgArcPts(num(e.center.x), num(e.center.y), r, 0, Math.PI * 2, true), m);
        continue;
      }
      if (t === 'ARC') {
        const r = num(e.radius);
        if (r > 0 && e.center) emit(dwgArcPts(num(e.center.x), num(e.center.y), r, num(e.startAngle) * Math.PI / 180, num(e.endAngle) * Math.PI / 180, true), m);
        continue;
      }
      if (t === 'ELLIPSE') {
        const mx = num(e.majorAxisEndPoint && e.majorAxisEndPoint.x), my = num(e.majorAxisEndPoint && e.majorAxisEndPoint.y);
        const a = Math.hypot(mx, my), ratio = num(e.axisRatio, 1) || 1;
        if (a > 0 && e.center) {
          const ang = Math.atan2(my, mx), b = a * ratio;
          const s = num(e.startAngle); let d = num(e.endAngle) - s;
          while (d <= 0) d += Math.PI * 2;
          if (d > Math.PI * 2) d = Math.PI * 2;
          const n = clamp(Math.ceil(d / (Math.PI / 24)), 6, 160);
          const ca = Math.cos(ang), sa = Math.sin(ang), cx = num(e.center.x), cy = num(e.center.y);
          const pts = [];
          for (let k = 0; k <= n; k++) {
            const th = s + d * k / n, px = a * Math.cos(th), py = b * Math.sin(th);
            pts.push([cx + px * ca - py * sa, cy + px * sa + py * ca]);
          }
          emit(pts, m);
        }
        continue;
      }
      if (t === 'SPLINE') {
        const fp = e.fitPoints || [], cp = e.controlPoints || [];
        emit((fp.length > 1 ? fp : cp).map(p => [num(p.x), num(p.y)]), m);
        continue;
      }
      if (t === 'SOLID' || t === 'TRACE' || t === '3DFACE') {
        const c4 = [e.corner1, e.corner2, e.corner3, e.corner4].filter(Boolean);
        if (c4.length >= 3) { const pts = c4.map(p => [num(p.x), num(p.y)]); pts.push(pts[0]); emit(pts, m); }
        continue;
      }
      if (t === 'HATCH') {
        (e.boundaryPaths || []).forEach(bp => {
          if (!bp) return;
          if (bp.vertices && bp.vertices.length > 1) { emit(bp.vertices.map(v => [num(v.x), num(v.y)]), m); return; }
          (bp.edges || []).forEach(ed => {
            if (!ed) return;
            if (num(ed.type) === 1 && ed.start && ed.end) emit([[num(ed.start.x), num(ed.start.y)], [num(ed.end.x), num(ed.end.y)]], m);
            else if (num(ed.type) === 2 && ed.center) emit(dwgArcPts(num(ed.center.x), num(ed.center.y), num(ed.radius), num(ed.startAngle), num(ed.endAngle), ed.isCCW !== false), m);
          });
        });
        continue;
      }
      if (t === 'DIMENSION') {
        const b = blocks.get(String(e.name || '').toUpperCase());
        if (b) walk(b.entities, m, depth + 1, seen);
        continue;
      }
      if (t === 'INSERT') {
        const key = String(e.name || '').toUpperCase();
        const b = blocks.get(key);
        if (!b || seen.indexOf(key) >= 0) continue;
        const ins = e.insertionPoint || { x: 0, y: 0 }, bp = b.basePoint || { x: 0, y: 0 };
        const rot = num(e.rotation) * Math.PI / 180, cs = Math.cos(rot), sn = Math.sin(rot);
        const sx = num(e.xScale, 1) || 1, sy = num(e.yScale, 1) || 1;
        const im = [cs * sx, sn * sx, -sn * sy, cs * sy, num(ins.x), num(ins.y)];
        const m0 = dwgMat(dwgMat([1, 0, 0, 1, -num(bp.x), -num(bp.y)], im), m);
        const cols = clamp(Math.round(num(e.columnCount, 1) || 1), 1, 60);
        const rows = clamp(Math.round(num(e.rowCount, 1) || 1), 1, 60);
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          if (!r && !c) { walk(b.entities, m0, depth + 1, seen.concat([key])); continue; }
          const ox = c * num(e.columnSpacing), oy = r * num(e.rowSpacing);
          const wpt = [num(ins.x) + ox * cs - oy * sn, num(ins.y) + ox * sn + oy * cs];
          const m2 = dwgMat(dwgMat([1, 0, 0, 1, -num(bp.x), -num(bp.y)], [cs * sx, sn * sx, -sn * sy, cs * sy, wpt[0], wpt[1]]), m);
          walk(b.entities, m2, depth + 1, seen.concat([key]));
        }
        (e.attribs || []).forEach(at => {
          if (at && at.text && at.text.text) label(at.text.text, at.text.startPoint, at.text.textHeight, at.text.rotation, m0);
        });
        continue;
      }
      if (t === 'TEXT' || t === 'MTEXT' || t === 'ATTRIB') {
        const tx = t === 'ATTRIB' ? (e.text || {}) : e;
        const s = t === 'MTEXT' ? e.text : tx.text;
        const p = t === 'MTEXT' ? e.insertionPoint : tx.startPoint;
        if (t === 'MTEXT') {
          const ap = clamp(Math.round(num(e.attachmentPoint, 1)), 1, 9);
          label(s, p, tx.textHeight, tx.rotation, m, (ap - 1) % 3 === 1 ? 1 : (ap - 1) % 3 === 2 ? 2 : 0, ap <= 3 ? 3 : ap <= 6 ? 2 : 0);
        } else {
          label(s, p, tx.textHeight != null ? tx.textHeight : e.textHeight, tx.rotation != null ? tx.rotation : e.rotation, m, tx.halign, tx.valign);
        }
        continue;
      }
      if (t === 'MLINE') {
        emit((e.vertices || []).map(v => [num(v.vertex && v.vertex.x), num(v.vertex && v.vertex.y)]), m);
        continue;
      }
    }
  }

  walk(db.entities || [], [1, 0, 0, 1, 0, 0], 0, []);
  return { segs: segs, labels: labels, count: count, drawn: segs.length };
}

/* .dwg 바이트 → 도면 이미지 */
function dwgToImage(buf) {
  return loadDwgLib().then(function (L) {
    let dwg = null;
    try {
      dwg = L.lib.dwg_read_data(new Uint8Array(buf), L.mod.Dwg_File_Type.DWG);
      if (!dwg) throw new Error('empty');
      const geo = dwgGeom(L.lib.convert(dwg));
      const img = segmentsToImage(geo.segs, geo.labels);
      if (!img) throw new Error('no geometry');
      img.drawn = geo.drawn;
      return img;
    } finally {
      try { if (dwg) L.lib.dwg_free(dwg); } catch (e) {}
    }
  });
}

/* ═══════════════════════════════════════════════════════
   3단계 · 바튼 행잉 스케줄 · 하중 · 장면
   ═══════════════════════════════════════════════════════ */
function battenStats(st) {
  return (st.battens || []).map(b => {
    const load = hangWeight(b);
    const swl = num(b.swl);
    const pct = swl > 0 ? (load / swl) * 100 : 0;
    return { b: b, load: load, swl: swl, pct: pct, level: pct > 100 ? 'bad' : pct >= 80 ? 'warn' : 'ok' };
  });
}
function countIssues() {
  const p = P();
  if (!p) return { bad: 0, warn: 0, list: [] };
  const st = p.stage, v = st.venuePreset, list = [];
  battenStats(st).forEach(s => {
    if (!s.load) return;
    if (s.pct > 100) list.push({ lv: 'bad', t: T('바튼 ', 'Batten ') + s.b.no + T('번 허용 초과 ', ' over ') + fmt(s.load) + '/' + fmt(s.swl) + 'kg' });
    else if (s.pct >= 80) list.push({ lv: 'warn', t: T('바튼 ', 'Batten ') + s.b.no + ' ' + fmt(s.pct, 0) + '% — ' + T('안전 여유 ', 'margin ') + fmt(100 - s.pct, 0) + '%' });
  });
  // ST-06 방염
  st.items.filter(i => i.cat === 'mask' && i.flameUntil).forEach(i => {
    const d = new Date(i.flameUntil + 'T23:59:59').getTime() - (p.date ? new Date(p.date + 'T00:00:00').getTime() : Date.now());
    if (d < 0) list.push({ lv: 'bad', t: (i.name || T('막', 'mask')) + T(' 방염 증서 만료 ', ' flame certificate expired ') + i.flameUntil });
  });
  // ST-03 매단 것 vs 서 있는 것
  (st.nodes || []).forEach(n => {
    if (!n.h) return;
    const top = num(n.z) + num(n.h);
    (st.battens || []).forEach(b => {
      const trim = num(b.trim);
      if (trim > 0 && Math.abs(num(n.y) - num(b.zl)) < 0.6 && top > trim + 0.001) {
        list.push({ lv: 'bad', t: T('세트 ', 'Set ') + fmt(top, 2) + 'm > ' + T('바튼 ', 'batten ') + b.no + T(' 트림 ', ' trim ') + fmt(trim, 2) + 'm' });
      }
    });
  });
  // ST-04 규격
  (st.nodes || []).forEach(n => {
    if (v.pw > 0 && num(n.w) > v.pw) list.push({ lv: 'bad', t: T('세트 폭 ', 'Set width ') + fmt(num(n.w), 1) + 'm > ' + T('프로시니엄 ', 'proscenium ') + fmt(v.pw, 1) + 'm' });
    if (v.loadIn.doorW > 0 && (num(n.w) > v.loadIn.doorW || num(n.h) > v.loadIn.doorH)) {
      list.push({ lv: 'bad', t: (n.name || T('자재', 'item')) + ' — ' + T('반입구 ', 'load-in ') + fmt(v.loadIn.doorW, 1) + '×' + fmt(v.loadIn.doorH, 1) + 'm' });
    }
  });
  // ST-10 인력
  const need = (st.scenes || []).reduce((m, s) => Math.max(m, num(s.crew)), 0);
  if (v.maxCrew > 0 && need > v.maxCrew) list.push({ lv: 'warn', t: T('전환 인력 ', 'Change crew ') + need + T('명 필요 / 확보 ', ' required / have ') + v.maxCrew });
  // ST-11 보유 수량
  stockRows(st).forEach(x => {
    if (x.used > x.qty) list.push({ lv: 'bad', t: (x.it.name || T('비품', 'fixture')) + T(' 배치 ', ' placed ') + x.used + ' / ' + T('보유 ', 'held ') + x.qty + T(' — 보유 수량을 넘었습니다', ' — over stock') });
  });
  const bad = list.filter(x => x.lv === 'bad').length;
  return { bad: bad, warn: list.length - bad, list: list };
}

function viewS3() {
  const p = P(), st = p.stage;
  const stats = battenStats(st).filter(s => s.load > 0);
  const iss = countIssues();
  const maxPct = stats.reduce((m, s) => Math.max(m, s.pct), 0);
  return '<div class="page">' + showHead(p) +
    '<div class="row wrap-r" style="gap:6px;margin:2px 0 4px">' +
      '<span class="chip">' + T('바튼 ', 'battens ') + '<b>' + st.battens.length + '</b></span>' +
      '<span class="chip">' + T('매단 바튼 ', 'loaded ') + '<b>' + stats.length + '</b></span>' +
      '<span class="chip ' + (maxPct > 100 ? 'bad' : maxPct >= 80 ? 'warn' : 'ok') + '">' + T('최대 ', 'max ') + '<b>' + fmt(maxPct, 0) + '%</b></span>' +
      (iss.bad ? '<span class="chip bad">' + T('경고 ', 'alerts ') + '<b>' + iss.bad + '</b></span>' : '') + '</div>' +
    (iss.list.length ? iss.list.slice(0, 6).map(i => '<div class="banner ' + i.lv + '"><span class="bar"></span><span class="t">' + esc(i.t) + '</span></div>').join('') : '') +

    '<div class="sec-t"><h2>' + T('바튼 행잉 스케줄 · 하중', 'HANGING SCHEDULE & LOAD') + '</h2><span class="line"></span></div>' +
    (stats.length ? schedTable(stats) : '<div class=\"card\"><p class=\"hint\">' + T('아직 바튼에 매단 것이 없습니다. 막이나 세트를 바튼에 걸면 여기에 무게와 사용률이 나옵니다.', 'Nothing hangs on a batten yet — hang a mask or set and its weight and usage appear here.') + '</p></div>') +
    '<div class="row wrap-r" style="gap:8px;margin:8px 0 4px">' +
      '<button class="btn sm primary" data-act="hang-add">' + T('바튼에 걸기', 'Hang on a batten') + '</button>' +
      '<button class="btn sm" data-act="sched-csv">' + T('CSV', 'CSV') + '</button>' +
      '<button class="btn sm" data-act="print">' + T('인쇄', 'Print') + '</button></div>' +

    '<div class="sec-t"><h2>' + T('장면 · 전환', 'SCENES & CHANGES') + '</h2><span class="line"></span><span class="cnt">' + (st.scenes || []).length + '</span></div>' +
    ((st.scenes || []).length ? sceneTable(st) : '<div class="card"><p class="hint">' + T('장면을 넣으면 바튼별 트림과 전환 인원·시간을 한 표에서 봅니다.', 'Add scenes to keep per-batten trims and change crew and time in one table.') + '</p></div>') +
    '<div class="row wrap-r" style="gap:8px;margin:8px 0 4px">' +
      '<button class="btn sm" data-act="scene-add">' + T('장면 추가', 'Add scene') + '</button>' +
      '<button class="btn sm" data-act="scene-csv">' + T('전환 시트 CSV', 'Change sheet CSV') + '</button></div>' +

    '<div class="sec-t"><h2>' + T('내보내기', 'EXPORT') + '</h2><span class="line"></span></div>' +
    '<div class="card"><div class="row wrap-r" style="gap:8px">' +
      '<button class="btn sm" data-act="export-json">' + T('프로젝트 JSON', 'Project JSON') + '</button>' +
      '<button class="btn sm" data-act="base-json">' + T('밑도면 JSON', 'Base drawing JSON') + '</button>' +
      '<button class="btn sm" data-act="go" data-v="s4">' + T('4단계 · 배치도 →', 'To step 4 · plot →') + '</button></div>' +
      '<p class="note-line" style="margin-top:8px">' + T('시트의 숫자는 1단계·4단계 값을 그대로 씁니다. 한 곳을 고치면 표와 캔버스가 같이 바뀝니다.', 'Sheet numbers come straight from steps 1 and 4 — change one place and the table and canvas follow.') + '</p></div>' +
    '</div>';
}
function schedTable(stats) {
  return '<div class="card" style="padding:2px 14px">' + stats.map(s => {
    const b = s.b;
    const rows = (b.hang || []).map((h, hi) =>
      '<div class="row" style="gap:8px;padding:3px 0">' +
        '<span class="pdot"></span>' +
        '<span class="grow" style="font-size:12px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(h.name || T('이름 없음', 'Untitled')) + '</span>' +
        (num(h.qty, 1) > 1 ? '<span class="note-line">×' + h.qty + '</span>' : '') +
        '<span style="font-family:var(--mono);font-size:12px;font-weight:800">' + fmt(num(h.weight) * (num(h.qty, 1) || 1)) + 'kg</span>' +
        '<button class="del" data-act="hang-del" data-b="' + b.id + '" data-h="' + hi + '" aria-label="' + T('삭제', 'Delete') + '">✕</button></div>').join('');
    return '<div style="padding:11px 0;border-bottom:1px solid var(--line2)">' +
      '<div class="row" style="gap:7px">' +
        '<span class="chip" style="font-family:var(--mono)"><b>' + T('바튼 ', 'Bt ') + b.no + '</b></span>' +
        '<span class="note-line">' + (num(b.zl) ? 'ZL ' + fmt(b.zl, 2) + 'm' : '') + (num(b.trim) ? ' · ' + T('트림 ', 'trim ') + fmt(b.trim, 2) + 'm' : '') + '</span>' +
        '<span class="grow"></span>' +
        '<span class="chip ' + s.level + '"><b>' + fmt(s.pct, 0) + '%</b></span></div>' +
      '<div style="margin-top:5px">' + rows + '</div>' +
      '<div class="row" style="gap:8px;margin-top:6px">' +
        '<span class="note-line">' + T('합계 ', 'total ') + '<b style="color:var(--text);font-family:var(--mono)">' + fmt(s.load) + '</b> / ' + fmt(s.swl) + 'kg</span>' +
        '<span class="grow"></span>' +
        '<button class="btn xs" data-act="hang-add" data-b="' + b.id + '">' + T('추가', 'Add') + '</button></div>' +
      '<div class="gauge" style="margin-top:7px"><span class="fill ' + (s.level === 'ok' ? '' : s.level) + '" style="width:' + clamp(s.pct, 0, 100) + '%"></span><span class="mark" style="left:80%"></span></div>' +
      '</div>';
  }).join('') + '</div>' +
    '<p class="note-line" style="padding:6px 2px 0">' + T('80%에서 주의, 100%를 넘으면 저장은 되지만 빨간 배너가 고정됩니다. 허용하중은 공연장 값입니다 — 앱이 추정하지 않습니다.', 'Caution at 80%; above 100% saving still works but a red banner stays. S.W.L. is the venue’s value — the app never estimates it.') + '</p>';
}
function sceneTable(st) {
  const totalSec = (st.scenes || []).reduce((s, x) => s + num(x.sec), 0);
  const rows = (st.scenes || []).map((s, i) => {
    return '<div style="padding:10px 0;border-bottom:1px solid var(--line2)">' +
      '<div class="row" style="gap:8px">' +
        '<span class="chip" style="font-family:var(--mono)"><b>' + (s.no || i + 1) + '</b></span>' +
        '<input class="cell-in txt" style="flex:1;height:32px" value="' + esc(s.name) + '" onchange="scset(' + i + ',\'name\',this.value)" placeholder="' + T('장면 이름', 'Scene') + '" />' +
        '<button class="del" data-act="scene-del" data-i="' + i + '" aria-label="' + T('삭제', 'Delete') + '">✕</button></div>' +
      '<div style="margin-top:6px"><input class="cell-in txt" style="width:100%;height:32px" value="' + esc(s.text) + '" onchange="scset(' + i + ',\'text\',this.value)" placeholder="' + T('전환 내용', 'Change') + '" /></div>' +
      '<div class="scene-3">' +
        '<label>' + T('인원', 'Crew') + '<input class="cell-in" type="number" value="' + (s.crew || '') + '" onchange="scset(' + i + ',\'crew\',this.value)" /></label>' +
        '<label>' + T('초', 'sec') + '<input class="cell-in" type="number" value="' + (s.sec || '') + '" onchange="scset(' + i + ',\'sec\',this.value)" /></label>' +
        '<label>LX<input class="cell-in txt" value="' + esc(s.lx || '') + '" onchange="scset(' + i + ',\'lx\',this.value)" /></label>' +
        '<button class="btn xs" data-act="scene-trim" data-i="' + i + '">' + T('트림', 'Trim') + '</button>' +
      '</div>';
  }).join('');
  return '<div class="card" style="padding:2px 14px">' + rows +
    '<div class="row" style="padding:10px 0;gap:8px"><span class="note-line">' + T('전환 합계', 'Total change') + ' <b style="color:var(--text);font-family:var(--mono)">' + totalSec + '</b>' + T('초', 's') + '</span></div></div>';
}
function scset(i, k, v) {
  const st = stage(); if (!st.scenes[i]) return;
  st.scenes[i][k] = (k === 'name' || k === 'text' || k === 'lx') ? v : num(v);
  save(); render();
}

/* ── 4단계 · 평면/단면 배치도 ─────────────────────────── */
const NODE_META = {
  mask: { ko: '막', en: 'Mask', c: 'var(--stage)' },
  riser: { ko: '라이저', en: 'Riser', c: 'var(--cyan)' },
  fixture: { ko: '무대 비품', en: 'Fixture', c: 'var(--fix)' },
  prop: { ko: '대도구', en: 'Prop', c: 'var(--light)' },
  door: { ko: '출입구', en: 'Door', c: 'var(--house)' }
};
function nodeFill(n) {
  const k = n && n.kind;
  if (k === 'mask') return 'rgba(241,184,70,.16)';
  if (k === 'riser') return 'rgba(19,198,214,.20)';
  if (k === 'fixture') return 'rgba(143,166,255,.20)';
  if (k === 'door') return 'rgba(255,138,91,.20)';
  return 'rgba(176,107,255,.18)';
}
function geom() {
  const st = stage(), v = st.venuePreset;
  const pw = v.pw || 12, ph = v.ph || 7, SW = v.stageW || (pw + 4), SD = v.stageD || 10, grid = v.grid || 10;
  const wing = Math.max(v.wings.sl || 0, v.wings.sr || 0, 1.5);
  const pit = v.pit.has ? (v.pit.d || 2) : 0;
  return {
    pw: pw, ph: ph, SW: SW, SD: SD, grid: grid, wing: wing, pit: pit,
    xMin: -(SW / 2) - wing - 0.8, xMax: (SW / 2) + wing + 0.8,
    yMin: -pit - 1.8, yMax: SD + 1.4,
    zMin: -pit - 0.6, zMax: Math.max(grid, ph, 8) + 1.4
  };
}
function viewBox2(V0, W, H, zoom) {
  const k0 = Math.min((W - 26) / (V0.xMax - V0.xMin), (H - 26) / (V0.viewNeed));
  const k = k0 * (zoom || 1);
  const mx = (W - (V0.xMax - V0.xMin) * k) / 2;
  const my = (H - (V0.viewNeed) * k) / 2;
  return { k: k, mx: mx, my: my };
}
function viewS4() {
  const p = P(), st = p.stage, base = st.base;
  const iss = countIssues();
  return '<div class="page" style="padding-bottom:0">' + showHead(p) +
    '<div class="row wrap-r" style="gap:8px;margin:2px 0 8px">' +
      '<div class="seg"><button data-act="view" data-v="top" class="' + (V.view === 'top' ? 'on' : '') + '">' + T('평면', 'Plan') + '</button>' +
        '<button data-act="view" data-v="side" class="' + (V.view === 'side' ? 'on' : '') + '">' + T('단면', 'Section') + '</button></div>' +
      '<span class="grow"></span>' +
      '<button class="btn xs" data-act="zoom" data-v="-">−</button>' +
      '<button class="btn xs" data-act="zoom" data-v="0">' + T('맞춤', 'Fit') + '</button>' +
      '<button class="btn xs" data-act="zoom" data-v="+">+</button></div>' +
    '<div class="tools">' +
      toolBtn('select', T('선택', 'Select')) + toolBtn('mask', T('막', 'Mask')) + toolBtn('riser', T('라이저', 'Riser')) +
      toolBtn('fixture', T('무대 비품', 'Fixture')) + toolBtn('prop', T('대도구', 'Prop')) + toolBtn('door', T('출입구', 'Door')) +
      toolBtn('dim', T('치수', 'Dim')) + toolBtn('path', T('동선', 'Path')) +
      toolBtn('calib', T('축척', 'Scale')) +
      '<button class="tool" data-act="photo-measure" title="' + T('현장 사진 실측', 'Photo measure') + '">' + PM_ICON + T('사진 실측', 'Photo') + '</button>' +
      '<button class="tool" data-act="undo">' + T('되돌리기', 'Undo') + '</button>' +
      (V.tool === 'path' && V.draftPath.length > 1 ? '<button class="tool on" data-act="path-done">' + T('동선 완료', 'Finish path') + '</button>' : '') +
    '</div>' +
    '<div id="cvWrap" class="cv-wrap">' + canvasSVG() + '</div>' +
    '<p class="note-line" style="padding:7px 4px 0" id="cvHint">' + canvasHint() + '</p>' +
    '<div id="stockHost">' + stockHostHTML() + '</div>' +
    '<div id="inspector">' + inspectorHTML() + '</div>' +
    (base && base.kind !== 'none' ? baseControls(base) : '') +
    (iss.list.length ? '<div class="sec-t"><h2>' + T('간섭 · 경고', 'CONFLICTS') + '</h2><span class="line"></span><span class="cnt">' + iss.list.length + '</span></div>' +
      iss.list.slice(0, 8).map(i => '<div class="banner ' + i.lv + '"><span class="bar"></span><span class="t">' + esc(i.t) + '</span></div>').join('') : '') +
    '<div class="sec-t"><h2>' + T('내보내기', 'EXPORT') + '</h2><span class="line"></span></div>' +
    '<div class="row wrap-r" style="gap:8px;margin-bottom:14px">' +
      '<button class="btn sm" data-act="snapshot">' + T('배치도 PNG', 'Plot PNG') + '</button>' +
      '<button class="btn sm" data-act="base-json">' + T('밑도면 JSON', 'Base JSON') + '</button>' +
      '<button class="btn sm" data-act="export-json">' + T('프로젝트 JSON', 'Project JSON') + '</button></div>' +
    '</div>';
}
function toolBtn(t, label) {
  return '<button class="tool' + (V.tool === t ? ' on' : '') + '" data-act="tool" data-v="' + t + '">' + esc(label) + '</button>';
}
function canvasHint() {
  if (V.calibMode) return V.calib.length ? T('두 번째 점을 누르세요. (첫 점 찍힘)', 'Tap the second point. (first point set)') : T('도면에서 아는 두 점을 차례로 누르세요 — 축척을 맞춥니다.', 'Tap two points you know the distance between to set the scale.');
  if (V.placeItem) {
    const q = Math.round(num(V.placeItem.qty));
    const leftTxt = q > 0 ? T(' · 잔여 ' + Math.max(0, q - usedCount(V.placeItem.id)) + ' / ' + q, ' · ' + Math.max(0, q - usedCount(V.placeItem.id)) + ' of ' + q + ' left') : '';
    return T('캔버스를 눌러 배치하세요 — ' + V.placeItem.name + leftTxt, 'Tap the canvas to place — ' + V.placeItem.name + leftTxt);
  }
  if (V.tool === 'dim') return T('치수선의 두 점을 차례로 누르세요.', 'Tap the two ends of the dimension.');
  if (V.tool === 'path') return T('동선을 따라 점을 찍고 [동선 완료]를 누르세요.', 'Tap points along the path, then [Finish path].');
  if (V.tool === 'door') return T('벽 위치를 눌러 출입구를 놓으세요.', 'Tap a wall position to place a door.');
  return T('끌어서 옮기고, 빈 곳을 눌러 선택을 풉니다. 단면에서는 바튼과 세트의 높이를 끌어 조절합니다.', 'Drag to move; tap empty space to deselect. In section, drag battens and sets to change height.');
}
function canvasSVG() {
  const st = stage(), v = st.venuePreset, g = geom();
  const wrapW = ($('#cvWrap') && $('#cvWrap').clientWidth) || 358;
  const W = Math.max(300, Math.round(wrapW));
  const side = V.view === 'side';
  const need = side ? (g.zMax - g.zMin) : (g.yMax - g.yMin);
  const H = side ? Math.round(clamp(W * 0.68, 300, 560)) : Math.round(clamp(W * 0.78, 320, 580));
  const { k, mx, my } = viewBox2({ xMin: g.xMin, xMax: g.xMax, viewNeed: need }, W, H, V.zoom);
  V._k = k; V._mx = mx; V._my = my; V._W = W; V._H = H; V._g = g; V._side = side;
  const S = side ? (y, z) => [mx + (y - g.xMin) * k, my + (g.zMax - z) * k] : (x, y) => [mx + (x - g.xMin) * k, my + (g.yMax - y) * k];
  V._S = S;
  const out = [];
  out.push('<svg id="cv" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" xmlns="http://www.w3.org/2000/svg" style="touch-action:none">');
  out.push('<defs><marker id="arw" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="var(--stage)"/></marker>' +
    '<pattern id="hatch" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="0" y2="6" stroke="rgba(255,111,97,.45)" stroke-width="1.4"/></pattern></defs>');
  // 배경 격자 (1m)
  const gx0 = Math.floor(g.xMin), gx1 = Math.ceil(g.xMax);
  for (let x = gx0; x <= gx1; x++) {
    const a = S(x, g.yMin), b = S(x, g.yMax);
    out.push('<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="rgba(150,170,210,' + (x === 0 ? '.26' : '.08') + ')" stroke-width="' + (x === 0 ? 1.2 : .7) + '"/>');
  }
  const gy0 = Math.floor(g.yMin), gy1 = Math.ceil(g.yMax);
  for (let y = gy0; y <= gy1; y++) {
    const a = S(g.xMin, y), b = S(g.xMax, y);
    out.push('<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="rgba(150,170,210,.08)" stroke-width=".7"/>');
  }
  if (!side) {
    // 밑그림
    const b = st.base;
    if (b && b.kind !== 'none' && b.url && b.pxPerM > 0) {
      const K = k / b.pxPerM, rot = (b.rot || 0) * Math.PI / 180;
      const cos = Math.cos(rot), sin = Math.sin(rot);
      const a = K * cos, bb = -K * sin, c = K * sin, d = K * cos;
      const e = mx + (b.ox - g.xMin) * k, f2 = my + (g.yMax - b.oy) * k;
      out.push('<image href="' + b.url + '" x="0" y="0" width="' + b.w + '" height="' + b.h + '" preserveAspectRatio="none" opacity="' + (b.opacity || .35) + '" transform="matrix(' + a + ' ' + bb + ' ' + c + ' ' + d + ' ' + e + ' ' + f2 + ')" style="pointer-events:none"/>');
    }
    // 무대 바닥
    const p1 = S(-g.SW / 2, 0), p2 = S(g.SW / 2, g.SD);
    out.push('<rect x="' + p1[0] + '" y="' + p2[1] + '" width="' + (p2[0] - p1[0]) + '" height="' + (p1[1] - p2[1]) + '" fill="rgba(241,184,70,.05)" stroke="rgba(241,184,70,.5)" stroke-width="1.4"/>');
    // 피트
    if (g.pit > 0) {
      const q1 = S(-g.SW / 2, -g.pit), q2 = S(g.SW / 2, 0);
      out.push('<rect x="' + q1[0] + '" y="' + q2[1] + '" width="' + (q2[0] - q1[0]) + '" height="' + (q1[1] - q2[1]) + '" fill="rgba(19,198,214,.06)" stroke="rgba(19,198,214,.4)" stroke-dasharray="4 3"/>');
    }
    // 프로시니엄 개구
    const a1 = S(-g.pw / 2, 0), a2 = S(g.pw / 2, 0);
    out.push('<line x1="' + a1[0] + '" y1="' + a1[1] + '" x2="' + a2[0] + '" y2="' + a2[1] + '" stroke="var(--gold)" stroke-width="3"/>');
    out.push('<text x="' + ((a1[0] + a2[0]) / 2) + '" y="' + (a1[1] + 14) + '" fill="var(--gold)" font-size="9.5" font-weight="800" text-anchor="middle">' + T('프로시니엄 ', 'PROSCENIUM ') + fmt(g.pw, 1) + 'm' + '</text>');
    // 바튼 라인
    (st.battens || []).forEach(bt => {
      const y = num(bt.zl), len = num(bt.len) || g.SW;
      const c1 = S(-len / 2, y), c2 = S(len / 2, y);
      out.push('<line data-batten="' + bt.id + '" x1="' + c1[0] + '" y1="' + c1[1] + '" x2="' + c2[0] + '" y2="' + c2[1] + '" stroke="' + (V.sel && V.sel.id === bt.id ? 'var(--gold)' : 'rgba(241,184,70,.5)') + '" stroke-width="' + (V.sel && V.sel.id === bt.id ? 2.6 : 1.3) + '" stroke-dasharray="7 4" style="cursor:pointer"/>');
      out.push('<text x="' + (c1[0] + 2) + '" y="' + (c1[1] - 3) + '" fill="var(--gold)" font-size="9" font-weight="800">' + bt.no + '</text>');
    });
    // 노드
    (st.nodes || []).forEach(n => {
      const [cx, cy] = S(num(n.x), num(n.y));
      const w = Math.max(0.2, num(n.w, 1)) * k, d = Math.max(0.2, num(n.d, 1)) * k;
      const col = (NODE_META[n.kind] || NODE_META.prop).c;
      const sel = V.sel && V.sel.id === n.id;
      out.push('<g data-node="' + n.id + '" style="cursor:move">' +
        '<rect x="' + (cx - w / 2) + '" y="' + (cy - d / 2) + '" width="' + w + '" height="' + d + '" rx="2" fill="' + nodeFill(n) + '" stroke="' + col + '" stroke-width="' + (sel ? 2.4 : 1.2) + '"/>' +
        '<text x="' + cx + '" y="' + (cy + 3.5) + '" fill="' + col + '" font-size="8.5" font-weight="800" text-anchor="middle">' + esc(String(n.name || '').slice(0, 12)) + '</text></g>');
    });
    // 동선
    (st.paths || []).forEach(pt => {
      if (!pt.pts || pt.pts.length < 2) return;
      const d = pt.pts.map((q, i) => (i ? 'L' : 'M') + S(q[0], q[1]).join(' ')).join(' ');
      out.push('<path d="' + d + '" fill="none" stroke="var(--stage)" stroke-width="1.6" stroke-dasharray="6 4" marker-end="url(#arw)" opacity=".85"/>');
    });
    if (V.draftPath.length) {
      const d = V.draftPath.map((q, i) => (i ? 'L' : 'M') + S(q[0], q[1]).join(' ')).join(' ');
      out.push('<path d="' + d + '" fill="none" stroke="var(--cyan)" stroke-width="1.8" stroke-dasharray="4 3"/>');
      V.draftPath.forEach(q => { const p = S(q[0], q[1]); out.push('<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3" fill="var(--cyan)"/>'); });
    }
    // 치수
    (st.dims || []).forEach(dm => {
      const a = S(dm.x1, dm.y1), b = S(dm.x2, dm.y2);
      const len = Math.hypot(num(dm.x2) - num(dm.x1), num(dm.y2) - num(dm.y1));
      out.push('<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="var(--text)" stroke-width="1" marker-start="url(#arw)" marker-end="url(#arw)" opacity=".75"/>');
      out.push('<text x="' + ((a[0] + b[0]) / 2) + '" y="' + ((a[1] + b[1]) / 2 - 5) + '" fill="var(--text)" font-size="9" font-weight="800" text-anchor="middle" paint-order="stroke" stroke="rgba(3,10,32,.85)" stroke-width="2.6">' + fmt(len, 2) + 'm</text>');
    });
    // 축척 점
    V.calib.forEach((q, i) => {
      const p = S(q[0], q[1]);
      out.push('<circle cx="' + p[0] + '" cy="' + p[1] + '" r="5" fill="none" stroke="var(--cyan)" stroke-width="2"/><text x="' + (p[0] + 8) + '" y="' + (p[1] - 6) + '" fill="var(--cyan)" font-size="9" font-weight="800">' + (i + 1) + '</text>');
    });
    if (V.calib.length === 2) {
      const a = S(V.calib[0][0], V.calib[0][1]), b = S(V.calib[1][0], V.calib[1][1]);
      out.push('<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="var(--cyan)" stroke-width="1.6" stroke-dasharray="5 3"/>');
    }
    // 축 라벨
    out.push('<text x="8" y="' + (H - 7) + '" fill="var(--dim)" font-size="9" font-weight="700">← SL / SR →</text>');
    out.push('<text x="8" y="14" fill="var(--dim)" font-size="9" font-weight="700">' + T('무대 ', 'stage ') + fmt(g.SW, 1) + ' × ' + fmt(g.SD, 1) + 'm</text>');
    out.push('<text x="' + (W - 8) + '" y="14" fill="var(--dim)" font-size="9" font-weight="700" text-anchor="end">↑ ' + T('무대 안쪽', 'UPSTAGE') + '</text>');
  } else {
    // ── 단면도 (무대 오른쪽에서 봄) ──
    const y0 = S(g.yMin, 0), y1 = S(g.yMax, 0);
    out.push('<rect x="0" y="' + y0[1] + '" width="' + W + '" height="' + (y1[1] - y0[1]) + '" fill="rgba(241,184,70,.04)"/>');
    // 바닥
    out.push('<line x1="0" y1="' + y0[1] + '" x2="' + W + '" y2="' + y0[1] + '" stroke="var(--gold)" stroke-width="2"/>');
    out.push('<text x="6" y="' + (y0[1] - 5) + '" fill="var(--gold)" font-size="9" font-weight="800">' + T('무대 바닥 0m', 'STAGE 0m') + '</text>');
    // 무대 깊이 눈금
    for (let y = 0; y <= Math.ceil(g.SD); y += 1) {
      const a = S(y, 0), b = S(y, 0.22);
      out.push('<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="rgba(241,184,70,.35)" stroke-width="1"/>');
      if (y % 2 === 0) out.push('<text x="' + a[0] + '" y="' + (a[1] - 6) + '" fill="var(--dim)" font-size="7" text-anchor="middle">' + y + 'm</text>');
    }
    // 그리드
    const gr = S(0, g.grid);
    out.push('<line x1="0" y1="' + gr[1] + '" x2="' + W + '" y2="' + gr[1] + '" stroke="rgba(147,164,196,.5)" stroke-width="1" stroke-dasharray="10 6"/>');
    out.push('<text x="6" y="' + (gr[1] - 5) + '" fill="var(--dim)" font-size="9" font-weight="800">' + T('그리드 ', 'GRID ') + fmt(g.grid, 1) + 'm</text>');
    // 피트
    if (g.pit > 0) {
      const pz = S(0, -g.pit);
      const pitDepthX = S(0, 0)[0];
      out.push('<rect x="0" y="' + y0[1] + '" width="' + pitDepthX + '" height="' + (pz[1] - y0[1]) + '" fill="rgba(19,198,214,.06)" stroke="rgba(19,198,214,.35)"/>');
      out.push('<text x="8" y="' + (pz[1] - 5) + '" fill="var(--cyan)" font-size="9" font-weight="800">PIT −' + fmt(g.pit, 1) + 'm</text>');
    }
    // 프로시니엄 개구 상단
    const ph = S(0, g.ph);
    out.push('<line x1="' + ph[0] + '" y1="' + ph[1] + '" x2="' + ph[0] + '" y2="' + y0[1] + '" stroke="var(--gold)" stroke-width="1.4" stroke-dasharray="3 3"/>');
    out.push('<text x="' + (ph[0] + 5) + '" y="' + (ph[1] - 5) + '" fill="var(--gold)" font-size="9" font-weight="800">PH ' + fmt(g.ph, 1) + 'm</text>');
    // 바튼
    (st.battens || []).forEach(bt => {
      const y = num(bt.zl), trim = num(bt.trim);
      const sel = V.sel && V.sel.id === bt.id;
      const gx = S(y, 0)[0];
      out.push('<line x1="' + gx + '" y1="' + gr[1] + '" x2="' + gx + '" y2="' + y0[1] + '" stroke="rgba(241,184,70,' + (sel ? '.4' : '.14') + ')" stroke-width="1" stroke-dasharray="3 4"/>');
      if (trim > 0) {
        const p = S(y, trim);
        const hangH = Math.max.apply(null, [0].concat((bt.hang || []).map(h => {
          const it = st.items.find(x => normName(x.name) === normName(h.name));
          return num(it && it.h, 0) || (num(h.weight) > 0 ? 1.6 : 0);
        })));
        const q = S(y, Math.max(trim - (hangH || 1), 0));
        if (hangH > 0) out.push('<rect x="' + (p[0] - 4) + '" y="' + p[1] + '" width="8" height="' + Math.abs(q[1] - p[1]) + '" fill="rgba(241,184,70,.2)" stroke="rgba(241,184,70,.55)"/>');
        out.push('<line x1="' + (p[0] - 11) + '" y1="' + p[1] + '" x2="' + (p[0] + 11) + '" y2="' + p[1] + '" stroke="var(--gold)" stroke-width="' + (sel ? 3.4 : 2.4) + '"/>');
        out.push('<g data-batten="' + bt.id + '" style="cursor:ns-resize"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (sel ? 7 : 5.4) + '" fill="transparent"/>' +
          '<text x="' + (p[0] + 14) + '" y="' + (p[1] + 3.5) + '" fill="var(--gold)" font-size="9" font-weight="800" paint-order="stroke" stroke="rgba(3,10,32,.85)" stroke-width="2.4">' + bt.no + ' · ' + fmt(trim, 1) + 'm</text></g>');
      } else {
        const p = S(y, g.grid);
        out.push('<g data-batten="' + bt.id + '" style="cursor:ns-resize"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (sel ? 6 : 3.6) + '" fill="none" stroke="rgba(241,184,70,' + (sel ? '.95' : '.5') + ')" stroke-width="1.4"/>' +
          '<text x="' + p[0] + '" y="' + (p[1] - 6) + '" fill="rgba(241,184,70,.65)" font-size="7.5" font-weight="800" text-anchor="middle">' + bt.no + '</text></g>');
      }
    });
    // 노드 (높이) — 서 있는 것
    (st.nodes || []).forEach(n => {
      const w = Math.max(0.15, num(n.d, 1));
      const a = S(num(n.y) - w / 2, num(n.z)), b = S(num(n.y) + w / 2, num(n.z) + num(n.h, 0.4));
      const col = (NODE_META[n.kind] || NODE_META.prop).c;
      const sel = V.sel && V.sel.id === n.id;
      out.push('<g data-node="' + n.id + '" style="cursor:move"><rect x="' + a[0] + '" y="' + b[1] + '" width="' + Math.max(1, Math.abs(b[0] - a[0])) + '" height="' + Math.max(1, Math.abs(a[1] - b[1])) + '" fill="' + nodeFill(n) + '" stroke="' + col + '" stroke-width="' + (sel ? 2.4 : 1.2) + '"/>' +
        '<text x="' + ((a[0] + b[0]) / 2) + '" y="' + (b[1] - 4) + '" fill="' + col + '" font-size="8.5" font-weight="800" text-anchor="middle" paint-order="stroke" stroke="rgba(3,10,32,.85)" stroke-width="2.4">' + esc(String(n.name || '').slice(0, 10)) + '</text></g>');
    });
    out.push('<text x="8" y="' + (H - 7) + '" fill="var(--dim)" font-size="9" font-weight="700">← ' + T('프로시니엄', 'proscenium') + ' / ' + T('무대 안쪽', 'upstage') + ' →</text>');
    out.push('<text x="' + (W - 8) + '" y="' + (H - 7) + '" fill="var(--dim)" font-size="9" font-weight="700" text-anchor="end">' + T('━ 트림 · ○ 그리드 대기', '━ trimmed · ○ parked') + '</text>');
  }
  if (!(st.base && st.base.pxPerM)) {
    out.push('<text x="' + (W / 2) + '" y="' + (H - 20) + '" fill="var(--warn)" font-size="9" font-weight="800" text-anchor="middle">' + T('축척 미보정 — 도면 없이 규격값으로 그린 참고 배치', 'Not calibrated — reference layout from spec values') + '</text>');
  }
  out.push('</svg>');
  return out.join('');
}
function inspectorHTML() {
  if (!V.sel) return '';
  if (V.sel.type === 'batten') {
    const b = (stage().battens || []).find(x => x.id === V.sel.id); if (!b) return '';
    const s = battenStats(stage()).find(x => x.b.id === b.id);
    return '<div class="card" style="margin-top:8px"><div class="row"><span class="pdot"></span><h3>' + T('바튼 ', 'Batten ') + b.no + '</h3><span class="grow"></span>' +
      '<button class="btn xs" data-act="sel-close">' + T('닫기', 'Close') + '</button></div>' +
      '<div class="fgrid g3" style="margin-top:9px">' +
        '<div><label class="lbl">ZL<span class="unit">m</span></label><input class="field mono" type="number" step="0.1" value="' + (b.zl || '') + '" onchange="bset(' + stage().battens.indexOf(b) + ',\'zl\',this.value)" /></div>' +
        '<div><label class="lbl">' + T('트림', 'Trim') + '<span class="unit">m</span></label><input class="field mono" type="number" step="0.1" value="' + (b.trim || '') + '" onchange="bset(' + stage().battens.indexOf(b) + ',\'trim\',this.value)" /></div>' +
        '<div><label class="lbl">S.W.L.<span class="unit">kg</span></label><input class="field mono" type="number" value="' + (b.swl || '') + '" onchange="bset(' + stage().battens.indexOf(b) + ',\'swl\',this.value)" /></div></div>' +
      '<div class="row" style="margin-top:8px;gap:6px"><span class="chip ' + (s ? s.level : '') + '">' + fmt(s ? s.load : 0) + ' / ' + fmt(b.swl) + 'kg</span>' +
        '<span class="chip">' + fmt(s ? s.pct : 0, 0) + '%</span><span class="grow"></span>' +
        '<button class="btn xs" data-act="hang-add" data-b="' + b.id + '">' + T('여기에 걸기', 'Hang here') + '</button></div></div>';
  }
  const n = (stage().nodes || []).find(x => x.id === V.sel.id); if (!n) return '';
  const i = stage().nodes.indexOf(n);
  const m = NODE_META[n.kind] || NODE_META.prop;
  const src = n.srcItem ? (stage().items || []).find(x => x.id === n.srcItem) : null;
  const srcQ = src ? Math.round(num(src.qty)) : 0;
  return '<div class="card" style="margin-top:8px"><div class="row"><span class="pdot" style="--c:' + m.c + '"></span><h3>' + esc(n.name || T('자재', 'Item')) + '</h3>' +
    '<span class="badge">' + T(m.ko, m.en) + '</span>' +
    (src ? '<span class="chip' + (srcQ > 0 && usedCount(src.id) > srcQ ? ' bad' : '') + '"><b>' + T('잔여 ', 'left ') + Math.max(0, srcQ - usedCount(src.id)) + ' / ' + srcQ + '</b></span>' : '') +
    '<span class="grow"></span>' +
    '<button class="btn xs danger" data-act="node-del" data-i="' + i + '">' + T('삭제', 'Delete') + '</button></div>' +
    '<div class="fgrid g3" style="margin-top:9px">' +
      '<div><label class="lbl">X<span class="unit">m</span></label><input class="field mono" type="number" step="0.1" value="' + fmt(num(n.x), 2) + '" onchange="nset(' + i + ',\'x\',this.value)" /></div>' +
      '<div><label class="lbl">Y<span class="unit">m</span></label><input class="field mono" type="number" step="0.1" value="' + fmt(num(n.y), 2) + '" onchange="nset(' + i + ',\'y\',this.value)" /></div>' +
      '<div><label class="lbl">Z<span class="unit">m</span></label><input class="field mono" type="number" step="0.1" value="' + fmt(num(n.z), 2) + '" onchange="nset(' + i + ',\'z\',this.value)" /></div>' +
      '<div><label class="lbl">W<span class="unit">m</span></label><input class="field mono" type="number" step="0.1" value="' + (n.w || '') + '" onchange="nset(' + i + ',\'w\',this.value)" /></div>' +
      '<div><label class="lbl">D<span class="unit">m</span></label><input class="field mono" type="number" step="0.1" value="' + (n.d || '') + '" onchange="nset(' + i + ',\'d\',this.value)" /></div>' +
      '<div><label class="lbl">H<span class="unit">m</span></label><input class="field mono" type="number" step="0.1" value="' + (n.h || '') + '" onchange="nset(' + i + ',\'h\',this.value)" /></div></div>' +
    '<div class="row" style="margin-top:8px;gap:6px"><span class="chip"><b>' + T('상단 ', 'top ') + fmt(num(n.z) + num(n.h), 2) + 'm</b></span>' +
      '<span class="grow"></span><button class="btn xs" data-act="node-to-batten" data-i="' + i + '">' + T('바튼에 걸기', 'Hang on batten') + '</button></div></div>';
}
function baseControls(b) {
  return '<div class="card" style="margin-top:10px"><div class="row"><span class="pdot" style="--c:var(--cyan)"></span><h3>' + T('밑그림', 'Base drawing') + '</h3>' +
    '<span class="grow"></span><span class="badge ' + (b.pxPerM ? 'gold' : '') + '">' + (b.pxPerM ? fmt(b.pxPerM, 1) + ' px/m' : T('축척 필요', 'needs scale')) + '</span></div>' +
    '<div class="row wrap-r" style="gap:8px;margin-top:9px">' +
      '<button class="btn xs" data-act="tool" data-v="calib">' + T('두 점으로 축척', 'Calibrate') + '</button>' +
      '<label class="chk" style="font-size:11.5px"><input type="checkbox" ' + (b.locked ? 'checked' : '') + ' onchange="baseSet(\'locked\',this.checked)" /> ' + T('잠금', 'Lock') + '</label>' +
      '<button class="btn xs" data-act="base-remove">' + T('빼기', 'Remove') + '</button></div>' +
    '<label class="lbl" style="margin-top:10px">' + T('투명도 ', 'Opacity ') + Math.round((b.opacity || .35) * 100) + '%</label>' +
    '<input type="range" min="0" max="100" value="' + Math.round((b.opacity || .35) * 100) + '" style="width:100%" oninput="baseSet(\'opacity\',this.value/100)" />' +
    '<p class="note-line" style="margin-top:6px">' + T('축척을 맞추기 전에는 치수·반입 판정을 신뢰하지 마세요. 값은 도면 원본과 대조해 확정합니다.', 'Until the scale is set, do not trust dimensions or load-in checks. Confirm against the original drawing.') + '</p></div>';
}
function baseSet(k, v) { const b = stage().base; b[k] = v; save(); if (location.hash.indexOf('#/s4') === 0) paintCanvas(); }

/* ── 캔버스 상호작용 ─────────────────────────────────── */
function mountCanvas() {
  const wrap = $('#cvWrap'); if (!wrap) return;
  if (wrap._bound) { paintCanvas(); return; }
  wrap._bound = true;
  wrap.addEventListener('pointerdown', onCanvasDown);
  wrap.addEventListener('pointermove', onCanvasMove);
  wrap.addEventListener('pointerup', onCanvasUp);
  wrap.addEventListener('pointercancel', onCanvasUp);
  wrap.addEventListener('dblclick', () => { if (V.tool === 'path' && V.draftPath.length > 1) finishPath(); });
}
function paintCanvas() {
  const wrap = $('#cvWrap'); if (!wrap) return;
  wrap.innerHTML = canvasSVG();
  const insp = $('#inspector'); if (insp) insp.innerHTML = inspectorHTML();
  const hint = $('#cvHint'); if (hint) hint.textContent = canvasHint();
  const stock = $('#stockHost'); if (stock) stock.innerHTML = stockHostHTML();
}
function evWorld(ev) {
  const svgEl = $('#cv'); if (!svgEl) return null;
  const pt = svgEl.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
  const m = svgEl.getScreenCTM(); if (!m) return null;
  const p = pt.matrixTransform(m.inverse());
  const g = V._g, k = V._k, mx = V._mx, my = V._my;
  if (!V._side) return { x: g.xMin + (p.x - mx) / k, y: g.yMax - (p.y - my) / k, sx: p.x, sy: p.y };
  return { x: g.xMin + (p.x - mx) / k, y: g.zMax - (p.y - my) / k, sx: p.x, sy: p.y, isSide: true };
}
function snap(v) { return Math.round(v * 10) / 10; }
function onCanvasDown(ev) {
  if (ev.button === 2) return;
  const w = evWorld(ev); if (!w) return;
  const nodeEl = ev.target.closest('[data-node]');
  const batEl = ev.target.closest('[data-batten]');
  if (batEl && V.tool === 'select') { V.sel = { type: 'batten', id: batEl.dataset.batten }; paintCanvas(); return; }
  if (nodeEl && V.tool === 'select') {
    const id = nodeEl.dataset.node;
    const n = (stage().nodes || []).find(x => x.id === id); if (!n) return;
    V.sel = { type: 'node', id: id };
    V.drag = { id: id, started: false, sx: w.sx, sy: w.sy, ox: num(n.x), oy: num(n.y), oz: num(n.z) };
    paintCanvas(); ev.preventDefault(); return;
  }
  if (batEl && V.view === 'side' && V.tool === 'select') return;
  // 빈 곳 — 도구 동작
  if (V.calibMode || V.tool === 'calib') {
    if (V.view === 'side') { toast(T('축척은 평면도에서 맞춥니다.', 'Calibrate on the plan view.')); return; }
    V.calib.push([w.x, w.y]);   /* 축척은 스냅 없이 — 0.1m 스냅이 축척 오차를 만든다 */
    if (V.calib.length === 2) { paintCanvas(); calibDialog(); } else paintCanvas();
    return;
  }
  if (V.tool === 'dim') {
    if (V.view === 'side') return;
    V.dimDraft = V.dimDraft || [];
    V.dimDraft.push([snap(w.x), snap(w.y)]);
    if (V.dimDraft.length === 2) {
      const st = stage(); st.dims = st.dims || [];
      st.dims.push({ id: uid('d'), x1: V.dimDraft[0][0], y1: V.dimDraft[0][1], x2: V.dimDraft[1][0], y2: V.dimDraft[1][1] });
      V.dimDraft = []; save(); paintCanvas();
    }
    return;
  }
  if (V.tool === 'path') {
    if (V.view === 'side') return;
    V.draftPath.push([snap(w.x), snap(w.y)]); paintCanvas(); return;
  }
  if (V.tool === 'door' || V.placeItem) {
    if (V.view === 'side') return;
    const kind = V.placeItem ? V.placeItem.cat : 'door';
    const st = stage();
    const it = V.placeItem;
    st.nodes.push({ id: uid('n'), kind: kind === 'door' ? 'door' : kind, name: it ? it.name : T('출입구', 'Door'),
      x: snap(w.x), y: snap(w.y), z: 0, rot: 0,
      w: it ? num(it.w, 1.2) : 1.2, d: it ? num(it.d, 1.2) : 0.3, h: it ? num(it.h, 1.2) : 2.1,
      srcItem: it ? it.id : '' });
    save(); paintCanvas();
    if (it) {
      const q = Math.round(num(it.qty)), u = usedCount(it.id);
      if (q > 0 && u > q) toast(T(it.name + ' — 보유 ' + q + '개를 넘었습니다 (' + u + '/' + q + ')', it.name + ' — over stock (' + u + '/' + q + ')'));
      else if (q > 0) toast(T(it.name + ' — 잔여 ' + (q - u) + ' / ' + q, it.name + ' — ' + (q - u) + ' of ' + q + ' left'));
    }
    if (V.tool === 'door') V.placeItem = null;
    return;
  }
  V.sel = null; paintCanvas();
}
function onCanvasMove(ev) {
  if (!V.drag) return;
  const w = evWorld(ev); if (!w) return;
  const st = stage(), n = (st.nodes || []).find(x => x.id === V.drag.id); if (!n) return;
  const dx = (w.sx - V.drag.sx) / V._k, dy = (w.sy - V.drag.sy) / V._k;
  if (!V._side) {
    n.x = snap(V.drag.ox + dx);
    n.y = snap(V.drag.oy - dy);
  } else {
    n.y = snap(V.drag.oy + dx);
    n.z = Math.max(-5, snap(V.drag.oz - dy));
  }
  V.drag.started = true;
  paintCanvas();
}
function onCanvasUp() {
  if (V.drag && V.drag.started) { save(); }
  V.drag = null;
}
function calibDialog() {
  const st = stage(), v = st.venuePreset;
  const a = V.calib[0], b = V.calib[1];
  const distW = Math.hypot(b[0] - a[0], b[1] - a[1]);
  openModal('<h3>' + T('축척 맞추기', 'Set the scale') + '</h3>' +
    '<p class="sub">' + T('두 점 사이의 실제 거리를 넣으세요. 두 점은 평면에서 수평인 선(프로시니엄·벽·바튼)이 좋습니다.', 'Enter the real distance between the two points. A horizontal line in plan (proscenium, wall, batten) works best.') + '</p>' +
    '<div class="row" style="gap:8px;margin-bottom:10px"><span class="chip">' + T('지금 ', 'now ') + fmt(distW, 2) + 'm</span><span class="chip">' + fmt((st.base.pxPerM || 0), 1) + ' px/m</span></div>' +
    '<label class="lbl">' + T('실제 거리', 'Real distance') + '<span class="unit">m</span></label>' +
    '<input class="field mono" id="calD" type="number" step="0.01" value="' + (v.pw ? v.pw : '') + '" />' +
    '<label class="lbl" style="margin-top:10px">' + T('기준선 이름 (선택)', 'Reference line (optional)') + '</label>' +
    '<input class="field" id="calN" placeholder="' + T('예: 프로시니엄 폭', 'e.g. proscenium width') + '" />' +
    '<div class="row" style="margin-top:14px"><button class="btn ghost sm" data-act="cal-cancel">' + T('취소', 'Cancel') + '</button><span class="grow"></span>' +
      '<button class="btn primary sm" data-act="cal-do">' + T('적용', 'Apply') + '</button></div>');
}
function applyCalib() {
  const st = stage(), b = st.base;
  const L = num($('#calD').value);
  if (!(L > 0)) { toast(T('실제 거리를 넣어 주세요.', 'Enter the real distance.')); return; }
  const a = V.calib[0], c = V.calib[1];
  const ppm = b.pxPerM || 1, rot = (b.rot || 0) * Math.PI / 180;
  const toPx = (w) => {
    const A = w[0] - b.ox, B = w[1] - b.oy;
    return [ppm * (A * Math.cos(rot) + B * Math.sin(rot)), ppm * (A * Math.sin(rot) - B * Math.cos(rot))];
  };
  const q1 = toPx(a), q2 = toPx(c);
  const dPx = Math.hypot(q2[0] - q1[0], q2[1] - q1[1]);
  if (!(dPx > 0)) { toast(T('두 점이 너무 가깝습니다. 다시 찍어 주세요.', 'The two points are too close — pick them again.')); return; }
  const newPpm = dPx / L;
  const ang = Math.atan2(c[1] - a[1], c[0] - a[0]);
  const newRot = rot - ang;
  b.pxPerM = newPpm;
  b.rot = newRot * 180 / Math.PI;
  b.ox = a[0] - (q1[0] * Math.cos(newRot) + q1[1] * Math.sin(newRot)) / newPpm;
  b.oy = a[1] - (q1[0] * Math.sin(newRot) - q1[1] * Math.cos(newRot)) / newPpm;
  b.date = new Date().toISOString().slice(0, 10);
  // 검증 — 두 번째 점이 예상 위치에 오는지
  const A = c[0] - b.ox, B = c[1] - b.oy;
  const w2 = [b.ox + (q2[0] * Math.cos(newRot) + q2[1] * Math.sin(newRot)) / newPpm,
              b.oy + (q2[0] * Math.sin(newRot) - q2[1] * Math.cos(newRot)) / newPpm];
  V.calib = []; V.calibMode = false; V.tool = 'select';
  closeModal(); save(); render();
  toast(T('축척 적용 — 1m = ', 'Scale set — 1 m = ') + fmt(newPpm, 1) + 'px' + (Math.abs(b.rot) > 0.05 ? ' · ' + T('회전 ', 'rotated ') + fmt(b.rot, 2) + '°' : '') + T(' · 치수선으로 한 번 더 확인하세요', ' · check once with a dimension'));
}
function finishPath() {
  if (V.draftPath.length < 2) { V.draftPath = []; paintCanvas(); return; }
  const st = stage(); st.paths = st.paths || [];
  const pts = V.draftPath.slice();
  let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  st.paths.push({ id: uid('p'), name: T('동선 ', 'Path ') + (st.paths.length + 1), pts: pts, m: +L.toFixed(2), sec: Math.round(L / 1.2) });
  V.draftPath = []; save(); paintCanvas();
  toast(T('동선 ', 'Path ') + fmt(L, 1) + 'm · ' + T('약 ', 'about ') + Math.round(L / 1.2) + T('초 (1.2m/s)', 's at 1.2 m/s'));
}
function nset(i, k, v) { const st = stage(); if (!st.nodes[i]) return; st.nodes[i][k] = num(v); save(); paintCanvas(); }
function undo() {
  if (!V.undoStack || !V.undoStack.length) { toast(T('되돌릴 작업이 없습니다.', 'Nothing to undo.')); return; }
  const prev = V.undoStack.pop();
  const p = P(); p.stage = Object.assign(blankStage(), JSON.parse(prev));
  save(); render();
}
function pushUndo() {
  const st = stage();
  V.undoStack = V.undoStack || [];
  V.undoStack.push(JSON.stringify(st));
  if (V.undoStack.length > 20) V.undoStack.shift();
}

/* ── 스냅샷 · 밑도면 JSON ─────────────────────────────── */
function snapshotPNG() {
  const svg = $('#cv'); if (!svg) return;
  const clone = svg.cloneNode(true);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const cs = getComputedStyle(document.documentElement);
  // CSS 변수를 실제 색으로 바꿔 넣는다 (외부 CSS 없이 그리기)
  const vars = { 'var(--stage)': cs.getPropertyValue('--stage') || '#F1B846', 'var(--gold)': cs.getPropertyValue('--gold') || '#F1B846',
    'var(--cyan)': cs.getPropertyValue('--cyan') || '#13C6D6', 'var(--light)': cs.getPropertyValue('--light') || '#B06BFF',
    'var(--house)': cs.getPropertyValue('--house') || '#FF8A5B', 'var(--text)': cs.getPropertyValue('--text') || '#EEF4FF',
    'var(--dim)': cs.getPropertyValue('--dim') || '#6C7C9C', 'var(--warn)': cs.getPropertyValue('--warn') || '#FFB020' };
  let str = new XMLSerializer().serializeToString(clone);
  Object.keys(vars).forEach(k => { str = str.split(k).join(vars[k].trim()); });
  const bg = document.documentElement.dataset.theme === 'light' ? '#F4F7FC' : '#050A17';
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = Math.round(V._W * 2); c.height = Math.round(V._H * 2);
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    c.toBlob(blob => {
      const p = P();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = ((p.title || 'w-stage-plot') + '-' + (V.view === 'side' ? 'section' : 'plan') + '.png').replace(/[\\/:*?"<>|]/g, '_');
      a.click(); setTimeout(() => URL.revokeObjectURL(url), 1500);
    });
  };
  img.onerror = () => toast(T('이미지를 만들지 못했습니다.', 'Could not build the image.'));
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str);
}
function baseJSON() {
  const p = P(), st = p.stage, b = st.base, g = geom();
  const doc = {
    type: 'w_artsound_base', app: 'w-stage-plot', version: '2026-12-10', unit: 'm',
    projectId: p.id, venueId: (p.venue && p.venue.name) || '', venueName: (p.venue && p.venue.name) || st.venuePreset.name || '',
    venueSpec: { pw: g.pw, ph: g.ph, stageW: g.SW, stageD: g.SD, grid: g.grid, pit: g.pit, wings: st.venuePreset.wings },
    origin: [0, 0], zeroLine: 0, centerLine: true,
    calibration: { pxPerM: b.pxPerM || 0, rot: b.rot || 0, ox: b.ox || 0, oy: b.oy || 0, capturedAt: b.date || '' },
    drawing: b.kind !== 'none' ? { kind: b.kind, name: b.name, w: b.w, h: b.h, url: (b.url && b.url.length < 1600000) ? b.url : '' } : null,
    battens: (st.battens || []).map(x => ({ no: x.no, name: x.name, zl: x.zl, len: x.len, swl: x.swl, drive: x.drive })),
    nodes: st.nodes || [], paths: st.paths || [], dims: st.dims || [],
    lockedDuringShow: false
  };
  download(((p.title || 'base') + '.wbase.json').replace(/[\\/:*?"<>|]/g, '_'), JSON.stringify(doc, null, 2));
  toast(T('밑도면 JSON을 내려받았습니다 — 다른 파트 앱이 같은 좌표를 씁니다.', 'Base drawing JSON downloaded — other part apps share its coordinates.'));
}

/* ── 3·4단계 액션 ─────────────────────────────────────── */
function hangSheet(battenId) {
  const st = stage();
  const bsel = st.battens.map((b, i) => ({ v: b.id, l: T('바튼 ', 'Batten ') + b.no + (num(b.zl) ? ' · ZL ' + fmt(b.zl, 2) + 'm' : ''), s: T('S.W.L. ', 'S.W.L. ') + fmt(b.swl) + 'kg' }));
  const items = st.items.slice();
  openSheet('<div class="grip"></div><h3>' + T('바튼에 걸기', 'Hang on a batten') + '</h3>' +
    '<label class="lbl">' + T('바튼', 'Batten') + '</label>' + cdd('hb', battenId || (st.battens[0] && st.battens[0].id) || '', bsel) +
    '<label class="lbl" style="margin-top:10px">' + T('매다는 것', 'Hanging item') + '</label>' +
    cdd('hi', items[0] ? items[0].id : 'free', items.map(it => ({ v: it.id, l: it.name, s: T('중량 ', 'weight ') + fmt(it.weight) + 'kg' + (it.h ? ' · H ' + it.h + 'm' : '') })).concat([{ v: 'free', l: T('직접 입력', 'Enter manually'), s: '' }])) +
    '<div class="fgrid g3" style="margin-top:10px"><div><label class="lbl">' + T('단위 중량', 'Unit kg') + '</label><input class="field mono" id="hwt" type="number" /></div>' +
      '<div><label class="lbl">' + T('수량', 'Qty') + '</label><input class="field mono" id="hqty" type="number" value="1" /></div>' +
      '<div><label class="lbl">' + T('트림', 'Trim') + '<span class="unit">m</span></label><input class="field mono" id="htrim" type="number" step="0.1" /></div></div>' +
    '<label class="lbl" style="margin-top:10px">' + T('이름 (직접 입력일 때)', 'Name (manual)') + '</label><input class="field" id="hname" placeholder="" />' +
    '<div class="row" style="margin-top:14px"><button class="btn sm ghost" data-act="close-sheet">' + T('취소', 'Cancel') + '</button><span class="grow"></span>' +
      '<button class="btn primary sm" data-act="hang-do">' + T('걸기', 'Hang') + '</button></div>', function () {
      V.hangBatten = battenId || (st.battens[0] && st.battens[0].id) || '';
      V.hangItem = items[0] ? items[0].id : 'free';
      window.__cddOpts = window.__cddOpts || {};
      window.__cddOpts.hb = bsel;
      window.__cddOpts.hi = items.map(it => ({ v: it.id, l: it.name, s: T('중량 ', 'weight ') + fmt(it.weight) + 'kg' })).concat([{ v: 'free', l: T('직접 입력', 'Enter manually'), s: '' }]);
      window.__cddPick = window.__cddPick || {};
      window.__cddPick.hb = function (v) {
        V.hangBatten = v;
        const b = st.battens.find(x => x.id === v);
        const el = document.querySelector('[data-cdd="hb"] .cdd-btn .v');
        if (el && b) { el.textContent = T('바튼 ', 'Batten ') + b.no; el.classList.remove('ph'); }
        const tr = $('#htrim'); if (tr && b && !tr.value) tr.value = '';
      };
      window.__cddPick.hi = function (v) {
        V.hangItem = v;
        const it = st.items.find(x => x.id === v);
        const el = document.querySelector('[data-cdd="hi"] .cdd-btn .v');
        if (el) { el.textContent = it ? it.name : T('직접 입력', 'Enter manually'); el.classList.remove('ph'); }
        const w = $('#hwt'); if (w) w.value = it ? it.weight : '';
        const nm = $('#hname'); if (nm) nm.value = it ? it.name : '';
      };
      cddBind($('#sheetHost'));
    });
}
function hangDo() {
  const st = stage();
  const b = st.battens.find(x => x.id === V.hangBatten);
  if (!b) { toast(T('바튼을 골라 주세요.', 'Pick a batten.')); return; }
  const it = st.items.find(x => x.id === V.hangItem);
  const name = ($('#hname').value || '').trim() || (it ? it.name : '');
  const wt = num($('#hwt').value, it ? it.weight : 0);
  const qty = num($('#hqty').value, 1) || 1;
  const trim = num($('#htrim').value);
  if (!name) { toast(T('이름을 넣어 주세요.', 'Give it a name.')); return; }
  b.hang = b.hang || [];
  b.hang.push({ id: uid('h'), name: name, weight: wt, qty: qty, itemId: it ? it.id : '' });
  if (trim > 0) b.trim = trim;
  save(); closeSheet(); render();
  const load = hangWeight(b);
  toast(T('바튼 ', 'Batten ') + b.no + ' — ' + fmt(load) + ' / ' + fmt(b.swl) + 'kg' + (num(b.swl) > 0 ? ' (' + fmt(load / b.swl * 100, 0) + '%)' : ''));
}
function sceneAdd() {
  const st = stage();
  openSheet('<div class="grip"></div><h3>' + T('장면 추가', 'Add scene') + '</h3>' +
    '<label class="lbl">' + T('장면 이름', 'Scene name') + '</label><input class="field" id="scN" placeholder="' + T('예: 오프닝', 'e.g. Opening') + '" />' +
    '<label class="lbl" style="margin-top:10px">' + T('전환 내용', 'Change') + '</label><input class="field" id="scT" placeholder="' + T('예: 라이저 2동 후진 2m', 'e.g. move risers back 2 m') + '" />' +
    '<div class="fgrid" style="margin-top:10px"><div><label class="lbl">' + T('인원', 'Crew') + '</label><input class="field mono" id="scC" type="number" /></div>' +
      '<div><label class="lbl">' + T('시간', 'Seconds') + '</label><input class="field mono" id="scS" type="number" /></div></div>' +
    '<div class="row" style="margin-top:14px"><button class="btn sm ghost" data-act="close-sheet">' + T('취소', 'Cancel') + '</button><span class="grow"></span>' +
      '<button class="btn primary sm" data-act="scene-do">' + T('추가', 'Add') + '</button></div>');
}
function sceneDo() {
  const st = stage();
  st.scenes = st.scenes || [];
  st.scenes.push({ id: uid('s'), no: st.scenes.length + 1, name: $('#scN').value.trim() || T('장면 ', 'Scene ') + (st.scenes.length + 1),
    text: $('#scT').value.trim(), crew: num($('#scC').value), sec: num($('#scS').value), trims: {} });
  save(); closeSheet(); render();
}
function sceneTrimSheet(i) {
  const st = stage(), s = st.scenes[i]; if (!s) return;
  openSheet('<div class="grip"></div><h3>' + esc(s.name || T('장면', 'Scene')) + ' — ' + T('바튼 트림', 'batten trims') + '</h3>' +
    '<p class="sub">' + T('비워 두면 1단계의 기본 트림을 씁니다.', 'Leave blank to use the step 1 default.') + '</p>' +
    (st.battens.length ? st.battens.map((b, k) => '<div class="row" style="gap:8px;margin-bottom:7px"><span style="width:60px;font-size:11.5px;font-weight:800">' + T('바튼 ', 'Bt ') + b.no + '</span>' +
      '<input class="field mono" style="height:38px" type="number" step="0.1" placeholder="' + (b.trim || '') + '" value="' + ((s.trims && s.trims[b.no]) || '') + '" onchange="trimSet(' + i + ',' + b.no + ',this.value)" /></div>').join('')
      : '<p class="note-line">' + T('바튼이 없습니다.', 'No battens.') + '</p>') +
    '<button class="close" data-act="close-sheet">' + T('닫기', 'Close') + '</button>');
}
function trimSet(i, no, v) { const s = stage().scenes[i]; if (!s) return; s.trims = s.trims || {}; if (v === '') delete s.trims[no]; else s.trims[no] = num(v); save(); }
function exportSchedCsv() {
  const st = stage();
  const head = '바툰,이름,ZL m,트림 m,길이 m,S.W.L. kg,매단 것,단위kg,수량,합계kg,사용률%';
  const rows = [];
  battenStats(st).forEach(s => {
    if (!s.load) return;
    (s.b.hang || []).forEach(h => {
      rows.push([s.b.no, s.b.name, s.b.zl, s.b.trim, s.b.len, s.b.swl, h.name, h.weight, num(h.qty, 1), num(h.weight) * (num(h.qty, 1) || 1), fmt(s.pct, 1)].join(','));
    });
    rows.push([s.b.no, s.b.name, s.b.zl, s.b.trim, s.b.len, s.b.swl, 'TOTAL', '', '', s.load, fmt(s.pct, 1)].join(','));
  });
  download('w-stage-plot-batten-schedule.csv', '\ufeff' + head + '\n' + rows.join('\n'), 'text/csv');
}
function exportSceneCsv() {
  const st = stage();
  const head = '장면,이름,전환 내용,인원,초,LX,바튼별 트림';
  const rows = (st.scenes || []).map(s => {
    const trims = Object.keys(s.trims || {}).map(k => k + ':' + s.trims[k]).join(' / ');
    return [s.no, s.name, s.text, s.crew, s.sec, s.lx || '', trims].join(',');
  });
  download('w-stage-plot-change-sheet.csv', '\ufeff' + head + '\n' + rows.join('\n'), 'text/csv');
}

/* ═══════════════════════════════════════════════════════════════
   무대 비품 임포트 — 공연장 홈페이지 · 무대비품내역 문서
   ─ 읽기: 주소 · 붙여넣기 · 파일(xlsx · csv · html · txt · pdf)
   ─ 확인: 미리보기에서 분류·규격·수량을 고치고 필요한 항목만 등록
   ─ 저장: 1단계 보유 설비 + 공연장 비품 DB(다음 공연에서 다시 불러오기)
   ─ 연동: 4단계 배치에서 실제 규격으로 그리고 잔여 수량을 센다
   ═══════════════════════════════════════════════════════════════ */
const FIX_KIND = {
  riser:   { ko: '덧마루', en: 'Deck',        w: 1.2,  d: 1.2, h: 0.15 },
  stand:   { ko: '보면대', en: 'Music stand', w: 0.55, d: 0.55, h: 1.35 },
  chair:   { ko: '의자',   en: 'Chair',       w: 0.45, d: 0.45, h: 0.9 },
  podium:  { ko: '단상',   en: 'Podium',      w: 1.2,  d: 1.2, h: 0.3 },
  piano:   { ko: '피아노', en: 'Piano',       w: 1.5,  d: 2.0, h: 1.0 },
  steps:   { ko: '계단',   en: 'Steps',       w: 3.0,  d: 1.2, h: 0.6 },
  floor:   { ko: '플로어', en: 'Floor',       w: 3.6,  d: 3.6, h: 0.02 },
  barrier: { ko: '바리케이드', en: 'Barrier', w: 2.0,  d: 0.3, h: 1.1 },
  screen:  { ko: '스크린', en: 'Screen',      w: 4.0,  d: 0.1, h: 3.0 },
  shell:   { ko: '반사판', en: 'Acoustic shell', w: 2.0, d: 0.1, h: 6.0 },
  prop:    { ko: '대도구', en: 'Prop',        w: 1.2,  d: 1.2, h: 1.0 },
  mask:    { ko: '막',     en: 'Mask',        w: 6.0,  d: 0.2, h: 6.0 },
  other:   { ko: '기타',   en: 'Other',       w: 1.0,  d: 1.0, h: 1.0 }
};
/* 분류는 위에서부터 먼저 맞는 규칙을 쓴다 — '덧마루'가 '마루(플로어)'보다 먼저다 */
const FIX_RULES = [
  ['riser',   /(덧마루|라이저|보조무대|riser)/i],
  ['stand',   /(보면대|악보대|지휘\s*보면|music\s*stand)/i],
  ['chair',   /(의자|체어|스툴|chair|stool)/i],
  ['podium',  /(지휘단|지휘대|지휘자|단상|podium|conductor)/i],
  ['piano',   /(피아노|그랜드|업라이트|piano)/i],
  ['steps',   /(합창|계단|스텝|chorus|steps?)/i],
  ['floor',   /(댄스|플로어|마루|dance\s*floor|매트)/i],
  ['barrier', /(바리케이드|펜스|barrier|fence)/i],
  ['screen',  /(스크린|screen|프로젝션|projection)/i],
  ['shell',   /(반사판|어쿠스틱\s*셸|음향판|shell|reflector)/i],
  ['prop',    /(대도구|소품|세트|prop)/i],
  ['mask',    /(막|커튼|curtain)/i]
];
const FIX_DIM = /\d+(?:[.,]\d+)?\s*(?:mm|cm|m)?\s*[×xX*✕]\s*\d+(?:[.,]\d+)?/;

function fixKindOf(text) {
  const s = String(text == null ? '' : text).replace(/\s+/g, ' ');
  for (let i = 0; i < FIX_RULES.length; i++) if (FIX_RULES[i][1].test(s)) return FIX_RULES[i][0];
  return '';
}
function fixCatOf(sub) {
  return sub === 'riser' ? 'riser' : sub === 'mask' ? 'mask' : sub === 'prop' ? 'prop' : 'fixture';
}
function fixSubLabel(sub) {
  const k = FIX_KIND[sub] || FIX_KIND.other;
  return T(k.ko, k.en);
}
function fixKindColor(sub) {
  if (sub === 'riser') return 'var(--cyan)';
  if (sub === 'mask') return 'var(--stage)';
  if (sub === 'prop') return 'var(--light)';
  return 'var(--fix)';
}
/* 값 → 미터. 단위가 없으면 100 이상은 mm, 25 이상은 cm로 본다 */
function fixM(v, unit) {
  const n = parseFloat(String(v == null ? '' : v).replace(/,/g, ''));
  if (!isFinite(n) || n <= 0) return 0;
  const u = String(unit || '').toLowerCase();
  if (u === 'mm') return n / 1000;
  if (u === 'cm') return n / 100;
  if (u === 'm') return n;
  if (n >= 100) return n / 1000;
  if (n >= 25) return n / 100;
  return n;
}
function fixDims(s) {
  const m = String(s == null ? '' : s).match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?\s*[×xX*✕]\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?(?:\s*[×xX*✕]\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?)?/);
  if (!m) return null;
  const u = m[2] || m[4] || m[6];
  const w = fixM(m[1], m[2] || u), d = fixM(m[3], m[4] || u), h = m[5] ? fixM(m[5], m[6] || u) : 0;
  if (!(w > 0 && d > 0)) return null;
  return { w: Math.round(w * 1000) / 1000, d: Math.round(d * 1000) / 1000, h: Math.round(h * 1000) / 1000 };
}
function fixQty(s) {
  const t = String(s == null ? '' : s).replace(/,/g, '').replace(/\s+/g, ' ').trim();
  if (!t) return 0;
  let m = t.match(/^(\d{1,4})\s*(?:개|조|매|대|장|set|sets|ea|개입|개소|점)?$/i);
  if (m && +m[1] <= 999) return +m[1];
  m = t.match(/(?:수량|보유|개수|qty)\s*[:\-]?\s*(\d{1,4})/i);
  if (m && +m[1] <= 999) return +m[1];
  m = t.match(/(\d{1,4})\s*(?:개|조|매|대|장|set|ea)\b/i);
  if (m && +m[1] <= 999) return +m[1];
  return 0;
}
function fixCleanName(s) {
  let t = String(s == null ? '' : s).replace(/[\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
  t = t.replace(/[〃″"]+/g, ' ');
  t = t.replace(/\d+(?:[.,]\d+)?\s*(?:mm|cm|m)?\s*[×xX*✕]\s*\d+(?:[.,]\d+)?(?:\s*(?:mm|cm|m))?(?:\s*[×xX*✕]\s*\d+(?:[.,]\d+)?\s*(?:mm|cm|m)?)?/g, ' ');
  t = t.replace(/\d{1,4}\s*(?:개|조|매|대|장|set|EA|ea|개입|개소)/g, ' ');
  t = t.replace(/^[-–—:·*•+#\s|]+|[-–—:·*•+#\s|]+$/g, '').replace(/\s+/g, ' ').trim();
  return t.slice(0, 40);
}
/* 한 행(칸 배열) → 비품 후보 1건. 분류를 못 찾으면 null.
   ctx.group·ctx.name 은 병합 칸과 '〃'(위와 같음)을 이어받기 위한 값이다. */
function fixRowCand(cells, ctx) {
  ctx = ctx || {};
  const cl = cells.map(c => String(c == null ? '' : c).replace(/[\u00a0]/g, ' ').replace(/\s+/g, ' ').trim());
  const all = cl.join(' ').trim();
  if (!all) return null;
  if (/^(계|합계|소계|총계|누계|total)(\s|$|:)/i.test(all)) return null;
  if (/(품명|품목)/.test(all) && /(규\s*격|수량|qty|spec)/i.test(all) && !fixKindOf(all)) return null;

  let specI = -1, qtyI = -1;
  cl.forEach((c, i) => { if (specI < 0 && FIX_DIM.test(c)) specI = i; });
  for (let i = cl.length - 1; i >= 0; i--) {
    if (i === specI) continue;
    if (FIX_DIM.test(cl[i])) continue;
    if (fixQty(cl[i]) > 0) { qtyI = i; break; }
  }
  const txt = [];
  cl.forEach((c, i) => {
    if (i === specI || i === qtyI || !c) return;
    if (c === '〃' || c === '"' || c === '-') return;
    if (/^\d{1,4}$/.test(c) || /^\d{1,4}\s*(?:개|조|매|대|장|set|ea)$/i.test(c)) return;
    txt.push(i);
  });

  let groupTxt = ctx.group || '', nameTxt = '';
  if (txt.length >= 2) { groupTxt = cl[txt[0]]; nameTxt = cl[txt[1]]; }
  else if (txt.length === 1) { nameTxt = cl[txt[0]]; }
  let kind = fixKindOf(nameTxt);
  let name = fixCleanName(nameTxt);
  if (!kind) {
    /* 이름이 규격 칸에 섞였거나(′덧마루 2,400×1,200′) 한 칸짜리 줄인 경우 */
    const cands = [];
    if (specI >= 0) cands.push(fixCleanName(cl[specI]));
    if (!txt.length) cl.forEach(c => cands.push(fixCleanName(c)));
    for (let i = 0; i < cands.length; i++) {
      const k2 = fixKindOf(cands[i]);
      if (k2) { kind = k2; name = cands[i]; break; }
    }
  }
  if (!kind && !nameTxt && ctx.name) { nameTxt = ctx.name; kind = fixKindOf(nameTxt); name = fixCleanName(nameTxt); }
  if (!kind && groupTxt) {
    const gk = fixKindOf(groupTxt);
    if (gk) { kind = gk; name = fixCleanName(groupTxt + ' ' + (name || nameTxt)); }
  }
  if (!kind) return null;
  const dims = specI >= 0 ? fixDims(cl[specI]) : null;
  let qty = qtyI >= 0 ? fixQty(cl[qtyI]) : 0;
  if (!qty && cl.length === 1) {
    const tail = all.match(/(\d{1,4})\s*(?:개|조|매|대|장)?$/);
    if (tail && +tail[1] > 0 && +tail[1] <= 999 && !/[×xX]\s*$/.test(all.slice(0, tail.index))) qty = +tail[1];
  }
  /* 한 칸짜리 글줄은 목록 항목일 때만 받는다 — 설명문·홍보문이 비품으로 잡히지 않게 */
  if (cl.length === 1) {
    if (all.length > 44) return null;
    if (!dims && !qty) return null;
  }
  if (!name) name = fixSubLabel(kind);
  if (cl.length === 1 && qty > 0) {
    name = fixCleanName(name.replace(new RegExp('(^|\\s)' + qty + '\\s*(?:개|조|매|대|장|set|EA|ea)?\\s*$', 'i'), ' '));
  }
  const k = FIX_KIND[kind] || FIX_KIND.other;
  return {
    cat: fixCatOf(kind), sub: kind, name: name, group: groupTxt,
    w: dims ? dims.w : k.w, d: dims ? dims.d : k.d, h: dims && dims.h ? dims.h : k.h,
    dimKnown: !!(dims && dims.w && dims.d), qty: qty || 1, qtyKnown: !!qty
  };
}
function fixGridCand(grid) {
  const out = [], byKey = {}, ctx = { group: '', name: '' };
  grid.forEach(cells => {
    const c = fixRowCand(cells, ctx);
    if (!c) return;
    ctx.group = c.group || ctx.group;
    ctx.name = c.name || ctx.name;
    const key = [c.cat, normName(c.name), c.w, c.d, c.h].join('|');
    if (byKey[key]) { byKey[key].qty += c.qty; return; }
    c.id = 'fx_' + out.length;
    byKey[key] = c;
    out.push(c);
  });
  return out.slice(0, 300);
}
function fixLinesGrid(text) {
  const out = [];
  String(text == null ? '' : text).replace(/\r/g, '').split('\n').forEach(line => {
    const t = line.replace(/[\u00a0]/g, ' ').trim();
    if (!t) return;
    if (/^[-=_*·.\s]+$/.test(t)) return;
    if (/^\|?[\s:|-]+\|?$/.test(t) && t.indexOf('-') >= 0) return;
    if (t.indexOf('|') >= 0) {
      const cells = t.split('|').map(s => s.trim());
      while (cells.length && !cells[0]) cells.shift();
      while (cells.length && !cells[cells.length - 1]) cells.pop();
      if (cells.length) { out.push(cells); return; }
    }
    if (t.indexOf('\t') >= 0) { out.push(t.split('\t').map(s => s.trim())); return; }
    const segs = t.split(/\s*[,·、]\s*(?=[^\d])/).filter(Boolean);
    if (segs.length > 1) { segs.forEach(s => out.push([s.trim()])); return; }
    out.push([t]);
  });
  return out;
}
function fixHtmlGrid(html) {
  let doc = null;
  try { doc = new DOMParser().parseFromString(String(html), 'text/html'); } catch (e) { doc = null; }
  if (!doc || !doc.body) return [];
  Array.prototype.forEach.call(doc.querySelectorAll('script,style,noscript'), el => { if (el.parentNode) el.parentNode.removeChild(el); });
  const rows = [];
  Array.prototype.forEach.call(doc.querySelectorAll('tr'), tr => {
    const cells = Array.prototype.map.call(tr.querySelectorAll('th,td'), td => td.textContent || '');
    if (cells.join('').trim()) rows.push(cells);
  });
  if (rows.length) return rows;
  Array.prototype.forEach.call(doc.querySelectorAll('p,div,li,br,h1,h2,h3,h4,h5,dd,dt'), el => { el.appendChild(doc.createTextNode('\n')); });
  return fixLinesGrid(doc.body.textContent || '');
}
function parseFixtureText(raw) {
  const text = String(raw == null ? '' : raw);
  let grid = [];
  if (/<(table|tr|td|th|li|p|div)[\s>]/i.test(text)) {
    grid = fixHtmlGrid(text);
    if (!grid.length) grid = fixLinesGrid(text.replace(/<[^>]+>/g, '\n'));
  } else {
    grid = fixLinesGrid(text);
  }
  return { grid: grid, items: fixGridCand(grid) };
}
/* ── 가져오기 — 주소 · 붙여넣기 · 파일 ───────────────── */
function fixFetch(url) {
  const u = /^https?:\/\//i.test(String(url || '').trim()) ? String(url).trim() : 'https://' + String(url || '').trim();
  const get = (target, kind) => new Promise((res) => {
    let done = false;
    const t = setTimeout(() => { if (!done) { done = true; res(null); } }, 10000);
    fetch(target, { cache: 'no-store' }).then(r => {
      if (r && r.status === 429) { V.readerBusy = Date.now(); V.reader429 = (V.reader429 || 0) + 1; throw new Error('429'); }
      if (!r || !r.ok) throw new Error('http');
      return kind === 'json' ? r.json() : r.text();
    }).then(v => {
      if (done) return; done = true; clearTimeout(t);
      V.readerBusy = 0;
      const out = kind === 'json' ? (v && (v.text || v.html || v.body)) : v;
      const s = out == null ? '' : String(out);
      /* 판독 서비스가 실패하면 오류 JSON 을 돌려준다 — 글로 보지 않는다 */
      if (/^\s*\{\s*"data"\s*:\s*null/.test(s) || /"readableMessage"\s*:/.test(s.slice(0, 400))) { res(null); return; }
      res(s.length > 60 ? s : null);
    }).catch(() => { if (!done) { done = true; clearTimeout(t); res(null); } });
  });
  /* 공개 자료 페이지는 브라우저가 직접 열 수 없다(CORS). 판독 서비스를 거쳐 글자로 받는다.
     배포된 자사 프록시가 있으면(health 가 알려 준다) 그쪽이 먼저다. */
  const viaOwn = () => (V.apiCaps && V.apiCaps.pageText)
    ? get(API + '/api/page-text?url=' + encodeURIComponent(u), 'json').then(t => t ? { text: t, via: 'proxy' } : null)
    : Promise.resolve(null);
  const viaReader = () => get('https://r.jina.ai/' + u, 'text').then(t => t ? { text: t, via: 'reader' } : null);
  return viaOwn().then(r => r || viaReader());
}
function fixLoadXlsx() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    s.onload = () => window.XLSX ? res(window.XLSX) : rej(new Error('xlsx'));
    s.onerror = () => rej(new Error('xlsx'));
    document.head.appendChild(s);
  });
}
function fixLoadPdf() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    s.onload = () => {
      try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; } catch (e) {}
      res(window.pdfjsLib);
    };
    s.onerror = () => rej(new Error('pdf'));
    document.head.appendChild(s);
  });
}
function fixXlsxText(buf) {
  return fixLoadXlsx().then(XLSX => {
    const wb = XLSX.read(new Uint8Array(buf), { type: 'array' });
    const lines = [];
    (wb.SheetNames || []).forEach(nm => {
      const ws = wb.Sheets[nm];
      if (!ws) return;
      const grid = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
      grid.forEach(row => {
        const cells = (row || []).map(c => String(c == null ? '' : c).trim());
        if (cells.join('')) lines.push(cells.join('\t'));
      });
    });
    return lines.join('\n');
  });
}
function fixPdfText(buf) {
  return fixLoadPdf().then(lib => lib.getDocument({ data: buf }).promise).then(pdf => {
    const pages = [];
    for (let i = 1; i <= Math.min(pdf.numPages, 8); i++) pages.push(i);
    return pages.reduce((p, n) => p.then(acc => pdf.getPage(n).then(pg => pg.getTextContent()).then(tc => {
      const rows = {};
      (tc.items || []).forEach(it => {
        const y = Math.round((it.transform ? it.transform[5] : 0) / 3);
        (rows[y] = rows[y] || []).push(it.str);
      });
      Object.keys(rows).sort((a, b) => b - a).forEach(k => acc.push(rows[k].join(' ')));
      return acc;
    })), Promise.resolve([]));
  }).then(rows => rows.join('\n'));
}
function fixPickFile() {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.xlsx,.xls,.csv,.tsv,.txt,.html,.htm,.pdf';
  inp.onchange = () => {
    const f = inp.files[0];
    if (!f) return;
    const nm = String(f.name || '').toLowerCase();
    const fail = () => toast(T('파일을 읽지 못했습니다. 다른 형식으로 저장해 올려 주세요.', 'Could not read the file — save it in another format and try again.'));
    if (/\.(xlsx|xls)$/.test(nm)) {
      toast(T('엑셀 파일을 읽는 중…', 'Reading the spreadsheet…'));
      f.arrayBuffer().then(b => fixXlsxText(b)).then(txt => fixPreview(txt, { via: 'file', name: f.name }))
        .catch(() => { toast(T('엑셀을 읽지 못했습니다. CSV로 저장해 올려 주세요.', 'Could not read the spreadsheet — save it as CSV.')); });
      return;
    }
    if (/\.pdf$/.test(nm)) {
      toast(T('PDF에서 글자를 읽는 중…', 'Reading text from the PDF…'));
      f.arrayBuffer().then(b => fixPdfText(b)).then(txt => fixPreview(txt, { via: 'file', name: f.name }))
        .catch(() => { toast(T('PDF를 읽지 못했습니다. 표를 복사해 붙여넣어 주세요.', 'Could not read the PDF — paste the table instead.')); });
      return;
    }
    const rd = new FileReader();
    rd.onload = () => fixPreview(String(rd.result || ''), { via: 'file', name: f.name });
    rd.onerror = fail;
    rd.readAsText(f, 'utf-8');
  };
  inp.click();
}
function fixFromUrl() {
  const el = $('#fixUrl'), u = el ? String(el.value || '').trim() : '';
  if (!u) { toast(T('공연장 무대 설비 페이지 주소를 넣어 주세요.', 'Enter the venue page address.')); return; }
  const btn = $('[data-act="fix-url-go"]');
  if (btn) { btn.disabled = true; btn.textContent = T('읽는 중…', 'Reading…'); }
  fixFetch(u).then(r => {
    if (btn) { btn.disabled = false; btn.textContent = T('주소에서 읽기', 'Read page'); }
    if (!r || !r.text) {
      openModal('<h3>' + T('주소를 읽지 못했습니다', 'Page could not be read') + '</h3>' +
        '<p class="sub">' + T('브라우저는 다른 사이트의 페이지를 직접 열 수 없습니다. 아래 두 방법 중 하나를 쓰세요.', 'A browser cannot read another site’s page directly. Use one of these instead.') + '</p>' +
        '<div class="card flat"><p class="hint">' + T('1. 페이지에서 무대 비품 표를 그대로 복사해 [붙여넣기] 칸에 넣습니다.', '1. Copy the fixture table from the page and paste it into the paste box.') + '</p>' +
        '<p class="hint">' + T('2. 무대비품내역 파일(xlsx · csv · html · pdf)을 내려받아 [파일]로 올립니다. 공연장은 보통 이 문서를 따로 제공합니다.', '2. Download the fixture file (xlsx, csv, html, pdf) and use [File]. Venues usually publish this document separately.') + '</p></div>' +
        '<div class="row" style="margin-top:12px"><button class="btn sm ghost" data-act="close-modal">' + T('닫기', 'Close') + '</button><span class="grow"></span>' +
        '<a class="btn primary sm" href="' + esc(u) + '" target="_blank" rel="noopener">' + T('페이지 열기', 'Open page') + '</a></div>');
      return;
    }
    fixPreview(r.text, { via: 'url', name: u });
  });
}
function fixFromPaste() {
  const el = $('#fixPaste'), t = el ? String(el.value || '') : '';
  if (t.trim().length < 8) { toast(T('페이지에서 복사한 표를 붙여넣어 주세요.', 'Paste the table you copied from the page.')); return; }
  fixPreview(t, { via: 'paste', name: '' });
}
function fixPreview(text, meta) {
  const r = parseFixtureText(text);
  if (!r.items.length) {
    toast(T('읽을 수 있는 무대 비품을 찾지 못했습니다. 표를 그대로 복사했는지 확인해 주세요.', 'No fixtures found — check that the table was copied whole.'));
    return;
  }
  fixPreviewItems(r.items, meta);
}
function fixPreviewItems(items, meta) {
  const dupKey = {};
  (stage().items || []).forEach(it => { dupKey[[it.cat, normName(it.name), it.w, it.d, it.h].join('|')] = it; });
  V.fix = { via: (meta && meta.via) || 'paste', src: (meta && meta.name) || '', date: today(), rows: (items || []).map(x => ({ on: true, cat: x.cat, sub: x.sub, name: x.name, w: x.w, d: x.d, h: x.h, qty: x.qty, dimKnown: x.dimKnown, dup: !!dupKey[[x.cat, normName(x.name), x.w, x.d, x.h].join('|')] })) };
  fixPreviewSheet();
}
function fixPreviewSheet() {
  const f = V.fix, rows = (f && f.rows) || [];
  if (!rows.length) { fixImportSheet(); return; }
  const venue = (stage().venuePreset.name || (P() && P().venue.name) || '').trim();
  const viaTxt = f.via === 'url' ? T('주소 ', 'page ') + f.src : f.via === 'file' ? T('파일 ', 'file ') + f.src : T('붙여넣은 글', 'pasted text');
  const sel = rows.filter(r => r.on);
  openSheet('<div class="grip"></div>' +
    '<h3>' + T('가져온 무대 비품 ', 'Imported fixtures ') + rows.length + T('건', '') + '</h3>' +
    '<p class="fix-src">' + esc(viaTxt) + ' · ' + esc(f.date) + '</p>' +
    '<div class="fix-bar"><button class="btn xs" data-act="fix-all" data-v="1">' + T('전체 선택', 'Select all') + '</button>' +
      '<button class="btn xs" data-act="fix-all" data-v="0">' + T('전체 해제', 'Clear') + '</button>' +
      '<span class="grow"></span><span class="note-line">' + T('선택 ', 'selected ') + sel.length + '</span></div>' +
    '<div>' + rows.map((r, i) =>
      '<label class="fix-row"><input type="checkbox" data-fix-on="' + i + '"' + (r.on ? ' checked' : '') + ' />' +
        '<span class="pdot" style="--c:' + fixKindColor(r.sub) + '"></span>' +
        '<span class="nm"><b>' + esc(r.name) + '</b><span>' + esc(fixSubLabel(r.sub)) +
          ' · ' + fmt(r.w, 2) + '×' + fmt(r.d, 2) + '×' + fmt(r.h, 2) + 'm' + (r.dimKnown ? '' : T(' (기본값)', ' (default)')) +
          (r.dup ? ' · <b style="color:var(--warn)">' + T('이미 있음', 'already in list') + '</b>' : '') + '</span></span>' +
        '<input class="cell-in" type="number" min="1" max="999" data-fix-qty="' + i + '" value="' + (r.qty || 1) + '" aria-label="' + T('수량', 'Qty') + '" />' +
      '</label>').join('') + '</div>' +
    '<label class="chk" style="margin-top:12px;font-size:11.5px;display:flex;align-items:center;gap:7px">' +
      '<input type="checkbox" id="fixSaveDb" checked /> ' + T('공연장 비품 DB에도 저장', 'Also save to the venue fixture DB') +
      (venue ? ' — ' + esc(venue) : '') + '</label>' +
    '<p class="note-line" style="margin-top:6px">' + T('값은 문서에서 읽은 그대로입니다. 등록 전에 대관 안내서와 대조해 확인합니다.', 'Values are as read from the document — check them against the rental guide before relying on them.') + '</p>' +
    '<div class="row" style="margin-top:12px"><button class="btn sm ghost" data-act="fix-again">' + T('다시 가져오기', 'Import again') + '</button><span class="grow"></span>' +
      '<button class="btn primary sm" data-act="fix-do">' + T('선택 항목 등록', 'Add selected') + '</button></div>');
}
function fixImportSheet() {
  openSheet('<div class="grip"></div><h3>' + T('무대 비품 가져오기', 'Import stage fixtures') + '</h3>' +
    '<p class="sub">' + T('공연장 홈페이지의 무대 설비 페이지, 무대비품내역 표, 또는 그 문서 파일에서 덧마루·보면대·의자 같은 비품 목록을 읽어 보유 설비로 등록합니다.', 'Read decks, music stands, chairs and other fixtures from a venue page, a copied table or the venue document, then add them to your stock.') + '</p>' +
    '<label class="lbl">' + T('1. 페이지 주소', '1. Page address') + '</label>' +
    '<div class="row" style="gap:6px"><input class="field grow" id="fixUrl" type="url" inputmode="url" placeholder="https://" autocomplete="off" />' +
      '<button class="btn sm" data-act="fix-url-go">' + T('주소에서 읽기', 'Read page') + '</button></div>' +
    '<div class="row" style="gap:8px;margin:14px 0 8px"><span class="line" style="flex:1;height:1px;background:var(--line2)"></span><span class="note-line">' + T('또는', 'or') + '</span><span class="line" style="flex:1;height:1px;background:var(--line2)"></span></div>' +
    '<label class="lbl">' + T('2. 표를 복사해 붙여넣기', '2. Paste the table') + '</label>' +
    '<textarea class="field" id="fixPaste" rows="4" placeholder="' + T('예: 덧마루 3,600×1,200×150 22', 'e.g. 덧마루 3,600×1,200×150 22') + '"></textarea>' +
    '<div class="row" style="margin-top:8px"><span class="grow"></span><button class="btn sm" data-act="fix-paste-go">' + T('붙여넣은 글 읽기', 'Read pasted text') + '</button></div>' +
    '<div class="row" style="gap:8px;margin:14px 0 8px"><span class="line" style="flex:1;height:1px;background:var(--line2)"></span><span class="note-line">' + T('또는', 'or') + '</span><span class="line" style="flex:1;height:1px;background:var(--line2)"></span></div>' +
    '<label class="lbl">' + T('3. 문서 파일', '3. Document file') + '</label>' +
    '<button class="btn wide" data-act="fix-file" style="justify-content:flex-start">' + T('파일 선택 — xlsx · csv · html · txt · pdf', 'Choose file — xlsx, csv, html, txt, pdf') + '</button>' +
    '<p class="note-line" style="margin-top:8px">' + T('공연장은 무대비품내역을 엑셀이나 PDF로 따로 제공하는 경우가 많습니다. 그 파일을 그대로 올리면 됩니다.', 'Venues often publish the fixture list as a spreadsheet or PDF — upload that file as it is.') + '</p>' +
    '<button class="close" data-act="close-sheet">' + T('닫기', 'Close') + '</button>');
}
function fixDoRegister() {
  const f = V.fix; if (!f) return;
  const st = stage();
  const rows = f.rows.filter(r => r.on);
  if (!rows.length) { toast(T('등록할 항목을 선택해 주세요.', 'Select the items to add.')); return; }
  const keyOf = it => [it.cat, normName(it.name), it.w, it.d, it.h].join('|');
  const have = {};
  st.items.forEach(it => { have[keyOf(it)] = it; });
  let add = 0, skip = 0;
  rows.forEach(r => {
    const it = { id: uid('it'), cat: r.cat, sub: r.sub, name: r.name, w: r.w, d: r.d, h: r.h,
      qty: Math.max(1, Math.round(num(r.qty, 1))), weight: 0, flameNo: '', flameUntil: '',
      src: { via: f.via, url: f.src, date: f.date } };
    const hit = have[keyOf(it)];
    if (hit) { skip++; return; }
    have[keyOf(it)] = it; st.items.push(it); add++;
  });
  const dbBox = $('#fixSaveDb');
  if (dbBox && dbBox.checked) {
    const venue = (st.venuePreset.name || (P() && P().venue.name) || '').trim();
    if (venue) venStockSave(venue, st.items);
  }
  save(); closeSheet(); render();
  toast(T(add + '개를 보유 설비에 등록했습니다', add + ' added to stock') + (skip ? T(' · 이미 있던 ' + skip + '개는 건너뛰었습니다', ' · ' + skip + ' already listed') : ''));
}
/* ── 공연장 비품 DB (이 기기에 남는 공연장별 목록) ───── */
function venStockAll() {
  try { const j = JSON.parse(localStorage.getItem(LS.venStock) || '{}'); return j && typeof j === 'object' ? j : {}; } catch (e) { return {}; }
}
function venStockSave(name, items) {
  const all = venStockAll();
  const key = normName(name) || 'default';
  all[key] = {
    name: name, date: today(), savedAt: Date.now(),
    items: (items || []).map(it => ({ cat: it.cat, sub: it.sub || '', name: it.name, w: it.w, d: it.d, h: it.h, qty: it.qty, weight: it.weight || 0 }))
  };
  try { localStorage.setItem(LS.venStock, JSON.stringify(all)); } catch (e) {}
}
function venStockCount() { return Object.keys(venStockAll()).length; }
function fixDbSheet() {
  const all = venStockAll();
  const keys = Object.keys(all).sort((a, b) => (all[b].savedAt || 0) - (all[a].savedAt || 0));
  const venue = (stage().venuePreset.name || (P() && P().venue.name) || '').trim();
  openSheet('<div class="grip"></div><h3>' + T('공연장 비품 DB', 'Venue fixture DB') + '</h3>' +
    '<p class="sub">' + T('가져와 등록한 공연장의 비품 목록입니다. 같은 공연장에서 다시 작업할 때 그대로 불러옵니다.', 'Fixture lists saved from earlier imports. Load one when you work in the same venue again.') + '</p>' +
    (keys.length ? keys.map(k => {
      const v = all[k];
      return '<div class="li"><span class="pdot" style="--c:var(--fix)"></span>' +
        '<span class="nm"><b>' + esc(v.name || k) + '</b><span>' + (v.items || []).length + T('종 · ', ' kinds · ') + esc(v.date || '') + '</span></span>' +
        '<button class="btn xs" data-act="fix-db-load" data-k="' + esc(k) + '">' + T('불러오기', 'Load') + '</button>' +
        '<button class="del" data-act="fix-db-del" data-k="' + esc(k) + '" aria-label="' + T('삭제', 'Delete') + '" title="' + T('삭제', 'Delete') + '">✕</button></div>';
    }).join('') : '<p class="note-line">' + T('아직 저장한 공연장이 없습니다. 비품을 가져와 등록할 때 함께 저장됩니다.', 'No venue saved yet — importing fixtures stores the venue too.') + '</p>') +
    (venue ? '<button class="btn wide" data-act="fix-db-save" style="margin-top:10px;justify-content:flex-start">' + T('지금 보유 설비를 이 공연장으로 저장 — ', 'Save current stock as ') + esc(venue) + '</button>' : '') +
    '<button class="close" data-act="close-sheet">' + T('닫기', 'Close') + '</button>');
}
function fixDbLoad(k) {
  const v = venStockAll()[k]; if (!v) return;
  const st = stage();
  const keyOf = it => [it.cat, normName(it.name), it.w, it.d, it.h].join('|');
  const have = {}; st.items.forEach(it => { have[keyOf(it)] = 1; });
  let n = 0;
  (v.items || []).forEach(it => {
    const c = { id: uid('it'), cat: it.cat || 'fixture', sub: it.sub || '', name: it.name, w: num(it.w), d: num(it.d), h: num(it.h),
      qty: Math.max(1, Math.round(num(it.qty, 1))), weight: num(it.weight), flameNo: '', flameUntil: '', src: { via: 'db', url: '', date: v.date || '' } };
    if (have[keyOf(c)]) return;
    have[keyOf(c)] = 1; st.items.push(c); n++;
  });
  save(); closeSheet(); render();
  toast(T(v.name + ' 비품 ' + n + '개를 불러왔습니다', n + ' fixtures loaded from ' + v.name));
}
function fixDbDelete(k) {
  const all = venStockAll(); if (!all[k]) return;
  delete all[k];
  try { localStorage.setItem(LS.venStock, JSON.stringify(all)); } catch (e) {}
  fixDbSheet();
}
/* ── 잔여 수량 — 배치도와 공유하는 계산 ─────────────── */
function usedMap(st) {
  const m = {};
  ((st || stage()).nodes || []).forEach(n => { if (n.srcItem) m[n.srcItem] = (m[n.srcItem] || 0) + 1; });
  return m;
}
function usedCount(id) { return usedMap(stage())[id] || 0; }
function stockRows(st) {
  const u = usedMap(st);
  return ((st || stage()).items || []).map(it => ({ it: it, qty: Math.max(0, Math.round(num(it.qty))), used: u[it.id] || 0 }))
    .filter(x => x.qty > 0 || x.used > 0);
}
function stockHostHTML() {
  const rows = stockRows(stage());
  if (!rows.length) return '';
  const placed = rows.reduce((a, x) => a + x.used, 0);
  const hold = rows.reduce((a, x) => a + Math.max(x.qty, x.used), 0);
  const over = rows.filter(x => x.used > x.qty).length;
  const show = (V.stockOpen ? rows : rows.filter(x => x.used > 0)).slice(0, 60);
  return '<div class="sec-t" style="margin-top:12px"><h2>' + T('보유 비품 잔여', 'STOCK LEFT') + '</h2><span class="line"></span>' +
      '<span class="cnt">' + T('배치 ', 'used ') + placed + ' / ' + hold + '</span>' +
      (over ? '<span class="chip bad">' + T('초과 ', 'over ') + over + '</span>' : '') +
      '<button class="btn xs" data-act="stock-toggle">' + (V.stockOpen ? T('접기', 'Less') : T('전체', 'All')) + '</button></div>' +
    '<div class="card" style="padding:4px 14px">' +
      (show.length ? show.map(x => {
        const left = x.qty - x.used;
        const cls = left < 0 ? 'bad' : left === 0 ? 'ok' : '';
        return '<div class="li" style="padding:7px 2px"><span class="pdot" style="--c:' + fixKindColor(x.it.sub || x.it.cat) + '"></span>' +
          '<span class="nm"><b>' + esc(x.it.name) + '</b><span>' + fmt(x.it.w, 2) + '×' + fmt(x.it.d, 2) + '×' + fmt(x.it.h, 2) + 'm</span></span>' +
          '<span class="chip ' + cls + '"><b>' + T('잔여 ', 'left ') + Math.max(0, left) + ' / ' + x.qty + '</b></span></div>';
      }).join('') : '<p class="note-line" style="padding:8px 0">' + T('아직 배치한 비품이 없습니다.', 'Nothing placed yet.') + '</p>') +
    '</div>';
}

/* ── 3·4단계 클릭 액션 ───────────────────────────────── */
document.addEventListener('click', function (ev) {
  const a = ev.target.closest('[data-act]');
  if (!a) return;
  const act = a.dataset.act;
  if (act === 'hang-add') { if (!stage().battens.length) { toast(T('먼저 1단계에서 바튼을 만드세요.', 'Create battens in step 1 first.')); return; } hangSheet(a.dataset.b); return; }
  if (act === 'hang-do') { hangDo(); return; }
  if (act === 'hang-del') {
    const b = stage().battens.find(x => x.id === a.dataset.b);
    if (b) { b.hang.splice(+a.dataset.h, 1); save(); render(); } return;
  }
  if (act === 'scene-add') { sceneAdd(); return; }
  if (act === 'scene-do') { sceneDo(); return; }
  if (act === 'scene-del') { stage().scenes.splice(+a.dataset.i, 1); save(); render(); return; }
  if (act === 'scene-trim') { sceneTrimSheet(+a.dataset.i); return; }
  if (act === 'sched-csv') { if (!shareGate('export')) return; exportSchedCsv(); return; }
  if (act === 'scene-csv') { if (!shareGate('export')) return; exportSceneCsv(); return; }
  if (act === 'print') { window.print(); return; }
  if (act === 'view') { V.view = a.dataset.v; V.sel = null; render(); return; }
  if (act === 'zoom') {
    const z = a.dataset.v;
    V.zoom = z === '0' ? 1 : clamp(V.zoom * (z === '+' ? 1.25 : 0.8), 0.5, 4);
    paintCanvas(); return;
  }
  if (act === 'tool') {
    const t = a.dataset.v;
    if (t === 'calib') { V.calibMode = true; V.calib = []; V.tool = 'select'; paintCanvas(); toast(T('도면에서 아는 두 점을 차례로 누르세요.', 'Tap two points you know the distance between.')); return; }
    if (t === 'mask' || t === 'riser' || t === 'fixture' || t === 'prop') { pickPlaceItem(t); return; }
    if (V.tool === 'path' && V.draftPath.length > 1) finishPath();
    V.tool = (V.tool === t) ? 'select' : t;
    V.placeItem = null;
    if (t !== 'calib') { V.calibMode = false; V.calib = []; }
    render(); return;
  }
  if (act === 'path-done') { finishPath(); return; }
  if (act === 'undo') { undo(); return; }
  if (act === 'cal-do') { applyCalib(); return; }
  if (act === 'cal-cancel') { V.calib = []; V.calibMode = false; closeModal(); paintCanvas(); return; }
  if (act === 'sel-close') { V.sel = null; paintCanvas(); return; }
  if (act === 'node-del') { pushUndo(); stage().nodes.splice(+a.dataset.i, 1); V.sel = null; save(); paintCanvas(); return; }
  if (act === 'node-to-batten') { const n = stage().nodes[+a.dataset.i]; if (n) hangSheet(null); return; }
  if (act === 'snapshot') { snapshotPNG(); return; }
  if (act === 'base-json') { baseJSON(); return; }
});
function pickPlaceItem(cat) {
  const st = stage();
  /* 자재를 놓기 시작하면 축척 점 찍기는 끝난 것으로 본다 (첫 클릭이 축척으로 새지 않게) */
  V.calibMode = false; V.calib = [];
  const list = st.items.filter(i => i.cat === cat);
  if (!list.length) {
    V.placeItem = { cat: cat, name: T('빈 ', 'Blank ') + T((NODE_META[cat] || {}).ko || '', (NODE_META[cat] || {}).en || ''), w: 1.2, d: 1.2, h: cat === 'riser' ? 0.4 : 2 };
    V.tool = 'select'; paintCanvas();
    toast(T('보유 목록이 없습니다. 1단계 [무대 비품 가져오기]로 등록하면 실제 규격과 수량으로 배치됩니다.', 'Nothing in this category yet — import fixtures in step 1 to place with real sizes and stock.'));
    return;
  }
  openSheet('<div class="grip"></div><h3>' + T('놓을 자재', 'Place an item') + '</h3>' +
    list.map((it, i) => {
      const q = Math.round(num(it.qty)), left = q - usedCount(it.id);
      return '<button class="li" style="width:100%;text-align:left" data-act="place-pick" data-i="' + i + '">' +
        '<span class="pdot" style="--c:' + (NODE_META[cat] || {}).c + '"></span><span class="nm"><b>' + esc(it.name) + '</b><span>' +
        [it.w, it.d, it.h].filter(x => x).join(' × ') + 'm' + (it.weight ? ' · ' + fmt(it.weight) + 'kg' : '') + '</span></span>' +
        (q > 0 ? '<span class="chip' + (left < 0 ? ' bad' : left === 0 ? ' ok' : '') + '"><b>' + T('잔여 ', 'left ') + Math.max(0, left) + ' / ' + q + '</b></span>' : '') +
        '<span class="ar" style="color:var(--dim)">›</span></button>';
    }).join('') +
    '<button class="close" data-act="close-sheet">' + T('닫기', 'Close') + '</button>', function () { V._placeList = list; });
}
document.addEventListener('click', function (ev) {
  const a = ev.target.closest('[data-act="place-pick"]');
  if (!a) return;
  const list = V._placeList || [];
  const it = list[+a.dataset.i]; if (!it) return;
  V.placeItem = it; V.tool = 'select';
  closeSheet(); paintCanvas();
  toast(T('캔버스를 눌러 배치하세요.', 'Tap the canvas to place it.'));
});

/* ── 로그인 · 공연 단위 참가자 공유 (shared/wal-share.js) ──
   · 개인 동기화(wstage_plot): 내 공연 도면·시트를 내 계정의 다른 기기와
   · 공연 공유(wstage_plot): 같은 공연을 여는 참가자·다른 앱(W Sound Plot·W Stage Meet·W RF Plot)과
   앱의 공연 = 프로젝트 하나. 열고 있는 프로젝트의 공연명·날짜·공연장으로 자동 연결된다. */
function spSavedAt() {
  const p = P();
  return p ? (Number(p.savedAt) || 0) : 0;
}
function spShowDesc() {
  const p = P();
  if (!p) return null;
  const title = String(p.title || '').trim();
  if (!title) return null;
  return { id: p.id, title: p.title, date: p.date || '', time: '', venue: (p.venue && p.venue.name) || '', hall: (p.venue && p.venue.hall) || '' };
}
function spPayload() {
  const p = P();
  if (!p) return null;
  return {
    v: 1, app: 'w-stage-plot', savedAt: new Date().toISOString(),
    show: { title: p.title || '', date: p.date || '', venue: (p.venue && p.venue.name) || '', hall: (p.venue && p.venue.hall) || '' },
    data: { stage: p.stage, reqs: p.reqs || [], designer: p.designer || '', kopis: p.kopis || {}, venue: p.venue || {} }
  };
}
function spFindLocal(show) {
  const list = DB.order.map(id => DB.projects[id]).filter(Boolean);
  const nm = s => String(s || '').toLowerCase().replace(/\s+/g, '').replace(/[()\[\]{}]/g, '');
  for (const p of list) {
    if (nm(p.title) && nm(p.title) === nm(show.title) &&
        (!show.date || !p.date || String(p.date).slice(0, 10) === String(show.date).slice(0, 10))) return p;
  }
  return null;
}
function spApplyData(p, d) {
  if (!p || !d) return;
  const data = d.data || {};
  if (data.stage && typeof data.stage === 'object') p.stage = data.stage;
  if (Array.isArray(data.reqs)) p.reqs = data.reqs;
  if (data.designer != null) p.designer = data.designer;
  if (data.kopis && typeof data.kopis === 'object') p.kopis = data.kopis;
  if (data.venue && typeof data.venue === 'object') p.venue = data.venue;
  if (d.show) {
    if (d.show.title) p.title = d.show.title;
    if (d.show.date) p.date = d.show.date;
  }
  /* 저장 시각은 서버 자료의 시각으로 — 바로 다시 올리지 않게 */
  const at = Date.parse(d.savedAt || '') || Date.now();
  p.savedAt = at;
}
function spMerge(local, server) {
  const ls = Date.parse((local && local.savedAt) || '') || 0;
  const ss = Date.parse((server && server.savedAt) || '') || 0;
  const newer = ls >= ss ? (local || {}) : (server || {});
  const older = ls >= ss ? (server || {}) : (local || {});
  const nd = JSON.parse(JSON.stringify(newer || {}));
  const ns = ((older && older.data && older.data.stage) || {});
  const nt = ((nd.data && nd.data.stage) || {});
  const un = (a, b, key) => {
    const out = Array.isArray(a) ? a.slice() : [];
    const have = {};
    out.forEach(x => { if (x && x.id != null) have[x.id] = 1; });
    (Array.isArray(b) ? b : []).forEach(x => { if (x && x.id != null && !have[x.id]) out.push(x); });
    return out;
  };
  ['items', 'battens', 'scenes', 'nodes', 'paths', 'dims', 'checks'].forEach(k => {
    nt[k] = un(nt[k], ns[k], 'id');
  });
  nd.data = nd.data || {};
  nd.data.stage = nt;
  nd.savedAt = new Date().toISOString();
  return nd;
}
function setupShare() {
  if (!window.WALShare) return;
  WALShare.setup({
    app: 'w-stage-plot',
    langs: ['ko', 'en'],
    lang: function () { return document.documentElement.lang === 'en' ? 'en' : 'ko'; },
    role: function () { return T('무대감독', 'Stage manager'); },
    personal: [{
      ns: 'wstage_plot',
      apply: function (d) {
        if (!d || !d.projects) return;
        Object.keys(d.projects).forEach(id => { DB.projects[id] = d.projects[id]; });
        DB.order = Array.isArray(d.order) && d.order.length ? d.order : Object.keys(DB.projects);
        if (!DB.projects[DB.cur]) DB.cur = DB.order[0] || '';
        try { localStorage.setItem(LS.store, JSON.stringify(DB)); } catch (e) {}
        render();
      },
      collect: function () { return { v: 1, savedAt: new Date().toISOString(), projects: DB.projects, order: DB.order, cur: DB.cur }; },
      merge: function (local, server) {
        const out = { v: 1, savedAt: new Date().toISOString(), projects: {}, order: [], cur: (local && local.cur) || (server && server.cur) || '' };
        const a = (server && server.projects) || {}, b = (local && local.projects) || {};
        Object.keys(a).forEach(id => { out.projects[id] = a[id]; });
        Object.keys(b).forEach(id => {
          const x = a[id], y = b[id];
          if (!x) { out.projects[id] = y; return; }
          out.projects[id] = ((y.savedAt || 0) >= (x.savedAt || 0)) ? y : x;
        });
        out.order = ((local && local.order) || []).concat(((server && server.order) || []).filter(id => !(local && local.order || []).includes(id)));
        out.order = out.order.filter((id, i) => out.projects[id] && out.order.indexOf(id) === i);
        return out;
      }
    }],
    show: {
      ns: 'wstage_plot',
      current: spShowDesc,
      savedAt: spSavedAt,
      payload: spPayload,
      apply: function (d) {
        if (!d || !d.show) return;
        const p = spFindLocal(d.show) || P();
        if (!p) return;
        spApplyData(p, d);
        try { localStorage.setItem(LS.store, JSON.stringify(DB)); } catch (e) {}
        render();
        toast(T('참가자가 올린 무대 자료를 불러왔습니다.', 'Loaded the stage data a participant saved.'));
      },
      merge: spMerge,
      create: function (s) {
        const p = blankProject(s.title || '');
        p.date = s.date || '';
        p.venue.name = s.venue || '';
        p.stage.venuePreset.name = s.venue || '';
        DB.projects[p.id] = p; DB.order.unshift(p.id); DB.cur = p.id;
        save(true);
        return p.id;
      },
      open: function (id) {
        if (!DB.projects[id]) return;
        DB.cur = id; save(true); closeModal(); go('s1'); render();
      },
      list: function () {
        return DB.order.map(id => DB.projects[id]).filter(Boolean)
          .map(p => ({ id: p.id, title: p.title || '', date: p.date || '', venue: (p.venue && p.venue.name) || '' }));
      }
    }
  });
}

/* ── 시작 ─────────────────────────────────────────────── */
function boot() {
  let lang = 'ko', theme = 'dark';
  try { lang = localStorage.getItem(LS.lang) || 'ko'; theme = localStorage.getItem(LS.theme) || 'dark'; } catch (e) {}
  document.documentElement.lang = lang === 'en' ? 'en' : 'ko';
  document.documentElement.dataset.theme = theme === 'light' ? 'light' : 'dark';
  loadDB();
  setLang(lang, true); setTheme(theme);
  apiCaps();
  if (!location.hash) location.hash = '#/home';
  render();
  try { setupShare(); } catch (e) {}
  /* 공연장·공연명 자동 추천 — 입력칸은 data-wac 로 스스로 표시된다 */
  wacBind();
  /* 2단계 — 화면으로 도면 파일을 끌어다 놓아도 연다 */
  ['dragenter', 'dragover'].forEach(function (evn) {
    document.addEventListener(evn, function (e) {
      if (route().v !== 's2' || !e.dataTransfer) return;
      const types = e.dataTransfer.types || [];
      if (Array.prototype.indexOf.call(types, 'Files') < 0) return;
      e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
      const dz = $('#dz'); if (dz) dz.classList.add('on');
    });
  });
  document.addEventListener('dragleave', function (e) {
    if (e.relatedTarget) return;
    const dz = $('#dz'); if (dz) dz.classList.remove('on');
  });
  document.addEventListener('drop', function (e) {
    if (route().v !== 's2') return;
    const dz = $('#dz'); if (dz) dz.classList.remove('on');
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!f) return;
    e.preventDefault(); loadDrawingFile(f);
  });
  document.addEventListener('click', ev => {
    if (ev.target.closest('#vsGo')) venueSearch(($('#vsQ') || {}).value || '');
  });
}
document.addEventListener('DOMContentLoaded', boot);
if (document.readyState !== 'loading') boot();
