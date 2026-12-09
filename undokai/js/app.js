// がめんの くみたてと そうさ
import {
  TEAMS, EVENTS, MAX_PLAYERS, NAME_MAX, CPU_NAME, newMatch, currentEvent, playerFor, isCpuTurn, matchAct, finishEvent, nextEvent,
  matchWinner, teamNames, actionsOf, cpuAction, runValue, cmText, initEvent, isValidMatch, updateBest, addGame, emptyRecords,
  makeBackup, parseBackup,
} from './logic.js';
import * as store from './store.js';
import { Sound } from './sound.js';
import { renderTray } from './dice.js';
import { createStage, kid, pennants, confetti, wait } from './stage.js';

const APP_VERSION = '2.0.0';
const $ = (sel, root = document) => root.querySelector(sel);
const view = $('#view');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const today = () => new Date().toLocaleDateString('ja-JP');
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

let settings = store.loadSettings();
let records = store.loadRecords();
let legacy = store.loadLegacy();
let names = store.loadNames();
let numPlayers = Math.max(1, Math.min(MAX_PLAYERS, names.length || 1));
let match = null;
let play = null;
let busy = false;
/** がめんが かわったら ふえる。まえの がめんの タイマーを むしする ため */
let gen = 0;
let pendingReload = false;

Sound.setMuted(settings.muted);

// ───────── タイトル ─────────

function namesHtml() {
  let html = '';
  for (let i = 0; i < numPlayers; i++) {
    const t = i % 2;
    html += `<label class="name-row"><span class="chip t${t}">${TEAMS[t].short}</span>
      <input type="text" maxlength="${NAME_MAX}" value="${esc(names[i] ?? '')}" placeholder="${i + 1}P の 名前" data-i="${i}" autocomplete="off" enterkeyhint="done"></label>`;
  }
  if (numPlayers === 1) html += `<div class="name-row"><span class="chip t1">しろ</span><span class="cpu">🤖 ${CPU_NAME}（コンピュータ）</span></div>`;
  return html;
}

function showTitle() {
  gen++;
  play = null;
  match = null;
  Sound.stopBgm();
  if (pendingReload) location.reload();
  const saved = store.loadMatch(isValidMatch);
  view.innerHTML = `<section class="screen title-screen">
    ${pennants(16)}
    <div class="hero">
      <div class="hero-kids"><div class="hk t0">${kid(0)}</div><div class="hk t1">${kid(1)}</div></div>
      <h1 class="logo"><span>うんどうかい</span><small>ダイス ゲーム</small></h1>
      <p class="vs"><b class="t0">あかぐみ</b> たい <b class="t1">しろぐみ</b></p>
    </div>
    ${saved ? `<button class="btn resume" data-act="resume">▶ つづきから<small>${EVENTS[saved.eventIndex].icon} ${EVENTS[saved.eventIndex].name}（あか ${saved.points[0]} － ${saved.points[1]} しろ）</small></button>` : ''}
    <div class="card setup">
      <h2>なん人で あそぶ？</h2>
      <div class="seg" role="group" aria-label="人数">${[1, 2, 3, 4]
        .map((n) => `<button data-n="${n}" class="${n === numPlayers ? 'on' : ''}" aria-pressed="${n === numPlayers}">${n}人${n === 1 ? '<small>ロボくんと</small>' : ''}</button>`)
        .join('')}</div>
      <div class="names">${namesHtml()}</div>
      <p class="hint">あか・しろ こうごに 組わけ するよ</p>
      <button class="btn start" data-act="start">🏁 しあい スタート！</button>
    </div>
    <div class="links">
      <button class="btn sub" data-act="records">🏅 きろく</button>
      <button class="btn sub" data-act="settings">⚙️ せってい</button>
    </div>
    ${isStandalone() ? '' : '<button class="linkbtn" data-act="install">📲 ホームがめんに 入れて あそぶには？</button>'}
  </section>`;
}

function readNames() {
  view.querySelectorAll('.names input').forEach((inp) => (names[+inp.dataset.i] = inp.value.trim()));
  names = names.slice(0, MAX_PLAYERS);
}

