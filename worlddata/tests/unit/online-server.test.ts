// オンライン対戦サーバー（src/online/server/core.ts）とデータベースのアクセス制御（RLS）のテスト。
// 本番と同じマイグレーション SQL を PGlite に流し込んで実行する。
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../online-dev/pglite-db';
import { applyAction, createBattle, isDecided, remainingCards } from '../../src/game/battle/engine';
import type { BattleState, PlayerIndex } from '../../src/game/battle/types';
import { handle, type ServerContext } from '../../src/online/server/core';
import type { ClientRequest, OnlineView, ServerResponse } from '../../src/online/protocol';
import { realData } from './helpers';

const data = realData();
let db: TestDb;

beforeAll(async () => {
  db = await createTestDb(join(__dirname, '../../supabase/migrations'));
});

function client(userId = randomUUID(), ip = '10.0.0.1') {
  const ctx: ServerContext = { db, userId, ip, loadData: async () => data };
  const call = (req: ClientRequest | Record<string, unknown>) => handle(ctx, req);
  const ok = async (req: ClientRequest): Promise<OnlineView> => {
    const r = await call(req);
    if (!r.ok) throw new Error(`${req.action}: ${r.error} ${r.message}`);
    return r.view as OnlineView;
  };
  const view = async (roomId: string): Promise<OnlineView> => {
    const rows = await db.asUser(userId, 'select view from public.wdb_views where room_id = $1', [roomId]);
    return rows[0].view as OnlineView;
  };
  return { userId, call, ok, view };
}

async function lobby() {
  const host = client();
  const guest = client();
  const v = await host.ok({ action: 'create', name: 'ホスト', mode: 'standard' });
  await guest.ok({ action: 'join', code: v.code, name: 'ゲスト' });
  return { host, guest, roomId: v.roomId, code: v.code };
}

async function started() {
  const l = await lobby();
  await l.host.ok({ action: 'ready', roomId: l.roomId, ready: true });
  await l.guest.ok({ action: 'ready', roomId: l.roomId, ready: true });
  await l.host.ok({ action: 'start', roomId: l.roomId });
  return l;
}

const err = (r: ServerResponse) => (r.ok ? 'OK' : r.error);

describe('ルーム作成・参加', () => {
  it('6桁のコードでルームを作り、2人目が参加できる', async () => {
    const { host, guest, roomId, code } = await lobby();
    expect(code).toMatch(/^[0-9]{6}$/);
    const hv = await host.view(roomId);
    expect(hv.players.map((p) => p.name)).toEqual(['ホスト', 'ゲスト']);
    expect(hv.isHost).toBe(true);
    const gv = await guest.view(roomId);
    expect(gv.me).toBe(1);
    expect(gv.isHost).toBe(false);
  });

  it('存在しない・満員・期限切れのルームはエラーになる', async () => {
    const x = client();
    expect(err(await x.call({ action: 'join', code: '000000', name: 'X' }))).toMatch(/NOT_FOUND|OK/);
    const { roomId, code } = await lobby();
    expect(err(await client().call({ action: 'join', code, name: '3人目' }))).toBe('FULL');
    await db.admin(`update public.wdb_rooms set expires_at = now() - interval '1 minute' where id = $1`, [roomId]);
    expect(err(await client().call({ action: 'join', code, name: 'Y' }))).toBe('EXPIRED');
  });

  it('同じ名前・不正な入力は受け付けない', async () => {
    const host = client();
    const v = await host.ok({ action: 'create', name: 'たろう', mode: 'standard' });
    expect(err(await client().call({ action: 'join', code: v.code, name: 'たろう' }))).toBe('NAME_TAKEN');
    expect(err(await client().call({ action: 'join', code: '12ab56', name: 'A' }))).toBe('BAD_REQUEST');
    expect(err(await client().call({ action: 'create', name: '', mode: 'standard' }))).toBe('BAD_REQUEST');
    expect(err(await client().call({ action: 'create', name: 'A', mode: 'hacker' } as unknown as ClientRequest))).toBe('BAD_REQUEST');
  });

  it('招待URLを開き直しても（同じユーザーなら）同じ席に戻る', async () => {
    const { guest, code, roomId } = await lobby();
    const v = await guest.ok({ action: 'join', code, name: '別名' });
    expect(v.roomId).toBe(roomId);
    expect(v.me).toBe(1);
  });

  it('準備完了がそろうまで開始できず、開始はルーム作成者だけ', async () => {
    const { host, guest, roomId } = await lobby();
    expect(err(await host.call({ action: 'start', roomId }))).toBe('NOT_READY');
    await host.ok({ action: 'ready', roomId, ready: true });
    await guest.ok({ action: 'ready', roomId, ready: true });
    expect(err(await guest.call({ action: 'start', roomId }))).toBe('NOT_HOST');
    const v = await host.ok({ action: 'start', roomId });
    expect(v.status).toBe('playing');
    expect(v.battle?.phase).toBe('select');
    expect(v.battle?.topics).toHaveLength(7);
    expect(v.battle?.myHand).toHaveLength(10);
  });

  it('ルームコードの総当たりは頻度制限で止まる', async () => {
    const x = client(randomUUID(), '10.9.9.9');
    let last = '';
    for (let i = 0; i < 20; i++) last = err(await x.call({ action: 'join', code: String(100000 + i), name: 'X' }));
    expect(last).toBe('RATE_LIMITED');
  });
});

