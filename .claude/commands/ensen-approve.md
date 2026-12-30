---
description: ぶらり沿線戦国史：利用者が承認した項目を公開して、サイトを作り直す
argument-hint: <承認する参照（例：article:hankyu-nakayama-kannon warlord:araki-murashige）> --by <レビューした人>
---
利用者が承認した項目だけを公開します：$ARGUMENTS

0. 公開の手順は `ensen/docs/HANDOFF.md` にある。
1. 承認する項目が利用者の指示と一致しているか確認する（指示に無い項目は公開しない）。
2. `cd ensen && npm run approve -- $ARGUMENTS`（`--by` が無ければ利用者に名前を確認する）。
3. `npm test` → `npm run build` → `npm run check-links`。
4. `ensen/site/` を含めてコミットし、何を公開したかを報告する。
