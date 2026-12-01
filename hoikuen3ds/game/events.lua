-- 要求（子どもからのおねがい）とハプニングの管理（1ステージ分）。
-- 画面には依存しない。ステージのシーンが update を呼び、お世話の開始・成功・中断を伝える。
local C = require("config")
local U = require("core.util")

local E = {}

-- ===== 要求の種類 =====
-- bubble … 上画面のふきだし / list … 下画面の一覧 / icon … アイコン（atlas の名前）
-- mg     … ミニゲーム（minigames/ のファイル名）/ variant … ミニゲームの中身の種類
-- limit  … 制限時間の範囲（秒）/ target … kid（子ども1人）, pair（2人）, spot（場所）
-- mood   … 待っているあいだの子どものようす / tag … 性格で出やすさが変わる種類
-- score  … care（+100）か nakanaori（+150）/ after … 成功後（leave：帰る、sleep：寝る）
E.TYPES = {
  greet = { bubble = "おはよう！", list = "あいさつ したい", icon = "ic_hand", mg = "rhythm", variant = "greet", limit = { 12, 18 }, target = "kid", mood = "call", tag = "amae" },
  shoes = { bubble = "くつ！", list = "くつを しまいたい", icon = "ic_shoe", mg = "drag", variant = "shoes", limit = { 12, 18 }, target = "kid", mood = "call", tag = "tidy" },
  bag = { bubble = "かばん！", list = "かばんを かたづけたい", icon = "ic_bag", mg = "drag", variant = "bag", limit = { 12, 18 }, target = "kid", mood = "call", tag = "slow" },
  cry = { bubble = "えーん！", list = "ないちゃった", icon = "ic_tear", mg = "nade", variant = "cry", limit = { 10, 15 }, target = "kid", mood = "cry", tag = "amae" },
  toy = { bubble = "おもちゃ！", list = "おもちゃが ほしい", icon = "ic_toy", mg = "drag", variant = "toy", limit = { 10, 16 }, target = "kid", mood = "call", tag = "toy" },
  fight_toy = { bubble = "かして！", list = "おもちゃの とりあい", icon = "ic_fight", mg = "nakanaori", variant = "toy", limit = { 10, 15 }, target = "pair", mood = "angry", tag = "toy", score = "nakanaori" },
  toilet = { bubble = "せんせー！", list = "トイレに いきたい", icon = "ic_toilet", mg = "search", variant = "toilet", limit = { 8, 12 }, target = "kid", mood = "sweat", tag = "genki" },
  tidy_toys = { bubble = "ちらかってる", list = "おもちゃが ちらかってる", icon = "ic_blocks", mg = "drag", variant = "tidy", limit = { 12, 18 }, target = "spot", spot = "scatter", tag = "tidy" },
  serve = { bubble = "おなか すいた", list = "きゅうしょくを まってる", icon = "ic_meal", mg = "drag", variant = "serve", limit = { 12, 18 }, target = "kid", mood = "call", tag = "slow" },
  okawari = { bubble = "おかわり！", list = "おかわり したい", icon = "ic_okawari", mg = "drag", variant = "okawari", limit = { 10, 16 }, target = "kid", mood = "call", tag = "genki" },
  drink = { bubble = "おみず！", list = "のみものが ほしい", icon = "ic_cup", mg = "drag", variant = "drink", limit = { 10, 16 }, target = "kid", mood = "call", tag = "genki" },
  spill = { bubble = "こぼしちゃった！", list = "ぎゅうにゅうが こぼれた", icon = "ic_milk", mg = "wipe", variant = "milk", limit = { 10, 15 }, target = "spot", spot = "spill", tag = "genki" },
  dishes = { bubble = "ごちそうさま", list = "しょっきを かたづけたい", icon = "ic_dish", mg = "drag", variant = "dishes", limit = { 12, 18 }, target = "kid", mood = "call", tag = "tidy" },
  handwash = { bubble = "てを あらう", list = "てを あらいたい", icon = "ic_soap", mg = "wash", variant = "wash", limit = { 12, 18 }, target = "kid", mood = "call", tag = "slow" },
  futon = { bubble = "ふとん！", list = "ふとんを しいてほしい", icon = "ic_futon", mg = "drag", variant = "futon", limit = { 12, 18 }, target = "kid", mood = "call", tag = "sleep", after = "sleep", need = "sleeping" },
  lull = { bubble = "ねむれない…", list = "ねむれない", icon = "ic_moon", mg = "rhythm", variant = "lull", limit = { 12, 18 }, target = "kid", mood = "call", tag = "sleep", after = "sleep", need = "sleeping" },
  blanket = { bubble = "さむい…", list = "もうふが とれちゃった", icon = "ic_blanket", mg = "drag", variant = "blanket", limit = { 10, 16 }, target = "kid", mood = "sleepnb", tag = "genki", after = "sleep", need = "sleeping" },
  woke = { bubble = "えーん！", list = "おきちゃった", icon = "ic_tear", mg = "nade", variant = "woke", limit = { 10, 15 }, target = "kid", mood = "cry", tag = "sleep", after = "sleep", need = "sleeping" },
  sandplay = { bubble = "おしろ つくろ", list = "すなあそび したい", icon = "ic_bucket", mg = "drag", variant = "castle", limit = { 12, 18 }, target = "kid", mood = "call", tag = "toy" },
  injury = { bubble = "いたいよー", list = "ころんじゃった", icon = "ic_bandage", mg = "aid", variant = "aid", limit = { 10, 15 }, target = "kid", mood = "cry", tag = "genki" },
  sand_tidy = { bubble = "ちらかってる", list = "すなばの おもちゃ", icon = "ic_bucket", mg = "drag", variant = "sandtidy", limit = { 12, 18 }, target = "spot", spot = "scatter", tag = "tidy" },
  hat = { bubble = "ぼうしが ない！", list = "ぼうしを なくした", icon = "ic_hat", mg = "search", variant = "hat", limit = { 10, 16 }, target = "kid", mood = "sweat", tag = "genki" },
  fight = { bubble = "けんか！", list = "けんか しちゃった", icon = "ic_fight", mg = "nakanaori", variant = "fight", limit = { 10, 15 }, target = "pair", mood = "angry", tag = "genki", score = "nakanaori" },
  bagprep = { bubble = "かばん！", list = "かえる したく", icon = "ic_bag", mg = "drag", variant = "bagprep", limit = { 12, 18 }, target = "kid", mood = "call", tag = "slow" },
  forgot = { bubble = "ない！ない！", list = "わすれものが ある", icon = "ic_glass", mg = "search", variant = "forgot", limit = { 10, 16 }, target = "kid", mood = "sweat", tag = "tidy" },
  shoes_on = { bubble = "くつ はかせて", list = "くつを はきたい", icon = "ic_shoe", mg = "drag", variant = "shoeson", limit = { 12, 18 }, target = "kid", mood = "call", tag = "slow" },
  handover = { bubble = "おむかえ！", list = "おむかえが きた", icon = "ic_house", mg = "search", variant = "parent", limit = { 12, 18 }, target = "kid", mood = "call", tag = "amae", after = "leave", max = 2 },
  bye = { bubble = "さようなら！", list = "さようならを したい", icon = "ic_hand", mg = "rhythm", variant = "bye", limit = { 12, 18 }, target = "kid", mood = "call", tag = "amae" },
  -- ハプニングだけで出るもの
  sandy = { bubble = "すなだらけ！", list = "すなだらけに なった", icon = "ic_bucket", mg = "wipe", variant = "sand", limit = { 12, 18 }, target = "kid", mood = "sweat", tag = "genki" },
  lost = { bubble = "おとしもの", list = "おとしものが ちらばった", icon = "ic_bag", mg = "drag", variant = "lost", limit = { 12, 18 }, target = "spot", spot = "scatter", tag = "tidy" },
}
for id, t in pairs(E.TYPES) do t.id = id end

