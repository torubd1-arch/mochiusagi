// がめんの くみたてと そうさ
import {
  EVENTS, LEVELS, MAX_PLAYERS, NAME_MAX, CPU_NAME, COLORS, DECATHLON_TRIVIA,
  newMatch, currentEvent, currentPlayer, isCpuTurn, matchAct, finishTurn, nextTurn, eventComplete, totals, standings, eventStandings,
  actionsOf, cpuAction, trayOf, initEvent, isValidMatch, updateBest, addToRanking, emptyRecords, makeBackup, parseBackup,
} from './logic.js';
import * as store from './store.js';
import { Sound } from './sound.js';
import { renderTray } from './dice.js';
import { createStage, athlete, eventArt, confetti, wait } from './stage.js';

const APP_VERSION = '2.0.0';
const $ = (sel, root = document) => root.querySelector(sel);
const view = $('#view');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const today = () => new Date().toLocaleDateString('ja-JP');
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const MEDAL = ['🥇', '🥈', '🥉'];

let settings = store.loadSettings();
let records = store.loadRecords();
let names = store.loadNames();
let numPlayers = Math.max(1, Math.min(MAX_PLAYERS, names.length || 1));
let match = null;
let play = null;
let busy = false;
/** がめんが かわったら ふえる。まえの がめんの タイマーを むしする ため */
let gen = 0;
let pendingReload = false;

Sound.setMuted(settings.muted);

const robotOn = () => settings.robot && numPlayers < MAX_PLAYERS;
const chip = (p, i) => `<span class="pchip c-${p.color}">${esc(p.name)}${p.cpu ? ' 🤖' : ''}</span>`;

// ───────── タイトル ─────────

function namesHtml() {
  let html = '';
  for (let i = 0; i < numPlayers; i++) {
    html += `<label class="name-row"><span class="dot c-${COLORS[i]}">${i + 1}</span>
      <input type="text" maxlength="${NAME_MAX}" value="${esc(names[i] ?? '')}" placeholder="${i + 1}P の 名前" data-i="${i}" autocomplete="off" enterkeyhint="done"></label>`;
  }
  return html;
}

function robotHtml() {
  if (numPlayers >= MAX_PLAYERS) return '<p class="hint">4人の ときは ロボくんは 入れないよ</p>';
  return `<div class="robot-row">
      <button class="toggle ${settings.robot ? 'on' : ''}" data-act="robot" aria-pressed="${settings.robot}">🤖 ${CPU_NAME}と たいせん：<b>${settings.robot ? 'する' : 'しない'}</b></button>
      ${settings.robot ? `<div class="seg small" role="group" aria-label="${CPU_NAME}の つよさ">${LEVELS.map((l) => `<button data-level="${l.key}" class="${settings.level === l.key ? 'on' : ''}" aria-pressed="${settings.level === l.key}">${l.name}</button>`).join('')}</div>` : ''}
    </div>`;
}

function showTitle() {
  gen++;
  play = null;
  match = null;
  closeModal();
  Sound.stopBgm();
  if (pendingReload) location.reload();
  const saved = store.loadMatch(isValidMatch);
  const se = saved ? EVENTS[saved.eventIndex] : null;
  view.innerHTML = `<section class="screen title-screen">
    <div class="hero">
      <div class="hero-ath">${['red', 'blue', 'green'].map((c, i) => `<div class="ha h${i}">${athlete(c, { num: String(i + 1) })}</div>`).join('')}</div>
      <h1 class="logo"><span>デカスロン</span><small>10しゅもく ダイスゲーム</small></h1>
      <p class="sub">サイコロで りくじょう 10しゅもくに ちょうせん！</p>
    </div>
    ${saved ? `<button class="btn resume" data-act="resume">▶ つづきから<small>${se.icon} ${se.name}（${saved.players.map((p) => esc(p.name)).join('・')}）</small></button>` : ''}
    <div class="card setup">
      <h2>なん人で あそぶ？</h2>
      <div class="seg" role="group" aria-label="人数">${[1, 2, 3, 4].map((n) => `<button data-n="${n}" class="${n === numPlayers ? 'on' : ''}" aria-pressed="${n === numPlayers}">${n}人</button>`).join('')}</div>
      <div class="names">${namesHtml()}</div>
      <div class="robot">${robotHtml()}</div>
      <button class="btn start" data-act="start">🏁 しあい スタート！</button>
    </div>
    <div class="links">
      <button class="btn sub" data-act="about">❓ デカスロンって？</button>
      <button class="btn sub" data-act="records">🏅 ランキング</button>
      <button class="btn sub" data-act="settings">⚙️ せってい</button>
    </div>
    ${isStandalone() ? '' : '<button class="linkbtn" data-act="install">📲 ホームがめんに 入れて あそぶには？</button>'}
  </section>`;
}

