-- 採点・記録更新（love に依存しない）
local U = require("core.util")

local S = {}

-- 成功度 0..1 を配点の点数にする（段階評価。0〜上限に必ず収める）
function S.points(quality, max)
  if type(quality) ~= "number" then quality = 0 end
  return U.clamp(U.round(U.clamp(quality, 0, 1) * max), 0, max)
end

function S.stars(score)
  if score >= 90 then return 3 end
  if score >= 70 then return 2 end
  if score >= 50 then return 1 end
  return 0
end

-- 結果発表の得点帯
function S.band(score)
  if score >= 90 then return "great" end
  if score >= 70 then return "good" end
  if score >= 30 then return "odd" end
  return "shock"
end

-- parts: { {category=, points=, max=}, ... }
-- categories: { {id=, label=, max=}, ... }
-- 返り値：合計点, カテゴリ別 { [id] = 点数 }
function S.total(parts, categories)
  local byCat = {}
  for _, c in ipairs(categories) do byCat[c.id] = 0 end
  for _, p in ipairs(parts) do
    if byCat[p.category] ~= nil then
      byCat[p.category] = byCat[p.category] + U.clamp(p.points or 0, 0, p.max or 0)
    end
  end
  local sum = 0
  for _, c in ipairs(categories) do
    byCat[c.id] = U.clamp(byCat[c.id], 0, c.max)
    sum = sum + byCat[c.id]
  end
  return U.clamp(sum, 0, 100), byCat
end

-- 料理を1回完成させたときの記録更新
function S.applyResult(data, recipeId, score)
  local r = data.recipes[recipeId]
  if not r then
    r = { best = 0, plays = 0, bestStars = 0, stars = {} }
    data.recipes[recipeId] = r
  end
  local prevBest, firstPlay = r.best, r.plays == 0
  r.plays = r.plays + 1
  -- 2回目以降で前の最高点を超えたら「さいこう きろく こうしん」
  local isNewBest = (not firstPlay) and score > prevBest
  if score > r.best then r.best = score end
  local st = S.stars(score)
  for i = 1, st do r.stars[i] = true end
  if st > r.bestStars then r.bestStars = st end
  return { isNewBest = isNewBest, firstPlay = firstPlay, prevBest = prevBest, plays = r.plays, stars = st }
end

function S.addHistory(data, entry, max)
  max = max or 20
  table.insert(data.history, 1, entry)
  while #data.history > max do table.remove(data.history) end
end

return S
