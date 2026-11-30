-- ミニゲーム：ケチャップでしあげる（自由にお絵かき。採点しない・時間制限なし）
local C = require("minigames.common")
local A = require("rendering.art")
local UI = require("rendering.ui")
local R = require("rendering.food_renderer")
local DS = require("core.dish_state")
local U = require("core.util")

local M = {}
M.__index = M
M.noTimer = true

M.CX, M.CY, M.S = 160, 108, 1.45

function M.new(cfg, ctx)
  local self = setmetatable(C.base(cfg, ctx), M)
  self.timeLimit = nil
  self.dish = ctx and ctx.dish or DS.ideal(1)
  self.dish.ketchupArt = {}
  self.points = 0
  self.stroke = nil
  self.clearBtn = { x = 6, y = 204, w = 104, h = 32, label = "やりなおす", color = { 0.85, 0.92, 1.0 }, size = 14 }
  self.doneBtn = { x = 210, y = 204, w = 104, h = 32, label = "かんせい！", color = UI.PINK, size = 16 }
  self.soundT = 0
  return self
end

function M:geo()
  return R.eggGeometry(self.dish, M.CX, M.CY, M.S)
end

function M:pressed(x, y)
  if UI.hit(self.clearBtn, x, y) then
    self.dish.ketchupArt = {}
    self.points = 0
    C.sound(self, "select")
    C.say(self, "まっさらに もどしたぞ！", "normal")
    return
  end
  if UI.hit(self.doneBtn, x, y) then
    C.sound(self, "correct")
    self.done = true
    return
  end
  if y > 198 then return end
  if #self.dish.ketchupArt >= 60 or self.points >= DS.ART_MAX_POINTS then
    C.say(self, "ケチャップが なくなっちゃった！", "surprise")
    return
  end
  local g = self:geo()
  local ax, ay = R.screenToArt(x, y, g.ex, g.ey, M.S)
  self.stroke = { ax, ay }
  self.dish.ketchupArt[#self.dish.ketchupArt + 1] = self.stroke
  self.points = self.points + 1
  self.lastX, self.lastY = x, y
  C.sound(self, "ketchup")
end

function M:moved(x, y)
  if not self.stroke then return end
  if y > 198 then return end
  if U.dist(x, y, self.lastX, self.lastY) < 4 then return end
  if self.points >= DS.ART_MAX_POINTS then return end
  local g = self:geo()
  local ax, ay = R.screenToArt(x, y, g.ex, g.ey, M.S)
  self.stroke[#self.stroke + 1] = ax
  self.stroke[#self.stroke + 1] = ay
  self.points = self.points + 1
  self.lastX, self.lastY = x, y
  self.soundT = self.soundT - 1
  if self.soundT <= 0 then C.sound(self, "ketchup"); self.soundT = 8 end
end

function M:released()
  self.stroke = nil
end

function M:button(b)
  if b == "a" then self.done = true end
end

function M:update(dt) self.t = self.t + dt end

function M:finish()
  return { quality = 1, silent = false, special = #self.dish.ketchupArt > 0 and "drawn" or "plain" }
end

function M:drawBottom()
  A.tiles(0, 0, 320, 240)
  A.counter(0, 196, 320, 44)
  R.drawOmurice(self.dish, M.CX, M.CY, M.S, self.t)
  UI.button(self.clearBtn)
  UI.button(self.doneBtn)
  -- ケチャップの残り
  local left = 1 - self.points / DS.ART_MAX_POINTS
  R.drawItem("ketchup", 160, 214, 0.75)
  A.rect(176, 210, 26, 8, { 1, 1, 1 }, 3, 1.5)
  love.graphics.setColor(0.9, 0.15, 0.12)
  love.graphics.rectangle("fill", 177, 211, 24 * left, 6)
end

function M:drawExample(x, y, w, h, t)
  local cx, cy = x + w / 2, y + h / 2
  A.ellipse(cx, cy, 34, 20, R.eggColor(0.58), 1.5)
  local k = (t % 2) / 2
  A.heart(cx, cy - 2, 8 * math.min(1, k * 2), { 0.9, 0.12, 0.1 })
end

return M
