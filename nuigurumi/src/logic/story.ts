// ものがたりメーカー：型紙を くみあわせて おはなしを 作る（外部の AI は つかわない）。
// できた おはなしは つくりばなし。プロフィールや かんけいは かえない（入力は 読むだけ）。
import type { Plush, Relation, Story, StoryPart } from '../data/types';
import { relationInfo, relationLabel } from './relations';
import { pick, shuffle } from './random';

export interface Genre {
  key: string;
  name: string;
  icon: string;
}

export const GENRES: Genre[] = [
  { key: 'bouken', name: '大ぼうけん', icon: '🗺️' },
  { key: 'tomodachi', name: '友だちの ものがたり', icon: '🤝' },
  { key: 'gakkou', name: '学校の 毎日', icon: '🏫' },
  { key: 'tantei', name: 'たんてい じけん', icon: '🔍' },
  { key: 'ryouri', name: 'おりょうり', icon: '🍳' },
  { key: 'sports', name: 'スポーツ大会', icon: '🏅' },
  { key: 'tanjoubi', name: 'おたんじょう日', icon: '🎂' },
  { key: 'fushigi', name: 'ふしぎな せかい', icon: '🌙' },
  { key: 'omakase', name: 'おまかせ', icon: '🎲' },
];

export function genreOf(key: string): Genre {
  return GENRES.find((g) => g.key === key) ?? GENRES[GENRES.length - 1];
}

type Rng = () => number;

// ── キャラクターの ようす ──

const first = (xs: string[] | undefined) => (xs && xs.length ? xs[0] : '');

/** その子の せいかく（いちばん はじめの もの。ないときは から） */
export function traitOf(p: Plush): string {
  return first(p.character.personality);
}

function foodOf(p: Plush): string {
  return first(p.character.likeFoods);
}

function skillOf(p: Plush): string {
  return first(p.character.skills) || first(p.character.hobbies);
}

