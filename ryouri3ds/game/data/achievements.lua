-- 称号の定義と判定（love に依存しない）
-- check(c) の c = { score, dish, plays, recipeId }
local A = {}

A.common = {
  { id = "first_chef", name = "はじめての シェフ", hint = "はじめて りょうりを かんせい",
    check = function(c) return c.plays >= 1 end },
  { id = "three_star", name = "ほし3つ シェフ", hint = "90点いじょうを とる",
    check = function(c) return c.score >= 90 end },
  { id = "kogekoge", name = "こげこげシェフ", hint = "たまごを さいごまで こがす",
    check = function(c) return c.dish.eggCook >= 0.999 end },
  { id = "karadarake", name = "からだらけ名人", hint = "たまご2こ とも からを いれる",
    check = function(c) return c.dish.shellEggs >= 2 end },
  { id = "rice_bomb", name = "ごはん大ばくはつ", hint = "ごはんを とびちらせまくる",
    check = function(c) return c.dish.riceScatter >= 0.999 end },
  { id = "mazemaze", name = "まぜまぜ大王", hint = "まぜすぎて とびちらせまくる",
    check = function(c) return c.dish.splatter >= 0.999 end },
  { id = "geijutsu", name = "げいじゅつ家", hint = "つつむのに 大しっぱい",
    check = function(c) return c.dish.wrapFail == true end },
  { id = "nazo", name = "なぞの りょうり", hint = "まちがった ざいりょうを 4こ えらぶ",
    check = function(c) return c.dish.wrongPicks >= 4 end },
  { id = "legend_fail", name = "でんせつの しっぱい", hint = "10点いかで かんせい",
    check = function(c) return c.score <= 10 end },
  { id = "never_give_up", name = "あきらめない シェフ", hint = "10回 かんせい",
    check = function(c) return c.plays >= 10 end },
  { id = "love_cooking", name = "りょうり大すき", hint = "30回 かんせい",
    check = function(c) return c.plays >= 30 end },
}

-- 料理の専用称号もまぜた一覧（表示順）
function A.list(recipe)
  local out = {}
  local inserted = false
  for _, t in ipairs(A.common) do
    out[#out + 1] = t
    if t.id == "first_chef" and recipe and recipe.titles then
      for _, rt in ipairs(recipe.titles) do out[#out + 1] = rt end
      inserted = true
    end
  end
  if not inserted and recipe and recipe.titles then
    for _, rt in ipairs(recipe.titles) do out[#out + 1] = rt end
  end
  return out
end

function A.find(id, recipes)
  for _, t in ipairs(A.common) do if t.id == id then return t end end
  for _, r in pairs(recipes or {}) do
    for _, t in ipairs(r.titles or {}) do if t.id == id then return t end end
  end
  return nil
end

-- 新しく獲得した称号を data.titles に登録し、その一覧を返す（重複登録しない）
function A.award(data, recipe, c)
  local new = {}
  for _, t in ipairs(A.list(recipe)) do
    if not data.titles[t.id] then
      local ok, res = pcall(t.check, c)
      if ok and res then
        data.titleCount = (data.titleCount or 0) + 1
        data.titles[t.id] = data.titleCount
        new[#new + 1] = t
      end
    end
  end
  return new
end

return A
