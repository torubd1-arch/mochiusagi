-- 効果音・BGM。音声ファイルが読めなくてもゲームは止めない。
local Audio = {}
Audio.se = {}
Audio.settings = { bgm = true, se = true }
Audio.bgmSource = nil
Audio.bgmName = nil
Audio.log = nil -- テスト用：鳴らした音の記録

Audio.FILES = {
  select = "select", request = "request", urgent = "urgent", success = "success", combo = "combo",
  happening = "happening", stage_end = "stage_end", newbest = "newbest", wrong = "wrong",
  cancel = "cancel", pop = "pop", wipe = "wipe", tap = "tap", start = "start", fail = "fail",
}
Audio.BGM = {
  title = "assets/bgm/title.wav", stage = "assets/bgm/stage.wav",
  nap = "assets/bgm/nap.wav", happening = "assets/bgm/happening.wav",
}
Audio.cooldown = {}

local function load(path, kind)
  if not love.audio then return nil end
  local ok, src = pcall(love.audio.newSource, path, kind)
  if ok then return src end
  return nil
end

function Audio.init(settings)
  if settings then Audio.settings = settings end
  for _, file in pairs(Audio.FILES) do
    if Audio.se[file] == nil then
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
    src:setVolume(0.5)
    if Audio.settings.bgm then src:play() end
  end)
end

function Audio.stopBgm()
  if Audio.bgmSource then pcall(function() Audio.bgmSource:stop() end) end
  -- ストリームの音声は使い終わったら解放する
  if Audio.bgmSource and Audio.bgmSource.release then pcall(function() Audio.bgmSource:release() end) end
  Audio.bgmSource = nil
  Audio.bgmName = nil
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
