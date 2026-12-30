# 引き継ぎ：新しい会話で作業を始めるとき

会話が長くなるほど、読み直しに時間と費用がかかる。**1つの作業（駅の追加1回分など）ごとに新しい会話で始め、公開まで終わったら、その会話は終わりにする。**
この文書は、前の会話を知らない人が、すぐ続きを始めるためのもの。歴史の品質のルールは [CLAUDE.md](../CLAUDE.md)、調べ方と文章は [RESEARCH_GUIDE.md](RESEARCH_GUIDE.md) に従う。

## 最初に読むもの（これだけでよい）

1. `ensen/CLAUDE.md` とこの文書
2. `research/notes/` のうち、今回の作業に近いメモ1つ（いちばん新しい `kiji-nashi-*.md` や `wikipedia-dake-*.md`）。「書かなかった駅」にある駅は、理由が変わらないかぎり調べ直さない
3. `npm run -s status -- --next 20 --line <路線ID>`

`PROGRESS.md` や `data/` を全部読まない。

## 1回分の流れ

| 段階 | やること | 道具 |
|---|---|---|
| 1 候補 | 駅ごとに、その土地だけの戦国の話があるかを見る。近くの駅の記事と同じ話になる駅は外す | `status`、`grep -rl` |
| 2 資料 | 公的な資料を先に、足りないところだけ Wikipedia。URL をまとめて渡す（サイトごとに同時に読む） | `npm run -s read-source -- <URL...>` |
| 3 抜き出し | 全文を表示せず、必要な言葉の前後だけを見る | `npm run -s find -- '天正\|城主' --in city.ono --max 3` |
| 4 原稿 | 1つのファイルに全部書いて、まとめて作る（下の書き方） | `npm run -s add-batch -- <原稿.mjs>` |
| 5 照合 | 書いた文を、段落ごとに資料の本文と見くらべる。年・人名・数・距離・方角を特に見る | `find`、`add-batch` が出す距離 |
| 6 点検 | まとめて同時に点検。スマホの幅（390px）で2〜3ページの見た目も見る | `npm run -s check` |
| 7 記録 | 調査メモ、`PROGRESS.md`、読めなかった資料は `research/unread-sources.md` | |
| 8 報告 | コミットしてプッシュし、何を足したか・見てほしいところを報告して、公開してよいかを聞く | |
| 9 公開 | **利用者の承認のあとだけ**（下の手順） | |

1回の目安は駅20〜25件。出典が登録済みかは `npm run -s find -- --known <URL...>` で分かる。

## 原稿の書き方（`add-batch`）

原稿はコミットしない一時フォルダに置く。すべてレビュー待ちで作られ、公開済みのデータは上書きされない。直したら、同じ原稿をもう一度実行する。

```js
export default {
  name: 'kiji-nashi-4',                       // 関係のファイル名になる（後ろに日付が付く）
  day: '2026-12-30',                          // 資料を読んだ日
  sources: [                                  // 実際に読めた資料だけ。[id, 題名, 発行者, URL, 種類, 優先度]
    ['aisho-mekata', '目賀田城跡公園', '愛荘町', 'https://…', '自治体', 'A'],
  ],
  wikipedia: { 'wp-megata-shi': '目賀田氏' },   // 記事の題名だけでよい（優先度 C）
  castles: { megata: {
    name: '目賀田城', kana: 'めがたじょう', address: '…', lat: 35.18, lng: 136.23, castle_type: '館', remains_exist: '一部あり',
    lords: [{ name: '目賀田氏', period: '天正年間', sources: 'aisho-mekata' }],
    role: [['文章', 'aisho-mekata'], ['言い伝えの文章', 'aisho-mekata', 'tradition']],
    sources: 'aisho-mekata wp-megata-shi',     // 出典は id を空白で区切る
  } },
  spots: {},      // name kana kind address lat lng background visible_now sources
  warlords: {},   // name kana born died factions residences career sources
  events: {},     // year date_text title description refs certainty sources
  facts: {},      // title body refs certainty sources
  articles: { 'ohmi-echigawa': { catchcopy: '短い見出し', body: [
    ['小見出し', '本文。{{castle:megata}} や {{warlord:oda-nobunaga|信長}} でリンクになる', 'aisho-mekata'],
    ['小見出し', '言い伝え', 'aisho-mekata', 'tradition'],
  ] } },
  nearby: { 'ohmi-echigawa': 'castle:megata' },
  relations: [['warlord:oda-nobunaga', 'castle:megata', 'other', 'aisho-mekata', 'ひとことの説明', 'fact']],
};
```

- `-` を含む id は引用符で囲む（例：`'fuse-yamato': { … }`）。
- 座標は国土地理院の住所検索で求める。地区の代表点なら、`notes` にそう書く。
- 資料どうしが食い違うときは、本文に断定を書かず、調査メモに残す。

