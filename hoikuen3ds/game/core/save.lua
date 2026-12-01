-- ハイスコア（上位5件）と設定の保存。
-- データは Lua のテーブル表記の文字列で保存し、読み込み時は空の環境で評価して型を検査する。
-- 壊れていても既定値で起動できるようにし、書き込みに失敗してもゲームは止めない。
local Save = {}

Save.FILE = "hoikuen.dat"
Save.BACKUP = "hoikuen.bak"
Save.VERSION = 1
Save.RANK_MAX = 5
Save.NAME_MAX = 6 -- 名前の最大文字数

-- ファイル操作の差し替え口（テストでは偽物を入れる）
Save.fs = nil

local function defaultFs()
  return {
    read = function(name)
      local okInfo, info = pcall(love.filesystem.getInfo, name, "file")
      if not okInfo or not info then return nil end
      local ok, data = pcall(love.filesystem.read, name)
      if ok and type(data) == "string" then return data end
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
    ranking = {},  -- 高い順。{ score, name, rank, date, sat }
    plays = 0,
    lastName = "せんせい",
    settings = { bgm = true, se = true },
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
  if depth > 8 then out[#out + 1] = "nil"; return end
  local t = type(v)
  if t == "number" then out[#out + 1] = fmtNumber(v)
  elseif t == "boolean" then out[#out + 1] = v and "true" or "false"
  elseif t == "string" then out[#out + 1] = string.format("%q", v)
  elseif t == "table" then
    out[#out + 1] = "{"
    local n = #v
    for i = 1, n do ser(v[i], out, depth + 1); out[#out + 1] = "," end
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
  if type(str) ~= "string" or #str == 0 or #str > 200000 then return nil end
  if not str:match("^return ") then return nil end
  -- 関数呼び出しなど、データ以外のものは受け付けない
  if str:find("function", 1, true) or str:find("%(") then return nil end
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

-- UTF-8 の文字数で切る
local function cutName(s)
  if type(s) ~= "string" then return nil end
  local out, n = {}, 0
  for ch in s:gmatch("[%z\1-\127\194-\244][\128-\191]*") do
    if ch:match("^[%c]$") then return nil end
    n = n + 1
    if n > Save.NAME_MAX then break end
    out[#out + 1] = ch
  end
  if n == 0 then return nil end
  return table.concat(out)
end
Save.cutName = cutName

local RANKS = { S = true, A = true, B = true, C = true, D = true }

function Save.sanitize(raw)
  local d = Save.defaults()
  if type(raw) ~= "table" then return d end
  if type(raw.ranking) == "table" then
    for i = 1, #raw.ranking do
      local r = raw.ranking[i]
      if type(r) == "table" and type(r.score) == "number" and r.score == r.score then
        d.ranking[#d.ranking + 1] = {
          score = math.floor(num(r.score, 0, 9999999, 0)),
          name = cutName(r.name) or "せんせい",
          rank = RANKS[r.rank] and r.rank or "D",
          date = type(r.date) == "string" and #r.date <= 16 and r.date or "",
          sat = math.floor(num(r.sat, 0, 100, 0)),
        }
      end
    end
    table.sort(d.ranking, function(a, b) return a.score > b.score end)
    while #d.ranking > Save.RANK_MAX do table.remove(d.ranking) end
  end
  d.plays = math.floor(num(raw.plays, 0, 999999, 0))
  d.lastName = cutName(raw.lastName) or d.lastName
  if type(raw.settings) == "table" then
    if type(raw.settings.bgm) == "boolean" then d.settings.bgm = raw.settings.bgm end
    if type(raw.settings.se) == "boolean" then d.settings.se = raw.settings.se end
  end
  return d
end

function Save.load()
  local f = fs()
  for _, name in ipairs({ Save.FILE, Save.BACKUP }) do
    local ok, str = pcall(f.read, name)
    local raw = ok and str and Save.deserialize(str)
    if raw then return Save.sanitize(raw), name end
  end
  return Save.defaults(), nil
end

-- 書き込みが途中で失敗しても前のデータが残るよう、先にバックアップを作る
function Save.write(data)
  local ok, res = pcall(function()
    local f = fs()
    local str = Save.serialize(data)
    local old = f.read(Save.FILE)
    if old and Save.deserialize(old) then f.write(Save.BACKUP, old) end
    return f.write(Save.FILE, str)
  end)
  return ok and res == true
end

-- ランキングに入る順位（入らなければ nil）
function Save.rankPosition(data, score)
  for i = 1, Save.RANK_MAX do
    local r = data.ranking[i]
    if not r or score > r.score then return i end
  end
  return nil
end

-- ランキングに登録する。入った順位を返す
function Save.addRecord(data, rec)
  local pos = Save.rankPosition(data, rec.score)
  if not pos then return nil end
  table.insert(data.ranking, pos, {
    score = math.floor(rec.score), name = cutName(rec.name) or "せんせい",
    rank = RANKS[rec.rank] and rec.rank or "D", date = rec.date or "", sat = math.floor(rec.sat or 0),
  })
  while #data.ranking > Save.RANK_MAX do table.remove(data.ranking) end
  return pos
end

return Save
