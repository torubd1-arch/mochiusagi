-- 自動テスト（Lua 5.1 で実行：ryouri3ds フォルダで `lua5.1 tests/run.lua`）
package.path = "./game/?.lua;./tests/?.lua;" .. package.path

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

local GAME_PREFIX = { "core%.", "rendering%.", "scenes%.", "minigames%.", "characters%.", "recipes%.", "data%." }
local function unloadGame()
  for k in pairs(package.loaded) do
    for _, p in ipairs(GAME_PREFIX) do
      if k:match("^" .. p) then package.loaded[k] = nil end
    end
  end
end

-- 新しくゲームを起動する（files を渡すと、そのセーブデータで起動＝再起動の再現）
local function boot(files, opts)
  unloadGame()
  local env = Fake.install({ files = files or {}, console = opts and opts.console })
  dofile("game/main.lua")
  love.load()
  env.app = _G.APP
  env.Input = require("core.input")
  return env
end

local DT = 1 / 60
local function frame(env, draw)
  love.update(DT)
  if draw then love.draw("top"); love.draw("bottom") end
end

-- 料理を最後まで作って結果画面のメニューまで進める
local function cook(env, strategy, maxSec)
  local app = env.app
  app.scenes:go("cooking", { recipeId = "omurice" })
  frame(env)
  local bot = Bot.new(app, strategy, env.Input)
  local frames = 0
  local limit = (maxSec or 400) * 60
  local dish
  while frames < limit do
    frames = frames + 1
    local name = app.scenes.currentName
    if name == "cooking" then dish = app.scenes.current.dish end
    if name == "result" then
      local r = app.scenes.current
      if r.phase == "menu" then return r, dish, frames end
      if frames % 20 == 0 then env.Input.pressRaw(160, 100, true); env.Input.releaseRaw(160, 100, true) end
    else
      bot:step()
    end
    frame(env, frames % 4 == 0)
  end
  error("料理が終わらなかった（" .. tostring(app.scenes.currentName) .. " / " .. tostring(app.scenes.current.phase) .. "）")
end

