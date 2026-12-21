// まなぶ：れんしゅうの 前に、ずんだもんの 声で たんいを 学ぶ みじかい レッスン（水の かさ）。
// ねらい：b 大きさの 感じ（1 dL・1 L が どのくらいか）と c たんいどうしの 関係（1 L = 10 dL など）。
// 順番は 学習指導要領（小2「かさの 単位 L・dL・mL」）に そって、オリジナルの 文で 書いている。
// 文は 小2までの 漢字。声は 文ごとに 前もって 作った 音声（scripts/make-voice.ts）を 鳴らす。

/** 画面に 出す 文と、音声合成に わたす 読み（read が なければ 文から 作る） */
export interface Line {
  text: string;
  read?: string;
}

/** ますや ものの 絵 */
export type Thing = 'milk' | 'pack1L' | 'bottle' | 'cupHalf' | 'bath' | 'masuL' | 'masuDL' | 'spoon';

export type LessonVis =
  /** ますを ならべる。fill は 10分の いくつ 入っているか */
  | { k: 'masu'; items: { kind: 'L' | 'dL'; fill: number; label?: string }[] }
  /** ものの 絵と ラベル */
  | { k: 'things'; items: { thing: Thing; label: string }[] }
  /** 1 dL ますが count こ → 大きい ます（1 L）に まとめる */
  | { k: 'cups'; count: number; small: string; big: string }
  /** 1 L = 10 dL = 1000 mL の はしご */
  | { k: 'ladder' };

/** 小さい ますや スプーンで くり返し 入れる */
export interface PourStep {
  t: 'pour';
  line: Line;
  /** 入れる 道具：1 dL ます、10 mL の スプーン */
  from: 'dL' | '10mL';
  /** 入れる 先：1 L ます、1 dL ます、きゅうしょくの ぎゅうにゅうパック（2 dL） */
  into: 'L' | 'dL' | 'milk';
  /** この 回数で ちょうど（free の ときは 自分で「できた」を おす） */
  target: number;
  /** 先に いっぱいに なっている 1 L ますの かず */
  base?: number;
  /** 自分で とめる（入れすぎも できる） */
  free?: boolean;
  /** できた ときの ひとこと */
  done: Line;
}

export interface QuizStep {
  t: 'quiz';
  line: Line;
  vis?: LessonVis;
  choices: string[];
  answer: string;
  /** まちがえた ときの 言いなおし */
  again: Line;
  againVis?: LessonVis;
}

export interface SayStep {
  t: 'say';
  line: Line;
  vis?: LessonVis;
}

export type Step = SayStep | PourStep | QuizStep;

export interface Lesson {
  id: string;
  emoji: string;
  title: string;
  sub: string;
  steps: Step[];
}

/** 入れ物に 入る 回数 */
export function capacity(into: PourStep['into']): number {
  return into === 'milk' ? 2 : 10;
}

const HAI = ['', 'いっぱい', 'にはい', 'さんばい', 'よんはい', 'ごはい', 'ろっぱい', 'ななはい', 'はっぱい', 'きゅうはい', 'じゅっぱい'];
const HAI_TEXT = ['', '1ぱい', '2はい', '3ばい', '4はい', '5はい', '6ぱい', '7はい', '8ぱい', '9はい', '10ぱい'];

/** 「3ばい」の ように 数える（1〜10） */
export function haiText(n: number): string {
  return HAI_TEXT[n] ?? `${n}はい`;
}

/** 入れるたびに 言う 数（1 dL ますは「○ばい」、スプーンは あわせた mL） */
export function countLine(from: PourStep['from'], n: number): Line {
  if (from === '10mL') return { text: `${n * 10} mL` };
  return { text: haiText(n), read: HAI[n] };
}

/** ほめる ひとこと（せいかいの とき） */
export const PRAISE: Line[] = [
  { text: 'せいかいなのだ！' },
  { text: 'すごいのだ！ そのとおりなのだ。' },
  { text: 'やったのだ！ よく 考えたのだ。' },
];

