-- ミニゲーム：いためる（チキンライス）
-- 火力をえらび、フライパンの中で円をかいて混ぜ、ケチャップを長押しで入れる。
-- cfg: bestHeat, ketchupZone, needTurns, time, points
local C = require("minigames.common")
local A = require("rendering.art")
local UI = require("rendering.ui")
local R = require("rendering.food_renderer")
local U = require("core.util")

local M = {}
M.__index = M

local PX, PY, PR = 162, 116, 74
M.COOK_RATE = { 0.03, 0.078, 0.16 }
M.FAST = 22 -- これより速く混ぜると飛び散る（rad/s）

function M.new(cfg, ctx)
  local self = setmetatable(C.base(cfg, ctx), M)
  self.heat = 0
  self.heatBtns = C.heatButtons()
  self.ketchupBtn = { x = 262, y = 160, w = 54, h = 62, label = "ながおし", size = 11, color = { 1, 0.55, 0.5 } }
  self.ketchupBtn.icon = function(cx, cy) R.drawItem("ketchup", cx, cy - 2, self.pouring and 0.85 or 0.75) end
  self.doneBtn = C.doneButton(112, 204, 96, 32)
  self.stir = C.stirTracker(PX, PY, 10)
  self.cook, self.burn, self.ketchup, self.scatter = 0, 0, 0, 0
  self.pouring = false
  self.mode = nil -- "stir" / "ketchup"
  self.panAngle = 0
  self.smokeT, self.sizzleT, self.squirtT = 0, 0, 0
  self.timeMid = 0
  -- ご飯つぶと具の位置（中心からの極座標）
  self.grains = {}
  local rnd = U.rng(ctx and ctx.dish and ctx.dish.seed or 7)
  for i = 1, 46 do
    self.grains[i] = { a = rnd() * math.pi * 2, r = math.sqrt(rnd()) * PR * 0.75, kind = (i % 7 == 0) and "tamanegi" or ((i % 7 == 3) and "toriniku" or "rice"), rot = rnd() * 3 }
  end
  return self
end

function M:pressed(x, y)
  local lv = C.hitHeat(self.heatBtns, x, y)
  if lv then
    self.heat = lv
    C.sound(self, "select")
    if lv == 3 then C.say(self, "強火！ こげやすいぞ！", "surprise")
    elseif lv == 2 then C.say(self, "中火！ いいかんじ！", "thumbs")
    else C.say(self, "弱火…… なかなか やけないぞ", "confused") end
    return
  end
  if UI.hit(self.ketchupBtn, x, y) then
    self.mode = "ketchup"; self.pouring = true
    return
  end
  if UI.hit(self.doneBtn, x, y) then
    C.sound(self, "select")
    self.done = true
    return
  end
  if U.dist(x, y, PX, PY) < PR + 24 then
    self.mode = "stir"
    C.stirPress(self.stir, x, y)
  end
end

function M:moved(x, y)
  if self.mode == "stir" then
    local d = C.stirMove(self.stir, x, y)
    self.panAngle = self.panAngle + d * 0.6
    self.penX, self.penY = x, y
  elseif self.mode == "ketchup" then
    self.pouring = UI.hit(self.ketchupBtn, x, y)
  end
end

function M:released()
  if self.mode == "stir" then C.stirRelease(self.stir) end
  self.mode = nil
  self.pouring = false
  self.penX = nil
end

