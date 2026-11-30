-- モードえらび（りょうり／れんしゅう／ずかん）と音の設定
local A = require("rendering.art")
local UI = require("rendering.ui")
local Stage = require("rendering.stage")
local R = require("rendering.food_renderer")
local Chef = require("characters.chef")
local Save = require("core.save")

local Menu = {}
Menu.__index = Menu

local HELP = {
  cook = "オムライスを さいしょから つくるぞ！",
  practice = "すきな ステップだけ れんしゅう できるぞ！",
  zukan = "つくった りょうりや しょうごうを みられるぞ！",
}

function Menu.new(app)
  local self = setmetatable({ app = app, t = 0, sel = 1 }, Menu)
  self.chef = Chef.new()
  self.chef:set("explain")
  self.buttons = {
    { id = "cook", x = 20, y = 14, w = 280, h = 56, label = "りょうり", color = { 1.0, 0.62, 0.35 }, size = 22 },
    { id = "practice", x = 20, y = 78, w = 136, h = 56, label = "れんしゅう", color = { 0.55, 0.85, 0.50 }, size = 18 },
    { id = "zukan", x = 164, y = 78, w = 136, h = 56, label = "ずかん", color = { 0.55, 0.75, 1.0 }, size = 18 },
  }
  self.bgmBtn = { id = "bgm", x = 20, y = 182, w = 136, h = 44, size = 14 }
  self.seBtn = { id = "se", x = 164, y = 182, w = 136, h = 44, size = 14 }
  self.line = "なにを するかな？"
  app.audio.playBgm("menu")
  return self
end

function Menu:choose(id)
  local app = self.app
  app.audio.play("select")
  if id == "cook" then app.scenes:go("recipe_select", {})
  elseif id == "practice" then app.scenes:go("practice", {})
  elseif id == "zukan" then app.scenes:go("collection", {})
  elseif id == "bgm" then
    app.save.settings.bgm = not app.save.settings.bgm
    app.audio.applySettings()
    if app.save.settings.bgm then app.audio.playBgm("menu") end
    Save.write(app.save)
  elseif id == "se" then
    app.save.settings.se = not app.save.settings.se
    Save.write(app.save)
    app.audio.play("select")
  end
end

function Menu:pressed(x, y)
  for i, b in ipairs(self.buttons) do
    if UI.hit(b, x, y) then self.sel = i; self:choose(b.id); return end
  end
  if UI.hit(self.bgmBtn, x, y) then self:choose("bgm") end
  if UI.hit(self.seBtn, x, y) then self:choose("se") end
end

function Menu:button(b)
  if b == "down" or b == "right" then self.sel = self.sel % 3 + 1; self.app.audio.play("select")
  elseif b == "up" or b == "left" then self.sel = (self.sel + 1) % 3 + 1; self.app.audio.play("select")
  elseif b == "a" then self:choose(self.buttons[self.sel].id)
  elseif b == "b" then self.app.scenes:go("title", {}) end
end

function Menu:update(dt)
  self.t = self.t + dt
  self.chef:update(dt)
  self.line = HELP[self.buttons[self.sel].id]
end

function Menu:drawTop()
  Stage.topBackground(self.t)
  Stage.header("りょうりマスター", "メニュー")
  Stage.chefWithBubble(self.chef, self.line, { by = 40, bh = 64 })
  local r = self.app.save.recipes.omurice
  if r and r.plays > 0 then
    A.rect(150, 124, 240, 70, { 1, 1, 1 }, 12)
    UI.text("オムライス さいこう " .. r.best .. "てん", 150, 132, 16, UI.INK, "center", 240)
    UI.text("つくった かず " .. r.plays .. "回", 150, 158, 14, UI.INK, "center", 240)
  end
end

function Menu:drawBottom()
  A.tiles(0, 0, 320, 240)
  for i, b in ipairs(self.buttons) do
    UI.button(b, false)
    if i == self.sel then
      love.graphics.setColor(1, 1, 1, 0.5 + 0.4 * math.sin(self.t * 6))
      love.graphics.setLineWidth(3)
      love.graphics.rectangle("line", b.x - 4, b.y - 4, b.w + 8, b.h + 8, 12, 12)
      love.graphics.setLineWidth(1)
    end
  end
  R.drawItem("furaipan", 60, 42, 0.9)
  R.drawItem("tamago", 266, 42, 0.9)
  UI.text("せってい", 0, 156, 14, UI.INK, "center", 320, true)
  local s = self.app.save.settings
  self.bgmBtn.label = "BGM " .. (s.bgm and "ON" or "OFF")
  self.bgmBtn.color = s.bgm and UI.YELLOW or UI.GRAY
  self.seBtn.label = "こうかおん " .. (s.se and "ON" or "OFF")
  self.seBtn.color = s.se and UI.YELLOW or UI.GRAY
  UI.button(self.bgmBtn)
  UI.button(self.seBtn)
end

return Menu