/** せいかくで かわる 動き（じけんの とき） */
const ACTIONS: Record<string, ((n: string) => string)[]> = {
  げんき: [(n) => `${n}は「よーし、まかせて！」と いちばんに かけだしました。`, (n) => `${n}は ぴょんぴょん はねて、みんなを 元気に しました。`],
  おとなしい: [(n) => `${n}は しずかに まわりを 見て、小さな 手がかりに 気づきました。`, (n) => `${n}は なにも 言わずに、そっと みんなの にもつを もって くれました。`],
  やさしい: [(n) => `${n}は こまっている みんなに「だいじょうぶだよ」と 声を かけました。`, (n) => `${n}は つかれた なかまの せなかを やさしく なでました。`],
  のんびり: [(n) => `${n}は「まあまあ、おちついて」と 言いながら、ゆっくり 考えました。`, (n) => `${n}は のんびり 歩いて いたので、みんなが 見おとした ものに 気づきました。`],
  せっかち: [(n) => `${n}は「早く 早く！」と、もう 走りだして います。`, (n) => `${n}は まちきれなくて、ひとあし 先に ようすを 見に 行きました。`],
  しっかりもの: [(n) => `${n}は「じゅんばんに やろう」と、みんなの やることを きめました。`, (n) => `${n}は わすれものが ないか、ひとつずつ たしかめました。`],
  あまえんぼう: [(n) => `${n}は なかまに ぴったり くっついて、でも がんばって ついて いきました。`, (n) => `${n}は「いっしょなら こわくないね」と、にっこり しました。`],
  くいしんぼう: [(n) => `${n}は おなかが ぐうと なって「おわったら おやつに しよう！」と 言いました。`, (n) => `${n}は おいしそうな においを たどって、ちがう 道を 見つけました。`],
  はずかしがりや: [(n) => `${n}は もじもじ しながらも「あのね…」と 大じな ことを 話しました。`, (n) => `${n}は かくれて いた ところから、すごい ものを 見つけました。`],
  こわがり: [(n) => `${n}は ぶるぶる ふるえながらも、なかまの 手を ぎゅっと にぎりました。`, (n) => `${n}は「こわいけど… いっしょに 行く！」と ゆう気を 出しました。`],
  ゆうかん: [(n) => `${n}は「先に 行くね！」と むねを はりました。`, (n) => `${n}は くらい 道でも へっちゃら。みんなの 前を 歩きました。`],
  おしゃべり: [(n) => `${n}は 知っている ことを ぜんぶ 話して、みんなを 元気づけました。`, (n) => `${n}は 行く 先 先で 話を 聞いて、じょうほうを あつめました。`],
  まじめ: [(n) => `${n}は 地図を しっかり 見て、正しい 道を さがしました。`, (n) => `${n}は ノートに 気づいた ことを きちんと 書きました。`],
  いたずらずき: [(n) => `${n}は にやりと わらって、おもしろい さくせんを 思いつきました。`, (n) => `${n}の いたずらの おかげで、みんなが わらって 元気に なりました。`],
  さみしがりや: [(n) => `${n}は「みんな、いっしょに いてね」と、なかまの そばを はなれませんでした。`, (n) => `${n}は みんなで 手を つなぐ ことを 思いつきました。`],
  マイペース: [(n) => `${n}は いつもの ちょうしで 歩きながら、ふしぎな ものを 見つけました。`, (n) => `${n}は あわてずに、自分の やりかたで すすみました。`],
  がんばりや: [(n) => `${n}は「さいごまで やりぬこう！」と 何ども ちょうせん しました。`, (n) => `${n}は ころんでも すぐに 立ち上がりました。`],
  ものしり: [(n) => `${n}は「それなら 本で 読んだ ことが あるよ」と、ひみつを 教えて くれました。`, (n) => `${n}は ふしぎな もようの いみを すらすらと 読みときました。`],
  おっちょこちょい: [(n) => `${n}は つまずいて ころんだら、なんと そこに 大じな 手がかりが！`, (n) => `${n}は 道を まちがえたけれど、それが ちか道 でした。`],
  おしゃれ: [(n) => `${n}は おきにいりの リボンを ととのえてから「さあ 行きましょう」と ほほえみました。`, (n) => `${n}は きらきらの ボタンを 目じるしに おいて、帰り道が わかるように しました。`],
  ねぼすけ: [(n) => `${n}は ふあ〜あと あくびを したら、ゆめの 中で いい ことを 思いつきました。`, (n) => `${n}は ねむそうな 目を こすりながらも、ちゃんと ついて きました。`],
  きれいずき: [(n) => `${n}は ちらかった ところを かたづけて いたら、さがしものが 出てきました。`, (n) => `${n}は どろんこの みんなを ハンカチで ふいて あげました。`],
  リーダー: [(n) => `${n}は「みんな、ついてきて！」と 先頭に 立ちました。`, (n) => `${n}は みんなの いけんを 聞いて、さくせんを きめました。`],
  ロマンチスト: [(n) => `${n}は「きっと すてきな ことが まっているよ」と 空を 見上げました。`, (n) => `${n}は ながれ星に ねがいごとを しました。`],
};
const DEFAULT_ACTIONS: ((n: string) => string)[] = [(n) => `${n}は「よし、がんばろう」と うなずきました。`, (n) => `${n}も 力いっぱい おてつだい しました。`];

export function actionOf(p: Plush, rng: Rng): string {
  const list = ACTIONS[traitOf(p)] ?? DEFAULT_ACTIONS;
  return pick(rng, list)(p.name);
}

