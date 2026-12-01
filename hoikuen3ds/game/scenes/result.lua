-- 総合リザルト → ハイスコア登録（名前入力）→ 再挑戦／タイトル
local C = require("config")
local G = require("core.gfx")
local UI = require("ui")
local U = require("core.util")
local Save = require("core.save")
local Score = require("score")
local Stages = require("stages")
local FX = require("effects")
local Run = require("game")

local R = {}
R.__index = R

R.MESSAGES = {
  S = "みんな だいまんぞく！ すごい せんせい だね！",
  A = "こどもたちが にこにこ！ たよれる せんせい！",
  B = "みんな せんせいが だいすき！",
  C = "いっしょうけんめいが つたわったよ！",
  D = "あしたも いっしょに あそぼうね！ つぎは もっと できるよ！",
}

-- 名前入力のキー（10 列）
R.KEYS = {
  "あいうえおかきくけこ",
  "さしすせそたちつてと",
  "なにぬねのはひふへほ",
  "まみむめもやゆよらり",
  "るれろわをんーっゃゅ",
}
local DAKU = {
  ["か"] = "が", ["き"] = "ぎ", ["く"] = "ぐ", ["け"] = "げ", ["こ"] = "ご", ["さ"] = "ざ", ["し"] = "じ", ["す"] = "ず",
  ["せ"] = "ぜ", ["そ"] = "ぞ", ["た"] = "だ", ["ち"] = "ぢ", ["つ"] = "づ", ["て"] = "で", ["と"] = "ど", ["は"] = "ば",
  ["ひ"] = "び", ["ふ"] = "ぶ", ["へ"] = "べ", ["ほ"] = "ぼ",
}
local HANDAKU = { ["は"] = "ぱ", ["ひ"] = "ぴ", ["ふ"] = "ぷ", ["へ"] = "ぺ", ["ほ"] = "ぽ" }

