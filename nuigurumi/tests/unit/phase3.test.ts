// フェーズ3：ものがたり・新聞・おうち・おしゃれやさん・びょういん、と データの つながり
import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { buildSample } from '../../src/data/sample';
import { Repo, emptyLists } from '../../src/data/db';
import { buildBackup, parseBackup } from '../../src/data/backup';
import { blankPlush, type Newspaper, type Plush, type Room, type Story } from '../../src/data/types';
import { GENRES, actionOf, makeStory, pickCast, storyText } from '../../src/logic/story';
import { fictionArticles, makePaper, needsDailyPaper, nextPaperNo, realArticles, type PaperInput } from '../../src/logic/newspaper';
import { upcomingCare, careOf, suggestNext } from '../../src/logic/care';
import { defaultRooms, moveItem, roomsOf, placeItem, sortRooms } from '../../src/logic/ouchi';
import { canWear, clothesOf, isShared } from '../../src/logic/closet';
import { makeRng } from '../../src/logic/random';

let n = 0;
const fresh = () => Repo.open(`p3-${Date.now()}-${n++}`);

/** 中みを こおらせて、書きかえようと したら エラーに する */
function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o as object)) deepFreeze(v);
  }
  return o;
}

const sample = () => buildSample(1, new Date(2026, 2, 12, 9));
const plush = (id: string, patch: Partial<Plush> = {}): Plush => ({ ...blankPlush(), id, residentNo: 1, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '', name: id, ...patch });

