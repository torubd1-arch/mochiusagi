// オンライン対戦のサーバー処理（Supabase Edge Function とローカル疑似サーバーで共通）。
// * ゲームの進行・お題の決定・カード配布・勝敗判定はすべてここで行い、既存のゲームエンジンを再利用する。
// * 1つの操作は1つのトランザクションで処理し、ルームの行を FOR UPDATE でロックする（同時操作・二重実行の防止）。
// * 各プレイヤーには、その人が見てよい情報（OnlineView）だけを書き出す。
import type { DataSet } from '../../data/dataset';
import { applyAction, BattleError, createBattle, remainingCards } from '../../game/battle/engine';
import { PICK_SIZE } from '../../game/battle/types';
import { isModeAvailable, MODES } from '../../game/battle/topics';
import type { BattleState, ModeId, PlayerIndex } from '../../game/battle/types';
import { getPlayerView } from '../../game/battle/view';
import { newSeed } from '../../game/rng';
import {
  ERROR_MESSAGES, GRACE_SECONDS, PLAY_SECONDS, ROOM_TTL_HOURS, SELECT_SECONDS, TIMEOUT_GRACE_SECONDS, isRoomCode, isUuid, normalizeName,
  type ErrorCode, type OnlineView, type RoomStatus, type ServerResponse,
} from '../protocol';

export type Row = Record<string, unknown>;
/** パラメータ付き SQL（$1, $2 …）を実行して行を返す */
export type Sql = (text: string, params?: unknown[]) => Promise<Row[]>;

export interface Db {
  /** トランザクション内で fn を実行する（例外でロールバック） */
  tx<T>(fn: (q: Sql) => Promise<T>): Promise<T>;
  /** コミット後に、ルームの参加者へ「変更あり」を通知する */
  notify(roomId: string, rev: number): Promise<void>;
}

export interface ServerContext {
  db: Db;
  /** 認証済みのユーザーID（匿名認証） */
  userId: string;
  /** 頻度制限用の接続元（取得できなければ null） */
  ip: string | null;
  /** サーバーが信頼する統計データ（公開中の values.json など） */
  loadData: () => Promise<DataSet>;
}

class Fail extends Error {
  constructor(public code: ErrorCode, message?: string, public waitSeconds?: number) {
    super(message ?? ERROR_MESSAGES[code]);
  }
}

const TTL = `${ROOM_TTL_HOURS} hours`;
const MODE_IDS = new Set<string>(MODES.map((m) => m.id));

// ---------------------------------------------------------------- 頻度制限

interface Limit { key: string; max: number; windowSec: number }

async function rateLimit(db: Db, limits: Limit[]): Promise<void> {
  // 失敗した操作も数えるため、本体とは別のトランザクションで確定させる
  const over = await db.tx(async (q) => {
    for (const l of limits) {
      const rows = await q(
        `insert into public.wdb_rate_limits as r (key, window_start, count) values ($1, now(), 1)
         on conflict (key) do update set
           count = case when r.window_start < now() - make_interval(secs => $2::double precision) then 1 else r.count + 1 end,
           window_start = case when r.window_start < now() - make_interval(secs => $2::double precision) then now() else r.window_start end
         returning count`,
        [l.key, l.windowSec],
      );
      if (Number(rows[0].count) > l.max) return true;
    }
    return false;
  });
  if (over) throw new Fail('RATE_LIMITED');
}

// ---------------------------------------------------------------- 読み込み

interface RoomRow {
  id: string;
  code: string;
  host_id: string;
  mode: ModeId;
  status: RoomStatus;
  match_no: number;
  data_version: string | null;
  end_reason: 'complete' | 'resign' | 'disconnect' | null;
  loser_seat: number | null;
  started_at: string | null;
  rev: number;
  expires_at: string;
  expired: boolean;
}

interface PlayerRow {
  user_id: string;
  seat: PlayerIndex;
  name: string;
  ready: boolean;
  rematch_mode: ModeId | null;
  left: boolean;
  idle_seconds: number;
}

const iso = (v: unknown): string | null => (v == null ? null : v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());

