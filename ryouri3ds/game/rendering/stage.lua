-- 上画面の共通レイアウト（キッチンの背景・先生・ふきだし）
local A = require("rendering.art")
local UI = require("rendering.ui")

local S = {}

function S.topBackground(t)
  A.kitchenWall(400, 240, t)
  -- 窓
  A.rect(150, 18, 110, 70, { 0.70, 0.88, 1.0 }, 6)
  love.graphics.setColor(1, 1, 1, 0.8)
  love.graphics.circle("fill", 180 + math.sin((t or 0) * 0.3) * 10, 44, 9)
  love.graphics.circle("fill", 192 + math.sin((t or 0) * 0.3) * 10, 42, 11)
  A.color(A.OUT); love.graphics.rectangle("fill", 203, 18, 3, 70); love.graphics.rectangle("fill", 150, 52, 110, 3)
  -- 棚とおなべ
  A.rect(290, 60, 100, 8, { 0.80, 0.55, 0.32 }, 2)
  A.rect(300, 38, 30, 22, { 0.95, 0.45, 0.40 }, 5, 2)
  A.rect(340, 30, 22, 30, { 0.50, 0.75, 0.95 }, 5, 2)
  A.counter(0, 200, 400, 40)
end

-- 先生とふきだし（上画面の左下に先生、右にふきだし）
function S.chefWithBubble(chef, text, opts)
  opts = opts or {}
  local cx, cy = opts.x or 72, opts.y or 232
  chef:draw(cx, cy, opts.scale or 1)
  if text and text ~= "" then
    local bx, by, bw, bh = opts.bx or 140, opts.by or 34, opts.bw or 250, opts.bh or 74
    UI.bubble(text, bx, by, bw, bh, cx + 44, cy - 110, opts.size or 16)
  end
end

function S.header(title, right)
  A.rect(-6, -6, 412, 30, { 1.0, 0.55, 0.35 }, 8)
  UI.text(title, 8, 4, 16, UI.WHITE, "left", nil, { 0.55, 0.2, 0.1 })
  if right then UI.text(right, 200, 6, 14, UI.WHITE, "right", 192, { 0.55, 0.2, 0.1 }) end
end

-- 下画面の画面外ボタンでよく使う背景
function S.bottomBackground()
  A.tiles(0, 0, 320, 240)
end

return S
