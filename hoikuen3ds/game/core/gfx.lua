-- 画像（アトラス・背景）の読み込みと描画。
-- ドット絵がぼやけないよう、拡大は最近傍補間（nearest）にする。
-- 画像が読めなくてもゲームは止めない（その絵を描かないだけ。理由は G.errors に残して画面に出す）。
--
-- 3DS の LÖVE Potion 3.0.2 は PNG を読めず、t3x 形式だけを読める
-- （3DS 版の画像読み込みは T3XHandler だけ）。そこで tools/build.sh が
-- assets/img/*.png を tex3ds で *.t3x に変換して入れ、3DS では .t3x を読む。
-- PC のプレビュー・テストでは .png を読む。
local G = {}
G.errors = {}
G.atlas = nil
G.quads = {}
G.info = nil
G.bg = nil
G.bgId = nil
G.faceQuads = {}
G.loadCount = 0 -- テスト用：画像を読み込んだ回数

-- 拡張子なしの名前から、その機種で読める画像ファイルを選ぶ
function G.imagePaths(base)
  base = base:gsub("%.png$", ""):gsub("%.t3x$", "")
  if love._console then return { base .. ".t3x", base .. ".png" } end
  return { base .. ".png" }
end

local function newImage(base)
  G.loadCount = G.loadCount + 1
  local lastErr
  for _, path in ipairs(G.imagePaths(base)) do
    local ok, img = pcall(love.graphics.newImage, path)
    if ok and img then
      pcall(function() img:setFilter("nearest", "nearest") end)
      return img
    end
    lastErr = tostring(img)
  end
  if #G.errors < 4 then G.errors[#G.errors + 1] = base .. ": " .. tostring(lastErr) end
  return nil
end

function G.init()
  if love.graphics.setDefaultFilter then pcall(love.graphics.setDefaultFilter, "nearest", "nearest") end
  G.info = require("assets.atlas")
  G.atlas = newImage(G.info.image)
  G.quads = {}
  G.faceQuads = {}
  if G.atlas then
    for name, q in pairs(G.info.q) do
      G.quads[name] = love.graphics.newQuad(q[1], q[2], q[3], q[4], G.info.w, G.info.h)
    end
  end
  G.title = newImage("assets/img/title")
end

function G.has(name) return G.info.q[name] ~= nil end

function G.size(name)
  local q = G.info.q[name]
  if not q then return 0, 0 end
  return q[3], q[4]
end

-- 左上を指定して描く
function G.spr(name, x, y, sx, sy, r)
  local q = G.quads[name]
  if not q then return end
  love.graphics.draw(G.atlas, q, x, y, r or 0, sx or 1, sy or sx or 1)
end

-- 中心を指定して描く（flip で左右反転）
function G.sprC(name, cx, cy, scale, flip, r)
  local q = G.quads[name]
  if not q then return end
  local d = G.info.q[name]
  scale = scale or 1
  love.graphics.draw(G.atlas, q, cx, cy, r or 0, flip and -scale or scale, scale, d[3] / 2, d[4] / 2)
end

-- 足もと（下のまん中）を指定して描く。32x32 のキャラは 30 行目が足のうら
function G.sprFeet(name, x, y, scale, flip)
  local q = G.quads[name]
  if not q then return end
  local d = G.info.q[name]
  scale = scale or 1
  local foot = d[4] == 32 and 31 or d[4]
  love.graphics.draw(G.atlas, q, math.floor(x + 0.5), math.floor(y + 0.5), 0, flip and -scale or scale, scale, d[3] / 2, foot)
end

-- 子どもの顔だけ（一覧の小さなアイコン用）
function G.face(kidId, x, y, scale, expr)
  local name = "k_" .. kidId .. "_" .. (expr or "front0")
  local d = G.info.q[name]
  if not d or not G.atlas then return end
  local key = name
  local q = G.faceQuads[key]
  if not q then
    q = love.graphics.newQuad(d[1] + 4, d[2] + 1, 24, 20, G.info.w, G.info.h)
    G.faceQuads[key] = q
  end
  love.graphics.draw(G.atlas, q, x, y, 0, scale or 1, scale or 1)
end

-- ステージ背景：前のステージの画像は解放してから読み込む
function G.loadBg(id)
  if G.bgId == id and G.bg then return G.bg end
  G.releaseBg()
  G.bg = newImage("assets/img/bg_" .. id)
  G.bgId = id
  G.bgQuads = {}
  return G.bg
end

function G.releaseBg()
  if G.bg and G.bg.release then pcall(function() G.bg:release() end) end
  G.bg = nil
  G.bgId = nil
  G.bgQuads = {}
end

function G.drawBg(x, y)
  if not G.bg then return end
  if not G.bgQuads.full then G.bgQuads.full = love.graphics.newQuad(0, 0, 400, 220, 512, 256) end
  love.graphics.draw(G.bg, G.bgQuads.full, x, y)
end

-- 背景の一部をキャラクターより手前に描き直す（机など）
function G.drawBgPart(x, y, w, h, ox, oy)
  if not G.bg then return end
  local key = x .. "," .. y .. "," .. w .. "," .. h
  local q = G.bgQuads[key]
  if not q then
    q = love.graphics.newQuad(x, y, w, h, 512, 256)
    G.bgQuads[key] = q
  end
  love.graphics.draw(G.bg, q, ox + x, oy + y)
end

function G.drawTitle(x, y, scale)
  if not G.title then return end
  if not G.titleQuad then G.titleQuad = love.graphics.newQuad(0, 0, 200, 120, 256, 128) end
  love.graphics.draw(G.title, G.titleQuad, x, y, 0, scale, scale)
end

return G
