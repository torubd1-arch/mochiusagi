-- 文字・パネル・ボタン・ゲージ・ふきだしなどの画面部品
local fonts = require("core.fonts")
local G = require("core.gfx")
local U = require("core.util")
local C = require("config")

local UI = {}

UI.WHITE = { 1, 1, 1 }
UI.INK = { 0.24, 0.14, 0.18 }
UI.RED = { 0.95, 0.3, 0.3 }
UI.ORANGE = { 1.0, 0.6, 0.2 }
UI.YELLOW = { 1.0, 0.84, 0.25 }
UI.GREEN = { 0.36, 0.78, 0.34 }
UI.BLUE = { 0.35, 0.62, 0.95 }
UI.PINK = { 1.0, 0.55, 0.7 }
UI.GRAY = { 0.74, 0.72, 0.74 }
UI.CREAM = { 1.0, 0.97, 0.9 }

function UI.color(c, a)
  love.graphics.setColor(c[1], c[2], c[3], a or c[4] or 1)
end

-- 文字（縁取りあり／なし）。3DS では1つのフォントを拡大・縮小して使う（core/fonts.lua 参照）
function UI.text(str, x, y, size, color, align, width, outline, alpha)
  local g = love.graphics
  local f = fonts.get(size)
  g.setFont(f.font)
  local s = f.scale
  align = align or "left"
  str = tostring(str)
  local function out(px, py)
    if width then
      if s == 1 then g.printf(str, px, py, width, align) else g.printf(str, px, py, width / s, align, 0, s, s) end
    else
      if s == 1 then g.print(str, px, py) else g.print(str, px, py, 0, s, s) end
    end
  end
  if outline then
    UI.color(type(outline) == "table" and outline or UI.WHITE, alpha)
    local o = size >= 18 and 2 or 1
    out(x - o, y); out(x + o, y); out(x, y - o); out(x, y + o)
    if size >= 18 then out(x - o, y - o); out(x + o, y + o); out(x + o, y - o); out(x - o, y + o) end
  end
  UI.color(color or UI.INK, alpha)
  out(x, y)
  g.setColor(1, 1, 1, 1)
end

function UI.center(str, cx, y, size, color, outline, alpha)
  UI.text(str, cx - 200, y, size, color, "center", 400, outline, alpha)
end

function UI.width(str, size) return fonts.get(size):getWidth(tostring(str)) end
function UI.height(size) return fonts.get(size):getHeight() end

-- 角の丸いパネル
function UI.panel(x, y, w, h, fill, border, r)
  local g = love.graphics
  r = r or 6
  g.setColor(0, 0, 0, 0.15)
  g.rectangle("fill", x + 2, y + 3, w, h, r, r)
  UI.color(fill or UI.CREAM)
  g.rectangle("fill", x, y, w, h, r, r)
  if border ~= false then
    UI.color(border or { 0.55, 0.36, 0.3 })
    g.setLineWidth(2)
    g.rectangle("line", x, y, w, h, r, r)
    g.setLineWidth(1)
  end
  g.setColor(1, 1, 1, 1)
end

-- ボタン：{ x, y, w, h, label, color, size, enabled, icon, selected }
function UI.button(b, pressed)
  if b.hidden then return end
  local g = love.graphics
  local c = b.color or UI.YELLOW
  if b.enabled == false then c = UI.GRAY end
  local dy = pressed and 2 or 0
  g.setColor(0, 0, 0, 0.2)
  g.rectangle("fill", b.x + 2, b.y + 4, b.w, b.h, 9, 9)
  UI.color(c)
  g.rectangle("fill", b.x, b.y + dy, b.w, b.h, 9, 9)
  g.setColor(1, 1, 1, 0.35)
  g.rectangle("fill", b.x + 5, b.y + dy + 3, b.w - 10, math.max(3, b.h * 0.2), 5, 5)
  if b.selected then
    UI.color(UI.RED)
    g.setLineWidth(3)
    g.rectangle("line", b.x - 2, b.y + dy - 2, b.w + 4, b.h + 4, 10, 10)
    g.setLineWidth(1)
  else
    UI.color({ 0.45, 0.3, 0.25 }, 0.8)
    g.setLineWidth(2)
    g.rectangle("line", b.x, b.y + dy, b.w, b.h, 9, 9)
    g.setLineWidth(1)
  end
  local size = b.size or 14
  local th = UI.height(size)
  if b.icon then
    local iw = G.size(b.icon)
    local scale = b.iconScale or 1
    local tw = b.label and UI.width(b.label, size) or 0
    local total = iw * scale + (b.label and (tw + 4) or 0)
    local ix = b.x + (b.w - total) / 2
    G.sprC(b.icon, ix + iw * scale / 2, b.y + dy + b.h / 2, scale)
    if b.label then UI.text(b.label, ix + iw * scale + 4, b.y + dy + (b.h - th) / 2, size, b.textColor or UI.INK) end
  elseif b.label then
    UI.text(b.label, b.x, b.y + dy + (b.h - th) / 2, size, b.textColor or UI.INK, "center", b.w)
  end
  g.setColor(1, 1, 1, 1)
