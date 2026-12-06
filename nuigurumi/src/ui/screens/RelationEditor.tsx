// 関係を作る・なおすシート
import { useMemo, useState } from 'react';
import { useVillage, friendlyError, newRelation } from '../store';
import { PlushPhoto, Sheet } from '../parts/common';
import { CATEGORY_STYLE, RELATION_TYPES, checkRelation, relationLabel, type RelationCategory } from '../../logic/relations';
import type { Relation, RelationType } from '../../data/types';

const CAT_ORDER: RelationCategory[] = ['family', 'bestFriend', 'friend', 'rival', 'other'];

export function RelationEditor({
  from: from0,
  to: to0,
  editing,
  onClose,
  onSaved,
}: {
  from: string;
  to: string;
  editing?: Relation;
  onClose: () => void;
  onSaved?: (r: Relation) => void;
}) {
  const { byId, relations, saveRelation, toast, nameOf } = useVillage();
  const [from, setFrom] = useState(editing?.from ?? from0);
  const [to, setTo] = useState(editing?.to ?? to0);
  const [type, setType] = useState<RelationType | null>(editing?.type ?? null);
  const [label, setLabel] = useState(editing?.type === 'other' ? editing.label ?? '' : '');
  const [busy, setBusy] = useState(false);
  const others = useMemo(() => relations.filter((r) => r.id !== editing?.id), [relations, editing]);
  const warnings = useMemo(() => (type ? checkRelation({ from, to, type, label: type === 'other' ? label : undefined }, others, nameOf) : []), [from, to, type, label, others, nameOf]);
  const blocked = warnings.some((w) => w.level === 'error') || !type || (type === 'other' && !label.trim());
  const A = byId.get(from);
  const B = byId.get(to);

  const save = async () => {
    if (blocked || !type || busy) return;
    setBusy(true);
    try {
      const r: Relation = editing
        ? { ...editing, from, to, type, label: type === 'other' ? label.trim() : undefined }
        : newRelation(from, to, type, 'manual', type === 'other' ? label : undefined);
      await saveRelation(r);
      onSaved?.(r);
      onClose();
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const preview = type ? relationLabel({ type, label: type === 'other' ? label || '？' : undefined }) : '？';

  return (
    <Sheet open onClose={onClose} title={editing ? 'かんけいを なおす' : 'かんけいを 作る'} wide>
      <div className="rel-preview">
        <div className="who">
          <PlushPhoto plush={A} round size={64} />
          <b>{A?.name}</b>
        </div>
        <button
          className="swap"
          onClick={() => {
            setFrom(to);
            setTo(from);
          }}
          aria-label="ぎゃくにする"
        >
          ⇄
        </button>
        <div className="who">
          <PlushPhoto plush={B} round size={64} />
          <b>{B?.name}</b>
        </div>
      </div>
      <p className="sentence" data-testid="rel-sentence">
        <b>{A?.name}</b> は <b>{B?.name}</b> の <span className="blank">{preview}</span>
      </p>
      {CAT_ORDER.map((cat) => (
        <div key={cat} className="type-group">
          <h3 style={{ color: CATEGORY_STYLE[cat].color }}>{CATEGORY_STYLE[cat].mark} {CATEGORY_STYLE[cat].name}</h3>
          <div className="chips">
            {RELATION_TYPES.filter((t) => t.category === cat).map((t) => (
              <button
                key={t.type}
                className={`chip type ${type === t.type ? 'on' : ''}`}
                style={{ ['--c' as string]: CATEGORY_STYLE[cat].color }}
                aria-pressed={type === t.type}
                onClick={() => setType(t.type)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      ))}
      {type === 'other' && (
        <div className="field">
          <label htmlFor="rel-free">かんけいの 名前</label>
          <input id="rel-free" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="れい：おとなりさん・ペンフレンド" />
        </div>
      )}
      {warnings.length > 0 && (
        <ul className="warnings">
          {warnings.map((w) => (
            <li key={w.message} className={w.level}>
              {w.level === 'error' ? '✋ ' : '⚠ '}
              {w.message}
            </li>
          ))}
          {!blocked && <li className="note">そうぞうの せかいなので、このまま ほぞん しても だいじょうぶ</li>}
        </ul>
      )}
      <div className="btnrow">
        <button className="btn" onClick={onClose}>やめる</button>
        <button className="btn primary" disabled={blocked || busy} onClick={save} data-testid="save-relation">
          ほぞんする
        </button>
      </div>
    </Sheet>
  );
}
