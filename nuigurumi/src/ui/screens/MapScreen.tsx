// なかよしマップ（相関図）
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ReactFlow, ReactFlowProvider, Background, useNodesState, useReactFlow, type NodeMouseHandler, type EdgeMouseHandler, type OnNodeDrag } from '@xyflow/react';
import '@xyflow/react/dist/base.css';
import { useVillage, friendlyError } from '../store';
import { go } from '../router';
import { Confirm, PlushPhoto, Sheet, TopBar } from '../parts/common';
import { HeartOverlay } from '../parts/celebrate';
import { RelationEditor } from './RelationEditor';
import { edgeTypes, nodeTypes, toCenter, toTopLeft, type PlushNodeType, type RelEdgeType } from '../mapEdges';
import { renderMapImage, saveFile } from '../mapImage';
import { forceLayout, familyLayout, type Point } from '../../logic/layout';
import { CATEGORY_STYLE, checkAll, describeRelation, pairKey, relationInfo, type RelationCategory } from '../../logic/relations';
import { allGroups } from '../../logic/zukan';
import type { Relation } from '../../data/types';

type Mode = 'all' | 'family' | 'friends' | 'focus' | 'group';
const MODE_LABEL: Record<Mode, string> = { all: 'ぜんいん', family: '家けいず', friends: '友だち', focus: 'この子 中心', group: 'グループ' };
const ALL_CATS: RelationCategory[] = ['family', 'bestFriend', 'friend', 'rival', 'other'];

export function MapScreen({ focus, connect }: { focus?: string; connect?: string }) {
  return (
    <ReactFlowProvider>
      <MapInner initialFocus={focus} initialConnect={connect} />
    </ReactFlowProvider>
  );
}

