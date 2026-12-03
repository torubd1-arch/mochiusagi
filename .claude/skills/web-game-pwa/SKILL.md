---
name: web-game-pwa
description: もちうさぎ ゲームスのブラウザ向けゲーム・アプリ（HTML/CSS/JS、ビルド不要、GitHub Pages 配信、iPhone のホーム画面に追加できる PWA）を作る・直すときの手順。フォルダ構成、localStorage とバックアップ、Service Worker の CACHE_VERSION、node --test でのロジックテスト、ローカル確認、トップページへのカード追加をまとめる。golf・molkky・jinsei・taskkun・approach・distance・choco などが実例。
---

# Web ゲーム・アプリ（PWA）

実例：ゲームは `choco/`・`fishing/`・`decathlon/`・`undokai/`（1〜数ファイルの HTML/JS）、アプリは `golf/`・`molkky/`・`jinsei/`・`taskkun/`・`approach/`・`distance/`（PWA・テストあり）。新作は `golf/` を手本にするとよい。

## 構成の型（PWA）

```
<作品>/
  index.html  css/style.css
  js/logic.js   … 純粋ロジック（DOM に触れない。テスト対象）
  js/store.js   … localStorage の読み書き（キーは「<作品>.<項目>」）
  js/app.js     … 描画と操作
  sw.js  manifest.webmanifest  icons/（192・512・apple-touch-icon）
  tests/*.test.js  package.json  README.md
```

`package.json`（依存なし）：

```json
{ "type": "module", "private": true,
  "scripts": { "test": "node --test \"tests/*.test.js\"", "serve": "npx --yes http-server . -p 8080 -c-1" } }
```

## 守ること

- サーバー・ログイン無し。データは端末の localStorage。**JSON のバックアップ書き出し・読み込み**を設定画面に付ける（Safari とホーム画面アプリは保存先が別、アプリを消すとデータも消えるため）。読み込むデータは検証してから使う。
- **配信ファイルを変えたら `sw.js` の `CACHE_VERSION` を上げる**（上げないと利用者の端末に反映されない）。`package.json` の version と合わせる。install 時は `new Request(url, { cache: 'reload' })` で取り直し、`skipWaiting`。
- 新しいファイルを足したら `sw.js` の `ASSETS` にも足す。
- ES モジュールと Service Worker を使うので、確認は `npm run serve`（http://localhost:8080）で。`index.html` を直接開かない。
- スマホ（iPhone）で使う前提：横スクロールなし、タップしやすい大きさ、ホーム画面追加の手順を README に書く。
- 個人情報や外部への送信は入れない。

## テストと確認

1. `npm test`（Node 20 以上）でロジックのテスト。仕様の境界（上限・並び順・旧データの移行・不正な入力）を書く。
2. `npm run serve` でブラウザ表示を確認（スマホ幅も）。Playwright が使える環境ならスクリーンショットで確認してもよい。

## 公開

- `main` にマージすれば `https://torubd1-arch.github.io/mochiusagi/<フォルダ>/` に反映される。
- 新作はトップページ `index.html` にカードを追加（`mochiusagi-dev` スキル参照）。
- README に起動方法・Pages の URL・ホーム画面への追加・データ形式・構成を書く。
