import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { Repo, emptyLists } from '../../src/data/db';
import { buildBackup, parseBackup, BackupError, shouldRemindBackup } from '../../src/data/backup';
import { buildSample, buildMany } from '../../src/data/sample';
import { blankPlush, type Plush } from '../../src/data/types';
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';

const EMPTY = emptyLists();
let n = 0;
const fresh = () => Repo.open(`test-${Date.now()}-${n++}`);

function newPlush(name: string): Plush {
  return { ...blankPlush(), id: 'id-' + name, residentNo: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), name };
}

async function loadSample(repo: Repo) {
  const s = buildSample(1);
  await repo.replaceAll({ ...EMPTY, ...s, settings: [{ key: 'nextResidentNo', value: 11 }] });
  return s;
}

describe('保存', () => {
  it('住人番号は 1 から順に。消しても つめない', async () => {
    const repo = await fresh();
    const a = await repo.savePlush(newPlush('a'));
    const b = await repo.savePlush(newPlush('b'));
    expect([a.residentNo, b.residentNo]).toEqual([1, 2]);
    await repo.deletePlush(a.id);
    const c = await repo.savePlush(newPlush('c'));
    expect(c.residentNo).toBe(3);
    // 名前を変えても番号・id は同じ
    const b2 = await repo.savePlush({ ...b, name: 'びー' });
    expect(b2.residentNo).toBe(2);
  });

  it('名前を変えても関係は残る（id で参照）', async () => {
    const repo = await fresh();
    const s = await loadSample(repo);
    const kuma = s.plushies.find((p) => p.name === 'くまきち')!;
    await repo.savePlush({ ...kuma, name: 'くまのすけ' });
    const all = await repo.loadAll();
    expect(all.relations.filter((r) => r.from === kuma.id || r.to === kuma.id).length).toBe(3);
    expect(all.plushies.find((p) => p.id === kuma.id)!.name).toBe('くまのすけ');
  });

  it('消すと 関係・写真・位置も消える', async () => {
    const repo = await fresh();
    const s = await loadSample(repo);
    const kuma = s.plushies.find((p) => p.name === 'くまきち')!;
    await repo.patchSettings({ mapPositions: { all: { [kuma.id]: { x: 1, y: 2 }, other: { x: 0, y: 0 } } } });
    const res = await repo.deletePlush(kuma.id);
    expect(res).toEqual({ relations: 3, media: 1, voices: 0, memories: 2 });
    // 思い出は のこり、くまきちだけ 外れる
    const mem = (await repo.loadAll()).memories.find((m) => m.id === 'sample-mem-zoo')!;
    expect(mem.plushIds).not.toContain(kuma.id);
    expect(mem.plushIds.length).toBe(2);
    const all = await repo.loadAll();
    expect(all.plushies.length).toBe(9);
    expect(all.relations.some((r) => r.from === kuma.id || r.to === kuma.id)).toBe(false);
    expect(await repo.getMedia(kuma.mainPhotoId!)).toBeUndefined();
    expect(all.settings.mapPositions.all).toEqual({ other: { x: 0, y: 0 } });
  });

  it('サンプルだけを消せる（本番データは残る）', async () => {
    const repo = await fresh();
    await loadSample(repo);
    const mine = await repo.savePlush(newPlush('うちの子'));
    await repo.saveRelation({ id: 'r1', from: mine.id, to: 'sample-kumakichi', type: 'friend', source: 'manual', createdAt: '' });
    expect(await repo.clearSample()).toBe(10);
    const all = await repo.loadAll();
    expect(all.plushies.map((p) => p.name)).toEqual(['うちの子']);
    expect(all.relations).toEqual([]); // サンプルとの関係は相手がいなくなるので消える
    expect((await repo.dumpAll()).media).toEqual([]);
  });

  it('アプリを開き直してもデータが残る', async () => {
    const name = `persist-${Date.now()}`;
    const r1 = await Repo.open(name);
    await r1.savePlush(newPlush('のこる子'));
    await r1.patchSettings({ villageName: 'ふわふわ村' });
    r1.db.close();
    const r2 = await Repo.open(name);
    const all = await r2.loadAll();
    expect(all.plushies[0].name).toBe('のこる子');
    expect(all.settings.villageName).toBe('ふわふわ村');
  });
});