describe('対戦の進行', () => {
  it('10枚から7枚を同時に選抜し、勝敗が確定するまで対戦できる', async () => {
    const { host, guest, roomId } = await started();
    const players = [host, guest];
    let v0 = await host.view(roomId);
    const matchNo = v0.matchNo;
    // 両者同時に選抜（順番は問わない）
    for (const p of [guest, host]) {
      const v = await p.view(roomId);
      await p.ok({ action: 'select', roomId, matchNo, cards: v.battle!.myHand.slice(0, 7) });
    }
    v0 = await host.view(roomId);
    expect(v0.battle?.phase).toBe('play');
    let played = 0;
    for (let r = 0; r < 7 && (await host.view(roomId)).status === 'playing'; r++) {
      for (const p of r % 2 ? players : [...players].reverse()) {
        const v = await p.view(roomId);
        await p.ok({ action: 'play', roomId, matchNo, round: r, card: v.battle!.myRemaining[0] });
      }
      const rv = await host.view(roomId);
      expect(rv.battle?.phase).toBe('reveal');
      expect(rv.battle?.results).toHaveLength(r + 1);
      await host.ok({ action: 'ack', roomId, matchNo, round: r });
      expect((await host.view(roomId)).battle?.phase).toBe('reveal'); // 相手の確認待ち
      await guest.ok({ action: 'ack', roomId, matchNo, round: r });
      played = r + 1;
    }
    const fin = await host.view(roomId);
    // 勝敗が確定した時点で終わる（最大7ラウンド）
    expect(isDecided(fin.battle!.results)).toBe(true);
    expect(fin.battle!.results).toHaveLength(played);
    expect(fin.status).toBe('finished');
    expect(fin.end?.reason).toBe('complete');
    expect(fin.battle?.phase).toBe('finished');
    const g = await guest.view(roomId);
    expect(g.battle?.wins).toEqual(fin.battle?.wins);
    // 公開済みラウンド結果が記録されている
    const rows = await db.asUser(host.userId, 'select count(*)::int as n from public.wdb_round_results where room_id = $1', [roomId]);
    expect(rows[0].n).toBe(played);
    // JSON の列は文字列ではなくオブジェクト・配列として保存される（クライアントが直接読むため）
    const kinds = await db.admin(`select jsonb_typeof(view) as k from public.wdb_views where room_id = $1
      union all select jsonb_typeof(state) from public.wdb_private_state where room_id = $1
      union all select jsonb_typeof(dealt) from public.wdb_hands where room_id = $1`, [roomId]);
    expect(kinds.every((r) => r.k === 'object' || r.k === 'array')).toBe(true);
  });

  it('勝敗はサーバーのデータで判定され、エンジン単体の結果と一致する', async () => {
    const { host, guest, roomId } = await started();
    const st = (await db.admin('select state from public.wdb_private_state where room_id = $1', [roomId]))[0].state as BattleState;
    let s = st;
    const matchNo = (await host.view(roomId)).matchNo;
    const pick = (p: PlayerIndex) => s.hands[p].slice(3, 10);
    await host.ok({ action: 'select', roomId, matchNo, cards: pick(0) });
    await guest.ok({ action: 'select', roomId, matchNo, cards: pick(1) });
    s = applyAction(s, { type: 'confirmSelection', player: 0, cards: pick(0) });
    s = applyAction(s, { type: 'confirmSelection', player: 1, cards: pick(1) });
    for (let r = 0; r < 7 && s.phase !== 'finished'; r++) {
      const c0 = pick(0)[r];
      const c1 = pick(1)[6 - r];
      await guest.ok({ action: 'play', roomId, matchNo, round: r, card: c1 });
      await host.ok({ action: 'play', roomId, matchNo, round: r, card: c0 });
      s = applyAction(s, { type: 'playCard', player: 0, card: c0 });
      s = applyAction(s, { type: 'playCard', player: 1, card: c1 });
      await host.ok({ action: 'ack', roomId, matchNo, round: r });
      await guest.ok({ action: 'ack', roomId, matchNo, round: r });
      s = applyAction(s, { type: 'nextRound', player: 0 });
      s = applyAction(s, { type: 'nextRound', player: 1 });
    }
    const v = await host.view(roomId);
    expect(v.status).toBe('finished');
    expect(v.battle?.phase).toBe('finished');
    expect(v.battle?.results).toHaveLength(s.results.length);
    expect(v.battle?.results.map((r) => r.winner)).toEqual(s.results.map((r) => r.winner));
    expect(v.battle?.results.map((r) => r.values)).toEqual(s.results.map((r) => r.values));
    // 同じシードからはエンジン単体でも同じ配布になる（サーバー側でエンジンを再利用している）
    const again = createBattle(data, { seed: st.seed, mode: st.mode, kind: 'online', players: st.players, now: st.startedAt });
    expect(again.hands).toEqual(st.hands);
  });

  it('勝敗が確定したらサーバー側で対戦を終え、両端末に同じ結果を返す（残りのラウンドは受け付けない）', async () => {
    const { host, guest, roomId } = await started();
    const st = (await db.admin('select state from public.wdb_private_state where room_id = $1', [roomId]))[0].state as BattleState;
    const matchNo = (await host.view(roomId)).matchNo;
    // ホストは各お題で最も強いカード、ゲストは最も弱いカードを出す（早く決着させる）
    const sel = (p: PlayerIndex) => st.hands[p].slice(0, 7);
    await host.ok({ action: 'select', roomId, matchNo, cards: sel(0) });
    await guest.ok({ action: 'select', roomId, matchNo, cards: sel(1) });
    let s = applyAction(applyAction(st, { type: 'confirmSelection', player: 0, cards: sel(0) }), { type: 'confirmSelection', player: 1, cards: sel(1) });
    const pickBy = (p: PlayerIndex, best: boolean) => {
      const rem = remainingCards(s, p);
      return rem.reduce((a, b) => ((s.strength[b][s.round] > s.strength[a][s.round]) === best ? b : a));
    };
    let r = 0;
    for (; r < 7 && s.phase !== 'finished'; r++) {
      const c0 = pickBy(0, true);
      const c1 = pickBy(1, false);
      await host.ok({ action: 'play', roomId, matchNo, round: r, card: c0 });
      await guest.ok({ action: 'play', roomId, matchNo, round: r, card: c1 });
      s = applyAction(applyAction(s, { type: 'playCard', player: 0, card: c0 }), { type: 'playCard', player: 1, card: c1 });
      await host.ok({ action: 'ack', roomId, matchNo, round: r });
      if (isDecided(s.results)) {
        // 決着したラウンドでも、相手が確認するまでは終了しない
        expect((await host.view(roomId)).status).toBe('playing');
      }
      await guest.ok({ action: 'ack', roomId, matchNo, round: r });
      s = applyAction(applyAction(s, { type: 'nextRound', player: 0 }), { type: 'nextRound', player: 1 });
    }
    expect(s.results.length).toBeLessThan(7);
    const [hv, gv] = [await host.view(roomId), await guest.view(roomId)];
    for (const v of [hv, gv]) {
      expect(v.status).toBe('finished');
      expect(v.end?.reason).toBe('complete');
      expect(v.battle?.phase).toBe('finished');
      expect(v.battle?.results).toHaveLength(s.results.length);
    }
    expect(hv.battle?.wins).toEqual(gv.battle?.wins);
    expect(hv.battle?.results.map((x) => x.winner)).toEqual(gv.battle?.results.map((x) => x.winner));
    const rows = await db.admin('select count(*)::int as n from public.wdb_round_results where room_id = $1', [roomId]);
    expect(rows[0].n).toBe(s.results.length);
    const wins = await db.admin('select seat, wins from public.wdb_players where room_id = $1 order by seat', [roomId]);
    expect(wins.map((w) => w.wins)).toEqual(hv.battle!.wins);
    // 行わないラウンドのカードは受け付けない
    expect(err(await host.call({ action: 'play', roomId, matchNo, round: r, card: remainingCards(s, 0)[0] }))).toBe('BAD_STATE');
  });

  it('配られていないカード・使用済みカード・手番外の操作は拒否される', async () => {
    const { host, guest, roomId } = await started();
    const v = await host.view(roomId);
    const g = await guest.view(roomId);
    const matchNo = v.matchNo;
    // 相手のカードを混ぜた選抜
    expect(err(await host.call({ action: 'select', roomId, matchNo, cards: [...v.battle!.myHand.slice(0, 6), g.battle!.myHand[0]] }))).toBe('INVALID_MOVE');
    expect(err(await host.call({ action: 'select', roomId, matchNo, cards: v.battle!.myHand.slice(0, 6) }))).toBe('INVALID_MOVE');
    // 選抜前のカード提出
    expect(err(await host.call({ action: 'play', roomId, matchNo, round: 0, card: v.battle!.myHand[0] }))).toBe('STALE');
    await host.ok({ action: 'select', roomId, matchNo, cards: v.battle!.myHand.slice(0, 7) });
    await guest.ok({ action: 'select', roomId, matchNo, cards: g.battle!.myHand.slice(0, 7) });
    // 選抜していないカード
    expect(err(await host.call({ action: 'play', roomId, matchNo, round: 0, card: v.battle!.myHand[9] }))).toBe('INVALID_MOVE');
    await host.ok({ action: 'play', roomId, matchNo, round: 0, card: v.battle!.myHand[0] });
    await guest.ok({ action: 'play', roomId, matchNo, round: 0, card: g.battle!.myHand[0] });
    await host.ok({ action: 'ack', roomId, matchNo, round: 0 });
    await guest.ok({ action: 'ack', roomId, matchNo, round: 0 });
    // 使用済みカードの再利用
    expect(err(await host.call({ action: 'play', roomId, matchNo, round: 1, card: v.battle!.myHand[0] }))).toBe('INVALID_MOVE');
    // 未来のラウンド・古い対戦番号
    expect(err(await host.call({ action: 'play', roomId, matchNo, round: 3, card: v.battle!.myHand[1] }))).toBe('STALE');
    expect(err(await host.call({ action: 'play', roomId, matchNo: matchNo + 5, round: 1, card: v.battle!.myHand[1] }))).toBe('STALE');
  });

  it('二重送信は1回分として扱われ、違う内容の再送は拒否される', async () => {
    const { host, guest, roomId } = await started();
    const v = await host.view(roomId);
    const g = await guest.view(roomId);
    const matchNo = v.matchNo;
    const sel = v.battle!.myHand.slice(0, 7);
    await host.ok({ action: 'select', roomId, matchNo, cards: sel });
    expect(err(await host.call({ action: 'select', roomId, matchNo, cards: [...sel].reverse() }))).toBe('OK');
    expect(err(await host.call({ action: 'select', roomId, matchNo, cards: v.battle!.myHand.slice(1, 8) }))).toBe('BAD_STATE');
    await guest.ok({ action: 'select', roomId, matchNo, cards: g.battle!.myHand.slice(0, 7) });
    // 同時送信（並行）しても1回分だけ反映される
    const card = sel[0];
    const rs = await Promise.all([1, 2, 3].map(() => host.call({ action: 'play', roomId, matchNo, round: 0, card })));
    expect(rs.every((r) => r.ok)).toBe(true);
    expect(err(await host.call({ action: 'play', roomId, matchNo, round: 0, card: sel[1] }))).toBe('BAD_STATE');
    // 両者の確定がほぼ同時でも判定は1回だけ
    await Promise.all([
      guest.call({ action: 'play', roomId, matchNo, round: 0, card: g.battle!.myHand[0] }),
      guest.call({ action: 'play', roomId, matchNo, round: 0, card: g.battle!.myHand[0] }),
    ]);
    const after = await host.view(roomId);
    expect(after.battle?.results).toHaveLength(1);
    // ack の二重送信でラウンドが2つ進まない
    await Promise.all([host.call({ action: 'ack', roomId, matchNo, round: 0 }), host.call({ action: 'ack', roomId, matchNo, round: 0 })]);
    await Promise.all([guest.call({ action: 'ack', roomId, matchNo, round: 0 }), guest.call({ action: 'ack', roomId, matchNo, round: 0 })]);
    const r1 = await host.view(roomId);
    expect(r1.battle?.round).toBe(1);
    expect(r1.battle?.phase).toBe('play');
  });
});

