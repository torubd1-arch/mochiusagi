// しゅもくごとの ぶたい（走る・なげる・とぶ・玉入れの えんしゅつ）
import { TEAMS, cmText } from './logic.js';
import { Sound } from './sound.js';

const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPEED = reduce ? 0.35 : 1;
export const wait = (ms) => new Promise((r) => setTimeout(r, ms * SPEED));
const anim = (el, frames, opts) => el.animate(frames, { fill: 'forwards', easing: 'ease-in-out', ...opts, duration: opts.duration * SPEED }).finished.catch(() => {});

/** 紅白ぼうしの 子ども（SVG） */
export function kid(team, { baton = false, tasuki = false } = {}) {
  const cap = team === 0 ? '#e53935' : '#ffffff';
  const capLine = team === 0 ? '#b71c1c' : '#a9a9a9';
  return `<svg class="kid" viewBox="0 0 60 84" aria-hidden="true">
  <g class="leg l"><rect x="23" y="57" width="6" height="19" rx="3" fill="#f6c9a0"/><rect x="21" y="73" width="9" height="5" rx="2.5" fill="#fff" stroke="#8a8a8a"/></g>
  <g class="leg r"><rect x="31" y="57" width="6" height="19" rx="3" fill="#f6c9a0"/><rect x="30" y="73" width="9" height="5" rx="2.5" fill="#fff" stroke="#8a8a8a"/></g>
  <g class="arm l"><rect x="12" y="37" width="6" height="18" rx="3" fill="#f6c9a0"/></g>
  <g class="arm r"><rect x="42" y="37" width="6" height="18" rx="3" fill="#f6c9a0"/>${baton ? '<rect x="42" y="50" width="6" height="13" rx="2" fill="#ffd54f" stroke="#c49000"/>' : ''}</g>
  <rect x="18" y="35" width="24" height="20" rx="7" fill="#fff" stroke="#cfcfcf"/>
  <rect x="24" y="40" width="12" height="9" rx="2" fill="#fff" stroke="${team === 0 ? '#e53935' : '#9e9e9e'}" stroke-width="1.4"/>
  ${tasuki ? '<path d="M20 37L40 54" stroke="#ffca28" stroke-width="4" stroke-linecap="round"/>' : ''}
  <rect x="19" y="53" width="22" height="9" rx="3" fill="#2b3a67"/>
  <circle cx="30" cy="22" r="13" fill="#ffe0c2"/>
  <path d="M17 21a13 13 0 0 1 26 0z" fill="${cap}" stroke="${capLine}" stroke-width="1.2"/>
  <rect x="14" y="19.5" width="32" height="3.2" rx="1.6" fill="${cap}" stroke="${capLine}" stroke-width="1"/>
  <circle cx="25" cy="25.5" r="1.8" fill="#333"/><circle cx="35" cy="25.5" r="1.8" fill="#333"/>
  <ellipse cx="21.5" cy="29" rx="2.4" ry="1.4" fill="#ffb3b3"/><ellipse cx="38.5" cy="29" rx="2.4" ry="1.4" fill="#ffb3b3"/>
  <path d="M27 29.5q3 3 6 0" stroke="#7a4a3a" stroke-width="1.4" fill="none" stroke-linecap="round"/>
</svg>`;
}

/** 三角の 旗の かざり（国旗では ない 色だけの 旗） */
export function pennants(n = 14) {
  const colors = ['#ef5350', '#ffca28', '#42a5f5', '#66bb6a', '#ab47bc', '#ff7043', '#26c6da'];
  const w = 100 / n;
  let tri = '';
  for (let i = 0; i < n; i++) tri += `<path d="M${i * w + 0.6} 2 L${(i + 1) * w - 0.6} 2 L${(i + 0.5) * w} 9 Z" fill="${colors[i % colors.length]}"/>`;
  return `<svg class="pennants" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path d="M0 2 Q50 4 100 2" stroke="#8d6e63" stroke-width=".5" fill="none"/>${tri}</svg>`;
}

function bubble(host, text, cls = '') {
  const b = document.createElement('span');
  b.className = `bubble ${cls}`;
  b.textContent = text;
  host.appendChild(b);
  setTimeout(() => b.remove(), 1500 * SPEED + 200);
}

