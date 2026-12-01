-- 保育士（プレイヤー）の移動と、家具とのあたり判定
local C = require("config")
local G = require("core.gfx")

local P = {}
P.__index = P

P.HALF_W = 6 -- 足もとの当たりの半分の幅
P.HALF_H = 3

-- 足もとの小さな箱が、歩けない場所に入っているか
function P.blocked(layout, x, y, hw, hh)
  hw, hh = hw or P.HALF_W, hh or P.HALF_H
  local w = layout.walk
  if x - hw < w[1] or x + hw > w[3] or y - hh < w[2] or y + hh > w[4] then return true end
  for _, o in ipairs(layout.obstacles) do
    if x + hw > o[1] and x - hw < o[1] + o[3] and y + hh > o[2] and y - hh < o[2] + o[4] then return true end
  end
  return false
end

-- 歩ける場所をランダムにさがす
function P.randomFree(layout, rand, tries)
  rand = rand or math.random
  local w = layout.walk
  for _ = 1, tries or 40 do
    local x = w[1] + 10 + (w[3] - w[1] - 20) * rand()
    local y = w[2] + 6 + (w[4] - w[2] - 12) * rand()
    if not P.blocked(layout, x, y, 9, 5) then return x, y end
  end
  return (w[1] + w[3]) / 2, (w[2] + w[4]) / 2
end

function P.new(layout, x, y)
  local self = setmetatable({ layout = layout, x = x, y = y, dir = "down", walkT = 0, moving = false }, P)
  if P.blocked(layout, x, y) then self.x, self.y = P.randomFree(layout) end
  return self
end

-- ax, ay は -1〜1 の入力。x と y を別々に動かして、壁ぞいにすべるようにする
function P:update(dt, ax, ay)
  local speed = C.PLAYER_SPEED
  local mx, my = ax * speed * dt, ay * speed * dt
  self.moving = (math.abs(ax) + math.abs(ay)) > 0.05
  if self.moving then
    if math.abs(ax) > math.abs(ay) then
      self.dir = ax < 0 and "left" or "right"
    else
      self.dir = ay < 0 and "up" or "down"
    end
    -- 1フレームで大きく動いても壁をすりぬけないよう、細かく区切る
    local steps = math.max(1, math.ceil(math.max(math.abs(mx), math.abs(my)) / 3))
    for _ = 1, steps do
      local nx = self.x + mx / steps
      if not P.blocked(self.layout, nx, self.y) then self.x = nx end
      local ny = self.y + my / steps
      if not P.blocked(self.layout, self.x, ny) then self.y = ny end
    end
    self.walkT = self.walkT + dt
  else
    self.walkT = 0
  end
end

function P:spriteName()
  local view = (self.dir == "up" and "back") or (self.dir == "down" and "front") or "side"
  local f = 0
  if self.moving then
    local k = math.floor(self.walkT * 8) % 4
    f = (k == 1 and 1) or (k == 3 and 2) or 0
  end
  return "t_" .. view .. f, self.dir == "left"
end

function P:draw(ox, oy, t, busy)
  local g = love.graphics
  g.setColor(0, 0, 0, 0.22)
  g.ellipse("fill", ox + self.x, oy + self.y, 9, 3)
  g.setColor(1, 1, 1, 1)
  local name, flip = self:spriteName()
  local bob = 0
  if busy then bob = (math.floor(t * 6) % 2 == 0) and -1 or 0 end
  G.sprFeet(name, ox + self.x, oy + self.y + bob, 1, flip)
end

return P
