// 身分証・バースデーカードを Canvas に 描く（画像で 保存・いんさつ できるように）
import type { Plush } from '../data/types';
import { formatFuzzy, precisionOf } from '../logic/fuzzyDate';

export const FONT = '"Hiragino Maru Gothic ProN","Kosugi Maru","M PLUS Rounded 1c","BIZ UDPGothic",system-ui,sans-serif';

export type CardStyle = 'resident' | 'passport' | 'student' | 'ehon' | 'trading';

export const CARD_STYLES: { key: CardStyle; name: string }[] = [
  { key: 'resident', name: '村人カード' },
  { key: 'passport', name: 'パスポートふう' },
  { key: 'student', name: '学生しょうふう' },
  { key: 'ehon', name: 'えほんふう' },
  { key: 'trading', name: 'トレカふう' },
];

export interface CardInput {
  plush: Plush;
  photoUrl: string | null;
  villageName: string;
  /** なかよしの 数（トレカの「なかよしパワー」） */
  friends: number;
}

export function loadImg(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** 写真を 枠いっぱいに（はみ出しは 切る） */
export function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, x: number, y: number, w: number, h: number, shape: 'rect' | 'circle' | 'round' = 'rect') {
  ctx.save();
  ctx.beginPath();
  if (shape === 'circle') ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
  else if (shape === 'round') ctx.roundRect(x, y, w, h, 24);
  else ctx.rect(x, y, w, h);
  ctx.fillStyle = '#fde9df';
  ctx.fill();
  ctx.clip();
  if (img) {
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * s;
    const ih = img.naturalHeight * s;
    ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  } else {
    // 写真が ないときは 足あと
    ctx.fillStyle = '#e8b9a5';
    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = Math.min(w, h) / 6;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.6, r, r * 0.8, 0, 0, Math.PI * 2);
    for (const [dx, dy] of [[-1.1, -0.5], [-0.4, -1.1], [0.4, -1.1], [1.1, -0.5]]) ctx.ellipse(cx + dx * r, cy + dy * r, r * 0.38, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** 日本語を 幅で 折り返す（分かち書きの すきまを 優先） */
export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines = 3): string[] {
  const lines: string[] = [];
  let cur = '';
  const tokens = text.split(/(\s+)/).filter(Boolean);
  for (const tok of tokens) {
    const next = cur + tok;
    if (ctx.measureText(next).width <= maxW) {
      cur = next;
      continue;
    }
    if (cur.trim()) lines.push(cur.trim());
    cur = '';
    // 1 つの まとまりが 長すぎるときは 文字ごとに 切る
    for (const ch of tok.trimStart()) {
      if (ctx.measureText(cur + ch).width > maxW) {
        lines.push(cur);
        cur = '';
      }
      cur += ch;
    }
  }
  if (cur.trim()) lines.push(cur.trim());
  if (lines.length > maxLines) {
    const cut = lines.slice(0, maxLines);
    cut[maxLines - 1] = cut[maxLines - 1].replace(/.{1}$/, '…');
    return cut;
  }
  return lines;
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, opt: { bold?: boolean; align?: CanvasTextAlign; maxW?: number } = {}) {
  ctx.font = `${opt.bold ? 'bold ' : ''}${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = opt.align ?? 'left';
  ctx.textBaseline = 'alphabetic';
  if (opt.maxW) {
    // 長い名前は 文字を 小さく して 入れる
    let sz = size;
    while (sz > 14 && ctx.measureText(s).width > opt.maxW) {
      sz -= 2;
      ctx.font = `${opt.bold ? 'bold ' : ''}${sz}px ${FONT}`;
    }
  }
  ctx.fillText(s, x, y);
}

function stitch(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string) {
  ctx.save();
  ctx.setLineDash([14, 10]);
  ctx.lineWidth = 4;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.stroke();
  ctx.restore();
}

/** カードに のせる ことば */
export function cardFields(p: Plush) {
  const c = p.character;
  return {
    birthday: precisionOf(p.birthday) === 'unknown' ? 'ひみつ' : formatFuzzy(p.birthday),
    personality: c.personality.slice(0, 3).join('・') || 'ひみつ',
    skills: c.skills.slice(0, 2).join('・') || 'これから 見つける',
    job: c.job || '村の なかま',
    species: p.species || 'ぬいぐるみ',
    no: `No.${String(p.residentNo).padStart(4, '0')}`,
  };
}

function rows(ctx: CanvasRenderingContext2D, list: [string, string][], x: number, y: number, w: number, gap: number, labelColor: string, valueColor: string, size = 28) {
  list.forEach(([k, v], i) => {
    const yy = y + i * gap;
    text(ctx, k, x, yy, size * 0.72, labelColor, { bold: true });
    text(ctx, v, x, yy + size * 1.15, size, valueColor, { bold: true, maxW: w });
  });
}

async function drawResident(ctx: CanvasRenderingContext2D, W: number, H: number, d: CardInput, img: HTMLImageElement | null) {
  const f = cardFields(d.plush);
  ctx.fillStyle = '#fff6e6';
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, 40);
  ctx.fill();
  ctx.fillStyle = '#c98f5a';
  ctx.beginPath();
  ctx.roundRect(0, 0, W, 110, [40, 40, 0, 0]);
  ctx.fill();
  // 木目
  ctx.strokeStyle = 'rgba(255,255,255,.18)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(40, 26 + i * 22);
    ctx.bezierCurveTo(W * 0.3, 16 + i * 22, W * 0.6, 40 + i * 22, W - 40, 24 + i * 22);
    ctx.stroke();
  }
  text(ctx, `${d.villageName}  村人カード`, W / 2, 72, 44, '#ffffff', { bold: true, align: 'center', maxW: W - 80 });
  drawCover(ctx, img, 50, 150, 330, 400, 'round');
  stitch(ctx, 40, 140, 350, 420, 30, '#e8a27f');
  text(ctx, d.plush.name, 430, 205, 64, '#5a4038', { bold: true, maxW: W - 470 });
  if (d.plush.nickname) text(ctx, `「${d.plush.nickname}」`, 430, 250, 28, '#9b7d6c', { maxW: W - 470 });
  rows(ctx, [['たんじょう日', f.birthday], ['せいかく', f.personality], ['とくいなこと', f.skills], ['村での やくわり', f.job]], 430, 300, W - 470, 92, '#c98f5a', '#5a4038', 34);
  text(ctx, f.no, 430, H - 34, 34, '#8a5a35', { bold: true });
  // はんこ
  ctx.save();
  ctx.translate(W - 110, H - 95);
  ctx.rotate(-0.2);
  ctx.strokeStyle = '#e06b6b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, '村', 0, 22, 62, '#e06b6b', { bold: true, align: 'center' });
  ctx.restore();
}

async function drawPassport(ctx: CanvasRenderingContext2D, W: number, H: number, d: CardInput, img: HTMLImageElement | null) {
  const f = cardFields(d.plush);
  ctx.fillStyle = '#f4f1e6';
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, 28);
  ctx.fill();
  // うすい もよう
  ctx.strokeStyle = 'rgba(70,110,150,.10)';
  ctx.lineWidth = 2;
  for (let r = 40; r < W; r += 34) {
    ctx.beginPath();
    ctx.arc(W * 0.7, H * 0.45, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#2f5d7c';
  ctx.fillRect(0, 0, W, 96);
  text(ctx, 'PASSPORT', 44, 64, 44, '#f6d77a', { bold: true });
  text(ctx, `${d.villageName}  りょけん`, W - 44, 62, 34, '#ffffff', { bold: true, align: 'right', maxW: W - 360 });
  drawCover(ctx, img, 44, 130, 300, 370);
  ctx.strokeStyle = '#2f5d7c';
  ctx.lineWidth = 3;
  ctx.strokeRect(44, 130, 300, 370);
  rows(ctx, [['名前', d.plush.name], ['しゅるい', f.species], ['たんじょう日', f.birthday], ['とくいなこと', f.skills], ['やくわり', f.job]], 380, 152, W - 420, 82, '#5c7c95', '#203a4d', 32);
  // 下の 読みとり行（かざり）
  ctx.font = `bold 30px "Courier New", monospace`;
  ctx.fillStyle = '#2f5d7c';
  ctx.textAlign = 'left';
  const no = String(d.plush.residentNo).padStart(4, '0');
  ctx.fillText(`P<NUI<MURA<<No${no}<<<<<<<<<<<<<<<<<<<<<<`.slice(0, 44), 44, H - 70);
  ctx.fillText(`${no}<<<<<<${'★'.repeat(d.plush.favorite ? 3 : 1)}<<<<<<<<<<<<<<<<<<<<<<<<<<`.slice(0, 44), 44, H - 30);
}

async function drawStudent(ctx: CanvasRenderingContext2D, W: number, H: number, d: CardInput, img: HTMLImageElement | null) {
  const f = cardFields(d.plush);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, 30);
  ctx.fill();
  ctx.fillStyle = '#5b8fd1';
  ctx.beginPath();
  ctx.roundRect(0, 0, W, 120, [30, 30, 0, 0]);
  ctx.fill();
  ctx.fillStyle = '#ffd86b';
  ctx.fillRect(0, 120, W, 12);
  text(ctx, '学生しょう', 44, 80, 52, '#ffffff', { bold: true });
  text(ctx, `${d.villageName} ぬいぐるみ学校`, W - 44, 78, 30, '#ffffff', { bold: true, align: 'right', maxW: W - 360 });
  drawCover(ctx, img, W - 344, 170, 290, 350);
  ctx.strokeStyle = '#5b8fd1';
  ctx.lineWidth = 4;
  ctx.strokeRect(W - 344, 170, 290, 350);
  text(ctx, d.plush.name, 50, 240, 66, '#2b3f5c', { bold: true, maxW: W - 440 });
  ctx.strokeStyle = '#d7e3f3';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(50, 262);
  ctx.lineTo(W - 380, 262);
  ctx.stroke();
  rows(ctx, [['年れい', d.plush.character.age || 'ひみつ'], ['せいかく', f.personality], ['とくいなこと', f.skills], ['たんじょう日', f.birthday]], 50, 310, W - 440, 82, '#5b8fd1', '#2b3f5c', 32);
  text(ctx, `学生ばんごう ${f.no}`, 50, H - 36, 28, '#5b8fd1', { bold: true });
}

async function drawEhon(ctx: CanvasRenderingContext2D, W: number, H: number, d: CardInput, img: HTMLImageElement | null) {
  const f = cardFields(d.plush);
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#fde9f0');
  g.addColorStop(0.5, '#fff7e0');
  g.addColorStop(1, '#e3f3ea');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, 50);
  ctx.fill();
  // 水玉
  const dots = ['#f7c5d3', '#fbe3a1', '#c9e7d2', '#cfe1f6'];
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = dots[i % dots.length];
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc((i * 173) % W, (i * 97) % H, 10 + (i % 4) * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  stitch(ctx, 24, 24, W - 48, H - 48, 36, '#e8a2b8');
  // 花の わ
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * 2 * i) / 12;
    ctx.fillStyle = ['#f7a5b8', '#ffd86b', '#9fd8b4'][i % 3];
    ctx.beginPath();
    ctx.arc(250 + Math.cos(a) * 190, H / 2 + Math.sin(a) * 190, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  drawCover(ctx, img, 80, H / 2 - 170, 340, 340, 'circle');
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(250, H / 2, 170, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, `${d.villageName}の なかま`, 490, 120, 28, '#b07a8f', { bold: true, maxW: W - 530 });
  text(ctx, d.plush.name, 490, 200, 72, '#5a4038', { bold: true, maxW: W - 530 });
  ctx.font = `30px ${FONT}`;
  const c = d.plush.character;
  const parts = [
    `${d.plush.name}は ${f.species}の なかま。`,
    c.personality.length ? `せいかくは ${c.personality.slice(0, 3).join('・')}。` : '',
    c.skills.length ? `とくいなことは ${c.skills[0]}。` : '',
    c.likeFoods.length ? `すきな 食べものは ${c.likeFoods[0]}。` : '',
    c.job ? `村では ${c.job}を しています。` : '',
  ].join(' ');
  const lines = wrapText(ctx, parts, W - 560, 6);
  lines.forEach((l, i) => text(ctx, l, 490, 270 + i * 48, 30, '#6b4a3c'));
  text(ctx, `たんじょう日 ${f.birthday}`, 490, H - 70, 26, '#b07a8f', { bold: true });
  text(ctx, f.no, W - 60, H - 70, 26, '#b07a8f', { bold: true, align: 'right' });
}

async function drawTrading(ctx: CanvasRenderingContext2D, W: number, H: number, d: CardInput, img: HTMLImageElement | null) {
  const f = cardFields(d.plush);
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#ffcf6b');
  g.addColorStop(0.5, '#ffa3b8');
  g.addColorStop(1, '#9fc9f5');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, 36);
  ctx.fill();
  ctx.fillStyle = '#fffaf2';
  ctx.beginPath();
  ctx.roundRect(28, 28, W - 56, H - 56, 24);
  ctx.fill();
  text(ctx, d.plush.name, 60, 100, 54, '#3d2c28', { bold: true, maxW: W - 330 });
  const power = 10 + d.friends * 10 + d.plush.character.skills.length * 5;
  text(ctx, `なかよしパワー ${power}`, W - 60, 96, 30, '#e0627f', { bold: true, align: 'right' });
  drawCover(ctx, img, 60, 130, W - 120, 470);
  ctx.strokeStyle = '#d9a640';
  ctx.lineWidth = 8;
  ctx.strokeRect(60, 130, W - 120, 470);
  ctx.fillStyle = '#fbe6b0';
  ctx.beginPath();
  ctx.roundRect(60, 618, W - 120, 46, 23);
  ctx.fill();
  text(ctx, `${f.species}の ぬいぐるみ  ・  ${f.no}`, W / 2, 652, 26, '#7a5520', { bold: true, align: 'center', maxW: W - 160 });
  const skill = d.plush.character.skills[0];
  rows(ctx, [['わざ', skill ? `${skill}` : 'ひみつの わざ'], ['せいかく', f.personality], ['やくわり', f.job]], 70, 712, W - 140, 76, '#e0627f', '#3d2c28', 30);
  const stars = d.plush.favorite ? '★★★' : d.friends >= 3 ? '★★' : '★';
  text(ctx, stars, W - 70, H - 50, 40, '#f0b429', { bold: true, align: 'right' });
}

/** 身分証の 画像を 作る */
export async function renderIdCard(style: CardStyle, d: CardInput): Promise<HTMLCanvasElement> {
  const tall = style === 'trading';
  const W = tall ? 760 : 1200;
  const H = tall ? 1060 : 760;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const img = await loadImg(d.photoUrl);
  if (style === 'resident') await drawResident(ctx, W, H, d, img);
  if (style === 'passport') await drawPassport(ctx, W, H, d, img);
  if (style === 'student') await drawStudent(ctx, W, H, d, img);
  if (style === 'ehon') await drawEhon(ctx, W, H, d, img);
  if (style === 'trading') await drawTrading(ctx, W, H, d, img);
  return canvas;
}

/** バースデーカード（おむかえきねん日も） */
export async function renderBirthdayCard(d: { plush: Plush; photoUrl: string | null; villageName: string; kind: 'birthday' | 'welcome'; years?: number; message: string; date: Date }): Promise<HTMLCanvasElement> {
  const W = 1000;
  const H = 1300;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const img = await loadImg(d.photoUrl);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#ffe3ec');
  g.addColorStop(1, '#fff6dc');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // 紙ふぶき
  const colors = ['#f7a5b8', '#ffd86b', '#9fd8b4', '#a9cdf2', '#d3b6ee', '#ffb98a'];
  for (let i = 0; i < 90; i++) {
    ctx.save();
    ctx.translate((i * 211) % W, (i * 137) % H);
    ctx.rotate(i);
    ctx.fillStyle = colors[i % colors.length];
    ctx.globalAlpha = 0.75;
    ctx.fillRect(-9, -5, 18, 10);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  stitch(ctx, 30, 30, W - 60, H - 60, 40, '#e98aa5');
  const title = d.kind === 'birthday' ? 'おたんじょう日 おめでとう！' : `おむかえ ${d.years ?? ''}年 おめでとう！`;
  text(ctx, title, W / 2, 150, 66, '#d6577d', { bold: true, align: 'center', maxW: W - 120 });
  drawCover(ctx, img, W / 2 - 230, 210, 460, 460, 'circle');
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(W / 2, 440, 230, 0, Math.PI * 2);
  ctx.stroke();
  // ケーキ
  ctx.save();
  ctx.translate(W / 2, 760);
  ctx.fillStyle = '#fff3f6';
  ctx.strokeStyle = '#e77fa0';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(-120, 0, 240, 100, 18);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  for (let x = -120; x < 120; x += 40) ctx.arc(x + 20, 24, 20, 0, Math.PI);
  ctx.stroke();
  for (const x of [-60, 0, 60]) {
    ctx.fillStyle = '#a9cdf2';
    ctx.fillRect(x - 6, -50, 12, 50);
    ctx.fillStyle = '#ffb04a';
    ctx.beginPath();
    ctx.ellipse(x, -64, 9, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  text(ctx, d.plush.name, W / 2, 960, 76, '#5a4038', { bold: true, align: 'center', maxW: W - 120 });
  ctx.font = `36px ${FONT}`;
  wrapText(ctx, d.message, W - 200, 3).forEach((l, i) => text(ctx, l, W / 2, 1040 + i * 54, 36, '#6b4a3c', { align: 'center' }));
  const p = (n: number) => String(n);
  text(ctx, `${d.date.getFullYear()}年${p(d.date.getMonth() + 1)}月${p(d.date.getDate())}日  ${d.villageName}より`, W / 2, H - 70, 30, '#b07a8f', { bold: true, align: 'center', maxW: W - 120 });
  return canvas;
}

export function canvasToBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('がぞうを 作れませんでした'))), 'image/png'));
}
