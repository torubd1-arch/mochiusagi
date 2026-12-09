// 新聞を 1まいの 画像に する（Canvas に 自分で 描く）
import type { Article, Newspaper } from '../data/types';
import { FONT, drawCover, loadImg, wrapText } from './cards';

const W = 1080;
const PAD = 56;
const INK = '#3b2e26';
const PAPER = '#fbf4e4';

export function paperDate(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const w = ['日', '月', '火', '水', '木', '金', '土'][new Date(y, m - 1, d).getDay()];
  return `${y}年${m}月${d}日（${w}）`;
}

export function paperNo(p: Newspaper): string {
  return p.special ? `とくべつごう（だい${p.no}ごう）` : `だい${p.no}ごう`;
}

/** きじの ラベル */
export function kindLabel(a: Article): string {
  return a.kind === 'real' ? 'ほんとうの ニュース' : 'おはなし ニュース';
}

export async function renderPaperImage(p: Newspaper, photoUrl: (id: string) => Promise<string | null>): Promise<Blob> {
  // 高さを 先に はかる ために 2 回 描く（1 回目は はかるだけ）
  const measure = document.createElement('canvas').getContext('2d')!;
  const imgs = new Map<string, HTMLImageElement | null>();
  for (const a of p.articles) if (a.photoId && (a.size === 'top' || a.size === 'mid')) imgs.set(a.photoId, await loadImg(await photoUrl(a.photoId)));
  const h = draw(measure, p, imgs, false);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = h;
  draw(canvas.getContext('2d')!, p, imgs, true);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('がぞうを 作れませんでした'))), 'image/png'));
}

function draw(ctx: CanvasRenderingContext2D, p: Newspaper, imgs: Map<string, HTMLImageElement | null>, paint: boolean): number {
  const font = (size: number, bold = false) => (ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`);
  const say = (s: string, x: number, y: number, size: number, color = INK, bold = false, align: CanvasTextAlign = 'left') => {
    if (!paint) return;
    font(size, bold);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(s, x, y);
  };
  if (paint) {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, ctx.canvas.height);
  }
  let y = 70;
  // 題字
  say(p.name, W / 2, y + 40, 72, INK, true, 'center');
  y += 80;
  if (paint) {
    ctx.fillStyle = INK;
    ctx.fillRect(PAD, y, W - PAD * 2, 6);
    ctx.fillRect(PAD, y + 12, W - PAD * 2, 2);
  }
  y += 52;
  say(paperDate(p.day), PAD, y, 28);
  say(paperNo(p), W - PAD, y, 28, INK, false, 'right');
  y += 40;

  for (const a of p.articles) {
    const big = a.size === 'top';
    const tag = kindLabel(a);
    const tagColor = a.kind === 'real' ? '#c0583d' : '#5d79b8';
    // ラベル
    font(22, true);
    const tw = ctx.measureText(tag).width + 28;
    if (paint) {
      ctx.fillStyle = tagColor;
      ctx.beginPath();
      ctx.roundRect(PAD, y, tw, 38, 19);
      ctx.fill();
    }
    say(tag, PAD + 14, y + 27, 22, '#fff', true);
    y += 56;
    // 見出し
    font(big ? 50 : a.size === 'mid' ? 38 : 32, true);
    for (const line of wrapText(ctx, `${a.icon} ${a.headline}`, W - PAD * 2, 3)) {
      say(line, PAD, y + (big ? 44 : 34), big ? 50 : a.size === 'mid' ? 38 : 32, INK, true);
      y += big ? 62 : 48;
    }
    // しゃしん
    const img = a.photoId ? imgs.get(a.photoId) : undefined;
    if (img && (big || a.size === 'mid')) {
      const ph = big ? 520 : 300;
      const pw = big ? W - PAD * 2 : 400;
      if (paint) {
        ctx.save();
        ctx.filter = 'sepia(.25)';
        drawCover(ctx, img, PAD, y + 10, pw, ph, 'round');
        ctx.restore();
      }
      y += ph + 26;
    }
    if (a.body) {
      font(30);
      for (const line of wrapText(ctx, a.body, W - PAD * 2, 6)) {
        say(line, PAD, y + 34, 30);
        y += 46;
      }
    }
    y += 28;
    if (paint) {
      ctx.save();
      ctx.setLineDash([10, 8]);
      ctx.strokeStyle = '#b9a47f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(PAD, y);
      ctx.lineTo(W - PAD, y);
      ctx.stroke();
      ctx.restore();
    }
    y += 36;
  }
  say('「おはなし ニュース」は つくりばなしです。ほんとうの プロフィールや かんけいは かわりません。', W / 2, y + 10, 22, '#8a7660', false, 'center');
  return y + 60;
}
