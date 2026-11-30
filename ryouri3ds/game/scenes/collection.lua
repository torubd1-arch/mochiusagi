-- ずかん：作った料理・しょうごう・過去の完成料理（最新20件）
local A = require("rendering.art")
local UI = require("rendering.ui")
local Stage = require("rendering.stage")
local R = require("rendering.food_renderer")
local Chef = require("characters.chef")
local DS = require("core.dish_state")
local Ach = require("data.achievements")
local U = require("core.util")

local Col = {}
Col.__index = Col

local TABS = { { id = "dish", label = "りょうり" }, { id = "title", label = "しょうごう" }, { id = "log", label = "きろく" } }
local PER_PAGE = 5

function Col.new(app)
  local self = setmetatable({ app = app, t = 0, tab = 1, page = 1, sel = nil, titleSel = nil }, Col)
  self.chef = Chef.new()
  self.chef:set("normal")
  self.recipe = app.recipes.omurice
  self.titles = Ach.list(self.recipe)
  self.tabBtns = {}
  for i, tb in ipairs(TABS) do
    self.tabBtns[i] = { x = 4 + (i - 1) * 106, y = 4, w = 102, h = 32, label = tb.label, size = 14 }
  end
  self.backBtn = { x = 4, y = 206, w = 80, h = 30, label = "もどる", color = { 0.9, 0.9, 0.9 }, size = 14 }
  self.prevBtn = { x = 180, y = 206, w = 62, h = 30, label = "まえ", size = 14, color = UI.YELLOW }
  self.nextBtn = { x = 252, y = 206, w = 62, h = 30, label = "つぎ", size = 14, color = UI.YELLOW }
  -- 保存データの料理を、描画できる形にととのえておく
  self.history = {}
  for i, h in ipairs(app.save.history) do
    self.history[i] = { score = h.score, stars = h.stars, no = h.no, parts = h.parts, dish = DS.sanitize(h.dish) }
  end
  return self
end

