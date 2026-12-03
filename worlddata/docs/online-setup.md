# オンライン対戦（Ver.2）のセットアップ手順

オンライン対戦は、サーバーとして **Supabase（無料プラン）** を使います。
ゲーム本体（画像・効果音・図鑑のデータ）はこれまでどおり GitHub Pages から配信し、Supabase にはオンライン対戦に必要な情報だけを保存します。

Supabase の設定が終わるまでは、メニューの「オンライン対戦」は「準備中」と表示されるだけで、ほかの機能はこれまでどおり遊べます。

---

## 利用者が行う作業（Supabase の画面操作）

所要時間は 15〜20 分ほどです。**お金はかかりません**（無料プランのままで使えます。有料プランへの切り替えは不要です）。

### 1. アカウントとプロジェクトを作る

1. <https://supabase.com/> を開き、右上の **Start your project** を押します。
2. **Continue with GitHub** を選ぶと、GitHub アカウントでそのまま登録できます（メールアドレスでも登録できます）。
3. 最初に「組織（Organization）」の作成画面が出たら、名前は自由（例：`mochiusagi`）、プランは **Free - $0/month** を選んで **Create organization** を押します。
4. **New project** の画面で次のように入力し、**Create new project** を押します。
   - **Project name**：`world-data-battle`（自由）
   - **Database Password**：**Generate a password** を押して自動生成 → 念のためパスワード管理アプリなどに保存（ゲームの設定には使いません。**誰にも送らないでください**）
   - **Region**：**Northeast Asia (Tokyo)**
5. 作成完了まで1〜2分待ちます。

### 2. 匿名ログインを有効にする（会員登録なしで遊べるようにする）

1. 左のメニューで **Authentication**（人の形のアイコン）を開きます。
2. **Sign In / Providers**（画面によっては **Providers**）を開きます。
3. **Allow anonymous sign-ins**（匿名サインインを許可）を **ON** にして、**Save** を押します。
4. （そのままでよい）同じ Authentication の **Rate Limits** に「匿名サインインは1つの接続元から1時間30回まで」という制限があります。乱用対策なので、初期値のままにしてください。

### 3. Realtime を「参加者だけ」に制限する

1. 左のメニューで **Realtime** を開き、**Settings** を開きます。
2. **Allow public access**（公開アクセスを許可）を **OFF** にして **Save** を押します。
   - これで、ルームの通知チャンネルには、そのルームの参加者しか接続できなくなります。

### 4. データベースを作る（SQL を1回実行する）

1. 左のメニューで **SQL Editor** を開き、**New query**（＋）を押します。
2. このリポジトリの `worlddata/supabase/migrations/20261202000000_wdb_online.sql` の中身を**すべて**コピーして貼り付けます。
3. 右下の **Run** を押します。「Success. No rows returned」と出れば完了です。
   - 「pg_cron を有効にできませんでした」という NOTICE が出ても問題ありません（その場合は、ルームの作成時にも古いルームを自動で掃除します）。
4. 左のメニューの **Table Editor** に `wdb_rooms` などのテーブルが並んでいれば成功です。各テーブルに **RLS enabled** と表示されていることも確認してください。

### 5. 接続情報（公開してよい2つの値）を伝える

1. 左下の歯車 **Project Settings** を開きます。
2. **Data API**（または **API**）を開き、**Project URL**（`https://xxxxxxxx.supabase.co`）をコピーします。
3. **API Keys** を開き、**Publishable key**（`sb_publishable_` で始まる値）をコピーします。
   - 画面に Publishable key が無い古いプロジェクトでは、**Legacy API Keys** の `anon` `public` キーを使います。
4. この2つの値を Claude に伝えてください（チャットに貼り付けて大丈夫です）。
   - この2つは、もともとブラウザに公開される前提の値です。
   - **`service_role` キー・`sb_secret_` で始まる秘密鍵・データベースのパスワードは、絶対に貼り付けないでください。** オンライン対戦の設定には使いません。

### 6. サーバー処理（Edge Function）をアップロードする

コマンドを使う作業です。Claude に「Supabase にデプロイして」と頼めば、次の手順を代わりに実行します。途中でブラウザのログイン画面が開くので、**利用者は Supabase へのログインと「Authorize」だけ**を行ってください。

```bash
cd worlddata
npx supabase login                                   # ブラウザが開く → Authorize を押す
npx supabase link --project-ref <Project URL の xxxxxxxx の部分>
npx supabase functions deploy wdb-online
```

- Docker が無いことを理由にエラーになった場合は、`--use-api` を付けて再実行します（CLI の版によってオプション名が違うため、実行時に `npx supabase functions deploy --help` で確認します）。
- デプロイ後、Supabase の画面の **Edge Functions** に `wdb-online` が表示されます。
- 任意：**Edge Functions → Secrets** で `WDB_ALLOWED_ORIGINS` に `https://torubd1-arch.github.io` を設定すると、ほかのサイトから呼び出せなくなります（設定しなくても、呼び出しには匿名ログインのトークンが必要です）。

### 7. ゲームを作り直して公開する（Claude が行う作業）

1. `worlddata/.env.production` に、手順5の2つの値を書きます（`.env.example` を参照）。
2. `npm run build` でビルドし、`npm test`・`npm run test:e2e`・`npm run test:online` を実行します。
3. 利用者の指示があればコミットとマージを行い、GitHub Pages で公開します。
4. 2台の端末で、実際にルームを作って対戦できるか確認します。

