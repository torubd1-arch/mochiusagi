-- ハイスコア（ベスト5）の表示
local G = require("core.gfx")
local UI = require("ui")
local Save = require("core.save")
local C = require("config")

local K = {}
K.__index = K

function K.new(app)
  local self = setmetatable({ app = app, t = 0, sel = 1, confirm = false, confirmSel = 2, msg = nil, msgT = 0 }, K)
  self.back = { x = 30, y = 196, w = 120, h = 34, label = "もどる", size = 14, color = UI.YELLOW }
  self.clear = { x = 170, y = 196, w = 120, h = 34, label = "きろくを けす", size = 13, color = { 1, 0.8, 0.8 } }
  self.yes = { x = 50, y = 150, w = 100, h = 36, label = "けす", size = 15, color = { 1, 0.65, 0.65 } }
  self.no = { x = 170, y = 150, w = 100, h = 36, label = "やめる", size = 15, color = UI.YELLOW }
  return self
end

function K:update(dt)
  self.t = self.t + dt
  if self.msg then
    self.msgT = self.msgT + dt
    if self.msgT > 2 then self.msg = nil end
  end
end

function K:goBack()
  self.app.audio.play("select")
  self.app.scenes:go("title", {})
end

function K:openConfirm()
  if #self.app.save.ranking == 0 then
    self.msg = "けす きろくが ないよ"
    self.msgT = 0
    self.app.audio.play("cancel")
    return
  end
  self.confirm = true
  self.confirmSel = 2 -- まちがえて けさないよう「やめる」を先にえらんでおく
  self.app.audio.play("select")
end

-- ハイスコアをすべて消す（あそんだ回数・設定・名前は残す）
function K:clearRecords()
  self.app.save.ranking = {}
  local ok = Save.write(self.app.save)
  self.confirm = false
  self.msg = ok and "きろくを けしました" or "けしたけど ほぞん できませんでした"
  self.msgT = 0
  self.app.audio.play("cancel")
end

function K:button(b)
  if self.confirm then
    if b == "left" or b == "right" or b == "up" or b == "down" then self.confirmSel = 3 - self.confirmSel
    elseif b == "a" then if self.confirmSel == 1 then self:clearRecords() else self.confirm = false; self.app.audio.play("select") end
    elseif b == "b" then self.confirm = false; self.app.audio.play("select") end
    return
  end
  if b == "left" or b == "right" then self.sel = 3 - self.sel
  elseif b == "a" then if self.sel == 1 then self:goBack() else self:openConfirm() end
  elseif b == "b" or b == "start" then self:goBack() end
end

function K:pressed(x, y)
  if self.confirm then
    if UI.hit(self.yes, x, y, 4) then self:clearRecords()
    elseif UI.hit(self.no, x, y, 4) then self.confirm = false; self.app.audio.play("select") end
    return
  end
  if UI.hit(self.back, x, y, 4) then self.sel = 1; self:goBack()
  elseif UI.hit(self.clear, x, y, 4) then self.sel = 2; self:openConfirm() end
end

function K:drawTop()
  local g = love.graphics
  UI.color({ 1, 0.93, 0.82 })
  g.rectangle("fill", 0, 0, 400, 240)
  UI.panel(30, 12, 340, 216, UI.WHITE, UI.PINK, 12)
  UI.center("ハイスコア ベスト5", 200, 22, 20, UI.RED)
  local rk = self.app.save.ranking
  for i = 1, Save.RANK_MAX do
    local r = rk[i]
    local y = 60 + (i - 1) * 32
    if i <= 3 then G.sprC("fx_star", 56, y + 9, 1.4) end
    UI.text(i .. "い", 66, y, 15, i == 1 and UI.RED or UI.INK)
    if r then
      UI.text(r.name, 110, y, 15, UI.INK)
      UI.text(r.rank, 214, y, 15, UI.ORANGE)
      UI.text(r.score .. "てん", 230, y, 15, UI.INK, "right", 124)
      UI.text(r.date or "", 110, y + 17, 9, UI.GRAY)
    else
      UI.text("まだ ないよ", 110, y, 13, UI.GRAY)
    end
  end
end

function K:drawBottom()
  local g = love.graphics
  UI.color({ 1, 0.97, 0.9 })
  g.rectangle("fill", 0, 0, 320, 240)
  UI.center("あそんだ かいすう：" .. (self.app.save.plays or 0) .. " かい", 160, 30, 13, UI.INK)
  for i, k in ipairs(C.KIDS) do
    local hop = math.max(0, math.sin(self.t * 4 + i)) * 5
    G.sprFeet("k_" .. k.id .. "_happy", 40 + (i - 1) * 48, 150 - hop, 1.6)
  end
  if self.confirm then
    UI.color({ 0, 0, 0 }, 0.45)
    g.rectangle("fill", 0, 0, 320, 240)
    UI.panel(20, 50, 280, 150, UI.WHITE, UI.RED, 12)
    UI.center("ハイスコアを ぜんぶ けしますか？", 160, 70, 14, UI.RED)
    UI.center("けすと もとに もどせません", 160, 100, 11, UI.INK)
    self.yes.selected = self.confirmSel == 1
    self.no.selected = self.confirmSel == 2
    UI.button(self.yes)
    UI.button(self.no)
    return
  end
  self.back.selected = self.sel == 1
  self.clear.selected = self.sel == 2
  UI.button(self.back)
  UI.button(self.clear)
  if self.msg then UI.center(self.msg, 160, 172, 12, UI.RED, UI.WHITE) end
end

return K
