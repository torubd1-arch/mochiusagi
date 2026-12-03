-- わくわく！ほいくえん 〜ドタバタせんせいの1日〜
-- LÖVE Potion 3.x（ニンテンドー3DS）用。
-- PC の LÖVE でも上下画面を縦に並べて動くよう分岐を入れてある（PC での起動は未確認）。
local platform = require("core.platform")
local Input = require("core.input")
local SM = require("core.scene_manager")
local Save = require("core.save")
local Audio = require("core.audio")
local G = require("core.gfx")

local app = {}
_G.APP = app -- テスト・プレビューから中身を見るため

function app.init()
  app.save = Save.load()
  app.audio = Audio
  Audio.init(app.save.settings)
  G.init()
  app.scenes = SM.new(app)
  for _, name in ipairs({ "title", "howto", "stage", "result", "ranking" }) do
    app.scenes:register(name, require("scenes." .. name))
  end
  Input.setTarget(app.scenes)
  app.scenes:go("title", {})
  app.scenes:applyPending()
end

function love.load()
  math.randomseed(os.time())
  for _ = 1, 3 do math.random() end
  if platform.isConsole() and love.graphics.set3D then pcall(love.graphics.set3D, false) end
  love.graphics.setBackgroundColor(1.0, 0.95, 0.86)
  app.init()
end

function love.update(dt)
  -- 一時的な処理落ちや HOME メニュー復帰で時間が飛ばないように上限をつける
  -- （時間はすべて dt で進めるので、30FPS でも 60FPS でも同じ速さで遊べる）
  if dt > 0.1 then dt = 0.1 end
  if dt < 0 then dt = 0 end
  app.scenes:update(dt)
  if app.afterUpdate then app.afterUpdate(dt) end
end

function love.draw(screen)
  local g = love.graphics
  if platform.isConsole() then
    platform.drawOffsetX, platform.drawOffsetY = 0, 0
    if screen == "bottom" then
      app.scenes:drawBottom()
    elseif screen ~= "right" then
      app.scenes:drawTop()
    end
  else
    -- PC：上画面 400x240 の下に、下画面 320x240 を中央寄せで並べる
    platform.drawOffsetX, platform.drawOffsetY = 0, 0
    g.setScissor(0, 0, platform.TOP_W, platform.TOP_H)
    app.scenes:drawTop()
    g.setScissor()
    g.setColor(0.15, 0.15, 0.18)
    g.rectangle("fill", 0, platform.TOP_H, platform.PREVIEW_W, platform.BOT_H)
    platform.drawOffsetX, platform.drawOffsetY = platform.BOT_OFFSET_X, platform.BOT_OFFSET_Y
    g.push()
    g.translate(platform.BOT_OFFSET_X, platform.BOT_OFFSET_Y)
    g.setScissor(platform.BOT_OFFSET_X, platform.BOT_OFFSET_Y, platform.BOT_W, platform.BOT_H)
    app.scenes:drawBottom()
    g.setScissor()
    g.pop()
    platform.drawOffsetX, platform.drawOffsetY = 0, 0
  end
  if #G.errors > 0 and screen ~= "bottom" and screen ~= "right" then
    -- 画像が読めなかったとき、何も映らないままにせず理由を出す
    g.setColor(0.6, 0, 0, 0.85)
    g.rectangle("fill", 0, 0, 400, 14 + #G.errors * 14)
    g.setColor(1, 1, 1, 1)
    for i, e in ipairs(G.errors) do pcall(g.print, "IMAGE ERROR " .. e, 4, 2 + (i - 1) * 14) end
  end
  g.setColor(1, 1, 1, 1)
end

-- ===== 入力 =====
function love.touchpressed(id, x, y) if platform.isConsole() then Input.pressRaw(x, y, true) end end
function love.touchmoved(id, x, y) if platform.isConsole() then Input.moveRaw(x, y, true) end end
function love.touchreleased(id, x, y) if platform.isConsole() then Input.releaseRaw(x, y, true) end end

function love.mousepressed(x, y, b) if not platform.isConsole() and b == 1 then Input.pressRaw(x, y, false) end end
function love.mousemoved(x, y) if not platform.isConsole() then Input.moveRaw(x, y, false) end end
function love.mousereleased(x, y, b) if not platform.isConsole() and b == 1 then Input.releaseRaw(x, y, false) end end

function love.gamepadpressed(joystick, button) Input.padButton(button) end
function love.keypressed(key) if not platform.isConsole() then Input.key(key) end end

-- アプリが中断されたら（HOME メニューなど）ドラッグを解除し、プレイ中なら一時停止する
function love.focus(f)
  if not f then
    Input.cancel()
    local sc = app.scenes and app.scenes.current
    if sc and sc.setPause and app.scenes.currentName == "stage" then sc:setPause(true) end
  end
end
