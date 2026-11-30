-- シーン管理：現在のシーンへ更新・描画・入力を中継する
local SM = {}
SM.__index = SM

function SM.new(app)
  return setmetatable({ app = app, current = nil, nextScene = nil, registry = {} }, SM)
end

function SM:register(name, module) self.registry[name] = module end

-- 切り替えはフレームの区切りで行う（入力処理の途中で消えないように）
function SM:go(name, params)
  self.nextScene = { name = name, params = params or {} }
end

function SM:applyPending()
  local n = self.nextScene
  if not n then return end
  self.nextScene = nil
  local module = self.registry[n.name]
  assert(module, "unknown scene: " .. tostring(n.name))
  if self.current and self.current.exit then self.current:exit() end
  self.current = module.new(self.app, n.params)
  self.currentName = n.name
end

function SM:update(dt)
  self:applyPending()
  if self.current and self.current.update then self.current:update(dt) end
  self:applyPending()
end

function SM:drawTop() if self.current and self.current.drawTop then self.current:drawTop() end end
function SM:drawBottom() if self.current and self.current.drawBottom then self.current:drawBottom() end end

function SM:pressed(x, y) if self.current and self.current.pressed then self.current:pressed(x, y) end end
function SM:moved(x, y) if self.current and self.current.moved then self.current:moved(x, y) end end
function SM:released(x, y) if self.current and self.current.released then self.current:released(x, y) end end
function SM:button(b) if self.current and self.current.button then self.current:button(b) end end

return SM