describe('バックアップ・復元', () => {
  it('写真もふくめて元どおりに戻る', async () => {
    const repo = await fresh();
    const s = await loadSample(repo);
    s.media[0] = { ...s.media[0] };
    const audio = { id: 'voice-1', kind: 'audio' as const, mime: 'audio/mp4', blob: new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/mp4' }), createdAt: '' };
    await repo.putMedia(audio);
    await repo.patchSettings({ villageName: 'もこもこ村' });
    const zip = await buildBackup(await repo.dumpAll());

    const repo2 = await fresh();
    await repo2.savePlush(newPlush('消える子'));
    const parsed = await parseBackup(zip);
    expect(parsed.notes).toEqual([]);
    expect(parsed.manifest.counts).toEqual({ plushies: 10, relations: 9, media: 18, memories: 4, voices: 0, clothes: 3, careLogs: 3, stories: 0, papers: 0 });
    await repo2.replaceAll(parsed.data);
    const all = await repo2.loadAll();
    expect(all.plushies.length).toBe(10);
    expect(all.relations.length).toBe(9);
    expect(all.settings.villageName).toBe('もこもこ村');
    const v = await repo2.getMedia('voice-1');
    expect(new Uint8Array(await v!.blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4]));
    const ph = await repo2.getMedia(s.plushies[0].mainPhotoId!);
    expect(await ph!.blob.text()).toBe(await s.media[0].blob.text());
  });

  it('こわれたファイルは読みこまない', async () => {
    const repo = await fresh();
    await loadSample(repo);
    const zip = await buildBackup(await repo.dumpAll());
    const files = unzipSync(zip);
    const data = JSON.parse(strFromU8(files['data.json']));
    data.plushies[0].name = 'かいざん';
    files['data.json'] = strToU8(JSON.stringify(data));
    await expect(parseBackup(zipSync(files))).rejects.toThrow(BackupError);
    await expect(parseBackup(new Uint8Array([1, 2, 3]))).rejects.toThrow('ZIP');
    const m = JSON.parse(strFromU8(files['manifest.json']));
    m.version = 99;
    files['manifest.json'] = strToU8(JSON.stringify(m));
    await expect(parseBackup(zipSync(files))).rejects.toThrow('新しい');
  });

  it('復元に失敗しても元のデータは残る（1 つのトランザクション）', async () => {
    const repo = await fresh();
    await repo.savePlush(newPlush('だいじな子'));
    const bad = { plushies: [newPlush('x'), { name: 'id がない' } as unknown as Plush], relations: [], media: [], settings: [], ...EMPTY };
    await expect(repo.replaceAll(bad)).rejects.toBeTruthy();
    const all = await repo.loadAll();
    expect(all.plushies.map((p) => p.name)).toEqual(['だいじな子']);
  });

  it('100 体（写真つき）でも往復できる', async () => {
    const repo = await fresh();
    const m = buildMany(100);
    await repo.replaceAll({ ...EMPTY, ...m, settings: [] });
    const parsed = await parseBackup(await buildBackup(await repo.dumpAll()));
    expect(parsed.data.plushies.length).toBe(100);
    expect(parsed.data.relations.length).toBe(99);
  });

  it('バックアップのおすすめ表示', () => {
    const now = new Date('2026-12-06T00:00:00Z');
    expect(shouldRemindBackup(null, true, 3, now)).toBe(true);
    expect(shouldRemindBackup(null, true, 0, now)).toBe(false);
    expect(shouldRemindBackup('2026-12-01T00:00:00Z', true, 3, now)).toBe(false);
    expect(shouldRemindBackup('2026-11-01T00:00:00Z', true, 3, now)).toBe(true);
    expect(shouldRemindBackup('2026-11-01T00:00:00Z', false, 3, now)).toBe(false);
  });
});

