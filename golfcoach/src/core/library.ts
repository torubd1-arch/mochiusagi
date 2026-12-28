// 標準の資料：公開記事を1本ずつ読み、要点を短く書き直したもの（原文の書き写しはしない）。
// 足すときは BATCHES の最後に新しい版を加え、options.ts の LIBRARY_VERSION を上げる（消したカードを復活させないため）
import { LIBRARY_VERSION } from './options';
import { blankCard } from './ops';
import type { AppData, Card, Coach, Source } from './types';

const CHECKED = '2026-12-28';
const AT = `${CHECKED}T00:00:00.000Z`;
const RIGHTS = 'AI が公開記事を読んで要約。原文は URL を参照';
const M = 'coach-1';
const T = 'coach-2';
const I = 'coach-3';

export const LIBRARY_COACHES: Coach[] = [
  { id: M, displayName: '三浦桃香', officialUrl: '', description: '日本女子プロゴルフ協会のティーチングプロ資格を2022年に取得（デサントの記事による）。' },
  { id: T, displayName: 'てらゆー', officialUrl: '', description: 'YouTube「Tera-You-Golf」を運営。『てらゆーのゴルフスイング大全』などの著者（集英社オンラインによる）。' },
  { id: I, displayName: '侍伊織', officialUrl: 'https://www.youtube.com/@iorinosato', description: '古武術を取り入れた「侍伊織スイング」を教える。公式サイトは「伊織の里」。' },
].map((c) => ({ ...c, createdAt: AT, updatedAt: AT }));

const article = (id: string, coachId: string, title: string, url: string, note = ''): Source => ({
  id, coachId, title, url, type: '記事', publishedDate: '', locator: { startSec: null, endSec: null, note }, rightsNote: RIGHTS, checkedAt: CHECKED,
});
const descente = (n: number, title: string) => article(`lib-m-${n}`, M, title, `https://www.descente.co.jp/media/editors_picks/feature/${n}/`, 'デサント ULLR MAG.');
const shueisha = (n: number, title: string, book: string) => article(`lib-t-${n}`, T, title, `https://shueisha.online/articles/-/${n}`, `集英社オンライン（『${book}』より抜粋）`);
const SWING = 'てらゆーのゴルフスイング大全';
const SCORE = 'てらゆーのゴルフスコアメイク大全';
const FAR = 'てらゆーのゴルフ飛距離アップ大全';

const card = (id: string, sourceId: string, topic: Card['topic'], x: Partial<Card>): Card => {
  const coachId = sourceId.startsWith('lib-m') ? M : sourceId.startsWith('lib-t') ? T : I;
  return { ...blankCard(coachId), id: `lib-${id}`, sourceId, topic, status: 'approved', updatedAt: AT, ...x };
};

