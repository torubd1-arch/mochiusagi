-- 試食・結果発表シーン
-- 先生が食べる → 点数発表（カウントアップ）→ 星 → リアクション → 最高記録・称号の演出 → メニュー
-- 記録の更新とセーブは、このシーンに入ったときに1回だけ行う。
local A = require("rendering.art")
local UI = require("rendering.ui")
local Stage = require("rendering.stage")
local E = require("rendering.effects")
local R = require("rendering.food_renderer")
local Chef = require("characters.chef")
local Dlg = require("characters.chef_dialogues")
local Scoring = require("core.scoring")
local Ach = require("data.achievements")
local Save = require("core.save")
local U = require("core.util")

local Result = {}
Result.__index = Result

-- 記録を更新して保存する（テストからも呼べるよう関数に分ける）
function Result.commit(app, recipe, dish, parts)
  local data = app.save
  local score, byCat = Scoring.total(parts, recipe.categories)
  local rec = Scoring.applyResult(data, recipe.id, score)
  local newTitles = Ach.award(data, recipe, { score = score, dish = dish, plays = rec.plays, recipeId = recipe.id })
  Scoring.addHistory(data, {
    recipe = recipe.id, score = score, stars = rec.stars, no = rec.plays, parts = byCat, dish = U.copy(dish),
  }, Save.HISTORY_MAX)
  local ok = Save.write(data)
  return { score = score, byCat = byCat, rec = rec, newTitles = newTitles, saved = ok }
end

-- 試食のセリフ：特別な失敗があればそれを優先
function Result.tasteLine(recipe, dish, score)
  for _, sp in ipairs(recipe.specialTaste or {}) do
    local ok, hit = pcall(sp.when, dish)
    if ok and hit then return sp.text, sp.mood end
  end
  local band = Scoring.band(score)
  return Dlg.pick(Dlg.taste[band]), Dlg.tasteMood[band]
end

function Result.new(app, params)
  local self = setmetatable({ app = app, t = 0, phaseT = 0 }, Result)
  self.recipe = app.recipes[params.recipeId]
  self.dish = params.dish
  self.parts = params.parts or {}
  self.res = Result.commit(app, self.recipe, self.dish, self.parts)
  self.chef = Chef.new()
  self.chef:set("eat")
  self.fx = E.new()
  self.bfx = E.new()
  self.phase = "eat"
  self.shown = 0
  self.line = "いただきまーす！"
  self.titleI = 0
  self.detail = false
  self.againBtn = { x = 8, y = 200, w = 100, h = 36, label = "もういちど", color = UI.GREEN, size = 14 }
  self.detailBtn = { x = 114, y = 200, w = 92, h = 36, label = "くわしく", color = { 0.85, 0.92, 1.0 }, size = 14 }
  self.backBtn = { x = 212, y = 200, w = 100, h = 36, label = "りょうりを えらぶ", color = UI.YELLOW, size = 11 }
  self.tickT = 0
  app.audio.stopBgm()
  app.audio.play("chef")
  return self
end

function Result:setPhase(p)
  self.phase = p
  self.phaseT = 0
end

function Result:update(dt)
  self.t = self.t + dt
  self.phaseT = self.phaseT + dt
  self.chef:update(dt)
  self.fx:update(dt)
  self.bfx:update(dt)
  local ph = self.phase
  if ph == "eat" then
    self.tickT = self.tickT - dt
    if self.tickT <= 0 then self.app.audio.play("mix"); self.tickT = 0.6 end
    if self.phaseT > 2.6 then
      self:setPhase("count")
      self.chef:set("normal")
      self.line = "では、とくてんは……"
    end
  elseif ph == "count" then
    local target = self.res.score
    self.shown = math.min(target, math.floor(self.phaseT / 1.4 * target + 0.5))
    self.tickT = self.tickT - dt
    if self.tickT <= 0 and self.shown < target then self.app.audio.play("select"); self.tickT = 0.08 end
    if self.phaseT > 1.6 then
      self.shown = target
      self:reveal()
    end
  elseif ph == "reveal" then
    -- 星をひとつずつ
    local st = self.res.rec.stars
    local n = math.min(st, math.floor(self.phaseT / 0.35))
    if n > (self.starsShown or 0) then
      self.starsShown = n
      self.app.audio.play("correct")
      self.fx:burstStars(130 + n * 46, 92, 10)
    end
    if self.res.score >= 90 and math.random() < dt * 8 then self.fx:burstStars(math.random(20, 380), math.random(20, 120), 4) end
  elseif ph == "newbest" or ph == "title" then
    if math.random() < dt * 6 then self.fx:burstStars(math.random(40, 360), math.random(30, 200), 5) end
  end
