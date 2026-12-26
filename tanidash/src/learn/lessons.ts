// まなぶ：れんしゅうの 前に、ずんだもんの 声で たんいを 学ぶ みじかい レッスン（水の かさ・時計・長さ）。
// ねらい：b 大きさの 感じ（1 dL・1 cm・1 m が どのくらいか）と c たんいどうしの 関係（1 L = 10 dL、1時間 = 60分、1 cm = 10 mm など）。
// 順番と 言い方は 学校の きょうかしょ（学校図書 2年「時こくと 時間（1）」「長さ（1）（2）」「水の かさ」）に そろえ、文は オリジナルで 書いている。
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
  /** この 回数で ちょうど（自分で 「できた」を おす。入れすぎも できる） */
  target: number;
  /** 先に いっぱいに なっている 1 L ますの かず */
  base?: number;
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

/** ききとり：話の あとに「いま 何て 言った？」（はじめて 見る ときだけ） */
export interface ListenCheck {
  /** 話の とおりの もの */
  answer: string;
  /** にているけど ちがう もの */
  wrong: string;
}

export interface SayStep {
  t: 'say';
  line: Line;
  vis?: LessonVis;
  check?: ListenCheck;
}

/** 時計の 長い はりを タップで 5分ずつ すすめる */
export interface ClockStep {
  t: 'clock';
  line: Line;
  start: ClockTime;
  target: number;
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
  /** えらぶ 画面の みじかい 名前（文字を へらす） */
  short: string;
  sub: string;
  /** 学校の きょうかしょ（学校図書 2年）の 単元 */
  book: string;
  steps: Step[];
}

/** 入れ物に 入る 回数 */
export function capacity(into: PourStep['into']): number {
  return into === 'milk' ? 2 : 10;
}

/** 入れすぎ・すすめすぎの ゆとり（れんだで 正かいに ならない） */
export const TAP_EXTRA = 3;

/** タップできる 回数の 上限 */
export function tapCap(s: TapStep): number {
  if (s.t === 'pour') return capacity(s.into) + TAP_EXTRA;
  return Math.max(s.t === 'clock' ? 12 : 10, s.target + TAP_EXTRA);
}

/** 入れものから あふれている */
export function overflow(s: TapStep, n: number): boolean {
  return s.t === 'pour' && n > capacity(s.into);
}

/** あふれた ときの ひとこと */
export const OVERFLOW: Line = { text: 'あふれたのだ！', read: 'あふれたのだ！' };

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
  if (overflow(s, n)) return 'あふれた！';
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
  if (overflow(s, n)) return OVERFLOW;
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

/** ききとりの 問い・まちがえた とき */
export const CHECK_Q: Line = { text: 'いま ずんだもんは 何て 言った？', read: 'いま ずんだもんは なんて いった？' };
export const CHECK_AGAIN: Line = { text: 'もう1回 よく きいてみるのだ。', read: 'もういっかい よく きいてみるのだ。' };

/** 声に あわせて 文字を 色づける ための 区切り。w は 読む 長さの めやす */
export function karaokeParts(text: string): { word: string; w: number }[] {
  // ふつうの 空白だけで 区切る（nb で つないだ「1 L」などは わけない）
  return text.split(/( +)/).filter((x) => x !== '').map((word) => {
    if (/^ +$/.test(word)) return { word, w: 0 };
    const kana = word
      .replace(/(\d)/g, '$1$1')
      .replace(/dL/g, 'デシリットル').replace(/mL/g, 'ミリリ').replace(/L/g, 'リットル')
      .replace(/cm/g, 'センチ').replace(/mm/g, 'ミリ').replace(/m/g, 'メートル')
      .replace(/[\u4E00-\u9FFF]/g, 'ああ')
      .replace(/[「」『』？！?!]/g, '');
    const pause = (word.match(/[、。？！]/g) ?? []).length * 2;
    return { word, w: kana.replace(/[、。]/g, '').length + pause };
  });
}

/** おわりの ひとこと */
export const LESSON_END: Line = { text: 'よく できたのだ！ れんしゅうでも たしかめてみるのだ。' };

