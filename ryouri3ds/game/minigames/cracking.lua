-- ミニゲーム：たまごをわる
-- 左右に動くカーソルがみどりの範囲に入ったときに、たまごをタッチする。
-- cfg: eggs, speed, green, time, points
local C = require("minigames.common")
local A = require("rendering.art")
local UI = require("rendering.ui")
local R = require("rendering.food_renderer")
local U = require("core.util")

local M = {}
M.__index = M

local GX, GY, GW, GH = 30, 30, 260, 22
local EX, EY = 160, 104
local BX, BY = 160, 196

function M.new(cfg, ctx)
  local self = setmetatable(C.base(cfg, ctx), M)
  self.eggs = cfg.eggs or 2
  self.index = 1
  self.pos, self.dir = 0, 1
  self.results = {}  -- 各たまごの { q, kind }
  self.anim = nil
  self.yolks = {}    -- ボウルに入った黄身
  self.shellBits = 0
  return self
end

-- カーソル位置 0..1 から成功度を出す（中央 0.5 がベスト）
function M.qualityAt(pos, green)
  local d = math.abs(pos - 0.5)
  local gz = (green or 0.16) / 2
  if d <= gz * 0.5 then return 1 end
  if d <= gz then return 1 - 0.2 * (d - gz * 0.5) / (gz * 0.5) end
  return U.clamp(0.8 - (d - gz) / 0.25, 0, 0.8)
end

