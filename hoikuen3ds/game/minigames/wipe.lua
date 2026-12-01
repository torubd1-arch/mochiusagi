-- MG03 ふきふき：タッチペンを動かして よごれを消す（90%以上で成功）
local MG = require("minigames.common")
local G = require("core.gfx")
local UI = require("ui")
local U = require("core.util")
local C = require("config")

local M = MG.extend({})

-- ===== よごれ（けがの手当てでも使う） =====
local Dirt = {}
Dirt.__index = Dirt
M.Dirt = Dirt

-- area = {x, y, w, h}、cell = マスの大きさ、color = よごれの色、shape(x, y) = よごれを置くか
function Dirt.new(area, cell, color, rand, shape)
  local self = setmetatable({ cells = {}, color = color, total = 0 }, Dirt)
  rand = rand or math.random
  for y = area[2], area[2] + area[4] - cell, cell do
    for x = area[1], area[1] + area[3] - cell, cell do
      local cx, cy = x + cell / 2, y + cell / 2
      if not shape or shape(cx, cy) then
        self.cells[#self.cells + 1] = {
          x = cx + (rand() - 0.5) * cell * 0.5, y = cy + (rand() - 0.5) * cell * 0.5,
          r = cell * (0.55 + rand() * 0.35), amount = 1, shade = 0.9 + rand() * 0.15,
        }
        self.total = self.total + 1
      end
    end
  end
  return self
end

-- 線分 (x1,y1)-(x2,y2) の近くのよごれを減らす。2回こするとほぼ消える
function Dirt:rub(x1, y1, x2, y2, radius, power)
  local len = U.dist(x1, y1, x2, y2)
  local steps = math.max(1, math.ceil(len / 6))
  local touched = 0
  for i = 0, steps do
    local px = x1 + (x2 - x1) * i / steps
    local py = y1 + (y2 - y1) * i / steps
    for _, c in ipairs(self.cells) do
      if c.amount > 0 then
        local dx, dy = c.x - px, c.y - py
        if dx * dx + dy * dy <= radius * radius then
          c.amount = math.max(0, c.amount - (power or 0.12))
          touched = touched + 1
        end
      end
    end
  end
  return touched
end

function Dirt:cleanRatio()
  if self.total == 0 then return 1 end
  local left = 0
  for _, c in ipairs(self.cells) do left = left + c.amount end
  return 1 - left / self.total
end

function Dirt:draw(alpha)
  local g = love.graphics
  local col = self.color
  for _, c in ipairs(self.cells) do
    if c.amount > 0.02 then
      g.setColor(col[1] * c.shade, col[2] * c.shade, col[3] * c.shade, (alpha or 1) * math.min(1, c.amount * 1.3))
      g.circle("fill", c.x, c.y, c.r * (0.6 + 0.4 * c.amount))
    end
  end
  g.setColor(1, 1, 1, 1)
end

-- ===== ミニゲーム =====
function M.new(req, ctx)
  local self = setmetatable({}, M)
  MG.Base.init(self, req, ctx)
  local v = req.def.variant
  self.variant = v
  if v == "sand" then
    self.title = "すなを はらおう"
    self.icon = "ic_bucket"
    self.hint = "タオルで ごしごし！ すなを おとそう"
    self.bg = { 0.6, 0.84, 0.46 }
    -- 子どもの体のまわりだけに砂
    self.dirt = Dirt.new({ 90, 54, 140, 172 }, 16, { 0.85, 0.68, 0.38 }, self.rand, function(x, y)
      local dx, dy = (x - 160) / 64, (y - 140) / 84
      return dx * dx + dy * dy <= 1
    end)
  else
    self.title = "ふきふき"
    self.icon = "ic_milk"
    self.hint = "ふきんで ぎゅうにゅうを ふこう"
    self.bg = { 0.97, 0.85, 0.63 }
    local blobs = {}
    for i = 1, 4 do blobs[i] = { 70 + self.rand() * 180, 90 + self.rand() * 100, 34 + self.rand() * 20 } end
    self.dirt = Dirt.new({ 20, 56, 280, 168 }, 14, { 1, 1, 1 }, self.rand, function(x, y)
      for _, b in ipairs(blobs) do
        if U.dist(x, y, b[1], b[2]) < b[3] then return true end
      end
      return false
    end)
  end
  self.cloth = nil
  self.sndT = 0
  return self
end

function M:onPress(x, y) self.cloth = { x, y } end
function M:onRelease() self.cloth = nil end

function M:onMove(x, y)
  if self.lastX then
    local n = self.dirt:rub(self.lastX, self.lastY, x, y, C.MG.wipeRadius, 0.14)
    if n > 0 and self.sndT <= 0 then
      self:sound("wipe")
      self.sndT = 0.25
    end
  end
  self.cloth = { x, y }
end

function M:play(dt)
  self.sndT = self.sndT - dt
  self.progress = U.clamp(self.dirt:cleanRatio() / C.MG.wipeNeed, 0, 1)
  if self.dirt:cleanRatio() >= C.MG.wipeNeed then
    self:succeed("ぴかぴか！")
  end
end

function M:drawGame()
  local g = love.graphics
  if self.variant == "sand" then
    local id = self.kid and self.kid.id or "haru"
    MG.drawKid(id, self.clearT and "happy" or "front0", 160, 232, 5.6)
  else
    MG.table(50)
    -- お皿とコップ（たおれている）
    g.setColor(1, 1, 1, 1)
    G.sprC("o_milk", 286, 80, 2, false, 1.4)
  end
  self.dirt:draw()
  if self.cloth then
    local x, y = self.cloth[1], self.cloth[2]
    g.setColor(1, 1, 1, 1)
    G.sprC("o_towel", x, y, 2.2, false, math.sin(self.t * 12) * 0.15)
  end
end

return M
