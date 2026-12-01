-- MG01 なでなで：泣いている子の頭を、タッチペンで やさしく 左右になでる
local MG = require("minigames.common")
local G = require("core.gfx")
local UI = require("ui")
local U = require("core.util")
local C = require("config")

local M = MG.extend({})

function M.new(req, ctx)
  local self = setmetatable({}, M)
  MG.Base.init(self, req, ctx)
  self.title = "なでなで"
  self.icon = "ic_tear"
  self.hint = "あたまを よこに やさしく なでなで しよう"
  self.need = C.MG.nadeNeed
  self.done = 0
  self.stroke = 0
  self.fastT = 0
  self.handX, self.handY = nil, nil
  self.heartT = 0
  self.bg = req.def.id == "woke" and { 0.78, 0.8, 0.94 } or { 1.0, 0.92, 0.88 }
  self.cx, self.cy = 160, 118 -- 頭のまん中
  return self
end

local function inHead(self, x, y)
  local dx, dy = (x - self.cx) / 92, (y - self.cy) / 70
  return dx * dx + dy * dy <= 1
end

function M:onPress(x, y)
  self.handX, self.handY = x, y
end

function M:onMove(x, y)
  if self.lastX and inHead(self, x, y) then
    self.stroke = self.stroke + MG.segLen(self.lastX, self.lastY, x, y)
  end
  self.handX, self.handY = x, y
end

function M:onRelease()
  self.handX = nil
end

function M:play(dt)
  if dt > 0 then
    local speed = self.stroke / dt
    if self.stroke > 0 then
      if speed > C.MG.nadeFast then
        -- 速すぎ：「やさしくね」。こわくならないよう少し減るだけ
        self.fastT = 0.6
        self.done = math.max(0, self.done - self.stroke * 0.15)
        if not self.msg then self:say("やさしくね！", UI.ORANGE, 0.8) end
      elseif speed > C.MG.nadeSlow then
        self.done = self.done + self.stroke
        self.heartT = self.heartT - dt
        if self.heartT <= 0 then
          self.fx:hearts(self.handX or 160, (self.handY or 120) - 10, 1)
          self.heartT = 0.25
        end
      end
    end
  end
  self.stroke = 0
  self.fastT = math.max(0, self.fastT - dt)
  self.progress = U.clamp(self.done / self.need, 0, 1)
  if self.progress >= 1 then
    self:succeed(self.req.def.id == "woke" and "すやすや…" or "にっこり！")
  end
end

function M:drawGame()
  local g = love.graphics
  local id = self.kid and self.kid.id or "momo"
  -- まわりのキラキラ
  UI.color({ 1, 1, 1 }, 0.5)
  g.circle("fill", self.cx, self.cy + 10, 96)
  local p = self.progress
  local expr = p < 0.45 and "cry" or (p < 0.9 and "front0" or "happy")
  if self.clearT then expr = "happy" end
  local wob = 0
  if expr == "cry" then wob = (math.floor(self.t * 6) % 2 == 0) and -1 or 1 end
  g.setColor(1, 1, 1, 1)
  MG.drawKid(id, expr, self.cx + wob * 2, 236, 6)
  if expr == "cry" and math.floor(self.t * 4) % 2 == 0 then
    G.sprC("fx_tear", self.cx - 40, self.cy + 30, 2.2)
    G.sprC("fx_tear", self.cx + 40, self.cy + 34, 2.2)
  end
  -- 手
  if self.handX then
    local x, y = self.handX, self.handY
    UI.color({ 1, 0.86, 0.74 })
    g.ellipse("fill", x, y, 20, 14)
    for i = -1, 2 do g.ellipse("fill", x + i * 9 - 2, y - 13, 4.5, 8) end
    g.ellipse("fill", x - 19, y - 2, 7, 4)
    UI.color({ 0.75, 0.5, 0.42 })
    g.setLineWidth(2)
    g.ellipse("line", x, y, 20, 14)
    g.setLineWidth(1)
  else
    -- お手本の矢印
    local k = math.sin(self.t * 3)
    UI.color({ 1, 0.4, 0.55 }, 0.8)
    local ax = self.cx + k * 60
    g.polygon("fill", ax - 10, self.cy - 50, ax + 10, self.cy - 50, ax, self.cy - 38)
    -- 左右の矢印
    local ay = self.cy - 70
    g.rectangle("fill", self.cx - 30, ay - 3, 60, 6)
    g.polygon("fill", self.cx - 42, ay, self.cx - 28, ay - 9, self.cx - 28, ay + 9)
    g.polygon("fill", self.cx + 42, ay, self.cx + 28, ay - 9, self.cx + 28, ay + 9)
  end
  g.setColor(1, 1, 1, 1)
  if self.fastT > 0 then G.sprC("fx_sweat", self.cx + 62, self.cy - 40, 2) end
end

return M
