-- あそびかたの説明（5ページ）。「あそぶ」から来たときは、最後にステージ1へ進む
local C = require("config")
local G = require("core.gfx")
local UI = require("ui")
local Run = require("game")

local H = {}
H.__index = H

H.PAGES = {
  { title = "せんせいの 1にち", lines = { "ほいくえんの せんせいに なって、", "6つの じかんを のりきろう！", "とうえん → あそび → きゅうしょく →", "おひるね → そとあそび → かえり" } },
  { title = "いどうと おせわ", lines = { "スライドパッド（十字ボタン）で あるく。", "ふきだしの でている こに ちかづいて", "A ボタンで おせわ スタート！" } },
  { title = "おせわ ミニゲーム", lines = { "したの がめんで タッチペンを つかうよ。", "なでなで・はこぶ・ふきふき・リズム など。", "B ボタンで やめて、あとで やりなおせる。" } },
  { title = "いそいで いこう", lines = { "ふきだしの ゲージが なくなると じかんぎれ。", "みどり → きいろ → あか の じゅんに あせるよ。", "あかい こから たすけて あげよう！" } },
  { title = "てんすうと コンボ", lines = { "おせわ せいこう +100、なかなおり +150。", "はやく たすけると ボーナス +50。", "つづけて せいこうすると コンボで ばいに！" } },
}

function H.new(app, params)
  local self = setmetatable({ app = app, t = 0, page = 1, start = params.start }, H)
  self.prev = { x = 10, y = 196, w = 90, h = 34, label = "まえ", size = 14, color = { 0.85, 0.9, 1 } }
  self.next = { x = 220, y = 196, w = 90, h = 34, label = "つぎ", size = 14, color = UI.YELLOW }
  self.skip = { x = 112, y = 200, w = 96, h = 28, label = self.start and "とばす" or "もどる", size = 12, color = { 0.92, 0.9, 0.92 } }
  return self
end

function H:finish()
  self.app.audio.play("select")
  if self.start then
    self.app.scenes:go("stage", { run = Run.new(), index = 1 })
  else
    self.app.scenes:go("title", {})
  end
end

function H:go(d)
  local p = self.page + d
  if p < 1 then
    if not self.start then self:finish() end
    return
  end
  if p > #H.PAGES then self:finish(); return end
  self.page = p
  self.app.audio.play("select")
end

function H:update(dt) self.t = self.t + dt end

function H:button(b)
  if b == "a" or b == "right" then self:go(1)
  elseif b == "left" then self:go(-1)
  elseif b == "b" then if self.page > 1 then self:go(-1) elseif not self.start then self:finish() end
  elseif b == "start" then self:finish() end
end

function H:pressed(x, y)
  if UI.hit(self.next, x, y, 4) then self:go(1)
  elseif UI.hit(self.prev, x, y, 4) then self:go(-1)
  elseif UI.hit(self.skip, x, y, 4) then self:finish() end
end

-- 上画面のイラスト（ページごと）
function H:drawTop()
  local g = love.graphics
  UI.color({ 0.98, 0.93, 0.82 })
  g.rectangle("fill", 0, 0, 400, 240)
  UI.color({ 0.93, 0.78, 0.55 })
  g.rectangle("fill", 0, 150, 400, 90)
  g.setColor(1, 1, 1, 1)
  local t = self.t
  local p = self.page
  if p == 1 then
    local icons = { "ic_hand", "ic_toy", "ic_meal", "ic_moon", "ic_bucket", "ic_house" }
    for i = 1, 6 do
      local x = 40 + (i - 1) * 64
      UI.panel(x - 26, 40, 52, 52, UI.WHITE, UI.PINK, 10)
      G.sprC(icons[i], x, 66, 2)
      UI.text(tostring(i), x - 26, 96, 14, UI.RED, "center", 52)
    end
    G.sprFeet("t_front" .. (math.floor(t * 4) % 2 + 1), 200, 214, 2)
  elseif p == 2 then
    local x = 120 + (t * 40) % 120
    G.sprFeet("t_side" .. (math.floor(t * 8) % 2 + 1), x, 200, 2)
    G.sprFeet("k_momo_cry", 300, 200, 2)
    UI.mapBubble("えーん！", "ic_tear", 300, 130, 0.7, x > 200, t)
    if x > 200 then
      G.sprC("arrow", 300, 92, 2)
      UI.text("A", 312, 74, 16, UI.WHITE, nil, nil, UI.RED)
    end
  elseif p == 3 then
    UI.panel(100, 30, 200, 150, UI.WHITE, UI.PINK, 10)
    G.sprFeet("k_hina_happy", 200, 170, 4)
    local hx = 200 + math.sin(t * 6) * 40
    UI.color({ 1, 0.86, 0.74 })
    g.ellipse("fill", hx, 70, 18, 12)
    g.setColor(1, 1, 1, 1)
    G.sprC("fx_heart", hx, 46 - (t * 30) % 20, 1.5)
  elseif p == 4 then
    local fr = { 0.9, 0.4, 0.12 }
    local names = { "みどり：よゆう", "きいろ：はやめに", "あか：いそいで！" }
    for i = 1, 3 do
      UI.mapBubble(names[i], "ic_cup", 80 + (i - 1) * 120, 130, fr[i], false, t)
      G.sprC(UI.urgencyIcon(fr[i]), 80 + (i - 1) * 120, 160, 2.4)
    end
    G.sprFeet("k_haru_front" .. (math.floor(t * 10) % 2 + 1), 320, 220, 2)
  else
    UI.center("+100", 120, 60, 26, UI.ORANGE, UI.WHITE)
    UI.center("3れんぞく！ ×1.2", 270, 64, 18, UI.RED, UI.WHITE)
    for i = 1, 5 do G.sprC("fx_star", 120 + i * 30, 130 + math.sin(t * 5 + i) * 6, 2) end
    G.sprFeet("k_sota_happy", 160, 220, 2)
    G.sprFeet("k_aoi_happy", 240, 220, 2)
  end
end

function H:drawBottom()
  local g = love.graphics
  UI.color({ 1, 0.97, 0.9 })
  g.rectangle("fill", 0, 0, 320, 240)
  local pg = H.PAGES[self.page]
  UI.color({ 1, 0.78, 0.84 })
  g.rectangle("fill", 0, 0, 320, 30)
  UI.text("あそびかた " .. self.page .. "/" .. #H.PAGES, 8, 7, 13, UI.WHITE, nil, nil, { 0.7, 0.3, 0.45 })
  UI.text(pg.title, 0, 42, 18, UI.RED, "center", 320)
  for i, line in ipairs(pg.lines) do
    UI.text(line, 16, 78 + (i - 1) * 24, 13, UI.INK)
  end
  self.prev.hidden = self.page == 1 and self.start
  self.next.label = self.page == #H.PAGES and (self.start and "スタート！" or "おわり") or "つぎ"
  UI.button(self.prev)
  UI.button(self.next)
  UI.button(self.skip)
end

return H
