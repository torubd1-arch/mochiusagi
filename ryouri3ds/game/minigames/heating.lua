-- ミニゲーム：たまごをやく
-- 火力をえらぶと、時間とともに 液体→半生→きれいな黄色→茶色→真っ黒 と変わる。
-- 色だけでなく、表面のてかり・泡・ふちの固まり方でも分かるようにする。
-- cfg: rates, ideal, perfectBand, time, points
local C = require("minigames.common")
local A = require("rendering.art")
local UI = require("rendering.ui")
local R = require("rendering.food_renderer")
local DS = require("core.dish_state")
local U = require("core.util")

local M = {}
M.__index = M

local PX, PY, PR = 160, 112, 80

function M.new(cfg, ctx)
  local self = setmetatable(C.base(cfg, ctx), M)
  self.heat = 0
  self.heatBtns = C.heatButtons()
  self.doneBtn = { x = 262, y = 88, w = 54, h = 64, label = "できた！", color = UI.PINK, size = 13 }
  self.cook = 0
  self.bubbles = {}
  self.smokeT, self.sizzleT = 0, 0
  self.stage = 1
  return self
end

function M:pressed(x, y)
  local lv = C.hitHeat(self.heatBtns, x, y)
  if lv then
    self.heat = lv
    C.sound(self, "select")
    if lv == 3 then C.say(self, "強火！ すぐ こげるぞ！ 目を はなすな！", "surprise")
    elseif lv == 2 then C.say(self, "中火で じっくり！", "thumbs")
    else C.say(self, "弱火は ゆっくりだぞ〜", "normal") end
    return
  end
  if UI.hit(self.doneBtn, x, y) then
    C.sound(self, "select")
    self.done = true
  end
end

function M:button(b)
  if b == "a" then self.done = true end
end

