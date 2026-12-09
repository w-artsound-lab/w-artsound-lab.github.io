/* ═══════════════════════════════════════════════════════════════
   W Stage Plot — 현장 사진 실측 (Photo Measure) · wsp-v1
   W ArtSound Lab
   ─────────────────────────────────────────────────────────────
   · 정면 평면 모드 — 기준선 1개로 축척(px/m)을 잡고 거리 계산
   · 원근 보정 모드 — 기준 사각형 4점 → 3×3 Homography 역변환
   · 터치 돋보기 — 2.5× 확대 + 십자선 (손가락에 가리지 않게 상단 모서리)
   · 공연장 제원 스탬프 — 실측값 우선, DB 값은 'DB 참고'로만 비교
   · 레이저 실측값 직접 입력 → '실측 확정' 배지
   · AR 바로 재기 — Android Chrome WebXR immersive-ar + hit-test
   · W Stage Plot 제원(pw·ph·stageW·stageD·loadIn)에 바로 넣기 · PNG·텍스트
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.WSP_MEASURE) return;

  /* ── 언어 (ko·en·ja·zh) ──────────────────────────────── */
  var LS_LANG = 'wsp_pm_lang_v1', LS_STATE = 'wsp_pm_state_v1';
  var LANG = 'ko';
  function detectLang() {
    try { var v = localStorage.getItem(LS_LANG); if (v && ['ko', 'en', 'ja', 'zh'].indexOf(v) >= 0) return v; } catch (e) {}
    var h = String(document.documentElement.lang || 'ko').toLowerCase();
    if (h.indexOf('zh') === 0) return 'zh';
    if (h.indexOf('ja') === 0) return 'ja';
    if (h.indexOf('en') === 0) return 'en';
    return 'ko';
  }
  /* [ko, en, ja, zh] */
  var DICT = {
    title: ['사진 실측', 'Photo Measure', '写真実測', '照片实测'],
    sub: ['현장 사진에 치수를 그립니다', 'Dimensions drawn on the site photo', '現場写真に寸法を描く', '在现场照片上标注尺寸'],
    close: ['닫기', 'Close', '閉じる', '关闭'],
    emptyT: ['현장 사진으로 치수를 잽니다', 'Measure from a site photo', '現場写真から寸法を測る', '用现场照片测量'],
    emptyP: ['기준이 되는 것을 한 개 알고 있으면 두 점 거리를 모두 계산합니다. 비스듬히 찍었다면 4점 원근 보정을 쓰세요.',
      'Know one real length and every two-point distance follows. Shot at an angle? Use the 4-point perspective correction.',
      '実寸が一つ分かれば、二点間の距離はすべて計算できます。斜めから撮った写真は4点の遠近補正を使います。',
      '已知一个实际长度，任意两点距离都能算出。斜拍照片请用4点透视校正。'],
    cam: ['카메라로 촬영', 'Take a photo', 'カメラで撮影', '拍照'],
    lib: ['사진에서 불러오기', 'Choose from library', '写真から読み込む', '从相册选择'],
    sample: ['샘플 무대 사진', 'Sample stage photo', 'サンプル舞台写真', '示例舞台照片'],
    sampleNote: ['샘플 · 프로시니엄 14.0 × 8.5m · 반입구 3.2 × 4.0m', 'Sample · proscenium 14.0 × 8.5m · load-in door 3.2 × 4.0m',
      'サンプル · プロセニアム 14.0 × 8.5m · 搬入口 3.2 × 4.0m', '示例 · 台口 14.0 × 8.5m · 装卸口 3.2 × 4.0m'],
    photo: ['사진', 'Photo', '写真', '照片'],
    photoSwap: ['사진 바꾸기', 'Change photo', '写真を変更', '更换照片'],
    base: ['기준선', 'Baseline', '基準線', '基准线'],
    baseSheet: ['기준선 설정', 'Set the baseline', '基準線の設定', '设置基准线'],
    baseModeQ: ['어떻게 찍은 사진입니까?', 'How was the photo taken?', 'どのように撮りましたか？', '照片是怎么拍的？'],
    modeFront: ['정면 평면', 'Front-on', '正面', '正面平面'],
    modeFrontD: ['벽·무대를 정면에서 찍음 — 기준선 1개', 'Shot square to the wall — one baseline', '壁・舞台を正面から撮影 — 基準線1本', '正对墙面拍摄 — 一条基准线'],
    modePersp: ['원근 보정', 'Perspective', '遠近補正', '透视校正'],
    modePerspD: ['비스듬히 찍음 — 기준 사각형 4점 호모그래피', 'Shot at an angle — 4-point homography', '斜めから撮影 — 4点ホモグラフィ', '斜拍 — 4点单应变换'],
    baseTap: ['기준선의 두 끝을 차례로 누르세요', 'Tap the two ends of the baseline', '基準線の両端を順にタップ', '依次点击基准线的两端'],
    quadTap: ['기준 사각형의 네 모서리를 좌상 → 우상 → 우하 → 좌하 순서로 누르세요', 'Tap the four corners: top-left → top-right → bottom-right → bottom-left',
      '基準長方形の四隅を左上→右上→右下→左下の順にタップ', '依次点击矩形四角：左上→右上→右下→左下'],
    baseLen: ['기준선의 실제 길이', 'Real length of the baseline', '基準線の実寸', '基准线实际长度'],
    baseLenP: ['현장에서 아는 실제 치수를 넣으세요. 공연장 DB 값은 참고용이니 기준선으로 쓰지 마세요.',
      'Enter a length you know on site. Venue DB values are only a reference — do not use them as the baseline.',
      '現場で分かっている実寸を入力してください。会場DBの値は参考用なので基準線には使わないでください。',
      '请输入现场已知的实际尺寸。场馆数据库数值仅供参考，请勿作为基准线。'],
    rectW: ['가로', 'Width', '横', '横向'],
    rectH: ['세로', 'Height', '縦', '纵向'],
    rectP: ['문틀·스크린·바닥 타일처럼 네 모서리가 직각인 사각형을 쓰세요.', 'Use a rectangle with square corners: a door frame, screen or floor tiles.',
      'ドア枠・スクリーン・床タイルなど、四隅が直角の長方形を使ってください。', '请使用门框、幕布、地砖等四角为直角的矩形。'],
    presetDoorH: ['출입문 높이', 'Door height', 'ドア高さ', '门高'],
    presetA4: ['A4 세로', 'A4 height', 'A4 縦', 'A4 长边'],
    presetBatten: ['바튼·배튼 길이', 'Batten length', 'バトン長さ', '吊杆长度'],
    presetBrick: ['벽돌 1장', 'Brick', 'レンガ1個', '砖长'],
    direct: ['직접 입력', 'Enter length', '直接入力', '直接输入'],
    realLen: ['실제 길이', 'Real length', '実寸', '实际长度'],
    apply: ['적용', 'Apply', '適用', '应用'],
    cancel: ['취소', 'Cancel', '取消', '取消'],
    measure: ['거리 재기', 'Measure', '距離測定', '测距'],
    undo: ['되돌리기', 'Undo', '元に戻す', '撤销'],
    list: ['목록', 'List', 'リスト', '列表'],
    listT: ['측정 목록', 'Measurements', '測定リスト', '测量列表'],
    listEmpty: ['아직 잰 치수가 없습니다.', 'Nothing measured yet.', 'まだ測定がありません。', '还没有测量结果。'],
    tapTwo: ['두 끝을 차례로 누르세요', 'Tap the two ends', '両端を順にタップ', '依次点击两端'],
    tapStamp: ['{n}의 두 끝을 누르세요', 'Tap the two ends of {n}', '{n} の両端をタップ', '点击{n}的两端'],
    noScale: ['먼저 기준선을 정하세요', 'Set the baseline first', '先に基準線を設定', '请先设置基准线'],
    confirmed: ['실측 확정', 'Confirmed', '実測確定', '实测确认'],
    auto: ['자동 계산', 'Auto', '自動計算', '自动计算'],
    dbRef: ['DB 참고', 'DB ref', 'DB参考', 'DB参考'],
    dbRefV: ['DB 참고 {v}', 'DB ref {v}', 'DB参考 {v}', 'DB参考 {v}'],
    arBadge: ['AR 실측', 'AR', 'AR実測', 'AR实测'],
    card: ['공연장 카드', 'Venue card', '会場カード', '场馆卡片'],
    cardOn: ['카드 켬', 'Card on', 'カードON', '卡片开'],
    cardOff: ['카드 끔', 'Card off', 'カードOFF', '卡片关'],
    cardEmpty: ['공연장 이름 없음', 'No venue name', '会場名なし', '无场馆名'],
    fillBtn: ['제원에 넣기', 'Send to spec', '諸元へ反映', '填入舞台参数'],
    fillT: ['W Stage Plot 제원에 넣기', 'Send to W Stage Plot spec', 'W Stage Plot 諸元へ', '填入 W Stage Plot 参数'],
    fillP: ['실측값(확정값 우선)을 제원 칸에 넣습니다. DB 값이 아니라 지금 잰 값이 들어갑니다.', 'Measured (confirmed first) values go into the spec fields — not the DB values.',
      '実測値（確定値優先）を諸元欄へ入れます。DB値ではなく今回測った値です。', '把实测值（优先确认值）填入参数栏，而不是数据库值。'],
    current: ['현재', 'now', '現在', '当前'],
    none: ['선택 안 함', 'None', '選択なし', '不选择'],
    put: ['넣기', 'Send', '反映', '填入'],
    putDone: ['제원에 넣었습니다', 'Sent to the spec', '諸元へ反映しました', '已填入参数'],
    memoDone: ['제원 반영 · 치수 메모 저장 완료', 'Spec updated · memo saved', '諸元反映・寸法メモ保存', '已填入参数并保存尺寸备忘'],
    noProject: ['공연을 먼저 만들거나 여세요.', 'Create or open a show first.', 'まず公演を作成・開いてください。', '请先创建或打开演出。'],
    editT: ['값 수정', 'Edit value', '値の修正', '修改数值'],
    autoV: ['자동 계산', 'Auto value', '自動計算', '自动计算'],
    laserV: ['레이저 실측값', 'Laser/hand measurement', 'レーザー実測値', '激光实测值'],
    editP: ['레이저 줄자로 잰 값을 소수점 둘째 자리까지 넣고 [실측 확정]을 누르세요. 확정값이 사진과 제원에 들어갑니다.',
      'Enter the value you measured with a laser (two decimals) and tap [Confirm]. The confirmed value goes into the photo and the spec.',
      'レーザー距離計の値を小数第2位まで入力し［実測確定］を押してください。確定値が写真と諸元に入ります。',
      '请输入激光测距仪的数值（两位小数）并点［实测确认］。确认值会写入照片和参数。'],
    confirm: ['실측 확정', 'Confirm', '実測確定', '实测确认'],
    useAuto: ['자동값으로', 'Use auto', '自動値に戻す', '改用自动值'],
    del: ['삭제', 'Delete', '削除', '删除'],
    field: ['항목', 'Item', '項目', '项目'],
    dist: ['거리', 'Distance', '距離', '距离'],
    arDist: ['AR 거리', 'AR distance', 'AR距離', 'AR距离'],
    png: ['PNG 저장', 'Save PNG', 'PNG保存', '保存PNG'],
    copy: ['텍스트 복사', 'Copy text', 'テキストコピー', '复制文本'],
    copied: ['복사했습니다', 'Copied', 'コピーしました', '已复制'],
    pngDone: ['사진을 저장했습니다', 'Image saved', '画像を保存しました', '图片已保存'],
    tip: ['팁: 정면에서 찍고, 문·스크린처럼 큰 기준물을 쓰면 오차가 줄어듭니다.',
      'Tip: shoot square-on and use a large reference such as a door or screen to reduce error.',
      'ヒント：正面から撮り、ドアやスクリーンのような大きな基準物を使うと誤差が減ります。',
      '提示：正面拍摄，并使用门、幕布等较大参照物可减小误差。'],
    tipPersp: ['팁: 네 모서리가 직각인 사각형을 최대한 크게 잡으면 원근 보정 오차가 줄어듭니다.',
      'Tip: the larger the square-cornered rectangle you trace, the smaller the perspective error.',
      'ヒント：四隅が直角の長方形を大きく取るほど遠近補正の誤差が減ります。',
      '提示：框选的直角矩形越大，透视校正误差越小。'],
    ar: ['AR 바로 재기', 'Measure in AR', 'ARで実測', 'AR实测'],
    arSub: ['Android Chrome', 'Android Chrome', 'Android Chrome', 'Android Chrome'],
    arUnsupported: ['AR 실시간 실측은 Android Chrome에서 지원됩니다. 현재 기기에서는 사진 기준선/원근 보정 모드를 이용해 주세요.',
      'Live AR measuring needs Android Chrome. On this device use the photo baseline or perspective mode.',
      'ARリアルタイム実測はAndroid Chromeで対応しています。この端末では写真の基準線／遠近補正モードをお使いください。',
      'AR实时实测需要 Android Chrome。此设备请使用照片基准线或透视校正模式。'],
    arStarting: ['AR을 준비하는 중…', 'Starting AR…', 'ARを準備中…', '正在启动AR…'],
    arLook: ['바닥을 비추면 링이 나타납니다. 링이 보일 때 탭하세요.', 'Move the phone to find the floor, then tap when the ring appears.',
      '床を映すとリングが出ます。リングが出たらタップしてください。', '把手机对准地面，出现圆环后点击。'],
    arTap1: ['첫 점을 탭하세요', 'Tap the first point', '1点目をタップ', '点击第一点'],
    arTap2: ['두 번째 점을 탭하세요', 'Tap the second point', '2点目をタップ', '点击第二点'],
    arLast: ['최근 측정', 'Latest', '最新の測定', '最近测量'],
    arStop: ['AR 마침', 'Finish AR', 'AR終了', '结束AR'],
    arSaved: ['AR 실측 {v}을(를) 목록에 넣었습니다', 'AR measurement {v} added to the list', 'AR実測 {v} をリストに追加', 'AR实测 {v} 已加入列表'],
    arFail: ['AR을 시작하지 못했습니다. 사진 실측을 이용해 주세요.', 'Could not start AR. Please use photo measuring.', 'ARを開始できませんでした。写真実測をお使いください。', '无法启动AR，请使用照片实测。'],
    arNoHit: ['바닥을 먼저 인식시켜 주세요', 'Find the floor first', '先に床を認識させてください', '请先识别地面'],
    saved: ['저장됨', 'Saved', '保存済み', '已保存'],
    restored: ['지난 실측을 불러왔습니다', 'Restored the last session', '前回の実測を読み込みました', '已载入上次实测'],
    front: ['프로시니엄 폭', 'Proscenium W', 'プロセニアム幅', '台口宽'],
    frontH: ['프로시니엄 높이', 'Proscenium H', 'プロセニアム高', '台口高'],
    stageW: ['무대 폭', 'Stage W', '舞台幅', '舞台宽'],
    stageD: ['무대 깊이', 'Stage D', '舞台奥行', '舞台深'],
    doorW: ['반입구 폭', 'Load-in W', '搬入口幅', '装卸口宽'],
    doorH: ['반입구 높이', 'Load-in H', '搬入口高', '装卸口高'],
    doorShort: ['반입구', 'Load-in', '搬入口', '装卸口'],
    openingH: ['개구 높이', 'Opening H', '開口高', '开口高'],
    sampleName: ['샘플 무대', 'Sample stage', 'サンプル舞台', '示例舞台'],
    unitM: ['m', 'm', 'm', 'm'],
    unitCm: ['cm', 'cm', 'cm', 'cm'],
    photoFail: ['사진을 열지 못했습니다.', 'Could not open the photo.', '写真を開けませんでした。', '无法打开照片。'],
    needPhoto: ['사진을 먼저 넣으세요.', 'Add a photo first.', '先に写真を入れてください。', '请先添加照片。'],
    fixBase: ['기준선 다시', 'Redo baseline', '基準線をやり直す', '重设基准线'],
    baseSummary: ['기준선 {v} · {n}', 'Baseline {v} · {n}', '基準線 {v} · {n}', '基准线 {v} · {n}'],
    perspSummary: ['원근 보정 {w} × {h}m', 'Perspective {w} × {h}m', '遠近補正 {w} × {h}m', '透视校正 {w} × {h}m'],
    noBase: ['기준선 없음 — 치수를 계산할 수 없습니다', 'No baseline — distances cannot be computed', '基準線なし — 距離を計算できません', '无基准线 — 无法计算距离'],
    selHint: ['선을 끌어 옮기고, 끝점을 끌어 조절합니다. 값을 누르면 수정합니다.', 'Drag the line to move it, drag an end to adjust, tap the value to edit.',
      '線をドラッグで移動、端点をドラッグで調整、値をタップで修正。', '拖动线条移动，拖动端点调整，点击数值修改。'],
    target: ['제원 항목', 'Spec field', '諸元項目', '参数项目'],
    dbDiff: ['DB와 차이 {d}m', 'Differs from DB by {d}m', 'DBと差 {d}m', '与DB相差 {d}m'],
    measureN: ['거리 {n}', 'Distance {n}', '距離 {n}', '距离 {n}'],
    of: ['개', '', '件', '个'],
    sampleTip: ['샘플은 비스듬히 찍은 사진입니다 · [기준선]에서 원근 보정(4점)을 고르면 정확합니다',
      'The sample is shot at an angle · choose perspective (4 points) in [Baseline] for exact results',
      'サンプルは斜めから撮った写真です · ［基準線］で遠近補正（4点）を選ぶと正確です',
      '示例照片为斜角拍摄 · 在［基准线］中选择透视校正（4点）可得到准确值'],
    arHint: ['Android Chrome에서 카메라로 실제 3D 거리를 잽니다.', 'Measures real 3D distance with the camera on Android Chrome.', 'Android Chrome のカメラで実際の3D距離を測ります。', '在 Android Chrome 上用相机测量真实3D距离。']
  };
  function t(key, vars) {
    var row = DICT[key];
    if (!row) return key;
    var i = LANG === 'en' ? 1 : LANG === 'ja' ? 2 : LANG === 'zh' ? 3 : 0;
    var s = row[i] != null ? row[i] : row[0];
    if (vars) Object.keys(vars).forEach(function (k) { s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]); });
    return s;
  }
  var FKEY = { pw: 'front', ph: 'frontH', stageW: 'stageW', stageD: 'stageD', doorW: 'doorW', doorH: 'doorH' };
  function fieldLabel(f) { return t(FKEY[f] || f); }

  /* ── 기본 도우미 ─────────────────────────────────────── */
  var FIELDS = ['pw', 'ph', 'stageW', 'stageD', 'doorW', 'doorH'];
  function n(v, d) { var x = parseFloat(v); return isFinite(x) ? x : (d == null ? 0 : d); }
  function r2(v) { return Math.round(n(v) * 100) / 100; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function fnum(v) { var s = (Math.round(n(v) * 100) / 100).toFixed(2); return s.replace(/\.00$/, '').replace(/(\.\d)0$/, '$1'); }
  function fnum1(v) { return (Math.round(n(v) * 10) / 10).toFixed(1); }
  function toFixed2(v) { return (Math.round(n(v) * 100) / 100).toFixed(2); }
  function ymd() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function uid(p) { return (p || 'm') + '_' + Math.random().toString(36).slice(2, 8); }
  function haptic(ms) { try { if (navigator.vibrate) navigator.vibrate(ms || 8); } catch (e) {} }

  /* ── 앱 연결 (같은 페이지의 app.js) ───────────────────── */
  function appP() { try { return typeof P === 'function' ? P() : null; } catch (e) { return null; } }
  function appStage() { try { return typeof stage === 'function' ? stage() : null; } catch (e) { return null; } }
  function appToast(msg) { try { if (typeof toast === 'function') return toast(msg); } catch (e) {} }
  function appSave() { try { if (typeof save === 'function') save(); } catch (e) {} }
  function appRender() { try { if (typeof render === 'function') render(); } catch (e) {} }

  function specDB() {
    var out = { name: '', pw: 0, ph: 0, stageW: 0, stageD: 0, doorW: 0, doorH: 0, src: '' };
    try {
      var p = appP();
      var st = p && p.stage;
      var vp = (st && st.venuePreset) || {};
      out.name = String(vp.name || (p && p.venue && p.venue.name) || '').trim();
      out.pw = n(vp.pw); out.ph = n(vp.ph); out.stageW = n(vp.stageW); out.stageD = n(vp.stageD);
      out.doorW = n(vp.loadIn && vp.loadIn.doorW); out.doorH = n(vp.loadIn && vp.loadIn.doorH);
      var vs = {};
      try { vs = ((typeof V !== 'undefined' && V && V.venueSpec) || {}); } catch (e) {}
      FIELDS.forEach(function (k) { if (!out[k] && n(vs[k]) > 0) out[k] = n(vs[k]); });
      if (out.name && typeof vSpecCached === 'function') {
        try {
          var c = vSpecCached(out.name);
          if (c) FIELDS.forEach(function (k) { if (!out[k] && n(c[k]) > 0) out[k] = n(c[k]); });
        } catch (e) {}
      }
    } catch (e) {}
    return out;
  }
  function applyToSpec(map) {
    var p = appP(), st = appStage();
    if (!p || !st) { appToast(t('noProject')); return false; }
    st.venuePreset = st.venuePreset || {};
    var vp = st.venuePreset;
    vp.loadIn = vp.loadIn || { doorW: 0, doorH: 0 };
    if (!vp.name && p.venue && p.venue.name) vp.name = p.venue.name;
    FIELDS.forEach(function (k) {
      if (map[k] == null || map[k] === '') return;
      var val = r2(map[k]);
      if (k === 'doorW') vp.loadIn.doorW = val;
      else if (k === 'doorH') vp.loadIn.doorH = val;
      else vp[k] = val;
    });
    var items = S.items.filter(function (it) { return valueOf(it) != null; }).map(function (it) {
      return { field: it.field || '', label: labelOf(it), m: r2(valueOf(it)), src: it.manM != null ? 'manual' : (it.src === 'ar' ? 'ar' : 'photo'), confirmed: it.manM != null || it.src === 'ar' };
    });
    p.fieldMeasure = { date: ymd(), venue: (S.db && S.db.name) || vp.name || '', mode: S.mode, items: items };
    appSave(); appRender();
    return true;
  }

  /* ── 상태 ─────────────────────────────────────────────── */
  var S = {
    open: false, photo: null, photoName: '', isSample: false,
    mode: 'front', base: null, quad: null, items: [],
    tool: 'idle', pending: [], stampField: '', sel: null,
    cardOn: true, showBase: true, db: null, lang: LANG,
    view: { s: 1, ox: 0, oy: 0, w: 0, h: 0, k: 1, dpr: 1 },
    drag: null, pointerDown: false, undo: [], note: '', badges: []
  };
  var root, cv, ctx, loupCv, loupCtx, els = {};

  /* ── 기하 ─────────────────────────────────────────────── */
  function homography(src, dst) {
    /* 4점 대응 → 3×3 행렬(8원 연립 1차). 실패하면 null */
    var A = [], b = [];
    for (var i = 0; i < 4; i++) {
      var x = src[i][0], y = src[i][1], u = dst[i][0], v = dst[i][1];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    var h = solve8(A, b);
    if (!h) return null;
    return [[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]];
  }
  function solve8(A, b) {
    var m = 8;
    var M = [];
    for (var i = 0; i < m; i++) M.push(A[i].concat([b[i]]));
    for (var c = 0; c < m; c++) {
      var piv = c, best = Math.abs(M[c][c]);
      for (var r = c + 1; r < m; r++) { var v = Math.abs(M[r][c]); if (v > best) { best = v; piv = r; } }
      if (best < 1e-12) return null;
      if (piv !== c) { var tmp = M[c]; M[c] = M[piv]; M[piv] = tmp; }
      var pv = M[c][c];
      for (var k = c; k <= m; k++) M[c][k] /= pv;
      for (var rr = 0; rr < m; rr++) {
        if (rr === c) continue;
        var f = M[rr][c];
        if (!f) continue;
        for (var kk = c; kk <= m; kk++) M[rr][kk] -= f * M[c][kk];
      }
    }
    return M.map(function (row) { return row[m]; });
  }
  function rectOf(pt, H) {
    var d = H[2][0] * pt[0] + H[2][1] * pt[1] + H[2][2];
    if (Math.abs(d) < 1e-12) return null;
    return [(H[0][0] * pt[0] + H[0][1] * pt[1] + H[0][2]) / d, (H[1][0] * pt[0] + H[1][1] * pt[1] + H[1][2]) / d];
  }
  /* 두 점 → 실제 거리(m). 축척이 없으면 null */
  function distM(a, b) {
    if (!a || !b) return null;
    if (S.mode === 'persp') {
      if (!S.quad || !S.quad.H) return null;
      var A = rectOf(a, S.quad.H), B = rectOf(b, S.quad.H);
      if (!A || !B) return null;
      return Math.hypot(B[0] - A[0], B[1] - A[1]);
    }
    if (!S.base || !S.base.pxPerM) return null;
    return Math.hypot(b[0] - a[0], b[1] - a[1]) / S.base.pxPerM;
  }
  function valueOf(it) {
    if (!it) return null;
    if (it.manM != null) return it.manM;
    if (it.arM != null) return it.arM;
    var d = distM(it.a, it.b);
    return d == null ? null : d;
  }
  function labelOf(it) {
    if (it.field) return fieldLabel(it.field);
    return it.label || t('dist');
  }

  /* ── DOM ──────────────────────────────────────────────── */
  var CSS = [
    '#pmRoot{position:fixed;inset:0;z-index:200;display:flex;flex-direction:column;background:var(--bg);color:var(--text);',
    '  font-family:var(--sans,-apple-system,system-ui,sans-serif);-webkit-font-smoothing:antialiased;padding-bottom:env(safe-area-inset-bottom)}',
    '#pmRoot[hidden]{display:none!important}',
    '#pmRoot{overflow:hidden}',
    '.pm-head,.pm-stage,.pm-panel,.pm-row{min-width:0}',
    '#pmRoot *{box-sizing:border-box}',
    '.pm-head{display:flex;align-items:center;gap:8px;padding:calc(7px + env(safe-area-inset-top)) 11px 7px;border-bottom:1px solid var(--line2);flex:none}',
    '.pm-x{width:34px;height:34px;flex:none;border-radius:50%;background:var(--panel);border:1px solid var(--line);color:var(--text);font-size:15px;font-weight:800;line-height:1}',
    '.pm-ttl{flex:1;min-width:0}',
    '.pm-ttl b{display:block;font-size:14.5px;font-weight:900;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.pm-ttl span{display:block;font-size:10.5px;font-weight:700;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}',
    '.pm-lang{height:27px;flex:none;padding:0 10px;border-radius:999px;border:1px solid var(--line);background:var(--panel2);color:var(--cyan2);font-size:11px;font-weight:800}',
    '.pm-stage{position:relative;flex:1;min-height:150px;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#04070F;touch-action:none}',
    '#pmCanvas{display:block;touch-action:none}',
    '.pm-loupe{position:absolute;top:10px;right:10px;width:128px;height:128px;border-radius:50%;border:2px solid rgba(19,198,214,.8);',
    '  box-shadow:0 10px 24px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.14);background:#000;pointer-events:none;display:none}',
    '.pm-cardbtn{position:absolute;right:9px;bottom:9px;height:28px;padding:0 10px;border-radius:999px;border:1px solid var(--line);',
    '  background:rgba(6,16,39,.82);color:#DCE7FA;font-size:10.5px;font-weight:800;backdrop-filter:blur(8px)}',
    '.pm-cardbtn.on{border-color:rgba(241,184,70,.65);color:#F7D68A}',
    '.pm-empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;padding:16px;text-align:center}',
    '.pm-empty h4{font-size:14.5px;font-weight:900;margin:0;color:#EEF4FF;text-shadow:0 1px 10px rgba(0,0,0,.6)}',
    '.pm-empty p{font-size:11px;line-height:1.6;color:#9FB0CC;margin:0;max-width:340px}',
    '.pm-ebtn{width:100%;max-width:330px;height:42px;border-radius:12px;border:1px solid rgba(255,255,255,.15);',
    '  background:rgba(12,23,41,.88);color:#EEF4FF;font-size:12.5px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:7px;',
    '  backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}',
    '.pm-ebtn.pri{background:linear-gradient(100deg,rgba(241,184,70,.26),rgba(19,198,214,.24));border-color:rgba(241,184,70,.6)}',
    '.pm-ebtn.col{flex-direction:column;gap:2px;height:auto;padding:8px 12px;line-height:1.35}',
    '.pm-ebtn small{font-weight:700;color:#93A4C4;font-size:9.5px;text-align:center}',
    '.pm-panel{flex:none;padding:8px 10px 9px;border-top:1px solid var(--line2);background:linear-gradient(180deg,rgba(7,18,42,.96),rgba(4,11,28,.98))}',
    '[data-theme="light"] .pm-panel{background:linear-gradient(180deg,#FFFFFF,#F4F8FE)}',
    '.pm-bar{display:flex;align-items:center;gap:7px;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:7px}',
    '.pm-bar .g{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.pm-bar .g b{color:var(--text)}',
    '.pm-mini{height:26px;flex:none;padding:0 9px;border-radius:8px;border:1px solid var(--line);background:var(--panel2);font-size:10.5px;font-weight:800;color:var(--cyan2)}',
    '.pm-row{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:7px}',
    '.pm-row::-webkit-scrollbar{display:none}',
    '.pm-chip{flex:none;height:32px;padding:0 11px;border-radius:9px;border:1px solid var(--line);background:var(--panel);color:var(--muted);',
    '  font-size:11.5px;font-weight:800;display:inline-flex;align-items:center;gap:5px;white-space:nowrap}',
    '.pm-chip.on{background:rgba(241,184,70,.16);border-color:rgba(241,184,70,.5);color:var(--gold)}',
    '[data-theme="light"] .pm-chip.on{color:#8A5A00}',
    '.pm-chip .u{font-size:9.5px;font-weight:800;color:var(--dim)}',
    '.pm-chip.act{border-color:rgba(19,198,214,.55);color:var(--cyan2)}',
    '.pm-act{display:flex;gap:6px}',
    '.pm-act button{flex:1;height:38px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);font-size:11.5px;font-weight:800;color:var(--text)}',
    '.pm-act button.pri{background:linear-gradient(100deg,#F1B846,#E7AC3F 30%,#12BFCD 85%,#13C6D6);color:#08131F;border:0;font-weight:900}',
    '.pm-act button:disabled{opacity:.45}',
    '.pm-tip{font-size:10px;font-weight:600;color:var(--dim);line-height:1.5;margin:6px 2px 0}',
    '.pm-sheetwrap{position:absolute;inset:0;z-index:8;display:flex;align-items:flex-end;justify-content:center;background:rgba(2,6,20,.62);backdrop-filter:blur(2px)}',
    '.pm-sheet{width:100%;max-width:470px;max-height:86%;overflow:auto;border-radius:20px 20px 0 0;border:1px solid var(--line);',
    '  border-bottom:0;background:linear-gradient(180deg,#081538,#040F2C);padding:6px 15px calc(15px + env(safe-area-inset-bottom));box-shadow:0 -18px 40px -24px rgba(0,0,0,.9)}',
    '[data-theme="light"] .pm-sheet{background:linear-gradient(180deg,#FFFFFF,#F2F7FE)}',
    '.pm-grip{width:36px;height:4px;border-radius:99px;background:var(--line);margin:8px auto 10px}',
    '.pm-sheet h3{font-size:15px;font-weight:900;margin:0 0 6px}',
    '.pm-sheet .sub{font-size:11.5px;font-weight:600;color:var(--muted);line-height:1.6;margin:0 0 11px}',
    '.pm-sheet .lbl{display:block;font-size:10.5px;font-weight:800;color:var(--dim);margin:11px 0 5px}',
    '.pm-in{width:100%;height:42px;border-radius:11px;border:1px solid var(--line);background:var(--panel2);color:var(--text);',
    '  padding:0 12px;font-size:15px;font-weight:800;font-family:var(--mono,monospace)}',
    'select.pm-in{font-family:var(--sans);font-size:12.5px;height:38px}',
    '.pm-btns{display:flex;gap:7px;margin-top:13px}',
    '.pm-btns button{flex:1;height:42px;border-radius:11px;border:1px solid var(--line);background:var(--panel2);font-size:12px;font-weight:800;color:var(--text)}',
    '.pm-btns button.pri{background:linear-gradient(100deg,#F1B846,#E7AC3F 30%,#12BFCD 85%,#13C6D6);color:#08131F;border:0;font-weight:900}',
    '.pm-btns button.dgr{color:#FF7A7A;border-color:rgba(255,90,90,.35)}',
    '.pm-li{display:flex;align-items:center;gap:9px;padding:10px 2px;border-bottom:1px solid var(--line2);width:100%;text-align:left}',
    '.pm-li:last-child{border-bottom:0}',
    '.pm-li .nm{flex:1;min-width:0}',
    '.pm-li .nm b{display:block;font-size:12.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.pm-li .nm span{display:block;font-size:10px;font-weight:600;color:var(--dim);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.pm-li .vv{font-family:var(--mono,monospace);font-size:13px;font-weight:900;color:var(--text)}',
    '.pm-li .vv.conf{color:var(--gold)}',
    '.pm-li .vv.db{color:var(--dim);font-size:11.5px}',
    '.pm-badge{font-size:9px;font-weight:900;padding:2px 6px;border-radius:999px;border:1px solid;white-space:nowrap}',
    '.pm-badge.c{color:#F1B846;border-color:rgba(241,184,70,.6);background:rgba(241,184,70,.12)}',
    '.pm-badge.a{color:#13C6D6;border-color:rgba(19,198,214,.55);background:rgba(19,198,214,.10)}',
    '.pm-badge.d{color:#93A4C4;border-color:var(--line);background:var(--panel2)}',
    '.pm-badge.r{color:#8FA6FF;border-color:rgba(143,166,255,.6);background:rgba(143,166,255,.12)}',
    '.pm-sect{font-size:10px;font-weight:800;color:var(--dim);margin:12px 0 2px}',
    '.pm-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.pm-toast{position:absolute;left:50%;bottom:calc(22px + env(safe-area-inset-bottom));transform:translate(-50%,10px);z-index:12;max-width:88%;',
    '  padding:10px 14px;border-radius:12px;background:rgba(10,20,50,.97);border:1px solid var(--line);color:#EEF4FF;font-size:12px;font-weight:800;',
    '  opacity:0;pointer-events:none;transition:opacity .16s,transform .16s;text-align:center}',
    '.pm-toast.on{opacity:1;transform:translate(-50%,0)}',
    '.pm-hud{position:absolute;inset:0;z-index:9;display:none;flex-direction:column;justify-content:space-between;padding:14px;pointer-events:none}',
    '#pmRoot.pm-ar{background:transparent}',
    '#pmRoot.pm-ar .pm-head,#pmRoot.pm-ar #pmCanvas,#pmRoot.pm-ar #pmLoupe,#pmRoot.pm-ar .pm-panel,',
    '#pmRoot.pm-ar .pm-empty,#pmRoot.pm-ar .pm-cardbtn{display:none!important}',
    '#pmRoot.pm-ar .pm-hud{position:fixed;inset:0;display:flex}',
    '.pm-hud.on{display:flex}',
    '.pm-hud .box{pointer-events:auto;background:rgba(4,10,26,.82);border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:11px 13px;backdrop-filter:blur(10px);color:#EEF4FF}',
    '.pm-hud .big{font-size:22px;font-weight:900;font-family:var(--mono,monospace)}',
    '.pm-hud .s{font-size:11px;font-weight:700;color:#93A4C4;margin-top:2px}',
    '.pm-hud .row2{display:flex;gap:8px;pointer-events:auto}',
    '.pm-hud .row2 button{flex:1;height:42px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(10,20,50,.86);color:#EEF4FF;font-size:12.5px;font-weight:900}',
    '@media(min-width:768px){',
    '  #pmRoot{display:grid;grid-template-columns:1fr 390px;grid-template-rows:auto 1fr}',
    '  .pm-head{grid-column:1/-1}',
    '  .pm-stage{grid-column:1;grid-row:2}',
    '  .pm-panel{grid-column:2;grid-row:2;overflow-y:auto;border-top:0;border-left:1px solid var(--line2);padding:14px 14px 16px}',
    '  .pm-row{flex-wrap:wrap;overflow:visible}',
    '  .pm-loupe{width:150px;height:150px}',
    '  .pm-sheetwrap{align-items:center}',
    '  .pm-sheet{border-radius:20px;border-bottom:1px solid var(--line);max-height:80%}',
    '  .pm-grip{display:none}',
    '}'
  ].join('\n');

  function build() {
    if (root) return;
    var st = document.createElement('style'); st.id = 'pmStyle'; st.textContent = CSS;
    document.head.appendChild(st);

    root = document.createElement('div');
    root.id = 'pmRoot';
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.innerHTML =
      '<div class="pm-head">' +
        '<button class="pm-x" data-pm="close" aria-label="' + esc(t('close')) + '">✕</button>' +
        '<div class="pm-ttl"><b>' + esc(t('title')) + '</b><span id="pmSub">' + esc(t('sub')) + '</span></div>' +
        '<button class="pm-lang" data-pm="lang">' + langCode() + '</button>' +
      '</div>' +
      '<div class="pm-stage" id="pmStage">' +
        '<canvas id="pmCanvas"></canvas>' +
        '<canvas class="pm-loupe" id="pmLoupe" width="300" height="300"></canvas>' +
        '<div class="pm-empty" id="pmEmpty">' +
          '<h4 id="pmEmptyT">' + esc(t('emptyT')) + '</h4>' +
          '<p id="pmEmptyP">' + esc(t('emptyP')) + '</p>' +
          '<button class="pm-ebtn pri" data-pm="cam">' + ico('cam') + esc(t('cam')) + '</button>' +
          '<button class="pm-ebtn" data-pm="lib">' + ico('img') + esc(t('lib')) + '</button>' +
          '<button class="pm-ebtn col" data-pm="sample">' + ico('stage') + esc(t('sample')) + '<small>' + esc(t('sampleNote')) + '</small></button>' +
        '</div>' +
        '<button class="pm-cardbtn on" id="pmCardBtn" data-pm="card">' + esc(t('cardOn')) + '</button>' +
        '<div class="pm-hud" id="pmHud">' +
          '<div class="box"><div class="big" id="pmHudV">0.00 m</div><div class="s" id="pmHudS"></div></div>' +
          '<div class="row2"><button data-pm="arstop">' + esc(t('arStop')) + '</button></div>' +
        '</div>' +
      '</div>' +
      '<div class="pm-panel" id="pmPanel">' +
        '<div class="pm-bar"><span class="g" id="pmBar">—</span><button class="pm-mini" data-pm="base">' + esc(t('base')) + '</button></div>' +
        '<div class="pm-row" id="pmChips"></div>' +
        '<div class="pm-row" id="pmTools"></div>' +
        '<div class="pm-act">' +
          '<button class="pri" data-pm="fill" id="pmFillBtn">' + esc(t('fillBtn')) + '</button>' +
          '<button data-pm="png">' + esc(t('png')) + '</button>' +
          '<button data-pm="copy">' + esc(t('copy')) + '</button>' +
        '</div>' +
        '<p class="pm-tip" id="pmTip">' + esc(t('tip')) + '</p>' +
      '</div>' +
      '<input type="file" accept="image/*" capture="environment" id="pmCamIn" hidden />' +
      '<input type="file" accept="image/*" id="pmLibIn" hidden />' +
      '<div class="pm-toast" id="pmToast"></div>';
    document.body.appendChild(root);
    els = {
      stage: root.querySelector('#pmStage'),
      empty: root.querySelector('#pmEmpty'),
      cardBtn: root.querySelector('#pmCardBtn'),
      bar: root.querySelector('#pmBar'),
      chips: root.querySelector('#pmChips'),
      tools: root.querySelector('#pmTools'),
      tip: root.querySelector('#pmTip'),
      sub: root.querySelector('#pmSub'),
      toasts: root.querySelector('#pmToast'),
      camIn: root.querySelector('#pmCamIn'),
      libIn: root.querySelector('#pmLibIn'),
      hud: root.querySelector('#pmHud'),
      hudV: root.querySelector('#pmHudV'),
      hudS: root.querySelector('#pmHudS')
    };
    cv = root.querySelector('#pmCanvas'); ctx = cv.getContext('2d');
    loupCv = root.querySelector('#pmLoupe'); loupCtx = loupCv.getContext('2d');
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);
    cv.addEventListener('pointerleave', onUp);
    els.camIn.addEventListener('change', function () { if (this.files && this.files[0]) loadFile(this.files[0]); this.value = ''; });
    els.libIn.addEventListener('change', function () { if (this.files && this.files[0]) loadFile(this.files[0]); this.value = ''; });
    window.addEventListener('resize', function () { if (S.open) { layout(); draw(); } });
    document.addEventListener('keydown', function (e) {
      if (!S.open) return;
      if (e.key === 'Escape') { if (root.querySelector('.pm-sheetwrap')) closeSheet(); else close(); }
    });
  }

  function langCode() {
    return LANG === 'en' ? 'ENG' : LANG === 'ja' ? '日本語' : LANG === 'zh' ? '中文' : 'KOR';
  }

  /* 단색 라인 SVG 아이콘 */
  function ico(k) {
    var p = 'stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"';
    var m = {
      cam: '<path d="M3 8.5a2 2 0 0 1 2-2h1.6l1-1.6h4.8l1 1.6H17a2 2 0 0 1 2 2V16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><circle cx="11" cy="12.2" r="3.1"/>',
      img: '<rect x="3" y="4.5" width="16" height="13" rx="2.2"/><path d="M3.6 14.4 8 10.4l3.4 3.2L14.2 11l4.2 4"/><circle cx="8.2" cy="8.4" r="1.2"/>',
      stage: '<path d="M3 18.5V8.2L11 5l8 3.2v10.3"/><path d="M3 18.5h16"/><path d="M8.4 18.5v-6.2h5.2v6.2"/><path d="M9.8 9.6h2.4"/>',
      ruler: '<path d="M4 14.2 14.2 4l5.8 5.8L9.8 20Z"/><path d="M8.2 10.4l1.8 1.8M11 7.6l1.8 1.8M5.6 13l1.8 1.8"/>',
      ar: '<path d="M4 8V5.6A1.6 1.6 0 0 1 5.6 4H8M16 4h2.4A1.6 1.6 0 0 1 20 5.6V8M20 16v2.4a1.6 1.6 0 0 1-1.6 1.6H16M8 20H5.6A1.6 1.6 0 0 1 4 18.4V16"/><circle cx="12" cy="12" r="2.4"/>'
    };
    return '<svg width="18" height="18" viewBox="0 0 22 22" aria-hidden="true" ' + p + '>' + (m[k] || '') + '</svg>';
  }

  /* ── 렌더 ─────────────────────────────────────────────── */
  function layout() {
    var box = els.stage.getBoundingClientRect();
    var w = Math.max(120, Math.round(box.width)), h = Math.max(120, Math.round(box.height));
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var img = S.photo;
    var iw = img ? (img.naturalWidth || img.width) : 1, ih = img ? (img.naturalHeight || img.height) : 1;
    var s = Math.min(w / iw, h / ih);
    /* 사진은 화면 안에 꽉 차게 — 여백은 같은 비율로 나눠 가운데 */
    S.view = { s: s, ox: (w - iw * s) / 2, oy: (h - ih * s) / 2, w: w, h: h, k: 1, dpr: dpr, iw: iw, ih: ih };
  }
  function toCv(p, v) { v = v || S.view; return [v.ox + p[0] * v.s, v.oy + p[1] * v.s]; }
  function toImg(px, py, v) { v = v || S.view; return [(px - v.ox) / v.s, (py - v.oy) / v.s]; }

  function draw() {
    if (!ctx) return;
    var v = S.view, dpr = v.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, v.w, v.h);
    ctx.fillStyle = '#04070F'; ctx.fillRect(0, 0, v.w, v.h);
    if (S.photo) {
      /* 화면을 채우는 흐린 배경 — 세로 화면에서 생기는 검은 여백을 없앤다 */
      try {
        var cov = Math.max(v.w / v.iw, v.h / v.ih);
        var bw = v.iw * cov, bh = v.ih * cov;
        ctx.save();
        ctx.globalAlpha = 0.42;
        if ('filter' in ctx) ctx.filter = 'blur(16px)';
        ctx.drawImage(S.photo, (v.w - bw) / 2, (v.h - bh) / 2, bw, bh);
        ctx.restore();
        ctx.fillStyle = 'rgba(4,7,15,.34)'; ctx.fillRect(0, 0, v.w, v.h);
      } catch (e) {}
    }
    if (S.photo) ctx.drawImage(S.photo, v.ox, v.oy, v.iw * v.s, v.ih * v.s);
    S.badges = [];
    curItemId = null;
    var kk = clamp(v.s / 0.95, 0.76, 1);
    renderScene(ctx, { s: v.s, ox: v.ox, oy: v.oy, k: kk, w: v.w, h: v.h });
  }

  function renderScene(c, v) {
    var k = v.k || 1;
    /* 기준선 / 기준 사각형 */
    if (S.showBase && (S.tool === 'base' || S.tool === 'quad' || S.pending.length)) drawSetup(c, v);
    /* 측정 항목 */
    S.items.forEach(function (it) { if (it.a && it.b) drawItem(c, v, it, S.sel === it.id); });
    /* 찍는 중인 점 */
    S.pending.forEach(function (p, i) {
      var q = toCv(p, v);
      c.beginPath(); c.arc(q[0], q[1], 5.5 * k, 0, 7);
      c.fillStyle = 'rgba(19,198,214,.95)'; c.fill();
      c.lineWidth = 2 * k; c.strokeStyle = '#fff'; c.stroke();
      c.font = '900 ' + (10 * k) + 'px -apple-system,system-ui,sans-serif'; c.fillStyle = '#fff';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(i + 1), q[0], q[1] - 13 * k);
    });
    /* 공연장 카드 */
    if (S.cardOn && S.photo) drawVenueCard(c, v);
  }

  function drawSetup(c, v) {
    var k = v.k || 1;
    if (S.mode === 'persp') {
      var pts = (S.quad && S.quad.pts) ? S.quad.pts.slice(0, 4) : [];
      if (pts.length > 1) {
        c.save();
        c.setLineDash([6 * k, 5 * k]);
        c.beginPath();
        pts.forEach(function (p, i) { var q = toCv(p, v); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); });
        if (pts.length === 4) c.closePath();
        c.strokeStyle = 'rgba(241,184,70,.9)'; c.lineWidth = 1.8 * k; c.stroke();
        c.restore();
      }
      pts.forEach(function (p, i) {
        var q = toCv(p, v);
        c.beginPath(); c.arc(q[0], q[1], 6 * k, 0, 7);
        c.fillStyle = 'rgba(241,184,70,.95)'; c.fill(); c.lineWidth = 2 * k; c.strokeStyle = '#fff'; c.stroke();
        c.font = '900 ' + (10 * k) + 'px -apple-system,system-ui,sans-serif'; c.fillStyle = '#fff';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(String(i + 1), q[0], q[1] - 14 * k);
      });
    } else if (S.base) {
      var a = toCv(S.base.a, v), b = toCv(S.base.b, v);
      c.save(); c.setLineDash([6 * k, 5 * k]);
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]);
      c.strokeStyle = 'rgba(241,184,70,.9)'; c.lineWidth = 1.8 * k; c.stroke(); c.restore();
      [[a, '1'], [b, '2']].forEach(function (q) {
        c.beginPath(); c.arc(q[0][0], q[0][1], 6 * k, 0, 7);
        c.fillStyle = 'rgba(241,184,70,.95)'; c.fill(); c.lineWidth = 2 * k; c.strokeStyle = '#fff'; c.stroke();
      });
    }
  }

  function itemColor(it) {
    if (it.manM != null) return '#F1B846';
    if (it.src === 'ar') return '#8FA6FF';
    if (it.a && it.b && distM(it.a, it.b) != null) return '#13C6D6';
    return '#93A4C4';
  }

  function drawItem(c, v, it, sel) {
    var k = v.k || 1;
    curItemId = it.id;
    var A = toCv(it.a, v), B = toCv(it.b, v);
    var col = itemColor(it);
    var dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy);
    if (len < 0.5) return;
    var ux = dx / len, uy = dy / len;
    /* 치수선 */
    c.save();
    c.strokeStyle = col; c.fillStyle = col;
    c.lineWidth = (sel ? 2.6 : 1.8) * k;
    c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke();
    /* 양끝 화살표 */
    [[A, 1], [B, -1]].forEach(function (q) {
      var p = q[0], sg = q[1];
      c.beginPath();
      c.moveTo(p[0] + ux * 9 * k * sg, p[1] + uy * 9 * k * sg);
      c.lineTo(p[0] - uy * 4.2 * k, p[1] + ux * 4.2 * k);
      c.lineTo(p[0] + uy * 4.2 * k, p[1] - ux * 4.2 * k);
      c.closePath(); c.fill();
    });
    c.restore();
    /* 값 배지 */
    var val = valueOf(it);
    var main = labelOf(it) + '  ' + (val == null ? '—' : toFixed2(val) + ' m');
    var sub = '';
    if (it.dbM > 0 && val != null && Math.abs(it.dbM - val) >= 0.02) sub = t('dbRefV', { v: fnum(it.dbM) + ' m' });
    else if (it.dbM > 0 && val == null) sub = t('dbRefV', { v: fnum(it.dbM) + ' m' });
    if (it.manM != null) sub = t('confirmed') + (sub ? ' · ' + sub : '');
    else if (it.src === 'ar') sub = t('arBadge');
    drawBadge(c, v, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, -dy / len, dx / len, main, sub, col, sel, it.a && it.b ? [A, B] : null);
    /* 끝점 손잡이 */
    [[A], [B]].forEach(function (p) {
      c.beginPath(); c.arc(p[0][0], p[0][1], (sel ? 6.2 : 5) * k, 0, 7);
      c.fillStyle = 'rgba(255,255,255,.96)'; c.fill();
      c.lineWidth = 2 * k; c.strokeStyle = col; c.stroke();
    });
  }

  function drawBadge(c, v, mx, my, nx, ny, main, sub, col, sel, ends) {
    var k = v.k || 1;
    var fs1 = 12.5 * k, fs2 = 9.5 * k;
    c.font = '900 ' + fs1 + 'px -apple-system,system-ui,"Malgun Gothic",sans-serif';
    var w1 = c.measureText(main).width;
    var w2 = 0;
    if (sub) { c.font = '700 ' + fs2 + 'px -apple-system,system-ui,"Malgun Gothic",sans-serif'; w2 = c.measureText(sub).width; }
    var padX = 9 * k, padY = 6 * k;
    var bw = Math.max(w1, w2) + padX * 2 + 7 * k;
    var bh = fs1 + (sub ? fs2 + 3 * k : 0) + padY * 2 - 2 * k;
    /* 선 옆으로 밀어 배지가 치수선을 가리지 않게 — 가로선은 위/아래, 세로선은 좌/우 */
    var off = Math.abs(nx) > 0.72 ? (bw / 2 + 12 * k) : Math.abs(ny) > 0.72 ? (bh / 2 + 12 * k) : (Math.max(bw, bh) / 2 + 12 * k);
    var bx = mx + nx * off, by = my + ny * off;
    /* 화면 밖으로 나가지 않게 */
    bx = clamp(bx, bw / 2 + 4 * k, v.w - bw / 2 - 4 * k);
    by = clamp(by, bh / 2 + 4 * k, v.h - bh / 2 - 4 * k);
    var x = bx - bw / 2, y = by - bh / 2;
    /* 연결선 */
    c.save();
    c.strokeStyle = col + '99'; c.lineWidth = 1 * k;
    c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + nx * off * 0.55, my + ny * off * 0.55); c.stroke();
    c.restore();
    /* 배지 */
    rr(c, x, y, bw, bh, 7 * k);
    c.fillStyle = 'rgba(5,11,26,.9)'; c.fill();
    c.lineWidth = (sel ? 1.8 : 1.2) * k; c.strokeStyle = col; c.stroke();
    /* 상태 점 */
    c.beginPath(); c.arc(x + 7 * k, y + bh / 2 - (sub ? fs2 / 2 : 0), 2.4 * k, 0, 7);
    c.fillStyle = col; c.fill();
    c.textAlign = 'left'; c.textBaseline = 'middle';
    c.font = '900 ' + fs1 + 'px -apple-system,system-ui,"Malgun Gothic",sans-serif';
    c.fillStyle = '#FFFFFF';
    c.fillText(main, x + 12 * k, y + (sub ? padY + fs1 / 2 - 1 * k : bh / 2));
    if (sub) {
      c.font = '700 ' + fs2 + 'px -apple-system,system-ui,"Malgun Gothic",sans-serif';
      c.fillStyle = 'rgba(200,214,236,.82)';
      c.fillText(sub, x + 12 * k, y + padY + fs1 + 2 * k + fs2 / 2 - 1 * k);
    }
    S.badges.push({ x: x, y: y, w: bw, h: bh, id: curItemId });
  }
  var curItemId = null;

  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }

  function cardLines() {
    var d = S.db || specDB();
    var g = function (f) { var v = confirmedValue(f); return v != null ? v : n(d[f]); };
    var l1 = '', l2 = '';
    if (g('pw') || g('ph')) l1 = t('front') + ' ' + (g('pw') ? fnum1(g('pw')) : '—') + ' × ' + (g('ph') ? fnum1(g('ph')) : '—') + 'm';
    if (g('doorW') || g('doorH')) l2 = t('doorShort') + ' ' + (g('doorW') ? fnum1(g('doorW')) : '—') + ' × ' + (g('doorH') ? fnum1(g('doorH')) : '—') + 'm';
    return { name: (S.isSample ? t('sampleName') : (d.name || t('cardEmpty'))), l1: l1, l2: l2 };
  }
  function confirmedValue(f) {
    for (var i = 0; i < S.items.length; i++) {
      var it = S.items[i];
      if (it.field === f) { var v = valueOf(it); if (v != null) return v; }
    }
    return null;
  }

  function drawVenueCard(c, v) {
    var k = v.k || 1;
    var cl = cardLines();
    var fs1 = 11.5 * k, fs2 = 9.5 * k;
    c.font = '900 ' + fs1 + 'px -apple-system,system-ui,"Malgun Gothic",sans-serif';
    var wName = c.measureText(cl.name).width;
    c.font = '700 ' + fs2 + 'px -apple-system,system-ui,"Malgun Gothic",sans-serif';
    var w1 = cl.l1 ? c.measureText(cl.l1).width : 0, w2 = cl.l2 ? c.measureText(cl.l2).width : 0;
    var bw = Math.max(wName, w1, w2) + 20 * k, bh = fs1 + 6 * k + (cl.l1 ? fs2 + 3 * k : 0) + (cl.l2 ? fs2 + 2 * k : 0) + 8 * k;
    var x = 9 * k, y = 9 * k;
    rr(c, x, y, bw, bh, 8 * k);
    c.fillStyle = 'rgba(4,10,26,.82)'; c.fill();
    c.lineWidth = 1 * k; c.strokeStyle = 'rgba(241,184,70,.55)'; c.stroke();
    /* W 마크 */
    c.fillStyle = '#F1B846'; c.fillRect(x + 3 * k, y + 6 * k, 2.6 * k, bh - 12 * k);
    c.textAlign = 'left'; c.textBaseline = 'top';
    c.font = '900 ' + fs1 + 'px -apple-system,system-ui,"Malgun Gothic",sans-serif';
    c.fillStyle = '#FFFFFF';
    c.fillText(cl.name, x + 11 * k, y + 5 * k);
    c.font = '700 ' + fs2 + 'px -apple-system,system-ui,"Malgun Gothic",sans-serif';
    c.fillStyle = 'rgba(206,220,240,.88)';
    var yy = y + 5 * k + fs1 + 3 * k;
    if (cl.l1) { c.fillText(cl.l1, x + 11 * k, yy); yy += fs2 + 3 * k; }
    if (cl.l2) { c.fillText(cl.l2, x + 11 * k, yy); }
  }

  /* ── 패널(문구) 갱신 ─────────────────────────────────── */
  function paintPanel() {
    if (!els.bar) return;
    els.sub.textContent = S.photo ? (S.isSample ? t('sampleName') : (S.photoName || '')) : t('sub');
    var bar = '';
    if (S.mode === 'persp' && S.quad && S.quad.H) bar = t('perspSummary', { w: fnum(S.quad.w), h: fnum(S.quad.h) });
    else if (S.base && S.base.pxPerM) bar = t('baseSummary', { v: toFixed2(S.base.m) + ' m', n: S.base.label || t('base') });
    else bar = S.photo ? t('noBase') : '—';
    els.bar.innerHTML = '<b>' + esc(bar) + '</b>';
    els.tip.textContent = (S.isSample && !(S.quad && S.quad.H)) ? t('sampleTip') : (S.mode === 'persp' ? t('tipPersp') : t('tip'));
    /* 칩 */
    var chips = FIELDS.map(function (f) {
      var dv = n((S.db || {})[f]);
      var on = S.tool === 'stamp' && S.stampField === f;
      return '<button class="pm-chip' + (on ? ' on' : '') + '" data-pm="stamp" data-f="' + f + '">' + esc(fieldLabel(f)) +
        (dv > 0 ? '<span class="u">' + fnum(dv) + '</span>' : '') + '</button>';
    }).join('');
    els.chips.innerHTML = chips + '<button class="pm-chip' + (S.tool === 'stamp' && !S.stampField ? ' on' : '') + '" data-pm="stamp" data-f="">' + esc(t('direct')) + '</button>';
    /* 도구 */
    var tools = [
      ['photo', ico('img') + esc(t('photo'))],
      ['base', ico('ruler') + esc(t('base'))],
      ['measure', ico('ruler') + esc(t('measure'))],
      ['ar', ico('ar') + esc(t('ar'))],
      ['undo', esc(t('undo'))],
      ['list', esc(t('list')) + (S.items.length ? ' ' + S.items.length : '')]
    ];
    els.tools.innerHTML = tools.map(function (x) {
      var on = (x[0] === 'measure' && S.tool === 'measure') || (x[0] === 'base' && (S.tool === 'base' || S.tool === 'quad'));
      return '<button class="pm-chip' + (on ? ' act' : '') + '" data-pm="' + x[0] + '">' + x[1] + '</button>';
    }).join('');
    root.querySelector('#pmFillBtn').disabled = !S.items.length;
    els.cardBtn.textContent = S.cardOn ? t('cardOn') : t('cardOff');
    els.cardBtn.classList.toggle('on', !!S.cardOn);
    els.empty.classList.toggle('hide', !!S.photo);
    els.cardBtn.style.display = S.photo ? '' : 'none';
  }

  /* ── 사진 입력 ───────────────────────────────────────── */
  function loadFile(f) {
    if (!/^image\//.test(f.type || '') && !/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name || '')) { appToast(t('photoFail')); return; }
    var fr = new FileReader();
    fr.onload = function () { loadSrc(String(fr.result), f.name || '', false); };
    fr.onerror = function () { appToast(t('photoFail')); };
    fr.readAsDataURL(f);
  }
  function loadSrc(src, name, isSample) {
    var img = new Image();
    img.onload = function () {
      S.photo = img; S.photoName = name; S.isSample = !!isSample;
      if (isSample) {
        S.db = { name: t('sampleName'), pw: 14, ph: 8.5, stageW: 22, stageD: 15, doorW: 3.2, doorH: 4.0, src: 'sample' };
      } else {
        S.db = specDB();
      }
      S.pending = []; S.sel = null; S.tool = 'idle';
      layout(); paintPanel(); draw(); persist();
    };
    img.onerror = function () { appToast(t('photoFail')); };
    img.src = src;
  }
  function loadSample() { loadSrc(urlOf('sample-stage.jpg?v=2'), t('sampleName'), true); }
  function urlOf(f) { try { return new URL(f, location.href).href; } catch (e) { return f; } }

  /* ── 저장(기기) ──────────────────────────────────────── */
  function storeKey() { var p = appP(); return LS_STATE + ':' + ((p && p.id) || 'none'); }
  function persist() {
    try {
      var data = {
        mode: S.mode,
        base: S.base ? { a: S.base.a, b: S.base.b, m: S.base.m, label: S.base.label, pxPerM: S.base.pxPerM } : null,
        quad: S.quad ? { pts: S.quad.pts, w: S.quad.w, h: S.quad.h, H: S.quad.H } : null,
        items: S.items.map(function (it) { return { id: it.id, field: it.field, label: it.label, a: it.a, b: it.b, manM: it.manM, arM: it.arM, dbM: it.dbM, src: it.src }; }),
        cardOn: S.cardOn, db: S.db, photoName: S.photoName, isSample: S.isSample,
        thumb: (S.photo && !S.isSample) ? thumbOf() : ''
      };
      localStorage.setItem(storeKey(), JSON.stringify(data));
    } catch (e) {}
  }
  var thumbCache = '';
  function thumbOf() {
    if (thumbCache) return thumbCache;
    try {
      var iw = S.photo.naturalWidth, ih = S.photo.naturalHeight;
      var mx = 1000, sc = Math.min(1, mx / Math.max(iw, ih));
      var c = document.createElement('canvas'); c.width = Math.round(iw * sc); c.height = Math.round(ih * sc);
      c.getContext('2d').drawImage(S.photo, 0, 0, c.width, c.height);
      thumbCache = c.toDataURL('image/jpeg', 0.66);
    } catch (e) { thumbCache = ''; }
    return thumbCache;
  }
  function restore() {
    var raw;
    try { raw = localStorage.getItem(storeKey()); } catch (e) { return; }
    if (!raw) return;
    var d;
    try { d = JSON.parse(raw); } catch (e) { return; }
    if (!d) return;
    S.mode = d.mode === 'persp' ? 'persp' : 'front';
    S.base = d.base || null;
    S.quad = d.quad || null;
    S.items = Array.isArray(d.items) ? d.items : [];
    S.cardOn = d.cardOn !== false;
    S.db = d.db || null;
    if (d.isSample) { loadSample(); return; }
    if (d.thumb) {
      var img = new Image();
      img.onload = function () { S.photo = img; S.photoName = d.photoName || ''; layout(); paintPanel(); draw(); };
      img.src = d.thumb;
    } else { layout(); paintPanel(); }
  }

  /* ── 측정 항목 조작 ──────────────────────────────────── */
  function pushUndo() {
    try {
      S.undo.push(JSON.stringify({ base: S.base, quad: S.quad, items: S.items, mode: S.mode }));
      if (S.undo.length > 30) S.undo.shift();
    } catch (e) {}
  }
  function doUndo() {
    if (!S.undo.length) { pmToast(t('undo') + ' —'); return; }
    try {
      var d = JSON.parse(S.undo.pop());
      S.base = d.base; S.quad = d.quad; S.items = d.items; S.mode = d.mode;
      S.tool = 'idle'; S.pending = []; S.sel = null;
      paintPanel(); draw(); persist();
    } catch (e) {}
  }
  function addItem(it) {
    pushUndo();
    S.items.push(it); S.sel = it.id; persist(); paintPanel(); draw();
  }
  function defaultFieldLabel(f) { return f ? fieldLabel(f) : ''; }

  function startStamp(f) {
    if (!S.photo) { pmToast(t('needPhoto')); return; }
    S.tool = 'stamp'; S.stampField = f || ''; S.pending = [];
    pmToast(f ? t('tapStamp', { n: fieldLabel(f) }) : t('tapTwo'));
    paintPanel();
  }
  function startMeasure() {
    if (!S.photo) { pmToast(t('needPhoto')); return; }
    S.tool = 'measure'; S.pending = [];
    if (!S.base && !(S.quad && S.quad.H)) pmToast(t('noScale'));
    else pmToast(t('tapTwo'));
    paintPanel();
  }

  /* ── 포인터 ──────────────────────────────────────────── */
  function evPt(ev) {
    var r = cv.getBoundingClientRect();
    var px = ev.clientX - r.left, py = ev.clientY - r.top;
    return { cv: [px, py], img: toImg(px, py) };
  }
  function hitTest(cvPt) {
    var v = S.view, best = null, bestD = 1e9;
    (S.badges || []).forEach(function (b) {
      if (cvPt[0] >= b.x && cvPt[0] <= b.x + b.w && cvPt[1] >= b.y && cvPt[1] <= b.y + b.h) {
        var it = findItem(b.id);
        if (it) { best = { kind: 'line', it: it }; bestD = 0.5; }
      }
    });
    if (best) return best;
    S.items.forEach(function (it) {
      if (!it.a || !it.b) return;
      var A = toCv(it.a), B = toCv(it.b);
      var dA = Math.hypot(cvPt[0] - A[0], cvPt[1] - A[1]);
      var dB = Math.hypot(cvPt[0] - B[0], cvPt[1] - B[1]);
      if (dA < 20 && dA < bestD) { best = { kind: 'A', it: it }; bestD = dA; }
      if (dB < 20 && dB < bestD) { best = { kind: 'B', it: it }; bestD = dB; }
      var dL = distToSeg(cvPt, A, B);
      if (dL < 14 && dL < bestD) { if (!best || best.kind === 'line') { best = { kind: 'line', it: it }; bestD = dL; } else if (dL < bestD - 8) { best = { kind: 'line', it: it }; bestD = dL; } }
    });
    return best;
  }
  function distToSeg(p, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1];
    var L2 = dx * dx + dy * dy;
    if (!L2) return Math.hypot(p[0] - a[0], p[1] - a[1]);
    var t2 = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2, 0, 1);
    return Math.hypot(p[0] - (a[0] + t2 * dx), p[1] - (a[1] + t2 * dy));
  }

  function onDown(ev) {
    if (!S.photo) return;
    ev.preventDefault();
    cv.setPointerCapture && cv.setPointerCapture(ev.pointerId);
    var p = evPt(ev);
    S.pointerDown = true;
    S.downAt = p.cv;
    S.moved = false;
    var hit = S.tool === 'idle' ? hitTest(p.cv) : null;
    if (hit) {
      S.sel = hit.it.id;
      S.drag = { kind: hit.kind, it: hit.it, start: p.img, a0: hit.it.a && hit.it.a.slice(), b0: hit.it.b && hit.it.b.slice() };
      showLoupe(p, true);
      paintPanel(); draw();
      return;
    }
    showLoupe(p, true);
  }
  function onMove(ev) {
    if (!S.pointerDown) return;
    var p = evPt(ev);
    if (!S.moved && (Math.abs(p.cv[0] - S.downAt[0]) > 6 || Math.abs(p.cv[1] - S.downAt[1]) > 6)) S.moved = true;
    showLoupe(p, true);
    if (S.drag && S.moved) {
      var dx = p.img[0] - S.drag.start[0], dy = p.img[1] - S.drag.start[1];
      var it = S.drag.it;
      if (S.drag.kind === 'A') it.a = [S.drag.a0[0] + dx, S.drag.a0[1] + dy];
      else if (S.drag.kind === 'B') it.b = [S.drag.b0[0] + dx, S.drag.b0[1] + dy];
      else {
        if (S.drag.a0) it.a = [S.drag.a0[0] + dx, S.drag.a0[1] + dy];
        if (S.drag.b0) it.b = [S.drag.b0[0] + dx, S.drag.b0[1] + dy];
      }
      draw();
      return;
    }
    if (!S.drag) draw();
  }
  function onUp(ev) {
    if (!S.pointerDown) return;
    S.pointerDown = false;
    hideLoupe();
    var p = evPt(ev);
    if (S.drag) {
      var it = S.drag.it;
      if (!S.moved) {
        /* 톡 누름 — 값 수정 */
        S.drag = null; draw();
        openValueSheet(it);
        return;
      }
      /* 값을 다시 계산하고 확정값은 유지 */
      S.drag = null; persist(); paintPanel(); draw();
      return;
    }
    if (S.moved) { draw(); return; }
    onTap(p.img);
  }
  function onTap(imgPt) {
    if (S.tool === 'base' || S.tool === 'quad') {
      S.pending.push(imgPt);
      haptic(8);
      var need = S.tool === 'base' ? 2 : 4;
      if (S.pending.length >= need) {
        var pts = S.pending.slice(); S.pending = [];
        if (S.tool === 'base') { S.baseDraft = pts; baseDialog(pts); }
        else { S.quadDraft = pts; quadDialog(pts); }
      }
      draw(); return;
    }
    if (S.tool === 'measure' || S.tool === 'stamp') {
      S.pending.push(imgPt); haptic(8);
      if (S.pending.length >= 2) {
        var a = S.pending[0], b = S.pending[1];
        S.pending = [];
        var f = S.tool === 'stamp' ? S.stampField : '';
        var item = {
          id: uid('m'), field: f || '', label: f ? '' : t('measureN', { n: countFree() + 1 }),
          a: a, b: b, manM: null, arM: null, dbM: f ? n((S.db || {})[f]) : 0, src: 'photo'
        };
        addItem(item);
        haptic(14);
        var val = valueOf(item);
        S.tool = 'idle'; S.stampField = '';
        paintPanel(); draw();
        if (val == null) pmToast(t('noScale'));
        else pmToast(labelOf(item) + ' ' + toFixed2(val) + ' m');
        return;
      }
      draw(); return;
    }
    /* idle — 빈 곳 누르면 선택 해제 */
    if (S.sel) { S.sel = null; draw(); }
  }
  function countFree() { return S.items.filter(function (i) { return !i.field && i.src !== 'ar'; }).length; }

  /* ── 돋보기 ──────────────────────────────────────────── */
  function showLoupe(p, on) {
    if (!on) { hideLoupe(); return; }
    var v = S.view, cw = 128, zoom = 2.5;
    if (window.innerWidth >= 768) cw = 150;
    var srcW = cw / zoom;
    loupCv.style.display = 'block';
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    loupCv.width = Math.round(cw * dpr); loupCv.height = Math.round(cw * dpr);
    var lc = loupCtx;
    lc.setTransform(dpr, 0, 0, dpr, 0, 0);
    lc.clearRect(0, 0, cw, cw);
    lc.save();
    lc.beginPath(); lc.arc(cw / 2, cw / 2, cw / 2, 0, 7); lc.clip();
    lc.fillStyle = '#000'; lc.fillRect(0, 0, cw, cw);
    if (S.photo) {
      var ix = p.img[0] - srcW / 2, iy = p.img[1] - srcW / 2;
      var sx = v.ox + ix * v.s, sy = v.oy + iy * v.s, sw = srcW * v.s;
      lc.drawImage(cv, sx * v.dpr, sy * v.dpr, sw * v.dpr, sw * v.dpr, 0, 0, cw, cw);
    }
    lc.restore();
    /* 십자선 */
    lc.strokeStyle = 'rgba(19,198,214,.95)'; lc.lineWidth = 1;
    lc.beginPath(); lc.moveTo(cw / 2, 8); lc.lineTo(cw / 2, cw - 8); lc.stroke();
    lc.beginPath(); lc.moveTo(8, cw / 2); lc.lineTo(cw - 8, cw / 2); lc.stroke();
    lc.beginPath(); lc.arc(cw / 2, cw / 2, 3, 0, 7); lc.strokeStyle = '#fff'; lc.stroke();
    lc.strokeStyle = 'rgba(255,255,255,.28)';
    lc.beginPath(); lc.arc(cw / 2, cw / 2, cw / 2 - 1, 0, 7); lc.stroke();
  }
  function hideLoupe() { loupCv.style.display = 'none'; }

  /* ── 시트(모달) ──────────────────────────────────────── */
  function openSheet(html) {
    var old = root.querySelector('.pm-sheetwrap'); if (old) old.remove();
    var wrap = document.createElement('div');
    wrap.className = 'pm-sheetwrap';
    wrap.innerHTML = '<div class="pm-sheet"><div class="pm-grip"></div>' + html + '</div>';
    wrap.addEventListener('click', function (e) { if (e.target === wrap) closeSheet(); });
    root.appendChild(wrap);
    return wrap;
  }
  function closeSheet() { var s = root.querySelector('.pm-sheetwrap'); if (s) s.remove(); }

  function baseDialog(pts) {
    S.tool = 'idle'; S.showBase = true;
    var presets = [['door', t('presetDoorH'), '2.10'], ['a4', t('presetA4'), '0.297'], ['batten', t('presetBatten'), '12.00'], ['brick', t('presetBrick'), '0.19']];
    openSheet(
      '<h3>' + esc(t('baseLen')) + '</h3>' +
      '<p class="sub">' + esc(t('baseLenP')) + '</p>' +
      '<div class="pm-row">' + presets.map(function (p) {
        return '<button class="pm-chip" data-pm="preset" data-v="' + p[2] + '" data-n="' + esc(p[1]) + '">' + esc(p[1]) + ' <span class="u">' + p[2] + 'm</span></button>';
      }).join('') + '</div>' +
      '<label class="lbl">' + esc(t('realLen')) + '</label>' +
      '<div class="pm-row">' +
        '<button data-pm="unit" data-v="m" class="pm-chip on">m</button>' +
        '<button data-pm="unit" data-v="cm" class="pm-chip">cm</button>' +
      '</div>' +
      '<input class="pm-in" id="pmBaseIn" type="number" inputmode="decimal" step="0.01" value="2.10" />' +
      '<div class="pm-btns"><button data-pm="close-sheet">' + esc(t('cancel')) + '</button><button class="pri" data-pm="base-apply">' + esc(t('apply')) + '</button></div>'
    );
    els.baseInput = root.querySelector('#pmBaseIn');
    S.baseUnit = 'm';
  }
  function applyBase() {
    var val = n(els.baseInput && els.baseInput.value);
    var m = S.baseUnit === 'cm' ? val / 100 : val;
    if (!(m > 0)) { pmToast(t('realLen')); return; }
    var pts = S.baseDraft;
    pushUndo();
    S.base = { a: pts[0], b: pts[1], m: m, label: S.baseLabel || '', pxPerM: Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) / m };
    S.mode = 'front'; S.quad = null;
    closeSheet(); persist(); paintPanel(); draw();
    pmToast(t('baseSummary', { v: toFixed2(m) + ' m', n: S.base.label || t('base') }));
  }
  function quadDialog(pts) {
    S.tool = 'idle';
    openSheet(
      '<h3>' + esc(t('modePersp')) + '</h3>' +
      '<p class="sub">' + esc(t('rectP')) + '</p>' +
      '<div class="pm-grid">' +
        '<div><label class="lbl">' + esc(t('rectW')) + ' (m)</label><input class="pm-in" id="pmQW" type="number" inputmode="decimal" step="0.01" value="14" /></div>' +
        '<div><label class="lbl">' + esc(t('rectH')) + ' (m)</label><input class="pm-in" id="pmQH" type="number" inputmode="decimal" step="0.01" value="8.5" /></div>' +
      '</div>' +
      '<div class="pm-btns"><button data-pm="close-sheet">' + esc(t('cancel')) + '</button><button class="pri" data-pm="quad-apply">' + esc(t('apply')) + '</button></div>'
    );
  }
  function applyQuad() {
    var w = n(root.querySelector('#pmQW').value), h = n(root.querySelector('#pmQH').value);
    if (!(w > 0 && h > 0)) { pmToast(t('rectW') + ' / ' + t('rectH')); return; }
    var pts = S.quadDraft;
    var H = homography(pts, [[0, 0], [w, 0], [w, h], [0, h]]);
    if (!H) { pmToast(t('arFail')); return; }
    pushUndo();
    S.quad = { pts: pts, w: w, h: h, H: H };
    S.mode = 'persp'; S.base = null;
    closeSheet(); persist(); paintPanel(); draw();
    pmToast(t('perspSummary', { w: fnum(w), h: fnum(h) }));
  }

  /* ── 값 수정 시트 ─────────────────────────────────────── */
  function openValueSheet(it) {
    var val = valueOf(it);
    var auto = (it.a && it.b) ? distM(it.a, it.b) : null;
    var db = n(it.dbM);
    openSheet(
      '<h3>' + esc(labelOf(it)) + '</h3>' +
      '<p class="sub">' + esc(t('editP')) + '</p>' +
      '<div class="pm-row" style="margin-bottom:8px">' +
        (auto != null ? '<span class="pm-badge a">' + esc(t('auto')) + ' ' + toFixed2(auto) + ' m</span>' : '') +
        (db > 0 ? '<span class="pm-badge d">' + esc(t('dbRef')) + ' ' + fnum(db) + ' m</span>' : '') +
        (it.manM != null ? '<span class="pm-badge c">' + esc(t('confirmed')) + '</span>' : '') +
        (it.src === 'ar' ? '<span class="pm-badge r">' + esc(t('arBadge')) + '</span>' : '') +
      '</div>' +
      '<label class="lbl">' + esc(t('laserV')) + ' (m)</label>' +
      '<input class="pm-in" id="pmValIn" type="number" inputmode="decimal" step="0.01" value="' + (it.manM != null ? toFixed2(it.manM) : (val != null ? toFixed2(val) : '')) + '" placeholder="0.00" />' +
      '<label class="lbl">' + esc(t('field')) + '</label>' +
      '<select class="pm-in" id="pmFieldIn"><option value="">' + esc(t('dist')) + '</option>' +
        FIELDS.map(function (f) { return '<option value="' + f + '"' + (it.field === f ? ' selected' : '') + '>' + esc(fieldLabel(f)) + '</option>'; }).join('') +
      '</select>' +
      '<div class="pm-btns">' +
        '<button data-pm="val-del" data-id="' + it.id + '" class="dgr">' + esc(t('del')) + '</button>' +
        '<button data-pm="val-auto" data-id="' + it.id + '">' + esc(t('useAuto')) + '</button>' +
        '<button class="pri" data-pm="val-confirm" data-id="' + it.id + '">' + esc(t('confirm')) + '</button>' +
      '</div>' +
      '<div class="pm-btns"><button data-pm="close-sheet">' + esc(t('close')) + '</button></div>'
    );
  }
  function findItem(id) { for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return S.items[i]; return null; }

  /* ── 목록 시트 ───────────────────────────────────────── */
  function openList() {
    var rows = S.items.length ? S.items.map(function (it) {
      var v = valueOf(it);
      var badge = it.manM != null ? '<span class="pm-badge c">' + esc(t('confirmed')) + '</span>'
        : it.src === 'ar' ? '<span class="pm-badge r">' + esc(t('arBadge')) + '</span>'
          : (v != null ? '<span class="pm-badge a">' + esc(t('auto')) + '</span>' : '<span class="pm-badge d">DB</span>');
      var sub = [];
      if (it.dbM > 0) sub.push(t('dbRefV', { v: fnum(it.dbM) + ' m' }));
      if (it.manM != null && it.a && it.b) { var a2 = distM(it.a, it.b); if (a2 != null) sub.push(t('auto') + ' ' + toFixed2(a2) + ' m'); }
      return '<button class="pm-li" data-pm="val-edit" data-id="' + it.id + '">' +
        '<span class="nm"><b>' + esc(labelOf(it)) + '</b>' + (sub.length ? '<span>' + esc(sub.join(' · ')) + '</span>' : '') + '</span>' +
        badge + '<span class="vv' + (it.manM != null ? ' conf' : (v == null ? ' db' : '')) + '">' + (v == null ? '—' : toFixed2(v)) + ' m</span></button>';
    }).join('') : '<p class="sub">' + esc(t('listEmpty')) + '</p>';
    openSheet('<h3>' + esc(t('listT')) + ' · ' + S.items.length + '</h3>' +
      '<p class="sub">' + esc(t('selHint')) + '</p>' + rows +
      '<div class="pm-btns"><button data-pm="close-sheet">' + esc(t('close')) + '</button></div>');
  }

  /* ── 제원에 넣기 ─────────────────────────────────────── */
  function openFill() {
    if (!S.items.length) { pmToast(t('listEmpty')); return; }
    var cur = specDB();
    var opts = function (f) {
      var sel = '';
      S.items.forEach(function (it) { if (it.field === f) sel = it.id; });
      return '<option value="">' + esc(t('none')) + '</option>' + S.items.map(function (it) {
        var v = valueOf(it);
        return '<option value="' + it.id + '"' + (sel === it.id ? ' selected' : '') + '>' + esc(labelOf(it)) + ' · ' + (v == null ? '—' : toFixed2(v)) + ' m' + (it.manM != null ? ' (' + t('confirmed') + ')' : '') + '</option>';
      }).join('');
    };
    openSheet('<h3>' + esc(t('fillT')) + '</h3><p class="sub">' + esc(t('fillP')) + '</p>' +
      '<div class="pm-grid" style="grid-template-columns:1fr">' +
      FIELDS.map(function (f) {
        return '<div><label class="lbl">' + esc(fieldLabel(f)) +
          (cur[f] > 0 ? ' <span style="color:var(--dim);font-weight:700">· ' + esc(t('current')) + ' ' + fnum(cur[f]) + 'm</span>' : '') + '</label>' +
          '<select class="pm-in" data-fill="' + f + '">' + opts(f) + '</select></div>';
      }).join('') + '</div>' +
      '<div class="pm-btns"><button data-pm="close-sheet">' + esc(t('cancel')) + '</button><button class="pri" data-pm="fill-do">' + esc(t('put')) + '</button></div>');
  }
  function doFill() {
    var map = {};
    root.querySelectorAll('[data-fill]').forEach(function (sel) {
      if (!sel.value) return;
      var it = findItem(sel.value); if (!it) return;
      var v = valueOf(it); if (v == null) return;
      map[sel.dataset.fill] = v;
    });
    if (!Object.keys(map).length) { pmToast(t('none')); return; }
    if (applyToSpec(map)) { closeSheet(); pmToast(t('memoDone')); }
  }

  /* ── 내보내기 ────────────────────────────────────────── */
  function exportPNG() {
    if (!S.photo) { pmToast(t('needPhoto')); return; }
    var iw = S.photo.naturalWidth, ih = S.photo.naturalHeight;
    var v = S.view;
    var k = clamp(iw / v.w, 1, 3);
    var c = document.createElement('canvas');
    c.width = iw; c.height = ih;
    var c2 = c.getContext('2d');
    c2.drawImage(S.photo, 0, 0, iw, ih);
    /* 화면 좌표계 → 사진 좌표계로 다시 그린다 */
    var ev = { s: 1, ox: 0, oy: 0, k: k, w: iw, h: ih };
    renderScenePhotoSpace(c2, ev);
    c.toBlob(function (blob) {
      if (!blob) { pmToast(t('pngDone')); return; }
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'WSP-measure-' + ymd().replace(/-/g, '') + '-' + String(Date.now()).slice(-4) + '.png';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      pmToast(t('pngDone'));
    }, 'image/png');
  }
  /* 사진 원본 좌표계에서 그리기 — view는 사진 픽셀 기준 */
  function renderScenePhotoSpace(c, v) {
    var saved = S.view;
    S.view = { s: 1, ox: 0, oy: 0, k: v.k, w: v.w, h: v.h, dpr: 1, iw: v.w, ih: v.h };
    try { renderScene(c, v); } finally { S.view = saved; }
  }
  function copyText() {
    if (!S.items.length) { pmToast(t('listEmpty')); return; }
    var d = S.db || {};
    var lines = ['W Stage Plot · ' + t('title'), (d.name || '') + ' · ' + ymd()];
    if (S.mode === 'persp' && S.quad) lines.push(t('perspSummary', { w: fnum(S.quad.w), h: fnum(S.quad.h) }));
    else if (S.base) lines.push(t('baseSummary', { v: toFixed2(S.base.m) + ' m', n: S.base.label || t('base') }));
    S.items.forEach(function (it, i) {
      var v = valueOf(it);
      var tail = [];
      if (it.manM != null) tail.push(t('confirmed'));
      if (it.src === 'ar') tail.push(t('arBadge'));
      if (it.dbM > 0) tail.push(t('dbRefV', { v: fnum(it.dbM) + 'm' }));
      lines.push((i + 1) + '. ' + labelOf(it) + ' ' + (v == null ? '—' : toFixed2(v) + ' m') + (tail.length ? '  (' + tail.join(' · ') + ')' : ''));
    });
    var txt = lines.join('\n');
    var done = function () { pmToast(t('copied')); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(done, fallback); }
      else fallback();
    } catch (e) { fallback(); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { pmToast(txt); }
      ta.remove();
    }
  }

  /* ── AR (Android Chrome · WebXR immersive-ar + hit-test) ── */
  var ar = { session: null, gl: null, refSpace: null, viewer: null, hitSource: null, points: [], last: null, ctx: null, raf: 0, supported: null };
  function arCheck() {
    if (!navigator.xr || !navigator.xr.isSessionSupported) return Promise.resolve(false);
    return navigator.xr.isSessionSupported('immersive-ar').then(function (ok) { return !!ok; }, function () { return false; });
  }
  function arOpen() {
    pmToast(t('arStarting'));
    arCheck().then(function (ok) {
      if (!ok) { pmToast(t('arUnsupported')); return; }
      startAR();
    });
  }
  function startAR() {
    var opts = { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay', 'local-floor'] };
    if (els.hud) { opts.domOverlay = { root: root }; opts.optionalFeatures.push('dom-overlay'); }
    navigator.xr.requestSession('immersive-ar', opts).then(function (session) {
      ar.session = session; ar.points = []; ar.last = null;
      root.classList.add('pm-ar');
      els.hud.classList.add('on');
      els.hudV.textContent = '0.00 m';
      els.hudS.textContent = t('arLook');
      var canvas = document.createElement('canvas');
      var gl = canvas.getContext('webgl', { xrCompatible: true, alpha: true });
      ar.gl = gl;
      session.updateRenderState({ baseLayer: new XRWebGLLayer(session, gl) });
      return session.requestReferenceSpace('local').then(function (ref) {
        ar.refSpace = ref;
        return session.requestReferenceSpace('viewer');
      }).then(function (viewer) {
        ar.viewer = viewer;
        return session.requestHitTestSource({ space: viewer });
      }).then(function (src) {
        ar.hitSource = src;
        ar.ctx = arGLInit(gl);
        session.addEventListener('select', arSelect);
        session.addEventListener('end', arEnd);
        ar.raf = session.requestAnimationFrame(arFrame);
      });
    }).catch(function () {
      pmToast(t('arFail'));
      arEnd();
    });
  }
  function arGLInit(gl) {
    var vs = 'attribute vec3 p;uniform mat4 m;void main(){gl_Position=m*vec4(p,1.0);gl_PointSize=16.0;}';
    var fs = 'precision mediump float;uniform vec4 c;void main(){gl_FragColor=c;}';
    var mk = function (type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s;
    };
    var prog = gl.createProgram();
    gl.attachShader(prog, mk(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog); gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    var loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
    return { prog: prog, buf: buf, m: gl.getUniformLocation(prog, 'm'), c: gl.getUniformLocation(prog, 'c') };
  }
  function mul4(a, b) {
    var o = new Array(16);
    for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) {
      var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k];
      o[i * 4 + j] = s;
    }
    return o;
  }
  function arDrawPoints(gl, mvp, pts, color, mode) {
    if (!pts.length || !ar.ctx) return;
    gl.useProgram(ar.ctx.prog);
    var flat = [];
    pts.forEach(function (p) { flat.push(p.x, p.y, p.z); });
    gl.bindBuffer(gl.ARRAY_BUFFER, ar.ctx.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(flat), gl.DYNAMIC_DRAW);
    gl.uniformMatrix4fv(ar.ctx.m, false, mvp);
    gl.uniform4f(ar.ctx.c, color[0], color[1], color[2], 1);
    gl.drawArrays(mode, 0, pts.length);
  }
  function arFrame(t, frame) {
    var session = ar.session; if (!session) return;
    ar.raf = session.requestAnimationFrame(arFrame);
    var gl = ar.gl;
    var pose = frame.getViewerPose(ar.refSpace);
    if (!pose) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, session.renderState.baseLayer.framebuffer);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.viewport(0, 0, session.renderState.baseLayer.framebufferWidth, session.renderState.baseLayer.framebufferHeight);
    var hits = ar.hitSource ? frame.getHitTestResults(ar.hitSource) : [];
    var hitPose = hits.length ? hits[0].getPose(ar.refSpace) : null;
    ar.reticle = hitPose;
    var layer = session.renderState.baseLayer;
    pose.views.forEach(function (view) {
      var vp = layer.getViewport(view);
      gl.viewport(vp.x, vp.y, vp.width, vp.height);
      gl.enable(gl.DEPTH_TEST);
      var mvp = mul4(view.projectionMatrix, view.transform.matrix);
      if (hitPose) {
        var r = 0.06, ring = [];
        for (var i = 0; i <= 24; i++) {
          var a = (i / 24) * Math.PI * 2;
          var m = hitPose.transform.matrix;
          var x = m[12] + Math.cos(a) * r, y = m[13], z = m[14] + Math.sin(a) * r;
          ring.push({ x: x, y: y, z: z });
        }
        arDrawPoints(gl, mvp, ring, [1, 0.72, 0.27], gl.LINE_LOOP);
      }
      if (ar.points.length) {
        arDrawPoints(gl, mvp, ar.points, [0.07, 0.78, 0.84], gl.POINTS);
        if (ar.points.length >= 2) arDrawPoints(gl, mvp, ar.points.slice(-2), [1, 0.72, 0.27], gl.LINES);
      }
    });
    if (ar.points.length >= 2) {
      var p1 = ar.points[ar.points.length - 2], p2 = ar.points[ar.points.length - 1];
      var d = Math.hypot(p2.x - p1.x, p2.y - p1.y, p2.z - p1.z);
      ar.last = d;
      els.hudV.textContent = toFixed2(d) + ' m';
      els.hudS.textContent = t('arLast') + ' · ' + t('arTap1');
    } else {
      els.hudS.textContent = hitPose ? (ar.points.length ? t('arTap2') : t('arTap1')) : t('arLook');
    }
  }
  function arSelect() {
    if (!ar.reticle) { pmToast(t('arNoHit')); return; }
    var m = ar.reticle.transform.matrix;
    ar.points.push({ x: m[12], y: m[13], z: m[14] });
    haptic(12);
    if (ar.points.length >= 2) {
      var p1 = ar.points[0], p2 = ar.points[1];
      var d = Math.hypot(p2.x - p1.x, p2.y - p1.y, p2.z - p1.z);
      var it = { id: uid('m'), field: '', label: t('arDist') + ' ' + (S.items.filter(function (x) { return x.src === 'ar'; }).length + 1), a: null, b: null, manM: null, arM: r2(d), dbM: 0, src: 'ar' };
      pushUndo(); S.items.push(it); persist(); paintPanel(); draw();
      pmToast(t('arSaved', { v: toFixed2(d) + ' m' }));
      ar.points = [];
    }
  }
  function arEnd() {
    try { if (ar.raf && ar.session) ar.session.cancelAnimationFrame(ar.raf); } catch (e) {}
    try { if (ar.session) ar.session.end(); } catch (e) {}
    ar.session = null; ar.raf = 0; ar.hitSource = null; ar.reticle = null;
    root.classList.remove('pm-ar');
    if (els.hud) els.hud.classList.remove('on');
    paintPanel(); draw();
  }

  /* ── 토스트 ──────────────────────────────────────────── */
  var toastT = 0;
  function pmToast(msg) {
    if (!els.toasts) return;
    els.toasts.textContent = msg;
    els.toasts.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { els.toasts.classList.remove('on'); }, 2400);
  }

  /* ── 클릭 처리 ───────────────────────────────────────── */
  function onClick(ev) {
    var b = ev.target.closest('[data-pm]');
    if (!b) return;
    var a = b.dataset.pm;
    if (a === 'close') { close(); return; }
    if (a === 'lang') {
      LANG = LANG === 'ko' ? 'en' : LANG === 'en' ? 'ja' : LANG === 'ja' ? 'zh' : 'ko';
      try { localStorage.setItem(LS_LANG, LANG); } catch (e) {}
      repaintChrome(); return;
    }
    if (a === 'cam') { els.camIn.click(); return; }
    if (a === 'lib' || a === 'photo') { els.libIn.click(); return; }
    if (a === 'sample') { loadSample(); return; }
    if (a === 'base') { openBaseMode(); return; }
    if (a === 'measure') { startMeasure(); return; }
    if (a === 'stamp') { startStamp(b.dataset.f); return; }
    if (a === 'undo') { doUndo(); return; }
    if (a === 'list') { openList(); return; }
    if (a === 'card') { S.cardOn = !S.cardOn; S.view && draw(); paintPanel(); persist(); return; }
    if (a === 'fill') { openFill(); return; }
    if (a === 'png') { exportPNG(); return; }
    if (a === 'copy') { copyText(); return; }
    if (a === 'ar') { arOpen(); return; }
    if (a === 'arstop') { arEnd(); return; }
    if (a === 'close-sheet') { closeSheet(); return; }
    if (a === 'preset') {
      if (els.baseInput) { els.baseInput.value = b.dataset.v; S.baseLabel = b.dataset.n; }
      Array.prototype.forEach.call(root.querySelectorAll('[data-pm="preset"]'), function (x) { x.classList.toggle('on', x === b); });
      return;
    }
    if (a === 'unit') {
      S.baseUnit = b.dataset.v;
      Array.prototype.forEach.call(root.querySelectorAll('[data-pm="unit"]'), function (x) { x.classList.toggle('on', x === b); });
      return;
    }
    if (a === 'base-apply') { applyBase(); return; }
    if (a === 'quad-apply') { applyQuad(); return; }
    if (a === 'val-edit') { closeSheet(); openValueSheet(findItem(b.dataset.id)); return; }
    if (a === 'val-confirm') {
      var it = findItem(b.dataset.id); if (!it) return;
      var v = n(root.querySelector('#pmValIn').value);
      var f = root.querySelector('#pmFieldIn').value;
      if (!(v > 0)) { pmToast(t('laserV')); return; }
      pushUndo();
      it.manM = r2(v); it.field = f || ''; if (f) it.label = '';
      closeSheet(); persist(); paintPanel(); draw();
      pmToast(t('confirmed') + ' ' + toFixed2(v) + ' m');
      return;
    }
    if (a === 'val-auto') {
      var it2 = findItem(b.dataset.id); if (!it2) return;
      var f2 = root.querySelector('#pmFieldIn').value;
      pushUndo(); it2.manM = null; it2.field = f2 || it2.field;
      closeSheet(); persist(); paintPanel(); draw(); return;
    }
    if (a === 'val-del') {
      var id = b.dataset.id;
      pushUndo(); S.items = S.items.filter(function (x) { return x.id !== id; }); S.sel = null;
      closeSheet(); persist(); paintPanel(); draw(); return;
    }
    if (a === 'fill-do') { doFill(); return; }
  }
  function onChange(ev) {
    if (ev.target && ev.target.id === 'pmFieldIn') return;
  }

  function openBaseMode() {
    if (!S.photo) { pmToast(t('needPhoto')); return; }
    openSheet('<h3>' + esc(t('baseSheet')) + '</h3><p class="sub">' + esc(t('baseModeQ')) + '</p>' +
      '<button class="pm-li" data-pm="base-front"><span class="nm"><b>' + esc(t('modeFront')) + '</b><span>' + esc(t('modeFrontD')) + '</span></span><span>1</span></button>' +
      '<button class="pm-li" data-pm="base-persp"><span class="nm"><b>' + esc(t('modePersp')) + '</b><span>' + esc(t('modePerspD')) + '</span></span><span>2</span></button>' +
      '<div class="pm-btns"><button data-pm="close-sheet">' + esc(t('cancel')) + '</button></div>');
    var bf = root.querySelector('[data-pm="base-front"]'), bp = root.querySelector('[data-pm="base-persp"]');
    bf.addEventListener('click', function () { closeSheet(); S.mode = 'front'; S.quad = null; S.tool = 'base'; S.pending = []; pmToast(t('baseTap')); paintPanel(); draw(); });
    bp.addEventListener('click', function () { closeSheet(); S.mode = 'persp'; S.base = null; S.tool = 'quad'; S.pending = []; pmToast(t('quadTap')); paintPanel(); draw(); });
  }

  /* ── 언어 바뀌면 화면 문구 다시 ───────────────────────── */
  function repaintChrome() {
    if (!root) return;
    var q = function (sel) { return root.querySelector(sel); };
    root.querySelector('.pm-ttl b').textContent = t('title');
    els.sub.textContent = S.photo ? (S.photoName || '') : t('sub');
    root.querySelector('.pm-lang').textContent = langCode();
    q('#pmEmptyT').textContent = t('emptyT');
    q('#pmEmptyP').textContent = t('emptyP');
    var eb = root.querySelectorAll('.pm-ebtn');
    if (eb[0]) eb[0].innerHTML = ico('cam') + esc(t('cam'));
    if (eb[1]) eb[1].innerHTML = ico('img') + esc(t('lib'));
    if (eb[2]) eb[2].innerHTML = ico('stage') + esc(t('sample')) + '<small>' + esc(t('sampleNote')) + '</small>';
    q('[data-pm="base"]').textContent = t('base');
    q('[data-pm="fill"]').textContent = t('fillBtn');
    q('[data-pm="png"]').textContent = t('png');
    q('[data-pm="copy"]').textContent = t('copy');
    q('.pm-x').setAttribute('aria-label', t('close'));
    if (els.hudS) els.hudS.textContent = t('arLook');
    var stop = q('[data-pm="arstop"]'); if (stop) stop.textContent = t('arStop');
    paintPanel(); draw();
  }

  /* ── 열기 / 닫기 ─────────────────────────────────────── */
  function open() {
    LANG = detectLang();
    build();
    if (root) repaintChrome();
    S.lang = LANG;
    root.hidden = false;
    S.open = true;
    document.documentElement.style.overflow = 'hidden';
    if (!S.photo) restore();
    else { layout(); }
    if (!S.isSample) S.db = specDB();
    if (!S.db) S.db = specDB();
    layout(); paintPanel(); draw();
    if (S.items.length) pmToast(t('restored'));
    else if (S.photo) { /* noop */ }
  }
  function close() {
    if (!root) return;
    root.hidden = true;
    root.classList.remove('pm-ar');
    S.open = false;
    S.pointerDown = false; S.drag = null;
    hideLoupe(); closeSheet();
    document.documentElement.style.overflow = '';
    if (ar.session) arEnd();
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  window.WSP_MEASURE = {
    open: open, close: close, state: S, t: t,
    setLang: function (l) { if (['ko', 'en', 'ja', 'zh'].indexOf(l) >= 0) { LANG = l; try { localStorage.setItem(LS_LANG, l); } catch (e) {} if (S.open) repaintChrome(); } },
    /* 테스트·자동화용 — 사진 좌표(px)를 캔버스 화면 좌표로 */
    imageToClient: function (p) {
      var r = cv.getBoundingClientRect(), v = S.view;
      return { x: r.left + v.ox + p[0] * v.s, y: r.top + v.oy + p[1] * v.s };
    }
  };
})();
