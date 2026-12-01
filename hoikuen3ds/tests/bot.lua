-- テスト・プレビュー専用の自動プレイヤー（ゲーム本体には含めない）
-- strategy:
--   perfect … いちばん急ぐ要求へ歩いて行き、ミニゲームを正しく解く
--   idle    … 何もしない（すべて時間切れ）
--   abort   … ミニゲームを1回 B でやめてから、もう一度やって解く
--   wrong   … まちがいを1回してから解く（さがしもの・なかなおり・ドラッグ）
local P = require("player")
local C = require("config")
local U = require("core.util")

local Bot = {}
Bot.__index = Bot

local DT = 1 / 60
local CELL = 8

function Bot.new(app, strategy, Input)
  return setmetatable({ app = app, s = strategy or "perfect", Input = Input, plan = {}, wait = 0, frames = 0, aborted = {}, wronged = {} }, Bot)
end

function Bot:press(x, y) self.Input.pressRaw(x, y, true) end
function Bot:move(x, y) self.Input.moveRaw(x, y, true) end
function Bot:release(x, y) self.Input.releaseRaw(x, y, true) end
function Bot:btn(b) self.Input.padButton(b) end

-- ===== 経路さがし（8ドットのマス目で幅優先） =====
local function bfs(layout, sx, sy, goalFn)
  local w = layout.walk
  local cols = math.floor((w[3] - w[1]) / CELL)
  local rows = math.floor((w[4] - w[2]) / CELL)
  local function center(c, r) return w[1] + (c + 0.5) * CELL, w[2] + (r + 0.5) * CELL end
  local sc = U.clamp(math.floor((sx - w[1]) / CELL), 0, cols - 1)
  local sr = U.clamp(math.floor((sy - w[2]) / CELL), 0, rows - 1)
  local prev = {}
  local key = function(c, r) return r * 1000 + c end
  local q = { { sc, sr } }
  prev[key(sc, sr)] = false
  local head = 1
  while head <= #q do
    local c, r = q[head][1], q[head][2]
    head = head + 1
    local x, y = center(c, r)
    if goalFn(x, y) then
      local path = {}
      local k = key(c, r)
      while k do
        local cc, rr = k % 1000, math.floor(k / 1000)
        table.insert(path, 1, { center(cc, rr) })
        k = prev[k]
      end
      return path
    end
    for _, d in ipairs({ { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 } }) do
      local nc, nr = c + d[1], r + d[2]
      if nc >= 0 and nr >= 0 and nc < cols and nr < rows and prev[key(nc, nr)] == nil then
        local nx, ny = center(nc, nr)
        if not P.blocked(layout, nx, ny, 7, 4) then
          prev[key(nc, nr)] = key(c, r)
          q[#q + 1] = { nc, nr }
        end
      end
    end
  end
  return nil
end

local function reqPoints(r)
  local pts = {}
  if r.spot then pts[#pts + 1] = { r.spot.x, r.spot.y } end
  if r.kid then pts[#pts + 1] = { r.kid.x, r.kid.y } end
  if r.partner then pts[#pts + 1] = { r.partner.x, r.partner.y } end
  return pts
end

-- ===== マップでの行動 =====
function Bot:walk(sc)
  local ev = sc.events
  local best = nil
  for _, r in ipairs(ev:active()) do
    if ev:canCare(r) and (not best or r.left < best.left) then best = r end
  end
  self.Input.fakeAxis = { 0, 0 }
  if not best then return end
  if sc.target then
    self.Input.fakeAxis = { 0, 0 }
    self:btn("a")
    return
  end
  local pl = sc.player
  if not self.path or self.pathReq ~= best or (self.repath or 0) <= 0 then
    local pts = reqPoints(best)
    self.path = bfs(sc.layout, pl.x, pl.y, function(x, y)
      for _, p in ipairs(pts) do
        if U.dist(x, y, p[1], p[2]) < C.REACH - 8 then return true end
      end
      return false
    end)
    self.pathReq = best
    self.repath = 0.5
  end
  self.repath = (self.repath or 0) - DT
  local path = self.path
  if not path then return end
  while #path > 0 and U.dist(pl.x, pl.y, path[1][1], path[1][2]) < 3 do table.remove(path, 1) end
  local p = path[1]
  if not p then return end
  local dx, dy = p[1] - pl.x, p[2] - pl.y
  local d = math.sqrt(dx * dx + dy * dy)
  if d > 0 then self.Input.fakeAxis = { dx / d, dy / d } end
end

-- ===== ミニゲームの解きかた =====
local function addRub(plan, pts)
  if #pts == 0 then return end
  plan[#plan + 1] = { "press", pts[1][1], pts[1][2] }
  for i = 2, #pts do plan[#plan + 1] = { "move", pts[i][1], pts[i][2] } end
  plan[#plan + 1] = { "release", pts[#pts][1], pts[#pts][2] }
end

local function dirtPlan(plan, dirt)
  local pts = {}
  for _, c in ipairs(dirt.cells) do
    if c.amount > 0 then
      pts[#pts + 1] = { c.x - 6, c.y }
      pts[#pts + 1] = { c.x + 6, c.y }
      pts[#pts + 1] = { c.x - 6, c.y + 2 }
      if #pts > 60 then break end
    end
  end
  addRub(plan, pts)
end

function Bot:planFor(mg)
  local plan = {}
  local mod = mg.req.def.mg
  local s = self.s
  if s == "abort" and not self.aborted[mg.req.id] then
    self.aborted[mg.req.id] = true
    plan[#plan + 1] = { "wait", 0.3 }
    plan[#plan + 1] = { "btn", "b" }
    return plan
  end
  local wrongOnce = (s == "wrong") and not self.wronged[mg.req.id]
  if mod == "nade" then
    local pts = {}
    for i = 0, 90 do
      local k = (i % 24) / 24
      local x = 160 + (k < 0.5 and (-60 + k * 2 * 120) or (60 - (k - 0.5) * 2 * 120))
      pts[#pts + 1] = { x, mg.cy }
    end
    addRub(plan, pts)
  elseif mod == "drag" then
    if wrongOnce then
      self.wronged[mg.req.id] = true
      for _, it in ipairs(mg.items) do
        if not it.placed and (it.wrong or not it.to) then
          local t = mg.targets[1]
          addRub(plan, { { it.x, it.y }, { (it.x + t.x + t.w / 2) / 2, it.y }, { t.x + t.w / 2, t.y + t.h / 2 } })
          return plan
        end
      end
    end
    for _, it in ipairs(mg.items) do
      if not it.placed and it.to then
        for _, t in ipairs(mg.targets) do
          if (t.key == it.to or t.group == it.to) and not (t.cap and (t.count or 0) >= t.cap) then
            local tx, ty = t.x + t.w / 2, t.y + t.h / 2
            local pts = { { it.x, it.y } }
            for k = 1, 6 do pts[#pts + 1] = { it.x + (tx - it.x) * k / 6, it.y + (ty - it.y) * k / 6 } end
            addRub(plan, pts)
            return plan
          end
        end
      end
    end
  elseif mod == "wipe" then
    dirtPlan(plan, mg.dirt)
  elseif mod == "rhythm" then
    plan[#plan + 1] = { "rhythm" }
  elseif mod == "search" then
    for _, o in ipairs(mg.options) do
      if wrongOnce and not o.ok and not o.wrong then
        self.wronged[mg.req.id] = true
        plan[#plan + 1] = { "tap", o.x, o.y }
        return plan
      end
    end
    for _, o in ipairs(mg.options) do
      if o.ok then plan[#plan + 1] = { "tap", o.x, o.y } end
    end
  elseif mod == "nakanaori" then
    for _, b in ipairs(mg.buttons) do
      if wrongOnce and not b.ok and b.enabled ~= false then
        self.wronged[mg.req.id] = true
        plan[#plan + 1] = { "tap", b.x + b.w / 2, b.y + b.h / 2 }
        plan[#plan + 1] = { "wait", 0.3 }
        return plan
      end
    end
    for _, b in ipairs(mg.buttons) do
      if b.ok then plan[#plan + 1] = { "tap", b.x + b.w / 2, b.y + b.h / 2 }; break end
    end
  elseif mod == "aid" then
    if mg.step == 1 then
      dirtPlan(plan, mg.dirt)
    else
      local b = mg.band
      local pts = { { b.x, b.y } }
      for k = 1, 6 do pts[#pts + 1] = { b.x + (170 - b.x) * k / 6, b.y + (138 - b.y) * k / 6 } end
      addRub(plan, pts)
    end
  elseif mod == "wash" then
    if mg.step == 2 and not mg.water then
      plan[#plan + 1] = { "tap", mg.faucet.x, mg.faucet.y }
    else
      local pts = {}
      for i = 0, 50 do pts[#pts + 1] = { 160 + ((i % 2 == 0) and -50 or 50), 156 + (i % 3) * 4 } end
      addRub(plan, pts)
    end
  end
  plan[#plan + 1] = { "wait", 0.05 }
  return plan
end

function Bot:solve(sc)
  local mg = sc.mg
  self.Input.fakeAxis = { 0, 0 }
  if mg.clearT then return end
  if #self.plan == 0 or self.planMg ~= mg then
    self.plan = self:planFor(mg)
    self.planMg = mg
  end
  local a = table.remove(self.plan, 1)
  if not a then return end
  if a[1] == "press" then self:press(a[2], a[3])
  elseif a[1] == "move" then self:move(a[2], a[3])
  elseif a[1] == "release" then self:release(a[2], a[3])
  elseif a[1] == "tap" then self:press(a[2], a[3]); self:release(a[2], a[3])
  elseif a[1] == "btn" then self:btn(a[2])
  elseif a[1] == "wait" then
    if a[2] > DT then table.insert(self.plan, 1, { "wait", a[2] - DT }) end
  elseif a[1] == "rhythm" then
    for _, n in ipairs(mg.notes) do
      if n.state == "fly" and math.abs(n.t - mg.beat) < 0.05 then self:press(n.x, n.y); self:release(n.x, n.y) end
    end
    if not mg.clearT then table.insert(self.plan, 1, { "rhythm" }) end
  end
end

-- 1フレームぶんの操作
function Bot:step()
  self.frames = self.frames + 1
  local name = self.app.scenes.currentName
  local sc = self.app.scenes.current
  if self.wait > 0 then self.wait = self.wait - DT; return end
  if name == "title" then
    self:btn("a"); self.wait = 0.2
  elseif name == "howto" then
    self:btn("start"); self.wait = 0.2
  elseif name == "stage" then
    if sc.paused then return end
    if sc.phase == "intro" then
      if sc.phaseT > 0.7 then self:btn("a") end
    elseif sc.phase == "finish" then
      self.Input.fakeAxis = { 0, 0 }
      if sc.phaseT > 1.3 then self:btn("a"); self.wait = 0.2 end
    elseif self.s == "idle" then
      self.Input.fakeAxis = { 0, 0 }
    elseif sc.mg then
      self:solve(sc)
    else
      self.plan = {}
      self:walk(sc)
    end
  elseif name == "result" then
    self.Input.fakeAxis = nil
  end
end

return Bot
