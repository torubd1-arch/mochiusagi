-- ミニゲーム：たまごをまぜる
-- ボウルの中で円をかく。ちょうどいい速さだと「まざりぐあい」が上がり、
-- 速すぎると「とびちり」と泡がふえる。
-- cfg: minSpeed, maxSpeed, fillRate, time, points
local C = require("minigames.common")
local A = require("rendering.art")
local UI = require("rendering.ui")
local R = require("rendering.food_renderer")
local U = require("core.util")

local M = {}
M.__index = M

local BX, BY, BR = 160, 104, 76

function M.new(cfg, ctx)
  local self = setmetatable(C.base(cfg, ctx), M)
  self.stir = C.stirTracker(BX, BY, 10)
  self.mix, self.splatter, self.foam = 0, 0, 0
  self.inRange, self.stirTime = 0, 0
  self.angle = 0
  self.spin = 0
  self.stains = {}
  self.soundT = 0
  return self
end

function M:pressed(x, y)
  if U.dist(x, y, BX, BY) < BR + 30 then C.stirPress(self.stir, x, y); self.pen = { x, y } end
end

function M:moved(x, y)
  local d = C.stirMove(self.stir, x, y)
  self.angle = self.angle + d
  if self.stir.active then self.pen = { x, y } end
end

function M:released()
  C.stirRelease(self.stir)
  self.pen = nil
end

-- 今の速さの区分
function M:zone()
  local w = self.stir.omega
  if self.stir.sinceMove > 0.4 or w < 0.5 then return "stop" end
  if w < (self.cfg.minSpeed or 5) then return "slow" end
  if w > (self.cfg.maxSpeed or 16) then return "fast" end
  return "good"
end

