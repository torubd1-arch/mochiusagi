// ふりがな：漢字に よみを つける（ruby）。小2までの 漢字と、このアプリで つかう ことばだけを あつかう。
// 数のあとの「分・本」は 数に あわせて よみが かわる（1分 いっぷん・2分 にふん・3本 さんぼん など）。

export type Piece = string | { kanji: string; yomi: string };

/** 2文字いじょうの ことば（ながい ものから さがす） */
const WORDS: [string, string][] = [
  ['何時間', 'なんじかん'], ['時計', 'とけい'], ['時間', 'じかん'], ['何時', 'なんじ'], ['何回', 'なんかい'],
  ['午前', 'ごぜん'], ['午後', 'ごご'], ['正午', 'しょうご'], ['王国', 'おうこく'], ['円玉', 'えんだま'], ['回目', 'かいめ'],
  ['今日', 'きょう'], ['半分', 'はんぶん'], ['数字', 'すうじ'], ['小学校', 'しょうがっこう'], ['学校', 'がっこう'],
  ['年上', 'ねんじょう'], ['年下', 'ねんげ'], ['計算', 'けいさん'], ['通り', 'とおり'],
];
WORDS.sort((a, b) => b[0].length - a[0].length);

const isDigit = (c: string) => c >= '0' && c <= '9';
const isKanji = (c: string) => /[\u4E00-\u9FFF々]/.test(c);

/** 数（または 何）のあとの「分」 */
function fun(num: string): string {
  if (num === '何') return 'ぷん';
  const d = num.at(-1)!;
  return '13680'.includes(d) ? 'ぷん' : 'ふん';
}
/** 数（または 何）のあとの「本」 */
function hon(num: string): string {
  if (num === '何') return 'ぼん';
  const d = num.at(-1)!;
  if ('1680'.includes(d)) return 'ぽん';
  if (d === '3') return 'ぼん';
  return 'ほん';
}

/** 1文字の よみ。num は 直前の数、before・after は 前後の文字 */
function single(ch: string, num: string, before: string, after: string): string | null {
  switch (ch) {
    case '分': return num ? fun(num) : after === 'け' ? 'わ' : before === 'い' || before === 'つ' ? 'ぶん' : 'ふん';
    case '本': return num ? hon(num) : 'ほん';
    case '時': return 'じ';
    case '日': return num ? 'にち' : 'ひ';
    case '回': return 'るりっ'.includes(after) && !num ? 'まわ' : 'かい';
    case '何': return 'なん';
    case '前': return 'まえ';
    case '後': return before === '分' || before === '間' ? 'ご' : 'あと';
    case '間': return before === '分' || before === '時' || num ? 'かん' : 'あいだ';
    case '数': return after === 'え' ? 'かぞ' : 'かず';
    case '正': return after === 'し' ? 'ただ' : 'せい';
    case '長': return 'なが';
    case '同': return 'おな';
    case '多': return 'おお';
    case '少': return 'すく';
    case '大': return 'おお';
    case '小': return 'ちい';
    case '早': return 'はや';
    case '今': return 'いま';
    case '先': return 'さき';
    case '入': return 'はい';
    case '合': return 'あ';
    case '答': return 'こた';
    case '考': return 'かんが';
    case '見': return 'み';
    case '言': return 'い';
    case '方': return 'かた';
    case '読': return 'よ';
    case '書': return 'か';
    case '計': return 'けい';
    case '水': return 'みず';
    case '絵': return 'え';
    case '国': return 'くに';
    case '左': return 'ひだり';
    case '右': return 'みぎ';
    case '昼': return 'ひる';
    case '目': return 'め';
    case '線': return 'せん';
    case '出': return 'で';
    case '話': return 'はなし';
    case '中': return 'なか';
    case '上': return 'うえ';
    case '下': return 'した';
    case '色': return 'いろ';
    case '星': return 'ほし';
    case '空': return 'そら';
    case '天': return 'てん';
    case '金': return 'きん';
    case '音': return 'おと';
    case '王': return 'おう';
    case '円': return 'えん';
    case '一': return 'いち';
    case '午': return 'ご';
    case '朝': return 'あさ';
    case '夜': return 'よる';
    case '毎': return 'まい';
    case '名': return 'な';
    case '花': return 'はな';
    case '耳': return 'みみ';
    case '手': return 'て';
    case '足': return 'あし';
    case '口': return 'くち';
    case '顔': return 'かお';
    case '頭': return 'あたま';
    case '光': return 'ひかり';
    case '風': return 'かぜ';
    case '雪': return 'ゆき';
    case '雲': return 'くも';
    case '虫': return 'むし';
    case '鳥': return 'とり';
    case '魚': return 'さかな';
    case '犬': return 'いぬ';
    case '赤': return 'あか';
    case '青': return 'あお';
    case '白': return 'しろ';
    case '黒': return 'くろ';
    case '黄': return 'き';
    case '新': return 'あたら';
    case '強': return 'つよ';
    case '楽': return 'たの';
    case '元': return 'げん';
    case '気': return 'き';
    case '外': return 'そと';
    case '内': return 'うち';
    case '近': return 'ちか';
    case '遠': return 'とお';
    case '番': return 'ばん';
    case '週': return 'しゅう';
    case '曜': return 'よう';
    case '友': return 'とも';
    case '体': return 'からだ';
    case '自': return 'じ';
    case '学': return 'まな';
    case '字': return 'じ';
    case '食': return 'た';
    case '半': return 'はん';
    default: return null;
  }
}

/** 文を ふりがなつきの こまぎれに する。よみの わからない 漢字は そのまま。lead は 直前に ある 数（JSX で {n}分 と 分かれて いる とき） */
export function furiPieces(text: string, lead = ''): Piece[] {
  const out: Piece[] = [];
  let buf = '';
  let num = /^\d+$/.test(lead) ? lead : ''; // 直前の 数字
  let i = 0;
  const flush = () => { if (buf) { out.push(buf); buf = ''; } };
  while (i < text.length) {
    const ch = text[i];
    if (!isKanji(ch)) {
      buf += ch;
      num = isDigit(ch) ? (isDigit(text[i - 1] ?? '') ? num + ch : ch) : '';
      i++;
      continue;
    }
    const w = WORDS.find(([k]) => text.startsWith(k, i));
    if (w) {
      flush();
      out.push({ kanji: w[0], yomi: w[1] });
      i += w[0].length;
      num = '';
      continue;
    }
    // 何分・何本（何 + 分）
    if (ch === '何' && (text[i + 1] === '分' || text[i + 1] === '本')) {
      flush();
      out.push({ kanji: '何', yomi: 'なん' });
      out.push({ kanji: text[i + 1], yomi: text[i + 1] === '分' ? 'ぷん' : 'ぼん' });
      i += 2;
      num = '';
      continue;
    }
    const y = single(ch, num, text[i - 1] ?? '', text[i + 1] ?? '');
    if (y) {
      flush();
      out.push({ kanji: ch, yomi: y });
    } else buf += ch;
    num = '';
    i++;
  }
  flush();
  return out;
}

/** よみの わからない 漢字（テスト用） */
export function unknownKanji(text: string): string[] {
  return furiPieces(text).flatMap((p) => (typeof p === 'string' ? [...p].filter(isKanji) : []));
}

/** ふりがなを つけるか（せっていで きりかえ） */
export const furiState = { on: true };
