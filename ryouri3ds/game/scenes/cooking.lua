-- 調理シーン：料理データの工程を順に進める。
-- 流れ：料理しょうかい → 工程タイトル → (えらぶ) → 説明（時間は止まっている）→ プレイ → 先生のリアクション → つぎへ
-- 練習モードでは1つのミニゲームだけを行い、記録には反映しない。
local A = require("rendering.art")
local UI = require("rendering.ui")
local Stage = require("rendering.stage")
local E = require("rendering.effects")
local Chef = require("characters.chef")
local Dlg = require("characters.chef_dialogues")
local DS = require("core.dish_state")
local Scoring = require("core.scoring")
local U = require("core.util")

local Cooking = {}
Cooking.__index = Cooking

function Cooking.new(app, params)
  local self = setmetatable({ app = app, params = params, t = 0 }, Cooking)
  self.recipe = app.recipes[params.recipeId or "omurice"]
  self.practice = params.practice
  self.dish = self.practice and DS.ideal(math.random(1, 99999)) or DS.new(params.seed)
  if self.practice then self.dish.ketchupArt = {} end
  self.chef = Chef.new()
  self.fx = E.new()
  self.topFx = E.new()
  self.parts = {}
  self.line = ""
  self.lineMoodT = 0
  -- 実行する工程の一覧
  self.queue = {}
  for si, step in ipairs(self.recipe.steps) do
    for gi, cfg in ipairs(step.games) do
      if not self.practice or (self.practice.step == si and self.practice.game == gi) then
        self.queue[#self.queue + 1] = { step = si, game = gi, cfg = cfg, first = gi == 1 }
      end
    end
  end
  self.qi = 0
  self.ctx = {
    dish = self.dish, fx = self.fx, audio = app.audio, names = self.recipe.names, recipe = self.recipe,
    say = function(text, mood) self:say(text, mood) end,
  }
  self.startBtn = { x = 90, y = 176, w = 140, h = 50, label = "はじめる", color = UI.GREEN, size = 20 }
  self.nextBtn = { x = 200, y = 196, w = 112, h = 38, label = "つぎへ", color = UI.YELLOW, size = 16 }
  self.pauseBtn = { x = 286, y = 2, w = 32, h = 22, label = "II", color = { 0.95, 0.95, 0.95 }, size = 12 }
  self.yesBtn = { x = 40, y = 140, w = 110, h = 50, label = "はい", color = UI.PINK, size = 18 }
  self.noBtn = { x = 170, y = 140, w = 110, h = 50, label = "いいえ", color = UI.GREEN, size = 18 }
  self.resumeBtn = { x = 70, y = 96, w = 180, h = 50, label = "つづける", color = UI.GREEN, size = 18 }
  self.quitBtn = { x = 70, y = 160, w = 180, h = 44, label = "やめる", color = UI.PINK, size = 16 }
  self.againBtn = { x = 34, y = 130, w = 120, h = 50, label = "もういちど", color = UI.GREEN, size = 16 }
  self.backBtn = { x = 166, y = 130, w = 120, h = 50, label = "もどる", color = UI.YELLOW, size = 16 }
  self.overlay = nil -- nil / "pause" / "confirm"
  if self.practice then
    self:nextGame()
  else
    self.phase = "intro"
    self.introI = 1
    local it = self.recipe.intro[1]
    self:say(it.text, it.mood)
  end
  app.audio.playBgm("kitchen")
  return self
end

function Cooking:say(text, mood)
  self.line = text or ""
  self.chef:set(mood or "normal")
  self.lineMoodT = 2.2
end

function Cooking:current() return self.queue[self.qi] end

function Cooking:nextGame()
  self.qi = self.qi + 1
  self.fx:clear()
  local q = self:current()
  if not q then
    self:finishAll()
    return
  end
  local step = self.recipe.steps[q.step]
  if q.first and not self.practice then
    self.phase = "stepTitle"
    self.phaseT = 0
    self:say(step.line, "explain")
    self.app.audio.play("chef")
    return
  end
  self:prepareGame()
end

function Cooking:prepareGame()
  local q = self:current()
  local mod = require("minigames." .. q.cfg.module)
  self.mod = mod
  self.game = mod.new(q.cfg, self.ctx)
  self.timeLeft = self.game.timeLimit
  if mod.instant then
    -- えらぶ系：説明画面なし、すぐ始める（時間制限もなし）
    self.phase = "play"
    self:say(q.cfg.ask or self.recipe.steps[q.step].line, "explain")
  else
    self.phase = "explain"
    self:say(q.cfg.how or "", "explain")
  end
end

function Cooking:startPlay()
  self.phase = "play"
  self.app.audio.play("select")
  self:say(Dlg.pick(Dlg.start), "cheer")
  self.topFx:popText("スタート！", 196, 150, UI.ORANGE, 28)
end

function Cooking:endGame(timeUp)
  local q = self:current()
  local res = self.game:finish(timeUp) or { quality = 0 }
  local pts = Scoring.points(res.quality, q.cfg.points or 0)
  if q.cfg.category ~= "none" then
    self.parts[#self.parts + 1] = { category = q.cfg.category, points = pts, max = q.cfg.points, step = q.step, module = q.cfg.module }
  end
  self.lastPoints = pts
  self.lastMax = q.cfg.points or 0
  if res.silent and not self.practice then
    self:nextGame()
    return
  end
  self.phase = "reaction"
  self.phaseT = 0
  local grade = Dlg.gradeOf(res.quality)
  local line
  local lines = q.cfg.lines or {}
  if res.special and lines[res.special] then line = Dlg.pick(lines[res.special])
  elseif grade == "perfect" and lines.perfect then line = Dlg.pick(lines.perfect)
  else line = Dlg.pick(Dlg.reaction[grade]) end
  if q.cfg.module == "decorating" then
    line = res.special == "drawn" and "すてきな えだ！ かんせいだー！" or "シンプルで いいね！ かんせいだー！"
    grade = "perfect"
  end
  local mood = Dlg.moodFor[grade]
  if res.special and grade ~= "perfect" and mood ~= "fail" then mood = "surprise" end
  if timeUp then line = Dlg.pick(Dlg.timeUp) .. " " .. line end
  self:say(line, mood)
  self.lineMoodT = 99
  if grade == "perfect" or grade == "good" then
    self.app.audio.play("correct")
    self.topFx:burstStars(80, 120, grade == "perfect" and 12 or 6)
  elseif grade == "awful" or grade == "bad" then
    self.app.audio.play("fail")
  end
  self.app.audio.play("chef")
  if q.cfg.points and q.cfg.points > 0 then
    self.topFx:popText("+" .. pts .. "てん", 330, 150, UI.RED, 24)
  end
end

function Cooking:finishAll()
  if self.practice then
    self.phase = "practiceEnd"
    return
  end
  self.app.scenes:go("result", { recipeId = self.recipe.id, dish = self.dish, parts = self.parts })
end

-- ===== 入力 =====
function Cooking:pressed(x, y)
  if self.overlay == "pause" then
    if UI.hit(self.resumeBtn, x, y) then self:setPause(false)
    elseif UI.hit(self.quitBtn, x, y) then self.overlay = "confirm" end
    return
  elseif self.overlay == "confirm" then
    if UI.hit(self.yesBtn, x, y) then self:quit()
    elseif UI.hit(self.noBtn, x, y) then self:setPause(false) end
    return
  end
  if UI.hit(self.pauseBtn, x, y) and self.phase ~= "intro" then self:setPause(true); return end
  local ph = self.phase
  if ph == "intro" or ph == "stepTitle" then self:advance()
  elseif ph == "explain" then
    if UI.hit(self.startBtn, x, y) then self:startPlay() end
  elseif ph == "play" then
    if self.game.pressed then self.game:pressed(x, y) end
  elseif ph == "reaction" then
    if self.phaseT > 0.4 then self:nextGame() end
  elseif ph == "practiceEnd" then
    if UI.hit(self.againBtn, x, y) then self.app.scenes:go("cooking", { recipeId = self.recipe.id, practice = self.practice })
    elseif UI.hit(self.backBtn, x, y) then self.app.scenes:go("practice", {}) end
  end
end

function Cooking:moved(x, y)
  if self.overlay then return end
  if self.phase == "play" and self.game.moved then self.game:moved(x, y) end
end

function Cooking:released(x, y)
  if self.overlay then return end
  if self.phase == "play" and self.game.released then self.game:released(x, y) end
end

function Cooking:advance()
  if self.phase == "intro" then
    self.introI = self.introI + 1
    local it = self.recipe.intro[self.introI]
    self.app.audio.play("select")
    if it then self:say(it.text, it.mood) else self:nextGame() end
  elseif self.phase == "stepTitle" then
    self.app.audio.play("select")
    self:prepareGame()
  end
end

function Cooking:setPause(p)
  self.overlay = p and "pause" or nil
  self.app.audio.pauseAll(p)
  if p and self.game and self.game.released then
    -- ドラッグ中なら解除する
    self.game:released(0, 0)
  end
end

function Cooking:quit()
  self.app.audio.pauseAll(false)
  if self.practice then self.app.scenes:go("practice", {}) else self.app.scenes:go("menu", {}) end
end

function Cooking:button(b)
  if self.overlay == "pause" then
    if b == "start" or b == "a" then self:setPause(false) elseif b == "b" then self.overlay = "confirm" end
    return
  elseif self.overlay == "confirm" then
    if b == "a" then self:quit() elseif b == "b" or b == "start" then self:setPause(false) end
    return
  end
  if b == "start" and self.phase ~= "practiceEnd" then self:setPause(true); return end
  if b == "b" then
    if self.phase == "practiceEnd" then self.app.scenes:go("practice", {}) return end
    self.overlay = "confirm"
    self.app.audio.pauseAll(true)
    if self.phase == "play" and self.game.released then self.game:released(0, 0) end
    return
  end
  local ph = self.phase
  if b == "a" then
    if ph == "intro" or ph == "stepTitle" then self:advance()
    elseif ph == "explain" then self:startPlay()
    elseif ph == "reaction" then if self.phaseT > 0.4 then self:nextGame() end
    elseif ph == "practiceEnd" then self.app.scenes:go("cooking", { recipeId = self.recipe.id, practice = self.practice })
    elseif ph == "play" and self.game.button then self.game:button(b) end
  elseif ph == "play" and self.game.button then
    self.game:button(b)
  end
end

-- ===== 更新 =====
function Cooking:update(dt)
  self.t = self.t + dt
  if self.overlay then return end -- 一時停止中は何も進めない
  self.chef:update(dt)
  self.fx:update(dt)
  self.topFx:update(dt)
  if self.phaseT then self.phaseT = self.phaseT + dt end
  if self.phase == "play" then
    self.game:update(dt)
    if self.lineMoodT < 50 then
      self.lineMoodT = self.lineMoodT - dt
      if self.lineMoodT <= 0 and self.chef.mood ~= "cheer" then self.chef:set("cheer"); self.lineMoodT = 99 end
    end
    if self.timeLeft then
      self.timeLeft = self.timeLeft - dt
      if self.timeLeft <= 0 then
        self.timeLeft = 0
        if self.game.released then self.game:released(0, 0) end
        self:endGame(true)
        return
      end
    end
    if self.game.done then self:endGame(false) end
  elseif self.phase == "reaction" then
    if self.phaseT > 3.5 then self:nextGame() end
  end
end

-- ===== 描画 =====
function Cooking:drawTop()
  Stage.topBackground(self.t)
  local q = self:current()
  local total = #self.recipe.steps
  local stepNo = q and q.step or total
  local title = self.recipe.name
  if self.practice then title = "れんしゅう" end
  local right = (self.phase ~= "intro" and q) and ("ステップ " .. stepNo .. " / " .. total) or nil
  Stage.header(title, right)
  if q and self.phase ~= "intro" then
    UI.text("「" .. self.recipe.steps[q.step].title .. "」", 8, 30, 14, UI.INK, "left", nil, true)
  end
  -- 残り時間
  if self.timeLeft and self.game and self.game.timeLimit and (self.phase == "play" or self.phase == "explain") then
    UI.timer(200, 30, 190, 18, self.timeLeft / self.game.timeLimit, self.timeLeft)
  end
  local bubbleY = 54
  Stage.chefWithBubble(self.chef, self.line, { by = bubbleY, bh = 64, bw = 250 })
  -- お手本
  if self.game and self.game.drawExample and (self.phase == "explain" or self.phase == "play") and not (self.mod and self.mod.instant) then
    A.rect(268, 126, 124, 106, { 1, 1, 1 }, 10)
    UI.text("おてほん", 268, 128, 12, UI.ORANGE, "center", 124)
    self.game:drawExample(272, 142, 116, 86, self.t)
  end
  if self.phase == "stepTitle" and q then
    local k = math.min(1, self.phaseT * 3)
    local sc = U.easeOutBack(k)
    love.graphics.push()
    love.graphics.translate(265, 165)
    love.graphics.scale(sc, sc)
    A.rect(-115, -38, 230, 76, UI.YELLOW, 14)
    UI.text("ステップ " .. q.step, -115, -32, 16, UI.INK, "center", 230)
    UI.text(self.recipe.steps[q.step].title, -115, -8, 22, UI.RED, "center", 230, true)
    love.graphics.pop()
  end
  if self.phase == "practiceEnd" then
    A.rect(220, 130, 170, 70, UI.YELLOW, 12)
    UI.text("れんしゅう けっか", 220, 136, 14, UI.INK, "center", 170)
    UI.text((self.lastPoints or 0) .. " / " .. (self.lastMax or 0) .. " てん", 220, 160, 24, UI.RED, "center", 170, true)
  end
  self.topFx:draw()
  if self.overlay then
    UI.dim(400, 240, 0.5)
    UI.center(self.overlay == "pause" and "ひとやすみ ちゅう" or "りょうりを やめる？", 200, 100, 24, UI.WHITE, UI.INK)
  end
end

function Cooking:drawBottom()
  local ph = self.phase
  if ph == "intro" or ph == "stepTitle" then
    A.tiles(0, 0, 320, 240)
    if ph == "intro" then
      -- 材料と完成品のイメージ
      local R = require("rendering.food_renderer")
      R.drawOmurice(DS.ideal(3), 160, 100, 1.0, self.t)
      UI.text("オムライスを つくろう！", 0, 172, 18, UI.RED, "center", 320, true)
    else
      local q = self:current()
      UI.text("ステップ " .. q.step, 0, 70, 22, UI.INK, "center", 320, true)
      UI.text(self.recipe.steps[q.step].title, 0, 100, 26, UI.RED, "center", 320, true)
    end
    UI.text("タッチで つぎへ", 0, 214, 14, UI.INK, "center", 320, true)
  elseif ph == "explain" then
    self.game:drawBottom()
    UI.dim(320, 240, 0.35)
    UI.panel(16, 20, 288, 140, UI.WHITE)
    UI.text(self.recipe.steps[self:current().step].title, 16, 28, 18, UI.RED, "center", 288)
    UI.text(self:current().cfg.how or "", 28, 58, 16, UI.INK, "center", 264)
    if self.game.timeLimit then
      UI.text("じかん " .. self.game.timeLimit .. "びょう", 16, 132, 14, UI.ORANGE, "center", 288)
    end
    UI.button(self.startBtn)
  elseif ph == "play" or ph == "reaction" then
    self.game:drawBottom()
    self.fx:draw()
    if ph == "play" and not (self.mod and self.mod.instant) then UI.button(self.pauseBtn) end
    if ph == "reaction" then
      UI.dim(320, 240, 0.2)
      A.rect(60, 70, 200, 70, UI.WHITE, 14)
      if (self.lastMax or 0) > 0 then
        UI.text(self.lastPoints .. " / " .. self.lastMax .. " てん", 60, 82, 26, UI.RED, "center", 200, true)
      else
        UI.text("かんせい！", 60, 82, 26, UI.RED, "center", 200, true)
      end
      UI.text("タッチで つぎへ", 60, 118, 12, UI.INK, "center", 200)
    end
  elseif ph == "practiceEnd" then
    self.game:drawBottom()
    UI.dim(320, 240, 0.4)
    UI.panel(20, 60, 280, 150, UI.WHITE)
    UI.text("もういちど れんしゅうする？", 20, 80, 16, UI.INK, "center", 280)
    UI.button(self.againBtn)
    UI.button(self.backBtn)
  end
  if self.overlay == "pause" then
    UI.dim(320, 240, 0.5)
    UI.text("STARTで つづける", 0, 50, 16, UI.WHITE, "center", 320, UI.INK)
    UI.button(self.resumeBtn)
    UI.button(self.quitBtn)
  elseif self.overlay == "confirm" then
    UI.dim(320, 240, 0.5)
    UI.panel(20, 50, 280, 160, UI.WHITE)
    UI.text("りょうりを やめて\nメニューに もどる？", 20, 66, 18, UI.INK, "center", 280)
    UI.button(self.yesBtn)
    UI.button(self.noBtn)
  end
end

return Cooking
