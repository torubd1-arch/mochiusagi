-- MG04 リズムタッチ：ちぢんでくる輪が ○に重なったときにタッチする（4回成功でクリア）
-- greet（あいさつ・ハイタッチ）/ bye（さようなら）/ lull（トントン寝かしつけ）
local MG = require("minigames.common")
local G = require("core.gfx")
local UI = require("ui")
local U = require("core.util")
local C = require("config")

local M = MG.extend({})

function M.new(req, ctx)
  local self = setmetatable({}, M)
  MG.Base.init(self, req, ctx)
  local v = req.def.variant
  self.variant = v
  self.beat = C.MG.rhythmBeat
  self.need = C.MG.rhythmHits
  self.hits = 0
  self.notes = {}
  self.spawnT = 0.5
  self.count = 0
  self.bounce = 0
  if v == "lull" then
    self.title = "トントン ねかしつけ"
    self.icon = "ic_moon"
    self.hint = "わが ○に かさなったら やさしく トントン"
    self.bg = { 0.62, 0.66, 0.86 }
    self.positions = { { 160, 168 } }
    self.word = "トントン"
    self.beat = self.beat * 1.15
  else
    self.title = v == "bye" and "さようなら" or "おはよう"
    self.icon = "ic_hand"
    self.hint = "わが ○に かさなったら タッチ！ ハイタッチ しよう"
    self.bg = v == "bye" and { 1, 0.85, 0.7 } or { 0.86, 0.95, 1 }
    self.positions = { { 74, 130 }, { 246, 130 } }
    self.word = v == "bye" and "またね！" or "おはよう！"
  end
  return self
end

function M:addNote()
  self.count = self.count + 1
  local p = self.positions[(self.count - 1) % #self.positions + 1]
  self.notes[#self.notes + 1] = { x = p[1], y = p[2], t = 0, state = "fly" }
end

function M:play(dt)
  self.bounce = math.max(0, self.bounce - dt)
  self.spawnT = self.spawnT - dt
  local flying = 0
  for _, n in ipairs(self.notes) do if n.state == "fly" then flying = flying + 1 end end
  if self.spawnT <= 0 and flying == 0 then
    self:addNote()
    self.spawnT = self.beat * 0.55
  end
  for i = #self.notes, 1, -1 do
    local n = self.notes[i]
    n.t = n.t + dt
    if n.state == "fly" and n.t > self.beat + C.MG.rhythmWindow then
      n.state = "miss"
      n.endT = 0
      self:say("おしい！", UI.ORANGE, 0.6)
    elseif n.state ~= "fly" then
      n.endT = n.endT + dt
      if n.endT > 0.4 then table.remove(self.notes, i) end
    end
  end
  self.progress = self.hits / self.need
  if self.hits >= self.need then
    self:succeed(self.variant == "lull" and "すやすや…" or (self.variant == "bye" and "またあした！" or "おはよう！"))
  end
end

function M:onPress(x, y)
  for _, n in ipairs(self.notes) do
    if n.state == "fly" and U.dist(x, y, n.x, n.y) < 46 then
      local diff = math.abs(n.t - self.beat)
      if diff <= C.MG.rhythmWindow then
        n.state = "hit"
        n.endT = 0
        self.hits = self.hits + 1
        self.bounce = 0.3
        self:sound("tap")
        self.fx:note(n.x, n.y - 20)
        if self.variant == "lull" then self.fx:hearts(n.x, n.y - 10, 1) else self.fx:stars(n.x, n.y, 4) end
        self:say(self.word, UI.PINK, 0.6)
      elseif n.t < self.beat then
        self:say("まだだよ", UI.BLUE, 0.5)
      end
      return
    end
  end
end

function M:drawGame()
  local g = love.graphics
  local id = self.kid and self.kid.id or "momo"
  local dy = self.bounce > 0 and -math.floor(math.sin(self.bounce / 0.3 * math.pi) * 8) or 0
  if self.variant == "lull" then
    UI.color({ 0.5, 0.55, 0.8 })
    g.rectangle("fill", 0, 150, 320, 90)
    g.setColor(1, 1, 1, 1)
    local sleepy = self.hits >= self.need - 1 or self.clearT
    G.sprC(sleepy and ("k_" .. id .. "_sleep") or ("k_" .. id .. "_sleepnb"), 160, 150, 4.5)
    UI.color({ 1, 1, 0.8 }, 0.25)
    g.circle("fill", 290, 70, 18)
  else
    MG.floor({ 0.96, 0.9, 0.78 }, 170)
    local expr = (self.bounce > 0 or self.clearT) and "happy" or "front0"
    MG.drawKid(id, expr, 160, 226 + dy, 4.2)
  end
  -- 合図
  for _, n in ipairs(self.notes) do
    local k = U.clamp(n.t / self.beat, 0, 1.3)
    if n.state == "fly" then
      local r = 18 + (1 - math.min(1, k)) * 50
      UI.color(UI.WHITE, 0.9)
      g.circle("fill", n.x, n.y, 20)
      UI.color({ 1, 0.5, 0.65 })
      g.setLineWidth(3)
      g.circle("line", n.x, n.y, 20)
      UI.color({ 1, 0.7, 0.2 }, 0.9)
      g.circle("line", n.x, n.y, r)
      g.setLineWidth(1)
      g.setColor(1, 1, 1, 1)
      G.sprC(self.variant == "lull" and "fx_heart" or "ic_hand", n.x, n.y, 1.6)
    elseif n.state == "hit" then
      UI.color({ 1, 0.85, 0.3 }, 1 - n.endT / 0.4)
      g.circle("fill", n.x, n.y, 20 + n.endT * 60)
    else
      UI.color({ 0.6, 0.6, 0.65 }, 1 - n.endT / 0.4)
      g.circle("line", n.x, n.y, 20)
    end
  end
  g.setColor(1, 1, 1, 1)
  -- 回数
  for i = 1, self.need do
    if i <= self.hits then g.setColor(1, 1, 1, 1) else g.setColor(0.3, 0.3, 0.3, 0.4) end
    G.sprC("fx_star", 160 - (self.need - 1) * 12 + (i - 1) * 24, 64, 1.6)
  end
  g.setColor(1, 1, 1, 1)
end

return M