function setKid(runner, team, opts) {
  runner.querySelector('.body').innerHTML = kid(team, opts);
}

const pct = (v) => `${v}%`;

// ───────── かけっこ・リレー ─────────

function raceStage(root, ev) {
  const relay = ev.id === 'relay';
  const scale = relay ? 30 : ev.goal;
  const xOf = (pos) => 17 + Math.min(1, pos / scale) * 74;
  root.className = `stage race ${ev.id}`;
  const ticks = [];
  const step = relay ? 5 : 5;
  for (let v = step; v < scale; v += step) ticks.push(`<span class="tick" style="left:${pct(xOf(v))}">${v}</span>`);
  root.innerHTML = `${pennants()}
    <div class="track">
      <div class="start-line" style="left:${pct(xOf(0))}"></div>
      <div class="goal-line" style="left:${pct(xOf(scale))}"><span class="tape"></span></div>
      ${[0, 1]
        .map(
          (t) => `<div class="lane" data-t="${t}">
        <span class="lane-tag t${t}"></span><span class="lane-num t${t}">0マス</span>
        <div class="runner t${t}" style="left:${pct(xOf(0))}"><div class="body"></div></div>
      </div>`,
        )
        .join('')}
      <div class="ticks">${ticks.join('')}</div>
    </div>`;
  const runners = [...root.querySelectorAll('.runner')];
  const nums = [...root.querySelectorAll('.lane-num')];
  const tags = [...root.querySelectorAll('.lane-tag')];
  const dress = (t, leg) => setKid(runners[t], t, { baton: relay && leg < ev.legs.length - 1, tasuki: relay && leg === ev.legs.length - 1 });
  dress(0, 0);
  dress(1, 0);

  return {
    setNames() {
      tags.forEach((tag, t) => (tag.textContent = TEAMS[t].short));
    },
    setTurn(turn, s) {
      runners.forEach((r, t) => r.classList.toggle('active', t === turn && !s.done));
      if (relay) [0, 1].forEach((t) => dress(t, Math.min(s.teams[t].legs.length, ev.legs.length - 1)));
    },
    async update(s) {
      const l = s.last;
      if (!l || l.kind !== 'run') return;
      const r = runners[l.team];
      const dist = l.to - l.from;
      if (relay) dress(l.team, l.leg);
      if (dist > 0) {
        r.classList.add('running');
        Sound.play('step');
        await anim(r, [{ left: pct(xOf(l.from)) }, { left: pct(xOf(l.to)) }], { duration: Math.min(1400, 450 + dist * 90), easing: 'ease-in-out' });
        r.classList.remove('running');
      }
      nums[l.team].textContent = `${l.to}マス`;
      if (l.falls) {
        Sound.play('fall');
        r.classList.add('fall');
        bubble(r, 'いたた…', 'sad');
        await wait(900);
        r.classList.remove('fall');
      }
      if (!relay && l.to >= ev.goal) {
        r.classList.add('goal');
        root.querySelector('.goal-line').classList.add('cut');
        bubble(r, 'ゴール！', 'big');
        Sound.play('cheer');
        await wait(700);
      } else if (relay) {
        if (l.leg < ev.legs.length - 1) {
          bubble(r, 'バトンタッチ！');
          Sound.play('pop');
          await wait(500);
          dress(l.team, l.leg + 1);
        } else {
          bubble(r, 'ゴール！', 'big');
          Sound.play('cheer');
          await wait(600);
        }
      } else if (!l.falls && dist >= 8) {
        bubble(r, 'はやい！');
      }
    },
    async finish(s) {
      if (!relay) return;
      // アンカーが そろって ゴールへ（先に いる ほうが 先に つく）
      const order = [0, 1].sort((a, b) => s.teams[b].pos - s.teams[a].pos);
      for (const t of order) {
        const r = runners[t];
        r.classList.add('running');
        anim(r, [{ left: pct(xOf(s.teams[t].pos)) }, { left: pct(xOf(scale)) }], { duration: 900 });
        await wait(s.winner === -1 ? 0 : 450);
      }
      await wait(900);
      runners.forEach((r) => r.classList.remove('running'));
      root.querySelector('.goal-line').classList.add('cut');
    },
  };
}

// ───────── 玉入れ ─────────

