# GitHub Pages 公開手順書

このリポジトリ（mochiusagi）は、ルートに `.nojekyll` と作品一覧の `index.html` があり、GitHub Pages でリポジトリ全体を公開する構成です（Settings → Pages の設定は公開前に確認してください）。
ぶらり沿線戦国史は、作ったサイトを `ensen/site/` に置いてコミットするだけで公開されます。月額費用はかかりません。

公開 URL：`https://torubd1-arch.github.io/mochiusagi/ensen/site/`
（`data/meta/site.json` の `base_url` と同じにしておくと、`sitemap.xml` が正しく作られます）

## 手順

```
cd ensen
npm run validate     # エラー 0 件
npm test             # すべて成功
npm run build        # site/ を作り直す（published だけ）
npm run check-links  # リンク切れ 0 件
git add -A . && git commit -m "沿線戦国史：〇〇駅を追加" && git push
```

`main` ブランチに入ると、数分で公開サイトに反映されます。

## Cloudflare Pages（プレビュー）

`npm run build:cloudflare` で、同じ内容を Cloudflare Pages 用に `dist/` へ作ります（コミットしない）。`site/` は変わりません。

- リンクは拡張子なし（Cloudflare が `/x.html` を `/x` へ転送するため）。
- `_headers` で `*.pages.dev` を検索結果に出さない設定にします。
- canonical は `base_url` のまま。`base_url` が GitHub Pages 以外なら、canonical・sitemap も拡張子なしになります。

Cloudflare の設定：

| 項目 | 値 |
|---|---|
| Production branch | `main` |
| Framework preset | None |
| Root directory | `ensen` |
| Build command | `npm run build:cloudflare` |
| Build output directory | `dist` |
| Build watch paths（Include） | `ensen/*` |

**GitHub Pages の設定（Settings → Pages）には独自ドメインを入れないでください。** このリポジトリの全アプリの URL が変わります。

## 注意

- `.preview/`（レビュー待ちを含む）は `.gitignore` で除外しています。公開しないでください。
- Pages の設定（Settings → Pages）が「Deploy from a branch」「main / (root)」なら、追加の設定は不要です。
- 独自ドメインを使う場合や、別リポジトリに分ける場合は、`site.json` の `base_url` を変えてから build します。
- 検索エンジン向け：title・description・canonical・OGP・パンくずの構造化データ・`sitemap.xml`（更新日つき）は build のたびに自動で作られます。未調査の駅・検索・訪問記録・404 は noindex で、sitemap にも入りません。駅を調査して公開すると自動で外れます。
- `robots.txt` も作りますが、検索エンジンが読むのはドメイン直下だけなので、効くのは独自ドメインへ移ってからです。
- Search Console・GA4・問い合わせフォームの設定は `docs/DEVELOPMENT.md` を見てください。