/** とくいな ことで かいけつ */
const SKILL_SOLVE: Record<string, (n: string) => string> = {
  おりょうり: (n) => `${n}が とくいの おりょうりで あったかい スープを 作ると、みんな 元気 いっぱいに なりました。`,
  うた: (n) => `${n}が きれいな 声で うたうと、まわりが ぱあっと 明るく なりました。`,
  ダンス: (n) => `${n}が くるくる おどると、ふしぎな 道が あらわれました。`,
  お絵かき: (n) => `${n}が 地図を 絵に かいて、みんなに 見せて くれました。`,
  かけっこ: (n) => `${n}は ものすごい 早さで 走って、まにあわせました。`,
  およぎ: (n) => `${n}は すいすい およいで、むこうぎしまで ロープを はりました。`,
  なわとび: (n) => `${n}の なわとびの なわが、ちょうど いい はしごに なりました。`,
  ピアノ: (n) => `${n}が ピアノを ひくと、とびらが メロディーに あわせて ひらきました。`,
  けいさん: (n) => `${n}は さっと けいさん して、正しい こたえを 見つけました。`,
  なぞなぞ: (n) => `${n}は むずかしい なぞなぞを あっという間に ときました。`,
  おはなし作り: (n) => `${n}が おもしろい おはなしを すると、こわい きもちが どこかへ とんで いきました。`,
  お花そだて: (n) => `${n}が 小さな たねを まくと、たちまち お花の 道が できました。`,
  ねること: (n) => `${n}が すやすや ねむると、ゆめの 中で こたえが 見えました。`,
  わらわせること: (n) => `${n}が へんな かおを すると、みんな 大わらい。こまった ことも 小さく 思えました。`,
  なぐさめること: (n) => `${n}は ないて いる 子の そばで、やさしく 話を 聞いて あげました。`,
  においをかぐこと: (n) => `${n}は くんくん においを かいで、さがしものの いばしょを つきとめました。`,
  かくれんぼ: (n) => `${n}は かくれんぼの 名人。だれも 気づかない すきまを 見つけました。`,
  おそうじ: (n) => `${n}が ぴかぴかに おそうじ すると、かくれて いた 手がかりが 出てきました。`,
  サッカー: (n) => `${n}の ナイス シュートで、高い ところの ボールを おとしました。`,
  やきゅう: (n) => `${n}は 遠くの まとに ぴたりと ボールを 当てました。`,
  パズル: (n) => `${n}は バラバラの かけらを あっという間に くみ立てました。`,
  たんけん: (n) => `${n}は たんけんで おぼえた ちえで、ぬけ道を 見つけました。`,
  つり: (n) => `${n}は つりざおで、池に おちた かぎを つり上げました。`,
  おかし作り: (n) => `${n}の 手作りクッキーで、みんな にこにこ。もう ひとがんばり できました。`,
};

function solveBy(p: Plush, rng: Rng): string {
  const sk = skillOf(p);
  if (sk && SKILL_SOLVE[sk]) return SKILL_SOLVE[sk](p.name);
  if (sk) return `${p.name}は とくいな「${sk}」を いかして、みごとに かいけつ しました。`;
  return pick(rng, [
    `${p.name}の ひらめきで、すべてが うまく いきました。`,
    `${p.name}が さいごの 一歩を ふみだすと、ぱっと 道が ひらけました。`,
    `${p.name}が みんなの 力を ひとつに まとめました。`,
  ]);
}

// ── かんけい ──

export interface CastLink {
  a: Plush;
  b: Plush;
  r: Relation;
}

/** 出てくる 子どうしの かんけい */
export function linksAmong(cast: Plush[], relations: Relation[]): CastLink[] {
  const byId = new Map(cast.map((p) => [p.id, p]));
  return relations.filter((r) => byId.has(r.from) && byId.has(r.to) && r.from !== r.to).map((r) => ({ a: byId.get(r.from)!, b: byId.get(r.to)!, r }));
}

/** かんけいに あわせた 一文 */
export function linkLine(l: CastLink, rng: Rng): string {
  const { a, b, r } = l;
  const cat = relationInfo(r.type).category;
  if (r.type === 'bestFriend') return pick(rng, [`親友の ${a.name}と ${b.name}は、目と 目で あいずを して 力を あわせました。`, `${a.name}と ${b.name}は 親友。どんな ときも いっしょです。`]);
  if (r.type === 'rival') return pick(rng, [`いつもは ライバルの ${a.name}と ${b.name}も、今日は 力を あわせました。`, `${a.name}が「まけないぞ」と 言うと、${b.name}も「こっちこそ！」。ふたりの きょうそうで ぐんぐん すすみます。`]);
  if (r.type === 'teacher') return `${a.name}は ${b.name}の 先生。「あわてないで、よく 見てごらん」と 教えました。`;
  if (r.type === 'student') return `${b.name}は ${a.name}の 先生。${a.name}は ならった ことを 思い出しました。`;
  if (r.type === 'sameTeam') return `同じ チームの ${a.name}と ${b.name}は、れんけいプレーで のりきりました。`;
  if (r.type === 'admire') return `${a.name}は あこがれの ${b.name}に いい ところを 見せようと、はりきりました。`;
  if (cat === 'family') {
    const lab = relationLabel(r);
    return pick(rng, [`${a.name}は ${b.name}の ${lab}。「だいじょうぶ、ついているよ」と 手を にぎりました。`, `${b.name}は ${lab}の ${a.name}が いてくれて、とても 心強く 思いました。`]);
  }
  return pick(rng, [`なかよしの ${a.name}と ${b.name}は、声を かけあって すすみました。`, `${a.name}と ${b.name}は かたを くんで「せーの！」と 力を あわせました。`]);
}

