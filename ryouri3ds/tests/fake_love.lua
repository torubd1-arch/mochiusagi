-- 画面も音も無い環境でゲームを動かすための、にせものの love。
-- 描画命令は記録だけして捨てる（色と図形の記録から「完成品に反映されたか」を調べる）。
local F = {}

function F.install(opts)
  opts = opts or {}
  local log = { calls = {}, colorUses = {} }
  local currentColor = { 1, 1, 1, 1 }
  local font = {}
  function font:getHeight() return 16 end
  function font:getWidth(s) return #tostring(s) * 6 end
  function font:getWrap(s, w)
    local lines = {}
    for line in (tostring(s) .. "\n"):gmatch("(.-)\n") do lines[#lines + 1] = line end
    return w, lines
  end

  local function record(name, ...)
    if log.enabled then
      log.calls[#log.calls + 1] = { name = name, color = { currentColor[1], currentColor[2], currentColor[3], currentColor[4] }, args = { ... } }
    end
  end

  local graphics = {
    setColor = function(r, g, b, a)
      if type(r) == "table" then r, g, b, a = r[1], r[2], r[3], r[4] end
      assert(type(r) == "number" and type(g) == "number" and type(b) == "number", "setColor に数値以外")
      assert(r == r and g == g and b == b, "setColor に NaN")
      currentColor = { r, g, b, a or 1 }
    end,
    getFont = function() return font end,
    newFont = function() log.newFontCount = (log.newFontCount or 0) + 1; return font end,
    setFont = function() end,
    getDimensions = function(screen) if screen == "bottom" then return 320, 240 end return 400, 240 end,
    getWidth = function() return 400 end,
    getHeight = function() return 240 end,
    isActive = function() return true end,
  }
  for _, name in ipairs({ "circle", "ellipse", "rectangle", "polygon", "line", "arc", "print", "printf", "points" }) do
    graphics[name] = function(...)
      local args = { ... }
      for i, v in ipairs(args) do
        if type(v) == "number" then assert(v == v, name .. " の引数 " .. i .. " が NaN") end
      end
      record(name, ...)
    end
  end
  for _, name in ipairs({ "setLineWidth", "push", "pop", "translate", "rotate", "scale", "setScissor", "origin",
    "setBackgroundColor", "set3D", "clear", "present", "setLineJoin" }) do
    graphics[name] = function() end
  end

  local files = opts.files or {}
  local filesystem = {
    getInfo = function(name) if files[name] then return { type = "file" } end return nil end,
    read = function(name) return files[name] end,
    write = function(name, data) files[name] = data; return true end,
    getSaveDirectory = function() return "fake" end,
  }

  local played = {}
  local function source(path)
    local s = { path = path, playing = false }
    function s:play() self.playing = true; played[#played + 1] = path end
    function s:stop() self.playing = false end
    function s:pause() self.playing = false end
    function s:isPlaying() return self.playing end
    function s:setLooping() end
    function s:setVolume() end
    return s
  end

  _G.love = {
    _console = opts.console == false and nil or "3DS",
    graphics = graphics,
    filesystem = filesystem,
    audio = { newSource = function(path) return source(path) end },
    timer = { getTime = function() return 0 end },
  }
  return { log = log, files = files, played = played }
end

return F
