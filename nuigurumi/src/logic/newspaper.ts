// ぬいぐるみ新聞：1日 1ごう。ほんとうの ニュース（登録じょうほう）と つくりばなしの ニュースを わけて のせる。
// 入力の データは 読むだけ。つくりばなしの できごとで プロフィールや かんけいは かわらない。
import type { Article, CareLog, Clothing, Memory, Newspaper, Plush, Relation, Story } from '../data/types';
import { relationInfo, relationLabel } from './relations';
import { upcomingDays } from './village';
import { dayString, hashString, makeRng, pick, shuffle } from './random';
import { careIcon } from './care';

export interface PaperInput {
  plushies: Plush[];
  relations: Relation[];
  memories: Memory[];
  careLogs: CareLog[];
  clothes: Clothing[];
  stories: Story[];
}

type Rng = () => number;

const first = (xs: string[] | undefined) => (xs && xs.length ? xs[0] : '');
const names = (ps: Plush[]) => (ps.length > 3 ? `${ps.slice(0, 3).map((p) => p.name).join('・')} たち` : ps.map((p) => p.name).join('・'));

/** ほんとうの ニュース（重さの じゅんに ならべる） */
export function realArticles(input: PaperInput, today: Date): Article[] {
  const byId = new Map(input.plushies.map((p) => [p.id, p]));
  const out: (Article & { w: number })[] = [];
  const weekAgo = new Date(today.getTime() - 7 * 86400000).toISOString();

  for (const u of upcomingDays(input.plushies, today, 7)) {
    const p = u.plush;
    if (u.kind === 'birthday') {
      const food = first(p.character.likeFoods);
      out.push(
        u.days === 0
          ? { id: `b-${p.id}`, kind: 'real', size: 'top', w: 100, icon: '🎂', headline: `今日は ${p.name}の おたんじょう日！`, body: `${p.name}、おめでとう！${food ? ` 大すきな ${food}で おいわい しよう。` : ' みんなで おいわい しよう。'}`, plushIds: [p.id], photoId: p.mainPhotoId ?? undefined }
          : { id: `b-${p.id}`, kind: 'real', size: 'small', w: 30 - u.days, icon: '🎂', headline: `${p.name}の おたんじょう日まで あと${u.days}日`, body: 'プレゼントの じゅんびは できたかな？', plushIds: [p.id] },
      );
    } else {
      out.push(
        u.days === 0
          ? { id: `w-${p.id}`, kind: 'real', size: 'top', w: 90, icon: '🏠', headline: `${p.name}、おうちに 来て ${u.years}年！`, body: `今日は ${p.name}の おむかえ きねん日。これからも ずっと いっしょだよ。`, plushIds: [p.id], photoId: p.mainPhotoId ?? undefined }
          : { id: `w-${p.id}`, kind: 'real', size: 'small', w: 25 - u.days, icon: '🏠', headline: `${p.name}の おむかえ${u.years}年まで あと${u.days}日`, body: '', plushIds: [p.id] },
      );
    }
  }

  const arrivals = input.plushies.filter((p) => p.createdAt >= weekAgo).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (arrivals.length) {
    const a = arrivals[0];
    const trait = first(a.character.personality);
    out.push({
      id: `n-${a.id}`,
      kind: 'real',
      size: 'top',
      w: 80,
      icon: '🎉',
      headline: arrivals.length > 1 ? `新しい なかまが ${arrivals.length}にん 村に やってきました！` : `新しい なかま ${a.name}が 村に やってきました！`,
      body: arrivals.length > 1 ? `${names(arrivals)}が 村の なかまに なりました。なかよく してね。` : `${a.species ? `${a.species}の ` : ''}${a.name}${trait ? `は ${trait}な 子` : ''}。みんな、なかよく してね。`,
      plushIds: arrivals.map((p) => p.id),
      photoId: a.mainPhotoId ?? undefined,
    });
  }

  for (const r of input.relations.filter((x) => x.createdAt >= weekAgo).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3)) {
    const a = byId.get(r.from);
    const b = byId.get(r.to);
    if (!a || !b) continue;
    const lab = relationLabel(r);
    const cat = relationInfo(r.type).category;
    out.push({
      id: `r-${r.id}`,
      kind: 'real',
      size: r.type === 'bestFriend' ? 'mid' : 'small',
      w: r.type === 'bestFriend' ? 60 : 40,
      icon: r.type === 'bestFriend' ? '💖' : cat === 'family' ? '👪' : '🤝',
      headline: cat === 'family' || r.type === 'teacher' || r.type === 'student' || r.type === 'admire' ? `${a.name}は ${b.name}の ${lab}` : `${a.name}と ${b.name}が ${lab}に！`,
      body: r.type === 'bestFriend' ? 'ふたりの これからに ちゅうもく です。' : 'なかよしマップに 新しい 線が ふえました。',
      plushIds: [a.id, b.id],
    });
  }

  for (const m of input.memories.filter((x) => x.createdAt >= weekAgo).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 2)) {
    const who = m.plushIds.map((id) => byId.get(id)).filter((p): p is Plush => !!p);
    out.push({
      id: `m-${m.id}`,
      kind: 'real',
      size: m.photoIds.length ? 'mid' : 'small',
      w: 50,
      icon: m.place?.lat !== undefined ? '📍' : '📷',
      headline: who.length ? `${names(who)}「${m.title}」` : `思い出「${m.title}」`,
      body: m.comment || 'アルバムに 新しい 思い出が ふえました。',
      plushIds: who.map((p) => p.id),
      photoId: m.photoIds[0],
    });
  }

  for (const c of input.careLogs.filter((x) => x.createdAt >= weekAgo).slice(0, 2)) {
    const who = c.plushIds.map((id) => byId.get(id)).filter((p): p is Plush => !!p);
    if (!who.length) continue;
    out.push({ id: `c-${c.id}`, kind: 'real', size: 'small', w: 35, icon: careIcon(c.kind), headline: `${names(who)}、${c.kind || 'おせわ'}で すっきり`, body: c.comment, plushIds: who.map((p) => p.id), photoId: c.photoIds[0] });
  }
  const soon = dayString(new Date(today.getTime() + 3 * 86400000));
  const todayStr = dayString(today);
  for (const c of input.careLogs.filter((x) => x.nextDate && x.nextDate >= todayStr && x.nextDate <= soon).slice(0, 2)) {
    const who = c.plushIds.map((id) => byId.get(id)).filter((p): p is Plush => !!p);
    if (!who.length) continue;
    out.push({ id: `cn-${c.id}`, kind: 'real', size: 'small', w: 20, icon: '📅', headline: `もうすぐ ${names(who)}の ${c.kind || 'おせわ'}の 日`, body: '', plushIds: who.map((p) => p.id) });
  }

  for (const c of input.clothes.filter((x) => x.createdAt >= weekAgo).slice(0, 2)) {
    const owner = c.ownerId ? byId.get(c.ownerId) : undefined;
    out.push({ id: `k-${c.id}`, kind: 'real', size: 'small', w: 30, icon: '🎀', headline: `おしゃれやさんに「${c.name}」が とどきました`, body: owner ? `${owner.name}の ${c.type || 'こもの'}です。` : 'みんなで つかえるよ。', plushIds: owner ? [owner.id] : [], photoId: c.photoIds[0] });
  }

  for (const s of input.stories.filter((x) => x.createdAt >= weekAgo).slice(0, 1)) {
    out.push({ id: `s-${s.id}`, kind: 'real', size: 'small', w: 25, icon: '📖', headline: `ものがたりの家に 新しい おはなし「${s.title}」`, body: '', plushIds: s.castIds.filter((id) => byId.has(id)) });
  }

  return out.sort((a, b) => b.w - a.w).map(({ w: _w, ...a }) => a);
}

