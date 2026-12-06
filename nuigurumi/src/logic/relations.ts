// 関係の種類・向き・矛盾の警告
import type { Plush, Relation, RelationType } from '../data/types';

export type RelationCategory = 'family' | 'friend' | 'bestFriend' | 'rival' | 'other';

export interface RelationInfo {
  type: RelationType;
  /** 「A は B の ○○」の ○○ */
  label: string;
  category: RelationCategory;
  /** 向きのない関係（どちらから見ても同じ） */
  symmetric: boolean;
}

export const RELATION_TYPES: RelationInfo[] = [
  { type: 'father', label: 'お父さん', category: 'family', symmetric: false },
  { type: 'mother', label: 'お母さん', category: 'family', symmetric: false },
  { type: 'olderBrother', label: 'お兄ちゃん', category: 'family', symmetric: false },
  { type: 'olderSister', label: 'お姉ちゃん', category: 'family', symmetric: false },
  { type: 'youngerBrother', label: '弟', category: 'family', symmetric: false },
  { type: 'youngerSister', label: '妹', category: 'family', symmetric: false },
  { type: 'sibling', label: 'きょうだい', category: 'family', symmetric: true },
  { type: 'twin', label: 'ふたご', category: 'family', symmetric: true },
  { type: 'bestFriend', label: '親友', category: 'bestFriend', symmetric: true },
  { type: 'friend', label: '友だち', category: 'friend', symmetric: true },
  { type: 'childhoodFriend', label: 'おさななじみ', category: 'friend', symmetric: true },
  { type: 'nakayoshi', label: 'なかよし', category: 'friend', symmetric: true },
  { type: 'rival', label: 'ライバル', category: 'rival', symmetric: true },
  { type: 'teacher', label: '先生', category: 'other', symmetric: false },
  { type: 'student', label: 'せいと', category: 'other', symmetric: false },
  { type: 'sameTeam', label: '同じチーム', category: 'other', symmetric: true },
  { type: 'sameJob', label: '同じおしごと', category: 'other', symmetric: true },
  { type: 'admire', label: 'あこがれの人', category: 'other', symmetric: false },
  { type: 'other', label: 'そのほか', category: 'other', symmetric: true },
];

const BY_TYPE = new Map(RELATION_TYPES.map((r) => [r.type, r]));

export function relationInfo(type: RelationType): RelationInfo {
  return BY_TYPE.get(type) ?? BY_TYPE.get('other')!;
}

export const CATEGORY_STYLE: Record<RelationCategory, { name: string; color: string; dash: string; mark: string }> = {
  family: { name: '家ぞく', color: '#e77fa0', dash: '', mark: '♥' },
  friend: { name: '友だち', color: '#5daa6b', dash: '', mark: '♪' },
  bestFriend: { name: '親友', color: '#ee9440', dash: '', mark: '★' },
  rival: { name: 'ライバル', color: '#4f86c9', dash: '8 5', mark: '⚡' },
  other: { name: 'そのほか', color: '#9a74c4', dash: '3 5', mark: '●' },
};

/** 関係の名前（自由ラベルがあればそれ） */
export function relationLabel(r: Pick<Relation, 'type' | 'label'>): string {
  if (r.label && r.label.trim()) return r.label.trim();
  return relationInfo(r.type).label;
}

function isBoy(p?: Plush) {
  return !!p && /男|オス|おとこ/.test(p.character.gender);
}
function isGirl(p?: Plush) {
  return !!p && /女|メス|おんな/.test(p.character.gender);
}

/**
 * 関係 r を viewer の立場から見たとき、相手（other）が viewer の「何」か。
 * r は「from は to の type」。viewer が to なら、相手 from は type そのもの。
 * viewer が from なら、相手 to は逆向きの名前（お父さん → 子ども など）。
 */
export function labelFromViewpoint(r: Relation, viewerId: string, other?: Plush): string {
  const info = relationInfo(r.type);
  if (info.symmetric || r.to === viewerId) return relationLabel(r);
  if (r.label && r.type === 'other') return r.label + '（あいて）';
  switch (r.type) {
    case 'father':
    case 'mother':
      return isBoy(other) ? 'むすこ' : isGirl(other) ? 'むすめ' : '子ども';
    case 'olderBrother':
    case 'olderSister':
      return isBoy(other) ? '弟' : isGirl(other) ? '妹' : '弟・妹';
    case 'youngerBrother':
    case 'youngerSister':
      return isBoy(other) ? 'お兄ちゃん' : isGirl(other) ? 'お姉ちゃん' : 'お兄ちゃん・お姉ちゃん';
    case 'teacher':
      return 'せいと';
    case 'student':
      return '先生';
    case 'admire':
      return 'ファン';
    default:
      return relationLabel(r);
  }
}

