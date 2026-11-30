// 画面の描画と操作
import {
  ALL_DISTANCES, CLUBS, MODE_LABELS, RESULT_LABELS, MISS_LABELS, MISS_TYPES_FOR,
  toggleDistance, validateSettings, createSession, currentShot, recordShot, undoShot,
  isFinished, completeSession, abortSession, summarize, summarizeByDistance, summarizeByClub,
  overallShots, completedSessions, sortHistory, recentTrend, chartPoints, spreadLabels, deleteSession, formatRate, distancesLabel,
  formatDateTime, createTapGuard,
} from './logic.js';
import { loadAll, saveSettings, saveActive, saveHistory, clearActive, archiveSession } from './store.js';

const $ = (id) => document.getElementById(id);

const state = {
  settings: null,
  history: [],
  active: null,
  /** ミス原因選択中の判定（'near' / 'failure'）。判定入力中は null */
  pendingResult: null,
  /** 直前に終えたセッション（結果画面の見出しを「今回の結果」にする） */
  lastFinishedId: null,
  /** 成績推移の表示（'table' / 'graph'） */
  trendView: 'table',
  /** グラフの期間（直近の回数。0 は全期間） */
  graphRange: 10,
};

// 練習中の判定・ミス原因・1球戻るに共通のガード（二重タップで2球記録しない）
const tapGuard = createTapGuard(450);

// ---- 共通 ----

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'style') node.setAttribute('style', v);
    else node.setAttribute(k, v);
  }
  for (const c of [].concat(children)) {
    if (c === null || c === undefined || c === false) continue;
    node.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return node;
}

function showError(message) {
  $('errorText').textContent = message;
  $('errorBar').hidden = false;
}

function hideError() {
  $('errorBar').hidden = true;
}

function saveFailed(what) {
  showError(`${what}を保存できませんでした。ストレージの空き容量やプライベートブラウズを確認してください。`);
}

function showView(name) {
  for (const v of ['home', 'play', 'result', 'history']) $(`${v}View`).hidden = v !== name;
}

// ---- ルーティング ----

function route() {
  if (state.active) {
    showView('play');
    renderPlay();
    return;
  }
  const hash = location.hash;
  const m = hash.match(/^#\/session\/(.+)$/);
  if (m) {
    const session = state.history.find((s) => s.id === decodeURIComponent(m[1]));
    if (session) {
      showView('result');
      renderResult(session);
      $('resultView').scrollTop = 0;
      return;
    }
  }
  if (hash === '#/history') {
    showView('history');
    renderHistory();
    return;
  }
  showView('home');
  renderHome();
}

function go(hash) {
  if (location.hash === hash) route();
  else location.hash = hash;
}

// ---- 画面1：ホーム・練習設定 ----

function updateSettings(patch) {
  // ボタンからの値だけが来るので、そのまま合成する（ランダム距離0〜1個の選択途中も保持する）
  state.settings = { ...state.settings, ...patch };
  if (!saveSettings(state.settings).ok) saveFailed('練習設定');
  renderHome();
}

function setPressed(container, attr, value) {
  for (const b of container.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset[attr] === String(value)));
}

function renderHome() {
  const s = state.settings;
  setPressed($('modeSeg'), 'mode', s.mode);
  setPressed($('countSeg'), 'count', s.totalShots);
  setPressed($('clubSeg'), 'club', s.club);

  const grid = $('distGrid');
  for (const b of grid.querySelectorAll('button')) {
    const d = Number(b.dataset.dist);
    const on = s.mode === 'random' ? s.randomDistances.includes(d) : s.fixedDistance === d;
    b.setAttribute('aria-pressed', String(on));
  }
  $('distanceHint').textContent = s.mode === 'random'
    ? `（2つ以上選択・${s.randomDistances.length}個選択中）`
    : '（1つ選択）';

  const error = validateSettings(s);
  $('startError').textContent = error ?? '';
  $('startError').hidden = !error;
  $('startBtn').disabled = Boolean(error);
}