const COUNT_WORDS = ['いーち', 'にーい', 'さーん', 'しーい', 'ごーお', 'ろーく', 'なーな', 'はーち', 'きゅーう', 'じゅーう'];

function tamairiStage(root, ev) {
  root.className = 'stage tamairi';
  root.innerHTML = `${pennants()}
    <div class="ground"></div>
    ${[0, 1]
      .map(
        (t) => `<div class="basket-wrap b${t}">
      <div class="count t${t}">0</div>
      <div class="basket"><div class="in"></div></div>
      <div class="pole"></div>
    </div>`,
      )
      .join('')}
    ${[0, 1].map((t) => `<div class="thrower t${t}"><div class="body">${kid(t)}</div></div>`).join('')}
    <div class="lane-tags">${[0, 1].map((t) => `<span class="lane-tag t${t}"></span>`).join('')}</div>
    <div class="shout"></div>`;
  const ins = [...root.querySelectorAll('.basket .in')];
  const counts = [...root.querySelectorAll('.count')];
  const throwers = [...root.querySelectorAll('.thrower')];
  const tags = [...root.querySelectorAll('.lane-tag')];
  const shout = root.querySelector('.shout');
  const addBall = (t) => {
    const b = document.createElement('span');
    b.className = `ib t${t}`;
    ins[t].appendChild(b);
  };

  return {
    setNames(names) {
      names.forEach((n, t) => (tags[t].textContent = `${TEAMS[t].short}：${n}`));
    },
    setTurn(turn, s) {
      throwers.forEach((r, t) => r.classList.toggle('active', t === turn && !s.done));
    },
    async update(s) {
      const l = s.last;
      if (!l || l.kind !== 'throw') return;
      const box = root.getBoundingClientRect();
      const from = throwers[l.team].getBoundingClientRect();
      const bk = root.querySelector(`.b${l.team} .basket`).getBoundingClientRect();
      const sx = from.left + from.width / 2 - box.left;
      const sy = from.top + from.height * 0.3 - box.top;
      throwers[l.team].classList.add('throw');
      Sound.play('throw');
      const flights = [];
      const total = l.hits + l.misses;
      for (let i = 0; i < total; i++) {
        const hit = i < l.hits;
        const ball = document.createElement('span');
        ball.className = `flyball t${l.team}`;
        ball.style.left = `${sx}px`;
        ball.style.top = `${sy}px`;
        root.appendChild(ball);
        const tx = bk.left + bk.width * (0.25 + Math.random() * 0.5) - box.left - sx;
        const ty = bk.top + bk.height * 0.4 - box.top - sy;
        const peak = Math.min(ty, 0) - 50 - Math.random() * 30;
        const frames = hit
          ? [
              { transform: 'translate(0,0)' },
              { transform: `translate(${tx * 0.55}px,${peak}px)`, offset: 0.5 },
              { transform: `translate(${tx}px,${ty}px)` },
            ]
          : [
              { transform: 'translate(0,0)' },
              { transform: `translate(${tx * 0.6 + (Math.random() - 0.5) * 60}px,${peak + 20}px)`, offset: 0.45 },
              { transform: `translate(${tx + (Math.random() - 0.5) * 120}px,${ty - 10}px)`, offset: 0.7 },
              { transform: `translate(${tx + (Math.random() - 0.5) * 160}px,${box.height - sy - 18}px)` },
            ];
        flights.push(
          wait(i * 90).then(() =>
            anim(ball, frames, { duration: hit ? 750 : 1000, easing: 'cubic-bezier(.3,.6,.5,1)' }).then(() => {
              if (hit) {
                ball.remove();
                addBall(l.team);
                Sound.play('pop');
              } else {
                ball.classList.add('onground');
              }
            }),
          ),
        );
      }
      await Promise.all(flights);
      throwers[l.team].classList.remove('throw');
      counts[l.team].textContent = l.total;
      counts[l.team].classList.add('bump');
      setTimeout(() => counts[l.team].classList.remove('bump'), 400);
      if (l.hits >= 5) bubble(throwers[l.team], 'すごい！', 'big');
      await wait(300);
      root.querySelectorAll('.flyball.onground').forEach((b) => b.classList.add('fade'));
    },
    /** さいごに みんなで かぞえる */
    async finish(s) {
      root.querySelectorAll('.flyball').forEach((b) => b.remove());
      counts.forEach((c) => (c.textContent = '0'));
      root.classList.add('counting');
      const n = [s.teams[0].balls, s.teams[1].balls];
      shout.textContent = 'いくよー！';
      shout.classList.add('show');
      await wait(900);
      for (let i = 1; i <= Math.max(...n); i++) {
        shout.textContent = COUNT_WORDS[i - 1] ?? String(i);
        shout.classList.remove('pulse');
        void shout.offsetWidth;
        shout.classList.add('pulse');
        Sound.play('count', i);
        for (const t of [0, 1]) {
          if (n[t] < i) {
            counts[t].classList.add('out');
            continue;
          }
          counts[t].textContent = i;
          const b = ins[t].lastElementChild;
          if (b) {
            b.remove();
            const fly = document.createElement('span');
            fly.className = `flyball t${t} up`;
            root.querySelector(`.b${t} .basket`).appendChild(fly);
            setTimeout(() => fly.remove(), 700);
          }
        }
        await wait(i > 10 ? 330 : 520);
      }
      shout.textContent = s.winner === -1 ? 'おなじ数！' : `${TEAMS[s.winner].name}の かち！`;
      await wait(900);
      shout.classList.remove('show');
    },
  };
}

