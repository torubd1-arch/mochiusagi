# ぶらり沿線戦国史 — Claude Code 向けの作業ルール

駅を入口に、地域の戦国時代の歴史を紹介する静的サイト。`data/` の JSON からページを自動生成し、GitHub Pages（`ensen/site/`）で公開する。

## いちばん大事なルール（歴史の品質）

1. **AI の知識だけで歴史的事実を書かない。** 実際に読んだ資料で確認できたことだけを登録する。
2. 実在しない武将・城・合戦・出典を作らない。資料が見つからなければ「未調査」のままにする。
3. 重要な事実には出典を付ける（`sources` に資料名・URL・該当箇所・確認日）。**実際に開いて読めなかった資料を `checked: true` にしない。**
4. 伝承は `certainty: "tradition"`、諸説は `"theory"`（複数の説を書く）、推測は `"inference"` にする。
5. 他サイトの文章を転載しない。確認した事実を自分の文章で書く。
6. 全国的な一般論で文字数を埋めない。地域固有の情報を優先し、資料が少なければ短くてよい。
7. 新しく作った歴史データは `status: "review"`（レビュー待ち）で保存する。**`published` にするのは利用者が承認したときだけ**（`npm run approve`）。
8. 「近いから」という理由だけで合戦や武将を駅に結びつけない。関係の種類（`burned` `defended` など）と出典を付ける。
9. 検証スクリプトに合格しても、史実が確認できたことにはならない。
10. ゲーム（信長の野望など）の能力値は、利用許諾を確認できたものだけを `permission_confirmed: true` にする。AI で推測しない。ゲーム画像は使わない。

### 利用者のレビュー方針（2026-12-02）

利用者は歴史の細部を自分では検証できないため、「出典つきで、要確認点を `research/notes/` に明記してあれば、多少の不正確さは受け入れて一括承認する」方針。
新しく調べた内容も、まず `review` で保存し、要確認点を報告したうえで承認を求める（利用者の「OK」を待ってから `approve` する）。

### 資料サイトの許可リスト（2026-12-29 利用者が承認）

クラウド環境の許可リストに足すサイトは、次のものだけにする。

- **足してよい**：国・自治体・教育委員会・大学・公的な研究機関、寺社・博物館・観光協会などの公式サイト。
- **足さない**：個人サイト、個人ブログ、まとめサイト、運営者が分からないサイト。
- **例外**：Wikipedia は、これからも使う（公式資料を先に読み、足りないところを補う）。
- 足すときは1地域分をまとめて出し、断られたら読める資料だけで進める。使わなかったサイトは、外す一覧を利用者に見せてから外す。
- 月1回 `npm run check-sites` で、登録済みの出典のうち、だれでも取れる名前と `.or.jp` のサイトを点検する（別サイトへの転送・証明書・表示できない・題名や内容の激変）。見た目に出ない改ざんは見つけられない。
- 異常が出たら中身を確かめ、問題があれば出典の差し替えを利用者に相談する。正しい変更なら `npm run check-sites -- --update-baseline` で基準 `research/site-check.json` を作り直す。

## 開発方針と、書いてはいけないもの

