-- プレビューで撮る場面の一覧
local E = require("events")

local function cur(app) return app.scenes.current end

local function seeded(seed)
  local s = seed
  return function()
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  end
end

local function stage(idx, seed)
  return function(app)
    local Run = require("game")
    app.scenes:go("stage", { run = Run.new(), index = idx, rand = seeded(seed or 4321) })
  end
end

local function playing(app, idx)
  local sc = cur(app)
  return app.scenes.currentName == "stage" and sc.index == idx and sc.phase == "play"
end

-- ミニゲームの場面：要求を作ってお世話を始め、自動操作で途中まで進める
local function mg(idx, typeId, untilFn, seed)
  return {
    name = "mg_" .. typeId, setup = stage(idx, seed or 77), bot = "perfect", keepBot = true,
    each = function(app)
      local sc = cur(app)
      if sc.phase == "intro" then sc:startPlay() end
      if sc.phase == "play" and not sc.shotDone then
        sc.shotDone = true
        for _, k in ipairs(sc.kids.list) do if k.state == "arriving" then k.state = "idle"; k.x, k.y = 150 + k.index * 30, 150 end end
        local def = E.TYPES[typeId]
        local r = sc.events:create(def, sc.events:pickTarget(def), nil)
        sc:startCare(r)
        sc.events.nextIdx = #sc.events.times + 1 -- ほかの要求は出さない
      end
    end,
    untilFn = function(app)
      local sc = cur(app)
      return sc.mg ~= nil and untilFn(sc.mg)
    end,
    hold = 0,
  }
end

return {
  { name = "title", setup = function(app) app.scenes:go("title", {}) end, hold = 1.1 },
  { name = "howto", setup = function(app) app.scenes:go("howto", { start = true }); app.scenes:applyPending(); cur(app).page = 2 end, hold = 1.6 },
  { name = "s1_intro", setup = stage(1), hold = 1.2 },
  { name = "s1_play", setup = stage(1, 99), bot = "idle", keepBot = true,
    untilFn = function(app) return playing(app, 1) and #cur(app).events:active() >= 2 end, hold = 1.0 },
  { name = "s2_play", setup = stage(2, 5), bot = "perfect", keepBot = true,
    untilFn = function(app) return playing(app, 2) and cur(app).time > 25 and #cur(app).events:active() >= 2 and cur(app).mg == nil end, hold = 0 },
  { name = "s2_happening", setup = stage(2, 7), bot = "idle", keepBot = true,
    untilFn = function(app) local sc = cur(app); return playing(app, 2) and sc.banner and sc.banner.kind == "happening" and sc.banner.t > 0.5 end, hold = 0 },
  { name = "s3_lunch", setup = stage(3, 11), bot = "idle", keepBot = true,
    untilFn = function(app) return playing(app, 3) and #cur(app).events:active() >= 3 end, hold = 0.5 },
  { name = "s3_milk", setup = stage(3, 13), bot = "idle", keepBot = true,
    untilFn = function(app) local sc = cur(app); return playing(app, 3) and sc.events.happening and sc.events.happening.state == "active" end, hold = 1.2 },
  { name = "s4_nap", setup = stage(4, 17), bot = "idle", keepBot = true,
    untilFn = function(app) return playing(app, 4) and #cur(app).events:active() >= 2 end, hold = 1.0 },
  { name = "s5_yard", setup = stage(5, 19), bot = "perfect", keepBot = true,
    untilFn = function(app) local sc = cur(app); return playing(app, 5) and sc.time > 18 and #sc.events:active() >= 2 and sc.mg == nil end, hold = 0 },
  { name = "s6_home", setup = stage(6, 23), bot = "idle", keepBot = true,
    untilFn = function(app)
      local sc = cur(app)
      if not playing(app, 6) then return false end
      for _, r in ipairs(sc.events:active()) do if r.def.id == "handover" then return true end end
      return sc.time > 20
    end, hold = 0.5 },
  mg(1, "cry", function(m) return m.progress > 0.3 and m.handX ~= nil end),
  mg(1, "shoes", function(m) return m.drag ~= nil end),
  mg(2, "toy", function(m) return m.t > 0.5 end),
  mg(3, "serve", function(m) return m.placed >= 1 and m.drag ~= nil end),
  mg(3, "spill", function(m) return m.progress > 0.35 end),
  mg(4, "lull", function(m) return m.hits >= 2 and #m.notes > 0 end),
  mg(1, "greet", function(m) return m.hits >= 1 and #m.notes > 0 and m.notes[#m.notes].t > 0.5 end),
  mg(5, "hat", function(m) return m.t > 0.4 end),
  mg(6, "handover", function(m) return m.t > 0.4 end),
  mg(2, "toilet", function(m) return m.t > 0.4 end),
  mg(2, "fight_toy", function(m) return m.t > 0.4 end),
  mg(5, "injury", function(m) return m.step == 2 and m.drag end),
  mg(3, "handwash", function(m) return m.step == 2 and m.water and m.foam < 0.7 end),
  mg(5, "sandy", function(m) return m.progress > 0.4 end),
  mg(6, "shoes_on", function(m) return m.placed >= 1 and m.drag ~= nil end),
  mg(4, "blanket", function(m) return m.t > 0.4 end),
  mg(5, "sandplay", function(m) return m.placed >= 1 and m.drag ~= nil end),
  { name = "pause", setup = stage(2, 3), bot = "idle", keepBot = true,
    each = function(app) local sc = cur(app); if sc.phase == "play" and sc.time > 8 and not sc.paused then sc:setPause(true) end end,
    untilFn = function(app) return cur(app).paused end, hold = 0.5 },
  { name = "finish", setup = stage(4, 29), bot = "perfect", keepBot = true,
    untilFn = function(app) local sc = cur(app); return app.scenes.currentName == "stage" and sc.phase == "finish" and sc.phaseT > 1.0 end, hold = 0 },
  { name = "result_rank", setup = function(app) app.scenes:go("title", {}) end, bot = "perfect", keepBot = true,
    untilFn = function(app) return app.scenes.currentName == "result" and cur(app).phase ~= "count" and cur(app).phaseT > 0.6 end, hold = 0 },
  { name = "result_name", setup = function(app) end,
    untilFn = function(app) return app.scenes.currentName == "result" and cur(app).phase == "name" end, hold = 0.3 },
  { name = "result_menu", setup = function(app) end,
    each = function(app) local r = cur(app); if app.scenes.currentName == "result" and r.phase == "name" then r:register() end end,
    untilFn = function(app) return app.scenes.currentName == "result" and cur(app).phase == "menu" end, hold = 0.8 },
  { name = "ranking", setup = function(app) app.scenes:go("ranking", {}) end, hold = 0.5 },
  { name = "ranking_clear", setup = function(app) app.scenes:go("ranking", {}); app.scenes:applyPending(); cur(app):openConfirm() end, hold = 0.3 },
}
