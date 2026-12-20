-- マイアプリ工房：データベース（Supabase / PostgreSQL）
-- Supabase の SQL Editor に貼りつけて実行するか、Supabase CLI の migration として適用する。
-- 何度実行しても同じ結果になるように書いている（作り直しはしない）。
--
-- 設計
--   ・端末間で同期しやすいよう、すべての記録（アプリ・改修アイデア・共通アイデア・受信箱・画像の情報）を
--     1つの表 kobo_records に入れる。kind で種類を分け、中身は data（jsonb）に持つ。
--   ・削除は deleted = true（端末間で削除を伝えるため）。本当に消すのは不要になったあと。
--   ・rev は サーバーが付ける通し番号。端末は「前回の rev より大きいもの」だけを取りに来る。
--   ・同じ記録を2台で変えたときは updated_at（端末の時刻）が新しい方を残す（後勝ち）。古い更新は無視する。
--   ・本人（auth.uid()）の行しか読めない・書けない（RLS）。画像はストレージの「ユーザーID/」フォルダの中だけ。

create sequence if not exists public.kobo_rev_seq;

create table if not exists public.kobo_records (
  id          uuid        primary key,
  user_id     uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  kind        text        not null check (kind in ('app', 'idea', 'common', 'inbox', 'image')),
  data        jsonb       not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  deleted     boolean     not null default false,
  updated_at  timestamptz not null default now(),
  rev         bigint      not null default nextval('public.kobo_rev_seq'),
  created_at  timestamptz not null default now()
);

create index if not exists kobo_records_user_rev on public.kobo_records (user_id, rev);

comment on table public.kobo_records is 'マイアプリ工房：アプリ・改修アイデア・共通アイデア・受信箱・画像情報（kind で区別）';

-- 書きこみのたびに rev を進める。持ち主は変えられない。古い更新（updated_at が古い）は無視する。
create or replace function public.kobo_records_before_write()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    if new.user_id is distinct from old.user_id or new.kind is distinct from old.kind then
      raise exception 'kobo_records: user_id と kind は変更できません';
    end if;
    if new.updated_at < old.updated_at then
      return old; -- 後勝ち：古い更新は反映しない（rev も進めない）
    end if;
  end if;
  new.rev := nextval('public.kobo_rev_seq');
  return new;
end;
$$;

drop trigger if exists kobo_records_before_write on public.kobo_records;
create trigger kobo_records_before_write
  before insert or update on public.kobo_records
  for each row execute function public.kobo_records_before_write();

-- RLS：本人の行だけ
alter table public.kobo_records enable row level security;
alter table public.kobo_records force row level security;

drop policy if exists kobo_records_select on public.kobo_records;
drop policy if exists kobo_records_insert on public.kobo_records;
drop policy if exists kobo_records_update on public.kobo_records;
drop policy if exists kobo_records_delete on public.kobo_records;

create policy kobo_records_select on public.kobo_records
  for select to authenticated using (user_id = (select auth.uid()));
create policy kobo_records_insert on public.kobo_records
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy kobo_records_update on public.kobo_records
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy kobo_records_delete on public.kobo_records
  for delete to authenticated using (user_id = (select auth.uid()));

-- 未ログイン（anon）には何も許可しない
revoke all on public.kobo_records from anon;
grant select, insert, update, delete on public.kobo_records to authenticated;
grant usage, select on sequence public.kobo_rev_seq to authenticated;

-- 画像：非公開のバケット。パスは「ユーザーID/画像ID」
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kobo-images', 'kobo-images', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists kobo_images_select on storage.objects;
drop policy if exists kobo_images_insert on storage.objects;
drop policy if exists kobo_images_update on storage.objects;
drop policy if exists kobo_images_delete on storage.objects;

create policy kobo_images_select on storage.objects
  for select to authenticated
  using (bucket_id = 'kobo-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy kobo_images_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'kobo-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy kobo_images_update on storage.objects
  for update to authenticated
  using (bucket_id = 'kobo-images' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'kobo-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy kobo_images_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'kobo-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
