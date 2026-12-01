-- ハイスコア（ベスト5）の表示
local G = require("core.gfx")
local UI = require("ui")
local Save = require("core.save")
local C = require("config")

local K = {}
K.__index = K

function K.new(app)
  local self = setmetatable({ app = app, t = 0 }, K)
  self.back = { x = 100, y = 196, w = 120, h = 34, label = "もどる", size = 14, color = UI.YELLOW, selected = true }
  return self
end

function K:update(dt) self.t = self.t + dt end
function K:button(b) if b == "a" or b == "b" or b == "start" then self.app.audio.play("select"); self.app.scenes:go("title", {}) end end
function K:pressed(x, y) if UI.hit(self.back, x, y, 4) then self:button("a") end end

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
  UI.button(self.back)
end

return K
