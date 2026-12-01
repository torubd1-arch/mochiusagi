-- 画面なしでゲームを動かし、決めた場面の描画命令をテキストに書き出す。
-- 使い方（hoikuen3ds フォルダで）: lua5.1 tools/preview/record.lua <出力フォルダ>
-- 書き出したファイルは tools/preview/render.py で PNG にする。
package.path = "./game/?.lua;./game/?/init.lua;./tools/preview/?.lua;./tests/?.lua;" .. package.path
local OUT = arg[1] or "preview_out"

-- ===== 記録用の love =====
local cmds
local color = { 1, 1, 1, 1 }
local lineWidth = 1
local scissor = nil
local stack = {}
local M = { 1, 0, 0, 1, 0, 0 } -- a b c d e f

local function apply(x, y)
  return M[1] * x + M[3] * y + M[5], M[2] * x + M[4] * y + M[6]
end
local function mul(n)
  local a, b, c, d, e, f = M[1], M[2], M[3], M[4], M[5], M[6]
  M = { a * n[1] + c * n[2], b * n[1] + d * n[2], a * n[3] + c * n[4], b * n[3] + d * n[4], a * n[5] + c * n[6] + e, b * n[5] + d * n[6] + f }
end
local function scaleOf() return math.sqrt(math.abs(M[1] * M[4] - M[2] * M[3])) end

