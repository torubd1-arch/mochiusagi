-- 画面サイズと座標変換（3DS 実機と PC プレビューの差をここに閉じ込める）
local P = {}

P.TOP_W, P.TOP_H = 400, 240
P.BOT_W, P.BOT_H = 320, 240

-- PC プレビューでは 400x480 のウィンドウに上画面と下画面を縦に並べる
P.PREVIEW_W, P.PREVIEW_H = 400, 480
P.BOT_OFFSET_X, P.BOT_OFFSET_Y = 40, 240

function P.isConsole()
  return love ~= nil and love._console ~= nil
end

-- 生のタッチ／マウス座標を下画面の座標へ変換する。
-- 3DS ではタッチ座標がそのまま下画面の座標になる。
-- 返り値の第3値は「下画面の中か」。
function P.toBottom(x, y, console)
  if console == nil then console = P.isConsole() end
  local bx, by = x, y
  if not console then
    bx, by = x - P.BOT_OFFSET_X, y - P.BOT_OFFSET_Y
  end
  local inside = bx >= 0 and bx < P.BOT_W and by >= 0 and by < P.BOT_H
  -- 画面外へのドラッグでも異常な値を渡さないよう丸める
  if bx < 0 then bx = 0 elseif bx > P.BOT_W - 1 then bx = P.BOT_W - 1 end
  if by < 0 then by = 0 elseif by > P.BOT_H - 1 then by = P.BOT_H - 1 end
  return bx, by, inside
end

-- いま描いている画面の左上が、実際の描画先のどこにあるか（PC プレビューで下画面をずらすため）
P.drawOffsetX, P.drawOffsetY = 0, 0

-- setScissor は座標変換を無視するので、画面のずらしをここで足す
function P.scissor(x, y, w, h)
  if x == nil then love.graphics.setScissor(); return end
  love.graphics.setScissor(math.floor(x + P.drawOffsetX), math.floor(y + P.drawOffsetY), math.max(1, math.floor(w)), math.max(1, math.floor(h)))
end

-- 下画面の座標を生のウィンドウ座標へ戻す（テストとプレビュー用）
function P.fromBottom(bx, by, console)
  if console == nil then console = P.isConsole() end
  if console then return bx, by end
  return bx + P.BOT_OFFSET_X, by + P.BOT_OFFSET_Y
end

return P
