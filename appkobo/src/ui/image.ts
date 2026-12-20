// 画像を 端末で 縮小してから 保存する（通信量と 保存容量を おさえる）

export interface Resized {
  blob: Blob;
  mime: string;
  width: number;
  height: number;
}

const ACCEPT = /^image\/(png|jpeg|webp|gif)$/;

export async function resizeImage(file: Blob, max: number): Promise<Resized> {
  if (!ACCEPT.test(file.type)) throw new Error('PNG・JPEG・WebP・GIF の画像を選んでください');
  const bmp = await load(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bmp.src, 0, 0, w, h);
  let blob = await toBlob(canvas, 'image/webp', 0.85);
  let mime = 'image/webp';
  if (!blob || blob.type !== 'image/webp') {
    // Safari の古い版は WebP に できない
    blob = await toBlob(canvas, 'image/jpeg', 0.86);
    mime = 'image/jpeg';
  }
  if (!blob) throw new Error('画像を読みこめませんでした');
  if (blob.size > 5 * 1024 * 1024) throw new Error('画像が大きすぎます');
  return { blob, mime, width: w, height: h };
}

async function load(file: Blob): Promise<{ src: CanvasImageSource; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return { src: img, width: img.naturalWidth, height: img.naturalHeight };
  } catch {
    throw new Error('画像を読みこめませんでした');
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

const toBlob = (c: HTMLCanvasElement, type: string, q: number) => new Promise<Blob | null>((r) => c.toBlob(r, type, q));
