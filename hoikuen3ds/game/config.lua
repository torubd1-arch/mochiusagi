-- ゲームバランスの設定（調整する値はできるだけここに集める）
local C = {}

-- ===== ステージ =====
-- time      … ステージの長さ（秒）
-- events    … 通常イベントの数（毎回同じ数。種類・順番・相手はランダム）
-- maxActive … 同時に出ている要求の上限（ハプニングの要求もふくむ）
-- firstAt   … 最初の要求が出る時刻（秒）
-- quietEnd  … 終わりの何秒前から新しい要求を出さないか
-- curve     … 要求の出かた。1 より小さいほど後半に集まる（だんだん忙しくなる）
-- limitScale… 要求の制限時間にかける倍率（制限時間は 8〜20 秒におさめる）
-- happenings… このステージで起こるハプニングの候補（1回だけ、候補からランダム）
-- happenAt  … ハプニングが起こる時刻（ステージの長さに対する割合の範囲）
C.STAGE_ORDER = { "s1", "s2", "s3", "s4", "s5", "s6" }
C.STAGES = {
  s1 = { time = 30, stars = 1, events = 4, maxActive = 2, firstAt = 4, quietEnd = 9, curve = 1.0, limitScale = 1.3 },
  s2 = { time = 90, stars = 3, events = 12, maxActive = 3, firstAt = 2, quietEnd = 10, curve = 0.8, limitScale = 1.0,
         happenings = { "toybox", "crybaby" }, happenAt = { 0.42, 0.58 } },
  s3 = { time = 60, stars = 4, events = 10, maxActive = 4, firstAt = 2, quietEnd = 9, curve = 0.85, limitScale = 1.0,
         happenings = { "milk" }, happenAt = { 0.38, 0.55 } },
  s4 = { time = 30, stars = 2, events = 4, maxActive = 2, firstAt = 3, quietEnd = 9, curve = 1.0, limitScale = 1.2 },
  s5 = { time = 60, stars = 5, events = 12, maxActive = 4, firstAt = 2, quietEnd = 9, curve = 0.75, limitScale = 0.9,
         happenings = { "sand" }, happenAt = { 0.35, 0.5 } },
  s6 = { time = 30, stars = 3, events = 4, maxActive = 3, firstAt = 3, quietEnd = 9, curve = 0.9, limitScale = 1.1 },
}
-- 使っていないハプニング（おひるね大失敗・わすれもの大会）も、上の happenings に足せば起こる
C.HAPPENING_SIZE = 3 -- ハプニングで出る要求の数
C.HAPPENING_WAIT = 4 -- 空きを待っても起こせないとき、この秒数を過ぎたら 2 つの空きで起こす
C.LIMIT_MIN, C.LIMIT_MAX = 8, 20

-- ===== 動き =====
C.PLAYER_SPEED = 104   -- 先生の速さ（ドット/秒）
C.REACH = 34           -- お世話できる距離（足もとどうし）
C.KID_IDLE = { 0.8, 2.6 } -- 子どもが立ち止まる時間

-- ===== 点数 =====
C.SCORE = {
  care = 100,       -- 通常のお世話
  nakanaori = 150,  -- 仲直り
  quick = 50,       -- 素早い対応（制限時間の半分以内）
  happening = 300,  -- ハプニングをぜんぶ解決
  timeout = -50,    -- 時間切れ
  dayEnd = 500,     -- 一日の終わり
}
-- 連続成功数 → 倍率（上から順に見る）
C.COMBO = { { 10, 2.0 }, { 6, 1.5 }, { 3, 1.2 }, { 1, 1.0 } }

C.RANKS = {
  { id = "S", min = 9000, title = "カリスマほいくしさん" },
  { id = "A", min = 7000, title = "ベテランせんせい" },
  { id = "B", min = 5000, title = "にんきのせんせい" },
  { id = "C", min = 3000, title = "がんばりやのせんせい" },
  { id = "D", min = 0, title = "しんじんせんせい" },
}

-- 緊急度：残り時間の割合がこれより少ないと黄・赤
C.URGENCY_YELLOW = 0.5
C.URGENCY_RED = 0.25

-- ===== ミニゲーム =====
C.MG = {
  nadeNeed = 760,     -- なでなで：ちょうどよい速さでなでる距離（ドット）
  nadeSlow = 40,      -- これより遅いとなでたことにならない（ドット/秒）
  nadeFast = 1500,    -- これより速いと「やさしくね」
  wipeNeed = 0.9,     -- ふきふき：よごれをこれだけ消すと成功
  wipeRadius = 24,
  rhythmHits = 4,     -- リズムタッチ：成功に必要な回数
  rhythmBeat = 1.05,  -- 1つの合図が出てから合うまでの時間
  rhythmWindow = 0.22,-- 合っているとみなすずれ（秒）
  dropRadius = 46,    -- ドラッグ：置き場所の判定の広さ
  touchPad = 10,      -- ボタン・持ち物のタッチ判定を広げる量
  washNeed = 1.0,
}

-- ===== 子どもたち =====
-- bias … 性格による要求の出やすさ（イベントの tag ごとに足す重み）
C.KIDS = {
  { id = "haru", name = "はるくん", trait = "げんき いっぱい", markName = "ひまわり", speed = 52,
    bias = { genki = 3 } },
  { id = "momo", name = "ももちゃん", trait = "さみしがりや", markName = "もも", speed = 34,
    bias = { amae = 3 } },
  { id = "sota", name = "そうたくん", trait = "きょうりゅうが だいすき", markName = "きょうりゅう", speed = 40,
    bias = { toy = 3 } },
  { id = "hina", name = "ひなちゃん", trait = "マイペース", markName = "ひよこ", speed = 26,
    bias = { slow = 3 } },
  { id = "yu", name = "ゆうくん", trait = "おひるねが にがて", markName = "ほし", speed = 40,
    bias = { sleep = 3 } },
  { id = "aoi", name = "あおいちゃん", trait = "しっかりもの", markName = "くじら", speed = 38,
    bias = { tidy = 3 } },
}

C.NAME_DEFAULT = "せんせい"

return C