function readNames() {
  view.querySelectorAll('.names input').forEach((inp) => (names[+inp.dataset.i] = inp.value.trim()));
  names = names.slice(0, MAX_PLAYERS);
}

function startMatch(list, robot, level) {
  Sound.unlock();
  match = newMatch(list, { robot, level });
  store.saveMatch(match);
  showIntro();
}

// ───────── 上の バー・とくてんひょう ─────────

function topbar() {
  const ev = currentEvent(match);
  return `<header class="topbar">
    <button class="iconbtn" data-act="quit" aria-label="タイトルに もどる">🏠</button>
    <div class="board">
      <span class="day">${ev.day}日目</span>
      <span class="ev-step">${ev.icon} ${match.eventIndex + 1}/${EVENTS.length}</span>
    </div>
    <button class="iconbtn" data-act="scores" aria-label="とくてんひょう">📊</button>
    <button class="iconbtn" data-act="mute" aria-label="音の オン・オフ">${settings.muted ? '🔇' : '🔊'}</button>
  </header>`;
}

/** 10しゅもくの とくてんひょう（ごうけい つき） */
function scoreTable(m, { here = true } = {}) {
  const tot = totals(m);
  const st = standings(m);
  const head = m.players.map((p, i) => `<th class="c-${p.color}"><span>${esc(p.name)}${p.cpu ? '🤖' : ''}</span></th>`).join('');
  const rows = EVENTS.map((e, k) => {
    const now = here && !m.over && k === m.eventIndex;
    const cells = m.players
      .map((_, p) => {
        const v = m.scores[p][k];
        const top = v != null && m.players.length > 1 && v === Math.max(...m.scores.map((r) => r[k] ?? -999));
        return `<td class="${top ? 'top' : ''}">${v == null ? (now && p === m.turn ? '▶' : '') : v}</td>`;
      })
      .join('');
    return `<tr class="${now ? 'now' : ''} ${k === 5 ? 'day2' : ''}"><th>${e.icon} ${e.name}</th>${cells}</tr>`;
  }).join('');
  const foot = m.players
    .map((_, p) => {
      const r = st.find((x) => x.p === p).rank;
      return `<td>${tot[p]}${m.players.length > 1 ? `<small>${r}い</small>` : ''}</td>`;
    })
    .join('');
  return `<div class="score-wrap"><table class="score-table n${m.players.length}"><thead><tr><th>しゅもく</th>${head}</tr></thead><tbody>${rows}</tbody><tfoot><tr><th>ごうけい</th>${foot}</tr></tfoot></table></div>`;
}

function refreshSide() {
  const side = view.querySelector('.side-score');
  if (side && match) side.innerHTML = `<h3>📊 とくてんひょう</h3>${scoreTable(match)}`;
}

// ───────── しゅもくの はじまり ─────────

function showIntro() {
  gen++;
  play = null;
  const ev = currentEvent(match);
  Sound.bgm('play');
  const order = match.players.map((p, i) => chip(p, i)).join('<span class="arrow">→</span>');
  view.innerHTML = `<section class="screen intro">
    ${topbar()}
    <div class="card ev-card">
      <div class="ev-progress">${EVENTS.map((e, i) => `<span class="${i < match.eventIndex ? 'done' : i === match.eventIndex ? 'now' : ''} ${i === 5 ? 'd2' : ''}">${e.icon}</span>`).join('')}</div>
      <p class="ev-no">${ev.day}日目　だい ${match.eventIndex + 1} しゅもく</p>
      ${eventArt(ev, match.players[0].color)}
      <h2 class="ev-name">${ev.icon} ${ev.name}</h2>
      <h3 class="rules-h">🎲 ルール</h3>
      <ul class="rules">${ev.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
      <details class="trivia" open>
        <summary>📖 ほんものの ${ev.name}の おはなし</summary>
        <ul>${ev.trivia.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      </details>
      ${match.players.length > 1 ? `<div class="order"><small>じゅんばん</small>${order}</div>` : ''}
    </div>
    <button class="btn start" data-act="go">🔫 よーい、スタート！</button>
    ${match.eventIndex > 0 ? `<details class="card mini-score"><summary>📊 ここまでの とくてん</summary>${scoreTable(match)}</details>` : ''}
  </section>`;
}