async function lockRoom(q: Sql, roomId: string): Promise<RoomRow> {
  const rows = await q(
    `select id, code, host_id, mode, status, match_no, data_version, end_reason, loser_seat, started_at, rev,
            expires_at, (expires_at < now()) as expired
       from public.wdb_rooms where id = $1 for update`,
    [roomId],
  );
  if (!rows.length) throw new Fail('NOT_FOUND');
  const r = rows[0];
  return {
    ...(r as unknown as RoomRow),
    match_no: Number(r.match_no),
    rev: Number(r.rev),
    loser_seat: r.loser_seat == null ? null : Number(r.loser_seat),
    started_at: iso(r.started_at),
    expires_at: iso(r.expires_at) as string,
    expired: Boolean(r.expired),
  };
}

async function loadPlayers(q: Sql, roomId: string): Promise<PlayerRow[]> {
  const rows = await q(
    `select user_id, seat, name, ready, rematch_mode, (left_at is not null) as left,
            extract(epoch from (now() - last_seen))::int as idle_seconds
       from public.wdb_players where room_id = $1 order by seat`,
    [roomId],
  );
  return rows.map((r) => ({
    user_id: String(r.user_id),
    seat: Number(r.seat) as PlayerIndex,
    name: String(r.name),
    ready: Boolean(r.ready),
    rematch_mode: (r.rematch_mode ?? null) as ModeId | null,
    left: Boolean(r.left),
    idle_seconds: Number(r.idle_seconds),
  }));
}

async function loadState(q: Sql, roomId: string): Promise<BattleState | null> {
  const rows = await q(`select state from public.wdb_private_state where room_id = $1`, [roomId]);
  if (!rows.length) return null;
  const s = rows[0].state;
  return (typeof s === 'string' ? JSON.parse(s) : s) as BattleState;
}

interface Loaded {
  room: RoomRow;
  players: PlayerRow[];
  me: PlayerRow;
}

/** ルームをロックし、呼び出した人が参加者であることを確認する */
async function enter(q: Sql, roomId: unknown, userId: string, opts: { allowExpired?: boolean } = {}): Promise<Loaded> {
  if (!isUuid(roomId)) throw new Fail('BAD_REQUEST');
  const room = await lockRoom(q, roomId);
  const players = await loadPlayers(q, roomId);
  const me = players.find((p) => p.user_id === userId);
  // 参加者でなければルームの有無も含めて何も教えない
  if (!me) throw new Fail('NOT_MEMBER');
  if (room.expired && !opts.allowExpired) throw new Fail('EXPIRED');
  await q(`update public.wdb_players set last_seen = now() where room_id = $1 and user_id = $2`, [roomId, userId]);
  return { room, players, me };
}

// ---------------------------------------------------------------- 書き込み

async function saveState(q: Sql, roomId: string, matchNo: number, s: BattleState): Promise<void> {
  await q(
    `insert into public.wdb_private_state (room_id, match_no, state, updated_at) values ($1, $2, $3::text::jsonb, now())
     on conflict (room_id) do update set match_no = excluded.match_no, state = excluded.state, updated_at = now()`,
    [roomId, matchNo, JSON.stringify(s)],
  );
}

async function writeHands(q: Sql, roomId: string, players: PlayerRow[], matchNo: number, s: BattleState): Promise<void> {
  for (const p of players) {
    await q(
      `insert into public.wdb_hands (room_id, user_id, match_no, dealt, selected, remaining, pending_card, pending_locked, updated_at)
       values ($1, $2, $3, $4::text::jsonb, $5::text::jsonb, $6::text::jsonb, $7, $8, now())
       on conflict (room_id, user_id) do update set match_no = excluded.match_no, dealt = excluded.dealt, selected = excluded.selected,
         remaining = excluded.remaining, pending_card = excluded.pending_card, pending_locked = excluded.pending_locked, updated_at = now()`,
      [
        roomId, p.user_id, matchNo,
        JSON.stringify(s.hands[p.seat]),
        s.selected[p.seat] ? JSON.stringify(s.selected[p.seat]) : null,
        JSON.stringify(remainingCards(s, p.seat)),
        s.pending[p.seat],
        s.pending[p.seat] !== null,
      ],
    );
  }
}

