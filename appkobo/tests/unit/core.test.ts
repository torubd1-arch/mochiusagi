import { beforeEach, describe, expect, it } from 'vitest';
import {
  applyRecs, archiveApp, deleteApp, inboxToApp, inboxToCommon, inboxToIdea, linkCommon, newApp, newCommon, newIdea, newInbox,
  rec, restoreApp, setNow, unlinkCommon, updateApp, updateCommon, updateIdea,
} from '../../src/core/ops';
import { dashboard, filterApps, filterIdeas, ideasOf, stats, todoCount } from '../../src/core/query';
import { improvementPrompt, newAppPrompt, promptFileName } from '../../src/core/prompt';
import { importRecs, makeBackup, parseBackup, planImport } from '../../src/core/backup';
import { normalize } from '../../src/core/normalize';
import { emptyState, type Rec, type State } from '../../src/core/types';

let t = Date.parse('2026-12-01T09:00:00+09:00');
const tick = (min = 1) => { t += min * 60000; };
beforeEach(() => {
  t = Date.parse('2026-12-01T09:00:00+09:00');
  setNow(() => new Date(t));
});

const put = (s: State, ...recs: Rec[]) => applyRecs(s, recs);

describe('アプリ', () => {
  it('仮タイトルだけで登録できる（ほかは空・構想中）', () => {
    const a = newApp('  なにか作る  ');
    expect(a.name).toBe('なにか作る');
    expect(a.status).toBe('idea');
    expect(a.summary).toBe('');
    expect(a.completedAt).toBeNull();
    expect(() => newApp('   ')).toThrow();
  });

  it('構想中 → 制作済み：完成日が入り、アイデア・メモ・画像は そのまま', () => {
    let s = emptyState();
    const a = newApp('構想アプリ', { memo: 'だいじなメモ', screenshots: ['11111111-1111-4111-8111-111111111111'] });
    const i1 = newIdea(a.id, '機能A', { detail: '説明' });
    const i2 = newIdea(a.id, '機能B', { status: 'done' });
    s = put(s, rec('app', a), rec('idea', i1), rec('idea', i2));
    expect(dashboard(s)).toMatchObject({ built: 0, plans: 1, todoIdeas: 1, doneIdeas: 1 });
    tick();
    const done = updateApp(a, { status: 'done' });
    s = put(s, rec('app', done));
    expect(done.completedAt).toBe('2026-12-01');
    expect(done.memo).toBe('だいじなメモ');
    expect(done.screenshots).toHaveLength(1);
    expect(ideasOf(s, a.id).map((i) => i.title).sort()).toEqual(['機能A', '機能B']);
    expect(dashboard(s)).toMatchObject({ built: 1, plans: 0 });
  });

  it('アーカイブ → 元のステータスに復元', () => {
    const a = updateApp(newApp('x'), { status: 'dev' });
    const ar = archiveApp(a);
    expect(ar.status).toBe('archived');
    expect(restoreApp(ar).status).toBe('dev');
  });

  it('削除すると そのアプリの アイデアも 削除', () => {
    let s = emptyState();
    const a = newApp('a');
    const b = newApp('b');
    s = put(s, rec('app', a), rec('app', b), rec('idea', newIdea(a.id, 'ia')), rec('idea', newIdea(b.id, 'ib')));
    s = put(s, ...deleteApp(s, a.id));
    expect(s.apps.has(a.id)).toBe(false);
    expect([...s.ideas.values()].map((i) => i.title)).toEqual(['ib']);
  });

  it('検索・分類・並べ替え', () => {
    let s = emptyState();
    const a = newApp('ゴルフ距離表', { category: 'ツール', tags: ['ゴルフ'] });
    tick();
    const b = newApp('チョコゲーム', { category: 'ゲーム' });
    s = put(s, rec('app', a), rec('app', b), rec('idea', newIdea(a.id, 'x')), rec('idea', newIdea(a.id, 'y')));
    const all = [...s.apps.values()];
    expect(filterApps(s, all, { q: 'ごるふ' })).toHaveLength(0);
    expect(filterApps(s, all, { q: 'ゴルフ' }).map((x) => x.name)).toEqual(['ゴルフ距離表']);
    expect(filterApps(s, all, { category: 'ゲーム' }).map((x) => x.name)).toEqual(['チョコゲーム']);
    expect(filterApps(s, all, { sort: 'todo' }).map((x) => x.name)).toEqual(['ゴルフ距離表', 'チョコゲーム']);
    expect(todoCount(s, a.id)).toBe(2);
  });
});

