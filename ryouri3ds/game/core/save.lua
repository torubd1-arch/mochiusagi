-- セーブデータの読み書き。
-- データは Lua のテーブル表記の文字列で保存し、読み込み時は空の環境で評価して
-- 型を検査する。壊れていても既定値で起動できるようにする。
local Save = {}

Save.FILE = "save.dat"
Save.BACKUP = "save.bak"
Save.VERSION = 1
Save.HISTORY_MAX = 20

-- ファイル操作の差し替え口（テストでは偽物を入れる）
Save.fs = nil

local function defaultFs()
  return {
    read = function(name)
      if not love.filesystem.getInfo(name, "file") then return nil end
      local ok, data = pcall(love.filesystem.read, name)
      if ok then return data end
      return nil
    end,
    write = function(name, data)
      local ok, res = pcall(love.filesystem.write, name, data)
      return ok and res ~= false
    end,
  }
end

local function fs()
  if not Save.fs then Save.fs = defaultFs() end
  return Save.fs
end

function Save.defaults()
  return {
    version = Save.VERSION,
    recipes = {},        -- [recipeId] = { best, plays, bestStars, stars = {[1]=true,..} }
    titles = {},         -- [titleId] = 獲得した順番の数字
    titleCount = 0,
    settings = { bgm = true, se = true },
    history = {},        -- 新しい順。最大 HISTORY_MAX 件
  }
end

-- ===== 書き出し =====
local function isIdent(s) return type(s) == "string" and s:match("^[%a_][%w_]*$") ~= nil end

local function fmtNumber(n)
  if n ~= n or n == math.huge or n == -math.huge then return "0" end
  if n == math.floor(n) and math.abs(n) < 1e15 then return string.format("%d", n) end
  return string.format("%.4g", n)
end

local function ser(v, out, depth)
  if depth > 12 then out[#out + 1] = "nil"; return end
  local t = type(v)
  if t == "number" then out[#out + 1] = fmtNumber(v)
  elseif t == "boolean" then out[#out + 1] = v and "true" or "false"
  elseif t == "string" then out[#out + 1] = string.format("%q", v)
  elseif t == "table" then
    out[#out + 1] = "{"
    local n = #v
    for i = 1, n do ser(v[i], out, depth + 1); out[#out + 1] = "," end
    -- 配列以外のキーは順番を固定して書き出す（差分が安定するように）
    local keys = {}
    for k in pairs(v) do
      if not (type(k) == "number" and k >= 1 and k <= n and k == math.floor(k)) then keys[#keys + 1] = k end
    end
    table.sort(keys, function(a, b) return tostring(a) < tostring(b) end)
    for _, k in ipairs(keys) do
      if isIdent(k) then out[#out + 1] = k
      elseif type(k) == "number" then out[#out + 1] = "[" .. fmtNumber(k) .. "]"
      else out[#out + 1] = "[" .. string.format("%q", tostring(k)) .. "]" end
      out[#out + 1] = "="
      ser(v[k], out, depth + 1)
      out[#out + 1] = ","
    end
    out[#out + 1] = "}"
  else
    out[#out + 1] = "nil"
  end
end

function Save.serialize(data)
  local out = { "return " }
  ser(data, out, 0)
  return table.concat(out)
end

-- ===== 読み込み =====
function Save.deserialize(str)
  if type(str) ~= "string" or #str == 0 or #str > 2000000 then return nil end
  if not str:match("^return ") then return nil end
  -- 関数呼び出しなど、データ以外のものは受け付けない
  if str:find("function", 1, true) then return nil end
  local chunk = loadstring(str, "save")
  if not chunk then return nil end
  setfenv(chunk, {})
  local ok, res = pcall(chunk)
  if not ok or type(res) ~= "table" then return nil end
  return res
end

local function num(v, lo, hi, def)
  if type(v) ~= "number" or v ~= v then return def end
  if v < lo then return lo end
  if v > hi then return hi end
  return v
end

-- 読み込んだテーブルの型を確かめ、足りないところを既定値で埋める
function Save.sanitize(raw)
  local d = Save.defaults()
  if type(raw) ~= "table" then return d end
  if type(raw.recipes) == "table" then
    for id, r in pairs(raw.recipes) do
      if type(id) == "string" and type(r) == "table" then
        local stars = {}
        if type(r.stars) == "table" then
          for i = 1, 3 do if r.stars[i] == true then stars[i] = true end end
        end
        d.recipes[id] = {
          best = math.floor(num(r.best, 0, 100, 0)),
          plays = math.floor(num(r.plays, 0, 999999, 0)),
          bestStars = math.floor(num(r.bestStars, 0, 3, 0)),
          stars = stars,
        }
      end
    end
  end
  if type(raw.titles) == "table" then
    for id, order in pairs(raw.titles) do
      if type(id) == "string" then
        d.titles[id] = math.floor(num(order, 0, 9999, 0))
      end
    end
  end
  d.titleCount = math.floor(num(raw.titleCount, 0, 9999, 0))
  for _, o in pairs(d.titles) do if o > d.titleCount then d.titleCount = o end end
  if type(raw.settings) == "table" then
    if type(raw.settings.bgm) == "boolean" then d.settings.bgm = raw.settings.bgm end
    if type(raw.settings.se) == "boolean" then d.settings.se = raw.settings.se end
  end
  if type(raw.history) == "table" then
    for i = 1, #raw.history do
      local h = raw.history[i]
      if type(h) == "table" and type(h.recipe) == "string" and type(h.dish) == "table" then
        d.history[#d.history + 1] = {
          recipe = h.recipe,
          score = math.floor(num(h.score, 0, 100, 0)),
          stars = math.floor(num(h.stars, 0, 3, 0)),
          no = math.floor(num(h.no, 0, 999999, 0)),
          parts = type(h.parts) == "table" and h.parts or {},
          dish = h.dish,
        }
        if #d.history >= Save.HISTORY_MAX then break end
      end
    end
  end
  return d
end

function Save.load()
  local f = fs()
  for _, name in ipairs({ Save.FILE, Save.BACKUP }) do
    local str = f.read(name)
    local raw = str and Save.deserialize(str)
    if raw then return Save.sanitize(raw), name end
  end
  return Save.defaults(), nil
end

-- 書き込みが途中で失敗しても前のデータが残るよう、先にバックアップを作る
function Save.write(data)
  local f = fs()
  local str = Save.serialize(data)
  local old = f.read(Save.FILE)
  if old and Save.deserialize(old) then f.write(Save.BACKUP, old) end
  local ok = f.write(Save.FILE, str)
  return ok
end

return Save
