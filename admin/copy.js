/* ══════════════════════════════════════════════════════════════
   문구 편집 · 카드/배너 원격 설정 (2026-12-10)
   ──────────────────────────────────────────────────────────────
   · [문구 편집]  앱·언어별 문구를 목록에서 골라 고치고 [저장 & 즉시 반영] / [원래대로]
   · [카드 · 배너] 대문 앱 카드(배지·소개·순서·숨김·링크)와 전역 공지 배너
   · 두 화면 모두 D1(app_copy_overrides · app_remote_config)에 저장되고
     각 앱의 shared/wal-copy.js 가 30초 안에 받아 간다.
   ══════════════════════════════════════════════════════════════ */

const CP_APPS = [
  { id: 'hub', name: '대문' },
  { id: 'wsp', name: 'W Sound Plot' },
  { id: 'wsm', name: 'W Stage Meet' },
  { id: 'wstp', name: 'W Stage Plot' },
  { id: 'wstm', name: 'W Stage Master' },
  { id: 'wrf', name: 'W RF Plot' },
  { id: 'wstlk', name: 'W Stage Talk' },
  { id: 'wlp', name: 'W Light Plot' },
  { id: 'wcl', name: 'W Com Log' }
];
const CP_LANGS = [{ id: 'ko', name: '한국어 KOR' }, { id: 'en', name: 'English EN' }, { id: 'zh', name: '中文 CHN' }, { id: 'ja', name: '日本語 JPN' }];
const CP_CARD_IDS = ['wsp', 'wrf', 'wstlk', 'wcl', 'wsm', 'wstp', 'wstm', 'wlp'];
const CP_BADGES = [
  { id: '', name: '원래대로 (자동)' },
  { id: 'beta', name: '베타 테스트' },
  { id: 'preview', name: '곧 출시 · 미리보기' },
  { id: 'dev', name: '개발 중' },
  { id: 'free', name: '무료' },
  { id: 'guide', name: '안내' },
  { id: 'none', name: '배지 없음' }
];
const CP_LINKS = [
  { id: '', name: '원래대로' },
  { id: 'on', name: '열기 (원래 링크)' },
  { id: 'soon', name: '준비 중 (클릭 막기)' },
  { id: 'off', name: '카드 숨김' },
  { id: 'url', name: '다른 주소로' }
];
const CP_APP_LINKS = {
  hub: 'https://w-artsound-lab.github.io/',
  wsp: 'https://w-artsound-lab.github.io/w-sound-plot/',
  wsm: 'https://w-artsound-lab.github.io/w-stage-meet/',
  wstp: 'https://w-artsound-lab.github.io/w-stage-plot/',
  wstm: 'https://w-artsound-lab.github.io/w-stage-master/',
  wrf: 'https://w-artsound-lab.github.io/w-rf-plot/',
  wstlk: 'https://w-artsound-lab.github.io/w-stage-talk/',
  wlp: 'https://w-artsound-lab.github.io/w-light-plot/'
};

const CP = {
  app: 'hub', lang: 'ko', tab: 'all', q: '',
  catalog: null, catalogAt: 0,
  overrides: [], loaded: false,
  cfg: { banner: null, cards: null }, cfgLoaded: false,
  busy: false
};

function cpAppName(id) {
  const hit = CP_APPS.filter(function (a) { return a.id === id; })[0];
  return hit ? hit.name : id;
}
function cpLangName(id) {
  const hit = CP_LANGS.filter(function (a) { return a.id === id; })[0];
  return hit ? hit.name : id;
}

/* ── 카탈로그: 저장소의 shared/copy-catalog.json (빌드 때 만든 현재 문구 목록) ── */
async function cpLoadCatalog(force) {
  if (CP.catalog && !force) return CP.catalog;
  if (!force && CP.catalogAt && Date.now() - CP.catalogAt < 1000 * 60 * 30 && CP.catalog) return CP.catalog;
  try {
    const res = await fetch('../shared/copy-catalog.json?v=' + Date.now(), { cache: 'no-store' });
    if (res.ok) CP.catalog = await res.json();
  } catch (e) { /* 카탈로그가 없어도 고친 문구 목록은 보여 준다 */ }
  CP.catalogAt = Date.now();
  return CP.catalog;
}

