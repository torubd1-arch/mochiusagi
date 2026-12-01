-- ステージのシーン（1ステージ分）。
-- 上画面：園の見下ろしマップ・HUD、下画面：おねがい一覧 か ミニゲーム。
-- phase：intro（タイトル表示）→ play → finish（ステージの結果）
local C = require("config")
local G = require("core.gfx")
local U = require("core.util")
local UI = require("ui")
local Input = require("core.input")
local Stages = require("stages")
local Kids = require("children")
local Player = require("player")
local Events = require("events")
local FX = require("effects")
local MG = require("minigames.common")

local S = {}
S.__index = S

local MAP_Y = 20 -- マップの上のはし（上は HUD）

function S.new(app, params)
  local self = setmetatable({}, S)
  self.app = app
  self.run = params.run
  self.index = params.index or 1
  self.def = Stages.list[self.index]
  self.cfg = self.def.cfg
  self.layout = self.def.layout
  self.rand = params.rand or math.random
  G.loadBg(self.def.id)
  self.fx = FX.new()
  self.fx.rand = self.rand
  self.kids = Kids.new(self.def, self.fx, self.rand)
  local ps = self.def.playerStart
  self.player = Player.new(self.layout, ps[1], ps[2])
  self.run:beginStage(self.index)
  self.run.score:setStage(self.def.no)
  self.events = Events.new({
    stage = self.def, kids = self.kids, score = self.run.score, rand = self.rand, player = self.player,
    idBase = 0, onEvent = function(name, data) self:onEvent(name, data) end,
  })
  self.phase = "intro"
  self.phaseT = 0
  self.time = 0       -- プレイ中の経過時間（一時停止中は進まない）
  self.t = 0          -- 演出用の時間
  self.mg = nil
  self.careReq = nil
  self.paused = false
  self.pauseSel = 1
  self.banner = nil
  self.shakeT = 0
  self.target = nil
  self.stageStats = { ok = 0, ng = 0, startScore = self.run.score.total }
  if self.layout.spots.toybox and self.def.id == "s2" then
    local tb = self.layout.spots.toybox
    self.toybox = { x = tb[1], y = tb[2], flipped = false }
  end
  self.pauseButtons = {
    { x = 70, y = 86, w = 180, h = 34, label = "つづける", size = 15, color = UI.YELLOW, action = "resume" },
    { x = 70, y = 130, w = 180, h = 30, label = "このステージを やりなおす", size = 12, color = { 0.8, 0.9, 1 }, action = "retry" },
    { x = 70, y = 170, w = 180, h = 30, label = "タイトルへ もどる", size = 12, color = { 0.92, 0.88, 0.92 }, action = "title" },
  }
  self.app.audio.playBgm(self.def.bgm)
  Input.cancel()
  return self
end

function S:exit()
  self.app.audio.pauseAll(false)
end

-- ===== イベントからの知らせ =====
function S:onEvent(name, data)
  local A = self.app.audio
  if name == "spawn" then
    A.play("request")
  elseif name == "urgency" then
    if data.urgency == 3 then A.play("urgent") end
  elseif name == "success" then
    local r, res = data.r, data.res
    self.stageStats.ok = self.stageStats.ok + 1
    local x, y = self:reqPos(r)
    if res then
      local txt = "+" .. res.points
      self.fx:popup(txt, x, y - 40, { 1, 0.45, 0.2 })
      if res.quick > 0 then self.fx:popup("はやい！", x, y - 54, { 0.3, 0.6, 1 }) end
      if res.combo == 3 or res.combo == 6 or res.combo == 10 or (res.combo > 10 and res.combo % 5 == 0) then
        self:showBanner(res.combo .. "れんぞく！ ×" .. string.format("%.1f", res.mult), "combo")
        A.play("combo")
        self.fx:confetti(0, 400, 0, 26)
      end
      if res.combo >= 3 then self.fx:stars(x, y - 30, 6) end
    end
    if r.spot then self.fx:sparkle(r.spot.x, r.spot.y, 5) end
  elseif name == "timeout" then
    self.stageStats.ng = self.stageStats.ng + 1
    local x, y = self:reqPos(data.r)
    self.fx:popup("じかんぎれ…", x, y - 40, { 0.45, 0.45, 0.6 })
    A.play("fail")
    if data.wasCare and self.careReq == data.r then self:closeMg() end
  elseif name == "happening" then
    self:showBanner(data.def.title, "happening")
    self.shakeT = 1.0
    A.play("happening")
    A.playBgm("happening")
    for _, k in ipairs(self.kids.list) do k.jumpT = 0.5 end
    if self.toybox and data.def.id == "toybox" then
      self.toybox.flipped = true
      self.fx:puff(self.toybox.x, self.toybox.y - 10, 4)
      self.fx:stars(self.toybox.x, self.toybox.y - 10, 8)
    end
  elseif name == "happeningSolved" then
    self:showBanner("ハプニング かいけつ！ +" .. (data.points or 0), "solved")
    A.play("combo")
    self.fx:confetti(0, 400, 0, 40)
    if self.toybox then self.toybox.flipped = false end
    A.playBgm(self.def.bgm)
  elseif name == "happeningOver" then
    self:showBanner("ハプニング おしまい", "over")
    if self.toybox then self.toybox.flipped = false end
    A.playBgm(self.def.bgm)
  end
