-- 6つのステージの内容（数の調整は config.lua、位置は layouts.lua）
local layouts = require("stages.layouts")
local C = require("config")

local S = {}

-- kidMode … 子どもの動き方
--   wander：歩き回る / arrive：とびらから入ってきて歩き回る / seated：席にすわっている / nap：ふとんで寝ている
-- types   … 出る要求の種類と重み（events.lua の TYPES）
S.list = {
  {
    id = "s1", no = 1, name = "とうえん", place = "ほいくえんの げんかん", clock = { 8, 30 }, clockEnd = { 9, 0 },
    bgm = "stage", kidMode = "arrive", playerStart = { 300, 110 },
    types = { greet = 1, shoes = 1, bag = 1, cry = 1 },
    tips = { "ちかくで A ボタン → したの がめんで おせわ！", "ふきだしの ゲージが なくなる まえに いこう" },
  },
  {
    id = "s2", no = 2, name = "あそびの じかん", place = "ほいくしつ", clock = { 9, 30 }, clockEnd = { 11, 30 },
    bgm = "stage", kidMode = "wander", playerStart = { 200, 120 },
    types = { toy = 3, fight_toy = 2, toilet = 2, tidy_toys = 2, cry = 2 },
    tips = { "ようきゅうが いくつも でるよ", "あかい ふきだしから いそいで いこう" },
  },
  {
    id = "s3", no = 3, name = "きゅうしょく", place = "きゅうしょくしつ", clock = { 11, 45 }, clockEnd = { 12, 45 },
    bgm = "stage", kidMode = "seated", playerStart = { 200, 140 },
    types = { serve = 2, okawari = 2, drink = 2, spill = 2, dishes = 1, handwash = 2 },
    tips = { "ぎゅうにゅうを こぼすかも…！", "つくえの まわりを まわって おせわ しよう" },
  },
  {
    id = "s4", no = 4, name = "おひるね", place = "おひるねべや", clock = { 13, 0 }, clockEnd = { 14, 30 },
    bgm = "nap", kidMode = "nap", playerStart = { 200, 142 },
    types = { futon = 1, lull = 1, blanket = 1, woke = 1 },
    tips = { "みんな ねむたい じかん", "しずかに そーっと おせわ しよう" },
  },
  {
    id = "s5", no = 5, name = "そとあそび", place = "えんてい", clock = { 15, 0 }, clockEnd = { 16, 0 },
    bgm = "stage", kidMode = "wander", playerStart = { 210, 150 },
    types = { sandplay = 2, injury = 2, drink = 2, sand_tidy = 2, hat = 2, fight = 2 },
    tips = { "いちばん いそがしい ステージ！", "はしって あちこち いこう" },
  },
  {
    id = "s6", no = 6, name = "かえりの じかん", place = "ほいくえんの げんかん", clock = { 16, 30 }, clockEnd = { 17, 0 },
    bgm = "stage", kidMode = "wander", playerStart = { 250, 120 },
    types = { bagprep = 1, forgot = 1, shoes_on = 1, handover = 2, bye = 1 },
    tips = { "おうちの ひとが おむかえに くるよ", "さいごまで がんばろう！" },
  },
}

S.byId = {}
for _, st in ipairs(S.list) do
  st.layout = layouts[st.id]
  st.cfg = C.STAGES[st.id]
  S.byId[st.id] = st
end

return S
