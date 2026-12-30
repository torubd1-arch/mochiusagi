// 1つの原稿ファイルから、出典・記事・城・史跡・武将・できごと・関係の JSON をまとめて作る（すべて review）。
// 使い方: npm run -s add-batch -- <原稿.mjs>   書き方は docs/HANDOFF.md
// 公開済みのデータは上書きしない。review のものは作り直せるので、原稿を直して何度でも実行できる。
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TYPES = { castles: 'castles', spots: 'historical_spots', warlords: 'warlords', events: 'historical_events', facts: 'surprising_facts' };
const src = (s) => (typeof s === 'string' ? s.split(/\s+/).filter(Boolean).map((source) => ({ source })) : s);
const para = (x) => (Array.isArray(x) ? { p: x[0], ...(x[2] && { certainty: x[2] }), sources: src(x[1]) } : x);

// 短い書き方を、保存する形に直す
export function expand(batch, day) {
  const out = [];
  const add = (dir, id, rest) => out.push({ dir, rec: { id, status: 'review', updated: day, ...rest } });
  const source = (id, title, publisher, url, kind, priority) => add('sources', id, { accessed: day, checked: true, title, publisher, url, kind, priority });
  for (const [id, title, publisher, url, kind = '自治体', priority = 'A'] of batch.sources ?? []) source(id, title, publisher, url, kind, priority);
  for (const [id, t] of Object.entries(batch.wikipedia ?? {})) source(id, `Wikipedia「${t}」`, 'ウィキペディア日本語版', `https://ja.wikipedia.org/wiki/${encodeURIComponent(t.replace(/ /g, '_'))}`, '百科事典', 'C');
  for (const [key, dir] of Object.entries(TYPES)) {
    for (const [id, r] of Object.entries(batch[key] ?? {})) {
      const o = { ...r };
      if (key === 'events' || key === 'facts') { o.certainty ??= 'fact'; o.refs = typeof o.refs === 'string' ? o.refs.split(/\s+/).filter(Boolean) : o.refs ?? []; }
      for (const k of ['role', 'background', 'career']) if (o[k]) o[k] = o[k].map(para);
      if (o.lords) o.lords = o.lords.map((l) => ({ ...l, sources: src(l.sources) }));
      o.sources = src(o.sources);
      add(dir, id, o);
    }
  }
  for (const [id, a] of Object.entries(batch.articles ?? {})) {
    add('station_articles', id, { station: `station:${id}`, catchcopy: a.catchcopy, body: a.body.map(([h, p, s, certainty]) => ({ h, p, ...(certainty && { certainty }), sources: src(s) })) });
  }
  const edges = Object.entries(batch.nearby ?? {}).flatMap(([st, refs]) => refs.split(/\s+/).map((to) => ({ from: `station:${st}`, to, type: 'nearby' })));
  for (const [from, to, type, s, note, certainty] of batch.relations ?? []) edges.push({ from, to, type, ...(note && { note }), ...(certainty && { certainty }), sources: src(s) });
  if (edges.length) add('relations', `${batch.name}-${day}`, { edges });
  return out;
}

export function km(a, b) {
  const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
const direction = (a, b) => ['北', '北東', '東', '南東', '南', '南西', '西', '北西'][Math.round(((Math.atan2((b.lng - a.lng) * Math.cos(a.lat * Math.PI / 180), b.lat - a.lat) * 180 / Math.PI + 360) % 360) / 45) % 8];

export function save(records, dataDir) {
  const file = (r) => path.join(dataDir, r.dir, `${r.rec.id}.json`);
  const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
  const write = (f, o) => writeFileSync(f, JSON.stringify(o, null, 2) + '\n');
  // 先に全部を調べてから書く（途中で止まって半端に残らないように）
  const clash = records.filter((r) => existsSync(file(r)) && read(file(r)).status === 'published');
  if (clash.length) throw new Error(`公開済みなので上書きしません: ${clash.map((r) => `${r.dir}/${r.rec.id}`).join(', ')}`);
  const lost = records.filter((r) => r.dir === 'station_articles' && !existsSync(path.join(dataDir, 'stations', `${r.rec.id}.json`)));
  if (lost.length) throw new Error(`駅が見つかりません: ${lost.map((r) => r.rec.id).join(', ')}`);
  for (const r of records) {
    write(file(r), r.rec);
    if (r.dir !== 'station_articles') continue;
    const f = path.join(dataDir, 'stations', `${r.rec.id}.json`);
    write(f, { ...read(f), status: 'review', updated: r.rec.updated, catchcopy: r.rec.catchcopy });
  }
}

async function main() {
  const input = process.argv[2];
  if (!input) { console.log('使い方: npm run -s add-batch -- <原稿.mjs>（書き方は docs/HANDOFF.md）'); process.exitCode = 2; return; }
  const dataDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data');
  const batch = (await import(pathToFileURL(path.resolve(input)).href)).default;
  const records = expand(batch, batch.day ?? new Date().toISOString().slice(0, 10));
  save(records, dataDir);
  const count = {};
  for (const r of records) count[r.dir] = (count[r.dir] ?? 0) + 1;
  console.log('作りました:', JSON.stringify(count));
  console.log('駅からの距離と方角（本文の「駅の北約○km」と照らし合わせる）:');
  for (const e of records.filter((r) => r.dir === 'relations').flatMap((r) => r.rec.edges)) {
    if (e.type !== 'nearby') continue;
    const get = (ref) => { const [t, id] = ref.split(':'); const f = path.join(dataDir, { station: 'stations', castle: 'castles', spot: 'historical_spots' }[t] ?? '', `${id}.json`); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; };
    const a = get(e.from), b = get(e.to);
    console.log(a && b ? `  ${a.name} → ${b.name}：${direction(a, b)} ${km(a, b).toFixed(1)}km` : `  見つからない: ${e.from} → ${e.to}`);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
