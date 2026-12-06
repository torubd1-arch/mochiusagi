// 相関図の自動レイアウト（写真が重ならず、線の交差が少なくなるように）
import { forceSimulation, forceLink, forceManyBody, forceCollide, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import type { Relation } from '../data/types';
import { parentEdges, pairKey } from './relations';

export interface Point {
  x: number;
  y: number;
}

export const NODE_SIZE = 96; // 写真の丸の直径（名前の札を含めた高さは約 130）

interface SimNode extends SimulationNodeDatum {
  id: string;
}

interface Link {
  source: string;
  target: string;
}

/** 同じ組の線は 1 本にまとめる */
function uniqueLinks(ids: Set<string>, rels: Relation[]): Link[] {
  const seen = new Set<string>();
  const links: Link[] = [];
  for (const r of rels) {
    if (!ids.has(r.from) || !ids.has(r.to) || r.from === r.to) continue;
    const k = pairKey(r.from, r.to);
    if (seen.has(k)) continue;
    seen.add(k);
    links.push({ source: r.from, target: r.to });
  }
  return links;
}

const RING = 240;
const LINK_DIST = 235; // 線の長さ（丸と丸のあいだにラベルが 2 つ入るくらい） // 放射状の初期配置での 1 段の半径

/**
 * 放射状の初期配置：つながりごとに、いちばん関係の多い子を中心にして
 * 木のように外へ広げる。枝ごとに角度を分けるので、線が交差しにくい。
 */
export function radialSeed(ids: string[], links: Link[]): Record<string, Point> {
  const adj = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const l of links) {
    adj.get(l.source)!.push(l.target);
    adj.get(l.target)!.push(l.source);
  }
  const order = new Map(ids.map((id, i) => [id, i]));
  const deg = (id: string) => adj.get(id)!.length;
  const done = new Set<string>();
  const comps: { root: string; children: Map<string, string[]>; depth: number; members: string[] }[] = [];
  const byDegree = [...ids].sort((a, b) => deg(b) - deg(a) || order.get(a)! - order.get(b)!);
  for (const root of byDegree) {
    if (done.has(root)) continue;
    const children = new Map<string, string[]>();
    const members = [root];
    done.add(root);
    let frontier = [root];
    let depth = 0;
    while (frontier.length) {
      const next: string[] = [];
      for (const x of frontier) {
        const kids = adj.get(x)!.filter((y) => !done.has(y)).sort((a, b) => order.get(a)! - order.get(b)!);
        for (const k of kids) done.add(k);
        children.set(x, kids);
        next.push(...kids);
        members.push(...kids);
      }
      if (next.length) depth++;
      frontier = next;
    }
    comps.push({ root, children, depth, members });
  }
  const out: Record<string, Point> = {};
  const leaves = new Map<string, number>();
  const countLeaves = (x: string, ch: Map<string, string[]>): number => {
    const kids = ch.get(x) ?? [];
    const n = kids.length ? kids.reduce((s, k) => s + countLeaves(k, ch), 0) : 1;
    leaves.set(x, n);
    return n;
  };
  // ひとりの子（関係なし）はまとめて下にならべる
  const singles = comps.filter((c) => c.members.length === 1);
  const groups = comps.filter((c) => c.members.length > 1);
  let cursorX = 0;
  let rowH = 0;
  let cursorY = 0;
  const rowWidth = Math.max(900, Math.sqrt(ids.length) * 260);
  for (const c of groups) {
    countLeaves(c.root, c.children);
    const R = c.depth * RING + 80;
    if (cursorX > 0 && cursorX + 2 * R > rowWidth) {
      cursorX = 0;
      cursorY += rowH + 60;
      rowH = 0;
    }
    const cx = cursorX + R;
    const cy = cursorY + R;
    const place = (x: string, d: number, a0: number, a1: number) => {
      const a = (a0 + a1) / 2;
      out[x] = d === 0 ? { x: cx, y: cy } : { x: cx + Math.cos(a) * d * RING, y: cy + Math.sin(a) * d * RING };
      const kids = c.children.get(x) ?? [];
      const total = kids.reduce((s, k) => s + leaves.get(k)!, 0);
      let start = a0;
      for (const k of kids) {
        const span = ((a1 - a0) * leaves.get(k)!) / total;
        place(k, d + 1, start, start + span);
        start += span;
      }
    };
    place(c.root, 0, -Math.PI / 2, (Math.PI * 3) / 2);
    cursorX += 2 * R + 60;
    rowH = Math.max(rowH, 2 * R);
  }
  const top = groups.length ? cursorY + rowH + 120 : 0;
  const cols = Math.max(1, Math.ceil(Math.sqrt(singles.length * 2)));
  singles.forEach((c, i) => {
    out[c.root] = { x: (i % cols) * 150, y: top + Math.floor(i / cols) * 160 };
  });
  return out;
}

