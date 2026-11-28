-- 料理えらび（いまはオムライスのみ。ほかは「じゅんびちゅう」）
local A = require("rendering.art")
local UI = require("rendering.ui")
local Stage = require("rendering.stage")
local R = require("rendering.food_renderer")
local Chef = require("characters.chef")
local DS = require("core.dish_state")

local RS = {}
RS.__index = RS

function RS.new(app)
  local self = setmetatable({ app = app, t = 0 }, RS)
  self.chef = Chef.new()
  self.chef:set("cheer")
  self.cards = {}
  for i, id in ipairs(app.recipeOrder) do
    self.cards[#self.cards + 1] = { id = id, x = 14, y = 14, w = 292, h = 120 }
  end
  -- じゅんびちゅうの料理
  self.locked = { { x = 14, y = 142, w = 142, h = 52 }, { x = 164, y = 142, w = 142, h = 52 } }
  self.backBtn = { x = 8, y = 202, w = 90, h = 32, label = "もどる", color = { 0.9, 0.9, 0.9 }, size = 14 }
  self.preview = DS.ideal(9)
  self.preview.ketchupArt = { { -20, -20, 0, 10, 20, -20 } }
  return self
end

function RS:start(id)
  self.app.audio.play("correct")
  self.app.scenes:go("cooking", { recipeId = id })
end

function RS:pressed(x, y)
  for _, c in ipairs(self.cards) do
    if UI.hit(c, x, y) then self:start(c.id); return end
  end
  for _, l in ipairs(self.locked) do
    if UI.hit(l, x, y) then
      self.app.audio.play("wrong")
      self.chef:set("confused")
      self.msg = "それは まだ れんしゅうちゅう なんだ……！"
      return
    end
  end
  if UI.hit(self.backBtn, x, y) then self.app.audio.play("select"); self.app.scenes:go("menu", {}) end
end

function RS:button(b)
  if b == "a" then self:start(self.cards[1].id)
  elseif b == "b" then self.app.scenes:go("menu", {}) end
end

function RS:update(dt)
  self.t = self.t + dt
  self.chef:update(dt)
end

function RS:drawTop()
  Stage.topBackground(self.t)
  Stage.header("りょうりを えらぶ")
  Stage.chefWithBubble(self.chef, self.msg or "きょうは なにを つくる？", { by = 40, bh = 60 })
  local r = self.app.save.recipes.omurice
  A.rect(150, 116, 240, 78, { 1, 1, 1 }, 12)
  UI.text("オムライス", 150, 122, 18, UI.RED, "center", 240)
  UI.text("さいこう " .. (r and r.best or 0) .. "てん  つくった " .. (r and r.plays or 0) .. "回", 150, 148, 14, UI.INK, "center", 240)
  for i = 1, 3 do
    local on = r and r.stars[i]
    A.star(236 + i * 22, 178, 9, on and { 1, 0.85, 0.2 } or { 0.85, 0.85, 0.85 }, 0)
  end
end

function RS:drawBottom()
  A.tiles(0, 0, 320, 240)
  for _, c in ipairs(self.cards) do
    A.rect(c.x, c.y, c.w, c.h, { 1.0, 0.95, 0.8 }, 14)
    R.drawOmurice(self.preview, c.x + 82, c.y + 62, 0.75, self.t)
    UI.text(self.app.recipes[c.id].name, c.x + 150, c.y + 30, 22, UI.RED, "center", 140, true)
    UI.text("タッチで スタート", c.x + 150, c.y + 70, 14, UI.INK, "center", 140)
  end
  for _, l in ipairs(self.locked) do
    A.rect(l.x, l.y, l.w, l.h, { 0.88, 0.86, 0.84 }, 10)
    UI.text("？？？\nじゅんびちゅう", l.x, l.y + 8, 12, { 0.5, 0.48, 0.46 }, "center", l.w)
  end
  UI.button(self.backBtn)
end

return RS
