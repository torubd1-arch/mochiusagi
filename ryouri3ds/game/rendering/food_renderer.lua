-- 食材・道具・完成品の描画。
-- 完成品は「お皿 → チキンライス → 正常な具 → まちがった具 → たまご → 失敗表現 → ケチャップ」
-- の順にレイヤーを重ね、dish_state の値をひとつずつ見た目に反映する。
local A = require("rendering.art")
local U = require("core.util")
local DS = require("core.dish_state")

local R = {}

local WHITE = { 1, 1, 1 }

-- ===== 色 =====
R.EGG_STOPS = {
  { 0.00, { 1.00, 0.95, 0.62 } },
  { 0.30, { 1.00, 0.90, 0.45 } },
  { 0.58, { 1.00, 0.84, 0.22 } },
  { 0.80, { 0.80, 0.50, 0.18 } },
  { 1.00, { 0.12, 0.10, 0.10 } },
}
function R.eggColor(c) return U.gradient(R.EGG_STOPS, U.clamp(c, 0, 1)) end

function R.riceColor(cook, ketchup, burn)
  local base = U.lerpColor({ 1, 0.98, 0.92 }, { 0.98, 0.93, 0.80 }, U.clamp(cook or 0, 0, 1))
  local k = U.clamp(ketchup or 0, 0, 1)
  local c
  if k < 0.55 then c = U.lerpColor(base, { 1.0, 0.55, 0.32 }, k / 0.55)
  else c = U.lerpColor({ 1.0, 0.55, 0.32 }, { 0.88, 0.08, 0.10 }, (k - 0.55) / 0.45) end
  return U.lerpColor(c, { 0.10, 0.08, 0.08 }, U.clamp(burn or 0, 0, 1) ^ 0.8)
end

-- ===== 食材・道具 =====
local items = {}

items.tamanegi = function(x, y, s)
  A.ellipse(x, y + 2 * s, 17 * s, 15 * s, { 0.96, 0.88, 0.96 })
  love.graphics.setColor(0.80, 0.62, 0.80)
  love.graphics.setLineWidth(1.5)
  love.graphics.arc("line", "open", x, y + 18 * s, 13 * s, -2.3, -0.85)
  love.graphics.arc("line", "open", x, y + 18 * s, 22 * s, -2.1, -1.05)
  love.graphics.setLineWidth(1)
  A.poly({ 0.62, 0.82, 0.32 }, { x - 3 * s, y - 11 * s, x + 3 * s, y - 11 * s, x + 1 * s, y - 20 * s, x - 2 * s, y - 20 * s }, 1.5)
  A.shine(x - 7 * s, y - 3 * s, 4 * s, 6 * s)
end

items.toriniku = function(x, y, s)
  A.ellipse(x - 4 * s, y, 17 * s, 13 * s, { 1.0, 0.78, 0.70 })
  A.ellipse(x + 9 * s, y + 3 * s, 10 * s, 9 * s, { 1.0, 0.78, 0.70 }, 0)
  love.graphics.setColor(1, 0.92, 0.85)
  love.graphics.ellipse("fill", x - 6 * s, y - 4 * s, 8 * s, 3 * s)
  love.graphics.setColor(0.95, 0.62, 0.58)
  love.graphics.ellipse("fill", x + 3 * s, y + 5 * s, 6 * s, 2.5 * s)
end

items.gohan = function(x, y, s)
  local g = love.graphics
  A.ellipse(x, y - 3 * s, 16 * s, 11 * s, { 1, 1, 0.97 })
  A.color(A.OUT); g.arc("fill", x, y - 2 * s, 20 * s, 0, math.pi)
  g.setColor(0.35, 0.60, 0.92); g.arc("fill", x, y - 2 * s, 17.5 * s, 0, math.pi)
  g.setColor(1, 1, 1, 0.8); g.rectangle("fill", x - 12 * s, y + 3 * s, 24 * s, 2.5 * s)
  g.setColor(0.9, 0.9, 0.85)
  for i = -2, 2 do g.ellipse("fill", x + i * 5 * s, y - 7 * s + (i % 2) * 3 * s, 2 * s, 1.2 * s) end
