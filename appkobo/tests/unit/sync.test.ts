// 同期：2台の端末（それぞれ端末の保存領域を持つ）と 1つのサーバー（メモリ版）
import { beforeEach, describe, expect, it } from 'vitest';
import { newApp, newIdea, rec, setNow, updateApp, updateIdea } from '../../src/core/ops';
import { MemoryDB } from '../../src/data/local';
import { MemoryServer } from '../../src/data/remote';
import { Store } from '../../src/data/store';

let t = Date.parse('2026-12-01T00:00:00Z');
beforeEach(() => {
  t = Date.parse('2026-12-01T00:00:00Z');
  setNow(() => new Date((t += 1000)));
});

async function device(server: MemoryServer, user: string) {
  const db = new MemoryDB();
  const store = new Store(db, server.forUser(user), { debounceMs: 60000 });
  await store.init();
  return { db, store };
}

describe('端末間の同期', () => {
  it('PC で登録 → iPhone で同じデータが見える（画像も）', async () => {
    const server = new MemoryServer();
    const pc = await device(server, 'me');
    const phone = await device(server, 'me');
    const a = newApp('マイアプリ');
    await pc.store.commit([rec('app', a), rec('idea', newIdea(a.id, 'アイデア1'))]);
    const imgId = await pc.store.addImage(new Blob(['png'], { type: 'image/png' }), 'image/png', 10, 10);
    await pc.store.commit([rec('app', updateApp(a, { iconImage: imgId }))]);
    await pc.store.sync();
    expect(pc.store.getSnapshot().sync.pending).toBe(0);
    await phone.store.sync();
    const s = phone.store.state;
    expect(s.apps.get(a.id)!.name).toBe('マイアプリ');
    expect(s.apps.get(a.id)!.iconImage).toBe(imgId);
    expect([...s.ideas.values()].map((i) => i.title)).toEqual(['アイデア1']);
    const blob = await phone.store.imageBlob(imgId);
    expect(await blob!.text()).toBe('png');
  });

  it('ほかのユーザーのデータは 見えない', async () => {
    const server = new MemoryServer();
    const me = await device(server, 'me');
    const other = await device(server, 'other');
    await me.store.commit([rec('app', newApp('ひみつ'))]);
    await me.store.sync();
    await other.store.sync();
    expect(other.store.state.apps.size).toBe(0);
  });

  it('削除も伝わる', async () => {
    const server = new MemoryServer();
    const pc = await device(server, 'me');
    const phone = await device(server, 'me');
    const a = newApp('消す');
    await pc.store.commit([rec('app', a)]);
    await pc.store.sync();
    await phone.store.sync();
    expect(phone.store.state.apps.size).toBe(1);
    await phone.store.commit([rec('app', { ...a, updatedAt: new Date(t += 1000).toISOString() }, true)]);
    await phone.store.sync();
    await pc.store.sync();
    expect(pc.store.state.apps.size).toBe(0);
  });

  it('オフラインで登録 → つながったら 送られる', async () => {
    const server = new MemoryServer();
    const phone = await device(server, 'me');
    server.offline = true;
    await phone.store.commit([rec('app', newApp('電車で思いついた'))]);
    await phone.store.sync();
    expect(phone.store.getSnapshot().sync.error).toMatch(/ネットワーク/);
    expect(phone.store.getSnapshot().sync.pending).toBe(1);
    server.offline = false;
    await phone.store.sync();
    expect(phone.store.getSnapshot().sync).toMatchObject({ error: null, pending: 0 });
    const pc = await device(server, 'me');
    await pc.store.sync();
    expect([...pc.store.state.apps.values()][0].name).toBe('電車で思いついた');
  });

  it('同じアイデアを 2台で変えたら 後から変えた方が残る', async () => {
    const server = new MemoryServer();
    const pc = await device(server, 'me');
    const phone = await device(server, 'me');
    const a = newApp('a');
    const i = newIdea(a.id, 'もと');
    await pc.store.commit([rec('app', a), rec('idea', i)]);
    await pc.store.sync();
    await phone.store.sync();
    const fromPc = updateIdea(i, { title: 'PC で変更' });
    const fromPhone = updateIdea(i, { title: 'iPhone で変更（あと）' });
    await pc.store.commit([rec('idea', fromPc)]);
    await phone.store.commit([rec('idea', fromPhone)]);
    await phone.store.sync(); // 新しい方が 先に届く
    await pc.store.sync(); // 古い方は サーバーで 無視され、PC は 新しい方を受けとる
    await phone.store.sync();
    expect(pc.store.state.ideas.get(i.id)!.title).toBe('iPhone で変更（あと）');
    expect(phone.store.state.ideas.get(i.id)!.title).toBe('iPhone で変更（あと）');
  });

  it('同期しない モード（この端末だけ）でも 保存して 読み直せる', async () => {
    const db = new MemoryDB();
    const s1 = new Store(db, null);
    await s1.init();
    await s1.commit([rec('app', newApp('ローカル'))]);
    const s2 = new Store(db, null);
    await s2.init();
    expect([...s2.state.apps.values()][0].name).toBe('ローカル');
    expect(s2.getSnapshot().sync.enabled).toBe(false);
  });
});
