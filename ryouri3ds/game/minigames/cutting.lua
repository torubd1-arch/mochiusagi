-- ミニゲーム：きる
-- まな板の食材に出るガイドの線を、上から下へなぞって切る。
-- cfg: foods, cutsPer, guideTolerance, time, points
local C = require("minigames.common")
local A = require("rendering.art")
local UI = require("rendering.ui")
local R = require("rendering.food_renderer")
local P = require("core.platform")
local U = require("core.util")

local M = {}
M.__index = M

local FX, FY = 160, 122       -- 食材の中心
local FOOD_S = 3.0            -- 食材の大きさ
local HALF_W, TOP, BOTTOM = 58, 66, 176
local GUIDE_OFFS = { -30, 0, 30 }

function M.new(cfg, ctx)
  local self = setmetatable(C.base(cfg, ctx), M)
  self.cutsPer = cfg.cutsPer or 3
  self.total = #cfg.foods * self.cutsPer
  self.food = 1
  self.cuts = {}       -- 今の食材の切れ目 { x, acc, t }
  self.allAcc = {}     -- 全部の切れ目の正確さ
  self.mess, self.lost = 0, 0
  self.stroke = nil
  self.switchT = nil
  self.flyers = {}     -- 飛んでいった食材
  self.trail = {}      -- 包丁の軌跡
  return self
end

