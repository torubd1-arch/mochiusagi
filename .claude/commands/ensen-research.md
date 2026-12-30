---
description: ぶらり沿線戦国史：駅・路線・武将・合戦などを調査して歴史データを追加する
argument-hint: <調査の指示（例：阪急宝塚線の未調査駅を5駅追加して）>
---
ぶらり沿線戦国史（`ensen/`）の歴史コンテンツを追加します。指示：$ARGUMENTS

1. `ensen/CLAUDE.md` と `ensen/docs/HANDOFF.md`（流れと道具）、`ensen/docs/RESEARCH_GUIDE.md` を読み、ルール（AI の知識だけで書かない・読めた資料だけ出典にする・新しいデータは review）に従う。
2. `cd ensen && npm run status`（必要なら `--line` `--next`）で対象を決める。件数の指定を超えない。
3. `research/notes/` の既存メモを読み、登録済みの武将・城・合戦・出典を再利用する。不足分だけ調べる。
4. 実際に開いて読んだ資料だけを `data/sources/`（checked: true・accessed）に登録し、データと関係を作る。確認できないことは書かない。
5. `npm run validate` → `npm test` → `npm run preview` を通し、調査メモを `research/notes/` に残す。
6. 追加したもの・確認できなかったこと・レビューしてほしい項目を利用者に報告する。公開（approve）は利用者の承認を待つ。
