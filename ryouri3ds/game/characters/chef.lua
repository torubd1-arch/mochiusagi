-- 先生キャラクター「シェフまる」
-- まるい体・大きな白いコック帽・赤いスカーフ・くるんとしたひげ。
-- 表情と動きは mood で切り替える。すべて図形で描くオリジナル素材。
local A = require("rendering.art")
local U = require("core.util")

local Chef = {}
Chef.__index = Chef

Chef.MOODS = {
  normal = true,   -- 通常：笑顔
  explain = true,  -- 説明：指を立てる
  cheer = true,    -- 応援：両手を上げる
  success = true,  -- 成功：拍手・ジャンプ
  surprise = true, -- 驚き：目を大きく見開く
  confused = true, -- 困惑：首をかしげる
  fail = true,     -- 大失敗：帽子が飛ぶ
  eat = true,      -- 試食：スプーンで食べる
  delight = true,  -- 大満足：目が輝き、飛び上がる
  thumbs = true,   -- 親指を立てる
  dizzy = true,    -- 衝撃：目がぐるぐる・耳からけむり・後ろへ転がる
}

local SKIN = { 1.0, 0.84, 0.68 }
local CHEEK = { 1.0, 0.55, 0.55 }
local WHITE = { 1, 1, 1 }
local COAT = { 0.98, 0.98, 1.0 }
local RED = { 0.92, 0.22, 0.20 }
local BROWN = { 0.45, 0.27, 0.15 }
local GOLD = { 1.0, 0.85, 0.2 }

function Chef.new()
  return setmetatable({ mood = "normal", t = 0, moodT = 0, blink = 0, nextBlink = 2.5, smoke = {} }, Chef)
end

function Chef:set(mood)
  if not Chef.MOODS[mood] then mood = "normal" end
  if mood ~= self.mood then
    self.mood = mood
    self.moodT = 0
  end
end

