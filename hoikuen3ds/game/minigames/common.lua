-- ミニゲームの共通部分（下画面 320x240）。
-- どのミニゲームも、見出し・せつめい・進みぐあいのゲージ・「やめる」ボタン・「できた！」の表示を共有する。
-- 個別のミニゲームは、Base.extend で作った表に play / drawGame / onPress / onMove / onRelease を書く。
local G = require("core.gfx")
local UI = require("ui")
local U = require("core.util")
local C = require("config")
local FX = require("effects")

local MG = {}

local Base = {}
Base.__index = Base
MG.Base = Base

MG.AREA_Y = 44 -- 遊ぶ場所の上のはし

function MG.extend(proto)
  proto.__index = proto
  return setmetatable(proto, { __index = Base })
end

-- req: 要求、ctx: { audio, rand, stageId }
function Base.init(self, req, ctx)
  self.req = req
  self.ctx = ctx or {}
  self.kid = req and req.kid
  self.partner = req and req.partner
  self.rand = self.ctx.rand or math.random
  self.t = 0
  self.progress = 0
  self.finished = false
  self.result = nil
  self.clearT = nil
  self.fx = FX.new()
  self.msg = nil
  self.cancelBtn = { x = 238, y = 4, w = 78, h = 24, label = "B:やめる", size = 11, color = { 0.92, 0.9, 0.95 } }
  self.bg = { 1.0, 0.95, 0.86 }
  return self
end

function Base:play(dt) end
function Base:drawGame() end
function Base:onPress(x, y) end
function Base:onMove(x, y) end
function Base:onRelease(x, y) end

function Base:say(text, color, time)
  self.msg = { text = text, color = color or UI.INK, t = 0, life = time or 1.0 }
end

function Base:sound(name)
  if self.ctx.audio then self.ctx.audio.play(name) end
end

-- 成功（1回だけ）
function Base:succeed(text)
  if self.clearT or self.finished then return end
  self.progress = 1
  self.clearT = 0
  self.clearText = text or "できた！"
  self:sound("success")
  self.fx:stars(160, 130, 10)
  self.fx:hearts(160, 120, 5)
end

function Base:abort()
  if self.finished or self.clearT then return end
  self.finished = true
  self.result = "abort"
end

function Base:update(dt)
  self.t = self.t + dt
  self.fx:update(dt)
  if self.msg then
    self.msg.t = self.msg.t + dt
    if self.msg.t > self.msg.life then self.msg = nil end
  end
  if self.clearT then
    self.clearT = self.clearT + dt
    if self.clearT > 0.85 and not self.finished then
      self.finished = true
      self.result = "success"
    end
    return
  end
  self:play(dt)
end

function Base:pressed(x, y)
  if self.finished then return end
  if UI.hit(self.cancelBtn, x, y, 4) and not self.clearT then self:abort(); return end
  if self.clearT then return end
  self.lastX, self.lastY = x, y
  self:onPress(x, y)
end

function Base:moved(x, y)
  if self.finished or self.clearT then return end
  self:onMove(x, y)
  self.lastX, self.lastY = x, y
end

function Base:released(x, y)
  if self.finished or self.clearT then return end
  self:onRelease(x, y)
end

function Base:button(b)
  if b == "b" then self:abort() end
end

function Base:draw()
  local g = love.graphics
  UI.color(self.bg)
  g.rectangle("fill", 0, 0, 320, 240)
  self:drawGame()
  self.fx:draw(0, 0)
  -- 見出し
  UI.color({ 1, 0.72, 0.8 })
  g.rectangle("fill", 0, 0, 320, 32)
  UI.color({ 0.85, 0.45, 0.6 })
  g.rectangle("fill", 0, 31, 320, 2)
  if self.icon then G.sprC(self.icon, 14, 15, 1.2) end
  UI.text(self.title or "", 28, 6, 15, UI.WHITE, nil, nil, { 0.7, 0.3, 0.45 })
  UI.button(self.cancelBtn)
  -- せつめい
  if self.hint then
    g.setColor(1, 1, 1, 0.82)
    g.rectangle("fill", 0, 33, 320, 17)
    UI.text(self.hint, 0, 35, 11, UI.INK, "center", 320)
  end
  -- 進みぐあい
  UI.gauge(10, 230, 300, 5, self.progress, UI.PINK)
  if self.msg then
    local a = self.msg.t > self.msg.life - 0.25 and (self.msg.life - self.msg.t) / 0.25 or 1
    UI.center(self.msg.text, 160, 196, 16, self.msg.color, UI.WHITE, a)
  end
  if self.clearT then
    local k = U.easeOutBack(math.min(1, self.clearT / 0.35))
    g.push()
    g.translate(160, 130)
    g.scale(math.max(0.05, k), math.max(0.05, k))
    UI.panel(-90, -26, 180, 52, { 1, 0.98, 0.8 }, UI.ORANGE, 12)
    UI.center(self.clearText or "できた！", 0, -14, 24, UI.RED, UI.WHITE)
    g.pop()
  end
  g.setColor(1, 1, 1, 1)
end

-- ===== 共通の絵 =====
-- 子どもを大きく描く（足もと基準）
function MG.drawKid(kidId, expr, x, y, scale, flip)
  G.sprFeet("k_" .. kidId .. "_" .. expr, x, y, scale or 3, flip)
end

-- 下画面用のふきだし
function MG.speech(text, x, y, w, size, tailX, tailY)
  local g = love.graphics
  size = size or 12
  local h = UI.height(size) * math.max(1, math.ceil(UI.width(text, size) / (w - 12))) + 10
  UI.color(UI.WHITE)
  g.rectangle("fill", x, y, w, h, 8, 8)
  if tailX then g.polygon("fill", tailX - 5, y + h - 1, tailX + 5, y + h - 1, tailX, tailY or (y + h + 8)) end
  UI.color({ 0.55, 0.36, 0.3 })
  g.setLineWidth(2)
  g.rectangle("line", x, y, w, h, 8, 8)
  g.setLineWidth(1)
  UI.text(text, x + 6, y + 5, size, UI.INK, "left", w - 12)
  g.setColor(1, 1, 1, 1)
end

-- 床・机などのかんたんな背景
function MG.floor(color, y0)
  local g = love.graphics
  UI.color(color)
  g.rectangle("fill", 0, y0 or 150, 320, 240 - (y0 or 150))
  UI.color({ 0, 0, 0 }, 0.06)
  for x = 0, 320, 40 do g.rectangle("fill", x, y0 or 150, 2, 240) end
  g.setColor(1, 1, 1, 1)
end

function MG.table(y0)
  local g = love.graphics
  UI.color({ 0.97, 0.85, 0.63 })
  g.rectangle("fill", 0, y0, 320, 240 - y0)
  UI.color({ 0.93, 0.78, 0.53 })
  for x = 12, 320, 46 do g.rectangle("fill", x, y0 + 14, 22, 2) end
  UI.color({ 0.75, 0.55, 0.35 })
  g.rectangle("fill", 0, y0, 320, 3)
  g.setColor(1, 1, 1, 1)
end

function MG.kidName(kid)
  if not kid then return "" end
  return kid.def.name
end

-- タッチの線分にそってなでた距離
function MG.segLen(x1, y1, x2, y2)
  return U.dist(x1, y1, x2, y2)
end

-- 指定したモジュールでミニゲームを作る
function MG.create(req, ctx)
  local mod = require("minigames." .. req.def.mg)
  return mod.new(req, ctx)
end

MG.C = C
return MG