function buildHome() {
  const clubSeg = $('clubSeg');
  for (const c of CLUBS) {
    clubSeg.append(el('button', { type: 'button', 'data-club': c.id }, [c.id, el('small', { text: `${c.loft}°` })]));
  }
  const grid = $('distGrid');
  for (const d of ALL_DISTANCES) {
    grid.append(el('button', { type: 'button', 'data-dist': String(d) }, [String(d), el('small', { text: 'yd' })]));
  }

  $('modeSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) updateSettings({ mode: b.dataset.mode });
  });
  $('countSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) updateSettings({ totalShots: Number(b.dataset.count) });
  });
  clubSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) updateSettings({ club: b.dataset.club });
  });
  grid.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = Number(b.dataset.dist);
    if (state.settings.mode === 'random') updateSettings({ randomDistances: toggleDistance(state.settings.randomDistances, d) });
    else updateSettings({ fixedDistance: d });
  });

  $('startBtn').addEventListener('click', startPractice);
}

function startPractice() {
  if (state.active || validateSettings(state.settings)) return;
  const session = createSession(state.settings);
  if (!saveActive(session).ok) {
    saveFailed('練習データ');
    return;
  }
  hideError();
  state.active = session;
  state.pendingResult = null;
  route();
}

// ---- 画面2・3：練習中 ----

function renderPlay() {
  const session = state.active;
  const shot = currentShot(session);
  if (!shot) return;
  $('shotNo').textContent = String(shot.shotNumber);
  $('shotTotal').textContent = String(session.totalShots);
  $('progressBar').style.width = `${(session.shots.length / session.totalShots) * 100}%`;
  $('targetDist').textContent = String(shot.targetDistance);
  $('targetClub').textContent = shot.club;

  const pending = state.pendingResult;
  $('judgePanel').hidden = Boolean(pending);
  $('missPanel').hidden = !pending;
  if (pending) {
    $('missTarget').textContent = `${shot.targetDistance}yd / ${shot.club}`;
    $('missResult').textContent = RESULT_LABELS[pending];
    $('missResult').className = `miss-result ${pending}`;
    const box = $('missBtns');
    box.replaceChildren(...MISS_TYPES_FOR[pending].map((t) => el('button', {
      type: 'button', class: t === 'top' ? 'top' : '', 'data-miss': t, text: MISS_LABELS[t],
    })));
  }

  const last = session.shots[session.shots.length - 1];
  $('undoBtn').disabled = !last || Boolean(pending);
  $('lastShot').textContent = last
    ? `前の球：${last.targetDistance}yd ${RESULT_LABELS[last.result]}${last.missType ? `（${MISS_LABELS[last.missType]}）` : ''}`
    : '';
}

function commitShot(result, missType) {
  const next = recordShot(state.active, result, missType);
  if (isFinished(next)) {
    const done = completeSession(next);
    const r = archiveSession(done, state.history);
    if (!r.ok) {
      saveFailed('練習結果');
      return;
    }
    if (r.clearError) saveFailed('練習中データの削除');
    else hideError();
    state.history = r.history;
    state.active = null;
    state.pendingResult = null;
    state.lastFinishedId = done.id;
    go(`#/session/${encodeURIComponent(done.id)}`);
    return;
  }
  if (!saveActive(next).ok) {
    // 保存できなかった球は記録済みにしない（画面も進めない）
    saveFailed('打球結果');
    return;
  }
  hideError();
  state.active = next;
  state.pendingResult = null;
  renderPlay();
}

function buildPlay() {
  document.querySelector('.judge-btns').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !state.active || state.pendingResult || !tapGuard.tryAcquire()) return;
    const result = b.dataset.result;
    if (result === 'success') {
      commitShot('success', null);
    } else {
      state.pendingResult = result;
      renderPlay();
    }
  });

  $('missBtns').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !state.active || !state.pendingResult || !tapGuard.tryAcquire()) return;
    commitShot(state.pendingResult, b.dataset.miss);
  });

  $('missBack').addEventListener('click', () => {
    if (!state.active) return;
    state.pendingResult = null;
    renderPlay();
  });

  $('undoBtn').addEventListener('click', () => {
    if (!state.active || state.pendingResult || !state.active.shots.length || !tapGuard.tryAcquire()) return;
    const prev = undoShot(state.active);
    if (!saveActive(prev).ok) {
      saveFailed('取り消し');
      return;
    }
    hideError();
    state.active = prev;
    renderPlay();
  });

  $('quitBtn').addEventListener('click', quitPractice);
}

