-- 文字・ボタン・ふきだしなどの UI 部品
local A = require("rendering.art")
local fonts = require("core.fonts")
local U = require("core.util")

local UI = {}

UI.WHITE = { 1, 1, 1 }
UI.INK = { 0.27, 0.16, 0.12 }
UI.RED = { 0.95, 0.30, 0.25 }
UI.ORANGE = { 1.0, 0.62, 0.20 }
UI.YELLOW = { 1.0, 0.86, 0.25 }
UI.GREEN = { 0.40, 0.80, 0.35 }
UI.BLUE = { 0.35, 0.65, 0.95 }
UI.PINK = { 1.0, 0.55, 0.70 }
UI.GRAY = { 0.75, 0.72, 0.70 }

-- 文字（縁取りあり／なし）
function UI.text(str, x, y, size, color, align, width, outline)
  local g = love.graphics
  local f = fonts.get(size)
  g.setFont(f.font)
  local s = f.scale
  align = align or "left"
  str = tostring(str)
  -- 3DS では1つのフォントを拡大・縮小して使う（core/fonts.lua 参照）
  local function out(px, py)
    if width then
      if s == 1 then g.printf(str, px, py, width, align) else g.printf(str, px, py, width / s, align, 0, s, s) end
    else
      if s == 1 then g.print(str, px, py) else g.print(str, px, py, 0, s, s) end
    end
  end
  if outline then
    A.color(type(outline) == "table" and outline or UI.WHITE)
    local o = size >= 20 and 2 or 1
    out(x - o, y); out(x + o, y); out(x, y - o); out(x, y + o)
  end
  A.color(color or UI.INK)
  out(x, y)
end

-- 中央ぞろえの1行文字
function UI.center(str, cx, y, size, color, outline)
  UI.text(str, cx - 200, y, size, color, "center", 400, outline)
end

function UI.textHeight(size) return fonts.get(size):getHeight() end

-- ボタン： { x, y, w, h, label, color, size, enabled, icon = function(cx, cy) }
function UI.button(b, pressed)
  if b.hidden then return end
  local c = b.color or UI.YELLOW
  if b.enabled == false then c = UI.GRAY end
  local dy = pressed and 2 or 0
  -- かげ
  love.graphics.setColor(0, 0, 0, 0.18)
  love.graphics.rectangle("fill", b.x + 2, b.y + 4, b.w, b.h, 10, 10)
  A.rect(b.x, b.y + dy, b.w, b.h, c, 9)
  love.graphics.setColor(1, 1, 1, 0.35)
  love.graphics.rectangle("fill", b.x + 5, b.y + dy + 4, b.w - 10, math.max(3, b.h * 0.22), 5, 5)
  local size = b.size or 16
  if b.icon then
    b.icon(b.x + b.w / 2, b.y + dy + b.h / 2 - (b.label and 7 or 0))
    if b.label then
      UI.text(b.label, b.x, b.y + dy + b.h - size - 4, size, UI.INK, "center", b.w)
    end
  elseif b.label then
    local th = UI.textHeight(size)
    UI.text(b.label, b.x, b.y + dy + (b.h - th) / 2, size, b.textColor or UI.INK, "center", b.w)
  end
end

function UI.hit(b, x, y)
  if b.hidden or b.enabled == false then return false end
  return U.inRect(x, y, b)
end

-- ふきだし（tx, ty はしっぽの先）
function UI.bubble(str, x, y, w, h, tx, ty, size)
  local g = love.graphics
  if tx and ty then
    local bx = U.clamp(tx, x + 16, x + w - 16)
    local by = ty < y and y or y + h
    A.color(A.OUT)
    g.polygon("fill", bx - 11, by, bx + 11, by, tx, ty)
  end
  A.rect(x, y, w, h, UI.WHITE, 12)
  if tx and ty then
    local bx = U.clamp(tx, x + 16, x + w - 16)
    local by = ty < y and y + 3 or y + h - 3
    A.color(UI.WHITE)
    g.polygon("fill", bx - 8, by, bx + 8, by, tx + (bx - tx) * 0.15, ty + (by - ty) * 0.2)
  end
  size = size or 16
  local f = fonts.get(size)
  local _, lines = f:getWrap(str, w - 16)
  local th = #lines * f:getHeight()
  UI.text(str, x + 8, y + (h - th) / 2, size, UI.INK, "center", w - 16)
end

-- 残り時間のバー
function UI.timer(x, y, w, h, ratio, seconds)
  ratio = U.clamp(ratio, 0, 1)
  A.rect(x, y, w, h, { 0.95, 0.92, 0.88 }, h / 2)
  local c = ratio > 0.5 and UI.GREEN or (ratio > 0.25 and UI.ORANGE or UI.RED)
  if ratio > 0.02 then
    A.color(c)
    love.graphics.rectangle("fill", x + 2, y + 2, (w - 4) * ratio, h - 4, (h - 4) / 2, (h - 4) / 2)
  end
  if seconds then
    UI.text(tostring(math.ceil(seconds)) .. "びょう", x, y + (h - UI.textHeight(12)) / 2, 12, UI.INK, "center", w)
  end
end

-- 半透明の板
function UI.panel(x, y, w, h, c, alpha)
  A.rect(x, y, w, h, c or UI.WHITE, 10, nil, alpha)
end

function UI.dim(w, h, a)
  love.graphics.setColor(0, 0, 0, a or 0.45)
  love.graphics.rectangle("fill", 0, 0, w, h)
end

return UI