/* ── 고친 문구 목록 ── */
async function cpLoadOverrides() {
  const d = await api('/api/admin/copy?limit=1000');
  CP.overrides = d.items || [];
  CP.loaded = true;
  return d;
}

function cpRows() {
  const app = CP.app, lang = CP.lang;
  const map = new Map();
  const cat = CP.catalog && CP.catalog.apps && CP.catalog.apps[app];
  if (cat && cat.items) {
    cat.items.forEach(function (it) {
      if (it.lang !== lang) return;
      if (!map.has(it.o)) map.set(it.o, { o: it.o, custom: '', where: it.where || '', key: '' });
    });
  }
  CP.overrides.forEach(function (it) {
    if (it.app !== app || it.lang !== lang) return;
    const row = map.get(it.original) || { o: it.original, custom: '', where: '고친 문구', key: '' };
    row.custom = it.custom || '';
    row.key = it.key || '';
    map.set(it.original, row);
  });
  let rows = Array.from(map.values());
  if (CP.tab === 'edited') rows = rows.filter(function (r) { return !!r.custom; });
  const q = CP.q.toLowerCase();
  if (q) rows = rows.filter(function (r) { return (r.o + ' ' + r.custom).toLowerCase().indexOf(q) >= 0; });
  rows.sort(function (a, b) {
    if (!!b.custom - !!a.custom) return (!!b.custom) - (!!a.custom);
    return a.o.localeCompare(b.o, 'ko');
  });
  return rows;
}

function cpShell() {
  const appOpts = CP_APPS.map(function (a) {
    return '<option value="' + a.id + '"' + (a.id === CP.app ? ' selected' : '') + '>' + esc(a.name) + '</option>';
  }).join('');
  const langOpts = CP_LANGS.map(function (l) {
    return '<option value="' + l.id + '"' + (l.id === CP.lang ? ' selected' : '') + '>' + esc(l.name) + '</option>';
  }).join('');
  const editedCount = CP.overrides.filter(function (it) { return it.app === CP.app && it.lang === CP.lang; }).length;
  return '' +
    '<div class="section-h"><h3>문구 편집</h3>' +
    '<span class="sub">고친 문구는 코드 배포 없이 전 세계 라이브 앱에 30초 안에 반영됩니다</span>' +
    '<span class="sp"></span>' +
    '<button class="btn plain" data-cact="openApp">' + icon('copy') + '앱에서 직접 수정</button>' +
    '<button class="btn plain" data-cact="reloadCopy">' + icon('refresh') + '새로고침</button></div>' +
    '<div class="filterbar">' +
    '<select id="cpApp" class="in" aria-label="앱">' + appOpts + '</select>' +
    '<select id="cpLang" class="in" aria-label="언어">' + langOpts + '</select>' +
    '<div class="search">' + icon('search') + '<input id="cpSearch" class="in" placeholder="문구 검색 (원문 · 바꾼 문구)" value="' + esc(CP.q) + '"></div>' +
    '</div>' +
    '<div class="seg" id="cpTab" style="margin-top:10px">' +
    '<button data-ctab="all" class="' + (CP.tab === 'all' ? 'on' : '') + '">전체 문구</button>' +
    '<button data-ctab="edited" class="' + (CP.tab === 'edited' ? 'on' : '') + '">고친 문구 ' + editedCount + '</button>' +
    '<button data-ctab="type" class="' + (CP.tab === 'type' ? 'on' : '') + '">직접 추가</button>' +
    '</div>' +
    '<section class="card flush mt12"><div class="rows" id="cpList"></div></section>' +
    '<p class="hintline" style="margin-top:10px">앱 화면을 보면서 고치려면 <b>[앱에서 직접 수정]</b>을 누르세요. 열린 앱에서 글자를 눌러 바로 고칠 수 있습니다. ' +
    '한 언어를 통째로 되돌리려면 [고친 문구] 탭에서 [이 언어 전부 원래대로]를 누르세요.</p>';
}

