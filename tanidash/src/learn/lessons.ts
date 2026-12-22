// まなぶ：れんしゅうの 前に、ずんだもんの 声で たんいを 学ぶ みじかい レッスン（水の かさ・時計・長さ）。
// ねらい：b 大きさの 感じ（1 dL・1 cm・1 m が どのくらいか）と c たんいどうしの 関係（1 L = 10 dL、1時間 = 60分、1 cm = 10 mm など）。
// 順番は 学習指導要領（小2「長さ・かさの 単位」「時こくと 時間」）に そって、オリジナルの 文で 書いている。
// 文は 小2までの 漢字。声は 文ごとに 前もって 作った 音声（scripts/make-voice.ts）を 鳴らす。

import { fromMin, toMin, type ClockTime } from '../core/units';

/** 画面に 出す 文と、音声合成に わたす 読み（read が なければ 文から 作る） */
export interface Line {
  text: string;
  read?: string;
}

/** ますや ものの 絵 */
export type Thing = 'milk' | 'pack1L' | 'bottle' | 'cupHalf' | 'bath' | 'masuL' | 'masuDL' | 'spoon' | 'coin';

export type LessonVis =
  /** ますを ならべる。fill は 10分の いくつ 入っているか */
  | { k: 'masu'; items: { kind: 'L' | 'dL'; fill: number; label?: string }[] }
  /** ものの 絵と ラベル */
  | { k: 'things'; items: { thing: Thing; label: string }[] }
  /** 1 dL ますが count こ → 大きい ます（1 L）に まとめる */
  | { k: 'cups'; count: number; small: string; big: string }
  /** 1 L = 10 dL = 1000 mL などの はしご */
  | { k: 'ladder'; dim?: 'volume' | 'length' | 'time' }
  /** 時計（legend：はりの 見方の 説明つき） */
  | { k: 'clock'; time: ClockTime; label?: string; legend?: boolean }
  /** 1日の 帯（午前・正午・午後） */
  | { k: 'day'; time: ClockTime; label?: string }
  /** ものさし（mm） */
  | { k: 'ruler'; from: number; to: number; start: number; end: number; item?: string }
  /** 10 cm ごとに 色を かえた テープ（cm） */
  | { k: 'meter'; cm: number };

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

/** 時計の ながい はりを タップで 5分ずつ すすめる */
export interface ClockStep {
  t: 'clock';
  line: Line;
  start: ClockTime;
  target: number;
  free?: boolean;
  done: Line;
}

/** テープを タップで のばす（1 mm ずつ、または 10 cm ずつ） */
export interface TapeStep {
  t: 'tape';
  line: Line;
  unit: 'mm' | 'cm10';
  /** はじめの 長さ（mm） */
  base?: number;
  target: number;
  free?: boolean;
  done: Line;
}

/** タップして くり返す だん */
export type TapStep = PourStep | ClockStep | TapeStep;

export type Step = SayStep | QuizStep | TapStep;

export type World = 'water' | 'clock' | 'length';

export interface Lesson {
  id: string;
  world: World;
  emoji: string;
  title: string;
  sub: string;
  steps: Step[];
}

/** 入れ物に 入る 回数 */
export function capacity(into: PourStep['into']): number {
  return into === 'milk' ? 2 : 10;
}

/** タップできる 回数の 上限 */
export function tapCap(s: TapStep): number {
  if (s.t === 'pour') return capacity(s.into);
  if (s.t === 'clock') return 12;
  return 10;
}

const clockText = (t: ClockTime) => `${t.h}時${t.m ? `${t.m}分` : ''}`;

/** mm を「3 cm 5 mm」「1 m 20 cm」の ように */
function mmText(mm: number, big: boolean): string {
  if (big) {
    const cm = Math.round(mm / 10);
    const m = Math.floor(cm / 100), r = cm % 100;
    return m ? (r ? `${m} m ${r} cm` : `${m} m`) : `${cm} cm`;
  }
  const cm = Math.floor(mm / 10), r = mm % 10;
  return cm ? (r ? `${cm} cm ${r} mm` : `${cm} cm`) : `${r} mm`;
}

/** n 回 タップした あとの 時こく */
export function clockAt(s: ClockStep, n: number): ClockTime {
  const t = fromMin(toMin(s.start) + n * 5);
  return { h: t.h === 0 ? 12 : t.h, m: t.m };
}

