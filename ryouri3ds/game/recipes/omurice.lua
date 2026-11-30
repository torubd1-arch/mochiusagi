-- 料理データ：オムライス
-- ミニゲームはここの設定（対象食材・制限時間・評価のパラメータ・セリフ）を受け取って動く。
-- 新しい料理を足すときは、このファイルと同じ形のデータを recipes/ に追加する。
return {
  id = "omurice",
  name = "オムライス",
  available = true,

  intro = {
    { mood = "cheer", text = "やあ！ せんせいの シェフまるだ！" },
    { mood = "explain", text = "きょうは オムライスを つくるぞ！" },
    { mood = "explain", text = "チキンライスを ふんわり たまごで つつむんだ！" },
    { mood = "success", text = "しっぱいしても だいじょうぶ！ たのしもう！" },
  },

  -- 採点の内わけ（合計100点）
  categories = {
    { id = "ingredient", label = "ざいりょう", max = 10 },
    { id = "tool", label = "どうぐ", max = 20 },
    { id = "cut", label = "きる", max = 10 },
    { id = "fry", label = "チキンライス", max = 15 },
    { id = "crack", label = "たまごわり", max = 10 },
    { id = "mix", label = "まぜる", max = 10 },
    { id = "heat", label = "やく", max = 15 },
    { id = "wrap", label = "つつむ・もりつけ", max = 10 },
  },

  -- 名前の一覧（食材・道具）
  names = {
    tamanegi = "たまねぎ", toriniku = "とりにく", gohan = "ごはん", ketchup = "ケチャップ",
    ichigo = "いちご", aisu = "アイス", sakana = "さかな", choco = "チョコレート",
    tamago = "たまご", mikan = "みかん", jagaimo = "じゃがいも", ball = "ボール",
    houchou = "ほうちょう", otama = "おたま", fork = "フォーク", furaigaeshi = "フライがえし",
    furaipan = "フライパン", nabe = "なべ", osara = "おさら", baketsu = "バケツ", awatateki = "あわたてき",
  },

  steps = {
    -- 工程1
    {
      title = "ざいりょうを えらぶ",
      line = "まずは チキンライスの ざいりょうだ！",
      games = {
        {
          module = "select_ingredient", category = "ingredient", points = 8,
          ask = "4つ えらんで かごに いれよう！",
          pick = 4,
          choices = { "tamanegi", "toriniku", "gohan", "ketchup", "ichigo", "aisu", "sakana", "choco" },
          correct = { tamanegi = true, toriniku = true, gohan = true, ketchup = true },
          praise = {
            tamanegi = "そう！ たまねぎだ！", toriniku = "とりにく！ いいね！",
            gohan = "ごはんが ないと はじまらない！", ketchup = "ケチャップ！ だいせいかい！",
          },
          oops = {
            ichigo = "いちご！？ あまい オムライスに なるぞ！", aisu = "アイス！？ とけちゃうぞー！",
            sakana = "さかな！？ うみの オムライスだ！", choco = "チョコ！？ デザートに なっちゃう！",
          },
          refill = "たりない ものは せんせいが よういしたぞ！",
          allWrong = "ぜんぶ ちがう……！ なぞの りょうりの よかん！",
        },
      },
    },
    -- 工程2
    {
      title = "ぐを きる",
      line = "ほうちょうで ぐを きるぞ！",
      games = {
        {
          module = "select_tool", category = "tool", points = 5,
          ask = "なにで きる？",
          choices = { "houchou", "otama", "fork", "furaigaeshi" },
          correct = "houchou",
          praise = "そう！ ほうちょうだ！ ゆびに きをつけて！",
          oops = {
            otama = "おたまで きるのは むりだー！",
            fork = "フォークで ちくちく…… 日が くれるぞ！",
            furaigaeshi = "それは ひっくりかえす どうぐだ！",
          },
          fix = "せんせいが ほうちょうを よういしたぞ！",
        },
        {
          module = "cutting", category = "cut", points = 10, time = 15,
          foods = { "tamanegi", "toriniku" }, cutsPer = 3,
          how = "ガイドの せんを 上から 下へ なぞって きろう！",
          guideTolerance = 26,
          lines = {
            perfect = { "きれいに そろった！ プロの うでまえだ！" },
            too_big = { "でかい！ でかすぎるぞ！" },
            uneven = { "大きさが バラバラだ〜！" },
            crumbs = { "こなごなだー！ やりすぎだー！" },
            flew = { "ぐが まないたから とんでいったー！" },
          },
        },
      },
    },
    -- 工程3
    {
      title = "チキンライスを つくる",
      line = "こげないように いためよう！",
      games = {
        {
          module = "select_tool", category = "tool", points = 5,
          ask = "なにで いためる？",
          choices = { "furaipan", "nabe", "osara", "baketsu" },
          correct = "furaipan",
          praise = "フライパン！ ばっちりだ！",
          oops = {
            nabe = "なべだと まぜにくいぞ〜！",
            osara = "おさらは 火に かけられないぞ！",
            baketsu = "バケツ！？ そうじの じかんじゃないぞ！",
          },
          fix = "せんせいが フライパンを よういしたぞ！",
        },
        {
          module = "frying", category = "fry", points = 15, time = 20,
          how = "中火に して、ぐるぐる まぜよう！ ケチャップは ながおし！",
          bestHeat = 2,
          ketchupZone = { 0.45, 0.65 },
          needTurns = 8,
          lines = {
            perfect = { "いい いろ！ いい かおり！" },
            smoke = { "けむりだー！ けむりだー！" },
            red = { "まっかっかだー！ ケチャップ だらけ！" },
            pale = { "まっしろ……！ ケチャップを わすれたな？" },
            scatter = { "ごはんが とびちったー！" },
            raw = { "まだ ひえひえだぞ……！" },
          },
        },
      },
    },
    -- 工程4
    {
      title = "たまごを わる",
      line = "タイミングよく たまごを わろう！",
      games = {
        {
          module = "select_tool", category = "ingredient", points = 2, addWrongToDish = true,
          ask = "わるのは どれ？",
          choices = { "tamago", "mikan", "jagaimo", "ball" },
          correct = "tamago",
          praise = "たまご！ せいかい！",
          oops = {
            mikan = "みかんは わっても たまごに ならないぞ！",
            jagaimo = "じゃがいもは かたくて われない！",
            ball = "ボールは はねる だけだー！",
          },
          fix = "せんせいが たまごを よういしたぞ！",
        },
        {
          module = "cracking", category = "crack", points = 10, time = 12,
          how = "カーソルが みどりに 入ったら たまごを タッチ！",
          eggs = 2, speed = 1.1, green = 0.16,
          lines = {
            perfect = { "パカッ！ きれいに われた！" },
            shell = { "からが はいっちゃった……！" },
            fled = { "たまごが にげたー！" },
          },
        },
      },
    },
    -- 工程5
    {
      title = "たまごを まぜる",
      line = "ちょうどいい はやさで まぜよう！",
      games = {
        {
          module = "select_tool", category = "tool", points = 5,
          ask = "なにで まぜる？",
          choices = { "awatateki", "houchou", "osara", "furaigaeshi" },
          correct = "awatateki",
          praise = "あわたてき！ さすがだ！",
          oops = {
            houchou = "ほうちょうで まぜたら あぶないぞ！",
            osara = "おさらで まぜる！？ むずかしすぎる！",
            furaigaeshi = "フライがえしで ぺちぺち……！？",
          },
          fix = "せんせいが あわたてきを よういしたぞ！",
        },
        {
          module = "mixing", category = "mix", points = 10, time = 12,
          how = "ボウルの 中で まるを かいて まぜよう！ はやすぎ ちゅうい！",
          minSpeed = 5, maxSpeed = 16, fillRate = 0.14,
          lines = {
            perfect = { "なめらか〜！ いい まぜかただ！" },
            splatter = { "キッチンが たまごまみれだ！" },
            unmixed = { "しろみと きみが わかれたままだ……" },
            foam = { "あわ あわ だー！" },
          },
        },
      },
    },
    -- 工程6
    {
      title = "たまごを やく",
      line = "ふんわり やきあげるぞ！",
      games = {
        {
          module = "select_tool", category = "tool", points = 5,
          ask = "なにで やく？",
          choices = { "furaipan", "nabe", "osara", "baketsu" },
          correct = "furaipan",
          praise = "フライパン！ わかってるね！",
          oops = {
            nabe = "なべで たまごやき！？ まるくなっちゃう！",
            osara = "おさらは やけないぞ〜！",
            baketsu = "また バケツ！？ ほんきか！？",
          },
          fix = "せんせいが フライパンを よういしたぞ！",
        },
        {
          module = "heating", category = "heat", points = 15, time = 15,
          how = "火を つけて、きいろく ふんわり したら「できた！」",
          rates = { 0.035, 0.07, 0.14 }, ideal = 0.585, perfectBand = 0.09,
          lines = {
            perfect = { "ふわっふわだ！ さいこうの やきかげん！" },
            raw = { "ドロドロだー！ まだ はやいぞ！" },
            brown = { "ちょっと やきすぎ…… カチカチだ！" },
            black = { "オムライスじゃなくて すみだー！" },
          },
        },
      },
    },
    -- 工程7
    {
      title = "ごはんを つつむ",
      line = "ごはんを たまごで つつもう！",
      games = {
        {
          module = "wrapping", category = "wrap", points = 7, time = 9,
          how = "左の たまごを まん中へ、右も まん中へ ドラッグ！",
          lines = {
            perfect = { "ぴったり つつめた！ うつくしい！" },
            tear = { "たまごが やぶれたー！" },
            spill = { "ごはんが はみだしてるぞ！" },
            burst = { "ごはんが だいばくはつだー！" },
          },
        },
        {
          module = "plating", category = "wrap", points = 3, time = 6,
          how = "フライパンから おさらへ ドラッグして もりつけ！",
          lines = {
            perfect = { "おさらの まん中に ぴったり！" },
            off = { "おさらから はみだしたー！" },
            flat = { "ぺちゃんこだー！ そっと おこう！" },
          },
        },
      },
    },
    -- 工程8
    {
      title = "ケチャップで しあげる",
      line = "すきな えを かいてみよう！",
      games = {
        {
          module = "decorating", category = "none", points = 0,
          how = "ハート、ほし、かお…… じゆうに かこう！",
        },
      },
    },
  },

  -- 試食のときに優先する特別なセリフ（上から順に調べる）
  specialTaste = {
    { when = function(d) return d.eggCook >= 0.97 end, text = "に、にがーい！ これは すみの あじだー！", mood = "dizzy" },
    { when = function(d) return #d.wrong >= 4 end, text = "あまい！ しょっぱい！ なぞの あじだー！", mood = "dizzy" },
    { when = function(d) return d.shellEggs >= 2 end, text = "ガリッ！ からが いっぱいだー！", mood = "surprise" },
    { when = function(d) return d.burst >= 0.8 end, text = "ごはんが どこにも ないぞ！？", mood = "confused" },
    { when = function(d) return d.riceBurn >= 0.8 end, text = "ごはんが まっくろ…… けむりの あじ！", mood = "fail" },
    { when = function(d) return d.ketchup >= 0.95 end, text = "すっぱーい！ ケチャップの うみだ！", mood = "surprise" },
    { when = function(d) return d.eggCook < 0.2 end, text = "たまごが のみものに なってるぞ！", mood = "confused" },
    { when = function(d)
        for _, w in ipairs(d.wrong) do if w == "ichigo" then return true end end
        return false
      end, text = "いちごの あまずっぱさが…… ふしぎ！", mood = "confused" },
  },

  -- この料理の専用称号
  titles = {
    { id = "omurice_master", name = "オムライスマスター", hint = "100点を とる",
      check = function(c) return c.score >= 100 end },
  },
}
