// しゅもくごとの ぶたい（走る・とぶ・なげる・バーを こえる の えんしゅつ）
import { Sound } from './sound.js';

const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPEED = reduce ? 0.35 : 1;
export const wait = (ms) => new Promise((r) => setTimeout(r, ms * SPEED));
const anim = (el, frames, opts) => el.animate(frames, { fill: 'forwards', easing: 'ease-in-out', ...opts, duration: opts.duration * SPEED }).finished.catch(() => {});
const pct = (v) => `${v}%`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const PALETTE = {
  red: ['#e53935', '#b71c1c'],
  blue: ['#1e88e5', '#0d47a1'],
  green: ['#43a047', '#1b5e20'],
  orange: ['#fb8c00', '#e65100'],
};

/** せんしゅ（SVG）。ロボくんは ロボットの かお */
export function athlete(color = 'red', { robot = false, num = '' } = {}) {
  const [c, deep] = PALETTE[color] ?? PALETTE.red;
  const head = robot
    ? `<rect x="18" y="9" width="24" height="23" rx="6" fill="#cfd8dc" stroke="#78909c" stroke-width="1.5"/>
  <line x1="30" y1="9" x2="30" y2="3" stroke="#78909c" stroke-width="1.6"/><circle cx="30" cy="3" r="2.4" fill="${c}"/>
  <rect x="22" y="16" width="16" height="7" rx="3" fill="#263238"/><circle cx="26" cy="19.5" r="1.8" fill="#4dd0e1"/><circle cx="34" cy="19.5" r="1.8" fill="#4dd0e1"/>
  <rect x="25" y="26" width="10" height="2" rx="1" fill="#78909c"/>`
    : `<circle cx="30" cy="21" r="12.5" fill="#ffe0c2"/>
  <path d="M17.5 20a12.5 12.5 0 0 1 25 -1c-4-4-10-5-13-3c-3-2-9-1-12 4z" fill="#4e342e"/>
  <rect x="17" y="15.5" width="26" height="3.4" rx="1.7" fill="#fff" stroke="${deep}" stroke-width=".8"/>
  <circle cx="25.5" cy="23.5" r="1.7" fill="#333"/><circle cx="34.5" cy="23.5" r="1.7" fill="#333"/>
  <ellipse cx="22" cy="27" rx="2.2" ry="1.3" fill="#ffb3b3"/><ellipse cx="38" cy="27" rx="2.2" ry="1.3" fill="#ffb3b3"/>
  <path d="M27 27.5q3 2.6 6 0" stroke="#7a4a3a" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
  return `<svg class="ath" viewBox="0 0 60 84" aria-hidden="true">
  <g class="leg l"><rect x="23" y="56" width="6" height="20" rx="3" fill="#f6c9a0"/><rect x="20.5" y="73" width="10" height="5" rx="2.5" fill="${deep}"/></g>
  <g class="leg r"><rect x="31" y="56" width="6" height="20" rx="3" fill="#f6c9a0"/><rect x="29.5" y="73" width="10" height="5" rx="2.5" fill="${deep}"/></g>
  <g class="arm l"><rect x="12" y="36" width="6" height="18" rx="3" fill="#f6c9a0"/></g>
  <g class="arm r"><rect x="42" y="36" width="6" height="18" rx="3" fill="#f6c9a0"/></g>
  <path d="M19 36 h22 l1 19 h-24z" fill="${c}" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>
  <rect x="23.5" y="40" width="13" height="9" rx="1.5" fill="#fff"/><text x="30" y="47.2" font-size="7" font-weight="900" text-anchor="middle" fill="${deep}">${esc(num)}</text>
  <rect x="18.5" y="53" width="23" height="8" rx="3" fill="#263238"/>
  ${head}
</svg>`;
}

/** スタジアムの かんきゃくせき */
function stands() {
  return '<div class="stands" aria-hidden="true"><span class="flag f1"></span><span class="flag f2"></span><span class="flag f3"></span></div>';
}

function bubble(host, text, cls = '') {
  const b = document.createElement('span');
  b.className = `bubble ${cls}`;
  b.textContent = text;
  host.appendChild(b);
  setTimeout(() => b.remove(), 1500 * SPEED + 200);
}

function setAthlete(el, p, i) {
  el.querySelector('.body').innerHTML = athlete(p.color, { robot: p.cpu, num: String(i + 1) });
}

function pin(host, x, color, text, cls = '') {
  const p = document.createElement('span');
  p.className = `pin c-${color} ${cls}`;
  p.style.left = pct(x);
  p.innerHTML = `<i>${esc(text)}</i>`;
  host.appendChild(p);
  return p;
}

/** ほかの 人の きろくの 旗 */
function otherFlags(host, ctx, xOf, cur) {
  host.querySelectorAll('.oflag').forEach((f) => f.remove());
  ctx.players.forEach((p, i) => {
    const v = ctx.scores[i];
    if (i === cur || v == null) return;
    const f = document.createElement('span');
    f.className = `oflag c-${p.color}`;
    f.style.left = pct(xOf(v));
    f.innerHTML = `<i>${esc(p.name)} ${v}</i>`;
    host.appendChild(f);
  });
}

function triesChips(el, s) {
  if (!s.tries) return;
  const chips = [0, 1, 2]
    .map((k) => {
      const t = s.tries[k];
      const now = k === s.tries.length && !s.done;
      return `<span class="tc ${t === null ? 'foul' : ''} ${now ? 'now' : ''}">${k + 1}<b>${t === undefined ? '－' : t === null ? '✖' : t}</b></span>`;
    })
    .join('');
  el.innerHTML = chips;
}

// ───────── 走る（100m・400m・1500m・ハードル） ─────────

const RUN_START = 9;
const RUN_GOAL = 90;
const HURDLE_X = Array.from({ length: 10 }, (_, i) => 18 + i * 7.6);

function raceStage(root, ev, ctx) {
  const hurdles = ev.id === 'hurdles';
  const xOf = (f) => RUN_START + (RUN_GOAL - RUN_START) * Math.min(1, f);
  root.className = `stage race ev-${ev.id}`;
  const lanes = ctx.players
    .map(
      (p, i) => `<div class="lane" data-i="${i}">
      <span class="lane-tag c-${p.color}">${esc(p.name)}</span>
      ${hurdles ? HURDLE_X.map((x) => `<span class="hurdle" style="left:${pct(x)}"></span>`).join('') : ''}
      <span class="lane-score"></span>
      <div class="runner" style="left:${pct(xOf(0))}"><div class="body"></div></div>
    </div>`,
    )
    .join('');
  root.innerHTML = `${stands()}
    <div class="track n${ctx.players.length}">
      <div class="start-line" style="left:${pct(xOf(0))}"></div>
      <div class="goal-line" style="left:${pct(RUN_GOAL + 2)}"><span class="tape"></span></div>
      ${lanes}
    </div>
    <div class="dist">${ev.name.replace('走', '')}</div>`;
  const laneEls = [...root.querySelectorAll('.lane')];
  const runners = laneEls.map((l) => l.querySelector('.runner'));
  ctx.players.forEach((p, i) => setAthlete(runners[i], p, i));
  let cur = 0;
  const placeDone = () =>
    ctx.players.forEach((p, i) => {
      const v = ctx.scores[i];
      if (v == null) return;
      runners[i].style.left = pct(RUN_GOAL + 2);
      laneEls[i].querySelector('.lane-score').textContent = `${v}てん`;
      laneEls[i].classList.add('finished');
    });
  placeDone();

  return {
    setPlayer(i) {
      cur = i;
      placeDone();
      laneEls.forEach((l, k) => l.classList.toggle('active', k === i));
    },
    sync() {},
    async update(s) {
      const l = s.last;
      if (!l || l.kind !== 'run') return;
      const r = runners[cur];
      const from = xOf((l.part - 1) / l.of);
      const to = l.part >= l.of ? RUN_GOAL + 2 : xOf(l.part / l.of);
      const per = l.v / (ev.groups[l.part - 1] * (ev.sixMinus ? 5 : 6)); // 0〜1 の はやさ
      r.classList.add('running');
      Sound.play('step');
      if (hurdles) {
        // ハードルを 1こずつ とびこえる。てんが ひくいと たおして しまう
        const knock = Math.max(0, Math.min(10, Math.round((22 - l.v) / 2.5)));
        const knockSet = new Set(HURDLE_X.map((_, k) => k).sort(() => Math.random() - 0.5).slice(0, knock));
        let x = from;
        const hs = [...laneEls[cur].querySelectorAll('.hurdle')];
        for (let k = 0; k < HURDLE_X.length; k++) {
          const hx = HURDLE_X[k];
          await anim(r, [{ left: pct(x) }, { left: pct(hx - 2) }], { duration: 170, easing: 'linear' });
          Sound.play('hop');
          await Promise.all([
            anim(r, [{ left: pct(hx - 2) }, { left: pct(hx + 3) }], { duration: 200, easing: 'linear' }),
            anim(r.querySelector('.body'), [{ transform: 'translateY(0)' }, { transform: 'translateY(-16px)', offset: 0.5 }, { transform: 'translateY(0)' }], { duration: 200 }),
          ]);
          if (knockSet.has(k)) {
            hs[k].classList.add('down');
            Sound.play('clang');
          }
          x = hx + 3;
        }
        await anim(r, [{ left: pct(x) }, { left: pct(to) }], { duration: 300, easing: 'linear' });
      } else {
        const dur = (1500 - per * 700) * (to - from) / 50;
        if (l.v < 0) bubble(r, 'あっ！ 6が…', 'sad');
        await anim(r, [{ left: pct(from) }, { left: pct(to) }], { duration: Math.max(450, dur), easing: l.part === 1 ? 'ease-in' : 'linear' });
      }
      r.classList.remove('running');
      if (l.part >= l.of) {
        root.querySelector('.goal-line').classList.add('cut');
        r.classList.add('goal');
        laneEls[cur].querySelector('.lane-score').textContent = `${l.total}てん`;
        bubble(r, `ゴール！ ${l.total}てん`, 'big');
        Sound.play('cheer');
        await wait(800);
        r.classList.remove('goal');
        root.querySelector('.goal-line').classList.remove('cut');
      } else if (per >= 0.8) bubble(r, 'はやい！');
    },
    async finish() {},
  };
}

// ───────── 走りはばとび ─────────

const BOARD_X = 46;
const landX = (v) => Math.min(97, 49 + (v / 30) * 47);

function longStage(root, ev, ctx) {
  root.className = 'stage longjump';
  let scale = '';
  for (let v = 5; v <= 30; v += 5) scale += `<span class="mline" style="left:${pct(landX(v))}"><i>${v}</i></span>`;
  root.innerHTML = `${stands()}
    <div class="runway">
      <span class="takeoff" style="left:${pct(BOARD_X)}"></span>
      <div class="pit"></div>
      <div class="scale">${scale}</div>
      <div class="marks"></div>
      <div class="runner" style="left:3%"><div class="body"></div></div>
    </div>
    <div class="tries"></div>`;
  const runner = root.querySelector('.runner');
  const body = runner.querySelector('.body');
  const runway = root.querySelector('.runway');
  const marks = root.querySelector('.marks');
  const tries = root.querySelector('.tries');
  let cur = 0;
  let x = 3;
  const moveTo = async (nx, dur) => {
    runner.classList.add('running');
    await anim(runner, [{ left: pct(x) }, { left: pct(nx) }], { duration: dur, easing: 'linear' });
    x = nx;
    runner.classList.remove('running');
  };
  const reset = () => {
    runner.getAnimations().forEach((a) => a.cancel());
    x = 3;
    runner.style.left = pct(3);
    runner.className = 'runner';
  };
  return {
    setPlayer(i) {
      cur = i;
      reset();
      marks.innerHTML = '';
      setAthlete(runner, ctx.players[i], i);
      otherFlags(runway, ctx, landX, i);
    },
    sync(s) {
      triesChips(tries, s);
      if (s.phase === 'run' && !s.prev) {
        const kept = s.lock.length + s.sel.length;
        const nx = 3 + kept * 7;
        if (Math.abs(nx - x) > 0.1 && !runner.getAnimations().some((a) => a.playState === 'running')) {
          runner.style.left = pct(nx);
          x = nx;
        }
      }
    },
    async update(s) {
      const l = s.last;
      if (!l) return;
      const color = ctx.players[cur].color;
      if (l.kind === 'takeoff') {
        Sound.play('step');
        await moveTo(BOARD_X - 6, 500);
        return;
      }
      if (l.kind === 'foul') {
        Sound.play('step');
        await moveTo(BOARD_X + 3, 450);
        Sound.play('whistle');
        runner.classList.add('fall');
        const flag = document.createElement('span');
        flag.className = 'foul-flag';
        flag.textContent = '🚩 ファウル';
        runway.appendChild(flag);
        await wait(1300);
        flag.remove();
        reset();
        return;
      }
      if (l.kind !== 'done') return;
      await moveTo(BOARD_X, 350);
      Sound.play('hop');
      const lx = landX(l.score);
      runner.classList.add('jumping');
      await Promise.all([
        anim(runner, [{ left: pct(BOARD_X) }, { left: pct(lx) }], { duration: 850, easing: 'linear' }),
        anim(body, [{ transform: 'translateY(0) rotate(0)' }, { transform: `translateY(-${30 + l.score * 1.2}px) rotate(-12deg)`, offset: 0.45 }, { transform: 'translateY(0) rotate(0)' }], { duration: 850 }),
      ]);
      x = lx;
      runner.classList.remove('jumping');
      runner.classList.add('landed');
      Sound.play('land');
      pin(marks, lx, color, `${l.score}`);
      if (l.score >= 20) {
        bubble(runner, 'ナイス ジャンプ！', 'big');
        Sound.play('cheer');
      }
      await wait(900);
      reset();
    },
    async finish() {},
  };
}

// ───────── なげる（ほうがんなげ・円ばんなげ・やりなげ） ─────────

function throwStage(root, ev, ctx) {
  const max = ev.id === 'shot_put' ? 40 : 30;
  const xOf = (v) => Math.min(97, 22 + (Math.max(0, v) / max) * 74);
  root.className = `stage throw ev-${ev.id}`;
  let lines = '';
  for (let v = 5; v <= max; v += 5) lines += `<span class="mline" style="left:${pct(xOf(v))}"><i>${v}</i></span>`;
  root.innerHTML = `${stands()}
    <div class="field">${lines}<div class="marks"></div></div>
    <div class="circle"></div>
    <div class="thrower"><div class="body"></div><span class="tool"></span></div>
    <div class="power"><span class="bar"></span><b></b></div>
    <div class="tries"></div>`;
  const field = root.querySelector('.field');
  const thrower = root.querySelector('.thrower');
  const marks = root.querySelector('.marks');
  const power = root.querySelector('.power');
  const tries = root.querySelector('.tries');
  let cur = 0;
  const projectile = { shot_put: 'shot', discus: 'disc', javelin: 'spear' }[ev.id];
  const setPower = (v) => {
    const f = Math.max(0, Math.min(1, v / max));
    power.querySelector('.bar').style.height = pct(f * 100);
    power.querySelector('b').textContent = v;
    power.classList.toggle('hot', f >= 0.5);
  };
  const keptOf = (s) => {
    if (ev.id === 'shot_put') return s.cur.reduce((a, b) => a + b, 0);
    if (!s.dice) return 0;
    return [...s.lock, ...s.sel].reduce((a, i) => a + s.dice[i], 0);
  };
  return {
    setPlayer(i) {
      cur = i;
      marks.innerHTML = '';
      setAthlete(thrower, ctx.players[i], i);
      thrower.className = 'thrower';
      otherFlags(field, ctx, xOf, i);
      setPower(0);
    },
    sync(s) {
      triesChips(tries, s);
      if (!s.prev) setPower(keptOf(s));
    },
    async update(s, before) {
      const l = s.last;
      if (!l) return;
      const color = ctx.players[cur].color;
      if (l.kind === 'power') {
        if (ev.id === 'shot_put') Sound.play('power', Math.min(8, before.cur.length + 1));
        return;
      }
      if (l.kind === 'foul') {
        Sound.play('whistle');
        thrower.classList.add('fall');
        const flag = document.createElement('span');
        flag.className = 'foul-flag';
        flag.textContent = '🚩 ファウル';
        root.appendChild(flag);
        await wait(1300);
        flag.remove();
        thrower.classList.remove('fall');
        setPower(0);
        return;
      }
      if (l.kind !== 'done') return;
      setPower(l.score);
      const box = root.getBoundingClientRect();
      const fb = field.getBoundingClientRect();
      const from = thrower.getBoundingClientRect();
      const sx = from.left + from.width * 0.75 - box.left;
      const sy = from.top + from.height * 0.3 - box.top;
      const tx = (fb.width * xOf(l.score)) / 100 + fb.left - box.left - sx;
      const ty = fb.top + fb.height * 0.6 - box.top - sy;
      thrower.classList.add(ev.id === 'discus' ? 'spin' : 'throw');
      Sound.play('whoosh');
      await wait(ev.id === 'discus' ? 450 : 200);
      const ball = document.createElement('span');
      ball.className = `fly ${projectile}`;
      ball.style.left = `${sx}px`;
      ball.style.top = `${sy}px`;
      root.appendChild(ball);
      const peak = -40 - l.score * (ev.id === 'shot_put' ? 1.2 : 2);
      const rot = ev.id === 'javelin' ? ['rotate(-30deg)', 'rotate(0deg)', 'rotate(35deg)'] : ev.id === 'discus' ? ['rotate(0)', 'rotate(540deg)', 'rotate(1080deg)'] : ['rotate(0)', 'rotate(0)', 'rotate(0)'];
      await anim(
        ball,
        [
          { transform: `translate(0,0) ${rot[0]}` },
          { transform: `translate(${tx * 0.5}px,${peak}px) ${rot[1]}`, offset: 0.5 },
          { transform: `translate(${tx}px,${ty}px) ${rot[2]}` },
        ],
        { duration: 700 + l.score * 18, easing: 'cubic-bezier(.25,.5,.5,1)' },
      );
      thrower.classList.remove('throw', 'spin');
      Sound.play('land');
      ball.classList.add('landed');
      setTimeout(() => ball.remove(), 900);
      pin(marks, xOf(l.score), color, `${l.score}`);
      if (l.score >= max * 0.6) {
        bubble(thrower, 'とおい！', 'big');
        Sound.play('cheer');
      }
      await wait(700);
      setPower(0);
    },
    async finish() {},
  };
}

// ───────── バーを こえる（走り高とび・ぼう高とび） ─────────

function barStage(root, ev, ctx) {
  const pole = !!ev.pole;
  const yOf = (h) => 24 + ((Math.min(h, ev.max) - 10) / (ev.max - 10)) * 52;
  root.className = `stage bar ev-${ev.id}`;
  let ticks = '';
  for (let h = 10; h <= ev.max; h += pole ? 10 : 5) ticks += `<span class="htick" style="bottom:${pct(yOf(h))}">${h}</span>`;
  root.innerHTML = `${stands()}
    <div class="ground"></div>
    <div class="mat"></div>
    <div class="post p1"></div><div class="post p2"></div>
    <div class="hscale">${ticks}</div>
    <div class="crossbar"><span class="hlabel"></span></div>
    <div class="best-line"><i></i></div>
    <div class="jumper" style="left:6%"><div class="body"></div>${pole ? '<span class="pole-stick"></span>' : ''}</div>
    <div class="fails"></div>`;
  const bar = root.querySelector('.crossbar');
  const label = root.querySelector('.hlabel');
  const jumper = root.querySelector('.jumper');
  const body = jumper.querySelector('.body');
  const fails = root.querySelector('.fails');
  const bestLine = root.querySelector('.best-line');
  let cur = 0;
  const setBar = (h) => {
    bar.style.bottom = pct(yOf(h));
    label.textContent = `高さ ${h}`;
  };
  const reset = () => {
    jumper.getAnimations().forEach((a) => a.cancel());
    body.getAnimations().forEach((a) => a.cancel());
    jumper.style.left = '6%';
    jumper.className = 'jumper';
    bar.classList.remove('fall');
  };
  return {
    setPlayer(i) {
      cur = i;
      reset();
      setAthlete(jumper, ctx.players[i], i);
      setBar(10);
      bestLine.classList.remove('show');
    },
    sync(s) {
      setBar(s.h);
      fails.innerHTML = [0, 1, 2].map((k) => `<span class="${k < s.fails ? 'x' : ''}">${k < s.fails ? '✖' : '○'}</span>`).join('');
      if (s.best) {
        bestLine.style.bottom = pct(yOf(s.best));
        bestLine.querySelector('i').textContent = `さいこう ${s.best}`;
        bestLine.classList.add('show');
      }
    },
    async update(s) {
      const l = s.last;
      if (!l) return;
      if (l.kind === 'pass') {
        bubble(jumper, 'パス！');
        Sound.play('pop');
        return;
      }
      if (l.kind !== 'bar') return;
      setBar(l.h);
      jumper.classList.add('running');
      Sound.play('step');
      await anim(jumper, [{ left: '6%' }, { left: '38%' }], { duration: 650, easing: 'ease-in' });
      jumper.classList.remove('running');
      jumper.classList.add('jumping');
      Sound.play(pole ? 'whoosh' : 'hop');
      const top = (yOf(l.h) / 100) * root.clientHeight;
      const up = l.ok ? top - 4 : top * (l.six ? 0.55 : 0.78);
      await Promise.all([
        anim(jumper, [{ left: '38%' }, { left: l.ok ? '74%' : '54%' }], { duration: 900, easing: 'linear' }),
        anim(body, [{ transform: 'translateY(0) rotate(0)' }, { transform: `translateY(-${up}px) rotate(${l.ok ? -160 : -60}deg)`, offset: 0.5 }, { transform: `translateY(0) rotate(${l.ok ? -200 : -90}deg)` }], { duration: 900 }),
      ]);
      jumper.classList.remove('jumping');
      if (l.ok) {
        Sound.play('ok');
        bubble(jumper, `${l.h} せいこう！`, 'big');
        Sound.play('cheer');
      } else {
        bar.classList.add('fall');
        Sound.play('clang');
        bubble(jumper, l.six ? '6で しっぱい' : 'しっぱい…', 'sad');
      }
      await wait(1000);
      reset();
    },
    async finish() {},
  };
}

export function createStage(root, ev, ctx) {
  switch (ev.kind) {
    case 'run':
      return raceStage(root, ev, ctx);
    case 'long':
      return longStage(root, ev, ctx);
    case 'throw':
      return throwStage(root, ev, ctx);
    case 'bar':
      return barStage(root, ev, ctx);
    default:
      throw new Error(`しらない しゅもく：${ev.id}`);
  }
}

/** しゅもくの 小さな え（せつめいの カード用） */
export function eventArt(ev, color = 'red') {
  return `<div class="art art-${ev.kind} ev-${ev.id}"><div class="art-ath">${athlete(color)}</div></div>`;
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
