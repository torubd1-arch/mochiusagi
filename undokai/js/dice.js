// 3D の サイコロ（CSS の 立体。ころころ ころがって 出た目で とまる）

// 目の ならび（3×3 の どこに 点を うつか）
const PIPS = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

// その目を 前に むける ための 回転（X, Y）
const FRONT = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };

function face(n) {
  const f = document.createElement('div');
  f.className = `face f${n}`;
  for (let i = 0; i < 9; i++) {
    const p = document.createElement('span');
    if (PIPS[n].includes(i)) p.className = n === 1 ? 'pip red' : 'pip';
    f.appendChild(p);
  }
  return f;
}

export function createDie() {
  const die = document.createElement('div');
  die.className = 'die';
  const cube = document.createElement('div');
  cube.className = 'cube';
  for (let n = 1; n <= 6; n++) cube.appendChild(face(n));
  die.appendChild(cube);
  die._rot = { x: -20, y: 25 };
  cube.style.transform = `rotateX(-20deg) rotateY(25deg)`;
  return die;
}

/** 出た目を 見せる。roll が true なら ころがしてから */
export function showDie(die, value, { roll = false, delay = 0, mark = '' } = {}) {
  const cube = die.firstChild;
  die.className = `die ${mark}`;
  die.dataset.value = value ?? '';
  die.setAttribute('aria-label', value ? `${value}` : 'まだ');
  if (!value) {
    die.classList.add('empty');
    return;
  }
  const [fx, fy] = FRONT[value];
  // すこし ななめに 見せて 立体かんを 出す
  const tiltX = -14;
  const tiltY = 16;
  if (roll) {
    // いまより 2〜3回転 おおく まわして、かならず 前に ころがる
    const turnsX = 2 + Math.floor(Math.random() * 2);
    const turnsY = 1 + Math.floor(Math.random() * 2);
    const x = Math.ceil((die._rot.x + 360 * turnsX - fx) / 360) * 360 + fx;
    const y = Math.ceil((die._rot.y + 360 * turnsY - fy) / 360) * 360 + fy;
    die._rot = { x, y };
    cube.style.transition = 'none';
    die.classList.add('rolling');
    die.style.setProperty('--delay', `${delay}ms`);
    // つぎの フレームで うごかす
    requestAnimationFrame(() => {
      cube.style.transition = `transform 0.95s cubic-bezier(.2,.7,.25,1) ${delay}ms`;
      cube.style.transform = `rotateX(${x + tiltX}deg) rotateY(${y + tiltY}deg)`;
    });
  } else {
    const x = Math.round(die._rot.x / 360) * 360 + fx;
    const y = Math.round(die._rot.y / 360) * 360 + fy;
    die._rot = { x, y };
    cube.style.transition = 'transform .2s';
    cube.style.transform = `rotateX(${x + tiltX}deg) rotateY(${y + tiltY}deg)`;
  }
}

/** サイコロの トレー：数を あわせて、ふった ものだけ ころがす */
export function renderTray(tray, values, { rolled = [], marks = [] } = {}) {
  while (tray.children.length < values.length) tray.appendChild(createDie());
  while (tray.children.length > values.length) tray.lastChild.remove();
  [...tray.children].forEach((die, i) => {
    const roll = rolled.includes(i);
    showDie(die, values[i], { roll, delay: roll ? rolled.indexOf(i) * 70 : 0, mark: marks[i] ?? '' });
  });
  tray.classList.toggle('many', values.length > 4);
  // ころがり おわる じかん（ms）
  return rolled.length ? 1000 + (rolled.length - 1) * 70 : 0;
}