function simulate(ids: string[], links: Link[], start: Record<string, Point>, fixed: Record<string, Point>, alpha: number, gravity: number): Record<string, Point> {
  const nodes: SimNode[] = ids.map((id) => {
    const f = fixed[id];
    if (f) return { id, x: f.x, y: f.y, fx: f.x, fy: f.y };
    const s = start[id];
    return s ? { id, x: s.x, y: s.y } : { id };
  });
  const degree = new Map<string, number>();
  for (const l of links) {
    degree.set(l.source, (degree.get(l.source) ?? 0) + 1);
    degree.set(l.target, (degree.get(l.target) ?? 0) + 1);
  }
  // 中心（重心）へゆるく引く。関係のない子が遠くへ飛ばないように
  const pts = Object.values(start);
  const cx = pts.length ? pts.reduce((s, p) => s + p.x, 0) / pts.length : 0;
  const cy = pts.length ? pts.reduce((s, p) => s + p.y, 0) / pts.length : 0;
  const sim = forceSimulation(nodes)
    .alpha(alpha)
    .force('link', forceLink<SimNode, Link>(links.map((l) => ({ ...l }))).id((d) => d.id).distance(LINK_DIST).strength(0.6))
    .force('charge', forceManyBody<SimNode>().strength(-700).distanceMax(700))
    .force('collide', forceCollide<SimNode>(NODE_SIZE * 0.95).iterations(3))
    .force('x', forceX<SimNode>(cx).strength((d) => (degree.get(d.id) ? 0.02 : 0.06) * gravity))
    .force('y', forceY<SimNode>(cy).strength((d) => (degree.get(d.id) ? 0.03 : 0.08) * gravity))
    .stop();
  const ticks = Math.min(500, 150 + ids.length * 3);
  for (let i = 0; i < ticks; i++) sim.tick();
  const out: Record<string, Point> = {};
  for (const node of nodes) out[node.id] = { x: Math.round(node.x ?? 0), y: Math.round(node.y ?? 0) };
  return out;
}

/** 縦長・横長の度合い（長い辺 / 短い辺） */
function aspect(pos: Record<string, Point>): number {
  const ps = Object.values(pos);
  if (ps.length < 2) return 1;
  const w = Math.max(...ps.map((p) => p.x)) - Math.min(...ps.map((p) => p.x)) + NODE_SIZE;
  const h = Math.max(...ps.map((p) => p.y)) - Math.min(...ps.map((p) => p.y)) + NODE_SIZE;
  return Math.max(w, h) / Math.min(w, h);
}

/**
 * いちばん長い向き（主成分）が縦（portrait）か横になるように回す。
 * 回しても交差・重なりは変わらないので、画面の形に合わせて大きく見せられる。
 */
