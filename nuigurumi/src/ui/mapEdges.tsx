// 相関図の丸（ぬいぐるみ）と線（関係）
import { memo } from 'react';
import { BaseEdge, EdgeLabelRenderer, Handle, Position, useInternalNode, type Edge, type EdgeProps, type Node, type NodeProps } from '@xyflow/react';
import type { Plush, Relation } from '../data/types';
import { CATEGORY_STYLE, labelFromViewpoint, relationInfo, relationLabel, type RelationCategory } from '../logic/relations';
import { PlushPhoto } from './parts/common';

export const NODE_W = 112;
export const CIRCLE = 88;

export type PlushNodeData = { plush: Plush; picked: boolean; dim: boolean; center: boolean };
export type PlushNodeType = Node<PlushNodeData, 'plush'>;
export type RelEdgeData = { rels: Relation[]; byId: Map<string, Plush>; onPick?: (pairId: string) => void };
export type RelEdgeType = Edge<RelEdgeData, 'rel'>;

const ORDER: RelationCategory[] = ['family', 'bestFriend', 'rival', 'friend', 'other'];
/** 同じ組に複数の関係があるとき、線の色に使う種類 */
export function topCategory(rels: Relation[]): RelationCategory {
  const cats = rels.map((r) => relationInfo(r.type).category);
  return ORDER.find((c) => cats.includes(c)) ?? 'other';
}

/** 丸の中心 ⇔ ノードの左上 */
export const toTopLeft = (c: { x: number; y: number }) => ({ x: c.x - NODE_W / 2, y: c.y - CIRCLE / 2 });
export const toCenter = (p: { x: number; y: number }) => ({ x: p.x + NODE_W / 2, y: p.y + CIRCLE / 2 });

export const PlushNode = memo(function PlushNode({ data }: NodeProps<PlushNodeType>) {
  return (
    <div className={`pnode ${data.picked ? 'picked' : ''} ${data.dim ? 'dim' : ''} ${data.center ? 'center' : ''}`} style={{ width: NODE_W }}>
      <Handle type="target" position={Position.Top} className="hidden-handle" isConnectable={false} />
      <Handle type="source" position={Position.Bottom} className="hidden-handle" isConnectable={false} />
      <PlushPhoto plush={data.plush} round size={CIRCLE} />
      <span className="pnode-name">{data.plush.name}</span>
    </div>
  );
});

export function RelEdge({ id, source, target, data }: EdgeProps<RelEdgeType>) {
  const s = useInternalNode(source);
  const t = useInternalNode(target);
  if (!s || !t || !data) return null;
  const a = toCenter(s.internals.positionAbsolute);
  const b = toCenter(t.internals.positionAbsolute);
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const ux = (b.x - a.x) / len;
  const uy = (b.y - a.y) / len;
  const r = CIRCLE / 2 + 2;
  // 名前の札は丸の下にあるので、下へ出る線は札の分だけ先から始める
  const rs = r + Math.max(0, uy) * 30;
  const rt = r + Math.max(0, -uy) * 30;
  const sx = a.x + ux * rs;
  const sy = a.y + uy * rs;
  const tx = b.x - ux * rt;
  const ty = b.y - uy * rt;
  const cat = topCategory(data.rels);
  const style = CATEGORY_STYLE[cat];
  const path = `M ${sx} ${sy} L ${tx} ${ty}`;

  // ラベル：向きのない関係はまん中、向きのある関係は「その子の近く」にその子の立場を出す
  const at = (from: { x: number; y: number }, to: { x: number; y: number }, k: number) => ({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
  // 丸と丸のあいだに見えている線の上にラベルを置く（丸や名前の札に重ならないように）
  const ends0: Record<string, { x: number; y: number }> = { [source]: { x: sx, y: sy }, [target]: { x: tx, y: ty } };
  const mid: Relation[] = [];
  const ends: { key: string; text: string; pos: { x: number; y: number }; color: string }[] = [];
  for (const rel of data.rels) {
    const info = relationInfo(rel.type);
    if (info.symmetric) {
      mid.push(rel);
      continue;
    }
    const f = ends0[rel.from];
    const to = ends0[rel.to];
    const color = CATEGORY_STYLE[info.category].color;
    ends.push({ key: rel.id + 'f', text: relationLabel(rel), pos: at(f, to, 0.27), color });
    ends.push({ key: rel.id + 't', text: labelFromViewpoint(rel, rel.from, data.byId.get(rel.to)), pos: at(f, to, 0.73), color });
  }
  const m = at({ x: sx, y: sy }, { x: tx, y: ty }, 0.5);
  return (
    <>
      <BaseEdge id={id} path={path} interactionWidth={24} style={{ stroke: style.color, strokeWidth: 4, strokeDasharray: style.dash || undefined, strokeLinecap: 'round' }} />
      <EdgeLabelRenderer>
        {mid.length > 0 && (
          <div className="elabel nodrag nopan" data-edge={id} onClick={() => data.onPick?.(id)} style={{ transform: `translate(-50%,-50%) translate(${m.x}px,${m.y}px)`, borderColor: style.color }}>
            <span className="emark" style={{ color: style.color }} aria-hidden="true">{CATEGORY_STYLE[relationInfo(mid[0].type).category].mark}</span>
            {mid.map(relationLabel).join('・')}
          </div>
        )}
        {ends.map((e) => (
          <div key={e.key} className="elabel small nodrag nopan" data-edge={id} onClick={() => data.onPick?.(id)} style={{ transform: `translate(-50%,-50%) translate(${e.pos.x}px,${e.pos.y}px)`, borderColor: e.color }}>
            {e.text}
          </div>
        ))}
      </EdgeLabelRenderer>
    </>
  );
}

export const nodeTypes = { plush: PlushNode };
export const edgeTypes = { rel: RelEdge };
