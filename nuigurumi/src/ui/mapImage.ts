// 相関図を 1 まいの画像にする（Canvas に自分で描く。iPhone Safari でも写真が抜けないように）
import type { Plush, Relation } from '../data/types';
import { CATEGORY_STYLE, labelFromViewpoint, pairKey, relationInfo, relationLabel } from '../logic/relations';
import type { Point } from '../logic/layout';
import { topCategory } from './mapEdges';

const R = 46;
const FONT = '"Hiragino Maru Gothic ProN","Kosugi Maru","M PLUS Rounded 1c",system-ui,sans-serif';

function loadImg(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function pill(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string) {
  ctx.font = `bold 15px ${FONT}`;
  const w = ctx.measureText(text).width + 18;
  const h = 24;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5a4038';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

export async function renderMapImage(opts: {
  centers: Record<string, Point>;
  relations: Relation[];
  byId: Map<string, Plush>;
  photoUrl: (p: Plush) => Promise<string | null>;
  title: string;
  subtitle: string;
}): Promise<Blob> {
  const ids = Object.keys(opts.centers);
  const xs = ids.map((id) => opts.centers[id].x);
  const ys = ids.map((id) => opts.centers[id].y);
  const pad = 110;
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad - 70;
  const w = Math.max(...xs) - minX + pad;
  const h = Math.max(...ys) - minY + pad + 30;
  // iPhone のキャンバスの上限（約 1600 万画素）をこえないように
  const scale = Math.min(2, Math.sqrt(14_000_000 / (w * h)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.translate(-minX, -minY);

  // 背景（あたたかい紙の色＋ぬい目のふち）
  ctx.fillStyle = '#fff8ef';
  ctx.fillRect(minX, minY, w, h);
  ctx.strokeStyle = '#f0c9b6';
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 3;
  ctx.strokeRect(minX + 14, minY + 14, w - 28, h - 28);
  ctx.setLineDash([]);
  ctx.fillStyle = '#8a5a35';
  ctx.font = `bold 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(opts.title, minX + w / 2, minY + 30);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = '#a07d68';
  ctx.fillText(opts.subtitle, minX + w / 2, minY + 70);

  // 線
  const groups = new Map<string, Relation[]>();
  for (const r of opts.relations) {
    if (!opts.centers[r.from] || !opts.centers[r.to]) continue;
    const k = pairKey(r.from, r.to);
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const labels: { text: string; x: number; y: number; color: string }[] = [];
  for (const rels of groups.values()) {
    const a = opts.centers[rels[0].from];
    const b = opts.centers[rels[0].to];
    const style = CATEGORY_STYLE[topCategory(rels)];
    ctx.strokeStyle = style.color;
    ctx.lineWidth = 4;
    ctx.setLineDash(style.dash ? style.dash.split(' ').map(Number) : []);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const at = (p: Point, q: Point, t: number) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    const mid: string[] = [];
    for (const r of rels) {
      const color = CATEGORY_STYLE[relationInfo(r.type).category].color;
      if (relationInfo(r.type).symmetric) mid.push(relationLabel(r));
      else {
        // 丸のふちから ふちまでの線の上に置く
        const f0 = opts.centers[r.from];
        const t0 = opts.centers[r.to];
        const len = Math.hypot(t0.x - f0.x, t0.y - f0.y) || 1;
        const k = (R + 4) / len;
        const f = at(f0, t0, k);
        const t = at(f0, t0, 1 - k);
        const p1 = at(f, t, 0.27);
        labels.push({ text: relationLabel(r), ...p1, color });
        const p2 = at(f, t, 0.73);
        labels.push({ text: labelFromViewpoint(r, r.from, opts.byId.get(r.to)), ...p2, color });
      }
    }
    if (mid.length) labels.push({ text: mid.join('・'), ...at(a, b, 0.5), color: style.color });
  }

  // 写真
  for (const id of ids) {
    const p = opts.byId.get(id);
    const c = opts.centers[id];
    if (!p) continue;
    ctx.save();
    ctx.beginPath();
    ctx.arc(c.x, c.y, R, 0, Math.PI * 2);
    ctx.fillStyle = '#fde9df';
    ctx.fill();
    ctx.clip();
    const url = await opts.photoUrl(p);
    const img = url ? await loadImg(url) : null;
    if (img) {
      const s = Math.max((R * 2) / img.naturalWidth, (R * 2) / img.naturalHeight);
      const iw = img.naturalWidth * s;
      const ih = img.naturalHeight * s;
      ctx.drawImage(img, c.x - iw / 2, c.y - ih / 2, iw, ih);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(c.x, c.y, R, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = '#e8b9a5';
    ctx.lineWidth = 2;
    ctx.stroke();
    // 名前
    ctx.font = `bold 17px ${FONT}`;
    const nw = ctx.measureText(p.name).width + 20;
    ctx.fillStyle = '#c98f5a';
    ctx.beginPath();
    ctx.roundRect(c.x - nw / 2, c.y + R + 4, nw, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.name, c.x, c.y + R + 18);
  }
  for (const l of labels) pill(ctx, l.text, l.x, l.y, l.color);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('がぞうを 作れませんでした'))), 'image/png'));
}

/** 画像やファイルを保存する。iPhone では共有シート（「画像を保存」「ファイルに保存」）、PC ではダウンロード */
export async function saveFile(blob: Blob, filename: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], filename, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  const isTouch = matchMedia('(pointer: coarse)').matches;
  if (isTouch && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: filename });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'downloaded';
}