-- ===== ハプニング =====
E.HAPPENINGS = {
  toybox = { title = "おもちゃ だいばくはつ！", type = "tidy_toys", spawn = "nearToybox" },
  crybaby = { title = "なきむし パニック！", type = "cry", spawn = "chain" },
  milk = { title = "ぎゅうにゅう だいこうずい！", type = "spill", spawn = "spots" },
  sand = { title = "すなば だいこんらん！", type = "sandy", spawn = "kids" },
  napfail = { title = "おひるね だいしっぱい！", type = "woke", spawn = "chain" },
  forgetfest = { title = "わすれもの たいかい！", type = "lost", spawn = "spots" },
}
for id, h in pairs(E.HAPPENINGS) do h.id = id end

-- 散らかったものの絵
local SCATTER = {
  tidy_toys = { { "o_ball", "o_car", "o_bear" }, { "o_blocks", "o_ball", "o_car" }, { "o_bear", "o_blocks", "o_dino" } },
  sand_tidy = { { "o_bucket", "o_shovel", "o_ball" }, { "o_shovel", "o_bucket", "o_castle" } },
  lost = { { "o_bottle", "o_towel", "o_hat" }, { "o_renraku", "o_bottle", "o_towel" } },
}

local M = {}
M.__index = M

-- ctx: { stage, kids, score, rand, onEvent(name, data) }
function E.new(ctx)
  local self = setmetatable({}, M)
  self.ctx = ctx
  self.stage = ctx.stage
  self.cfg = ctx.stage.cfg
  self.rand = ctx.rand or math.random
  self.t = 0
  self.reqs = {}
  self.nextId = (ctx.idBase or 0) + 1
  self.typeCount = {}
  self.stats = { spawned = 0, ok = 0, ng = 0, dropped = 0, normal = 0 }
  self:buildDeck()
  self:buildSchedule()
  self:setupHappening()
  return self