describe('ものがたりメーカー', () => {
  it('どの ジャンルでも 5つの まとまり（はじまり→じけん→きょうりょく→かいけつ→おしまい）', () => {
    const s = sample();
    for (const g of GENRES) {
      for (let seed = 0; seed < 15; seed++) {
        const rng = makeRng(seed + 1);
        const cast = pickCast({ plushies: s.plushies, relations: s.relations, villageName: '村' }, null, 3, rng);
        const st = makeStory({ plushies: s.plushies, relations: s.relations, villageName: 'もこもこ村' }, g.key, cast, rng);
        expect(st.parts).toHaveLength(5);
        expect(st.parts.every((p) => p.text.length > 10)).toBe(true);
        expect(st.title.length).toBeGreaterThan(0);
        expect(storyText(st)).not.toMatch(/undefined|null|\$\{/);
        expect(st.parts[4].text.endsWith('おしまい。')).toBe(true);
      }
    }
  });

  it('入力の プロフィール・かんけいは かわらない（つくりばなしは データを 書きかえない）', () => {
    const s = sample();
    const input = deepFreeze({ plushies: s.plushies, relations: s.relations, villageName: '村' });
    const before = JSON.stringify(input);
    for (let i = 0; i < 30; i++) makeStory(input, 'omakase', pickCast(input, null, 4, makeRng(i)), makeRng(i + 100));
    expect(JSON.stringify(input)).toBe(before);
  });

  it('せいかく・とくい・すきな 食べもの・かんけいが 文に 出る', () => {
    const s = sample();
    const input = { plushies: s.plushies, relations: s.relations, villageName: '村' };
    // ももちゃん（しっかりもの・おりょうり・いちご）と ゆきちゃん（いもうと）
    let hitSkill = 0;
    let hitRel = 0;
    let hitFood = 0;
    for (let i = 0; i < 40; i++) {
      const st = makeStory(input, 'bouken', ['sample-momo', 'sample-yuki'], makeRng(i));
      const t = storyText(st);
      if (t.includes('おりょうり')) hitSkill++;
      if (t.includes('お姉ちゃん') || t.includes('いもうと') || t.includes('妹')) hitRel++;
      if (t.includes('いちご') || t.includes('ケーキ') || t.includes('わたあめ')) hitFood++;
    }
    expect(hitSkill).toBe(40); // とくいな ことで かいけつ
    expect(hitRel).toBeGreaterThan(0);
    expect(hitFood).toBeGreaterThan(20);
    // せいかくで 動きが かわる
    const brave = plush('a', { name: 'あ', character: { ...blankPlush().character, personality: ['ゆうかん'] } });
    const scared = plush('b', { name: 'い', character: { ...blankPlush().character, personality: ['こわがり'] } });
    expect(actionOf(brave, makeRng(1))).not.toBe(actionOf(scared, makeRng(1)).replace('い', 'あ'));
  });

  it('おなじ ような おはなしばかりに ならない', () => {
    const s = sample();
    const input = { plushies: s.plushies, relations: s.relations, villageName: '村' };
    const texts = new Set<string>();
    for (let i = 0; i < 60; i++) texts.add(storyText(makeStory(input, 'omakase', ['sample-kumakichi', 'sample-panchan'], makeRng(i))));
    expect(texts.size).toBeGreaterThanOrEqual(55);
  });

  it('おまかせの とうじょう人物は 親友を ゆうせん', () => {
    const s = sample();
    let withBest = 0;
    for (let i = 0; i < 20; i++) if (pickCast({ plushies: s.plushies, relations: s.relations, villageName: '' }, 'sample-kumakichi', 2, makeRng(i)).includes('sample-panchan')) withBest++;
    expect(withBest).toBe(20);
  });

  it('プロフィールが ほとんど ない子でも 作れる', () => {
    const p = [plush('x', { name: 'なまえだけ' })];
    const st = makeStory({ plushies: p, relations: [], villageName: '' }, 'tantei', ['x'], makeRng(3));
    expect(storyText(st)).toContain('なまえだけ');
  });
});

describe('ぬいぐるみ新聞', () => {
  const input = (): PaperInput => {
    const s = sample();
    return { plushies: s.plushies, relations: s.relations, memories: s.memories, careLogs: s.careLogs, clothes: s.clothes, stories: [] };
  };

  it('同じ日・同じ ごうは なんど 作っても 同じ 中み', () => {
    const a = makePaper(input(), { day: '2026-03-12', no: 3, name: 'しんぶん', special: false });
    const b = makePaper(input(), { day: '2026-03-12', no: 3, name: 'しんぶん', special: false });
    expect(JSON.stringify(a.articles)).toBe(JSON.stringify(b.articles));
    const c = makePaper(input(), { day: '2026-03-13', no: 4, name: 'しんぶん', special: false });
    expect(JSON.stringify(c.articles)).not.toBe(JSON.stringify(a.articles));
  });

  it('たんじょう日の 子が 大見出し。ほんとうと つくりばなしが わかれている', () => {
    const p = makePaper(input(), { day: '2026-03-12', no: 1, name: 'しんぶん', special: false });
    const top = p.articles.filter((a) => a.size === 'top');
    expect(top).toHaveLength(1);
    expect(top[0].kind).toBe('real');
    expect(top[0].headline).toContain('くまきち');
    expect(p.articles.some((a) => a.kind === 'fiction')).toBe(true);
    expect(p.articles.every((a) => a.kind === 'real' || a.kind === 'fiction')).toBe(true);
  });

  it('つくりばなしの ニュースは データを 書きかえない', () => {
    const inp = deepFreeze(input());
    const before = JSON.stringify(inp);
    for (let i = 0; i < 20; i++) makePaper(inp, { day: `2026-04-${String(i + 1).padStart(2, '0')}`, no: i, name: 'x', special: i % 2 === 0 });
    fictionArticles(inp, makeRng(5), 8);
    expect(JSON.stringify(inp)).toBe(before);
  });

  it('新しい なかま・思い出・おせわが ほんとうの ニュースに なる', () => {
    const s = sample();
    const now = new Date(2026, 2, 12, 9);
    const fresh = { ...plush('new1', { name: 'しんいり' }), createdAt: new Date(now.getTime() - 86400000).toISOString() };
    const arts = realArticles({ plushies: [...s.plushies, fresh], relations: s.relations, memories: s.memories, careLogs: s.careLogs, clothes: s.clothes, stories: [] }, now);
    expect(arts.some((a) => a.headline.includes('新しい なかま'))).toBe(true);
    expect(arts.some((a) => a.headline.includes('ピクニック') || a.headline.includes('どうぶつえん'))).toBe(true);
    expect(arts.some((a) => a.headline.includes('すっきり'))).toBe(true);
    expect(arts.every((a) => a.kind === 'real')).toBe(true);
  });

  it('ぬいぐるみが いない日は きじが へらない（おてんきは ある）', () => {
    const p = makePaper({ plushies: [], relations: [], memories: [], careLogs: [], clothes: [], stories: [] }, { day: '2026-01-01', no: 1, name: 'x', special: false });
    expect(p.articles.some((a) => a.id === 'weather')).toBe(true);
  });

  it('1日 1ごう：今日の ふつうの ごうが あれば 作らない。とくべつごうは べつ', () => {
    const p = makePaper(input(), { day: '2026-03-12', no: 1, name: 'x', special: false });
    const sp = makePaper(input(), { day: '2026-03-12', no: 2, name: 'x', special: true });
    expect(needsDailyPaper([], '2026-03-12')).toBe(true);
    expect(needsDailyPaper([sp], '2026-03-12')).toBe(true);
    expect(needsDailyPaper([p], '2026-03-12')).toBe(false);
    expect(nextPaperNo([p, sp])).toBe(3);
    expect(p.id).not.toBe(sp.id);
  });
});

describe('びょういん・おしゃれやさん・おうち', () => {
  it('つぎの おせわ：同じ子・同じ しゅるいは 新しい きろくの よていだけ', () => {
    const s = sample();
    const now = new Date(2026, 2, 12);
    const list = upcomingCare(s.careLogs, now);
    expect(list.map((x) => x.days)).toEqual([5, 10]);
    expect(careOf(s.careLogs, 'sample-penta')).toHaveLength(1);
    expect(suggestNext('おふろ・せんたく', new Date(2026, 0, 1))).toBe('2026-01-31');
    expect(suggestNext('しゅうり', new Date())).toBeNull();
  });

  it('ようふく：もちぬし・きられる子・みんなの もの', () => {
    const s = sample();
    const hat = s.clothes.find((c) => c.name.includes('ぼうし'))!;
    const ribbon = s.clothes.find((c) => c.name.includes('リボン'))!;
    expect(canWear(hat, 'sample-kumao')).toBe(true);
    expect(isShared(hat)).toBe(true);
    expect(canWear(ribbon, 'sample-kumao')).toBe(false);
    expect(canWear(ribbon, 'sample-yuki')).toBe(true);
    const mine = clothesOf(s.clothes, 'sample-momo');
    expect(mine.own.map((c) => c.name)).toEqual(['ピンクの リボン']);
    expect(mine.wearable.map((c) => c.name)).toContain('むぎわら ぼうし');
  });

  it('へや：はじめは 6つ。うごかしても へやの 外に 出ない', () => {
    const rooms = defaultRooms();
    expect(rooms.map((r) => r.name)).toEqual(['リビング', 'ねるへや', 'キッチン', 'あそびべや', '学校', '公園']);
    const it0 = rooms[0].items[0];
    const moved = moveItem(rooms[0], it0.id, 1.7, -3);
    expect(moved.items[0]).toMatchObject({ x: 1, y: 0 });
    expect(rooms[0].items[0].x).toBe(it0.x); // もとは かわらない
    const r: Room = { ...rooms[1], items: [...rooms[1].items, placeItem('plush', 'sample-fuwari')] };
    expect(roomsOf([rooms[0], r], 'sample-fuwari').map((x) => x.name)).toEqual(['ねるへや']);
  });
});

describe('フェーズ3の データ', () => {
  async function seeded() {
    const repo = await fresh();
    const s = sample();
    const rooms = defaultRooms();
    rooms[0].items.push(placeItem('plush', 'sample-kumakichi'), placeItem('plush', 'sample-momo'));
    const story: Story = { id: 'st1', ...makeStory({ plushies: s.plushies, relations: s.relations, villageName: '村' }, 'bouken', ['sample-kumakichi', 'sample-panchan'], makeRng(1)), title: 'ためし' };
    const paper: Newspaper = makePaper({ ...emptyLists(), plushies: s.plushies, relations: s.relations, memories: s.memories, careLogs: s.careLogs, clothes: s.clothes, stories: [] }, { day: '2026-03-12', no: 1, name: 'x', special: false });
    await repo.replaceAll({ ...emptyLists(), ...s, rooms, stories: [story], papers: [paper], settings: [] });
    return { repo, s };
  }

  it('ぬいぐるみを けすと、おへや・ようふく・おせわ・ものがたり・新聞から その子だけ 外れる（記録は のこる）', async () => {
    const { repo } = await seeded();
    await repo.deletePlush('sample-kumakichi');
    const all = await repo.loadAll();
    const living = sortRooms(all.rooms)[0];
    expect(living.items.some((it) => it.ref === 'sample-kumakichi')).toBe(false);
    expect(living.items.some((it) => it.ref === 'sample-momo')).toBe(true);
    expect(all.careLogs.find((c) => c.id === 'sample-care-1')!.plushIds).toEqual(['sample-panchan']);
    expect(all.stories[0].castIds).toEqual(['sample-panchan']);
    expect(all.stories[0].parts.every((p) => !p.plushIds.includes('sample-kumakichi'))).toBe(true);
    expect(all.papers[0].articles.every((a) => !a.plushIds.includes('sample-kumakichi'))).toBe(true);
    await repo.deletePlush('sample-momo');
    const after = await repo.loadAll();
    const ribbon = after.clothes.find((c) => c.name.includes('リボン'))!;
    expect(ribbon.ownerId).toBeNull();
    expect(ribbon.wearableIds).toEqual(['sample-yuki', 'sample-mike']);
  });

  it('サンプルを けすと、サンプルの ようふく・おせわ・サンプルの子の ものがたり・新聞も きえる。自分の データは のこる', async () => {
    const { repo } = await seeded();
    const mine = plush('mine', { name: 'うちの子' });
    await repo.savePlush(mine);
    const rooms = sortRooms((await repo.loadAll()).rooms);
    await repo.putRecord('rooms', { ...rooms[0], items: [...rooms[0].items, placeItem('plush', 'mine')] });
    await repo.putRecord('clothes', { id: 'my-cloth', name: 'じぶんの ふく', type: 'ふく', photoIds: [], ownerId: 'mine', wearableIds: ['mine', 'sample-momo'], memo: '', createdAt: '', updatedAt: '' });
    await repo.clearSample();
    const all = await repo.loadAll();
    expect(all.plushies.map((p) => p.name)).toEqual(['うちの子']);
    expect(all.clothes.map((c) => c.id)).toEqual(['my-cloth']);
    expect(all.clothes[0].wearableIds).toEqual(['mine']);
    expect(all.careLogs).toEqual([]);
    expect(all.stories).toEqual([]);
    expect(all.papers).toEqual([]);
    expect(all.rooms).toHaveLength(6);
    expect(sortRooms(all.rooms)[0].items.filter((it) => it.kind === 'plush').map((it) => it.ref)).toEqual(['mine']);
  });

  it('バックアップ 版3：ぜんぶ 往復できる', async () => {
    const { repo } = await seeded();
    const parsed = await parseBackup(await buildBackup(await repo.dumpAll()));
    expect(parsed.notes).toEqual([]);
    expect(parsed.manifest.version).toBe(3);
    expect(parsed.data.rooms).toHaveLength(6);
    expect(parsed.data.clothes).toHaveLength(3);
    expect(parsed.data.careLogs).toHaveLength(3);
    expect(parsed.data.stories[0].title).toBe('ためし');
    expect(parsed.data.papers[0].articles.length).toBeGreaterThan(2);
    const repo2 = await fresh();
    await repo2.replaceAll(parsed.data);
    const all = await repo2.loadAll();
    expect(sortRooms(all.rooms)[0].items.filter((it) => it.kind === 'plush')).toHaveLength(2);
    const cloth = await repo2.getMedia(all.clothes[0].photoIds[0]);
    expect(cloth?.mime).toBe('image/svg+xml');
  });

  it('バックアップの 中の 見つからない 子・しゃしんは 外して 知らせる', async () => {
    const { repo } = await seeded();
    const dump = await repo.dumpAll();
    const living = dump.rooms.find((r) => r.name === 'リビング')!;
    living.items.push(placeItem('plush', 'ghost'));
    dump.clothes[0] = { ...dump.clothes[0], photoIds: ['no-photo'], ownerId: 'ghost' };
    dump.careLogs[0] = { ...dump.careLogs[0], plushIds: ['ghost', 'sample-penta'] };
    const parsed = await parseBackup(await buildBackup(dump));
    expect(parsed.notes.some((x) => x.includes('おへや'))).toBe(true);
    expect(parsed.data.rooms.some((r) => r.items.some((it) => it.ref === 'ghost'))).toBe(false);
    expect(parsed.data.clothes[0]).toMatchObject({ photoIds: [], ownerId: null });
    expect(parsed.data.careLogs[0].plushIds).toEqual(['sample-penta']);
  });

  it('版2 の バックアップも 読める（フェーズ3の データは 空）', async () => {
    const { repo } = await seeded();
    const dump = await repo.dumpAll();
    const zip = await buildBackup(dump);
    const { unzipSync, zipSync, strFromU8, strToU8 } = await import('fflate');
    const files = unzipSync(zip);
    const json = JSON.parse(strFromU8(files['data.json']));
    for (const k of ['rooms', 'clothes', 'careLogs', 'stories', 'papers']) delete json[k];
    files['data.json'] = strToU8(JSON.stringify(json));
    const man = JSON.parse(strFromU8(files['manifest.json']));
    man.version = 2;
    const { createHash } = await import('node:crypto');
    man.files['data.json'] = createHash('sha256').update(files['data.json']).digest('hex');
    files['manifest.json'] = strToU8(JSON.stringify(man));
    const parsed = await parseBackup(zipSync(files));
    expect(parsed.data.rooms).toEqual([]);
    expect(parsed.data.papers).toEqual([]);
    expect(parsed.data.plushies).toHaveLength(10);
  });

  it('DB 版2 から ひらいても いまの データは そのまま、新しい ストアが ふえる', async () => {
    const { openDB } = await import('idb');
    const name = `p3-up-${Date.now()}`;
    const old = await openDB(name, 2, {
      upgrade(db) {
        for (const s of ['plushies', 'media', 'settings', 'memories', 'events', 'quizPlays', 'draws']) db.createObjectStore(s, { keyPath: s === 'settings' ? 'key' : 'id' });
        const r = db.createObjectStore('relations', { keyPath: 'id' });
        r.createIndex('from', 'from');
        r.createIndex('to', 'to');
        db.createObjectStore('voices', { keyPath: 'id' }).createIndex('plushId', 'plushId');
      },
    });
    await old.put('plushies', plush('keep', { name: 'のこる子' }));
    old.close();
    const repo = await Repo.open(name);
    const all = await repo.loadAll();
    expect(all.plushies.map((p) => p.name)).toEqual(['のこる子']);
    expect(all.rooms).toEqual([]);
    expect(all.papers).toEqual([]);
  });
});