function quitPractice() {
  const session = state.active;
  if (!session) return;
  const n = session.shots.length;
  const message = n
    ? `練習を終了しますか？\n打球済みの${n}球は「途中終了」として履歴に残ります（全体集計には含めません）。`
    : '練習を終了しますか？\nまだ1球も記録していないため、履歴には残りません。';
  if (!window.confirm(message)) return;

  if (!n) {
    if (!clearActive().ok) {
      saveFailed('練習の終了');
      return;
    }
    state.active = null;
    state.pendingResult = null;
    go('#/');
    return;
  }
  const aborted = abortSession(session);
  const r = archiveSession(aborted, state.history);
  if (!r.ok) {
    saveFailed('途中終了の記録');
    return;
  }
  if (r.clearError) saveFailed('練習中データの削除');
  else hideError();
  state.history = r.history;
  state.active = null;
  state.pendingResult = null;
  state.lastFinishedId = aborted.id;
  go(`#/session/${encodeURIComponent(aborted.id)}`);
}

// ---- 画面4：結果 ----

function rateCards(sum) {
  return el('div', { class: 'big-rates' }, [
    el('div', { class: 'big-rate' }, [el('span', { text: '成功率' }), el('strong', { text: formatRate(sum.successRate) })]),
    el('div', { class: 'big-rate top' }, [el('span', { text: 'トップ率' }), el('strong', { text: formatRate(sum.topRate) })]),
  ]);
}

function distanceTable(shots) {
  const rows = summarizeByDistance(shots);
  if (!rows.length) return el('p', { class: 'empty', text: '記録がありません' });
  return el('table', {}, [
    el('thead', {}, el('tr', {}, ['距離', '球数', '○/△/×', '成功率', 'トップ率'].map((h) => el('th', { text: h })))),
    el('tbody', {}, rows.map((r) => el('tr', {}, [
      el('td', { text: `${r.distance}yd` }),
      el('td', { text: String(r.total) }),
      el('td', { text: `${r.success}/${r.near}/${r.failure}` }),
      el('td', { text: formatRate(r.successRate) }),
      el('td', { text: formatRate(r.topRate) }),
    ]))),
  ]);
}

function clubTable(shots) {
  return el('table', {}, [
    el('thead', {}, el('tr', {}, ['クラブ', '球数', '成功率', 'トップ率'].map((h) => el('th', { text: h })))),
    el('tbody', {}, summarizeByClub(shots).map((r) => {
      const loft = CLUBS.find((c) => c.id === r.club)?.loft;
      return el('tr', {}, [
        el('td', { text: `${r.club}（${loft}°）` }),
        el('td', { text: String(r.total) }),
        el('td', { text: formatRate(r.successRate) }),
        el('td', { text: formatRate(r.topRate) }),
      ]);
    })),
  ]);
}