end

function UI.hit(b, x, y, pad)
  if b.hidden or b.enabled == false then return false end
  pad = pad or 0
  return x >= b.x - pad and x <= b.x + b.w + pad and y >= b.y - pad and y <= b.y + b.h + pad
end

-- 緊急度の色とアイコン
function UI.urgencyColor(frac)
  if frac > C.URGENCY_YELLOW then return UI.GREEN end
  if frac > C.URGENCY_RED then return UI.YELLOW end
  return UI.RED
end

function UI.urgencyIcon(frac)
  if frac > C.URGENCY_YELLOW then return "u_ok" end
  if frac > C.URGENCY_RED then return "u_warn" end
  return "u_alert"
end

-- 横長のゲージ
function UI.gauge(x, y, w, h, frac, color, back)
  local g = love.graphics
  frac = U.clamp(frac, 0, 1)
  UI.color(back or { 0.3, 0.22, 0.25 }, 0.85)
  g.rectangle("fill", x - 1, y - 1, w + 2, h + 2, 2, 2)
  UI.color({ 1, 1, 1 }, 0.9)
  g.rectangle("fill", x, y, w, h)
  UI.color(color)
  if frac > 0 then g.rectangle("fill", x, y, math.max(1, w * frac), h) end
  g.setColor(1, 1, 1, 0.45)
  if frac > 0 then g.rectangle("fill", x, y, math.max(1, w * frac), math.max(1, math.floor(h / 3))) end
  g.setColor(1, 1, 1, 1)
end

-- 上画面のふきだし（cx, by はしっぽの先）
function UI.mapBubble(text, icon, cx, by, frac, highlight, t)
  local g = love.graphics
  local size = 10
  local tw = UI.width(text, size)
  local w = math.floor(tw + 26)
  local h = 22
  local x = math.floor(U.clamp(cx - w / 2, 2, 398 - w))
  local y = math.floor(by - h - 9)
  if y < 22 then y = 22 end
  local col = UI.urgencyColor(frac)
  -- 赤のときは少しふるえる
  if frac <= C.URGENCY_RED then x = x + ((math.floor(t * 20) % 2 == 0) and 1 or -1) end
  g.setColor(0, 0, 0, 0.18)
  g.rectangle("fill", x + 1, y + 2, w, h, 5, 5)
  UI.color(highlight and { 1, 1, 0.85 } or UI.WHITE)
  g.rectangle("fill", x, y, w, h, 5, 5)
  g.polygon("fill", cx - 4, y + h - 1, cx + 4, y + h - 1, cx, by)
  UI.color(col)
  g.setLineWidth(highlight and 2 or 1)
  g.rectangle("line", x, y, w, h, 5, 5)
  g.setLineWidth(1)
  g.setColor(1, 1, 1, 1)
  G.sprC(icon, x + 10, y + 9, 0.85)
  UI.text(text, x + 19, y + 2, size, UI.INK)
  -- 残り時間ゲージ
  UI.color({ 0.85, 0.82, 0.8 })
  g.rectangle("fill", x + 3, y + h - 5, w - 6, 3)
  UI.color(col)
  g.rectangle("fill", x + 3, y + h - 5, math.max(0, (w - 6) * U.clamp(frac, 0, 1)), 3)
  g.setColor(1, 1, 1, 1)
  G.sprC(UI.urgencyIcon(frac), x + w - 1, y + 1, 0.9)
end

-- 星（難易度）
function UI.stars(n, x, y, scale)
  for i = 1, 5 do
    if i <= n then love.graphics.setColor(1, 1, 1, 1) else love.graphics.setColor(0.3, 0.3, 0.3, 0.5) end
    G.sprC("fx_star", x + (i - 1) * 12 * (scale or 1), y, scale or 1)
  end
  love.graphics.setColor(1, 1, 1, 1)
end

return UI