// ───────── しょうがいぶつ ─────────

const OBS_X = [28, 46, 64, 81];
const STAND_X = [17, 37, 55, 72, 92];

function shogaiStage(root, ev) {
  root.className = 'stage shogai';
  const obsRow = ev.obstacles
    .map((o, i) => `<div class="obs-head" style="left:${pct(OBS_X[i])}"><b>${o.icon}</b><small>${o.name}</small><em>${o.need}いじょう</em></div>`)
    .join('');
  root.innerHTML = `${pennants()}
    <div class="obs-row">${obsRow}</div>
    <div class="track">
      <div class="goal-line" style="left:${pct(96)}"><span class="tape"></span></div>
      ${[0, 1]
        .map(
          (t) => `<div class="lane" data-t="${t}">
        <span class="lane-tag t${t}"></span>
        ${ev.obstacles.map((o, i) => `<span class="obs o-${o.key}" style="left:${pct(OBS_X[i])}">${o.icon}</span>`).join('')}
        <div class="runner t${t}" style="left:${pct(STAND_X[0])}"><div class="body">${kid(t)}</div></div>
      </div>`,
        )
        .join('')}
    </div>`;
  const runners = [...root.querySelectorAll('.runner')];
  const tags = [...root.querySelectorAll('.lane-tag')];
  const lanes = [...root.querySelectorAll('.lane')];
  return {
    setNames() {
      tags.forEach((tag, t) => (tag.textContent = TEAMS[t].short));
    },
    setTurn(turn, s) {
      runners.forEach((r, t) => r.classList.toggle('active', t === turn && !s.done));
    },
    async update(s) {
      const l = s.last;
      if (!l || l.kind !== 'obstacle') return;
      const r = runners[l.team];
      if (!l.ok) {
        Sound.play('bad');
        r.classList.add('stuck');
        bubble(r, l.total ? `${l.total}… あれれ` : 'あれれ', 'sad');
        await wait(900);
        r.classList.remove('stuck');
        return;
      }
      for (let k = l.from + 1; k <= l.to; k++) {
        Sound.play('hop');
        lanes[l.team].querySelectorAll('.obs')[k - 1]?.classList.add('cleared');
        r.classList.add('running');
        await Promise.all([
          anim(r, [{ left: pct(STAND_X[k - 1]) }, { left: pct(STAND_X[k]) }], { duration: 650 }),
          anim(r.querySelector('.body'), [{ transform: 'translateY(0)' }, { transform: 'translateY(-34px)', offset: 0.5 }, { transform: 'translateY(0)' }], { duration: 650 }),
        ]);
        r.classList.remove('running');
      }
      if (l.to >= ev.obstacles.length) {
        r.classList.add('goal');
        bubble(r, 'ゴール！', 'big');
        Sound.play('cheer');
        await wait(700);
      } else {
        bubble(r, l.zoro && l.to - l.from === 2 ? 'ゾロ目！' : 'クリア！');
        Sound.play('ok');
        await wait(300);
      }
    },
    async finish() {},
  };
}