function cpRenderList() {
  const box = $('#cpList');
  if (!box) return;
  if (!CP.loaded) { box.innerHTML = skeletonRows(4); return; }
  if (CP.tab === 'type') {
    box.innerHTML = '' +
      '<div style="padding:14px">' +
      '<div class="field"><label for="cpNewOriginal">바꿀 원문 (앱에 지금 보이는 글자 그대로)</label>' +
      '<input id="cpNewOriginal" class="in" placeholder="예: 베타 테스트 중 · 12월 31일까지"></div>' +
      '<div class="field" style="margin-top:10px"><label for="cpNewCustom">새 문구</label>' +
      '<input id="cpNewCustom" class="in" placeholder="예: 정식 출시 · 얼리버드 30% "></div>' +
      '<button class="btn primary" data-cact="addNew" style="margin-top:12px">' + icon('plus') + '저장 &amp; 즉시 반영</button>' +
      '<p class="hintline">앱에서 글자를 그대로 복사해 붙여넣으면 가장 정확합니다. 띄어쓰기·가운뎃점까지 같아야 찾습니다.</p>' +
      '</div>';
    return;
  }
  const rows = cpRows();
  if (!rows.length) {
    box.innerHTML = '<div class="empty" style="padding:26px 16px;text-align:center;color:var(--muted,#8C9AB3)">' +
      (CP.catalog ? '이 앱·언어에 해당하는 문구가 없습니다. [직접 추가]로 원문을 넣어 주세요.' : '문구 목록을 불러오지 못했습니다. [직접 추가]로 원문을 넣어 주세요.') +
      '</div>';
    return;
  }
  const head = '<div class="logrow" style="display:flex;gap:10px;align-items:center;padding:10px 14px;border-bottom:1px solid rgba(255,255,255,.07)">' +
    '<b style="flex:1;font-size:12px">문구</b>' +
    '<span class="muted small" style="font-size:11px">' + rows.length + '개</span>' +
    (CP.tab === 'edited' ? '<button class="btn small" data-cact="resetLang">이 언어 전부 원래대로</button>' : '') +
    '</div>';
  const body = rows.map(function (r) {
    return '<div class="logrow" data-crow="' + esc(r.o) + '" style="display:flex;gap:10px;align-items:flex-start;padding:11px 14px;border-bottom:1px solid rgba(255,255,255,.06);cursor:pointer">' +
      '<div style="flex:1;min-width:0">' +
      (r.custom
        ? '<div style="font-size:12.5px;line-height:1.45"><span style="opacity:.45;text-decoration:line-through">' + esc(r.o) + '</span>' +
          '<br><b style="color:#8FE9F2">' + esc(r.custom) + '</b></div>'
        : '<div style="font-size:12.5px;line-height:1.45">' + esc(r.o) + '</div>') +
      (r.where ? '<div class="muted" style="font-size:10.5px;opacity:.5;margin-top:2px">' + esc(r.where) + '</div>' : '') +
      '</div>' +
      '<button class="btn small" data-cact="editRow" data-o="' + esc(r.o) + '" style="flex:none">' + (r.custom ? '고치기' : '바꾸기') + '</button>' +
      '</div>';
  }).join('');
  box.innerHTML = head + body;
}

function cpOpenEditor(original) {
  const row = CP.overrides.filter(function (it) { return it.app === CP.app && it.lang === CP.lang && it.original === original; })[0];
  const custom = row ? row.custom : '';
  openSheet(sheetHead('문구 고치기', esc(cpAppName(CP.app)) + ' · ' + cpLangName(CP.lang)) +
    '<div class="sheet-body">' +
    '<div class="field"><label>원래 문구</label><div class="card" style="padding:10px 12px;font-size:13px;line-height:1.5;opacity:.8;white-space:pre-wrap">' + esc(original) + '</div></div>' +
    '<div class="field" style="margin-top:12px"><label for="cpEditText">바꿀 문구</label>' +
    '<textarea id="cpEditText" class="in" style="min-height:90px;line-height:1.5">' + esc(custom || original) + '</textarea></div>' +
    '<div class="inline" style="gap:8px;margin-top:14px;flex-wrap:wrap">' +
    '<button class="btn primary" data-cact="saveRow" data-o="' + esc(original) + '">' + icon('check') + '저장 &amp; 즉시 반영</button>' +
    (custom ? '<button class="btn" data-cact="resetRow" data-o="' + esc(original) + '">원래대로</button>' : '') +
    '</div></div>');
}

