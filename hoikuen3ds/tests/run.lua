-- 自動テスト（Lua 5.1 で実行：hoikuen3ds フォルダで `lua5.1 tests/run.lua`）
package.path = "./game/?.lua;./game/?/init.lua;./tests/?.lua;" .. package.path

local Fake = require("fake_love")
local Bot = require("bot")

local passed, failed = 0, 0
local failures = {}

local function test(name, fn)
  local ok, err = xpcall(fn, debug.traceback)
  if ok then
    passed = passed + 1
    print("PASS  " .. name)
  else
    failed = failed + 1
    failures[#failures + 1] = name
    print("FAIL  " .. name .. "\n      " .. tostring(err):gsub("\n", "\n      "))
  end
end

local function check(cond, msg) if not cond then error(msg or "check failed", 2) end end
local function eq(a, b, msg) if a ~= b then error((msg or "") .. " 期待=" .. tostring(b) .. " 実際=" .. tostring(a), 2) end end

local GAME_MODULES = { "^core%.", "^scenes%.", "^minigames%.", "^stages", "^config$", "^game$", "^score$", "^events$",
  "^children$", "^player$", "^effects$", "^ui$", "^assets%." }
local function unloadGame()
  for k in pairs(package.loaded) do
    for _, p in ipairs(GAME_MODULES) do
      if k:match(p) then package.loaded[k] = nil end
    end
  end
end

-- 新しくゲームを起動する（files を渡すと、そのセーブデータで起動＝再起動の再現）
local function boot(files, opts)
  unloadGame()
  opts = opts or {}
  opts.files = files or {}
  local env = Fake.install(opts)
  dofile("game/main.lua")
  love.load()
  env.app = _G.APP
  env.Input = require("core.input")
  env.Input.fakeAxis = nil
  return env
end

local DT = 1 / 60
local function frame(env, draw)
  love.update(DT)
  if draw then love.draw("top"); love.draw("bottom") end
end

local function seeded(seed)
  local s = seed
  return function()
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  end
end

-- ステージを直接始める
local function startStage(env, index, run, seed)
  local Run = require("game")
  run = run or Run.new()
  env.app.scenes:go("stage", { run = run, index = index, rand = seeded(seed or 12345) })
  env.app.scenes:applyPending()
  local sc = env.app.scenes.current
  sc:startPlay()
  return sc, run
end

-- とうえん：子どもが全員入ってくるまで進める
local function settle(env, sc)
  local n = 0
  while #sc.kids:free() < 6 and n < 600 do n = n + 1; frame(env) end
  while #sc.events:active() > 0 do sc.events:timeout(sc.events:active()[1]) end
end

-- 最初から最後まで自動で遊ぶ
local function playAll(env, strategy, maxSec)
  local app = env.app
  local bot = Bot.new(app, strategy, env.Input)
  app.scenes:go("title", {})
  local frames = 0
  local seen = {}
  while frames < (maxSec or 900) * 60 do
    frames = frames + 1
    bot:step()
    frame(env, frames % 6 == 0)
    local name = app.scenes.currentName
    if name == "stage" then seen[app.scenes.current.index] = true end
    if name == "result" then
      local r = app.scenes.current
      if r.phase == "name" then r:register() end
      if r.phase == "menu" then return r, seen, frames end
      if frames % 10 == 0 then env.Input.pressRaw(160, 100, true); env.Input.releaseRaw(160, 100, true) end
    end
  end
  error("最後まで進まなかった（" .. tostring(app.scenes.currentName) .. "）")
end

-- ===== 設定 =====
test("設定：合計300秒・6ステージ・イベント数と同時上限が仕様どおり", function()
  boot()
  local C = require("config")
  local total = 0
  for _, id in ipairs(C.STAGE_ORDER) do total = total + C.STAGES[id].time end
  eq(total, 300, "合計時間")
  local want = { s1 = { 30, 4, 2 }, s2 = { 90, 12, 3 }, s3 = { 60, 10, 4 }, s4 = { 30, 4, 2 }, s5 = { 60, 12, 4 }, s6 = { 30, 4, 3 } }
  for id, w in pairs(want) do
    local s = C.STAGES[id]
    eq(s.time, w[1], id .. " 時間"); eq(s.events, w[2], id .. " イベント数"); eq(s.maxActive, w[3], id .. " 上限")
  end
  check(C.STAGES.s2.happenings and C.STAGES.s3.happenings and C.STAGES.s5.happenings, "午前・給食・園庭でハプニング")
  check(not C.STAGES.s1.happenings and not C.STAGES.s4.happenings and not C.STAGES.s6.happenings, "ほかは初期設定でハプニングなし")
  eq(#C.KIDS, 6, "子どもの人数")
end)

test("要求の種類：制限時間は 8〜20 秒、ミニゲームとアイコンが存在する", function()
  boot()
  local E = require("events")
  local G = require("core.gfx")
  for id, t in pairs(E.TYPES) do
    check(t.limit[1] >= 8 and t.limit[2] <= 20, id .. " の制限時間")
    check(G.has(t.icon), id .. " のアイコン " .. t.icon)
    local ok = pcall(require, "minigames." .. t.mg)
    check(ok, id .. " のミニゲーム " .. t.mg)
  end
  local Stages = require("stages")
  for _, st in ipairs(Stages.list) do
    for tid in pairs(st.types) do check(E.TYPES[tid], st.id .. " の " .. tid) end
    for _, h in ipairs(st.cfg.happenings or {}) do check(E.HAPPENINGS[h], st.id .. " のハプニング " .. h) end
  end
  for id, h in pairs(E.HAPPENINGS) do check(E.TYPES[h.type], id .. " の要求") end
end)

test("アトラス：キャラクター・小物の絵がそろっている", function()
  boot()
  local G = require("core.gfx")
  local C = require("config")
  for _, k in ipairs(C.KIDS) do
    for _, v in ipairs({ "front", "side", "back" }) do
      for f = 0, 2 do check(G.has("k_" .. k.id .. "_" .. v .. f), k.id .. v .. f) end
    end
    for _, e in ipairs({ "happy", "cry", "angry", "sleep", "sleepnb" }) do check(G.has("k_" .. k.id .. "_" .. e), k.id .. e) end
    check(G.has("mk_" .. k.id) and G.has("p_" .. k.id), k.id .. " のマーク・おうちの人")
  end
  for _, v in ipairs({ "front", "side", "back" }) do for f = 0, 2 do check(G.has("t_" .. v .. f)) end end
end)

-- ===== スコア =====
test("スコア：コンボ倍率・素早い対応・重複加算なし・0点未満にならない", function()
  boot()
  local Score = require("score")
  eq(Score.multiplier(1), 1.0); eq(Score.multiplier(2), 1.0); eq(Score.multiplier(3), 1.2); eq(Score.multiplier(5), 1.2)
  eq(Score.multiplier(6), 1.5); eq(Score.multiplier(9), 1.5); eq(Score.multiplier(10), 2.0); eq(Score.multiplier(30), 2.0)
  local s = Score.new()
  s:setStage(1)
  eq(s:timeout({ id = "x" }), 0, "0点からは減らない")
  eq(s.total, 0)
  local r = s:careSuccess({ id = "a", kind = "care", quick = true })
  eq(r.points, 150, "100+50")
  eq(s:careSuccess({ id = "a", kind = "care" }), nil, "同じ要求は2回目なし")
  eq(s:timeout({ id = "a" }), nil, "成功した要求は時間切れにならない")
  s:careSuccess({ id = "b", kind = "care" })
  local r3 = s:careSuccess({ id = "c", kind = "nakanaori" })
  eq(r3.combo, 3); eq(r3.points, 180, "150×1.2")
  eq(s.total, 150 + 100 + 180)
  s:timeout({ id = "d" })
  eq(s.combo, 0, "時間切れでコンボがリセット")
  eq(s.total, 380)
  eq(s:timeout({ id = "d" }), nil, "二重減点なし")
  eq(s:happeningBonus("h1"), 300); eq(s:happeningBonus("h1"), nil)
  eq(s:dayBonus(), 500); eq(s:dayBonus(), nil)
  eq(s.maxCombo, 3)
  eq(s.stage[1], s.total, "ステージ別の合計")
  eq(Score.rankOf(9000).id, "S"); eq(Score.rankOf(8999).id, "A"); eq(Score.rankOf(5000).id, "B"); eq(Score.rankOf(2999).id, "D")
end)

-- ===== 要求の発生 =====
test("要求：イベント数は毎回同じ・同時上限を守る・同じ子に重ならない・複数同時に出る", function()
  for _, idx in ipairs({ 2, 3, 5 }) do
    for seed = 1, 6 do
      local env = boot()
      local sc = startStage(env, idx, nil, seed * 7919)
      local maxSeen = 0
      local cfg = sc.cfg
      while sc.phase == "play" do
        frame(env)
        local act = sc.events:active()
        if #act > maxSeen then maxSeen = #act end
        check(#act <= cfg.maxActive, "同時上限を超えた")
        local used = {}
        for _, r in ipairs(act) do
          for _, k in ipairs({ r.kid, r.partner }) do
            check(not used[k], "同じ子に2つの要求: " .. k.id)
            used[k] = true
          end
        end
      end
      check(maxSeen >= 2, "複数の要求が同時に出ていない stage=" .. idx)
      local st = sc.events.stats
      eq(st.normal + st.dropped, cfg.events, "通常イベントの総数 stage=" .. idx)
      -- 何もしない人だと空きができにくいので、少しだけ出せないことがある
      check(st.dropped <= 3, "出せなかったイベントが多すぎる stage=" .. idx .. " dropped=" .. st.dropped)
      local h = sc.events.happening
      check(h and (h.state == "done" or h.state == "active" or h.state == "skipped"), "ハプニングの状態")
    end
  end
end)

test("要求：山札は毎回 N 枚で、回数に上限のある種類は上限を超えない", function()
  boot()
  local E = require("events")
  local Stages = require("stages")
  for _, st in ipairs(Stages.list) do
    for seed = 1, 200 do
      local ev = E.new({ stage = st, kids = { free = function() return {} end }, score = {}, rand = seeded(seed * 31 + 7) })
      eq(#ev.deck, st.cfg.events, st.id .. " の枚数")
      local n = {}
      for _, id in ipairs(ev.deck) do n[id] = (n[id] or 0) + 1 end
      for id, c in pairs(n) do
        local def = E.TYPES[id]
        check(not def.max or c <= def.max, st.id .. " の " .. id .. " が上限を超えた")
      end
    end
  end
end)

test("要求：最後のほう（終わり直前）には新しい要求が出ない", function()
  for idx = 1, 6 do
    local env = boot()
    local sc = startStage(env, idx, nil, 99 + idx)
    local cfg = sc.cfg
    while sc.phase == "play" do
      frame(env)
    end
    for _, r in ipairs(sc.events.reqs) do
      check(r.born <= cfg.time - cfg.quietEnd + 0.6, "終わり直前に出た stage=" .. idx .. " t=" .. r.born)
    end
  end
end)

-- ===== ステージ切り替え・時間切れ =====
test("時間切れ：何もしないと全部時間切れ・コンボなし・0点で止まる・次のステージに残らない", function()
  local env = boot()
  local sc, run = startStage(env, 2, nil, 4242)
  while sc.phase == "play" do frame(env) end
  eq(#sc.events:active(), 0, "終了後に残った要求")
  check(run.score.fail > 0, "時間切れが数えられていない")
  eq(run.score.success, 0)
  eq(run.score.total, 0, "0点より下がらない")
  for _, k in ipairs(sc.kids.list) do check(not k.req and not k.partnerReq, "子どもに要求が残った") end
  -- 次のステージ
  sc.phaseT = 2
  sc:next()
  env.app.scenes:applyPending()
  local sc2 = env.app.scenes.current
  eq(sc2.index, 3)
  eq(#sc2.events.reqs, 0, "新しいステージに前の要求が残った")
  local G = require("core.gfx")
  eq(G.bgId, "s3", "背景が切りかわった")
end)

test("ステージ終了：ミニゲーム中に時間が来ても1回だけ減点され、ミニゲームは閉じる", function()
  local env = boot()
  local sc, run = startStage(env, 1, nil, 777)
  -- 最初の要求が出るまで進める
  while #sc.events:active() == 0 do frame(env) end
  local r = sc.events:active()[1]
  check(sc:startCare(r), "お世話を始められない")
  check(sc.mg ~= nil)
  local before = run.score.fail
  sc.time = sc.cfg.time - 0.01
  frame(env)
  eq(sc.phase, "finish")
  eq(sc.mg, nil, "ミニゲームが閉じていない")
  eq(r.state, "fail")
  check(run.score.fail >= before + 1)
  local f = run.score.fail
  sc.events:finish()
  eq(run.score.fail, f, "二重に減点した")
end)

-- ===== ミニゲーム：成功・中断 =====
test("ミニゲームの中断：B で未解決にもどり、残り時間は進み続ける（お世話中は止まる）", function()
  local env = boot()
  local sc = startStage(env, 2, nil, 31337)
  while #sc.events:active() == 0 do frame(env) end
  local r = sc.events:active()[1]
  sc:startCare(r)
  local left = r.left
  for _ = 1, 30 do frame(env) end
  eq(r.left, left, "お世話中は自分の残り時間が止まる")
  eq(r.state, "care")
  env.Input.padButton("b")
  frame(env)
  eq(sc.mg, nil, "B で閉じない")
  eq(r.state, "wait", "未解決にもどらない")
  frame(env)
  check(r.left < left, "中断後は残り時間が進む")
  eq(env.app.scenes.current.run.score.success, 0)
end)

test("ミニゲーム：すべての種類・中身を自動操作でクリアでき、点数が1回だけ入る", function()
  local E = require("events")
  local env = boot()
  local Stages = require("stages")
  local C = require("config")
  local tried = {}
  for idx, st in ipairs(Stages.list) do
    local types = {}
    for tid in pairs(st.types) do types[#types + 1] = tid end
    for _, h in ipairs({ "sandy", "lost" }) do if idx == 5 or idx == 6 then types[#types + 1] = h end end
    table.sort(types)
    for _, tid in ipairs(types) do
      for _, strat in ipairs({ "perfect", "wrong" }) do
        local sc, run = startStage(env, idx, nil, 1000 + idx)
        settle(env, sc)
        local ev = sc.events
        local def = E.TYPES[tid]
        local target = ev:pickTarget(def)
        check(target, idx .. " " .. tid .. " の相手が見つからない")
        local r = ev:create(def, target, nil)
        check(sc:startCare(r), tid .. " を始められない")
        local bot = Bot.new(env.app, strat, env.Input)
        local frames = 0
        local before = run.score.success
        while r.state == "care" and frames < 60 * 30 do
          frames = frames + 1
          bot:solve(sc)
          frame(env, frames % 5 == 0)
        end
        eq(r.state, "done", idx .. " " .. tid .. " (" .. strat .. ") がクリアできない")
        eq(run.score.success, before + 1, tid .. " の成功回数")
        tried[def.mg .. ":" .. def.variant] = frames / 60
      end
    end
  end
  local list = {}
  for k, v in pairs(tried) do list[#list + 1] = string.format("%s=%.1fs", k, v) end
  table.sort(list)
  print("      " .. table.concat(list, " "))
  for _, mg in ipairs({ "nade", "drag", "wipe", "rhythm", "search", "nakanaori", "aid", "wash" }) do
    local found = false
    for k in pairs(tried) do if k:match("^" .. mg .. ":") then found = true end end
    check(found, mg .. " が試されていない")
  end
end)

test("ミニゲーム：慣れた人なら 3〜5 秒程度（自動操作で 8 秒以内）", function()
  local E = require("events")
  local env = boot()
  local Stages = require("stages")
  for idx, st in ipairs(Stages.list) do
    for tid in pairs(st.types) do
      local sc = startStage(env, idx, nil, 2000 + idx)
      settle(env, sc)
      local def = E.TYPES[tid]
      local r = sc.events:create(def, sc.events:pickTarget(def), nil)
      sc:startCare(r)
      local bot = Bot.new(env.app, "perfect", env.Input)
      local frames = 0
      while r.state == "care" and frames < 60 * 30 do frames = frames + 1; bot:solve(sc); frame(env) end
      check(frames / 60 <= 8, tid .. " に時間がかかりすぎ " .. frames / 60)
    end
  end
end)

-- ===== 一時停止 =====
test("一時停止：START で止まり、時間・残り時間・ミニゲームが進まない", function()
  local env = boot()
  local sc = startStage(env, 3, nil, 5555)
  while #sc.events:active() < 2 do frame(env) end
  local r1, r2 = sc.events:active()[1], sc.events:active()[2]
  sc:startCare(r1)
  local t0, left2, mgT = sc.time, r2.left, sc.mg.t
  env.Input.padButton("start")
  check(sc.paused, "止まらない")
  for _ = 1, 120 do frame(env, true) end
  eq(sc.time, t0, "ステージ時間が進んだ")
  eq(r2.left, left2, "要求の残り時間が進んだ")
  eq(sc.mg.t, mgT, "ミニゲームが進んだ")
  env.Input.padButton("start")
  check(not sc.paused)
  frame(env)
  check(sc.time > t0)
  -- タッチのメニューから「つづける」
  sc:setPause(true)
  env.Input.pressRaw(160, 100, true); env.Input.releaseRaw(160, 100, true)
  check(not sc.paused, "つづけるボタン")
end)

test("一時停止：やりなおすと、そのステージの点が取り消される", function()
  local env = boot()
  local sc, run = startStage(env, 2, nil, 8080)
  while #sc.events:active() == 0 do frame(env) end
  local r = sc.events:active()[1]
  sc.events:complete(r)
  check(run.score.total > 0)
  sc:setPause(true)
  sc:pauseAction("retry")
  env.app.scenes:applyPending()
  eq(run.score.total, 0, "点が残った")
  eq(run.score.success, 0)
  eq(env.app.scenes.current.index, 2)
end)

-- ===== 通しプレイ =====
test("通しプレイ（上手な人）：6ステージを最後まで進み、ハイスコアに入る", function()
  local env = boot()
  local r, seen, frames = playAll(env, "perfect")
  for i = 1, 6 do check(seen[i], "ステージ " .. i .. " を通っていない") end
  local sc = r.run.score
  check(sc.success > 30, "成功が少ない " .. sc.success)
  check(sc.total >= 3000, "点が低すぎる " .. sc.total)
  check(sc.dayBonusGiven, "一日の終わりボーナス")
  check(sc.happenings >= 1, "ハプニングを解決していない")
  for i, st in ipairs(r.run.stageResults) do
    eq(st.dropped, 0, "上手な人のプレイで出せなかったイベント stage=" .. i)
  end
  print(string.format("      点数=%d 成功=%d 失敗=%d 最大コンボ=%d ハプニング=%d 満足度=%d%% ランク=%s", sc.total, sc.success, sc.fail, sc.maxCombo, sc.happenings, sc:satisfaction(), r.rank.id))
  eq(env.app.save.ranking[1].score, sc.total)
end)

test("通しプレイ（何もしない）：ゲームオーバーにならず最後まで行ける", function()
  local env = boot()
  local r = playAll(env, "idle")
  eq(r.run.score.total, 500, "時間切れだけなら終わりボーナスのみ")
  eq(r.rank.id, "D")
  eq(r.run.score:satisfaction(), 0)
end)

test("通しプレイ（中断・まちがいあり）：最後まで進める", function()
  for _, s in ipairs({ "abort", "wrong" }) do
    local env = boot()
    local r = playAll(env, s)
    check(r.run.score.success > 10, s .. " の成功が少ない")
  end
end)

-- ===== セーブ =====
test("ハイスコア：再起動後も残る・上位5件・壊れたデータでも起動", function()
  local env = boot()
  local Save = require("core.save")
  local d = env.app.save
  for _, s in ipairs({ 1200, 8000, 300, 5000, 9100, 4000, 100 }) do
    Save.addRecord(d, { score = s, name = "てすと", rank = "B", date = "2026/12/01", sat = 80 })
  end
  check(Save.write(d))
  eq(#d.ranking, 5)
  local env2 = boot(env.files)
  local rk = env2.app.save.ranking
  eq(#rk, 5)
  eq(rk[1].score, 9100); eq(rk[5].score, 1200)
  eq(rk[1].name, "てすと")
  for _, bad in ipairs({ "garbage{{", "return {ranking=5}", "return function() end", "", "return os.exit()",
    "return {ranking={{score=0/0,name=1}}}", string.rep("x", 1000), "return {ranking={{score=1e99,name=\"" .. string.rep("あ", 50) .. "\"}}}" }) do
    local e3 = boot({ ["hoikuen.dat"] = bad })
    check(type(e3.app.save.ranking) == "table", "壊れたデータ: " .. bad:sub(1, 20))
    for _, rr in ipairs(e3.app.save.ranking) do check(rr.score <= 9999999 and #rr.name <= 6 * 3) end
    for _ = 1, 10 do frame(e3, true) end
  end
  -- 本体が壊れていたらバックアップから
  local files = { ["hoikuen.dat"] = "こわれた", ["hoikuen.bak"] = Save.serialize(d) }
  local e4 = boot(files)
  eq(e4.app.save.ranking[1].score, 9100)
end)

test("ハイスコア：保存に失敗してもゲームは止まらない", function()
  local env = boot(nil, { writeFails = true })
  local r = playAll(env, "perfect", 900)
  eq(r.saveOk, false)
  for _ = 1, 30 do frame(env, true) end
end)

test("通しプレイの結果が、再起動後のランキングに残る", function()
  local env = boot()
  local r = playAll(env, "perfect")
  local total = r.run.score.total
  local env2 = boot(env.files)
  eq(env2.app.save.ranking[1].score, total)
  eq(env2.app.save.plays, 1)
end)

-- ===== 長時間 =====
test("長時間の繰り返しプレイ：5回続けても異常終了せず、演出の数や画像の読み込みが増え続けない", function()
  local env = boot()
  local G = require("core.gfx")
  local maxFx = 0
  local loads = {}
  for i = 1, 5 do
    env.app.afterUpdate = function()
      local sc = env.app.scenes.current
      if sc and sc.fx and #sc.fx.list > maxFx then maxFx = #sc.fx.list end
    end
    playAll(env, i % 2 == 0 and "abort" or "perfect")
    loads[i] = G.loadCount
    env.app.scenes:go("title", {})
    frame(env)
  end
  check(maxFx <= 140, "演出の数が多すぎる " .. maxFx)
  -- 1回のプレイで読み込む画像の数は毎回同じ（背景6枚）
  eq(loads[5] - loads[4], loads[3] - loads[2], "画像の読み込み数が増えている")
  check(env.log.released >= 5 * 6 - 1, "背景が解放されていない " .. env.log.released)
  eq(env.log.newFontCount, 0, "3DS でフォントを新しく作った")
end)

test("画像：3DS では t3x を読み、PC では png を読む", function()
  local env = boot()
  local G = require("core.gfx")
  check(G.atlas ~= nil and G.title ~= nil, "3DS で画像が読めていない")
  eq(#G.errors, 0, "読み込みエラー")
  local seen = {}
  for _, p in ipairs(env.log.imagePaths) do seen[p] = true; check(p:match("%.t3x$"), "3DS で t3x 以外を読もうとした: " .. p) end
  check(seen["assets/img/atlas.t3x"] and seen["assets/img/title.t3x"], "アトラス・タイトル絵")
  startStage(env, 1, nil, 1)
  check(G.bg ~= nil and seen ~= nil)
  check(env.log.imagePaths[#env.log.imagePaths] == "assets/img/bg_s1.t3x", "背景を t3x で読んでいない")
  local pc = boot(nil, { console = false })
  for _, p in ipairs(pc.log.imagePaths) do check(p:match("%.png$"), "PC で png 以外を読んだ: " .. p) end
end)

test("スライドパッド：3DS では上に倒す（lefty が正）と上へ動く", function()
  local stick = { x = 0, y = 0, held = {} }
  local js = {
    getGamepadAxis = function(self, a) if a == "leftx" then return stick.x end return stick.y end,
    isGamepadDown = function(self, b) return stick.held[b] == true end,
  }
  local env = boot(nil, { joysticks = { js } })
  local I = env.Input
  -- 3DS の LÖVE Potion：上に倒すと lefty = +1
  stick.x, stick.y = 0, 1
  local x, y = I.axis()
  check(y < -0.9 and math.abs(x) < 0.01, "上に倒したのに上へ動かない y=" .. y)
  stick.x, stick.y = 0, -1
  x, y = I.axis()
  check(y > 0.9, "下に倒したのに下へ動かない")
  stick.x, stick.y = 1, 0
  x, y = I.axis()
  check(x > 0.9 and math.abs(y) < 0.01, "右")
  stick.x, stick.y = 0.1, -0.1
  x, y = I.axis()
  check(x == 0 and y == 0, "遊び（デッドゾーン）")
  stick.x, stick.y = 0, 0
  stick.held.dpup = true
  x, y = I.axis()
  eq(y, -1, "十字キー上")
  -- ステージで実際に上へ歩く
  local sc = startStage(env, 2, nil, 1)
  stick.held.dpup = nil
  stick.y = 1
  local y0 = sc.player.y
  for _ = 1, 20 do frame(env) end
  check(sc.player.y < y0, "先生が上へ歩かない")
end)

test("ハイスコア：きろくを けすボタン（確認つき）で消え、再起動後も消えている", function()
  local env = boot()
  local Save = require("core.save")
  Save.addRecord(env.app.save, { score = 5000, name = "てすと", rank = "B" })
  env.app.save.plays = 3
  Save.write(env.app.save)
  env.app.scenes:go("ranking", {})
  frame(env, true)
  local sc = env.app.scenes.current
  -- 「けす」ボタン → 確認が出る。「やめる」なら消えない
  env.Input.pressRaw(230, 210, true); env.Input.releaseRaw(230, 210, true)
  check(sc.confirm, "確認が出ない")
  frame(env, true)
  env.Input.padButton("a") -- 最初は「やめる」がえらばれている
  check(not sc.confirm)
  eq(#env.app.save.ranking, 1, "やめたのに消えた")
  -- もう一度、こんどは「けす」
  env.Input.pressRaw(230, 210, true); env.Input.releaseRaw(230, 210, true)
  env.Input.pressRaw(100, 168, true); env.Input.releaseRaw(100, 168, true)
  eq(#env.app.save.ranking, 0, "消えていない")
  frame(env, true)
  local env2 = boot(env.files)
  eq(#env2.app.save.ranking, 0, "再起動したら戻った")
  eq(env2.app.save.plays, 3, "あそんだ回数は残す")
  -- 十字キーと A でも消せる・記録がないときは確認を出さない
  env2.app.scenes:go("ranking", {})
  frame(env2, true)
  local sc2 = env2.app.scenes.current
  env2.Input.padButton("dpright"); env2.Input.padButton("a")
  check(not sc2.confirm and sc2.msg, "記録がないのに確認が出た")
  frame(env2, true)
end)

test("画像が読めない環境でも止まらない", function()
  local env = boot(nil, { missingImages = true })
  local G = require("core.gfx")
  check(#G.errors > 0, "読めなかった理由が残っていない")
  for _ = 1, 30 do frame(env, true) end
  local sc = startStage(env, 1, nil, 1)
  for _ = 1, 600 do frame(env, true) end
end)

test("描画：全シーン・全ステージで描画がエラーにならない", function()
  local env = boot()
  for _, name in ipairs({ "title", "howto", "ranking" }) do
    env.app.scenes:go(name, {})
    for _ = 1, 20 do frame(env, true) end
  end
  for i = 1, 6 do
    local sc = startStage(env, i, nil, 300 + i)
    for f = 1, 60 * 20 do frame(env, f % 3 == 0) end
    sc:setPause(true)
    frame(env, true)
  end
end)

print(string.format("\n%d PASS / %d FAIL", passed, failed))
if failed > 0 then
  for _, n in ipairs(failures) do print("  FAIL: " .. n) end
  os.exit(1)
end
