-- 子ども6人の状態と動き。
-- 状態：idle（ふつう）/ walk（移動中）/ seated（すわっている）/ sleeping（寝ている）/
--       arriving（とうえん中）/ leaving（帰るところ）/ gone（帰った）
-- 要求中・お世話中・喜んでいる・泣いている・怒っている は、req / care / react / mood で表す。
local C = require("config")
local G = require("core.gfx")
local P = require("player")
local U = require("core.util")

local K = {}
K.__index = K

local Kid = {}
Kid.__index = Kid

local DOOR = { 328, 66 }

function K.new(stage, fx, rand)
  local self = setmetatable({ stage = stage, layout = stage.layout, fx = fx, rand = rand or math.random, list = {}, t = 0 }, K)
  local L = self.layout
  local mode = stage.kidMode
  for i, def in ipairs(C.KIDS) do
    local k = setmetatable({ id = def.id, def = def, mgr = self, index = i, dir = "down", walkT = 0,
      idleT = 0.3 + self.rand() * 1.5, fxT = self.rand(), react = nil, jumpT = 0, shakeT = 0 }, Kid)
    if mode == "seated" and L.seats and L.seats[i] then
      k.x, k.y = L.seats[i][1], L.seats[i][2]
      k.state = "seated"
    elseif mode == "nap" and L.futons and L.futons[i] then
      local f = L.futons[i]
      k.futon = { x = f[1], y = f[2], laid = true, blanket = true }
      k.x, k.y = f[1] + 22, f[2] + 25
      k.state = "sleeping"
    elseif mode == "arrive" then
      local d = L.spots.door or DOOR
      k.x, k.y = d[1] + (i % 3 - 1) * 8, d[2] - 2
      k.state = "arriving"
      k.arriveDelay = 0.2 + (i - 1) * 0.55
      k.tx, k.ty = P.randomFree(L, self.rand)
    else
      k.x, k.y = P.randomFree(L, self.rand)
      k.state = "idle"
    end
    self.list[i] = k
  end
  return self
end

function K:get(id)
  for _, k in ipairs(self.list) do if k.id == id then return k end end
  return nil
end

