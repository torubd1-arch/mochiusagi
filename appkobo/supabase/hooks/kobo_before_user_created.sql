-- マイアプリ工房：メールで アカウントを作れるのは 本人だけにする（Supabase の Auth フック「Before User Created」）
--
-- 使う場面
--   ほかの アプリ（worlddata のオンライン対戦など）と Supabase の プロジェクトを 相乗りしていて、
--   匿名ログインを 使っているため「Allow new users to sign up」を オフに できないとき。
--   （オフにすると 匿名ログインも 止まる）
--
-- 使い方
--   1. 下の 'you@example.com' を 自分の メールアドレス（小文字）に 書きかえて、SQL Editor で 実行する。
--      ※ 書きかえた ファイルは コミットしない（メールアドレスを 公開しない）。
--   2. Authentication → Hooks → Add hook → Before User Created
--      → Postgres / スキーマ public / 関数 kobo_before_user_created を 選んで 保存する。
--   3. 別の アドレスで「はじめて使う」を ためし、
--      「このアドレスでは アカウントを作れません（本人専用）」と 出ることを 確かめる。
--   止めたいときは Hooks の 画面で フックを オフにする（関数は 残しても 害は ない）。

create or replace function public.kobo_before_user_created(event jsonb)
returns jsonb
language plpgsql
as $$
declare
  u jsonb := event -> 'user';
  mail text := lower(coalesce(u ->> 'email', ''));
begin
  -- 匿名ユーザー（メールなし）は 許可（相乗りしている ほかの アプリ用）
  if coalesce((u ->> 'is_anonymous')::boolean, false) or mail = '' then
    return '{}'::jsonb;
  end if;
  -- 許可する メールアドレス（小文字で 書く）
  if mail = 'you@example.com' then
    return '{}'::jsonb;
  end if;
  -- この 文言は アプリの authMessage が 見分けている（変えるなら そちらも 変える）
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'このアドレスでは登録できません'));
end;
$$;

grant execute on function public.kobo_before_user_created(jsonb) to supabase_auth_admin;
revoke execute on function public.kobo_before_user_created(jsonb) from authenticated, anon, public;
