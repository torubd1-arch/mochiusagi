// データの操作（画面に依存しない。テストの対象）
import { LIBRARY_VERSION, SOURCE_TYPES } from './options';
import { AppData, Card, Coach, Source, type Consultation } from './types';

export const newId = (p: string) => `${p}-${crypto.randomUUID()}`;
export const nowIso = () => new Date().toISOString();

export function emptyData(): AppData {
  return { app: 'my-golf-coach', schema: 1, coaches: [], sources: [], cards: [], consultations: [], settings: { last: null, focus: null, library: LIBRARY_VERSION } };
}

const put = <T extends { id: string }>(list: T[], item: T) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]);
const message = (e: { issues: { message: string }[] }) => e.issues[0]?.message ?? '入力を確認してください';

export function saveCoach(d: AppData, input: Coach): AppData {
  const r = Coach.safeParse({ ...input, updatedAt: nowIso() });
  if (!r.success) throw new Error(message(r.error));
  return { ...d, coaches: put(d.coaches, r.data) };
}

export function saveSource(d: AppData, input: Source): AppData {
  const r = Source.safeParse(input);
  if (!r.success) throw new Error(message(r.error));
  if (!d.coaches.some((c) => c.id === r.data.coachId)) throw new Error('コーチが見つかりません');
  return { ...d, sources: put(d.sources, r.data) };
}

/** 承認できない理由（できるなら null） */
export function approvalProblem(d: AppData, card: Card): string | null {
  const s = d.sources.find((x) => x.id === card.sourceId);
  if (!s) return '承認するには、根拠の資料を選んでください';
  if (s.coachId !== card.coachId) return '別のコーチの資料は使えません';
  if (!s.checkedAt) return '資料の「内容を確認した日」を入れてください';
  if (!s.url && !s.locator.note && s.locator.startSec == null) return '資料の URL か、場所（ページ・節など）を入れてください';
  return null;
}

export function saveCard(d: AppData, input: Card): AppData {
  const r = Card.safeParse({ ...input, updatedAt: nowIso() });
  if (!r.success) throw new Error(message(r.error));
  const card = r.data;
  if (!d.coaches.some((c) => c.id === card.coachId)) throw new Error('コーチが見つかりません');
  if (card.sourceId && d.sources.find((s) => s.id === card.sourceId)?.coachId !== card.coachId) throw new Error('別のコーチの資料は使えません');
  if (card.status === 'approved') {
    const p = approvalProblem(d, card);
    if (p) throw new Error(p);
  }
  return { ...d, cards: put(d.cards, card) };
}

/** 重複・矛盾の候補（同じコーチ・テーマで、症状とクラブが重なるカード） */
export function similarCards(d: AppData, card: Card): Card[] {
  const overlap = <T>(a: T[], b: T[]) => !a.length || !b.length || a.some((x) => b.includes(x));
  return d.cards.filter((c) => c.id !== card.id && c.coachId === card.coachId && c.topic === card.topic && c.status !== 'archived'
    && c.symptomTags.some((t) => card.symptomTags.includes(t)) && overlap(c.clubTags, card.clubTags));
}

export function deleteCoach(d: AppData, id: string): AppData {
  return { ...d, coaches: d.coaches.filter((c) => c.id !== id), sources: d.sources.filter((s) => s.coachId !== id), cards: d.cards.filter((c) => c.coachId !== id) };
}
export function deleteSource(d: AppData, id: string): AppData {
  // 根拠がなくなったカードは下書きに戻す
  return { ...d, sources: d.sources.filter((s) => s.id !== id), cards: d.cards.map((c) => (c.sourceId === id ? { ...c, sourceId: '', status: c.status === 'approved' ? ('draft' as const) : c.status } : c)) };
}
export const deleteCard = (d: AppData, id: string): AppData => ({ ...d, cards: d.cards.filter((c) => c.id !== id) });
export const saveConsultation = (d: AppData, c: Consultation): AppData => ({ ...d, consultations: put(d.consultations, c) });
export const deleteConsultation = (d: AppData, id: string): AppData => ({ ...d, consultations: d.consultations.filter((c) => c.id !== id) });

export function blankCard(coachId: string): Card {
  return {
    id: newId('card'), coachId, sourceId: '', topic: 'shot', clubTags: [], symptomTags: [], avoidTags: [], conditionTags: [], levelTags: [],
    summary: '', hypothesis: '', recommendedAction: '', drill: '', drillReps: '', drillSuccess: '', applicableWhen: '', avoidWhen: '',
    priority: 3, status: 'draft', updatedAt: nowIso(),
  };
}

