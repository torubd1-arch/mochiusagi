-- 画面も音も無い環境でゲームを動かすための、にせものの love。
-- 描画命令は数えるだけ（引数に NaN が来ないかは調べる）。
local F = {}

function F.install(opts)
  opts = opts or {}
  local log = { calls = 0, draws = 0, images = 0, quads = 0, newFontCount = 0, released = 0, imagePaths = {} }
  local font = {}
  function font:getHeight() return 16 end
  function font:getWidth(s) return #tostring(s) * 6 end
  function font:getWrap(s, w)
    local lines = {}
    for line in (tostring(s) .. "\n"):gmatch("(.-)\n") do lines[#lines + 1] = line end
    return w, lines
  end

  local function checkNums(name, ...)
    local args = { ... }
    for i = 1, select("#", ...) do
      local v = args[i]
      if type(v) == "number" then assert(v == v, name .. " の引数 " .. i .. " が NaN") end
    end
    log.calls = log.calls + 1
  end

  local graphics = {
    setColor = function(r, g, b, a)
      if type(r) == "table" then r, g, b, a = r[1], r[2], r[3], r[4] end
      assert(type(r) == "number" and type(g) == "number" and type(b) == "number", "setColor に数値以外")
      assert(r == r and g == g and b == b and (a == nil or a == a), "setColor に NaN")
    end,
    getFont = function() return font end,
    newFont = function() log.newFontCount = log.newFontCount + 1; return font end,
    setFont = function() end,
    getDimensions = function(screen) if screen == "bottom" then return 320, 240 end return 400, 240 end,
    getWidth = function() return 400 end,
    getHeight = function() return 240 end,
    newImage = function(path)
      assert(type(path) == "string", "newImage にパス以外")
      log.imagePaths[#log.imagePaths + 1] = path
      if opts.missingImages then error("no image") end
      -- 本物の 3DS 版（LÖVE Potion 3.0.2）は t3x しか読めない
      if opts.console ~= false and not path:match("%.t3x$") then error("Could not decode image: " .. path) end
      log.images = log.images + 1
      local img = { path = path }
      function img:setFilter() end
      function img:release() log.released = log.released + 1 end
      function img:getWidth() return 512 end
      function img:getHeight() return 512 end
      return img
    end,
    newQuad = function(x, y, w, h, sw, sh)
      checkNums("newQuad", x, y, w, h, sw, sh)
      assert(w > 0 and h > 0, "newQuad の大きさが 0")
      log.quads = log.quads + 1
      return { x, y, w, h }
    end,
    draw = function(img, q, ...)
      assert(type(img) == "table", "draw に画像以外")
      checkNums("draw", ...)
      log.draws = log.draws + 1
    end,
  }
  for _, name in ipairs({ "circle", "ellipse", "rectangle", "polygon", "line", "arc", "print", "printf", "points" }) do
    graphics[name] = function(...) checkNums(name, ...) end
  end
  for _, name in ipairs({ "setLineWidth", "push", "pop", "translate", "rotate", "scale", "setScissor", "origin",
    "setBackgroundColor", "set3D", "clear", "present", "setLineJoin", "setDefaultFilter" }) do
    graphics[name] = function() end
  end

  local files = opts.files or {}
  local filesystem = {
    getInfo = function(name) if files[name] then return { type = "file" } end return nil end,
    read = function(name) return files[name] end,
    write = function(name, data)
      if opts.writeFails then return false end
      files[name] = data; return true
    end,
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
    function s:release() end
    return s
  end

  _G.love = {
    _console = (opts.console ~= false) and "3DS" or nil,
    graphics = graphics,
    filesystem = filesystem,
    audio = { newSource = function(path) return source(path) end },
    timer = { getTime = function() return 0 end },
    joystick = { getJoysticks = function() return opts.joysticks or {} end },
  }
  return { log = log, files = files, played = played }
end

return F