end

items.ketchup = function(x, y, s)
  A.rect(x - 10 * s, y - 10 * s, 20 * s, 28 * s, { 0.92, 0.18, 0.15 }, 6 * s)
  A.rect(x - 5 * s, y - 20 * s, 10 * s, 10 * s, WHITE, 2 * s)
  love.graphics.setColor(1, 1, 1)
  love.graphics.rectangle("fill", x - 8 * s, y, 16 * s, 8 * s, 2, 2)
  love.graphics.setColor(0.92, 0.18, 0.15)
  love.graphics.circle("fill", x, y + 4 * s, 2.5 * s)
  A.shine(x - 6 * s, y - 4 * s, 2 * s, 5 * s)
end

items.ichigo = function(x, y, s)
  local g = love.graphics
  A.color(A.OUT)
  g.polygon("fill", x - 17 * s, y - 6 * s, x + 17 * s, y - 6 * s, x, y + 19 * s)
  g.circle("fill", x - 8 * s, y - 5 * s, 11 * s); g.circle("fill", x + 8 * s, y - 5 * s, 11 * s)
  g.setColor(0.95, 0.2, 0.25)
  g.polygon("fill", x - 15 * s, y - 6 * s, x + 15 * s, y - 6 * s, x, y + 16 * s)
  g.circle("fill", x - 8 * s, y - 5 * s, 8.5 * s); g.circle("fill", x + 8 * s, y - 5 * s, 8.5 * s)
  g.setColor(1, 0.95, 0.6)
  for _, p in ipairs({ { -7, -3 }, { 2, -6 }, { 8, 0 }, { -3, 4 }, { 4, 8 }, { -9, -9 } }) do
    g.ellipse("fill", x + p[1] * s, y + p[2] * s, 1.2 * s, 1.8 * s)
  end
  A.poly({ 0.35, 0.72, 0.30 }, { x - 10 * s, y - 13 * s, x, y - 9 * s, x + 10 * s, y - 13 * s, x, y - 18 * s }, 1.5)
end

items.aisu = function(x, y, s)
  A.poly({ 0.90, 0.68, 0.40 }, { x - 11 * s, y - 2 * s, x + 11 * s, y - 2 * s, x, y + 22 * s })
  love.graphics.setColor(0.75, 0.52, 0.28)
  love.graphics.line(x - 6 * s, y + 2 * s, x + 4 * s, y + 12 * s)
  love.graphics.line(x + 6 * s, y + 2 * s, x - 4 * s, y + 12 * s)
  A.circle(x, y - 8 * s, 12 * s, { 1.0, 0.72, 0.82 })
  A.circle(x + 5 * s, y - 17 * s, 3 * s, { 0.92, 0.18, 0.25 }, 1.5)
  A.shine(x - 5 * s, y - 12 * s, 3 * s, 4 * s)
end

items.sakana = function(x, y, s)
  A.poly({ 0.40, 0.65, 0.95 }, { x + 11 * s, y, x + 22 * s, y - 10 * s, x + 22 * s, y + 10 * s })
  A.ellipse(x - 3 * s, y, 17 * s, 10 * s, { 0.48, 0.72, 0.98 })
  love.graphics.setColor(0.85, 0.93, 1)
  love.graphics.ellipse("fill", x - 4 * s, y + 4 * s, 11 * s, 4 * s)
  A.circle(x - 11 * s, y - 2 * s, 3 * s, WHITE, 1.5)
  A.color(A.OUT); love.graphics.circle("fill", x - 11 * s, y - 2 * s, 1.5 * s)
end

items.choco = function(x, y, s)
  A.rect(x - 14 * s, y - 10 * s, 28 * s, 22 * s, { 0.45, 0.26, 0.14 }, 3 * s)
  love.graphics.setColor(0.36, 0.20, 0.10)
  for i = 0, 2 do love.graphics.rectangle("fill", x - 13 * s + i * 9 * s, y - 9 * s, 1.5 * s, 20 * s) end
  love.graphics.rectangle("fill", x - 13 * s, y, 26 * s, 1.5 * s)
  A.rect(x - 15 * s, y + 4 * s, 30 * s, 10 * s, { 0.92, 0.25, 0.30 }, 2 * s)
  love.graphics.setColor(1, 0.85, 0.3)
  love.graphics.rectangle("fill", x - 15 * s, y + 7 * s, 30 * s, 2 * s)
