-- ミニゲーム：つつむ
-- 卵の左がわ・右がわを、それぞれまん中へドラッグしてご飯をつつむ。
-- cfg: time, points
local C = require("minigames.common")
local A = require("rendering.art")
local UI = require("rendering.ui")
local R = require("rendering.food_renderer")
local P = require("core.platform")
local U = require("core.util")

local M = {}
M.__index = M

local CX, CY = 160, 122
local ERX, ERY = 100, 66          -- 広げた卵
local HL, HR = 114, 206           -- 折り目
local LEFT0, RIGHT0 = CX - ERX, CX + ERX
local TARGET = CX
M.TEAR_SPEED = 1100               -- これより速く動かすと破れる（px/s）

function M.new(cfg, ctx)
  local self = setmetatable(C.base(cfg, ctx), M)
  self.L, self.Rr = LEFT0, RIGHT0
  self.doneL, self.doneR = false, false
  self.accL, self.accR = 0, 0
  self.tear, self.burst = 0, 0
  self.drag = nil
  self.endT = nil
  self.holes = {}
  return self
end

local function flapEdge(side, fingerX)
  if side == "L" then return U.clamp(fingerX, LEFT0, HL + (HL - LEFT0)) end
  return U.clamp(fingerX, HR - (RIGHT0 - HR), RIGHT0)
end

function M:pressed(x, y)
  if self.endT then return end
  if math.abs(y - CY) > ERY + 20 then return end
  if not self.doneL and x < HL + 6 then
    self.drag = { side = "L", lx = x, lt = self.t, tore = false, push = 0 }
  elseif not self.doneR and x > HR - 6 then
    self.drag = { side = "R", lx = x, lt = self.t, tore = false, push = 0 }
  end
end