export function buildView(room: RoomRow, players: PlayerRow[], state: BattleState | null, me: PlayerRow): OnlineView {
  return {
    roomId: room.id,
    code: room.code,
    rev: room.rev,
    status: room.status,
    mode: room.mode,
    matchNo: room.match_no,
    me: me.seat,
    isHost: room.host_id === me.user_id,
    players: players.map((p) => ({ seat: p.seat, name: p.name, ready: p.ready, rematch: p.rematch_mode, left: p.left })),
    dataVersion: room.data_version,
    startedAt: room.started_at,
    battle: state ? getPlayerView(state, me.seat) : null,
    end: room.end_reason ? { reason: room.end_reason, loser: room.loser_seat as PlayerIndex | null } : null,
    expiresAt: room.expires_at,
    deadline: state?.deadlineAt ?? null,
  };
}

/** 版を1つ進め、有効期限を延ばし、全員の表示用データを書き直す。戻り値は新しい版 */
async function commit(q: Sql, roomId: string, state?: BattleState | null): Promise<number> {
  await q(
    `update public.wdb_rooms set rev = rev + 1, updated_at = now(), expires_at = now() + interval '${TTL}' where id = $1`,
    [roomId],
  );
  const room = await lockRoom(q, roomId);
  const players = await loadPlayers(q, roomId);
  const s = state === undefined ? await loadState(q, roomId) : state;
  for (const p of players) {
    const view = buildView(room, players, s, p);
    await q(
      `insert into public.wdb_views (room_id, user_id, rev, view, updated_at) values ($1, $2, $3, $4::text::jsonb, now())
       on conflict (room_id, user_id) do update set rev = excluded.rev, view = excluded.view, updated_at = now()`,
      [roomId, p.user_id, room.rev, JSON.stringify(view)],
    );
  }
  return room.rev;
}

async function newMatch(q: Sql, data: DataSet, room: RoomRow, players: PlayerRow[], mode: ModeId): Promise<BattleState> {
  const p0 = players.find((p) => p.seat === 0);
  const p1 = players.find((p) => p.seat === 1);
  if (!p0 || !p1) throw new Fail('NOT_READY');
  let s = createBattle(data, {
    seed: newSeed(),
    mode,
    kind: 'online',
    players: [{ name: p0.name, isCpu: false }, { name: p1.name, isCpu: false }],
  });
  s = stampDeadline(null, applyAction(s, { type: 'start' })); // お題を公開して選抜フェーズへ
  const matchNo = room.match_no + 1;
  await q(
    `update public.wdb_rooms set status = 'playing', mode = $2, match_no = $3, round = 0, topics = $4::text::jsonb,
       data_version = $5, end_reason = null, loser_seat = null, started_at = now() where id = $1`,
    [room.id, mode, matchNo, JSON.stringify(s.topics), s.dataVersion],
  );
  await q(`update public.wdb_players set wins = 0, rematch_mode = null, ready = false where room_id = $1`, [room.id]);
  await q(`delete from public.wdb_round_results where room_id = $1 and match_no < $2`, [room.id, matchNo]);
  await saveState(q, room.id, matchNo, s);
  await writeHands(q, room.id, players, matchNo, s);
  return s;
}

/**
 * 選抜・カード選択の締め切りを付け直す。フェーズ（またはラウンド）が変わったときだけ新しく設定し、
 * 片方だけが決めた段階では締め切りを延ばさない。公開フェーズ・終了後は締め切りなし。
 */
export function stampDeadline(prev: BattleState | null, next: BattleState, nowMs = Date.now()): BattleState {
  if (next.phase !== 'select' && next.phase !== 'play') return { ...next, deadlineAt: null };
  const same = prev && prev.phase === next.phase && prev.round === next.round && prev.deadlineAt;
  if (same) return { ...next, deadlineAt: prev.deadlineAt };
  const sec = next.phase === 'select' ? SELECT_SECONDS : PLAY_SECONDS;
  return { ...next, deadlineAt: new Date(nowMs + sec * 1000).toISOString() };
}