describe('改修アイデア', () => {
  it('タイトルだけで登録、評価は未評価のまま', () => {
    const i = newIdea('11111111-1111-4111-8111-111111111111', 'ダークモード');
    expect(i).toMatchObject({ title: 'ダークモード', want: null, effect: null, easy: null, status: 'todo', category: null });
  });

  it('完了で 完了日、再開で 完了日を 消す（削除しない）', () => {
    const i = newIdea('11111111-1111-4111-8111-111111111111', 'x');
    const d = updateIdea(i, { status: 'done' });
    expect(d.doneAt).toBe('2026-12-01');
    const r = updateIdea(d, { status: 'todo' });
    expect(r.doneAt).toBeNull();
    expect(r.id).toBe(i.id);
  });

  it('横断一覧：完了は はじめ 非表示・評価で 並べ替え・絞り込み', () => {
    const app = '11111111-1111-4111-8111-111111111111';
    const ideas = [
      newIdea(app, 'お手軽', { easy: 3, want: 1 }),
      newIdea(app, 'やりたい', { want: 3, effect: 2 }),
      newIdea(app, '済み', { status: 'done', want: 3 }),
      newIdea(app, '未評価', { category: 'bug', tags: ['急ぎ'] }),
    ];
    expect(filterIdeas(ideas, {}).map((i) => i.title)).not.toContain('済み');
    expect(filterIdeas(ideas, { showDone: true }).map((i) => i.title)).toContain('済み');
    expect(filterIdeas(ideas, { sort: 'easy' })[0].title).toBe('お手軽');
    expect(filterIdeas(ideas, { sort: 'want' })[0].title).toBe('やりたい');
    expect(filterIdeas(ideas, { sort: 'recommend' }).at(-1)!.title).toBe('未評価');
    expect(filterIdeas(ideas, { min: { easy: 2 } }).map((i) => i.title)).toEqual(['お手軽']);
    expect(filterIdeas(ideas, { min: { want: 'none' } }).map((i) => i.title)).toEqual(['未評価']);
    expect(filterIdeas(ideas, { category: 'bug' }).map((i) => i.title)).toEqual(['未評価']);
    expect(filterIdeas(ideas, { tag: '急ぎ' }).map((i) => i.title)).toEqual(['未評価']);
    expect(filterIdeas(ideas, { status: 'done' }).map((i) => i.title)).toEqual(['済み']);
  });
});

describe('受信箱', () => {
  it('既存アプリの改修アイデアに振り分け：メモと登録日時を保持', () => {
    let s = emptyState();
    const a = newApp('a');
    const m = newInbox('通知を付けたい', '朝に1回');
    s = put(s, rec('app', a), rec('inbox', m));
    tick(60);
    s = put(s, ...inboxToIdea(m, a.id));
    expect(s.inbox.size).toBe(0);
    const i = ideasOf(s, a.id)[0];
    expect(i).toMatchObject({ title: '通知を付けたい', detail: '朝に1回', createdAt: m.createdAt, fromInbox: m.id });
  });

  it('新規構想に変換：メモと登録日時を保持', () => {
    const m = newInbox('家計簿アプリ', 'レシート撮影');
    tick(10);
    let s = put(emptyState(), rec('inbox', m));
    s = put(s, ...inboxToApp(m));
    const app = [...s.apps.values()][0];
    expect(app).toMatchObject({ name: '家計簿アプリ', memo: 'レシート撮影', createdAt: m.createdAt, status: 'idea' });
    expect(s.inbox.size).toBe(0);
  });

  it('複数アプリの共通アイデアにする', () => {
    let s = emptyState();
    const a = newApp('a');
    const b = newApp('b');
    const m = newInbox('PWA対応');
    s = put(s, rec('app', a), rec('app', b), rec('inbox', m));
    s = put(s, ...inboxToCommon(s, m, [a.id, b.id]));
    expect(s.commons.size).toBe(1);
    expect([...s.ideas.values()].map((i) => i.appId).sort()).toEqual([a.id, b.id].sort());
    expect(s.inbox.size).toBe(0);
  });
});