開発方針・外部サービスの設定・残りの作業は [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。ここは公開リポジトリなので、**事業・収入・集客・取引の計画や数字は、ファイル・コミットメッセージ・PR の文のどこにも書かない**（2026-12-29 利用者の指示。非公開の場所で管理する）。

## 作業の始め方（トークンを節約する）

- **最初に [docs/HANDOFF.md](docs/HANDOFF.md) を読む。** 新しい会話での始め方、1回分の流れ、まとめて作る道具、公開の手順、利用者との約束がある。
- まず `npm run status`（全体）、`npm run status -- --line <路線ID>`、`npm run status -- --next 5 --line <路線ID>` で状態を確認する。
- `research/notes/` に既存の調査メモがあれば先に読む。同じ武将・合戦・地域を調べ直さない。
- 必要なファイルだけを読む（`data/<種類>/<id>.json` は1件1ファイル）。全ファイルを読み込まない。
- 武将・城・合戦は全駅で共有する。登録済みなら新規作成せず、関係（`data/relations/`）を足す。
- 生成済みの記事を理由なく作り直さない。変える必要がある項目だけを直す。
- 1回の指示で処理する駅数が決まっていれば、それを超えない。途中で止まったら、`status` と `research/notes/` を見て続きから再開する。

## よく使うコマンド（`ensen/` フォルダで実行）

| コマンド | 内容 |
|---|---|
| `npm run status` | 調査・公開の進み具合（`--line ID` `--next N` `--review` `--unchecked`） |
| `npm run new -- <種類> <id> <名前>` | ひな形を作る（feature warlord castle battle spot event fact faction territory article source relation game image） |
| `npm run read-source -- <URL> --find 正規表現` | 資料を読む（間隔を空け、手元に残す。読めないときは `research/unread-sources.md`） |
| `npm run -s find -- <正規表現> --in URLの一部` | 読んだ資料から、言葉の前後だけを抜き出す（`--known URL` で登録済みかも分かる） |
| `npm run -s add-batch -- <原稿.mjs>` | 1つの原稿から、記事・城・出典・関係をまとめて作る（すべて review） |
| `npm run -s check` | 検証・テスト・矛盾・リンクを同時に点検する（公開前は `-- --release`） |
| `npm run -s check-live -- station/<id>` | 公開したページが、2つの公開先に出たかを確かめる |
| `npm run check-sites` | 出典サイトの安全点検（月1回） |
| `npm run check-sources` | Wikipedia 以外の出典を全件ひらき、リンク切れを調べる（約1分） |
| `npm run check-history` | 和暦と西暦のずれ、没後の出来事などの矛盾さがし |
| `npm run validate` | 形式・参照・出典・重複の検証 |
| `npm test` | 自動テスト |
| `npm run preview` | レビュー待ちも含めて `.preview/` に作る（公開しない） |
| `npm run build` | 公開用を `site/` に作る（published だけ） |
| `npm run build:cloudflare` | Cloudflare Pages 用を `dist/` に作る（コミットしない。`docs/PUBLISH.md`） |
| `npm run check-links` | `site/` のリンク切れ確認 |
| `npm run approve -- <参照...> --by 名前` | 利用者が承認した項目を公開にする |
| `npm run import-stations -- ...` | 国土数値情報から駅の座標を取り込む |

データを変えたら **`npm run validate` → `npm test` → `npm run build`** の順に実行し、`site/` も一緒にコミットする（GitHub Pages は `site/` をそのまま配信する）。

## 指示の例と手順

詳しい手順は [docs/RESEARCH_GUIDE.md](docs/RESEARCH_GUIDE.md)（調査・生成）と [docs/CONTENT_GUIDE.md](docs/CONTENT_GUIDE.md)（データの追加）にある。

| 指示の例 | やること |
|---|---|
| 「阪急宝塚線の未調査駅を5駅追加して」 | `status --next 5 --line hankyu-takarazuka` → 各駅を RESEARCH_GUIDE の手順で調査 → review で保存 |
| 「中山観音駅の歴史情報をさらに充実させて」 | 既存の記事・関係を読み、足りない項目だけ追加調査 |
| 「荒木村重の関連駅を調査して追加して」 | 武将データ（無ければ作る）の足跡・関係を調べ、駅との関係を追加 |
| 「有岡城の戦いに関連する駅を追加して」 | 合戦の関連地点（籠城・駐屯・焼失・再建など）を調べ、種類つきで関係を追加 |
| 「登録済み駅について歴史の意外な事実を追加して」 | 出典で裏付けられる意外な事実だけを `surprising_facts` に追加 |
| 「1580年の摂津国の勢力図を充実させて」 | 城主（`castles.lords` の faction・from・to）と、出典のある範囲だけ `territories` に追加 |
| 「未調査の城データを10件追加して」 | 出典のある城だけ追加（見つからなければ件数に満たなくてよい） |
| 「〇〇の特集を作って」 | `npm run new -- feature <id> <題名>` → 登録済みの城・史跡を `stops` に並べ、段落ごとに出典を付けて review で保存。足りない場所は先に調べて登録する |
| 「出典が不足している記事をチェックして」 | `npm run validate`、`status --unchecked`、本文と出典の照合 |

カスタムコマンド：リポジトリ直下の `.claude/commands/ensen-*.md`（`/ensen-research` など）。

## 守ること

- 外部の生成 AI API を自動で呼ぶ仕組みは作らない。課金が発生する処理を、利用者の明示的な指示なしに実行しない。
- API キー・個人情報をリポジトリに入れない。サイトは閲覧専用にする（閲覧者の記録・投稿を保存する機能は作らない。2026-12-29 利用者の判断）。
- サンプルデータは `tests/fixtures/` にだけ置く（架空の名前）。`data/` に入れない。
- ページの HTML を手で書かない。表示を変えるときは `scripts/lib/pages.mjs` と `assets/` を直す。
- 地図は地理院タイル（出典表示が必要）。Leaflet は `assets/vendor/leaflet/` に同梱（BSD-2-Clause）。
- 画像は出典・権利者・ライセンスを `data/images/` に登録したものだけ使う。AI の想像図は説明に明記する。
- 大きな仕様変更が必要なときだけ利用者に確認する。小さな設計判断は自分で決めて進め、PROGRESS.md に書く。
