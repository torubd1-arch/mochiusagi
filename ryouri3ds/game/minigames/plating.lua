-- ミニゲーム：もりつけ
-- フライパンのオムライスを、お皿のまん中へドラッグする。
-- 勢いよくたたきつけるとぺちゃんこ、お皿の外に置くとはみだす。
-- cfg: time, points
local C = require("minigames.common")
local A = require("rendering.art")
local UI = require("rendering.ui")
local R = require("rendering.food_renderer")
local DS = require("core.dish_state")
local U = require("core.util")

local M = {}
M.__index = M

local PANX, PANY = 78, 120
local PLX, PLY, PLRX, PLRY = 222, 128, 86, 54
local S = 0.62 -- オムライスの大きさ
M.SLAM_SPEED = 900

function M.new(cfg, ctx)
  local self = setmetatable(C.base(cfg, ctx), M)
  self.x, self.y = PANX, PANY
  self.drag = nil
  self.placed = false
  self.flat = 0
  self.vx, self.vy = 0, 0
  self.endT = nil
  self.preview = ctx and ctx.dish and U.copy(ctx.dish) or DS.ideal(1)
  self.preview.plateX, self.preview.plateY, self.preview.flat = 0, 0, 0
  return self
end

function M:pressed(x, y)
  if self.placed then return end
  if U.dist(x, y, self.x, self.y) < 52 then
    self.drag = { ox = self.x - x, oy = self.y - y, lx = x, ly = y, lt = self.t }
  end
end

function M:moved(x, y)
  local dr = self.drag
  if not dr then return end
  local dt = math.max(self.t - dr.lt, 1 / 120)
  self.vx, self.vy = (x - dr.lx) / dt, (y - dr.ly) / dt
  dr.lx, dr.ly, dr.lt = x, y, self.t
  self.x = U.clamp(x + dr.ox, 20, 300)
  self.y = U.clamp(y + dr.oy, 20, 220)
end

function M:released(x, y)
  local dr = self.drag
  self.drag = nil
  if not dr or self.placed then return end
  local dx, dy = (self.x - PLX) / PLRX, (self.y - PLY) / PLRY
  local dist = math.sqrt(dx * dx + dy * dy)
  if dist > 1.6 then
    -- お皿から遠すぎる：もとの場所へもどる
    self.x, self.y = PANX, PANY
    C.say(self, "おさらは 右だよ！", "explain")
    return
  end
  self:place(dx, dy, math.sqrt(self.vx * self.vx + self.vy * self.vy))
end

function M:place(dx, dy, speed)
  self.placed = true
  local dist = math.sqrt(dx * dx + dy * dy)
  if dist > 1.2 then dx, dy = dx / dist * 1.2, dy / dist * 1.2 end
  self.px, self.py = dx, dy
  self.x, self.y = PLX + dx * PLRX, PLY + dy * PLRY
  if speed > M.SLAM_SPEED then
    self.flat = U.clamp(0.3 + (speed - M.SLAM_SPEED) / 900, 0.3, 1)
    C.sound(self, "scatter")
    C.say(self, "ベチャッ！ ぺちゃんこだー！", "fail")
    local fx = C.fx(self); if fx then fx:splash(self.x, self.y, 10, R.riceColor(1, 0.55, 0), "grain", 200) end
  elseif dist < 0.25 then
    C.sound(self, "correct")
    local fx = C.fx(self); if fx then fx:burstStars(self.x, self.y - 20, 8) end
    C.say(self, "ぴったり！", "success")
  else
    C.sound(self, "select")
  end
  self.endT = 0
end

function M:update(dt)
  self.t = self.t + dt
  if self.endT then
    self.endT = self.endT + dt
    if self.endT > 0.9 then self.done = true end
  end
end

function M.evaluate(dx, dy, flat)
  local dist = math.sqrt(dx * dx + dy * dy)
  return U.clamp(1 - math.max(0, dist - 0.15) / 0.9, 0, 1) * (1 - flat * 0.7)
end

function M:finish(timeUp)
  if not self.placed then
    -- 時間切れ：先生があわてて置く（はしっこ）
    self.px, self.py = 0.95, 0.4
    self.flat = 0
  end
  local q = self.placed and M.evaluate(self.px, self.py, self.flat) or 0
  local d = self.ctx and self.ctx.dish
  if d then d.plateX, d.plateY, d.flat = self.px, self.py, self.flat end
  local special
  local dist = math.sqrt(self.px * self.px + self.py * self.py)
  if self.flat >= 0.3 then special = "flat" elseif dist > 0.6 then special = "off" end
  return { quality = q, special = special }
end

function M:drawBottom()
  A.tiles(0, 0, 320, 240)
  C.drawPan(PANX, PANY, 62)
  -- お皿
  A.ellipse(PLX, PLY + 4, PLRX, PLRY, { 0.45, 0.68, 0.95 })
  love.graphics.setColor(1, 1, 1); love.graphics.ellipse("fill", PLX, PLY + 2, PLRX - 6, PLRY - 5)
  love.graphics.setColor(0.9, 0.94, 1); love.graphics.ellipse("fill", PLX, PLY + 5, PLRX * 0.7, PLRY * 0.65)
  -- まん中の目じるし
  love.graphics.setColor(1, 0.6, 0.6, 0.5 + 0.3 * math.sin(self.t * 5))
  love.graphics.circle("fill", PLX, PLY, 5)
  local pv = self.preview
  pv.flat = self.flat
  local s = S * (self.drag and 1.08 or 1)
  R.drawOmurice(pv, self.x, self.y, s, self.t, { noPlate = true, noOffset = true })
  if not self.placed and not self.drag then
    local p = math.sin(self.t * 6) * 6
    A.poly(UI.RED, { 140 + p, 110, 140 + p, 130, 158 + p, 120 }, 2)
  end
  UI.text("おさらへ ドラッグ！", 0, 4, 14, UI.INK, "center", 320, true)
end

function M:drawExample(x, y, w, h, t)
  local k = (t % 2) / 2
  A.ellipse(x + w * 0.72, y + h * 0.55, 30, 18, { 1, 1, 1 }, 1.5)
  local ox = U.lerp(x + w * 0.25, x + w * 0.72, U.clamp(k * 1.4, 0, 1))
  A.ellipse(ox, y + h * 0.5, 18, 10, R.eggColor(0.58), 1.5)
  C.drawPen(ox, y + h * 0.5)
end

return M