async function cpSave(original, custom) {
  const text = String(custom == null ? '' : custom).trim();
  if (original === text) {
    if (!CP.overrides.some(function (it) { return it.app === CP.app && it.lang === CP.lang && it.original === original; })) {
      toast('원래 문구와 같습니다.');
      return;
    }
  }
  await api('/api/admin/copy', { method: 'PUT', body: { app: CP.app, lang: CP.lang, items: [{ original: original, custom: text }] } });
  await cpLoadOverrides();
  cpRenderList();
  closeSheet();
  toast(text ? '저장했습니다. 라이브 앱에 곧 반영됩니다.' : '원래 문구로 되돌렸습니다.');
}

/* ── 앱에서 직접 수정: 4시간 문구 편집 토큰을 받아 앱을 새 탭으로 연다 ── */
async function cpOpenApp() {
  if (!CP_APP_LINKS[CP.app]) { toast('이 앱은 아직 주소가 없습니다.', true); return; }
  if (CP.busy) return;
  CP.busy = true;
  try {
    const d = await api('/api/admin/copy-token', { method: 'POST', body: {} });
    try { localStorage.setItem('wal.copy.token', d.token); } catch (e) {}
    try { localStorage.setItem('wal.copy.on', '1'); } catch (e) {}
    const url = CP_APP_LINKS[CP.app] + '?edit_copy=1&lang=' + CP.lang;
    window.open(url, '_blank', 'noopener');
    toast('앱을 새 탭으로 열었습니다. 글자를 누르면 바로 고칠 수 있습니다.');
  } catch (e) {
    toast(e.message || '앱을 열지 못했습니다.', true);
  } finally {
    CP.busy = false;
  }
}

/* ══════════════════ 카드 · 배너 ══════════════════ */
async function cpLoadConfig(force) {
  if (CP.cfgLoaded && !force) return CP.cfg;
  const d = await api('/api/admin/config');
  CP.cfg = { banner: null, cards: null };
  (d.items || []).forEach(function (it) {
    if (it.key === 'banner') CP.cfg.banner = it.value || {};
    if (it.key === 'cards') CP.cfg.cards = it.value || {};
  });
  CP.cfg.banner = CP.cfg.banner || {};
  CP.cfg.cards = CP.cfg.cards || {};
  CP.cfgLoaded = true;
  return CP.cfg;
}

function cpConfigShell() {
  const appOpts = CP_APPS.map(function (a) {
    return '<option value="' + a.id + '"' + (a.id === CP.app ? ' selected' : '') + '>' + esc(a.name) + '</option>';
  }).join('');
  const langOpts = CP_LANGS.map(function (l) {
    return '<option value="' + l.id + '"' + (l.id === CP.lang ? ' selected' : '') + '>' + esc(l.name) + '</option>';
  }).join('');
  return '' +
    '<div class="section-h"><h3>카드 · 배너</h3>' +
    '<span class="sub">대문 앱 카드 상태와 전 앱 공지 배너를 코드 배포 없이 바꿉니다</span>' +
    '<span class="sp"></span>' +
    '<button class="btn plain" data-cact="reloadCfg">' + icon('refresh') + '새로고침</button></div>' +
    '<div class="filterbar">' +
    '<select id="cpCfgLang" class="in" aria-label="언어">' + langOpts + '</select>' +
    '<select id="cpJump" class="in" aria-label="앱 열기">' + appOpts + '</select>' +
    '<button class="btn plain" data-cact="openApp">' + icon('copy') + '이 앱에서 직접 수정</button>' +
    '</div>' +
    '<section class="card mt12" id="cpBannerCard"><div class="card-h"><h3>전역 공지 배너</h3><span class="sub">대문 · 전 앱 상단</span></div>' +
    '<div id="cpBannerBody" style="padding:0 14px 14px">' + skeletonRows(2) + '</div></section>' +
    '<section class="card mt12" id="cpCardsCard"><div class="card-h"><h3>대문 앱 카드</h3><span class="sub">배지 · 소개 · 순서 · 숨김 · 링크</span></div>' +
    '<div id="cpCardsBody" style="padding:0 14px 14px">' + skeletonRows(3) + '</div></section>';
}