export const LESSONS: Lesson[] = [
  {
    id: 'water-l',
    world: 'water',
    emoji: '🧃',
    title: '1 L って どのくらい？',
    short: '1 L',
    sub: 'ますの 何ばい分かで はかろう',
    book: '2年上 10 水の かさ',
    steps: [
      { t: 'say', line: { text: '水の かさは、同じ ますの 何ばい分 あるかで くらべられるのだ。', read: 'みずの かさは、おなじ ますの なんばいぶん あるかで くらべられるのだ。' },
        vis: { k: 'things', items: [{ thing: 'masuL', label: 'ます' }] } },
      { t: 'say', line: { text: 'かさの たんいに L が あるのだ。この ますに いっぱい 入る かさが 1 L。「1 リットル」と 読むのだ。', read: 'かさの たんいに リットルが あるのだ。この ますに いっぱい ハイル かさが いちリットル。いちリットルと よむのだ。' },
        vis: { k: 'masu', items: [{ kind: 'L', fill: 10, label: '1 L' }] },
        check: { answer: '1 L ます いっぱいが 1 L', wrong: '1 L ます いっぱいが 1 dL' } },
      { t: 'say', line: { text: '大きい ぎゅうにゅうパック 1本が、1 L なのだ。', read: 'おおきい ぎゅうにゅうパック いっぽんが、いちリットル なのだ。' },
        vis: { k: 'things', items: [{ thing: 'pack1L', label: '1 L' }, { thing: 'masuL', label: '1 L ます' }] },
        check: { answer: '大きい パック 1本が 1 L', wrong: '大きい パック 1本が 10 L' } },
      { t: 'quiz', line: { text: '1 L ますで 3ばい 入った 水の かさは？', read: 'いちリットル ますで さんばい ハイッタ みずの かさは？' },
        vis: { k: 'masu', items: [1, 2, 3].map(() => ({ kind: 'L' as const, fill: 10 })) },
        choices: ['3 L', '1 L', '3 dL'], answer: '3 L',
        again: { text: '1 L が 3こ ぶんで 3 L なのだ。', read: 'いちリットルが さんこ ぶんで、さんリットル なのだ。' },
        againVis: { k: 'masu', items: [1, 2, 3].map(() => ({ kind: 'L' as const, fill: 10, label: '1 L' })) } },
      { t: 'quiz', line: { text: '大きい ぎゅうにゅうパック 1本の かさは？', read: 'おおきい ぎゅうにゅうパック いっぽんの かさは？' },
        vis: { k: 'things', items: [{ thing: 'pack1L', label: '大きい パック' }] },
        choices: ['1 L', '10 L', '100 L'], answer: '1 L',
        again: { text: '大きい パック 1本は、1 L ます いっぱいと 同じなのだ。', read: 'おおきい パック いっぽんは、いちリットル ます いっぱいと おなじなのだ。' },
        againVis: { k: 'things', items: [{ thing: 'pack1L', label: '1 L' }, { thing: 'masuL', label: '1 L ます' }] } },
      { t: 'quiz', line: { text: 'おふろの 水は どのくらい？', read: 'おふろの みずは どのくらい？' },
        vis: { k: 'things', items: [{ thing: 'bath', label: 'おふろ' }] },
        choices: ['200 L くらい', '2 L くらい'], answer: '200 L くらい',
        again: { text: '2 L は 大きい パック 2本 ぶん。おふろは もっと ずっと 多いのだ。', read: 'にリットルは、おおきい パック にほん ぶん。おふろは もっと ずっと おおいのだ。' },
        againVis: { k: 'things', items: [{ thing: 'pack1L', label: '1 L' }, { thing: 'pack1L', label: '1 L' }, { thing: 'bath', label: 'おふろ' }] } },
    ],
  },
  {
    id: 'water-dl',
    world: 'water',
    emoji: '🥛',
    title: '1 dL って どのくらい？',
    short: '1 dL',
    sub: '1 L より 少ない かさ',
    book: '2年上 10 水の かさ',
    steps: [
      { t: 'say', line: { text: '1 L ますで はかって、はしたが 出たら どうする？ 1 L より 少ない かさは dL で あらわすのだ。', read: 'いちリットル ますで はかって、はしたが でたら どうする？ いちリットルより すくない かさは、デシリットルで あらわすのだ。' },
        vis: { k: 'masu', items: [{ kind: 'L', fill: 10, label: '1 L' }, { kind: 'L', fill: 4, label: '？' }] } },
      { t: 'say', line: { text: '1 L を 同じように 10こに 分けた 1こ ぶんが 1 dL。「1 デシリットル」と 読むのだ。', read: 'いちリットルを おなじように じゅっこに わけた いっこ ぶんが、いちデシリットル。いちデシリットルと よむのだ。' },
        vis: { k: 'masu', items: [{ kind: 'L', fill: 10, label: '1 L' }, { kind: 'dL', fill: 10, label: '1 dL' }] },
        check: { answer: '1 L を 10こに 分けた 1こ ぶんが 1 dL', wrong: '1 L を 2こに 分けた 1こ ぶんが 1 dL' } },
      { t: 'pour', line: { text: '1 dL ますで、1 L ますに 入れてみるのだ。いっぱいに なったら「できた」を おしてね。', read: 'いちデシリットル ますで、いちリットル ますに いれてみるのだ。いっぱいに なったら、できたを おしてね。' },
        from: 'dL', into: 'L', target: 10,
        done: { text: '10ぱいで いっぱい！ 1 L は 10 dL なのだ。', read: 'じゅっぱいで いっぱい！ いちリットルは、じゅうデシリットル なのだ。' } },
      { t: 'say', line: { text: '1 dL ます 10ぱい ぶんが 1 L。1 L は 10 dL なのだ。', read: 'いちデシリットル ます じゅっぱい ぶんが いちリットル。いちリットルは、じゅうデシリットル なのだ。' },
        vis: { k: 'cups', count: 10, small: '1 dL', big: '1 L' } },
      { t: 'say', line: { text: '1 dL は、コップ 半分 くらいなのだ。', read: 'いちデシリットルは、コップ はんぶん くらいなのだ。' },
        vis: { k: 'things', items: [{ thing: 'masuDL', label: '1 dL' }, { thing: 'cupHalf', label: 'コップ 半分' }] },
        check: { answer: '1 dL は コップ 半分 くらい', wrong: '1 dL は バケツ 1ぱい くらい' } },
      { t: 'pour', line: { text: 'きゅうしょくの ぎゅうにゅうは、1 dL ますで 何ばい 入るかな？ いっぱいに なったら「できた」を おしてね。', read: 'きゅうしょくの ぎゅうにゅうは、いちデシリットル ますで なんばい ハイルかな？ いっぱいに なったら、できたを おしてね。' },
        from: 'dL', into: 'milk', target: 2,
        done: { text: '2はいで いっぱい！ きゅうしょくの ぎゅうにゅうは 2 dL なのだ。', read: 'ニハイで いっぱい！ きゅうしょくの ぎゅうにゅうは、にデシリットル なのだ。' } },
      { t: 'quiz', line: { text: '1 L は 何 dL？', read: 'いちリットルは、なんデシリットル？' },
        choices: ['10 dL', '100 dL', '1 dL'], answer: '10 dL',
        again: { text: 'さっき 1 dL ますで 10ぱい 入れたら、1 L ますが いっぱいに なったのだ。', read: 'さっき いちデシリットル ますで じゅっぱい いれたら、いちリットル ますが いっぱいに なったのだ。' },
        againVis: { k: 'cups', count: 10, small: '1 dL', big: '1 L' } },
      { t: 'quiz', line: { text: 'きゅうしょくの ぎゅうにゅうの かさは どれ？', read: 'きゅうしょくの ぎゅうにゅうの かさは どれ？' },
        vis: { k: 'things', items: [{ thing: 'milk', label: 'きゅうしょくの ぎゅうにゅう' }] },
        choices: ['2 dL', '2 L', '20 dL'], answer: '2 dL',
        again: { text: '1 dL ますで 2はい 入ったのだ。だから 2 dL なのだ。', read: 'いちデシリットル ますで ニハイ ハイッタのだ。だから、にデシリットル なのだ。' },
        againVis: { k: 'masu', items: [{ kind: 'dL', fill: 10, label: '1 dL' }, { kind: 'dL', fill: 10, label: '1 dL' }] } },
    ],
  },
  {
    id: 'water-ldl',
    world: 'water',
    emoji: '🫙',
    title: '1 L 3 dL って どういうこと？',
    short: '1 L 3 dL',
    sub: 'L と dL を あわせて はかろう',
    book: '2年上 10 水の かさ',
    steps: [
      { t: 'say', line: { text: '1 L ます いっぱいと、1 dL ます 3ばい。あわせて「1 L 3 dL」と 言うのだ。', read: 'いちリットル ます いっぱいと、いちデシリットル ます さんばい。あわせて、いちリットル さんデシリットルと いうのだ。' },
        vis: { k: 'masu', items: [{ kind: 'L', fill: 10, label: '1 L' }, { kind: 'L', fill: 3, label: '3 dL' }] },
        check: { answer: 'あわせて 1 L 3 dL', wrong: 'あわせて 13 L' } },
      { t: 'pour', line: { text: '1 L 4 dL に なるように 入れて、「できた」を おしてね。', read: 'いちリットル よんデシリットルに なるように いれて、できたを おしてね。' },
        from: 'dL', into: 'L', target: 4, base: 1,
        done: { text: 'ぴったり 1 L 4 dL なのだ！', read: 'ぴったり、いちリットル よんデシリットル なのだ！' } },
      { t: 'say', line: { text: '1 L は 10 dL。だから 1 L 3 dL は、10 dL と 3 dL で 13 dL なのだ。', read: 'いちリットルは じゅうデシリットル。だから いちリットル さんデシリットルは、じゅうデシリットルと さんデシリットルで、じゅうさんデシリットル なのだ。' },
        vis: { k: 'cups', count: 13, small: '1 dL', big: '1 L 3 dL' } },
      { t: 'say', line: { text: '1 L 3 dL と 13 dL は、同じ かさの 2通りの あらわし方 なのだ。長さの 3 cm 5 mm と 35 mm と にているのだ。', read: 'いちリットル さんデシリットルと じゅうさんデシリットルは、おなじ かさの ふたとおりの あらわしかた なのだ。ながさの さんセンチメートル ごミリメートルと、さんじゅうごミリメートルと にているのだ。' },
        vis: { k: 'masu', items: [{ kind: 'L', fill: 10, label: '1 L' }, { kind: 'L', fill: 3, label: '3 dL' }] },
        check: { answer: '1 L 3 dL と 13 dL は 同じ かさ', wrong: '1 L 3 dL と 13 dL は ちがう かさ' } },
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
    short: 'mL',
    sub: '1 dL より 少ない かさ',
    book: '2年上 10 水の かさ',
    steps: [
      { t: 'say', line: { text: '1 dL より 少ない かさは mL で あらわすのだ。「ミリリットル」と 読むのだ。', read: 'いちデシリットルより すくない かさは、ミリリットルで あらわすのだ。ミリリットルと よむのだ。' },
        vis: { k: 'things', items: [{ thing: 'spoon', label: '10 mL の スプーン' }, { thing: 'masuDL', label: '1 dL ます' }] },
        check: { answer: '1 dL より 少ない かさは mL', wrong: '1 L より 多い かさは mL' } },
      { t: 'pour', line: { text: '10 mL の スプーンで、1 dL ますに 入れてみるのだ。いっぱいに なったら「できた」を おしてね。', read: 'じゅうミリリットルの スプーンで、いちデシリットル ますに いれてみるのだ。いっぱいに なったら、できたを おしてね。' },
        from: '10mL', into: 'dL', target: 10,
        done: { text: '100 mL で いっぱい！ 1 dL は 100 mL なのだ。', read: 'ひゃくミリリットルで いっぱい！ いちデシリットルは、ひゃくミリリットル なのだ。' } },
      { t: 'say', line: { text: '1 dL は 100 mL。1 L は 10 dL だから、1000 mL なのだ。', read: 'いちデシリットルは ひゃくミリリットル。いちリットルは じゅうデシリットル だから、せんミリリットル なのだ。' },
        vis: { k: 'ladder' } },
      { t: 'say', line: { text: 'きゅうしょくの ぎゅうにゅうパックには「200 mL」と 書いて あるのだ。2 dL と 同じなのだ。', read: 'きゅうしょくの ぎゅうにゅうパックには、にひゃくミリリットルと かいて あるのだ。にデシリットルと おなじなのだ。' },
        vis: { k: 'things', items: [{ thing: 'milk', label: '200 mL = 2 dL' }] },
        check: { answer: '200 mL は 2 dL と 同じ', wrong: '200 mL は 20 dL と 同じ' } },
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
    title: '長い はりと 1分間',
    short: '1分',
    sub: '時こくと 時間の ちがい',
    book: '2年上 2 時こくと 時間（1）',
    steps: [
      { t: 'say', line: { text: '時計には、みじかい はりと 長い はりが あるのだ。みじかい はりは「時」、長い はりは「分」を あらわすのだ。', read: 'とけいには、みじかい はりと ながい はりが あるのだ。みじかい はりは、ジ。ながい はりは ふんを あらわすのだ。' },
        vis: { k: 'clock', time: { h: 3, m: 0 }, legend: true },
        check: { answer: 'みじかい はりは「時」を あらわす', wrong: 'みじかい はりは「分」を あらわす' } },
      { t: 'say', line: { text: '長い はりが 1目もり すすむ 時間を、1分間と 言うのだ。', read: 'ながい はりが ひとめもり すすむ じかんを、いっぷんかんと いうのだ。' },
        vis: { k: 'clock', time: { h: 3, m: 1 }, label: '1分間' } },
      { t: 'say', line: { text: '数字の 1 の ところで 5分、2 の ところで 10分。5、10、15 と 5ずつ 数えるのだ。', read: 'すうじの いちの ところで ごふん、にの ところで じゅっぷん。ご、じゅう、じゅうご と ごずつ かぞえるのだ。' },
        vis: { k: 'clock', time: { h: 3, m: 10 }, label: '3時10分' } },
      { t: 'clock', line: { text: '長い はりを 5分ずつ すすめるのだ。6 の ところに きたら「できた」を おしてね。', read: 'ながい はりを ごふんずつ すすめるのだ。ろくの ところに きたら、できたを おしてね。' },
        start: { h: 3, m: 0 }, target: 6,
        done: { text: '6 の ところで 30分。3時30分 なのだ！', read: 'ろくの ところで さんじゅっぷん。さんじ さんじゅっぷん なのだ！' } },
      { t: 'say', line: { text: '3時や 3時30分のような ときを「時こく」、その 間を「時間」と 言うのだ。', read: 'さんじや、さんじ さんじゅっぷんの ような ときを、じこく。その あいだを、じかんと いうのだ。' },
        vis: { k: 'clock', time: { h: 3, m: 30 }, label: '3時から 3時30分まで' },
        check: { answer: 'その 間を「時間」と 言う', wrong: 'その 間を「時こく」と 言う' } },
      { t: 'quiz', line: { text: '3時から 3時30分までの 時間は？', read: 'さんじから、さんじ さんじゅっぷんまでの じかんは？' },
        choices: ['30分間', '3時30分', '3分間'], answer: '30分間',
        again: { text: '長い はりが 30目もり すすんだのだ。だから 30分間。3時30分は 時こく なのだ。', read: 'ながい はりが さんじゅうめもり すすんだのだ。だから さんじゅっぷんかん。さんじ さんじゅっぷんは じこく なのだ。' },
        againVis: { k: 'clock', time: { h: 3, m: 30 }, label: '30分間' } },
      { t: 'quiz', line: { text: '長い はりが 4 を さして いるのだ。何分？', read: 'ながい はりが よんを さして いるのだ。なんぷん？' },
        vis: { k: 'clock', time: { h: 2, m: 20 } },
        choices: ['20分', '4分', '40分'], answer: '20分',
        again: { text: '5、10、15、20。4 の ところは 20分 なのだ。', read: 'ご、じゅう、じゅうご、にじゅう。よんの ところは にじゅっぷん なのだ。' },
        againVis: { k: 'clock', time: { h: 2, m: 20 }, label: '20分' } },
      { t: 'quiz', line: { text: 'この 時計は 何時何分？', read: 'この とけいは なんじ なんぷん？' },
        vis: { k: 'clock', time: { h: 8, m: 35 } },
        choices: ['8時35分', '7時35分', '8時7分'], answer: '8時35分',
        again: { text: 'みじかい はりは 8 と 9 の 間 だから 8時。長い はりは 7 で 35分 なのだ。', read: 'みじかい はりは ハチと くの あいだ だから ハチじ。ながい はりは ななで さんじゅうごふん なのだ。' },
        againVis: { k: 'clock', time: { h: 8, m: 35 }, legend: true } },
      { t: 'clock', line: { text: '3時20分に なるように すすめて、「できた」を おしてね。', read: 'さんじ にじゅっぷんに なるように すすめて、できたを おしてね。' },
        start: { h: 3, m: 0 }, target: 4,
        done: { text: 'ぴったり 3時20分 なのだ！', read: 'ぴったり、さんじ にじゅっぷん なのだ！' } },
    ],
  },
  {
    id: 'clock-hour',
    world: 'clock',
    emoji: '🕓',
    title: '1時間は 何分？',
    short: '1時間',
    sub: '長い はりを ひと回り',
    book: '2年上 2 時こくと 時間（1）',
    steps: [
      { t: 'say', line: { text: '長い はりが ひと回り する 時間が、1時間 なのだ。', read: 'ながい はりが ひとまわり する じかんが、いちじかん なのだ。' },
        vis: { k: 'clock', time: { h: 4, m: 0 } },
        check: { answer: 'ひと回り する 時間が 1時間', wrong: 'ひと回り する 時間が 1分' } },
      { t: 'clock', line: { text: '3時から、長い はりを ひと回り させて、「できた」を おしてね。', read: 'さんじから、ながい はりを ひとまわり させて、できたを おしてね。' },
        start: { h: 3, m: 0 }, target: 12,
        done: { text: 'ひと回りで 60分間。みじかい はりも 3 から 4 に すすんだのだ。1時間は 60分間 なのだ。', read: 'ひとまわりで ろくじゅっぷんかん。みじかい はりも さんから よんに すすんだのだ。いちじかんは ろくじゅっぷんかん なのだ。' } },
      { t: 'say', line: { text: '1時間は 60分。だから 1時間20分は、60分と 20分で 80分 なのだ。', read: 'いちじかんは ろくじゅっぷん。だから いちじかん にじゅっぷんは、ろくじゅっぷんと にじゅっぷんで ハチじゅっぷん なのだ。' },
        vis: { k: 'ladder', dim: 'time' },
        check: { answer: '1時間20分は 80分', wrong: '1時間20分は 120分' } },
      { t: 'quiz', line: { text: '1時間は 何分？', read: 'いちじかんは なんぷん？' },
        choices: ['60分', '100分', '10分'], answer: '60分',
        again: { text: '長い はりが ひと回り すると 60分。それが 1時間 なのだ。', read: 'ながい はりが ひとまわり すると ろくじゅっぷん。それが いちじかん なのだ。' },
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
    short: '午前・午後',
    sub: '1日は 24時間',
    book: '2年上 2 時こくと 時間（1）',
    steps: [
      { t: 'say', line: { text: 'おひるの 12時を「正午」と 言うのだ。正午より 前が 午前、後が 午後 なのだ。', read: 'おひるの じゅうにじを しょうごと いうのだ。しょうごより まえが ごぜん、あとが ごご なのだ。' },
        vis: { k: 'day', time: { h: 12, m: 0 }, label: '正午' },
        check: { answer: 'おひるの 12時が 正午', wrong: 'よるの 12時が 正午' } },
      { t: 'say', line: { text: 'みじかい はりは、午前に ひと回り、午後に ひと回り。1日に 2回 回るのだ。', read: 'みじかい はりは、ごぜんに ひとまわり、ごごに ひとまわり。いちにちに にかい まわるのだ。' },
        vis: { k: 'clock', time: { h: 12, m: 0 } } },
      { t: 'say', line: { text: '午前が 12時間、午後が 12時間。あわせて 1日は 24時間 なのだ。', read: 'ごぜんが じゅうにじかん、ごごが じゅうにじかん。あわせて いちにちは にじゅうよじかん なのだ。' },
        vis: { k: 'ladder', dim: 'time' } },
      { t: 'say', line: { text: '1日の はじまりは 午前0時。おひるの 12時は「午後0時」とも 言うのだ。', read: 'いちにちの はじまりは ごぜん れいじ。おひるの じゅうにじは、ごご れいじとも いうのだ。' },
        vis: { k: 'day', time: { h: 12, m: 0 }, label: '正午 ＝ 午後0時' },
        check: { answer: '1日の はじまりは 午前0時', wrong: '1日の はじまりは 午前6時' } },
      { t: 'quiz', line: { text: 'あさごはんを 食べる 7時は どっち？', read: 'あさごはんを たべる しちじは どっち？' },
        vis: { k: 'clock', time: { h: 7, m: 0 } },
        choices: ['午前7時', '午後7時'], answer: '午前7時',
        again: { text: 'あさは 正午より 前。だから 午前 なのだ。', read: 'あさは しょうごより まえ。だから ごぜん なのだ。' },
        againVis: { k: 'day', time: { h: 7, m: 0 }, label: 'あさの 7時' } },
      { t: 'quiz', line: { text: '1日は 何時間？', read: 'いちにちは なんじかん？' },
        choices: ['24時間', '12時間', '60時間'], answer: '24時間',
        again: { text: '午前の 12時間と、午後の 12時間で 24時間 なのだ。', read: 'ごぜんの じゅうにじかんと、ごごの じゅうにじかんで、にじゅうよじかん なのだ。' },
        againVis: { k: 'ladder', dim: 'time' } },
      { t: 'quiz', line: { text: '長い はりは、1日に 何回 回る？', read: 'ながい はりは、いちにちに なんかい まわる？' },
        choices: ['24回', '2回', '12回'], answer: '24回',
        again: { text: '長い はりは 1時間で ひと回り。1日は 24時間 だから、24回 回るのだ。', read: 'ながい はりは いちじかんで ひとまわり。いちにちは にじゅうよじかん だから、にじゅうよんかい まわるのだ。' },
        againVis: { k: 'ladder', dim: 'time' } },
      { t: 'quiz', line: { text: '午前10時から 2時間 たつと？', read: 'ごぜん じゅうじから にじかん たつと？' },
        choices: ['正午', '午後2時', '午前8時'], answer: '正午',
        again: { text: '10時から 1時間で 11時、2時間で 12時。おひるの 12時は 正午 なのだ。', read: 'じゅうじから いちじかんで じゅういちじ、にじかんで じゅうにじ。おひるの じゅうにじは しょうご なのだ。' },
        againVis: { k: 'day', time: { h: 12, m: 0 }, label: '正午' } },
    ],
  },
  {
    id: 'clock-calc',
    world: 'clock',
    emoji: '⏱️',
    title: '何分後の 時こく？',
    short: '何分後？',
    sub: '時計や 数の線で もとめよう',
    book: '2年下 16 時こくと 時間（2）',
    steps: [
      { t: 'say', line: { text: '「○分後の 時こく」は、時計の 長い はりを すすめると わかるのだ。', read: 'なんぷんごの じこくは、とけいの ながい はりを すすめると わかるのだ。' },
        vis: { k: 'clock', time: { h: 10, m: 20 }, label: '午前10時20分' },
        check: { answer: '長い はりを すすめると わかる', wrong: 'みじかい はりを もどすと わかる' } },
      { t: 'clock', line: { text: '午前10時20分から 30分後の 時こくは？ 長い はりを 30分 すすめて、「できた」を おしてね。', read: 'ごぜん じゅうじ にじゅっぷんから、さんじゅっぷんごの じこくは？ ながい はりを さんじゅっぷん すすめて、できたを おしてね。' },
        start: { h: 10, m: 20 }, target: 6,
        done: { text: '30分 すすめて 10時50分。午前10時50分 なのだ！', read: 'さんじゅっぷん すすめて じゅうじ ごじゅっぷん。ごぜん じゅうじ ごじゅっぷん なのだ！' } },
      { t: 'quiz', line: { text: '午前9時40分から 20分後の 時こくは？', read: 'ごぜん くじ よんじゅっぷんから、にじゅっぷんごの じこくは？' },
        vis: { k: 'clock', time: { h: 9, m: 40 } },
        choices: ['午前10時', '午前9時60分', '午前9時20分'], answer: '午前10時',
        again: { text: '9時40分から 20分 すすむと、長い はりが 12 に ついて 10時 なのだ。', read: 'くじ よんじゅっぷんから にじゅっぷん すすむと、ながい はりが じゅうにに ついて、じゅうじ なのだ。' },
        againVis: { k: 'clock', time: { h: 10, m: 0 }, label: '午前10時' } },
      { t: 'quiz', line: { text: '午前8時30分の 10分前の 時こくは？', read: 'ごぜん ハチじ さんじゅっぷんの、じゅっぷんまえの じこくは？' },
        vis: { k: 'clock', time: { h: 8, m: 30 } },
        choices: ['午前8時20分', '午前8時40分', '午前7時30分'], answer: '午前8時20分',
        again: { text: '前の 時こくは、長い はりを もどすのだ。30分から 10分 もどして 8時20分 なのだ。', read: 'まえの じこくは、ながい はりを もどすのだ。さんじゅっぷんから じゅっぷん もどして、ハチじ にじゅっぷん なのだ。' },
        againVis: { k: 'clock', time: { h: 8, m: 20 }, label: '午前8時20分' } },
      { t: 'say', line: { text: '何時間後や 何時間前は、みじかい はりで 数えるのだ。1時間で 数字 1つ ぶん すすむのだ。', read: 'なんじかんごや なんじかんまえは、みじかい はりで かぞえるのだ。いちじかんで すうじ ひとつ ぶん すすむのだ。' },
        vis: { k: 'day', time: { h: 9, m: 0 }, label: '午前9時' },
        check: { answer: '何時間後は みじかい はりで 数える', wrong: '何時間後は 長い はりで 数える' } },
      { t: 'quiz', line: { text: '午後4時の 2時間前の 時こくは？', read: 'ごご よじの、にじかんまえの じこくは？' },
        choices: ['午後2時', '午後6時', '午前2時'], answer: '午後2時',
        again: { text: '4時から 1時間 もどると 3時、2時間 もどると 2時。午後2時 なのだ。', read: 'よじから いちじかん もどると さんじ、にじかん もどると にじ。ごご にじ なのだ。' },
        againVis: { k: 'clock', time: { h: 2, m: 0 }, label: '午後2時' } },
      { t: 'quiz', line: { text: '午前8時から 午前11時までの 時間は？', read: 'ごぜん ハチじから、ごぜん じゅういちじまでの じかんは？' },
        choices: ['3時間', '11時間', '3分間'], answer: '3時間',
        again: { text: '8時から 9時、10時、11時。みじかい はりが 3つ すすんで 3時間 なのだ。', read: 'ハチじから くじ、じゅうじ、じゅういちじ。みじかい はりが みっつ すすんで、さんじかん なのだ。' },
        againVis: { k: 'day', time: { h: 11, m: 0 }, label: '午前11時' } },
      { t: 'quiz', line: { text: '午前11時から 2時間後の 時こくは？', read: 'ごぜん じゅういちじから、にじかんごの じこくは？' },
        choices: ['午後1時', '午前13時', '午前1時'], answer: '午後1時',
        again: { text: '11時から 1時間で 正午。もう 1時間で 午後1時 なのだ。', read: 'じゅういちじから いちじかんで しょうご。もう いちじかんで ごご いちじ なのだ。' },
        againVis: { k: 'day', time: { h: 13, m: 0 }, label: '午後1時' } },
    ],
  },
  {
    id: 'length-mm',
    world: 'length',
    emoji: '📏',
    title: '1 cm と 1 mm',
    short: '1 mm',
    sub: 'ものさしの めもり',
    book: '2年上 6 長さ（1）',
    steps: [
      { t: 'say', line: { text: '長さを はかる たんいに cm が あるのだ。ものさしの 数字と 数字の 間が 1 cm。「1 センチメートル」と 読むのだ。', read: 'ながさを はかる たんいに センチメートルが あるのだ。ものさしの すうじと すうじの あいだが いちセンチメートル。いちセンチメートルと よむのだ。' },
        vis: { k: 'ruler', from: 0, to: 50, start: 10, end: 20, item: '1 cm' } },
      { t: 'say', line: { text: '1 円玉の はばは、ちょうど 2 cm なのだ。', read: 'いちえんだまの はばは、ちょうど にセンチメートル なのだ。' },
        vis: { k: 'things', items: [{ thing: 'coin', label: '1 円玉（2 cm）' }] },
        check: { answer: '1 円玉の はばは 2 cm', wrong: '1 円玉の はばは 2 mm' } },
      { t: 'say', line: { text: '長さは、1 cm の いくつ ぶんかで あらわせるのだ。1 cm が 4こ ぶんで 4 cm なのだ。', read: 'ながさは、いちセンチメートルの いくつ ぶんかで あらわせるのだ。いちセンチメートルが よんこ ぶんで、よんセンチメートル なのだ。' },
        vis: { k: 'ruler', from: 0, to: 50, start: 0, end: 40, item: '4 cm' } },
      { t: 'say', line: { text: '1 cm を 同じ 長さで 10こに わけた 1つが 1 mm。「ミリメートル」と 読むのだ。', read: 'いちセンチメートルを おなじ ながさで じゅっこに わけた ひとつが いちミリメートル。ミリメートルと よむのだ。' },
        vis: { k: 'ruler', from: 0, to: 20, start: 10, end: 11, item: '' },
        check: { answer: '1 cm を 10こに わけた 1つが 1 mm', wrong: '1 m を 10こに わけた 1つが 1 mm' } },
      { t: 'tape', line: { text: 'テープを 1 mm ずつ のばすのだ。1 cm に なったら「できた」を おしてね。', read: 'テープを いちミリメートルずつ のばすのだ。いちセンチメートルに なったら、できたを おしてね。' },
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
    short: '3 cm 5 mm',
    sub: 'cm と mm を あわせて はかろう',
    book: '2年上 6 長さ（1）',
    steps: [
      { t: 'say', line: { text: '3 cm と、あと 5 mm。あわせて「3 cm 5 mm」と 言うのだ。', read: 'さんセンチメートルと、あと ごミリメートル。あわせて、さんセンチメートル ごミリメートルと いうのだ。' },
        vis: { k: 'ruler', from: 0, to: 50, start: 0, end: 35, item: 'テープ' },
        check: { answer: 'あわせて 3 cm 5 mm', wrong: 'あわせて 8 cm' } },
      { t: 'tape', line: { text: '3 cm 7 mm に なるように のばして、「できた」を おしてね。', read: 'さんセンチメートル ななミリメートルに なるように のばして、できたを おしてね。' },
        unit: 'mm', base: 30, target: 7,
        done: { text: 'ぴったり 3 cm 7 mm なのだ！', read: 'ぴったり、さんセンチメートル ななミリメートル なのだ！' } },
      { t: 'say', line: { text: '1 cm は 10 mm。だから 3 cm 5 mm は、30 mm と 5 mm で 35 mm なのだ。', read: 'いちセンチメートルは じゅうミリメートル。だから さんセンチメートル ごミリメートルは、さんじゅうミリメートルと ごミリメートルで、さんじゅうごミリメートル なのだ。' },
        vis: { k: 'ruler', from: 0, to: 50, start: 0, end: 35, item: '35 mm' },
        check: { answer: '3 cm 5 mm は 35 mm', wrong: '3 cm 5 mm は 305 mm' } },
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
    short: '1 m',
    sub: 'テープを つないで みよう',
    book: '2年下 18 長さ（2）',
    steps: [
      { t: 'say', line: { text: '100 cm を 1 m と 書いて、「1 メートル」と 読むのだ。m も 長さの たんい なのだ。', read: 'ひゃくセンチメートルを いちメートルと かいて、いちメートルと よむのだ。メートルも ながさの たんい なのだ。' },
        vis: { k: 'meter', cm: 100 },
        check: { answer: '100 cm を 1 m と 書く', wrong: '10 cm を 1 m と 書く' } },
      { t: 'tape', line: { text: '10 cm の テープを つないで いくのだ。1 m に なったら「できた」を おしてね。', read: 'じゅっセンチメートルの テープを つないで いくのだ。いちメートルに なったら、できたを おしてね。' },
        unit: 'cm10', target: 10,
        done: { text: '10 cm が 10本で 100 cm。1 m は 100 cm なのだ。', read: 'じゅっセンチメートルが じゅっぽんで、ひゃくセンチメートル。いちメートルは ひゃくセンチメートル なのだ。' } },
      { t: 'say', line: { text: '1 m 20 cm は、100 cm と 20 cm で 120 cm なのだ。', read: 'いちメートル にじゅっセンチメートルは、ひゃくセンチメートルと にじゅっセンチメートルで、ひゃくにじゅっセンチメートル なのだ。' },
        vis: { k: 'meter', cm: 120 },
        check: { answer: '1 m 20 cm は 120 cm', wrong: '1 m 20 cm は 21 cm' } },
      { t: 'quiz', line: { text: '1 m は 何 cm？', read: 'いちメートルは なんセンチメートル？' },
        choices: ['100 cm', '10 cm', '1000 cm'], answer: '100 cm',
        again: { text: '10 cm の テープ 10本で 1 m に なったのだ。だから 100 cm なのだ。', read: 'じゅっセンチメートルの テープ じゅっぽんで いちメートルに なったのだ。だから ひゃくセンチメートル なのだ。' },
        againVis: { k: 'meter', cm: 100 } },
      { t: 'quiz', line: { text: '145 cm は 何 m 何 cm？', read: 'ひゃくよんじゅうごセンチメートルは、なんメートル なんセンチメートル？' },
        choices: ['1 m 45 cm', '14 m 5 cm', '145 m'], answer: '1 m 45 cm',
        again: { text: '100 cm で 1 m。のこりの 45 cm で、1 m 45 cm なのだ。', read: 'ひゃくセンチメートルで いちメートル。のこりの よんじゅうごセンチメートルで、いちメートル よんじゅうごセンチメートル なのだ。' },
        againVis: { k: 'meter', cm: 145 } },
      { t: 'quiz', line: { text: '4 m 8 cm は 何 cm？', read: 'よんメートル ハチセンチメートルは、なんセンチメートル？' },
        choices: ['408 cm', '48 cm', '480 cm'], answer: '408 cm',
        again: { text: '4 m は 400 cm。400 cm と 8 cm で 408 cm なのだ。', read: 'よんメートルは よんひゃくセンチメートル。よんひゃくセンチメートルと ハチセンチメートルで、よんひゃくハチセンチメートル なのだ。' } },
      { t: 'quiz', line: { text: '学校の プールの 長さは どれ？', read: 'がっこうの プールの ながさは どれ？' },
        choices: ['25 m', '25 cm'], answer: '25 m',
        again: { text: '25 cm だと、30 cm の ものさしより みじかいのだ。プールは 25 m なのだ。', read: 'にじゅうごセンチメートル だと、さんじゅっセンチメートルの ものさしより みじかいのだ。プールは にじゅうごメートル なのだ。' } },
    ],
  },
  {
    id: 'length-calc',
    world: 'length',
    emoji: '➕',
    title: '長さの 計算',
    short: '長さの 計算',
    sub: '同じ たんいどうしで',
    book: '2年下 18 長さ（2）',
    steps: [
      { t: 'say', line: { text: '長さは、同じ たんいの 数どうしを たしたり ひいたり できるのだ。', read: 'ながさは、おなじ たんいの かずどうしを たしたり ひいたり できるのだ。' },
        vis: { k: 'meter', cm: 120 },
        check: { answer: '同じ たんいの 数どうしを たす', wrong: 'ちがう たんいの 数どうしを たす' } },
      { t: 'say', line: { text: '1 m 20 cm と 50 cm を あわせると、cm どうしで 20 + 50 = 70。1 m 70 cm なのだ。', read: 'いちメートル にじゅっセンチメートルと、ごじゅっセンチメートルを あわせると、センチメートルどうしで、にじゅう たす ごじゅうは ななじゅう。いちメートル ななじゅっセンチメートル なのだ。' },
        vis: { k: 'meter', cm: 170 },
        check: { answer: 'あわせると 1 m 70 cm', wrong: 'あわせると 6 m 20 cm' } },
      { t: 'quiz', line: { text: '2 m 30 cm + 40 cm は？', read: 'にメートル さんじゅっセンチメートル たす よんじゅっセンチメートルは？' },
        choices: ['2 m 70 cm', '6 m 30 cm', '2 m 34 cm'], answer: '2 m 70 cm',
        again: { text: 'cm どうしで 30 + 40 = 70。m は そのままで 2 m 70 cm なのだ。', read: 'センチメートルどうしで、さんじゅう たす よんじゅうは ななじゅう。メートルは そのままで、にメートル ななじゅっセンチメートル なのだ。' } },
      { t: 'quiz', line: { text: '3 m 50 cm + 2 m は？', read: 'さんメートル ごじゅっセンチメートル たす にメートルは？' },
        choices: ['5 m 50 cm', '3 m 52 cm', '5 m'], answer: '5 m 50 cm',
        again: { text: 'm どうしで 3 + 2 = 5。cm は そのままで 5 m 50 cm なのだ。', read: 'メートルどうしで、さん たす には ご。センチメートルは そのままで、ごメートル ごじゅっセンチメートル なのだ。' } },
      { t: 'quiz', line: { text: '1 m 80 cm − 30 cm は？', read: 'いちメートル ハチじゅっセンチメートル ひく さんじゅっセンチメートルは？' },
        choices: ['1 m 50 cm', '50 cm', '1 m 77 cm'], answer: '1 m 50 cm',
        again: { text: 'cm どうしで 80 − 30 = 50。m は そのままで 1 m 50 cm なのだ。', read: 'センチメートルどうしで、ハチじゅう ひく さんじゅうは ごじゅう。メートルは そのままで、いちメートル ごじゅっセンチメートル なのだ。' },
        againVis: { k: 'meter', cm: 150 } },
      { t: 'quiz', line: { text: '長いのは どっち？', read: 'ながいのは どっち？' },
        choices: ['3 m 5 cm', '350 cm'], answer: '350 cm',
        again: { text: '3 m 5 cm は、300 cm と 5 cm で 305 cm。350 cm の ほうが 長いのだ。', read: 'さんメートル ごセンチメートルは、さんびゃくセンチメートルと ごセンチメートルで、さんびゃくごセンチメートル。さんびゃくごじゅっセンチメートルの ほうが ながいのだ。' } },
    ],
  },
];

/** 読み上げる 文 ぜんぶ（音声を 作る・そろっているか 調べる） */
export function lessonLines(): Line[] {
  const out: Line[] = [...PRAISE, OVERFLOW, CHECK_Q, CHECK_AGAIN, FREE_LESS, FREE_MORE, FREE_LESS_GO, FREE_MORE_GO, LESSON_END];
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
  clock: { name: '時こくと 時間', emoji: '⏰', practice: 'clock' },
  length: { name: '長さ', emoji: '📏', practice: 'ruler' },
};

/** おわった レッスンで もらえる クリスタル（はじめての ときだけ） */
export const LESSON_CRYSTALS = 3;