// ───────── ボールなげ ─────────

const BALL_MAX = 80;
const ballX = (m) => 14 + (Math.min(m, BALL_MAX) / BALL_MAX) * 80;

function softballStage(root) {
  root.className = 'stage softball';
  let lines = '';
  for (let m = 10; m <= BALL_MAX; m += 10) lines += `<span class="mline" style="left:${pct(ballX(m))}"><i>${m}m</i></span>`;
  root.innerHTML = `${pennants()}
    <div class="field">${lines}
      <div class="best b0"><span></span></div><div class="best b1"><span></span></div>
      <div class="marks"></div>
    </div>
    <div class="thrower"><div class="body"></div><span class="lane-tag"></span></div>`;
  const thrower = root.querySelector('.thrower');
  const marks = root.querySelector('.marks');
  const bests = [...root.querySelectorAll('.best')];
  let names = ['', ''];
  return {
    setNames(n) {
      names = n;
    },
    setTurn(turn, s) {
      if (s.done) return;
      thrower.querySelector('.body').innerHTML = kid(turn);
      const tag = thrower.querySelector('.lane-tag');
      tag.className = `lane-tag t${turn}`;
      tag.textContent = `${TEAMS[turn].short}：${names[turn]}`;
    },
    async update(s) {
      const l = s.last;
      if (!l || l.kind !== 'ball') return;
      const box = root.getBoundingClientRect();
      const field = root.querySelector('.field').getBoundingClientRect();
      const from = thrower.getBoundingClientRect();
      const sx = from.left + from.width * 0.7 - box.left;
      const sy = from.top + from.height * 0.35 - box.top;
      const tx = (field.width * ballX(l.m)) / 100 + field.left - box.left - sx;
      const ty = field.top + field.height * 0.62 - box.top - sy;
      thrower.classList.add('throw');
      Sound.play('throw');
      const ball = document.createElement('span');
      ball.className = `flyball softball-ball t${l.team}`;
      ball.style.left = `${sx}px`;
      ball.style.top = `${sy}px`;
      root.appendChild(ball);
      const peak = -60 - Math.min(l.m, BALL_MAX) * 0.9;
      await wait(180);
      await anim(
        ball,
        [
          { transform: 'translate(0,0) rotate(0)' },
          { transform: `translate(${tx * 0.5}px,${peak}px) rotate(360deg)`, offset: 0.5 },
          { transform: `translate(${tx}px,${ty}px) rotate(720deg)` },
        ],
        { duration: 700 + Math.min(l.m, BALL_MAX) * 9, easing: 'cubic-bezier(.25,.5,.5,1)' },
      );
      thrower.classList.remove('throw');
      Sound.play('land');
      ball.remove();
      const pin = document.createElement('span');
      pin.className = `pin t${l.team}`;
      pin.style.left = pct(ballX(l.m));
      pin.innerHTML = `<i>${l.m}m</i>`;
      marks.appendChild(pin);
      bests[l.team].style.left = pct(ballX(l.best));
      bests[l.team].classList.add('show');
      bests[l.team].querySelector('span').textContent = `${TEAMS[l.team].short} ${l.best}m`;
      if (l.super) {
        bubble(pin, 'スーパー！', 'big');
        Sound.play('record');
      } else if (l.m >= 45) {
        bubble(pin, 'とおい！');
        Sound.play('cheer');
      }
      if (l.m > BALL_MAX) pin.classList.add('over');
      await wait(500);
    },
    async finish() {},
  };
}

// ───────── はばとび ─────────

const STEP_X = [11, 18, 25, 32, 39];
const BOARD_X = 44;
const landX = (cm) => Math.min(96, 48 + (cm / 500) * 48);