describe('未公開情報の保護', () => {
  it('相手の手札・選抜・確定カードは通信データにも含まれない', async () => {
    const { host, guest, roomId } = await started();
    const st = (await db.admin('select state from public.wdb_private_state where room_id = $1', [roomId]))[0].state as BattleState;
    const oppHand = st.hands[1];
    const hostJson = () => host.view(roomId).then((v) => JSON.stringify(v));
    for (const iso of oppHand) expect(await hostJson()).not.toContain(`"${iso}"`);
    const matchNo = (await host.view(roomId)).matchNo;
    await guest.ok({ action: 'select', roomId, matchNo, cards: oppHand.slice(0, 7) });
    const hv = await host.view(roomId);
    expect(hv.battle?.opponentSelected).toBe(true);
    for (const iso of oppHand) expect(JSON.stringify(hv)).not.toContain(`"${iso}"`);
    await host.ok({ action: 'select', roomId, matchNo, cards: st.hands[0].slice(0, 7) });
    // 相手がカードを確定しても、自分が確定するまでどのカードかは分からない
    await guest.ok({ action: 'play', roomId, matchNo, round: 0, card: oppHand[0] });
    const hv2 = await host.view(roomId);
    expect(hv2.battle?.opponentReady).toBe(true);
    for (const iso of oppHand) expect(JSON.stringify(hv2)).not.toContain(`"${iso}"`);
    // 内部状態（シード）も送らない
    expect(JSON.stringify(hv2)).not.toContain('seed');
    await host.ok({ action: 'play', roomId, matchNo, round: 0, card: st.hands[0][0] });
    const hv3 = await host.view(roomId);
    expect(JSON.stringify(hv3)).toContain(`"${oppHand[0]}"`); // 公開後は見える
    for (const iso of oppHand.slice(1)) expect(JSON.stringify(hv3)).not.toContain(`"${iso}"`);
  });

  it('RLS：相手の表示用データ・手札・内部状態は読めない', async () => {
    const { host, guest, roomId } = await started();
    const own = await db.asUser(host.userId, 'select user_id from public.wdb_views where room_id = $1', [roomId]);
    expect(own.map((r) => r.user_id)).toEqual([host.userId]);
    const hands = await db.asUser(host.userId, 'select user_id, dealt from public.wdb_hands where room_id = $1', [roomId]);
    expect(hands.map((r) => r.user_id)).toEqual([host.userId]);
    expect(await db.asUser(guest.userId, 'select * from public.wdb_hands where user_id = $1', [host.userId])).toHaveLength(0);
    await expect(db.asUser(host.userId, 'select * from public.wdb_private_state')).rejects.toThrow(/permission denied/);
    await expect(db.asUser(host.userId, 'select * from public.wdb_rate_limits')).rejects.toThrow(/permission denied/);
  });

  it('RLS：第三者はルーム情報を読めない（ルームコードを知っていても）', async () => {
    const { roomId, code } = await started();
    const stranger = randomUUID();
    for (const t of ['wdb_rooms', 'wdb_players', 'wdb_round_results', 'wdb_views', 'wdb_hands']) {
      expect(await db.asUser(stranger, `select * from public.${t}`)).toHaveLength(0);
    }
    expect(await db.asUser(stranger, 'select * from public.wdb_rooms where code = $1', [code])).toHaveLength(0);
    await expect(db.asAnon('select * from public.wdb_rooms')).rejects.toThrow(/permission denied/);
    // サーバー処理経由でも参加者以外は何も得られない
    const x = client(stranger);
    expect(err(await x.call({ action: 'view', roomId }))).toBe('NOT_MEMBER');
    expect(err(await x.call({ action: 'play', roomId, matchNo: 1, round: 0, card: 'JPN' }))).toBe('NOT_MEMBER');
  });

  it('RLS：クライアントから直接の書き換え（勝利数・状態・結果）はできない', async () => {
    const { host, roomId } = await started();
    const attempts = [
      `update public.wdb_players set wins = 7 where room_id = '${roomId}'`,
      `update public.wdb_rooms set status = 'finished' where id = '${roomId}'`,
      `insert into public.wdb_round_results (room_id, match_no, round, stat_id, reverse, cards, stat_values, winner) values ('${roomId}', 1, 0, 'gdp', false, '[]', '[]', 0)`,
      `update public.wdb_views set view = '{}' where room_id = '${roomId}'`,
      `delete from public.wdb_players where room_id = '${roomId}'`,
      `insert into public.wdb_players (room_id, user_id, seat, name) values ('${roomId}', '${randomUUID()}', 1, 'X')`,
    ];
    for (const sql of attempts) await expect(db.asUser(host.userId, sql)).rejects.toThrow(/permission denied/);
    const p = await db.admin('select wins from public.wdb_players where room_id = $1', [roomId]);
    expect(p.every((r) => r.wins === 0)).toBe(true);
  });

  it('RLS：Realtime の非公開チャンネルは参加者だけが購読・在席送信できる', async () => {
    const { host, roomId } = await started();
    const topic = `wdb:${roomId}`;
    await db.admin(`insert into realtime.messages (topic, extension, event, payload) values ($1, 'broadcast', 'changed', '{}')`, [topic]);
    const sel = 'select count(*)::int as n from realtime.messages where topic = $1';
    expect((await db.asUser(host.userId, sel, [topic], topic))[0].n).toBe(1);
    expect((await db.asUser(randomUUID(), sel, [topic], topic))[0].n).toBe(0);
    const ins = `insert into realtime.messages (topic, extension, event, payload) values ($1, 'presence', 'track', '{}')`;
    await expect(db.asUser(host.userId, ins, [topic], topic)).resolves.toBeDefined();
    await expect(db.asUser(randomUUID(), ins, [topic], topic)).rejects.toThrow(/row-level security/);
    // broadcast の送信はクライアントに許可しない（通知はサーバーだけが送る）
    await expect(db.asUser(host.userId, `insert into realtime.messages (topic, extension, event, payload) values ($1, 'broadcast', 'changed', '{}')`, [topic], topic)).rejects.toThrow(/row-level security/);
  });
});