function Chef:update(dt)
  self.t = self.t + dt
  self.moodT = self.moodT + dt
  self.nextBlink = self.nextBlink - dt
  if self.nextBlink <= 0 then
    self.blink = 0.12
    self.nextBlink = 2 + math.random() * 2.5
  end
  if self.blink > 0 then self.blink = self.blink - dt end
  -- 耳から出るけむり
  if self.mood == "dizzy" then
    if #self.smoke < 8 and math.random() < dt * 10 then
      local side = math.random() < 0.5 and -1 or 1
      self.smoke[#self.smoke + 1] = { x = side * 28, y = -84, vx = side * 18, vy = -26, t = 0 }
    end
  end
  local keep = {}
  for _, s in ipairs(self.smoke) do
    s.t = s.t + dt; s.x = s.x + s.vx * dt; s.y = s.y + s.vy * dt
    if s.t < 1 then keep[#keep + 1] = s end
  end
  self.smoke = keep
end

-- 腕：肩から手まで白い袖、先に手
local function arm(sx, sy, hx, hy)
  A.line(sx, sy, hx, hy, COAT, 9)
  A.circle(hx, hy, 7, SKIN)
end

local function finger(hx, hy)
  A.ellipse(hx + 1, hy - 10, 3, 7, SKIN, 2)
  A.circle(hx, hy, 7, SKIN)
end

function Chef:drawHat(x, y)
  -- 帽子のふくらみ（雲形）＋バンド
  local g = love.graphics
  A.color(A.OUT)
  g.circle("fill", x - 15, y - 14, 15); g.circle("fill", x + 15, y - 14, 15); g.circle("fill", x, y - 24, 18)
  g.rectangle("fill", x - 22, y - 12, 44, 20, 4, 4)
  A.color(WHITE)
  g.circle("fill", x - 15, y - 14, 12.5); g.circle("fill", x + 15, y - 14, 12.5); g.circle("fill", x, y - 24, 15.5)
  g.rectangle("fill", x - 19.5, y - 10, 39, 15.5, 3, 3)
  g.setColor(0.86, 0.88, 0.95)
  g.rectangle("fill", x - 19.5, y - 1, 39, 6.5)
  g.setColor(1, 1, 1, 0.9)
  g.circle("fill", x - 5, y - 30, 4)
end

function Chef:drawFace(mood, mt)
  local g = love.graphics
  local blink = self.blink > 0 and (mood == "normal" or mood == "explain" or mood == "cheer" or mood == "thumbs")
  -- 目
  if mood == "surprise" then
    A.circle(-10, -88, 7.5, WHITE, 2); A.circle(10, -88, 7.5, WHITE, 2)
    A.color(A.OUT); g.circle("fill", -10, -88, 3); g.circle("fill", 10, -88, 3)
  elseif mood == "delight" then
    local r = 7 + math.sin(mt * 12) * 1.2
    A.star(-10, -88, r, GOLD, mt * 2); A.star(10, -88, r, GOLD, -mt * 2)
  elseif mood == "dizzy" then
    A.color(A.OUT); g.setLineWidth(2)
    for _, ex in ipairs({ -10, 10 }) do
      local pts = {}
      for i = 0, 18 do
        local a = i * 0.7 + mt * 8 * (ex < 0 and 1 or -1)
        local r = 0.4 * i
        pts[#pts + 1] = ex + math.cos(a) * r; pts[#pts + 1] = -88 + math.sin(a) * r
      end
      g.line(pts)
    end
    g.setLineWidth(1)
  elseif mood == "fail" then
    A.color(A.OUT); g.setLineWidth(2.5)
    g.line(-15, -93, -6, -84); g.line(-15, -84, -6, -93)
    g.line(6, -93, 15, -84); g.line(6, -84, 15, -93)
    g.setLineWidth(1)
  elseif mood == "success" or mood == "eat" and (mt % 0.6) < 0.3 then
    -- にっこり閉じた目（∩）
    A.color(A.OUT); g.setLineWidth(2.5)
    g.arc("line", "open", -10, -86, 5, math.pi, 2 * math.pi)
    g.arc("line", "open", 10, -86, 5, math.pi, 2 * math.pi)
    g.setLineWidth(1)
  elseif blink then
    A.color(A.OUT); g.rectangle("fill", -14, -88, 8, 2); g.rectangle("fill", 6, -88, 8, 2)
  else
    A.color(A.OUT); g.ellipse("fill", -10, -88, 3.2, 4.5); g.ellipse("fill", 10, -88, 3.2, 4.5)
    g.setColor(1, 1, 1); g.circle("fill", -9, -90, 1.2); g.circle("fill", 11, -90, 1.2)
  end
  -- まゆ
  A.color(BROWN)
  if mood == "confused" then
    g.polygon("fill", -16, -99, -4, -97, -4, -95, -16, -96)
    g.polygon("fill", 4, -101, 16, -97, 16, -95, 4, -98)
  elseif mood == "surprise" or mood == "fail" or mood == "dizzy" then
    g.rectangle("fill", -15, -102, 10, 2.5); g.rectangle("fill", 5, -102, 10, 2.5)
  end
  -- ほっぺ
  g.setColor(CHEEK[1], CHEEK[2], CHEEK[3], 0.6)
  g.circle("fill", -18, -79, 5); g.circle("fill", 18, -79, 5)
  -- はな
  A.circle(0, -81, 4, { 1.0, 0.68, 0.55 }, 1.5)
  -- 口
  if mood == "surprise" or mood == "fail" then
    A.ellipse(0, -68, 5, 6.5, { 0.55, 0.12, 0.12 }, 2)
  elseif mood == "dizzy" then
    A.color(A.OUT); g.setLineWidth(2)
    g.line(-8, -68, -4, -71, 0, -68, 4, -71, 8, -68)
    g.setLineWidth(1)
  elseif mood == "confused" then
    A.color(A.OUT); g.setLineWidth(2.5); g.line(-6, -69, 6, -71); g.setLineWidth(1)
  elseif mood == "eat" then
    local open = (mt % 0.6) < 0.3
    if open then A.ellipse(0, -69, 7, 3, { 0.55, 0.12, 0.12 }, 2)
    else A.ellipse(0, -70, 6, 5.5, { 0.55, 0.12, 0.12 }, 2) end
  else
    -- 大きな笑顔
    A.color(A.OUT)
    g.arc("fill", 0, -73, 9, 0, math.pi)
    g.setColor(0.85, 0.25, 0.25)
    g.arc("fill", 0, -73, 7, 0, math.pi)
    g.setColor(1, 0.55, 0.55)
    g.ellipse("fill", 0, -68, 3.5, 1.8)
  end
  -- ひげ（くるん）
  local wig = (mood == "eat") and math.sin(mt * 20) * 1 or 0
  A.ellipse(-7, -76 + wig, 7, 3, BROWN, 1.5); A.ellipse(7, -76 + wig, 7, 3, BROWN, 1.5)
  A.circle(-14, -78 + wig, 2.5, BROWN, 1.2); A.circle(14, -78 + wig, 2.5, BROWN, 1.2)
end

-- x, y は足もとの中心
function Chef:draw(x, y, s)
  local g = love.graphics
  s = s or 1
  local mood, mt, t = self.mood, self.moodT, self.t
  local jump, tilt, roll, squash = 0, 0, 0, 1
  local bob = math.sin(t * 3) * 1.5

  if mood == "success" then jump = math.abs(math.sin(mt * 7)) * 14
  elseif mood == "delight" then jump = math.abs(math.sin(mt * 6)) * 26
  elseif mood == "cheer" then jump = math.abs(math.sin(mt * 5)) * 5
  elseif mood == "surprise" then jump = mt < 0.25 and math.sin(mt / 0.25 * math.pi) * 16 or 0
  elseif mood == "fail" then squash = 1 + math.sin(mt * 18) * 0.04 * math.max(0, 1 - mt)
  elseif mood == "confused" then tilt = math.min(mt * 3, 1) * 0.28
  elseif mood == "dizzy" then
    -- 後ろへころんと転がって、また起きあがる
    local k = mt % 2.4
    if k < 1.0 then roll = U.easeOutQuad(k) * 1.3 elseif k < 1.6 then roll = 1.3 else roll = 1.3 * (1 - U.easeInOut((k - 1.6) / 0.8)) end
  end

  -- かげ
  g.setColor(0, 0, 0, 0.15)
  g.ellipse("fill", x, y, 36 * s * (1 - jump / 80), 6 * s)

  g.push()
  g.translate(x, y - jump * s)
  g.scale(s, s * squash)
  g.rotate(roll)

  -- 足
  A.ellipse(-14, -4, 10, 6, BROWN); A.ellipse(14, -4, 10, 6, BROWN)

  -- 腕（体の後ろ側に来るものは先に描く）
  local lsx, lsy, rsx, rsy = -28, -46, 28, -46
  local lh, rh
  if mood == "explain" then
    lh = { -38, -22 + bob }; rh = { 38, -84 + math.sin(mt * 4) * 2 }
  elseif mood == "cheer" or mood == "delight" then
    local w = math.sin(mt * 10) * 6
    lh = { -44 + w, -92 }; rh = { 44 - w, -92 }
  elseif mood == "success" then
    local c = math.abs(math.sin(mt * 12)) * 12
    lh = { -6 - c, -54 }; rh = { 6 + c, -54 }
  elseif mood == "surprise" then
    lh = { -40, -72 }; rh = { 40, -72 }
  elseif mood == "confused" then
    lh = { -38, -22 }; rh = { 12, -66 }
  elseif mood == "fail" then
    lh = { -48, -70 + math.sin(mt * 16) * 6 }; rh = { 48, -70 - math.sin(mt * 16) * 6 }
  elseif mood == "eat" then
    local k = (mt % 1.2) / 1.2
    local up = k < 0.5 and U.easeInOut(k * 2) or 1 - U.easeInOut((k - 0.5) * 2)
    lh = { -34, -36 }; rh = { U.lerp(36, 10, up), U.lerp(-40, -68, up) }
  elseif mood == "thumbs" then
    lh = { -38, -22 + bob }; rh = { 40, -64 }
  elseif mood == "dizzy" then
    lh = { -46, -60 + math.sin(mt * 9) * 8 }; rh = { 46, -60 + math.cos(mt * 9) * 8 }
  else
    lh = { -38, -22 + bob }; rh = { 38, -22 - bob }
  end

  -- 体（まるいコックコート）
  A.ellipse(0, -36, 36, 33, COAT)
  g.setColor(0.86, 0.88, 0.95)
  g.ellipse("fill", 10, -26, 20, 18)
  A.circle(-7, -36, 3, { 0.85, 0.85, 0.9 }, 1.5); A.circle(-7, -22, 3, { 0.85, 0.85, 0.9 }, 1.5)
  A.circle(7, -36, 3, { 0.85, 0.85, 0.9 }, 1.5); A.circle(7, -22, 3, { 0.85, 0.85, 0.9 }, 1.5)

  -- 頭（首をかしげるときは頭だけ回す）
  g.push()
  g.translate(0, -62)
  g.rotate(tilt)
  g.translate(0, 62)
  -- スカーフ
  A.ellipse(0, -62, 24, 7, RED)
  A.poly(RED, { -3, -60, 3, -60, 10, -46, -10, -46 })
  A.circle(0, -58, 4.5, RED, 1.5)
  -- 顔
  A.circle(0, -84, 27, SKIN)
  self:drawFace(mood, mt)
  -- 帽子（大失敗・衝撃のときは吹き飛ぶ）
  if mood == "fail" or mood == "dizzy" then
    local k = math.min(mt / 0.9, 1)
    local hx = U.lerp(0, 50, k)
    local hy = -112 - math.sin(k * math.pi) * 60 - k * 20
    g.push(); g.translate(hx, hy); g.rotate(k * 5); g.translate(-hx, -hy)
    self:drawHat(hx, hy)
    g.pop()
    -- 汗
    A.ellipse(-30, -100 + (mt * 30) % 20, 3, 5, { 0.6, 0.85, 1 }, 1.5)
    A.ellipse(31, -96 + (mt * 26) % 20, 3, 5, { 0.6, 0.85, 1 }, 1.5)
  else
    self:drawHat(0, -112)
  end
  if mood == "confused" then
    local UI = require("rendering.ui")
    UI.text("？", 28, -140 - math.sin(mt * 4) * 3, 22, { 0.35, 0.55, 0.95 }, nil, nil, true)
  end
  -- けむり
  for _, sm in ipairs(self.smoke) do
    g.setColor(0.55, 0.55, 0.55, 0.8 * (1 - sm.t))
    g.circle("fill", sm.x, sm.y, 4 + sm.t * 8)
  end
  g.pop()

  -- 手（体の前）
  arm(lsx, lsy, lh[1], lh[2])
  if mood == "explain" then
    A.line(rsx, rsy, rh[1], rh[2], COAT, 9)
    finger(rh[1], rh[2])
  elseif mood == "thumbs" then
    A.line(rsx, rsy, rh[1], rh[2], COAT, 9)
    A.ellipse(rh[1] - 1, rh[2] - 11, 3.5, 7, SKIN, 2)
    A.circle(rh[1], rh[2], 8, SKIN)
  else
    arm(rsx, rsy, rh[1], rh[2])
  end
  if mood == "eat" then
    -- スプーン
    A.line(rh[1] + 2, rh[2] + 2, rh[1] + 14, rh[2] + 14, { 0.8, 0.82, 0.86 }, 3, 1.5)
    A.ellipse(rh[1] - 1, rh[2] - 1, 5, 4, { 0.85, 0.87, 0.9 }, 1.5)
  end

  g.pop()

  -- 大満足：まわりにきらきら
  if mood == "delight" then
    for i = 1, 5 do
      local a = t * 2 + i * 1.256
      local r = 62 + math.sin(t * 5 + i) * 6
      A.star(x + math.cos(a) * r * s, y - 70 * s - jump * s + math.sin(a) * r * 0.7 * s, 6 * s, GOLD, t * 3)
    end
  end
end

return Chef
