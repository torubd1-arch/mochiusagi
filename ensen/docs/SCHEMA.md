# データスキーマ定義

すべてのデータは `data/<種類>/<id>.json` に1件1ファイルで置きます。定義の本体は `scripts/lib/schema.mjs`、検証は `scripts/lib/validate.mjs` です。

## 共通

| 項目 | 内容 |
|---|---|
| `id` | 半角英小文字・数字・ハイフン。ファイル名と同じ |
| `status` | `unresearched`（未調査）/ `draft`（下書き）/ `review`（レビュー待ち）/ `published`（公開） |
| `updated` | 最終更新日 `YYYY-MM-DD` |
| `notes` | 内部メモ（ページには出ない） |

- 参照は `種類:id` で書く（`station:` `line:` `warlord:` `castle:` `battle:` `spot:` `event:` `faction:` `territory:` `fact:` `article:` `game:` `source:` `image:`）。
- 本文の中では `{{warlord:araki-murashige|荒木村重}}` と書くとリンクになる（表示できない項目は名前だけ）。
- 公開範囲：公開版（`npm run build`）は `published` だけ、プレビュー（`npm run preview`）は `draft` `review` も表示。駅・路線・出典はいつも表示。

### 段落（career / personality / achievements / role / background / course / result / aftermath / body）

```json
{ "h": "見出し（任意）", "p": "本文", "certainty": "fact|tradition|theory|inference", "sources": [{ "source": "出典id", "locator": "該当箇所" }] }
```

`review` / `published` のときは、すべての段落に出典が必要です。

### 出典の引用（sources）

`[{ "source": "出典id", "locator": "p.12 / 第3章 など" }]`

## データの種類（15種＋設定）

| 種類（フォルダ） | 内容 | 主な項目 |
|---|---|---|
| `stations` | 鉄道駅（会社ごとの駅） | name, kana, lines[], prefecture, municipality, lat, lng, coord_source, old_province?, old_district?, catchcopy?, featured? |
| `railway_lines` | 鉄道路線 | name, company, company_id, color?, prefectures[], stations[]（駅順。支線は後ろに続けて並べる）, branches?[{start=支線の最初の駅, joins=支線の最後の駅がつながる駅}]（路線図の線に使う）, loop?（環状線）, data_source |
| `warlords` | 武将 | name, kana, aliases[], born, died, birthplace, factions[], lords[], titles[], residences[], career[], personality[], achievements[], footsteps[], portrait?, sources[] |
| `castles` | 城・城跡 | name, kana, aliases[], address, lat, lng, castle_type, built, builder, abandoned, lords[], role[], current_state, remains, remains_exist, images[], sources[] |
| `battles` | 合戦 | name, kana, aliases[], start, end, place, sides[{name, commanders[]}], background[], course[], result[], aftermath[], sources[] |
| `historical_spots` | 寺社・石碑・墓所・古戦場・旧街道など | name, kana, kind, address, lat, lng, background[], visible_now, visitable?, images[], sources[] |
| `historical_events` | 年表の出来事 | year, date_text, title, description, certainty, refs[], sources[] |
| `factions` | 勢力 | name, kana, color, leaders[], description, sources[] |
| `territories` | 年代別の勢力範囲 | faction, year, certainty（sourced/estimated/disputed）, geometry（GeoJSON）, label, sources[] |
| `surprising_facts` | 歴史の意外な事実 | title, body, refs[], certainty, sources[] |
| `features` | 特集記事 | title, lead, subject（題材の武将など）, intro[], stops[]（巡る場所。ref=城か史跡, station, note, sources, certainty?, approx?=位置が町の代表点のとき true）, body[], access_note, published_on |
| `station_articles` | 駅別歴史記事 | station, catchcopy, body[], reviewed_by, reviewed_on |
| `game_parameters` | ゲーム内の武将能力値 | warlord, game_title, version, values{統率:…}, source_title, source_url, permission_confirmed, permission_note |
| `relations` | データ間の関係 | edges[{from, to, type, note?, certainty?, sources[]}] |
| `sources` | 史料・出典 | title, author, publisher, url, kind, priority（A/B/C）, accessed, checked, closed_on・closed_url（確認後に公開が終わった資料。リンクを外して「ネットでの公開は終了」と出す） |
| `images` | 画像 | file, caption, rights_holder, license, source_url, ai_generated |
| `meta/` | 設定 | prefectures.json（都道府県と旧国）, site.json（公開URL）, map_years.json（勢力図の年。いちばん古い年と新しい年が範囲になる） |

### 武将の足跡（warlords.footsteps）

```json
{ "year": 1574, "date_text": "天正2年（1574）", "kind": "birth|castle|battle|politics|late|death|grave|other",
  "place": "有岡城", "ref": "castle:arioka", "lat": 34.78, "lng": 135.42, "stations": ["station:jr-itami"],
  "note": "説明", "certainty": "fact", "sources": [...] }
```

地図には番号つきの点だけを出し、地点を結ぶ線（移動経路）は描きません。

### 城主（castles.lords）

```json
{ "warlord": "warlord:...", "name": "（武将データが無い場合の名前）", "faction": "faction:...", "from": 1574, "to": 1579, "period": "天正2〜7年", "sources": [...] }
```

`from`/`to` があると、勢力図にその年の城主として出ます。`faction` があればその勢力の色、なければ「そのほかの城主」の色です。

### 関係の種類（relations.edges.type）

| type | 意味 | 出典 |
|---|---|---|
| nearby | 駅の近くにある（駅とのあいだだけ） | 不要 |
| located_at / ruled / resided / built / besieged / defended / garrisoned / burned / damaged / rebuilt / fought / born / died / grave / founded / other | 歴史上の関係 | 必要 |
| historical_link | 駅と駅の歴史的なつながり | 必要 |

### 能力値（game_parameters）

- 作品名・バージョン・出典を必ず書く。ゲーム内の設定値であり史実の評価ではない、とページに表示される。
- `permission_confirmed: true`（利用許諾・規約を確認済み）のものだけ表示・公開される。AI で推測した値は登録しない。
- 複数作品を登録すると、レーダーチャートに重ねて表示され、作品ごとの横棒グラフも並ぶ（作品間の比較に使える）。項目が3つ以上あるときにレーダーチャートを出す。

### ゲーム・攻略サイトへのリンク（数値の代わり）

- 全武将共通：`data/meta/game_links.json` の `links`（`{name}` は武将名、`{q}` は「武将名 信長の野望 能力値」の検索語に置き換わる）。現在は公式サイトとウェブ検索。
- 武将ごと：`warlords.<id>.external_links` に `[{ "title": "…", "url": "https://…", "note": "…" }]`。**実際に開いて、その武将の情報があると確かめたページだけ**を登録する。

## 同名・乗換駅

- 駅は「会社ごとの駅」を1件とし、id に会社名を付ける（`hankyu-ikeda`）。同じ駅を複数の路線が通るときは `lines` に並べる。
- 別会社の同名駅（例：JR と私鉄）は別の id にする。同じ路線に同名駅があるとエラー。

## 重複の防止

- 武将・城・合戦・史跡・勢力は、名前と別名が他の項目と重なるとエラーになる。同じものは1件にまとめ、複数の駅から関係で参照する。
