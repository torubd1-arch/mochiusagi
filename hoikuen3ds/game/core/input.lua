-- 入力の共通化：タッチ（マウス）とボタンをシーンへ配り、
-- スライドパッド・十字キーの「押しっぱなし」を移動量として返す
local platform = require("core.platform")

local Input = {}
Input.down = false
Input.x, Input.y = 0, 0
Input.target = nil -- 入力を受け取るオブジェクト（シーンマネージャ）
Input.fakeAxis = nil -- テスト・自動プレイ用 {x, y}
Input.DEADZONE = 0.22

-- 3DS のボタン名 → ゲーム内の名前
local PAD = {
  a = "a", b = "b", x = "x", y = "y", start = "start", back = "select",
  dpup = "up", dpdown = "down", dpleft = "left", dpright = "right",
  leftshoulder = "l", rightshoulder = "r",
}
-- PC プレビュー用のキーボード割り当て
local KEYS = {
  ["return"] = "a", space = "a", z = "a", x = "b", escape = "b", backspace = "b",
  p = "start", s = "start", up = "up", down = "down", left = "left", right = "right",
}

function Input.setTarget(t) Input.target = t end

local function send(name, ...)
  local t = Input.target
  if t and t[name] then t[name](t, ...) end
end

function Input.pressRaw(rx, ry, console)
  local x, y, inside = platform.toBottom(rx, ry, console)
  if not inside then return end -- 上画面のクリックなどは無視
  Input.down = true
  Input.x, Input.y = x, y
  send("pressed", x, y)
end

function Input.moveRaw(rx, ry, console)
  if not Input.down then return end
  local x, y = platform.toBottom(rx, ry, console)
  Input.x, Input.y = x, y
  send("moved", x, y)
end

function Input.releaseRaw(rx, ry, console)
  if not Input.down then return end
  local x, y = platform.toBottom(rx, ry, console)
  Input.down = false
  Input.x, Input.y = x, y
  send("released", x, y)
end

-- シーン切り替えなどでドラッグ状態を強制的に解除する
function Input.cancel()
  if Input.down then
    Input.down = false
    send("released", Input.x, Input.y)
  end
end

function Input.padButton(name)
  local b = PAD[name]
  if b then send("button", b) end
end

function Input.key(key)
  local b = KEYS[key]
  if b then send("button", b) end
end

local joystick = nil
local function getJoystick()
  if joystick then return joystick end
  if not (love.joystick and love.joystick.getJoysticks) then return nil end
  local ok, list = pcall(love.joystick.getJoysticks)
  if ok and type(list) == "table" and list[1] then joystick = list[1] end
  return joystick
end

-- 移動量 (x, y)。長さは 0〜1。スライドパッド・十字キー・（PC）矢印キー
function Input.axis()
  if Input.fakeAxis then return Input.fakeAxis[1], Input.fakeAxis[2] end
  local x, y = 0, 0
  local js = getJoystick()
  if js then
    local ok1, ax = pcall(js.getGamepadAxis, js, "leftx")
    local ok2, ay = pcall(js.getGamepadAxis, js, "lefty")
    if ok1 and ok2 and type(ax) == "number" and type(ay) == "number" then
      if math.abs(ax) > 1.5 or math.abs(ay) > 1.5 then ax, ay = ax / 150, ay / 150 end -- 生の値が来たときの保険
      -- 3DS の LÖVE Potion 3.0.2 は、スライドパッドを上に倒すと lefty が「正」になる
      -- （本体の hidCircleRead の値をそのまま返すため）。PC の LÖVE は上が「負」なので、3DS では反転する
      if platform.isConsole() then ay = -ay end
      local m = math.sqrt(ax * ax + ay * ay)
      if m > Input.DEADZONE then x, y = ax, ay end
    end
    local function held(b)
      local ok, v = pcall(js.isGamepadDown, js, b)
      return ok and v
    end
    if held("dpleft") then x = -1 elseif held("dpright") then x = 1 end
    if held("dpup") then y = -1 elseif held("dpdown") then y = 1 end
  end
  if not platform.isConsole() and love.keyboard and love.keyboard.isDown then
    local ok = pcall(function()
      if love.keyboard.isDown("left") then x = -1 elseif love.keyboard.isDown("right") then x = 1 end
      if love.keyboard.isDown("up") then y = -1 elseif love.keyboard.isDown("down") then y = 1 end
    end)
    if not ok then x, y = x, y end
  end
  local m = math.sqrt(x * x + y * y)
  if m > 1 then x, y = x / m, y / m end
  return x, y
end

return Input