const batch1 = () => ({
  version: 1,
  sources: [
    descente(22094, 'ドライバーで飛距離をアップさせるコツ'),
    descente(28751, 'ドライバーを真っ直ぐ、遠くに飛ばすコツ'),
    descente(28760, 'ダフリ・引っ掛け・シャンクの悩みを解決'),
    descente(28761, 'つま先上がり・下がりなど、傾斜の攻略法'),
    shueisha(250797, '「手首を使うな」は間違い？ 正しいコックの作り方', SWING),
    shueisha(250799, 'スライスの根本治療には「背中の面の意識」', SWING),
    shueisha(250800, 'バンカーが簡単になる打ち方', SWING),
    shueisha(250801, '絶対にやるべき反復ドリル', SWING),
    shueisha(250874, 'ティーショットが安定する「3秒止まれ」', SCORE),
    shueisha(250876, 'セカンドショットのマネジメントとラフの打ち方', SCORE),
    shueisha(250877, 'ラウンド直前のOK・NG練習', SCORE),
    shueisha(250878, 'バンカーショットの状況別ポイント', SCORE),
    shueisha(253644, '体重移動は足踏みだけで完結する', FAR),
    shueisha(253645, '“手のひら握り”と“飛ばせるグリップ”', FAR),
    shueisha(253646, '知っておくべき「飛びの三原則」', FAR),
    shueisha(253647, 'アイアンの正しいフェースターン', FAR),
    shueisha(254240, '飛ぶかどうかは「テークバック」', FAR),
    shueisha(254241, '下半身リードのダウンスイング', FAR),
    shueisha(254242, '「＋30ヤード」の鉄板ドリル', FAR),
    article('lib-i-17378117', I, 'ひざ立ち296ヤードのギネス記録 侍伊織に会ってきた', 'https://www.golfdigest-minna.jp/_ct/17378117', 'みんなのゴルフダイジェスト（本人への取材）'),
  ],
  cards: [
    // ---- 三浦桃香 ----
    card('m-slice', 'lib-m-28751', 'shot', {
      symptomTags: ['スライス', 'プッシュ'], priority: 5,
      summary: 'スライスは、当たる瞬間にフェースが目標を向かず、右を向いていることが主な原因。ひじの使い方を水平素振りで覚える。',
      hypothesis: '当たる瞬間に、フェースが右を向いているかもしれない。',
      recommendedAction: 'ひじを返し、クラブが体の中心から外れないように振る。',
      drill: 'クラブを少し短く持ち、ヘッドを目の高さまで上げる。両足は地面につけたまま、右から左へ水平に振る。', drillSuccess: '風を切る音が鳴る。体が突っ込まない',
    }),
    card('m-hook-address', 'lib-m-28751', 'shot', {
      clubTags: ['ドライバー'], symptomTags: ['プル', 'フック'], priority: 4,
      summary: '引っかけは、小さいバックスイングや手打ちから出やすい。ひざを曲げすぎず、骨盤から前傾してお尻を出す。',
      hypothesis: 'ひざが曲がりすぎて体が回らず、手でこねているかもしれない。',
      recommendedAction: '構えでひざを曲げすぎず、お尻を出して骨盤から前に傾ける。',
    }),
    card('m-hook-grip', 'lib-m-28760', 'shot', {
      symptomTags: ['プル', 'フック'], priority: 3,
      summary: '引っかけが多い人は構えを見直す。ひざの曲げすぎ、かかと重心、右手の強い握りに気をつける。',
      hypothesis: '右手を強く握っているか、かかとに重心がかかりすぎているかもしれない。',
      recommendedAction: '右手の握りを少しゆるめ、かかとに寄った重心をつま先側へ少し戻す。',
    }),
    card('m-fat', 'lib-m-28760', 'shot', {
      symptomTags: ['ダフリ'], priority: 5,
      summary: 'ダフリは、当てようとして動きが小さくなり、振るスピードが落ちると出やすい。トップの位置をしっかり取る。',
      hypothesis: '当てにいって手で合わせ、スイングが減速しているかもしれない。',
      recommendedAction: '落ち着いて、トップの位置までしっかり上げてから振る。',
      drill: '打つ前に、本番と同じタイミングで素振りをする。',
    }),
    card('m-top', 'lib-m-28760', 'shot', {
      symptomTags: ['トップ', '薄い当たり'], priority: 5,
      summary: '練習場では当たるのにコースでトップが出るのは、平らな所が少ないことが多い。少し短く握り、芝に当てる素振りをする。',
      hypothesis: '傾斜や、空中だけの素振りのせいで、地面との距離感がずれているかもしれない。',
      recommendedAction: 'クラブを少し短く握り、芝をこする素振りをしてから打つ。',
      drill: '空振りではなく、実際に芝に当てる素振りをする。', drillSuccess: '芝に当たるタイミングがつかめる',
    }),
    card('m-shank', 'lib-m-28760', 'shot', {
      symptomTags: ['シャンク', 'ヒール'], priority: 5,
      summary: 'シャンクは、上げるときにフェースが開き、開いたまま当たると出る。短いクラブほど出やすい。始動の30cmをまっすぐ引く。',
      hypothesis: '始動でフェースが開き、開いたまま当たっているかもしれない。',
      recommendedAction: '始動の30cmを、まっすぐ後ろに引く。', drill: '腰を回す意識は持たず、最初の30cmをまっすぐ引いてから、いつも通り振る。',
    }),
    card('m-approach', 'lib-m-28760', 'approach', {
      symptomTags: ['ダフリ', 'トップ', '方向不安定', '距離感', 'シャンク'], priority: 5,
      summary: 'グリーン近くの短いアプローチは「手打ち」でよい。体を回しすぎるとフェースが開閉してミスになる。',
      hypothesis: '体の回転を意識しすぎて、フェースの開閉が大きいかもしれない。',
      recommendedAction: 'ヘッドをまっすぐ引いて、まっすぐ出す。', drill: 'ソールを目標にまっすぐ置いて構え、まっすぐ引いてまっすぐ出す。', drillSuccess: '打ったあと、フェースが目標を向いている',
      applicableWhen: 'グリーンの端からの短い距離',
    }),
    card('m-far-back', 'lib-m-28751', 'shot', {
      clubTags: ['ドライバー'], symptomTags: ['飛距離不足'], priority: 5,
      summary: '飛距離は腕力より、体の動く幅の大きさで伸びる。バックスイングでクラブを体から遠くへ上げる。',
      hypothesis: 'バックスイングが小さく、体のねじれが足りないかもしれない。',
      recommendedAction: 'ヘッドを外へ押し出すように、クラブを遠くへ上げる。', drill: '左肩があごに触れるくらいまで、クラブを遠くに引いて振る。', drillSuccess: '左肩があごにつく',
    }),
    card('m-far-handup', 'lib-m-22094', 'shot', {
      clubTags: ['ドライバー'], symptomTags: ['飛距離不足'], priority: 3,
      summary: '遠くに飛ばすなら、手元を低くするより少し高く構える。腕とシャフトが一直線に近づき、遠心力を使いやすい。',
      recommendedAction: '構えの手元を、少し高くする。', avoidWhen: '変えた直後は当たる場所が変わる。慣れるまでは練習場で試す',
    }),
    card('m-meet-grip', 'lib-m-22094', 'shot', {
      clubTags: ['ドライバー'], symptomTags: ['薄い当たり', '飛距離不足', 'トウ', 'ヒール'], priority: 4,
      summary: 'ドライバーを長く握ると、トップでヘッドが垂れて遠回りしやすい。少し短く握ると芯に当たりやすい。',
      hypothesis: '長く握りすぎて、トップでヘッドが垂れているかもしれない。', recommendedAction: 'グリップを気持ち短く握る。',
    }),
    card('m-elbow', 'lib-m-22094', 'shot', {
      clubTags: ['ドライバー'], symptomTags: ['スライス', 'プル', 'ヒール', '方向不安定'], priority: 4,
      summary: '右ひじが張ると体が突っ込みやすく、引っかけ・スライス・ヒール寄りの当たりが出やすい。構えで右ひじをゆるめる。',
      hypothesis: '右ひじが張り、振り下ろしで右肩が前に出ているかもしれない。', recommendedAction: '構えで右ひじを少し曲げ、ゆるめておく。',
      drill: '練習場で、ワッグル（打つ前にクラブを軽く揺らす動き）をしながら右ひじをゆるめる。',
    }),
    card('m-feet', 'lib-m-22094', 'shot', {
      clubTags: ['ドライバー'], symptomTags: ['方向不安定'], priority: 5,
      summary: 'まっすぐ飛ばない人は、打つときに重心が動き、体が流れやすい。足を閉じて打つ練習で軸を作る。',
      hypothesis: '打つときに重心が動き、体が流れているかもしれない。', recommendedAction: '体を流さず、軸を残して打つ。',
      drill: '練習場で、足をぴったり閉じて打つ。球はまっすぐ飛ばなくてよい。', drillSuccess: '体の軸が残ったまま打てる',
    }),
    card('m-aim', 'lib-m-28751', 'basic', {
      symptomTags: ['方向不安定', 'プッシュ'], priority: 4,
      summary: '構えは、フェースの向きを先に決めてから足を合わせる。足から合わせると、フェースが目標を向きにくい。',
      hypothesis: '足や握りから先に決めて、フェースが目標を向いていないかもしれない。',
      recommendedAction: '右手だけでフェースを目標に合わせ、それから足を決めて両手で握る。',
    }),
    card('m-address', 'lib-m-22094', 'basic', {
      priority: 3, summary: 'ひざが曲がってお尻が落ちた構えは、体が回らず手打ちになる。ひざを少し伸ばし、骨盤を起こしてお尻を出す。',
      recommendedAction: 'ひざを少し伸ばし、お尻を出して構える。',
    }),
    card('m-toe-up', 'lib-m-28761', 'shot', {
      conditionTags: ['つま先上がり'], priority: 5, applicableWhen: 'つま先上がり',
      summary: 'つま先上がりは球が体に近い。足幅を少し狭く、球を真ん中より1個分右、グリップは短く。',
      recommendedAction: '足幅を狭くし、球を1個分右に置いて、短く握る。',
    }),
    card('m-toe-down', 'lib-m-28761', 'shot', {
      conditionTags: ['つま先下がり'], priority: 5, applicableWhen: 'つま先下がり',
      summary: 'つま先下がりは球が遠い。足幅を少し広く、球を1個分右に置き、手元を球より前に出して構える。',
      hypothesis: '足幅がいつも通りだと、届かずにトップしやすい。', recommendedAction: '足幅を広くし、球を1個分右に置いて、手元を強めに前へ出す。',
    }),
    card('m-uphill', 'lib-m-28761', 'shot', {
      conditionTags: ['左足上がり'], priority: 5, applicableWhen: '左足上がり',
      summary: '左足上がりは右足に体重をかけたまま打つ。右7・左3が目安で、傾斜が強いほど右を増やす。球は少し右。',
      recommendedAction: '右足7・左足3の体重で構え、そのまま打つ。', drill: '左足を少し後ろに引くと、右足に体重を乗せやすい。',
    }),
    card('m-downhill', 'lib-m-28761', 'shot', {
      conditionTags: ['左足下がり'], priority: 5, applicableWhen: '左足下がり',
      summary: '左足下がりは左足に体重をかけたまま打つ。左7・右3が目安。球は右に置き、低く出てよいと考える。',
      hypothesis: '球を上げようとして、ダフリやトップになっているかもしれない。', recommendedAction: '左足7・右足3の体重のまま、球を上げようとせずに打つ。', drill: '右足を少し後ろに引くと、左足に体重を乗せやすい。',
    }),

    // ---- てらゆー ----
    card('t-slice-turn', 'lib-t-250799', 'shot', {
      symptomTags: ['スライス'], priority: 5,
      summary: 'スライスの多くは回転不足。背中を目標に向けるまで回し、トップから背中の面を180度入れ替える。腰と肩の回る量に差をつける。',
      hypothesis: '体の回転が足りず、クラブが外側から下りているかもしれない。',
      recommendedAction: 'バックスイングで、背中が目標を向くまで回す。', drill: '腰45度・肩90度のトップを作り、各位置で止まりながらゆっくり振る。', drillReps: '各位置で5秒ずつ', drillSuccess: '当たる位置で、胸は球、腰は目標を向いている',
    }),
    card('t-slice-wrist', 'lib-t-250797', 'shot', {
      symptomTags: ['スライス', 'ダフリ'], priority: 4,
      summary: '左手首が甲側に折れるとフェースが開き、スライスになる。自分の力で手首を折ると、早くほどけてダフリやすい。',
      hypothesis: '手に力が入り、左手首が甲側に折れているかもしれない。', recommendedAction: 'グリップの力を抜き、左腕から左手の甲までをまっすぐにして上げる。',
      drill: 'クラブを右手1本で持ち、手首を柔らかくしてぐるぐる回す。', drillSuccess: '遠心力を感じながら、なめらかに回せる',
    }),
    card('t-iron-face', 'lib-t-253647', 'shot', {
      clubTags: ['アイアン', 'ウェッジ', 'UT'], symptomTags: ['スライス', '飛距離不足', '薄い当たり', 'トップ'], priority: 5,
      summary: 'アイアンが飛ばない・曲がる・芯に当たらないのは、フェースを返せていないため。手元が球より前に出た形で当てる。',
      hypothesis: 'フェースが上を向いたまま当たっているかもしれない。', recommendedAction: '左手小指の爪を顔に向ける動きでフェースを返し、右太ももを内側に回して腰を回す。',
      drill: 'クラブを体の正面に持ち、左手小指の爪が自分の顔を向くように手首を回す。', drillSuccess: '両腕がほとんど動かず、クラブだけが回る',
      avoidWhen: 'クラブを回すだけで腰を回さないと、左に出る',
    }),
    card('t-aim', 'lib-t-250874', 'shot', {
      clubTags: ['ドライバー', 'フェアウェイウッド'], symptomTags: ['プッシュ', '方向不安定'], priority: 5,
      summary: '平均的なゴルファーの約7割は、右を向いて構えている。向きがずれると、良いスイングでも右に出る。',
      hypothesis: 'そもそも、右を向いて構えているかもしれない。', recommendedAction: '目標にまっすぐ立てているかを、最初に確かめる。',
      drill: '足元に棒（アライメントスティック）を置いて向きを確かめ、そのときの景色を覚える。',
    }),
    card('t-finish', 'lib-t-250874', 'shot', {
      clubTags: ['ドライバー'], symptomTags: ['方向不安定', 'その他'], priority: 4,
      summary: 'ティーショットでは動きをあれこれ考えない。フィニッシュでバランスよく止まることだけを意識する。',
      hypothesis: '考えすぎや、飛ばしたい気持ちで、力んでいるかもしれない。', recommendedAction: 'フィニッシュで3秒止まる。', drill: '打ったあと、フィニッシュの形で止まる。', drillReps: '毎回3秒', drillSuccess: 'ぐらつかずに立てる',
    }),
    card('t-tee', 'lib-t-253646', 'shot', {
      clubTags: ['ドライバー'], symptomTags: ['飛距離不足', 'スライス'], priority: 4,
      summary: 'ドライバーは、上がり際で当てると飛ぶ。ティーは40mm以上、球は左足かかとの内側に置く。',
      hypothesis: 'ティーが低いか、球が中に入りすぎて、上から打ち込んでいるかもしれない。', recommendedAction: 'ティーを40mm以上にし、球を左足かかとの内側に置く。',
    }),
    card('t-far-takeback', 'lib-t-254240', 'shot', {
      symptomTags: ['飛距離不足'], priority: 5,
      summary: '始動で手首を曲げてひょいと上げると手打ちになる。両腕を伸ばし、体と一緒に、勢いよく大きく上げる。',
      hypothesis: '手でクラブを持ち上げて、体がねじれていないかもしれない。', recommendedAction: 'クラブが地面と平行になるまで、両腕を伸ばしたまま体の回転で上げる。',
      drill: '一度クラブを目標側に出し、その反動でトップまで上げる素振りをする。', drillSuccess: '体が深くねじれるのを感じる',
    }),
    card('t-far-down', 'lib-t-254241', 'shot', {
      symptomTags: ['飛距離不足', 'プッシュ'], priority: 4,
      summary: '切り返しは下半身から動かし、手元は体の正面に置き続ける。手首の角度を自分で戻さない。',
      hypothesis: '切り返しで上半身も一緒に回り、手首が早くほどけているかもしれない。', recommendedAction: '上半身を残して下半身から動き、手元を体の正面から外さない。',
    }),
    card('t-far-grip', 'lib-t-253645', 'basic', {
      symptomTags: ['飛距離不足'], priority: 3,
      summary: '手のひらで握りしめると手首が動かず、ヘッドが走らない。つり革のように、指の付け根に引っかけて軽く握る。',
      hypothesis: '手のひらで強く握り、手首が固まっているかもしれない。', recommendedAction: '指の付け根に引っかけ、抜けない程度の力で握る。左の親指は右手で包む。',
    }),
    card('t-far-drill', 'lib-t-254242', 'basic', {
      symptomTags: ['飛距離不足'], priority: 3,
      summary: '速く振る感覚は、軽い物を振って覚える。重い物を振ると、遠心力を感じられる。', recommendedAction: '速く振る動きを、素振りで体に覚えさせる。',
      drill: 'ドライバーを逆さに持ち、左右に連続で速く振る。', drillSuccess: '戻すときも、振るときと同じ速さで振れる',
    }),
    card('t-step', 'lib-t-253644', 'basic', {
      priority: 4, summary: '体重移動は、左右に揺れるより「その場の足踏み」で足りる。動かさないのは頭ではなく、首の付け根。',
      recommendedAction: 'かかとを上げて下ろす足踏みのリズムで振り、首の付け根を動かさない。',
    }),
    card('t-short', 'lib-t-250801', 'basic', {
      symptomTags: ['ダフリ', 'トップ', '薄い当たり', '方向不安定', 'ヒール', 'トウ'], priority: 4,
      summary: '調子が悪いときは、腰から腰の小さいスイングに戻る。肩と腕の三角形を保ち、体の回転で打つ。',
      hypothesis: '手だけで打ち、腕と体の動きがそろっていないかもしれない。', recommendedAction: '腰から腰の小さい振り幅で、芯に当てることからやり直す。',
      drill: 'ピッチングウェッジか9番アイアンで、腰から腰の振り幅で打つ。', drillSuccess: 'グリップの端が、いつもおへそを向いている',
    }),
    card('t-2yard', 'lib-t-250801', 'approach', {
      symptomTags: ['ダフリ', 'トップ', '距離感', 'オーバー', '方向不安定'], priority: 5,
      summary: 'アプローチのミスは、手の力みから出やすい。ヘッドの重さだけで2ヤードを打つ練習で、力の抜き方を覚える。',
      hypothesis: '手に力が入り、手先で打っているかもしれない。', recommendedAction: '手の力を抜き、ヘッドを落とすように打つ。',
      drill: 'ウェッジで2ヤードだけ打つ。振り幅は太ももの外側まで。', drillSuccess: '飛びすぎず、同じ所に当たる',
    }),
    card('t-land', 'lib-t-250877', 'approach', {
      symptomTags: ['距離感', 'ショート', 'オーバー'], priority: 4,
      summary: '落とす場所を決めて打ち、クラブごとの転がりを比べると、距離感がつかみやすい。', recommendedAction: 'カップではなく、球を落とす場所を狙う。',
      drill: '5歩先に目印を置く。SW と PW で同じ目印に落とし、転がる距離を比べる。', drillSuccess: '目印に落ち、転がりの違いが分かる',
    }),
    card('t-bunker', 'lib-t-250878', 'approach', {
      conditionTags: ['バンカー'], priority: 4, applicableWhen: 'ふつうのバンカー',
      summary: 'ふつうのバンカーは特別な打ち方がいらない。球を少し左に置き、いつものスイングを大きめに振る。',
      hypothesis: '振り幅が小さく、砂の抵抗に負けているかもしれない。', recommendedAction: '球を少し左に置き、打ちたい距離の2〜3倍の振り幅で振る。',
    }),
    card('t-bunker-sand', 'lib-t-250800', 'approach', {
      conditionTags: ['バンカー'], priority: 3, applicableWhen: 'バンカーで距離が合わないとき',
      summary: 'バンカーは球ではなく手前の砂を打つ。飛ばす砂の量がそろうと、距離もそろう。', recommendedAction: '腰を落として球の手前に構え、同じ量の砂を飛ばす。',
      drill: '砂に線を引き、球があるつもりで約10cm手前を打つ。', drillSuccess: '毎回同じ量の砂が飛ぶ',
    }),
    card('t-bunker-high', 'lib-t-250878', 'approach', {
      conditionTags: ['アゴが高い'], priority: 5, applicableWhen: 'バンカーのアゴが高いとき',
      summary: 'アゴが高いときは、フェースを45度ほど開いてから握る。足を広げて腰を落とし、手首も使って速く振る。', recommendedAction: 'フェースを45度開いてから握り、手首も使って速く振る。',
    }),
    card('t-bunker-plugged', 'lib-t-250878', 'approach', {
      conditionTags: ['目玉'], priority: 5, applicableWhen: 'バンカーの目玉',
      summary: '目玉はフェースを開かず、思い切りかぶせる。球の手前の砂を上から叩いて、まず出す。', recommendedAction: 'フェースを自分に向くくらいかぶせ、球の手前をドンと叩く。', avoidWhen: '細かい距離を合わせたいとき（出すことを優先する打ち方）',
    }),
    card('t-rough-down', 'lib-t-250876', 'shot', {
      conditionTags: ['沈んだラフ'], priority: 5, applicableWhen: '球が沈んだラフ',
      summary: '沈んだラフは、芝が絡んでフェースがかぶる。先に開いて構え、肩から肩の小さめのスイングで出す。', recommendedAction: 'フェースを開いて構え、大振りしない。', drill: '打つ前に必ず素振りをして、芝の絡み方と開く量を決める。',
    }),
    card('t-rough-up', 'lib-t-250876', 'shot', {
      conditionTags: ['浮いたラフ'], priority: 5, applicableWhen: '球が浮いたラフ',
      summary: '浮いたラフは、ヘッドが球の下をくぐりやすい。短く持ち、打ち込まずに払う。', recommendedAction: 'クラブを短く持ち、球だけを払うように小さく振る。',
    }),
    card('t-putt', 'lib-t-250877', 'putting', {
      symptomTags: ['距離感', 'ショート', 'オーバー'], priority: 5,
      summary: 'ラウンド前のパット練習は、入れることより、その日のグリーンの速さを知ることが大事。5歩と10歩の振り幅を決める。',
      hypothesis: 'その日のグリーンの速さと、振り幅が合っていないかもしれない。', recommendedAction: '5歩と10歩の距離で、振り幅の基準を作る。',
      drill: '平らな所で5歩先に目印を置き、足は肩幅、左右同じ振り幅で打つ。次に10歩でも行う。', drillReps: '3球ずつ', drillSuccess: '目印の所にぴったり止まる',
    }),

    // ---- 侍伊織 ----
    card('i-slow', 'lib-i-17378117', 'shot', {
      symptomTags: ['飛距離不足'], priority: 5, applicableWhen: 'やわらかいシャフトを使うとき',
      summary: '飛ばしの鍵は、フェースに球を長く乗せること。速く振って球をつぶしすぎず、シャフトのしなりを使ってゆっくり振る。',
      hypothesis: '速く振りすぎて、力が球に伝わっていないかもしれない。', recommendedAction: '速く振らず、シャフトのしなりを感じながらゆっくり振る。',
      drill: 'しなりやすいクラブで、しなりを使ってゆっくり振る（本人は44インチの女性用ドライバーで練習したと話している）。',
    }),
    card('i-back', 'lib-i-17378117', 'shot', {
      priority: 5, applicableWhen: 'やわらかいシャフトを使うとき',
      summary: '「一の型」の始動。スクエアに握り、ややかかと体重で構える。右の股関節を軸に、フェースを開かず上げる。',
      recommendedAction: '右の股関節を軸にして、フェースを開かず、シャフトの重さを感じながら上げる。',
    }),
    card('i-down', 'lib-i-17378117', 'shot', {
      priority: 4, applicableWhen: 'やわらかいシャフトを使うとき',
      summary: '「一の型」の下ろし方。右の股関節を軸にしたまま、右腕をわきに添える。上体を開きながら、回転を止めずに振る。',
      recommendedAction: '右腕をわきに添え、当たる所で回転を止めずに振り抜く。',
    }),
  ],
});