// ───────── しあい ─────────

function showPlay() {
  gen++;
  const ev = currentEvent(match);
  view.innerHTML = `<section class="screen play ev-${ev.id}">
    ${topbar()}
    <div class="play-main">
      <div class="turn" id="turn"></div>
      <div class="stage-wrap"><div id="stage"></div></div>
      <p class="msg" id="msg" aria-live="polite"></p>
      <div class="tray" id="tray"></div>
      <div class="actions" id="actions"></div>
      <p class="hint small" id="hint"></p>
    </div>
    <aside class="side-score"></aside>
  </section>`;
  const ctx = { players: match.players, scores: match.players.map((_, p) => match.scores[p][match.eventIndex]) };
  play = { ev, ctx, stage: createStage($('#stage'), ev, ctx), tray: $('#tray'), msg: $('#msg'), actions: $('#actions'), turn: $('#turn'), hint: $('#hint') };
  startTurn();
}

/** プレイヤーの ばんの はじまり */
function startTurn() {
  const p = currentPlayer(match);
  play.ctx.scores = match.players.map((_, q) => match.scores[q][match.eventIndex]);
  play.stage.setPlayer(match.turn);
  const tot = totals(match)[match.turn];
  play.turn.className = `turn c-${p.color} flash`;
  play.turn.innerHTML = `<span class="tnum">${match.turn + 1}</span><b>${esc(p.name)}${p.cpu ? ' 🤖' : ''}</b><span>の ばん！</span><small>ごうけい ${tot}てん</small>`;
  refreshSide();
  syncAll();
  play.msg.textContent = p.cpu ? `${CPU_NAME}の ばんだよ` : 'がんばって！';
  Sound.play('pop');
  maybeCpu();
}

function syncAll() {
  const s = match.ev;
  const ev = play.ev;
  renderTray(play.tray, trayOf(ev, s), { tapable: ev.tapable });
  play.tray.classList.toggle('pickable', !!ev.tapable && !isCpuTurn(match));
  play.stage.sync(s);
  play.hint.textContent = s.done ? '' : ev.hint(s);
  renderActions();
}

function renderActions() {
  const s = match.ev;
  if (s.done) {
    play.actions.innerHTML = '';
    return;
  }
  if (isCpuTurn(match)) {
    play.actions.innerHTML = `<button class="btn act cpu" disabled>🤖 ${CPU_NAME}が かんがえちゅう…</button>`;
    return;
  }
  const list = actionsOf(play.ev, s);
  const counts = list.filter((a) => a.group === 'count');
  const btns = list.filter((a) => !a.group);
  let html = '';
  if (counts.length) {
    html += `<div class="count-row"><span>サイコロの 数</span><div class="seg dice-n">${counts
      .map((a) => `<button data-a="${a.id}" data-arg="${a.arg}" class="${a.on ? 'on' : ''}" aria-pressed="${!!a.on}" ${busy ? 'disabled' : ''}>${a.label}</button>`)
      .join('')}</div></div>`;
  }
  html += btns
    .map((a) => `<button class="btn act ${a.main ? 'main' : ''} ${a.id === 'end' ? 'quiet' : ''}" data-a="${a.id}" ${a.disabled || busy ? 'disabled' : ''}>${esc(a.label)}</button>`)
    .join('');
  play.actions.innerHTML = html;
}

function maybeCpu() {
  if (!match || !play || match.ev.done || !isCpuTurn(match)) return;
  const g = gen;
  const a = cpuAction(play.ev, match.ev, match.level);
  setTimeout(
    () => {
      if (g !== gen || busy || !isCpuTurn(match)) return;
      doAction(a.id, a.arg);
    },
    a.id === 'tap' || a.id === 'n' ? 450 : 800,
  );
}

