-- MG06 なかなおり：2人の話を聞いて、よい声かけをえらぶ（よい答えが2つある）
local MG = require("minigames.common")
local G = require("core.gfx")
local UI = require("ui")
local U = require("core.util")

local M = MG.extend({})

-- a / b … 2人のセリフ。choices の ok = true はどれをえらんでも成功
M.SCENES = {
  toy = {
    { a = "ぼくが さきに つかってた！", b = "わたしも つかいたいの！",
      choices = { { "じゅんばんに つかおう", true }, { "いっしょに あそぼう", true }, { "せんせいが ぜんぶ つかっちゃお", false } } },
    { a = "その きょうりゅう かして！", b = "いま あそんでるの！",
      choices = { { "おわったら かしてあげようね", true }, { "かして って いえたね", true }, { "きょうりゅうは おひるね ちゅう", false } } },
    { a = "つみき とった！", b = "さきに つかってたもん！",
      choices = { { "ふたりで おしろを つくろう", true }, { "じゅんばんこ しようね", true }, { "つみきで ドミノ たおし！", false } } },
  },
  fight = {
    { a = "おしたー！", b = "わざとじゃ ないもん！",
      choices = { { "ふたりの おはなし きかせて", true }, { "ごめんねって いえるかな", true }, { "せんせいも おしちゃうぞ〜", false } } },
    { a = "ブランコ ずっと のってる！", b = "まだ のりたいの！",
      choices = { { "10 かぞえたら こうたい しよう", true }, { "じゅんばんこ しようね", true }, { "せんせいが のっちゃお", false } } },
    { a = "すなを かけられた！", b = "だって じゃま したもん！",
      choices = { { "どうして かけちゃったのかな？", true }, { "いっしょに やまを つくろう", true }, { "すなの おばけだぞ〜", false } } },
  },
}

function M.new(req, ctx)
  local self = setmetatable({}, M)
  MG.Base.init(self, req, ctx)
  local list = M.SCENES[req.def.variant] or M.SCENES.fight
  self.scene = list[math.floor(self.rand() * #list) + 1]
  self.title = "なかなおり"
  self.icon = "ic_fight"
  self.hint = "ふたりの はなしを きいて、こえを かけよう"
  self.bg = { 1, 0.9, 0.86 }
  local ch = {}
  for i, c in ipairs(self.scene.choices) do ch[i] = { text = c[1], ok = c[2] } end
  U.shuffle(ch, function(a, b) return a + math.floor(self.rand() * (b - a + 1)) end)
  self.buttons = {}
  for i, c in ipairs(ch) do
    self.buttons[i] = { x = 18, y = 134 + (i - 1) * 31, w = 284, h = 27, label = c.text, size = 12, ok = c.ok, color = { 1, 0.96, 0.75 } }
  end
  self.sel = 1
  self.funnyT = 0
  return self
end

function M:choose(b)
  if b.enabled == false or self.clearT then return end
  if b.ok then
    self:succeed("なかなおり！")
    self.fx:hearts(80, 90, 4)
    self.fx:hearts(240, 90, 4)
  else
    -- おもしろい答え：2人とも「えー！」
    b.enabled = false
    self.funnyT = 1.0
    self:sound("wrong")
    self:say("ふたり「えーっ！？」", UI.BLUE, 1.0)
  end
end

function M:onPress(x, y)
  for _, b in ipairs(self.buttons) do
    if UI.hit(b, x, y, 2) then self:choose(b); return end
  end
end

function M:button(b)
  if b == "b" then self:abort(); return end
  if self.clearT then return end
  if b == "up" then self.sel = (self.sel - 2) % #self.buttons + 1
  elseif b == "down" then self.sel = self.sel % #self.buttons + 1
  elseif b == "a" then self:choose(self.buttons[self.sel]) end
end

function M:play(dt)
  self.funnyT = math.max(0, self.funnyT - dt)
end

function M:drawGame()
  local g = love.graphics
  local a = self.kid and self.kid.id or "haru"
  local b = self.partner and self.partner.id or "sota"
  MG.floor({ 0.96, 0.86, 0.76 }, 110)
  local expr = self.clearT and "happy" or "angry"
  local shake = (not self.clearT and math.floor(self.t * 12) % 2 == 0) and 1 or 0
  local jump = self.funnyT > 0 and -math.floor(math.sin(self.funnyT * math.pi) * 10) or 0
  MG.drawKid(a, expr, 58 + shake, 128 + jump, 2.4)
  MG.drawKid(b, expr, 262 - shake, 128 + jump, 2.4, true)
  if not self.clearT then
    G.sprC("fx_anger", 82, 64, 1.6)
    G.sprC("fx_anger", 238, 64, 1.6)
    G.sprC("ic_fight", 160, 92, 2)
  end
  MG.speech(self.scene.a, 92, 54, 108, 10)
  MG.speech(self.scene.b, 168, 88, 108, 10)
  for i, btn in ipairs(self.buttons) do
    btn.selected = (i == self.sel)
    UI.button(btn)
  end
end

return M