local function emit(kind, pts, extra)
  if not cmds then return end
  local parts = { kind, string.format("%.3f %.3f %.3f %.3f", color[1], color[2], color[3], color[4] or 1) }
  if scissor then parts[#parts + 1] = string.format("%d %d %d %d", scissor[1], scissor[2], scissor[3], scissor[4]) else parts[#parts + 1] = "-1 -1 -1 -1" end
  parts[#parts + 1] = extra or "0"
  for i = 1, #pts - 1, 2 do
    local x, y = apply(pts[i], pts[i + 1])
    parts[#parts + 1] = string.format("%.1f %.1f", x, y)
  end
  cmds[#cmds + 1] = table.concat(parts, " ")
end

local function ellipsePts(x, y, rx, ry, a1, a2, center)
  local pts = {}
  if center then pts[1] = x; pts[2] = y end
  local n = math.max(12, math.min(64, math.floor((rx + ry) * scaleOf() / 2)))
  a1, a2 = a1 or 0, a2 or 2 * math.pi
  local steps = math.max(3, math.floor(n * math.abs(a2 - a1) / (2 * math.pi)))
  for i = 0, steps do
    local a = a1 + (a2 - a1) * i / steps
    pts[#pts + 1] = x + math.cos(a) * rx
    pts[#pts + 1] = y + math.sin(a) * ry
  end
  return pts
end

local function flat(...)
  local args = { ... }
  if type(args[1]) == "table" then return args[1] end
  return args
end

local function shape(mode, pts, closed)
  if mode == "fill" then emit("F", pts)
  else
    if closed then pts[#pts + 1] = pts[1]; pts[#pts + 1] = pts[2] end
    emit("L", pts, string.format("%.2f", lineWidth * scaleOf()))
  end
end

local function roundRect(x, y, w, h, r)
  r = math.min(r or 0, w / 2, h / 2)
  if r <= 0.5 then return { x, y, x + w, y, x + w, y + h, x, y + h } end
  local pts = {}
  local corners = { { x + w - r, y + r, -math.pi / 2, 0 }, { x + w - r, y + h - r, 0, math.pi / 2 }, { x + r, y + h - r, math.pi / 2, math.pi }, { x + r, y + r, math.pi, 1.5 * math.pi } }
  for _, c in ipairs(corners) do
    for i = 0, 5 do
      local a = c[3] + (c[4] - c[3]) * i / 5
      pts[#pts + 1] = c[1] + math.cos(a) * r; pts[#pts + 1] = c[2] + math.sin(a) * r
    end
  end
  return pts
end

local function textWidth(s, size)
  local w = 0
  for ch in s:gmatch("[%z\1-\127\194-\244][\128-\191]*") do
    w = w + (#ch == 1 and size * 0.55 or size)
  end
  return w
end

local function wrap(s, wlimit, size)
  local lines = {}
  for para in (tostring(s) .. "\n"):gmatch("(.-)\n") do
    local line, lw = "", 0
    for ch in para:gmatch("[%z\1-\127\194-\244][\128-\191]*") do
      local cw = #ch == 1 and size * 0.55 or size
      if lw + cw > wlimit and line ~= "" then
        lines[#lines + 1] = line
        line, lw = "", 0
        if ch == " " then cw = 0; ch = "" end
      end
      line = line .. ch; lw = lw + cw
    end
    lines[#lines + 1] = line
  end
  return lines
end

local function newFontObj(size)
  size = type(size) == "number" and size or 14
  local f = { size = size }
  function f:getHeight() return math.floor(size * 1.25) end
  function f:getWidth(s) return textWidth(tostring(s), size) end
  function f:getWrap(s, w) return w, wrap(s, w, size) end
  return f
end
local curFont = newFontObj(14)

local function textCmd(s, x, y)
  if not cmds or s == "" then return end
  local px, py = apply(x, y)
  cmds[#cmds + 1] = string.format("T %.3f %.3f %.3f %.3f %s %.1f %.1f %.1f %s", color[1], color[2], color[3], color[4] or 1,
    scissor and string.format("%d %d %d %d", scissor[1], scissor[2], scissor[3], scissor[4]) or "-1 -1 -1 -1",
    curFont.size * scaleOf(), px, py, tostring(s):gsub("\n", " "))
end

local function imageCmd(img, q, x, y, r, sx, sy, ox, oy)
  if not cmds or not img then return end
  x, y, r = x or 0, y or 0, r or 0
  sx = sx or 1
  sy = sy or sx
  ox, oy = ox or 0, oy or 0
  local save = { M[1], M[2], M[3], M[4], M[5], M[6] }
  mul({ 1, 0, 0, 1, x, y })
  local c, s = math.cos(r), math.sin(r)
  mul({ c, s, -s, c, 0, 0 })
  mul({ sx, 0, 0, sy, 0, 0 })
  mul({ 1, 0, 0, 1, -ox, -oy })
  cmds[#cmds + 1] = string.format("I %.3f %.3f %.3f %.3f %s %s %d %d %d %d %.4f %.4f %.4f %.4f %.3f %.3f",
    color[1], color[2], color[3], color[4] or 1,
    scissor and string.format("%d %d %d %d", scissor[1], scissor[2], scissor[3], scissor[4]) or "-1 -1 -1 -1",
    img.path, q[1], q[2], q[3], q[4], M[1], M[2], M[3], M[4], M[5], M[6])
  M = save
end

local graphics = {
  draw = function(img, q, ...)
    if type(q) ~= "table" or not q.isQuad then
      imageCmd(img, { 0, 0, img.w or 512, img.h or 512, isQuad = true }, q, ...)
    else
      imageCmd(img, q, ...)
    end
  end,
  newImage = function(path) return { path = path, setFilter = function() end, release = function() end } end,
  newQuad = function(x, y, w, h) return { x, y, w, h, isQuad = true } end,
  setDefaultFilter = function() end,
  setColor = function(r, g, b, a)
    if type(r) == "table" then r, g, b, a = r[1], r[2], r[3], r[4] end
    color = { r, g, b, a or 1 }
  end,
  setLineWidth = function(w) lineWidth = w end,
  push = function() stack[#stack + 1] = { M[1], M[2], M[3], M[4], M[5], M[6] } end,
  pop = function() M = table.remove(stack) or { 1, 0, 0, 1, 0, 0 } end,
  origin = function() M = { 1, 0, 0, 1, 0, 0 } end,
  translate = function(x, y) mul({ 1, 0, 0, 1, x, y }) end,
  scale = function(sx, sy) mul({ sx, 0, 0, sy or sx, 0, 0 }) end,
  rotate = function(a) local c, s = math.cos(a), math.sin(a); mul({ c, s, -s, c, 0, 0 }) end,
  setScissor = function(x, y, w, h) if x then scissor = { x, y, w, h } else scissor = nil end end,
  circle = function(mode, x, y, r) shape(mode, ellipsePts(x, y, r, r), true) end,
  ellipse = function(mode, x, y, rx, ry) shape(mode, ellipsePts(x, y, rx, ry), true) end,
  rectangle = function(mode, x, y, w, h, rx) shape(mode, roundRect(x, y, w, h, rx), true) end,
  polygon = function(mode, ...) local p = flat(...); local q = {}; for i, v in ipairs(p) do q[i] = v end; shape(mode, q, true) end,
  line = function(...) local p = flat(...); local q = {}; for i, v in ipairs(p) do q[i] = v end; shape("line", q, false) end,
  arc = function(mode, a, b, c, d, e, f)
    local arctype, x, y, r, a1, a2 = "pie", a, b, c, d, e
    if type(a) == "string" then arctype, x, y, r, a1, a2 = a, b, c, d, e, f end
    if mode == "fill" then shape("fill", ellipsePts(x, y, r, r, a1, a2, true), true)
    else shape("line", ellipsePts(x, y, r, r, a1, a2, arctype ~= "open"), arctype == "closed") end
  end,
  points = function() end,
  print = function(s, x, y) textCmd(tostring(s), x or 0, y or 0) end,
  printf = function(s, x, y, w, align)
    local lines = wrap(s, w, curFont.size)
    for i, l in ipairs(lines) do
      local lw = textWidth(l, curFont.size)
      local ox = 0
      if align == "center" then ox = (w - lw) / 2 elseif align == "right" then ox = w - lw end
      textCmd(l, x + ox, y + (i - 1) * curFont:getHeight())
    end
  end,
  newFont = function(a, b) return newFontObj(type(a) == "number" and a or b) end,
  setFont = function(f) curFont = f end,
  getFont = function() return curFont end,
  setBackgroundColor = function() end,
  getDimensions = function() return 400, 480 end,
  newFileData = function() end,
}

local files = {}
_G.love = {
  graphics = graphics,
  filesystem = {
    getInfo = function(n) if files[n] then return { type = "file" } end end,
    read = function(n) return files[n] end,
    write = function(n, d) files[n] = d; return true end,
  },
  joystick = { getJoysticks = function() return {} end },
  timer = { getTime = function() return 0 end },
  audio = { newSource = function() return { play = function() end, stop = function() end, pause = function() end, isPlaying = function() return false end, setLooping = function() end, setVolume = function() end } end },
  event = { quit = function() end },
}

dofile("game/main.lua")
love.load()
local app = _G.APP
local Bot = require("bot")
local Input = require("core.input")
local shots = require("shots")

os.execute("mkdir -p " .. OUT)
local DT = 1 / 60
for i, shot in ipairs(shots) do
  math.randomseed(shot.seed or 7)
  if shot.setup then shot.setup(app) end
  app.scenes:applyPending()
  local bot = shot.bot and Bot.new(app, shot.bot, Input) or nil
  local t, frames, hold = 0, 0, shot.hold or 0
  local ready = false
  while true do
    frames = frames + 1
    if bot then bot:step() end
    if shot.each then shot.each(app, t) end
    love.update(DT)
    t = t + DT
    if not ready and (shot.untilFn == nil or shot.untilFn(app)) then
      ready = true
      if not shot.keepBot then bot = nil end
    end
    if ready then
      hold = hold - DT
      if hold <= 0 then break end
    end
    if frames > 60 * 600 then print("timeout " .. shot.name); break end
  end
  cmds = {}
  M = { 1, 0, 0, 1, 0, 0 }; stack = {}; scissor = nil
  love.draw()
  local f = io.open(string.format("%s/shot_%02d_%s.txt", OUT, i, shot.name), "w")
  f:write(table.concat(cmds, "\n"))
  f:close()
  cmds = nil
  print(string.format("shot %02d %s (%d frames)", i, shot.name, frames))
end