end

function Result:reveal()
  self:setPhase("reveal")
  self.starsShown = 0
  local text, mood = Result.tasteLine(self.recipe, self.dish, self.res.score)
  self.line = text
  self.chef:set(mood)
  local band = Scoring.band(self.res.score)
  if band == "great" then
    self.app.audio.play("fanfare")
    self.fx:confetti(400, 30)
  elseif band == "good" then
    self.app.audio.play("fanfare")
  elseif band == "shock" then
    self.app.audio.play("fail")
  else
    self.app.audio.play("chef")
  end
end

function Result:proceed()
  local ph = self.phase
  if ph == "eat" or ph == "count" then
    if ph == "eat" then self:setPhase("count"); self.chef:set("normal") else self.shown = self.res.score; self:reveal() end
  elseif ph == "reveal" then
    if self.phaseT < 0.8 then return end
    if self.res.rec.isNewBest then
      self:setPhase("newbest")
      self.app.audio.play("newbest")
      self.fx:confetti(400, 30)
      self.chef:set("delight")
    else
      self:nextTitle()
    end
  elseif ph == "newbest" then
    if self.phaseT > 0.6 then self:nextTitle() end
  elseif ph == "title" then
    if self.phaseT > 0.6 then self:nextTitle() end
  end
end

function Result:nextTitle()
  self.titleI = self.titleI + 1
  local t = self.res.newTitles[self.titleI]
  if t then
    self:setPhase("title")
    self.currentTitle = t
    self.app.audio.play("title")
    self.fx:confetti(400, 24)
    self.chef:set("cheer")
  else
    self:setPhase("menu")
    self.app.audio.playBgm("menu")
  end
end

function Result:pressed(x, y)
  if self.phase == "menu" then
    if self.detail then self.detail = false; return end
    if UI.hit(self.againBtn, x, y) then self.app.audio.play("select"); self.app.scenes:go("cooking", { recipeId = self.recipe.id })
    elseif UI.hit(self.backBtn, x, y) then self.app.audio.play("select"); self.app.scenes:go("recipe_select", {})
    elseif UI.hit(self.detailBtn, x, y) then self.app.audio.play("select"); self.detail = true end
    return
  end
  self:proceed()
end

function Result:button(b)
  if self.phase == "menu" then
    if b == "a" then self.app.scenes:go("cooking", { recipeId = self.recipe.id })
    elseif b == "b" then self.app.scenes:go("recipe_select", {})
    elseif b == "x" or b == "y" then self.detail = not self.detail end
    return
  end
  if b == "a" or b == "b" then self:proceed() end
end

function Result:drawStars(cx, y, n, shown, size)
  for i = 1, 3 do
    local x = cx + (i - 2) * size * 2.3
    if i <= shown then
      local k = U.clamp((self.phase == "reveal" and (self.phaseT - i * 0.35) / 0.3) or 1, 0, 1)
      A.star(x, y, size * U.easeOutBack(k), { 1, 0.85, 0.2 }, 0)
    else
      A.star(x, y, size, { 0.85, 0.85, 0.85 }, 0)
    end
  end
end