function startMatch(list) {
  Sound.unlock();
  match = newMatch(list);
  store.saveMatch(match);
  showIntro();
}

// ───────── しゅもくの はじまり ─────────

function topbar() {
  return `<header class="topbar">
    <button class="iconbtn" data-act="quit" aria-label="タイトルに もどる">🏠</button>
    <div class="board" aria-label="とくてん">
      <span class="bt t0"><small>あか</small><b data-pt="0">${match.points[0]}</b></span>
      <span class="ev-step">${Math.min(match.eventIndex + 1, EVENTS.length)}/${EVENTS.length}</span>
      <span class="bt t1"><small>しろ</small><b data-pt="1">${match.points[1]}</b></span>
    </div>
    <button class="iconbtn" data-act="mute" aria-label="音の オン・オフ">${settings.muted ? '🔇' : '🔊'}</button>
  </header>`;
}

function showIntro() {
  gen++;
  const ev = currentEvent(match);
  Sound.bgm('play');
  const who = [0, 1].map((t) => (ev.id === 'relay' ? teamNames(match, t).join('・') : playerFor(match, t).name));
  view.innerHTML = `<section class="screen intro">
    ${topbar()}
    <div class="card ev-card">
      <div class="ev-progress">${EVENTS.map((e, i) => `<span class="${i < match.eventIndex ? 'done' : i === match.eventIndex ? 'now' : ''}">${e.icon}</span>`).join('')}</div>
      <p class="ev-no">だい ${match.eventIndex + 1} しゅもく</p>
      <div class="ev-icon">${ev.icon}</div>
      <h2 class="ev-name">${ev.name}</h2>
      ${ev.points === 20 ? '<p class="double">かつと 20てん！</p>' : '<p class="pts">かつと 10てん</p>'}
      <ul class="rules">${ev.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
      <div class="matchup"><span class="team t0">${esc(who[0])}</span><b>VS</b><span class="team t1">${esc(who[1])}</span></div>
    </div>
    <button class="btn start" data-act="go">🔫 よーい、ドン！</button>
  </section>`;
}

// ───────── しあい ─────────

function diceCount(ev, s) {
  if (ev.id === 'tamairi') return ev.balls;
  if (ev.id === 'softball') return 3;
  if (ev.id === 'habatobi') return 0;
  if (ev.id === 'relay') return ev.legs[Math.min(s.round, ev.legs.length) - 1];
  return 2;
}

function hintText(ev, s) {
  const t = s.teams[s.turn];
  if (s.phase === 'decide') {
    if (ev.id === 'kakekko' || ev.id === 'relay') {
      const v = runValue(s.dice);
      return s.dice.includes(6) ? `6が 出て ころんじゃった… ${v}マス。ふりなおす？` : `${v}マス すすめるよ。ふりなおす？`;
    }
    if (ev.id === 'softball') return `${ev.distance(s.dice)}m とびそう。なげる？ ふりなおす？`;
  }
  switch (ev.id) {
    case 'kakekko':
      return `ゴールまで あと ${Math.max(0, ev.goal - t.pos)}マス`;
    case 'tamairi':
      return `${s.round}/${ev.rounds}かいめ　いま ${t.balls}こ`;
    case 'shogai': {
      const o = ev.obstacles[Math.min(t.at, ev.obstacles.length - 1)];
      return `つぎは ${o.icon} ${o.name}。ごうけい ${o.need}いじょうで クリア！`;
    }
    case 'softball':
      return `${s.round}/${ev.rounds}かいめ　ベスト ${t.best}m`;
    case 'habatobi':
      return `${s.round}/${ev.rounds}かいめ　ベスト ${t.best ? cmText(t.best) : 'まだ なし'}`;
    case 'relay':
      return `${ev.runners[Math.min(s.round, ev.legs.length) - 1]}が 走るよ（サイコロ ${diceCount(ev, s)}こ）`;
    default:
      return '';
  }
}

