-- プレビューで撮る場面の一覧
local function cur(app) return app.scenes.current end
local function playing(app, module)
  local sc = cur(app)
  return app.scenes.currentName == "cooking" and sc.phase == "play" and sc:current().cfg.module == module
end
local function practice(step, game)
  return function(app) app.scenes:go("cooking", { recipeId = "omurice", practice = { step = step, game = game } }) end
end
local function cookMain(app) app.scenes:go("cooking", { recipeId = "omurice" }) end

return {
  { name = "title", setup = function(app) app.scenes:go("title", {}) end, hold = 1.2 },
  { name = "menu", setup = function(app) app.scenes:go("menu", {}) end, hold = 0.6 },
  { name = "recipe_select", setup = function(app) app.scenes:go("recipe_select", {}) end, hold = 0.6 },
  { name = "intro", setup = cookMain, hold = 0.8 },
  { name = "select_ingredient", setup = cookMain, bot = { default = "perfect", ingredient = "wrong" }, fast = 4,
    untilFn = function(app) return playing(app, "select_ingredient") and #cur(app).game.picked >= 2 end, hold = 0.35 },
  { name = "select_tool_oops", setup = cookMain, bot = { default = "perfect", tool = "wrong" }, fast = 6,
    untilFn = function(app) return playing(app, "select_tool") and cur(app).game.phase == "fix" end, hold = 0.5 },
  { name = "step_title", setup = cookMain, bot = "perfect", fast = 6,
    untilFn = function(app) local sc = cur(app); return sc.phase == "stepTitle" and sc.qi >= 4 end, hold = 0.6 },
  { name = "explain_cut", setup = practice(2, 2), hold = 0.6 },
  { name = "cutting", setup = practice(2, 2), bot = "perfect", keepBot = true,
    untilFn = function(app) return playing(app, "cutting") and #cur(app).game.allAcc >= 4 end, hold = 0.25 },
  { name = "frying", setup = practice(3, 2), bot = "perfect", keepBot = true,
    untilFn = function(app) return playing(app, "frying") and cur(app).game.cook > 0.35 end, hold = 0.1 },
  { name = "frying_smoke", setup = practice(3, 2), bot = { default = "idle" },
    each = function(app, t)
      local sc = cur(app)
      if sc.phase == "explain" then sc:startPlay() end
      if sc.phase == "play" then sc.game.heat = 3; sc.game.ketchup = 0.9 end
    end,
    untilFn = function(app) return playing(app, "frying") and cur(app).game.burn > 0.7 end, hold = 0.1 },
  { name = "cracking", setup = practice(4, 2), bot = "perfect", keepBot = true,
    untilFn = function(app) return playing(app, "cracking") and cur(app).game.anim ~= nil and cur(app).game.anim.t > 0.15 end, hold = 0 },
  { name = "mixing", setup = practice(5, 2), bot = "perfect", keepBot = true,
    untilFn = function(app) return playing(app, "mixing") and cur(app).game.mix > 0.45 end, hold = 0 },
  { name = "mixing_splatter", setup = practice(5, 2), bot = { default = "perfect", mix = "splatter" }, keepBot = true,
    untilFn = function(app) return playing(app, "mixing") and cur(app).game.splatter > 0.5 end, hold = 0 },
  { name = "heating_good", setup = practice(6, 2), bot = "perfect",
    untilFn = function(app) return playing(app, "heating") and cur(app).game.cook > 0.5 end, hold = 0 },
  { name = "heating_half", setup = practice(6, 2), bot = "perfect",
    untilFn = function(app) return playing(app, "heating") and cur(app).game.cook > 0.3 end, hold = 0 },
  { name = "heating_black", setup = practice(6, 2), bot = { default = "perfect", heat = "burn" }, fast = 4,
    untilFn = function(app) return playing(app, "heating") and cur(app).game.cook >= 0.98 end, hold = 0.2 },
  { name = "wrapping", setup = practice(7, 1), bot = "perfect", keepBot = true,
    untilFn = function(app) return playing(app, "wrapping") and cur(app).game.doneL and cur(app).game.drag ~= nil end, hold = 0.05 },
  { name = "plating", setup = practice(7, 2), bot = "perfect", keepBot = true,
    untilFn = function(app) return playing(app, "plating") and cur(app).game.drag ~= nil and cur(app).game.x > 150 end, hold = 0 },
  { name = "decorating", setup = cookMain, bot = "perfect", fast = 8, keepBot = true,
    untilFn = function(app) return playing(app, "decorating") and #cur(app).dish.ketchupArt >= 1 and cur(app).game.stroke == nil end, hold = 0.1 },
  { name = "reaction", setup = practice(6, 2), bot = { default = "perfect", heat = "burn" }, fast = 4,
    untilFn = function(app) return cur(app).phase == "reaction" end, hold = 0.6 },
  { name = "pause", setup = practice(2, 2), bot = "perfect",
    untilFn = function(app) return playing(app, "cutting") end,
    each = function(app, t) local sc = cur(app); if sc.phase == "play" and not sc.overlay and t > 1 then sc:setPause(true) end end, hold = 1.5 },
  { name = "result_eat", setup = cookMain, bot = "perfect", fast = 10,
    untilFn = function(app) return app.scenes.currentName == "result" and cur(app).phaseT > 1.2 end, hold = 0 },
  { name = "result_great", setup = cookMain, bot = "perfect", fast = 10,
    each = function(app) local sc = cur(app); if app.scenes.currentName == "result" and sc.phase ~= "reveal" and sc.phase ~= "menu" and sc.phaseT > 0.2 then sc:proceed() end end,
    untilFn = function(app) return app.scenes.currentName == "result" and cur(app).phase == "reveal" and cur(app).phaseT > 1.4 end, hold = 0 },
  { name = "result_title", setup = cookMain, bot = { default = "perfect", heat = "burn", crack = "shell", ingredient = "wrong" }, fast = 10,
    each = function(app) local sc = cur(app); if app.scenes.currentName == "result" and sc.phase ~= "title" and sc.phase ~= "menu" and sc.phaseT > 1 then sc:proceed() end end,
    untilFn = function(app) return app.scenes.currentName == "result" and cur(app).phase == "title" and cur(app).phaseT > 0.6 end, hold = 0 },
  { name = "result_shock", setup = cookMain, bot = { default = "idle", ingredient = "wrong", tool = "wrong", egg = "wrong", art = "none" }, fast = 10,
    each = function(app) local sc = cur(app); if app.scenes.currentName == "result" and sc.phase ~= "reveal" and sc.phase ~= "menu" and sc.phaseT > 0.2 then sc:proceed() end end,
    untilFn = function(app) return app.scenes.currentName == "result" and cur(app).phase == "reveal" and cur(app).phaseT > 1.2 end, hold = 0 },
  { name = "result_menu_detail", setup = cookMain, bot = { default = "perfect", wrap = "burst", mix = "splatter" }, fast = 10,
    each = function(app) local sc = cur(app); if app.scenes.currentName == "result" and sc.phase ~= "menu" and sc.phaseT > 0.9 then sc:proceed() end
      if app.scenes.currentName == "result" and sc.phase == "menu" then sc.detail = true end end,
    untilFn = function(app) return app.scenes.currentName == "result" and cur(app).phase == "menu" end, hold = 0.3 },
  { name = "collection_titles", setup = function(app) app.scenes:go("collection", {}); app.scenes:applyPending(); cur(app).tab = 2; cur(app).titleSel = 1 end, hold = 0.4 },
  { name = "collection_log", setup = function(app) app.scenes:go("collection", {}); app.scenes:applyPending(); cur(app).tab = 3 end, hold = 0.4 },
  { name = "collection_detail", setup = function(app) app.scenes:go("collection", {}); app.scenes:applyPending(); cur(app).tab = 3; cur(app).sel = 2 end, hold = 0.4 },
  { name = "practice", setup = function(app) app.scenes:go("practice", {}) end, hold = 0.4 },
}