function M:moved(x, y)
  local dr = self.drag
  if not dr then return end
  local dt = math.max(self.t - dr.lt, 1 / 120)
  local v = math.abs(x - dr.lx) / dt
  dr.lx, dr.lt = x, self.t
  if dr.side == "L" then
    self.L = flapEdge("L", x)
    dr.push = math.max(dr.push, x - (HL + (HL - LEFT0)) )
  else
    self.Rr = flapEdge("R", x)
    dr.push = math.max(dr.push, (HR - (RIGHT0 - HR)) - x)
  end
  if v > M.TEAR_SPEED and not dr.tore and math.abs(x - (dr.side == "L" and LEFT0 or RIGHT0)) > 20 then
    dr.tore = true
    self.tear = math.min(1, self.tear + 0.4)
    self.holes[#self.holes + 1] = { x = x, y = CY + (math.random() - 0.5) * 40 }
    C.sound(self, "fail")
    C.say(self, "たまごが やぶれたー！", "surprise")
  end
end

function M:released(x, y)
  local dr = self.drag
  self.drag = nil
  if not dr then return end
  local edge = dr.side == "L" and self.L or self.Rr
  local acc = U.clamp(1 - math.abs(edge - TARGET) / 45, 0, 1)
  -- 押しこみすぎ → ご飯が飛び出す
  if dr.push > 24 then
    self.burst = math.min(1, self.burst + 0.5)
    acc = acc * 0.5
    local fx = C.fx(self)
    if fx then fx:splash(CX, CY, 14, R.riceColor(1, 0.55, 0), "grain", 260) end
    C.sound(self, "scatter")
    C.say(self, "おしこみすぎ！ ごはんが とびでたー！", "fail")
  else
    C.sound(self, "mix")
    if acc > 0.85 then
      local fx = C.fx(self); if fx then fx:burstStars(edge, CY - 30, 5, 80) end
    end
  end
  if dr.side == "L" then self.doneL, self.accL = true, acc else self.doneR, self.accR = true, acc end
  if self.doneL and self.doneR then
    self.endT = 0
    if self.burst >= 1 then C.say(self, "ごはんが だいばくはつだー！", "fail") end
  end
end

function M:update(dt)
  self.t = self.t + dt
  if self.endT then
    self.endT = self.endT + dt
    if self.endT > 0.9 then self.done = true end
  end
end

function M.evaluate(m)
  local avg = (m.accL + m.accR) / 2
  local bal = (1 - math.abs(m.accL - m.accR)) * math.min(1, avg * 2)
  return U.clamp(0.8 * avg + 0.2 * bal - 0.5 * m.tear - 0.5 * m.burst, 0, 1)
end

function M:finish()
  local m = { accL = self.doneL and self.accL or 0, accR = self.doneR and self.accR or 0, tear = self.tear, burst = self.burst }
  local q = M.evaluate(m)
  local d = self.ctx and self.ctx.dish
  local spill = U.clamp(1 - (m.accL + m.accR) / 2 + self.burst * 0.3, 0, 1)
  if d then
    d.foldL, d.foldR = m.accL, m.accR
    d.tear, d.burst, d.spill = self.tear, self.burst, spill
    d.wrapFail = q < 0.2
  end
  local special
  if self.burst >= 0.5 then special = "burst"
  elseif self.tear > 0 then special = "tear"
  elseif spill > 0.4 then special = "spill" end
  return { quality = q, special = special }
end

function M:drawFlap(side, edge, col)
  local g = love.graphics
  if side == "L" then
    if edge <= HL then
      -- まだ折り目の左：広がったまま（持ち上がると細くなる）
      P.scissor(LEFT0 - 4, 0, HL - LEFT0 + 4, 240)
      A.ellipse(HL, CY, HL - edge + 0.01, ERY, col, 2.5)
      P.scissor()
    else
      P.scissor(HL, 0, edge - HL + 4, 240)
      local under = U.lerpColor(col, { 0.95, 0.75, 0.3 }, 0.35)
      A.ellipse(HL, CY, edge - HL, ERY * 0.96, under, 2.5)
      P.scissor()
    end
  else
    if edge >= HR then
      P.scissor(HR, 0, RIGHT0 - HR + 4, 240)
      A.ellipse(HR, CY, edge - HR + 0.01, ERY, col, 2.5)
      P.scissor()
    else
      P.scissor(edge - 4, 0, HR - edge + 4, 240)
      local under = U.lerpColor(col, { 0.95, 0.75, 0.3 }, 0.35)
      A.ellipse(HR, CY, HR - edge, ERY * 0.96, under, 2.5)
      P.scissor()
    end
  end
end

function M:drawBottom()
  local g = love.graphics
  A.tiles(0, 0, 320, 240)
  C.drawPan(CX, CY, 108)
  local d = self.ctx and self.ctx.dish
  local col = R.eggColor(d and d.eggCook or 0.58)
  local rc = d and R.riceColor(d.riceCook, d.ketchup, d.riceBurn) or R.riceColor(1, 0.55, 0)
  -- まん中の卵
  P.scissor(HL, 0, HR - HL, 240)
  A.ellipse(CX, CY, ERX, ERY, col, 2.5)
  P.scissor()
  -- ご飯
  local rs = 1 + self.burst * 0.4
  A.ellipse(CX, CY, 44 * rs, 34 * rs, rc)
  g.setColor(1, 1, 1, 0.35)
  for i = 1, 8 do g.ellipse("fill", CX - 30 + (i * 37) % 60, CY - 20 + (i * 23) % 40, 2.5, 1.5) end
  for i = 1, 5 do R.drawBit(i % 2 == 0 and "tamanegi" or "toriniku", CX - 26 + (i * 29) % 52, CY - 16 + (i * 19) % 32, 7, i) end
  if d then
    for i, id in ipairs(d.wrong) do R.drawItem(id, CX - 24 + (i - 1) * 16, CY - 8 + (i % 2) * 14, 0.5) end
  end
  self:drawFlap("L", self.L, col)
  self:drawFlap("R", self.Rr, col)
  for _, h in ipairs(self.holes) do A.ellipse(h.x, h.y, 8, 5, rc, 1.5) end
  -- 矢印のヒント
  local pulse = math.sin(self.t * 6) * 6
  if not self.doneL and not (self.drag and self.drag.side == "L") then
    A.poly(UI.RED, { 70 + pulse, CY - 12, 70 + pulse, CY + 12, 92 + pulse, CY }, 2)
  end
  if not self.doneR and not (self.drag and self.drag.side == "R") then
    A.poly(UI.RED, { 250 - pulse, CY - 12, 250 - pulse, CY + 12, 228 - pulse, CY }, 2)
  end
  g.setColor(1, 1, 1, 0.6)
  g.rectangle("fill", TARGET - 1, CY - ERY - 4, 2, 8)
  g.rectangle("fill", TARGET - 1, CY + ERY - 4, 2, 8)
  UI.text(not self.doneL and "左を まん中へ！" or (not self.doneR and "右も まん中へ！" or "できた！"), 0, 4, 14, UI.INK, "center", 320, true)
end

function M:drawExample(x, y, w, h, t)
  local k = (t % 2) / 2
  local cx, cy = x + w / 2, y + h / 2
  A.ellipse(cx, cy, 34, 20, R.eggColor(0.58), 1.5)
  A.ellipse(cx, cy, 14, 10, R.riceColor(1, 0.55, 0), 1.5)
  local fx = U.lerp(cx - 32, cx, U.clamp(k * 1.5, 0, 1))
  A.ellipse((cx - 18 + fx) / 2, cy, math.max(1, (fx - (cx - 18)) / 2 + 6), 18, { 1, 0.78, 0.25 }, 1.5)
  C.drawPen(fx, cy)
end

return M
