-- MG02 ドラッグ＆ドロップ：持ち物や道具を、正しい場所まで運ぶ。
-- 中身（絵・置き場所・まちがいの品）は variant ごとに下の VARIANTS で決める。
local MG = require("minigames.common")
local G = require("core.gfx")
local UI = require("ui")
local U = require("core.util")
local C = require("config")

local M = MG.extend({})

local TOYS = { "o_ball", "o_car", "o_bear", "o_dino", "o_blocks" }
local TOY_NAMES = { o_ball = "ボール", o_car = "くるま", o_bear = "くまさん", o_dino = "きょうりゅう", o_blocks = "つみき" }

-- ほかの子のマークを n 個（自分以外）
local function otherMarks(self, n)
  local list = {}
  for _, k in ipairs(C.KIDS) do
    if not self.kid or k.id ~= self.kid.id then list[#list + 1] = k.id end
  end
  U.shuffle(list, function(a, b) return a + math.floor(self.rand() * (b - a + 1)) end)
  local out = {}
  for i = 1, n do out[i] = list[i] end
  return out
end

local function kidId(self) return self.kid and self.kid.id or "haru" end

-- たな／ロッカー（マークの付いた3つの置き場）
local function markShelves(self, label)
  local ids = otherMarks(self, 2)
  table.insert(ids, math.floor(self.rand() * 3) + 1, kidId(self))
  local targets = {}
  for i, id in ipairs(ids) do
    local y = 54 + (i - 1) * 58
    targets[#targets + 1] = {
      key = id == kidId(self) and "mine" or ("other" .. i), x = 176, y = y, w = 132, h = 52, mark = id,
      draw = function(t, s)
        local g = love.graphics
        UI.color({ 0.69, 0.47, 0.25 })
        g.rectangle("fill", t.x, t.y, t.w, t.h, 4, 4)
        UI.color({ 0.42, 0.27, 0.14 })
        g.rectangle("fill", t.x + 34, t.y + 5, t.w - 40, t.h - 10, 3, 3)
        g.setColor(1, 1, 1, 1)
        G.sprC("mk_" .. t.mark, t.x + 18, t.y + t.h / 2, 1.6)
      end,
      slots = { { 222, y + 30 }, { 258, y + 30 }, { 288, y + 30 } },
    }
  end
  return targets
end

local VARIANTS = {}

VARIANTS.shoes = function(self)
  local mk = self.kid and self.kid.def.markName or ""
  return {
    title = "くつを しまおう", icon = "ic_shoe", hint = mk .. "マークの たなに くつを いれよう",
    floor = { 0.96, 0.9, 0.78 },
    targets = markShelves(self),
    items = { { spr = "o_shoe_l", x = 60, y = 110, scale = 2.5, to = "mine" }, { spr = "o_shoe_r", x = 70, y = 170, scale = 2.5, to = "mine" } },
    wrongMsg = "ちがう マークだよ",
  }
end

VARIANTS.bag = function(self)
  local mk = self.kid and self.kid.def.markName or ""
  return {
    title = "かばんを かたづけよう", icon = "ic_bag", hint = mk .. "マークの ロッカーに しまおう",
    floor = { 0.96, 0.9, 0.78 },
    targets = markShelves(self),
    items = { { spr = "o_bag", x = 55, y = 90, scale = 2.2, to = "mine" }, { spr = "o_towel", x = 110, y = 140, scale = 2, to = "mine" },
      { spr = "o_renraku", x = 55, y = 190, scale = 2, to = "mine" } },
    wrongMsg = "ちがう マークだよ",
  }
end

local function kidTarget(self, x, y, w, h)
  return { key = "kid", x = x, y = y, w = w, h = h, slots = { { x + w / 2 - 20, y + h - 40 } } }
end

VARIANTS.toy = function(self)
  local toys = { "o_dino", "o_ball", "o_car", "o_bear", "o_blocks" }
  U.shuffle(toys, function(a, b) return a + math.floor(self.rand() * (b - a + 1)) end)
  local want = kidId(self) == "sota" and "o_dino" or toys[1]
  local shown = { want }
  for _, t in ipairs(toys) do if t ~= want and #shown < 3 then shown[#shown + 1] = t end end
  U.shuffle(shown, function(a, b) return a + math.floor(self.rand() * (b - a + 1)) end)
  local items = {}
  for i, t in ipairs(shown) do
    items[i] = { spr = t, x = 50, y = 60 + i * 46, scale = 2.2, to = t == want and "kid" or nil }
  end
  self.want = want
  return {
    title = "おもちゃを わたそう", icon = "ic_toy", hint = (TOY_NAMES[want] or "") .. "を わたしてあげよう",
    floor = { 0.93, 0.74, 0.5 },
    kidDraw = { x = 236, y = 222, scale = 4 },
    speech = { text = (TOY_NAMES[want] or "") .. "が いい！", icon = want },
    targets = { kidTarget(self, 172, 60, 140, 165) },
    items = items, need = 1, wrongMsg = "それじゃ ないよー",
  }
end

VARIANTS.tidy = function(self)
  local items = {}
  local pos = { { 50, 80 }, { 120, 120 }, { 60, 180 }, { 150, 190 } }
  local list = { "o_ball", "o_car", "o_bear", "o_blocks", "o_dino" }
  U.shuffle(list, function(a, b) return a + math.floor(self.rand() * (b - a + 1)) end)
  for i = 1, 4 do items[i] = { spr = list[i], x = pos[i][1], y = pos[i][2], scale = 2, to = "box" } end
  return {
    title = "おかたづけ", icon = "ic_blocks", hint = "おもちゃを はこに いれよう",
    floor = { 0.93, 0.74, 0.5 },
    targets = { { key = "box", x = 196, y = 110, w = 110, h = 90, spr = "o_toybox", sprScale = 3.2, slots = { { 230, 130 }, { 260, 125 }, { 285, 135 }, { 245, 140 } }, hideItems = true } },
    items = items,
  }
end

local function seatedKid(self)
  return { x = 160, y = 150, scale = 3, expr = "front0" }
end

VARIANTS.serve = function(self)
  return {
    title = "きゅうしょくを くばろう", icon = "ic_meal", hint = "トレーと コップを おぼんの ばしょへ",
    table = 132, kidDraw = seatedKid(self),
    targets = { { key = "mat", x = 96, y = 150, w = 128, h = 66, mat = true, slots = { { 150, 185 }, { 200, 180 } } } },
    items = { { spr = "o_tray", x = 44, y = 180, scale = 2.2, to = "mat" }, { spr = "o_cup", x = 282, y = 180, scale = 2.2, to = "mat" } },
  }
end

VARIANTS.okawari = function(self)
  return {
    title = "おかわり", icon = "ic_okawari", hint = "ごはんを おちゃわんに いれよう",
    table = 132, kidDraw = seatedKid(self), pot = true,
    targets = { { key = "bowl", x = 186, y = 150, w = 100, h = 70, spr = "o_bowl", sprScale = 3.5, slots = { { 236, 172 }, { 236, 166 }, { 236, 160 } }, hideItems = true, fill = true } },
    items = { { spr = "o_rice", x = 50, y = 150, scale = 2, to = "bowl" }, { spr = "o_rice", x = 90, y = 196, scale = 2, to = "bowl" } },
  }
end

VARIANTS.drink = function(self)
  local outdoor = self.ctx.stageId == "s5"
  local items = {
    { spr = "o_cup", x = 52, y = 80, scale = 2.3, to = "kid" },
    { spr = outdoor and "o_bucket" or "o_plate", x = 60, y = 140, scale = 2, wrong = true },
    { spr = outdoor and "o_shovel" or "o_rice", x = 52, y = 196, scale = 2, wrong = true },
  }
  U.shuffle(items, function(a, b) return a + math.floor(self.rand() * (b - a + 1)) end)
  for i, it in ipairs(items) do it.y = 30 + i * 56 end
  return {
    title = "のみものを あげよう", icon = "ic_cup", hint = "コップを わたしてあげよう",
    floor = outdoor and { 0.55, 0.82, 0.4 } or { 0.97, 0.85, 0.63 },
    kidDraw = { x = 236, y = 222, scale = 4 },
    speech = { text = "のどが かわいたー", icon = "o_cup" },
    targets = { kidTarget(self, 172, 60, 140, 165) },
    items = items, need = 1, wrongMsg = "それは のめないよー",
  }
end

VARIANTS.dishes = function(self)
  return {
    title = "しょっきを かたづけよう", icon = "ic_dish", hint = "おさらを かごへ はこぼう",
    table = 120,
    targets = { { key = "bin", x = 200, y = 120, w = 110, h = 90, spr = "o_bin", sprScale = 3.2, slots = { { 240, 150 }, { 262, 146 }, { 282, 152 } }, hideItems = true } },
    items = { { spr = "o_plate", x = 50, y = 150, scale = 2.2, to = "bin" }, { spr = "o_bowl", x = 110, y = 190, scale = 2.2, to = "bin" },
      { spr = "o_cup", x = 130, y = 140, scale = 2, to = "bin" } },
  }
end

VARIANTS.futon = function(self)
  return {
    title = "ふとんを しこう", icon = "ic_futon", hint = "ふとんと まくらを しいてあげよう",
    floor = { 0.66, 0.72, 0.86 }, dim = true,
    targets = { { key = "mat", x = 130, y = 92, w = 176, h = 112, mat = true, slots = { { 220, 150 }, { 160, 140 } }, futonMat = true } },
    items = { { spr = "o_futonroll", x = 60, y = 100, scale = 2.4, to = "mat" }, { spr = "o_pillow", x = 60, y = 176, scale = 2.2, to = "mat" } },
    kidDraw = { x = 56, y = 236, scale = 1.6, expr = "front0" },
  }
end

VARIANTS.blanket = function(self)
  return {
    title = "もうふを かけよう", icon = "ic_blanket", hint = "もうふと くまさんを とどけよう",
    floor = { 0.66, 0.72, 0.86 }, dim = true,
    sleeper = true,
    targets = { { key = "kid", x = 120, y = 80, w = 190, h = 130, slots = { { 230, 150 }, { 160, 120 } }, hideItems = true } },
    items = { { spr = "o_blanket", x = 50, y = 110, scale = 2.4, to = "kid" }, { spr = "o_bear", x = 50, y = 185, scale = 2, to = "kid" } },
  }
end

VARIANTS.castle = function(self)
  return {
    title = "すなあそび", icon = "ic_bucket", hint = "バケツと スコップで おしろを つくろう",
    floor = { 0.94, 0.82, 0.54 }, sandy = true,
    targets = { { key = "sand", x = 140, y = 86, w = 170, h = 120, mat = true, slots = { { 210, 160 }, { 250, 150 } }, hideItems = true, castle = true } },
    items = { { spr = "o_bucket", x = 56, y = 100, scale = 2.4, to = "sand" }, { spr = "o_shovel", x = 60, y = 180, scale = 2.2, to = "sand" } },
    kidDraw = { x = 290, y = 120, scale = 2, expr = "front0" },
  }
end

VARIANTS.sandtidy = function(self)
  return {
    title = "すなばの おかたづけ", icon = "ic_bucket", hint = "どうぐを かごに いれよう",
    floor = { 0.94, 0.82, 0.54 }, sandy = true,
    targets = { { key = "box", x = 200, y = 110, w = 110, h = 90, spr = "o_bin", sprScale = 3.2, slots = { { 240, 140 }, { 262, 136 }, { 282, 142 } }, hideItems = true } },
    items = { { spr = "o_bucket", x = 50, y = 90, scale = 2.2, to = "box" }, { spr = "o_shovel", x = 120, y = 150, scale = 2, to = "box" },
      { spr = "o_ball", x = 60, y = 195, scale = 2, to = "box" } },
  }
end

VARIANTS.bagprep = function(self)
  local id = kidId(self)
  return {
    title = "かえりの したく", icon = "ic_bag", hint = "じぶんの ものを かばんに いれよう",
    floor = { 0.98, 0.86, 0.7 },
    targets = { { key = "bag", x = 180, y = 90, w = 130, h = 120, spr = "o_bag", sprScale = 5, mark = id, slots = { { 230, 150 }, { 250, 146 }, { 270, 152 } }, hideItems = true } },
    items = { { spr = "o_towel", x = 50, y = 80, scale = 2, to = "bag" }, { spr = "o_renraku", x = 110, y = 130, scale = 2, to = "bag" },
      { spr = "o_bottle", x = 50, y = 180, scale = 2, to = "bag" }, { spr = "o_ball", x = 125, y = 200, scale = 2, wrong = true } },
    wrongMsg = "それは ほいくえんの ボールだよ",
  }
end

VARIANTS.shoeson = function(self)
  return {
    title = "くつを はこう", icon = "ic_shoe", hint = "くつを あしに はかせてあげよう",
    floor = { 0.98, 0.86, 0.7 }, feet = true,
    targets = {
      { key = "footL", group = "foot", cap = 1, x = 140, y = 150, w = 70, h = 70, slots = { { 172, 192 } } },
      { key = "footR", group = "foot", cap = 1, x = 220, y = 150, w = 70, h = 70, slots = { { 252, 192 } } },
    },
    items = { { spr = "o_shoe_l", x = 50, y = 110, scale = 2.5, to = "foot" }, { spr = "o_shoe_r", x = 60, y = 180, scale = 2.5, to = "foot" } },
  }
end

VARIANTS.lost = function(self)
  return {
    title = "おとしもの", icon = "ic_bag", hint = "おとしものを はこに あつめよう",
    floor = { 0.98, 0.86, 0.7 },
    targets = { { key = "box", x = 200, y = 110, w = 110, h = 90, spr = "o_bin", sprScale = 3.2, slots = { { 240, 140 }, { 262, 136 }, { 282, 142 } }, hideItems = true, label = "おとしもの" } },
    items = { { spr = "o_bottle", x = 50, y = 90, scale = 2, to = "box" }, { spr = "o_towel", x = 120, y = 150, scale = 2, to = "box" },
      { spr = "o_hat", x = 60, y = 195, scale = 2, to = "box" } },
  }
end

function M.new(req, ctx)
  local self = setmetatable({}, M)
  MG.Base.init(self, req, ctx)
  local build = VARIANTS[req.def.variant] or VARIANTS.tidy
  local v = build(self)
  self.v = v
  self.title = v.title
  self.icon = v.icon
  self.hint = v.hint
  self.items = v.items
  self.targets = v.targets
  self.bg = v.floor or { 1, 0.95, 0.86 }
  for _, it in ipairs(self.items) do
    it.homeX, it.homeY = it.x, it.y
    local w, h = G.size(it.spr)
    it.w, it.h = w * it.scale, h * it.scale
  end
  self.need = v.need
  if not self.need then
    self.need = 0
    for _, it in ipairs(self.items) do if it.to then self.need = self.need + 1 end end
  end
  self.placed = 0
  return self
end

local function itemAt(self, x, y)
  local pad = C.MG.touchPad
  for i = #self.items, 1, -1 do
    local it = self.items[i]
    if not it.placed and math.abs(x - it.x) <= it.w / 2 + pad and math.abs(y - it.y) <= it.h / 2 + pad then return it end
  end
  return nil
end

function M:onPress(x, y)
  local it = itemAt(self, x, y)
  if it then
    self.drag = it
    self.dx, self.dy = it.x - x, it.y - y
    -- いちばん上に描く
    for i, v in ipairs(self.items) do if v == it then table.remove(self.items, i); break end end
    self.items[#self.items + 1] = it
    self:sound("pop")
  end
end

function M:onMove(x, y)
  if self.drag then
    self.drag.x = U.clamp(x + self.dx, 10, 310)
    self.drag.y = U.clamp(y + self.dy, 56, 226)
  end
end

local function targetAt(self, it)
  local r = C.MG.dropRadius / 2
  for _, t in ipairs(self.targets) do
    if it.x >= t.x - r and it.x <= t.x + t.w + r and it.y >= t.y - r and it.y <= t.y + t.h + r then return t end
  end
  return nil
end

local function accepts(t, it)
  if not it.to then return false end
  if it.to ~= t.key and it.to ~= t.group then return false end
  if t.cap and (t.count or 0) >= t.cap then return false end
  return true
end

function M:onRelease(x, y)
  local it = self.drag
  if not it then return end
  self.drag = nil
  local t = targetAt(self, it)
  if t and accepts(t, it) then
    it.placed = true
    t.count = (t.count or 0) + 1
    local slot = t.slots and t.slots[math.min(#t.slots, t.count)] or { t.x + t.w / 2, t.y + t.h / 2 }
    it.x, it.y = slot[1], slot[2]
    it.hidden = t.hideItems
    self.placed = self.placed + 1
    self.progress = self.placed / self.need
    self:sound("tap")
    self.fx:sparkle(it.x, it.y, 3)
    if self.placed >= self.need then self:succeed() end
  elseif t or it.wrong then
    -- まちがい：もとの場所へもどす（やりなおせる）
    if t or (it.wrong and targetAt(self, it)) then
      self:say(self.v.wrongMsg or "そこじゃ ないよ", UI.ORANGE, 1.0)
      self:sound("wrong")
      it.x, it.y = it.homeX, it.homeY
    end
  end
end

function M:drawTargets()
  local g = love.graphics
  for _, t in ipairs(self.targets) do
    if t.draw then
      t.draw(t, self)
    elseif t.mat then
      UI.color({ 1, 1, 1 }, 0.5)
      g.rectangle("fill", t.x, t.y, t.w, t.h, 8, 8)
      UI.color({ 1, 0.45, 0.6 }, 0.6 + 0.3 * math.sin(self.t * 5))
      g.setLineWidth(2)
      g.rectangle("line", t.x, t.y, t.w, t.h, 8, 8)
      g.setLineWidth(1)
    end
    g.setColor(1, 1, 1, 1)
    if t.spr then G.sprC(t.spr, t.x + t.w / 2, t.y + t.h / 2, t.sprScale or 2) end
    if t.mark and not t.draw then G.sprC("mk_" .. t.mark, t.x + t.w / 2, t.y + t.h / 2 + 12, 2) end
    if t.label then UI.text(t.label, t.x, t.y + t.h - 18, 11, UI.WHITE, "center", t.w, UI.INK) end
    if t.fill and (t.count or 0) > 0 then
      -- おちゃわんに ごはんが もられる
      UI.color(UI.WHITE)
      local cx, cy = t.x + t.w / 2, t.y + t.h / 2 - 6
      g.ellipse("fill", cx, cy, 16 + t.count * 4, 6 + t.count * 4)
      g.setColor(1, 1, 1, 1)
    end
    if t.futonMat and (t.count or 0) >= 2 then G.sprC("o_futon_h", t.x + t.w / 2, t.y + t.h / 2, 3.4) end
    if t.castle and (t.count or 0) >= 2 then G.sprC("o_castle", t.x + t.w / 2, t.y + t.h / 2, 3) end
  end
end

function M:drawGame()
  local g = love.graphics
  local v = self.v
  local id = kidId(self)
  if v.sandy then
    UI.color({ 0.9, 0.76, 0.48 })
    for i = 0, 30 do g.rectangle("fill", (i * 53) % 320, 50 + (i * 37) % 180, 3, 2) end
  end
  if v.dim then
    UI.color({ 0.2, 0.2, 0.45 }, 0.15)
    g.rectangle("fill", 0, 0, 320, 240)
  end
  g.setColor(1, 1, 1, 1)
  if v.table then
    -- 子ども（机のむこう）→ 机
    local k = v.kidDraw
    if k then
      local expr = self.clearT and "happy" or k.expr
      MG.drawKid(id, expr, k.x, k.y, k.scale)
    end
    MG.table(v.table)
    if v.pot then
      UI.color({ 0.6, 0.62, 0.68 })
      g.ellipse("fill", 70, 176, 56, 40)
      UI.color({ 0.98, 0.98, 1 })
      g.ellipse("fill", 70, 166, 46, 24)
      g.setColor(1, 1, 1, 1)
    end
  elseif v.kidDraw then
    local k = v.kidDraw
    local expr = self.clearT and "happy" or (k.expr or "front0")
    MG.drawKid(id, expr, k.x, k.y, k.scale)
  end
  if v.sleeper then
    local name = (self.placed >= 1 or self.clearT) and "k_" .. id .. "_sleep" or "k_" .. id .. "_sleepnb"
    G.sprC(name, 215, 150, 4)
  end
  if v.feet then
    -- 大きな子どもの足（くつした）
    MG.drawKid(id, self.clearT and "happy" or "front0", 212, 150, 3)
    UI.color({ 0.75, 0.55, 0.4 })
    g.rectangle("fill", 160, 120, 104, 30, 6, 6)
    for i, t in ipairs(self.targets) do
      UI.color(UI.WHITE)
      g.ellipse("fill", t.x + t.w / 2, t.y + 40, 24, 16)
      UI.color({ 0.7, 0.7, 0.75 })
      g.setLineWidth(2)
      g.ellipse("line", t.x + t.w / 2, t.y + 40, 24, 16)
      g.setLineWidth(1)
    end
    g.setColor(1, 1, 1, 1)
  end
  self:drawTargets()
  if v.speech then
    MG.speech(v.speech.text, 176, 58, 132, 12, 240, 100)
  end
  -- 持ち物
  for _, it in ipairs(self.items) do
    if not it.hidden then
      local s = it.scale
      if it == self.drag then
        s = s * 1.15
        g.setColor(0, 0, 0, 0.2)
        g.ellipse("fill", it.x, it.y + it.h / 2 + 4, it.w / 2, 5)
      end
      g.setColor(1, 1, 1, 1)
      G.sprC(it.spr, it.x, it.y, s)
    end
  end
end

return M