function M:update(dt)
  self.t = self.t + dt
  local rates = self.cfg.rates or { 0.035, 0.07, 0.14 }
  if self.heat > 0 then
    self.cook = math.min(1, self.cook + rates[self.heat] * dt)
    self.sizzleT = self.sizzleT - dt
    if self.sizzleT <= 0 then C.sound(self, "sizzle"); self.sizzleT = 0.9 end
  end
  local st = DS.eggStage(self.cook)
  if st ~= self.stage then
    self.stage = st
    if st == 3 then C.say(self, "いい いろに なってきた！", "cheer")
    elseif st == 4 then C.say(self, "あっ、ちゃいろく なってきたぞ！", "surprise")
    elseif st == 5 then C.say(self, "こげてる こげてるー！", "fail"); C.sound(self, "fail") end
  end
  -- ぷくぷくの泡（半生のときに多い）
  local want = (st == 2) and 10 or ((st == 1 and self.heat > 0) and 3 or (st == 3 and 2 or 0))
  if #self.bubbles < want and math.random() < dt * 8 then
    local a, r = math.random() * math.pi * 2, math.sqrt(math.random()) * PR * 0.6
    self.bubbles[#self.bubbles + 1] = { x = math.cos(a) * r, y = math.sin(a) * r, t = 0, life = 0.6 + math.random() * 0.6 }
  end
  local keep = {}
  for _, b in ipairs(self.bubbles) do b.t = b.t + dt; if b.t < b.life then keep[#keep + 1] = b end end
  self.bubbles = keep
  local fx = C.fx(self)
  self.smokeT = self.smokeT - dt
  if fx and self.smokeT <= 0 then
    if st >= 4 then
      fx:puffSmoke(PX, PY - 40, st == 5 and 3 or 1, st == 5)
      self.smokeT = st == 5 and 0.12 or 0.4
    elseif self.heat > 0 and st >= 2 then
      fx:puffSmoke(PX, PY - 30, 1, false)
      self.smokeT = 0.7
    end
  end
end

function M.evaluate(cook, cfg)
  local ideal, band = cfg.ideal or 0.585, cfg.perfectBand or 0.09
  local dev = math.abs(cook - ideal)
  return U.clamp(1 - math.max(0, dev - band) / 0.3, 0, 1)
end

function M:finish()
  local q = M.evaluate(self.cook, self.cfg)
  local d = self.ctx and self.ctx.dish
  if d then d.eggCook = self.cook end
  local st = DS.eggStage(self.cook)
  local special
  if st <= 2 then special = "raw" elseif st == 4 then special = "brown" elseif st == 5 then special = "black" end
  return { quality = q, special = special }
end

function M:drawBottom()
  local g = love.graphics
  A.tiles(0, 0, 320, 240)
  A.rect(78, 178, 164, 24, { 0.30, 0.30, 0.33 }, 6)
  C.drawFlames(PX, 190, 120, self.heat, self.t)
  local st = DS.eggStage(self.cook)
  local shake = 0
  if st == 5 then shake = math.sin(self.t * 60) * 4 elseif self.heat == 3 then shake = math.sin(self.t * 45) * 1.5 end
  local cx = C.drawPan(PX, PY, PR, shake)
  local c = self.cook
  local col = R.eggColor(c)
  -- 卵液：液体のときはふちがゆらゆら
  local wob = st == 1 and 3 or 0
  local rx = PR * 0.8 + math.sin(self.t * 5) * wob
  local ry = PR * 0.8 + math.cos(self.t * 4) * wob
  A.ellipse(cx, PY, rx, ry, col, 0, st == 1 and 0.85 or 1)
  -- ふちから固まる（白っぽい輪）
  if c > 0.15 then
    g.setColor(1, 0.97, 0.75, U.clamp((c - 0.15) * 3, 0, 0.6) * (st <= 3 and 1 or 0.2))
    g.setLineWidth(6)
    g.ellipse("line", cx, PY, rx - 4, ry - 4)
    g.setLineWidth(1)
  end
  -- 表面
  if st == 1 then
    g.setColor(1, 1, 1, 0.55)
    g.ellipse("fill", cx - 20, PY - 22, 22, 7)
    g.ellipse("fill", cx + 18, PY + 14, 12, 4)
  elseif st == 2 then
    g.setColor(1, 1, 1, 0.35)
    g.ellipse("fill", cx - 16, PY - 20, 16, 5)
  elseif st == 3 then
    A.shine(cx - 24, PY - 26, 20, 6, 0.8)
  elseif st >= 4 then
    local rnd = U.rng(11)
    g.setColor(0.30, 0.15, 0.06, st == 5 and 0.95 or 0.5)
    for _ = 1, st == 5 and 14 or 7 do
      g.circle("fill", cx + (rnd() - 0.5) * PR * 1.2, PY + (rnd() - 0.5) * PR * 1.2, 4 + rnd() * 8)
    end
    if st == 5 then
      g.setColor(0.6, 0.2, 0.05, 0.6)
      g.setLineWidth(2)
      g.line(cx - 30, PY - 10, cx - 10, PY + 4, cx + 8, PY - 6, cx + 30, PY + 10)
      g.setLineWidth(1)
    end
  end
  for _, b in ipairs(self.bubbles) do
    local k = b.t / b.life
    local r = 2 + k * 5
    g.setColor(1, 1, 1, 0.8 * (1 - k))
    g.circle("line", cx + b.x, PY + b.y, r)
    g.setColor(1, 1, 0.9, 0.5 * (1 - k))
    g.circle("fill", cx + b.x, PY + b.y, r * 0.6)
  end
  -- 殻のかけら（たまごわりの結果）
  local d = self.ctx and self.ctx.dish
  if d and d.shellEggs > 0 then
    for i = 1, d.shellEggs * 3 do
      local sx, sy = cx - 30 + i * 11, PY + ((i * 17) % 30) - 15
      A.poly({ 1, 0.97, 0.9 }, { sx - 4, sy, sx, sy - 4, sx + 4, sy + 2 }, 1)
    end
  end
  C.drawHeatButtons(self.heatBtns, self.heat)
  UI.button(self.doneBtn)
  if self.heat == 0 then
    UI.text("火を つけよう！", 0, 6, 14, UI.RED, "center", 320, true)
  else
    UI.text("いい いろで「できた！」", 0, 6, 14, UI.INK, "center", 320, true)
  end
end

function M:drawExample(x, y, w, h, t)
  local k = (t % 4) / 4
  local cx, cy = x + w / 2, y + h / 2 - 4
  C.drawPan(cx, cy, 26)
  local c = U.lerp(0.05, 0.6, math.min(1, k * 1.4))
  A.circle(cx, cy, 20, R.eggColor(c), 0)
  if k > 0.7 then
    UI.text("できた！", x, y + h - 16, 12, UI.RED, "center", w)
  end
end

return M
