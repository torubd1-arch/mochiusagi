-- MG08 てあらい：手を こすって あわあわ → じゃぐちを タッチして 水で あわを ながす
local MG = require("minigames.common")
local G = require("core.gfx")
local UI = require("ui")
local U = require("core.util")
local C = require("config")

local M = MG.extend({})

local HX, HY = 160, 156 -- 手のまん中

function M.new(req, ctx)
  local self = setmetatable({}, M)
  MG.Base.init(self, req, ctx)
  self.title = "てあらい"
  self.icon = "ic_soap"
  self.hint = "1. てを ごしごし こすって あわあわ に しよう"
  self.bg = { 0.86, 0.94, 1 }
  self.step = 1
  self.foam = 0     -- 0〜1
  self.water = false
  self.bubbles = {}
  self.faucet = { x = 160, y = 66, w = 80, h = 40 }
  for i = 1, 10 do
    self.bubbles[i] = { x = HX + (self.rand() - 0.5) * 140, y = HY + (self.rand() - 0.5) * 60, r = 5 + self.rand() * 9 }
  end
  self.dirtSpots = {}
  for i = 1, 6 do
    self.dirtSpots[i] = { x = HX + (self.rand() - 0.5) * 120, y = HY + (self.rand() - 0.5) * 40 }
  end
  return self
end

local function onHands(x, y)
  local dx, dy = (x - HX) / 110, (y - HY) / 62
  return dx * dx + dy * dy <= 1
end

function M:onPress(x, y)
  if self.step == 2 and not self.water then
    if math.abs(x - self.faucet.x) < self.faucet.w / 2 + 10 and math.abs(y - self.faucet.y) < self.faucet.h / 2 + 10 then
      self.water = true
      self:sound("tap")
      self.hint = "2. みずの したで てを こすって あわを ながそう"
    end
  end
end

function M:onMove(x, y)
  if not self.lastX or not onHands(x, y) then return end
  local d = U.dist(self.lastX, self.lastY, x, y)
  if self.step == 1 then
    self.foam = math.min(1, self.foam + d / 900)
    if self.rand() < 0.3 then self.fx:sparkle(x, y, 1) end
  elseif self.water then
    self.foam = math.max(0, self.foam - d / 750)
  end
end

function M:play(dt)
  if self.step == 1 then
    self.progress = self.foam * 0.5
    if self.foam >= C.MG.washNeed then
      self.step = 2
      self:sound("pop")
      self.hint = "2. じゃぐちを タッチして みずを だそう"
    end
  else
    self.progress = 0.5 + (1 - self.foam) * 0.5
    if self.water and self.foam <= 0 then self:succeed("ぴかぴか！") end
  end
end

function M:drawGame()
  local g = love.graphics
  -- 流し
  UI.color({ 0.78, 0.84, 0.9 })
  g.rectangle("fill", 10, 92, 300, 140, 14, 14)
  UI.color({ 0.9, 0.95, 1 })
  g.rectangle("fill", 22, 100, 276, 124, 12, 12)
  -- じゃぐち
  g.setColor(1, 1, 1, 1)
  G.sprC("o_faucet", self.faucet.x, self.faucet.y, 2.6)
  if self.step == 2 and not self.water then
    UI.color({ 1, 0.45, 0.6 }, 0.5 + 0.4 * math.sin(self.t * 6))
    g.setLineWidth(3)
    g.rectangle("line", self.faucet.x - 40, self.faucet.y - 24, 80, 48, 8, 8)
    g.setLineWidth(1)
  end
  if self.water then
    UI.color({ 0.55, 0.8, 1 }, 0.75)
    local wob = math.sin(self.t * 20) * 2
    g.rectangle("fill", self.faucet.x + 12 + wob, self.faucet.y + 16, 10, HY - self.faucet.y + 30)
  end
  -- 手（ふたつ）
  for s = -1, 1, 2 do
    local x = HX + s * 50
    -- 指（4本）と親指、手のひら
    for i = 0, 3 do
      local fx = x + (i - 1.5) * 13
      UI.color({ 0.8, 0.55, 0.45 })
      g.ellipse("fill", fx, HY - 26 + math.abs(i - 1.5) * 4, 8, 17)
      UI.color({ 1, 0.86, 0.74 })
      g.ellipse("fill", fx, HY - 26 + math.abs(i - 1.5) * 4, 6.5, 15.5)
    end
    UI.color({ 0.8, 0.55, 0.45 })
    g.ellipse("fill", x - s * 32, HY + 2, 9, 15)
    g.ellipse("fill", x, HY + 8, 31, 27)
    UI.color({ 1, 0.86, 0.74 })
    g.ellipse("fill", x - s * 32, HY + 2, 7.5, 13.5)
    g.ellipse("fill", x, HY + 8, 29.5, 25.5)
    UI.color({ 0.96, 0.76, 0.66 })
    g.ellipse("fill", x, HY + 14, 16, 10)
  end
  -- よごれ（あわが立つと消えていく）
  local dirtA = self.step == 1 and (1 - self.foam) or 0
  if dirtA > 0 then
    for _, d in ipairs(self.dirtSpots) do
      g.setColor(0.6, 0.45, 0.3, 0.75 * dirtA)
      g.circle("fill", d.x, d.y, 6)
    end
  end
  -- あわ
  for i, b in ipairs(self.bubbles) do
    local a = U.clamp(self.foam * #self.bubbles - (i - 1), 0, 1)
    if a > 0 then
      UI.color(UI.WHITE, 0.9 * a)
      g.circle("fill", b.x, b.y, b.r)
      UI.color({ 0.6, 0.8, 1 }, a)
      g.circle("line", b.x, b.y, b.r)
      UI.color(UI.WHITE, a)
      g.circle("fill", b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.25)
    end
  end
  g.setColor(1, 1, 1, 1)
  local id = self.kid and self.kid.id or "hina"
  G.face(id, 268, 40, 2, self.clearT and "happy" or "front0")
end

return M