function cpLangVal(v) {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  return String(v[CP.lang] || '');
}
function cpSetLangVal(obj, key, value) {
  const cur = obj[key];
  const out = (cur && typeof cur === 'object') ? Object.assign({}, cur) : {};
  out[CP.lang] = value;
  /* 빈 값이면 그 언어만 지운다. */
  if (!String(value || '').trim()) delete out[CP.lang];
  obj[key] = out;
}

function cpRenderBanner() {
  const box = $('#cpBannerBody');
  if (!box) return;
  const b = CP.cfg.banner || {};
  const on = b.on !== false && (b.on === true || b.on === 'on' || b.on === undefined ? !!b.on : false);
  const apps = Array.isArray(b.apps) ? b.apps : ['*'];
  const allApps = apps.indexOf('*') >= 0;
  box.innerHTML = '' +
    '<div class="inline" style="gap:12px;align-items:center;flex-wrap:wrap;padding-top:6px">' +
    '<label class="inline" style="gap:8px;cursor:pointer"><input type="checkbox" id="cpBnOn"' + (b.on ? ' checked' : '') + '> <b>배너 켜기</b></label>' +
    '<select id="cpBnKind" class="in" style="max-width:170px">' +
    ['info:안내(네이비)', 'warn:주의(골드)', 'urgent:긴급(레드)'].map(function (o) {
      const id = o.split(':')[0];
      return '<option value="' + id + '"' + ((b.kind || 'info') === id ? ' selected' : '') + '>' + o.split(':')[1] + '</option>';
    }).join('') + '</select>' +
    '<label class="inline" style="gap:8px;cursor:pointer"><input type="checkbox" id="cpBnDismiss"' + (b.dismissible !== false ? ' checked' : '') + '> 닫기 허용</label>' +
    '</div>' +
    '<div class="field" style="margin-top:10px"><label for="cpBnText" style="flex:none;white-space:nowrap">배너 문구 · ' + cpLangName(CP.lang) + '</label>' +
    '<input id="cpBnText" class="in" maxlength="200" placeholder="예: 12월 31일까지 베타 — 모든 기능 무료" value="' + esc(cpLangVal(b.text)) + '"></div>' +
    '<div class="field" style="margin-top:10px"><label for="cpBnHref" style="flex:none;white-space:nowrap">링크</label>' +
    '<input id="cpBnHref" class="in" placeholder="https://w-artsound-lab.github.io/w-sound-plot/" value="' + esc(b.href || '') + '"></div>' +
    '<div class="field" style="margin-top:10px"><label for="cpBnApps" style="white-space:nowrap;flex:none">보이는 곳</label>' +
    '<select id="cpBnApps" class="in">' +
    '<option value="*"' + (allApps ? ' selected' : '') + '>대문 · 모든 앱</option>' +
    CP_APPS.map(function (a) { return '<option value="' + a.id + '"' + (!allApps && apps.indexOf(a.id) >= 0 ? ' selected' : '') + '>' + esc(a.name) + '만</option>'; }).join('') +
    '</select></div>' +
    '<div class="inline" style="gap:8px;margin-top:12px;flex-wrap:wrap">' +
    '<button class="btn primary" data-cact="saveBanner">' + icon('check') + '배너 저장 &amp; 즉시 반영</button>' +
    '<button class="btn" data-cact="clearBanner">배너 끄기</button>' +
    '</div>' +
    '<p class="hintline">문구는 언어별로 따로 넣을 수 있습니다 — 위 언어를 바꿔 가며 넣으면 그 언어 화면에 그 문구가 뜹니다.</p>';
}