describe('フェーズ2のデータ', () => {
  it('版 1 の DB を ひらくと、いまの データは そのままで 新しい ストアが ふえる', async () => {
    const { openDB } = await import('idb');
    const name = `old-${Date.now()}`;
    const old = await openDB(name, 1, {
      upgrade(db) {
        db.createObjectStore('plushies', { keyPath: 'id' });
        const rel = db.createObjectStore('relations', { keyPath: 'id' });
        rel.createIndex('from', 'from');
        rel.createIndex('to', 'to');
        db.createObjectStore('media', { keyPath: 'id' });
        db.createObjectStore('settings', { keyPath: 'key' });
      },
    });
    await old.put('plushies', newPlush('むかしの子'));
    await old.put('settings', { key: 'villageName', value: 'むかし村' });
    old.close();
    const repo = await Repo.open(name);
    const all = await repo.loadAll();
    expect(all.plushies.map((p) => p.name)).toEqual(['むかしの子']);
    expect(all.settings.villageName).toBe('むかし村');
    expect(all.memories).toEqual([]);
    expect(all.settings.drawExcluded).toEqual([]);
    expect(all.settings.sound).toBe(true);
  });

  it('思い出・声・クイズの きろくも バックアップで 元どおり', async () => {
    const repo = await fresh();
    const s = await loadSample(repo);
    const kuma = s.plushies[0];
    const audio = { id: 'aud-1', kind: 'audio' as const, mime: 'audio/mp4', blob: new Blob([new Uint8Array([9, 8, 7])], { type: 'audio/mp4' }), createdAt: '' };
    await repo.putRecord('voices', { id: 'v1', plushId: kuma.id, label: 'おはよう', mediaId: 'aud-1', durationMs: 1500, createdAt: '' }, [audio]);
    await repo.putRecord('quizPlays', { id: 'q1', at: '', mode: 'mix', total: 5, correct: 4, maxStreak: 3 });
    await repo.putRecord('draws', { id: 'd1', at: '', purpose: 'play', plushIds: [kuma.id] });
    const parsed = await parseBackup(await buildBackup(await repo.dumpAll()));
    expect(parsed.notes).toEqual([]);
    const repo2 = await fresh();
    await repo2.replaceAll(parsed.data);
    const all = await repo2.loadAll();
    expect(all.memories.length).toBe(4);
    expect(all.events.length).toBe(1);
    expect(all.voices[0].label).toBe('おはよう');
    expect(all.quizPlays[0].correct).toBe(4);
    expect(all.draws[0].plushIds).toEqual([kuma.id]);
    const v = await repo2.getMedia('aud-1');
    expect(new Uint8Array(await v!.blob.arrayBuffer())).toEqual(new Uint8Array([9, 8, 7]));
    expect(all.memories.find((m) => m.id === 'sample-mem-zoo')!.plushIds.length).toBe(3);
  });

  it('版 1 の バックアップも 読める（思い出などは 空）', async () => {
    const repo = await fresh();
    await loadSample(repo);
    const files = unzipSync(await buildBackup(await repo.dumpAll()));
    const data = JSON.parse(strFromU8(files['data.json']));
    for (const k of ['memories', 'events', 'voices', 'quizPlays', 'draws']) delete data[k];
    files['data.json'] = strToU8(JSON.stringify(data));
    const m = JSON.parse(strFromU8(files['manifest.json']));
    m.version = 1;
    const { createHash } = await import('node:crypto');
    m.files['data.json'] = createHash('sha256').update(files['data.json']).digest('hex');
    files['manifest.json'] = strToU8(JSON.stringify(m));
    const parsed = await parseBackup(zipSync(files));
    expect(parsed.data.plushies.length).toBe(10);
    expect(parsed.data.memories).toEqual([]);
    expect(parsed.data.voices).toEqual([]);
  });

  it('声の あいてが いない・思い出の 子が いないときは 外して 知らせる', async () => {
    const repo = await fresh();
    await loadSample(repo);
    const files = unzipSync(await buildBackup(await repo.dumpAll()));
    const data = JSON.parse(strFromU8(files['data.json']));
    data.voices = [{ id: 'v9', plushId: 'いない子', label: 'x', mediaId: 'nope', durationMs: 1, createdAt: '' }];
    data.memories[0].plushIds.push('いない子');
    files['data.json'] = strToU8(JSON.stringify(data));
    const m = JSON.parse(strFromU8(files['manifest.json']));
    const { createHash } = await import('node:crypto');
    m.files['data.json'] = createHash('sha256').update(files['data.json']).digest('hex');
    files['manifest.json'] = strToU8(JSON.stringify(m));
    const parsed = await parseBackup(zipSync(files));
    expect(parsed.data.voices).toEqual([]);
    expect(parsed.data.memories[0].plushIds).not.toContain('いない子');
    expect(parsed.notes.length).toBe(2);
  });

  it('ぬいぐるみを けすと 声も きえる。サンプルを けすと サンプルの 思い出も きえる', async () => {
    const repo = await fresh();
    const s = await loadSample(repo);
    const kuma = s.plushies[0];
    const audio = { id: 'aud-2', kind: 'audio' as const, mime: 'audio/mp4', blob: new Blob([new Uint8Array([1])]), createdAt: '' };
    await repo.putRecord('voices', { id: 'v2', plushId: kuma.id, label: 'おやすみ', mediaId: 'aud-2', durationMs: 1, createdAt: '' }, [audio]);
    await repo.patchSettings({ drawExcluded: [kuma.id, s.plushies[1].id] });
    const res = await repo.deletePlush(kuma.id);
    expect(res.voices).toBe(1);
    expect(await repo.getMedia('aud-2')).toBeUndefined();
    const all = await repo.loadAll();
    expect(all.voices).toEqual([]);
    expect(all.settings.drawExcluded).toEqual([s.plushies[1].id]);
    // じぶんで 書いた 思い出に サンプルの子が いても、思い出は のこる
    await repo.putRecord('memories', { id: 'mine', date: {}, title: 'わたしの 思い出', photoIds: [], plushIds: [s.plushies[1].id], place: null, comment: '', eventType: '', createdAt: '', updatedAt: '' });
    await repo.clearSample();
    const after = await repo.loadAll();
    expect(after.memories.map((m) => m.id)).toEqual(['mine']);
    expect(after.memories[0].plushIds).toEqual([]);
    expect(after.events).toEqual([]);
  });
});

describe('バックアップの サムネイル', () => {
  it('サムネイルの 形（SVG など）も 元どおり', async () => {
    const repo = await fresh();
    const s = await loadSample(repo);
    const parsed = await parseBackup(await buildBackup(await repo.dumpAll()));
    const m = parsed.data.media.find((x) => x.id === s.plushies[0].mainPhotoId)!;
    expect(m.thumb!.type).toBe('image/svg+xml');
  });
});
