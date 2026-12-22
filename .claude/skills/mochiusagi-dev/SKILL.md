---
name: mochiusagi-dev
description: もちうさぎゲーム（このリポジトリ）でゲーム・アプリを新しく作る、または直すときの共通ルール。フォルダの切り方、ブランチ→PR→マージの流れ、トップページ（index.html）へのカード追加、GitHub Pages での公開、この Windows PC 特有の注意（スマートアプリコントロール・WSL・PowerShell）をまとめる。子ども向けアプリの文字（小2までの漢字）の基本ルールも含む。3DS 作品は 3ds-citro2d / 3ds-lovepotion、Web 作品は web-game-pwa も併せて読む。
---

# もちうさぎゲーム：開発の共通ルール

## リポジトリの形

- 1作品＝リポジトリ直下の1フォルダ（例：`choco/`、`golf/`、`ryouri3ds/`）。**ほかの作品のフォルダには手を加えない**（同名の Web 版と 3DS 版も別作品：`fishing/` と `fishing3ds/` など）。
- GitHub Pages は `main` の `/ (root)` をそのまま配信する。公開 URL は `https://torubd1-arch.github.io/mochiusagi/<フォルダ>/`。
- トップページ `index.html` に作品ごとのカード（`<a href="<フォルダ>/index.html" class="card c-<名前>">` に絵文字アイコン・バッジ・日本語名・英名・説明）を並べている。Web で遊べる作品を新しく作ったらカードを足す（色は `.c-<名前>` のスタイルも追加）。3DS 作品はカードを置かない。
- 各作品に `README.md`（遊び方・操作・ビルド/テスト方法・ファイル構成・未確認の点）を置く。文章・コメントは日本語。

## 子ども向けアプリの文字（基本ルール）

子ども向けのゲーム・アプリでは、**画面に出る文字は小学2年生までに習う漢字で書く**。利用者が決めた、すべての子ども向け作品の基本ルール。

- 小1・小2で習う漢字は使う（例：時計・時間・長さ・同じ・答え・正しい・多い・少ない・前・後・今・何・分・回・読む・書く・入る・見る・考える）。全部ひらがなにはしない。
- 小3以上で習う漢字はひらがなにする（例：正かい・びょう・ちょうせん・ぼうけん・たんい・ふくしゅう・せってい・始まる→はじまる）。
- 単語の切れ目にスペースを入れて読みやすくする（例：「よく 見てから 答えよう」）。
- 解説やメッセージは短くする。1〜2行が目安。長い文は読んでもらえない。
- 対象年齢がちがう作品では、その学年に合わせる。迷ったら利用者に確認する。保護者向けの画面と README はふつうの漢字でよい。

## 作業の流れ

1. `main` を最新にして、作品ごとのブランチを切る（`feature/<作品>-<内容>`、修正は `fix/...`）。マージ済みのブランチは使い回さない。
2. 作る → テスト → 見た目の確認（Web はブラウザ、3DS は PC プレビュー）。
3. コミットしてプッシュし、利用者に報告する。**PR 作成・マージは利用者が「PRを作って」「マージして」と言ってから**行う（`gh pr create` / `gh pr merge <番号> --merge`）。
4. マージ後、Pages の反映を待って公開 URL を伝える。

コミットメッセージは「<作品名>：<変更内容>」の日本語（例：`わくわく！ほいくえん3DS：タイトル画面の絵を変更`）。

## 報告のしかた

- 先に「何を変えたか」と「テスト・確認の結果（件数）」を書く。実機で未確認のことは未確認とはっきり書く。
- 利用者は細部の検証をしない方針のことが多い。迷う仕様は小さければ自分で決めて README に書き、大きな仕様変更だけ確認する。

## この PC（Windows 11）の注意

- **スマートアプリコントロール**が devkitPro の `arm-none-eabi-gcc.exe`、Supabase CLI、rollup のネイティブ版などを止める。設定は変えず、**WSL の Ubuntu（`wsl -d Ubuntu -u root`）で実行**する。Ubuntu には devkitPro（3ds-dev）・gcc・lua5.1・zip・python3 を導入済み。
- PowerShell 5.1：`&&` は使えない（`; if ($?) {...}`）。日本語や複雑な引数を `wsl` や `python` に直接渡すと壊れるので、処理はスクリプトファイルにして渡す。
- Git Bash から `wsl` にパスを渡すと `/mnt/c` が `C:/Program Files/Git/mnt/c` に化ける → `MSYS_NO_PATHCONV=1` を付ける。
- Python で `open(...,'w')` するとシェルスクリプトが CRLF になり壊れる → `newline=''` で書くか LF に直す。
- Pillow は素の Windows Python に無い。プレビュー描画などはスクラッチパッドに venv を作って入れる。
- PC 版 LÖVE やダウンロードした exe の実行は許可されない前提で、確認手段を用意する（3DS は PC プレビュー方式）。

## 作品の種類ごとの手順

