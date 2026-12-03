// 本番の Supabase に対する動作確認（npm run online:live-check）。
// 匿名ユーザー2人でルーム作成〜7ラウンド完走までを API で行い、アクセス制御と Realtime の非公開チャンネルも確かめる。
// 使うのは .env.production の公開用の値（URL と publishable key）だけ。作ったルームは24時間で自動削除される。
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = Object.fromEntries(
  readFileSync('.env.production', 'utf8').split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => l.trim().split(/=(.*)/s).slice(0, 2)),
);
const URL = env.VITE_SUPABASE_URL;
const KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY;
if (!URL || !KEY) throw new Error('.env.production に VITE_SUPABASE_URL と VITE_SUPABASE_PUBLISHABLE_KEY が必要です');

let failed = 0;
const check = (ok, label) => { console.log(`${ok ? '✓' : '✗'} ${label}`); if (!ok) failed++; };

async function player() {
  const sb = createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.auth.signInAnonymously();
  if (error) throw error;
  const call = async (body) => {
    const { data: d, error: e } = await sb.functions.invoke('wdb-online', { body });
    if (e) {
      const ctx = e.context;
      if (ctx instanceof Response) return ctx.json();
      throw e;
    }
    return d;
  };
  const ok = async (body) => {
    const r = await call(body);
    if (!r.ok) throw new Error(`${body.action}: ${r.error} ${r.message}`);
    return r;
  };
  const view = async (roomId) => {
    const { data: rows, error: e } = await sb.from('wdb_views').select('view').eq('room_id', roomId);
    if (e) throw e;
    return rows[0]?.view;
  };
  return { sb, id: data.user.id, call, ok, view };
}

