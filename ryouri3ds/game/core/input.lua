-- 入力の共通化：タッチ（マウス）とボタンをシーンへ配る
local platform = require("core.platform")

local Input = {}
Input.down = false
Input.x, Input.y = 0, 0
Input.target = nil -- 入力を受け取るオブジェクト（シーンマネージャ）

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

return Input