async function doAction(id, arg) {
  if (busy || !match || !play || match.ev.done) return;
  const g = gen;
  const before = match.ev;
  const next = matchAct(match, id, Math.random, arg);
  if (next === match) {
    if (id === 'tap') Sound.play('no');
    return;
  }
  match = next;
  const s = match.ev;
  const ev = play.ev;
  // サイコロを えらぶ・数を かえる だけなら すぐ
  if (id === 'tap' || id === 'n') {
    const picked = s.sel && before.sel && s.sel.length > before.sel.length;
    Sound.play(id === 'n' ? 'tap' : picked ? 'keep' : s.sel && before.sel && s.sel.length < before.sel.length ? 'unkeep' : 'no');
    play.msg.textContent = s.msg;
    syncAll();
    maybeCpu();
    return;
  }
  busy = true;
  play.actions.querySelectorAll('button').forEach((b) => (b.disabled = true));
  store.saveMatch(match);
  if (s.rolled.length) {
    Sound.play('dice');
    const ms = renderTray(play.tray, trayOf(ev, s), { rolled: s.rolled, tapable: ev.tapable });
    play.tray.classList.add('rolling');
    await wait(ms);
    if (g !== gen) return;
    play.tray.classList.remove('rolling');
    Sound.play('land');
  }
  play.msg.textContent = s.msg;
  play.stage.sync(s);
  if (s.last) await play.stage.update(s, before);
  if (g !== gen) return;
  busy = false;
  if (s.done) {
    syncAll();
    await wait(300);
    if (g !== gen) return;
    endTurn();
    return;
  }
  syncAll();
  maybeCpu();
}

// ───────── 1人ぶんの けっか ─────────

function endTurn() {
  const ev = currentEvent(match);
  const p = currentPlayer(match);
  match = finishTurn(match);
  const score = match.scores[match.turn][match.eventIndex];
  const up = updateBest(records, ev.id, p, score, today());
  records = up.records;
  store.saveRecords(records);
  store.saveMatch(match);
  refreshSide();
  const all = eventComplete(match);
  const lastEvent = match.eventIndex >= EVENTS.length - 1;
  const nextP = all ? null : match.players[match.turn + 1];
  const many = match.players.length > 1;
  const st = eventStandings(match);
  const list = many
    ? `<ol class="ev-rank">${st
        .map(({ p: q, rank }) => `<li class="${q === match.turn ? 'me' : ''}"><span class="rk">${all ? MEDAL[rank - 1] ?? `${rank}い` : ''}</span>${chip(match.players[q], q)}<b>${match.scores[q][match.eventIndex]}てん</b></li>`)
        .join('')}</ol>`
    : '';
  const label = nextP
    ? `つぎは ${esc(nextP.name)}${nextP.cpu ? ' 🤖' : ''}の ばん ▶`
    : lastEvent
      ? '🏆 けっか はっぴょう！'
      : 'つぎの しゅもくへ ▶';
  const ov = document.createElement('div');
  ov.className = 'overlay result';
  ov.innerHTML = `<div class="result-card c-${p.color}">
    <p class="ev-name">${ev.icon} ${ev.name}</p>
    <p class="who">${esc(p.name)}${p.cpu ? ' 🤖' : ''}</p>
    <h2><b>${score}</b>てん</h2>
    ${up.isNew ? `<p class="newrec">🎉 ${ev.name}の しんきろく！</p>` : ''}
    ${list}
    ${all ? `<details class="mini-score"><summary>📊 とくてんひょう</summary>${scoreTable(match, { here: false })}</details>` : ''}
    <p class="total">${many ? `${esc(p.name)}の ` : ''}ごうけい <b>${totals(match)[match.turn]}</b>てん</p>
    <button class="btn start" data-act="next">${label}</button>
  </div>`;
  view.querySelector('.screen').appendChild(ov);
  if (score > 0) {
    Sound.play('fanfare');
    if (up.isNew || (all && many)) confetti(ov, 40);
  } else Sound.play('bad');
  if (up.isNew) setTimeout(() => Sound.play('record'), 900);
}

