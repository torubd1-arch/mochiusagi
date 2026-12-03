-- MG07 けがのてあて（かるい すりきず）：
-- ① わたで まわりの すなを ふいて きれいにする → ② ばんそうこうを きずに はる
local MG = require("minigames.common")
local G = require("core.gfx")
local UI = require("ui")
local U = require("core.util")
local C = require("config")
local Wipe = require("minigames.wipe")

local M = MG.extend({})

local WX, WY = 170, 138 -- きずの位置

function M.new(req, ctx)
  local self = setmetatable({}, M)
  MG.Base.init(self, req, ctx)
  self.title = "けがの てあて"
  self.icon = "ic_bandage"
  self.hint = "1. わたで すなを ふいて きれいに しよう"
  self.bg = { 0.85, 0.93, 1 }
  self.step = 1
  self.dirt = Wipe.Dirt.new({ WX - 60, WY - 40, 120, 80 }, 12, { 0.72, 0.55, 0.32 }, self.rand, function(x, y)
    local dx, dy = (x - WX) / 58, (y - WY) / 36
    return dx * dx + dy * dy <= 1
  end)
  self.band = { x = 60, y = 200, homeX = 60, homeY = 200 }
  self.cotton = nil
  return self
end

function M:onPress(x, y)
  if self.step == 1 then
    self.cotton = { x, y }
  elseif self.step == 2 then
    local b = self.band
    if math.abs(x - b.x) < 50 and math.abs(y - b.y) < 26 then
      self.drag = true
      self.dx, self.dy = b.x - x, b.y - y
      self:sound("pop")
    end
  end
end

function M:onMove(x, y)
  if self.step == 1 then
    if self.lastX then self.dirt:rub(self.lastX, self.lastY, x, y, 20, 0.16) end
    self.cotton = { x, y }
  elseif self.drag then
    self.band.x = U.clamp(x + self.dx, 20, 300)
    self.band.y = U.clamp(y + self.dy, 60, 225)
  end
end

function M:onRelease()
  self.cotton = nil
  if self.drag then
    self.drag = false
    local b = self.band
    if U.dist(b.x, b.y, WX, WY) < C.MG.dropRadius then
      b.x, b.y = WX, WY
      b.stuck = true
      self:sound("tap")
      self:succeed("いたいの とんでけー！")
    else
      self:say("きずの うえに はろう", UI.BLUE, 0.9)
    end
  end
end

function M:play(dt)
  if self.step == 1 then
    local r = self.dirt:cleanRatio()
    self.progress = 0.6 * U.clamp(r / C.MG.wipeNeed, 0, 1)
    if r >= C.MG.wipeNeed then
      self.step = 2
      self.cotton = nil
      self.hint = "2. ばんそうこうを きずに はろう"
      self:sound("tap")
      self.fx:sparkle(WX, WY, 4)
    end
  else
    self.progress = self.band.stuck and 1 or 0.6
  end
end

function M:drawGame()
  local g = love.graphics
  local id = self.kid and self.kid.id or "haru"
  -- ひざの アップ
  UI.color({ 1, 0.85, 0.72 })
  g.ellipse("fill", WX, WY + 10, 120, 82)
  UI.color({ 0.95, 0.72, 0.58 })
  g.ellipse("fill", WX + 30, WY + 50, 70, 30)
  UI.color({ 0.4, 0.45, 0.65 })
  g.rectangle("fill", 0, 205, 320, 35)
  -- すりきず（こわくない小さな赤い線）
  UI.color({ 1, 0.5, 0.5 })
  for i = -1, 1 do g.rectangle("fill", WX - 14, WY + i * 6 - 1, 28, 2) end
  g.setColor(1, 1, 1, 1)
  self.dirt:draw()
  -- 子どもの顔（左上）
  local expr = self.clearT and "happy" or (self.step == 2 and "front0" or "cry")
  G.face(id, 8, 56, 2.4, expr == "front0" and "front0" or expr)
  if self.step == 1 then
    G.sprC("o_cotton", self.cotton and self.cotton[1] or 52, self.cotton and self.cotton[2] or 200, 2.4)
  end
  if self.step == 2 or self.clearT then
    local b = self.band
    if not b.stuck and not self.drag then
      UI.color({ 1, 0.45, 0.6 }, 0.5 + 0.3 * math.sin(self.t * 6))
      g.setLineWidth(2)
      g.circle("line", WX, WY, 30)
      g.setLineWidth(1)
      g.setColor(1, 1, 1, 1)
    end
    G.sprC("o_bandage", b.x, b.y, 3)
  end
end

return M
