-- コミカルな演出（涙・汗・ハート・星・紙ふぶき・点数のポップアップなど）。
-- 粒の数に上限をつけ、長く遊んでも増え続けないようにする。
local G = require("core.gfx")
local U = require("core.util")

local FX = {}
FX.__index = FX
FX.MAX = 140

local CONFETTI = {
  { 1, 0.4, 0.4 }, { 1, 0.85, 0.25 }, { 0.4, 0.75, 1 }, { 0.5, 0.9, 0.4 }, { 1, 0.6, 0.85 },
}

function FX.new()
  return setmetatable({ list = {}, texts = {}, rand = math.random }, FX)
end

function FX:clear()
  self.list = {}
  self.texts = {}
end

function FX:add(p)
  if #self.list >= FX.MAX then table.remove(self.list, 1) end
  p.t = 0
  p.vx = p.vx or 0
  p.vy = p.vy or 0
  p.g = p.g or 0
  p.scale = p.scale or 1
  self.list[#self.list + 1] = p
  return p
end

local function rr(self, a, b) return a + (b - a) * self.rand() end

function FX:hearts(x, y, n)
  for _ = 1, n or 4 do
    self:add({ spr = "fx_heart", x = x + rr(self, -10, 10), y = y + rr(self, -6, 4), vx = rr(self, -18, 18), vy = rr(self, -60, -35), life = rr(self, 0.9, 1.3), wobble = rr(self, 0, 6) })
  end
end

function FX:stars(x, y, n)
  for _ = 1, n or 6 do
    local a = rr(self, 0, math.pi * 2)
    local s = rr(self, 50, 110)
    self:add({ spr = "fx_star", x = x, y = y, vx = math.cos(a) * s, vy = math.sin(a) * s - 30, g = 120, life = rr(self, 0.6, 0.9), spin = rr(self, -6, 6) })
  end
end

function FX:tear(x, y, dir)
  self:add({ spr = "fx_tear", x = x, y = y, vx = dir * rr(self, 30, 55), vy = rr(self, -70, -45), g = 260, life = 0.7 })
end

function FX:sweat(x, y)
  local d = self.rand() < 0.5 and -1 or 1
  self:add({ spr = "fx_sweat", x = x + d * 9, y = y, vx = d * rr(self, 20, 40), vy = rr(self, -50, -30), g = 200, life = 0.6 })
end

function FX:zzz(x, y)
  self:add({ spr = "fx_zzz", x = x, y = y, vx = rr(self, 4, 12), vy = -14, life = 1.6, grow = 0.4, fade = true })
end

function FX:note(x, y)
  self:add({ spr = "fx_note", x = x, y = y, vx = rr(self, -16, 16), vy = -40, life = 1.0, wobble = 5 })
end

function FX:puff(x, y, n)
  for _ = 1, n or 3 do
    self:add({ spr = "fx_puff", x = x + rr(self, -8, 8), y = y + rr(self, -4, 4), vx = rr(self, -20, 20), vy = rr(self, -25, -10), life = 0.7, grow = 0.6, fade = true })
  end
end

function FX:confetti(x0, x1, y, n)
  for _ = 1, n or 30 do
    local c = CONFETTI[math.floor(self.rand() * #CONFETTI) + 1]
    self:add({ rect = c, x = rr(self, x0, x1), y = y + rr(self, -20, 0), vx = rr(self, -30, 30), vy = rr(self, 10, 50), g = 40, life = rr(self, 1.4, 2.2), spin = rr(self, -8, 8), size = rr(self, 2, 4) })
  end
end

function FX:sparkle(x, y, n)
  for _ = 1, n or 3 do
    self:add({ spr = "fx_sparkle", x = x + rr(self, -12, 12), y = y + rr(self, -12, 8), life = 0.5, grow = -0.8 })
  end
end

-- 点数などの文字（上にふわっと上がる）
function FX:popup(text, x, y, color)
  if #self.texts > 12 then table.remove(self.texts, 1) end
  self.texts[#self.texts + 1] = { text = text, x = x, y = y, t = 0, life = 1.1, color = color or { 1, 0.5, 0.2 } }
end

function FX:update(dt)
  for i = #self.list, 1, -1 do
    local p = self.list[i]
    p.t = p.t + dt
    p.vy = p.vy + p.g * dt
    p.x = p.x + p.vx * dt
    p.y = p.y + p.vy * dt
    if p.t >= p.life then table.remove(self.list, i) end
  end
  for i = #self.texts, 1, -1 do
    local tx = self.texts[i]
    tx.t = tx.t + dt
    if tx.t >= tx.life then table.remove(self.texts, i) end
  end
end

function FX:draw(ox, oy)
  ox, oy = ox or 0, oy or 0
  local g = love.graphics
  for _, p in ipairs(self.list) do
    local k = p.t / p.life
    local a = 1
    if p.fade or k > 0.7 then a = p.fade and (1 - k) or (1 - (k - 0.7) / 0.3) end
    local s = p.scale * (1 + (p.grow or 0) * k)
    local x = p.x + ox + (p.wobble and math.sin(p.t * 8) * p.wobble or 0)
    local y = p.y + oy
    if p.rect then
      g.setColor(p.rect[1], p.rect[2], p.rect[3], a)
      local w = p.size * (0.5 + 0.5 * math.abs(math.cos(p.t * (p.spin or 1))))
      g.rectangle("fill", x - w / 2, y - p.size / 2, w, p.size)
    else
      g.setColor(1, 1, 1, U.clamp(a, 0, 1))
      G.sprC(p.spr, x, y, math.max(0.1, s), false, p.spin and p.t * p.spin or 0)
    end
  end
  g.setColor(1, 1, 1, 1)
end

function FX:drawTexts(ox, oy, textFn)
  for _, tx in ipairs(self.texts) do
    local k = tx.t / tx.life
    local a = k < 0.7 and 1 or (1 - (k - 0.7) / 0.3)
    textFn(tx.text, tx.x + (ox or 0), tx.y + (oy or 0) - 22 * U.easeOutQuad(math.min(1, k * 1.5)), tx.color, a)
  end
end

return FX
