-- タイトル画面
local C = require("config")
local G = require("core.gfx")
local UI = require("ui")
local Save = require("core.save")

local T = {}
T.__index = T

function T.new(app)
  local self = setmetatable({ app = app, t = 0, sel = 1 }, T)
  self.buttons = {
    { x = 60, y = 54, w = 200, h = 40, label = "あそぶ", size = 18, color = UI.YELLOW, action = "start" },
    { x = 60, y = 102, w = 200, h = 32, label = "あそびかた", size = 14, color = { 0.75, 0.9, 1 }, action = "howto" },
    { x = 60, y = 142, w = 200, h = 32, label = "ハイスコア", size = 14, color = { 1, 0.82, 0.9 }, action = "ranking" },
    { x = 60, y = 184, w = 96, h = 26, label = "", size = 11, color = { 0.92, 0.92, 0.95 }, action = "bgm" },
    { x = 164, y = 184, w = 96, h = 26, label = "", size = 11, color = { 0.92, 0.92, 0.95 }, action = "se" },
  }
  app.audio.playBgm("title")
  return self
end

function T:refreshLabels()
  local s = self.app.save.settings
  self.buttons[4].label = "BGM：" .. (s.bgm and "オン" or "オフ")
  self.buttons[5].label = "こうかおん：" .. (s.se and "オン" or "オフ")
end

function T:action(a)
  local app = self.app
  app.audio.play("select")
  if a == "start" then
    app.scenes:go("howto", { start = true })
  elseif a == "howto" then
    app.scenes:go("howto", {})
  elseif a == "ranking" then
    app.scenes:go("ranking", {})
  elseif a == "bgm" then
    app.save.settings.bgm = not app.save.settings.bgm
    if app.save.settings.bgm then app.audio.playBgm("title") else app.audio.stopBgm() end
    Save.write(app.save)
  elseif a == "se" then
    app.save.settings.se = not app.save.settings.se
    Save.write(app.save)
  end
end

function T:update(dt) self.t = self.t + dt end

function T:button(b)
  if b == "up" then self.sel = (self.sel - 2) % #self.buttons + 1; self.app.audio.play("select")
  elseif b == "down" then self.sel = self.sel % #self.buttons + 1; self.app.audio.play("select")
  elseif b == "left" and self.sel == 5 then self.sel = 4
  elseif b == "right" and self.sel == 4 then self.sel = 5
  elseif b == "a" or b == "start" then self:action(self.buttons[self.sel].action) end
end

function T:pressed(x, y)
  for i, btn in ipairs(self.buttons) do
    if UI.hit(btn, x, y, 4) then self.sel = i; self:action(btn.action); return end
  end
end

function T:drawTop()
  local g = love.graphics
  g.setColor(1, 1, 1, 1)
  G.drawTitle(0, 0, 2)
  -- 先生と子どもたち（はねる）
  local xs = { 44, 92, 140, 260, 308, 356 }
  for i, k in ipairs(C.KIDS) do
    local hop = math.max(0, math.sin(self.t * 4 + i)) * 6
    local expr = (math.floor(self.t * 1.5 + i) % 3 == 0) and "happy" or "front0"
    G.sprFeet("k_" .. k.id .. "_" .. expr, xs[i], 232 - hop, 1.6)
  end
  local f = math.floor(self.t * 4) % 2
  G.sprFeet("t_front" .. (f + 1), 200, 234, 1.8)
  G.sprC("fx_heart", 200, 160 + math.sin(self.t * 3) * 3, 1.4)
  -- ロゴ
  local wob = math.sin(self.t * 2) * 2
  UI.panel(52, 14 + wob, 296, 72, { 1, 1, 1, 0.88 }, UI.PINK, 18)
  UI.center("わくわく！ほいくえん", 200, 22 + wob, 30, UI.RED, UI.WHITE)
  UI.center("〜ドタバタせんせいの 1にち〜", 200, 60 + wob, 13, UI.ORANGE, UI.WHITE)
  local best = self.app.save.ranking[1]
  if best then
    UI.text("ハイスコア " .. best.score .. "てん", 0, 96, 12, UI.INK, "center", 400, UI.WHITE)
  end
end

function T:drawBottom()
  local g = love.graphics
  UI.color({ 1, 0.95, 0.86 })
  g.rectangle("fill", 0, 0, 320, 240)
  UI.color({ 1, 0.85, 0.9 })
  for i = 0, 8 do g.circle("fill", i * 40 + 10, 8, 14) end
  UI.text("タッチ か 十字ボタンと A で えらんでね", 0, 24, 11, UI.INK, "center", 320)
  self:refreshLabels()
  for i, b in ipairs(self.buttons) do
    b.selected = (i == self.sel)
    UI.button(b)
  end
  UI.text("ほいくしさんの しごとを たのしく たいけん！", 8, 216, 9, { 0.55, 0.45, 0.5 }, "center", 304)
end

return T