// ── つくりばなしの ニュース ──

type Fic = (p: Plush, rng: Rng, others: Plush[]) => Omit<Article, 'id' | 'kind' | 'size' | 'plushIds'> | null;

const FICTION: Fic[] = [
  (p) => {
    const sk = first(p.character.skills);
    return sk ? { icon: '🏆', headline: `${p.name}、${sk}大会で ゆうしょう！`, body: `「${p.character.catchphrase || 'うれしい！'}」と ${p.name}。会場は 大もりあがり でした。` } : null;
  },
  (p, rng) => {
    const f = first(p.character.likeFoods);
    return f ? { icon: '🍽️', headline: `${f}まつり、今年も 大にぎわい`, body: `いちばん たくさん 食べたのは ${p.name}。${pick(rng, ['「まだまだ 食べられるよ」と にっこり。', 'おなかが まんまるに なりました。', 'おかわりの 行れつが できました。'])}` } : null;
  },
  (p) => {
    const j = p.character.job;
    return j ? { icon: '🧑‍🔧', headline: `${j}の ${p.name}、今日も 大かつやく`, body: `村の みんなから「ありがとう」の 声が たくさん とどいて います。` } : null;
  },
  (p) => {
    const h = first(p.character.hobbies);
    return h ? { icon: '🎨', headline: `${p.name}の「${h}教室」が 大にんき`, body: 'つぎの 教室は 来週。もうしこみは おはやめに！' } : null;
  },
  (p) => (p.character.dream ? { icon: '🌈', headline: `${p.name}の ゆめ「${p.character.dream}」に 一歩 近づく？`, body: `${p.name}は「いつか きっと かなえるよ」と 話して いました。` } : null),
  (p, rng) => {
    const t = first(p.character.personality);
    const what = pick(rng, ['まいごの 子ねこを おうちまで おくりとどけ', 'こまっている 小鳥を たすけ', 'みんなの おへやを ぴかぴかに おそうじし', '道に おちていた 手紙を とどけ']);
    return { icon: '⭐', headline: `${t ? `${t}な ` : ''}${p.name}、${what}ました`, body: `村長さんから「ありがとうメダル」が おくられました。` };
  },
  (p, rng) => ({ icon: '🔭', headline: `${p.name}、ふしぎな ${pick(rng, ['ながれ星', 'にじいろの 雲', 'ひかる どんぐり', 'しゃべる きのこ'])}を 見つける`, body: `「ほんとうに 見たんだよ！」と ${p.name}。村の なぞが また ひとつ ふえました。` }),
  (p, _rng, others) => {
    const o = others[0];
    return o ? { icon: '🏁', headline: `${p.name}と ${o.name}の かけっこ たいけつ`, body: 'けっかは なんと ひきわけ！ つぎの しょうぶが 楽しみです。' } : null;
  },
  (p, _rng, others) => {
    const o = others[0];
    return o ? { icon: '🏕️', headline: `${p.name}と ${o.name}、ひみつきちを 作る`, body: 'ばしょは ないしょ。「とくべつな おきゃくさんだけ しょうたい するよ」とのこと。' } : null;
  },
];