function M:guides()
  local list = {}
  for i, off in ipairs(GUIDE_OFFS) do
    if i <= self.cutsPer then
      local used = false
      for _, c in ipairs(self.cuts) do if c.guide == i then used = true end end
      if not used then list[#list + 1] = { i = i, x = FX + off } end
    end
  end
  return list
end

function M:pressed(x, y)
  if self.switchT or self.done then return end
  self.stroke = { pts = { x, y }, t0 = self.t, minY = y, maxY = y }
end

function M:moved(x, y)
  local s = self.stroke
  if not s then return end
  if #s.pts < 120 then
    s.pts[#s.pts + 1] = x; s.pts[#s.pts + 1] = y
  end
  if y < s.minY then s.minY = y end
  if y > s.maxY then s.maxY = y end
  self.trail[#self.trail + 1] = { x = x, y = y, t = 0 }
  if #self.trail > 16 then table.remove(self.trail, 1) end
end

function M:released(x, y)
  local s = self.stroke
  self.stroke = nil
  if not s or self.switchT or self.done then return end
  local pts = s.pts
  local n = #pts / 2
  local x0, y0 = pts[1], pts[2]
  local x1, y1 = pts[#pts - 1], pts[#pts]
  local dx, dy = x1 - x0, y1 - y0
  local len = math.sqrt(dx * dx + dy * dy)
  if len < 20 or n < 2 then return end -- ただのタッチ
  local fx = C.fx(self)
  if math.abs(dy) < 40 and math.abs(dx) > 40 then
    -- 横にめちゃくちゃに切った → こなごな
    self.mess = self.mess + 1
    C.sound(self, "chop")
    if fx then fx:splash((x0 + x1) / 2, (y0 + y1) / 2, 5, { 1, 0.95, 0.95 }, "grain", 120) end
    if self.mess == 3 then C.say(self, "こなごなに なっちゃうぞ！", "surprise") end
    return
  end
  if math.abs(dy) < 40 then return end
  local guides = self:guides()
  if #guides == 0 then return end
  -- 平均の x にいちばん近いガイドを使う
  local sx = 0
  for i = 1, #pts - 1, 2 do sx = sx + pts[i] end
  local avgX = sx / n
  local best, bestD = nil, 1e9
  for _, gd in ipairs(guides) do
    local d = math.abs(gd.x - avgX)
    if d < bestD then best, bestD = gd, d end
  end
  local dev = 0
  for i = 1, #pts - 1, 2 do dev = dev + math.abs(pts[i] - best.x) end
  dev = dev / n
  local coverage = U.clamp((s.maxY - s.minY) / (BOTTOM - TOP - 20), 0, 1)
  local tol = self.cfg.guideTolerance or 26
  local acc = U.clamp(1 - math.max(0, dev - 5) / tol, 0, 1) * (0.4 + 0.6 * coverage)
  if dy < 0 then acc = acc * 0.8 end -- 下から上は少しへた
  local dur = self.t - s.t0
  local cutX = U.clamp(avgX, FX - HALF_W + 6, FX + HALF_W - 6)
  if acc < 0.35 and dur < 0.15 and len > 90 then
    -- 勢いよくずれて切った → 食材が飛んでいく
    self.lost = self.lost + 1
    self.flyers[#self.flyers + 1] = { id = self.cfg.foods[self.food], x = cutX, y = FY, vx = (avgX < FX and -1 or 1) * 260, vy = -260, rot = 0, t = 0 }
    C.sound(self, "scatter")
    C.say(self, self.cfg.lines and self.cfg.lines.flew and self.cfg.lines.flew[1] or "とんでいったー！", "surprise")
  end
  self.cuts[#self.cuts + 1] = { guide = best.i, x = cutX, acc = acc, t = 0 }
  self.allAcc[#self.allAcc + 1] = acc
  C.sound(self, "chop")
  if fx then
    if acc >= 0.8 then fx:burstStars(cutX, FY - 40, 4, 70) end
    fx:splash(cutX, BOTTOM - 20, 3, { 1, 0.95, 0.9 }, "grain", 70)
  end
  if #self.cuts >= self.cutsPer then
    self.switchT = 0
  end
end

function M:update(dt)
  self.t = self.t + dt
  for _, c in ipairs(self.cuts) do c.t = c.t + dt end
  for _, f in ipairs(self.flyers) do
    f.t = f.t + dt; f.vy = f.vy + 600 * dt; f.x = f.x + f.vx * dt; f.y = f.y + f.vy * dt; f.rot = f.rot + dt * 10
  end
  for _, p in ipairs(self.trail) do p.t = p.t + dt end
  while #self.trail > 0 and self.trail[1].t > 0.25 do table.remove(self.trail, 1) end
  if self.switchT then
    self.switchT = self.switchT + dt
    if self.switchT > 0.7 then
      self.switchT = nil
      if self.food < #self.cfg.foods then
        self.food = self.food + 1
        self.cuts = {}
      else
        self.done = true
      end
    end
  end
end

function M:finish(timeUp)
  local sum = 0
  for _, a in ipairs(self.allAcc) do sum = sum + a end
  local done = #self.allAcc
  local q = sum / self.total - self.mess * 0.08
  q = U.clamp(q, 0, 1)
  local avg = done > 0 and sum / done or 0
  local d = self.ctx and self.ctx.dish
  if d then
    d.cutsDone = math.min(6, done)
    d.cutPrecision = avg
    d.cutMess = U.clamp(self.mess / 4, 0, 1)
    d.cutLost = self.lost
  end
  local special
  if self.mess >= 3 then special = "crumbs"
  elseif done < 3 then special = "too_big"
  elseif self.lost >= 1 then special = "flew"
  elseif avg < 0.6 then special = "uneven" end
  return { quality = q, special = special }
end

-- 食材を切れ目ごとに分けて、すこしずつ離して描く
function M:drawFood(id, cuts, alpha)
  local xs = { FX - 80 }
  for _, c in ipairs(cuts) do xs[#xs + 1] = c.x end
  table.sort(xs)
  xs[#xs + 1] = FX + 80
  local nseg = #xs - 1
  for k = 1, nseg do
    local x0, x1 = xs[k], xs[k + 1]
    local off = (k - (nseg + 1) / 2) * math.min(1, (self.switchT or 0) * 3 + 0.5) * 7
    if nseg == 1 then off = 0 end
    P.scissor(x0 + off, 0, x1 - x0, 240)
    love.graphics.push()
    love.graphics.translate(off, 0)
    R.drawItem(id, FX, FY, FOOD_S)
    love.graphics.pop()
  end
  P.scissor()
  -- 切り口の線
  for _, c in ipairs(cuts) do
    love.graphics.setColor(1, 1, 1, 0.8)
    love.graphics.rectangle("fill", c.x - 1, TOP + 6, 2, BOTTOM - TOP - 12)
  end
end

function M:drawBottom()
  local g = love.graphics
  A.tiles(0, 0, 320, 240)
  -- まな板
  A.rect(24, 46, 272, 150, { 0.96, 0.84, 0.62 }, 14)
  g.setColor(0.90, 0.76, 0.52)
  for i = 0, 4 do g.rectangle("fill", 34, 64 + i * 26, 252, 2) end
  -- 切り終わった食材（右下の小皿）
  A.ellipse(286, 216, 30, 14, { 1, 1, 1 })
  if self.food > 1 or (self.done) then
    for i = 1, 6 do R.drawBit(self.cfg.foods[1], 270 + (i % 3) * 10, 210 + math.floor(i / 3) * 6, 7, i) end
  end
  local id = self.cfg.foods[self.food]
  self:drawFood(id, self.cuts)
  -- ガイド線（点線＋下向き矢印）
  if not self.switchT then
    local pulse = 0.6 + 0.4 * math.sin(self.t * 6)
    for _, gd in ipairs(self:guides()) do
      g.setColor(0.95, 0.25, 0.25, pulse)
      for yy = TOP, BOTTOM - 10, 12 do g.rectangle("fill", gd.x - 1.5, yy, 3, 7) end
      g.polygon("fill", gd.x - 7, BOTTOM - 8, gd.x + 7, BOTTOM - 8, gd.x, BOTTOM + 2)
    end
  end
  -- 包丁の軌跡
  for i = 2, #self.trail do
    local a, b = self.trail[i - 1], self.trail[i]
    g.setColor(1, 1, 1, 0.9 * (1 - b.t / 0.25))
    g.setLineWidth(4)
    g.line(a.x, a.y, b.x, b.y)
  end
  g.setLineWidth(1)
  if self.stroke then
    local pts = self.stroke.pts
    R.drawItem("houchou", pts[#pts - 1] - 2, pts[#pts] - 14, 1.2)
  end
  for _, f in ipairs(self.flyers) do
    g.push(); g.translate(f.x, f.y); g.rotate(f.rot); g.translate(-f.x, -f.y)
    R.drawItem(f.id, f.x, f.y, 1.2)
    g.pop()
  end
  -- 回数
  local doneN = #self.allAcc
  UI.text("きった かず " .. doneN .. " / " .. self.total, 0, 6, 14, UI.INK, "center", 320, true)
  for i = 1, self.total do
    A.circle(84 + i * 22, 32, 6, i <= doneN and UI.GREEN or { 0.9, 0.9, 0.9 }, 1.5)
  end
end

function M:drawExample(x, y, w, h, t)
  local k = (t % 1.6) / 1.6
  local cx, cy = x + w / 2, y + h / 2
  R.drawItem("tamanegi", cx, cy, 1.4)
  love.graphics.setColor(0.95, 0.25, 0.25)
  for yy = cy - 26, cy + 20, 8 do love.graphics.rectangle("fill", cx - 1, yy, 2, 5) end
  local py = U.lerp(cy - 30, cy + 26, U.clamp(k * 1.3, 0, 1))
  R.drawItem("houchou", cx - 2, py - 12, 0.9)
  C.drawPen(cx, py)
end

return M
