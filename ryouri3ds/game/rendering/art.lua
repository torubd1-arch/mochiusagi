-- ポップなイラスト風の描画ヘルパー。
-- 輪郭線は「輪郭色で少し大きく塗ってから本体を塗る」方式で描く。
-- 重なった形の内側に線が出ず、線を引くより軽い。
local A = {}

A.OUT = { 0.27, 0.16, 0.12, 1 }   -- 輪郭（こげ茶）
A.LW = 2.5                          -- 輪郭の太さ

local g -- love.graphics（読み込み時に love が無いテスト環境でも落ちないように遅延取得）
local function G() g = g or love.graphics; return g end

function A.color(c, alpha)
  local gr = G()
  gr.setColor(c[1], c[2], c[3], (c[4] or 1) * (alpha or 1))
end

function A.circle(x, y, r, c, lw, alpha)
  local gr = G()
  lw = lw or A.LW
  if lw > 0 then A.color(A.OUT, alpha); gr.circle("fill", x, y, r + lw) end
  A.color(c, alpha); gr.circle("fill", x, y, r)
end

function A.ellipse(x, y, rx, ry, c, lw, alpha)
  local gr = G()
  lw = lw or A.LW
  if lw > 0 then A.color(A.OUT, alpha); gr.ellipse("fill", x, y, rx + lw, ry + lw) end
  A.color(c, alpha); gr.ellipse("fill", x, y, rx, ry)
end

function A.rect(x, y, w, h, c, r, lw, alpha)
  local gr = G()
  lw = lw or A.LW
  r = r or 0
  if lw > 0 then A.color(A.OUT, alpha); gr.rectangle("fill", x - lw, y - lw, w + lw * 2, h + lw * 2, r + lw, r + lw) end
  A.color(c, alpha); gr.rectangle("fill", x, y, w, h, r, r)
end

-- 太い線（端を丸くする）
function A.line(x1, y1, x2, y2, c, w, lw, alpha)
  local gr = G()
  lw = lw or A.LW
  if lw > 0 then
    A.color(A.OUT, alpha)
    gr.setLineWidth(w + lw * 2)
    gr.line(x1, y1, x2, y2)
    gr.circle("fill", x1, y1, w / 2 + lw); gr.circle("fill", x2, y2, w / 2 + lw)
  end
  A.color(c, alpha)
  gr.setLineWidth(w)
  gr.line(x1, y1, x2, y2)
  gr.circle("fill", x1, y1, w / 2); gr.circle("fill", x2, y2, w / 2)
  gr.setLineWidth(1)
end

function A.poly(c, pts, lw, alpha)
  local gr = G()
  lw = lw or A.LW
  if lw > 0 then
    A.color(A.OUT, alpha)
    gr.setLineWidth(lw * 2)
    gr.polygon("line", pts)
    gr.setLineWidth(1)
  end
  A.color(c, alpha)
  gr.polygon("fill", pts)
end

-- 星形（中心, 外半径, 内半径, 回転）
function A.starPoints(x, y, r1, r2, rot)
  local pts = {}
  for i = 0, 9 do
    local a = rot + i * math.pi / 5 - math.pi / 2
    local r = (i % 2 == 0) and r1 or r2
    pts[#pts + 1] = x + math.cos(a) * r
    pts[#pts + 1] = y + math.sin(a) * r
  end
  return pts
end

function A.star(x, y, r, c, rot, alpha, lw)
  local gr = G()
  local pts = A.starPoints(x, y, r, r * 0.45, rot or 0)
  -- 星は凹多角形なので、中心からの三角形に分けて塗る
  local function fillStar(p, col)
    A.color(col, alpha)
    for i = 1, 10 do
      local j = i % 10 + 1
      gr.polygon("fill", x, y, p[i * 2 - 1], p[i * 2], p[j * 2 - 1], p[j * 2])
    end
  end
  if (lw or 1) > 0 then fillStar(A.starPoints(x, y, r + 2.5, r * 0.45 + 2.5, rot or 0), A.OUT) end
  fillStar(pts, c)
end

function A.heart(x, y, s, c, alpha)
  A.circle(x - s * 0.5, y - s * 0.2, s * 0.55, c, nil, alpha)
  A.circle(x + s * 0.5, y - s * 0.2, s * 0.55, c, nil, alpha)
  local gr = G()
  A.color(A.OUT, alpha)
  gr.polygon("fill", x - s * 1.12, y - s * 0.05, x + s * 1.12, y - s * 0.05, x, y + s * 1.15)
  A.color(c, alpha)
  gr.polygon("fill", x - s * 1.0, y - s * 0.05, x + s * 1.0, y - s * 0.05, x, y + s * 0.98)
  gr.circle("fill", x - s * 0.5, y - s * 0.2, s * 0.55)
  gr.circle("fill", x + s * 0.5, y - s * 0.2, s * 0.55)
end

-- 光のハイライト（つやを出す）
function A.shine(x, y, rx, ry, alpha)
  local gr = G()
  gr.setColor(1, 1, 1, 0.55 * (alpha or 1))
  gr.ellipse("fill", x, y, rx, ry)
end

-- 背景のキッチン（上画面・下画面共通の壁と床）
function A.kitchenWall(w, h, t)
  local gr = G()
  gr.setColor(1.0, 0.93, 0.78); gr.rectangle("fill", 0, 0, w, h)
  -- 水玉の壁紙（初代3DSでも軽いよう、数をおさえる）
  gr.setColor(1.0, 0.86, 0.66)
  for yy = 0, h, 44 do
    for xx = ((yy / 44) % 2) * 22, w, 44 do gr.circle("fill", xx, yy, 6) end
  end
end

function A.tiles(x, y, w, h)
  local gr = G()
  gr.setColor(0.98, 0.98, 0.96); gr.rectangle("fill", x, y, w, h)
  gr.setColor(0.72, 0.86, 0.95)
  local s = 20
  for yy = 0, h / s do
    for xx = 0, w / s do
      if (xx + yy) % 2 == 0 then gr.rectangle("fill", x + xx * s, y + yy * s, s, s) end
    end
  end
end

-- 木のカウンター
function A.counter(x, y, w, h)
  local gr = G()
  gr.setColor(0.80, 0.55, 0.32); gr.rectangle("fill", x, y, w, h)
  gr.setColor(0.70, 0.46, 0.26)
  for i = 0, h, 9 do gr.rectangle("fill", x, y + i, w, 2) end
  gr.setColor(A.OUT); gr.rectangle("fill", x, y, w, 3)
end

return A