end

items.tamago = function(x, y, s)
  A.ellipse(x, y, 13 * s, 16 * s, { 1.0, 0.97, 0.90 })
  A.shine(x - 5 * s, y - 6 * s, 3 * s, 5 * s)
end

items.mikan = function(x, y, s)
  A.circle(x, y + 2 * s, 15 * s, { 1.0, 0.62, 0.15 })
  love.graphics.setColor(1, 0.75, 0.35)
  for i = 0, 4 do love.graphics.circle("fill", x - 6 * s + i * 3 * s, y + 6 * s - (i % 2) * 3 * s, 1 * s) end
  A.ellipse(x + 5 * s, y - 13 * s, 6 * s, 3 * s, { 0.35, 0.72, 0.30 }, 1.5)
  A.shine(x - 6 * s, y - 3 * s, 3 * s, 4 * s)
end

items.jagaimo = function(x, y, s)
  A.ellipse(x, y, 18 * s, 13 * s, { 0.85, 0.66, 0.40 })
  love.graphics.setColor(0.65, 0.48, 0.28)
  for _, p in ipairs({ { -8, -3 }, { 4, -5 }, { 9, 4 }, { -2, 5 } }) do
    love.graphics.circle("fill", x + p[1] * s, y + p[2] * s, 1.5 * s)
  end
end

items.ball = function(x, y, s)
  local g = love.graphics
  A.circle(x, y, 16 * s, WHITE)
  g.setColor(0.95, 0.25, 0.25); g.arc("fill", x, y, 16 * s, -math.pi / 2 - 0.5, -math.pi / 2 + 0.5)
  g.setColor(0.25, 0.55, 0.95); g.arc("fill", x, y, 16 * s, math.pi / 6 - 0.5, math.pi / 6 + 0.5)
  g.setColor(1.0, 0.85, 0.2); g.arc("fill", x, y, 16 * s, math.pi * 5 / 6 - 0.5, math.pi * 5 / 6 + 0.5)
  A.circle(x, y, 3 * s, WHITE, 1.5)
  A.shine(x - 6 * s, y - 7 * s, 3 * s, 4 * s)
end

-- 道具
local METAL = { 0.82, 0.86, 0.90 }
local HANDLE = { 0.62, 0.38, 0.20 }

items.houchou = function(x, y, s)
  A.rect(x + 6 * s, y - 4 * s, 18 * s, 8 * s, HANDLE, 3 * s)
  A.poly(METAL, { x - 22 * s, y + 4 * s, x + 6 * s, y + 5 * s, x + 6 * s, y - 9 * s, x - 14 * s, y - 9 * s })
  A.shine(x - 8 * s, y - 4 * s, 9 * s, 1.5 * s)
end

items.otama = function(x, y, s)
  A.line(x + 2 * s, y - 2 * s, x + 18 * s, y - 20 * s, METAL, 4 * s)
  A.circle(x - 6 * s, y + 6 * s, 11 * s, METAL)
  love.graphics.setColor(0.62, 0.66, 0.72)
  love.graphics.circle("fill", x - 6 * s, y + 6 * s, 7 * s)
end

items.fork = function(x, y, s)
  A.line(x, y, x, y + 20 * s, METAL, 4 * s)
  A.rect(x - 8 * s, y - 6 * s, 16 * s, 7 * s, METAL, 2 * s)
  for i = -1, 2 do
    A.rect(x - 8 * s + (i + 1) * 4.5 * s - 0.5 * s, y - 20 * s, 2.5 * s, 15 * s, METAL, 1, 1.5)
  end
end