describe('切断・降参・再戦・期限', () => {
  it('復帰猶予（5分）の前は相手を切断扱いにできず、過ぎたら中断として記録される', async () => {
    const { host, guest, roomId } = await started();
    const matchNo = (await host.view(roomId)).matchNo;
    const r = await host.call({ action: 'claimAbandon', roomId, matchNo });
    expect(err(r)).toBe('TOO_EARLY');
    expect(r.ok ? 0 : r.waitSeconds).toBeGreaterThan(200);
    await db.admin(`update public.wdb_players set last_seen = now() - interval '6 minutes' where user_id = $1`, [guest.userId]);
    const v = await host.ok({ action: 'claimAbandon', roomId, matchNo });
    expect(v.status).toBe('finished');
    expect(v.end).toEqual({ reason: 'disconnect', loser: 1 });
  });

  it('降参は切断と区別して記録される', async () => {
    const { host, guest, roomId } = await started();
    const matchNo = (await host.view(roomId)).matchNo;
    await guest.ok({ action: 'resign', roomId, matchNo });
    const v = await host.view(roomId);
    expect(v.end).toEqual({ reason: 'resign', loser: 1 });
  });

  it('再戦は双方の同意で始まり、モードを変えられる', async () => {
    const { host, guest, roomId } = await started();
    const m1 = (await host.view(roomId)).matchNo;
    await guest.ok({ action: 'resign', roomId, matchNo: m1 });
    const firstHand = (await host.view(roomId)).battle!.myHand;
    const a = await host.ok({ action: 'rematch', roomId, mode: 'economy' });
    expect(a.status).toBe('finished');
    expect(a.players.find((p) => p.seat === 0)?.rematch).toBe('economy');
    // 相手が別のモードを希望 → まだ始まらない
    const b = await guest.ok({ action: 'rematch', roomId, mode: 'intro' });
    expect(b.status).toBe('finished');
    await host.ok({ action: 'rematch', roomId, mode: 'intro' });
    const v = await guest.view(roomId);
    expect(v.status).toBe('playing');
    expect(v.mode).toBe('intro');
    expect(v.matchNo).toBe(m1 + 1);
    expect(v.end).toBeNull();
    expect(v.battle?.phase).toBe('select');
    expect((await host.view(roomId)).battle!.myHand).not.toEqual(firstHand);
  });

  it('期限切れのルームは操作できず、掃除で削除される', async () => {
    const { host, roomId } = await lobby();
    await db.admin(`update public.wdb_rooms set expires_at = now() - interval '1 hour' where id = $1`, [roomId]);
    expect(err(await host.call({ action: 'ready', roomId, ready: true }))).toBe('EXPIRED');
    await db.admin('select public.wdb_cleanup()');
    expect(await db.admin('select * from public.wdb_rooms where id = $1', [roomId])).toHaveLength(0);
    expect(await db.admin('select * from public.wdb_players where room_id = $1', [roomId])).toHaveLength(0);
  });

  it('ロビーで作成者が退出するとルームは閉じられる', async () => {
    const { host, guest, roomId, code } = await lobby();
    await host.ok({ action: 'leave', roomId }).catch(() => undefined);
    const v = await guest.view(roomId);
    expect(v.status).toBe('closed');
    expect(err(await client().call({ action: 'join', code, name: 'Z' }))).toBe('CLOSED');
  });
});

