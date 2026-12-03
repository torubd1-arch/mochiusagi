-- 地球データバトル Ver.2 オンライン対戦
-- 方針：
--   * ゲームの状態を書き換えるのは Edge Function（wdb-online）だけ。クライアントからの INSERT/UPDATE/DELETE は一切許可しない。
--   * 公開情報（ルーム・参加者・公開済みラウンド結果）と非公開情報（手札・対戦の内部状態）をテーブルで分ける。
--   * 非公開情報は本人の行だけ読める（wdb_hands）か、誰も読めない（wdb_private_state・wdb_rate_limits）。
--   * 各プレイヤーに見せてよい情報は wdb_views に本人用として書き出し、本人だけが読める。

-- ---------------------------------------------------------------- テーブル

create table if not exists public.wdb_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[0-9]{6}$'),
  host_id uuid not null,
  mode text not null,
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'finished', 'closed')),
  match_no integer not null default 0,
  round integer not null default 0,
  topics jsonb,
  data_version text,
  end_reason text check (end_reason in ('complete', 'resign', 'disconnect')),
  loser_seat smallint check (loser_seat in (0, 1)),
  started_at timestamptz,
  rev integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index if not exists wdb_rooms_expires_idx on public.wdb_rooms (expires_at);

create table if not exists public.wdb_players (
  room_id uuid not null references public.wdb_rooms (id) on delete cascade,
  user_id uuid not null,
  seat smallint not null check (seat in (0, 1)),
  name text not null check (char_length(name) between 1 and 12),
  ready boolean not null default false,
  wins integer not null default 0,
  rematch_mode text,
  left_at timestamptz,
  last_seen timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id),
  unique (room_id, seat)
);
create index if not exists wdb_players_user_idx on public.wdb_players (user_id);

-- 対戦の内部状態（乱数シード・両者の手札・値のスナップショットを含む）。サーバー専用
create table if not exists public.wdb_private_state (
  room_id uuid primary key references public.wdb_rooms (id) on delete cascade,
  match_no integer not null,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

-- 非公開カード情報（本人だけが読める）
create table if not exists public.wdb_hands (
  room_id uuid not null references public.wdb_rooms (id) on delete cascade,
  user_id uuid not null,
  match_no integer not null,
  dealt jsonb not null,            -- 初期配布 10 枚
  selected jsonb,                  -- 選抜 7 枚
  remaining jsonb not null,        -- 残り手札
  pending_card text,               -- 現在ラウンドで確定したカード
  pending_locked boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

-- 公開済みラウンド結果（参加者だけが読める）
create table if not exists public.wdb_round_results (
  room_id uuid not null references public.wdb_rooms (id) on delete cascade,
  match_no integer not null,
  round integer not null check (round between 0 and 6),
  stat_id text not null,
  reverse boolean not null,
  cards jsonb not null,
  stat_values jsonb not null,
  winner smallint check (winner in (0, 1)),
  created_at timestamptz not null default now(),
  primary key (room_id, match_no, round)
);

-- プレイヤーごとの表示用データ（本人だけが読める）
create table if not exists public.wdb_views (
  room_id uuid not null references public.wdb_rooms (id) on delete cascade,
  user_id uuid not null,
  rev integer not null,
  view jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

-- リクエスト頻度制限（サーバー専用）
create table if not exists public.wdb_rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  count integer not null default 0
);

-- ---------------------------------------------------------------- 権限と RLS

alter table public.wdb_rooms enable row level security;
alter table public.wdb_players enable row level security;
alter table public.wdb_private_state enable row level security;
alter table public.wdb_hands enable row level security;
alter table public.wdb_round_results enable row level security;
alter table public.wdb_views enable row level security;
alter table public.wdb_rate_limits enable row level security;

revoke all on public.wdb_rooms, public.wdb_players, public.wdb_private_state, public.wdb_hands,
  public.wdb_round_results, public.wdb_views, public.wdb_rate_limits from anon, authenticated;
grant select on public.wdb_rooms, public.wdb_players, public.wdb_hands, public.wdb_round_results, public.wdb_views to authenticated;

-- 参加者かどうか（RLS から呼ぶ。wdb_players の RLS を再帰させないため security definer）
create or replace function public.wdb_is_member(p_room uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.wdb_players p
    where p.room_id = p_room and p.user_id = (select auth.uid())
  );
$$;
revoke all on function public.wdb_is_member(uuid) from public;
grant execute on function public.wdb_is_member(uuid) to authenticated;

drop policy if exists wdb_rooms_member_read on public.wdb_rooms;
create policy wdb_rooms_member_read on public.wdb_rooms
  for select to authenticated using (public.wdb_is_member(id));

drop policy if exists wdb_players_member_read on public.wdb_players;
create policy wdb_players_member_read on public.wdb_players
  for select to authenticated using (public.wdb_is_member(room_id));

drop policy if exists wdb_round_results_member_read on public.wdb_round_results;
create policy wdb_round_results_member_read on public.wdb_round_results
  for select to authenticated using (public.wdb_is_member(room_id));

drop policy if exists wdb_hands_own_read on public.wdb_hands;
create policy wdb_hands_own_read on public.wdb_hands
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists wdb_views_own_read on public.wdb_views;
create policy wdb_views_own_read on public.wdb_views
  for select to authenticated using (user_id = (select auth.uid()));

-- wdb_private_state・wdb_rate_limits にはポリシーを作らない（クライアントからは一切読めない）

-- ---------------------------------------------------------------- Realtime（非公開チャンネル）
-- チャンネル名は 'wdb:<ルームID>'。参加者だけが購読（変更通知・在席状況）でき、
-- 在席状況（presence）の送信も参加者だけに許可する。
do $$
begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists wdb_realtime_member_read on realtime.messages';
    execute $p$
      create policy wdb_realtime_member_read on realtime.messages
        for select to authenticated
        using (
          realtime.messages.extension in ('broadcast', 'presence')
          and exists (
            select 1 from public.wdb_players p
            where p.user_id = (select auth.uid())
              and 'wdb:' || p.room_id::text = (select realtime.topic())
          )
        )
    $p$;
    execute 'drop policy if exists wdb_realtime_member_presence on realtime.messages';
    execute $p$
      create policy wdb_realtime_member_presence on realtime.messages
        for insert to authenticated
        with check (
          realtime.messages.extension = 'presence'
          and exists (
            select 1 from public.wdb_players p
            where p.user_id = (select auth.uid())
              and 'wdb:' || p.room_id::text = (select realtime.topic())
          )
        )
    $p$;
  end if;
end $$;

-- ---------------------------------------------------------------- 期限切れルームの削除

create or replace function public.wdb_cleanup()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  delete from public.wdb_rooms where expires_at < now();
  get diagnostics n = row_count;
  delete from public.wdb_rate_limits where window_start < now() - interval '1 day';
  return n;
end;
$$;
revoke all on function public.wdb_cleanup() from public, anon, authenticated;

-- pg_cron が使える場合は1時間ごとに削除する（使えない環境ではスキップ。サーバーもルーム作成時に削除する）
do $$
begin
  begin
    create extension if not exists pg_cron with schema pg_catalog;
  exception when others then
    raise notice 'pg_cron を有効にできませんでした: %', sqlerrm;
  end;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'wdb-cleanup';
    perform cron.schedule('wdb-cleanup', '17 * * * *', 'select public.wdb_cleanup()');
  end if;
end $$;