export function orient(pos: Record<string, Point>, portrait: boolean): Record<string, Point> {
  const ids = Object.keys(pos);
  if (ids.length < 3) return pos;
  const cx = ids.reduce((s, id) => s + pos[id].x, 0) / ids.length;
  const cy = ids.reduce((s, id) => s + pos[id].y, 0) / ids.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const id of ids) {
    const dx = pos[id].x - cx, dy = pos[id].y - cy;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  const theta = 0.5 * Math.atan2(2 * sxy, sxx - syy); // 主軸の角度
  const rot = (portrait ? Math.PI / 2 : 0) - theta;
  const c = Math.cos(rot), s = Math.sin(rot);
  const out: Record<string, Point> = {};
  for (const id of ids) {
    const dx = pos[id].x - cx, dy = pos[id].y - cy;
    out[id] = { x: Math.round(dx * c - dy * s), y: Math.round(dx * s + dy * c) };
  }
  return out;
}

export interface LayoutOptions {
  /** 動かさない位置（利用者が動かした位置） */
  fixed?: Record<string, Point>;
  /** 縦長の画面に合わせて回す（fixed がないときだけ） */
  portrait?: boolean;
}

/**
 * 自動レイアウト。fixed にある位置は動かさない（利用者が動かした位置を守る）。
 * 放射状の初期配置から力学でととのえたもの、ふつうの力学配置、まとまりを強めたものをくらべ、
 * 交差・重なり・細長さが少ないものをえらぶ。同じ入力なら同じ結果になる。
 */
export function forceLayout(ids: string[], rels: Relation[], fixedOrOpts: Record<string, Point> | LayoutOptions = {}): Record<string, Point> {
  if (ids.length === 0) return {};
  const opts: LayoutOptions = 'fixed' in fixedOrOpts || 'portrait' in fixedOrOpts ? (fixedOrOpts as LayoutOptions) : { fixed: fixedOrOpts as Record<string, Point> };
  const fixed = opts.fixed ?? {};
  const links = uniqueLinks(new Set(ids), rels);
  const seed = radialSeed(ids, links);
  const candidates = [simulate(ids, links, seed, fixed, 0.35, 1), simulate(ids, links, {}, fixed, 1, 1), simulate(ids, links, {}, fixed, 1, 3)];
  const score = (pos: Record<string, Point>) =>
    countCrossings(pos, rels) * 10 + (minDistance(pos) < NODE_SIZE * 0.9 ? 50 : 0) + Math.max(0, aspect(pos) - 2) * 4;
  const best = candidates.reduce((b, c) => (score(c) < score(b) ? c : b));
  const hasFixed = ids.some((id) => fixed[id]);
  return opts.portrait !== undefined && !hasFixed ? orient(best, opts.portrait) : best;
}

/**
 * 家けいず：親子をたどって世代ごとの段に並べる。
 * きょうだい・ふたごは同じ段。段の中は親の位置の平均（重心）で並べて交差を減らす。
 */