function showPlay() {
  gen++;
  const ev = currentEvent(match);
  view.innerHTML = `<section class="screen play ev-${ev.id}">
    ${topbar()}
    <div class="stage-wrap"><div id="stage"></div></div>
    <div class="turn" id="turn"></div>
    <p class="msg" id="msg" aria-live="polite"></p>
    <div class="tray" id="tray"></div>
    <div class="actions" id="actions"></div>
  </section>`;
  play = { ev, stage: createStage($('#stage'), ev), tray: $('#tray'), msg: $('#msg'), actions: $('#actions'), turn: $('#turn') };
  syncTurn();
  idleTray();
  play.msg.textContent = hintText(ev, match.ev);
  renderActions();
  maybeCpu();
}

function syncTurn() {
  const s = match.ev;
  const ev = play.ev;
  play.stage.setNames([0, 1].map((t) => playerFor(match, t).name));
  play.stage.setTurn(s.turn, s);
  const p = playerFor(match, s.turn);
  const leg = ev.id === 'relay' ? `<small>${ev.runners[Math.min(s.round, ev.legs.length) - 1]}</small>` : '';
  play.turn.className = `turn t${s.turn} flash`;
  play.turn.innerHTML = `<span class="turn-chip">${TEAMS[s.turn].name}</span><b>${esc(p.name)}${p.cpu ? ' 🤖' : ''}</b><span>の ばん！</span>${leg}`;
}

function idleTray() {
  const s = match.ev;
  if (s.phase === 'ready') renderTray(play.tray, Array(diceCount(play.ev, s)).fill(null));
  else renderTray(play.tray, s.dice, { marks: s.marks });
  play.tray.classList.toggle('empty', play.tray.children.length === 0);
  play.tray.dataset.empty = play.ev.id === 'habatobi' ? 'じょそうで サイコロを ふるよ' : '';
}

function renderActions() {
  const s = match.ev;
  if (s.done) {
    play.actions.innerHTML = '';
    return;
  }
  if (isCpuTurn(match)) {
    play.actions.innerHTML = '<button class="btn act cpu" disabled>🤖 ロボくんが かんがえちゅう…</button>';
    return;
  }
  play.actions.innerHTML = actionsOf(play.ev, s)
    .map((a) => `<button class="btn act ${a.main ? 'main' : ''} t${s.turn}" data-a="${a.id}" ${a.disabled || busy ? 'disabled' : ''}>${esc(a.label)}</button>`)
    .join('');
}

function maybeCpu() {
  if (!match || match.ev.done || !isCpuTurn(match)) return;
  const g = gen;
  setTimeout(() => {
    if (g !== gen || busy) return;
    doAction(cpuAction(play.ev, match.ev));
  }, 900);
}

async function doAction(id) {
  if (busy || !match || !play || match.ev.done) return;
  const g = gen;
  const before = match.ev;
  const next = matchAct(match, id, Math.random);
  if (next === match) return;
  busy = true;
  play.actions.querySelectorAll('button').forEach((b) => (b.disabled = true));
  match = next;
  store.saveMatch(match);
  const s = match.ev;
  const ev = play.ev;
  if (s.rolled.length) {
    Sound.play('dice');
    const ms = renderTray(play.tray, s.dice, { rolled: s.rolled, marks: s.marks });
    play.tray.classList.remove('empty');
    play.tray.classList.add('rolling');
    await wait(ms);
    if (g !== gen) return;
    play.tray.classList.remove('rolling');
    Sound.play('land');
  }
  play.msg.textContent = s.msg || hintText(ev, s);
  if (s.last) await play.stage.update(s, before);
  if (g !== gen) return;
  if (s.done) {
    await wait(500);
    await play.stage.finish(s);
    if (g !== gen) return;
    busy = false;
    endEvent();
    return;
  }
  if (s.turn !== before.turn) {
    await wait(700);
    if (g !== gen) return;
    syncTurn();
    idleTray();
    play.msg.textContent = hintText(ev, s);
    Sound.play('pop');
  }
  busy = false;
  renderActions();
  maybeCpu();
}

// ───────── しゅもくの けっか ─────────