const WEATHER = ['はれ ときどき わたあめ', 'くもり のち にじ', 'ぽかぽか おひるね日より', 'ふわふわ 雪の 気ぶん', 'そよ風 ときどき しゃぼん玉', '星が きれいに 見える 夜'];

/** つくりばなしの ニュース（せいかく・とくい・すきな ものを つかう） */
export function fictionArticles(input: PaperInput, rng: Rng, count: number): Article[] {
  const list = shuffle(rng, input.plushies);
  const out: Article[] = [];
  const used = new Set<string>();
  for (const p of list) {
    if (out.length >= count) break;
    // その子と かんけいの ある 子を あいてに する（いなければ だれか）
    const rel = input.relations.find((r) => (r.from === p.id || r.to === p.id) && (r.type === 'rival' || r.type === 'bestFriend' || r.type === 'friend' || r.type === 'nakayoshi'));
    const otherId = rel ? (rel.from === p.id ? rel.to : rel.from) : undefined;
    const others = [input.plushies.find((x) => x.id === otherId) ?? list.find((x) => x.id !== p.id)].filter((x): x is Plush => !!x);
    for (const f of shuffle(rng, FICTION)) {
      const a = f(p, rng, others);
      if (!a || used.has(a.headline)) continue;
      used.add(a.headline);
      const two = a.headline.includes(others[0]?.name ?? '\u0000');
      out.push({ ...a, id: `f-${out.length}-${p.id}`, kind: 'fiction', size: 'mid', plushIds: two ? [p.id, others[0].id] : [p.id], photoId: p.mainPhotoId ?? undefined });
      break;
    }
  }
  return out;
}

/** 新聞を 1ごう 作る。同じ 日・同じ ごう・同じ データなら いつも 同じ 中み */
export function makePaper(input: PaperInput, opts: { day: string; no: number; name: string; special: boolean; now?: Date }): Newspaper {
  const now = opts.now ?? new Date();
  const [y, m, d] = opts.day.split('-').map(Number);
  const today = new Date(y, m - 1, d, 12);
  const rng = makeRng(hashString(`${opts.day}#${opts.no}#${opts.special ? 's' : ''}`));
  const real = input.plushies.length ? realArticles(input, today) : [];
  const fic = fictionArticles(input, rng, opts.special ? 4 : real.length >= 4 ? 2 : 3);
  let articles: Article[] = [...real.slice(0, 6), ...fic];
  // 大見出しは 1 つだけ（ほんとうの ニュースを ゆうせん。なければ つくりばなし）
  const topIdx = articles.findIndex((a) => a.size === 'top');
  articles = articles.map((a, i) => ({ ...a, size: i === (topIdx >= 0 ? topIdx : articles.findIndex((x) => x.kind === 'fiction')) ? 'top' : a.size === 'top' ? 'mid' : a.size }));
  articles.sort((a, b) => (a.size === 'top' ? -1 : b.size === 'top' ? 1 : 0));
  articles.push({ id: 'weather', kind: 'fiction', size: 'small', icon: '☀️', headline: `村の おてんき：${pick(rng, WEATHER)}`, body: '', plushIds: [] });
  return {
    id: `paper-${opts.day}-${opts.special ? `s${opts.no}` : 'd'}`,
    day: opts.day,
    no: opts.no,
    special: opts.special,
    name: opts.name,
    articles,
    favorite: false,
    createdAt: now.toISOString(),
  };
}

/** 今日の ふつうの ごうが まだ ないか */
export function needsDailyPaper(papers: Newspaper[], day: string): boolean {
  return !papers.some((p) => p.day === day && !p.special);
}

export function nextPaperNo(papers: Newspaper[]): number {
  return papers.reduce((m, p) => Math.max(m, p.no), 0) + 1;
}