function habatobiStage(root) {
  root.className = 'stage habatobi';
  let scale = '';
  for (let cm = 100; cm < 500; cm += 100) scale += `<span class="mline" style="left:${pct(landX(cm))}"><i>${cm / 100}m</i></span>`;
  root.innerHTML = `${pennants()}
    <div class="runway">${STEP_X.map((x, i) => `<span class="stepmark" style="left:${pct(x)}">${i + 1}</span>`).join('')}
      <span class="takeoff" style="left:${pct(BOARD_X)}"></span>
      <div class="pit"></div>
      <div class="pit-scale">${scale}</div>
      <div class="best b0"><span></span></div><div class="best b1"><span></span></div>
      <div class="marks"></div>
      <div class="runner" style="left:4%"><div class="body"></div></div>
    </div>
    <div class="lane-tags"><span class="lane-tag"></span></div>`;
  const runner = root.querySelector('.runner');
  const body = runner.querySelector('.body');
  const marks = root.querySelector('.marks');
  const bests = [...root.querySelectorAll('.best')];
  const tag = root.querySelector('.lane-tag');
  let names = ['', ''];
  let x = 4;
  const moveTo = async (nx, dur = 450) => {
    runner.classList.add('running');
    await anim(runner, [{ left: pct(x) }, { left: pct(nx) }], { duration: dur });
    x = nx;
    runner.classList.remove('running');
  };
  return {
    setNames(n) {
      names = n;
    },
    setTurn(turn, s) {
      if (s.done) return;
      runner.getAnimations().forEach((a) => a.cancel());
      x = 4;
      runner.style.left = pct(4);
      runner.className = 'runner';
      body.innerHTML = kid(turn);
      tag.className = `lane-tag t${turn}`;
      tag.textContent = `${TEAMS[turn].short}：${names[turn]}`;
    },
    async update(s) {
      const l = s.last;
      if (!l) return;
      if (l.kind === 'step' || l.kind === 'foul') {
        Sound.play('step');
        await moveTo(STEP_X[l.steps - 1], 420);
        if (l.kind === 'foul') {
          Sound.play('fall');
          runner.classList.add('fall');
          const flag = document.createElement('span');
          flag.className = 'foul-flag';
          flag.textContent = '🚩 ファウル';
          root.querySelector('.runway').appendChild(flag);
          await wait(1300);
          flag.remove();
        }
        return;
      }
      if (l.kind !== 'jump') return;
      await moveTo(BOARD_X, 350);
      Sound.play('hop');
      const lx = landX(l.cm);
      runner.classList.add('jumping');
      await Promise.all([
        anim(runner, [{ left: pct(BOARD_X) }, { left: pct(lx) }], { duration: 800, easing: 'linear' }),
        anim(body, [{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-46px) rotate(-12deg)', offset: 0.45 }, { transform: 'translateY(0) rotate(0)' }], { duration: 800, easing: 'ease-in-out' }),
      ]);
      x = lx;
      runner.classList.remove('jumping');
      runner.classList.add('landed');
      Sound.play('land');
      const t = s.lastTeam;
      const pin = document.createElement('span');
      pin.className = `pin t${t}`;
      pin.style.left = pct(lx);
      pin.innerHTML = `<i>${cmText(l.cm)}</i>`;
      marks.appendChild(pin);
      bests[t].style.left = pct(landX(l.best));
      bests[t].classList.add('show');
      bests[t].querySelector('span').textContent = `${TEAMS[t].short} ${cmText(l.best)}`;
      if (l.cm >= 300) {
        bubble(runner, 'ナイス ジャンプ！', 'big');
        Sound.play('cheer');
      }
      await wait(700);
    },
    async finish() {},
  };
}

export function createStage(root, ev) {
  switch (ev.id) {
    case 'kakekko':
    case 'relay':
      return raceStage(root, ev);
    case 'tamairi':
      return tamairiStage(root, ev);
    case 'shogai':
      return shogaiStage(root, ev);
    case 'softball':
      return softballStage(root, ev);
    case 'habatobi':
      return habatobiStage(root, ev);
    default:
      throw new Error(`しらない しゅもく：${ev.id}`);
  }
}

/** 紙ふぶき */
export function confetti(host, n = 60) {
  if (reduce) return;
  const colors = ['#ef5350', '#ffffff', '#ffca28', '#42a5f5', '#66bb6a', '#ab47bc'];
  const wrap = document.createElement('div');
  wrap.className = 'confetti';
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.style.left = `${Math.random() * 100}%`;
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = `${Math.random() * 0.8}s`;
    p.style.animationDuration = `${2 + Math.random() * 1.6}s`;
    p.style.setProperty('--r', `${Math.random() * 720 - 360}deg`);
    wrap.appendChild(p);
  }
  host.appendChild(wrap);
  setTimeout(() => wrap.remove(), 4200);
}