function Result:drawTop()
  Stage.topBackground(self.t)
  Stage.header("しょくじ タイム", self.recipe.name)
  local ph = self.phase
  if ph == "eat" then
    Stage.chefWithBubble(self.chef, self.line, { x = 200, y = 232, bx = 240, by = 40, bw = 150, bh = 50 })
  else
    Stage.chefWithBubble(self.chef, self.line, { x = 70, y = 232, by = 128, bh = 60, bw = 254 })
    -- 点数
    A.rect(140, 34, 250, 86, { 1, 1, 1 }, 14)
    UI.text(self.shown .. "てん", 140, 40, 32, UI.RED, "center", 250, true)
    if ph ~= "count" then
      self:drawStars(265, 98, self.res.rec.stars, self.starsShown or self.res.rec.stars, 13)
    end
  end
  if ph == "newbest" then
    UI.dim(400, 240, 0.35)
    local k = U.easeOutBack(math.min(1, self.phaseT * 2.5))
    love.graphics.push(); love.graphics.translate(200, 110); love.graphics.scale(k, k)
    A.rect(-160, -50, 320, 100, UI.YELLOW, 16)
    UI.text("さいこう きろく こうしん！", -160, -36, 24, UI.RED, "center", 320, true)
    UI.text((self.res.rec.prevBest or 0) .. "てん → " .. self.res.score .. "てん", -160, 6, 20, UI.INK, "center", 320)
    love.graphics.pop()
  elseif ph == "title" and self.currentTitle then
    UI.dim(400, 240, 0.35)
    local k = U.easeOutBack(math.min(1, self.phaseT * 2.5))
    love.graphics.push(); love.graphics.translate(200, 110); love.graphics.scale(k, k)
    A.rect(-170, -60, 340, 120, { 1.0, 0.92, 0.6 }, 16)
    A.star(-140, -30, 14, { 1, 0.85, 0.2 }, self.t)
    A.star(140, -30, 14, { 1, 0.85, 0.2 }, -self.t)
    UI.text("しょうごう ゲット！", -170, -50, 18, UI.ORANGE, "center", 340, true)
    UI.text(self.currentTitle.name, -170, -16, 28, UI.RED, "center", 340, true)
    UI.text(self.currentTitle.hint or "", -170, 28, 14, UI.INK, "center", 340)
    love.graphics.pop()
  end
  self.fx:draw()
end

function Result:drawBottom()
  A.tiles(0, 0, 320, 240)
  A.counter(0, 190, 320, 50)
  local scoop = self.phase == "eat" and (self.phaseT % 1.2) / 1.2 or 0
  R.drawOmurice(self.dish, 160, 100, 1.25, self.t)
  if self.phase == "eat" then
    -- スプーンですくう
    local sx = 200 - scoop * 30
    local sy = 70 + math.sin(scoop * math.pi) * -30
    A.line(sx + 6, sy + 4, sx + 46, sy + 30, { 0.82, 0.84, 0.88 }, 5)
    A.ellipse(sx, sy, 12, 8, { 0.86, 0.88, 0.92 })
    UI.text("もぐ もぐ……", 0, 200, 18, UI.INK, "center", 320, true)
  elseif self.phase == "menu" then
    UI.button(self.againBtn)
    UI.button(self.detailBtn)
    UI.button(self.backBtn)
  else
    UI.text("タッチで つぎへ", 0, 206, 14, UI.INK, "center", 320, true)
  end
  if self.detail then
    UI.dim(320, 240, 0.4)
    UI.panel(14, 10, 292, 220, UI.WHITE)
    UI.text("てんすうの うちわけ", 14, 16, 16, UI.RED, "center", 292)
    for i, c in ipairs(self.recipe.categories) do
      local y = 40 + (i - 1) * 21
      UI.text(c.label, 34, y, 14, UI.INK)
      local v = self.res.byCat[c.id] or 0
      A.rect(150, y + 3, 100, 12, { 0.92, 0.92, 0.92 }, 4, 1.5)
      love.graphics.setColor(1, 0.6, 0.3)
      love.graphics.rectangle("fill", 151, y + 4, 98 * v / c.max, 10)
      UI.text(v .. "/" .. c.max, 256, y, 14, UI.INK)
    end
    UI.text("ごうけい " .. self.res.score .. "てん", 14, 210, 14, UI.INK, "center", 292)
  end
  self.bfx:draw()
end

return Result