// ── ジャンルの 型紙 ──

interface Ctx {
  hero: Plush;
  side: Plush[];
  all: Plush[];
  names: string;
  village: string;
  rng: Rng;
}

type T = (c: Ctx) => string;

const nameList = (ps: Plush[]) => (ps.length <= 1 ? ps.map((p) => p.name).join('') : ps.slice(0, -1).map((p) => p.name).join('、') + 'と ' + ps[ps.length - 1].name);

function heroIntro(c: Ctx): string {
  const h = c.hero;
  const job = h.character.job;
  const trait = traitOf(h);
  const like = first(h.character.likes) || first(h.character.hobbies);
  const opts: string[] = [];
  if (job) opts.push(`${c.village}で ${job}を して いる ${h.name}。`);
  if (trait) opts.push(`${trait}な ${h.name}。`);
  if (like) opts.push(`「${like}」が 大すきな ${h.name}。`);
  opts.push(`${c.village}に すむ ${h.name}。`);
  return pick(c.rng, opts);
}

interface GenreDef {
  titles: T[];
  intro: T[];
  trouble: T[];
  solve: T[];
  ending: T[];
}

const GENRE_DEFS: Record<string, GenreDef> = {
  bouken: {
    titles: [(c) => `${c.hero.name}と なぞの 地図`, (c) => `${c.hero.name}たちの 大ぼうけん`, () => `にじの 山の たからもの`, (c) => `${c.hero.name}、森の おくへ`],
    intro: [
      (c) => `${heroIntro(c)}ある日、まどから 古い 地図が ひらひらと とびこんで きました。`,
      (c) => `${heroIntro(c)}${c.names}は、森の 入り口で ふしぎな 足あとを 見つけました。`,
      (c) => `${heroIntro(c)}「ねえ、山の 上に ひかる ものが 見えるよ！」と ${c.side[0]?.name ?? 'だれか'}が 言いました。`,
    ],
    trouble: [
      () => `地図の さいごには「にじの たから」と 書いて あります。でも、とちゅうには 大きな 川が ながれて いました。`,
      () => `ところが、森の おくで 道が 三つに わかれて しまいました。どれが 正しい 道でしょう？`,
      () => `山の 上まで あと すこし。でも 空が くもって、つめたい 風が ふいて きました。`,
    ],
    solve: [(c) => `そして、とうとう ${c.names}は たからばこを 見つけました。中には みんなの 思い出の しゃしんが ぎっしり！`, () => `ついに 山の てっぺんに つくと、そこには 村じゅうが 見わたせる きれいな けしきが 広がって いました。`],
    ending: [
      (c) => `帰り道、${c.hero.name}は「いちばんの たからものは、みんなと いっしょの 時間だね」と わらいました。`,
      (c) => `その夜、${c.names}は ぼうけんの 話で もりあがり、なかなか ねむれませんでした。`,
    ],
  },
  tomodachi: {
    titles: [(c) => `${c.hero.name}と ${c.side[0]?.name ?? 'なかま'}の 「ごめんね」`, () => `ひみつきちを 作ろう`, (c) => `${c.hero.name}の ありがとうの 手紙`],
    intro: [
      (c) => `${heroIntro(c)}今日は ${c.names}で ひみつきちを 作る やくそくの 日です。`,
      (c) => `${heroIntro(c)}${c.side[0]?.name ?? 'なかま'}と いっしょに あそぶのを、ずっと 楽しみに して いました。`,
      (c) => `${heroIntro(c)}ある朝、${c.hero.name}は だれかに 手紙を 書きたく なりました。`,
    ],
    trouble: [
      (c) => `ところが、つみきの ならべかたで いけんが わかれて、${c.hero.name}と ${c.side[0]?.name ?? 'なかま'}は けんかを して しまいました。`,
      () => `でも、きゅうに 雨が ふってきて、作りかけの ひみつきちが こわれそうに なりました。`,
      (c) => `ところが、${c.side[0]?.name ?? 'なかま'}が 元気が ない ことに 気づきました。どう したのかな？`,
    ],
    solve: [(c) => `さいごに ${c.hero.name}は「ごめんね。いっしょに 作ろう」と 言いました。${c.side[0]?.name ?? 'なかま'}も「うん！」と うなずきました。`, () => `みんなで 手を 合わせると、前よりも ずっと すてきな ものが できあがりました。`],
    ending: [(c) => `${c.names}は かたを ならべて、夕日を ながめました。前よりも もっと なかよしに なれた 一日 でした。`, (c) => `「また あした あそぼうね」。ゆびきりを して、${c.names}は 家に 帰りました。`],
  },
  gakkou: {
    titles: [(c) => `${c.hero.name}の はじめての 先生`, () => `ぬいぐるみ学校の 大しっぱい`, (c) => `${c.hero.name}と 学校の ひみつ`],
    intro: [
      (c) => `${heroIntro(c)}今日は ぬいぐるみ学校の 日。${c.names}は ランドセルを せおって 出かけました。`,
      (c) => `${heroIntro(c)}きょうしつでは、もうすぐ 学しゅう はっぴょう会が あります。`,
      (c) => `${heroIntro(c)}きょうの じゅぎょうは「村の 生きもの しらべ」です。`,
    ],
    trouble: [
      () => `ところが、こくばんに 書かれた もんだいが むずかしくて、だれにも わかりません。`,
      () => `ところが、先生が かぜを ひいて おやすみ。だれが じゅぎょうを する？`,
      () => `ところが、たいせつな きょうかしょが どこにも ありません！`,
    ],
    solve: [(c) => `そして ${c.names}の はっぴょうは 大せいこう。先生も にこにこ はくしゅ しました。`, () => `みんなで 考えた こたえを 書くと、こくばんに 大きな はなまるが つきました。`],
    ending: [(c) => `帰りの 会で、${c.hero.name}は「学校って 楽しいね」と 言いました。`, () => `その日の れんらくちょうには「今日は みんなで がんばりました」と 書いて ありました。`],
  },
  tantei: {
    titles: [(c) => `${c.hero.name}たんていと きえた ケーキ`, () => `ぬいぐるみ村の なぞ`, () => `よなかの 足音じけん`],
    intro: [
      (c) => `${heroIntro(c)}${c.hero.name}は 村で ゆうめいな たんてい。むしめがねが トレードマークです。`,
      (c) => `${heroIntro(c)}「たいへん！ ${c.side[0]?.name ?? 'だれか'}の だいじな ものが なくなったの！」。村は 大さわぎです。`,
      (c) => `${heroIntro(c)}よなか、${c.names}は どこからか きこえる ふしぎな 音で 目を さましました。`,
    ],
    trouble: [
      () => `テーブルの 上に おいてあった おやつが、あとかたも なく きえて いました。のこって いるのは 小さな 足あとだけ。`,
      () => `げんばには、かすかな 手がかりと、だれかの 毛が 1本 おちて いました。`,
      () => `音の する ほうへ 行ってみると、まどが すこしだけ あいて いました。`,
    ],
    solve: [() => `はんにんは なんと、まいごの 子ねこ でした！ おなかを すかせて いたのです。`, () => `なぞの 音の しょうたいは、風で ゆれる ふうりん でした。「なあんだ！」と みんな ほっと しました。`],
    ending: [(c) => `じけん かいけつ！ ${c.hero.name}たんていは「これにて 一けん らくちゃく」と むねを はりました。`, () => `そのあと、みんなで あたらしい おやつを わけあって 食べました。`],
  },
  ryouri: {
    titles: [(c) => `${c.hero.name}の とくせい ${foodOf(c.hero) || 'カレー'}`, () => `ぬいぐるみ食どうへ ようこそ`, () => `ひみつの レシピ`],
    intro: [
      (c) => `${heroIntro(c)}今日は みんなで ${foodOf(c.hero) || 'カレー'}を 作る ことに なりました。`,
      (c) => `${heroIntro(c)}${c.names}は 村の 食どうで お手つだいを する ことに しました。`,
      (c) => `${heroIntro(c)}おばあちゃんから「ひみつの レシピ」が とどきました。`,
    ],
    trouble: [
      () => `ところが、大じな ざいりょうが 一つ 足りません！`,
      () => `ところが、なべが ぐつぐつ ふきこぼれそう！ どう しよう？`,
      () => `ところが、レシピの さいごの ページが やぶれて 読めません。`,
    ],
    solve: [() => `そして、できあがった りょうりは ほっぺが おちそうな おいしさ！`, () => `ひと口 食べた とたん、みんなの 顔が ぱあっと かがやきました。`],
    ending: [(c) => `「いただきます！」。${c.names}は おなか いっぱいに なるまで 食べました。`, (c) => `その りょうりは「${c.village}の 名ぶつ」に なりました。`],
  },
  sports: {
    titles: [() => `ぬいぐるみ村 うんどう会`, (c) => `${c.hero.name}、ゴールを めざせ！`, () => `ひみつの とっくん`],
    intro: [
      (c) => `${heroIntro(c)}今日は まちに まった 村の うんどう会です。`,
      (c) => `${heroIntro(c)}${c.names}は 同じ チームで リレーに 出る ことに なりました。`,
      (c) => `${heroIntro(c)}大会に むけて、${c.names}は まい朝 とっくんを して いました。`,
    ],
    trouble: [
      (c) => `ところが、本ばんの 前に ${c.side[0]?.name ?? c.hero.name}が「どきどきして 足が うごかない…」と 言いだしました。`,
      () => `ところが、レースの とちゅうで バトンを おとして しまいました！`,
      () => `あいては とても つよい チーム。みんな ちょっぴり 弱気に なりました。`,
    ],
    solve: [(c) => `さいごの 力を ふりしぼって、${c.names}は みごと ゴール！ 会場は 大はくしゅに つつまれました。`, (c) => `けっかは なんと 1とう！ ${c.hero.name}たちは とびあがって よろこびました。`],
    ending: [(c) => `ひょうしょうだいで、${c.hero.name}は「みんなの おかげだよ」と 言いました。`, () => `かったか まけたか よりも、みんなで がんばった ことが いちばんの 思い出に なりました。`],
  },
  tanjoubi: {
    titles: [(c) => `${c.hero.name}の ないしょの パーティー`, (c) => `ハッピーバースデー、${c.hero.name}`, () => `せかいに 一つの プレゼント`],
    intro: [
      (c) => `${heroIntro(c)}もうすぐ ${c.hero.name}の おたんじょう日。${nameList(c.side) || 'みんな'}は、ないしょで パーティーの じゅんびを はじめました。`,
      (c) => `${heroIntro(c)}今日は ${c.hero.name}の おたんじょう日。でも、だれも「おめでとう」と 言って くれません…。`,
    ],
    trouble: [
      (c) => `ところが、かざりつけの とちゅうで ${c.hero.name}が 帰って きそうに なりました！`,
      () => `ところが、プレゼントに する ものが なかなか きまりません。`,
      () => `ところが、ケーキの ろうそくが 一本 見つかりません。`,
    ],
    solve: [(c) => `「おたんじょう日 おめでとう！」。ドアを あけた ${c.hero.name}を、みんなの 大きな 声が むかえました。`, (c) => `みんなで 作った 手作りの プレゼントに、${c.hero.name}は 目を まるく しました。`],
    ending: [(c) => `${c.hero.name}は「今までで いちばん すてきな おたんじょう日だよ」と、なみだを ふきました。`, () => `ろうそくの 火を ふうっと けすと、ねがいごとは もちろん「みんなと ずっと いっしょに いられますように」。`],
  },
  fushigi: {
    titles: [(c) => `${c.hero.name}と 月の かいだん`, () => `ゆめの 国の ふしぎな お茶会`, (c) => `かがみの むこうの ${c.village}`],
    intro: [
      (c) => `${heroIntro(c)}ある夜、まどの 外に 月まで つづく かいだんが あらわれました。`,
      (c) => `${heroIntro(c)}おひるねを していた ${c.hero.name}が 目を さますと、そこは お花が しゃべる 国でした。`,
      (c) => `${heroIntro(c)}古い かがみを のぞくと、むこうがわにも ${c.village}が ありました。`,
    ],
    trouble: [
      () => `でも、朝に なる 前に 帰らないと、もとの せかいに もどれなく なって しまいます。`,
      () => `ところが、ふしぎな 国の 王さまが 大じな かんむりを なくして こまって いました。`,
      () => `ところが、かがみの むこうの 村では、みんなが えがおを わすれて しまって いました。`,
    ],
    solve: [(c) => `${c.names}が 力を 合わせると、空に 大きな にじの はしが かかりました。`, () => `みんなが わらうと、ふしぎな せかいに お日さまが もどって きました。`],
    ending: [(c) => `気が つくと、${c.names}は いつもの へやに いました。でも、ポケットには 星の かけらが 入って いたのです。`, (c) => `あれは ゆめ だったのかな？ ${c.hero.name}は そっと 空を 見上げて ほほえみました。`],
  },
};

