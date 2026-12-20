// 外から来たデータ（同期・バックアップ）を 正しい形に そろえる。形が おかしければ null
import { APP_STATUS, IDEA_CATEGORY, IDEA_STATUS, type AppRec, type CommonIdea, type Idea, type ImageMeta, type InboxItem, type Kind, type KindMap, type Stars } from './types';

type O = Record<string, unknown>;
const isObj = (x: unknown): x is O => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown, max = 20000) => (typeof x === 'string' ? x.slice(0, max) : '');
const strOrNull = (x: unknown) => (typeof x === 'string' && x ? x : null);
const strs = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string' && v.trim() !== '').map((v) => v.trim().slice(0, 2000)) : []);
const iso = (x: unknown) => (typeof x === 'string' && !Number.isNaN(Date.parse(x)) ? new Date(x).toISOString() : null);
const ymd = (x: unknown) => (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : null);
const star = (x: unknown): Stars => (x === 1 || x === 2 || x === 3 ? x : null);
const oneOf = <T extends string>(x: unknown, list: { id: T }[], def: T | null): T | null => (list.some((v) => v.id === x) ? (x as T) : def);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (x: unknown): x is string => typeof x === 'string' && UUID.test(x);
const color = (x: unknown) => (typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) ? x.toLowerCase() : null);

function base(x: O) {
  if (!isUuid(x.id)) return null;
  const createdAt = iso(x.createdAt);
  const updatedAt = iso(x.updatedAt) ?? createdAt;
  if (!createdAt || !updatedAt) return null;
  return { id: x.id.toLowerCase(), createdAt, updatedAt };
}

function app(x: O): AppRec | null {
  const b = base(x);
  const name = str(x.name, 200).trim();
  if (!b || !name) return null;
  const status = oneOf(x.status, APP_STATUS, 'idea')!;
  return {
    ...b, name, status, prevStatus: oneOf(x.prevStatus, APP_STATUS, null),
    emoji: strOrNull(str(x.emoji, 16)), iconImage: isUuid(x.iconImage) ? x.iconImage : null, color: color(x.color),
    screenshots: strs(x.screenshots).filter(isUuid),
    summary: str(x.summary), concept: str(x.concept), features: str(x.features), references: str(x.references),
    category: str(x.category, 100), tags: strs(x.tags), publicUrl: str(x.publicUrl, 2000), repoUrl: str(x.repoUrl, 2000),
    tech: str(x.tech), specUrl: str(x.specUrl, 2000), memo: str(x.memo), completedAt: ymd(x.completedAt),
  };
}

function ideaLike(x: O) {
  const title = str(x.title, 300).trim();
  if (!title) return null;
  return {
    title, detail: str(x.detail), category: oneOf(x.category, IDEA_CATEGORY, null),
    want: star(x.want), effect: star(x.effect), easy: star(x.easy), refUrls: strs(x.refUrls), tags: strs(x.tags),
    fromInbox: isUuid(x.fromInbox) ? x.fromInbox : null,
  };
}

function idea(x: O): Idea | null {
  const b = base(x);
  const l = ideaLike(x);
  if (!b || !l || !isUuid(x.appId)) return null;
  const status = oneOf(x.status, IDEA_STATUS, 'todo')!;
  return {
    ...b, ...l, appId: x.appId.toLowerCase(), commonId: isUuid(x.commonId) ? x.commonId.toLowerCase() : null, status,
    images: strs(x.images).filter(isUuid), doneAt: status === 'done' ? ymd(x.doneAt) ?? b.updatedAt.slice(0, 10) : null,
  };
}

function common(x: O): CommonIdea | null {
  const b = base(x);
  const l = ideaLike(x);
  return b && l ? { ...b, ...l } : null;
}

function inbox(x: O): InboxItem | null {
  const b = base(x);
  const title = str(x.title, 300).trim();
  return b && title ? { ...b, title, memo: str(x.memo) } : null;
}

function image(x: O): ImageMeta | null {
  const b = base(x);
  const mime = str(x.mime, 50);
  if (!b || !/^image\/(png|jpeg|webp|gif)$/.test(mime)) return null;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);
  return { ...b, mime, width: n(x.width), height: n(x.height), size: n(x.size) };
}

const FNS: { [K in Kind]: (x: O) => KindMap[K] | null } = { app, idea, common, inbox, image };

export function normalize<K extends Kind>(kind: K, x: unknown): KindMap[K] | null {
  if (!isObj(x) || !(kind in FNS)) return null;
  return FNS[kind](x) as KindMap[K] | null;
}

export const isKind = (k: unknown): k is Kind => typeof k === 'string' && k in FNS;