function cpRenderCards() {
  const box = $('#cpCardsBody');
  if (!box) return;
  const cards = CP.cfg.cards || {};
  const rows = CP_CARD_IDS.map(function (id) {
    const c = cards[id] || {};
    const linkState = c.link === 'off' ? 'off' : c.link === 'soon' ? 'soon' : c.link === 'on' ? 'on' : (c.link ? 'url' : '');
    return '<div class="card" style="margin-top:10px;padding:12px">' +
      '<div class="inline" style="gap:10px;align-items:center;flex-wrap:wrap">' +
      '<b style="font-size:13px;min-width:120px">' + esc(cpAppName(id)) + '</b>' +
      '<label class="inline" style="gap:6px;font-size:12px;cursor:pointer"><input type="checkbox" data-ccard="' + id + '" data-cfield="hidden"' + (c.hidden ? ' checked' : '') + '> 숨김</label>' +
      '<label class="inline" style="gap:6px;font-size:12px;flex:none;white-space:nowrap;align-items:center">순서 <input class="in" type="number" style="width:66px;min-width:66px;flex:none;height:36px;padding:0 8px;text-align:center;align-self:center" data-ccard="' + id + '" data-cfield="order" value="' + esc(c.order == null ? '' : c.order) + '"></label>' +
      '<label class="inline" style="gap:6px;font-size:12px">배지 <select class="in" style="max-width:170px" data-ccard="' + id + '" data-cfield="badgeKind">' +
      CP_BADGES.map(function (b) { return '<option value="' + b.id + '"' + ((c.badgeKind || '') === b.id ? ' selected' : '') + '>' + b.name + '</option>'; }).join('') +
      '</select></label>' +
      '<label class="inline" style="gap:6px;font-size:12px">링크 <select class="in" style="max-width:180px" data-ccard="' + id + '" data-cfield="linkState">' +
      CP_LINKS.map(function (l) { return '<option value="' + l.id + '"' + (linkState === l.id ? ' selected' : '') + '>' + l.name + '</option>'; }).join('') +
      '</select></label>' +
      '</div>' +
      '<div class="inline" style="gap:8px;margin-top:8px;flex-wrap:wrap">' +
      '<input class="in" style="flex:1;min-width:180px" data-ccard="' + id + '" data-cfield="badge" placeholder="배지 문구 · ' + cpLangName(CP.lang) + ' (비우면 자동)" value="' + esc(cpLangVal(c.badge)) + '">' +
      '<input class="in" style="flex:1;min-width:180px" data-ccard="' + id + '" data-cfield="sub" placeholder="한 줄 소개 · ' + cpLangName(CP.lang) + '" value="' + esc(cpLangVal(c.sub)) + '">' +
      '<input class="in" style="flex:1;min-width:160px" data-ccard="' + id + '" data-cfield="link" placeholder="다른 주소 (링크=다른 주소일 때)" value="' + esc(linkState === 'url' ? (c.link || '') : '') + '">' +
      '</div></div>';
  }).join('');
  box.innerHTML = rows +
    '<div class="inline" style="gap:8px;margin-top:14px;flex-wrap:wrap">' +
    '<button class="btn primary" data-cact="saveCards">' + icon('check') + '카드 저장 &amp; 즉시 반영</button>' +
    '<button class="btn" data-cact="clearCards">카드 설정 전부 원래대로</button>' +
    '</div>' +
    '<p class="hintline">배지 종류를 비우면 앱 상태(베타/미리보기/개발 중)에 맞는 기본 배지가 나옵니다. 숨긴 카드는 대문에서 보이지 않습니다. ' +
    '순서는 작은 숫자가 앞입니다(예: 1 = 맨 위).</p>';
}