function M:update(dt)
  self.t = self.t + dt
  local st = self.stir
  C.stirUpdate(st, dt)
  local stirring = st.sinceMove < 0.4
  local fx = C.fx(self)
  -- 火の通りとこげ
  if self.heat > 0 then
    self.cook = math.min(1.2, self.cook + M.COOK_RATE[self.heat] * dt)
    if self.heat == (self.cfg.bestHeat or 2) then self.timeMid = self.timeMid + dt end
    local b = 0
    if self.heat == 3 then
      b = 0.05 + (st.sinceMove > 1.5 and 0.10 or 0)
    elseif self.heat == 2 then
      b = st.sinceMove > 2.5 and 0.09 or 0
    end
    if self.cook > 1.1 and self.heat >= 2 then b = b + (self.heat == 3 and 0.03 or 0.01) end
    self.burn = math.min(1, self.burn + b * dt)
    self.sizzleT = self.sizzleT - dt
    if self.sizzleT <= 0 then C.sound(self, "sizzle"); self.sizzleT = 0.9 end
  end
  -- けむり
  self.smokeT = self.smokeT - dt
  if fx and self.smokeT <= 0 then
    if self.burn > 0.3 then
      fx:puffSmoke(PX, PY - 30, 1 + math.floor(self.burn * 2), true)
      self.smokeT = 0.25 - self.burn * 0.15
    elseif self.heat >= 2 then
      fx:puffSmoke(PX, PY - 20, 1, false)
      self.smokeT = 0.6
    end
  end
  if self.burn > 0.5 and not self.smokeSaid then
    self.smokeSaid = true
    C.say(self, self.cfg.lines and self.cfg.lines.smoke and self.cfg.lines.smoke[1] or "けむりだー！", "fail")
    C.sound(self, "fail")
  end
  -- 速すぎる混ぜ方 → ご飯が飛び散る
  if stirring and st.omega > M.FAST then
    self.scatter = math.min(1, self.scatter + dt * 0.16 * (st.omega / M.FAST))
    if fx and math.random() < dt * 14 then
      fx:splash(PX + (math.random() - 0.5) * PR, PY, 2, R.riceColor(self.cook, self.ketchup, self.burn), "grain", 220)
      if math.random() < 0.3 then C.sound(self, "scatter") end
    end
    if not self.fastSaid then self.fastSaid = true; C.say(self, "はやすぎー！ とびちってるぞ！", "surprise") end
  elseif stirring and st.omega > 3 then
    if math.random() < dt * 3 then C.sound(self, "mix") end
  end
  -- ケチャップ
  if self.pouring then
    self.ketchup = math.min(1, self.ketchup + dt * 0.22)
    self.squirtT = self.squirtT - dt
    if self.squirtT <= 0 then C.sound(self, "ketchup"); self.squirtT = 0.35 end
    if fx and math.random() < dt * 12 then
      fx:add({ kind = "drop", x = PX + 30 + (math.random() - 0.5) * 20, y = PY - 60, vy = 120, g = 300, life = 0.4, size = 4, color = { 0.9, 0.12, 0.1 } })
    end
    if self.ketchup > 0.85 and not self.redSaid then self.redSaid = true; C.say(self, "ケチャップ 入れすぎ〜！", "surprise") end
  end
end

function M:button(b)
  if b == "a" then self.done = true end
end

-- 採点（テストしやすいよう、計測値だけから計算する）
function M.evaluate(m, cfg)
  local zone = cfg.ketchupZone or { 0.45, 0.65 }
  local stirQ = U.clamp(m.turns / (cfg.needTurns or 8), 0, 1)
  local heatQ = U.clamp(m.cook, 0, 1) * (1 - m.burn)
  local kd = 0
  if m.ketchup < zone[1] then kd = zone[1] - m.ketchup elseif m.ketchup > zone[2] then kd = m.ketchup - zone[2] end
  local kQ = U.clamp(1 - kd / 0.3, 0, 1)
  return U.clamp(0.3 * stirQ + 0.4 * heatQ + 0.3 * kQ - 0.35 * m.scatter, 0, 1)
end