/** 文章用：「A は B の お父さん」 */
export function describeRelation(r: Relation, nameOf: (id: string) => string): string {
  return `${nameOf(r.from)} は ${nameOf(r.to)} の ${relationLabel(r)}`;
}

export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

const PARENT: RelationType[] = ['father', 'mother'];
const SIBLING: RelationType[] = ['olderBrother', 'olderSister', 'youngerBrother', 'youngerSister', 'sibling', 'twin'];

/** 「親 → 子」の組（向きをそろえる） */
export function parentEdges(rels: Relation[]): { parent: string; child: string; type: RelationType }[] {
  return rels.filter((r) => PARENT.includes(r.type)).map((r) => ({ parent: r.from, child: r.to, type: r.type }));
}

export interface Warning {
  level: 'error' | 'warn';
  message: string;
}

/**
 * 新しい関係 candidate を足したときの警告（架空の世界なので保存は止めない。error だけは保存しない）。
 * existing には candidate 自身を含めない（へんしゅう中ならその関係は除いて渡す）。
 */
export function checkRelation(candidate: Pick<Relation, 'from' | 'to' | 'type' | 'label'>, existing: Relation[], nameOf: (id: string) => string): Warning[] {
  const w: Warning[] = [];
  if (candidate.from === candidate.to) {
    w.push({ level: 'error', message: '自分どうしの かんけいは 作れないよ' });
    return w;
  }
  const samePair = existing.filter((r) => pairKey(r.from, r.to) === pairKey(candidate.from, candidate.to));
  const info = relationInfo(candidate.type);
  if (
    samePair.some(
      (r) =>
        r.type === candidate.type &&
        relationLabel(r) === relationLabel(candidate) &&
        (info.symmetric || (r.from === candidate.from && r.to === candidate.to)),
    )
  ) {
    w.push({ level: 'error', message: 'その かんけいは もう あるよ' });
    return w;
  }
  const A = nameOf(candidate.from);
  const B = nameOf(candidate.to);

  if (PARENT.includes(candidate.type)) {
    // 同じ種類の親が 2 人目
    const already = existing.filter((r) => r.type === candidate.type && r.to === candidate.to);
    if (already.length > 0) {
      w.push({ level: 'warn', message: `${B} には もう ${relationInfo(candidate.type).label}（${already.map((r) => nameOf(r.from)).join('・')}）が いるよ` });
    }
    // 親子の循環：candidate.to（子）が candidate.from（親）の先祖なら循環
    if (isAncestor(candidate.to, candidate.from, existing)) {
      w.push({ level: 'warn', message: `${A} と ${B} が おたがいの 親に なってしまうよ` });
    }
    if (samePair.some((r) => SIBLING.includes(r.type))) {
      w.push({ level: 'warn', message: `${A} と ${B} は きょうだい でもあるよ` });
    }
  }
  if (SIBLING.includes(candidate.type) && samePair.some((r) => PARENT.includes(r.type))) {
    w.push({ level: 'warn', message: `${A} と ${B} は 親子 でもあるよ` });
  }
  // 年上・年下の食いちがい（A が B のお兄ちゃん、かつ B が A のお兄ちゃん）
  const older: RelationType[] = ['olderBrother', 'olderSister'];
  const younger: RelationType[] = ['youngerBrother', 'youngerSister'];
  const olderOf = (r: Pick<Relation, 'from' | 'to' | 'type'>): [string, string] | null =>
    older.includes(r.type) ? [r.from, r.to] : younger.includes(r.type) ? [r.to, r.from] : null;
  const c = olderOf(candidate);
  if (c && samePair.some((r) => {
    const o = olderOf(r);
    return o && o[0] !== c[0];
  })) {
    w.push({ level: 'warn', message: `${A} と ${B} の どちらが 年上か 食いちがっているよ` });
  }
  return w;
}

/** a が b の先祖か（親をたどる） */
export function isAncestor(a: string, b: string, rels: Relation[]): boolean {
  const parentsOf = new Map<string, string[]>();
  for (const e of parentEdges(rels)) {
    const list = parentsOf.get(e.child) ?? [];
    list.push(e.parent);
    parentsOf.set(e.child, list);
  }
  const seen = new Set<string>();
  const stack = [...(parentsOf.get(b) ?? [])];
  while (stack.length) {
    const x = stack.pop()!;
    if (x === a) return true;
    if (seen.has(x)) continue;
    seen.add(x);
    stack.push(...(parentsOf.get(x) ?? []));
  }
  return false;
}

/** 全体を見たときの警告（相関図の上に出す） */
export function checkAll(rels: Relation[], nameOf: (id: string) => string): Warning[] {
  const out: Warning[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < rels.length; i++) {
    const others = rels.filter((_, j) => j !== i && j < i);
    for (const w of checkRelation(rels[i], others, nameOf)) {
      if (!seen.has(w.message)) {
        seen.add(w.message);
        out.push(w);
      }
    }
  }
  return out;
}