describe('制限時間（選抜・カード選択）', () => {
  /** 内部状態の締め切りを過去にずらす（実際に90秒待たずに時間切れを再現する） */
  const expire = (roomId: string, secAgo = 10) =>
    db.admin(`update public.wdb_private_state set state = jsonb_set(state, '{deadlineAt}', to_jsonb($2::text)) where room_id = $1`,
      [roomId, new Date(Date.now() - secAgo * 1000).toISOString()]);

  it('選抜には90秒の締め切りが付き、片方が決めても延びない。締め切り前の自動決定は拒否される', async () => {
    const { host, guest, roomId } = await started();
    const v = await host.view(roomId);
    const left = (Date.parse(v.deadline!) - Date.now()) / 1000;
    expect(left).toBeGreaterThan(80);
    expect(left).toBeLessThanOrEqual(90);
    const gv = await guest.view(roomId);
    await guest.ok({ action: 'select', roomId, matchNo: v.matchNo, cards: gv.battle!.myHand.slice(0, 7) });
    expect((await host.view(roomId)).deadline).toBe(v.deadline);
    const r = await guest.call({ action: 'timeout', roomId, matchNo: v.matchNo, phase: 'select', round: 0 });
    expect(err(r)).toBe('TOO_EARLY');
    expect(r.ok ? 0 : r.waitSeconds).toBeGreaterThan(80);
  });

  it('時間切れの選抜は、配られた10枚からランダムに7枚が決まり、カード選択（30秒）へ進む', async () => {
    const { host, guest, roomId } = await started();
    const v = await host.view(roomId);
    const gv = await guest.view(roomId);
    await guest.ok({ action: 'select', roomId, matchNo: v.matchNo, cards: gv.battle!.myHand.slice(0, 7) });
    await expire(roomId);
    await guest.ok({ action: 'timeout', roomId, matchNo: v.matchNo, phase: 'select', round: 0 });
    const hv = await host.view(roomId);
    expect(hv.battle?.phase).toBe('play');
    expect(hv.battle?.mySelected).toHaveLength(7);
    expect(hv.battle!.mySelected!.every((c) => v.battle!.myHand.includes(c))).toBe(true);
    const left = (Date.parse(hv.deadline!) - Date.now()) / 1000;
    expect(left).toBeGreaterThan(20);
    expect(left).toBeLessThanOrEqual(30);
    // 2台目の端末からの遅れた依頼は何もしない（二重に決めない）
    const again = await host.call({ action: 'timeout', roomId, matchNo: v.matchNo, phase: 'select', round: 0 });
    expect(err(again)).toBe('OK');
    expect((await host.view(roomId)).battle?.mySelected).toEqual(hv.battle?.mySelected);
  });

  it('時間切れのカード選択は、残りのカードからランダムに出してラウンドを判定する', async () => {
    const { host, guest, roomId } = await started();
    const matchNo = (await host.view(roomId)).matchNo;
    await expire(roomId);
    await host.ok({ action: 'timeout', roomId, matchNo, phase: 'select', round: 0 }); // 2人とも未選抜
    const hv = await host.view(roomId);
    await host.ok({ action: 'play', roomId, matchNo, round: 0, card: hv.battle!.myRemaining[0] });
    await expire(roomId);
    await host.ok({ action: 'timeout', roomId, matchNo, phase: 'play', round: 0 });
    const after = await guest.view(roomId);
    expect(after.battle?.phase).toBe('reveal');
    expect(after.battle?.results).toHaveLength(1);
    expect(after.battle!.results[0].cards[0]).toBe(hv.battle!.myRemaining[0]);
    expect(after.deadline).toBeNull(); // 結果の確認には時間制限なし
    // 次のラウンドでは新しい締め切りが付く
    await host.ok({ action: 'ack', roomId, matchNo, round: 0 });
    await guest.ok({ action: 'ack', roomId, matchNo, round: 0 });
    const r1 = await host.view(roomId);
    expect(r1.battle?.round).toBe(1);
    expect(Date.parse(r1.deadline!)).toBeGreaterThan(Date.now() + 20_000);
  });
});