function renderResult(session) {
  const sum = summarize(session.shots);
  const aborted = session.status === 'aborted';
  const justFinished = session.id === state.lastFinishedId;
  $('resultTitle').textContent = justFinished ? '今回の結果' : '練習結果';

  const head = el('div', { class: 'card' }, [
    el('h2', {}, [
      `${sum.total}球 / ${session.club} / ${MODE_LABELS[session.mode]}`,
      aborted ? el('span', { class: 'badge', text: '途中終了' }) : null,
    ]),
    el('p', { class: 'meta', text: `練習日時：${formatDateTime(session.startedAt)}` }),
    el('p', { class: 'meta', text: `使用クラブ：${session.club}　設定距離：${distancesLabel(session.selectedDistances)}` }),
    el('p', { class: 'meta', text: `総打球数：${sum.total}球${aborted ? `（予定 ${session.totalShots}球）` : ''}` }),
    aborted ? el('p', { class: 'meta', text: '打球済み分だけの参考成績です。全体集計には含めません。' }) : null,
    rateCards(sum),
    el('div', { class: 'counts' }, [
      el('div', { class: 'c-success' }, [el('b', { text: String(sum.success) }), '○ 成功']),
      el('div', { class: 'c-near' }, [el('b', { text: String(sum.near) }), '△ 惜しい']),
      el('div', { class: 'c-failure' }, [el('b', { text: String(sum.failure) }), '× 失敗']),
    ]),
    el('p', { class: 'meta', style: 'margin-top:10px', text: `トップ数：${sum.top}球（${formatRate(sum.topRate)}）　その他ミス率：${formatRate(sum.otherMissRate)}` }),
  ]);

  $('resultBody').replaceChildren(
    head,
    el('div', { class: 'card' }, [el('h2', { text: `距離別（${session.club}）` }), distanceTable(session.shots)]),
  );
  $('deleteBtn').dataset.id = session.id;
}

function buildResult() {
  $('deleteBtn').addEventListener('click', () => {
    const id = $('deleteBtn').dataset.id;
    const session = state.history.find((s) => s.id === id);
    if (!session) return;
    if (!window.confirm(`${formatDateTime(session.startedAt)} の記録を削除しますか？\n削除すると元に戻せません。`)) return;
    const next = deleteSession(state.history, id);
    if (!saveHistory(next).ok) {
      saveFailed('削除');
      return;
    }
    hideError();
    state.history = next;
    go('#/history');
  });
}

// ---- 画面4：履歴・成績推移 ----

function bar(value, cls = '') {
  const w = value === null ? 0 : Math.max(0, Math.min(100, value));
  return el('div', { class: `bar ${cls}` }, el('i', { style: `width:${w}%` }));
}

/** 小さな切り替えボタン列 */
function segButtons(name, items, current, onPick) {
  const box = el('div', { class: `seg seg-sm ${name}`, role: 'group' });
  for (const [value, label] of items) {
    const b = el('button', { type: 'button', 'aria-pressed': String(value === current), 'data-value': String(value), text: label });
    b.addEventListener('click', () => onPick(value));
    box.append(b);
  }
  return box;
}

function trendTable() {
  const trend = recentTrend(state.history, 10);
  if (!trend.length) return el('p', { class: 'empty', text: '完了した練習がありません' });
  return el('div', {}, [
    el('p', { class: 'meta', text: '直近10回（新しい順）' }),
    el('table', {}, [
      el('thead', {}, el('tr', {}, ['日付', '成功率', 'トップ率', ''].map((h) => el('th', { text: h })))),
      el('tbody', {}, trend.map((t) => el('tr', {}, [
        el('td', { text: formatDateTime(t.startedAt).slice(5) }),
        el('td', { text: formatRate(t.successRate) }),
        el('td', { text: formatRate(t.topRate) }),
        el('td', { class: 'bar-cell' }, [bar(t.successRate), bar(t.topRate, 'top')]),
      ]))),
    ]),
  ]);
}

function trendGraph() {
  const points = chartPoints(state.history, state.graphRange);
  const range = segButtons('graph-range', [[10, '直近10回'], [30, '直近30回'], [0, '全期間']], state.graphRange, (v) => {
    state.graphRange = v;
    renderHistory();
  });
  if (!points.length) return el('div', {}, [range, el('p', { class: 'empty', text: '完了した練習がありません' })]);
  return el('div', {}, [
    range,
    el('div', { class: 'legend' }, [
      el('span', { class: 'legend-item' }, [el('i', { class: 'key key-success' }), '成功率']),
      el('span', { class: 'legend-item' }, [el('i', { class: 'key key-top' }), 'トップ率']),
    ]),
    lineChart(points),
    el('p', { class: 'meta chart-note', text: `完了した練習 ${points.length}回（左が古い順）。グラフをタップ・なぞると、その回の数値を上に表示します` }),
  ]);
}