function goNext() {
  const before = match.eventIndex;
  match = nextTurn(match);
  if (match.over) {
    const r = addToRanking(records, match, today());
    records = r.records;
    store.saveRecords(records);
    store.clearMatch();
    showFinal(r.ranks);
    return;
  }
  store.saveMatch(match);
  if (match.eventIndex !== before || !play) showIntro();
  else {
    view.querySelector('.overlay')?.remove();
    startTurn();
  }
}

// ───────── さいごの けっか ─────────

function showFinal(ranks) {
  gen++;
  play = null;
  Sound.stopBgm();
  Sound.play('victory');
  setTimeout(() => Sound.bgm('ending'), 2200);
  const st = standings(match);
  const many = match.players.length > 1;
  const win = st.filter((x) => x.rank === 1).map((x) => match.players[x.p]);
  const title = many ? (win.length > 1 ? 'りょうしゃ ゆうしょう！' : `${esc(win[0].name)} ゆうしょう！`) : 'デカスロン かんそう！';
  const podium = st
    .map(
      ({ p, total, rank }) => `<div class="fb c-${match.players[p].color} r${rank}">
        <span class="medal">${MEDAL[rank - 1] ?? `${rank}い`}</span>
        <div class="fb-ath">${athlete(match.players[p].color, { robot: match.players[p].cpu, num: String(p + 1) })}</div>
        <small>${esc(match.players[p].name)}${match.players[p].cpu ? ' 🤖' : ''}</small>
        <b data-count="${total}">0</b><span>てん</span>
        ${ranks[p] ? `<em>ランキング ${ranks[p]}い！</em>` : ''}
      </div>`,
    )
    .join('');
  view.innerHTML = `<section class="screen final">
    <div class="trophy">🏆</div>
    <h1>${title}</h1>
    ${many ? '' : '<p class="sub">10しゅもく ぜんぶ おわったよ。キング・オブ・アスリート！</p>'}
    <div class="final-board n${match.players.length}">${podium}</div>
    <div class="card">${scoreTable(match, { here: false })}</div>
    <button class="btn start" data-act="again">🔁 もういちど あそぶ</button>
    <div class="links two">
      <button class="btn sub" data-act="records">🏅 ランキング</button>
      <button class="btn sub" data-act="title">🏠 タイトルへ</button>
    </div>
  </section>`;
  confetti(view.querySelector('.final'), 90);
  view.querySelectorAll('[data-count]').forEach((b) => {
    const to = +b.dataset.count;
    const step = Math.max(1, Math.ceil(Math.abs(to) / 40));
    let v = 0;
    const tick = () => {
      v = to >= 0 ? Math.min(to, v + step) : Math.max(to, v - step);
      b.textContent = v;
      if (v !== to) setTimeout(tick, 40);
    };
    setTimeout(tick, 400);
  });
}

// ───────── まど（ランキング・せってい・せつめい） ─────────