function M:update(dt)
  self.t = self.t + dt
  C.stirUpdate(self.stir, dt)
  local z = self:zone()
  local rate = self.cfg.fillRate or 0.14
  local fx = C.fx(self)
  if z ~= "stop" then
    self.stirTime = self.stirTime + dt
    self.soundT = self.soundT - dt
    if self.soundT <= 0 then C.sound(self, "mix"); self.soundT = z == "fast" and 0.18 or 0.35 end
  end
  if z == "good" then
    self.mix = math.min(1, self.mix + rate * dt)
    self.inRange = self.inRange + dt
  elseif z == "slow" then
    self.mix = math.min(1, self.mix + rate * 0.3 * dt)
  elseif z == "fast" then
    local over = self.stir.omega / (self.cfg.maxSpeed or 16)
    self.mix = math.min(1, self.mix + rate * 0.6 * dt)
    self.splatter = math.min(1, self.splatter + dt * 0.13 * over)
    self.foam = math.min(1, self.foam + dt * 0.11)
    self.spin = math.min(1, self.spin + dt * 2)
    if math.random() < dt * 10 then
      local a = math.random() * math.pi * 2
      local sx, sy = BX + math.cos(a) * BR * 1.2, BY + math.sin(a) * BR * 1.0
      if fx then fx:splash(sx, sy, 3, { 1, 0.85, 0.3 }, "drop", 200) end
      if #self.stains < 24 then
        self.stains[#self.stains + 1] = { x = U.clamp(BX + math.cos(a) * (BR + 20 + math.random() * 50), 8, 312), y = U.clamp(BY + math.sin(a) * (BR + 10 + math.random() * 30), 8, 232), r = 4 + math.random() * 6 }
      end
    end
    if not self.fastSaid then self.fastSaid = true; C.say(self, "はやすぎ はやすぎー！", "surprise") end
  end
  if z ~= "fast" then self.spin = math.max(0, self.spin - dt) end
  if self.splatter >= 0.7 and not self.messSaid then
    self.messSaid = true
    C.sound(self, "fail")
    C.say(self, "キッチンが たまごまみれだ！", "fail")
  end
end

function M.evaluate(m)
  local speedRatio = m.stirTime > 0 and U.clamp(m.inRange / math.max(m.stirTime, 1), 0, 1) or 0
  local q = 0.65 * m.mix + 0.15 * speedRatio + 0.2 * (1 - m.splatter) * math.min(1, m.mix / 0.3)
  return U.clamp(q, 0, 1)
end

function M:finish()
  local m = { mix = self.mix, inRange = self.inRange, stirTime = self.stirTime, splatter = self.splatter }
  local q = M.evaluate(m)
  local d = self.ctx and self.ctx.dish
  if d then
    d.mix, d.foam, d.splatter = self.mix, self.foam, self.splatter
  end
  local special
  if self.splatter > 0.6 then special = "splatter"
  elseif self.mix < 0.4 then special = "unmixed"
  elseif self.foam > 0.6 then special = "foam" end
  return { quality = q, special = special }
end

function M:drawBottom()
  local g = love.graphics
  A.tiles(0, 0, 320, 240)
  for _, s in ipairs(self.stains) do A.ellipse(s.x, s.y, s.r, s.r * 0.7, { 1, 0.86, 0.3 }, 1) end
  -- ボウル（上から見た図）。速すぎるとボウルごと回る
  local wob = self.spin * 6
  local bx = BX + math.cos(self.t * 20) * wob
  local by = BY + math.sin(self.t * 20) * wob * 0.5
  A.circle(bx, by, BR + 8, { 0.72, 0.86, 0.98 })
  g.setColor(0.86, 0.94, 1.0)
  g.circle("fill", bx, by, BR)
  local liquid = U.lerpColor({ 1.0, 0.96, 0.82 }, { 1.0, 0.84, 0.25 }, self.mix)
  A.circle(bx, by, BR - 10, liquid, 0)
  -- まだ混ざっていない黄身と白身
  local k = 1 - self.mix
  if k > 0.05 then
    for i = 1, 2 do
      local a = self.angle * 0.8 + i * math.pi
      A.circle(bx + math.cos(a) * 26, by + math.sin(a) * 22, 15 * (0.5 + 0.5 * k), { 1.0, 0.66, 0.10 }, 1.5, k)
    end
    g.setColor(1, 1, 1, 0.6 * k)
    for i = 1, 3 do
      local a = self.angle * 0.6 + i * 2.1
      g.ellipse("fill", bx + math.cos(a) * 44, by + math.sin(a) * 34, 16, 7)
    end
  end
  -- うず
  g.setColor(1, 0.75, 0.15, 0.4 + 0.3 * self.mix)
  g.setLineWidth(2)
  for i = 1, 3 do g.arc("line", "open", bx, by, 18 + i * 16, self.angle + i, self.angle + i + 1.6) end
  g.setLineWidth(1)
  -- 泡
  local nb = math.floor(self.foam * 22)
  for i = 1, nb do
    local a = i * 2.39 + self.angle * 0.3
    local r = (i * 13) % (BR - 20)
    g.setColor(1, 1, 1, 0.85)
    g.circle("fill", bx + math.cos(a) * r, by + math.sin(a) * r, 3 + (i % 3) * 2)
  end
  -- まちがって入った食材（みかんなど）
  local wrong = self.ctx and self.ctx.dish and self.ctx.dish.wrong or {}
  for i, id in ipairs(wrong) do
    if id == "mikan" or id == "jagaimo" or id == "ball" then
      local a = self.angle * 0.7 + i
      R.drawItem(id, bx + math.cos(a) * 40, by + math.sin(a) * 30, 0.8)
    end
  end
  if self.pen then R.drawItem("awatateki", self.pen[1], self.pen[2] - 12, 1.1) end
  -- 速さメーター
  local mx, my, mw, mh = 40, 212, 240, 16
  A.rect(mx, my, mw, mh, { 1, 1, 1 }, 6)
  local lo, hi, top = self.cfg.minSpeed or 5, self.cfg.maxSpeed or 16, 28
  g.setColor(0.55, 0.75, 1.0); g.rectangle("fill", mx + 2, my + 2, (mw - 4) * lo / top, mh - 4)
  g.setColor(0.45, 0.85, 0.40); g.rectangle("fill", mx + 2 + (mw - 4) * lo / top, my + 2, (mw - 4) * (hi - lo) / top, mh - 4)
  g.setColor(1.0, 0.5, 0.45); g.rectangle("fill", mx + 2 + (mw - 4) * hi / top, my + 2, (mw - 4) * (top - hi) / top, mh - 4)
  local px = mx + 2 + (mw - 4) * U.clamp(self.stir.omega / top, 0, 1)
  A.poly(UI.INK, { px - 6, my - 8, px + 6, my - 8, px, my + 2 }, 0)
  local z = self:zone()
  local label = ({ stop = "まぜよう！", slow = "ゆっくり", good = "ちょうどいい！", fast = "はやすぎ！" })[z]
  UI.text(label, 0, 194, 14, z == "fast" and UI.RED or UI.INK, "center", 320, true)
  -- まざりぐあい
  UI.text("まざりぐあい", 4, 4, 12, UI.INK)
  A.rect(86, 6, 120, 12, { 1, 1, 1 }, 5, 1.5)
  g.setColor(1, 0.78, 0.15); g.rectangle("fill", 88, 8, 116 * self.mix, 8)
  UI.text("とびちり", 214, 4, 12, UI.INK)
  A.rect(264, 6, 50, 12, { 1, 1, 1 }, 5, 1.5)
  g.setColor(1, 0.45, 0.4); g.rectangle("fill", 266, 8, 46 * self.splatter, 8)
end

function M:drawExample(x, y, w, h, t)
  local cx, cy = x + w / 2, y + h / 2
  A.circle(cx, cy, 26, { 0.72, 0.86, 0.98 })
  A.circle(cx, cy, 20, { 1.0, 0.86, 0.35 }, 0)
  local a = t * 6
  R.drawItem("awatateki", cx + math.cos(a) * 10, cy + math.sin(a) * 10 - 8, 0.6)
  C.drawPen(cx + math.cos(a) * 10, cy + math.sin(a) * 10)
end

return M