function cpCollectCards() {
  const out = Object.assign({}, CP.cfg.cards || {});
  $$('[data-ccard]').forEach(function (el) {
    const id = el.getAttribute('data-ccard'), field = el.getAttribute('data-cfield');
    if (CP_CARD_IDS.indexOf(id) < 0) return;
    const c = Object.assign({}, out[id] || {});
    if (field === 'hidden') c.hidden = !!el.checked;
    else if (field === 'order') { const v = el.value.trim(); if (v === '') delete c.order; else c.order = Number(v); }
    else if (field === 'badgeKind') { if (el.value) c.badgeKind = el.value; else delete c.badgeKind; }
    else if (field === 'linkState') {
      const v = el.value;
      if (v === 'url') { /* 주소 입력값을 아래에서 읽는다 */ }
      else if (v === 'on') c.link = 'on';
      else if (v === 'soon') c.link = 'soon';
      else if (v === 'off') c.link = 'off';
      else delete c.link;
    } else if (field === 'link') {
      /* 주소는 링크 상태가 '다른 주소'일 때만 저장한다. */
      const state = ($('[data-ccard="' + id + '"][data-cfield="linkState"]') || {}).value;
      if (state === 'url') c.link = el.value.trim() || undefined;
      if (c.link === undefined) delete c.link;
    } else if (field === 'badge' || field === 'sub') {
      cpSetLangVal(c, field, el.value);
      if (c[field] && typeof c[field] === 'object' && !Object.keys(c[field]).length) delete c[field];
    }
    out[id] = c;
  });
  return out;
}

function cpSaveBannerFromUI() {
  const on = ($('#cpBnOn') || {}).checked;
  const kind = ($('#cpBnKind') || {}).value || 'info';
  const dismissible = ($('#cpBnDismiss') || {}).checked;
  const text = ($('#cpBnText') || {}).value || '';
  const href = ($('#cpBnHref') || {}).value || '';
  const appsSel = ($('#cpBnApps') || {}).value || '*';
  const cur = Object.assign({}, CP.cfg.banner || {});
  cpSetLangVal(cur, 'text', text);
  cur.on = !!on;
  cur.kind = kind;
  cur.dismissible = !!dismissible;
  cur.href = href.trim();
  cur.apps = [appsSel];
  cur.rev = Date.now();
  if (!cur.text || !Object.keys(cur.text).length) {
    if (on) { toast('배너 문구를 넣어 주세요.', true); return; }
  }
  return api('/api/admin/config', { method: 'PUT', body: { app: '*', key: 'banner', value: cur } }).then(function () {
    CP.cfg.banner = cur;
    toast(on ? '배너를 켰습니다. 전 앱에 곧 표시됩니다.' : '배너를 껐습니다.');
    return cpLoadConfig(true).then(cpRenderBanner);
  });
}

/* ── 화면 그리기 / 라우팅 연결 ── */
async function cpRenderPage() {
  const view = $('#view');
  view.innerHTML = cpShell();
  cpRenderList();
  try {
    await Promise.all([cpLoadCatalog(), cpLoadOverrides()]);
  } catch (e) {
    toast(e.message || '문구 목록을 불러오지 못했습니다.', true);
  }
  cpRenderList();
}

async function cpRenderConfigPage() {
  const view = $('#view');
  view.innerHTML = cpConfigShell();
  try { await cpLoadConfig(); } catch (e) { toast(e.message || '설정을 불러오지 못했습니다.', true); }
  cpRenderBanner();
  cpRenderCards();
}