const BATCHES = [batch1];

/** 標準の資料を足す。すでにあるもの・利用者が直したものは変えない。reset は消したものも戻す */
export function addLibrary(d: AppData, reset = false): AppData {
  const from = reset ? 0 : d.settings.library;
  if (from >= LIBRARY_VERSION) return d;
  const first = reset || !d.coaches.length;
  const coaches = d.coaches.map((c) => {
    const lib = LIBRARY_COACHES.find((x) => x.id === c.id);
    return lib ? { ...c, officialUrl: c.officialUrl || lib.officialUrl, description: c.description || lib.description } : c;
  });
  if (first) coaches.unshift(...LIBRARY_COACHES.filter((c) => !coaches.some((x) => x.id === c.id)));
  const has = (coachId: string) => coaches.some((c) => c.id === coachId);
  const batches = BATCHES.map((b) => b()).filter((b) => b.version > from);
  const missing = <X extends { id: string; coachId: string }>(now: X[], add: X[]) => [...now, ...add.filter((x) => has(x.coachId) && !now.some((y) => y.id === x.id))];
  const sources = missing(d.sources, batches.flatMap((b) => b.sources));
  const cards = missing(d.cards, batches.flatMap((b) => b.cards));
  return { ...d, coaches, sources, cards, settings: { ...d.settings, library: LIBRARY_VERSION } };
}