function M:crack()
  if self.anim or self.index > self.eggs then return end
  local q = M.qualityAt(self.pos, self.cfg.green)
  local kind
  if q >= 0.8 then kind = "clean"
  elseif q >= 0.4 then kind = "shell"
  else
    local r = math.random(1, 3)
    kind = r == 1 and "shell" or (r == 2 and "yolk" or "drop")
  end
  self.results[#self.results + 1] = { q = q, kind = kind }
  self.anim = { kind = kind, t = 0 }
  local fx = C.fx(self)
  C.sound(self, "crack")
  if kind == "clean" then
    if fx then fx:burstStars(EX, EY, 8) end
    C.say(self, q >= 0.99 and "パカッ！ かんぺき！" or "パカッ！ いいね！", "success")
  elseif kind == "shell" then
    C.say(self, "あっ、からが 入った！", "surprise")
    self.shellBits = self.shellBits + (q < 0.4 and 4 or 2)
  elseif kind == "yolk" then
    C.sound(self, "fail")
    C.say(self, "きみが とんでいったー！", "fail")
  else
    C.sound(self, "fail")
    C.say(self, "たまごが にげたー！", "fail")
  end
end

function M:pressed(x, y)
  if U.dist(x, y, EX, EY) < 70 then self:crack() end
end

function M:button(b)
  if b == "a" then self:crack() end
end

function M:update(dt)
  self.t = self.t + dt
  local speed = (self.cfg.speed or 1.1) * (1 + (self.index - 1) * 0.25)
  self.pos = self.pos + self.dir * speed * dt
  if self.pos > 1 then self.pos = 2 - self.pos; self.dir = -1 end
  if self.pos < 0 then self.pos = -self.pos; self.dir = 1 end
  if self.anim then
    self.anim.t = self.anim.t + dt
    local k = self.anim.kind
    if (k == "clean" or k == "shell") and self.anim.t > 0.35 and not self.anim.dropped then
      self.anim.dropped = true
      self.yolks[#self.yolks + 1] = { x = BX + (#self.yolks == 0 and -16 or 16), y = BY - 6 }
    end
    if self.anim.t > 1.0 then
      self.anim = nil
      self.index = self.index + 1
      if self.index > self.eggs then self.done = true end
    end
  end
end

function M:finish(timeUp)
  -- 時間切れでわれなかったたまごは「にげた」あつかい
  for _ = #self.results + 1, self.eggs do
    self.results[#self.results + 1] = { q = 0, kind = "fled" }
  end
  local sum, inN, shellN, yolkN, fled = 0, 0, 0, 0, 0
  for _, r in ipairs(self.results) do
    sum = sum + r.q
    if r.kind == "clean" or r.kind == "shell" then inN = inN + 1 end
    if r.kind == "shell" then shellN = shellN + 1 end
    if r.kind == "yolk" then yolkN = yolkN + 1 end
    if r.kind == "drop" or r.kind == "fled" or r.kind == "yolk" then fled = fled + 1 end
  end
  local d = self.ctx and self.ctx.dish
  if d then
    d.eggsIn = inN
    d.shellEggs = shellN
    d.yolkLost = yolkN
  end
  local special
  if fled > 0 then special = "fled" elseif shellN > 0 then special = "shell" end
  return { quality = sum / self.eggs, special = special }
end

function M:drawBottom()
  local g = love.graphics
  A.tiles(0, 0, 320, 240)
  -- タイミングゲージ
  A.rect(GX, GY, GW, GH, { 1, 1, 1 }, 8)
  local gw = GW * (self.cfg.green or 0.16)
  g.setColor(0.45, 0.85, 0.40)
  g.rectangle("fill", GX + GW / 2 - gw / 2, GY + 2, gw, GH - 4)
  g.setColor(0.30, 0.70, 0.30)
  g.rectangle("fill", GX + GW / 2 - gw / 4, GY + 2, gw / 2, GH - 4)
  local cx = GX + GW * self.pos
  A.poly(UI.RED, { cx - 8, GY - 10, cx + 8, GY - 10, cx, GY + 4 }, 2)
  A.rect(cx - 2, GY, 4, GH, UI.RED, 1, 1.5)
  UI.text("たまご " .. math.min(self.index, self.eggs) .. " / " .. self.eggs, 0, 6, 12, UI.INK, "center", 320)
  -- ボウル（後ろ側）
  A.ellipse(BX, BY - 8, 92, 24, { 0.75, 0.88, 0.98 })
  g.setColor(1, 0.95, 0.8)
  g.ellipse("fill", BX, BY - 8, 82, 18)
  for _, y in ipairs(self.yolks) do
    A.circle(y.x, y.y, 12, { 1.0, 0.70, 0.12 }, 1.5)
    A.shine(y.x - 4, y.y - 4, 3, 2)
  end
  for i = 1, math.min(self.shellBits, 8) do
    local sx, sy = BX - 50 + i * 12, BY - 10 + (i % 2) * 6
    A.poly({ 1, 0.97, 0.9 }, { sx - 4, sy, sx, sy - 4, sx + 4, sy + 2 }, 1)
  end
  -- たまご
  local an = self.anim
  if self.index <= self.eggs then
    if not an then
      local bob = math.sin(self.t * 4) * 3
      R.drawItem("tamago", EX, EY + bob, 2.6)
      UI.text("タッチ！", EX - 50, EY + 46, 14, UI.RED, "center", 100, true)
    else
      local k = an.t
      if an.kind == "clean" or an.kind == "shell" then
        local sep = math.min(1, k * 3) * 30
        local rot = math.min(1, k * 3) * 0.6
        g.push(); g.translate(EX - sep, EY); g.rotate(-rot)
        A.ellipse(0, 0, 18, 30, { 1, 0.97, 0.9 }); g.pop()
        g.push(); g.translate(EX + sep, EY); g.rotate(rot)
        A.ellipse(0, 0, 18, 30, { 1, 0.97, 0.9 }); g.pop()
        if k < 0.35 then
          A.circle(EX, EY + k / 0.35 * (BY - EY - 10), 12, { 1.0, 0.70, 0.12 }, 1.5)
        end
      elseif an.kind == "yolk" then
        A.ellipse(EX - 24, EY, 16, 26, { 1, 0.97, 0.9 }); A.ellipse(EX + 24, EY, 16, 26, { 1, 0.97, 0.9 })
        A.circle(EX + k * 260, EY - k * 200 + k * k * 120, 12, { 1.0, 0.70, 0.12 }, 1.5)
      else
        -- ボウルの外へころがり落ちる
        local x = EX + k * 180
        local y = EY + math.abs(math.sin(k * 9)) * -30 * (1 - k) + k * 120
        g.push(); g.translate(x, y); g.rotate(k * 12); R.drawItem("tamago", 0, 0, 2.2); g.pop()
      end
    end
  end
  -- ボウル（前側）
  g.setColor(A.OUT)
  g.arc("fill", BX, BY - 8, 95, 0, math.pi)
  g.setColor(0.75, 0.88, 0.98)
  g.arc("fill", BX, BY - 8, 92, 0, math.pi)
  g.setColor(1, 1, 1, 0.5)
  g.rectangle("fill", BX - 60, BY + 2, 30, 4)
end

function M:drawExample(x, y, w, h, t)
  local g = love.graphics
  local bw = w * 0.8
  local bx, by = x + w * 0.1, y + 8
  A.rect(bx, by, bw, 12, { 1, 1, 1 }, 4, 1.5)
  g.setColor(0.45, 0.85, 0.40)
  g.rectangle("fill", bx + bw / 2 - bw * 0.08, by + 1, bw * 0.16, 10)
  local p = (math.sin(t * 2.5) + 1) / 2
  A.rect(bx + bw * p - 1.5, by - 3, 3, 18, UI.RED, 1, 1)
  R.drawItem("tamago", x + w / 2, y + h * 0.62, 1.1)
  if math.abs(p - 0.5) < 0.08 then C.drawPen(x + w / 2, y + h * 0.62) end
end

return M