-- ===== ロジックのテスト =====
test("配点の合計は100点、各カテゴリの配点とミニゲームの配点が一致", function()
  boot()
  local recipe = require("recipes.omurice")
  local sum, byCat = 0, {}
  for _, c in ipairs(recipe.categories) do sum = sum + c.max; byCat[c.id] = 0 end
  eq(sum, 100, "カテゴリ合計")
  for _, st in ipairs(recipe.steps) do
    for _, g in ipairs(st.games) do
      if g.category ~= "none" then byCat[g.category] = byCat[g.category] + g.points end
    end
  end
  for _, c in ipairs(recipe.categories) do eq(byCat[c.id], c.max, c.id .. " の配点") end
  eq(#recipe.steps, 8, "工程数")
end)

test("採点：0〜上限に収まり、星の境目が正しい", function()
  boot()
  local S = require("core.scoring")
  eq(S.points(1.5, 10), 10); eq(S.points(-1, 10), 0); eq(S.points(0.5, 15), 8); eq(S.points(nil, 5), 0)
  eq(S.stars(100), 3); eq(S.stars(90), 3); eq(S.stars(89), 2); eq(S.stars(70), 2); eq(S.stars(69), 1)
  eq(S.stars(50), 1); eq(S.stars(49), 0); eq(S.stars(0), 0)
  eq(S.band(95), "great"); eq(S.band(75), "good"); eq(S.band(40), "odd"); eq(S.band(29), "shock")
  local cats = { { id = "a", max = 10 }, { id = "b", max = 5 } }
  local total, by = S.total({ { category = "a", points = 8, max = 8 }, { category = "a", points = 9, max = 2 }, { category = "b", points = 50, max = 5 } }, cats)
  eq(by.a, 10, "a は上限で止まる"); eq(by.b, 5); eq(total, 15)
end)

test("最高得点の更新と回数", function()
  boot()
  local S = require("core.scoring")
  local Save = require("core.save")
  local d = Save.defaults()
  local r1 = S.applyResult(d, "omurice", 30)
  check(r1.firstPlay and not r1.isNewBest, "1回目は新記録演出なし")
  local r2 = S.applyResult(d, "omurice", 80)
  check(r2.isNewBest, "2回目で更新"); eq(r2.prevBest, 30)
  local r3 = S.applyResult(d, "omurice", 50)
  check(not r3.isNewBest, "下がっても更新しない")
  eq(d.recipes.omurice.best, 80); eq(d.recipes.omurice.plays, 3); eq(d.recipes.omurice.bestStars, 2)
end)

test("セーブ：書いて読むと同じ／壊れたデータでも起動できる／バックアップから復旧", function()
  local env = boot()
  local Save = require("core.save")
  local d = Save.defaults()
  d.recipes.omurice = { best = 77, plays = 4, bestStars = 2, stars = { true, true } }
  d.titles.first_chef = 1; d.titleCount = 1
  d.settings.bgm = false
  d.history[1] = { recipe = "omurice", score = 77, stars = 2, no = 4, parts = { cut = 5 }, dish = { eggCook = 0.6, ketchupArt = { { 1, 2, 3, 4 } } } }
  check(Save.write(d))
  local back = Save.load()
  eq(back.recipes.omurice.best, 77); eq(back.titles.first_chef, 1); eq(back.settings.bgm, false)
  eq(back.history[1].dish.ketchupArt[1][3], 3)
  -- 壊れたデータ
  for _, bad in ipairs({ "garbage{{", "return {recipes=5, titles='x'}", "return function() end", "", "return (function() while true do end end)()",
    "return {history={{recipe=1}}, settings={bgm=3}}", string.rep("x", 100) }) do
    env.files["save.dat"] = bad
    env.files["save.bak"] = nil
    local ok, res = pcall(Save.load)
    check(ok and type(res) == "table" and type(res.recipes) == "table", "壊れたデータで失敗: " .. bad:sub(1, 20))
  end
  -- 本体が壊れていたらバックアップを使う
  env.files["save.dat"] = Save.serialize(d)
  d.recipes.omurice.best = 88
  Save.write(d) -- いまの save.dat が save.bak へ
  env.files["save.dat"] = "こわれた"
  local rec = Save.load()
  eq(rec.recipes.omurice.best, 77, "バックアップの値")
end)

test("壊れたセーブデータのままゲームを起動しても動く", function()
  local env = boot({ ["save.dat"] = "\0\1\2 broken", ["save.bak"] = "return {{{" })
  eq(env.app.scenes.currentName, "title")
  for _ = 1, 30 do frame(env, true) end
  eq(env.app.save.recipes.omurice, nil)
end)

test("料理の状態：sanitize で範囲外・型ちがいを直す", function()
  boot()
  local DS = require("core.dish_state")
  local d = DS.sanitize({ eggCook = 5, shellEggs = 9, wrong = { "ichigo", 3, "aisu" }, plateX = "x", ketchupArt = { { 1, 2, 300, -400 }, "bad", { 5 } } })
  eq(d.eggCook, 1); eq(d.shellEggs, 2); eq(#d.wrong, 2); eq(d.plateX, 0)
  eq(#d.ketchupArt, 1); eq(d.ketchupArt[1][3], 100); eq(d.ketchupArt[1][4], -100)
  local fresh = DS.new(1)
  eq(#fresh.wrong, 0); eq(fresh.eggCook, 0); eq(#fresh.ketchupArt, 0)
end)

test("タッチ座標：3DSはそのまま、PCプレビューは下画面へずらす、画面外は丸める", function()
  boot()
  local P = require("core.platform")
  local x, y, inside = P.toBottom(100, 50, true)
  eq(x, 100); eq(y, 50); check(inside)
  x, y, inside = P.toBottom(140, 290, false)
  eq(x, 100); eq(y, 50); check(inside)
  local rx, ry = P.fromBottom(100, 50, false)
  eq(rx, 140); eq(ry, 290)
  x, y, inside = P.toBottom(-50, 999, true)
  eq(x, 0); eq(y, 239); check(not inside)
  x, y, inside = P.toBottom(10, 10, false) -- PC の上画面
  check(not inside, "上画面のクリックは下画面ではない")
end)

test("タッチ位置と描画位置が一致：ボタンの中心をタッチすると、そのボタンが反応する", function()
  local env = boot()
  local app = env.app
  -- メニューの描画位置（ボタンの矩形）を記録して、その中心をタッチする
  app.scenes:go("menu", {}); frame(env)
  env.log.enabled = true; env.log.calls = {}
  love.draw("bottom")
  env.log.enabled = false
  local b = app.scenes.current.buttons[3] -- ずかん
  local found = false
  for _, c in ipairs(env.log.calls) do
    if c.name == "rectangle" and c.args[2] == b.x and c.args[3] == b.y and c.args[4] == b.w and c.args[5] == b.h then found = true end
  end
  check(found, "ボタンが記録された位置に描かれていない")
  env.Input.pressRaw(b.x + b.w / 2, b.y + b.h / 2, true)
  env.Input.releaseRaw(b.x + b.w / 2, b.y + b.h / 2, true)
  frame(env)
  eq(app.scenes.currentName, "collection")
  -- PC プレビューでも、ウィンドウ座標→下画面の変換後に同じボタンが反応する
  local env2 = boot(nil, { console = false })
  env2.app.scenes:go("menu", {}); frame(env2)
  local P = require("core.platform")
  local b2 = env2.app.scenes.current.buttons[2] -- れんしゅう
  local wx, wy = P.fromBottom(b2.x + b2.w / 2, b2.y + b2.h / 2, false)
  env2.Input.pressRaw(wx, wy, false); env2.Input.releaseRaw(wx, wy, false)
  frame(env2)
  eq(env2.app.scenes.currentName, "practice")
end)

test("タイトル→メニュー→料理えらび→調理 へタッチで進める", function()
  local env = boot()
  local app = env.app
  local function tap(x, y) env.Input.pressRaw(x, y, true); env.Input.releaseRaw(x, y, true); frame(env, true) end
  tap(160, 120); eq(app.scenes.currentName, "menu")
  local b = app.scenes.current.buttons[1]
  tap(b.x + 10, b.y + 10); eq(app.scenes.currentName, "recipe_select")
  tap(100, 60); eq(app.scenes.currentName, "cooking")
end)

-- ===== 通しプレイのテスト =====
test("全工程で成功すると100点・称号（はじめて・ほし3つ・オムライスマスター）", function()
  local env = boot()
  local r, dish = cook(env, "perfect")
  eq(r.res.score, 100, "合計点")
  for id, v in pairs(r.res.byCat) do
    for _, c in ipairs(r.recipe.categories) do if c.id == id then eq(v, c.max, id) end end
  end
  eq(r.res.rec.stars, 3)
  local s = env.app.save
  check(s.titles.first_chef and s.titles.three_star and s.titles.omurice_master, "称号")
  check(not s.titles.legend_fail and not s.titles.kogekoge, "失敗称号は付かない")
  eq(#dish.wrong, 0)
end)

test("時間制限のある工程で何もしなくても最後まで進み、結果が出る", function()
  local env = boot()
  local strat = { default = "idle", ingredient = "perfect", tool = "perfect", egg = "perfect", art = "none" }
  local r, dish = cook(env, strat)
  eq(r.res.score, 30, "えらぶ工程の点だけ")
  eq(dish.eggsIn, 0); eq(dish.foldL, 0); eq(dish.cutsDone, 0)
  check(env.app.save.titles.geijutsu, "包む工程の大失敗で げいじゅつ家")
end)

test("まちがった材料4つ・道具ぜんぶまちがいでも進行でき、完成品に反映される", function()
  local env = boot()
  local r, dish = cook(env, { default = "perfect", ingredient = "wrong", tool = "wrong", egg = "wrong" })
  eq(r.res.byCat.ingredient, 0); eq(r.res.byCat.tool, 0)
  eq(dish.wrongPicks, 4); eq(dish.refilled, 4)
  eq(#dish.wrong, 5, "材料4つ＋たまごの代わり1つ")
  check(env.app.save.titles.nazo, "なぞの りょうり")
  eq(r.res.score, 70, "道具・材料以外は満点")
end)

-- 完成品の描画記録から、指定した色に近い図形を数える
local function countDraws(env, dish, pred)
  local R = require("rendering.food_renderer")
  env.log.enabled = true; env.log.calls = {}
  R.drawOmurice(dish, 160, 110, 1.0, 0)
  env.log.enabled = false
  local n = 0
  for _, c in ipairs(env.log.calls) do if pred(c) then n = n + 1 end end
  return n, env.log.calls
end
local function near(c, r, g, b, tol)
  tol = tol or 0.03
  return math.abs(c.color[1] - r) < tol and math.abs(c.color[2] - g) < tol and math.abs(c.color[3] - b) < tol
end

test("卵を真っ黒にすると完成品も黒い（こげこげシェフ）", function()
  local env = boot()
  local r, dish = cook(env, { default = "perfect", heat = "burn" })
  eq(dish.eggCook, 1)
  check(env.app.save.titles.kogekoge, "こげこげシェフ")
  local black = countDraws(env, dish, function(c) return c.name == "ellipse" and near(c, 0.12, 0.10, 0.10) end)
  check(black >= 1, "黒い卵が描かれていない")
  local DS = require("core.dish_state")
  local good = countDraws(env, DS.ideal(1), function(c) return c.name == "ellipse" and near(c, 0.12, 0.10, 0.10) end)
  eq(good, 0, "ふつうの卵は黒くない")
end)

test("卵の殻が完成品に反映される（からだらけ名人）", function()
  local env = boot()
  local r, dish = cook(env, { default = "perfect", crack = "shell" })
  eq(dish.shellEggs, 2)
  check(env.app.save.titles.karadarake, "からだらけ名人")
  local shells = countDraws(env, dish, function(c) return c.name == "polygon" and near(c, 1, 0.97, 0.9, 0.01) end)
  eq(shells, 6, "殻のかけら 2こ×3")
  local DS = require("core.dish_state")
  eq(countDraws(env, DS.ideal(1), function(c) return c.name == "polygon" and near(c, 1, 0.97, 0.9, 0.01) end), 0)
end)

test("ご飯のはみ出しが完成品に反映される", function()
  local env = boot()
  local r, dish = cook(env, { default = "perfect", wrap = "spill" })
  eq(dish.spill, 1)
  local R = require("rendering.food_renderer")
  local DS = require("core.dish_state")
  local function riceWidth(d)
    local rc = R.riceColor(d.riceCook, d.ketchup, d.riceBurn)
    local w = 0
    local _, calls = countDraws(env, d, function() return false end)
    for _, c in ipairs(calls) do
      if c.name == "ellipse" and near(c, rc[1], rc[2], rc[3], 0.001) and c.args[4] > w then w = c.args[4] end
    end
    return w
  end
  local good = DS.ideal(dish.seed)
  good.riceCook, good.ketchup, good.riceBurn = dish.riceCook, dish.ketchup, dish.riceBurn
  check(riceWidth(dish) > riceWidth(good) * 1.3, "はみ出したご飯が大きく描かれていない")
end)

test("描いたケチャップが完成品と記録に反映される", function()
  local env = boot()
  local r, dish = cook(env, "perfect")
  check(#dish.ketchupArt >= 1, "ケチャップのデータ")
  local n = countDraws(env, dish, function(c) return c.name == "line" and near(c, 0.90, 0.12, 0.10) end)
  check(n >= 1, "ケチャップの線が描かれていない")
  local saved = env.app.save.history[1].dish
  eq(#saved.ketchupArt, #dish.ketchupArt, "記録にも残る")
end)

test("ご飯大ばくはつ・まぜまぜ大王の称号", function()
  local env = boot()
  local r, dish = cook(env, { default = "perfect", fry = "scatter", mix = "splatter" })
  check(dish.riceScatter >= 0.999, "ご飯の飛び散り " .. dish.riceScatter)
  check(dish.splatter >= 0.999, "卵の飛び散り " .. dish.splatter)
  check(env.app.save.titles.rice_bomb and env.app.save.titles.mazemaze, "称号")
end)

test("セーブ後に再起動しても記録が残る", function()
  local env = boot()
  cook(env, "perfect")
  local files = env.files
  check(files["save.dat"], "セーブファイル")
  local env2 = boot(files)
  local s = env2.app.save
  eq(s.recipes.omurice.best, 100); eq(s.recipes.omurice.plays, 1); eq(#s.history, 1)
  check(s.titles.omurice_master)
  -- ずかんで過去の料理を開いて再描画できる
  env2.app.scenes:go("collection", {}); frame(env2, true)
  local col = env2.app.scenes.current
  col.tab = 3; frame(env2, true)
  env2.Input.pressRaw(100, 56, true); env2.Input.releaseRaw(100, 56, true)
  frame(env2, true)
  eq(col.sel, 1, "記録をタッチで開ける")
  for _ = 1, 10 do frame(env2, true) end
end)

test("連続プレイで前回の料理の状態が残らない・称号は重複しない", function()
  local env = boot()
  local r1, d1 = cook(env, { default = "perfect", ingredient = "wrong", heat = "burn" })
  local count1 = env.app.save.titleCount
  local r2, d2 = cook(env, "perfect")
  check(d1 ~= d2, "料理の状態は作り直される")
  eq(#d2.wrong, 0); check(d2.eggCook < 0.7, "前回のこげが残っていない")
  eq(r2.res.score, 100)
  local r3 = cook(env, "perfect")
  eq(#r3.res.newTitles, 0, "3回目は新しい称号なし")
  local ids, n = {}, 0
  for id, order in pairs(env.app.save.titles) do
    check(not ids[order], "同じ順番の称号が2つ"); ids[order] = true; n = n + 1
  end
  eq(n, env.app.save.titleCount, "称号の数")
  check(env.app.save.titleCount > count1)
  eq(env.app.save.recipes.omurice.plays, 3)
  eq(env.app.save.recipes.omurice.best, 100)
end)

test("10回・30回完成の称号、でんせつの しっぱい、記録は最新20件", function()
  local env = boot()
  local Result = require("scenes.result")
  local DS = require("core.dish_state")
  local recipe = env.app.recipes.omurice
  for i = 1, 30 do
    local res = Result.commit(env.app, recipe, DS.ideal(i), {})
    if i == 1 then
      eq(res.score, 0)
      local got = {}
      for _, t in ipairs(res.newTitles) do got[t.id] = true end
      check(got.legend_fail and got.first_chef, "でんせつの しっぱい")
    end
    if i == 9 then check(not env.app.save.titles.never_give_up) end
    if i == 10 then check(env.app.save.titles.never_give_up, "10回") end
    if i == 29 then check(not env.app.save.titles.love_cooking) end
  end
  check(env.app.save.titles.love_cooking, "30回")
  eq(#env.app.save.history, 20)
  eq(env.app.save.history[1].no, 30, "いちばん新しい記録が先頭")
end)

test("一時停止中は調理時間が進まない", function()
  local env = boot()
  local app = env.app
  app.scenes:go("cooking", { recipeId = "omurice" }); frame(env)
  local sc = app.scenes.current
  local bot = Bot.new(app, "perfect", env.Input)
  local n = 0
  while not (sc.phase == "play" and sc.game.timeLimit) do
    bot:step(); frame(env); n = n + 1
    check(n < 5000, "時間制限のある工程に入れない")
  end
  for _ = 1, 30 do frame(env) end
  local before = sc.timeLeft
  env.Input.padButton("start")
  check(sc.overlay == "pause", "STARTで一時停止")
  for _ = 1, 600 do frame(env, true) end
  eq(sc.timeLeft, before, "止まっている")
  env.Input.padButton("start")
  for _ = 1, 60 do frame(env) end
  check(sc.timeLeft < before - 0.9, "再開すると進む")
  -- B で確認画面、いいえで戻る、はいでメニューへ
  env.Input.padButton("b"); check(sc.overlay == "confirm")
  local t2 = sc.timeLeft
  for _ = 1, 60 do frame(env) end
  eq(sc.timeLeft, t2, "確認画面でも止まる")
  env.Input.padButton("b"); check(sc.overlay == nil)
  env.Input.padButton("b"); env.Input.padButton("a")
  frame(env)
  eq(app.scenes.currentName, "menu")
end)

test("説明画面では時間が進まず、「はじめる」で始まる", function()
  local env = boot()
  local app = env.app
  app.scenes:go("cooking", { recipeId = "omurice", practice = { step = 2, game = 2 } }); frame(env)
  local sc = app.scenes.current
  eq(sc.phase, "explain")
  local t0 = sc.timeLeft
  for _ = 1, 300 do frame(env, true) end
  eq(sc.timeLeft, t0)
  local b = sc.startBtn
  env.Input.pressRaw(b.x + b.w / 2, b.y + b.h / 2, true); env.Input.releaseRaw(b.x + b.w / 2, b.y + b.h / 2, true)
  frame(env)
  eq(sc.phase, "play")
end)

test("練習モードは記録に反映しない", function()
  local env = boot()
  local app = env.app
  local Practice = require("scenes.practice")
  local items = Practice.list(app.recipes.omurice)
  eq(#items, 8, "練習できるミニゲーム")
  for _, it in ipairs(items) do
    app.scenes:go("cooking", { recipeId = "omurice", practice = { step = it.step, game = it.game } }); frame(env)
    local sc = app.scenes.current
    local bot = Bot.new(app, "perfect", env.Input)
    local n = 0
    while sc.phase ~= "practiceEnd" do
      bot:step(); frame(env, n % 5 == 0); n = n + 1
      check(n < 60 * 60, "練習が終わらない: " .. it.module)
    end
    frame(env, true)
  end
  eq(app.save.recipes.omurice, nil, "記録なし")
  eq(#app.save.history, 0)
end)

test("でたらめなタッチ・画面外ドラッグ・連打でも落ちない（全シーン）", function()
  local env = boot()
  local app = env.app
  math.randomseed(42)
  local scenesList = { "title", "menu", "recipe_select", "practice", "collection", "cooking" }
  for _, name in ipairs(scenesList) do
    app.scenes:go(name, { recipeId = "omurice" }); frame(env)
    for i = 1, 1500 do
      local r = math.random()
      local x, y = math.random(-100, 500), math.random(-100, 400)
      if r < 0.3 then env.Input.pressRaw(x, y, true)
      elseif r < 0.6 then env.Input.moveRaw(x, y, true)
      elseif r < 0.75 then env.Input.releaseRaw(x, y, true)
      elseif r < 0.8 then env.Input.padButton(({ "a", "b", "start", "x", "dpup", "dpleft", "rightshoulder" })[math.random(1, 7)])
      end
      if app.scenes.currentName == "title" and name ~= "title" then app.scenes:go(name, { recipeId = "omurice" }) end
      frame(env, i % 3 == 0)
    end
  end
end)

test("効果音を鳴らしている（主な音がそろっている）", function()
  local env = boot()
  local Audio = require("core.audio")
  Audio.log = {}
  cook(env, { default = "perfect", tool = "wrong" })
  local seen = {}
  for _, n in ipairs(Audio.log) do seen[n] = true end
  for _, n in ipairs({ "select", "correct", "fail", "chop", "crack", "mix", "sizzle", "ketchup", "chef", "fanfare", "title" }) do
    check(seen[n], "鳴っていない音: " .. n)
  end
  Audio.log = nil
end)

test("3DS ではフォントを新しく作らない（メモリ不足で本体ごと止まるのを防ぐ）", function()
  local env = boot()
  local app = env.app
  env.log.enabled = true
  for _, name in ipairs({ "title", "menu", "recipe_select", "practice", "collection" }) do
    app.scenes:go(name, { recipeId = "omurice" }); frame(env, true)
  end
  cook(env, { default = "perfect" })
  eq(env.log.newFontCount or 0, 0, "newFont の呼び出し回数")
  -- 大きさは print / printf の拡大率で変えている
  local scaled = false
  for _, c in ipairs(env.log.calls) do
    if c.name == "printf" and type(c.args[7]) == "number" and c.args[7] ~= 1 then scaled = true; break end
  end
  check(scaled, "文字の拡大・縮小が使われていない")
  env.log.enabled = false
  env.log.calls = {}
end)

print(string.format("\n結果: %d PASS / %d FAIL", passed, failed))
if failed > 0 then
  for _, n in ipairs(failures) do print("  失敗: " .. n) end
  os.exit(1)
end
