# うんどうかい ダイスゲーム

サイコロをふって、運動会の 6 種目で「あかぐみ」と「しろぐみ」が戦うゲームです。
1 人で遊ぶときは CPU の「ロボくん」がしろぐみに入ります。2〜4 人なら、あか・しろに交互に分かれます。

- 遊ぶ: https://torubd1-arch.github.io/mochiusagi/undokai/
- 対象: 小学校低学年（画面の漢字は小 2 までに限定）

## ホーム画面に追加

- iPhone / iPad（Safari）: 共有ボタン →「ホーム画面に追加」
- Android（Chrome）: メニュー →「ホーム画面に追加」／「アプリをインストール」

Service Worker でオフラインでも遊べます。更新はアプリを開き直したときに取り込まれます（試合中はタイトルに戻るまで再読み込みしません）。

## 種目とルール

赤と白が交代でサイコロをふります。種目に勝つと点がもらえ、引き分けは半分ずつです（合計 70 点）。

| 種目 | 点 | ルール |
|---|---|---|
| かけっこ | 10 | 2 こふって進む（6 は 0）。1 回だけふり直しOK。20 マス先にゴール |
| 玉入れ | 10 | 6 こふって 1〜3 が入る。3 回のうち いちばん多い数 |
| しょうがいぶつ きょうそう | 10 | 2 こ合計が 目ひょう いじょうで クリア。ぞろ目は 2 つクリア |
| ボールなげ | 10 | 3 こ合計 × 3m。3 こ同じ目は 2 ばい。3 回のうち いちばん遠く |
| はばとび | 10 | 助走で 1 こずつふる（6 はファウル）。ジャンプは合計 × 20cm |
| リレー | 20 | 4 人で走る（アンカーは 3 こ）。6 は 0。1 回だけふり直しOK |

## 開発

```sh
npm test               # ロジック・漢字チェックのテスト（node --test）
npm run serve          # http://localhost:8080 で起動
node scripts/e2e.mjs   # Playwright で通し対戦（要 serve。Playwright は ../worlddata から借用）
```

ビルドはありません（素の HTML / CSS / ES モジュール）。

### ファイル構成

| パス | 役割 |
|---|---|
| `js/logic.js` | 純粋なゲームロジック（種目・得点・記録・バックアップ検証） |
| `js/store.js` | localStorage の読み書き |
| `js/app.js` | 画面・進行・CPU |
| `js/stage.js` | 種目ごとのえんしゅつ（SVG・Web Animations） |
| `js/dice.js` | 3D CSS サイコロ |
| `js/sound.js` | Web Audio の効果音・BGM |
| `sw.js` | オフライン用キャッシュ（`CACHE_VERSION` は package.json の version と合わせる） |
| `tests/` | `logic.test.js`（ルール・バランス）、`kanji.test.js`（小 2 までの漢字チェック） |

配信ファイルを変えたら `package.json` の version と `sw.js` の `CACHE_VERSION` を上げてください。

### 保存データ

| キー | 中身 |
|---|---|
| `undokai.records` | 種目ごとの自己ベスト、紅白の勝敗数、最近 30 試合 |
| `undokai.settings` | `{ muted }` |
| `undokai.names` | 前回の名前 |
| `undokai.match` | 試合のとちゅう（再開用） |
| `undokai_ranking_v1` | 旧版のランキング（読み取りのみ。きろく画面に表示） |

せってい画面から JSON でバックアップを書き出し・読み込みできます（`format: "undokai-backup"`, `version: 1`）。