function openModal(html) {
  closeModal();
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}<button class="btn sub close" data-act="close">とじる</button></div>`;
  document.body.appendChild(m);
  m.addEventListener('click', (e) => {
    if (e.target === m) closeModal();
  });
}
function closeModal() {
  document.querySelector('.modal')?.remove();
}

function showRecords() {
  const rank = records.ranking.length
    ? `<ol class="ranking">${records.ranking.map((r, i) => `<li><span class="rk">${MEDAL[i] ?? `${i + 1}`}</span><span class="nm">${esc(r.name)}</span><b>${r.score}てん</b><small>${esc(r.date)}</small></li>`).join('')}</ol>`
    : '<p class="hint">まだ きろくが ないよ。あそんで みよう！</p>';
  const best = EVENTS.map((e) => {
    const b = records.best[e.id];
    return `<li><span>${e.icon} ${e.name}</span>${b ? `<b>${b.value}てん</b><small>${esc(b.name)}・${esc(b.date)}</small>` : '<small>まだ ないよ</small>'}</li>`;
  }).join('');
  openModal(`<h2>🏅 ランキング</h2>
    <h3>ごうけい てん トップ10</h3>${rank}
    <h3>しゅもくごとの さいこう きろく</h3><ul class="best-list">${best}</ul>
    <p class="hint">${CPU_NAME}の きろくは のらないよ</p>`);
}

function showScores() {
  if (!match) return;
  openModal(`<h2>📊 とくてんひょう</h2>${scoreTable(match)}`);
}

function showAbout() {
  const day = (d) =>
    EVENTS.filter((e) => e.day === d)
      .map((e) => `<li>${e.icon} ${e.name}</li>`)
      .join('');
  openModal(`<h2>❓ デカスロンって？</h2>
    <ul class="about">${DECATHLON_TRIVIA.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    <div class="days"><div><h3>1日目</h3><ol>${day(1)}</ol></div><div><h3>2日目</h3><ol>${day(2)}</ol></div></div>
    <h3>このゲームの あそびかた</h3>
    <ul class="about">
      <li>しゅもくごとに、サイコロの ふりかたが ちがうよ。はじまる まえに ルールが 出るので よく 読んでね。</li>
      <li>しゅもくの てんを たした「ごうけい」が いちばん 高い 人の かち！</li>
      <li>きいろく ひかった サイコロは「えらべる」しるし。タップすると とっておけるよ。もう いちど タップで もどせるよ。</li>
    </ul>`);
}

function showSettings() {
  openModal(`<h2>⚙️ せってい</h2>
    <button class="btn sub wide" data-act="mute">${settings.muted ? '🔇 音：オフ' : '🔊 音：オン'}</button>
    <h3>バックアップ</h3>
    <p class="hint">きろくを ファイルに 書き出して おけるよ。アプリを けすと きろくも きえるので ときどき 書き出してね。</p>
    <div class="row2"><button class="btn sub" data-act="export">📤 書き出す</button><label class="btn sub file">📥 読みこむ<input type="file" accept="application/json,.json" data-act="import" hidden></label></div>
    <h3>きろくを けす</h3>
    <button class="btn danger wide" data-act="reset">🗑️ きろくを ぜんぶ けす</button>
    ${isStandalone() ? '' : '<button class="linkbtn" data-act="install">📲 ホームがめんに 入れて あそぶには？</button>'}
    <p class="ver">デカスロン ダイスゲーム ver.${APP_VERSION}</p>`);
}

function showInstall() {
  openModal(`<h2>📲 ホームがめんに 入れる</h2>
    <h3>iPhone・iPad（Safari）</h3>
    <ol class="steps"><li>下（iPad は 上）の「共有」ボタン <b>⬆️</b> を おす</li><li>「ホーム画面に追加」を えらぶ</li><li>右上の「追加」を おす</li></ol>
    <h3>アンドロイド（Chrome）</h3>
    <ol class="steps"><li>右上の <b>⋮</b> を おす</li><li>「ホーム画面に追加」を えらぶ</li></ol>
    <p class="hint">ホームがめんの アイコンから ひらくと、がめんいっぱいで あそべるよ。インターネットが なくても あそべるよ。</p>`);
}

function toast(text) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

function exportBackup() {
  const data = makeBackup({ records, settings });
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `decathlon-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('書き出したよ');
}

async function importBackup(file) {
  try {
    const data = parseBackup(await file.text());
    if (!confirm('いまの きろくを、このファイルの きろくに おきかえる？')) return;
    records = data.records;
    settings = { ...settings, ...data.settings };
    store.saveRecords(records);
    store.saveSettings(settings);
    Sound.setMuted(settings.muted);
    closeModal();
    toast('読みこんだよ');
  } catch (e) {
    toast(e.message || '読みこめませんでした');
  }
}

// ───────── そうさ ─────────

function toggleMute() {
  Sound.unlock();
  settings = { ...settings, muted: !settings.muted };
  store.saveSettings(settings);
  Sound.setMuted(settings.muted);
  document.querySelectorAll('[data-act="mute"]').forEach((b) => {
    b.textContent = b.classList.contains('iconbtn') ? (settings.muted ? '🔇' : '🔊') : settings.muted ? '🔇 音：オフ' : '🔊 音：オン';
  });
  if (!settings.muted && match) Sound.bgm(view.querySelector('.final') ? 'ending' : 'play');
}

