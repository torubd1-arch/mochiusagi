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

## 注意

- `.preview/`（レビュー待ちを含む）は `.gitignore` で除外しています。公開しないでください。
- Pages の設定（Settings → Pages）が「Deploy from a branch」「main / (root)」なら、追加の設定は不要です。
- 独自ドメインを使う場合や、別リポジトリに分ける場合は、`site.json` の `base_url` を変えてから build します。
- 検索エンジン向け：各ページに title・description・OGP、`site/sitemap.xml` があります。Google Search Console に sitemap を登録すると早く見つけてもらえます（任意）。
