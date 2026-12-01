-- MG05 さがしもの：いくつかの中から正しいものをえらぶ。
-- hat（ぼうし）/ forgot（すいとう）/ parent（おむかえの人）/ toilet（トイレのとびら）
-- 子どもの持ち物には、それぞれの「マーク」がついている。
local MG = require("minigames.common")
local G = require("core.gfx")
local UI = require("ui")
local U = require("core.util")
local C = require("config")

local M = MG.extend({})

local function shuffle(self, list)
  return U.shuffle(list, function(a, b) return a + math.floor(self.rand() * (b - a + 1)) end)
end

local function markOptions(self, n)
  local mine = self.kid and self.kid.id or "haru"
  local others = {}
  for _, k in ipairs(C.KIDS) do if k.id ~= mine then others[#others + 1] = k.id end end
  shuffle(self, others)
  local list = { mine }
  for i = 1, n - 1 do list[#list + 1] = others[i] end
  return shuffle(self, list), mine
end

function M.new(req, ctx)
  local self = setmetatable({}, M)
  MG.Base.init(self, req, ctx)
  local v = req.def.variant
  self.variant = v
  self.options = {}
  local name = self.kid and self.kid.def.name or ""
  local markName = self.kid and self.kid.def.markName or ""
  if v == "toilet" then
    self.title = "トイレへ あんない"
    self.icon = "ic_toilet"
    self.hint = "トイレの とびらは どれかな？"
    self.bg = { 0.9, 0.95, 1 }
    local doors = shuffle(self, { { "o_door_toilet", "ic_toilet", true }, { "o_door_kitchen", "ic_meal" }, { "o_door_book", "ic_blocks" }, { "o_door_out", "o_ball" } })
    for i, d in ipairs(doors) do
      self.options[i] = { spr = d[1], badge = d[2], ok = d[3], scale = 2.4 }
    end
    self.cols = 4
    self.speech = "トイレ どこ〜？"
  elseif v == "parent" then
    self.title = "おむかえ"
    self.icon = "ic_house"
    self.hint = name .. "の おうちの ひとは？ （" .. markName .. "の カード）"
    self.bg = { 1, 0.88, 0.72 }
    local ids, mine = markOptions(self, 4)
    for i, id in ipairs(ids) do
      self.options[i] = { spr = "p_" .. id, card = id, ok = id == mine, scale = 2.4 }
    end
    self.cols = 4
    self.showMark = true
    self.speech = "おむかえ まだかな〜"
  else
    local hat = v == "hat"
    self.title = hat and "ぼうし さがし" or "わすれもの チェック"
    self.icon = hat and "ic_hat" or "ic_glass"
    self.hint = markName .. "マークの " .. (hat and "ぼうし" or "すいとう") .. "を さがそう"
    self.bg = hat and { 0.7, 0.9, 0.55 } or { 1, 0.9, 0.78 }
    local ids, mine = markOptions(self, 6)
    for i, id in ipairs(ids) do
      self.options[i] = { spr = hat and "o_hat" or "o_bottle", mark = id, ok = id == mine, scale = hat and 2.6 or 2.4 }
    end
    self.cols = 3
    self.showMark = true
    self.speech = hat and "ぼうしが ない〜！" or "すいとう どこ〜？"
  end
  -- ならべる
  local n = #self.options
  local cols = self.cols
  local rows = math.ceil(n / cols)
  local cw = 220 / cols
  local ch = rows == 1 and 120 or 76
  for i, o in ipairs(self.options) do
    local c = (i - 1) % cols
    local r = math.floor((i - 1) / cols)
    o.x = 96 + c * cw + cw / 2
    o.y = (rows == 1 and 140 or 100 + r * ch)
    o.w, o.h = cw - 8, ch - 6
    o.shake = 0
  end
  return self
end

function M:onPress(x, y)
  for _, o in ipairs(self.options) do
    if not o.wrong and math.abs(x - o.x) <= o.w / 2 + 2 and math.abs(y - o.y) <= o.h / 2 + 2 then
      if o.ok then
        o.picked = true
        self:succeed(self.variant == "parent" and "おかえり！" or "みつけた！")
      else
        o.wrong = true
        o.shake = 0.4
        self:sound("wrong")
        self:say("ちがうみたい…", UI.BLUE, 0.9)
      end
      return
    end
  end
end

function M:play(dt)
  for _, o in ipairs(self.options) do o.shake = math.max(0, o.shake - dt) end
end

function M:drawGame()
  local g = love.graphics
  local id = self.kid and self.kid.id or "haru"
  -- 子ども（左）と ふきだし
  local expr = self.clearT and "happy" or "front0"
  MG.drawKid(id, expr, 46, 224, 2.6)
  if self.showMark then
    UI.panel(14, 58, 64, 54, UI.WHITE, UI.PINK, 8)
    G.sprC("mk_" .. id, 46, 80, 2)
    UI.text("マーク", 14, 96, 10, UI.INK, "center", 64)
  else
    MG.speech(self.speech, 8, 60, 82, 11, 46, 120)
  end
  for _, o in ipairs(self.options) do
    local sx = o.shake > 0 and math.sin(o.shake * 60) * 4 or 0
    local fill = o.picked and { 1, 0.95, 0.6 } or (o.wrong and { 0.82, 0.8, 0.82 } or UI.WHITE)
    UI.panel(o.x - o.w / 2 + sx, o.y - o.h / 2, o.w, o.h, fill, o.picked and UI.ORANGE or { 0.7, 0.55, 0.5 }, 8)
    if o.wrong then g.setColor(0.6, 0.6, 0.6, 0.7) else g.setColor(1, 1, 1, 1) end
    G.sprC(o.spr, o.x + sx, o.y - 4, o.scale)
    if o.mark then
      g.setColor(1, 1, 1, o.wrong and 0.5 or 1)
      G.sprC("mk_" .. o.mark, o.x + sx + 1, o.y + (self.variant == "hat" and 2 or 6), 1.2)
    end
    if o.card then
      UI.color(UI.WHITE, o.wrong and 0.5 or 1)
      g.rectangle("fill", o.x + sx + 4, o.y + 12, 26, 24, 3, 3)
      g.setColor(1, 1, 1, o.wrong and 0.5 or 1)
      G.sprC("mk_" .. o.card, o.x + sx + 17, o.y + 24, 1.3)
    end
    if o.badge then
      UI.color(UI.WHITE)
      g.circle("fill", o.x + sx, o.y - 22, 13)
      g.setColor(1, 1, 1, 1)
      G.sprC(o.badge, o.x + sx, o.y - 22, 1.3)
    end
    g.setColor(1, 1, 1, 1)
  end
end

return M
