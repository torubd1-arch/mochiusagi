-- ミニゲームの共通部品
local A = require("rendering.art")
local UI = require("rendering.ui")
local U = require("core.util")

local C = {}

-- ミニゲームの基本形。各モジュールはこれを元に作る。
function C.base(cfg, ctx)
  return { cfg = cfg, ctx = ctx, t = 0, done = false, timeLimit = cfg.time }
end

-- 先生に話してもらう（ctx が無いテストでも落ちないように）
function C.say(self, text, mood)
  if self.ctx and self.ctx.say then self.ctx.say(text, mood) end
end

function C.sound(self, name)
  if self.ctx and self.ctx.audio then self.ctx.audio.play(name) end
end

function C.fx(self)
  return self.ctx and self.ctx.fx
end

-- ===== 火力ボタン（左側に縦に3つ） =====
C.HEAT_LABELS = { "弱火", "中火", "強火" }
C.HEAT_COLORS = { { 1.0, 0.85, 0.45 }, { 1.0, 0.65, 0.30 }, { 1.0, 0.42, 0.30 } }

function C.heatButtons()
  local list = {}
  for i = 1, 3 do
    list[i] = { x = 4, y = 30 + (i - 1) * 56, w = 54, h = 50, label = C.HEAT_LABELS[i], color = C.HEAT_COLORS[i], size = 14, level = i }
  end
  return list
end

function C.drawHeatButtons(buttons, heat)
  for i, b in ipairs(buttons) do
    local sel = heat == i
    b.color = sel and C.HEAT_COLORS[i] or { 0.93, 0.90, 0.86 }
    -- ほのおのマーク（強いほど数が多い）を上に、文字を下に
    b.icon = function(cx, cy)
      for k = 1, i do
        local fx = cx + (k - (i + 1) / 2) * 11
        A.poly({ 1, 0.45, 0.15 }, { fx - 4.5, cy + 5, fx + 4.5, cy + 5, fx, cy - 7 - i }, 1.2)
      end
    end
    UI.button(b, sel)
  end
end

function C.hitHeat(buttons, x, y)
  for _, b in ipairs(buttons) do
    if UI.hit(b, x, y) then return b.level end
  end
  return nil
end

-- ===== コンロのほのお =====
function C.drawFlames(cx, cy, w, heat, t)
  if not heat or heat <= 0 then return end
  local g = love.graphics
  local n = 5
  for i = 1, n do
    local fx = cx - w / 2 + (i - 0.5) * w / n
    local h = (8 + heat * 7) * (0.8 + 0.2 * math.sin(t * 18 + i * 1.7))
    g.setColor(1, 0.45, 0.1, 0.95)
    g.polygon("fill", fx - 7, cy, fx + 7, cy, fx, cy - h)
    g.setColor(1, 0.85, 0.3, 0.95)
    g.polygon("fill", fx - 3.5, cy, fx + 3.5, cy, fx, cy - h * 0.55)
  end
end

-- ===== フライパン（上から見た図） =====
function C.drawPan(cx, cy, r, shake)
  shake = shake or 0
  cx = cx + shake
  A.line(cx + r * 0.75, cy + r * 0.55, cx + r * 1.25, cy + r * 1.05, { 0.25, 0.20, 0.18 }, 14)
  A.circle(cx, cy, r, { 0.32, 0.32, 0.36 }, 3)
  love.graphics.setColor(0.22, 0.22, 0.25)
  love.graphics.circle("fill", cx, cy, r * 0.88)
  love.graphics.setColor(1, 1, 1, 0.12)
  love.graphics.arc("fill", cx, cy, r * 0.86, -2.6, -1.6)
  return cx
end

-- ===== 円を描く動きの計測 =====
-- 中心からの角度の変化を積み上げ、回転数と角速度（rad/s）を求める
function C.stirTracker(cx, cy, minR)
  return { cx = cx, cy = cy, minR = minR or 12, last = nil, total = 0, omega = 0, active = false, sinceMove = 99 }
end

function C.stirPress(st, x, y)
  st.active = true
  st.last = nil
  if U.dist(x, y, st.cx, st.cy) >= st.minR then st.last = math.atan2(y - st.cy, x - st.cx) end
end

-- 返り値：今回の角度変化（rad, 符号つき）
function C.stirMove(st, x, y)
  if not st.active then return 0 end
  if U.dist(x, y, st.cx, st.cy) < st.minR then return 0 end
  local a = math.atan2(y - st.cy, x - st.cx)
  local d = 0
  if st.last then d = U.angleDiff(st.last, a) end
  st.last = a
  -- 1回で大きく飛んだ値はタッチの飛びとみなして捨てる
  if math.abs(d) > 2.0 then return 0 end
  st.total = st.total + math.abs(d)
  st.pending = (st.pending or 0) + math.abs(d)
  return d
end

function C.stirRelease(st)
  st.active = false
  st.last = nil
end

-- 毎フレーム呼ぶ：角速度をなめらかに更新する
function C.stirUpdate(st, dt)
  if dt <= 0 then return end
  local inst = (st.pending or 0) / dt
  st.pending = 0
  local k = math.min(1, dt * 6)
  st.omega = st.omega + (inst - st.omega) * k
  if inst > 0.5 then st.sinceMove = 0 else st.sinceMove = st.sinceMove + dt end
end

function C.turns(st) return st.total / (2 * math.pi) end

-- ===== 「できた！」ボタン =====
function C.doneButton(x, y, w, h, label)
  return { x = x, y = y, w = w, h = h, label = label or "できた！", color = UI.PINK, size = 16 }
end

-- お手本で使う指（タッチペンの先）
function C.drawPen(x, y)
  local g = love.graphics
  A.line(x + 4, y - 4, x + 26, y - 30, { 0.45, 0.55, 0.95 }, 6, 2)
  A.circle(x, y, 4, { 1, 1, 1 }, 2)
end

return C