## 公開の手順（利用者が承認したあと）

1. `git fetch origin main` で、main が先に進んでいないかを見る。
2. `npm run -s check -- --release` を実行すると、レビュー待ちの一覧が出て止まる。**承認された項目だけか**を確かめ、`npm run -s approve -- <参照...> --by サイト管理者`。
3. 調査メモと `PROGRESS.md` の「承認待ち」を「承認・公開」に直す。
4. もう一度 `npm run -s check -- --release`（公開用ページの作成と点検）→ `site/` も一緒にコミットしてプッシュ。
5. PR を作ってマージし、作業ブランチを最新の main に合わせる。
6. `npm run -s check-live -- station/<id> castle/<id>` で、2つの公開先に出たことを確かめて報告する。

利用者の承認は「マージして」、または公開してよいかを聞いた問いへの「はい」「ok」。承認の前に main へ入れない。

## 利用者との約束

- 品質の優先順位：①公的な資料を含む記述の割合 ②Wikipedia だけの記述を減らす ③駅・城・武将・合戦の関連付け ④郷土史の文献（労力をかけすぎない）。
- 見るだけのサイトにする。閲覧者の記録や投稿を保存する機能は作らない。
- 事業・集客・取引に関すること、まだ公開していない企画は、このリポジトリのどこにも書かない。**特集を頼まれたら、`data/features/` に作る前に、置き場所を利用者に確かめる。**
- Wikipedia は通常の記事ページを `read-source` で読む（名乗りは設定済み。API は使わない）。ほかのサイトには、利用者やサイトの名前を送らない。断られたページを別の方法で読もうとしない。
- 新しい資料サイトの許可は、1回分をまとめて1度だけお願いする。断られたら、読める資料で進める。
- 時間のかかる作業が終わったとき、公開が終わったとき、作業が止まったときは、スマホへ通知する（通知の道具が使える場合）。短いやり取りでは送らない。
- ほかのアプリのフォルダと URL は変えない。GitHub Pages に独自ドメインを設定しない（全アプリの URL が変わるため）。

## 夜間に動かすとき

利用者の希望（2026-12-30）：夜間だけ、1回分の件数を日中より増やし、翌朝にまとめて確認する。使える量の上限まで続ける。日中は、これまでどおり「8 報告」で止まる。

- 1つのまとまりは、日中の約2倍（段落なら200か所、駅なら40〜50件）を目安にする。件数のために確かめ方をゆるめない。資料の本文を見て裏付けられたものだけを書く。
- 〈資料を読む → 書きこむ → `npm run -s check` → 調査メモ → コミット・プッシュ〉をまとまりごとに終わらせ、止まらずに次へ進む。途中で上限に当たっても、済んだまとまりは残る。
- 前のまとまりが承認待ちでも、次へ進んでよい。承認待ちの項目は、確認メモに足していく。
- 承認・main へのマージ・公開はしない。
- 許可済みのサイトだけを読む。許可が要る資料は `research/unread-sources.md` に書いて飛ばし、お願いは朝にまとめる。
- 朝の確認は `research/notes/yakan-<日付>.md` の1つにまとめる：足した数、直した本文、資料の食い違い、許可がほしいサイト、公開してよいかの質問。
- 毎晩23時すぎ（日本時間）に自動で始まる（2026-12-30 に利用者が承認）。予定の名前は「沿線戦国史の夜間作業」。止めたいときは、その予定を止める。

## 次の候補（2026-12-30）

- Wikipedia だけの記述を減らす・6回目（残り339か所。城主の欄なども含めた数え方。5回目は承認・公開済み）。確認できなかった話は `research/notes/wikipedia-dake-5.md` にあり、同じさがし方では調べ直さない。
- 記事のない駅の続き（残り467駅。書かなかった駅と空振りの検索は `research/notes/kiji-nashi-4.md` と `kiji-nashi-5.md`。近くの駅と同じ話になる駅が多い）。
- JR播但線（`research/notes/jr-bantan.md`）と JR姫新線は公開済み（`research/notes/jr-kishin.md`）。JR加古川線も公開済み（`research/notes/jr-kakogawa.md`）。JR山陰線（園部〜城崎温泉）も公開済み（`research/notes/jr-sanin.md`）。JR北陸線（長浜〜敦賀）も公開済み（`research/notes/jr-hokuriku.md`）。JR東海道線（米原〜名古屋）も公開済み（`research/notes/jr-tokaido.md`）。**その次の新しい路線も、名古屋・東京方面**（利用者の希望 2026-12-30。例：東海道線の名古屋から先、岡崎・豊橋方面）。
- 文字が取れない画像の PDF は、`pdftoppm` で画像にすると読める。