function bumpBoard() {
  [0, 1].forEach((t) => {
    const b = view.querySelector(`[data-pt="${t}"]`);
    if (b && b.textContent !== String(match.points[t])) {
      b.textContent = match.points[t];
      b.classList.add('bump');
    }
  });
}

function endEvent() {
  match = finishEvent(match);
  const res = match.results[match.results.length - 1];
  const up = updateBest(records, match, today());
  records = up.records;
  store.saveRecords(records);
  store.saveMatch(match);
  const ev = currentEvent(match);
  const w = res.winner;
  const last = match.eventIndex >= EVENTS.length - 1;
  const news = up.news[0];
  const ov = document.createElement('div');
  ov.className = `overlay result w${w}`;
  ov.innerHTML = `<div class="result-card">
    <div class="ev-icon">${ev.icon}</div>
    <p class="ev-name">${ev.name}</p>
    <h2>${w === -1 ? 'ひきわけ！' : `${TEAMS[w].name}の かち！`}</h2>
    <div class="res-row">${[0, 1]
      .map((t) => `<div class="res t${t} ${w === t ? 'win' : ''}"><small>${TEAMS[t].short}：${esc(res.players[t].join('・'))}</small><b>${esc(res.text[t])}</b><em>＋${res.gained[t]}てん</em></div>`)
      .join('')}</div>
    ${news ? `<p class="newrec">🎉 しんきろく！ ${esc(news.name)} ${esc(news.text)}</p>` : ''}
    <button class="btn start" data-act="next">${last ? '🏆 けっか はっぴょう！' : 'つぎの しゅもくへ ▶'}</button>
  </div>`;
  view.querySelector('.screen').appendChild(ov);
  bumpBoard();
  if (w === -1) Sound.play('draw');
  else {
    Sound.play('fanfare');
    confetti(ov, 50);
  }
  if (news) setTimeout(() => Sound.play('record'), 900);
}

function goNext() {
  match = nextEvent(match);
  if (match.over) {
    records = addGame(records, match, today());
    store.saveRecords(records);
    store.clearMatch();
    showFinal();
  } else {
    store.saveMatch(match);
    showIntro();
  }
}

function showFinal() {
  gen++;
  play = null;
  const w = matchWinner(match);
  Sound.stopBgm();
  Sound.play('victory');
  setTimeout(() => Sound.bgm('ending'), 2200);
  const rows = match.results
    .map((r) => {
      const e = EVENTS.find((x) => x.id === r.id);
      return `<tr><th>${e.icon} ${e.name}</th>${[0, 1].map((t) => `<td class="${r.winner === t ? 'win t' + t : ''}">${r.winner === t ? '🏅 ' : ''}${esc(r.text[t])}</td>`).join('')}</tr>`;
    })
    .join('');
  view.innerHTML = `<section class="screen final w${w}">
    ${pennants(16)}
    <div class="trophy">🏆</div>
    <h1>${w === -1 ? 'りょうほう ゆうしょう！' : `${TEAMS[w].name} ゆうしょう！`}</h1>
    <div class="final-board">${[0, 1]
      .map((t) => `<div class="fb t${t} ${w === t ? 'win' : ''}"><small>${TEAMS[t].name}</small><b data-count="${match.points[t]}">0</b><span>てん</span><p>${esc(teamNames(match, t).join('・'))}</p></div>`)
      .join('')}</div>
    <table class="res-table"><thead><tr><th>しゅもく</th><th class="t0">あか</th><th class="t1">しろ</th></tr></thead><tbody>${rows}</tbody></table>
    <button class="btn start" data-act="again">🔁 もういちど あそぶ</button>
    <button class="btn sub" data-act="title">🏠 タイトルへ</button>
  </section>`;
  confetti(view.querySelector('.final'), 90);
  view.querySelectorAll('[data-count]').forEach((b) => {
    const to = +b.dataset.count;
    let v = 0;
    const tick = () => {
      v = Math.min(to, v + 2);
      b.textContent = v;
      if (v < to) setTimeout(tick, 45);
    };
    setTimeout(tick, 400);
  });
}