describe('共通アイデア', () => {
  it('進み具合はアプリごとに独立（片方が完了しても、もう片方は未着手のまま）', () => {
    let s = emptyState();
    const a = newApp('a');
    const b = newApp('b');
    const c = newCommon('多言語対応', { want: 2 });
    s = put(s, rec('app', a), rec('app', b), rec('common', c));
    s = put(s, ...linkCommon(s, c, [a.id, b.id]));
    expect(linkCommon(s, c, [a.id])).toHaveLength(0); // 2重に紐づけない
    const ia = ideasOf(s, a.id)[0];
    s = put(s, rec('idea', updateIdea(ia, { status: 'done' })));
    expect(ideasOf(s, a.id)[0]).toMatchObject({ status: 'done', doneAt: '2026-12-01' });
    expect(ideasOf(s, b.id)[0]).toMatchObject({ status: 'todo', doneAt: null });
    // タイトルを変えると 両方に反映、進み具合は そのまま
    tick();
    s = put(s, ...updateCommon(s, c, { title: '英語対応', easy: 1 }));
    expect(ideasOf(s, a.id)[0]).toMatchObject({ title: '英語対応', easy: 1, status: 'done' });
    expect(ideasOf(s, b.id)[0]).toMatchObject({ title: '英語対応', easy: 1, status: 'todo' });
    s = put(s, ...unlinkCommon(s, c.id, b.id));
    expect(ideasOf(s, b.id)).toHaveLength(0);
    expect(ideasOf(s, a.id)).toHaveLength(1);
  });
});

describe('Claude Code 指示文', () => {
  const app = newApp('ゴルフ距離表', { summary: 'クラブごとの飛距離を管理', concept: '練習が楽しくなる', tech: 'HTML / JS / PWA', repoUrl: 'https://github.com/x/y', publicUrl: 'https://x.github.io/y/' });
  it('選んだアイデアだけが入り、決まりの文言も入る', () => {
    const a = newIdea(app.id, 'ダークモード', { detail: '夜でも見やすく', refUrls: ['https://example.com/dark'] });
    const b = newIdea(app.id, '風の補正');
    const c = newIdea(app.id, '選ばれない案');
    const text = improvementPrompt(app, [a, b]);
    for (const s of ['ゴルフ距離表', 'クラブごとの飛距離を管理', '練習が楽しくなる', 'HTML / JS / PWA', 'https://github.com/x/y',
      'ダークモード', '夜でも見やすく', 'https://example.com/dark', '風の補正', '既存の仕様', '壊さない', '確認してください', '回帰テスト', 'テスト結果']) {
      expect(text).toContain(s);
    }
    expect(text).not.toContain(c.title);
    expect(() => improvementPrompt(app, [])).toThrow();
  });
  it('新規開発の指示文：コンセプトと機能案から', () => {
    const p = newApp('家計簿', { concept: '3秒で記録', features: '- レシート撮影\n- 月の集計' });
    const text = newAppPrompt(p);
    expect(text).toContain('新規開発');
    expect(text).toContain('3秒で記録');
    expect(text).toContain('レシート撮影');
    expect(promptFileName(p, 'new', '2026-12-01')).toBe('家計簿_新規開発指示_2026-12-01.md');
  });
});

