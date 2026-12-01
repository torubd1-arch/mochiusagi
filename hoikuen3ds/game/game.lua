-- ゲーム全体の進行（1回のプレイ = 6ステージ）を表すオブジェクト
local Score = require("score")
local U = require("core.util")

local Run = {}
Run.__index = Run

function Run.new()
  return setmetatable({
    score = Score.new(),
    stageResults = {},
    snapshots = {},
  }, Run)
end

-- ステージの始めに点数の状態を覚えておく（「やりなおす」用）
function Run:beginStage(index)
  local s = self.score
  self.snapshots[index] = {
    total = s.total, combo = s.combo, maxCombo = s.maxCombo, success = s.success, fail = s.fail,
    happenings = s.happenings, stage = U.copy(s.stage), settled = U.copy(s.settled),
    bonusGiven = U.copy(s.bonusGiven), dayBonusGiven = s.dayBonusGiven, kid = U.copy(s.kid),
  }
end

function Run:rollbackStage(index)
  local snap = self.snapshots[index]
  if not snap then return end
  local s = self.score
  for k, v in pairs(snap) do s[k] = U.copy(v) end
  self.stageResults[index] = nil
end

return Run