function subscribe(sb, roomId, seat) {
  return new Promise((resolve) => {
    const events = [];
    const ch = sb.channel(`wdb:${roomId}`, { config: { private: true, presence: { key: String(seat) } } });
    ch.on('broadcast', { event: 'changed' }, (m) => events.push(m.payload))
      .on('presence', { event: 'sync' }, () => events.push({ presence: Object.keys(ch.presenceState()) }))
      .subscribe(async (status, err) => {
        // 一時的なエラーのあと自動で再接続されることがあるので、8秒までは SUBSCRIBED を待つ
        if (status === 'SUBSCRIBED') { clearTimeout(t); await ch.track({ seat }); resolve({ ok: true, ch, events }); }
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') last = String(err?.message ?? status);
      });
    let last = '';
    const t = setTimeout(() => resolve({ ok: false, ch, events, err: last || 'timeout' }), 8000);
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const host = await player();
const guest = await player();
const stranger = await player();
check(!!host.id && !!guest.id, '匿名ログイン（2人）');

const c = await host.ok({ action: 'create', name: 'ライブ確認A', mode: 'standard' });
const roomId = c.roomId;
check(/^[0-9]{6}$/.test(c.view.code), `ルーム作成（コード ${c.view.code}）`);
const j = await guest.ok({ action: 'join', code: c.view.code, name: 'ライブ確認B' });
check(j.roomId === roomId, 'ルームコードで参加');
const full = await stranger.call({ action: 'join', code: c.view.code, name: '3人目' });
check(!full.ok && full.error === 'FULL', '3人目は満員で参加できない');
const nf = await stranger.call({ action: 'join', code: c.view.code === '000000' ? '000001' : '000000', name: 'X' });
check(!nf.ok && (nf.error === 'NOT_FOUND' || nf.error === 'FULL'), `存在しないルームはエラー（${nf.error}）`);

// Realtime の非公開チャンネル
await host.sb.realtime.setAuth();
await guest.sb.realtime.setAuth();
await stranger.sb.realtime.setAuth();
const hs = await subscribe(host.sb, roomId, 0);
const gs = await subscribe(guest.sb, roomId, 1);
const ss = await subscribe(stranger.sb, roomId, 9);
check(hs.ok && gs.ok, 'Realtime：参加者は非公開チャンネルに接続できる');
check(!ss.ok, `Realtime：第三者は接続できない${ss.ok ? '（接続できてしまった。Realtime の「Allow public access」を OFF にしてください）' : `（${ss.err}）`}`);

await host.ok({ action: 'ready', roomId, ready: true });
await guest.ok({ action: 'ready', roomId, ready: true });
await host.ok({ action: 'start', roomId });
await sleep(1500);
check(hs.events.some((e) => typeof e.rev === 'number'), 'Realtime：変更通知が届く');
check(hs.events.some((e) => e.presence && e.presence.includes('1')), 'Realtime：相手の在席が分かる');

let hv = await host.view(roomId);
let gv = await guest.view(roomId);
check(hv?.battle?.phase === 'select' && hv.battle.myHand.length === 10, 'お題7つ・手札10枚が配られる');
const leak = gv.battle.myHand.filter((iso) => JSON.stringify(hv).includes(`"${iso}"`));
check(leak.length === 0, '相手の手札はホストの通信データに含まれない');
const matchNo = hv.matchNo;

// RLS
const own = await host.sb.from('wdb_views').select('user_id');
check(own.data.every((r) => r.user_id === host.id), 'RLS：自分の表示データしか読めない');
const priv = await host.sb.from('wdb_private_state').select('*');
check(!!priv.error, 'RLS：内部状態（シード・相手の手札）は読めない');
const st = await stranger.sb.from('wdb_rooms').select('*').eq('id', roomId);
check(!st.error && st.data.length === 0, 'RLS：第三者はルーム情報を読めない');
const upd = await host.sb.from('wdb_players').update({ wins: 7 }).eq('room_id', roomId).select();
check(!!upd.error || upd.data.length === 0, 'RLS：勝利数を直接書き換えられない');
const sv = await stranger.call({ action: 'view', roomId });
check(!sv.ok && sv.error === 'NOT_MEMBER', '第三者はサーバー経由でも情報を得られない');

await Promise.all([
  host.ok({ action: 'select', roomId, matchNo, cards: hv.battle.myHand.slice(0, 7) }),
  guest.ok({ action: 'select', roomId, matchNo, cards: gv.battle.myHand.slice(0, 7) }),
]);
const bad = await host.call({ action: 'play', roomId, matchNo, round: 0, card: gv.battle.myHand[0] });
check(!bad.ok && bad.error === 'INVALID_MOVE', '相手のカードは出せない');

for (let r = 0; r < 7; r++) {
  hv = await host.view(roomId);
  gv = await guest.view(roomId);
  const card = hv.battle.myRemaining[0];
  // 二重送信を混ぜる
  await Promise.all([
    host.ok({ action: 'play', roomId, matchNo, round: r, card }),
    host.ok({ action: 'play', roomId, matchNo, round: r, card }),
    guest.ok({ action: 'play', roomId, matchNo, round: r, card: gv.battle.myRemaining[0] }),
  ]);
  await Promise.all([host.ok({ action: 'ack', roomId, matchNo, round: r }), guest.ok({ action: 'ack', roomId, matchNo, round: r })]);
}
hv = await host.view(roomId);
gv = await guest.view(roomId);
check(hv.status === 'finished' && hv.battle.results.length === 7, `7ラウンド完走（${hv.battle.wins[0]}-${hv.battle.wins[1]}）`);
check(JSON.stringify(hv.battle.wins) === JSON.stringify(gv.battle.wins), '両者で同じ勝敗');

// 再戦
await host.ok({ action: 'rematch', roomId, mode: 'intro' });
await guest.ok({ action: 'rematch', roomId, mode: 'intro' });
hv = await host.view(roomId);
check(hv.status === 'playing' && hv.mode === 'intro' && hv.matchNo === matchNo + 1, '双方の同意で再戦（モード変更）');
await guest.ok({ action: 'resign', roomId, matchNo: hv.matchNo });
hv = await host.view(roomId);
check(hv.end?.reason === 'resign' && hv.end.loser === 1, '降参が記録される');

for (const s of [hs, gs, ss]) await s.ch.unsubscribe();
for (const p of [host, guest, stranger]) await p.sb.removeAllChannels();
console.log(failed ? `\n${failed} 件の確認に失敗しました` : '\nすべての確認に成功しました');
process.exit(failed ? 1 : 0);
