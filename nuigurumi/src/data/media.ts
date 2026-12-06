// 写真の縮小・容量の確認（ブラウザ専用）
import { newId, type MediaRecord } from './types';

export const PHOTO_MAX = 1600;
export const THUMB_MAX = 480;
export const PHOTO_QUALITY = 0.85;

/** 縮めたあとの大きさ（長い辺を max に） */
export function fitSize(w: number, h: number, max: number): { w: number; h: number } {
  if (w <= max && h <= max) return { w, h };
  const s = max / Math.max(w, h);
  return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)) };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('しゃしんを 読めませんでした'));
    img.src = src;
  });
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('しゃしんを 作れませんでした'))), type, quality));
}

async function drawScaled(img: HTMLImageElement, max: number, quality: number): Promise<{ blob: Blob; w: number; h: number }> {
  const { w, h } = fitSize(img.naturalWidth, img.naturalHeight, max);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff'; // とうめいな PNG も白地に
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  const blob = await toBlob(canvas, 'image/jpeg', quality);
  canvas.width = canvas.height = 0; // iPhone のメモリを早く返す
  return { blob, w, h };
}

/** 写真ファイルを、保存用（長い辺 1600）と一覧用（480）に縮める。EXIF の向きは img 読みこみでそろう */
export async function processPhoto(file: Blob, isSample = false): Promise<MediaRecord> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const main = await drawScaled(img, PHOTO_MAX, PHOTO_QUALITY);
    const thumb = await drawScaled(img, THUMB_MAX, 0.8);
    return { id: newId(), kind: 'photo', mime: 'image/jpeg', blob: main.blob, thumb: thumb.blob, width: main.w, height: main.h, createdAt: new Date().toISOString(), isSample };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export interface StorageInfo {
  usage: number;
  quota: number;
  persisted: boolean;
}

export async function storageInfo(): Promise<StorageInfo | null> {
  if (!navigator.storage?.estimate) return null;
  const est = await navigator.storage.estimate();
  const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
  return { usage: est.usage ?? 0, quota: est.quota ?? 0, persisted };
}

/** 消されにくくする（ブラウザが許せば） */
export async function requestPersist(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

/** これから bytes ほど保存して大丈夫か。null は分からない（そのまま保存をためす） */
export async function hasRoomFor(bytes: number): Promise<boolean | null> {
  const info = await storageInfo();
  if (!info || !info.quota) return null;
  return info.quota - info.usage > bytes + 10 * 1024 * 1024;
}

export function formatBytes(n: number): string {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))}KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)}MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)}GB`;
}
