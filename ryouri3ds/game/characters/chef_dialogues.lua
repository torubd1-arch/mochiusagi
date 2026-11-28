-- シェフまるの共通セリフ（料理ごとのセリフは recipes/*.lua に書く）
-- ひらがな・カタカナと小学2年生までの漢字だけを使う。
local U = require("core.util")

local D = {}

D.reaction = {
  perfect = { "かんぺきだ！ すごいぞ！", "パーフェクト！ プロみたいだ！", "おみごと！ はなまるだ！" },
  good = { "いいぞ いいぞ！", "じょうず じょうず！", "その ちょうしだ！" },
  ok = { "なかなか やるな！", "まあまあ だな！", "つぎは もっと いけるぞ！" },
  bad = { "あらら……！？", "ど、ドンマイ！", "ふしぎな かんじに なったぞ！" },
  awful = { "うわあああ！？", "な、なんじゃこりゃー！", "ひえー！ びっくりしたー！" },
}

D.moodFor = { perfect = "success", good = "thumbs", ok = "normal", bad = "confused", awful = "fail" }

function D.gradeOf(q)
  if q >= 0.95 then return "perfect" end
  if q >= 0.7 then return "good" end
  if q >= 0.4 then return "ok" end
  if q >= 0.15 then return "bad" end
  return "awful"
end

-- 試食のセリフ（得点帯ごとに複数）
D.taste = {
  great = { "うまーい！ きみは てんさいだ！", "ほっぺが おちる〜！ さいこうだ！", "これは ほしみっつの あじだー！" },
  good = { "おいしいぞ！ いい うでだ！", "うん！ これは おいしい！", "なかなかの あじだ！ グッド！" },
  odd = { "ふしぎな あじだ……！", "むむ……？ はじめての あじだ……", "こ、これは…… こせいてきだな！" },
  shock = { "なんだ この しょうげきはー！！", "ぐわーっ！ あたまが ぐるぐるだー！", "せ、せんせいの したが おどろいたー！！" },
}

D.tasteMood = { great = "delight", good = "thumbs", odd = "confused", shock = "dizzy" }

D.start = { "よーし、はじめるぞ！", "いくぞ！ よーい……スタート！", "がんばれ！ せんせいが ついてるぞ！" }
D.timeUp = { "そこまで！", "じかんだー！", "はい、おしまい！" }
D.cheer = { "がんばれー！", "いいぞ、その ちょうし！", "あと すこし！" }

function D.pick(list) return U.pick(list) or "" end

return D
