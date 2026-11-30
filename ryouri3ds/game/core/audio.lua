-- 効果音・BGM。音声ファイルが読めなくてもゲームは止めない。
local Audio = {}
Audio.se = {}
Audio.settings = { bgm = true, se = true }
Audio.bgmSource = nil
Audio.bgmName = nil
Audio.log = nil -- テスト用：鳴らした音の記録

Audio.FILES = {
  select = "select", correct = "correct", wrong = "wrong", chop = "chop", crack = "crack",
  mix = "mix", sizzle = "sizzle", ketchup = "ketchup", scatter = "scatter", fail = "fail",
  chef = "chef", fanfare = "fanfare", title = "title", tear = "fail", newbest = "newbest",
}
Audio.BGM = { kitchen = "assets/bgm/kitchen.wav", menu = "assets/bgm/menu.wav" }

local function load(path, kind)
  if not love.audio then return nil end
  local ok, src = pcall(love.audio.newSource, path, kind)
  if ok then return src end
  return nil
end

function Audio.init(settings)
  if settings then Audio.settings = settings end
  for name, file in pairs(Audio.FILES) do
    if not Audio.se[file] then
      Audio.se[file] = load("assets/sounds/" .. file .. ".wav", "static") or false
    end
  end
end

function Audio.play(name)
  if Audio.log then Audio.log[#Audio.log + 1] = name end
  if not Audio.settings.se then return end
  local file = Audio.FILES[name]
  local src = file and Audio.se[file]
  if not src then return end
  pcall(function()
    src:stop()
    src:play()
  end)
end

function Audio.playBgm(name)
  if Audio.bgmName == name and Audio.bgmSource then
    if Audio.settings.bgm and not Audio.bgmSource:isPlaying() then pcall(function() Audio.bgmSource:play() end) end
    return
  end
  Audio.stopBgm()
  Audio.bgmName = name
  local path = Audio.BGM[name]
  if not path then return end
  local src = load(path, "stream")
  if not src then return end
  Audio.bgmSource = src
  pcall(function()
    src:setLooping(true)
    src:setVolume(0.55)
    if Audio.settings.bgm then src:play() end
  end)
end

function Audio.stopBgm()
  if Audio.bgmSource then pcall(function() Audio.bgmSource:stop() end) end
  Audio.bgmSource = nil
  Audio.bgmName = nil
end

function Audio.applySettings()
  if Audio.bgmSource then
    pcall(function()
      if Audio.settings.bgm then Audio.bgmSource:play() else Audio.bgmSource:pause() end
    end)
  end
end

-- 一時停止中は BGM を止める
function Audio.pauseAll(p)
  if Audio.bgmSource then
    pcall(function()
      if p then Audio.bgmSource:pause() elseif Audio.settings.bgm then Audio.bgmSource:play() end
    end)
  end
end

return Audio
