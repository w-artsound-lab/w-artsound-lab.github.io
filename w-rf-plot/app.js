/* ══════════════════════════════════════════════════════════════════════
   W RF Plot — v0.1 프로토타입
   · 모니터: 제조사 통합 채널 카드(주파수 · 배터리 · RF) + 데모 신호
   · 코디네이션: 470–698 MHz 지도 · 3차/5차 IMD 검사 · 공연별 배정표
   · 브리지(W RF Bridge) WebSocket 수신부 — 미연결이어도 앱은 그대로 동작
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ── 저장 키 ───────────────────────────────────────────── */
  var K = {
    lang: 'wal_lang_v1', theme: 'wal_theme_v1',
    bridge: 'wrf_bridge_v1', sheet: 'wrf_sheet_v1', dtv: 'wrf_dtv_v1',
    demo: 'wrf_demo_v1', project: 'wrf_project_v1', view: 'wrf_view_v1',
    /* W Sound Plot → W RF Plot : 공연 채널시트 (읽기) */
    spProj: 'sdt_projects_v1', spActive: 'sdt_active_proj_v1', spTouch: 'wal_proj_touch_v1',
    /* W RF Plot → W Sound Plot : 실측 RF·배터리 스냅샷 (쓰기) */
    live: 'wrf_live_v1',
    /* 시트 채널 ↔ 브리지 수신기 채널 짝 (예: {"sp-p1-i-37":"gumi:ch4"}) · 숨긴 채널 */
    map: 'wrf_channel_map', hidden: 'wrf_hidden',
    /* 클라우드 중계 연결 코드 (아이패드·폰 정식 앱) */
    relay: 'wrf_relay_v1'
  };
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsJSON(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }

  /* ── 언어 사전 ─────────────────────────────────────────── */
  var T = {
    ko: {
      subtitle: 'RF 통합 모니터링',
      guide: '설명서', h1: 'RF 통합 모니터링',
      tabMonitor: '모니터', tabCoord: '코디네이션 · 시트',
      fAll: '전체', fWarn: '경고만', fShow: '공연만', brand: '브랜드', allBrand: '전체',
      linkRecv: '수신기 연결', linkPick: '브리지 수신 채널', linkNone: '브리지를 연결하면 수신 채널을 고를 수 있습니다.',
      linkUnpair: '연결 해제', linkPaired: '연결됨', linkSet: '수신기와 연결했습니다.', linkUnset: '연결을 해제했습니다.',
      hideCh: '이 채널 숨기기', showAll: '숨긴 채널 보기', autoPaired: '자동 연결',
      viewCards: '카드', viewStrip: '스트립',
      bridgeOff: '브리지 미연결', bridgeOn: '브리지 연결',
      connDemo: '데모 신호', connLive: '브리지 연결', connOff: '연결 끊김',
      emptyWarn: '표시할 경고 채널이 없습니다.',
      subMap: '주파수 지도', subSheet: '배정표',
      mapTitle: '주파수 지도 · 470–698 MHz',
      lgDtv: '방송 채널(회피)', lgCh: '우리 채널', lgConflict: '충돌',
      dtvList: '회피 방송 채널', dtvAdd: '채널 추가', dtvPreset: '예시 목록', dtvClear: '모두 지우기',
      dtvNone: '지정된 방송 채널이 없습니다.', dtvUnit: 'ch', noConflict: '방송 채널과 겹치는 채널이 없습니다.', conflictTitle: '방송 채널과 겹치는 채널',
      dtvNote: '방송 채널 사용은 지역과 시기에 따라 달라집니다. 이 목록은 참고값이며, 최종 판단은 현장 스캔과 담당자 확인으로 합니다.',
      imdTitle: '3차 · 5차 혼변조 검사',
      imdNote: '계산은 출발점입니다. 실제 간섭은 수신기 선택도·송신 출력·안테나 위치에 따라 달라지므로, 최종 확인은 제조사 그룹/채널과 현장 워크테스트로 합니다.',
      imdNone: '이격 1 MHz 안에 걸리는 혼변조 생성물이 없습니다.',
      imdDanger: '위험', imdWarn: '주의', imdSafe: '여유',
      third: '3차', fifth: '5차', checkedCh: '검사 채널',
      sheetTitle: '공연별 RF 배정표', showName: '공연명', showDate: '날짜', showVenue: '장소',
      colName: '채널', colFreq: '주파수', colGroup: '그룹/채널', colModel: '수신기', colMemo: '메모',
      addRow: '채널 추가', seedRow: '모니터에서 채우기', csvOut: 'CSV 내보내기', jsonOut: 'JSON 내보내기',
      importBtn: '가져오기', sheetNote: 'JSON은 W Sound Plot 인풋 시트와 같은 공연 데이터 형식(w_artsound_project)을 따릅니다.',
      emptySheet: '배정된 채널이 없습니다.',
      stOffline: '응답 없음', stStale: '지연', stNoBatt: '배터리 정보 없음', stManual: '수동 입력', manualTag: '수동',
      stTxOff: '송신기 대기', stTxStandby: '수신기 연결 · 송신기 꺼짐',
      acPower: 'AC 전원', rfOn: 'RF ON', rfMute: 'RF MUTE', acShort: '전원',
      stereoMode: '스테레오', monoMode: '모노', warnAfPeak: 'AF 피크', warnMute: '뮤트',
      dAf: 'AF 레벨', dPower: '전원', dMode: '모드', dSens: '감도',
      warnBattDanger: '배터리 교체', warnBattWarn: '배터리 주의', warnRfDanger: 'RF 경고',
      warnRfWarn: 'RF 약함', warnImb: '안테나 편차', warnQual: '품질 낮음', warnInterf: '간섭 감지', warnDrop: '드롭아웃 의심',
      menuTitle: '메뉴', menuBridge: '브리지 연결', menuDemo: '데모 신호', menuDemoSub: '브리지 없이 화면 시험',
      menuInstall: '앱 설치', menuGuide: '사용 설명서', menuReset: '데이터 초기화', menuAbout: '앱 정보',
      close: '닫기', version: '버전', updated: '최종 업데이트',
      bridgeTitle: 'W RF Bridge 연결',
      bridgeWs: 'WebSocket 주소', bridgeHttp: 'HTTP 주소 (선택)',
      bridgeTest: '연결 시험', bridgeSave: '저장',
      bridgeHint: '주소를 넣지 않아도 데모 신호로 화면을 시험할 수 있습니다. 모니터링은 브리지가 없어도 동작합니다.',
      bridgeTesting: '연결 확인 중', bridgeOk: '브리지에 연결되었습니다.', bridgeFail: '연결할 수 없습니다. 주소와 브리지 전원을 확인합니다.',
      bridgeNoUrl: 'WebSocket 주소를 입력합니다.',
      bridgeCode: '연결 코드', bridgeCodePh: '6자리 코드 또는 공연 코드',
      bridgeConnect: '연결', bridgeDisconnect: '연결 해제',
      bridgeCloud: '클라우드 중계', connCloud: '클라우드 중계 연결', bridgeWait: '대기',
      bridgeCloudOn: '클라우드 중계로 연결되었습니다.', bridgeCloudWait: '브리지가 값을 보내면 바로 표시됩니다.',
      bridgeCloudFail: '중계에 연결하지 못했습니다. 연결 코드를 확인합니다.',
      bridgeDirect: '직접 연결 (PC · 같은 Wi-Fi)', bridgeCodeSaved: '연결 코드를 저장했습니다.',
      installTitle: '홈 화면에 추가',
      installIos: 'Safari에서 공유 버튼을 누르고 [홈 화면에 추가]를 선택합니다.',
      installAndroid: '브라우저 메뉴에서 [앱 설치] 또는 [홈 화면에 추가]를 선택합니다.',
      installDone: '이미 앱으로 실행 중입니다.',
      detailTitle: '채널 상세', dFreq: '주파수', dBatt: '배터리', dRf: 'RF', dTrend: 'RF 추이 · 최근 60초',
      dDevice: '수신기', dProto: '연결', dQuality: '품질', dAntenna: '안테나', dLast: '마지막 수신',
      dRole: '역할', dGroup: '그룹/채널', dWarnings: '경고', dManual: '수동 입력 채널입니다. 값을 브리지에서 읽지 않습니다.',
      toSheet: '배정표에 추가', added: '배정표에 추가했습니다.', none: '없음', unknown: '알 수 없음',
      sheetFormTitle: '배정 채널', fName: '채널명', fRole: '역할', fFreq: '주파수 (MHz)',
      fGroup: '그룹', fCh: '채널', fModel: '수신기', fNotes: '메모',
      save: '저장', del: '삭제', cancel: '취소',
      dtvAddTitle: '방송 채널 추가', dtvAddHint: '대한민국 UHF 14–51 채널 (470–698 MHz)', add: '추가',
      toastSaved: '저장했습니다.', toastDeleted: '삭제했습니다.', toastAdded: '추가했습니다.',
      toastImported: '가져왔습니다.', toastExport: '파일을 내보냈습니다.', toastReset: '초기화했습니다.',
      importFail: '파일을 읽을 수 없습니다. 형식을 확인합니다.',
      toastDemoOn: '데모 신호를 켰습니다.', toastDemoOff: '데모 신호를 껐습니다.',
      demoBadge: '데모', sample: '표시 예시', shure: 'Shure', sennheiser: 'Sennheiser',
      stState: '상태', ok: '정상', warnS: '주의', dangerS: '경고',
      battLeft: '잔여', rfShort: 'RF', battShort: 'BT',
      syncLabel: 'W Sound Plot', syncCh: '무선 {n}ch', syncNone: '무선 채널 없음',
      syncNoName: '이름 없는 공연', syncRefresh: 'W Sound Plot에서 다시 당겨오기',
      syncToast: 'W Sound Plot의 공연 채널을 당겨왔습니다.', syncToastNone: 'W Sound Plot에 진행 중인 공연이 없습니다.',
      syncNoticeTitle: 'W Sound Plot 변경 내용이 반영되었습니다.',
      syncNoticeAdd: '+{n} 추가', syncNoticeChg: '{n} 수정', syncNoticeDel: '{n} 삭제',
      syncNoticeClose: '변경 안내 닫기', syncNoticeSame: 'W Sound Plot과 같은 상태입니다.',
      syncSource: 'W Sound Plot', gearNone: '장비 미지정',
      connSp: '공연 연동', fmtIn: 'IN', fmtOut: 'OUT'
    },
    en: {
      subtitle: 'Unified RF Monitor',
      guide: 'Guide', h1: 'Unified RF Monitor',
      tabMonitor: 'Monitor', tabCoord: 'Coordination · Sheet',
      fAll: 'All', fWarn: 'Warnings', fShow: 'Show only', brand: 'Brand', allBrand: 'All',
      linkRecv: 'Link receiver', linkPick: 'Bridge channels', linkNone: 'Connect the bridge to pick a receiver channel.',
      linkUnpair: 'Unlink', linkPaired: 'Linked', linkSet: 'Linked to the receiver.', linkUnset: 'Unlinked.',
      hideCh: 'Hide this channel', showAll: 'Show hidden', autoPaired: 'Auto',
      viewCards: 'Cards', viewStrip: 'Strip',
      bridgeOff: 'Bridge offline', bridgeOn: 'Bridge online',
      connDemo: 'Demo signal', connLive: 'Bridge online', connOff: 'Disconnected',
      emptyWarn: 'No channel needs attention.',
      subMap: 'Spectrum', subSheet: 'Sheet',
      mapTitle: 'Frequency map · 470–698 MHz',
      lgDtv: 'Broadcast (avoid)', lgCh: 'Our channels', lgConflict: 'Conflict',
      dtvList: 'Broadcast channels to avoid', dtvAdd: 'Add channel', dtvPreset: 'Example set', dtvClear: 'Clear all',
      dtvNone: 'No broadcast channel selected.', dtvUnit: 'ch', noConflict: 'No channel overlaps a broadcast channel.', conflictTitle: 'Channels overlapping broadcast',
      dtvNote: 'Broadcast channel use varies by region and season. This list is a reference; the final decision is on-site scanning and confirmation with the broadcaster.',
      imdTitle: '3rd · 5th order IMD check',
      imdNote: 'The calculation is a starting point. Real interference depends on receiver selectivity, transmitter power and antenna position; final confirmation is the manufacturer group/channel and an on-site walk test.',
      imdNone: 'No intermodulation product within 1 MHz of a channel.',
      imdDanger: 'Risk', imdWarn: 'Caution', imdSafe: 'Clear',
      third: '3rd', fifth: '5th', checkedCh: 'channels checked',
      sheetTitle: 'RF assignment sheet', showName: 'Show', showDate: 'Date', showVenue: 'Venue',
      colName: 'Channel', colFreq: 'Frequency', colGroup: 'Group/Ch', colModel: 'Receiver', colMemo: 'Note',
      addRow: 'Add channel', seedRow: 'Fill from monitor', csvOut: 'Export CSV', jsonOut: 'Export JSON',
      importBtn: 'Import', sheetNote: 'JSON follows the w_artsound_project format used by W Sound Plot input sheets.',
      emptySheet: 'No channel assigned.',
      stOffline: 'No response', stStale: 'Stale', stNoBatt: 'Battery unknown', stManual: 'Manual entry', manualTag: 'Manual',
      stTxOff: 'TX standby', stTxStandby: 'Receiver linked · transmitter off',
      acPower: 'AC power', rfOn: 'RF ON', rfMute: 'RF MUTE', acShort: 'PWR',
      stereoMode: 'Stereo', monoMode: 'Mono', warnAfPeak: 'AF peak', warnMute: 'Muted',
      dAf: 'AF level', dPower: 'Power', dMode: 'Mode', dSens: 'Sensitivity',
      warnBattDanger: 'Replace battery', warnBattWarn: 'Battery low', warnRfDanger: 'RF low',
      warnRfWarn: 'RF weak', warnImb: 'Antenna imbalance', warnQual: 'Low quality', warnInterf: 'Interference', warnDrop: 'Dropout suspected',
      menuTitle: 'Menu', menuBridge: 'Bridge connection', menuDemo: 'Demo signal', menuDemoSub: 'Test the screen without a bridge',
      menuInstall: 'Install app', menuGuide: 'User guide', menuReset: 'Reset data', menuAbout: 'About',
      close: 'Close', version: 'Version', updated: 'Last updated',
      bridgeTitle: 'Connect W RF Bridge',
      bridgeWs: 'WebSocket address', bridgeHttp: 'HTTP address (optional)',
      bridgeTest: 'Test connection', bridgeSave: 'Save',
      bridgeHint: 'The screen works with the demo signal without an address. Monitoring does not depend on the bridge.',
      bridgeTesting: 'Checking connection', bridgeOk: 'Connected to the bridge.', bridgeFail: 'Cannot connect. Check the address and bridge power.',
      bridgeNoUrl: 'Enter a WebSocket address.',
      bridgeCode: 'Connection code', bridgeCodePh: '6-digit code or show code',
      bridgeConnect: 'Connect', bridgeDisconnect: 'Disconnect',
      bridgeCloud: 'Cloud relay', connCloud: 'Cloud relay connected', bridgeWait: 'Waiting',
      bridgeCloudOn: 'Connected through the cloud relay.', bridgeCloudWait: 'Values appear as soon as the bridge sends them.',
      bridgeCloudFail: 'Could not reach the relay. Check the connection code.',
      bridgeDirect: 'Direct connection (PC · same Wi-Fi)', bridgeCodeSaved: 'Connection code saved.',
      installTitle: 'Add to Home Screen',
      installIos: 'In Safari, tap Share and choose [Add to Home Screen].',
      installAndroid: 'In the browser menu, choose [Install app] or [Add to Home Screen].',
      installDone: 'Already running as an app.',
      detailTitle: 'Channel detail', dFreq: 'Frequency', dBatt: 'Battery', dRf: 'RF', dTrend: 'RF trend · last 60 s',
      dDevice: 'Receiver', dProto: 'Link', dQuality: 'Quality', dAntenna: 'Antenna', dLast: 'Last seen',
      dRole: 'Role', dGroup: 'Group/Ch', dWarnings: 'Warnings', dManual: 'This is a manual channel. Values are not read from a receiver.',
      toSheet: 'Add to sheet', added: 'Added to the sheet.', none: 'None', unknown: 'Unknown',
      sheetFormTitle: 'Assigned channel', fName: 'Channel name', fRole: 'Role', fFreq: 'Frequency (MHz)',
      fGroup: 'Group', fCh: 'Channel', fModel: 'Receiver', fNotes: 'Note',
      save: 'Save', del: 'Delete', cancel: 'Cancel',
      dtvAddTitle: 'Add broadcast channel', dtvAddHint: 'Korean UHF channels 14–51 (470–698 MHz)', add: 'Add',
      toastSaved: 'Saved.', toastDeleted: 'Deleted.', toastAdded: 'Added.',
      toastImported: 'Imported.', toastExport: 'File exported.', toastReset: 'Reset.',
      importFail: 'Cannot read the file. Check the format.',
      toastDemoOn: 'Demo signal on.', toastDemoOff: 'Demo signal off.',
      demoBadge: 'Demo', sample: 'Sample', shure: 'Shure', sennheiser: 'Sennheiser',
      stState: 'State', ok: 'Normal', warnS: 'Caution', dangerS: 'Warning',
      battLeft: 'LEFT', rfShort: 'RF', battShort: 'BT',
      syncLabel: 'W Sound Plot', syncCh: '{n} RF ch', syncNone: 'No wireless channels',
      syncNoName: 'Untitled show', syncRefresh: 'Pull again from W Sound Plot',
      syncToast: 'Pulled the show channels from W Sound Plot.', syncToastNone: 'No current show in W Sound Plot.',
      syncNoticeTitle: 'W Sound Plot changes applied.',
      syncNoticeAdd: '+{n} added', syncNoticeChg: '{n} changed', syncNoticeDel: '{n} removed',
      syncNoticeClose: 'Dismiss change notice', syncNoticeSame: 'In step with W Sound Plot.',
      syncSource: 'W Sound Plot', gearNone: 'No gear',
      connSp: 'Show linked', fmtIn: 'IN', fmtOut: 'OUT'
    },
    zh: {
      subtitle: '无线 RF 统一监控',
      guide: '说明书', h1: '无线 RF 统一监控',
      tabMonitor: '监控', tabCoord: '协调 · 分配表',
      fAll: '全部', fWarn: '仅警告', fShow: '仅演出', brand: '品牌', allBrand: '全部',
      linkRecv: '连接接收机', linkPick: '桥接接收通道', linkNone: '连接桥接后可选择接收通道。',
      linkUnpair: '解除连接', linkPaired: '已连接', linkSet: '已连接接收机。', linkUnset: '已解除连接。',
      hideCh: '隐藏此通道', showAll: '显示隐藏', autoPaired: '自动',
      viewCards: '卡片', viewStrip: '条形',
      bridgeOff: '桥接未连接', bridgeOn: '桥接已连接',
      connDemo: '演示信号', connLive: '桥接已连接', connOff: '连接断开',
      emptyWarn: '没有需要显示的警告通道。',
      subMap: '频率地图', subSheet: '分配表',
      mapTitle: '频率地图 · 470–698 MHz',
      lgDtv: '广播频道(避让)', lgCh: '我们的通道', lgConflict: '冲突',
      dtvList: '需避让的广播频道', dtvAdd: '添加频道', dtvPreset: '示例列表', dtvClear: '全部清除',
      dtvNone: '未指定广播频道。', dtvUnit: 'ch', noConflict: '没有与广播频道重叠的通道。', conflictTitle: '与广播频道重叠的通道',
      dtvNote: '广播频道的使用因地区和时期而异。本列表仅供参考，最终判断以现场扫描和负责人确认为准。',
      imdTitle: '3 次 · 5 次互调检查',
      imdNote: '计算只是起点。实际干扰取决于接收机选择性、发射功率和天线位置，最终确认以厂商组/频道和现场走场测试为准。',
      imdNone: '间距 1 MHz 内没有互调产物。',
      imdDanger: '危险', imdWarn: '注意', imdSafe: '宽裕',
      third: '3次', fifth: '5次', checkedCh: '检查通道',
      sheetTitle: '演出 RF 分配表', showName: '演出名称', showDate: '日期', showVenue: '场地',
      colName: '通道', colFreq: '频率', colGroup: '组/频道', colModel: '接收机', colMemo: '备注',
      addRow: '添加通道', seedRow: '从监控填充', csvOut: '导出 CSV', jsonOut: '导出 JSON',
      importBtn: '导入', sheetNote: 'JSON 遵循与 W Sound Plot 输入表相同的演出数据格式(w_artsound_project)。',
      emptySheet: '没有已分配的通道。',
      stOffline: '无响应', stStale: '延迟', stNoBatt: '无电池信息', stManual: '手动输入', manualTag: '手动',
      stTxOff: '发射器待机', stTxStandby: '接收机已连接 · 发射器关闭',
      acPower: 'AC 电源', rfOn: 'RF ON', rfMute: 'RF MUTE', acShort: '电源',
      stereoMode: '立体声', monoMode: '单声道', warnAfPeak: 'AF 峰值', warnMute: '静音',
      dAf: 'AF 电平', dPower: '电源', dMode: '模式', dSens: '灵敏度',
      warnBattDanger: '更换电池', warnBattWarn: '电池注意', warnRfDanger: 'RF 警告',
      warnRfWarn: 'RF 弱', warnImb: '天线偏差', warnQual: '质量低', warnInterf: '检测到干扰', warnDrop: '疑似掉频',
      menuTitle: '菜单', menuBridge: '桥接连接', menuDemo: '演示信号', menuDemoSub: '无需桥接即可测试画面',
      menuInstall: '安装应用', menuGuide: '使用说明书', menuReset: '重置数据', menuAbout: '关于应用',
      close: '关闭', version: '版本', updated: '最后更新',
      bridgeTitle: '连接 W RF Bridge',
      bridgeWs: 'WebSocket 地址', bridgeHttp: 'HTTP 地址（可选）',
      bridgeTest: '测试连接', bridgeSave: '保存',
      bridgeHint: '即使不填地址，也可以用演示信号测试画面。没有桥接也能进行监控。',
      bridgeTesting: '正在确认连接', bridgeOk: '已连接到桥接。', bridgeFail: '无法连接。请检查地址和桥接电源。',
      bridgeNoUrl: '请输入 WebSocket 地址。',
      bridgeCode: '连接代码', bridgeCodePh: '6位代码或演出代码',
      bridgeConnect: '连接', bridgeDisconnect: '断开',
      bridgeCloud: '云端中继', connCloud: '云端中继已连接', bridgeWait: '等待',
      bridgeCloudOn: '已通过云端中继连接。', bridgeCloudWait: '桥接发送数值后会立即显示。',
      bridgeCloudFail: '无法连接中继。请检查连接代码。',
      bridgeDirect: '直接连接（PC · 同一 Wi-Fi）', bridgeCodeSaved: '已保存连接代码。',
      installTitle: '添加到主屏幕',
      installIos: '在 Safari 中按下分享按钮，然后选择[添加到主屏幕]。',
      installAndroid: '在浏览器菜单中选择[安装应用]或[添加到主屏幕]。',
      installDone: '已经在以应用方式运行。',
      detailTitle: '通道详情', dFreq: '频率', dBatt: '电池', dRf: 'RF', dTrend: 'RF 趋势 · 最近 60 秒',
      dDevice: '接收机', dProto: '连接', dQuality: '质量', dAntenna: '天线', dLast: '最后接收',
      dRole: '角色', dGroup: '组/频道', dWarnings: '警告', dManual: '这是手动输入通道。数值不从桥接读取。',
      toSheet: '添加到分配表', added: '已添加到分配表。', none: '无', unknown: '未知',
      sheetFormTitle: '分配通道', fName: '通道名', fRole: '角色', fFreq: '频率 (MHz)',
      fGroup: '组', fCh: '频道', fModel: '接收机', fNotes: '备注',
      save: '保存', del: '删除', cancel: '取消',
      dtvAddTitle: '添加广播频道', dtvAddHint: '韩国 UHF 14–51 频道 (470–698 MHz)', add: '添加',
      toastSaved: '已保存。', toastDeleted: '已删除。', toastAdded: '已添加。',
      toastImported: '已导入。', toastExport: '文件已导出。', toastReset: '已重置。',
      importFail: '无法读取文件。请检查格式。',
      toastDemoOn: '已开启演示信号。', toastDemoOff: '已关闭演示信号。',
      demoBadge: '演示', sample: '显示示例', shure: 'Shure', sennheiser: 'Sennheiser',
      stState: '状态', ok: '正常', warnS: '注意', dangerS: '警告',
      battLeft: '剩余', rfShort: 'RF', battShort: 'BT',
      syncLabel: 'W Sound Plot', syncCh: '无线 {n}ch', syncNone: '无无线通道',
      syncNoName: '未命名演出', syncRefresh: '从 W Sound Plot 重新拉取',
      syncToast: '已从 W Sound Plot 拉取演出通道。', syncToastNone: 'W Sound Plot 中没有进行中的演出。',
      syncNoticeTitle: '已反映 W Sound Plot 的变更。',
      syncNoticeAdd: '+{n} 添加', syncNoticeChg: '{n} 修改', syncNoticeDel: '{n} 删除',
      syncNoticeClose: '关闭变更提示', syncNoticeSame: '与 W Sound Plot 状态一致。',
      syncSource: 'W Sound Plot', gearNone: '未指定设备',
      connSp: '演出联动', fmtIn: 'IN', fmtOut: 'OUT'
    },
    ja: {
      subtitle: 'ワイヤレス RF 統合モニタリング',
      guide: '説明書', h1: 'ワイヤレス RF 統合モニタリング',
      tabMonitor: 'モニター', tabCoord: 'コーディネーション · シート',
      fAll: 'すべて', fWarn: '警告のみ', fShow: '公演のみ', brand: 'ブランド', allBrand: 'すべて',
      linkRecv: '受信機を接続', linkPick: 'ブリッジ受信チャンネル', linkNone: 'ブリッジを接続すると受信チャンネルを選べます。',
      linkUnpair: '接続解除', linkPaired: '接続済み', linkSet: '受信機と接続しました。', linkUnset: '接続を解除しました。',
      hideCh: 'このチャンネルを隠す', showAll: '隠したチャンネルを表示', autoPaired: '自動',
      viewCards: 'カード', viewStrip: 'ストリップ',
      bridgeOff: 'ブリッジ未接続', bridgeOn: 'ブリッジ接続',
      connDemo: 'デモ信号', connLive: 'ブリッジ接続', connOff: '接続なし',
      emptyWarn: '表示する警告チャンネルはありません。',
      subMap: '周波数マップ', subSheet: 'シート',
      mapTitle: '周波数マップ · 470–698 MHz',
      lgDtv: '放送チャンネル(回避)', lgCh: '私たちのチャンネル', lgConflict: '衝突',
      dtvList: '回避する放送チャンネル', dtvAdd: 'チャンネル追加', dtvPreset: '例のリスト', dtvClear: 'すべて消去',
      dtvNone: '指定された放送チャンネルはありません。', dtvUnit: 'ch', noConflict: '放送チャンネルと重なるチャンネルはありません。', conflictTitle: '放送チャンネルと重なるチャンネル',
      dtvNote: '放送チャンネルの使用は地域や時期によって変わります。このリストは参考値で、最終判断は現場のスキャンと担当者の確認によります。',
      imdTitle: '3次 · 5次 混変調チェック',
      imdNote: '計算は出発点です。実際の干渉は受信機の選択度・送信出力・アンテナ位置によって変わるため、最終確認はメーカーのグループ/チャンネルと現場のワークテストで行います。',
      imdNone: '間隔 1 MHz 以内に混変調生成物はありません。',
      imdDanger: '危険', imdWarn: '注意', imdSafe: '余裕',
      third: '3次', fifth: '5次', checkedCh: 'チェックチャンネル',
      sheetTitle: '公演ごとの RF シート', showName: '公演名', showDate: '日付', showVenue: '会場',
      colName: 'チャンネル', colFreq: '周波数', colGroup: 'グループ/CH', colModel: '受信機', colMemo: 'メモ',
      addRow: 'チャンネル追加', seedRow: 'モニターから入力', csvOut: 'CSV 書き出し', jsonOut: 'JSON 書き出し',
      importBtn: '読み込み', sheetNote: 'JSON は W Sound Plot のインプットシートと同じ公演データ形式(w_artsound_project)に従います。',
      emptySheet: '割り当てられたチャンネルはありません。',
      stOffline: '応答なし', stStale: '遅延', stNoBatt: '電池情報なし', stManual: '手動入力', manualTag: '手動',
      stTxOff: '送信機待機', stTxStandby: '受信機接続 · 送信機オフ',
      acPower: 'AC 電源', rfOn: 'RF ON', rfMute: 'RF MUTE', acShort: '電源',
      stereoMode: 'ステレオ', monoMode: 'モノ', warnAfPeak: 'AF ピーク', warnMute: 'ミュート',
      dAf: 'AF レベル', dPower: '電源', dMode: 'モード', dSens: '感度',
      warnBattDanger: '電池交換', warnBattWarn: '電池注意', warnRfDanger: 'RF 警告',
      warnRfWarn: 'RF 弱い', warnImb: 'アンテナ偏差', warnQual: '品質低下', warnInterf: '干渉を検出', warnDrop: 'ドロップアウト疑い',
      menuTitle: 'メニュー', menuBridge: 'ブリッジ接続', menuDemo: 'デモ信号', menuDemoSub: 'ブリッジなしで画面を試す',
      menuInstall: 'アプリを入れる', menuGuide: '使用説明書', menuReset: 'データ初期化', menuAbout: 'アプリ情報',
      close: '閉じる', version: 'バージョン', updated: '最終更新',
      bridgeTitle: 'W RF Bridge に接続',
      bridgeWs: 'WebSocket アドレス', bridgeHttp: 'HTTP アドレス（任意）',
      bridgeTest: '接続テスト', bridgeSave: '保存',
      bridgeHint: 'アドレスを入れなくてもデモ信号で画面を試せます。モニタリングはブリッジがなくても動作します。',
      bridgeTesting: '接続を確認中', bridgeOk: 'ブリッジに接続しました。', bridgeFail: '接続できません。アドレスとブリッジの電源を確認してください。',
      bridgeNoUrl: 'WebSocket アドレスを入力してください。',
      bridgeCode: '接続コード', bridgeCodePh: '6桁コードまたは公演コード',
      bridgeConnect: '接続', bridgeDisconnect: '解除',
      bridgeCloud: 'クラウド中継', connCloud: 'クラウド中継で接続', bridgeWait: '待機',
      bridgeCloudOn: 'クラウド中継で接続しました。', bridgeCloudWait: 'ブリッジが値を送るとすぐ表示されます。',
      bridgeCloudFail: '中継に接続できません。接続コードを確認してください。',
      bridgeDirect: '直接接続（PC · 同じ Wi-Fi）', bridgeCodeSaved: '接続コードを保存しました。',
      installTitle: 'ホーム画面に追加',
      installIos: 'Safari で共有ボタンを押し、[ホーム画面に追加] を選びます。',
      installAndroid: 'ブラウザのメニューから [アプリを入れる] または [ホーム画面に追加] を選びます。',
      installDone: 'すでにアプリとして実行中です。',
      detailTitle: 'チャンネル詳細', dFreq: '周波数', dBatt: '電池', dRf: 'RF', dTrend: 'RF 推移 · 直近60秒',
      dDevice: '受信機', dProto: '接続', dQuality: '品質', dAntenna: 'アンテナ', dLast: '最終受信',
      dRole: '役割', dGroup: 'グループ/CH', dWarnings: '警告', dManual: '手動入力のチャンネルです。値はブリッジから読み取りません。',
      toSheet: 'シートに追加', added: 'シートに追加しました。', none: 'なし', unknown: '不明',
      sheetFormTitle: '割り当てチャンネル', fName: 'チャンネル名', fRole: '役割', fFreq: '周波数 (MHz)',
      fGroup: 'グループ', fCh: 'チャンネル', fModel: '受信機', fNotes: 'メモ',
      save: '保存', del: '削除', cancel: 'キャンセル',
      dtvAddTitle: '放送チャンネル追加', dtvAddHint: '韓国 UHF 14–51 チャンネル (470–698 MHz)', add: '追加',
      toastSaved: '保存しました。', toastDeleted: '削除しました。', toastAdded: '追加しました。',
      toastImported: '読み込みました。', toastExport: 'ファイルを書き出しました。', toastReset: '初期化しました。',
      importFail: 'ファイルを読み込めません。形式を確認してください。',
      toastDemoOn: 'デモ信号をオンにしました。', toastDemoOff: 'デモ信号をオフにしました。',
      demoBadge: 'デモ', sample: '表示例', shure: 'Shure', sennheiser: 'Sennheiser',
      stState: '状態', ok: '正常', warnS: '注意', dangerS: '警告',
      battLeft: '残り', rfShort: 'RF', battShort: 'BT',
      syncLabel: 'W Sound Plot', syncCh: 'ワイヤレス {n}ch', syncNone: 'ワイヤレスチャンネルなし',
      syncNoName: '名前のない公演', syncRefresh: 'W Sound Plot から取り直す',
      syncToast: 'W Sound Plot の公演チャンネルを取り込みました。', syncToastNone: 'W Sound Plot に進行中の公演がありません。',
      syncNoticeTitle: 'W Sound Plot の変更を反映しました。',
      syncNoticeAdd: '+{n} 追加', syncNoticeChg: '{n} 修正', syncNoticeDel: '{n} 削除',
      syncNoticeClose: '変更案内を閉じる', syncNoticeSame: 'W Sound Plot と同じ状態です。',
      syncSource: 'W Sound Plot', gearNone: '機材未指定',
      connSp: '公演連動', fmtIn: 'IN', fmtOut: 'OUT'
    }
  };
  /* 언어 — 한국어 · English · 中文 · 日本語 (이 순서 고정) */
  var LANGS = ['ko', 'en', 'zh', 'ja'];
  var LANG_CODE = { ko: 'KOR', en: 'EN', zh: 'CHN', ja: 'JPN' };
  var LANG_NAME = { ko: '한국어', en: 'English', zh: '中文', ja: '日本語' };
  var TITLES = {
    ko: 'W RF Plot · RF 통합 모니터링',
    en: 'W RF Plot · Unified RF Monitor',
    zh: 'W RF Plot · 无线 RF 统一监控',
    ja: 'W RF Plot · ワイヤレス RF 統合モニタリング'
  };
  function normLang(v) { return LANGS.indexOf(v) >= 0 ? v : 'ko'; }
  function t(k) { var d = T[S.lang] || T.ko; return d[k] != null ? d[k] : (T.ko[k] != null ? T.ko[k] : k); }

  /* ── 상태 ─────────────────────────────────────────────── */
  var S = {
    lang: normLang(lsGet(K.lang, 'ko')),
    theme: lsGet(K.theme, 'dark') === 'light' ? 'light' : 'dark',
    tab: 'mon', sub: 'map', filter: 'all', brand: 'all',
    view: lsGet(K.view, 'cards') === 'strip' ? 'strip' : 'cards',
    demo: lsGet(K.demo, '1') !== '0',
    bridge: lsJSON(K.bridge, { ws: '', http: '' }),
    bridgeState: 'demo',
    channels: [], sheet: [], dtv: [], project: { title: '', date: '', venue: '' },
    selected: null, ws: null, timer: null, detailTick: 0, installPrompt: null,
    /* 클라우드 중계 — 아이패드·폰 정식 앱은 이 코드 하나로 연결한다 */
    relay: lsJSON(K.relay, { code: '', showCode: '' }),
    relayState: 'off', relayWs: null, relayPoll: null, relayPing: null, relayWatch: null,
    relayLastAt: 0, relaySeq: 0, relayTries: 0, relayRetryTimer: null, relayAlt: '',
    /* W Sound Plot 연동 상태 */
    sp: null, spBase: null, spSig: '', liveSaved: 0,
    /* 브리지 수신 상태 — seq · 마지막 스냅샷 시각 · 수신기 순번 · 실시간 저장 타이머 */
    bridgeSeq: 0, bridgeAt: 0, devOrder: {}, liveTimer: null
  };

  /* ── 데모 채널 (제조사 통합) ─────────────────────────────
     freq = Hz 정수. rf.a / rf.b = dBm, null = 그 안테나 정보 없음.
     실제 수신기 없이 화면을 시험하는 표시 예시입니다. */
  var DEMO = [
    { id: 'shure-01', brand: 'Shure', model: 'ULXD4Q', proto: 'TCP 2202', ip: '10.20.30.21',
      slot: 'SX 01', name: 'Lead Vox', role: '보컬', freq: 578350000, group: 'G6', ch: '6',
      batt: { pct: 78, min: 312, type: 'LION' }, rf: { a: null, b: -58, active: 'B', q: 5 } },
    { id: 'shure-02', brand: 'Shure', model: 'ULXD4Q', proto: 'TCP 2202', ip: '10.20.30.21',
      slot: 'SX 02', name: 'Gtr 1', role: '기타', freq: 582100000, group: 'G6', ch: '7',
      batt: { pct: 41, min: 126, type: 'LION' }, rf: { a: null, b: -71, active: 'B', q: 4 } },
    { id: 'shure-03', brand: 'Shure', model: 'ULXD4Q', proto: 'TCP 2202', ip: '10.20.30.21',
      slot: 'SX 03', name: 'Backing Vox', role: '코러스', freq: 585250000, group: 'G7', ch: '2',
      batt: { pct: 63, min: 240, type: 'LION' }, rf: { a: null, b: -66, active: 'B', q: 5 } },
    { id: 'shure-04', brand: 'Shure', model: 'ULXD4Q', proto: 'TCP 2202', ip: '10.20.30.21',
      slot: 'SX 04', name: 'MC Handheld', role: '진행', freq: 589150000, group: 'G7', ch: '5',
      batt: { pct: 15, min: 48, type: 'LION' }, rf: { a: null, b: -79, active: 'B', q: 3 } },
    { id: 'shure-05', brand: 'Shure', model: 'AD4Q', proto: 'TCP 2202', ip: '10.20.30.22',
      slot: 'AX 01', name: 'Host', role: '진행', freq: 470900000, group: 'G1', ch: '1',
      batt: { pct: 92, min: 480, type: 'LION' }, rf: { a: -52, b: -50, active: 'B', q: 5 } },
    { id: 'shure-06', brand: 'Shure', model: 'QLXD4', proto: 'TCP 2202', ip: '10.20.30.23',
      slot: 'QX 01', name: 'Choir 1', role: '합창', freq: 586500000, group: 'G3', ch: '5',
      batt: { pct: 12, min: 34, type: 'LION' }, rf: { a: -88, b: null, active: 'A', q: 2 } },
    { id: 'shure-07', brand: 'Shure', model: 'QLXD4', proto: 'TCP 2202', ip: '10.20.30.23',
      slot: 'QX 02', name: 'Spare 1', role: '예비', freq: 590750000, group: 'G3', ch: '9',
      batt: { pct: null, min: null, type: '' }, rf: { a: null, b: null, active: null, q: null }, offline: true },
    { id: 'senn-01', brand: 'Sennheiser', model: 'EW-DX EM 2', proto: 'SSC UDP 45', ip: '10.20.30.31',
      slot: 'DX 01', name: 'Presenter', role: '발표', freq: 494850000, group: 'B1', ch: '3',
      batt: { pct: 66, min: 210, type: 'Battery' }, rf: { a: -64, b: -66, active: 'A', q: 4 } },
    { id: 'senn-02', brand: 'Sennheiser', model: 'EW-DX EM 2', proto: 'SSC UDP 45', ip: '10.20.30.31',
      slot: 'DX 02', name: 'Panel 1', role: '패널', freq: 506200000, group: 'B1', ch: '5',
      batt: { pct: 28, min: 95, type: 'Battery' }, rf: { a: -72, b: -86, active: 'A', q: 3 } },
    { id: 'senn-03', brand: 'Sennheiser', model: 'EM 6000', proto: 'SSC UDP 45', ip: '10.20.30.32',
      slot: 'D6 01', name: 'Strings 1', role: '현악', freq: 518400000, group: 'U2', ch: '17',
      batt: { pct: 70, min: 312, type: 'Battery' }, rf: { a: -70, b: -74, active: 'A', q: 4 } },
    { id: 'senn-04', brand: 'Sennheiser', model: 'EW 300 G4', proto: 'manual', ip: '',
      slot: 'G4 01', name: 'Backstage 1', role: '무대', freq: 566700000, group: 'Aw+', ch: '1',
      batt: { pct: 80, min: null, type: '' }, rf: { a: null, b: null, active: null, q: null }, manual: true },
    { id: 'wisy-01', brand: 'Wisycom', model: 'MRK 980', proto: 'bridge', ip: '10.20.30.41',
      slot: 'WS 01', name: 'Camera 1', role: '촬영', freq: 634500000, group: 'BK', ch: '4',
      batt: { pct: 55, min: 168, type: 'LION' }, rf: { a: -68, b: -70, active: 'A', q: 3 }, interf: true },
    { id: 'mipro-01', brand: 'MIPRO', model: 'ACT-58', proto: 'bridge', ip: '10.20.30.51',
      slot: 'MP 01', name: 'MC Handheld 2', role: '진행', freq: 646250000, group: 'C', ch: '12',
      batt: { pct: 22, min: 66, type: 'Battery' }, rf: { a: -73, b: -75, active: 'A', q: 3 } },
    { id: 'akg-01', brand: 'AKG', model: 'DMS 800', proto: 'bridge', ip: '10.20.30.61',
      slot: 'AK 01', name: 'Choir 2', role: '합창', freq: 674100000, group: 'A', ch: '8',
      batt: { pct: 8, min: 22, type: 'Battery' }, rf: { a: -80, b: -78, active: 'B', q: 3 } },
    { id: 'jts-01', brand: 'JTS', model: 'UF-20', proto: 'bridge', ip: '10.20.30.71',
      slot: 'JT 01', name: 'Orchestra 1', role: '오케스트라', freq: 683750000, group: 'D', ch: '2',
      batt: { pct: null, min: null, type: '' }, rf: { a: -61, b: -63, active: 'A', q: 4 } }
  ];

  var DTV_PRESET = [15, 17, 20, 23, 27, 30, 34, 38, 41, 46, 50];

  function cloneDemo() {
    return DEMO.map(function (c, idx) {
      var o = JSON.parse(JSON.stringify(c));
      o.ord = idx;
      o.batt.known = o.batt.pct != null;
      o.a0 = o.rf.a; o.b0 = o.rf.b; o.drift = 0;
      o.link = o.offline ? 'offline' : 'ok';
      o.last = Date.now();
      o.hist = [];
      for (var i = 0; i < 60; i++) o.hist.push(bestRf(o));
      return o;
    });
  }

  function bestRf(c) {
    /* 송신기 꺼짐(NoLink) — 수신기에 잡히는 −105 dBm은 잡음이라 보여 주지 않는다 */
    if (c && c.nl) return null;
    if (c.rf.a != null && c.rf.b != null) return Math.max(c.rf.a, c.rf.b);
    if (c.rf.a != null) return c.rf.a;
    if (c.rf.b != null) return c.rf.b;
    return null;
  }
  /* ew G4 는 RF를 %로만 준다(dBm 없음). dBm 카드와 섞이지 않게 따로 읽는다. */
  function bestPct(c) {
    if (!c || c.nl) return null;
    if (c.rfPct != null) return c.rfPct;
    if (c.aPct != null && c.bPct != null) return Math.max(c.aPct, c.bPct);
    if (c.aPct != null) return c.aPct;
    if (c.bPct != null) return c.bPct;
    return null;
  }
  function rfOneText(c, k) {
    var v = k === 'a' ? c.rf.a : c.rf.b;
    if (v != null) return dbm(v);
    var p = k === 'a' ? c.aPct : c.bPct;
    return p == null ? '—' : p + '%';
  }
  function afText(c) {
    if (c.afL != null || c.afR != null) {
      return t('dAf') + ' L ' + (c.afL == null ? '—' : c.afL + '%') +
        ' · R ' + (c.afR == null ? '—' : c.afR + '%');
    }
    if (c.afPct != null) return t('dAf') + ' ' + c.afPct + '%' + (c.afPeak != null ? ' · PK ' + c.afPeak + '%' : '');
    return '';
  }
  function roleBadge(c) {
    if (c.kind !== 'IEM') return '';
    if (c.stereo === true) return t('stereoMode');
    if (c.stereo === false) return t('monoMode');
    return '';
  }

  /* ── 숫자 서식 ─────────────────────────────────────────── */
  function mhz(hz) { return (hz / 1e6).toFixed(3); }
  function mins(m) {
    if (m == null) return '—';
    var h = Math.floor(m / 60), mm = Math.round(m % 60);
    return h > 0 ? h + ':' + (mm < 10 ? '0' + mm : mm) : '0:' + (mm < 10 ? '0' + mm : mm);
  }
  function clock(ts) {
    var d = new Date(ts);
    function p(n) { return n < 10 ? '0' + n : '' + n; }
    return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }
  function dbm(v) { return v == null ? '—' : (v < 0 ? '−' + Math.abs(v) : '+' + v); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }
  function brandKey(b) {
    var s = String(b || '').toLowerCase();
    if (s.indexOf('shure') === 0) return 'shure';
    if (s.indexOf('sennheiser') === 0) return 'sennheiser';
    if (s.indexOf('wisycom') === 0) return 'wisycom';
    if (s.indexOf('mipro') === 0) return 'mipro';
    if (s.indexOf('akg') === 0) return 'akg';
    if (s.indexOf('jts') === 0) return 'jts';
    return s;
  }

  /* ── W Sound Plot 연동 ───────────────────────────────────
     W Sound Plot은 같은 주소(w-artsound-lab.github.io)의 브라우저 저장소에
     공연별 채널시트를 남깁니다.
       · sdt_projects_v1    : 공연 목록 (inputs[] = 입력, outputs[] = 출력)
       · sdt_active_proj_v1 : 지금 열어 둔 공연 id
       · wal_proj_touch_v1  : 마지막으로 손댄 공연 (id → 시각)
     그 공연의 무선 마이크(TX)와 인이어(IEM) 채널만 골라 모니터의 기본
     채널로 당겨옵니다. 주파수는 이 앱의 배정표(wrf_sheet_v1)에 같은 이름으로
     적혀 있으면 함께 가져옵니다.
     반대로 브리지에서 받은 실측값은 wrf_live_v1 에 남겨, W Sound Plot이
     채널 이름으로 이어 볼 수 있게 합니다. */
  var SP_IN = /(무선|wireless|\brf\b|skm|sk\s?6212|ulxd|qlxd|slxd|ad4|adx|axient|ur4d|ur2\b|ur1m|ew[\s\-]?dx|ew[\s\-]?d\b|ew\s?\d|ew[\s\-]?iem|sr\s?iem|em\s?6000|em\s?[35]00|sr\s?2050|psm|wisycom|mipro|act-?\d|atw-?|dms|handheld|bodypack|beltpack)/i;
  var SP_OUT = /(인이어|iem|in[\s\-]?ear|psm|ew[\s\-]?g4|ew[\s\-]?iem|sr\s?iem|sr\s?g4|sr\s?2050|p10t|p10r)/i;

  function normName(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, '').replace(/[\(\)\[\]\{\}\-_·.,/]/g, '');
  }

  function spBrandOf(brand, gear) {
    var b = String(brand || '').trim();
    if (b) {
      var bl = b.toLowerCase();
      if (bl.indexOf('shure') >= 0 || b === '슈어') return 'Shure';
      if (bl.indexOf('senn') >= 0 || b === '젠하이저') return 'Sennheiser';
      if (bl.indexOf('wisycom') >= 0) return 'Wisycom';
      if (bl.indexOf('mipro') >= 0) return 'MIPRO';
      if (bl.indexOf('audio') >= 0 || bl === 'at') return 'Audio-Technica';
      if (bl.indexOf('akg') >= 0) return 'AKG';
      if (bl.indexOf('jts') >= 0) return 'JTS';
      if (bl.indexOf('sony') >= 0) return 'Sony';
      if (bl.indexOf('lectro') >= 0) return 'Lectrosonics';
      if (bl.indexOf('line') >= 0) return 'Line 6';
      return b;
    }
    var g = String(gear || '').toLowerCase();
    if (/(ulxd|qlxd|slxd|axient|ad4|adx|psm|ur4d|ur2|ur1m|sm58|beta58)/.test(g)) return 'Shure';
    if (/(skm|sk\s?6212|ew[\s\-]?d|ew\s?[0-9]{3}|ew[\s\-]?iem|sr\s?iem|em\s?6000|em\s?[35]00|sr\s?2050)/.test(g)) return 'Sennheiser';
    if (/wisycom|mtk/.test(g)) return 'Wisycom';
    if (/mipro|act-?5/.test(g)) return 'MIPRO';
    if (/atw|audio-technica/.test(g)) return 'Audio-Technica';
    if (/\bakg\b|dms/.test(g)) return 'AKG';
    if (/(sony|dwz)/.test(g)) return 'Sony';
    return '';
  }

  /* 장비명에 브랜드가 이미 들어 있으면("Shure ULXD2") 카드에서 두 번 쓰지 않는다 */
  function spModelOf(brand, gear) {
    var g = String(gear || '').trim();
    if (!brand || !g) return g;
    var bl = String(brand).toLowerCase();
    if (g.toLowerCase().indexOf(bl) === 0) return g.slice(String(brand).length).replace(/^[\s\-·]+/, '') || g;
    return g;
  }

  function spBrandShort(b) {
    var s = String(b || '').trim();
    if (!s) return '';
    var map = { 'Sennheiser': 'Senn', 'Audio-Technica': 'AT', 'Wisycom': 'Wisy', 'Line 6': 'Line6', 'Lectrosonics': 'Lectro' };
    if (map[s]) return map[s];
    return s.length > 6 ? s.slice(0, 6) : s;
  }

  /* W Sound Plot이 저장해 둔 공연을 읽는다 — 없으면 null */
  function spRead() {
    var projects = lsJSON(K.spProj, null);
    if (!Array.isArray(projects) || !projects.length) return null;
    var id = '';
    try { id = localStorage.getItem(K.spActive) || ''; } catch (e) {}
    var proj = id ? projects.filter(function (p) { return p && p.id === id; })[0] : null;
    if (!proj) {
      var touch = lsJSON(K.spTouch, {}) || {};
      var cand = projects.filter(function (p) { return p && p.id; });
      cand.sort(function (a, b) { return (touch[b.id] || 0) - (touch[a.id] || 0); });
      proj = cand[0] || null;
    }
    return proj;
  }

  function spChannelOf(p, c, kind, idx) {
    var gear = String((c && (c.mic || c.gear)) || '').trim();
    var brand = spBrandOf(c && c.brand, gear);
    var no = (c && c.ch != null && c.ch !== '') ? c.ch : null;
    var nm = String((c && c.name) || '').trim();
    if (!nm) nm = (kind === 'IEM' ? 'IEM ' : 'CH ') + (no != null ? no : idx + 1);
    return {
      id: 'sp-' + (p.id || 'p') + '-' + (kind === 'IEM' ? 'o' : 'i') + '-' + (no != null ? no : 'x' + idx),
      brand: brand, model: spModelOf(brand, gear), kind: kind, no: no, slot: kind,
      name: nm, role: String((c && c.note) || '').trim(),
      freq: 0, group: '', ch: (no != null ? String(no) : ''),
      proto: 'W Sound Plot', ip: '',
      batt: { pct: null, min: null, type: '', known: false },
      rf: { a: null, b: null, active: null, q: null },
      interf: false, link: 'ok', last: 0, hist: [], a0: null, b0: null, drift: 0,
      sp: true, manual: false, offline: false
    };
  }

  /* 공연의 무선 채널만 골라낸다 — 유선 마이크·모니터(웨지)는 제외 */
  function spChannels(proj) {
    var out = [];
    if (!proj) return out;
    (proj.inputs || []).forEach(function (c, i) {
      if (!c) return;
      var probe = [c.name, c.mic, c.gear, c.brand, c.note, c.loc].join(' ');
      if (!c.wireless && !SP_IN.test(probe)) return;
      out.push(spChannelOf(proj, c, 'TX', i));
    });
    (proj.outputs || []).forEach(function (c, i) {
      if (!c) return;
      var probe = [c.name, c.gear, c.mic, c.note].join(' ');
      if (!c.iem && !SP_OUT.test(probe)) return;
      out.push(spChannelOf(proj, c, 'IEM', i));
    });
    return out;
  }

  /* 배정표에 같은 이름으로 적어 둔 주파수·그룹을 이어 붙인다 */
  function spMergeSaved(list) {
    var saved = lsJSON(K.sheet, null);
    if (!Array.isArray(saved)) return;
    list.forEach(function (c) {
      for (var i = 0; i < saved.length; i++) {
        var r = saved[i];
        if (!r || normName(r.name) !== normName(c.name)) continue;
        if (r.freq) c.freq = Math.round(Number(r.freq)) || 0;
        if (r.group) c.group = String(r.group);
        if (r.ch) c.ch = String(r.ch);
        break;
      }
    });
  }

  function spSheetRows() {
    return S.channels.map(function (c) {
      var grp = c.group || (c.kind === 'IEM' ? t('fmtOut') : t('fmtIn'));
      return {
        name: c.name, role: c.kind || c.role || '',
        freq: c.freq || 0, group: grp, ch: c.ch || '',
        model: [c.brand, c.model].filter(Boolean).join(' '), notes: ''
      };
    });
  }

  /* ── 변경 감지 ──────────────────────────────────────────
     연동한 공연의 무선 채널 목록을 지문(스냅샷)으로 남겨 두고, 다시 읽을 때
     추가 · 삭제 · 변경(이름 · 모델 · 브랜드 · TX/IEM 구분)을 가려낸다. */
  function spSnapOf(list) {
    return (list || []).map(function (c) {
      return {
        id: String(c.id || ''), name: String(c.name || ''),
        model: String(c.model || ''), brand: String(c.brand || ''),
        kind: String(c.kind || '')
      };
    });
  }

  function spDiff(oldList, newList) {
    var res = { add: [], chg: [], del: [] }, used = {}, newIds = {};
    (newList || []).forEach(function (x) { newIds[x.id] = 1; });
    (newList || []).forEach(function (x) {
      var o = null;
      for (var i = 0; i < oldList.length; i++) {
        if (oldList[i].id === x.id && !used[oldList[i].id]) { o = oldList[i]; break; }
      }
      if (!o) {
        /* 채널 번호 없이 순서가 바뀐 경우 — 같은 이름 · 구분이면 '변경'으로 본다 */
        for (var j = 0; j < oldList.length; j++) {
          var y = oldList[j];
          if (used[y.id] || newIds[y.id]) continue;
          if (y.kind === x.kind && normName(y.name) === normName(x.name)) { o = y; break; }
        }
        if (o) {
          used[o.id] = 1;
          if (o.name !== x.name || o.model !== x.model || o.brand !== x.brand || o.kind !== x.kind) res.chg.push({ a: o, b: x });
          return;
        }
        res.add.push(x); return;
      }
      used[o.id] = 1;
      if (o.name !== x.name || o.model !== x.model || o.brand !== x.brand || o.kind !== x.kind) res.chg.push({ a: o, b: x });
    });
    (oldList || []).forEach(function (y) {
      if (!used[y.id] && !newIds[y.id]) res.del.push(y);
    });
    res.n = res.add.length + res.chg.length + res.del.length;
    return res;
  }

  function spNoticePaint() {
    var box = document.getElementById('spNotice');
    if (!box) return;
    var d = S.spNotice;
    if (!d || !d.n) { box.hidden = true; return; }
    box.hidden = false;
    var ttl = document.getElementById('spNoticeTitle'), det = document.getElementById('spNoticeDetail');
    if (ttl) ttl.textContent = t('syncNoticeTitle');
    var parts = [];
    if (d.add.length) parts.push(t('syncNoticeAdd').replace('{n}', d.add.length));
    if (d.chg.length) parts.push(t('syncNoticeChg').replace('{n}', d.chg.length));
    if (d.del.length) parts.push(t('syncNoticeDel').replace('{n}', d.del.length));
    if (det) det.textContent = parts.join(' · ');
    var names = d.add.map(function (c) { return '＋' + c.name; })
      .concat(d.chg.map(function (p) { return '↻' + p.b.name; }))
      .concat(d.del.map(function (c) { return '－' + c.name; }));
    box.setAttribute('title', names.slice(0, 8).join(' / '));
    var x = document.getElementById('spNoticeClose');
    if (x) x.setAttribute('aria-label', t('syncNoticeClose'));
  }

  function spNoticeShow(diff) {
    S.spNotice = diff;
    spNoticePaint();
    clearTimeout(S.spNoticeTimer);
    if (diff && diff.n) {
      S.spNoticeTimer = setTimeout(function () {
        var box = document.getElementById('spNotice');
        if (box) box.hidden = true;
        S.spNotice = null;
      }, 12000);
    }
  }

  function spNoticeHide() {
    clearTimeout(S.spNoticeTimer);
    S.spNotice = null;
    S.spNoticeHiddenSig = S.spSig || '';
    var box = document.getElementById('spNotice');
    if (box) box.hidden = true;
  }

  function spPaint() {
    var box = document.getElementById('syncBox');
    if (!box) return;
    if (!S.sp) { box.hidden = true; return; }
    box.hidden = false;
    /* 무선 채널이 없으면 움직임을 멈추고 회색으로 — 살아 있는 연동과 구분 */
    box.classList.toggle('off', !(S.sp.n > 0));
    var ttl = document.getElementById('syncTitle'), nn = document.getElementById('syncN');
    if (ttl) ttl.textContent = S.sp.title || t('syncNoName');
    if (nn) nn.textContent = S.sp.n ? t('syncCh').replace('{n}', S.sp.n) : t('syncNone');
    var btn = document.getElementById('syncNow');
    if (btn) btn.setAttribute('aria-label', t('syncRefresh'));
  }

  /* 공연을 다시 읽어 채널을 맞춘다. force = 수동 새로고침
     추가 · 삭제 · 변경이 있으면 화면 위쪽에 안내를 띄운다. */
  function spSync(force) {
    var proj = spRead();
    var list = spChannels(proj);
    var snap = spSnapOf(list);
    var sig = proj ? [proj.id, proj.title || '', snap.length, snap.map(function (c) {
      return c.id + ':' + c.name + ':' + c.model + ':' + c.brand + ':' + c.kind;
    }).join(',')].join('|') : '';
    var prev = S.spSnap || null, prevId = S.spSnapId || '';
    S.sp = proj ? {
      id: proj.id, title: String(proj.title || '').trim(),
      venue: String(proj.venue || ''), date: String(proj.date || ''), n: list.length
    } : null;
    if (!force && sig === S.spSig) { spPaint(); return false; }
    S.spSig = sig;
    /* 같은 공연의 채널이 바뀌었을 때만 알린다 — 첫 연동 · 다른 공연으로 바뀐 것은 알리지 않는다 */
    if (prev && proj && prevId && prevId === proj.id) {
      var diff = spDiff(prev, snap);
      if (diff.n) spNoticeShow(diff);
    }
    S.spSnap = snap;
    S.spSnapId = proj ? String(proj.id || '') : '';
    if (!list.length) {
      S.spBase = null;
      if (!isLive()) S.channels = cloneDemo();
      spPaint();
      return true;
    }
    spMergeSaved(list);
    /* 시트 IN 순서를 카드 고정 순서로 (RF·경고와 무관) */
    list.forEach(function (c, i) { c.ord = i; });
    S.spBase = list;
    if (!isLive()) S.channels = JSON.parse(JSON.stringify(list));
    S.sheet = spSheetRows();
    /* 배정표도 이 공연 기준으로 맞춰 둔다 — W Sound Plot은 같은 이름의 배정표 행이 있어야
       실시간 RF·배터리(wrf_live_v1)를 그 행에 이어 보여 준다 */
    saveSheet();
    spPaint();
    S.liveSaved = 0;
    saveLive();
    return true;
  }

  /* 실측 RF·배터리 스냅샷 — W Sound Plot이 채널 이름으로 이어 읽는다
     (wrf_live_v1 = { at, source, channels:[{name, freq, rssi, battery}] })
     브리지 연결 중에는 실측값, 데모 신호일 때는 표시 예시가 들어가고,
     공연에서 당겨온 채널은 이름만 남겨 두어 W Sound Plot이 이어 볼 수 있게 한다. */
  function saveLive(force) {
    var now = Date.now();
    /* 실시간 값은 최대 0.7초에 한 번 저장한다 — 화면(W Sound Plot)이 늦게 따라오지 않게.
       마지막 값을 빠트리지 않도록 예약 저장을 함께 둔다. */
    if (!force && now - (S.liveSaved || 0) < 700) {
      if (!S.liveTimer) {
        S.liveTimer = setTimeout(function () { S.liveTimer = null; try { saveLive(true); } catch (e) {} }, 700);
      }
      return;
    }
    S.liveSaved = now;
    var live = isLive();
    var out = { at: now, source: live ? 'bridge' : (S.demo ? 'demo' : 'none'), channels: [] };
    S.channels.forEach(function (c) {
      var rssi = bestRf(c);
      var pct = (c.batt && c.batt.known) ? c.batt.pct : null;
      /* 값이 하나도 없는 수신기 채널은 뺀다 (공연 채널은 이름을 남긴다) */
      if (!live && !c.sp && rssi == null && pct == null) return;
      out.channels.push({
        name: c.name, freq: c.freq || 0, rssi: rssi, battery: pct,
        /* ew G4 — dBm 이 없는 채널은 RF %로 남긴다 (W Sound Plot이 이어 읽을 수 있게) */
        rfPct: bestPct(c), ac: !!c.ac, kind: c.kind || '',
        afL: c.afL == null ? null : c.afL, afR: c.afR == null ? null : c.afR,
        stereo: c.stereo == null ? null : c.stereo, rfMute: c.rfMute == null ? null : c.rfMute,
        min: (c.batt && c.batt.known) ? c.batt.minutes : null,
        /* W Sound Plot이 이름이 달라도 짝을 찾을 수 있게 매핑 정보까지 함께 남긴다 */
        sheetName: c.sp ? c.name : (c.bridgeName || ''),
        recvName: c.recvName || c.bridgeName || '',
        ch: (c.no != null && c.no !== '') ? String(c.no) : (c.ch || ''),
        slot: c.slotNo || null,
        bridgeId: c.bridgeId || c.id || '',
        txOff: !!c.nl, link: c.link || 'ok',
        model: c.model || '', brand: c.brand || '', kind: c.kind || '',
        demo: !live && !!S.demo
      });
    });
    /* 데모도 브리지도 아니면 지난 값을 남기지 않는다 */
    if (!live && !S.demo) out.channels = [];
    lsSet(K.live, JSON.stringify(out));
  }

  /* 브리지 채널을 공연 채널 위에 이름으로 얹는다 (없는 채널은 뒤에 붙임) */
  /* ── 시트 채널 ↔ 브리지 채널 짝 ─────────────────────────
     시트(W Sound Plot)의 채널과 브리지가 올려 주는 수신기 채널을 한 카드로 합친다.
     짝은 기기에 저장(wrf_channel_map)하고, 이름·브랜드·번호가 맞으면 자동으로 잡아 준다. */
  function mapLoad() {
    var m = lsJSON(K.map, null);
    return (m && typeof m === 'object' && !Array.isArray(m)) ? m : {};
  }
  function mapSave(m) {
    lsSet(K.map, JSON.stringify(m || {}));
  }
  function hiddenLoad() {
    var a = lsJSON(K.hidden, null);
    return Array.isArray(a) ? a : [];
  }
  function hiddenSave(a) {
    lsSet(K.hidden, JSON.stringify((a || []).slice(0, 200)));
  }
  function isHidden(c) { return hiddenLoad().indexOf(c.id) >= 0; }
  /* 이름 끝 번호 — 'UR4D+ WL 4' → 4, 'GUMI CH04' → 4 */
  function tailNumber(s) {
    var m = String(s || '').match(/(\d{1,3})\s*$/);
    return m ? parseInt(m[1], 10) : null;
  }
  function bridgeChannelNo(b) {
    /* 이름이 곧 모델명이면(EM 500 G4 · SR IEM G4) 그 안의 숫자를 채널 번호로 쓰지 않는다 */
    var nm = String(b.name || '');
    var nameIsModel = !!(b.model && normName(nm) === normName(b.model));
    var n = (nameIsModel ? null : tailNumber(nm));
    if (n == null) n = tailNumber(String(b.ch || ''));
    if (n != null) return n;
    var sl = String(b.slot || '').match(/(\d{1,3})/);
    return sl ? parseInt(sl[1], 10) : null;
  }
  function lastBridgeSnap() { return S.bridgeSnap || null; }

  /* ── 채널 정렬 기준 (v1.0.4) ────────────────────────────────
     카드 순서는 **시트(IN) 순서 → 수신기 등록 순서 → 슬롯 번호**로 고정한다.
     RF 세기·경고(초록↔빨강)가 바뀌어도 순서가 절대 뒤바뀌지 않게 한다. */
  function ordOf(c) {
    if (c && c.ord != null) return c.ord;
    return c && c.sp ? 500000 : 900000;
  }
  /* 수신기 하나의 순번 — 브리지 스냅샷에 처음 나타난 순서대로 한 번만 정해진다 */
  function devRank(devKey) {
    if (!devKey) return 99;
    if (S.devOrder[devKey] == null) {
      var n = 0, k;
      for (k in S.devOrder) if (Object.prototype.hasOwnProperty.call(S.devOrder, k)) n++;
      S.devOrder[devKey] = n;
    }
    return S.devOrder[devKey];
  }
  /* 수신기 채널 카드의 고정 순번 — 시트 카드(0번대) 뒤에 붙는다 */
  function bridgeOrd(id) {
    var devKey = String(id || '').replace(/:\d+$/, '');
    var slot = 0;
    var m = String(id || '').match(/:(\d+)$/);
    if (m) slot = Number(m[1]) || 0;
    return 100000 + devRank(devKey) * 1000 + slot;
  }
  /* 송신기 꺼짐 표시 — 배터리·RF를 비워 둔다(꺼진 송신기의 100%가 남지 않게) */
  function blankBatt(type) { return { pct: null, min: null, type: type || '', known: false }; }
  function autoPairScore(c, b) {
    var score = 0;
    if (normName(c.name) && normName(c.name) === normName(b.name)) score += 6;
    /* 시트 이름 끝 번호 == 브리지 채널 번호 (UR4D+ WL 4 ↔ GUMI CH04) */
    var cn = tailNumber(c.name);
    var bn = bridgeChannelNo(b);
    if (cn != null && bn != null && cn === bn) score += 4;
    /* 시트 채널 번호(IN 37) == 브리지 채널 번호 */
    if (c.no != null && c.no !== '' && bn != null && String(c.no) === String(bn)) score += 2;
    /* 브랜드가 같으면 한 표 더 */
    var cb = brandKey(c.brand), bb = brandKey(b.brand);
    if (cb && bb && cb === bb) score += 2;
    return score;
  }
  function mergeBridge(list) {
    if (!S.spBase) {
      /* 시트가 없으면 수신기 채널만 — 순서는 수신기·슬롯 기준으로 고정 */
      (list || []).forEach(function (b) {
        if (b.ord == null) b.ord = bridgeOrd(b.bridgeId || b.id);
      });
      return list;
    }
    var base = JSON.parse(JSON.stringify(S.spBase));
    var used = {};
    var map = mapLoad();
    var changed = false;

    /* 시트 채널은 IN 순서 그대로 — 이 순서가 카드 정렬의 기준이다 */
    base.forEach(function (c, i) { c.ord = i; });

    function bind(c, m) {
      c.freq = m.freq || c.freq;
      c.batt = m.nl ? blankBatt(m.batt && m.batt.type) : m.batt;
      c.rf = m.nl ? { a: null, b: null, active: null, q: null } : m.rf;
      c.link = m.link;
      c.proto = m.proto;
      c.ip = m.ip;
      c.model = c.model || m.model;
      c.brand = c.brand || m.brand;
      c.last = m.last;
      c.hist = m.hist || [];
      c.bridgeId = m.id;
      c.bridgeName = m.name;
      c.recvName = m.name;
      c.nl = !!m.nl;
      c.warns = m.warns || [];
      c.interf = !!m.interf;
      /* ew G4 — 스냅샷만으로도 카드가 완성되게 함께 복사한다 */
      c.ac = !!m.ac; c.kind = m.kind || c.kind;
      c.rfPct = m.rfPct; c.aPct = m.aPct; c.bPct = m.bPct;
      c.afPct = m.afPct; c.afPeak = m.afPeak; c.afL = m.afL; c.afR = m.afR;
      c.rfMute = m.rfMute; c.stereo = m.stereo; c.sensDb = m.sensDb;
    }

    /* 1) 사용자가 직접 정한 짝 */
    base.forEach(function (c) {
      var bid = map[c.id];
      if (!bid) return;
      var m = list.filter(function (x) { return x.id === bid && !used[x.id]; })[0];
      if (m) { used[m.id] = 1; bind(c, m); c.pairedByMap = true; }
    });
    /* 2) 이름이 정확히 같음 */
    base.forEach(function (c) {
      if (c.bridgeId) return;
      var m = list.filter(function (x) { return !used[x.id] && normName(x.name) === normName(c.name); })[0];
      if (m) { used[m.id] = 1; bind(c, m); }
    });
    /* 3) 이름 끝 번호·브랜드가 맞으면 자동 짝 (UR4D+ WL 4 ↔ GUMI CH04) */
    base.forEach(function (c) {
      if (c.bridgeId) return;
      var best = null, bestScore = 0;
      list.forEach(function (b) {
        if (used[b.id]) return;
        var sc = autoPairScore(c, b);
        if (sc > bestScore) { bestScore = sc; best = b; }
      });
      if (best && bestScore >= 4) {
        used[best.id] = 1; bind(c, best); c.autoPaired = true;
        map[c.id] = best.id; changed = true;
      }
    });
    /* 4) 주파수가 같으면 마지막으로 잇는다 */
    base.forEach(function (c) {
      if (c.bridgeId || !c.freq) return;
      var m = list.filter(function (x) { return !used[x.id] && x.freq && Math.abs(x.freq - c.freq) < 1000; })[0];
      if (m) { used[m.id] = 1; bind(c, m); }
    });
    if (changed) mapSave(map);
    /* 짝이 안 된 브리지 채널(안 쓰는 채널)은 뒤에 붙인다 — 수신기·슬롯 순서로 고정 */
    list.forEach(function (b) {
      if (used[b.id]) return;
      if (b.ord == null) b.ord = bridgeOrd(b.bridgeId || b.id);
      base.push(b);
    });
    return base;
  }

  /* ── 경고 판정 ─────────────────────────────────────────── */
  function statusOf(c) {
    var w = [], level = 0;
    if (c.link === 'offline') {
      return { cls: 's-offline', level: 3, items: [{ l: 'o', t: t('stOffline') }], rank: 0 };
    }
    /* 송신기 꺼짐(NoLink) — RF 장애가 아니라 대기다.
       빨간 경고·경고 필터에 잡지 않고 차분한 회색 '송신기 대기'로 보여 준다. */
    if (c.nl) {
      return { cls: 's-standby', level: 0, items: [{ l: 'n', t: t('stTxOff') }], rank: 0, standby: true };
    }
    if (c.link === 'stale') {
      w.push({ l: 'w', t: t('stStale') }); level = Math.max(level, 1);
    }
    if (c.batt && !c.batt.known && !c.sp && !c.ac) {
      w.push({ l: 'o', t: t('stNoBatt') });
    }
    if (c.batt && c.batt.known) {
      if (c.batt.pct <= 10 || (c.batt.min != null && c.batt.min <= 15)) {
        w.push({ l: 'd', t: t('warnBattDanger') + ' ' + c.batt.pct + '%' }); level = 2;
      } else if (c.batt.pct <= 20) {
        w.push({ l: 'w', t: t('warnBattWarn') + ' ' + c.batt.pct + '%' }); level = Math.max(level, 1);
      }
    }
    var b = bestRf(c);
    if (b != null) {
      if (b <= -85) { w.push({ l: 'd', t: t('warnRfDanger') + ' ' + dbm(b) }); level = 2; }
      else if (b <= -75) { w.push({ l: 'w', t: t('warnRfWarn') + ' ' + dbm(b) }); level = Math.max(level, 1); }
    } else {
      /* ew G4 — RF % 기준 (0%=0 dBµV · 100%=40 dBµV). dBm 처럼 보이지 않게 %로만 적는다 */
      var pp = bestPct(c);
      if (pp != null) {
        if (pp <= 20) { w.push({ l: 'd', t: t('warnRfDanger') + ' ' + pp + '%' }); level = 2; }
        else if (pp <= 35) { w.push({ l: 'w', t: t('warnRfWarn') + ' ' + pp + '%' }); level = Math.max(level, 1); }
      }
    }
    if (c.rf.a != null && c.rf.b != null && Math.abs(c.rf.a - c.rf.b) >= 12) {
      w.push({ l: 'w', t: t('warnImb') }); level = Math.max(level, 1);
    } else if (c.aPct != null && c.bPct != null && Math.abs(c.aPct - c.bPct) >= 20) {
      w.push({ l: 'w', t: t('warnImb') }); level = Math.max(level, 1);
    }
    if (c.rf.q != null && c.rf.q <= 2) {
      w.push({ l: 'w', t: t('warnQual') }); level = Math.max(level, 1);
    }
    if (c.interf) {
      w.push({ l: 'd', t: t('warnInterf') }); level = 2;
    }
    /* SR IEM G4 — RF Mute 는 '전파를 끊은' 실제 상태다 */
    if (c.rfMute === true) {
      w.push({ l: 'w', t: t('rfMute') }); level = Math.max(level, 1);
    }
    /* 기기가 보낸 경고 문자열(Msg) 중 화면에 보여 줄 것만 — 배터리는 % 기준으로 이미 판단한다 */
    (c.warns || []).forEach(function (x) {
      var sx = String(x);
      if (/AF[_ ]?Peak/i.test(sx)) { w.push({ l: 'w', t: t('warnAfPeak') }); level = Math.max(level, 1); }
      else if (/Low[_ ]?RF/i.test(sx)) { w.push({ l: 'w', t: t('warnRfWarn') }); level = Math.max(level, 1); }
      else if (/RF[_ ]?Mute/i.test(sx) && c.rfMute !== true) { w.push({ l: 'w', t: t('rfMute') }); level = Math.max(level, 1); }
      else if (/TX[_ ]?Mute|RX[_ ]?Mute/i.test(sx)) { w.push({ l: 'w', t: t('warnMute') }); level = Math.max(level, 1); }
    });
    if (c.hist && c.hist.length > 5) {
      var dips = 0;
      for (var hi = 1; hi < c.hist.length; hi++) {
        if (c.hist[hi] <= -85 && c.hist[hi - 1] > -85) dips++;
      }
      if (dips >= 3) { w.push({ l: 'w', t: t('warnDrop') }); level = Math.max(level, 1); }
    }
    /* 정상(녹색): 경고가 하나도 없고, RF를 실제로 수신하며, 배터리도 확인된 채널.
       RF를 받지 않는 수동 채널과 배터리를 알 수 없는 채널은 판단할 근거가 없으므로
       색 띠 없이 둡니다. */
    var healthy = level === 0 && c.link === 'ok' && (b != null || bestPct(c) != null) &&
      (c.ac ? c.rfMute !== true : !!(c.batt && c.batt.known));
    return {
      cls: level === 2 ? 's-danger' : (level === 1 ? 's-warn' : (healthy ? 's-ok' : '')),
      level: level, items: w, rank: level
    };
  }

  function filtered() {
    var list = S.channels.slice();
    if (S.filter === 'warn') list = list.filter(function (c) { return statusOf(c).level > 0; });
    /* 공연만 — 이번 공연 시트에 있거나 수신기와 짝지어진 채널만 남긴다 */
    if (S.filter === 'show') list = list.filter(function (c) { return !!(c.sp || c.bridgeId); });
    if (!S.showHidden) list = list.filter(function (c) { return !isHidden(c); });
    if (S.brand !== 'all') list = list.filter(function (c) { return brandKey(c.brand) === S.brand; });
    list.sort(function (a, b) {
      /* 고정 순서 — 시트 IN 순서 → 수신기 등록 순서 → 슬롯.
         RF·배터리 경고로 카드가 위아래로 튀지 않는다. */
      var d = ordOf(a) - ordOf(b);
      if (d !== 0) return d;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
    return list;
  }

  /* ── 배터리 막대 ───────────────────────────────────────── */
  function battBars(c, st) {
    if (!c.batt || !c.batt.known) return '<span class="bbar">' + '<i></i><i></i><i></i><i></i><i></i>' + '</span>';
    var n = Math.max(0, Math.min(5, Math.ceil(c.batt.pct / 20)));
    var cls = 'bbar' + (c.batt.pct <= 10 ? ' danger' : (c.batt.pct <= 20 ? ' warn' : (st && st.cls === 's-ok' ? ' ok' : '')));
    var out = '<span class="' + cls + '">';
    for (var i = 0; i < 5; i++) out += '<i' + (i < n ? ' class="f"' : '') + '></i>';
    return out + '</span>';
  }

  /* ── 카드 ──────────────────────────────────────────────── */
  /* 주파수를 모르는 공연 채널은 콘솔 채널 번호를 큰 글자로 보여 준다 */
  function freqCell(c) {
    if (c.freq > 0) {
      return {
        big: mhz(c.freq), unit: 'MHz',
        side: (c.group || c.ch) ? ((c.group || '—') + ' · ' + (c.ch || '—')) : ''
      };
    }
    if (c.no != null && c.no !== '') {
      return { big: (c.kind === 'IEM' ? t('fmtOut') : t('fmtIn')) + ' ' + c.no, unit: '', side: '' };
    }
    return { big: '—', unit: 'MHz', side: '' };
  }
  function gearLine(c) {
    return [c.brand, c.model].filter(Boolean).join(' ');
  }

  function cardHTML(c) {
    var st = statusOf(c), b = bestRf(c);
    var q = c.rf.q == null ? '—' : 'Q' + c.rf.q;
    var warn = st.items.map(function (i) { return '<span class="' + i.l + '">' + esc(i.t) + '</span>'; }).join('');
    var aTxt = rfOneText(c, 'a');
    var bTxt = rfOneText(c, 'b');
    var fc = freqCell(c), gl = gearLine(c);
    var af = afText(c);
    return '<button class="card ' + st.cls + '" data-id="' + esc(c.id) + '" type="button">' +
      '<span class="c-head"><span class="c-name">' + esc(c.name) + '</span>' +
      '<span class="c-role">' + esc(c.role || roleBadge(c)) + '</span>' +
      (c.manual ? '<span class="c-man">' + t('manualTag') + '</span>' : '') +
      (c.sp || c.kind ? '<span class="c-kind">' + esc(c.kind) + '</span>' : '<span class="c-slot">' + esc(c.slot) + '</span>') +
      (c.bridgeId && c.bridgeName && c.bridgeName !== c.name ? '<span class="c-recv">' + esc(c.bridgeName) + '</span>' : '') +
      '</span>' +
      '<span class="c-freq"><b data-f="freq">' + esc(fc.big) + '</b>' +
      (fc.unit ? '<span class="u">' + fc.unit + '</span>' : '') +
      (fc.side ? '<span class="g" data-f="grp">' + esc(fc.side) + '</span>' : '') + '</span>' +
      (c.sp && gl ? '<span class="c-gear">' + esc(gl) + '</span>' : '') +
      '<span class="c-batt">' + (c.ac
        ? '<span class="acp">' + t('acPower') + '</span><span class="p" data-f="pct">' +
          (c.rfMute === true ? t('rfMute') : t('rfOn')) + '</span>'
        : battBars(c, st) +
          '<span class="p" data-f="pct">' + (c.batt && c.batt.known ? c.batt.pct + '%' : '—') + '</span>' +
          '<span class="t" data-f="time">' + (c.batt && c.batt.known ? mins(c.batt.min) : '—') + '</span>') +
      '</span>' +
      ((c.rf.a != null || c.rf.b != null || c.rfPct != null || c.aPct != null)
        ? '<span class="c-rf">' +
          '<span' + (c.rf.active === 'A' ? ' class="act"' : '') + '>A <b data-f="rfa">' + aTxt + '</b></span>' +
          '<span' + (c.rf.active === 'B' ? ' class="act"' : '') + '>B <b data-f="rfb">' + bTxt + '</b></span>' +
          '<span class="q" data-f="q">' + (c.rfPct != null ? c.rfPct + '% · ' : '') + q + '</span></span>'
        : '') +
      (af ? '<span class="c-af" data-f="af">' + esc(af) + '</span>' : '') +
      '<span class="c-warn" data-f="warn">' + warn + '</span></button>';
  }

  /* ── 스트립 (WWB · WSM 스타일 세로 채널 스트립) ────────────
     폭을 최소로 줄인 세로 칸 하나에 상태 색 띠 · 채널명 · 세로 RF 미터 ·
     세로 배터리 미터 · 잔여 시간을 담습니다. 두 미터는 가로가 아니라
     아래에서 위로 차오르고, 정상 녹색 / 주의 주황 / 경고 빨강으로 읽힙니다. */
  function rfPct(c) {
    var b = bestRf(c);
    if (b != null) return Math.max(0, Math.min(100, Math.round((100 + b) * 2)));
    /* ew G4 — 기기가 주는 %를 그대로 쓴다 (dBm 을 만들지 않는다) */
    var p = bestPct(c);
    if (p == null) return null;
    return Math.max(0, Math.min(100, Math.round(p)));
  }
  /* 세로 스트립의 RF 값 — dBm 채널은 dBm, % 채널은 % */
  function rfMeterText(c) {
    var b = bestRf(c);
    if (b != null) return dbm(b);
    var p = bestPct(c);
    return p == null ? '—' : p + '%';
  }
  function rfMeterTone(c) {
    var b = bestRf(c);
    if (b != null) return rfTone(b);
    var p = bestPct(c);
    if (p == null) return 't-off';
    if (p <= 20) return 't-danger';
    if (p <= 35) return 't-warn';
    return 't-ok';
  }
  function rfTone(b) {
    if (b == null) return 't-off';
    if (b <= -85) return 't-danger';
    if (b <= -75) return 't-warn';
    return 't-ok';
  }
  function battTone(c) {
    if (!c.batt || !c.batt.known) return 't-off';
    if (c.batt.pct <= 10) return 't-danger';
    if (c.batt.pct <= 20) return 't-warn';
    return 't-ok';
  }
  function battSteps(c) {
    if (!c.batt || !c.batt.known) return 0;
    return Math.max(0, Math.min(5, Math.ceil(c.batt.pct / 20)));
  }
  function battTime(c) { return (c.batt && c.batt.known) ? mins(c.batt.min) : '—'; }

  function stripHTML(c) {
    var st = statusOf(c), p = rfPct(c), off = c.link === 'offline';
    var rt = off ? 't-off' : rfMeterTone(c);
    var bt = off ? 't-off' : battTone(c);
    var n = off ? 0 : battSteps(c);
    var cells = '';
    for (var i = 0; i < 5; i++) cells += '<i' + (i < n ? ' class="f ' + bt + '"' : '') + '></i>';
    var gl = gearLine(c);
    var ac = !!c.ac;
    var btTxt = ac ? (c.rfMute === true ? t('rfMute') : t('rfOn')) : (c.batt && c.batt.known ? c.batt.pct + '%' : '—');
    var btTone = ac ? (c.rfMute === true ? 't-warn' : 't-ok') : bt;
    /* SR IEM G4 는 수신 RF가 없으므로 빈 RF 미터 대신 AF L/R 미터를 세운다 */
    var meters = ac
      ? ('<span class="mcol"><span class="mk">L</span>' +
          '<span class="vtrk"><i class="t-ok" data-f="aflfill" style="height:' + (c.afL == null ? 0 : Math.max(0, Math.min(100, c.afL))) + '%"></i></span>' +
          '<b class="mval t-ok" data-f="afl">' + (c.afL == null ? '—' : c.afL + '%') + '</b></span>' +
        '<span class="mcol"><span class="mk">R</span>' +
          '<span class="vtrk"><i class="t-ok" data-f="afrfill" style="height:' + (c.afR == null ? 0 : Math.max(0, Math.min(100, c.afR))) + '%"></i></span>' +
          '<b class="mval t-ok" data-f="afr">' + (c.afR == null ? '—' : c.afR + '%') + '</b></span>')
      : ('<span class="mcol"><span class="mk">' + t('rfShort') + '</span>' +
          '<span class="vtrk"><i class="' + rt + '" data-f="rffill" style="height:' + (p == null ? 0 : p) + '%"></i></span>' +
          '<b class="mval ' + rt + '" data-f="rf">' + rfMeterText(c) + '</b></span>' +
        '<span class="mcol"><span class="mk">' + t('battShort') + '</span>' +
          '<span class="vbt" data-f="vbt">' + cells + '</span>' +
          '<b class="mval ' + bt + '" data-f="pct">' + (c.batt && c.batt.known ? c.batt.pct + '%' : '—') + '</b></span>');
    return '<button class="strip ' + st.cls + '" data-id="' + esc(c.id) + '" type="button">' +
      '<span class="s-name">' + esc(c.name) + '</span>' +
      (c.sp || c.kind ? '<span class="s-kind">' + esc(c.kind) + (c.sp && c.no != null && c.no !== '' ? ' ' + esc(c.no) : '') + '</span>' : '') +
      (c.sp && gl ? '<span class="s-gear" title="' + esc(gl) + '">' + esc(spBrandShort(c.brand) + (c.brand && c.model ? ' ' : '') + c.model) + '</span>' : '') +
      '<span class="s-meters">' + meters + '</span>' +
      '<span class="s-foot ' + btTone + '"><span class="s-k">' + (ac ? t('acShort') : t('battLeft')) + '</span>' +
      '<b data-f="time">' + (ac ? btTxt : battTime(c)) + '</b></span></button>';
  }

  function updateStrip(el, c) {
    var st = statusOf(c), p = rfPct(c), off = c.link === 'offline';
    var rt = off ? 't-off' : rfMeterTone(c);
    var bt = off ? 't-off' : battTone(c);
    el.className = 'strip ' + st.cls;
    var fill = el.querySelector('[data-f="rffill"]');
    if (fill) { fill.style.height = (p == null ? 0 : p) + '%'; fill.className = rt; }
    var rf = el.querySelector('[data-f="rf"]');
    if (rf) { rf.textContent = rfMeterText(c); rf.className = 'mval ' + rt; }
    var pc = el.querySelector('[data-f="pct"]');
    if (pc) {
      pc.textContent = (c.batt && c.batt.known ? c.batt.pct + '%' : '—');
      pc.className = 'mval ' + bt;
    }
    if (c.ac) {
      var al = el.querySelector('[data-f="afl"]');
      if (al) { al.textContent = c.afL == null ? '—' : c.afL + '%'; }
      var ar = el.querySelector('[data-f="afr"]');
      if (ar) { ar.textContent = c.afR == null ? '—' : c.afR + '%'; }
      var alf = el.querySelector('[data-f="aflfill"]');
      if (alf) alf.style.height = (c.afL == null ? 0 : Math.max(0, Math.min(100, c.afL))) + '%';
      var arf = el.querySelector('[data-f="afrfill"]');
      if (arf) arf.style.height = (c.afR == null ? 0 : Math.max(0, Math.min(100, c.afR))) + '%';
    }
    var tm = el.querySelector('[data-f="time"]');
    if (tm && !c.ac) tm.textContent = battTime(c);
    var vb = el.querySelector('[data-f="vbt"]');
    if (vb) {
      var n = off ? 0 : battSteps(c), cs = vb.children, ci;
      for (ci = 0; ci < cs.length; ci++) cs[ci].className = ci < n ? 'f ' + bt : '';
    }
    var ft = el.querySelector('.s-foot');
    if (ft) ft.className = 's-foot ' + (c.ac ? (c.rfMute === true ? 't-warn' : 't-ok') : bt);
    var pw = el.querySelector('[data-f="time"]');
    if (pw && c.ac) pw.textContent = c.rfMute === true ? t('rfMute') : t('rfOn');
  }

  function renderMonitor() {
    var grid = document.getElementById('grid');
    var list = filtered();
    var strip = S.view === 'strip';
    grid.className = 'grid' + (strip ? ' strip-mode' : '');
    grid.innerHTML = list.map(strip ? stripHTML : cardHTML).join('');
    var warnN = S.channels.filter(function (c) { return statusOf(c).level > 0; }).length;
    document.getElementById('warnCnt').textContent = warnN;
    document.getElementById('emptyMsg').hidden = list.length > 0;
    var hc = document.getElementById('hiddenChip');
    if (hc) {
      var hn = hiddenLoad().length;
      hc.hidden = !hn;
      var hb = document.getElementById('hiddenCnt');
      if (hb) hb.textContent = hn;
      hc.classList.toggle('on', !!S.showHidden);
    }
    var bl = document.getElementById('brandLabel');
    if (S.brand === 'all') bl.textContent = t('allBrand');
    else {
      var bc = S.channels.filter(function (c) { return brandKey(c.brand) === S.brand; })[0];
      bl.textContent = bc ? bc.brand : t('allBrand');
      if (!bc) S.brand = 'all';
    }
  }

  function updateCards() {
    var grid = document.getElementById('grid');
    filtered().forEach(function (c) {
      var el = grid.querySelector('[data-id="' + c.id + '"]');
      if (!el) return;
      var st = statusOf(c);
      if (S.view === 'strip') { updateStrip(el, c); return; }
      el.className = 'card ' + st.cls;
      var fc = freqCell(c);
      var f = el.querySelector('[data-f="freq"]'); if (f) f.textContent = fc.big;
      var g = el.querySelector('[data-f="grp"]'); if (g) g.textContent = fc.side;
      var p = el.querySelector('[data-f="pct"]');
      if (p) p.textContent = c.ac ? (c.rfMute === true ? t('rfMute') : t('rfOn'))
        : (c.batt && c.batt.known ? c.batt.pct + '%' : '—');
      var ra = el.querySelector('[data-f="rfa"]'); if (ra) ra.textContent = rfOneText(c, 'a');
      var rb = el.querySelector('[data-f="rfb"]'); if (rb) rb.textContent = rfOneText(c, 'b');
      var qq = el.querySelector('[data-f="q"]');
      if (qq) qq.textContent = (c.rfPct != null ? c.rfPct + '% · ' : '') + (c.rf.q == null ? '—' : 'Q' + c.rf.q);
      var af = el.querySelector('[data-f="af"]'); if (af) af.textContent = afText(c);
      var wb = el.querySelector('[data-f="warn"]');
      if (wb) wb.innerHTML = st.items.map(function (i) { return '<span class="' + i.l + '">' + esc(i.t) + '</span>'; }).join('');
      var tm = el.querySelector('[data-f="time"]');
      if (tm && !c.ac) tm.textContent = (c.batt && c.batt.known ? mins(c.batt.min) : '—');
      var w = el.querySelector('[data-f="warn"]');
      if (w) w.innerHTML = st.items.map(function (i) { return '<span class="' + i.l + '">' + esc(i.t) + '</span>'; }).join('');
      var bar = el.querySelector('.c-batt');
      if (bar) {
        var tmp = document.createElement('span');
        tmp.innerHTML = battBars(c, st);
        var old = bar.querySelector('.bbar');
        if (old) bar.replaceChild(tmp.firstChild, old);
      }
      var rf = el.querySelectorAll('.c-rf > span');
      if (rf.length === 3) {
        rf[0].className = c.rf.active === 'A' ? 'act' : '';
        rf[1].className = c.rf.active === 'B' ? 'act' : '';
        rf[0].innerHTML = 'A <b>' + (c.rf.a == null ? '—' : dbm(c.rf.a)) + '</b>';
        rf[1].innerHTML = 'B <b>' + (c.rf.b == null ? '—' : dbm(c.rf.b)) + '</b>';
      }
    });
    document.getElementById('warnCnt').textContent =
      S.channels.filter(function (c) { return statusOf(c).level > 0; }).length;
  }

  /* ── 연결 표시 ─────────────────────────────────────────── */
  function paintConn() {
    var chip = document.getElementById('connChip');
    var dot = chip.querySelector('.dot'), txt = document.getElementById('connText');
    if (S.bridgeState === 'live') { dot.className = 'dot'; txt.textContent = t('connLive'); }
    else if (S.bridgeState === 'cloud') {
      var fresh = relayFresh();
      dot.className = fresh ? 'dot' : 'dot warn';
      txt.textContent = t('connCloud') + (fresh ? '' : ' · ' + t('bridgeWait'));
    }
    else if (S.relayState === 'connecting') { dot.className = 'dot warn'; txt.textContent = t('bridgeTesting'); }
    else if (S.relayState === 'wait') { dot.className = 'dot warn'; txt.textContent = t('bridgeWait') + ' · ' + t('bridgeCloud'); }
    else if (S.bridgeState === 'off') { dot.className = 'dot off'; txt.textContent = t('connOff'); }
    else { dot.className = 'dot demo'; txt.textContent = t('connDemo') + (S.demo ? ' · ' + clock(Date.now()) : ''); }
    var bd = document.getElementById('bridgeDot');
    var bl = document.getElementById('bridgeLabel');
    if (bd) bd.style.background = S.bridgeState === 'live' ? 'var(--ok)' :
      (S.bridgeState === 'cloud' ? (relayFresh() ? 'var(--ok)' : 'var(--warn)') : 'var(--label3)');
    if (bl) bl.textContent = S.bridgeState === 'live' ? t('bridgeOn') :
      (S.bridgeState === 'cloud' ? t('bridgeCloud') : t('bridgeOff'));
  }

  /* ── 주파수 지도 ───────────────────────────────────────── */
  var BAND = [470, 698];
  function xOf(mhzv) { return 40 + (mhzv - BAND[0]) / (BAND[1] - BAND[0]) * 660; }
  function chRange(n) { return [470 + (n - 14) * 6, 470 + (n - 14) * 6 + 6]; }

  function renderMap() {
    var svg = document.getElementById('mapSvg');
    var h = '';
    // 눈금 (10 MHz 간격 숫자, 20 MHz 간격 눈금)
    for (var f = 470; f <= 690; f += 20) {
      var x = xOf(f);
      h += '<line x1="' + x + '" y1="150" x2="' + x + '" y2="158" stroke="currentColor" stroke-opacity=".35" stroke-width="1.4"/>';
      h += '<text x="' + x + '" y="177" font-size="17" fill="currentColor" fill-opacity=".5" text-anchor="middle">' + f + '</text>';
    }
    // DTV 블록
    S.dtv.forEach(function (n) {
      var r = chRange(n), x1 = xOf(r[0]), x2 = xOf(r[1]);
      h += '<rect x="' + x1 + '" y="98" width="' + Math.max(1.4, x2 - x1) + '" height="52" rx="2.5" ' +
        'fill="rgba(255,69,58,.26)" stroke="rgba(255,69,58,.55)" stroke-width="1"/>';
      if (x2 - x1 >= 12) {
        h += '<text x="' + ((x1 + x2) / 2) + '" y="130" font-size="15" font-weight="700" ' +
          'fill="currentColor" fill-opacity=".8" text-anchor="middle">' + n + '</text>';
      }
    });
    // 축
    h += '<line x1="40" y1="150" x2="700" y2="150" stroke="currentColor" stroke-opacity=".45" stroke-width="1.4"/>';
    var pts = S.channels.filter(function (c) {
      var m = c.freq / 1e6; return m >= BAND[0] && m <= BAND[1];
    }).sort(function (a, b) { return a.freq - b.freq; });
    var lastX = -999, lvl = 0;
    pts.forEach(function (c) {
      var x = xOf(c.freq / 1e6);
      if (x - lastX < 20) lvl = (lvl + 1) % 3; else lvl = 0;
      lastX = x;
      var y = 58 - lvl * 21;
      var conflict = dtvConflict(c.freq / 1e6);
      var col = conflict ? 'var(--danger)' : 'var(--accent)';
      h += '<g class="chdot" data-id="' + esc(c.id) + '" style="cursor:pointer">' +
        '<line x1="' + x + '" y1="' + (y + 7) + '" x2="' + x + '" y2="96" stroke="' + col + '" stroke-opacity=".45" stroke-width="1.5"/>' +
        '<circle cx="' + x + '" cy="' + y + '" r="18" fill="transparent"/>' +
        '<circle cx="' + x + '" cy="' + y + '" r="7" fill="var(--group)" stroke="' + col + '" stroke-width="3"/>' +
        '</g>';
    });
    svg.innerHTML = h;
    svg.onclick = function (e) {
      var g = e.target.closest ? e.target.closest('.chdot') : null;
      if (g) openDetail(g.getAttribute('data-id'));
    };

    // 방송 채널과 겹치는 우리 채널
    var conf = S.channels.filter(function (c) {
      var m = c.freq / 1e6; return m >= BAND[0] && m <= BAND[1] && dtvConflict(m);
    });
    var cl = document.getElementById('conflictList');
    var clHead = '<div class="drow" style="border-bottom:0;padding-bottom:4px"><span style="font-size:11px;font-weight:700;letter-spacing:.04em;color:var(--label2)">' + t('conflictTitle') + '</span><span class="fq" style="font-size:11px">' + conf.length + '</span></div>';
    if (!conf.length) {
      cl.innerHTML = clHead + '<div class="drow" style="color:var(--label2);font-size:12px">' + t('noConflict') + '</div>';
    } else {
      cl.innerHTML = clHead + conf.map(function (c) {
        return '<div class="drow"><span class="nm">' + esc(c.name) + '</span>' +
          '<span class="fq">' + mhz(c.freq) + '</span>' +
          '<span class="tag d">' + dtvConflict(c.freq / 1e6) + t('dtvUnit') + '</span></div>';
      }).join('');
    }

    var chips = document.getElementById('dtvChips');
    if (!S.dtv.length) {
      chips.innerHTML = '<span style="font-size:12px;color:var(--label2)">' + t('dtvNone') + '</span>';
    } else {
      chips.innerHTML = S.dtv.slice().sort(function (a, b) { return a - b; }).map(function (n) {
        return '<span class="chip" style="height:26px;font-size:11.5px;padding:0 9px">' + n + t('dtvUnit') +
          ' <button type="button" data-dtvdel="' + n + '" aria-label="' + n + '" style="color:var(--label2);font-weight:800">×</button></span>';
      }).join('');
    }
    document.getElementById('dtvCount').textContent = S.dtv.length + ' / 38';
    renderIMD();
  }

  function dtvConflict(mhzv) {
    for (var i = 0; i < S.dtv.length; i++) {
      var r = chRange(S.dtv[i]);
      if (mhzv >= r[0] && mhzv < r[1]) return S.dtv[i];
    }
    return null;
  }

  /* ── IMD (3차 · 5차 · 송신기 2대) ─────────────────────────
     2f1−f2 · 3f1−2f2 (송신기 2대 조합)만 계산한다. 3대 조합은
     현장에서 조합 수가 많아 이 프로토타입에서는 다루지 않는다(설명서 참조).
     결과는 생성물 나열이 아니라 "어느 채널이 위험한가" 로 보여 준다. */
  function imdChecks() {
    var chs = S.channels.filter(function (c) { return c.freq > 0 && !c.offline; });
    var best = {};
    var LIMIT = 1.0;
    for (var i = 0; i < chs.length; i++) {
      for (var j = 0; j < chs.length; j++) {
        if (i === j) continue;
        var fi = chs[i].freq / 1e6, fj = chs[j].freq / 1e6;
        var cases = [[2 * fi - fj, 3, '2f−f'], [3 * fi - 2 * fj, 5, '3f−2f']];
        for (var x = 0; x < cases.length; x++) {
          var prod = cases[x][0];
          if (prod < BAND[0] || prod > BAND[1]) continue;
          for (var k = 0; k < chs.length; k++) {
            if (k === i || k === j) continue;
            var d = Math.abs(chs[k].freq / 1e6 - prod);
            if (d > LIMIT) continue;
            var b = best[chs[k].id];
            if (!b || d < b.delta) {
              best[chs[k].id] = { delta: d, order: cases[x][1], product: prod, label: cases[x][2], c: chs[k] };
            }
          }
        }
      }
    }
    var rows = [];
    for (var key in best) {
      if (!Object.prototype.hasOwnProperty.call(best, key)) continue;
      var r = best[key];
      r.level = r.delta < 0.25 ? 2 : (r.delta < 0.70 ? 1 : 0);
      rows.push(r);
    }
    rows.sort(function (p, q) { return p.delta - q.delta; });
    return rows;
  }

  function renderIMD() {
    var rows = imdChecks();
    var d = rows.filter(function (x) { return x.level === 2; }).length;
    var w = rows.filter(function (x) { return x.level === 1; }).length;
    document.getElementById('imdSummary').innerHTML =
      '<span class="s d">' + t('imdDanger') + ' ' + d + '</span>' +
      '<span class="s w">' + t('imdWarn') + ' ' + w + '</span>' +
      '<span class="s ok">' + t('checkedCh') + ' ' + S.channels.filter(function (c) { return c.freq > 0; }).length + '</span>';
    var box = document.getElementById('imdList');
    var show = rows.filter(function (x) { return x.level > 0; });
    if (!show.length) {
      box.innerHTML = '<div class="drow" style="color:var(--label2)">' + t('imdNone') + '</div>';
      return;
    }
    box.innerHTML = show.slice(0, 10).map(function (x) {
      var cls = x.level === 2 ? 'd' : 'w';
      return '<div class="drow"><span class="tag n">' + (x.order === 3 ? t('third') : t('fifth')) + '</span>' +
        '<span class="nm">' + esc(x.c.name) + ' ' + mhz(x.c.freq) + '</span>' +
        '<span class="fq">' + x.label + ' ' + x.product.toFixed(3) + '</span>' +
        '<span class="tag ' + cls + '">' + x.delta.toFixed(2) + '</span></div>';
    }).join('');
  }

  /* ── 배정표 ───────────────────────────────────────────── */
  function renderSheet() {
    var box = document.getElementById('sheetBlock');
    if (!S.sheet.length) {
      box.innerHTML = '<div class="row" style="color:var(--label2);font-size:13px">' + t('emptySheet') + '</div>';
    } else {
      var rows = S.sheet.map(function (r, i) {
        return '<tr data-row="' + i + '" style="cursor:pointer">' +
          '<td><b>' + esc(r.name) + '</b><div class="rt" style="font-size:11px">' + esc(r.role || '') + '</div></td>' +
          '<td class="fq">' + (r.freq ? (r.freq / 1e6).toFixed(3) : '—') + '</td>' +
          '<td class="rt">' + esc((r.group || '—') + ' · ' + (r.ch || '—')) + '</td>' +
          '<td class="rt">' + esc(r.model || '') + '</td>' +
          '<td style="text-align:right"><button class="del" type="button" data-del="' + i + '">' + t('del') + '</button></td></tr>';
      }).join('');
      box.innerHTML = '<div class="scroll-x"><table class="tbl"><thead><tr>' +
        '<th>' + t('colName') + '</th><th>' + t('colFreq') + '</th><th>' + t('colGroup') + '</th>' +
        '<th>' + t('colModel') + '</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    }
    document.getElementById('prjTitle').placeholder = t('showName');
    document.getElementById('prjVenue').placeholder = t('showVenue');
    document.getElementById('prjTitle').value = S.project.title || '';
    document.getElementById('prjDate').value = S.project.date || '';
    document.getElementById('prjVenue').value = S.project.venue || '';
  }

  function sheetFromChannels() {
    S.sheet = S.channels.filter(function (c) { return !c.offline; }).map(function (c) {
      return { name: c.name, role: c.role, freq: c.freq, group: c.group, ch: c.ch, model: c.model, notes: '' };
    });
    saveSheet(); renderSheet(); toast(t('toastAdded'));
  }

  function saveSheet() { S.sheetSavedAt = Date.now(); lsSet(K.sheet, JSON.stringify(S.sheet)); shareTouch(); }
  function saveProject() { S.project.savedAt = Date.now(); lsSet(K.project, JSON.stringify(S.project)); shareTouch(); }
  /* 로그인해 두었다면 이 공연의 RF 배정표를 계정·참가자에게도 올린다 (shared/wal-share.js) */
  function shareTouch() { try { if (window.WALShare) WALShare.touch(); } catch (e) {} }

  /* ── CSV · JSON ────────────────────────────────────────── */
  function download(name, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }
  function csvEscape(v) {
    v = v == null ? '' : String(v);
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  function exportCSV() {
    var head = ['name', 'role', 'freq_mhz', 'group', 'channel', 'model', 'notes'];
    var lines = [head.join(',')];
    S.sheet.forEach(function (r) {
      lines.push([r.name, r.role, r.freq ? (r.freq / 1e6).toFixed(3) : '', r.group, r.ch, r.model, r.notes]
        .map(csvEscape).join(','));
    });
    download('w-rf-plot-sheet.csv', '\ufeff' + lines.join('\r\n'), 'text/csv;charset=utf-8');
    toast(t('toastExport'));
  }
  function exportJSON() {
    var obj = {
      type: 'w_artsound_project', app: 'w-rf-plot', version: '0.1',
      project: {
        title: S.project.title || '', date: S.project.date || '', venue: S.project.venue || '',
        rf: {
          bridges: [{ id: 'br1', name: 'bridge', host: S.bridge.ws || '', mode: 'offline' }],
          devices: uniqueDevices(),
          channels: S.channels.map(function (c, i) {
            return {
              id: c.id, vendor: brandKey(c.brand), model: c.model, ip: c.ip || '',
              slot: i + 1, name: c.name, role: c.role || '', freqHz: c.freq,
              group: c.group || '', channel: c.ch || '', notes: ''
            };
          }),
          sheet: S.sheet.map(function (r, i) {
            return { id: 'm' + (i + 1), name: r.name, role: r.role || '', freqHz: r.freq || 0,
              group: r.group || '', channel: r.ch || '', model: r.model || '',
              notes: r.notes || '', source: 'manual' };
          }),
          coordination: {
            band: BAND,
            dtvBlocked: S.dtv.slice().sort(function (a, b) { return a - b; }).map(chRange),
            checks: imdChecks().map(function (x) {
              return { kind: x.order === 3 ? 'imd3' : 'imd5', freqHz: Math.round(x.product * 1e6),
                nearHz: x.c.freq, deltaHz: Math.round(x.delta * 1e6),
                level: x.level === 2 ? 'danger' : (x.level === 1 ? 'warn' : 'ok') };
            })
          }
        }
      }
    };
    download('w-rf-plot.json', JSON.stringify(obj, null, 2), 'application/json');
    toast(t('toastExport'));
  }
  function uniqueDevices() {
    var seen = {}, out = [];
    S.channels.forEach(function (c) {
      var id = brandKey(c.brand) + ':' + (c.ip || c.model);
      if (seen[id]) return;
      seen[id] = 1;
      out.push({ id: id, vendor: brandKey(c.brand), model: c.model, ip: c.ip || '', slots: 4 });
    });
    return out;
  }

  function importFile(file) {
    var fr = new FileReader();
    fr.onload = function () {
      var text = String(fr.result || '');
      try {
        if (/^\s*[{[]/.test(text)) {
          var o = JSON.parse(text);
          var rf = (o.project && o.project.rf) || o.rf || o;
          var rows = rf.sheet || rf.channels || o.inputs || (o.project && o.project.sound && o.project.sound.inputs) || [];
          if (!rows.length) throw new Error('empty');
          S.sheet = rows.map(function (r) {
            return {
              name: r.name || r.label || '—', role: r.role || '',
              freq: r.freqHz ? Math.round(r.freqHz) : (r.freq ? Math.round(parseFloat(r.freq) * 1e6) : 0),
              group: r.group || '', ch: r.channel || r.ch || '', model: r.model || '',
              notes: r.notes || r.note || ''
            };
          });
          if (o.project) {
            S.project = { title: o.project.title || '', date: o.project.date || '', venue: o.project.venue || '' };
            saveProject();
          }
        } else {
          var lines = text.replace(/\r/g, '').split('\n').filter(function (l) { return l.trim(); });
          if (!lines.length) throw new Error('empty');
          var start = /name/i.test(lines[0]) ? 1 : 0;
          S.sheet = lines.slice(start).map(function (line) {
            var p = parseCSVLine(line);
            var mhzv = parseFloat(String(p[2] || p[1] || '').replace(/[^0-9.]/g, ''));
            return {
              name: (p[0] || '—').trim(), role: (p[1] && isNaN(parseFloat(p[1])) ? p[1] : '').trim(),
              freq: isNaN(mhzv) ? 0 : Math.round(mhzv * 1e6),
              group: (p[3] || '').trim(), ch: (p[4] || '').trim(),
              model: (p[5] || '').trim(), notes: (p[6] || '').trim()
            };
          });
        }
        saveSheet(); renderSheet(); toast(t('toastImported'));
      } catch (e) {
        toast(t('importFail'));
      }
    };
    fr.readAsText(file);
  }
  function parseCSVLine(line) {
    var out = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (q) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  }

  /* ── 모달 · 시트 ──────────────────────────────────────── */
  function closeModal() { document.getElementById('modalRoot').innerHTML = ''; }
  function modal(html) {
    var root = document.getElementById('modalRoot');
    root.innerHTML = '<div class="scrim" data-scrim="1"><div class="sheet" role="dialog" aria-modal="true">' +
      '<div class="grip"></div>' + html + '</div></div>';
    var scrim = root.querySelector('[data-scrim]');
    scrim.addEventListener('click', function (e) { if (e.target === scrim) closeModal(); });
    bindSheetGrip(root.querySelector('.sheet'), root.querySelector('.sheet .grip'), closeModal);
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

  function modalTitle(title) {
    return '<div class="sheet-ttl"><b>' + esc(title) + '</b>' +
      '<button class="x" type="button" data-close="1" aria-label="' + t('close') + '">' +
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M6 6l12 12"/><path d="M18 6L6 18"/></svg>' +
      '</button></div>';
  }

  /* 채널 상세 */
  /* 수신기(브리지) 채널 고르기 — 시트 채널 카드에서 짝을 정한다 */
  function recvPickerHTML(c) {
    if (!c.sp) return '';
    var live = S.channels.filter(function (x) { return !x.sp; });
    var rows = '';
    if (!live.length) {
      rows = '<p class="note" style="margin:2px 0 8px">' + esc(t('linkNone')) + '</p>';
    } else {
      rows = live.map(function (b) {
        var on = c.bridgeId === b.id;
        return '<button class="row act" type="button" data-pair="' + esc(c.id) + '" data-to="' + esc(b.id) + '">' +
          '<span class="lab">' + esc(b.name) + (on ? '' : '') +
          '<span class="sub">' + (b.freq ? mhz(b.freq) + ' MHz' : '—') + (b.ch ? ' · ' + esc(b.group || '') + ' ' + esc(b.ch) : '') + '</span></span>' +
          '<span class="val">' + (on ? '<b style="color:var(--accent)">' + esc(t('linkPaired')) + '</b>' : '›') + '</span></button>';
      }).join('');
    }
    return '<div class="sec-t" style="margin:10px 0 4px"><h2>' + esc(t('linkRecv')) + '</h2><span class="line"></span></div>' +
      '<div class="block" style="margin:0 0 8px;border:0">' + rows + '</div>';
  }
  function openDetail(id) {
    var c = S.channels.filter(function (x) { return x.id === id; })[0];
    if (!c) return;
    S.selected = id;
    paintDetail();
  }
  function paintDetail() {
    var c = S.channels.filter(function (x) { return x.id === S.selected; })[0];
    if (!c) { closeModal(); return; }
    var prev = document.querySelector('#modalRoot .sheet');
    var keepScroll = prev ? prev.scrollTop : 0;
    var st = statusOf(c);
    /* ew G4 처럼 dBm 이 없는 채널은 % 추이를 그린다 */
    var pctMode = bestRf(c) == null && bestPct(c) != null;
    var hist = (pctMode ? (c.histPct || []) : c.hist).filter(function (v) { return typeof v === 'number'; }).slice(-60);
    var pts = hist.map(function (v, i) {
      var x = 4 + i * (312 / 59);
      var y = pctMode ? (8 + (100 - Math.max(0, Math.min(100, v))) / 100 * 48)
        : (8 + (Math.max(-100, Math.min(-50, v)) + 50) / -50 * 48);
      return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }).join(' ');
    var wl = st.items.map(function (i) { return '<div class="wi ' + i.l + '">' + esc(i.t) + '</div>'; }).join('') ||
      '<div class="wi o">' + t('none') + '</div>';
    var q = c.rf.q == null ? '—' : c.rf.q + ' / 5';
    modal(
      modalTitle(c.name + ' · ' + c.slot) +
      '<div class="sheet-body">' +
      '<div class="det-big">' +
      '<div><div class="k">' + t('dFreq') + '</div><div class="v num">' +
      (c.freq > 0 ? mhz(c.freq) + ' <small>MHz</small>' : (c.no != null && c.no !== '' ? esc(c.kind) + ' ' + esc(c.no) : '—')) + '</div></div>' +
      '<div><div class="k">' + t('dBatt') + '</div><div class="v num">' +
      (c.ac ? esc(t('acPower')) + ' · ' + esc(c.rfMute === true ? t('rfMute') : t('rfOn'))
        : (c.batt.known ? c.batt.pct + '<small>%</small> ' + mins(c.batt.min) : '—')) + '</div></div>' +
      '<div><div class="k">' + t('dRf') + '</div><div class="v num">' +
      (bestRf(c) != null ? dbm(bestRf(c)) + ' <small>dBm</small>'
        : (bestPct(c) != null ? bestPct(c) + '<small>%</small>' : '—')) + '</div></div>' +
      '</div>' +
      ((hist.length || pctMode)
        ? '<div class="k" style="font-size:11px;font-weight:700;color:var(--label2);margin-top:4px">' + t('dTrend') + '</div>' +
          (hist.length ? '<svg class="spark" viewBox="0 0 320 56" preserveAspectRatio="none" role="img" aria-label="RF">' +
            '<line x1="0" y1="8" x2="320" y2="8" stroke="currentColor" stroke-opacity=".18" stroke-width=".8"/>' +
            '<line x1="0" y1="56" x2="320" y2="56" stroke="currentColor" stroke-opacity=".18" stroke-width=".8"/>' +
            '<text x="2" y="14" font-size="8" fill="currentColor" fill-opacity=".4">' + (pctMode ? '100' : '−50') + '</text>' +
            '<text x="2" y="53" font-size="8" fill="currentColor" fill-opacity=".4">' + (pctMode ? '0' : '−100') + '</text>' +
            '<path d="' + pts + '" fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>'
            : '')
        : '') +
      '<div class="wlist">' + wl + '</div>' +
      (c.manual ? '<p class="note">' + t('dManual') + '</p>' : '') +
      '<div class="kv"><span class="k">' + t('dRole') + '</span><span class="v">' + esc(c.role || '—') + '</span></div>' +
      '<div class="kv"><span class="k">' + t('dGroup') + '</span><span class="v">' + esc((c.group || '—') + ' · ' + (c.ch || '—')) + '</span></div>' +
      '<div class="kv"><span class="k">' + t('dDevice') + '</span><span class="v">' + esc(c.brand + ' ' + c.model) + '</span></div>' +
      '<div class="kv"><span class="k">' + t('dProto') + '</span><span class="v">' + esc(c.proto) + (c.ip ? ' · ' + esc(c.ip) : '') + '</span></div>' +
      ((c.rf.a != null || c.rf.b != null || c.aPct != null || c.bPct != null)
        ? '<div class="kv"><span class="k">' + t('dAntenna') + '</span><span class="v">A ' + rfOneText(c, 'a') + ' · B ' + rfOneText(c, 'b') + '</span></div>' : '') +
      (q !== '—' ? '<div class="kv"><span class="k">' + t('dQuality') + '</span><span class="v">' + q + '</span></div>' : '') +
      (c.afL != null || c.afR != null || c.afPct != null
        ? '<div class="kv"><span class="k">' + t('dAf') + '</span><span class="v">' +
          (c.afL != null || c.afR != null
            ? 'L ' + (c.afL == null ? '—' : c.afL + '%') + ' · R ' + (c.afR == null ? '—' : c.afR + '%')
            : c.afPct + '%' + (c.afPeak != null ? ' · PK ' + c.afPeak + '%' : '')) + '</span></div>' : '') +
      (c.stereo != null ? '<div class="kv"><span class="k">' + t('dMode') + '</span><span class="v">' +
        (c.stereo ? t('stereoMode') : t('monoMode')) + '</span></div>' : '') +
      (c.sensDb != null ? '<div class="kv"><span class="k">' + t('dSens') + '</span><span class="v">' + c.sensDb + ' dB</span></div>' : '') +
      '<div class="kv"><span class="k">' + t('dLast') + '</span><span class="v num">' + (c.last ? clock(c.last) : '—') + '</span></div>' +
      recvPickerHTML(c) +
      '<div class="btn-row" style="border-top:0;padding:10px 0 4px">' +
      (c.bridgeId ? '<button class="btn small" type="button" data-unpair="' + esc(c.id) + '">' + t('linkUnpair') + '</button>' : '') +
      '<button class="btn small" type="button" data-hide="' + esc(c.id) + '">' + t('hideCh') + '</button>' +
      '<button class="btn small" type="button" data-tosheet="' + esc(c.id) + '">' + t('toSheet') + '</button>' +
      '<button class="btn small" type="button" data-close="1">' + t('close') + '</button>' +
      '</div></div>'
    );
    var now = document.querySelector('#modalRoot .sheet');
    if (now && keepScroll) now.scrollTop = keepScroll;
  }

  /* 메뉴 */
  function openMenu() {
    modal(
      modalTitle(t('menuTitle')) +
      '<div class="block" style="margin:0 12px 14px">' +
      '<button class="row act" type="button" data-menu="bridge"><span class="lab">' + t('menuBridge') + '</span><span class="val">›</span></button>' +
      '<button class="row act" type="button" data-menu="demo"><span class="lab">' + t('menuDemo') +
      '<span class="sub">' + t('menuDemoSub') + '</span></span><span class="val"><b>' + (S.demo ? 'ON' : 'OFF') + '</b></span></button>' +
      '<button class="row act" type="button" data-menu="install"><span class="lab">' + t('menuInstall') + '</span><span class="val">›</span></button>' +
      '<a class="row act" href="guide.html"><span class="lab">' + t('menuGuide') + '</span><span class="val">›</span></a>' +
      '<button class="row act" type="button" data-menu="reset"><span class="lab" style="color:var(--danger)">' + t('menuReset') + '</span></button>' +
      '</div>' +
      '<div class="sheet-body"><p class="note">W RF Plot v0.1 · prototype<br>© <a class="wal-link" href="https://w-artsound-lab.github.io/" title="W ArtSound Lab">W ArtSound Lab</a></p></div>'
    );
  }

  function openBridge() {
    modal(
      modalTitle(t('bridgeTitle')) +
      '<div class="sheet-body">' +
      /* 클라우드 중계 — 아이패드·폰 정식 앱은 이 코드 하나로 붙는다 */
      '<div class="block" style="margin-bottom:12px">' +
      '<div class="field"><label>' + t('bridgeCode') + '</label>' +
      '<input id="bCode" placeholder="' + t('bridgeCodePh') + '" autocapitalize="characters" autocomplete="off" value="' + esc(relayCode()) + '" /></div>' +
      '<p class="note" id="bRelayMsg">' + relayMsgText() + '</p>' +
      '<div class="btn-row" style="border-top:0;padding:8px 0 0">' +
      '<button class="btn small primary" type="button" data-relay="connect">' + t('bridgeConnect') + '</button>' +
      (relayCode() ? '<button class="btn small" type="button" data-relay="disconnect">' + t('bridgeDisconnect') + '</button>' : '') +
      '</div></div>' +
      /* 같은 Wi-Fi · PC에서 브리지를 직접 돌릴 때 (예전 방식) */
      '<details style="margin:0 0 12px"><summary>' + t('bridgeDirect') + '</summary>' +
      '<div class="block" style="margin-top:10px">' +
      '<div class="field"><label>' + t('bridgeWs') + '</label><input id="bWs" placeholder="ws://192.168.0.10:8787/ws" value="' + esc(S.bridge.ws || '') + '" /></div>' +
      '<div class="field"><label>' + t('bridgeHttp') + '</label><input id="bHttp" placeholder="https://192.168.0.10" value="' + esc(S.bridge.http || '') + '" /></div>' +
      '<div class="btn-row" style="border-top:0;padding:8px 0 0">' +
      '<button class="btn small" type="button" data-bridge="test">' + t('bridgeTest') + '</button>' +
      '<button class="btn small" type="button" data-bridge="save">' + t('bridgeSave') + '</button>' +
      '</div></div></details>' +
      '<div class="block" style="margin-bottom:12px">' +
      '<button class="row act" type="button" data-demo="1"><span class="lab">' + t('menuDemo') +
      '<span class="sub">' + t('menuDemoSub') + '</span></span>' +
      '<span class="val"><b id="demoState">' + (S.demo ? 'ON' : 'OFF') + '</b></span></button>' +
      '</div>' +
      '<div class="btn-row" style="border-top:0;padding:0 0 6px">' +
      '<button class="btn small" type="button" data-close="1">' + t('close') + '</button>' +
      '</div></div>'
    );
  }

  function openInstall() {
    var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    modal(
      modalTitle(t('installTitle')) +
      '<div class="inst">' +
      (standalone ? '<p>' + t('installDone') + '</p>' :
        '<p>' + t('installIos') + '</p><p>' + t('installAndroid') + '</p>') +
      '</div>' +
      '<div class="sheet-body"><div class="btn-row" style="border-top:0;padding:12px 0 4px">' +
      (S.installPrompt ? '<button class="btn small primary" type="button" data-install="1">' + t('installTitle') + '</button>' : '') +
      '<button class="btn small" type="button" data-close="1">' + t('close') + '</button></div></div>'
    );
  }

  /* DTV 추가 */
  function openDtvAdd() {
    modal(
      modalTitle(t('dtvAddTitle')) +
      '<div class="sheet-body">' +
      '<p class="note">' + t('dtvAddHint') + '</p>' +
      '<div class="block" style="margin-bottom:10px"><div class="field"><label>ch</label>' +
      '<input id="dtvNum" type="number" min="14" max="51" inputmode="numeric" placeholder="14–51" /></div></div>' +
      '<div class="btn-row" style="border-top:0;padding:0 0 6px">' +
      '<button class="btn small primary" type="button" data-dtvadd="1">' + t('add') + '</button>' +
      '<button class="btn small" type="button" data-close="1">' + t('cancel') + '</button>' +
      '</div></div>'
    );
  }

  /* 배정표 행 편집 */
  function openRow(i) {
    var r = i == null ? { name: '', role: '', freq: 0, group: '', ch: '', model: '', notes: '' } : S.sheet[i];
    modal(
      modalTitle(t('sheetFormTitle')) +
      '<div class="sheet-body">' +
      '<div class="block" style="margin-bottom:10px">' +
      '<div class="field"><label>' + t('fName') + '</label><input id="rName" value="' + esc(r.name) + '" /></div>' +
      '<div class="field"><label>' + t('fRole') + '</label><input id="rRole" value="' + esc(r.role || '') + '" /></div>' +
      '<div class="field"><label>' + t('fFreq') + '</label><input id="rFreq" inputmode="decimal" value="' + (r.freq ? (r.freq / 1e6).toFixed(3) : '') + '" /></div>' +
      '<div class="field"><label>' + t('fGroup') + '</label><input id="rGroup" value="' + esc(r.group || '') + '" /></div>' +
      '<div class="field"><label>' + t('fCh') + '</label><input id="rCh" value="' + esc(r.ch || '') + '" /></div>' +
      '<div class="field"><label>' + t('fModel') + '</label><input id="rModel" value="' + esc(r.model || '') + '" /></div>' +
      '<div class="field"><label>' + t('fNotes') + '</label><input id="rNotes" value="' + esc(r.notes || '') + '" /></div>' +
      '</div>' +
      '<div class="btn-row" style="border-top:0;padding:0 0 6px">' +
      '<button class="btn small primary" type="button" data-rowsave="' + (i == null ? 'new' : i) + '">' + t('save') + '</button>' +
      (i == null ? '' : '<button class="btn small danger" type="button" data-rowdel="' + i + '">' + t('del') + '</button>') +
      '<button class="btn small" type="button" data-close="1">' + t('cancel') + '</button>' +
      '</div></div>'
    );
  }

  /* ── 클라우드 중계 (아이패드·폰 정식 앱) ───────────────────
     https 앱에서는 ws://사설IP 가 Mixed Content 로 막히고, 같은 Wi-Fi가 아니면 브리지에 닿지도 않는다.
     그래서 브리지가 wal-license-server 로 올린 값을 wss://…/api/rf-relay/<코드>/ws 로 받는다.
     받은 프레임은 직결과 똑같이 handleFrame 으로 넘겨 카드·깜빡임·wrf_live_v1 저장이 그대로 동작한다. */
  var RELAY_BASE = 'https://wal-license-api.gumiartsound.workers.dev';
  var RELAY_STALE_MS = 8000;
  var RELAY_TRY_MS = 5000;

  function isLive() { return S.bridgeState === 'live' || S.bridgeState === 'cloud'; }
  function relayCode() {
    var c = String((S.relay && S.relay.code) || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
    return c.length >= 4 && c.length <= 20 ? c : '';
  }
  function relayWss(code) { return RELAY_BASE.replace('https://', 'wss://') + '/api/rf-relay/' + encodeURIComponent(code) + '/ws'; }
  function relayLatestUrl(code) { return RELAY_BASE + '/api/rf-relay/' + encodeURIComponent(code) + '/latest'; }
  function relayFresh() { return !!S.relayLastAt && (Date.now() - S.relayLastAt) < RELAY_STALE_MS; }
  /* 로그인한 공연 코드(WALShare) — W Sound Plot에서 이 공연을 연 사람과 같은 코드 */
  function relayFromShowCode() {
    try {
      if (window.WALShare && WALShare.showCode) {
        var c = String(WALShare.showCode() || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
        if (c.length >= 6 && c.length <= 20) return c;
      }
    } catch (e) {}
    return '';
  }
  function relaySave() { lsSet(K.relay, JSON.stringify({ code: (S.relay && S.relay.code) || '' })); }

  /* 지금 연 공연의 공유 코드(W Sound Plot) — 감독이 브리지의 [공연 코드 연동]에 같은 코드를 넣으면
     로그인 없이도 RF 아이콘을 눌러 들어온 기기가 자동으로 붙는다 */
  function relayFromProject() {
    try {
      var p = spRead();
      var raw = p && p.share ? (p.share.id || p.share.code) : (p && (p.showCode || p.showKey));
      var c = String(raw || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
      if (c.length >= 4 && c.length <= 20) return c;
    } catch (e) {}
    return '';
  }

  /* 주소로 받은 코드에 값이 없으면 이전에 되던 코드로 되돌아간다 (한 번만) */
  function relayFallback() {
    var alt = String(S.relayAlt || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (!alt || alt === relayCode()) return false;
    S.relayAlt = '';
    S.relay = { code: alt };
    S.relaySeq = 0;
    relaySave();
    relayConnect(true);
    return true;
  }

  function relayPingStart() {
    if (S.relayPing) return;
    S.relayPing = setInterval(function () {
      try { if (S.relayWs && S.relayWs.readyState === 1) S.relayWs.send(JSON.stringify({ type: 'ping' })); } catch (e) {}
    }, 15000);
  }
  function relayWatchStart() {
    if (S.relayWatch) return;
    S.relayWatch = setInterval(function () { if (S.bridgeState === 'cloud') paintConn(); }, 1000);
  }

  function relayPollStop() {
    if (S.relayPoll) clearInterval(S.relayPoll);
    S.relayPoll = null;
  }

  /* WebSocket 이 막히는 망(학교·회사·일부 LTE)에서도 값이 오도록 1.2초 가벼운 폴링을 함께 둔다 */
  function relayPollStart() {
    var code = relayCode();
    if (!code || S.relayPoll) return;
    S.relayPoll = setInterval(function () {
      if (S.relayWs && S.relayWs.readyState === 1) return;
      fetch(relayLatestUrl(code) + (S.relaySeq ? '?seq=' + S.relaySeq : ''), { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || j.ok === false) {
            if (j && j.code === 'relay_empty') {
              if (relayFallback()) return;
              S.relayState = 'wait'; paintConn(); paintRelayMsg();
            }
            return;
          }
          if (j.seq) S.relaySeq = j.seq;
          S.relayState = 'live';
          S.relayLastAt = Date.now() - (Number(j.ageMs) || 0);
          if (S.bridgeState !== 'cloud') { S.bridgeState = 'cloud'; setBridge('cloud'); }
          if (!j.unchanged && j.frame) handleFrame(JSON.stringify(j.frame));
          paintConn(); paintRelayMsg();
        }).catch(function () {});
    }, 1200);
  }

  function relayClose(all) {
    if (S.relayRetryTimer) { clearTimeout(S.relayRetryTimer); S.relayRetryTimer = null; }
    var ws = S.relayWs;
    S.relayWs = null;
    if (ws) { try { ws.close(); } catch (e) {} }
    if (all) {
      relayPollStop();
      if (S.relayPing) { clearInterval(S.relayPing); S.relayPing = null; }
      if (S.relayWatch) { clearInterval(S.relayWatch); S.relayWatch = null; }
      S.relayState = 'off';
      S.relayLastAt = 0;
      S.relaySeq = 0;
    }
  }

  function relayRetryLater() {
    if (S.relayRetryTimer || !relayCode()) return;
    var delay = Math.min(2000 * Math.pow(2, Math.min(S.relayTries, 3)), 15000);
    S.relayRetryTimer = setTimeout(function () {
      S.relayRetryTimer = null;
      if (!relayCode() || S.relayWs) return;
      relayConnect(true);
    }, delay);
  }

  function relayConnect(silent) {
    var code = relayCode();
    if (!code) { if (!silent) toast(t('bridgeNoUrl')); return false; }
    relayClose(true);
    S.relayState = 'connecting';
    paintConn(); paintRelayMsg();
    var ws = null;
    try { ws = new WebSocket(relayWss(code)); } catch (e) { ws = null; }
    if (!ws) {
      S.relayState = 'error'; S.relayTries++;
      paintConn(); paintRelayMsg(); relayPollStart(); relayRetryLater();
      return false;
    }
    S.relayWs = ws;
    var opened = false;
    var timer = setTimeout(function () {
      if (opened || S.relayWs !== ws) return;
      S.relayState = 'error'; S.relayTries++;
      paintConn(); paintRelayMsg();
      try { ws.close(); } catch (e) {}
      if (!S.relayLastAt && relayFallback()) return;
      relayPollStart();
    }, RELAY_TRY_MS);

    ws.onopen = function () {
      opened = true; clearTimeout(timer);
      S.relayTries = 0;
      S.relayState = 'wait';          /* 값이 처음 올 때까지는 '연결됨'이라고 하지 않는다 */
      paintConn(); paintRelayMsg();
      relayPingStart(); relayPollStop(); relayWatchStart();
      /* 소켓은 열렸는데 3.5초 안에 값이 없으면 → 이전에 되던 코드로, 그것도 없으면 대기로 표시 */
      var waitFirst = setTimeout(function () {
        if (S.relayLastAt) return;
        if (relayFallback()) return;
        paintConn(); paintRelayMsg();
      }, 3500);
      ws._waitFirst = waitFirst;
    };
    ws.onmessage = function (ev) {
      var had = !!S.relayLastAt;
      var d = null;
      try { d = JSON.parse(ev.data); } catch (e) { d = null; }
      if (ws._waitFirst) { clearTimeout(ws._waitFirst); ws._waitFirst = 0; }
      if (!d || !Array.isArray(d.channels)) return;   /* relay-empty · pong 등 */
      S.relayLastAt = Date.now();
      S.relayState = 'live';
      if (S.bridgeState !== 'cloud') { S.bridgeState = 'cloud'; setBridge('cloud'); }
      handleFrame(ev.data);
      if (!had) { paintRelayMsg(); if (!silent) toast(t('bridgeCloudOn')); }
      paintConn();
    };
    ws.onerror = function () {};
    ws.onclose = function () {
      clearTimeout(timer);
      if (S.relayWs !== ws) return;      /* 우리가 닫은 것은 무시 */
      S.relayWs = null;
      S.relayState = S.relayLastAt ? 'wait' : 'error';
      if (S.bridgeState === 'cloud') S.bridgeState = S.demo ? 'demo' : 'off';
      paintConn(); paintRelayMsg();
      if (!S.relayLastAt && relayFallback()) return;
      relayPollStart();
      relayRetryLater();
    };
    return true;
  }

  /* 이 페이지를 내준 브리지의 같은 오리진 WebSocket (http://192.168.x.x:8765/w-rf-plot/) */
  function sameOriginWs() {
    try {
      if (location.protocol !== 'http:' && location.protocol !== 'https:') return '';
      if (location.port !== '8765' && location.port !== '8787') return '';
      return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
    } catch (e) { return ''; }
  }

  /* 직결 시도 — 2.5초 안에 열리지 않으면 다음 후보로 넘긴다 */
  function tryDirect(url, cb) {
    var done = false, ws = null;
    try { ws = new WebSocket(url); } catch (e) { cb(false); return; }
    var timer = setTimeout(function () {
      if (done) return; done = true;
      try { ws.close(); } catch (e) {}
      cb(false);
    }, 2500);
    ws.onopen = function () {
      if (done) return; done = true; clearTimeout(timer);
      S.ws = ws;
      S.bridgeState = 'live';
      setBridge('live');
      paintConn();
      ws.onmessage = function (ev) { handleFrame(ev.data); };
      ws.onclose = function () {
        if (S.ws !== ws) return;
        S.ws = null;
        if (S.bridgeState === 'live') {
          S.bridgeState = S.demo ? 'demo' : 'off';
          setBridge(S.bridgeState, t('bridgeFail'));
        }
        if (relayCode()) relayConnect(true);   /* 직결이 끊기면 중계로 넘어간다 */
      };
      cb(true);
    };
    ws.onerror = function () { if (done) return; done = true; clearTimeout(timer); cb(false); };
  }

  /* 연결 순서: 저장한 직접 주소 → 이 페이지를 내준 브리지 → 127.0.0.1:8765 → 클라우드 중계 */
  function autoConnect() {
    var cands = [];
    var so = sameOriginWs();
    if (S.bridge.ws) cands.push(S.bridge.ws);
    if (so && cands.indexOf(so) < 0) cands.push(so);
    if (location.protocol === 'http:' && cands.indexOf('ws://127.0.0.1:8765/ws') < 0) cands.push('ws://127.0.0.1:8765/ws');
    function next(i) {
      if (i >= cands.length) { if (relayCode()) relayConnect(true); return; }
      tryDirect(cands[i], function (ok) { if (!ok) next(i + 1); });
    }
    next(0);
  }

  /* ── 브리지 -------------------------------------------------- */
  function setBridge(state, msg) {
    S.bridgeState = state;
    paintConn();
    /* 브리지가 끊기면 실측 스냅샷을 비워 W Sound Plot에 지난 값이 남지 않게 한다 */
    if (!isLive()) { S.liveSaved = 0; saveLive(); }
    var b = document.getElementById('banner');
    if (state === 'off' && msg) {
      b.hidden = false;
      b.textContent = msg;
      b.style.color = 'var(--danger)';
    } else if (isLive()) {
      b.hidden = true;
    }
  }

  /* 브리지 연결 시트의 안내문 — 지금 중계 상태를 한 줄로 */
  function relayMsgText() {
    if (!relayCode()) return t('bridgeHint');
    if (S.relayState === 'live' && relayFresh()) return t('bridgeCloudOn');
    if (S.relayState === 'live') return t('bridgeCloudWait');
    if (S.relayState === 'connecting') return t('bridgeTesting') + ' …';
    if (S.relayState === 'error') return t('bridgeCloudFail');
    return t('bridgeCloudWait');
  }
  function paintRelayMsg() {
    var el = document.getElementById('bRelayMsg');
    if (el) el.textContent = relayMsgText();
    var inp = document.getElementById('bCode');
    if (inp && document.activeElement !== inp && relayCode()) inp.value = relayCode();
  }

  function relayApplyFromSheet() {
    var inp = document.getElementById('bCode');
    var raw = String((inp && inp.value) || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
    if (raw.length < 4) { toast(t('bridgeNoUrl')); if (inp) inp.focus(); return; }
    S.relay = { code: raw };
    relaySave();
    S.relaySeq = 0;
    toast(t('bridgeCodeSaved'));
    relayConnect();
  }

  function testBridge() {
    var wsEl = document.getElementById('bWs');
    var httpEl = document.getElementById('bHttp');
    var msg = document.getElementById('bMsg') || document.getElementById('bRelayMsg');
    var url = ((wsEl && wsEl.value) || '').trim();
    S.bridge = { ws: url, http: ((httpEl && httpEl.value) || '').trim() };
    lsSet(K.bridge, JSON.stringify(S.bridge));
    if (!url) { if (msg) msg.textContent = t('bridgeNoUrl'); return; }
    if (msg) msg.textContent = t('bridgeTesting') + ' …';
    var done = false;
    try {
      var ws = new WebSocket(url);
      var timer = setTimeout(function () { if (!done) { done = true; try { ws.close(); } catch (e) {} if (msg) msg.textContent = t('bridgeFail'); } }, 5000);
      ws.onopen = function () {
        if (done) return; done = true; clearTimeout(timer);
        relayClose(true);
        S.ws = ws; if (msg) msg.textContent = t('bridgeOk');
        S.bridgeState = 'live';
        setBridge('live');
        ws.onmessage = function (ev) { handleFrame(ev.data); };
        ws.onclose = function () { if (S.ws === ws) { S.ws = null; S.bridgeState = S.demo ? 'demo' : 'off'; paintConn(); } };
        toast(t('bridgeOk'));
      };
      ws.onerror = function () { if (done) return; done = true; clearTimeout(timer); if (msg) msg.textContent = t('bridgeFail'); };
    } catch (e) {
      if (msg) msg.textContent = t('bridgeFail');
    }
  }

  function handleFrame(raw) {
    var d;
    try { d = JSON.parse(raw); } catch (e) { return; }
    if (!d || !Array.isArray(d.channels)) return;
    /* 늦게 도착한 옛 프레임은 버린다 (순서가 거꾸로 들어와도 화면이 되돌아가지 않게) */
    if (d.seq) {
      if (S.bridgeSeq && d.seq < S.bridgeSeq) return;
      S.bridgeSeq = d.seq;
    }
    if (d.type === 'snapshot') {
      /* 이번 스냅샷에 없는 수신기 채널도 15초까지는 카드를 유지한다 (브리지 재시작·기기 지연 대비) */
      var known = {}, keep = [], now = Date.now();
      d.channels.forEach(function (p) { known[p.id] = 1; });
      (S.channels || []).forEach(function (c) {
        if (c.sp || !c.bridgeId || known[c.bridgeId]) return;
        if (!c.missAt) c.missAt = now;
        if (now - c.missAt < 15000) { c.link = 'stale'; keep.push(c); }
      });
      S.bridgeAt = now;
      S.bridgeSnap = d.channels.map(fromBridge);
      S.channels = mergeBridge(S.bridgeSnap);
      keep.forEach(function (c) {
        var has = S.channels.some(function (x) { return x.bridgeId && x.bridgeId === c.bridgeId; });
        if (!has) S.channels.push(c);
      });
    } else {
      /* 패치 — 수신기 채널 하나가 갱신될 때마다 **같은 카드**를 찾아 값만 바꾼다.
         짝지어진 시트 카드(bridgeId)를 먼저 찾기 때문에 MIC n 카드가 따로 생기지 않는다. */
      d.channels.forEach(function (p) { upsertBridge(p); });
      renderMonitor(); renderMap();
      saveLive();
      return;
    }
    renderMonitor(); renderMap();
    saveLive();
  }

  /* 패치 한 건을 기존 카드에 합친다 — ID 기준. 없으면 그때만 새 카드 */
  function upsertBridge(p) {
    if (!p || !p.id) return null;
    var i, c = null;
    /* 1) 이 수신기 채널과 짝지어진 카드 (시트 카드 포함) — id가 달라도 같은 채널이다 */
    for (i = 0; i < S.channels.length; i++) {
      if (S.channels[i].bridgeId && S.channels[i].bridgeId === p.id) { c = S.channels[i]; break; }
    }
    /* 1-b) 기기에 저장된 짝표(wrf_channel_map)에 이 수신기 채널이 적혀 있으면 그 카드 —
            스냅샷에서 잠깐 빠져 짝이 풀려도 미매핑 카드가 새로 생기지 않는다 */
    if (!c) {
      var map = mapLoad();
      for (i = 0; i < S.channels.length; i++) {
        var mc = S.channels[i];
        if (mc.sp && map[mc.id] === p.id) { c = mc; c.bridgeId = p.id; break; }
      }
    }
    /* 2) 같은 id (시트가 없는 경우) */
    if (!c) for (i = 0; i < S.channels.length; i++) if (S.channels[i].id === p.id) { c = S.channels[i]; break; }
    /* 3) 짝은 아직 안 잡혔지만 수신기 이름이 같은 카드 */
    if (!c && p.name) {
      for (i = 0; i < S.channels.length; i++) {
        var x = S.channels[i];
        if (!x.bridgeId && normName(x.name) === normName(p.name)) { c = x; break; }
      }
    }
    if (!c) {
      c = fromBridge(p);
      c.ord = bridgeOrd(p.id);
      S.channels.push(c);
      return c;
    }
    applyBridge(c, p);
    return c;
  }

  /* 브리지 채널 값으로 카드 갱신 (시트 카드의 이름·순서는 그대로) */
  function applyBridge(c, p) {
    var nl = !!(p.noLink || p.tx === 'off');
    if (p.id) c.bridgeId = p.id;
    if (p.name) { c.recvName = p.name; c.bridgeName = p.name; }
    c.missAt = 0;
    if (p.freqHz) c.freq = p.freqHz;
    c.nl = nl;
    c.warns = Array.isArray(p.warnings) ? p.warnings : (c.warns || []);
    if (nl) {
      c.batt = blankBatt(c.batt && c.batt.type);
      c.rf = { a: null, b: null, active: null, q: null };
      c.interf = false;
    } else if (p.battery || p.rf) {
      if (p.battery) {
        c.batt.pct = p.battery.percent;
        c.batt.min = p.battery.minutes;
        c.batt.type = p.battery.type || c.batt.type;
        c.batt.known = p.battery.known !== false && p.battery.percent != null;
      }
      if (p.rf) {
        c.rf.a = p.rf.aDbm;
        c.rf.b = p.rf.bDbm;
        c.rf.active = p.rf.active;
        c.rf.q = p.rf.quality;
      }
      c.interf = !!(p.rf && p.rf.interference);
    }
    /* ew G4 — RF A/B·현재 % · AF · IEM(AC 전원 · RF Mute · 모노/스테레오) · 감도 */
    c.ac = p.power === 'ac';
    if (p.kind) c.kind = p.kind;
    if (p.rf) {
      c.rfPct = p.rf.percent != null ? p.rf.percent : c.rfPct;
      c.aPct = p.rf.aPercent != null ? p.rf.aPercent : c.aPct;
      c.bPct = p.rf.bPercent != null ? p.rf.bPercent : c.bPct;
    }
    if (p.audio) {
      if (p.audio.percent != null) c.afPct = p.audio.percent;
      if (p.audio.peakPercent != null) c.afPeak = p.audio.peakPercent;
      if (p.audio.lPercent != null) c.afL = p.audio.lPercent;
      if (p.audio.rPercent != null) c.afR = p.audio.rPercent;
    }
    if (p.extra) {
      if (typeof p.extra.rfMute === 'boolean') c.rfMute = p.extra.rfMute;
      if (typeof p.extra.stereo === 'boolean') c.stereo = p.extra.stereo;
      if (p.extra.sensitivityDb != null) c.sensDb = p.extra.sensitivityDb;
    }
    c.link = p.link || 'ok';
    c.last = Date.now();
    var bv = bestRf(c);
    if (bv != null) c.hist.push(bv);
    if (c.hist.length > 60) c.hist.shift();
    var pv = bestPct(c);
    if (pv != null) { c.histPct = c.histPct || []; c.histPct.push(pv); if (c.histPct.length > 60) c.histPct.shift(); }
    return c;
  }

  function fromBridge(p) {
    var nl = !!(p.noLink || p.tx === 'off');
    return {
      id: p.id, bridgeId: p.id, brand: p.vendor === 'sennheiser' ? 'Sennheiser' : (p.vendor === 'shure' ? 'Shure' : (p.vendor || 'Unknown')),
      model: p.model || '', proto: p.source || 'bridge', ip: p.ip || '',
      slot: 'SLOT ' + (p.slot || 1), slotNo: Number(p.slot) || null,
      name: p.name || '—', recvName: p.name || '', role: p.role || '',
      freq: p.freqHz || 0, group: p.group || '', ch: p.channel || '',
      batt: nl ? blankBatt(p.battery && p.battery.type)
        : { pct: p.battery && p.battery.percent != null ? p.battery.percent : null,
          min: p.battery ? p.battery.minutes : null, type: p.battery ? p.battery.type : '',
          known: !!(p.battery && p.battery.known !== false && p.battery.percent != null) },
      rf: nl ? { a: null, b: null, active: null, q: null }
        : { a: p.rf ? p.rf.aDbm : null, b: p.rf ? p.rf.bDbm : null,
          active: p.rf ? p.rf.active : null, q: p.rf ? p.rf.quality : null },
      nl: nl, warns: Array.isArray(p.warnings) ? p.warnings : [],
      interf: !nl && !!(p.rf && p.rf.interference), link: p.link || 'ok', last: Date.now(),
      /* ew G4 — RF %(dBm 없음) · AF · IEM(AC · RF Mute · 모노/스테레오) */
      ac: p.power === 'ac', kind: p.kind || '',
      rfPct: p.rf && p.rf.percent != null ? p.rf.percent : null,
      aPct: p.rf && p.rf.aPercent != null ? p.rf.aPercent : null,
      bPct: p.rf && p.rf.bPercent != null ? p.rf.bPercent : null,
      afPct: p.audio && p.audio.percent != null ? p.audio.percent : null,
      afPeak: p.audio && p.audio.peakPercent != null ? p.audio.peakPercent : null,
      afL: p.audio && p.audio.lPercent != null ? p.audio.lPercent : null,
      afR: p.audio && p.audio.rPercent != null ? p.audio.rPercent : null,
      rfMute: p.extra && typeof p.extra.rfMute === 'boolean' ? p.extra.rfMute : null,
      stereo: p.extra && typeof p.extra.stereo === 'boolean' ? p.extra.stereo : null,
      sensDb: p.extra && p.extra.sensitivityDb != null ? p.extra.sensitivityDb : null,
      hist: [], histPct: [], a0: null, b0: null, drift: 0, ord: bridgeOrd(p.id)
    };
  }

  /* ── 데모 시뮬레이션 ───────────────────────────────────── */
  function tick() {
    if (!S.demo || isLive()) return;
    var now = Date.now();
    S.channels.forEach(function (c) {
      if (c.sp || c.manual || c.offline) { if (c.offline) c.last = now - 5000 * 60; return; }
      c.drift = Math.max(-3, Math.min(3, c.drift + (Math.random() - 0.5) * 0.9));
      if (c.a0 != null) c.rf.a = Math.round(c.a0 + c.drift);
      if (c.b0 != null) c.rf.b = Math.round(c.b0 + c.drift * 0.8);
      if (c.batt.known) {
        var dec = (c.batt.pct > 0 && Math.random() < 0.02) ? 1 : 0;
        if (dec) {
          c.batt.pct = Math.max(0, c.batt.pct - 1);
          if (c.batt.min != null) c.batt.min = Math.max(0, c.batt.min - 6);
        }
        if (c.interf && Math.random() < 0.08 && c.b0 != null) c.rf.b = Math.round(c.b0 - 8);
      }
      c.last = now;
      var v = bestRf(c);
      if (v != null) c.hist.push(v);
      if (c.hist.length > 60) c.hist.shift();
      c.link = 'ok';
    });
    updateCards();
    paintConn();
    saveLive();
    if (document.getElementById('modalRoot').children.length && S.selected && (++S.detailTick % 3 === 0)) paintDetail();
    if (S.tab === 'coord') renderIMD();
  }

  /* ── 탭 · 필터 ─────────────────────────────────────────── */
  function setTab(tab) {
    S.tab = tab;
    document.getElementById('viewMon').hidden = tab !== 'mon';
    document.getElementById('viewCoord').hidden = tab !== 'coord';
    Array.prototype.forEach.call(document.querySelectorAll('#tabSeg button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === tab);
    });
  }
  function setSub(sub) {
    S.sub = sub;
    document.getElementById('subMap').hidden = sub !== 'map';
    document.getElementById('subSheet').hidden = sub !== 'sheet';
    Array.prototype.forEach.call(document.querySelectorAll('#subSeg button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-sub') === sub);
    });
    if (sub === 'map') renderMap(); else renderSheet();
  }
  function setFilter(f) {
    S.filter = (f === 'show' || f === 'warn') ? f : 'all';
    Array.prototype.forEach.call(document.querySelectorAll('#filterSeg button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-filter') === f);
    });
    renderMonitor();
  }
  function setView(v) {
    S.view = v === 'strip' ? 'strip' : 'cards';
    lsSet(K.view, S.view);
    Array.prototype.forEach.call(document.querySelectorAll('#viewSeg button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-view') === S.view);
    });
    renderMonitor();
  }
  function openBrand() {
    var brands = ['all'];
    S.channels.forEach(function (c) { var k = brandKey(c.brand); if (brands.indexOf(k) < 0) brands.push(k); });
    modal(modalTitle(t('brand')) +
      '<div class="block" style="margin:0 12px 14px">' +
      brands.map(function (k) {
        var label = k === 'all' ? t('allBrand') : (S.channels.filter(function (c) { return brandKey(c.brand) === k; })[0] || {}).brand;
        return '<button class="row act" type="button" data-brand="' + esc(k) + '"><span class="lab">' + esc(label) +
          '</span><span class="val">' + (S.brand === k ? '✓' : '') + '</span></button>';
      }).join('') + '</div>');
  }

  /* ── 토스트 ───────────────────────────────────────────── */
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 2400);
  }

  /* ── 언어 · 테마 ──────────────────────────────────────── */
  function paintSwitch(id, rightOn) {
    var b = document.getElementById(id);
    if (!b) return;
    b.setAttribute('aria-checked', rightOn ? 'true' : 'false');
    var ic = b.querySelectorAll('.wal-switch-ico');
    if (ic.length >= 2) { ic[0].classList.toggle('on', !rightOn); ic[1].classList.toggle('on', rightOn); }
  }
  function applyLang() {
    document.documentElement.lang = S.lang;
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    paintLangPick();
    document.title = TITLES[S.lang] || TITLES.ko;
    renderMonitor(); renderMap(); renderSheet();
    if (S.tab === 'coord') setSub(S.sub);
    paintConn();
    spPaint();
    spNoticePaint();
  }
  /* 언어 드롭다운 (KOR ▾) — 버튼에는 지금 언어 코드만, 누르면 한국어 → English → 中文 → 日本語 순서 */
  function paintLangPick() {
    var cur = S.lang;
    var code = document.getElementById('langBtnCode');
    if (code) code.textContent = LANG_CODE[cur] || 'KOR';
    var pop = document.getElementById('langPop');
    if (pop) Array.prototype.forEach.call(pop.querySelectorAll('.lang-opt'), function (b) {
      var on = b.getAttribute('data-lang') === cur;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var btn = document.getElementById('langBtn');
    if (btn) {
      var nm = LANG_NAME[cur] || '한국어';
      btn.setAttribute('title', nm);
      btn.setAttribute('aria-label', nm + ' · 언어 선택');
      btn.setAttribute('aria-expanded', pop && pop.classList.contains('open') ? 'true' : 'false');
    }
  }
  function openLangPop(on) {
    var pop = document.getElementById('langPop');
    if (!pop) return;
    pop.classList.toggle('open', !!on);
    var btn = document.getElementById('langBtn');
    if (btn) btn.setAttribute('aria-expanded', on ? 'true' : 'false');
  }
  function setLang(l) {
    S.lang = normLang(l);
    lsSet(K.lang, S.lang);
    applyLang();
  }
  function applyTheme() {
    var dark = S.theme === 'dark';
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    paintSwitch('btnTheme', dark);
    var mc = document.querySelector('meta[name="theme-color"]');
    if (mc) mc.setAttribute('content', dark ? '#000000' : '#F2F2F7');
  }

  /* ── 초기화 ───────────────────────────────────────────── */
  function bind() {
    var langBtn = document.getElementById('langBtn');
    var langPop = document.getElementById('langPop');
    if (langBtn) langBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      openLangPop(!langPop.classList.contains('open'));
    });
    if (langPop) Array.prototype.forEach.call(langPop.querySelectorAll('.lang-opt'), function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        openLangPop(false);
        setLang(b.getAttribute('data-lang'));
      });
    });
    document.addEventListener('click', function () { openLangPop(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') openLangPop(false); });
    /* 같은 키(wal_lang_v1)를 쓰는 다른 앱·탭에서 언어를 바꾸면 여기도 따라간다 */
    window.addEventListener('storage', function (e) {
      if (e.key !== K.lang || !e.newValue || e.newValue === S.lang) return;
      if (LANGS.indexOf(e.newValue) < 0) return;
      S.lang = e.newValue;
      applyLang();
    });
    document.getElementById('btnTheme').addEventListener('click', function () {
      S.theme = S.theme === 'dark' ? 'light' : 'dark';
      lsSet(K.theme, S.theme);
      applyTheme();
    });
    document.getElementById('btnMenu').addEventListener('click', openMenu);
    var hcBtn = document.getElementById('hiddenChip');
    if (hcBtn) hcBtn.addEventListener('click', function () { S.showHidden = !S.showHidden; renderMonitor(); });
    document.getElementById('brandChip').addEventListener('click', openBrand);
    document.getElementById('bridgeChip').addEventListener('click', openBridge);
    var nbx = document.getElementById('spNoticeClose');
    if (nbx) nbx.addEventListener('click', spNoticeHide);
    var sb = document.getElementById('syncNow');
    if (sb) sb.addEventListener('click', function () {
      spSync(true);
      renderMonitor(); renderMap(); if (S.tab === 'coord') renderSheet();
      toast(S.sp && S.sp.n ? t('syncToast') : t('syncToastNone'));
    });

    document.getElementById('tabSeg').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-tab]');
      if (b) { setTab(b.getAttribute('data-tab')); if (b.getAttribute('data-tab') === 'coord') setSub(S.sub); }
    });
    document.getElementById('subSeg').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-sub]');
      if (b) setSub(b.getAttribute('data-sub'));
    });
    document.getElementById('filterSeg').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-filter]');
      if (b) setFilter(b.getAttribute('data-filter'));
    });
    document.getElementById('viewSeg').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-view]');
      if (b) setView(b.getAttribute('data-view'));
    });

    document.getElementById('grid').addEventListener('click', function (e) {
      var card = e.target.closest('.card, .strip');
      if (card) openDetail(card.getAttribute('data-id'));
    });

    document.getElementById('dtvChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-dtvdel]');
      if (!b) return;
      var n = parseInt(b.getAttribute('data-dtvdel'), 10);
      S.dtv = S.dtv.filter(function (x) { return x !== n; });
      lsSet(K.dtv, JSON.stringify(S.dtv));
      renderMap();
    });
    document.getElementById('dtvAdd').addEventListener('click', openDtvAdd);
    document.getElementById('dtvPreset').addEventListener('click', function () {
      S.dtv = DTV_PRESET.slice();
      lsSet(K.dtv, JSON.stringify(S.dtv));
      renderMap();
      toast(t('toastSaved'));
    });
    document.getElementById('dtvClear').addEventListener('click', function () {
      S.dtv = [];
      lsSet(K.dtv, JSON.stringify(S.dtv));
      renderMap();
    });

    document.getElementById('sheetAdd').addEventListener('click', function () { openRow(null); });
    document.getElementById('sheetSeed').addEventListener('click', sheetFromChannels);
    document.getElementById('csvOut').addEventListener('click', function () { if (!shareGate('export')) return; exportCSV(); });
    document.getElementById('jsonOut').addEventListener('click', function () { if (!shareGate('export')) return; exportJSON(); });
    document.getElementById('fileIn').addEventListener('click', function () { if (!shareGate('import')) return; document.getElementById('fileInput').click(); });
    document.getElementById('fileInput').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) importFile(e.target.files[0]);
      e.target.value = '';
    });
    ['prjTitle', 'prjDate', 'prjVenue'].forEach(function (id) {
      document.getElementById(id).addEventListener('input', function (e) {
        S.project[{ prjTitle: 'title', prjDate: 'date', prjVenue: 'venue' }[id]] = e.target.value;
        saveProject();
      });
    });
    document.getElementById('sheetBlock').addEventListener('click', function (e) {
      var del = e.target.closest('[data-del]');
      if (del) {
        S.sheet.splice(parseInt(del.getAttribute('data-del'), 10), 1);
        saveSheet(); renderSheet(); toast(t('toastDeleted'));
        return;
      }
      var tr = e.target.closest('[data-row]');
      if (tr) openRow(parseInt(tr.getAttribute('data-row'), 10));
    });

    document.getElementById('modalRoot').addEventListener('click', function (e) {
      var el = e.target.closest('[data-close]');
      if (el) { closeModal(); return; }
      var m = e.target.closest('[data-menu]');
      if (m) {
        var k = m.getAttribute('data-menu');
        if (k === 'bridge') { closeModal(); openBridge(); }
        else if (k === 'demo') {
          S.demo = !S.demo;
          lsSet(K.demo, S.demo ? '1' : '0');
          closeModal();
          if (S.demo) { setBridge('demo'); toast(t('toastDemoOn')); } else { S.bridgeState = 'off'; paintConn(); toast(t('toastDemoOff')); }
        } else if (k === 'install') { closeModal(); openInstall(); }
        else if (k === 'reset') {
          var rMsg = S.lang === 'en' ? 'Reset bridge settings, sheet and DTV list?'
            : S.lang === 'zh' ? '重置桥接设置、分配表和避让频道列表？'
            : S.lang === 'ja' ? 'ブリッジ設定・シート・回避チャンネルリストを初期化しますか？'
            : '브리지 설정·배정표·회피 채널 목록을 초기화합니까?';
          if (!confirm(rMsg)) return;
          try { [K.bridge, K.sheet, K.dtv, K.project, K.relay].forEach(function (x) { localStorage.removeItem(x); }); } catch (err) {}
          S.bridge = { ws: '', http: '' }; S.sheet = seedSheet(); S.dtv = DTV_PRESET.slice();
          S.project = { title: '', date: '', venue: '' };
          S.relay = { code: '' }; relayClose(true);
          closeModal(); renderSheet(); renderMap(); toast(t('toastReset'));
        }
        return;
      }
      var rl = e.target.closest('[data-relay]');
      if (rl) {
        var act = rl.getAttribute('data-relay');
        if (act === 'connect') { relayApplyFromSheet(); paintRelayMsg(); return; }
        if (act === 'disconnect') {
          S.relay = { code: '' };
          relaySave();
          relayClose(true);
          S.bridgeState = S.demo ? 'demo' : 'off';
          paintConn();
          closeModal();
          toast(t('bridgeDisconnect'));
          return;
        }
        return;
      }
      var bs = e.target.closest('[data-bridge]');
      if (bs) {
        if (bs.getAttribute('data-bridge') === 'test') testBridge();
        else {
          S.bridge = { ws: (document.getElementById('bWs').value || '').trim(), http: (document.getElementById('bHttp').value || '').trim() };
          lsSet(K.bridge, JSON.stringify(S.bridge));
          closeModal(); toast(t('toastSaved'));
        }
        return;
      }      var ip = e.target.closest('[data-install]');
      if (ip && S.installPrompt) {
        S.installPrompt.prompt();
        S.installPrompt = null;
        closeModal();
        return;
      }
      var dm = e.target.closest('[data-demo]');
      if (dm) {
        S.demo = !S.demo;
        lsSet(K.demo, S.demo ? '1' : '0');
        var ds = document.getElementById('demoState');
        if (ds) ds.textContent = S.demo ? 'ON' : 'OFF';
        if (S.demo) { setBridge('demo'); } else { S.bridgeState = 'off'; paintConn(); }
        toast(S.demo ? t('toastDemoOn') : t('toastDemoOff'));
        return;
      }
      var da = e.target.closest('[data-dtvadd]');
      if (da) {
        var n = parseInt((document.getElementById('dtvNum') || {}).value, 10);
        if (n >= 14 && n <= 51 && S.dtv.indexOf(n) < 0) {
          S.dtv.push(n);
          lsSet(K.dtv, JSON.stringify(S.dtv));
          closeModal(); renderMap(); toast(t('toastAdded'));
        }
        return;
      }
      var rs = e.target.closest('[data-rowsave]');
      if (rs) {
        var idx = rs.getAttribute('data-rowsave');
        var row = {
          name: document.getElementById('rName').value.trim() || '—',
          role: document.getElementById('rRole').value.trim(),
          freq: Math.round(parseFloat(document.getElementById('rFreq').value || '0') * 1e6) || 0,
          group: document.getElementById('rGroup').value.trim(),
          ch: document.getElementById('rCh').value.trim(),
          model: document.getElementById('rModel').value.trim(),
          notes: document.getElementById('rNotes').value.trim()
        };
        if (idx === 'new') S.sheet.push(row); else S.sheet[parseInt(idx, 10)] = row;
        saveSheet(); closeModal(); renderSheet(); toast(t('toastSaved'));
        return;
      }
      var rd = e.target.closest('[data-rowdel]');
      if (rd) {
        S.sheet.splice(parseInt(rd.getAttribute('data-rowdel'), 10), 1);
        saveSheet(); closeModal(); renderSheet(); toast(t('toastDeleted'));
        return;
      }
      var pr = e.target.closest('[data-pair]');
      if (pr) {
        var pc = S.channels.filter(function (x) { return x.id === pr.getAttribute('data-pair'); })[0];
        var pb = S.channels.filter(function (x) { return x.id === pr.getAttribute('data-to'); })[0];
        if (pc && pb && pc.sp && !pb.sp) {
          var mm = mapLoad();
          mm[pc.id] = pb.id;
          mapSave(mm);
          /* 같은 수신기를 쓰던 다른 채널의 짝은 푼다 */
          Object.keys(mm).forEach(function (k) { if (k !== pc.id && mm[k] === pb.id) delete mm[k]; });
          mapSave(mm);
          var snap = lastBridgeSnap();
          if (snap) S.channels = mergeBridge(snap);
          else { pc.bridgeId = pb.id; pc.bridgeName = pb.name; }
          renderMonitor(); renderMap();
          if (S.tab === 'coord') renderSheet();
          S.selected = pc.id;
          paintDetail();
          toast(t('linkSet'));
        }
        return;
      }
      var up = e.target.closest('[data-unpair]');
      if (up) {
        var uc = S.channels.filter(function (x) { return x.id === up.getAttribute('data-unpair'); })[0];
        if (uc) {
          var m2 = mapLoad();
          delete m2[uc.id];
          mapSave(m2);
          delete uc.bridgeId; delete uc.bridgeName; delete uc.pairedByMap; delete uc.autoPaired;
          var snap2 = lastBridgeSnap();
          if (snap2) S.channels = mergeBridge(snap2);
          renderMonitor(); renderMap(); if (S.tab === 'coord') renderSheet();
          S.selected = uc.id; paintDetail();
          toast(t('linkUnset'));
        }
        return;
      }
      var hd = e.target.closest('[data-hide]');
      if (hd) {
        var hid = hd.getAttribute('data-hide');
        var ha = hiddenLoad();
        if (ha.indexOf(hid) < 0) ha.push(hid);
        hiddenSave(ha);
        closeModal();
        renderMonitor();
        return;
      }
      var ts = e.target.closest('[data-tosheet]');
      if (ts) {
        var c = S.channels.filter(function (x) { return x.id === ts.getAttribute('data-tosheet'); })[0];
        if (c) {
          S.sheet.push({ name: c.name, role: c.role, freq: c.freq, group: c.group, ch: c.ch, model: c.model, notes: '' });
          saveSheet(); toast(t('added'));
        }
        return;
      }
      var br = e.target.closest('[data-brand]');
      if (br) {
        S.brand = br.getAttribute('data-brand');
        closeModal(); renderMonitor();
      }
    });

    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); S.installPrompt = e; });

    // 화면 유지 (첫 터치 뒤 요청)
    document.addEventListener('pointerdown', function once() {
      document.removeEventListener('pointerdown', once);
      if ('wakeLock' in navigator) { navigator.wakeLock.request('screen').catch(function () {}); }
    }, { once: true });

    setView(S.view);
  }

  function seedSheet() {
    return S.channels.filter(function (c) { return !c.offline; }).map(function (c) {
      return { name: c.name, role: c.role, freq: c.freq, group: c.group, ch: c.ch, model: c.model, notes: '' };
    });
  }

  /* ── 로그인 · 공연 단위 참가자 공유 (shared/wal-share.js) ──
     · 개인 동기화(wrf_state): 내 주파수 플랜·배정표·DTV 목록을 내 계정의 다른 기기와
     · 공연 공유(wrf_live): 지금 열어 둔 공연의 배정표를 그 공연 참가자와
     다른 앱(W Sound Plot·W Stage Meet·W Stage Plot)에서 같은 공연을 열면 자동으로 이어진다. */
  function shareUnionSheet(a, b) {
    a = Array.isArray(a) ? a : []; b = Array.isArray(b) ? b : [];
    var seen = {}, out = [];
    a.concat(b).forEach(function (r) {
      if (!r) return;
      var k = String(r.name || '') + '|' + String(r.ch || '') + '|' + String(r.freq || '');
      if (seen[k]) return;
      seen[k] = 1; out.push(r);
    });
    return out;
  }
  function shareSetProject(p) {
    if (!p) return;
    S.project = { title: p.title || '', date: p.date || '', venue: p.venue || '', savedAt: Number(p.savedAt) || Date.now() };
    lsSet(K.project, JSON.stringify(S.project));
    var t1 = document.getElementById('prjTitle'), d1 = document.getElementById('prjDate'), v1 = document.getElementById('prjVenue');
    if (t1) t1.value = S.project.title;
    if (d1) d1.value = S.project.date;
    if (v1) v1.value = S.project.venue;
  }
  function shareSetSheet(rows) {
    if (!Array.isArray(rows)) return;
    S.sheet = rows.map(function (r) {
      return { name: r.name || '', role: r.role || '', freq: Number(r.freq) || 0, group: r.group || '',
        ch: r.ch || '', model: r.model || '', notes: r.notes || '' };
    });
    lsSet(K.sheet, JSON.stringify(S.sheet));
    if (S.tab === 'coord') renderSheet();
  }
  /* 로그인 전에는 저장·공유 같은 '행동'에서만 로그인을 권한다 (실시간 모니터링은 그대로) */
  function shareGate(reason) {
    try { if (window.WALShare && WALShare.requireLogin) return WALShare.requireLogin(reason || 'save'); } catch (e) {}
    return true;
  }

  function setupShare() {
    if (!window.WALShare) return;
    WALShare.setup({
      app: 'w-rf-plot',
      langs: ['ko', 'en', 'zh', 'ja'],
      lang: function () { return S.lang; },
      role: function () { return S.lang === 'ko' ? 'RF 엔지니어' : 'RF engineer'; },
      personal: [{
        ns: 'wrf_state',
        apply: function (d) {
          if (!d) return;
          if (d.project) shareSetProject(d.project);
          if (d.sheet) shareSetSheet(d.sheet);
          if (Array.isArray(d.dtv)) S.dtv = d.dtv.slice();
        },
        collect: function () {
          return { v: 1, savedAt: new Date().toISOString(), project: S.project, sheet: S.sheet, dtv: S.dtv };
        },
        merge: function (local, server) {
          var ls = Date.parse((local && local.savedAt) || '') || 0;
          var ss = Date.parse((server && server.savedAt) || '') || 0;
          return {
            v: 1, savedAt: new Date().toISOString(),
            project: (ls >= ss ? local.project : server.project) || local.project || server.project,
            sheet: shareUnionSheet(local.sheet, server.sheet),
            dtv: ((local.dtv || []).length >= (server.dtv || []).length ? local.dtv : server.dtv) || []
          };
        }
      }],
      show: {
        ns: 'wrf_live',
        current: function () {
          var p = S.project || {};
          if (!String(p.title || '').trim()) return null;
          return { id: 'rf', title: p.title, date: p.date || '', time: '', venue: p.venue || '', hall: '' };
        },
        savedAt: function () { return Number((S.project || {}).savedAt) || Number(S.sheetSavedAt) || 0; },
        payload: function () {
          var p = S.project || {};
          return {
            v: 1, app: 'w-rf-plot', savedAt: new Date().toISOString(),
            show: { title: p.title || '', date: p.date || '', venue: p.venue || '' },
            sheet: S.sheet || [], dtv: S.dtv || []
          };
        },
        apply: function (d) {
          if (!d) return;
          if (d.show && (d.show.title || d.show.date)) {
            shareSetProject({ title: d.show.title, date: d.show.date, venue: d.show.venue, savedAt: Date.now() });
          }
          if (Array.isArray(d.sheet)) shareSetSheet(d.sheet);
          if (Array.isArray(d.dtv)) S.dtv = d.dtv.slice();
        },
        merge: function (local, server) {
          var ls = Date.parse((local && local.savedAt) || '') || 0;
          var ss = Date.parse((server && server.savedAt) || '') || 0;
          return {
            v: 1, app: 'w-rf-plot', savedAt: new Date().toISOString(),
            show: (ls >= ss ? (local && local.show) : (server && server.show)) || (local && local.show) || (server && server.show) || {},
            sheet: shareUnionSheet((local || {}).sheet, (server || {}).sheet),
            dtv: (((local || {}).dtv || []).length >= ((server || {}).dtv || []).length ? (local || {}).dtv : (server || {}).dtv) || []
          };
        },
        create: function (s) {
          shareSetProject({ title: s.title || '', date: s.date || '', venue: s.venue || '', savedAt: Date.now() });
          toast(t('toastSaved'));
          return 'rf';
        },
        open: function () { /* 공연 하나만 쓰는 앱 — 이미 그 공연이 열려 있다 */ },
        list: function () {
          var p = S.project || {};
          return String(p.title || '').trim() ? [{ id: 'rf', title: p.title, date: p.date || '', venue: p.venue || '' }] : [];
        }
      }
    });
  }

  function init() {
    S.channels = cloneDemo();
    var savedSheet = lsJSON(K.sheet, null);
    S.sheet = savedSheet || seedSheet();
    var savedDtv = lsJSON(K.dtv, null);
    S.dtv = savedDtv || DTV_PRESET.slice();
    S.project = lsJSON(K.project, { title: '', date: '', venue: '' });
    /* W Sound Plot에 진행 중인 공연이 있으면 그 무선 채널을 먼저 채운다 */
    try { spSync(false); } catch (e) {}
    applyTheme();
    S.bridgeState = S.demo ? 'demo' : 'off';
    try { S.liveSaved = 0; saveLive(); } catch (e) {}
    bind();
    applyLang();
    var qtab = '';
    try { qtab = new URLSearchParams(location.search).get('tab') || ''; } catch (e) {}
    setTab(qtab === 'coord' ? 'coord' : 'mon');
    setSub('map');
    /* 연결 코드 — ① 주소의 ?relay=·?show=  ② 저장해 둔 코드  ③ 공연 코드(WALShare)  ④ 지금 연 공연의 공유 코드
       · W Sound Plot에서 RF 아이콘을 눌러 들어오면 ?relay= 가 오고,
         아니라도 저장해 둔 코드·공연 코드로 바로 연결을 시도한다. (버튼을 누를 필요 없음) */
    var savedCode = relayCode();
    var urlCode = '';
    try {
      var qs = new URLSearchParams(location.search);
      urlCode = String(qs.get('relay') || qs.get('show') || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    } catch (e) {}
    if (urlCode.length < 4 || urlCode.length > 20) urlCode = '';
    if (urlCode && urlCode !== savedCode) {
      S.relay = { code: urlCode };
      S.relayAlt = savedCode;          /* 그 코드로 값이 없으면 이전에 되던 코드로 되돌아간다 */
      relaySave();
    } else if (!savedCode) {
      var autoCode = relayFromShowCode() || relayFromProject();
      if (autoCode) { S.relay = { code: autoCode }; relaySave(); }
    }
    paintConn();
    try { setupShare(); } catch (e) {}
    /* 자동 연결 — 코드가 있으면 중계로 바로, 없으면 직결을 먼저 시도하고 실패하면 중계 */
    if (relayCode()) { relayPollStart(); relayConnect(true); } else { autoConnect(); }
    /* 공연 코드는 로그인 정보를 받은 뒤에야 알 수 있다 — 늦게라도 생기면 그때 바로 붙는다 */
    var probe = 0;
    var probeTimer = setInterval(function () {
      probe++;
      if (isLive() || probe > 6) { clearInterval(probeTimer); return; }
      if (relayCode()) return;
      var sc2 = relayFromShowCode() || relayFromProject();
      if (sc2) { clearInterval(probeTimer); S.relay = { code: sc2 }; relaySave(); relayPollStart(); relayConnect(true); }
    }, 5000);
    S.timer = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { clearInterval(S.timer); S.timer = null; }
      else if (!S.timer) { S.timer = setInterval(tick, 1000); }
      if (!document.hidden && spSync(false)) { renderMonitor(); renderMap(); if (S.tab === 'coord') renderSheet(); }
    });
    /* W Sound Plot을 다른 탭에서 고치면 storage 이벤트로 바로 따라간다 */
    window.addEventListener('storage', function (e) {
      if (!e || !e.key) return;
      if (e.key !== K.spProj && e.key !== K.spActive && e.key !== K.spTouch) return;
      if (spSync(false)) { renderMonitor(); renderMap(); if (S.tab === 'coord') renderSheet(); }
    });
    window.addEventListener('focus', function () {
      if (spSync(false)) { renderMonitor(); renderMap(); if (S.tab === 'coord') renderSheet(); }
    });
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js?v=1').catch(function () {});
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