| 種類 | 例 | 読むスキル |
|---|---|---|
| ブラウザで遊ぶ HTML/JS のゲーム・PWA アプリ | choco, fishing, golf, molkky, jinsei, taskkun | `web-game-pwa` |
| 3DS 自作ソフト（C + libctru + citro2d） | choco3ds, fishing3ds | `3ds-citro2d` |
| 3DS 自作ソフト（LÖVE Potion 3.0.2 / Lua） | ryouri3ds, hoikuen3ds | `3ds-lovepotion` |
| React + Vite ＋オンライン（Supabase） | worlddata, appkobo | 各フォルダの `README.md` と下記 |
| React + Vite の子ども向け PWA | tanidash | `tanidash/README.md` と下記 |

### worlddata（React + Vite + Supabase）の要点

- ビルド出力は `worlddata/app/`（Pages で配信）。Smart App Control 対策で `package.json` の overrides で `@rollup/wasm-node` を使う。
- Supabase CLI は WSL の `~/supabase`（Linux 版）で実行し、本番デプロイは利用者が操作する。`core.ts` を変えたら `npm run online:build` で `core.js` を作り直してから再デプロイ。
- postgres.js で jsonb を渡すときは `$n::text::jsonb`（`$n::jsonb` だと二重エンコード）。
- 公開してよい publishable key 以外の秘密情報（service role key など）はコミットしない。

### appkobo（マイアプリ工房）の要点

- 利用者 本人専用の「自作アプリとアイデアの管理」Web アプリ（大人向け。漢字ルールの対象外）。React 19 + Vite、ハッシュルーター、ビルド出力は `appkobo/app/`。トップページにカードあり。
- データ：端末の IndexedDB（アカウントごと）＋送信待ち（outbox）→ Supabase の `kobo_records` 1テーブル（RLS で本人だけ）と非公開バケット `kobo-images`。SQL は `appkobo/supabase/migrations/`。
- **Supabase なしの「この端末だけ」モード**で使える。接続先は ⚙️設定で Project URL と Publishable key を入れる（`localStorage` の `appkobo.supa`）。あとでログインすると「アカウントへ移す」で端末だけのデータ（画像も）を移せる（E2E あり）。
- `sb_secret_` や service_role の鍵は `saveConfig` がはじく。フロントに入れてよいのは publishable / anon key だけ。秘密の鍵はコミットしない。
- テスト：`npm test`（単体）、`npm run test:db`（RLS）、`npm run test:e2e`（PC と iPhone サイズ）。db と e2e は `scripts/devstack.mjs` が本物の PostgreSQL 16 ＋ PostgREST ＋テスト用の認証・ストレージを 127.0.0.1:54321 に立てる（Linux 前提。この PC では WSL で動かす）。
- 本番の Supabase は **worlddata のプロジェクトに相乗り**（無料枠の節約）。worlddata は匿名ログインを使うので「Allow new users to sign up」は**オフにしない**（匿名ログインも止まる）。他人の登録は Auth フック `public.kobo_before_user_created`（`appkobo/supabase/hooks/`、本人のメール以外を 403）で防いでいる。Site URL は appkobo の公開 URL。認証の設定を変えるときは worlddata の対戦（ルーム作成）が動くかも確かめる。
- 外部の生成 AI API は呼ばない（Claude Code 向け指示文はテンプレート）。
- この Windows PC の WSL には node と PostgreSQL 16 が入っていないため、`test:db`・`test:e2e` は今のところクラウドの Claude Code でしか動かしていない。

### tanidash（たんいダッシュ！）の要点

- 小2向けの単位（かさ・時計・長さ）ゲーム。小2までの漢字＋ふりがな（`src/furi/furi.ts`。画面の漢字に読みがあるかを単体テストが確かめる）。
- まちがえたときの解説と「まなぶ」画面のレッスンを **VOICEVOX:ずんだもん** の声で読む。音声はアプリ内で合成せず、前もって作った `public/voice/<id>.m4a`。文を変えたら VOICEVOX ENGINE を起動して `npm run voice`（ffmpeg が必要）。声がそろっているかは単体テストが確かめる。
- 「まなぶ」（`src/learn/lessons.ts`、`src/screens/Learn.tsx`）：水のかさ4・時計3・長さ3のレッスン。子どもは学校図書（学図）の教科書を使っている。教科書の流れとはまだ照らし合わせていない（ページの写真をもらえたら合わせる）。今後、時計・長さのレッスンも足せる形。
- テスト：`npm test`、`npm run build && npm run test:e2e`（iPad 横・縦）。

## いまの状況（2026-12-21 時点。クラウドの Claude Code から引き継ぎ）

- マイアプリ工房：PR #71・#72 でマージ済み。2026-12-21 に本番の Supabase（worlddata と相乗り）につないで、PC と iPhone の同期まで確認。画像の同期と iPad 実機はまだ。
- たんいダッシュ：PR #71（解説の声）・#73（まなぶ）でマージ済み。iPad 実機での確認（声・注ぐアニメーション）がまだ。教科書の写真待ち。