/** 貼り付けたメモを、空行ごとに下書きカードにする（AI は使わない。承認は人が行う） */
export function draftsFromMemo(coachId: string, sourceId: string, memo: string): Card[] {
  return memo.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).slice(0, 30)
    .map((x) => ({ ...blankCard(coachId), sourceId, summary: x.slice(0, 600) }));
}

/** 引用符に対応した かんたんな CSV 読み取り */
export function parseCsv(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const s = csv.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

export const CSV_HEADER = 'title,url,type,startSec,note,topic,clubs,symptoms,conditions,levels,summary,hypothesis,recommendedAction,drill,applicableWhen,avoidWhen,priority';

/** CSV の一括登録。すべて下書きになる。1行でも誤りがあれば何も登録しない */
export function importCsv(d: AppData, coachId: string, csv: string): { data: AppData; count: number } {
  const [head, ...rows] = parseCsv(csv);
  if (!head || !head.includes('summary')) throw new Error(`1行目に見出しが必要です：${CSV_HEADER}`);
  let data = d;
  rows.forEach((r, n) => {
    const get = (k: string) => (head.indexOf(k) < 0 ? '' : (r[head.indexOf(k)] ?? '').trim());
    const list = (k: string) => get(k).split(/[|、;]/).map((x) => x.trim()).filter(Boolean);
    try {
      let sourceId = '';
      if (get('title')) {
        const same = data.sources.find((s) => s.coachId === coachId && s.title === get('title') && s.url === get('url'));
        sourceId = same?.id ?? newId('source');
        if (!same) {
          const type = (SOURCE_TYPES as readonly string[]).includes(get('type')) ? (get('type') as Source['type']) : '記事';
          data = saveSource(data, { id: sourceId, coachId, title: get('title'), url: get('url'), type, publishedDate: '', locator: { startSec: get('startSec') ? Number(get('startSec')) : null, endSec: null, note: get('note') }, rightsNote: '', checkedAt: '' });
        }
      }
      data = saveCard(data, {
        ...blankCard(coachId), sourceId, topic: (get('topic') || 'shot') as Card['topic'],
        clubTags: list('clubs') as Card['clubTags'], symptomTags: list('symptoms') as Card['symptomTags'],
        conditionTags: list('conditions'), levelTags: list('levels') as Card['levelTags'],
        summary: get('summary'), hypothesis: get('hypothesis'), recommendedAction: get('recommendedAction'), drill: get('drill'),
        applicableWhen: get('applicableWhen'), avoidWhen: get('avoidWhen'), priority: get('priority') ? Number(get('priority')) : 3,
      });
    } catch (e) {
      throw new Error(`${n + 2}行目：${(e as Error).message}`);
    }
  });
  return { data, count: rows.length };
}

/** JSON の取り込み。形とつながりを全部確かめ、問題があれば何も取り込まない。同じ id は上書き */
export function importJson(d: AppData, json: string): AppData {
  let raw: unknown;
  try { raw = JSON.parse(json); } catch { throw new Error('JSON として読めません'); }
  const r = AppData.safeParse(raw);
  if (!r.success) throw new Error(`このアプリのバックアップではないか、内容が壊れています（${r.error.issues[0]?.path.join('.')}）`);
  const merge = <T extends { id: string }>(a: T[], b: T[]) => b.reduce(put, a);
  const next: AppData = {
    ...d,
    coaches: merge(d.coaches, r.data.coaches), sources: merge(d.sources, r.data.sources), cards: merge(d.cards, r.data.cards),
    consultations: merge(d.consultations, r.data.consultations),
    settings: { last: d.settings.last ?? r.data.settings.last, focus: d.settings.focus ?? r.data.settings.focus, library: d.settings.library },
  };
  const coachIds = new Set(next.coaches.map((c) => c.id));
  if (next.sources.some((s) => !coachIds.has(s.coachId))) throw new Error('コーチのない資料が含まれています');
  for (const c of next.cards) {
    if (!coachIds.has(c.coachId)) throw new Error('コーチのないカードが含まれています');
    if (c.sourceId && next.sources.find((s) => s.id === c.sourceId)?.coachId !== c.coachId) throw new Error('別のコーチの資料を指すカードが含まれています');
    if (c.status === 'approved' && approvalProblem(next, c)) throw new Error('根拠が足りないのに承認済みのカードが含まれています');
  }
  return next;
}
