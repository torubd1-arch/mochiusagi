-- 練習モード：ミニゲームをひとつ選んで遊ぶ（点数は記録に残らない）
local A = require("rendering.art")
local UI = require("rendering.ui")
local Stage = require("rendering.stage")
local R = require("rendering.food_renderer")
local Chef = require("characters.chef")

local Practice = {}
Practice.__index = Practice

local ICON = {
  cutting = "houchou", frying = "furaipan", cracking = "tamago", mixing = "awatateki",
  heating = "furaipan", wrapping = "gohan", plating = "osara", decorating = "ketchup",
}
local LABEL = {
  cutting = "きる", frying = "いためる", cracking = "たまごわり", mixing = "まぜる",
  heating = "やく", wrapping = "つつむ", plating = "もりつけ", decorating = "ケチャップ",
}

-- 料理データから練習できるミニゲーム（えらぶ系をのぞく）を集める
function Practice.list(recipe)
  local out = {}
  for si, step in ipairs(recipe.steps) do
    for gi, cfg in ipairs(step.games) do
      if cfg.module ~= "select_tool" and cfg.module ~= "select_ingredient" then
        out[#out + 1] = { step = si, game = gi, module = cfg.module, label = LABEL[cfg.module] or cfg.module }
      end
    end
  end
  return out
end

function Practice.new(app)
  local self = setmetatable({ app = app, t = 0, sel = 1 }, Practice)
  self.recipe = app.recipes.omurice
  self.items = Practice.list(self.recipe)
  for i, it in ipairs(self.items) do
    local col, row = (i - 1) % 4, math.floor((i - 1) / 4)
    it.btn = { x = 8 + col * 77, y = 12 + row * 92, w = 73, h = 84, label = it.label, size = 14, color = UI.YELLOW,
      icon = function(cx, cy) R.drawItem(ICON[it.module] or "tamago", cx, cy - 4, 1.0) end }
  end
  self.backBtn = { x = 8, y = 202, w = 90, h = 32, label = "もどる", color = { 0.9, 0.9, 0.9 }, size = 14 }
  self.chef = Chef.new()
  self.chef:set("explain")
  return self
end

function Practice:start(it)
  self.app.audio.play("correct")
  self.app.scenes:go("cooking", { recipeId = self.recipe.id, practice = { step = it.step, game = it.game } })
end

function Practice:pressed(x, y)
  for i, it in ipairs(self.items) do
    if UI.hit(it.btn, x, y) then self.sel = i; self:start(it); return end
  end
  if UI.hit(self.backBtn, x, y) then self.app.audio.play("select"); self.app.scenes:go("menu", {}) end
end

function Practice:button(b)
  local n = #self.items
  if b == "right" then self.sel = self.sel % n + 1
  elseif b == "left" then self.sel = (self.sel - 2) % n + 1
  elseif b == "down" then self.sel = math.min(n, self.sel + 4)
  elseif b == "up" then self.sel = math.max(1, self.sel - 4)
  elseif b == "a" then self:start(self.items[self.sel])
  elseif b == "b" then self.app.scenes:go("menu", {}) end
end

function Practice:update(dt)
  self.t = self.t + dt
  self.chef:update(dt)
end

function Practice:drawTop()
  Stage.topBackground(self.t)
  Stage.header("れんしゅう", "きろくには のこらないよ")
  local it = self.items[self.sel]
  local step = self.recipe.steps[it.step]
  Stage.chefWithBubble(self.chef, "「" .. step.title .. "」を れんしゅう しよう！\n" .. (step.games[it.game].how or ""), { by = 40, bh = 80 })
end

function Practice:drawBottom()
  A.tiles(0, 0, 320, 240)
  for i, it in ipairs(self.items) do
    UI.button(it.btn)
    if i == self.sel then
      love.graphics.setColor(1, 0.4, 0.3, 0.6 + 0.4 * math.sin(self.t * 6))
      love.graphics.setLineWidth(3)
      love.graphics.rectangle("line", it.btn.x - 3, it.btn.y - 3, it.btn.w + 6, it.btn.h + 6, 10, 10)
      love.graphics.setLineWidth(1)
    end
  end
  UI.button(self.backBtn)
end

return Practice