describe('開発実績', () => {
  it('月別・年別に 実際のデータから 集計', () => {
    let s = emptyState();
    const a = updateApp(newApp('a'), { status: 'done', completedAt: '2026-03-15' });
    const b = updateApp(newApp('b'), { status: 'done', completedAt: '2025-11-02' });
    const c = newApp('c');
    s = put(s, rec('app', a), rec('app', b), rec('app', c),
      rec('idea', newIdea(a.id, 'i1', { status: 'done', doneAt: '2026-03-20' })),
      rec('idea', newIdea(a.id, 'i2', { status: 'done', doneAt: '2026-12-01' })),
      rec('idea', newIdea(a.id, 'i3')));
    const st = stats(s, 2026, 2026);
    expect(st).toMatchObject({ built: 2, plans: 1, doneIdeas: 2, yearApps: 1, yearIdeas: 2 });
    expect(st.monthlyApps[2]).toBe(1);
    expect(st.monthlyIdeas[2]).toBe(1);
    expect(st.monthlyIdeas[11]).toBe(1);
    expect(st.years).toEqual([2026, 2025]);
    expect(stats(s, 2025, 2026).monthlyApps[10]).toBe(1);
    expect(st.recentApps[0].name).toBe('a');
  });
});

describe('バックアップ', () => {
  it('書き出し → 読みこみで 元どおり（画像の紐づけも）', () => {
    let s = emptyState();
    const img = '22222222-2222-4222-8222-222222222222';
    const a = newApp('a', { iconImage: img });
    s = put(s, rec('app', a), rec('idea', newIdea(a.id, 'i')), rec('image', { id: img, createdAt: a.createdAt, updatedAt: a.createdAt, mime: 'image/png', width: 1, height: 1, size: 3 }));
    const file = makeBackup(s, { [img]: { mime: 'image/png', base64: 'AAAA' } }, '2026-12-01T00:00:00Z');
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.recs).toHaveLength(3);
    expect(parsed.images[img].base64).toBe('AAAA');
    const plan = planImport(emptyState(), parsed);
    const restored = put(emptyState(), ...importRecs(plan, 'add', '2026-12-02T00:00:00Z'));
    expect(restored.apps.get(a.id)!.iconImage).toBe(img);
    expect(restored.images.has(img)).toBe(true);
  });

  it('既存データを無断で上書きしない（add は 新しいものだけ、overwrite で初めて上書き）', () => {
    let s = emptyState();
    const a = newApp('元の名前');
    s = put(s, rec('app', a));
    const other = { ...a, name: 'バックアップの名前' };
    const b = newApp('新しいアプリ');
    const parsed = parseBackup(JSON.stringify({ app: 'app-kobo', format: 1, exportedAt: '', images: {}, records: [
      { id: a.id, kind: 'app', data: other, updatedAt: a.updatedAt }, { id: b.id, kind: 'app', data: b, updatedAt: b.updatedAt }] }));
    const plan = planImport(s, parsed);
    expect(plan.added).toHaveLength(1);
    expect(plan.conflicts).toHaveLength(1);
    const added = put(s, ...importRecs(plan, 'add', '2026-12-02T00:00:00Z'));
    expect(added.apps.get(a.id)!.name).toBe('元の名前');
    expect(added.apps.size).toBe(2);
    const over = put(s, ...importRecs(plan, 'overwrite', '2026-12-02T00:00:00Z'));
    expect(over.apps.get(a.id)!.name).toBe('バックアップの名前');
  });

  it('ほかのアプリのファイル・壊れたファイル・新しい形式は はじく', () => {
    expect(() => parseBackup('xx')).toThrow();
    expect(() => parseBackup(JSON.stringify({ app: 'other' }))).toThrow();
    expect(() => parseBackup(JSON.stringify({ app: 'app-kobo', format: 99, records: [] }))).toThrow(/新しい版/);
    const p = parseBackup(JSON.stringify({ app: 'app-kobo', format: 1, records: [{ kind: 'app', data: { id: 'bad' } }] }));
    expect(p.skipped).toBe(1);
  });

  it('形のおかしいデータは そろえる（評価・ステータス・色）', () => {
    const a = newApp('x');
    const n = normalize('app', { ...a, status: 'weird', color: 'red', tags: ['a', 1, ' b '] })!;
    expect(n).toMatchObject({ status: 'idea', color: null, tags: ['a', 'b'] });
    const i = normalize('idea', { ...newIdea(a.id, 't'), want: 5, status: 'done', doneAt: null })!;
    expect(i.want).toBeNull();
    expect(i.doneAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
