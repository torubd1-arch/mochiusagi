# ぶらり沿線戦国史 開発方針

最終更新：2026-12-29

## 方針

- 歴史情報は無料で公開する。
- 史実の正確性と、地域ごとの独自の解説を大切にする。書き方のルールは [CLAUDE.md](../CLAUDE.md)。
- 今の開発の形（JSON のデータ → 静的ページの自動生成 → GitHub から公開）を保つ。
- 個人運営でも続けられるように、点検や更新をできるだけ自動にする。

## このリポジトリに書かないもの

ここは公開リポジトリ。次のものは、ファイルにもコミットメッセージにも PR の文にも書かない。事業に関する文書は非公開の場所で管理する。

- 事業・収入・集客・取引に関する計画、目標、実績の数字
- 取得前のドメイン名、契約や申し込みの状況
- 鍵・パスワード・管理画面の URL・個人情報

`npm test` が文書に事業計画の言葉が入っていないかを調べる（`tests/public-docs.test.mjs`）。コミットメッセージと PR の文は、書く前に自分で確かめる。

## 実装済み

| 項目 | 内容 |
|---|---|
| 検索エンジン向けの情報 | title・description・canonical・OGP・パンくずの構造化データ・更新日つき `sitemap.xml`・`robots.txt` を build のたびに自動生成 |
| 内容の薄いページ | 未調査の駅・検索・404 は noindex。駅を調査して公開すると自動で外れる |
| 内部リンク | 駅ページに近くの駅を表示。長い一覧は折りたたむ |
| 編集方針・プライバシーポリシー | `about.html` `privacy.html`。使っているサービスに合わせて文が変わる |
| 外部サービスの受け口 | `data/meta/site.json` に値を入れたときだけ動く（下の表） |
| トップページ | `scripts/lib/home.mjs`・`assets/css/home.css`。見本は `design/top-a/`。路線図・勢力図の小さな絵、収録数、「今日の一駅」はデータから自動で作る。見出しの言葉を変えたら `scripts/make-font.py` で字を作り直す |
| ヘッダーとメニュー | 全ページ共通。項目は `scripts/lib/header.mjs` の `MENU` だけを直す |
| 路線図（古地図風） | 見本と指示は `design/rail-b/`（サイトには配らない）。描画は `assets/js/route-map.js`、駅と路線は `route-map.json`、地形・城・史跡・旧国名は `route-map-base.json`（どちらも `scripts/lib/build.mjs` が作る）。和紙の背景は `assets/img/washi.webp`。訪問の記録など、個人の記録を残す機能は入れない |
| 路線図の地形 | `data/meta/terrain.json`。`scripts/make-terrain.py` で作り直す。路線が東経132〜138度の外へのびたら範囲を広げる |
| 路線図に出す城・史跡 | `notes` の「座標」「位置」の文から、確かさを4つに分ける（`scripts/lib/place.mjs`：確認済み／根拠の記録なし／だいたいの位置／未確認）。あとの2つは図に出さず、駅のカードに名前だけ出す。位置を確かめたら `notes` に根拠を書くと出る。この文は城・史跡のページの「位置の確かさ」にもそのまま出る |
| 駅と史跡の強調（金色） | 駅の記事の中で取り上げた城・史跡だけ（`model.toldPlaces`）。関係の `nearby` は「近い」だけなので、強調には使わない。史跡の説明・武将・駅・直線距離は `route-map-spots.json` に入る |
| 路線図の主な町 | 県庁のある市（`data/meta/prefectures.json` の `capital`）と、収録駅が12以上の市。`build.mjs` の `routeCities` が自動で選ぶ |
| 路線図の全画面 | `route-map.js` の `setFull`。ブラウザの全画面が使えない iPhone でも、CSS（`.rm-app.is-full`）で画面いっぱいにする |
| 勢力図の色の広がり | `assets/js/aura.js`。半径（km）・濃さ・うすくなり方・替わる速さは `assets/js/faction-rules.js` の `AURA` で変える。勢力図のページとトップの小さな絵の両方に効く |
| 勢力図の小さな絵 | 勢力図のページと同じデータと決まり（`assets/js/faction-rules.js`）から、作るたびに描き直す。海岸線と湖は `data/meta/coastline.json` |
| 点検 | `check-sites`（月1回）、`check-sources`（出典のリンク切れ）、`check-history`（年代などの矛盾） |

### `data/meta/site.json`

| 項目 | 入れる値 |
|---|---|
| `base_url` | 公開 URL（末尾は `/`） |
| `search_console_verification` | Search Console の確認タグの `content` の値 |
| `ga4_id` | `G-` で始まる測定ID |
| `contact_form_url` | 問い合わせフォームの URL |
| `report_form_url` | 誤り報告フォームの URL。`{title}` `{url}` がそのページの内容に置きかわる |

## これからの開発

- 問い合わせと、記事ごとの誤り報告の受付
- 特集記事の追加（仕組みは `data/features/`。「荒木村重ゆかりの地を巡る」「大坂の陣の舞台を歩く」「石山合戦と本願寺の足あと」「本能寺の変と山崎の戦い」「応仁の乱を歩く」「明智光秀と坂本・比叡山を歩く」を公開済み）
- 未調査の駅の調査、路線と史跡の追加
