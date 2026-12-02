# データ出典・利用条件一覧

地球データバトルの勝敗・図鑑・ランキングは、以下の公的データで構成しています。架空のデータや生成AIによる補完は行っていません。各統計の年度・国数・欠損率は [data-quality.md](data-quality.md) にあります。

| 取得元 | 用途 | 収録統計数 | 年度 | 利用条件 |
|---|---|---:|---|---|
| 世界銀行 世界開発指標（WDI） | 人口・面積・経済・成長性・社会・技術・観光・自然、穀物生産・漁獲・養殖、再エネ比率・CO2など | 64 | 2018〜2025（統計ごとに1年度） | CC BY 4.0。一部指標は原出典（ITU、UN Tourism、FAO など）の条件に従う |
| FAOSTAT（国連食糧農業機関）作物・畜産物の生産（QCL） | 穀物・野菜・果物・農産物・嗜好品・畜産物 | 101 | 2022〜2024 | CC BY 4.0 |
| 米国エネルギー情報局（EIA）International Energy Data | 原油・天然ガス・石炭の生産量と消費量、発電量（水力・原子力・太陽光・風力） | 12 | 2025 | 米国政府著作物（パブリックドメイン、出典明記） |
| 米国地質調査所（USGS）Mineral Commodity Summaries 2026 データリリース | 金・銀・銅・鉄鉱石・リチウム・レアアースなどの産出量 | 33 | 2024 | 米国政府著作物（パブリックドメイン、出典明記） |
| UNESCO 世界遺産リスト（UNESCO Open Data: whc001） | 世界遺産の数（全体・文化・自然） | 3 | 2026年11月時点 | CC BY-SA 4.0 |
| Unicode CLDR | 国名（日本語・英語）、地域区分（UN M49） | － | 最新 | Unicode License |
| Wikidata | 首都名（日本語）。複数の首都がある国などは外務省の表記に合わせて `config/countries.json` で固定 | － | 取得時点 | CC0 |
| flag-icons | 国旗 SVG | － | 7.x | MIT License（`public/flags/LICENSE-flag-icons.txt`） |

## 取得先 URL

- 世界銀行 API：`https://api.worldbank.org/v2/country/all/indicator/{指標コード}?format=json`
  - API 仕様：https://datahelpdesk.worldbank.org/knowledgebase/articles/889392
  - 利用条件：https://datacatalog.worldbank.org/public-licenses
- FAOSTAT 一括ダウンロード：`https://bulks-faostat.fao.org/production/Production_Crops_Livestock_E_All_Data_(Normalized).zip`
  - https://www.fao.org/faostat/ ／ 利用条件：https://www.fao.org/contact-us/terms/db-terms-of-use/
- EIA 一括ダウンロード：`https://www.eia.gov/opendata/bulk/INTL.zip`
  - https://www.eia.gov/opendata/bulkfiles.php ／ 利用条件：https://www.eia.gov/about/copyrights_reuse.php
- USGS：ScienceBase「Mineral Commodity Summaries 2026 Data Release - Commodity Salient U.S. and World Statistics」の `MCS2026_Commodities_Data.csv`
  - https://www.sciencebase.gov/catalog/item/69837e43b66b01367d7ec7c7
- UNESCO：`https://data.unesco.org/api/explore/v2.1/catalog/datasets/whc001/exports/json`
  - whc.unesco.org の XML/XLS 配布はボット対策で自動取得できないため、UNESCO 公式オープンデータポータルの同じリストを使用
- CLDR：https://github.com/unicode-org/cldr-json
- Wikidata SPARQL：https://query.wikidata.org/

## データの扱い

- **国コード**：ISO 3166-1 alpha-3 を共通キーにしています。FAOSTAT は M49 番号、USGS は英語の国名から変換します。中国は FAOSTAT の「China, mainland」（M49: 156）を使い、台湾・香港・マカオを含む集計値は使いません。地域・所得グループ・世界の集計値はすべて除外しています。
- **年度**：同じ統計ではすべての国で同じ年度の値を使います。直近6年のうち、データのある国数が最大値の90%以上となる最も新しい年度を採用し、他の年度の値で穴埋めはしません（USGS は実績値の2024年に固定）。
- **欠損とゼロ**：データのない国は JSON に値を持たず「データなし」と表示します。ゼロに変換しません。FAOSTAT の欠損フラグ（M）は値として使いません。EIA・UNESCO・USGS（「—」表記）が明示するゼロは実際のゼロとして扱います。
- **単位**：トン、頭、羽、kWh、m³、バレル/日、ドル（US$）などに正規化しています。FAOSTAT の鶏卵には「トン」と「個数」の2系列があるため、生産量はトンの系列だけを採用しています。
- **推計値**：FAOSTAT の推計・補完値（フラグ E/I）、USGS の推計値（Estimated）は「推計」と表示します。
- **異常値**：対数スケールでの外れ値を自動で洗い出し、品質レポートに記載しています。確認済みの主な外れ値（湾岸諸国の女性人口比率の低さ、コンゴ民主共和国のコバルト、中国のセメントなど）は実態を反映したものです。
- **バトルへの採用**：150か国以上にデータがあり、ゼロの国が35%以下、同値の国が20%以下の統計だけをお題にします。逆転ルール（少ない方が勝ち）はゼロの国が5%以下の統計に限ります。

## 表示上の注意

- レーダーチャート（規模・経済・農業・資源・技術・観光）は、`config/radar.json` で定めた統計の世界順位（首位100・最下位0、同値は平均順位）を重み付き平均したゲーム用の合成指標です。国家の優劣や総合的な国力を示すものではありません。必要な統計の重みの半分以上が欠けている項目は「評価不能（?）」です。
- 世界順位は「データのある○か国中○位」と母集団を明示しています。
- 「意外な上位ランキング」は、人口規模に比べて順位が高い統計を収録データから自動抽出したものです（多くの国が同じ値で並ぶ順位は除外）。