function M:finish()
  local m = { turns = C.turns(self.stir), cook = self.cook, burn = self.burn, ketchup = self.ketchup, scatter = self.scatter }
  local q = M.evaluate(m, self.cfg)
  local d = self.ctx and self.ctx.dish
  if d then
    d.riceCook = U.clamp(self.cook, 0, 1)
    d.riceBurn = self.burn
    d.ketchup = self.ketchup
    d.riceScatter = self.scatter
    d.stirTurns = m.turns
  end
  local special
  if self.burn > 0.6 then special = "smoke"
  elseif self.ketchup > 0.85 then special = "red"
  elseif self.scatter > 0.5 then special = "scatter"
  elseif self.ketchup < 0.15 then special = "pale"
  elseif self.cook < 0.4 then special = "raw" end
  return { quality = q, special = special }
end

function M:drawBottom()
  local g = love.graphics
  A.tiles(0, 0, 320, 240)
  -- コンロ
  A.rect(80, 172, 164, 26, { 0.30, 0.30, 0.33 }, 6)
  C.drawFlames(PX, 186, 120, self.heat, self.t)
  local shake = (self.heat == 3 and math.sin(self.t * 50) * 1.5 or 0) + (self.burn > 0.6 and math.sin(self.t * 70) * 2 or 0)
  local cx = C.drawPan(PX, PY, PR, shake)
  -- 中身
  local rc = R.riceColor(self.cook, self.ketchup, self.burn)
  A.circle(cx, PY, PR * 0.78, rc, 0)
  local wrong = self.ctx and self.ctx.dish and self.ctx.dish.wrong or {}
  for i, gr in ipairs(self.grains) do
    local a = gr.a + self.panAngle
    local x, y = cx + math.cos(a) * gr.r, PY + math.sin(a) * gr.r
    if gr.kind == "rice" then
      g.setColor(1, 1, 1, 0.45)
      g.ellipse("fill", x, y, 3, 1.8)
    else
      R.drawBit(gr.kind, x, y, 7, gr.rot + a)
    end
  end
  for i, id in ipairs(wrong) do
    local a = self.panAngle + i * 1.7
    R.drawItem(id, cx + math.cos(a) * PR * 0.45, PY + math.sin(a) * PR * 0.45, 0.6)
  end
  if self.burn > 0.2 then
    g.setColor(0.05, 0.05, 0.05, self.burn * 0.5)
    g.circle("fill", cx, PY, PR * 0.78)
  end
  -- 混ぜているヘラ
  if self.penX then R.drawItem("furaigaeshi", self.penX, self.penY - 10, 0.9) end
  -- 火力
  C.drawHeatButtons(self.heatBtns, self.heat)
  -- ケチャップのゲージ
  local zone = self.cfg.ketchupZone or { 0.45, 0.65 }
  local gx, gy, gw, gh = 274, 32, 30, 120
  A.rect(gx, gy, gw, gh, { 1, 1, 1 }, 6)
  g.setColor(0.5, 0.85, 0.45)
  g.rectangle("fill", gx + 2, gy + gh - gh * zone[2], gw - 4, gh * (zone[2] - zone[1]))
  g.setColor(0.9, 0.15, 0.12)
  local kh = (gh - 4) * self.ketchup
  g.rectangle("fill", gx + 6, gy + gh - 2 - kh, gw - 12, kh)
  UI.text("OK", gx, gy + gh - gh * zone[2] + 2, 10, UI.INK, "center", gw)
  UI.button(self.ketchupBtn, self.pouring)
  UI.button(self.doneBtn)
  if self.heat == 0 then
    UI.text("火を つけよう！", 64, 6, 14, UI.RED, "left", nil, true)
  else
    UI.text("まぜた " .. math.floor(C.turns(self.stir)) .. "回", 64, 6, 14, UI.INK, "left", nil, true)
  end
end

function M:drawExample(x, y, w, h, t)
  local cx, cy = x + w / 2, y + h / 2
  C.drawPan(cx, cy, 28)
  A.circle(cx, cy, 21, { 1.0, 0.6, 0.35 }, 0)
  local a = t * 5
  C.drawPen(cx + math.cos(a) * 14, cy + math.sin(a) * 14)
  UI.text("中火", x + 2, y + h - 16, 12, UI.RED)
end

return M
