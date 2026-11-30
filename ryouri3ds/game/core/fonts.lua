-- フォント管理。
-- 3DS では本体のシステムフォント "standard"（日本語を含む）を使う。
-- フォントは一度だけ作ってキャッシュする（毎フレーム作るとメモリを使い切るため）。
local F = {}
F.cache = {}
F.loader = nil -- PC プレビューで日本語 TTF を使うための差し替え口

local function make(size)
  if F.loader then
    local f = F.loader(size)
    if f then return f end
  end
  if love._console then
    local ok, f = pcall(love.graphics.newFont, "standard", size)
    if ok and f then return f end
  end
  local ok, f = pcall(love.graphics.newFont, size)
  if ok and f then return f end
  return love.graphics.getFont()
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