// ── 組み立て ──

export interface StoryInput {
  plushies: Plush[];
  relations: Relation[];
  villageName: string;
}

/** 主人公の ほかに だれを 出すか（親友・なかよしを ゆうせん） */
export function pickCast(input: StoryInput, heroId: string | null, size: number, rng: Rng): string[] {
  const list = input.plushies;
  if (!list.length) return [];
  const hero = (heroId && list.find((p) => p.id === heroId)) || pick(rng, list);
  const score = new Map<string, number>();
  for (const r of input.relations) {
    const other = r.from === hero.id ? r.to : r.to === hero.id ? r.from : null;
    if (!other || other === hero.id) continue;
    const w = r.type === 'bestFriend' ? 5 : r.type === 'rival' ? 3 : relationInfo(r.type).category === 'family' ? 3 : 2;
    score.set(other, Math.max(score.get(other) ?? 0, w));
  }
  const others = shuffle(rng, list.filter((p) => p.id !== hero.id));
  others.sort((a, b) => (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0));
  return [hero.id, ...others.slice(0, Math.max(0, size - 1)).map((p) => p.id)];
}

/**
 * おはなしを 作る。castIds の 1 人目が 主人公。
 * 入力の データは 書きかえない（つくりばなしは プロフィールと かんけいを かえない）。
 */
