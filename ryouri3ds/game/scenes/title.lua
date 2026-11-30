-- タイトル画面
local A = require("rendering.art")
local UI = require("rendering.ui")
local Stage = require("rendering.stage")
local R = require("rendering.food_renderer")
local Chef = require("characters.chef")
local DS = require("core.dish_state")
local U = require("core.util")

local Title = {}
Title.__index = Title

local FALL = { "tamago", "tamanegi", "ketchup", "toriniku", "gohan", "furaipan" }

function Title.new(app)
  local self = setmetatable({ app = app, t = 0 }, Title)
  self.chef = Chef.new()
  self.chef:set("cheer")
  self.falling = {}
  for i = 1, 6 do
    self.falling[i] = { id = FALL[i], x = i * 46 - 6, y = (i * 83) % 240 - 20, vy = 30 + i * 6, rot = 0, vr = (i % 2 == 0 and 1 or -1) * 1.2 }
  end
  self.dish = DS.ideal(5)
  self.dish.ketchupArt = { { -30, -10, -20, -30, 0, -10, 20, -30, 30, -10, 0, 30, -30, -10 } }
  app.audio.playBgm("menu")
  return self
end

function Title:update(dt)
  self.t = self.t + dt
  self.chef:update(dt)
  if self.chef.moodT > 2.5 then self.chef:set(self.chef.mood == "cheer" and "success" or "cheer") end
  for _, f in ipairs(self.falling) do
    f.y = f.y + f.vy * dt
    f.rot = f.rot + f.vr * dt
    if f.y > 260 then f.y = -30; f.x = math.random(20, 300) end
  end
end

function Title:go()
  self.app.audio.play("correct")
  self.app.scenes:go("menu", {})
end

function Title:pressed() self:go() end
function Title:button(b) if b == "a" or b == "start" then self:go() end end

function Title:drawTop()
  Stage.topBackground(self.t)
  self.chef:draw(74, 232, 1.05)
  -- ロゴ
  local bounce = math.sin(self.t * 3) * 3
  love.graphics.push()
  love.graphics.translate(258, 82 + bounce)
  love.graphics.rotate(-0.05)
  A.rect(-128, -46, 256, 92, { 1.0, 0.55, 0.35 }, 20)
  A.rect(-120, -38, 240, 76, { 1.0, 0.86, 0.35 }, 16, 0)
  UI.text("りょうり", -120, -36, 26, UI.RED, "center", 240, UI.WHITE)
  UI.text("マスター", -120, 0, 32, UI.RED, "center", 240, UI.WHITE)
  love.graphics.pop()
  A.star(140, 40, 10, { 1, 0.85, 0.2 }, self.t)
  A.star(378, 128, 8, { 1, 0.85, 0.2 }, -self.t)
  R.drawOmurice(self.dish, 290, 180, 0.6, self.t)
end

function Title:drawBottom()
  A.tiles(0, 0, 320, 240)
  for _, f in ipairs(self.falling) do
    love.graphics.push(); love.graphics.translate(f.x, f.y); love.graphics.rotate(f.rot)
    R.drawItem(f.id, 0, 0, 1.2)
    love.graphics.pop()
  end
  local a = 0.6 + 0.4 * math.sin(self.t * 4)
  A.rect(40, 92, 240, 56, { 1, 1, 1 }, 16, nil, 0.95)
  UI.text("タッチして スタート！", 40, 108, 20, { 0.9, 0.3, 0.2, a }, "center", 240)
  UI.text("（Aボタン でも OK）", 0, 214, 12, UI.INK, "center", 320, true)
end

return Title
