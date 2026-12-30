# コンテンツ追加手順書

人が手で追加する場合も、Claude Code に頼む場合も同じ手順です。調査の方法は [RESEARCH_GUIDE.md](RESEARCH_GUIDE.md) を見てください。

## 駅・路線を追加する

1. `data/railway_lines/<路線id>.json` を作る（`stations` は実際の駅順）。
2. 駅ごとに `data/stations/<会社>-<駅名ローマ字>.json` を作る（`status: "unresearched"`）。乗換駅は既存の駅の `lines` に路線を足す。
3. 座標は国土数値情報（鉄道データ N02）から取り込むのが確実です：
   ```
   npm run import-stations -- --file N02-23_Station.geojson --company 阪急電鉄 --line 宝塚線 --line-id hankyu-takarazuka
   ```
   （データは https://nlftp.mlit.go.jp/ksj/ から。利用規約に従い出典が `coord_source` に入ります）
4. `npm run validate` → `npm run build`。未調査の駅も路線図に出ます（歴史は表示されません）。

## 歴史データを追加する

```
npm run new -- spot nakayama-dera 中山寺
npm run new -- source takarazuka-shishi 宝塚市史
```

1. ひな形を埋める（`docs/SCHEMA.md`）。新しい歴史データは `status: "review"`。
2. 駅との関係を `data/relations/` に書く。
3. `npm run validate`（エラー 0 件まで直す）→ `npm test` → `npm run preview` で見た目を確認。
4. 内容を確認したら公開：`npm run approve -- spot:nakayama-dera --by 名前` → `npm run build`。
5. `ensen/site/` を含めてコミット・プッシュ。

## 公開をやめる

項目の `status` を `review` などにもどして `npm run build`。ページは公開版から消えます（リンクも自動で外れます）。

## 画像を追加する

1. 画像を `assets/img/` に置く。
2. `data/images/<id>.json` に出典・権利者・ライセンスを書く。パブリックドメインや利用許諾のある画像を優先。
3. AI で作った想像図は `ai_generated: true` にし、説明に「AIによる想像図」と書く。

### 特集の画像（トップページ）

1. 横長（16:9、1200×675くらい）の画像を WebP にして、`assets/img/features/<特集のid>.webp` に置く（`jpg`・`png` も可。200KB くらいまで）。特集の id は `data/features/` のファイル名。
2. 上の2・3のとおり `data/images/feature-<特集のid>.json` に記録する。
3. `npm run build` で、トップページの特集カードに出る。設定やプログラムの変更はいらない。画像がない特集は、文字だけ（ほかの特集に画像があるときは、もようだけの枠）になる。