-- 新しい要求を出せる子ども
function K:free()
  local out = {}
  for _, k in ipairs(self.list) do
    if k:isFree() then out[#out + 1] = k end
  end
  return out
end

function K:update(dt)
  self.t = self.t + dt
  for _, k in ipairs(self.list) do k:update(dt) end
end

-- ===== 1人分 =====
function Kid:isFree()
  if self.req or self.partnerReq or self.care then return false end
  if self.state == "arriving" or self.state == "leaving" or self.state == "gone" then return false end
  if self.react and self.react.t < 0.8 then return false end
  return true
end

function Kid:visibleReq()
  local r = self.req
  if r and r.delay and r.delay > 0 then return nil end
  return r
end

function Kid:setRequest(r, mood)
  self.req = r
  self.mood = mood
  self.react = nil
  self.jumpT = 0.35 -- びっくりして跳ねる
  if r.def.id == "sandy" then self.sandy = true end
  if self.state == "walk" then self.state = "idle" end
  if self.state == "sleeping" and r.def.id ~= "blanket" then
    self.awake = true
    if r.def.id == "futon" and self.futon then self.futon.laid = false end
  end
  if self.state == "sleeping" and r.def.id == "blanket" and self.futon then self.futon.blanket = false end
end

function Kid:setPartner(r, other)
  self.partnerReq = r
  self.partnerOf = other
  self.jumpT = 0.35
  if self.state == "walk" then self.state = "idle" end
end

function Kid:startCare() self.care = true end
function Kid:endCare() self.care = false end

function Kid:clearRequest(r, result)
  if self.req ~= r then return end
  self.req = nil
  self.mood = nil
  self.care = false
  self.awake = false
  if result == "ok" then self.sandy = false end
  if self.futon then self.futon.laid = true; self.futon.blanket = true end
  if result == "ok" then
    self.react = { kind = "happy", t = 0, life = 1.4 }
    self.jumpT = 0.5
    local fx = self.mgr.fx
    if fx then fx:hearts(self.x, self.y - 30, 4) end
    if r.def.after == "leave" then
      self.react.life = 1.0
      self.leaveAfter = true
    end
  else
    -- 失敗してもこわくしない：「ぷんぷん」してすぐ元にもどる
    self.react = { kind = "pout", t = 0, life = 1.2 }
    self.shakeT = 0.5
    local fx = self.mgr.fx
    if fx then fx:puff(self.x, self.y - 34, 2) end
  end
end

function Kid:clearPartner(r, result)
  if self.partnerReq ~= r then return end
  self.partnerReq = nil
  self.partnerOf = nil
  self.react = { kind = result == "ok" and "happy" or "pout", t = 0, life = 1.2 }
  if result == "ok" then
    self.jumpT = 0.5
    if self.mgr.fx then self.mgr.fx:hearts(self.x, self.y - 30, 3) end
  end
end

local function stepToward(self, tx, ty, speed, dt)
  local L = self.mgr.layout
  local dx, dy = tx - self.x, ty - self.y
  local d = math.sqrt(dx * dx + dy * dy)
  if d < 2 then return true end
  local s = math.min(d, speed * dt)
  local nx, ny = self.x + dx / d * s, self.y + dy / d * s
  if math.abs(dx) > math.abs(dy) then self.dir = dx < 0 and "left" or "right" else self.dir = dy < 0 and "up" or "down" end
  if self.state ~= "arriving" and self.state ~= "leaving" and P.blocked(L, nx, ny, 5, 3) then
    return true -- ぶつかったら止まって、次の行き先を決めなおす
  end
  self.x, self.y = nx, ny
  self.walkT = self.walkT + dt
  return false
end

function Kid:update(dt)
  local mgr = self.mgr
  self.jumpT = math.max(0, self.jumpT - dt)
  self.shakeT = math.max(0, self.shakeT - dt)
  if self.react then
    self.react.t = self.react.t + dt
    if self.react.t >= self.react.life then
      self.react = nil
      if self.leaveAfter then
        self.leaveAfter = false
        self.state = "leaving"
      end
    end
  end
  -- 動き
  local speed = self.def.speed or 40
  if self.state == "arriving" then
    if self.arriveDelay > 0 then
      self.arriveDelay = self.arriveDelay - dt
    elseif stepToward(self, self.tx, self.ty, speed * 1.3, dt) then
      self.state = "idle"
      self.idleT = 0.5 + mgr.rand()
      self.dir = "down"
    end
  elseif self.state == "leaving" then
    local d = mgr.layout.spots.door or DOOR
    if stepToward(self, d[1], d[2] - 8, 60, dt) then self.state = "gone" end
  elseif self.state == "idle" or self.state == "walk" then
    if self.req or self.care or (self.react and self.react.kind ~= "pout") then
      self.state = "idle"
      self.walkT = 0
      if self.care or self.req then self.dir = "down" end
    elseif self.partnerReq and self.partnerOf then
      -- けんか相手のそばへ行く
      local o = self.partnerOf
      local side = self.x < o.x and -18 or 18
      if U.dist(self.x, self.y, o.x + side, o.y) > 4 then
        local tx, ty = o.x + side, o.y
        if not P.blocked(mgr.layout, tx, ty, 5, 3) then stepToward(self, tx, ty, 50, dt) end
      end
      self.dir = side < 0 and "right" or "left"
    elseif self.state == "idle" then
      self.idleT = self.idleT - dt
      self.walkT = 0
      if self.idleT <= 0 then
        self.tx, self.ty = P.randomFree(mgr.layout, mgr.rand, 10)
        self.state = "walk"
        self.walkLeft = 6
      end
    else
      self.walkLeft = (self.walkLeft or 6) - dt
      if stepToward(self, self.tx, self.ty, speed, dt) or self.walkLeft <= 0 then
        self.state = "idle"
        self.idleT = C.KID_IDLE[1] + (C.KID_IDLE[2] - C.KID_IDLE[1]) * mgr.rand()
      end
    end
  end
  -- 気持ちの演出（涙・汗・ねむり）
  self.fxT = self.fxT - dt
  if self.fxT <= 0 and mgr.fx then
    local vr = self:visibleReq()
    local mood = vr and self.mood
    if mood == "cry" then
      mgr.fx:tear(self.x - 4, self.y - 18, -1); mgr.fx:tear(self.x + 4, self.y - 18, 1)
      self.fxT = 0.28
    elseif mood == "sweat" or (self.care == false and vr and vr.urgency == 3) then
      mgr.fx:sweat(self.x, self.y - 30)
      self.fxT = 0.4
    elseif self.state == "sleeping" and not self.awake and not vr then
      mgr.fx:zzz(self.x - 10, self.y - 18)
      self.fxT = 1.6 + mgr.rand()
    else
      self.fxT = 0.3
    end
  end
end

-- いまの見た目（スプライト名、左右反転、上下のずれ）
function Kid:look(t)
  local id = self.id
  local vr = self:visibleReq()
  local dy = 0
  if self.jumpT > 0 then dy = -math.floor(math.sin(self.jumpT / 0.5 * math.pi) * 7) end
  if self.state == "gone" then return nil end
  if self.react then
    if self.react.kind == "happy" then
      return "k_" .. id .. "_happy", false, dy - (math.floor(self.react.t * 6) % 2)
    else
      return "k_" .. id .. "_angry", false, dy
    end
  end
  if self.state == "sleeping" and not self.awake then
    if vr and self.mood == "sleepnb" then return "k_" .. id .. "_sleepnb", false, 0 end
    return "k_" .. id .. "_sleep", false, 0
  end
  if vr then
    if self.care then return "k_" .. id .. "_front0", false, dy end
    if self.mood == "cry" then return "k_" .. id .. "_cry", false, dy + (math.floor(t * 4) % 2) end
    if self.mood == "angry" then return "k_" .. id .. "_angry", false, dy end
    if self.mood == "sweat" then
      local f = math.floor(t * 10) % 2 + 1
      return "k_" .. id .. "_front" .. f, false, dy
    end
    return "k_" .. id .. "_front0", false, dy - (math.floor(t * 3) % 2)
  end
  if self.partnerReq then return "k_" .. id .. "_angry", false, dy end
  if self.care then return "k_" .. id .. "_front0", false, dy end
  local view = (self.dir == "up" and "back") or (self.dir == "down" and "front") or "side"
  local f = 0
  if self.state == "walk" or self.state == "arriving" or self.state == "leaving" then
    local k = math.floor(self.walkT * 7) % 4
    f = (k == 1 and 1) or (k == 3 and 2) or 0
  end
  return "k_" .. id .. "_" .. view .. f, self.dir == "left", dy
end

-- 寝ている子は横長の絵なので、足もとの位置を少しずらす
function Kid:draw(ox, oy, t)
  local g = love.graphics
  local name, flip, dy = self:look(t)
  if not name then return end
  local sx = 0
  if self.shakeT > 0 or (self:visibleReq() and self.mood == "angry") then sx = (math.floor(t * 30) % 2 == 0) and -1 or 1 end
  local sleeping = name:find("_sleep") ~= nil
  if not sleeping then
    g.setColor(0, 0, 0, 0.2)
    g.ellipse("fill", ox + self.x, oy + self.y, 8, 3)
  end
  g.setColor(1, 1, 1, 1)
  if self.sandy then g.setColor(1, 0.9, 0.7, 1) end
  G.sprFeet(name, ox + self.x + sx, oy + self.y + dy, 1, flip)
  g.setColor(1, 1, 1, 1)
  -- 怒りマーク
  local vr = self:visibleReq()
  if (vr and self.mood == "angry") or self.partnerReq or (self.react and self.react.kind == "pout") then
    local s = 1 + 0.15 * math.sin(t * 12)
    G.sprC("fx_anger", ox + self.x + 9, oy + self.y - 28 + dy, s)
  end
end

-- ふとん（おひるねステージだけ）
function Kid:drawFuton(ox, oy)
  local f = self.futon
  if not f then return end
  if f.laid then
    G.spr("o_futon_h", ox + f.x, oy + f.y)
  else
    G.spr("o_futonroll", ox + f.x + 8, oy + f.y + 6)
  end
end

-- 頭の上の位置（ふきだし用）
function Kid:headY()
  if self.state == "sleeping" and not self.awake then return self.y - 20 end
  return self.y - 32
end

K.Kid = Kid
return K
