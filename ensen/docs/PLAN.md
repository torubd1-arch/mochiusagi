# 開発計画・技術構成・画面構成

指示書「沿線戦国史 Webサイト開発指示書」を分析し、次の方針で作りました（サイト名は「ぶらり沿線戦国史」）。

## 方針の要点

| 指示書の要求 | 採用したやり方 |
|---|---|
| GitHub Pages・月額無料・静的 | Node.js の自作ジェネレーター（依存パッケージなし）で HTML を作り、`site/` をコミット |
| データと表示の分離・手書き HTML 禁止 | `data/*.json`（1件1ファイル）→ `scripts/lib/pages.mjs` が全ページを生成 |
| 全国へ拡張できる | 駅・路線・武将などを独立したデータにし、関係（relations）で多対多につなぐ |
| 閲覧時に生成 AI を呼ばない | ページも検索索引も事前生成。ブラウザでは静的 JSON を読むだけ |
| 不必要に複雑にしない | フレームワーク・ビルドツール不使用。Node 標準機能と素の JavaScript だけ |
| 信頼性を最優先 | 出典必須・確認済み出典だけ公開・伝承/諸説/推測の表示・review→承認→公開を検証スクリプトで強制 |
| スマホ重視 | スマホを先に設計（16px 以上の文字、44px 前後のタップ領域、横スクロールなし）。Playwright で表示を確認 |

## 技術構成

- 生成：Node.js 20 以上（`node:fs` と `node:test` のみ）
- 画面：HTML + CSS + 素の JavaScript（ES5 相当、古いスマホでも動く）
- 地図：Leaflet 1.9.4（npm から取得して `assets/vendor/leaflet/` に同梱、BSD-2-Clause）＋ 地理院タイル（国土地理院、出典表示）
- 検索：ビルド時に索引 JSON を作り、ブラウザで部分一致検索（ひらがな・カタカナ・全角半角を同一視）。データが増えたら索引を種類別に分割できる構造
- 訪問記録：localStorage（端末内のみ）＋ JSON 書き出し・読み込み
- テスト：`node --test`（検証・生成・公開範囲・無害化・リンク切れ・承認処理）

## フォルダ構成

```
ensen/
  data/            歴史データ（1件1ファイル）と meta/（都道府県・公開URL・勢力図の年代）
  scripts/         build / validate / status / new / approve / import-stations / check-links / serve
    lib/           data（読み込み）schema（定義）validate（検証）model（関係の計算）html（部品）pages（各ページ）build（全体）
  assets/          css / js / img / vendor（Leaflet）
  tests/           自動テストと fixtures/（架空の見本データ）
  research/notes/  調査メモ（再利用・再開用。サイトには出さない）
  docs/            計画・スキーマ・手順書
  site/            公開用に生成したサイト（GitHub Pages で配信）
  .preview/        レビュー用（レビュー待ちを含む。コミットしない）
```

## 画面構成（13種＋α）

| # | ページ | ファイル |
|---|---|---|
| 1 | トップ | index.html |
| 2 | 都道府県一覧・都道府県別 | prefectures.html, pref/<id>.html |
| 3 | 鉄道会社・路線一覧 | lines.html |
| 4 | 路線別駅一覧（路線図） | line/<id>.html |
| 5 | 駅別戦国史（最重要） | station/<id>.html |
| 6 | 武将一覧・詳細（足跡・能力値） | warlords.html, warlord/<id>.html |
| 7 | 城一覧・詳細 | castles.html, castle/<id>.html |
| 8 | 合戦一覧・詳細（関連駅） | battles.html, battle/<id>.html |
| 9 | 寺社・歴史スポット | spots.html, spot/<id>.html |
| 10 | 戦国時代の勢力図 | map.html |
| 11 | 歴史スポット訪問記録 | visits.html |
| 12 | 歴史の意外な事実 | facts.html |
| 13 | 横断検索 | search.html |
| ＋ | このサイトについて（編集方針）・404 | about.html, 404.html |

## フェーズと現状

進み具合は [../PROGRESS.md](../PROGRESS.md) にまとめています。
