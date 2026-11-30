-- ミニゲーム：食材をえらぶ（かごに入れる）
-- cfg: choices, correct, pick, praise, oops, refill, allWrong, points
local C = require("minigames.common")
local A = require("rendering.art")
local UI = require("rendering.ui")
local R = require("rendering.food_renderer")
local DS = require("core.dish_state")
local U = require("core.util")

local M = {}
M.__index = M
M.instant = true -- 説明画面・制限時間なし

local CELL_W, CELL_H = 74, 66
local X0, Y0 = 12, 30
local BASKET = { x = 50, y = 172, w = 220, h = 62 }

function M.new(cfg, ctx)
  local self = setmetatable(C.base(cfg, ctx), M)
  self.timeLimit = nil
  local order = U.shuffle(U.copy(cfg.choices))
  self.cards = {}
  for i, id in ipairs(order) do
    local col, row = (i - 1) % 4, math.floor((i - 1) / 4)
    self.cards[i] = { id = id, x = X0 + col * CELL_W, y = Y0 + row * (CELL_H + 4), w = CELL_W - 4, h = CELL_H, picked = false, wobble = 0 }
  end
  self.picked = {}   -- 選んだ順の id
  self.flying = {}   -- かごへ飛んでいく演出
  self.right, self.wrongN = 0, 0
  self.phase = "pick"
  self.wait = 0
  return self
end

function M:slotPos(i)
  return BASKET.x + 30 + (i - 1) * 53, BASKET.y + 26
end

function M:pressed(x, y)
  if self.phase ~= "pick" then return end
  for _, c in ipairs(self.cards) do
    if not c.picked and U.inRect(x, y, c) then
      self:choose(c)
      return
    end
  end
end

function M:choose(c)
  c.picked = true
  self.picked[#self.picked + 1] = c.id
  local sx, sy = self:slotPos(#self.picked)
  self.flying[#self.flying + 1] = { id = c.id, x0 = c.x + c.w / 2, y0 = c.y + c.h / 2 - 6, x1 = sx, y1 = sy, t = 0 }
  local d = self.ctx and self.ctx.dish
  if self.cfg.correct[c.id] then
    self.right = self.right + 1
    C.sound(self, "correct")
    local fx = C.fx(self); if fx then fx:burstStars(c.x + c.w / 2, c.y + c.h / 2, 7) end
    C.say(self, self.cfg.praise[c.id] or "いいね！", "success")
  else
    self.wrongN = self.wrongN + 1
    if d then DS.addWrong(d, c.id) end
    C.sound(self, "wrong")
    c.wobble = 0.5
    C.say(self, self.cfg.oops[c.id] or "ええっ！？", "surprise")
  end
  if #self.picked >= self.cfg.pick then
    self.phase = "after"
    self.wait = 1.6
  end
end

function M:update(dt)
  self.t = self.t + dt
  for _, f in ipairs(self.flying) do f.t = math.min(1, f.t + dt / 0.45) end
  for _, c in ipairs(self.cards) do c.wobble = math.max(0, c.wobble - dt) end
  if self.phase == "after" then
    self.wait = self.wait - dt
    if self.wait <= 0 then
      local need = 0
      for _ in pairs(self.cfg.correct) do need = need + 1 end
      if self.right < need then
        self.phase = "refill"
        self.wait = 2.0
        if self.wrongN >= self.cfg.pick and self.cfg.allWrong then
          C.say(self, self.cfg.allWrong .. "\n" .. self.cfg.refill, "confused")
        else
          C.say(self, self.cfg.refill, "explain")
        end
        C.sound(self, "chef")
      else
        self.done = true
      end
    end
  elseif self.phase == "refill" then
    self.wait = self.wait - dt
    if self.wait <= 0 then self.done = true end
  end
end

function M:button(b)
  if b == "a" and self.phase ~= "pick" then self.wait = 0 end
end

function M:finish()
  local d = self.ctx and self.ctx.dish
  local need = 0
  for _ in pairs(self.cfg.correct) do need = need + 1 end
  if d then
    d.wrongPicks = self.wrongN
    d.refilled = need - self.right
  end
  local q = need > 0 and self.right / need or 0
  local special
  if self.wrongN >= 4 then special = "allwrong" end
  return { quality = q, special = special, silent = true }
end

function M:drawBottom()
  A.tiles(0, 0, 320, 240)
  UI.text(self.cfg.ask or "えらぼう！", 0, 6, 16, UI.INK, "center", 320, true)
  for _, c in ipairs(self.cards) do
    local ox = c.wobble > 0 and math.sin(c.wobble * 40) * 4 or 0
    if c.picked then
      A.rect(c.x, c.y, c.w, c.h, { 0.88, 0.86, 0.84 }, 10, 2, 0.7)
    else
      A.rect(c.x + ox, c.y, c.w, c.h, { 1, 1, 1 }, 10)
      R.drawItem(c.id, c.x + ox + c.w / 2, c.y + 26, 1.0)
      UI.text(self.ctx and self.ctx.names[c.id] or c.id, c.x + ox, c.y + c.h - 18, 12, UI.INK, "center", c.w)
    end
  end
  -- かご
  local b = BASKET
  A.rect(b.x, b.y, b.w, b.h, { 0.85, 0.60, 0.32 }, 14)
  love.graphics.setColor(0.72, 0.48, 0.24)
  for i = 1, 5 do love.graphics.rectangle("fill", b.x + 4, b.y + i * 10, b.w - 8, 3) end
  for i = 1, 10 do love.graphics.rectangle("fill", b.x + i * 20, b.y + 4, 3, b.h - 8) end
  for _, f in ipairs(self.flying) do
    local k = U.easeOutQuad(f.t)
    local x = U.lerp(f.x0, f.x1, k)
    local y = U.lerp(f.y0, f.y1, k) - math.sin(k * math.pi) * 50
    R.drawItem(f.id, x, y, 1.0 - 0.15 * k)
  end
  UI.text(#self.picked .. " / " .. self.cfg.pick, b.x + b.w + 4, b.y + 20, 14, UI.INK)
end

function M:drawExample(x, y, w, h, t)
  -- タッチすると、かごに入るお手本
  local k = (t % 2) / 2
  R.drawItem("tamanegi", x + w * 0.3, y + h * 0.35, 0.8)
  A.rect(x + w * 0.5, y + h * 0.6, w * 0.4, h * 0.3, { 0.85, 0.60, 0.32 }, 6, 1.5)
  if k > 0.3 then
    local f = math.min(1, (k - 0.3) / 0.4)
    R.drawItem("tamanegi", U.lerp(x + w * 0.3, x + w * 0.7, f), U.lerp(y + h * 0.35, y + h * 0.65, f) - math.sin(f * math.pi) * 15, 0.7)
  end
  if k < 0.4 then C.drawPen(x + w * 0.3, y + h * 0.35) end
end

return M