end

function S:showBanner(text, kind)
  self.banner = { text = text, kind = kind, t = 0, life = kind == "happening" and 2.2 or 1.6 }
end

function S:reqPos(r)
  if r.spot then return r.spot.x, r.spot.y end
  if r.kid then return r.kid.x, r.kid.y end
  return 200, 120
end

-- ===== お世話の対象 =====
function S:nearestTarget()
  local px, py = self.player.x, self.player.y
  local best, bd = nil, C.REACH
  for _, r in ipairs(self.events:active()) do
    if self.events:canCare(r) then
      local pts = {}
      if r.spot then pts[#pts + 1] = { r.spot.x, r.spot.y } end
      if r.kid then pts[#pts + 1] = { r.kid.x, r.kid.y } end
      if r.partner then pts[#pts + 1] = { r.partner.x, r.partner.y } end
      for _, p in ipairs(pts) do
        local d = U.dist(px, py, p[1], p[2])
        if d < bd then best, bd = r, d end
      end
    end
  end
  return best
end

function S:startCare(r)
  if self.mg or not self.events:startCare(r) then return false end
  self.careReq = r
  self.mg = MG.create(r, { audio = self.app.audio, rand = self.rand, stageId = self.def.id })
  self.app.audio.play("start")
  Input.cancel()
  -- 先生を相手のほうへ向ける
  local x, y = self:reqPos(r)
  local dx, dy = x - self.player.x, y - self.player.y
  if math.abs(dx) > math.abs(dy) then self.player.dir = dx < 0 and "left" or "right" else self.player.dir = dy < 0 and "up" or "down" end
  return true
end

function S:closeMg()
  self.mg = nil
  self.careReq = nil
  Input.cancel()
end

function S:updateMg(dt)
  local mg = self.mg
  if not mg then return end
  local r = self.careReq
  if not r or r.state ~= "care" then self:closeMg(); return end
  mg:update(dt)
  if mg.finished then
    if mg.result == "success" then
      self.events:complete(r)
    else
      self.events:abortCare(r)
      self.app.audio.play("cancel")
    end
    self:closeMg()
  end
end

-- ===== 更新 =====
function S:update(dt)
  self.t = self.t + dt
  if self.paused then return end -- 一時停止中は何も進めない
  self.phaseT = self.phaseT + dt
  self.shakeT = math.max(0, self.shakeT - dt)
  if self.banner then
    self.banner.t = self.banner.t + dt
    if self.banner.t >= self.banner.life then self.banner = nil end
  end
  self.fx:update(dt)
  if self.phase == "intro" then
    self.kids:update(dt)
    if self.phaseT >= 3.0 then self:startPlay() end
  elseif self.phase == "play" then
    self.time = self.time + dt
    if not self.mg then
      local ax, ay = Input.axis()
      self.player:update(dt, ax, ay)
    else
      self.player:update(dt, 0, 0)
    end
    self.kids:update(dt)
    self.events:update(dt)
    self:updateMg(dt)
    self.target = (not self.mg) and self:nearestTarget() or nil
    if self.time >= self.cfg.time then self:finish() end
  elseif self.phase == "finish" then
    self.kids:update(dt)
    if self.autoAdvance and self.phaseT > self.autoAdvance then self:next() end
  end
end

function S:startPlay()
  if self.phase ~= "intro" then return end
  self.phase = "play"
  self.phaseT = 0
  self.app.audio.play("start")
end

function S:finish()
  if self.phase == "finish" then return end
  self.phase = "finish"
  self.phaseT = 0
  if self.mg then self:closeMg() end
  self.events:finish()
  self.app.audio.play("stage_end")
  self.app.audio.playBgm(self.def.bgm == "nap" and "stage" or self.def.bgm)
  self.target = nil
  self.isLast = self.index >= #Stages.list
  if self.isLast then
    self.dayBonus = self.run.score:dayBonus()
    -- まだ残っている子も、みんな おうちへ
    for _, k in ipairs(self.kids.list) do
      if k.state ~= "gone" then k.req = nil; k.partnerReq = nil; k.react = { kind = "happy", t = 0, life = 1.0 }; k.leaveAfter = true end
    end
  end
  self.stageScore = self.run.score.stage[self.def.no] or 0
  local st = self.events.stats
  self.run.stageResults[self.index] = { ok = self.stageStats.ok, ng = self.stageStats.ng, score = self.stageScore, name = self.def.name,
    normal = st.normal, dropped = st.dropped }
  self.fx:confetti(0, 400, 0, 30)
end

function S:next()
  if self.phase ~= "finish" or self.leaving then return end
  self.leaving = true
  if self.isLast then
    G.releaseBg()
    self.app.scenes:go("result", { run = self.run })
  else
    self.app.scenes:go("stage", { run = self.run, index = self.index + 1, rand = self.rand })
  end
end

-- ===== 入力 =====
function S:setPause(p)
  if p == self.paused then return end
  if p and self.phase ~= "play" and self.phase ~= "intro" then return end
  self.paused = p
  self.pauseSel = 1
  self.app.audio.pauseAll(p)
  if p then Input.cancel() end
  self.app.audio.play("select")
end

function S:pauseAction(action)
  if action == "resume" then
    self:setPause(false)
  elseif action == "retry" then
    -- このステージの点を取り消して最初から
    self.app.audio.pauseAll(false)
    self.run:rollbackStage(self.index)
    self.app.scenes:go("stage", { run = self.run, index = self.index, rand = self.rand })
  elseif action == "title" then
    self.app.audio.pauseAll(false)
    G.releaseBg()
    self.app.scenes:go("title", {})
  end
end

function S:button(b)
  if self.paused then
    if b == "start" or b == "b" then self:setPause(false)
    elseif b == "up" then self.pauseSel = (self.pauseSel - 2) % #self.pauseButtons + 1
    elseif b == "down" then self.pauseSel = self.pauseSel % #self.pauseButtons + 1
    elseif b == "a" then self:pauseAction(self.pauseButtons[self.pauseSel].action) end
    return
  end
  if b == "start" then
    if self.phase == "play" or self.phase == "intro" then self:setPause(true) end
    return
  end
  if self.phase == "intro" then
    if b == "a" and self.phaseT > 0.6 then self:startPlay() end
    return
  end
  if self.phase == "finish" then
    if (b == "a" or b == "b") and self.phaseT > 1.2 then self:next() end
    return
  end
  if self.mg then
    self.mg:button(b)
    return
  end
  if b == "a" and self.target then self:startCare(self.target) end
end

function S:pressed(x, y)
  if self.paused then
    for i, btn in ipairs(self.pauseButtons) do
      if UI.hit(btn, x, y, 4) then self.pauseSel = i; self:pauseAction(btn.action); return end
    end
    return
  end
  if self.phase == "intro" and self.phaseT > 0.6 then self:startPlay(); return end
  if self.phase == "finish" and self.phaseT > 1.2 then self:next(); return end
  if self.mg then self.mg:pressed(x, y); return end
  -- 一覧の行をタッチすると、そのおねがいの場所を光らせる
  local rows = self:listRows()
  for i, r in ipairs(rows) do
    local ry = 30 + (i - 1) * 34
    if y >= ry and y < ry + 32 then r.flash = 1.0 end
  end
end

function S:moved(x, y) if self.mg and not self.paused then self.mg:moved(x, y) end end
function S:released(x, y) if self.mg and not self.paused then self.mg:released(x, y) end end

-- ===== 描画：上画面 =====
function S:clockText()
  local a, b = self.def.clock, self.def.clockEnd
  local m0 = a[1] * 60 + a[2]
  local m1 = b[1] * 60 + b[2]
  local m = math.floor(m0 + (m1 - m0) * U.clamp(self.time / self.cfg.time, 0, 1))
  return string.format("%d:%02d", math.floor(m / 60), m % 60)
end

function S:drawHud()
  local g = love.graphics
  UI.color({ 1, 0.78, 0.84 })
  g.rectangle("fill", 0, 0, 400, MAP_Y)
  UI.color({ 0.86, 0.5, 0.62 })
  g.rectangle("fill", 0, MAP_Y - 2, 400, 2)
  UI.text(self.def.no .. " " .. self.def.name, 4, 3, 11, UI.WHITE, nil, nil, { 0.7, 0.3, 0.45 })
  -- 時計
  local cx = 118
  UI.color(UI.WHITE)
  g.circle("fill", cx, 10, 7)
  UI.color({ 0.7, 0.3, 0.45 })
  g.circle("line", cx, 10, 7)
  local k = self.time / self.cfg.time
  g.line(cx, 10, cx + math.sin(k * 6.28) * 5, 10 - math.cos(k * 6.28) * 5)
  UI.text(self:clockText(), cx + 10, 3, 11, UI.INK)
  -- 残り時間
  local left = math.max(0, self.cfg.time - self.time)
  local frac = left / self.cfg.time
  UI.gauge(178, 6, 70, 7, frac, left <= 5 and UI.RED or (left <= 10 and UI.ORANGE or UI.GREEN))
  UI.text(string.format("%d", math.ceil(left)), 252, 3, 11, left <= 5 and UI.RED or UI.INK)
  -- 点数とコンボ
  local sc = self.run.score
  UI.text(sc.total .. "てん", 280, 3, 11, UI.INK, "right", 64)
  if sc.combo >= 2 then
    UI.text(sc.combo .. "コンボ", 346, 3, 10, sc.combo >= 3 and UI.RED or UI.INK, "right", 52)
  end
end

function S:drawSpot(r, ox, oy)
  local s = r.spot
  if not s.items then return end
  local offs = { { 0, 0 }, { -14, 4 }, { 13, 6 }, { -4, 10 } }
  for i, name in ipairs(s.items) do
    local o = offs[i] or { 0, 0 }
    if name == "o_puddle" then
      G.sprC(name, ox + s.x + o[1], oy + s.y + o[2])
    else
      G.sprC(name, ox + s.x + o[1], oy + s.y + o[2] - 4, 1, i == 2)
    end
  end
end

function S:drawMap(ox, oy)
  local g = love.graphics
  g.setColor(1, 1, 1, 1)
  G.drawBg(ox, oy)
  -- ふとん（おひるね）
  for _, k in ipairs(self.kids.list) do k:drawFuton(ox, oy) end
  -- おもちゃ箱
  if self.toybox then
    local tb = self.toybox
    if tb.flipped then
      G.sprC("o_toybox", ox + tb.x, oy + tb.y - 8, 1, false, 2.2)
    else
      G.sprC("o_toybox", ox + tb.x, oy + tb.y - 13, 1)
    end
  end
  -- 奥から順に（y が小さいものから）描く
  local list = {}
  -- 散らかったもの・こぼれた牛乳（机の上の牛乳は机より手前に描く）
  for _, r in ipairs(self.events.reqs) do
    if r.spot and (r.state == "wait" or r.state == "care") then
      list[#list + 1] = { y = r.spot.y + (r.def.spot == "spill" and 11 or -6), spot = r }
    end
  end
  for _, k in ipairs(self.kids.list) do
    if k.state ~= "gone" then
      local sy = k.y
      if k.state == "sleeping" and not k.awake then sy = k.y - 12 end
      list[#list + 1] = { y = sy, kid = k }
    end
  end
  list[#list + 1] = { y = self.player.y + 0.1, player = true }
  for _, f in ipairs(self.layout.fg or {}) do list[#list + 1] = { y = f[5], fg = f } end
  -- おむかえの人（かえりの時間）
  if self.def.id == "s6" then
    local d = self.layout.spots.door
    local n = 0
    for _, r in ipairs(self.events:active()) do
      if r.def.id == "handover" and r.kid then
        n = n + 1
        list[#list + 1] = { y = d[2] - 4, parent = r.kid.id, px = d[1] - 16 + (n - 1) * 30 }
      end
    end
    for _, k in ipairs(self.kids.list) do
      if k.state == "leaving" then
        n = n + 1
        list[#list + 1] = { y = d[2] - 4, parent = k.id, px = d[1] - 16 + (n - 1) * 30 }
      end
    end
  end
  table.sort(list, function(a, b) return a.y < b.y end)
  for _, e in ipairs(list) do
    if e.spot then
      g.setColor(1, 1, 1, 1)
      self:drawSpot(e.spot, ox, oy)
    elseif e.kid then
      e.kid:draw(ox, oy, self.t)
    elseif e.player then
      self.player:draw(ox, oy, self.t, self.mg ~= nil)
    elseif e.fg then
      local f = e.fg
      g.setColor(1, 1, 1, 1)
      G.drawBgPart(f[1], f[2], f[3], f[4], ox, oy)
    elseif e.parent then
      g.setColor(1, 1, 1, 1)
      G.sprFeet("p_" .. e.parent, ox + e.px, oy + e.y, 1)
      if math.floor(self.t * 3) % 2 == 0 then G.sprC("ic_hand", ox + e.px + 10, oy + e.y - 30, 0.8) end
    end
  end
  -- お世話できる相手の目じるし
  if self.target and self.phase == "play" then
    local x, y = self:reqPos(self.target)
    local bob = math.sin(self.t * 8) * 2
    UI.color({ 1, 0.4, 0.6 }, 0.8)
    g.setLineWidth(2)
    g.ellipse("line", ox + x, oy + y, 14, 5)
    g.setLineWidth(1)
    g.setColor(1, 1, 1, 1)
    local ty = (self.target.kid and not self.target.spot) and self.target.kid:headY() or y - 14
    G.sprC("arrow", ox + x, oy + ty - 30 + bob, 1)
    UI.text("A", ox + x + 8, oy + ty - 38 + bob, 10, UI.WHITE, nil, nil, UI.RED)
  end
  -- ふきだし
  for _, r in ipairs(self.events:active()) do
    if not (r.delay and r.delay > 0) then
      local x, y = self:reqPos(r)
      local top
      if r.kid and not r.spot then top = r.kid:headY() else top = y - 12 end
      if r.state == "care" then
        G.sprC("fx_heart", ox + x, oy + top - 8 + math.sin(self.t * 6) * 2, 1)
      else
        UI.mapBubble(r.def.bubble, r.def.icon, ox + x, oy + top, r.left / r.limit, r == self.target or (r.flash and r.flash > 0), self.t)
      end
    end
  end
  self.fx:draw(ox, oy)
  self.fx:drawTexts(ox, oy, function(text, x, y, color, a)
    UI.text(text, x - 40, y, 12, color, "center", 80, UI.WHITE, a)
  end)
end

function S:drawBanner()
  local b = self.banner
  if not b then return end
  local g = love.graphics
  local k = math.min(1, b.t / 0.25)
  local a = b.t > b.life - 0.3 and (b.life - b.t) / 0.3 or 1
  local y = 70
  if b.kind == "happening" then
    UI.color({ 1, 0.35, 0.3 }, 0.85 * a)
    g.rectangle("fill", 0, y - 4, 400, 40)
    local sx = math.sin(self.t * 40) * 2
    UI.center(b.text, 200 + sx, y + 2, 24, UI.WHITE, { 0.6, 0.1, 0.1 }, a)
  else
    UI.color({ 1, 1, 1 }, 0.75 * a)
    g.rectangle("fill", 200 - 150 * k, y, 300 * k, 30, 8, 8)
    local col = b.kind == "combo" and UI.ORANGE or (b.kind == "solved" and UI.RED or UI.BLUE)
    UI.center(b.text, 200, y + 5, 18, col, UI.WHITE, a)
  end
  g.setColor(1, 1, 1, 1)
end

function S:drawTop()
  local g = love.graphics
  local sx, sy = 0, 0
  if self.shakeT > 0 then sx = math.floor(math.sin(self.t * 50) * 3 * self.shakeT) end
  self:drawMap(sx, MAP_Y + sy)
  self:drawHud()
  self:drawBanner()
  if self.phase == "intro" then
    local k = U.easeOutBack(math.min(1, self.phaseT / 0.5))
    UI.color({ 0, 0, 0 }, 0.25)
    g.rectangle("fill", 0, 0, 400, 240)
    g.push()
    g.translate(200, 110)
    g.scale(math.max(0.05, k), math.max(0.05, k))
    UI.panel(-150, -56, 300, 112, UI.CREAM, UI.PINK, 14)
    UI.center("ステージ " .. self.def.no, 0, -48, 14, UI.PINK, UI.WHITE)
    UI.center(self.def.name, 0, -30, 26, UI.RED, UI.WHITE)
    UI.stars(self.cfg.stars, -24, 14, 1)
    UI.center(self.def.place .. "　じかん " .. self.cfg.time .. "びょう", 0, 26, 11, UI.INK)
    g.pop()
    if self.phaseT > 2.0 then
      local a = math.min(1, (self.phaseT - 2.0) / 0.2)
      UI.center("よーい スタート！", 200, 186, 24, UI.ORANGE, UI.WHITE, a)
    end
  elseif self.phase == "finish" then
    local k = U.easeOutBack(math.min(1, self.phaseT / 0.4))
    g.push()
    g.translate(200, 100)
    g.scale(math.max(0.05, k), math.max(0.05, k))
    UI.center(self.isLast and "いちにち おつかれさま！" or "おしまい！", 0, -16, 26, UI.RED, UI.WHITE)
    g.pop()
  end
  if self.paused then
    UI.color({ 0, 0, 0 }, 0.45)
    g.rectangle("fill", 0, 0, 400, 240)
    UI.center("いちじ ていし", 200, 100, 26, UI.WHITE, { 0.3, 0.3, 0.4 })
  end
  g.setColor(1, 1, 1, 1)
end

-- ===== 描画：下画面 =====
function S:listRows()
  local rows = {}
  for _, r in ipairs(self.events:active()) do
    if not (r.delay and r.delay > 0) then rows[#rows + 1] = r end
  end
  table.sort(rows, function(a, b) return (a.left / a.limit) < (b.left / b.limit) end)
  return rows
end

function S:drawList()
  local g = love.graphics
  UI.color({ 1, 0.97, 0.9 })
  g.rectangle("fill", 0, 0, 320, 240)
  UI.color({ 1, 0.78, 0.84 })
  g.rectangle("fill", 0, 0, 320, 26)
  UI.text("おねがい リスト", 8, 5, 13, UI.WHITE, nil, nil, { 0.7, 0.3, 0.45 })
  local rows = self:listRows()
  UI.text(#rows .. "けん", 250, 6, 12, UI.WHITE, "right", 62, { 0.7, 0.3, 0.45 })
  if #rows == 0 then
    UI.center("いまは みんな ごきげん♪", 160, 80, 15, UI.ORANGE)
    for i, k in ipairs(self.kids.list) do
      if k.state ~= "gone" then G.face(k.id, 28 + (i - 1) * 46, 118, 1.5, "happy") end
    end
  end
  for i, r in ipairs(rows) do
    if i > 5 then break end
    local y = 30 + (i - 1) * 34
    local frac = r.left / r.limit
    local hl = r == self.target
    if r.flash then r.flash = r.flash - 1 / 60 end
    UI.panel(6, y, 308, 31, hl and { 1, 0.96, 0.75 } or UI.WHITE, hl and UI.RED or UI.urgencyColor(frac), 6)
    if r.kid and not r.spot then
      G.face(r.kid.id, 10, y + 2, 1.3, r.def.mood == "cry" and "cry" or (r.def.mood == "angry" and "angry" or "front0"))
      G.sprC(r.def.icon, 54, y + 15, 1.2)
    else
      G.sprC(r.def.icon, 34, y + 15, 1.6)
    end
    local who = r.kid and not r.spot and (r.kid.def.name .. "：") or ""
    if r.partner then who = r.kid.def.name .. "と" .. r.partner.def.name .. "：" end
    UI.text(who .. r.def.list, 66, y + 3, 11, UI.INK)
    UI.gauge(66, y + 20, 200, 6, frac, UI.urgencyColor(frac))
    G.sprC(UI.urgencyIcon(frac), 290, y + 15, 1.4)
    if r.state == "care" then UI.text("おせわちゅう", 200, y + 3, 10, UI.PINK, "right", 110) end
  end
  -- 操作ガイド
  UI.color({ 0.95, 0.88, 0.8 })
  g.rectangle("fill", 0, 204, 320, 36)
  if self.target then
    UI.text("A：" .. (self.target.kid and not self.target.spot and self.target.kid.def.name or "ここ") .. "の おせわを する", 0, 208, 12, UI.RED, "center", 320)
  else
    UI.text("スライドパッド：いどう　A：おせわ", 0, 208, 11, UI.INK, "center", 320)
  end
  UI.text("START：いちじ ていし", 0, 224, 10, { 0.5, 0.4, 0.45 }, "center", 320)
end

function S:drawIntroBottom()
  local g = love.graphics
  UI.color({ 1, 0.95, 0.85 })
  g.rectangle("fill", 0, 0, 320, 240)
  UI.panel(12, 12, 296, 112, UI.WHITE, UI.PINK, 10)
  UI.text("ステージ " .. self.def.no .. "　" .. self.def.name, 24, 20, 15, UI.RED)
  UI.stars(self.cfg.stars, 36, 52, 1.2)
  UI.text("むずかしさ", 106, 46, 11, UI.INK)
  for i, tip in ipairs(self.def.tips) do
    UI.text("・" .. tip, 24, 66 + (i - 1) * 20, 11, UI.INK)
  end
  -- 子どもたち
  for i, k in ipairs(C.KIDS) do
    local x = 20 + (i - 1) * 50
    G.face(k.id, x, 134, 1.6, "front0")
    UI.text(k.name, x - 8, 168, 9, UI.INK, "center", 56)
  end
  UI.text("A ボタン / タッチで スタート", 0, 206, 12, UI.ORANGE, "center", 320)
end

function S:drawFinishBottom()
  local g = love.graphics
  UI.color({ 1, 0.95, 0.85 })
  g.rectangle("fill", 0, 0, 320, 240)
  UI.panel(16, 14, 288, 168, UI.WHITE, UI.ORANGE, 12)
  UI.center((self.isLast and "さいごの ステージ" or ("ステージ " .. self.def.no)) .. " クリア！", 160, 22, 16, UI.RED)
  UI.text("おせわ せいこう", 40, 56, 13, UI.INK)
  UI.text(self.stageStats.ok .. " かい", 180, 56, 13, UI.GREEN, "right", 100)
  UI.text("じかんぎれ", 40, 80, 13, UI.INK)
  UI.text(self.stageStats.ng .. " かい", 180, 80, 13, UI.BLUE, "right", 100)
  UI.text("このステージの てんすう", 40, 104, 13, UI.INK)
  UI.text((self.stageScore or 0) .. " てん", 180, 104, 13, UI.ORANGE, "right", 100)
  if self.isLast then
    UI.text("いちにちの おわりボーナス", 40, 128, 13, UI.INK)
    UI.text("+" .. (self.dayBonus or 0), 180, 128, 13, UI.RED, "right", 100)
  end
  UI.text("ごうけい " .. self.run.score.total .. " てん", 0, 152, 15, UI.RED, "center", 320)
  if self.phaseT > 1.2 and math.floor(self.t * 2) % 2 == 0 then
    UI.text(self.isLast and "A：けっかを みる" or "A：つぎの ステージへ", 0, 200, 14, UI.ORANGE, "center", 320)
  end
end

function S:drawPauseBottom()
  local g = love.graphics
  UI.color({ 0.25, 0.22, 0.32 })
  g.rectangle("fill", 0, 0, 320, 240)
  UI.center("いちじ ていし ちゅう", 160, 30, 18, UI.WHITE)
  UI.center("じかんは とまっているよ", 160, 56, 11, { 0.85, 0.85, 0.95 })
  for i, b in ipairs(self.pauseButtons) do
    b.selected = (i == self.pauseSel)
    UI.button(b)
  end
  UI.center("START：つづける", 160, 214, 11, { 0.85, 0.85, 0.95 })
end

function S:drawBottom()
  if self.paused then self:drawPauseBottom(); return end
  if self.phase == "intro" then self:drawIntroBottom()
  elseif self.phase == "finish" then self:drawFinishBottom()
  elseif self.mg then self.mg:draw()
  else self:drawList() end
end

return S