function MapInner({ initialFocus, initialConnect }: { initialFocus?: string; initialConnect?: string }) {
  const { plushies, relations, byId, settings, patchSettings, nameOf, deleteRelation, toast, getMedia } = useVillage();
  const rf = useReactFlow();
  const [mode, setMode] = useState<Mode>(initialFocus ? 'focus' : 'all');
  const [focusId, setFocusId] = useState<string>(initialFocus ?? plushies[0]?.id ?? '');
  const [depth, setDepth] = useState(1);
  const [group, setGroup] = useState('');
  const [cats, setCats] = useState<Set<RelationCategory>>(new Set(ALL_CATS));
  const [connecting, setConnecting] = useState<boolean>(!!initialConnect);
  const [picked, setPicked] = useState<string | null>(initialConnect ?? null);
  const [newPair, setNewPair] = useState<[string, string] | null>(null);
  const [editRel, setEditRel] = useState<Relation | null>(null);
  const [pairSheet, setPairSheet] = useState<string | null>(null);
  const [nodeSheet, setNodeSheet] = useState<string | null>(null);
  const [delRel, setDelRel] = useState<Relation | null>(null);
  const [showFilter, setShowFilter] = useState(false);
  const [showWarn, setShowWarn] = useState(false);
  const [hearts, setHearts] = useState<Relation | null>(null);
  const [saving, setSaving] = useState(false);
  const groups = useMemo(() => allGroups(plushies), [plushies]);
  const effectiveGroup = group || groups[0] || '';

  // 表示する子と関係
  const { ids, rels, note } = useMemo(() => {
    const byCat = (r: Relation) => cats.has(relationInfo(r.type).category);
    if (mode === 'family' || mode === 'friends') {
      const want: RelationCategory[] = mode === 'family' ? ['family'] : ['friend', 'bestFriend'];
      const rs = relations.filter((r) => want.includes(relationInfo(r.type).category));
      const set = new Set(rs.flatMap((r) => [r.from, r.to]));
      const list = plushies.filter((p) => set.has(p.id)).map((p) => p.id);
      const missing = plushies.length - list.length;
      return { ids: list, rels: rs, note: missing > 0 ? `${mode === 'family' ? '家ぞく' : '友だち'}の いない ${missing}にんは 出ていないよ` : '' };
    }
    if (mode === 'focus') {
      if (!byId.has(focusId)) return { ids: [], rels: [], note: '' };
      const set = new Set([focusId]);
      let frontier = [focusId];
      const visible = relations.filter(byCat);
      for (let d = 0; d < depth; d++) {
        const next: string[] = [];
        for (const r of visible) {
          for (const [x, y] of [[r.from, r.to], [r.to, r.from]]) {
            if (frontier.includes(x) && !set.has(y)) {
              set.add(y);
              next.push(y);
            }
          }
        }
        frontier = next;
      }
      return { ids: [...set], rels: visible.filter((r) => set.has(r.from) && set.has(r.to)), note: set.size === 1 ? 'まだ かんけいが ないよ。「かんけいを 作る」で つなげよう' : '' };
    }
    if (mode === 'group') {
      const list = plushies.filter((p) => p.groups.includes(effectiveGroup)).map((p) => p.id);
      const set = new Set(list);
      return { ids: list, rels: relations.filter(byCat).filter((r) => set.has(r.from) && set.has(r.to)), note: groups.length ? '' : 'グループが まだ ないよ。ずかんの「なおす」で グループを 作れるよ' };
    }
    return { ids: plushies.map((p) => p.id), rels: relations.filter(byCat), note: '' };
  }, [mode, relations, plushies, byId, focusId, depth, cats, effectiveGroup, groups.length]);

  const posKey = mode === 'focus' ? `focus:${focusId}` : mode === 'group' ? `group:${effectiveGroup}` : mode;
  const saved = useMemo(() => settings.mapPositions[posKey] ?? {}, [settings.mapPositions, posKey]);

  // 位置：保存した位置を守り、ないものだけ自動で決める
  const centers = useMemo<Record<string, Point>>(() => {
    if (!ids.length) return {};
    const fixed: Record<string, Point> = {};
    for (const id of ids) if (saved[id]) fixed[id] = saved[id];
    if (mode === 'family') return { ...familyLayout(ids, rels), ...fixed };
    if (mode === 'focus' && !fixed[focusId] && Object.keys(fixed).length === 0) fixed[focusId] = { x: 0, y: 0 };
    // 画面が縦長なら、相関図も縦長に回して大きく見せる
    return forceLayout(ids, rels, { fixed, portrait: window.innerHeight > window.innerWidth });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids.join(','), rels.map((r) => r.id).join(','), saved, mode, focusId]);

  const computedNodes = useMemo<PlushNodeType[]>(
    () =>
      ids.map((id) => ({
        id,
        type: 'plush',
        position: toTopLeft(centers[id] ?? { x: 0, y: 0 }),
        data: { plush: byId.get(id)!, picked: picked === id, dim: false, center: mode === 'focus' && id === focusId },
      })),
    [ids, centers, byId, picked, mode, focusId],
  );
  const [nodes, setNodes, onNodesChange] = useNodesState<PlushNodeType>(computedNodes);
  useEffect(() => setNodes(computedNodes), [computedNodes, setNodes]);

  const openPair = useCallback((k: string) => setPairSheet(k), []);
  const edges = useMemo<RelEdgeType[]>(() => {
    const m = new Map<string, Relation[]>();
    for (const r of rels) m.set(pairKey(r.from, r.to), [...(m.get(pairKey(r.from, r.to)) ?? []), r]);
    return [...m.entries()].map(([k, rs]) => ({ id: k, source: rs[0].from, target: rs[0].to, type: 'rel', data: { rels: rs, byId, onPick: openPair } }));
  }, [rels, byId, openPair]);

  // 表示が変わったら全体が見えるように
  const fitKey = `${posKey}|${ids.length}`;
  const lastFit = useRef('');
  useEffect(() => {
    if (lastFit.current === fitKey) return;
    lastFit.current = fitKey;
    const t = setTimeout(() => rf.fitView({ padding: 0.18, duration: 300, maxZoom: 1.2 }), 60);
    return () => clearTimeout(t);
  }, [fitKey, rf]);

  const onNodeClick: NodeMouseHandler<PlushNodeType> = (_, node) => {
    if (connecting) {
      if (!picked) setPicked(node.id);
      else if (picked === node.id) setPicked(null);
      else {
        setNewPair([picked, node.id]);
      }
      return;
    }
    setNodeSheet(node.id);
  };
  const onEdgeClick: EdgeMouseHandler<RelEdgeType> = (_, edge) => setPairSheet(edge.id);

  const onNodeDragStop: OnNodeDrag<PlushNodeType> = (_, __, moved) => {
    const all = rf.getNodes();
    const pos: Record<string, Point> = {};
    for (const n of all) pos[n.id] = toCenter(n.position);
    for (const n of moved) pos[n.id] = toCenter(n.position);
    void patchSettings({ mapPositions: { ...settings.mapPositions, [posKey]: pos } });
  };

  const relayout = () => {
    const next = { ...settings.mapPositions };
    delete next[posKey];
    void patchSettings({ mapPositions: next });
    lastFit.current = '';
    toast('ならべ なおしたよ');
  };

  const exportImage = async () => {
    if (!ids.length || saving) return;
    setSaving(true);
    try {
      const cur: Record<string, Point> = {};
      for (const n of rf.getNodes()) cur[n.id] = toCenter(n.position);
      const urls = new Map<string, string>();
      const blob = await renderMapImage({
        centers: cur,
        relations: rels,
        byId,
        title: `${settings.villageName} なかよしマップ`,
        subtitle: `${MODE_LABEL[mode]}${mode === 'focus' ? `（${nameOf(focusId)}）` : mode === 'group' ? `（${effectiveGroup}）` : ''}　${new Date().toLocaleDateString('ja-JP')}`,
        photoUrl: async (p) => {
          if (!p.mainPhotoId) return null;
          const m = await getMedia(p.mainPhotoId);
          if (!m) return null;
          const u = URL.createObjectURL(m.blob);
          urls.set(p.id, u);
          return u;
        },
      });
      for (const u of urls.values()) URL.revokeObjectURL(u);
      const r = await saveFile(blob, `nakayoshi-map-${Date.now()}.png`);
      if (r === 'downloaded') toast('がぞうを ほぞん したよ');
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setSaving(false);
    }
  };

  const warnings = useMemo(() => checkAll(relations, nameOf).filter((w) => w.level === 'warn'), [relations, nameOf]);
  const pairRels = pairSheet ? relations.filter((r) => pairKey(r.from, r.to) === pairSheet) : [];

  return (
    <div className="screen mapscreen">
      <TopBar
        title="なかよしマップ"
        parent=""
        right={
          <button className="iconbtn" onClick={() => go('map/suggest')} aria-label="おまかせ ていあん" title="おまかせ ていあん">
            ✨
          </button>
        }
      />
      <div className="modebar chips scroll" role="group" aria-label="見かた">
        {(Object.keys(MODE_LABEL) as Mode[]).map((m) => (
          <button key={m} className={`chip ${mode === m ? 'on' : ''}`} aria-pressed={mode === m} onClick={() => setMode(m)}>
            {MODE_LABEL[m]}
          </button>
        ))}
      </div>
      {(mode === 'focus' || mode === 'group') && (
        <div className="subbar">
          {mode === 'focus' && (
            <>
              <select value={focusId} onChange={(e) => setFocusId(e.target.value)} aria-label="まん中の子">
                {plushies.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <div className="seg small">
                {[1, 2].map((d) => (
                  <button key={d} className={depth === d ? 'on' : ''} onClick={() => setDepth(d)}>
                    {d === 1 ? 'となりまで' : 'もう1つ先まで'}
                  </button>
                ))}
              </div>
            </>
          )}
          {mode === 'group' && groups.length > 0 && (
            <select value={effectiveGroup} onChange={(e) => setGroup(e.target.value)} aria-label="グループ">
              {groups.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          )}
        </div>
      )}

      {connecting && (
        <div className="connect-banner" role="status">
          <span>{picked ? `${nameOf(picked)} と つなげる子を タップしてね` : 'つなげたい 1人目を タップしてね'}</span>
          <button className="btn small" onClick={() => { setConnecting(false); setPicked(null); }}>やめる</button>
        </div>
      )}
      <div className="flow-wrap" data-testid="map">
        {plushies.length === 0 ? (
          <div className="empty">
            <p>まだ だれも いないよ</p>
            <button className="btn primary" onClick={() => go('zukan/new')}>なかまを むかえる</button>
          </div>
        ) : (
          <ReactFlow<PlushNodeType, RelEdgeType>
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodesChange={onNodesChange}
            onNodeClick={onNodeClick}
            onEdgeClick={onEdgeClick}
            onNodeDragStop={onNodeDragStop}
            nodesConnectable={false}
            elementsSelectable={false}
            minZoom={0.15}
            maxZoom={2.5}
            fitView
            fitViewOptions={{ padding: 0.18, maxZoom: 1.2 }}
            proOptions={{ hideAttribution: true }}
            zoomOnDoubleClick={false}
          >
            <Background color="#f1d9c6" gap={28} size={2.4} />
          </ReactFlow>
        )}
        {note && <p className="map-note">{note}</p>}
        {warnings.length > 0 && !connecting && (
          <button className="warn-badge" onClick={() => setShowWarn(true)}>⚠ ちゅうい {warnings.length}</button>
        )}
      </div>

      <div className="legend" aria-label="線の色">
        {ALL_CATS.map((c) => (
          <span key={c} className={`legend-item ${cats.has(c) ? '' : 'off'}`}>
            <i style={{ background: CATEGORY_STYLE[c].color }} />
            {CATEGORY_STYLE[c].name}
          </span>
        ))}
      </div>
      <div className="mapbar">
        <button className={`tool ${connecting ? 'on' : ''}`} onClick={() => { setConnecting(!connecting); setPicked(null); }} data-testid="connect-btn">
          <span aria-hidden="true">🔗</span>かんけいを作る
        </button>
        <button className="tool" onClick={() => rf.fitView({ padding: 0.18, duration: 300, maxZoom: 1.2 })}>
          <span aria-hidden="true">🔍</span>ぜんたい
        </button>
        <button className="tool" onClick={relayout}>
          <span aria-hidden="true">🔄</span>ならべなおす
        </button>
        <button className="tool" onClick={() => setShowFilter(true)} disabled={mode === 'family' || mode === 'friends'}>
          <span aria-hidden="true">🎚</span>しぼりこみ
        </button>
        <button className="tool" onClick={exportImage} disabled={saving || !ids.length}>
          <span aria-hidden="true">📷</span>{saving ? '作っています' : 'がぞうほぞん'}
        </button>
      </div>

      <Sheet open={showFilter} onClose={() => setShowFilter(false)} title="見せる かんけい">
        <div className="chips">
          {ALL_CATS.map((c) => (
            <button
              key={c}
              className={`chip type ${cats.has(c) ? 'on' : ''}`}
              style={{ ['--c' as string]: CATEGORY_STYLE[c].color }}
              aria-pressed={cats.has(c)}
              onClick={() => {
                const n = new Set(cats);
                if (n.has(c)) n.delete(c);
                else n.add(c);
                setCats(n);
              }}
            >
              {CATEGORY_STYLE[c].mark} {CATEGORY_STYLE[c].name}
            </button>
          ))}
        </div>
        <div className="btnrow">
          <button className="btn" onClick={() => setCats(new Set(ALL_CATS))}>ぜんぶ</button>
          <button className="btn primary" onClick={() => setShowFilter(false)}>とじる</button>
        </div>
      </Sheet>

      <Sheet open={showWarn} onClose={() => setShowWarn(false)} title="ちょっと ふしぎな ところ">
        <ul className="warnings">
          {warnings.map((w) => (
            <li key={w.message} className="warn">⚠ {w.message}</li>
          ))}
        </ul>
        <p className="muted">そうぞうの せかいなので、このままでも だいじょうぶ。なおしたいときは 線を タップしてね。</p>
      </Sheet>

      {nodeSheet && byId.get(nodeSheet) && (
        <Sheet open onClose={() => setNodeSheet(null)}>
          <div className="node-sheet">
            <PlushPhoto plush={byId.get(nodeSheet)} round size={96} />
            <h2>{byId.get(nodeSheet)!.name}</h2>
            <p className="muted">かんけい {relations.filter((r) => r.from === nodeSheet || r.to === nodeSheet).length}こ</p>
          </div>
          <div className="btnrow wrap">
            <button className="btn" onClick={() => go(`zukan/${nodeSheet}`)}>くわしく 見る</button>
            <button className="btn" onClick={() => { setMode('focus'); setFocusId(nodeSheet); setNodeSheet(null); }}>この子を まん中に</button>
            <button className="btn primary" onClick={() => { setConnecting(true); setPicked(nodeSheet); setNodeSheet(null); }}>かんけいを 作る</button>
          </div>
        </Sheet>
      )}

      {pairSheet && pairRels.length > 0 && (
        <Sheet open onClose={() => setPairSheet(null)} title="この 2人の かんけい">
          <ul className="pair-list">
            {pairRels.map((r) => (
              <li key={r.id}>
                <span className="dot" style={{ background: CATEGORY_STYLE[relationInfo(r.type).category].color }} />
                <span className="pair-text">{describeRelation(r, nameOf)}</span>
                <button className="btn small" onClick={() => { setEditRel(r); setPairSheet(null); }}>なおす</button>
                <button className="btn small danger ghost" onClick={() => setDelRel(r)}>けす</button>
              </li>
            ))}
          </ul>
          <div className="btnrow">
            <button className="btn primary" onClick={() => { setNewPair([pairRels[0].from, pairRels[0].to]); setPairSheet(null); }}>ほかの かんけいも たす</button>
          </div>
        </Sheet>
      )}

      {newPair && (
        <RelationEditor
          from={newPair[0]}
          to={newPair[1]}
          onClose={() => {
            setNewPair(null);
            setPicked(null);
            setConnecting(false);
          }}
          onSaved={(r) => {
            if (r.type === 'bestFriend') setHearts(r);
            else toast('かんけいを 作ったよ');
          }}
        />
      )}
      {editRel && <RelationEditor from={editRel.from} to={editRel.to} editing={editRel} onClose={() => setEditRel(null)} onSaved={(r) => r.type === 'bestFriend' && editRel.type !== 'bestFriend' && setHearts(r)} />}
      <Confirm
        open={!!delRel}
        title="この かんけいを けしますか？"
        okText="けす"
        danger
        onCancel={() => setDelRel(null)}
        onOk={async () => {
          const r = delRel!;
          setDelRel(null);
          try {
            await deleteRelation(r.id);
            if (pairRels.length <= 1) setPairSheet(null);
            toast('けしました');
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      >
        {delRel && <p>{describeRelation(delRel, nameOf)}</p>}
      </Confirm>
      {hearts && <HeartOverlay a={byId.get(hearts.from)} b={byId.get(hearts.to)} label={`${nameOf(hearts.from)} と ${nameOf(hearts.to)} が 親友に なったよ！`} onClose={() => setHearts(null)} />}
    </div>
  );
}