---

## 仕組み（開発者向け）

```
ブラウザ（GitHub Pages）
 ├─ 匿名ログイン（Supabase Auth）…… 端末に保存され、再読み込みしても同じプレイヤーとして復帰
 ├─ 操作（作成・参加・選抜・カード提出・次へ・降参・再戦）
 │     → Edge Function `wdb-online` → Postgres（1操作＝1トランザクション、ルームの行を FOR UPDATE でロック）
 ├─ 自分用の表示データを読む：テーブル `wdb_views`（RLS で本人の行だけ読める）
 └─ 変更通知と在席状況：Realtime の非公開チャンネル `wdb:<ルームID>`（RLS で参加者だけ）
```

| テーブル | 内容 | クライアントから |
|---|---|---|
| `wdb_rooms` | ルームコード・作成者・モード・進行状態・ラウンド・お題・データ版・日時・有効期限 | 参加者だけ読める |
| `wdb_players` | 席・名前・準備状態・勝利数・再戦希望・最終通信時刻 | 参加者だけ読める |
| `wdb_hands` | 初期配布10枚・選抜7枚・残り手札・確定カード | **本人の行だけ**読める |
| `wdb_round_results` | 公開済みのラウンド結果（お題・両者のカード・数値・勝者） | 参加者だけ読める |
| `wdb_views` | 各プレイヤーに見せてよい情報（サーバーが作る） | **本人の行だけ**読める |
| `wdb_private_state` | 対戦の内部状態（乱数シード・両者の手札・値のスナップショット） | 読めない |
| `wdb_rate_limits` | 頻度制限のカウンター | 読めない |

- **書き込みはすべてサーバー（Edge Function）だけ**です。クライアントには INSERT/UPDATE/DELETE の権限がありません。
- **相手の未公開カードは送りません**。`wdb_views` は既存の `getPlayerView()`（相手の手札・選抜・公開前のカードを含まない）から作るので、画面で隠すだけでなく通信データにも含まれません。
- **勝敗判定**：お題の決定・カード配布・選抜の検証・使用済みカードの再利用防止・勝敗判定は、既存のゲームエンジン（`src/game/battle/`）をサーバー上でそのまま動かして行います。クライアントから送るのは「どのカードを出すか」だけで、数値は受け取りません。
- **同時操作・二重送信**：ルームの行をロックして1操作ずつ処理します。同じ内容の再送は成功として扱い、違う内容の再送や古い画面からの操作は拒否します。
- **統計データ**：サーバーは公開中のゲームと同じ `data/*.json`（`WDB_DATA_BASE_URL`。既定は GitHub Pages）を読みます。対戦開始時に、お題の値をスナップショットとして保存し、データ版を固定するので、対戦中にデータを更新しても判定は変わりません。これまでどおり `npm run data` → ビルド → 公開すれば、サーバーも10分以内に新しいデータを使い始めます。
- **頻度制限**：全操作1分120回／ルーム作成10分10回／ルーム参加10分15回（同じ接続元から60回）。ルームコードの総当たりを防ぎます。匿名ログイン自体にも Supabase の制限（1時間30回）があります。
- **切断と復帰**：画面が前面に戻ったとき・ネットが戻ったときに自動で再接続し、最新の状態を取り直します。在席は30秒ごとにサーバーへ知らせ、最後の通信から5分たつと、残ったプレイヤーが対戦を終了できます（`end_reason = 'disconnect'`。降参は `'resign'` と区別）。
- **ルームの削除**：最後の操作から24時間で期限切れになり、pg_cron（1時間ごと）とルーム作成時の掃除で削除します。

### 無料プランでの目安

| 項目 | 無料枠 | この機能での使い方 |
|---|---|---|
| Edge Function | 月50万回 | 1試合あたり約40回＋在席連絡（30秒に1回） |
| Realtime | 同時200接続・月200万メッセージ | 1人1接続。通知は「変更あり」だけ |
| データベース | 500MB | 1ルーム数十KB。24時間で削除 |

無料プランのプロジェクトは、**1週間使われないと一時停止**します。停止したときは、Supabase の画面でプロジェクトを開き **Restore project** を押すと再開できます。

### 開発・テスト用コマンド

```bash
npm run online:build   # サーバー処理を supabase/functions/wdb-online/core.js にまとめる（Edge Function に同梱）
npm run online:dev     # ローカル疑似サーバー（http://localhost:54399）を起動
npm run test:online    # 2つの独立したブラウザ（スマホ＋PC）でオンライン対戦の E2E テスト
npm run online:smoke   # Edge Function の DB 部分を Deno＋postgres.js で動かして対戦を1回通す
npm run online:live-check  # 本番の Supabase に API で対戦を1回通し、RLS・Realtime の制限も確かめる
npm run online:live-e2e    # 本番設定でビルドした app/ を2つのブラウザで動かして対戦する（先に npm run build）
npm run online:check   # Edge Function の型チェック（Deno）
```

- ローカル疑似サーバーは、本番と同じサーバー処理（`src/online/server/core.ts`）と同じ SQL（`supabase/migrations/`）を、PGlite（WebAssembly 版 Postgres）で動かします。Supabase の auth / realtime は最小限の代用です。
- 疑似サーバーにつなぐゲームは `.env.online-e2e`（`VITE_ONLINE_LOCAL_URL`）でビルドします。
- `src/online/server/core.ts` を変更したら `npm run online:build` で `core.js` を作り直し、もう一度デプロイしてください。
