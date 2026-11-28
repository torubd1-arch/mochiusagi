-- 完成品を作るための「料理の状態」。各工程の結果を個別に持ち、
-- food_renderer がこれを見て毎回ちがう見た目を描く。
-- 保存して再描画できるよう、数値・文字列・真偽値・配列だけで構成する。
local U = require("core.util")

local D = {}

-- 既定値（= 何もしなかったときの値ではなく「ふつう」の値）
local DEFAULTS = {
  seed = 1,
  wrong = {},          -- まちがって入れた食材の id 一覧（例 "ichigo"）
  wrongPicks = 0,      -- 材料えらびで選んだまちがいの数
  refilled = 0,        -- 先生が補充した必須食材の数
  cutsDone = 6,        -- 切れた回数（0..6）
  cutPrecision = 1,    -- 切り方の正確さ 0..1
  cutMess = 0,         -- 粉々度 0..1
  cutLost = 0,         -- まな板から飛んでいった数
  riceCook = 1,        -- チキンライスの火の通り 0..1
  riceBurn = 0,        -- こげ 0..1
  ketchup = 0.55,      -- ケチャップ量 0..1（0.45〜0.65 がちょうどいい）
  riceScatter = 0,     -- ご飯の飛び散り 0..1
  stirTurns = 8,       -- 混ぜた回数
  eggsIn = 2,          -- ボウルに入った卵の数
  shellEggs = 0,       -- 殻が入った卵の数
  yolkLost = 0,        -- 黄身が飛んでいった数
  mix = 1,             -- 卵の混ざり具合 0..1
  foam = 0,            -- 泡 0..1
  splatter = 0,        -- 飛び散り 0..1
  eggCook = 0.58,      -- 卵の焼き具合 0..1（液体→半生→黄色→茶色→黒）
  foldL = 1, foldR = 1,-- 左右の折りたたみの正確さ 0..1（0 = たたんでいない）
  tear = 0,            -- 卵の破れ 0..1
  spill = 0,           -- ご飯のはみ出し 0..1
  burst = 0,           -- ご飯の大ばくはつ 0..1
  flat = 0,            -- ぺちゃんこ 0..1
  plateX = 0, plateY = 0, -- お皿の中心からのずれ（お皿の半径に対する比 -1..1 程度）
  wrapFail = false,    -- 包む工程の大失敗
  ketchupArt = {},     -- 描いたケチャップ：ストロークの配列。各ストロークは {x1,y1,x2,y2,...}（-100..100 の整数）
}

D.DEFAULTS = DEFAULTS

-- 新しい料理の状態を作る（連続プレイで前回の状態が残らないよう毎回作り直す）
function D.new(seed)
  local d = U.copy(DEFAULTS)
  d.seed = seed or math.random(1, 999999)
  -- まだ何もしていない状態
  d.cutsDone, d.cutPrecision = 0, 0
  d.riceCook, d.ketchup, d.stirTurns = 0, 0, 0
  d.eggsIn = 0
  d.mix = 0
  d.eggCook = 0
  d.foldL, d.foldR = 0, 0
  d.spill = 1
  return d
end

-- 練習モードなど、ほかの工程が「上手にできた」ことにした状態
function D.ideal(seed)
  local d = U.copy(DEFAULTS)
  d.seed = seed or 1
  return d
end

local function sanitizeArt(art)
  local out, points = {}, 0
  if type(art) ~= "table" then return out end
  for i = 1, math.min(#art, 60) do
    local s = art[i]
    if type(s) == "table" then
      local st = {}
      for j = 1, #s - 1, 2 do
        local x, y = s[j], s[j + 1]
        if type(x) == "number" and type(y) == "number" then
          st[#st + 1] = U.clamp(math.floor(x), -100, 100)
          st[#st + 1] = U.clamp(math.floor(y), -100, 100)
          points = points + 1
          if points > D.ART_MAX_POINTS then break end
        end
      end
      if #st >= 2 then out[#out + 1] = st end
      if points > D.ART_MAX_POINTS then break end
    end
  end
  return out
end

D.ART_MAX_POINTS = 500

-- 保存データから読んだ状態を安全な値にそろえる
function D.sanitize(raw)
  local d = U.copy(DEFAULTS)
  if type(raw) ~= "table" then return d end
  for k, def in pairs(DEFAULTS) do
    local v = raw[k]
    if type(def) == "number" then
      if type(v) == "number" and v == v then d[k] = v end
    elseif type(def) == "boolean" then
      if type(v) == "boolean" then d[k] = v end
    end
  end
  d.cutsDone = U.clamp(math.floor(d.cutsDone), 0, 6)
  d.eggsIn = U.clamp(math.floor(d.eggsIn), 0, 2)
  d.shellEggs = U.clamp(math.floor(d.shellEggs), 0, 2)
  for _, k in ipairs({ "cutPrecision", "cutMess", "riceCook", "riceBurn", "ketchup", "riceScatter", "mix", "foam",
    "splatter", "eggCook", "foldL", "foldR", "tear", "spill", "burst", "flat" }) do
    d[k] = U.clamp(d[k], 0, 1)
  end
  d.plateX = U.clamp(d.plateX, -1.5, 1.5)
  d.plateY = U.clamp(d.plateY, -1.5, 1.5)
  d.wrong = {}
  if type(raw.wrong) == "table" then
    for i = 1, math.min(#raw.wrong, 8) do
      if type(raw.wrong[i]) == "string" then d.wrong[#d.wrong + 1] = raw.wrong[i] end
    end
  end
  d.ketchupArt = sanitizeArt(raw.ketchupArt)
  return d
end

-- 焼き具合の段階（1 液体, 2 半生, 3 きれいな黄色, 4 茶色, 5 真っ黒）
function D.eggStage(c)
  if c < 0.2 then return 1 end
  if c < 0.45 then return 2 end
  if c < 0.72 then return 3 end
  if c < 0.9 then return 4 end
  return 5
end

D.EGG_STAGE_NAMES = { "どろどろ", "はんなま", "ふんわり きいろ", "ちゃいろ", "まっくろ" }

function D.addWrong(d, id)
  for _, w in ipairs(d.wrong) do if w == id then return end end
  if #d.wrong < 8 then d.wrong[#d.wrong + 1] = id end
end

return D