items.furaigaeshi = function(x, y, s)
  A.line(x, y + 4 * s, x, y + 22 * s, HANDLE, 5 * s)
  A.rect(x - 11 * s, y - 20 * s, 22 * s, 22 * s, METAL, 3 * s)
  love.graphics.setColor(0.55, 0.58, 0.62)
  for i = -1, 1 do love.graphics.rectangle("fill", x + i * 6 * s - 1, y - 15 * s, 2.5 * s, 12 * s) end
end

items.furaipan = function(x, y, s)
  A.line(x + 14 * s, y + 2 * s, x + 28 * s, y - 4 * s, { 0.25, 0.22, 0.22 }, 5 * s)
  A.circle(x - 4 * s, y + 2 * s, 17 * s, { 0.30, 0.30, 0.33 })
  love.graphics.setColor(0.18, 0.18, 0.20)
  love.graphics.circle("fill", x - 4 * s, y + 2 * s, 13 * s)
  A.shine(x - 10 * s, y - 4 * s, 4 * s, 2 * s, 0.5)
end

items.nabe = function(x, y, s)
  A.rect(x - 24 * s, y - 4 * s, 7 * s, 5 * s, { 0.25, 0.22, 0.22 }, 2)
  A.rect(x + 17 * s, y - 4 * s, 7 * s, 5 * s, { 0.25, 0.22, 0.22 }, 2)
  A.rect(x - 18 * s, y - 8 * s, 36 * s, 24 * s, { 0.85, 0.35, 0.30 }, 5 * s)
  A.ellipse(x, y - 9 * s, 19 * s, 5 * s, { 0.75, 0.78, 0.82 })
  A.circle(x, y - 15 * s, 3 * s, { 0.25, 0.22, 0.22 }, 1.5)
end

items.osara = function(x, y, s)
  A.ellipse(x, y, 22 * s, 13 * s, WHITE)
  love.graphics.setColor(0.45, 0.68, 0.95)
  love.graphics.setLineWidth(2)
  love.graphics.ellipse("line", x, y, 18 * s, 10 * s)
  love.graphics.setLineWidth(1)
end

items.baketsu = function(x, y, s)
  local g = love.graphics
  A.color(A.OUT); g.setLineWidth(3); g.arc("line", "open", x, y - 8 * s, 15 * s, math.pi, 2 * math.pi); g.setLineWidth(1)
  A.poly({ 0.35, 0.62, 0.95 }, { x - 17 * s, y - 8 * s, x + 17 * s, y - 8 * s, x + 12 * s, y + 18 * s, x - 12 * s, y + 18 * s })
  g.setColor(1, 1, 1, 0.5); g.rectangle("fill", x - 14 * s, y - 2 * s, 28 * s, 3 * s)
end

items.awatateki = function(x, y, s)
  local g = love.graphics
  A.line(x, y + 6 * s, x, y + 22 * s, HANDLE, 5 * s)
  A.color(A.OUT); g.setLineWidth(3.5)
  g.ellipse("line", x, y - 6 * s, 10 * s, 15 * s); g.ellipse("line", x, y - 6 * s, 4 * s, 15 * s)
  g.setColor(METAL[1], METAL[2], METAL[3]); g.setLineWidth(2)
  g.ellipse("line", x, y - 6 * s, 10 * s, 15 * s); g.ellipse("line", x, y - 6 * s, 4 * s, 15 * s)
  g.setLineWidth(1)
end

R.items = items

function R.drawItem(id, x, y, s)
  local f = items[id]
  if f then f(x, y, s or 1) else A.circle(x, y, 12 * (s or 1), { 0.8, 0.8, 0.8 }) end
end

-- ===== 切った具（ご飯にまざる小さな具） =====
function R.drawBit(kind, x, y, sz, rot)
  local g = love.graphics
  local c = kind == "tamanegi" and { 0.97, 0.92, 0.97 } or { 1.0, 0.80, 0.68 }
  g.push(); g.translate(x, y); g.rotate(rot or 0)
  A.rect(-sz / 2, -sz / 2, sz, sz * 0.8, c, sz * 0.25, 1.2)
  g.pop()
end