const SVG_NS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs = {}, text) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text !== undefined) node.textContent = text;
  return node;
}

/** 月/日（先頭の0なし。例：11/7） */
function monthDay(iso) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

/** 成功率・トップ率の折れ線グラフ（0〜100% の1軸） */
function lineChart(points) {
  const W = 340, H = 220, L = 36, R = 64, T = 12, B = 28;
  const pw = W - L - R, ph = H - T - B;
  const n = points.length;
  const x = (i) => (n === 1 ? L + pw / 2 : L + (i * pw) / (n - 1));
  const y = (v) => T + ((100 - v) / 100) * ph;

  const root = svg('svg', {
    viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', tabindex: '0',
    'aria-label': '成功率とトップ率の推移。左右キーで各回の数値を表示',
  });

  // 目盛り（控えめな横線）
  for (const v of [0, 25, 50, 75, 100]) {
    root.append(svg('line', { x1: L, x2: L + pw, y1: y(v), y2: y(v), class: v === 0 ? 'axis' : 'grid' }));
    root.append(svg('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'tick' }, `${v}%`));
  }
  // 横軸：最初・中央・最後の日付
  const xTicks = n === 1 ? [0] : n === 2 ? [0, 1] : [0, Math.floor((n - 1) / 2), n - 1];
  xTicks.forEach((i, k) => {
    const anchor = n === 1 ? 'middle' : k === 0 ? 'start' : k === xTicks.length - 1 ? 'end' : 'middle';
    root.append(svg('text', { x: x(i), y: H - 8, 'text-anchor': anchor, class: 'tick' }, monthDay(points[i].startedAt)));
  });

  const series = [
    { key: 'successRate', cls: 'success', label: '成功' },
    { key: 'topRate', cls: 'top', label: 'トップ' },
  ];
  const showMarkers = n <= 30;
  for (const sr of series) {
    if (n > 1) {
      const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[sr.key]).toFixed(1)}`).join('');
      root.append(svg('path', { d, class: `line line-${sr.cls}` }));
    }
    if (showMarkers || n === 1) {
      points.forEach((p, i) => {
        // 成功率は丸、トップ率は四角（色に頼らず区別できるように）
        root.append(sr.cls === 'success'
          ? svg('circle', { cx: x(i), cy: y(p[sr.key]), r: 4, class: `dot dot-${sr.cls}` })
          : svg('rect', { x: x(i) - 4, y: y(p[sr.key]) - 4, width: 8, height: 8, rx: 1, class: `dot dot-${sr.cls}` }));
      });
    }
  }
  // 右端に最新回の値を直接表示（重ならないようにずらす）
  const last = points[n - 1];
  const ys = spreadLabels(series.map((sr) => y(last[sr.key]) + 4), 14, T + 4, T + ph + 4);
  series.forEach((sr, k) => {
    root.append(svg('text', { x: L + pw + 8, y: ys[k], class: 'end-label' }, `${sr.label} ${Math.round(last[sr.key])}%`));
  });

  // 縦線＋吹き出し（タップ・ドラッグ・左右キー）
  const cross = svg('line', { x1: 0, x2: 0, y1: T, y2: T + ph, class: 'crosshair', visibility: 'hidden' });
  root.append(cross);
  const hit = svg('rect', { x: L - 12, y: 0, width: pw + 24, height: H, class: 'hit' });
  root.append(hit);

  // 選んだ回の数値はグラフの上の欄に出す（指や吹き出しで線を隠さないように）
  const tip = el('div', { class: 'chart-readout', 'aria-live': 'polite' });
  const wrap = el('div', { class: 'chart-wrap' }, [tip, root]);
  let current = -1;

  const show = (i) => {
    current = Math.max(0, Math.min(n - 1, i));
    const p = points[current];
    cross.setAttribute('x1', x(current));
    cross.setAttribute('x2', x(current));
    cross.setAttribute('visibility', 'visible');
    const row = (cls, label, value) => el('div', { class: 'tip-row' }, [
      el('i', { class: `key key-${cls}` }), el('b', { text: formatRate(value) }), el('span', { text: label }),
    ]);
    tip.replaceChildren(
      el('div', { class: 'tip-head' }, [
        el('span', { class: 'tip-date', text: formatDateTime(p.startedAt) }),
        el('span', { class: 'tip-sub', text: `${p.club} / ${MODE_LABELS[p.mode]} / ${p.total}球` }),
      ]),
      el('div', { class: 'tip-rows' }, [row('success', '成功率', p.successRate), row('top', 'トップ率', p.topRate)]),
    );
  };
  const indexAt = (clientX) => {
    const rect = root.getBoundingClientRect();
    const vx = ((clientX - rect.left) / rect.width) * W;
    return n === 1 ? 0 : Math.round(((vx - L) / pw) * (n - 1));
  };
  hit.addEventListener('pointerdown', (e) => show(indexAt(e.clientX)));
  hit.addEventListener('pointermove', (e) => show(indexAt(e.clientX)));
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { show(current < 0 ? n - 1 : current - 1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { show(current < 0 ? 0 : current + 1); e.preventDefault(); }
  });
  show(n - 1); // 最初は最新の回を表示
  return wrap;
}

function renderHistory() {
  const body = $('historyBody');
  if (!state.history.length) {
    body.replaceChildren(el('p', { class: 'empty', text: 'まだ練習記録がありません' }));
    return;
  }
  const shots = overallShots(state.history);
  const all = summarize(shots);
  const completedCount = completedSessions(state.history).length;

  const overall = el('div', { class: 'card' }, [
    el('h2', { text: '全体の成績' }),
    el('p', { class: 'meta', text: `完了した練習 ${completedCount}回・${all.total}球（途中終了は含めません）` }),
    rateCards(all),
  ]);

  const trendCard = el('div', { class: 'card' }, [
    el('div', { class: 'card-head' }, [
      el('h2', { text: '成績推移' }),
      segButtons('trend-view', [['table', '表'], ['graph', 'グラフ']], state.trendView, (v) => { state.trendView = v; renderHistory(); }),
    ]),
    state.trendView === 'graph' ? trendGraph() : trendTable(),
  ]);

  const list = el('ul', { class: 'history-list' }, sortHistory(state.history).map((s) => {
    const sum = summarize(s.shots);
    return el('li', {}, el('a', { class: 'history-item', href: `#/session/${encodeURIComponent(s.id)}` }, [
      el('div', { class: 'h-main' }, [
        el('div', { class: 'h-date' }, [formatDateTime(s.startedAt), s.status === 'aborted' ? el('span', { class: 'badge', text: '途中終了' }) : null]),
        el('div', { class: 'h-sub', text: `${MODE_LABELS[s.mode]} / ${s.club} / ${sum.total}球` }),
      ]),
      el('div', { class: 'h-rates' }, [
        el('div', {}, ['成功 ', el('b', { text: formatRate(sum.successRate) })]),
        el('div', {}, ['トップ ', el('b', { text: formatRate(sum.topRate) })]),
      ]),
      el('span', { class: 'h-arrow', text: '›' }),
    ]));
  }));

  body.replaceChildren(
    overall,
    trendCard,
    el('div', { class: 'card' }, [el('h2', { text: '距離別（全体）' }), distanceTable(shots)]),
    el('div', { class: 'card' }, [el('h2', { text: 'クラブ別（全体）' }), clubTable(shots)]),
    el('div', { class: 'card' }, [el('h2', { text: '練習履歴' }), list]),
  );
}

// ---- 起動 ----

function init() {
  const loaded = loadAll();
  state.settings = loaded.settings;
  state.history = loaded.history;
  state.active = loaded.active;
  if (loaded.errors.length) showError('保存データの一部を読み込めませんでした。読めなかったデータは別名で端末に残しています。');

  buildHome();
  buildPlay();
  buildResult();
  $('errorClose').addEventListener('click', hideError);
  window.addEventListener('hashchange', route);
  route();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

init();