export function familyLayout(ids: string[], rels: Relation[]): Record<string, Point> {
  const idSet = new Set(ids);
  const edges = parentEdges(rels).filter((e) => idSet.has(e.parent) && idSet.has(e.child) && e.parent !== e.child);
  const parentsOf = new Map<string, string[]>();
  for (const e of edges) parentsOf.set(e.child, [...(parentsOf.get(e.child) ?? []), e.parent]);

  // 世代 = 親をたどれる最長の段数（循環はきりすてる）
  const gen = new Map<string, number>();
  const visiting = new Set<string>();
  const depth = (id: string): number => {
    if (gen.has(id)) return gen.get(id)!;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const ps = parentsOf.get(id) ?? [];
    const g = ps.length ? Math.max(...ps.map(depth)) + 1 : 0;
    visiting.delete(id);
    gen.set(id, g);
    return g;
  };
  ids.forEach(depth);

  // きょうだい・ふたご・夫婦（同じ子の親どうし）を同じ段にそろえる（数回くりかえす）
  const siblingTypes = new Set(['olderBrother', 'olderSister', 'youngerBrother', 'youngerSister', 'sibling', 'twin']);
  const same: [string, string][] = rels.filter((r) => siblingTypes.has(r.type) && idSet.has(r.from) && idSet.has(r.to)).map((r) => [r.from, r.to]);
  for (const ps of parentsOf.values()) for (let i = 1; i < ps.length; i++) same.push([ps[0], ps[i]]);
  for (let k = 0; k < 5; k++) {
    for (const [a, b] of same) {
      const g = Math.max(gen.get(a) ?? 0, gen.get(b) ?? 0);
      gen.set(a, g);
      gen.set(b, g);
    }
    // 子は親より下に
    for (const e of edges) if ((gen.get(e.child) ?? 0) <= (gen.get(e.parent) ?? 0)) gen.set(e.child, (gen.get(e.parent) ?? 0) + 1);
  }

  const levels = new Map<number, string[]>();
  for (const id of ids) {
    const g = gen.get(id) ?? 0;
    levels.set(g, [...(levels.get(g) ?? []), id]);
  }
  const order = [...levels.keys()].sort((a, b) => a - b);
  const xOf = new Map<string, number>();
  const GAP_X = 230;
  const GAP_Y = 240;
  const out: Record<string, Point> = {};
  // 家ぞくのつながりがない子（家けいずに出てこない子）は最後の段の横へ
  for (const g of order) {
    let row = levels.get(g)!;
    if (g > 0) {
      const bary = (id: string) => {
        const ps = (parentsOf.get(id) ?? []).filter((p) => xOf.has(p));
        return ps.length ? ps.reduce((s, p) => s + xOf.get(p)!, 0) / ps.length : Number.POSITIVE_INFINITY;
      };
      row = [...row].sort((a, b) => bary(a) - bary(b));
    }
    // きょうだいをとなりどうしに
    row = groupNeighbors(row, same);
    const width = (row.length - 1) * GAP_X;
    row.forEach((id, i) => {
      const x = i * GAP_X - width / 2;
      xOf.set(id, x);
      out[id] = { x, y: g * GAP_Y };
    });
  }
  return out;
}

function groupNeighbors(row: string[], pairs: [string, string][]): string[] {
  const inRow = new Set(row);
  const adj = new Map<string, string[]>();
  for (const [a, b] of pairs) {
    if (!inRow.has(a) || !inRow.has(b)) continue;
    adj.set(a, [...(adj.get(a) ?? []), b]);
    adj.set(b, [...(adj.get(b) ?? []), a]);
  }
  const out: string[] = [];
  const done = new Set<string>();
  for (const id of row) {
    if (done.has(id)) continue;
    const stack = [id];
    while (stack.length) {
      const x = stack.shift()!;
      if (done.has(x)) continue;
      done.add(x);
      out.push(x);
      for (const y of adj.get(x) ?? []) if (!done.has(y)) stack.push(y);
    }
  }
  return out;
}

/** 線の交差の数（テスト・品質確認用）。同じ点を共有する線は数えない */
export function countCrossings(pos: Record<string, Point>, rels: Relation[]): number {
  const seen = new Set<string>();
  const segs: [string, string][] = [];
  for (const r of rels) {
    const k = pairKey(r.from, r.to);
    if (seen.has(k) || !pos[r.from] || !pos[r.to]) continue;
    seen.add(k);
    segs.push([r.from, r.to]);
  }
  const ccw = (a: Point, b: Point, c: Point) => (c.y - a.y) * (b.x - a.x) > (b.y - a.y) * (c.x - a.x);
  let n = 0;
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 1; j < segs.length; j++) {
      const [a, b] = segs[i];
      const [c, d] = segs[j];
      if (a === c || a === d || b === c || b === d) continue;
      const A = pos[a], B = pos[b], C = pos[c], D = pos[d];
      if (ccw(A, C, D) !== ccw(B, C, D) && ccw(A, B, C) !== ccw(A, B, D)) n++;
    }
  }
  return n;
}

/** いちばん近い 2 つの丸の中心のきょり（重なりの確認用） */
export function minDistance(pos: Record<string, Point>): number {
  const pts = Object.values(pos);
  let m = Number.POSITIVE_INFINITY;
  for (let i = 0; i < pts.length; i++)
    for (let j = i + 1; j < pts.length; j++) m = Math.min(m, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
  return m;
}