export function makeStory(input: StoryInput, genreKey: string, castIds: string[], rng: Rng, now = new Date()): Omit<Story, 'id'> {
  const byId = new Map(input.plushies.map((p) => [p.id, p]));
  const cast = castIds.map((id) => byId.get(id)).filter((p): p is Plush => !!p);
  if (!cast.length) throw new Error('とうじょうする 子を えらんでね');
  const realGenre = genreKey === 'omakase' || !GENRE_DEFS[genreKey] ? pick(rng, Object.keys(GENRE_DEFS)) : genreKey;
  const def = GENRE_DEFS[realGenre];
  const [hero, ...side] = cast;
  const c: Ctx = { hero, side, all: cast, names: nameList(cast), village: input.villageName || 'ぬいぐるみ村', rng };
  const ids = cast.map((p) => p.id);

  // 1. はじまり
  const p1: StoryPart = { text: pick(rng, def.intro)(c), plushIds: [hero.id] };
  if (hero.character.catchphrase) p1.text += `「${hero.character.catchphrase}」が 口ぐせです。`;
  // 2. じけん
  const p2: StoryPart = { text: pick(rng, def.trouble)(c), plushIds: ids };
  // 3. きょうりょく（せいかくで 動きが かわる・かんけいの 一文）
  const lines: string[] = [];
  for (const p of shuffle(rng, cast).slice(0, 3)) lines.push(actionOf(p, rng));
  const links = linksAmong(cast, input.relations);
  if (links.length) lines.push(linkLine(pick(rng, links), rng));
  else if (cast.length > 1) lines.push(`${c.names}は「みんなで やれば きっと できる！」と 声を かけあいました。`);
  const p3: StoryPart = { text: lines.join(''), plushIds: ids };
  // 4. かいけつ（とくいな ことを いかす）
  const solver = cast.find((p) => SKILL_SOLVE[skillOf(p)]) ?? cast.find((p) => skillOf(p)) ?? pick(rng, cast);
  const p4: StoryPart = { text: solveBy(solver, rng) + pick(rng, def.solve)(c), plushIds: [solver.id] };
  // 5. おしまい（すきな 食べもので おいわい）
  let end = pick(rng, def.ending)(c);
  const feast = cast.map((p) => ({ p, f: foodOf(p) })).filter((x) => x.f);
  if (feast.length && realGenre !== 'ryouri') {
    const x = pick(rng, feast);
    end += `さいごは ${x.p.name}の 大すきな ${x.f}で、みんなで かんぱい！`;
  }
  const p5: StoryPart = { text: end + 'おしまい。', plushIds: ids };

  const at = now.toISOString();
  return {
    title: pick(rng, def.titles)(c),
    genre: realGenre,
    castIds: ids,
    parts: [p1, p2, p3, p4, p5],
    favorite: false,
    createdAt: at,
    updatedAt: at,
  };
}

/** 本文を 1 つの 文字列に（コピー・本の 書き出し用） */
export function storyText(s: Pick<Story, 'parts'>): string {
  return s.parts.map((p) => p.text).join('\n\n');
}