end

function M:emit(name, data)
  if self.ctx.onEvent then self.ctx.onEvent(name, data) end
end

-- 通常イベントの種類：どの種類も最低 floor(N/種類数) 回は出す。残りは重みで抽選
function M:buildDeck()
  local N = self.cfg.events
  local ids, total = {}, 0
  for id, w in pairs(self.stage.types) do ids[#ids + 1] = id; total = total + w end
  table.sort(ids)
  local deck = {}
  local each = math.floor(N / #ids)
  for _, id in ipairs(ids) do
    for _ = 1, each do deck[#deck + 1] = id end
  end
  -- 回数に上限がある種類（おむかえ など）は、上限より多く入れない
  local count = {}
  for _, id in ipairs(deck) do count[id] = (count[id] or 0) + 1 end
  local function allowed(id)
    local def = E.TYPES[id]
    return not (def and def.max and (count[id] or 0) >= def.max)
  end
  while #deck < N do
    local avail, sum = {}, 0
    for _, id in ipairs(ids) do
      if allowed(id) then avail[#avail + 1] = id; sum = sum + self.stage.types[id] end
    end
    if #avail == 0 then break end
    local r = self.rand() * sum
    local pick = avail[#avail]
    for _, id in ipairs(avail) do
      r = r - self.stage.types[id]
      if r <= 0 then pick = id; break end
    end
    deck[#deck + 1] = pick
    count[pick] = (count[pick] or 0) + 1
  end
  U.shuffle(deck, function(a, b) return a + math.floor(self.rand() * (b - a + 1)) end)
  self.deck = deck
end

function M:buildSchedule()
  local cfg = self.cfg
  local N = cfg.events
  local t0 = cfg.firstAt
  local t1 = cfg.time - cfg.quietEnd
  self.times = {}
  for i = 1, N do
    local f = N == 1 and 0 or (i - 1) / (N - 1)
    local t = t0 + (t1 - t0) * (f ^ (cfg.curve or 1))
    if i > 1 and i < N then t = t + (self.rand() - 0.5) * 1.2 end
    self.times[i] = U.clamp(t, t0, t1)
  end
  table.sort(self.times)
  self.nextIdx = 1
end

function M:setupHappening()
  local list = self.cfg.happenings
  self.happening = nil
  if not list or #list == 0 then return end
  local id = list[math.floor(self.rand() * #list) + 1] or list[1]
  local def = E.HAPPENINGS[id]
  if not def then return end
  local a, b = self.cfg.happenAt[1], self.cfg.happenAt[2]
  self.happening = {
    def = def, at = self.cfg.time * (a + (b - a) * self.rand()), state = "pending", reqs = {},
    uid = self.stage.id .. "_" .. id,
  }
end

-- いま出ている（待っている・お世話中の）要求
function M:active()
  local out = {}
  for _, r in ipairs(self.reqs) do
    if r.state == "wait" or r.state == "care" then out[#out + 1] = r end
  end
  return out
end

function M:activeCount()
  local n = 0
  for _, r in ipairs(self.reqs) do
    if r.state == "wait" or r.state == "care" then n = n + 1 end
  end
  return n
end

local function limitFor(self, def)
  local lo, hi = def.limit[1], def.limit[2]
  local v = (lo + (hi - lo) * self.rand()) * (self.cfg.limitScale or 1)
  return U.clamp(v, C.LIMIT_MIN, C.LIMIT_MAX)
end

-- ===== 相手えらび =====
function M:freeKids(def)
  local out = {}
  for _, k in ipairs(self.ctx.kids:free()) do
    if not def or not def.need or k.state == def.need then out[#out + 1] = k end
  end
  return out
end

local function weightedKid(self, list, def)
  local total = 0
  local ws = {}
  for i, k in ipairs(list) do
    local w = 1 + ((k.def.bias and def and k.def.bias[def.tag]) or 0)
    ws[i] = w
    total = total + w
  end
  local r = self.rand() * total
  for i, k in ipairs(list) do
    r = r - ws[i]
    if r <= 0 then return k end
  end
  return list[#list]
end

function M:spotUsed(x, y)
  for _, r in ipairs(self.reqs) do
    if r.spot and (r.state == "wait" or r.state == "care") and math.abs(r.spot.x - x) < 24 and math.abs(r.spot.y - y) < 20 then
      return true
    end
  end
  return false
end

function M:spotCandidates(def)
  local L = self.stage.layout
  local out = {}
  if def.spot == "spill" then
    for _, s in ipairs(L.seats or {}) do
      local x, y = s[1] + 20, s[2] + 2
      if x > 300 then x = s[1] - 20 end
      if not self:spotUsed(x, y) then out[#out + 1] = { x, y } end
    end
  else
    for _, p in ipairs(L.scatter or {}) do
      if not self:spotUsed(p[1], p[2]) then
        local nearPlayer = false
        local pl = self.ctx.player
        if pl and math.abs(pl.x - p[1]) < 30 and math.abs(pl.y - p[2]) < 24 then nearPlayer = true end
        if not nearPlayer then out[#out + 1] = p end
      end
    end
  end
  return out
end

-- その種類の要求が、いま出せるか（出せるなら相手を返す）
function M:pickTarget(def)
  if def.max and (self.typeCount[def.id] or 0) >= def.max then return nil end
  if def.target == "spot" then
    local cands = self:spotCandidates(def)
    if #cands == 0 then return nil end
    local p = cands[math.floor(self.rand() * #cands) + 1]
    return { spot = { x = p[1], y = p[2] } }
  end
  local kids = self:freeKids(def)
  if def.target == "pair" then
    if #kids < 2 then return nil end
    local a = weightedKid(self, kids, def)
    local best, bd = nil, 1e9
    for _, k in ipairs(kids) do
      if k ~= a then
        local d = U.dist(a.x, a.y, k.x, k.y)
        if d < bd then best, bd = k, d end
      end
    end
    return { kid = a, partner = best }
  end
  if #kids == 0 then return nil end
  return { kid = weightedKid(self, kids, def) }
end

function M:create(def, target, happening)
  local id = self.nextId
  self.nextId = self.nextId + 1
  local limit = limitFor(self, def)
  local r = {
    id = id, def = def, kid = target.kid, partner = target.partner, spot = target.spot,
    limit = limit, left = limit, state = "wait", happening = happening, urgency = 1, born = self.t,
  }
  if r.spot then
    local sets = SCATTER[def.id]
    if sets then
      r.spot.items = sets[math.floor(self.rand() * #sets) + 1]
    elseif def.id == "spill" then
      r.spot.items = { "o_puddle" }
    end
  end
  self.reqs[#self.reqs + 1] = r
  self.typeCount[def.id] = (self.typeCount[def.id] or 0) + 1
  self.stats.spawned = self.stats.spawned + 1
  if r.kid then r.kid:setRequest(r, def.mood) end
  if r.partner then r.partner:setPartner(r, r.kid) end
  self:emit("spawn", r)
  return r
end

-- 山札の先頭から、出せる種類をさがして出す
function M:spawnNormal()
  for i = 1, #self.deck do
    local def = E.TYPES[self.deck[i]]
    local target = def and self:pickTarget(def)
    if target then
      table.remove(self.deck, i)
      local r = self:create(def, target, nil)
      self.stats.normal = self.stats.normal + 1
      return r
    end
  end
  return nil
end

-- ===== ハプニング =====
function M:fireHappening(slots)
  local h = self.happening
  h.state = "active"
  local def = h.def
  local tdef = E.TYPES[def.type]
  local n = math.max(1, math.min(C.HAPPENING_SIZE, slots))
  h.size = 0
  self:emit("happening", h)
  if def.spawn == "nearToybox" or def.spawn == "spots" then
    local cands = self:spotCandidates(tdef)
    local tb = self.stage.layout.spots.toybox
    if tb then
      table.sort(cands, function(a, b) return U.dist(a[1], a[2], tb[1], tb[2]) < U.dist(b[1], b[2], tb[1], tb[2]) end)
    else
      U.shuffle(cands, function(a, b) return a + math.floor(self.rand() * (b - a + 1)) end)
    end
    for i = 1, math.min(n, #cands) do
      local r = self:create(tdef, { spot = { x = cands[i][1], y = cands[i][2] } }, h)
      h.reqs[#h.reqs + 1] = r
    end
  else
    -- 子どもに出す（chain は最初の子の近くから順に）
    local kids = self:freeKids(tdef)
    local first = kids[1] and weightedKid(self, kids, tdef)
    if first then
      table.sort(kids, function(a, b) return U.dist(a.x, a.y, first.x, first.y) < U.dist(b.x, b.y, first.x, first.y) end)
      for i = 1, math.min(n, #kids) do
        local r = self:create(tdef, { kid = kids[i] }, h)
        r.delay = def.spawn == "chain" and (i - 1) * 0.6 or 0
        h.reqs[#h.reqs + 1] = r
      end
    end
  end
  h.size = #h.reqs
  if h.size == 0 then h.state = "done"; h.solved = false end
end

function M:checkHappening()
  local h = self.happening
  if not h or h.state ~= "active" then return end
  local ok = true
  for _, r in ipairs(h.reqs) do
    if r.state == "wait" or r.state == "care" then return end
    if r.state ~= "done" then ok = false end
  end
  h.state = "done"
  h.solved = ok
  if ok then
    local pts = self.ctx.score:happeningBonus(h.uid)
    self:emit("happeningSolved", { h = h, points = pts })
  else
    self:emit("happeningOver", { h = h })
  end
end

-- ===== 毎フレーム =====
function M:update(dt)
  self.t = self.t + dt
  local cfg = self.cfg
  local cutoff = cfg.time - cfg.quietEnd
  local h = self.happening
  local happeningWaiting = false
  if h and h.state == "pending" and self.t >= h.at then
    local free = cfg.maxActive - self:activeCount()
    -- 空きが ハプニングの数 だけできたら起こす。待ちすぎたら 2 つ空いた時点で起こす
    local need = math.min(C.HAPPENING_SIZE, cfg.maxActive)
    if self.t - h.at > C.HAPPENING_WAIT then need = math.min(need, 2) end
    if free >= need or (self.t >= cutoff - 3 and free >= 1) then
      self:fireHappening(free)
    elseif self.t >= cutoff then
      h.state = "skipped"
    else
      happeningWaiting = true -- 空きができるまで通常イベントを待たせる
    end
  end
  -- 通常イベント
  while self.nextIdx <= #self.times and self.times[self.nextIdx] <= self.t and not happeningWaiting do
    if self.t > cutoff + 0.5 then
      -- 終わり直前には出さない（出せなかった分は数えない）
      self.stats.dropped = self.stats.dropped + (#self.times - self.nextIdx + 1)
      self.nextIdx = #self.times + 1
      break
    end
    if self:activeCount() >= cfg.maxActive then break end
    if not self:spawnNormal() then break end
    self.nextIdx = self.nextIdx + 1
  end
  -- 残り時間
  for _, r in ipairs(self.reqs) do
    if r.state == "wait" then
      if r.delay and r.delay > 0 then
        r.delay = r.delay - dt
      else
        r.left = r.left - dt
        local frac = r.left / r.limit
        local u = frac > C.URGENCY_YELLOW and 1 or (frac > C.URGENCY_RED and 2 or 3)
        if u > r.urgency then
          r.urgency = u
          self:emit("urgency", r)
        end
        if r.left <= 0 then self:timeout(r) end
      end
    end
  end
  -- 終わった要求は少したってから一覧から消す
  for i = #self.reqs, 1, -1 do
    local r = self.reqs[i]
    if (r.state == "done" or r.state == "fail") then
      r.gone = (r.gone or 0) + dt
      if r.gone > 3 then table.remove(self.reqs, i) end
    end
  end
end

-- ===== お世話 =====
function M:canCare(r)
  return r and r.state == "wait" and not (r.delay and r.delay > 0)
end

function M:startCare(r)
  if not self:canCare(r) then return false end
  r.state = "care"
  if r.kid then r.kid:startCare() end
  self:emit("care", r)
  return true
end

-- B ボタンで中断：未解決の待ち状態にもどす（残り時間はそのまま）
function M:abortCare(r)
  if r.state ~= "care" then return false end
  r.state = "wait"
  if r.kid then r.kid:endCare() end
  self:emit("abort", r)
  return true
end

local function release(r, result)
  if r.kid then r.kid:clearRequest(r, result) end
  if r.partner then r.partner:clearPartner(r, result) end
end

function M:complete(r)
  if r.state ~= "care" and r.state ~= "wait" then return nil end
  r.state = "done"
  local used = r.limit - r.left
  local res = self.ctx.score:careSuccess({
    id = self.stage.id .. ":" .. r.id, kind = r.def.score or "care", quick = used <= r.limit / 2,
    kidId = r.kid and r.kid.id,
  })
  self.stats.ok = self.stats.ok + 1
  release(r, "ok")
  self:emit("success", { r = r, res = res })
  self:checkHappening()
  return res
end

function M:timeout(r)
  if r.state ~= "wait" and r.state ~= "care" then return nil end
  local wasCare = r.state == "care"
  r.state = "fail"
  local diff = self.ctx.score:timeout({ id = self.stage.id .. ":" .. r.id, kidId = r.kid and r.kid.id })
  self.stats.ng = self.stats.ng + 1
  release(r, "ng")
  self:emit("timeout", { r = r, diff = diff, wasCare = wasCare })
  self:checkHappening()
  return diff
end

-- ステージの終わり：残った要求はすべて時間切れ（1回だけ減点）
function M:finish()
  for _, r in ipairs(self.reqs) do
    if r.state == "wait" or r.state == "care" then self:timeout(r) end
  end
  if self.happening and self.happening.state == "pending" then self.happening.state = "skipped" end
  self.stats.dropped = self.stats.dropped + math.max(0, #self.times - self.nextIdx + 1)
  self.nextIdx = #self.times + 1
end

return E