// ───────── まど（きろく・せってい・ホームがめん） ─────────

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
  const [r, w, d] = records.tally;
  const best = EVENTS.filter((e) => e.record)
    .map((e) => {
      const b = records.best[e.id];
      return `<li><span>${e.icon} ${e.name}</span>${b ? `<b>${esc(e.record.unit(b.value))}</b><small>${esc(b.name)}${b.cpu ? ' 🤖' : ''}・${esc(b.date)}</small>` : '<small>まだ ないよ</small>'}</li>`;
    })
    .join('');
  const games = records.games
    .slice(0, 10)
    .map(
      (g) =>
        `<li><small>${esc(g.date)}</small><span class="t0 ${g.winner === 0 ? 'win' : ''}">${esc(g.names[0].join('・'))} ${g.points[0]}</span><span>－</span><span class="t1 ${g.winner === 1 ? 'win' : ''}">${g.points[1]} ${esc(g.names[1].join('・'))}</span></li>`,
    )
    .join('');
  const old = legacy.length
    ? `<h3>まえの はんの ランキング</h3><ol class="legacy">${legacy.map((x) => `<li><span>${esc(x.name)}</span><b>${x.score}てん</b><small>${esc(x.date)}</small></li>`).join('')}</ol>`
    : '';
  openModal(`<h2>🏅 きろく</h2>
    <div class="tally"><div class="t0"><small>あかぐみ</small><b>${r}</b>かい</div><div class="t1"><small>しろぐみ</small><b>${w}</b>かい</div><div><small>ひきわけ</small><b>${d}</b>かい</div></div>
    <h3>さいこう きろく</h3><ul class="best-list">${best}</ul>
    <h3>さいきんの しあい</h3>${games ? `<ul class="games">${games}</ul>` : '<p class="hint">まだ ないよ</p>'}
    ${old}`);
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
    <p class="ver">うんどうかい ダイスゲーム ver.${APP_VERSION}</p>`);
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
  const data = makeBackup({ records, legacy, settings });
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `undokai-backup-${new Date().toISOString().slice(0, 10)}.json`;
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
    legacy = data.legacy;
    settings = { ...settings, ...data.settings };
    store.saveRecords(records);
    store.saveLegacy(legacy);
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
  if (!settings.muted && match) Sound.bgm(play || view.querySelector('.intro') ? 'play' : 'ending');
}

document.addEventListener('click', (e) => {
  const seg = e.target.closest('.seg button[data-n]');
  if (seg) {
    readNames();
    numPlayers = +seg.dataset.n;
    view.querySelectorAll('.seg button').forEach((b) => {
      b.classList.toggle('on', b === seg);
      b.setAttribute('aria-pressed', b === seg);
    });
    $('.names', view).innerHTML = namesHtml();
    Sound.unlock();
    Sound.play('tap');
    return;
  }
  const a = e.target.closest('[data-a]');
  if (a && play) {
    Sound.unlock();
    doAction(a.dataset.a);
    return;
  }
  const btn = e.target.closest('[data-act]');
  if (!btn || btn.tagName === 'INPUT') return;
  const act = btn.dataset.act;
  switch (act) {
    case 'start':
      readNames();
      store.saveNames(names.slice(0, numPlayers));
      startMatch(names.slice(0, numPlayers));
      break;
    case 'resume': {
      Sound.unlock();
      match = store.loadMatch(isValidMatch);
      if (!match) return showTitle();
      if (match.results.length > match.eventIndex) return goNext();
      // しゅもくの とちゅうなら、その しゅもくの はじめから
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
    case 'again':
      startMatch(match.players.filter((p) => !p.cpu).map((p) => p.name));
      break;
    case 'title':
    case 'quit':
      closeModal();
      showTitle();
      break;
    case 'mute':
      toggleMute();
      break;
    case 'records':
      showRecords();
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
        legacy = [];
        store.saveRecords(records);
        store.saveLegacy(legacy);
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
  if (e.key === 'Enter' && e.target.matches('.names input')) {
    e.target.blur();
  }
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
