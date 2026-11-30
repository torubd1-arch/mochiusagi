-- テスト専用の自動プレイヤー（通常プレイには含めない）
-- strategy: "perfect" / "idle" / "wrong" / "burn" / "shell" / "spill" / "scatter" / "splatter" / "art"
local Bot = {}
Bot.__index = Bot

local DT = 1 / 60
-- 火力ボタン（弱1・中2・強3）の中心の y
local function heatY(level) return 30 + (level - 1) * 56 + 25 end

function Bot.new(app, strategy, Input)
  return setmetatable({ app = app, s = strategy or "perfect", Input = Input, wait = 0, plan = nil, frames = 0 }, Bot)
end

-- 下画面の座標でタッチする（3DS と同じく変換なし）
function Bot:press(x, y) self.Input.pressRaw(x, y, true) end
function Bot:move(x, y) self.Input.moveRaw(x, y, true) end
function Bot:release(x, y) self.Input.releaseRaw(x, y, true) end
function Bot:tap(x, y) self:press(x, y); self:release(x, y) end
function Bot:btn(b) self.Input.padButton(b) end

function Bot:want(kind)
  local s = self.s
  if type(s) == "table" then return s[kind] or s.default or "perfect" end
  return s
end

-- 1フレームぶんの操作をする
function Bot:step()
  self.frames = self.frames + 1
  local sc = self.app.scenes.current
  local name = self.app.scenes.currentName
  if self.wait > 0 then self.wait = self.wait - DT; return end
  if name ~= "cooking" then return end
  local ph = sc.phase
  if sc.overlay then return end
  if ph == "intro" or ph == "stepTitle" or ph == "explain" then
    self:btn("a"); self.wait = 0.1; self.plan = nil
    return
  end
  if ph == "reaction" then
    if sc.phaseT > 0.5 then self:btn("a"); self.plan = nil end
    return
  end
  if ph ~= "play" then return end
  local game = sc.game
  local mod = sc:current().cfg.module
  local f = self["play_" .. mod]
  if f then f(self, game, sc:current().cfg) end
end

-- 線をなぞる計画（フレームごとに1点ずつ動かす）
function Bot:runPlan()
  local p = self.plan
  if not p then return false end
  p.i = p.i + 1
  local pt = p.pts[p.i]
  if not pt then
    self:release(p.last[1], p.last[2])
    self.plan = nil
    self.wait = p.after or 0.1
    return true
  end
  if p.i == 1 then self:press(pt[1], pt[2]) else self:move(pt[1], pt[2]) end
  p.last = pt
  return true
end

function Bot:line(x0, y0, x1, y1, frames, after)
  local pts = {}
  for i = 0, frames do pts[#pts + 1] = { x0 + (x1 - x0) * i / frames, y0 + (y1 - y0) * i / frames } end
  self.plan = { pts = pts, i = 0, after = after }
end

function Bot:circle(cx, cy, r, omega, seconds)
  local pts = {}
  local n = math.floor(seconds / DT)
  for i = 0, n do
    local a = omega * i * DT
    pts[#pts + 1] = { cx + math.cos(a) * r, cy + math.sin(a) * r }
  end
  self.plan = { pts = pts, i = 0, after = 0.05 }
end

-- ===== ミニゲームごとの操作 =====
function Bot:play_select_ingredient(g, cfg)
  local mode = self:want("ingredient")
  for _, c in ipairs(g.cards) do
    if not c.picked and g.phase == "pick" then
      local ok = cfg.correct[c.id]
      if (mode == "wrong" and not ok) or (mode ~= "wrong" and ok) then
        self:tap(c.x + c.w / 2, c.y + c.h / 2)
        self.wait = 0.2
        return
      end
    end
  end
end

function Bot:play_select_tool(g, cfg)
  if g.phase ~= "pick" then return end
  local mode = self:want(cfg.category == "ingredient" and "egg" or "tool")
  for _, c in ipairs(g.cards) do
    local ok = c.id == cfg.correct
    if (mode == "wrong" and not ok) or (mode ~= "wrong" and ok) then
      self:tap(c.x + c.w / 2, c.y + c.h / 2)
      self.wait = 0.2
      return
    end
  end
end

function Bot:play_cutting(g)
  if self:want("cut") == "idle" then return end
  if self:runPlan() then return end
  if g.switchT then return end
  local gd = g:guides()[1]
  if gd then self:line(gd.x, 70, gd.x, 172, 14, 0.1) end
end

function Bot:play_frying(g)
  local mode = self:want("fry")
  if mode == "idle" then return end
  if self:runPlan() then return end
  if mode == "scatter" then
    if g.heat == 0 then self:tap(30, heatY(2)); return end
    self:circle(162, 116, 45, 45, 19)
    return
  end
  if g.ketchup < 0.55 then
    if not g.pouring then self:press(289, 190) end
    return
  elseif g.pouring then
    self:release(289, 190)
    return
  end
  if g.heat == 0 then self:tap(30, heatY(2)); return end
  if g.cook >= 1.02 and g.stir.total / (2 * math.pi) >= 8 then self:tap(160, 220); return end
  self:circle(162, 116, 45, 8, 2)
end

function Bot:play_cracking(g)
  local mode = self:want("crack")
  if mode == "idle" or g.anim then return end
  local target = mode == "shell" and 0.65 or 0.5
  if math.abs(g.pos - target) < 0.015 then self:btn("a") end
end

function Bot:play_mixing(g)
  local mode = self:want("mix")
  if mode == "idle" then return end
  if self:runPlan() then return end
  self:circle(160, 104, 50, mode == "splatter" and 40 or 10, 3)
end

function Bot:play_heating(g, cfg)
  local mode = self:want("heat")
  if mode == "idle" then return end
  if mode == "burn" then
    if g.heat ~= 3 then self:tap(30, heatY(3)) end
    return
  end
  if g.heat ~= 2 then self:tap(30, heatY(2)); return end
  if math.abs(g.cook - (cfg.ideal or 0.585)) < 0.02 then self:tap(289, 120) end
end

function Bot:play_wrapping(g)
  local mode = self:want("wrap")
  if mode == "idle" or mode == "spill" then return end
  if self:runPlan() then return end
  if mode == "burst" then
    if not g.doneL then self:line(70, 122, 240, 122, 40, 0.1) elseif not g.doneR then self:line(250, 122, 80, 122, 40, 0.1) end
    return
  end
  if not g.doneL then self:line(70, 122, 160, 122, 30, 0.1)
  elseif not g.doneR then self:line(250, 122, 160, 122, 30, 0.1) end
end

function Bot:play_plating(g)
  if self:want("plate") == "idle" then return end
  if self:runPlan() then return end
  if not g.placed then self:line(78, 120, 222, 128, 40, 0.2) end
end

function Bot:play_decorating(g)
  local mode = self:want("art")
  if mode ~= "none" and not self.drew then
    if self:runPlan() then return end
    self.drew = true
    self:line(130, 90, 190, 110, 20, 0.2)
    return
  end
  if self.plan and self:runPlan() then return end
  self:btn("a")
end

return Bot