local function chars(s)
  local out = {}
  for ch in s:gmatch("[%z\1-\127\194-\244][\128-\191]*") do out[#out + 1] = ch end
  return out
end

function R.new(app, params)
  local self = setmetatable({ app = app, t = 0, phase = "count", phaseT = 0 }, R)
  self.run = params.run
  local sc = self.run.score
  self.total = sc.total
  self.rank = Score.rankOf(self.total)
  self.sat = sc:satisfaction()
  self.shown = 0
  self.fx = FX.new()
  self.prevBest = app.save.ranking[1] and app.save.ranking[1].score or 0
  self.position = Save.rankPosition(app.save, self.total)
  self.isNewBest = self.total > self.prevBest
  app.save.plays = (app.save.plays or 0) + 1
  self.saveOk = Save.write(app.save)
  -- 名前入力
  self.name = chars(app.save.lastName or C.NAME_DEFAULT)
  self.keys = {}
  for r, row in ipairs(R.KEYS) do
    for c, ch in ipairs(chars(row)) do
      self.keys[#self.keys + 1] = { x = 10 + (c - 1) * 30, y = 74 + (r - 1) * 26, w = 28, h = 24, label = ch, size = 13, color = UI.WHITE, ch = ch }
    end
  end
  local function special(x, label, w, act, color)
    self.keys[#self.keys + 1] = { x = x, y = 206, w = w, h = 28, label = label, size = 12, color = color or { 0.9, 0.92, 1 }, act = act }
  end
  special(10, "゛", 36, "daku")
  special(50, "゜", 36, "handaku")
  special(90, "ょ", 36, "yo")
  special(130, "けす", 56, "del", { 1, 0.85, 0.85 })
  special(192, "けってい", 118, "ok", UI.YELLOW)
  self.keySel = 1
  self.menu = {
    { x = 30, y = 150, w = 124, h = 40, label = "もういちど", size = 15, color = UI.YELLOW, action = "retry" },
    { x = 166, y = 150, w = 124, h = 40, label = "タイトルへ", size = 15, color = { 0.85, 0.9, 1 }, action = "title" },
  }
  self.menuSel = 1
  app.audio.playBgm("title")
  app.audio.play("stage_end")
  return self
end

function R:setPhase(p)
  self.phase = p
  self.phaseT = 0
end

function R:update(dt)
  self.t = self.t + dt
  self.phaseT = self.phaseT + dt
  self.fx:update(dt)
  if self.phase == "count" then
    self.shown = math.floor(self.total * math.min(1, self.phaseT / 1.8))
    if self.phaseT >= 1.9 then
      self.shown = self.total
      self:setPhase("rank")
      self.app.audio.play(self.isNewBest and "newbest" or "combo")
      self.fx:confetti(0, 400, 0, self.isNewBest and 60 or 30)
    end
  elseif self.phase == "rank" then
    if self.phaseT >= 1.4 then
      self:setPhase(self.position and "name" or "menu")
    end
  end
end

function R:skip()
  if self.phase == "count" then
    self.phaseT = 1.9
  elseif self.phase == "rank" then
    self.phaseT = 1.4
  end
end

-- ===== 名前入力 =====
function R:typeKey(k)
  local app = self.app
  if k.ch then
    if #self.name < Save.NAME_MAX then self.name[#self.name + 1] = k.ch; app.audio.play("tap") end
  elseif k.act == "del" then
    if #self.name > 0 then table.remove(self.name); app.audio.play("cancel") end
  elseif k.act == "daku" or k.act == "handaku" then
    local last = self.name[#self.name]
    local map = k.act == "daku" and DAKU or HANDAKU
    if last and map[last] then self.name[#self.name] = map[last]; app.audio.play("tap") end
  elseif k.act == "yo" then
    if #self.name < Save.NAME_MAX then self.name[#self.name + 1] = "ょ"; app.audio.play("tap") end
  elseif k.act == "ok" then
    self:register()
  end
end

function R:register()
  local app = self.app
  local name = table.concat(self.name)
  if name == "" then name = C.NAME_DEFAULT end
  app.save.lastName = name
  self.registered = Save.addRecord(app.save, {
    score = self.total, name = name, rank = self.rank.id, sat = self.sat,
    date = os.date and os.date("%Y/%m/%d") or "",
  })
  self.saveOk = Save.write(app.save)
  app.audio.play("newbest")
  self.fx:confetti(0, 400, 0, 30)
  self:setPhase("menu")
end

function R:action(a)
  self.app.audio.play("select")
  if a == "retry" then
    self.app.scenes:go("stage", { run = Run.new(), index = 1 })
  else
    self.app.scenes:go("title", {})
  end
end

function R:button(b)
  if self.phase == "count" or self.phase == "rank" then
    if b == "a" or b == "b" then self:skip() end
  elseif self.phase == "name" then
    local n = #self.keys
    if b == "right" then self.keySel = self.keySel % n + 1
    elseif b == "left" then self.keySel = (self.keySel - 2) % n + 1
    elseif b == "down" then self.keySel = math.min(n, self.keySel + 10)
    elseif b == "up" then self.keySel = math.max(1, self.keySel - 10)
    elseif b == "a" then self:typeKey(self.keys[self.keySel])
    elseif b == "b" then self:typeKey({ act = "del" })
    elseif b == "start" then self:register() end
  else
    if b == "left" or b == "right" or b == "up" or b == "down" then self.menuSel = 3 - self.menuSel
    elseif b == "a" then self:action(self.menu[self.menuSel].action)
    elseif b == "b" then self:action("title") end
  end
end

function R:pressed(x, y)
  if self.phase == "count" or self.phase == "rank" then self:skip(); return end
  if self.phase == "name" then
    for i, k in ipairs(self.keys) do
      if UI.hit(k, x, y, 1) then self.keySel = i; self:typeKey(k); return end
    end
  else
    for i, b in ipairs(self.menu) do
      if UI.hit(b, x, y, 4) then self.menuSel = i; self:action(b.action); return end
    end
  end
end

-- ===== 描画 =====
function R:drawTop()
  local g = love.graphics
  UI.color({ 1, 0.93, 0.82 })
  g.rectangle("fill", 0, 0, 400, 240)
  UI.color({ 1, 0.85, 0.88 })
  for i = 0, 10 do g.circle("fill", i * 40, 240, 26) end
  UI.panel(8, 6, 384, 40, UI.WHITE, UI.PINK, 10)
  UI.text("きょうの けっか", 18, 10, 13, UI.PINK)
  UI.text(self.shown .. " てん", 150, 9, 26, UI.RED, "right", 230, UI.WHITE)
  local sc = self.run.score
  -- 成績
  local lines = {
    { "おせわ せいこう", sc.success .. " かい" },
    { "さいだい コンボ", sc.maxCombo .. " れんぞく" },
    { "ハプニング かいけつ", sc.happenings .. " かい" },
    { "こどもの まんぞくど", self.sat .. " ％" },
  }
  UI.panel(8, 52, 190, 106, UI.WHITE, { 0.7, 0.55, 0.5 }, 8)
  for i, l in ipairs(lines) do
    UI.text(l[1], 16, 58 + (i - 1) * 24, 11, UI.INK)
    UI.text(l[2], 100, 58 + (i - 1) * 24, 12, UI.ORANGE, "right", 92)
  end
  -- ステージ別
  UI.panel(204, 52, 188, 106, UI.WHITE, { 0.7, 0.55, 0.5 }, 8)
  for i, st in ipairs(Stages.list) do
    local v = sc.stage[st.no] or 0
    UI.text(st.no .. " " .. st.name, 212, 56 + (i - 1) * 17, 10, UI.INK)
    UI.text(tostring(v), 300, 56 + (i - 1) * 17, 10, v < 0 and UI.BLUE or UI.INK, "right", 84)
  end
  -- 子どもたちの顔（まんぞくど）
  for i, k in ipairs(C.KIDS) do
    local s = sc:kidSatisfaction(k.id)
    local expr = s >= 70 and "happy" or "front0"
    local hop = (self.phase ~= "count" and s >= 70) and math.max(0, math.sin(self.t * 5 + i)) * 4 or 0
    G.sprFeet("k_" .. k.id .. "_" .. expr, 30 + (i - 1) * 30, 236 - hop, 1)
  end
  -- ランク
  if self.phase ~= "count" then
    local k = U.easeOutBack(math.min(1, (self.phase == "rank" and self.phaseT or 1) / 0.4))
    g.push()
    g.translate(296, 196)
    g.scale(math.max(0.05, k), math.max(0.05, k))
    UI.color({ 1, 0.85, 0.3 })
    g.circle("fill", -64, 0, 26)
    UI.color({ 0.9, 0.5, 0.1 })
    g.setLineWidth(3)
    g.circle("line", -64, 0, 26)
    g.setLineWidth(1)
    UI.text(self.rank.id, -84, -16, 30, UI.RED, "center", 40, UI.WHITE)
    UI.text(self.rank.title, -34, -18, 13, UI.RED, "left", 140, UI.WHITE)
    g.pop()
    UI.text(R.MESSAGES[self.rank.id] or "", 190, 216, 9, UI.INK, "left", 206, UI.WHITE)
    if self.isNewBest then
      local a = 0.6 + 0.4 * math.sin(self.t * 6)
      UI.text("ハイスコア こうしん！", 18, 28, 10, UI.RED, "left", nil, UI.WHITE, a)
    end
  end
  self.fx:draw(0, 0)
end

function R:drawRanking(y0, highlight)
  local rk = self.app.save.ranking
  for i = 1, Save.RANK_MAX do
    local r = rk[i]
    local y = y0 + (i - 1) * 18
    local hl = highlight == i
    if hl then
      UI.color({ 1, 0.95, 0.6 })
      love.graphics.rectangle("fill", 20, y - 1, 280, 17, 4, 4)
    end
    UI.text(i .. "い", 26, y, 12, i == 1 and UI.RED or UI.INK)
    if r then
      UI.text(r.name, 62, y, 12, UI.INK)
      UI.text(r.rank, 170, y, 12, UI.ORANGE)
      UI.text(r.score .. "てん", 190, y, 12, UI.INK, "right", 104)
    else
      UI.text("ーーー", 62, y, 12, UI.GRAY)
    end
  end
  love.graphics.setColor(1, 1, 1, 1)
end

function R:drawBottom()
  local g = love.graphics
  UI.color({ 1, 0.97, 0.9 })
  g.rectangle("fill", 0, 0, 320, 240)
  if self.phase == "name" then
    UI.color({ 1, 0.78, 0.84 })
    g.rectangle("fill", 0, 0, 320, 30)
    UI.text((self.position == 1 and "ハイスコア！ " or ("ベスト5 いり！ " .. self.position .. "い ")) .. "なまえを いれてね", 8, 7, 13, UI.WHITE, nil, nil, { 0.7, 0.3, 0.45 })
    UI.panel(60, 36, 200, 30, UI.WHITE, UI.PINK, 6)
    local nm = table.concat(self.name)
    local cursor = (#self.name < Save.NAME_MAX and math.floor(self.t * 2) % 2 == 0) and "＿" or ""
    UI.text(nm .. cursor, 60, 42, 16, UI.INK, "center", 200)
    for i, k in ipairs(self.keys) do
      k.selected = (i == self.keySel)
      UI.button(k)
    end
  elseif self.phase == "menu" then
    UI.color({ 1, 0.78, 0.84 })
    g.rectangle("fill", 0, 0, 320, 26)
    UI.text("ハイスコア ベスト5", 8, 5, 13, UI.WHITE, nil, nil, { 0.7, 0.3, 0.45 })
    self:drawRanking(34, self.registered)
    for i, b in ipairs(self.menu) do
      b.selected = (i == self.menuSel)
      UI.button(b)
    end
    if not self.saveOk then
      UI.text("（きろくを ほぞん できませんでした）", 0, 200, 10, UI.BLUE, "center", 320)
    end
    UI.text("ほいくしさんの おしごと、おつかれさま！", 0, 218, 11, UI.PINK, "center", 320)
  else
    UI.center("けっか はっぴょう！", 160, 90, 22, UI.RED, UI.WHITE)
    UI.center("タッチ / A で とばす", 160, 140, 11, UI.INK)
  end
end

return R
