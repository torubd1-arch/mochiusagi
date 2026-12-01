-- スコア・コンボの管理（ゲーム1回分）。love に依存しない。
local C = require("config")

local Score = {}
Score.__index = Score

function Score.new()
  return setmetatable({
    total = 0,
    combo = 0,
    maxCombo = 0,
    success = 0,     -- お世話成功の回数
    fail = 0,        -- 時間切れの回数
    happenings = 0,  -- 解決したハプニングの数
    happeningsAll = 0,
    stage = {},      -- ステージ別の点数 [stageNo] = 点
    stageNo = 1,
    settled = {},    -- 点数を付けおわった要求（同じ要求で2回点が入らないように）
    bonusGiven = {}, -- ハプニングの解決ボーナスを付けたもの
    dayBonusGiven = false,
    kid = {},        -- 子どもごとの成功・失敗 [id] = { ok, ng }
  }, Score)
end

function Score.multiplier(combo)
  for _, row in ipairs(C.COMBO) do
    if combo >= row[1] then return row[2] end
  end
  return 1.0
end

function Score:setStage(no)
  self.stageNo = no
  self.stage[no] = self.stage[no] or 0
end

-- 点を足す（合計は 0 点より下にならない）。実際に増えた・減った点を返す
function Score:add(pts)
  local before = self.total
  self.total = math.max(0, self.total + pts)
  local diff = self.total - before
  self.stage[self.stageNo] = (self.stage[self.stageNo] or 0) + diff
  return diff
end

local function kidStat(self, kidId)
  if not kidId then return nil end
  local k = self.kid[kidId]
  if not k then k = { ok = 0, ng = 0 }; self.kid[kidId] = k end
  return k
end

-- お世話成功。req = { id, kind = "care"|"nakanaori", quick = 真偽, kidId }
-- 返り値：{ base, mult, quick, points, combo }。同じ要求の2回目は nil
function Score:careSuccess(req)
  if self.settled[req.id] then return nil end
  self.settled[req.id] = "ok"
  self.combo = self.combo + 1
  if self.combo > self.maxCombo then self.maxCombo = self.combo end
  self.success = self.success + 1
  local base = req.kind == "nakanaori" and C.SCORE.nakanaori or C.SCORE.care
  local mult = Score.multiplier(self.combo)
  local quick = req.quick and C.SCORE.quick or 0
  local pts = math.floor(base * mult + 0.5) + quick
  self:add(pts)
  local k = kidStat(self, req.kidId)
  if k then k.ok = k.ok + 1 end
  return { base = base, mult = mult, quick = quick, points = pts, combo = self.combo }
end

-- 時間切れ（ステージ終了時に残っていた要求もこれ）。同じ要求の2回目は nil
function Score:timeout(req)
  if self.settled[req.id] then return nil end
  self.settled[req.id] = "ng"
  self.combo = 0
  self.fail = self.fail + 1
  local diff = self:add(C.SCORE.timeout)
  local k = kidStat(self, req.kidId)
  if k then k.ng = k.ng + 1 end
  return diff
end

-- ハプニングのボーナス（1つのハプニングにつき1回だけ）
function Score:happeningBonus(id)
  if self.bonusGiven[id] then return nil end
  self.bonusGiven[id] = true
  self.happenings = self.happenings + 1
  return self:add(C.SCORE.happening)
end

function Score:dayBonus()
  if self.dayBonusGiven then return nil end
  self.dayBonusGiven = true
  return self:add(C.SCORE.dayEnd)
end

-- 満足度（成功した要求の割合、0〜100）
function Score:satisfaction()
  local n = self.success + self.fail
  if n == 0 then return 100 end
  return math.floor(self.success * 100 / n + 0.5)
end

function Score:kidSatisfaction(kidId)
  local k = self.kid[kidId]
  if not k or k.ok + k.ng == 0 then return 100 end
  return math.floor(k.ok * 100 / (k.ok + k.ng) + 0.5)
end

function Score.rankOf(total)
  for _, r in ipairs(C.RANKS) do
    if total >= r.min then return r end
  end
  return C.RANKS[#C.RANKS]
end

return Score