function refreshSetup() {
  $('.names', view).innerHTML = namesHtml();
  $('.robot', view).innerHTML = robotHtml();
}

document.addEventListener('click', (e) => {
  const seg = e.target.closest('.seg button[data-n]');
  if (seg) {
    readNames();
    numPlayers = +seg.dataset.n;
    view.querySelectorAll('.seg button[data-n]').forEach((b) => {
      b.classList.toggle('on', b === seg);
      b.setAttribute('aria-pressed', b === seg);
    });
    refreshSetup();
    Sound.unlock();
    Sound.play('tap');
    return;
  }
  const lv = e.target.closest('.seg button[data-level]');
  if (lv) {
    readNames();
    settings = { ...settings, level: lv.dataset.level };
    store.saveSettings(settings);
    refreshSetup();
    Sound.unlock();
    Sound.play('tap');
    return;
  }
  const die = e.target.closest('.tray .die');
  if (die && play && !isCpuTurn(match)) {
    Sound.unlock();
    doAction('tap', +die.dataset.i);
    return;
  }
  const a = e.target.closest('[data-a]');
  if (a && play) {
    if (isCpuTurn(match)) return;
    Sound.unlock();
    doAction(a.dataset.a, a.dataset.arg === undefined ? undefined : +a.dataset.arg);
    return;
  }
  const btn = e.target.closest('[data-act]');
  if (!btn || btn.tagName === 'INPUT') return;
  const act = btn.dataset.act;
  switch (act) {
    case 'robot':
      readNames();
      settings = { ...settings, robot: !settings.robot };
      store.saveSettings(settings);
      refreshSetup();
      Sound.unlock();
      Sound.play('tap');
      break;
    case 'start':
      readNames();
      store.saveNames(names.slice(0, numPlayers));
      startMatch(names.slice(0, numPlayers), robotOn(), settings.level);
      break;
    case 'resume': {
      Sound.unlock();
      match = store.loadMatch(isValidMatch);
      if (!match) return showTitle();
      if (match.scores[match.turn][match.eventIndex] != null) return goNext();
      // とちゅうなら、その 人の その しゅもくの はじめから
      match = { ...match, ev: initEvent(currentEvent(match)) };
      showIntro();
      break;
    }
    case 'go':
      Sound.unlock();
      Sound.play('pan');
      showPlay();
      break;
    case 'next':
      goNext();
      break;
    case 'again': {
      const humans = match.players.filter((p) => !p.cpu).map((p) => p.name);
      startMatch(humans, match.players.some((p) => p.cpu), match.level);
      break;
    }
    case 'title':
    case 'quit':
      showTitle();
      break;
    case 'mute':
      toggleMute();
      break;
    case 'scores':
      showScores();
      break;
    case 'records':
      showRecords();
      break;
    case 'about':
      showAbout();
      break;
    case 'settings':
      showSettings();
      break;
    case 'install':
      showInstall();
      break;
    case 'close':
      closeModal();
      break;
    case 'export':
      exportBackup();
      break;
    case 'reset':
      if (confirm('きろくを ぜんぶ けしても いい？ もとに もどせないよ。')) {
        records = emptyRecords();
        store.saveRecords(records);
        closeModal();
        toast('けしたよ');
      }
      break;
  }
});

document.addEventListener('change', (e) => {
  if (e.target.matches('[data-act="import"]') && e.target.files[0]) importBackup(e.target.files[0]);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('.names input')) e.target.blur();
});

// アプリを うらに したら 音を 止める
document.addEventListener('visibilitychange', () => {
  if (document.hidden) Sound.stopBgm();
  else if (match && !settings.muted) Sound.bgm(view.querySelector('.final') ? 'ending' : 'play');
});

// ───────── オフライン（Service Worker） ─────────

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker
    .register('./sw.js')
    .then((reg) => {
      // ホームがめんの アプリは ひらきっぱなしに なりやすいので、もどってきた ときにも 新しい はんを たしかめる
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) reg.update().catch(() => {});
      });
    })
    .catch(() => {});
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) {
      hadController = true;
      return;
    }
    // しあい中は じゃまを しない。タイトルに もどった ときに 読みなおす
    if (!match && !play) location.reload();
    else pendingReload = true;
  });
}

showTitle();
