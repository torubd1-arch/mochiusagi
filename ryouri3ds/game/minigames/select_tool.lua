-- ミニゲーム：道具（または食材）を4つから1つえらぶ
-- まちがえたら先生がツッコミを入れて、正しいものを用意してくれる。
-- cfg: choices, correct, praise, oops, fix, ask, addWrongToDish
local C = require("minigames.common")
local A = require("rendering.art")
local UI = require("rendering.ui")
local R = require("rendering.food_renderer")
local DS = require("core.dish_state")
local U = require("core.util")

local M = {}
M.__index = M
M.instant = true

function M.new(cfg, ctx)
  local self = setmetatable(C.base(cfg, ctx), M)
  self.timeLimit = nil
  local order = U.shuffle(U.copy(cfg.choices))
  self.cards = {}
  for i, id in ipairs(order) do
    local col, row = (i - 1) % 2, math.floor((i - 1) / 2)
    self.cards[i] = { id = id, x = 20 + col * 144, y = 34 + row * 102, w = 136, h = 94, wobble = 0 }
  end
  self.phase = "pick"
  self.wait = 0
  self.chosen = nil
  return self
end

function M:pressed(x, y)
  if self.phase ~= "pick" then return end
  for _, c in ipairs(self.cards) do
    if U.inRect(x, y, c) then self:choose(c); return end
  end
end

function M:choose(c)
  self.chosen = c
  if c.id == self.cfg.correct then
    self.ok = true
    self.phase = "good"
    self.wait = 1.3
    C.sound(self, "correct")
    local fx = C.fx(self); if fx then fx:burstStars(c.x + c.w / 2, c.y + c.h / 2, 9) end
    C.say(self, self.cfg.praise or "せいかい！", "success")
  else
    self.ok = false
    self.phase = "oops"
    self.wait = 1.6
    c.wobble = 0.6
    C.sound(self, "fail")
    if self.cfg.addWrongToDish and self.ctx and self.ctx.dish then DS.addWrong(self.ctx.dish, c.id) end
    C.say(self, self.cfg.oops[c.id] or "ちがうぞー！", "surprise")
  end
end

function M:update(dt)
  self.t = self.t + dt
  for _, c in ipairs(self.cards) do c.wobble = math.max(0, c.wobble - dt) end
  if self.phase == "good" or self.phase == "fix" then
    self.wait = self.wait - dt
    if self.wait <= 0 then self.done = true end
  elseif self.phase == "oops" then
    self.wait = self.wait - dt
    if self.wait <= 0 then
      self.phase = "fix"
      self.wait = 1.6
      self.fixT = 0
      C.sound(self, "chef")
      C.say(self, self.cfg.fix or "せんせいが よういしたぞ！", "explain")
    end
  end
  if self.fixT then self.fixT = self.fixT + dt end
end

function M:button(b)
  if b == "a" and self.phase ~= "pick" then self.wait = 0 end
end

function M:finish()
  return { quality = self.ok and 1 or 0, silent = true, chosen = self.chosen and self.chosen.id }
end

function M:drawBottom()
  A.tiles(0, 0, 320, 240)
  UI.text(self.cfg.ask or "どれかな？", 0, 6, 16, UI.INK, "center", 320, true)
  for _, c in ipairs(self.cards) do
    local ox = c.wobble > 0 and math.sin(c.wobble * 45) * 5 or 0
    local col = { 1, 1, 1 }
    local isCorrect = c.id == self.cfg.correct
    if self.phase == "fix" and isCorrect then
      col = { 1.0, 0.95, 0.6 }
    elseif self.chosen == c then
      col = self.ok and { 0.8, 1.0, 0.75 } or { 1.0, 0.8, 0.8 }
    end
    local sc = 1
    if self.phase == "fix" and isCorrect then sc = 1 + math.sin(self.t * 10) * 0.05 end
    A.rect(c.x + ox, c.y, c.w, c.h, col, 12)
    R.drawItem(c.id, c.x + ox + c.w / 2, c.y + 38, 1.4 * sc)
    UI.text(self.ctx and self.ctx.names[c.id] or c.id, c.x + ox, c.y + c.h - 22, 14, UI.INK, "center", c.w)
    if self.chosen == c and not self.ok then
      A.color(UI.RED); love.graphics.setLineWidth(5)
      love.graphics.line(c.x + 20, c.y + 14, c.x + c.w - 20, c.y + c.h - 14)
      love.graphics.line(c.x + c.w - 20, c.y + 14, c.x + 20, c.y + c.h - 14)
      love.graphics.setLineWidth(1)
    end
  end
end

function M:drawExample(x, y, w, h, t)
  R.drawItem(self.cfg.correct, x + w / 2, y + h / 2, 1.2)
end

return M