/** 自分で とめる ますの ひとこと */
export const FREE_LESS: Line = { text: 'まだ 少ないのだ。もう少し 入れてね。', read: 'まだ すくないのだ。もうすこし いれてね。' };
export const FREE_MORE: Line = { text: '入れすぎたのだ。からに して もう1回 やってみてね。', read: 'いれすぎたのだ。からに して もういっかい やってみてね。' };

/** おわりの ひとこと */
export const LESSON_END: Line = { text: 'よく できたのだ！ れんしゅうでも たしかめてみるのだ。' };

export const LESSONS: Lesson[] = [
  {
    id: 'water-dl',
    emoji: '🥛',
    title: '1 dL って どのくらい？',
    sub: 'ちいさい ますで はかろう',
    steps: [
      { t: 'say', line: { text: '水の かさは、ますで はかるのだ。', read: 'みずの かさは、ますで はかるのだ。' },
        vis: { k: 'things', items: [{ thing: 'masuDL', label: '1 dL ます' }] } },
      { t: 'say', line: { text: 'この 小さい ますに いっぱい 入る かさが 1 dL。「1 デシリットル」と 読むのだ。', read: 'この ちいさい ますに いっぱい ハイル かさが、いちデシリットル。いちデシリットルと よむのだ。' },
        vis: { k: 'masu', items: [{ kind: 'dL', fill: 10, label: '1 dL' }] } },
      { t: 'say', line: { text: '1 dL は、コップ 半分 くらいなのだ。', read: 'いちデシリットルは、コップ はんぶん くらいなのだ。' },
        vis: { k: 'things', items: [{ thing: 'masuDL', label: '1 dL' }, { thing: 'cupHalf', label: 'コップ 半分' }] } },
      { t: 'pour', line: { text: 'きゅうしょくの ぎゅうにゅうは、1 dL ますで 何ばい 入るかな？ ますを タップして 入れてみるのだ。', read: 'きゅうしょくの ぎゅうにゅうは、いちデシリットル ますで なんばい ハイルかな？ ますを タップして いれてみるのだ。' },
        from: 'dL', into: 'milk', target: 2,
        done: { text: '2はいで いっぱい！ きゅうしょくの ぎゅうにゅうは 2 dL なのだ。', read: 'ニハイで いっぱい！ きゅうしょくの ぎゅうにゅうは、にデシリットル なのだ。' } },
      { t: 'quiz', line: { text: 'きゅうしょくの ぎゅうにゅうの かさは どれ？', read: 'きゅうしょくの ぎゅうにゅうの かさは どれ？' },
        vis: { k: 'things', items: [{ thing: 'milk', label: 'きゅうしょくの ぎゅうにゅう' }] },
        choices: ['2 dL', '2 L', '20 dL'], answer: '2 dL',
        again: { text: '1 dL ますで 2はい 入ったのだ。だから 2 dL なのだ。', read: 'いちデシリットル ますで ニハイ ハイッタのだ。だから、にデシリットル なのだ。' },
        againVis: { k: 'masu', items: [{ kind: 'dL', fill: 10, label: '1 dL' }, { kind: 'dL', fill: 10, label: '1 dL' }] } },
      { t: 'quiz', line: { text: '1 dL ますで 5はい 入る ペットボトルの かさは？', read: 'いちデシリットル ますで ごはい ハイル ペットボトルの かさは？' },
        vis: { k: 'things', items: [{ thing: 'bottle', label: 'ペットボトル' }] },
        choices: ['5 dL', '5 L', '1 dL'], answer: '5 dL',
        again: { text: '1 dL が 5こ ぶんで 5 dL なのだ。', read: 'いちデシリットルが ごこ ぶんで、ごデシリットル なのだ。' },
        againVis: { k: 'masu', items: [1, 2, 3, 4, 5].map(() => ({ kind: 'dL' as const, fill: 10 })) } },
    ],
  },
  {
    id: 'water-l',
    emoji: '🧃',
    title: '1 L は 1 dL ますで 何ばい？',
    sub: '大きい ますに 入れてみよう',
    steps: [
      { t: 'say', line: { text: 'こんどは 大きい ます。いっぱい 入る かさが 1 L。「1 リットル」と 読むのだ。', read: 'こんどは おおきい ます。いっぱい ハイル かさが いちリットル。いちリットルと よむのだ。' },
        vis: { k: 'masu', items: [{ kind: 'L', fill: 10, label: '1 L' }, { kind: 'dL', fill: 10, label: '1 dL' }] } },
      { t: 'say', line: { text: '大きい ぎゅうにゅうパック 1本が、1 L なのだ。', read: 'おおきい ぎゅうにゅうパック いっぽんが、いちリットル なのだ。' },
        vis: { k: 'things', items: [{ thing: 'pack1L', label: '1 L' }, { thing: 'masuL', label: '1 L ます' }] } },
      { t: 'pour', line: { text: '1 dL ますで、1 L ますに 入れてみるのだ。いっぱいに なるまで タップしてね。', read: 'いちデシリットル ますで、いちリットル ますに いれてみるのだ。いっぱいに なるまで タップしてね。' },
        from: 'dL', into: 'L', target: 10,
        done: { text: '10ぱいで いっぱい！ 1 L は 10 dL なのだ。', read: 'じゅっぱいで いっぱい！ いちリットルは、じゅうデシリットル なのだ。' } },
      { t: 'say', line: { text: '1 dL ます 10ぱい ぶんが 1 L。1 L は 10 dL なのだ。', read: 'いちデシリットル ます じゅっぱい ぶんが いちリットル。いちリットルは、じゅうデシリットル なのだ。' },
        vis: { k: 'cups', count: 10, small: '1 dL', big: '1 L' } },
      { t: 'quiz', line: { text: '1 L は 何 dL？', read: 'いちリットルは、なんデシリットル？' },
        choices: ['10 dL', '100 dL', '1 dL'], answer: '10 dL',
        again: { text: 'さっき 1 dL ますで 10ぱい 入れたら、1 L ますが いっぱいに なったのだ。', read: 'さっき いちデシリットル ますで じゅっぱい いれたら、いちリットル ますが いっぱいに なったのだ。' },
        againVis: { k: 'cups', count: 10, small: '1 dL', big: '1 L' } },
      { t: 'quiz', line: { text: '大きい ぎゅうにゅうパック 1本の かさは？', read: 'おおきい ぎゅうにゅうパック いっぽんの かさは？' },
        vis: { k: 'things', items: [{ thing: 'pack1L', label: '大きい パック' }] },
        choices: ['1 L', '1 dL', '10 L'], answer: '1 L',
        again: { text: '大きい パック 1本は、1 L ます いっぱいと 同じなのだ。', read: 'おおきい パック いっぽんは、いちリットル ます いっぱいと おなじなのだ。' },
        againVis: { k: 'things', items: [{ thing: 'pack1L', label: '1 L' }, { thing: 'masuL', label: '1 L ます' }] } },
      { t: 'quiz', line: { text: 'おふろの 水は どのくらい？', read: 'おふろの みずは どのくらい？' },
        vis: { k: 'things', items: [{ thing: 'bath', label: 'おふろ' }] },
        choices: ['200 L くらい', '2 dL くらい'], answer: '200 L くらい',
        again: { text: '2 dL は きゅうしょくの ぎゅうにゅう 1本 ぶん。おふろは もっと ずっと 多いのだ。', read: 'にデシリットルは、きゅうしょくの ぎゅうにゅう いっぽん ぶん。おふろは もっと ずっと おおいのだ。' },
        againVis: { k: 'things', items: [{ thing: 'milk', label: '2 dL' }, { thing: 'bath', label: 'おふろ' }] } },
    ],
  },
  {
    id: 'water-ldl',
    emoji: '🫙',
    title: '1 L 3 dL って どういうこと？',
    sub: 'L と dL を あわせて はかろう',
    steps: [
      { t: 'say', line: { text: '1 L ます いっぱいと、1 dL ます 3ばい。あわせて「1 L 3 dL」と 言うのだ。', read: 'いちリットル ます いっぱいと、いちデシリットル ます さんばい。あわせて、いちリットル さんデシリットルと いうのだ。' },
        vis: { k: 'masu', items: [{ kind: 'L', fill: 10, label: '1 L' }, { kind: 'L', fill: 3, label: '3 dL' }] } },
      { t: 'pour', line: { text: '1 L 4 dL に なるように 入れて、「できた」を おしてね。', read: 'いちリットル よんデシリットルに なるように いれて、できたを おしてね。' },
        from: 'dL', into: 'L', target: 4, base: 1, free: true,
        done: { text: 'ぴったり 1 L 4 dL なのだ！', read: 'ぴったり、いちリットル よんデシリットル なのだ！' } },
      { t: 'say', line: { text: '1 L は 10 dL。だから 1 L 3 dL は、10 dL と 3 dL で 13 dL なのだ。', read: 'いちリットルは じゅうデシリットル。だから いちリットル さんデシリットルは、じゅうデシリットルと さんデシリットルで、じゅうさんデシリットル なのだ。' },
        vis: { k: 'cups', count: 13, small: '1 dL', big: '1 L 3 dL' } },
      { t: 'quiz', line: { text: '1 L 5 dL は 何 dL？', read: 'いちリットル ごデシリットルは、なんデシリットル？' },
        vis: { k: 'masu', items: [{ kind: 'L', fill: 10, label: '1 L' }, { kind: 'L', fill: 5, label: '5 dL' }] },
        choices: ['15 dL', '6 dL', '105 dL'], answer: '15 dL',
        again: { text: '1 L は 10 dL。10 dL と 5 dL で 15 dL なのだ。', read: 'いちリットルは じゅうデシリットル。じゅうデシリットルと ごデシリットルで、じゅうごデシリットル なのだ。' },
        againVis: { k: 'cups', count: 15, small: '1 dL', big: '15 dL' } },
      { t: 'quiz', line: { text: '12 dL は 何 L 何 dL？', read: 'じゅうにデシリットルは、なんリットル なんデシリットル？' },
        choices: ['1 L 2 dL', '12 L', '1 L 20 dL'], answer: '1 L 2 dL',
        again: { text: '10 dL で 1 L。のこりの 2 dL で、1 L 2 dL なのだ。', read: 'じゅうデシリットルで いちリットル。のこりの にデシリットルで、いちリットル にデシリットル なのだ。' },
        againVis: { k: 'masu', items: [{ kind: 'L', fill: 10, label: '10 dL = 1 L' }, { kind: 'L', fill: 2, label: '2 dL' }] } },
      { t: 'quiz', line: { text: '多いのは どっち？', read: 'おおいのは どっち？' },
        choices: ['1 L 1 dL', '9 dL'], answer: '1 L 1 dL',
        again: { text: '1 L 1 dL は 11 dL。9 dL より 多いのだ。', read: 'いちリットル いちデシリットルは、じゅういちデシリットル。きゅうデシリットルより おおいのだ。' },
        againVis: { k: 'masu', items: [{ kind: 'L', fill: 10, label: '1 L' }, { kind: 'L', fill: 1, label: '1 dL' }, { kind: 'L', fill: 9, label: '9 dL' }] } },
    ],
  },
  {
    id: 'water-ml',
    emoji: '🥄',
    title: 'mL って なに？',
    sub: 'もっと 小さい かさ',
    steps: [
      { t: 'say', line: { text: 'もっと 小さい かさは mL。「ミリリットル」と 読むのだ。', read: 'もっと ちいさい かさは、ミリリットル。ミリリットルと よむのだ。' },
        vis: { k: 'things', items: [{ thing: 'spoon', label: '10 mL の スプーン' }, { thing: 'masuDL', label: '1 dL ます' }] } },
      { t: 'pour', line: { text: '10 mL の スプーンで、1 dL ますに 入れてみるのだ。', read: 'じゅうミリリットルの スプーンで、いちデシリットル ますに いれてみるのだ。' },
        from: '10mL', into: 'dL', target: 10,
        done: { text: '100 mL で いっぱい！ 1 dL は 100 mL なのだ。', read: 'ひゃくミリリットルで いっぱい！ いちデシリットルは、ひゃくミリリットル なのだ。' } },
      { t: 'say', line: { text: '1 dL は 100 mL。1 L は 10 dL だから、1000 mL なのだ。', read: 'いちデシリットルは ひゃくミリリットル。いちリットルは じゅうデシリットル だから、せんミリリットル なのだ。' },
        vis: { k: 'ladder' } },
      { t: 'say', line: { text: 'きゅうしょくの ぎゅうにゅうパックには「200 mL」と 書いて あるのだ。2 dL と 同じなのだ。', read: 'きゅうしょくの ぎゅうにゅうパックには、にひゃくミリリットルと かいて あるのだ。にデシリットルと おなじなのだ。' },
        vis: { k: 'things', items: [{ thing: 'milk', label: '200 mL = 2 dL' }] } },
      { t: 'quiz', line: { text: '1 dL は 何 mL？', read: 'いちデシリットルは、なんミリリットル？' },
        choices: ['100 mL', '10 mL', '1000 mL'], answer: '100 mL',
        again: { text: '10 mL の スプーンで 10ぱい 入れたら いっぱいに なったのだ。だから 100 mL なのだ。', read: 'じゅうミリリットルの スプーンで じゅっぱい いれたら いっぱいに なったのだ。だから ひゃくミリリットル なのだ。' },
        againVis: { k: 'masu', items: [{ kind: 'dL', fill: 10, label: '1 dL = 100 mL' }] } },
      { t: 'quiz', line: { text: '1 L は 何 mL？', read: 'いちリットルは、なんミリリットル？' },
        choices: ['1000 mL', '100 mL', '10 mL'], answer: '1000 mL',
        again: { text: '1 L は 1 dL が 10こ。100 mL が 10こで 1000 mL なのだ。', read: 'いちリットルは、いちデシリットルが じゅっこ。ひゃくミリリットルが じゅっこで、せんミリリットル なのだ。' },
        againVis: { k: 'ladder' } },
      { t: 'quiz', line: { text: '500 mL の ペットボトルは 何 dL？', read: 'ごひゃくミリリットルの ペットボトルは、なんデシリットル？' },
        vis: { k: 'things', items: [{ thing: 'bottle', label: '500 mL' }] },
        choices: ['5 dL', '50 dL', '500 dL'], answer: '5 dL',
        again: { text: '100 mL で 1 dL。500 mL は 100 mL が 5こ だから 5 dL なのだ。', read: 'ひゃくミリリットルで いちデシリットル。ごひゃくミリリットルは、ひゃくミリリットルが ごこ だから、ごデシリットル なのだ。' },
        againVis: { k: 'masu', items: [1, 2, 3, 4, 5].map(() => ({ kind: 'dL' as const, fill: 10, label: '100 mL' })) } },
    ],
  },
];

/** 読み上げる 文 ぜんぶ（音声を 作る・そろっているか 調べる） */
export function lessonLines(): Line[] {
  const out: Line[] = [...PRAISE, FREE_LESS, FREE_MORE, LESSON_END];
  for (let n = 1; n <= 10; n++) {
    out.push(countLine('dL', n), countLine('10mL', n));
  }
  for (const l of LESSONS) {
    for (const s of l.steps) {
      out.push(s.line);
      if (s.t === 'pour') out.push(s.done);
      if (s.t === 'quiz') out.push(s.again);
    }
  }
  return out;
}

/** おわった レッスンで もらえる クリスタル（はじめての ときだけ） */
export const LESSON_CRYSTALS = 3;
