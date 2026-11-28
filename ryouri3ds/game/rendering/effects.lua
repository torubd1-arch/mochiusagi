-- パーティクル演出（星・きらきら・けむり・飛び散り・紙ふぶき）
-- 初代 3DS でも重くならないよう、同時に出せる数に上限を設ける。
local A = require("rendering.art")
local U = require("core.util")

local E = {}
E.__index = E
E.MAX = 70

function E.new() return setmetatable({ list = {} }, E) end

function E:add(p)
  if #self.list >= E.MAX then table.remove(self.list, 1) end
  p.t = 0
  p.life = p.life or 1
  p.vx, p.vy = p.vx or 0, p.vy or 0
  p.g = p.g or 0
  p.rot = p.rot or 0
  p.vr = p.vr or 0
  p.size = p.size or 6
  self.list[#self.list + 1] = p
  return p
end

function E:clear() self.list = {} end

function E:update(dt)
  local keep = {}
  for _, p in ipairs(self.list) do
    p.t = p.t + dt
    if p.t < p.life then
      p.vy = p.vy + p.g * dt
      p.x = p.x + p.vx * dt
      p.y = p.y + p.vy * dt
      p.rot = p.rot + p.vr * dt
      keep[#keep + 1] = p
    end
  end
  self.list = keep
end

local SPARK = { 1.0, 0.92, 0.35 }
function E:draw()
  local g = love.graphics
  for _, p in ipairs(self.list) do
    local k = p.t / p.life
    local alpha = 1 - math.max(0, (k - 0.6) / 0.4)
    local kind = p.kind
    if kind == "star" then
      A.star(p.x, p.y, p.size * (1 - k * 0.3), p.color or SPARK, p.rot, alpha)
    elseif kind == "spark" then
      g.setColor(1, 1, 0.8, alpha)
      local s = p.size * (1 - k)
      g.polygon("fill", p.x, p.y - s * 2, p.x + s * 0.5, p.y, p.x, p.y + s * 2, p.x - s * 0.5, p.y)
      g.polygon("fill", p.x - s * 2, p.y, p.x, p.y + s * 0.5, p.x + s * 2, p.y, p.x, p.y - s * 0.5)
    elseif kind == "smoke" then
      local c = p.color or { 0.35, 0.33, 0.33 }
      g.setColor(c[1], c[2], c[3], 0.75 * (1 - k))
      g.circle("fill", p.x, p.y, p.size * (1 + k * 1.6))
    elseif kind == "drop" then
      A.circle(p.x, p.y, p.size, p.color or { 1, 0.85, 0.2 }, 1.5, alpha)
    elseif kind == "grain" then
      A.ellipse(p.x, p.y, p.size, p.size * 0.6, p.color or { 1, 1, 0.95 }, 1.2, alpha)
    elseif kind == "confetti" then
      A.color(p.color or { 1, 0.4, 0.5 }, alpha)
      g.push(); g.translate(p.x, p.y); g.rotate(p.rot)
      g.rectangle("fill", -p.size / 2, -p.size / 4, p.size, p.size / 2)
      g.pop()
    elseif kind == "text" then
      local UI = require("rendering.ui")
      UI.text(p.text, p.x - 100, p.y, p.size, p.color, "center", 200, true)
    elseif kind == "heart" then
      A.heart(p.x, p.y, p.size, p.color or { 1, 0.4, 0.5 }, alpha)
    elseif kind == "shell" then
      A.color(A.OUT, alpha)
      g.polygon("fill", p.x - p.size, p.y, p.x, p.y - p.size, p.x + p.size, p.y + p.size * 0.4)
      g.setColor(1, 0.97, 0.9, alpha)
      g.polygon("fill", p.x - p.size + 2, p.y, p.x, p.y - p.size + 2, p.x + p.size - 2, p.y + p.size * 0.4 - 1)
    end
  end
end

-- よく使う出し方
function E:burstStars(x, y, n, speed)
  n = n or 8
  for i = 1, n do
    local a = (i / n) * math.pi * 2 + math.random() * 0.4
    local s = (speed or 110) * (0.6 + math.random() * 0.6)
    self:add({ kind = i % 3 == 0 and "spark" or "star", x = x, y = y, vx = math.cos(a) * s, vy = math.sin(a) * s,
      g = 120, life = 0.8 + math.random() * 0.4, size = 6 + math.random() * 5, vr = (math.random() - 0.5) * 8 })
  end
end

function E:puffSmoke(x, y, n, dark)
  for _ = 1, n or 1 do
    self:add({ kind = "smoke", x = x + (math.random() - 0.5) * 30, y = y, vx = (math.random() - 0.5) * 20,
      vy = -30 - math.random() * 30, life = 1.2 + math.random() * 0.6, size = 7 + math.random() * 6,
      color = dark and { 0.18, 0.16, 0.16 } or { 0.85, 0.85, 0.85 } })
  end
end

function E:splash(x, y, n, color, kind, speed)
  for _ = 1, n or 6 do
    local a = -math.pi / 2 + (math.random() - 0.5) * 2.6
    local s = (speed or 160) * (0.5 + math.random() * 0.7)
    self:add({ kind = kind or "drop", x = x, y = y, vx = math.cos(a) * s, vy = math.sin(a) * s, g = 420,
      life = 0.9 + math.random() * 0.4, size = 3 + math.random() * 3, color = color })
  end
end

function E:confetti(w, n)
  local colors = { { 1, 0.4, 0.5 }, { 1, 0.85, 0.2 }, { 0.4, 0.8, 0.4 }, { 0.4, 0.65, 1 }, { 0.8, 0.5, 1 } }
  for _ = 1, n or 20 do
    self:add({ kind = "confetti", x = math.random() * w, y = -10 - math.random() * 40, vx = (math.random() - 0.5) * 40,
      vy = 40 + math.random() * 60, g = 30, life = 2.5 + math.random(), size = 6 + math.random() * 4,
      vr = (math.random() - 0.5) * 10, color = U.pick(colors) })
  end
end

function E:popText(text, x, y, color, size)
  self:add({ kind = "text", text = text, x = x, y = y, vy = -40, life = 1.0, size = size or 18, color = color })
end

return E