/* 이벤트 — [data-cact] 로 모아서 처리한다(다른 화면의 data-act 와 겹치지 않는다). */
document.addEventListener('click', function (e) {
  const el = e.target.closest('[data-cact]');
  if (!el) return;
  const act = el.getAttribute('data-cact');
  const o = el.getAttribute('data-o') || '';
  try {
    if (act === 'reloadCopy') { cpLoadCatalog(true).then(function () { return cpLoadOverrides(); }).then(function () { cpRenderList(); toast('새로고침했습니다.'); }); return; }
    if (act === 'openApp') { cpOpenApp(); return; }
    if (act === 'editRow') { cpOpenEditor(o); return; }
    if (act === 'saveRow') { const t = $('#cpEditText'); if (t) cpSave(o, t.value); return; }
    if (act === 'resetRow') { cpSave(o, ''); return; }
    if (act === 'addNew') {
      const a = $('#cpNewOriginal'), b = $('#cpNewCustom');
      if (!a || !a.value.trim()) { toast('바꿀 원문을 넣어 주세요.', true); return; }
      cpSave(a.value.trim(), b ? b.value : ''); return;
    }
    if (act === 'resetLang') {
      if (!confirm(cpAppName(CP.app) + ' · ' + cpLangName(CP.lang) + ' 에서 고친 문구를 모두 원래대로 되돌릴까요?')) return;
      api('/api/admin/copy', { method: 'DELETE', body: { app: CP.app, lang: CP.lang, key: '*' } }).then(function () {
        toast('모두 원래대로 되돌렸습니다.'); return cpLoadOverrides();
      }).then(function () { cpRenderList(); }).catch(function (err) { toast(err.message, true); });
      return;
    }
    if (act === 'reloadCfg') { cpLoadConfig(true).then(function () { cpRenderBanner(); cpRenderCards(); toast('새로고침했습니다.'); }); return; }
    if (act === 'saveBanner') { cpSaveBannerFromUI().catch(function (err) { toast(err.message, true); }); return; }
    if (act === 'clearBanner') {
      api('/api/admin/config', { method: 'PUT', body: { app: '*', key: 'banner', value: null } }).then(function () {
        CP.cfg.banner = {}; toast('배너를 껐습니다. 라이브 앱에서 사라집니다.'); return cpLoadConfig(true);
      }).then(cpRenderBanner).catch(function (err) { toast(err.message, true); });
      return;
    }
    if (act === 'saveCards') {
      const cards = cpCollectCards();
      api('/api/admin/config', { method: 'PUT', body: { app: 'hub', key: 'cards', value: cards } }).then(function () {
        CP.cfg.cards = cards; toast('카드 설정을 저장했습니다. 대문에 곧 반영됩니다.'); return cpLoadConfig(true);
      }).then(cpRenderCards).catch(function (err) { toast(err.message, true); });
      return;
    }
    if (act === 'clearCards') {
      if (!confirm('대문 카드 설정을 모두 지우고 원래대로 돌릴까요?')) return;
      api('/api/admin/config', { method: 'PUT', body: { app: 'hub', key: 'cards', value: null } }).then(function () {
        CP.cfg.cards = {}; toast('카드 설정을 지웠습니다.'); return cpLoadConfig(true);
      }).then(cpRenderCards).catch(function (err) { toast(err.message, true); });
      return;
    }
  } catch (err) {
    toast(err.message || '처리하지 못했습니다.', true);
  }
});

document.addEventListener('click', function (e) {
  const row = e.target.closest('[data-crow]');
  if (!row || e.target.closest('[data-cact]')) return;
  cpOpenEditor(row.getAttribute('data-crow'));
});

document.addEventListener('change', function (e) {
  if (e.target.id === 'cpApp') { CP.app = e.target.value; CP.tab = 'all'; $('#view').innerHTML = cpShell(); cpRenderList(); }
  else if (e.target.id === 'cpLang' || e.target.id === 'cpCfgLang') {
    CP.lang = e.target.value;
    if (e.target.id === 'cpLang') { $('#view').innerHTML = cpShell(); cpRenderList(); }
    else { cpRenderBanner(); cpRenderCards(); }
  } else if (e.target.id === 'cpJump') {
    CP.app = e.target.value;
    if (currentRoute() === 'config') { cpRenderConfigPage(); }
  }
});

let cpT = 0;
document.addEventListener('input', function (e) {
  if (e.target.id !== 'cpSearch') return;
  clearTimeout(cpT);
  cpT = setTimeout(function () { CP.q = e.target.value.trim(); cpRenderList(); }, 220);
});

document.addEventListener('click', function (e) {
  const tab = e.target.closest('[data-ctab]');
  if (!tab) return;
  CP.tab = tab.getAttribute('data-ctab');
  $$('#cpTab button').forEach(function (b) { b.classList.toggle('on', b === tab); });
  cpRenderList();
});
