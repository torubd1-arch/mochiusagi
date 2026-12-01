-- 汎用ユーティリティ（love に依存しない純粋な関数だけを置く）
local U = {}

function U.clamp(v, lo, hi)
  if v ~= v then return lo end -- NaN 対策
  if v < lo then return lo end
  if v > hi then return hi end
  return v
end

function U.lerp(a, b, t) return a + (b - a) * t end

function U.round(v) return math.floor(v + 0.5) end

function U.lerpColor(c1, c2, t)
  return { U.lerp(c1[1], c2[1], t), U.lerp(c1[2], c2[2], t), U.lerp(c1[3], c2[3], t), U.lerp(c1[4] or 1, c2[4] or 1, t) }
end

-- 色の段階リスト {{t, color}, ...} から t の位置の色を補間する
function U.gradient(stops, t)
  if t <= stops[1][1] then return stops[1][2] end
  for i = 2, #stops do
    if t <= stops[i][1] then
      local a, b = stops[i - 1], stops[i]
      return U.lerpColor(a[2], b[2], (t - a[1]) / (b[1] - a[1]))
    end
  end
  return stops[#stops][2]
end

function U.inRect(x, y, r)
  return x >= r.x and x <= r.x + r.w and y >= r.y and y <= r.y + r.h
end

function U.dist(x1, y1, x2, y2)
  local dx, dy = x2 - x1, y2 - y1
  return math.sqrt(dx * dx + dy * dy)
end

-- 角度差を -pi..pi に正規化する
function U.angleDiff(a, b)
  local d = b - a
  while d > math.pi do d = d - 2 * math.pi end
  while d < -math.pi do d = d + 2 * math.pi end
  return d
end

function U.copy(t)
  if type(t) ~= "table" then return t end
  local r = {}
  for k, v in pairs(t) do r[k] = U.copy(v) end
  return r
end

function U.shuffle(list, rand)
  rand = rand or math.random
  for i = #list, 2, -1 do
    local j = rand(1, i)
    list[i], list[j] = list[j], list[i]
  end
  return list
end

function U.pick(list, rand)
  rand = rand or math.random
  if #list == 0 then return nil end
  return list[rand(1, #list)]
end

-- 決まった種から同じ乱数列を返す（完成品を毎回同じ見た目で再描画するため）
function U.rng(seed)
  local s = math.floor(seed or 1) % 2147483647
  if s <= 0 then s = s + 2147483646 end
  return function(a, b)
    s = (s * 16807) % 2147483647
    local f = (s - 1) / 2147483646
    if a == nil then return f end
    if b == nil then return math.floor(f * a) + 1 end
    return a + math.floor(f * (b - a + 1))
  end
end

-- イージング
function U.easeOutBack(t)
  local c1, c3 = 1.70158, 2.70158
  return 1 + c3 * (t - 1) ^ 3 + c1 * (t - 1) ^ 2
end

function U.easeOutQuad(t) return 1 - (1 - t) * (1 - t) end

function U.easeInOut(t) return t < 0.5 and 2 * t * t or 1 - (-2 * t + 2) ^ 2 / 2 end

return U