-- ===== 完成品 =====
-- 卵（ケチャップを描く面）の中心と大きさ。描画とタッチ判定の両方で使う
function R.eggGeometry(d, cx, cy, s, noOffset)
  local ox = cx + (noOffset and 0 or d.plateX * 62 * s)
  local oy = cy + (noOffset and 0 or d.plateY * 36 * s)
  local wrapped = (d.foldL + d.foldR) / 2
  local open = wrapped < 0.25
  local eggScale = d.eggsIn >= 2 and 1 or (d.eggsIn == 1 and 0.86 or 0.7)
  local flat = d.flat
  local erx = 56 * s * eggScale * (1 + flat * 0.35)
  local ery = 30 * s * eggScale * (1 - flat * 0.5)
  local shift = (d.foldR - d.foldL) * 14 * s
  if not open then erx = erx * (0.62 + 0.38 * wrapped) end
  return { ox = ox, oy = oy, ex = ox + shift, ey = oy - 4 * s, erx = erx, ery = ery, open = open, eggScale = eggScale, flat = flat }
end

-- d: dish_state, cx, cy: お皿の中心, s: 大きさ, t: 時間（けむりのゆらぎ用）
-- opts.noPlate: お皿を描かない, opts.noOffset: 盛り付けのずれを無視
function R.drawOmurice(d, cx, cy, s, t, opts)
  local g = love.graphics
  t = t or 0
  opts = opts or {}
  local rnd = U.rng(d.seed or 1)
  local function r01() return rnd() end

  -- 1. お皿
  if not opts.noPlate then
    A.ellipse(cx, cy + 4 * s, 86 * s, 54 * s, { 0.45, 0.68, 0.95 })
    g.setColor(1, 1, 1); g.ellipse("fill", cx, cy + 2 * s, 80 * s, 49 * s)
    g.setColor(0.90, 0.94, 1.0); g.ellipse("fill", cx, cy + 5 * s, 60 * s, 34 * s)
    g.setColor(1, 1, 1, 0.8); g.ellipse("fill", cx - 40 * s, cy - 22 * s, 14 * s, 5 * s)
  end

  -- 卵の飛び散り（お皿のまわり）
  local splats = opts.noPlate and 0 or math.floor(d.splatter * 9)
  for _ = 1, splats do
    local a, rr = r01() * math.pi * 2, 0.75 + r01() * 0.35
    A.ellipse(cx + math.cos(a) * 82 * s * rr, cy + math.sin(a) * 52 * s * rr, (3 + r01() * 4) * s, (2 + r01() * 3) * s, { 1, 0.88, 0.35 }, 1)
  end

  -- 盛り付けの位置（お皿からのずれ）
  local geo = R.eggGeometry(d, cx, cy, s, opts.noOffset)
  local ox, oy, ex, ey, erx, ery = geo.ox, geo.oy, geo.ex, geo.ey, geo.erx, geo.ery
  local open, eggScale, flat = geo.open, geo.eggScale, geo.flat

  local riceC = R.riceColor(d.riceCook, d.ketchup, d.riceBurn)
  local eggC = R.eggColor(d.eggCook)
  local stage = DS.eggStage(d.eggCook)

  -- ご飯の飛び散り（いためるときの飛び散り＋大ばくはつ）
  local grains = opts.noPlate and 0 or math.floor(d.riceScatter * 14 + d.burst * 30)
  for _ = 1, grains do
    local a, rr = r01() * math.pi * 2, 0.45 + r01() * (0.6 + d.burst * 0.6)
    local gx, gy = cx + math.cos(a) * 80 * s * rr, cy + math.sin(a) * 50 * s * rr
    A.ellipse(gx, gy, 3 * s, 2 * s, riceC, 1)
  end

  -- 液状の卵はお皿に流れ出す
  if stage == 1 then
    A.ellipse(ex, oy + 8 * s, erx * 1.35, ery * 1.25, eggC, 1.5, 0.9)
  end

  -- 2. チキンライス（はみ出し量に応じて卵の外へ出る）
  local rrx = 50 * s * (1 + d.spill * 0.45 + d.burst * 0.3) * (1 + flat * 0.3)
  local rry = 26 * s * (1 + d.spill * 0.25) * (1 - flat * 0.4)
  local function rice()
    A.ellipse(ox, oy, rrx, rry, riceC)
    g.setColor(1, 1, 1, 0.35)
    for _ = 1, 10 do g.ellipse("fill", ox + (r01() - 0.5) * rrx * 1.6, oy + (r01() - 0.5) * rry * 1.4, 2.2 * s, 1.3 * s) end
    -- 3. 正常な具（切り方で大きさが変わる）
    local big = d.cutsDone < 3
    local crumbs = d.cutMess > 0.5
    local nb = big and 3 or (crumbs and 12 or 8)
    for i = 1, nb do
      local bx = ox + (r01() - 0.5) * rrx * 1.6
      local by = oy + (r01() - 0.5) * rry * 1.2
      local uneven = 1 + (1 - d.cutPrecision) * (r01() - 0.3) * 1.6
      local sz = (big and 13 or (crumbs and 2.5 or 6)) * s * uneven
      R.drawBit(i % 2 == 0 and "tamanegi" or "toriniku", bx, by, math.max(2, sz), r01() * 3)
    end
    if d.riceBurn > 0.4 then
      g.setColor(0.08, 0.06, 0.06, d.riceBurn * 0.8)
      for _ = 1, 6 do g.circle("fill", ox + (r01() - 0.5) * rrx * 1.5, oy + (r01() - 0.5) * rry, (3 + r01() * 5) * s) end
    end
  end

  -- 4. たまご（たたんでいないときは、広がった卵の上にご飯がのる）
  local function egg()
    if open then
      A.ellipse(ox, oy + 2 * s, 74 * s * eggScale, 44 * s * eggScale, eggC, nil, stage == 1 and 0.85 or 1)
    else
      A.ellipse(ex, ey, erx, ery, eggC, nil, stage == 1 and 0.85 or 1)
    end
    local px, py, prx, pry = ex, ey, erx, ery
    if open then px, py, prx, pry = ox, oy + 2 * s, 74 * s * eggScale, 44 * s * eggScale end
    -- 混ざっていない：白身のすじと黄身のかたまり
    if d.mix < 0.6 then
      local k = (0.6 - d.mix) / 0.6
      g.setColor(1, 1, 0.97, 0.85 * k)
      for _ = 1, 4 do
        g.ellipse("fill", px + (r01() - 0.5) * prx * 1.3, py + (r01() - 0.5) * pry, (8 + r01() * 8) * s, 3 * s)
      end
      g.setColor(1.0, 0.62, 0.10, 0.9 * k)
      for _ = 1, 2 do g.circle("fill", px + (r01() - 0.5) * prx, py + (r01() - 0.5) * pry * 0.8, 6 * s) end
    end
    -- 焼きむら・こげ
    if stage >= 4 then
      local n = stage == 5 and 10 or 5
      g.setColor(0.35, 0.18, 0.08, stage == 5 and 0.9 or 0.55)
      for _ = 1, n do g.circle("fill", px + (r01() - 0.5) * prx * 1.5, py + (r01() - 0.5) * pry * 1.2, (3 + r01() * 5) * s) end
    end
    -- 半生はてかてか
    if stage <= 2 then
      g.setColor(1, 1, 1, 0.5)
      for _ = 1, 4 do g.ellipse("fill", px + (r01() - 0.5) * prx * 1.2, py + (r01() - 0.5) * pry, 6 * s, 2.5 * s) end
    end
    -- 泡
    local bubbles = math.floor(d.foam * 14)
    for _ = 1, bubbles do
      local bx, by = px + (r01() - 0.5) * prx * 1.7, py + (r01() - 0.5) * pry * 1.5
      local br = (2 + r01() * 4) * s
      g.setColor(1, 1, 1, 0.75); g.circle("fill", bx, by, br)
      g.setColor(0.9, 0.95, 1, 0.9); g.circle("fill", bx - br * 0.3, by - br * 0.3, br * 0.35)
    end
    -- つや
    if stage == 3 then A.shine(px - prx * 0.35, py - pry * 0.45, prx * 0.35, pry * 0.18) end
  end

  if open then
    egg(); rice()
  else
    rice(); egg()
  end

  -- 6. 失敗表現：破れ（中のご飯が見える）
  if not open then
    local holes = math.ceil(d.tear * 4 - 0.01)
    for _ = 1, holes do
      local hx, hy = ex + (r01() - 0.5) * erx * 1.2, ey + (r01() - 0.5) * ery * 0.9
      A.ellipse(hx, hy, (5 + r01() * 5) * s, (3 + r01() * 3) * s, riceC, 1.5)
    end
  end
  -- 殻
  for _ = 1, d.shellEggs * 3 do
    local hx, hy = ex + (r01() - 0.5) * erx * 1.4, ey + (r01() - 0.5) * ery * 1.1
    local sz = (3 + r01() * 3) * s
    A.poly({ 1, 0.97, 0.9 }, { hx - sz, hy, hx, hy - sz, hx + sz, hy + sz * 0.4 }, 1.2)
  end

  -- 5. まちがった具（卵からはみ出したり、上にのったり）
  local spots = { { -0.55, -0.55 }, { 0.5, -0.6 }, { -0.85, 0.15 }, { 0.85, 0.1 }, { 0, -0.75 }, { -0.3, 0.55 }, { 0.35, 0.5 }, { 0.0, 0.1 } }
  for i, id in ipairs(d.wrong) do
    local sp = spots[(i - 1) % #spots + 1]
    local wx, wy = ex + sp[1] * erx, ey + sp[2] * ery * 1.2
    if id == "aisu" then
      -- とけたアイス
      A.ellipse(wx, wy + 8 * s, 14 * s, 6 * s, { 1.0, 0.72, 0.82 }, 1.5)
    end
    g.push(); g.translate(wx, wy); g.rotate((r01() - 0.5) * 1.2); g.translate(-wx, -wy)
    R.drawItem(id, wx, wy, 0.55 * s)
    g.pop()
  end

  -- けむり（こげているとき）
  if d.eggCook > 0.88 or d.riceBurn > 0.6 then
    for i = 1, 3 do
      local k = ((t * 0.6 + i / 3) % 1)
      g.setColor(0.3, 0.28, 0.28, 0.5 * (1 - k))
      g.circle("fill", ex + (i - 2) * 18 * s + math.sin(t * 2 + i) * 4 * s, ey - ery - k * 40 * s, (6 + k * 10) * s)
    end
  end

  -- 7. ケチャップの絵
  R.drawKetchup(d.ketchupArt, ex, ey, s)
end

-- ケチャップの座標（-100..100）を画面座標へ
function R.artToScreen(ax, ay, ex, ey, s)
  return ex + ax / 100 * 70 * s, ey + ay / 100 * 42 * s
end

function R.screenToArt(px, py, ex, ey, s)
  return U.clamp(U.round((px - ex) / (70 * s) * 100), -100, 100), U.clamp(U.round((py - ey) / (42 * s) * 100), -100, 100)
end

function R.drawKetchup(art, ex, ey, s)
  if not art then return end
  local g = love.graphics
  local w = math.max(3, 5 * s)
  for _, st in ipairs(art) do
    local pts = {}
    for j = 1, #st - 1, 2 do
      local px, py = R.artToScreen(st[j], st[j + 1], ex, ey, s)
      pts[#pts + 1] = px; pts[#pts + 1] = py
    end
    -- 濃い赤のふち → 赤 → つや
    g.setColor(0.60, 0.05, 0.05)
    if #pts >= 4 then g.setLineWidth(w + 2); g.line(pts) end
    for j = 1, #pts - 1, 2 do g.circle("fill", pts[j], pts[j + 1], (w + 2) / 2) end
    g.setColor(0.90, 0.12, 0.10)
    if #pts >= 4 then g.setLineWidth(w); g.line(pts) end
    for j = 1, #pts - 1, 2 do g.circle("fill", pts[j], pts[j + 1], w / 2) end
    g.setLineWidth(1)
  end
end

return R