/** n 回 タップした あとの テープの 長さ（mm） */
export function tapeMm(s: TapeStep, n: number): number {
  return (s.base ?? 0) + n * (s.unit === 'mm' ? 1 : 100);
}

/** n 回 タップした あとの 読み（画面に 出す） */
export function tapReading(s: TapStep, n: number): string {
  if (s.t === 'clock') return clockText(clockAt(s, n));
  if (s.t === 'tape') return mmText(tapeMm(s, n), s.unit === 'cm10');
  if (s.from === '10mL') return `${n * 10} mL`;
  if (s.into === 'L') {
    const base = s.base ?? 0;
    if (n === 10) return `${base + 1} L`;
    return base ? `${base} L ${n ? `${n} dL` : ''}`.trim() : `${n} dL`;
  }
  return `${n} dL`;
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

/** タップの たびに 言う ことば（時計は すすんだ 分、テープは 長さ） */
export function tapLine(s: TapStep, n: number): Line {
  if (s.t === 'pour') return countLine(s.from, n);
  if (s.t === 'clock') return { text: `${n * 5}分` };
  return { text: tapReading(s, n) };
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
/** 自分で とめる 時計・テープの ひとこと */
export const FREE_LESS_GO: Line = { text: 'まだ たりないのだ。もう少し すすめてね。', read: 'まだ たりないのだ。もうすこし すすめてね。' };
export const FREE_MORE_GO: Line = { text: 'すぎたのだ。はじめに もどして もう1回 やってみてね。', read: 'すぎたのだ。はじめに もどして もういっかい やってみてね。' };

export function freeLines(s: TapStep): { less: Line; more: Line; reset: string } {
  return s.t === 'pour' ? { less: FREE_LESS, more: FREE_MORE, reset: 'からに する' } : { less: FREE_LESS_GO, more: FREE_MORE_GO, reset: 'はじめに もどす' };
}

/** おわりの ひとこと */
export const LESSON_END: Line = { text: 'よく できたのだ！ れんしゅうでも たしかめてみるのだ。' };

export const LESSONS: Lesson[] = [
  {
    id: 'water-dl',
    world: 'water',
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
    world: 'water',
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
    world: 'water',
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
    world: 'water',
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
  {
    id: 'clock-min',
    world: 'clock',
    emoji: '⏰',
    title: 'ながい はりの 読み方',
    sub: '5分ずつ 数えよう',
    steps: [
      { t: 'say', line: { text: '時計には、みじかい はりと ながい はりが あるのだ。みじかい はりは「時」、ながい はりは「分」を あらわすのだ。', read: 'とけいには、みじかい はりと ながい はりが あるのだ。みじかい はりは、ジ。ながい はりは ふんを あらわすのだ。' },
        vis: { k: 'clock', time: { h: 3, m: 0 }, legend: true } },
      { t: 'say', line: { text: 'ながい はりが 小さい めもり 1つ ぶん すすむと、1分 なのだ。' },
        vis: { k: 'clock', time: { h: 3, m: 1 }, label: '3時1分' } },
      { t: 'say', line: { text: '数字の 1 の ところで 5分、2 の ところで 10分。5、10、15 と 5ずつ 数えるのだ。', read: 'すうじの いちの ところで ごふん、にの ところで じゅっぷん。ご、じゅう、じゅうご と ごずつ かぞえるのだ。' },
        vis: { k: 'clock', time: { h: 3, m: 10 }, label: '3時10分' } },
      { t: 'clock', line: { text: 'ながい はりを 5分ずつ すすめるのだ。6 の ところまで タップしてね。', read: 'ながい はりを ごふんずつ すすめるのだ。ろくの ところまで タップしてね。' },
        start: { h: 3, m: 0 }, target: 6,
        done: { text: '6 の ところで 30分。3時30分 なのだ！', read: 'ろくの ところで さんじゅっぷん。さんじ さんじゅっぷん なのだ！' } },
      { t: 'quiz', line: { text: 'ながい はりが 4 を さして いるのだ。何分？', read: 'ながい はりが よんを さして いるのだ。なんぷん？' },
        vis: { k: 'clock', time: { h: 2, m: 20 } },
        choices: ['20分', '4分', '40分'], answer: '20分',
        again: { text: '5、10、15、20。4 の ところは 20分 なのだ。', read: 'ご、じゅう、じゅうご、にじゅう。よんの ところは にじゅっぷん なのだ。' },
        againVis: { k: 'clock', time: { h: 2, m: 20 }, label: '20分' } },
      { t: 'quiz', line: { text: 'この 時計は 何時何分？', read: 'この とけいは なんじ なんぷん？' },
        vis: { k: 'clock', time: { h: 8, m: 35 } },
        choices: ['8時35分', '7時35分', '8時7分'], answer: '8時35分',
        again: { text: 'みじかい はりは 8 と 9 の あいだ だから 8時。ながい はりは 7 で 35分 なのだ。', read: 'みじかい はりは ハチと くの あいだ だから ハチじ。ながい はりは ななで さんじゅうごふん なのだ。' },
        againVis: { k: 'clock', time: { h: 8, m: 35 }, legend: true } },
      { t: 'clock', line: { text: '3時20分に なるように すすめて、「できた」を おしてね。', read: 'さんじ にじゅっぷんに なるように すすめて、できたを おしてね。' },
        start: { h: 3, m: 0 }, target: 4, free: true,
        done: { text: 'ぴったり 3時20分 なのだ！', read: 'ぴったり、さんじ にじゅっぷん なのだ！' } },
    ],
  },
  {
    id: 'clock-hour',
    world: 'clock',
    emoji: '🕓',
    title: '1時間は 何分？',
    sub: 'ながい はりを ひと回り',
    steps: [
      { t: 'say', line: { text: 'ながい はりが ひと回り すると、1時間 たつのだ。', read: 'ながい はりが ひとまわり すると、いちじかん たつのだ。' },
        vis: { k: 'clock', time: { h: 4, m: 0 } } },
      { t: 'clock', line: { text: '3時から、ながい はりを ひと回り させてみるのだ。タップしてね。', read: 'さんじから、ながい はりを ひとまわり させてみるのだ。タップしてね。' },
        start: { h: 3, m: 0 }, target: 12,
        done: { text: 'ひと回りで 60分。みじかい はりも 3 から 4 に すすんだのだ。1時間は 60分 なのだ。', read: 'ひとまわりで ろくじゅっぷん。みじかい はりも さんから よんに すすんだのだ。いちじかんは ろくじゅっぷん なのだ。' } },
      { t: 'say', line: { text: '1時間は 60分。だから 1時間20分は、60分と 20分で 80分 なのだ。', read: 'いちじかんは ろくじゅっぷん。だから いちじかん にじゅっぷんは、ろくじゅっぷんと にじゅっぷんで ハチじゅっぷん なのだ。' },
        vis: { k: 'ladder', dim: 'time' } },
      { t: 'quiz', line: { text: '1時間は 何分？', read: 'いちじかんは なんぷん？' },
        choices: ['60分', '100分', '10分'], answer: '60分',
        again: { text: 'ながい はりが ひと回り すると 60分。それが 1時間 なのだ。', read: 'ながい はりが ひとまわり すると ろくじゅっぷん。それが いちじかん なのだ。' },
        againVis: { k: 'clock', time: { h: 4, m: 0 }, label: '60分で ひと回り' } },
      { t: 'quiz', line: { text: '90分は 何時間何分？', read: 'きゅうじゅっぷんは なんじかん なんぷん？' },
        choices: ['1時間30分', '9時間', '1時間90分'], answer: '1時間30分',
        again: { text: '60分で 1時間。のこりの 30分で、1時間30分 なのだ。', read: 'ろくじゅっぷんで いちじかん。のこりの さんじゅっぷんで、いちじかん さんじゅっぷん なのだ。' },
        againVis: { k: 'ladder', dim: 'time' } },
      { t: 'quiz', line: { text: '小学校の じゅぎょう 1回は どのくらい？', read: 'しょうがっこうの じゅぎょう いっかいは どのくらい？' },
        choices: ['45分', '45時間'], answer: '45分',
        again: { text: '45時間だと、1日より ずっと 長いのだ。じゅぎょうは 45分 なのだ。', read: 'よんじゅうごじかん だと、いちにちより ずっと ながいのだ。じゅぎょうは よんじゅうごふん なのだ。' } },
    ],
  },
  {
    id: 'clock-day',
    world: 'clock',
    emoji: '🌞',
    title: '午前と 午後',
    sub: '1日は 24時間',
    steps: [
      { t: 'say', line: { text: 'おひるの 12時を「正午」と 言うのだ。正午より 前が 午前、後が 午後 なのだ。', read: 'おひるの じゅうにじを しょうごと いうのだ。しょうごより まえが ごぜん、あとが ごご なのだ。' },
        vis: { k: 'day', time: { h: 12, m: 0 }, label: '正午' } },
      { t: 'say', line: { text: 'みじかい はりは、午前に ひと回り、午後に ひと回り。1日に 2回 回るのだ。', read: 'みじかい はりは、ごぜんに ひとまわり、ごごに ひとまわり。いちにちに にかい まわるのだ。' },
        vis: { k: 'clock', time: { h: 12, m: 0 } } },
      { t: 'say', line: { text: '午前が 12時間、午後が 12時間。あわせて 1日は 24時間 なのだ。', read: 'ごぜんが じゅうにじかん、ごごが じゅうにじかん。あわせて いちにちは にじゅうよじかん なのだ。' },
        vis: { k: 'ladder', dim: 'time' } },
      { t: 'quiz', line: { text: 'あさごはんを 食べる 7時は どっち？', read: 'あさごはんを たべる しちじは どっち？' },
        vis: { k: 'clock', time: { h: 7, m: 0 } },
        choices: ['午前7時', '午後7時'], answer: '午前7時',
        again: { text: 'あさは 正午より 前。だから 午前 なのだ。', read: 'あさは しょうごより まえ。だから ごぜん なのだ。' },
        againVis: { k: 'day', time: { h: 7, m: 0 }, label: 'あさの 7時' } },
      { t: 'quiz', line: { text: '1日は 何時間？', read: 'いちにちは なんじかん？' },
        choices: ['24時間', '12時間', '60時間'], answer: '24時間',
        again: { text: '午前の 12時間と、午後の 12時間で 24時間 なのだ。', read: 'ごぜんの じゅうにじかんと、ごごの じゅうにじかんで、にじゅうよじかん なのだ。' },
        againVis: { k: 'ladder', dim: 'time' } },
      { t: 'quiz', line: { text: '午前10時から 2時間 たつと？', read: 'ごぜん じゅうじから にじかん たつと？' },
        choices: ['正午', '午後2時', '午前8時'], answer: '正午',
        again: { text: '10時から 1時間で 11時、2時間で 12時。おひるの 12時は 正午 なのだ。', read: 'じゅうじから いちじかんで じゅういちじ、にじかんで じゅうにじ。おひるの じゅうにじは しょうご なのだ。' },
        againVis: { k: 'day', time: { h: 12, m: 0 }, label: '正午' } },
    ],
  },
  {
    id: 'length-mm',
    world: 'length',
    emoji: '📏',
    title: '1 cm と 1 mm',
    sub: 'ものさしの めもり',
    steps: [
      { t: 'say', line: { text: 'ものさしの 数字と 数字の あいだが 1 cm。「センチメートル」と 読むのだ。', read: 'ものさしの すうじと すうじの あいだが いちセンチメートル。センチメートルと よむのだ。' },
        vis: { k: 'ruler', from: 0, to: 50, start: 10, end: 20, item: '1 cm' } },
      { t: 'say', line: { text: '1 円玉の はばは、ちょうど 2 cm なのだ。', read: 'いちえんだまの はばは、ちょうど にセンチメートル なのだ。' },
        vis: { k: 'things', items: [{ thing: 'coin', label: '1 円玉（2 cm）' }] } },
      { t: 'say', line: { text: '1 cm を 同じ 長さで 10こに わけた 1つが 1 mm。「ミリメートル」と 読むのだ。', read: 'いちセンチメートルを おなじ ながさで じゅっこに わけた ひとつが いちミリメートル。ミリメートルと よむのだ。' },
        vis: { k: 'ruler', from: 0, to: 20, start: 10, end: 11, item: '' } },
      { t: 'tape', line: { text: 'テープを 1 mm ずつ のばすのだ。1 cm に なるまで タップしてね。', read: 'テープを いちミリメートルずつ のばすのだ。いちセンチメートルに なるまで タップしてね。' },
        unit: 'mm', target: 10,
        done: { text: '1 mm が 10こで 1 cm。1 cm は 10 mm なのだ。', read: 'いちミリメートルが じゅっこで いちセンチメートル。いちセンチメートルは じゅうミリメートル なのだ。' } },
      { t: 'quiz', line: { text: '1 cm は 何 mm？', read: 'いちセンチメートルは なんミリメートル？' },
        choices: ['10 mm', '100 mm', '1 mm'], answer: '10 mm',
        again: { text: 'さっき 1 mm ずつ 10かい のばしたら、1 cm に なったのだ。', read: 'さっき いちミリメートルずつ じゅっかい のばしたら、いちセンチメートルに なったのだ。' },
        againVis: { k: 'ruler', from: 0, to: 20, start: 0, end: 10, item: '10 mm' } },
      { t: 'quiz', line: { text: 'けしゴムの 長さは どのくらい？', read: 'けしゴムの ながさは どのくらい？' },
        vis: { k: 'ruler', from: 0, to: 60, start: 0, end: 40, item: 'けしゴム' },
        choices: ['4 cm くらい', '4 m くらい', '4 mm くらい'], answer: '4 cm くらい',
        again: { text: 'ものさしの 数字が 4 まで。1 円玉 2つ ぶんで、4 cm くらい なのだ。', read: 'ものさしの すうじが よんまで。いちえんだま ふたつぶんで、よんセンチメートル くらい なのだ。' } },
    ],
  },
  {
    id: 'length-cmmm',
    world: 'length',
    emoji: '✏️',
    title: '3 cm 5 mm って どういうこと？',
    sub: 'cm と mm を あわせて はかろう',
    steps: [
      { t: 'say', line: { text: '3 cm と、あと 5 mm。あわせて「3 cm 5 mm」と 言うのだ。', read: 'さんセンチメートルと、あと ごミリメートル。あわせて、さんセンチメートル ごミリメートルと いうのだ。' },
        vis: { k: 'ruler', from: 0, to: 50, start: 0, end: 35, item: 'テープ' } },
      { t: 'tape', line: { text: '3 cm 7 mm に なるように のばして、「できた」を おしてね。', read: 'さんセンチメートル ななミリメートルに なるように のばして、できたを おしてね。' },
        unit: 'mm', base: 30, target: 7, free: true,
        done: { text: 'ぴったり 3 cm 7 mm なのだ！', read: 'ぴったり、さんセンチメートル ななミリメートル なのだ！' } },
      { t: 'say', line: { text: '1 cm は 10 mm。だから 3 cm 5 mm は、30 mm と 5 mm で 35 mm なのだ。', read: 'いちセンチメートルは じゅうミリメートル。だから さんセンチメートル ごミリメートルは、さんじゅうミリメートルと ごミリメートルで、さんじゅうごミリメートル なのだ。' },
        vis: { k: 'ruler', from: 0, to: 50, start: 0, end: 35, item: '35 mm' } },
      { t: 'quiz', line: { text: '4 cm 2 mm は 何 mm？', read: 'よんセンチメートル にミリメートルは なんミリメートル？' },
        choices: ['42 mm', '6 mm', '402 mm'], answer: '42 mm',
        again: { text: '4 cm は 40 mm。40 mm と 2 mm で 42 mm なのだ。', read: 'よんセンチメートルは よんじゅうミリメートル。よんじゅうミリメートルと にミリメートルで、よんじゅうにミリメートル なのだ。' },
        againVis: { k: 'ruler', from: 0, to: 50, start: 0, end: 42, item: '4 cm 2 mm' } },
      { t: 'quiz', line: { text: '27 mm は 何 cm 何 mm？', read: 'にじゅうななミリメートルは なんセンチメートル なんミリメートル？' },
        choices: ['2 cm 7 mm', '27 cm', '20 cm 7 mm'], answer: '2 cm 7 mm',
        again: { text: '20 mm で 2 cm。のこりの 7 mm で、2 cm 7 mm なのだ。', read: 'にじゅうミリメートルで にセンチメートル。のこりの ななミリメートルで、にセンチメートル ななミリメートル なのだ。' },
        againVis: { k: 'ruler', from: 0, to: 40, start: 0, end: 27, item: '27 mm' } },
      { t: 'quiz', line: { text: '長いのは どっち？', read: 'ながいのは どっち？' },
        choices: ['5 cm 1 mm', '48 mm'], answer: '5 cm 1 mm',
        again: { text: '5 cm 1 mm は 51 mm。48 mm より 長いのだ。', read: 'ごセンチメートル いちミリメートルは、ごじゅういちミリメートル。よんじゅうハチミリメートルより ながいのだ。' },
        againVis: { k: 'ruler', from: 0, to: 60, start: 0, end: 51, item: '51 mm' } },
    ],
  },
  {
    id: 'length-m',
    world: 'length',
    emoji: '📐',
    title: '1 m は 何 cm？',
    sub: 'テープを つないで みよう',
    steps: [
      { t: 'say', line: { text: '長い ものは m で はかるのだ。「メートル」と 読むのだ。', read: 'ながい ものは メートルで はかるのだ。メートルと よむのだ。' },
        vis: { k: 'meter', cm: 100 } },
      { t: 'tape', line: { text: '10 cm の テープを つないで いくのだ。1 m に なるまで タップしてね。', read: 'じゅっセンチメートルの テープを つないで いくのだ。いちメートルに なるまで タップしてね。' },
        unit: 'cm10', target: 10,
        done: { text: '10 cm が 10本で 100 cm。1 m は 100 cm なのだ。', read: 'じゅっセンチメートルが じゅっぽんで、ひゃくセンチメートル。いちメートルは ひゃくセンチメートル なのだ。' } },
      { t: 'say', line: { text: '1 m 20 cm は、100 cm と 20 cm で 120 cm なのだ。', read: 'いちメートル にじゅっセンチメートルは、ひゃくセンチメートルと にじゅっセンチメートルで、ひゃくにじゅっセンチメートル なのだ。' },
        vis: { k: 'meter', cm: 120 } },
      { t: 'quiz', line: { text: '1 m は 何 cm？', read: 'いちメートルは なんセンチメートル？' },
        choices: ['100 cm', '10 cm', '1000 cm'], answer: '100 cm',
        again: { text: '10 cm の テープ 10本で 1 m に なったのだ。だから 100 cm なのだ。', read: 'じゅっセンチメートルの テープ じゅっぽんで いちメートルに なったのだ。だから ひゃくセンチメートル なのだ。' },
        againVis: { k: 'meter', cm: 100 } },
      { t: 'quiz', line: { text: '1 m 30 cm は 何 cm？', read: 'いちメートル さんじゅっセンチメートルは なんセンチメートル？' },
        choices: ['130 cm', '31 cm', '103 cm'], answer: '130 cm',
        again: { text: '1 m は 100 cm。100 cm と 30 cm で 130 cm なのだ。', read: 'いちメートルは ひゃくセンチメートル。ひゃくセンチメートルと さんじゅっセンチメートルで、ひゃくさんじゅっセンチメートル なのだ。' },
        againVis: { k: 'meter', cm: 130 } },
      { t: 'quiz', line: { text: 'えんぴつの 長さは どのくらい？', read: 'えんぴつの ながさは どのくらい？' },
        choices: ['17 cm くらい', '17 m くらい', '17 mm くらい'], answer: '17 cm くらい',
        again: { text: 'えんぴつは、30 cm の ものさしで はかれる 長さ。17 cm くらい なのだ。', read: 'えんぴつは、さんじゅっセンチメートルの ものさしで、ハカレル ながさ。じゅうななセンチメートル くらい なのだ。' } },
      { t: 'quiz', line: { text: '学校の プールの 長さは どれ？', read: 'がっこうの プールの ながさは どれ？' },
        choices: ['25 m', '25 cm'], answer: '25 m',
        again: { text: '25 cm だと、30 cm の ものさしより みじかいのだ。プールは 25 m なのだ。', read: 'にじゅうごセンチメートル だと、さんじゅっセンチメートルの ものさしより みじかいのだ。プールは にじゅうごメートル なのだ。' } },
    ],
  },
];

/** 読み上げる 文 ぜんぶ（音声を 作る・そろっているか 調べる） */
export function lessonLines(): Line[] {
  const out: Line[] = [...PRAISE, FREE_LESS, FREE_MORE, FREE_LESS_GO, FREE_MORE_GO, LESSON_END];
  for (const l of LESSONS) {
    for (const s of l.steps) {
      out.push(s.line);
      if (s.t === 'quiz') out.push(s.again);
      else if (s.t !== 'say') {
        out.push(s.done);
        for (let n = 1; n <= tapCap(s); n++) out.push(tapLine(s, n));
      }
    }
  }
  const seen = new Set<string>();
  return out.filter((l) => !seen.has(l.text) && seen.add(l.text));
}

/** せかいの 名前・アイコン・れんしゅうの タブ */
export const WORLD_INFO: Record<World, { name: string; emoji: string; practice: string }> = {
  water: { name: '水の かさ', emoji: '💧', practice: 'cup' },
  clock: { name: '時計', emoji: '⏰', practice: 'clock' },
  length: { name: '長さ', emoji: '📏', practice: 'ruler' },
};

/** おわった レッスンで もらえる クリスタル（はじめての ときだけ） */
export const LESSON_CRYSTALS = 3;