function randomPick<T>(items: T[], n: number): T[] {
  const a = items.slice();
  const r = new Uint32Array(a.length);
  crypto.getRandomValues(r);
  for (let i = a.length - 1; i > 0; i--) {
    const j = r[i] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

/** 締め切りを過ぎても決めていない席のカードをランダムに決める */
export function forceTimeout(s: BattleState): BattleState {
  let next = s;
  for (const seat of [0, 1] as PlayerIndex[]) {
    if (next.phase === 'select' && !next.selected[seat]) {
      next = applyAction(next, { type: 'confirmSelection', player: seat, cards: randomPick(next.hands[seat], PICK_SIZE) });
    } else if (next.phase === 'play' && next.round === s.round && next.pending[seat] === null) {
      next = applyAction(next, { type: 'playCard', player: seat, card: randomPick(remainingCards(next, seat), 1)[0] });
    }
  }
  return next;
}

/** 対戦中の操作をエンジンに渡し、結果を保存する。締め切りを付け直した状態を返す */
async function applyBattle(q: Sql, room: RoomRow, players: PlayerRow[], s: BattleState, raw: BattleState): Promise<BattleState> {
  const next = stampDeadline(s, raw);
  // ラウンドの決着がついたら公開結果を記録
  if (next.results.length > s.results.length) {
    const r = next.results[next.results.length - 1];
    await q(
      `insert into public.wdb_round_results (room_id, match_no, round, stat_id, reverse, cards, stat_values, winner)
       values ($1, $2, $3, $4, $5, $6::text::jsonb, $7::text::jsonb, $8) on conflict do nothing`,
      [room.id, room.match_no, r.round, r.topic.statId, r.topic.reverse, JSON.stringify(r.cards), JSON.stringify(r.values), r.winner],
    );
    if (r.winner !== null) {
      await q(`update public.wdb_players set wins = wins + 1 where room_id = $1 and seat = $2`, [room.id, r.winner]);
    }
  }
  await q(`update public.wdb_rooms set round = $2 where id = $1`, [room.id, next.round]);
  if (next.phase === 'finished') {
    await q(`update public.wdb_rooms set status = 'finished', end_reason = 'complete', loser_seat = null where id = $1`, [room.id]);
  }
  await saveState(q, room.id, room.match_no, next);
  await writeHands(q, room.id, players, room.match_no, next);
  return next;
}

function engine(s: BattleState, a: Parameters<typeof applyAction>[1]): BattleState {
  try {
    return applyAction(s, a);
  } catch (e) {
    if (e instanceof BattleError) throw new Fail('INVALID_MOVE', e.message);
    throw e;
  }
}

function requirePlaying(room: RoomRow, matchNo: unknown): void {
  if (room.status !== 'playing') throw new Fail('BAD_STATE');
  if (matchNo !== room.match_no) throw new Fail('STALE');
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

function genCode(): string {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return String(a[0] % 1_000_000).padStart(6, '0');
}

// ---------------------------------------------------------------- 入口

type Body = Record<string, unknown>;

export async function handle(ctx: ServerContext, raw: unknown): Promise<ServerResponse> {
  try {
    if (!isUuid(ctx.userId)) throw new Fail('UNAUTHORIZED');
    if (typeof raw !== 'object' || raw === null) throw new Fail('BAD_REQUEST');
    const body = raw as Body;
    const action = body.action;
    const uid = ctx.userId;
    const limits: Limit[] = [{ key: `u:${uid}`, max: 120, windowSec: 60 }];
    if (action === 'create') {
      limits.push({ key: `c:${uid}`, max: 10, windowSec: 600 });
      if (ctx.ip) limits.push({ key: `cip:${ctx.ip}`, max: 40, windowSec: 600 });
    }
    if (action === 'join') {
      // ルームコードの総当たり対策
      limits.push({ key: `j:${uid}`, max: 15, windowSec: 600 });
      if (ctx.ip) limits.push({ key: `jip:${ctx.ip}`, max: 60, windowSec: 600 });
    }
    if (action !== 'ping' && action !== 'view') await rateLimit(ctx.db, limits);
    const result = await dispatch(ctx, action, body);
    if (result.notify) await ctx.db.notify(result.roomId, result.rev).catch(() => undefined);
    return { ok: true, roomId: result.roomId, view: result.view, waitSeconds: result.waitSeconds };
  } catch (e) {
    if (e instanceof Fail) return { ok: false, error: e.code, message: e.message, waitSeconds: e.waitSeconds };
    // 想定外のエラーの詳細は返さない
    console.error('[wdb-online]', e);
    return { ok: false, error: 'SERVER_ERROR', message: ERROR_MESSAGES.SERVER_ERROR };
  }
}

interface DispatchResult {
  roomId: string;
  rev: number;
  notify: boolean;
  view?: OnlineView;
  waitSeconds?: number;
}

async function ownView(q: Sql, roomId: string, uid: string): Promise<OnlineView | undefined> {
  const rows = await q(`select view from public.wdb_views where room_id = $1 and user_id = $2`, [roomId, uid]);
  if (!rows.length) return undefined;
  const v = rows[0].view;
  return (typeof v === 'string' ? JSON.parse(v) : v) as OnlineView;
}

async function dispatch(ctx: ServerContext, action: unknown, b: Body): Promise<DispatchResult> {
  const { db, userId: uid } = ctx;
  const done = async (q: Sql, roomId: string, state?: BattleState | null): Promise<DispatchResult> => {
    const rev = await commit(q, roomId, state);
    return { roomId, rev, notify: true, view: await ownView(q, roomId, uid) };
  };

  switch (action) {
    case 'create': {
      const name = normalizeName(b.name);
      if (!name || typeof b.mode !== 'string' || !MODE_IDS.has(b.mode)) throw new Fail('BAD_REQUEST');
      const mode = b.mode as ModeId;
      const data = await ctx.loadData();
      if (!isModeAvailable(data, mode).ok) throw new Fail('MODE_UNAVAILABLE');
      return db.tx(async (q) => {
        await q(`delete from public.wdb_rooms where expires_at < now()`);
        let roomId: string | null = null;
        for (let i = 0; i < 20 && !roomId; i++) {
          const rows = await q(
            `insert into public.wdb_rooms (code, host_id, mode, expires_at) values ($1, $2, $3, now() + interval '${TTL}')
             on conflict (code) do nothing returning id`,
            [genCode(), uid, mode],
          );
          if (rows.length) roomId = String(rows[0].id);
        }
        if (!roomId) throw new Fail('SERVER_ERROR');
        await q(`insert into public.wdb_players (room_id, user_id, seat, name) values ($1, $2, 0, $3)`, [roomId, uid, name]);
        return done(q, roomId, null);
      });
    }

    case 'join': {
      const name = normalizeName(b.name);
      if (!name || !isRoomCode(b.code)) throw new Fail('BAD_REQUEST');
      const code = b.code;
      return db.tx(async (q) => {
        const rows = await q(`select id from public.wdb_rooms where code = $1`, [code]);
        if (!rows.length) throw new Fail('NOT_FOUND');
        const room = await lockRoom(q, String(rows[0].id));
        if (room.expired) throw new Fail('EXPIRED');
        if (room.status === 'closed') throw new Fail('CLOSED');
        const players = await loadPlayers(q, room.id);
        const mine = players.find((p) => p.user_id === uid);
        if (mine) {
          // すでに参加している（再読み込み・招待URLの開き直し）
          await q(`update public.wdb_players set last_seen = now() where room_id = $1 and user_id = $2`, [room.id, uid]);
          return { roomId: room.id, rev: room.rev, notify: false, view: await ownView(q, room.id, uid) };
        }
        if (players.length >= 2 || room.status !== 'lobby') throw new Fail('FULL');
        if (players.some((p) => p.name === name)) throw new Fail('NAME_TAKEN');
        const seat = players[0]?.seat === 0 ? 1 : 0;
        await q(`insert into public.wdb_players (room_id, user_id, seat, name) values ($1, $2, $3, $4)`, [room.id, uid, seat, name]);
        return done(q, room.id);
      });
    }

    case 'ready':
      return db.tx(async (q) => {
        const { room } = await enter(q, b.roomId, uid);
        if (room.status !== 'lobby') throw new Fail('BAD_STATE');
        await q(`update public.wdb_players set ready = $3 where room_id = $1 and user_id = $2`, [room.id, uid, b.ready === true]);
        return done(q, room.id);
      });

    case 'start': {
      const data = await ctx.loadData();
      return db.tx(async (q) => {
        const { room, players } = await enter(q, b.roomId, uid);
        if (room.host_id !== uid) throw new Fail('NOT_HOST');
        if (room.status !== 'lobby') throw new Fail('BAD_STATE');
        if (players.length !== 2 || !players.every((p) => p.ready)) throw new Fail('NOT_READY');
        if (!isModeAvailable(data, room.mode).ok) throw new Fail('MODE_UNAVAILABLE');
        const s = await newMatch(q, data, room, players, room.mode);
        return done(q, room.id, s);
      });
    }

    case 'select':
      return db.tx(async (q) => {
        const { room, players, me } = await enter(q, b.roomId, uid);
        requirePlaying(room, b.matchNo);
        const cards = b.cards;
        if (!Array.isArray(cards) || !cards.every((c) => typeof c === 'string')) throw new Fail('BAD_REQUEST');
        const s = (await loadState(q, room.id)) as BattleState;
        const already = s.selected[me.seat];
        if (already) {
          // 二重送信：同じ内容なら成功扱い、違う内容は受け付けない
          if (sameSet(already, cards as string[])) return { roomId: room.id, rev: room.rev, notify: false, view: await ownView(q, room.id, uid) };
          throw new Fail('BAD_STATE', 'すでに7枚を決定しています');
        }
        if (s.phase !== 'select') throw new Fail('BAD_STATE');
        const next = engine(s, { type: 'confirmSelection', player: me.seat, cards: cards as string[] });
        return done(q, room.id, await applyBattle(q, room, players, s, next));
      });

    case 'play':
      return db.tx(async (q) => {
        const { room, players, me } = await enter(q, b.roomId, uid);
        requirePlaying(room, b.matchNo);
        if (typeof b.card !== 'string' || typeof b.round !== 'number') throw new Fail('BAD_REQUEST');
        const s = (await loadState(q, room.id)) as BattleState;
        const past = s.results.find((r) => r.round === b.round);
        if (past) {
          if (past.cards[me.seat] === b.card) return { roomId: room.id, rev: room.rev, notify: false, view: await ownView(q, room.id, uid) };
          throw new Fail('STALE');
        }
        if (s.phase !== 'play' || s.round !== b.round) throw new Fail('STALE');
        const pending = s.pending[me.seat];
        if (pending) {
          if (pending === b.card) return { roomId: room.id, rev: room.rev, notify: false, view: await ownView(q, room.id, uid) };
          throw new Fail('BAD_STATE', 'このラウンドのカードは決定済みです');
        }
        const next = engine(s, { type: 'playCard', player: me.seat, card: b.card });
        return done(q, room.id, await applyBattle(q, room, players, s, next));
      });

    case 'ack':
      return db.tx(async (q) => {
        const { room, players, me } = await enter(q, b.roomId, uid);
        if (b.matchNo !== room.match_no || typeof b.round !== 'number') throw new Fail('STALE');
        const s = await loadState(q, room.id);
        const noop = async () => ({ roomId: room.id, rev: room.rev, notify: false, view: await ownView(q, room.id, uid) });
        // すでに次へ進んでいる・確認済みなら何もしない（二重送信）
        if (!s || room.status !== 'playing' || s.phase !== 'reveal' || s.round !== b.round || s.acks?.[me.seat]) return noop();
        const next = engine(s, { type: 'nextRound', player: me.seat });
        return done(q, room.id, await applyBattle(q, room, players, s, next));
      });

    case 'timeout':
      return db.tx(async (q) => {
        const { room, players } = await enter(q, b.roomId, uid);
        if (b.matchNo !== room.match_no || (b.phase !== 'select' && b.phase !== 'play') || typeof b.round !== 'number') throw new Fail('STALE');
        const s = await loadState(q, room.id);
        const noop = async () => ({ roomId: room.id, rev: room.rev, notify: false, view: await ownView(q, room.id, uid) });
        // すでに決まって次へ進んでいる（相手の端末が先に送った・本人が間に合った）なら何もしない
        if (!s || room.status !== 'playing' || s.phase !== b.phase || s.round !== b.round || !s.deadlineAt) return noop();
        const wait = Math.ceil((Date.parse(s.deadlineAt) + TIMEOUT_GRACE_SECONDS * 1000 - Date.now()) / 1000);
        if (wait > 0) throw new Fail('TOO_EARLY', ERROR_MESSAGES.TOO_EARLY, wait);
        return done(q, room.id, await applyBattle(q, room, players, s, forceTimeout(s)));
      });

    case 'resign':
      return db.tx(async (q) => {
        const { room, me } = await enter(q, b.roomId, uid);
        requirePlaying(room, b.matchNo);
        await q(`update public.wdb_rooms set status = 'finished', end_reason = 'resign', loser_seat = $2 where id = $1`, [room.id, me.seat]);
        return done(q, room.id);
      });

    case 'claimAbandon':
      return db.tx(async (q) => {
        const { room, players, me } = await enter(q, b.roomId, uid);
        requirePlaying(room, b.matchNo);
        const opp = players.find((p) => p.seat !== me.seat);
        if (!opp) throw new Fail('BAD_STATE');
        if (opp.idle_seconds < GRACE_SECONDS) {
          const wait = GRACE_SECONDS - opp.idle_seconds;
          throw new Fail('TOO_EARLY', `相手の復帰を待っています（あと${Math.ceil(wait / 60)}分）`, wait);
        }
        await q(`update public.wdb_rooms set status = 'finished', end_reason = 'disconnect', loser_seat = $2 where id = $1`, [room.id, opp.seat]);
        return done(q, room.id);
      });

    case 'rematch': {
      const mode = b.mode === null ? null : typeof b.mode === 'string' && MODE_IDS.has(b.mode) ? (b.mode as ModeId) : undefined;
      if (mode === undefined) throw new Fail('BAD_REQUEST');
      const data = mode ? await ctx.loadData() : null;
      if (data && mode && !isModeAvailable(data, mode).ok) throw new Fail('MODE_UNAVAILABLE');
      return db.tx(async (q) => {
        const { room, players, me } = await enter(q, b.roomId, uid);
        if (room.status !== 'finished') throw new Fail('BAD_STATE');
        if (players.some((p) => p.left)) throw new Fail('BAD_STATE', '相手はルームから退出しました');
        await q(`update public.wdb_players set rematch_mode = $3 where room_id = $1 and user_id = $2`, [room.id, uid, mode]);
        const after = players.map((p) => (p.seat === me.seat ? { ...p, rematch_mode: mode } : p));
        // 双方が同じモードで同意したら、同じルームで新しい対戦を始める
        if (data && after.length === 2 && after.every((p) => p.rematch_mode === mode)) {
          const s = await newMatch(q, data, room, after, mode as ModeId);
          return done(q, room.id, s);
        }
        return done(q, room.id);
      });
    }

    case 'leave':
      return db.tx(async (q) => {
        const { room, players, me } = await enter(q, b.roomId, uid, { allowExpired: true });
        if (room.status === 'lobby') {
          if (room.host_id === uid) {
            await q(`update public.wdb_rooms set status = 'closed' where id = $1`, [room.id]);
          } else {
            await q(`delete from public.wdb_players where room_id = $1 and user_id = $2`, [room.id, uid]);
            await q(`delete from public.wdb_views where room_id = $1 and user_id = $2`, [room.id, uid]);
            await q(`update public.wdb_players set ready = false where room_id = $1`, [room.id]);
          }
        } else if (room.status === 'playing') {
          // 対戦中の退出は降参として記録する
          await q(`update public.wdb_rooms set status = 'finished', end_reason = 'resign', loser_seat = $2 where id = $1`, [room.id, me.seat]);
          await q(`update public.wdb_players set left_at = now(), rematch_mode = null where room_id = $1 and user_id = $2`, [room.id, uid]);
        } else {
          await q(`update public.wdb_players set left_at = now(), rematch_mode = null where room_id = $1 and user_id = $2`, [room.id, uid]);
          await q(`update public.wdb_players set rematch_mode = null where room_id = $1`, [room.id]);
          if (players.every((p) => p.left || p.user_id === uid)) await q(`update public.wdb_rooms set status = 'closed' where id = $1`, [room.id]);
        }
        const rev = await commit(q, room.id);
        return { roomId: room.id, rev, notify: true };
      });

    case 'ping':
      return db.tx(async (q) => {
        const { room } = await enter(q, b.roomId, uid, { allowExpired: true });
        return { roomId: room.id, rev: room.rev, notify: false };
      });

    case 'view':
      return db.tx(async (q) => {
        const { room } = await enter(q, b.roomId, uid, { allowExpired: true });
        return { roomId: room.id, rev: room.rev, notify: false, view: await ownView(q, room.id, uid) };
      });

    default:
      throw new Fail('BAD_REQUEST');
  }
}
