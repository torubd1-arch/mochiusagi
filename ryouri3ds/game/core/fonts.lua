-- フォント管理。
--
-- 3DS（LÖVE Potion 3.0.2）では、newFont("standard", size) を呼ぶたびに
-- 本体の日本語フォント（約3MB）が linear メモリへ2回ずつコピーされる。
-- 大きさの数だけフォントを作るとメモリが足りなくなり、本体が
-- 「An exception occurred（data abort）」で止まる（memcpy の書き込み先が NULL になる）。
--
-- そこで 3DS では、起動時に LÖVE Potion が作っている既定フォント（13）を1つだけ使い、
-- 大きさは描くときの拡大・縮小で変える。本体フォントはどの大きさでも
-- 同じ文字画像を拡大・縮小して描くので、見た目はほぼ変わらない。
--
-- F.get(size) は次の形の表を返す（すべての大きさで共通の使い方）：
--   font  … setFont に渡す本物のフォント
--   scale … print / printf に渡す拡大率
--   getHeight() / getWidth(s) / getWrap(s, w) … 拡大後の大きさで答える
local F = {}
F.cache = {}
F.loader = nil -- PC プレビューで日本語 TTF を使うための差し替え口
F.CONSOLE_BASE_SIZE = 13 -- LÖVE Potion の既定フォントの大きさ

local Sized = {}
Sized.__index = Sized

function Sized:getHeight() return self.font:getHeight() * self.scale end
function Sized:getWidth(s) return self.font:getWidth(s) * self.scale end
function Sized:getWrap(s, w)
  local width, lines = self.font:getWrap(s, w / self.scale)
  return width * self.scale, lines
end

local function sized(font, scale)
  return setmetatable({ font = font, scale = scale }, Sized)
end

local consoleBase = nil

local function make(size)
  if F.loader then
    local f = F.loader(size)
    if f then return sized(f, 1) end
  end
  if love._console then
    -- 新しいフォントは作らない（メモリ不足でクラッシュするため）
    if not consoleBase then consoleBase = love.graphics.getFont() end
    return sized(consoleBase, size / F.CONSOLE_BASE_SIZE)
  end
  local ok, f = pcall(love.graphics.newFont, size)
  if ok and f then return sized(f, 1) end
  return sized(love.graphics.getFont(), 1)
end

function F.get(size)
  size = size or 14
  local f = F.cache[size]
  if not f then
    f = make(size)
    F.cache[size] = f
  end
  return f
end

return F