function Col:pages() return math.max(1, math.ceil(#self.history / PER_PAGE)) end

function Col:rowRect(i)
  return { x = 14, y = 42 + (i - 1) * 32, w = 292, h = 28 }
end

function Col:titleRect(i)
  local col, row = (i - 1) % 2, math.floor((i - 1) / 2)
  return { x = 8 + col * 154, y = 42 + row * 26, w = 150, h = 23 }
end

function Col:pressed(x, y)
  if self.sel then
    self.sel = nil
    self.app.audio.play("select")
    return
  end
  for i, b in ipairs(self.tabBtns) do
    if UI.hit(b, x, y) then self.tab = i; self.titleSel = nil; self.app.audio.play("select"); return end
  end
  if UI.hit(self.backBtn, x, y) then self.app.audio.play("select"); self.app.scenes:go("menu", {}); return end
  local tab = TABS[self.tab].id
  if tab == "log" then
    if UI.hit(self.prevBtn, x, y) and self.page > 1 then self.page = self.page - 1; self.app.audio.play("select"); return end
    if UI.hit(self.nextBtn, x, y) and self.page < self:pages() then self.page = self.page + 1; self.app.audio.play("select"); return end
    for i = 1, PER_PAGE do
      local idx = (self.page - 1) * PER_PAGE + i
      if self.history[idx] and U.inRect(x, y, self:rowRect(i)) then
        self.sel = idx
        self.app.audio.play("correct")
        return
      end
    end
  elseif tab == "title" then
    for i = 1, #self.titles do
      if U.inRect(x, y, self:titleRect(i)) then self.titleSel = i; self.app.audio.play("select"); return end
    end
  end
end

function Col:button(b)
  if b == "b" then
    if self.sel then self.sel = nil else self.app.scenes:go("menu", {}) end
  elseif b == "r" or b == "right" then self.tab = self.tab % 3 + 1; self.sel = nil
  elseif b == "l" or b == "left" then self.tab = (self.tab + 1) % 3 + 1; self.sel = nil
  elseif b == "a" and self.sel then self.sel = nil end
end

function Col:update(dt)
  self.t = self.t + dt
  self.chef:update(dt)
end

function Col:drawTop()
  Stage.topBackground(self.t)
  Stage.header("ずかん")
  local tab = TABS[self.tab].id
  local save = self.app.save
  if self.sel then
    local h = self.history[self.sel]
    A.rect(10, 30, 380, 200, { 1, 1, 1 }, 12)
    UI.text("No." .. h.no .. "  " .. h.score .. "てん", 20, 36, 22, UI.RED)
    for i = 1, 3 do A.star(260 + i * 28, 50, 11, i <= h.stars and { 1, 0.85, 0.2 } or { 0.85, 0.85, 0.85 }, 0) end
    for i, c in ipairs(self.recipe.categories) do
      local col, row = (i - 1) % 2, math.floor((i - 1) / 2)
      local x, y = 24 + col * 186, 72 + row * 24
      local v = type(h.parts) == "table" and tonumber(h.parts[c.id]) or 0
      UI.text(c.label, x, y, 14, UI.INK)
      UI.text(v .. "/" .. c.max, x + 120, y, 14, UI.INK)
    end
    local d = h.dish
    local stage = DS.EGG_STAGE_NAMES[DS.eggStage(d.eggCook)]
    UI.text("たまご：" .. stage .. "  から：" .. d.shellEggs .. "こ  まちがい：" .. #d.wrong .. "こ", 20, 176, 12, UI.INK, "left", 360)
    UI.text("タッチで もどる", 0, 206, 12, UI.INK, "center", 400)
    return
  end
  if tab == "dish" then
    local r = save.recipes.omurice or { best = 0, plays = 0, stars = {} }
    Stage.chefWithBubble(self.chef, r.plays > 0 and "オムライスは きみの とくいりょうりだね！" or "まだ つくって いないぞ！ つくってみよう！", { by = 36, bh = 56 })
    A.rect(150, 100, 240, 96, { 1, 1, 1 }, 12)
    UI.text("オムライス", 150, 106, 18, UI.RED, "center", 240)
    UI.text("さいこう " .. r.best .. "てん", 150, 132, 16, UI.INK, "center", 240)
    UI.text("つくった かず " .. r.plays .. "回", 150, 154, 14, UI.INK, "center", 240)
    for i = 1, 3 do A.star(236 + i * 22, 182, 9, r.stars[i] and { 1, 0.85, 0.2 } or { 0.85, 0.85, 0.85 }, 0) end
  elseif tab == "title" then
    local count = 0
    for _, t in ipairs(self.titles) do if save.titles[t.id] then count = count + 1 end end
    local text = "しょうごう " .. count .. " / " .. #self.titles .. "\nタッチすると くわしく みられるぞ"
    if self.titleSel then
      local t = self.titles[self.titleSel]
      if save.titles[t.id] then text = "「" .. t.name .. "」\n" .. (t.hint or "")
      else text = "？？？\nまだ ひみつだ！" end
    end
    Stage.chefWithBubble(self.chef, text, { by = 40, bh = 70 })
  else
    local text = #self.history > 0 and ("さいきん つくった りょうりだ！\n（さいしん " .. #self.history .. "こ）") or "まだ きろくが ないぞ！"
    Stage.chefWithBubble(self.chef, text, { by = 40, bh = 70 })
  end
end

function Col:drawBottom()
  A.tiles(0, 0, 320, 240)
  if self.sel then
    local h = self.history[self.sel]
    R.drawOmurice(h.dish, 160, 112, 1.35, self.t)
    UI.text("No." .. h.no, 4, 4, 14, UI.INK, "left", nil, true)
    return
  end
  for i, b in ipairs(self.tabBtns) do
    b.color = i == self.tab and UI.ORANGE or { 0.92, 0.9, 0.86 }
    UI.button(b, i == self.tab)
  end
  local tab = TABS[self.tab].id
  local save = self.app.save
  if tab == "dish" then
    local best = self.history[1]
    local r = save.recipes.omurice
    A.rect(14, 44, 292, 154, { 1, 0.97, 0.88 }, 12)
    if r and r.plays > 0 and best then
      -- いちばん点の高い記録を見せる
      local top = best
      for _, h in ipairs(self.history) do if h.score > top.score then top = h end end
      R.drawOmurice(top.dish, 110, 120, 0.85, self.t)
      UI.text("ベスト", 200, 70, 16, UI.ORANGE, "center", 100)
      UI.text(top.score .. "てん", 200, 96, 24, UI.RED, "center", 100, true)
    else
      UI.text("？？？", 14, 104, 28, { 0.6, 0.6, 0.6 }, "center", 292)
    end
  elseif tab == "title" then
    for i, t in ipairs(self.titles) do
      local rc = self:titleRect(i)
      local got = save.titles[t.id]
      A.rect(rc.x, rc.y, rc.w, rc.h, got and { 1.0, 0.92, 0.6 } or { 0.9, 0.9, 0.9 }, 6, i == self.titleSel and 3 or 1.5)
      UI.text(got and t.name or "？？？", rc.x, rc.y + 4, 12, got and UI.INK or { 0.55, 0.55, 0.55 }, "center", rc.w)
    end
  else
    if #self.history == 0 then
      UI.text("まだ ないよ", 0, 110, 18, UI.INK, "center", 320)
    end
    for i = 1, PER_PAGE do
      local idx = (self.page - 1) * PER_PAGE + i
      local h = self.history[idx]
      if h then
        local rc = self:rowRect(i)
        A.rect(rc.x, rc.y, rc.w, rc.h, { 1, 1, 1 }, 6, 1.5)
        love.graphics.setColor(R.eggColor(h.dish.eggCook))
        love.graphics.ellipse("fill", rc.x + 20, rc.y + 14, 12, 8)
        UI.text("No." .. h.no, rc.x + 40, rc.y + 6, 14, UI.INK)
        UI.text(h.score .. "てん", rc.x + 120, rc.y + 6, 14, UI.RED)
        for s = 1, 3 do A.star(rc.x + 200 + s * 22, rc.y + 14, 7, s <= h.stars and { 1, 0.85, 0.2 } or { 0.85, 0.85, 0.85 }, 0, 1, 1) end
      end
    end
    if self:pages() > 1 then
      UI.button(self.prevBtn)
      UI.button(self.nextBtn)
      UI.text(self.page .. "/" .. self:pages(), 120, 214, 14, UI.INK, "center", 60)
    end
  end
  UI.button(self.backBtn)
end

return Col
