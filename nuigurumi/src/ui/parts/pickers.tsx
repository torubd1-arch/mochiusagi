// えらぶ部品（ぬいぐるみを えらぶ・しゃしんを ならべる）
import { useMemo, useRef, useState } from 'react';
import { useBlobUrl, usePhotoUrl, useVillage, friendlyError } from '../store';
import { Paw, PlushPhoto } from './common';
import { processPhoto } from '../../data/media';
import type { MediaRecord, Plush } from '../../data/types';
import { normalizeKana } from '../../logic/zukan';

/** ぬいぐるみを いくつでも えらぶ（写真の まるを タップ） */
export function PlushMultiPicker({ value, onChange, label = 'いっしょに いた子', plushies: list }: { value: string[]; onChange: (v: string[]) => void; label?: string; plushies?: Plush[] }) {
  const { plushies } = useVillage();
  const [q, setQ] = useState('');
  const all = useMemo(() => [...(list ?? plushies)].sort((a, b) => a.residentNo - b.residentNo), [list, plushies]);
  const shown = q ? all.filter((p) => normalizeKana(p.name + p.nickname).includes(normalizeKana(q))) : all;
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <fieldset className="field">
      <legend>
        {label} <span className="muted small">（{value.length}にん）</span>
      </legend>
      {all.length > 12 && <input className="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="名前で さがす" aria-label="名前で さがす" />}
      <div className="pick-grid">
        {shown.map((p) => (
          <button type="button" key={p.id} className={`pick ${value.includes(p.id) ? 'on' : ''}`} aria-pressed={value.includes(p.id)} onClick={() => toggle(p.id)}>
            <PlushPhoto plush={p} round size={56} />
            <span>{p.name}</span>
          </button>
        ))}
        {!all.length && <p className="muted">まだ ぬいぐるみが いないよ</p>}
      </div>
      {all.length > 1 && (
        <div className="btnrow left">
          <button type="button" className="btn small ghost" onClick={() => onChange(all.map((p) => p.id))}>ぜんいん</button>
          <button type="button" className="btn small ghost" onClick={() => onChange([])} disabled={!value.length}>はずす</button>
        </div>
      )}
    </fieldset>
  );
}

export interface PhotoSlot {
  id: string;
  /** まだ 保存していない しゃしん */
  pending?: MediaRecord;
}

/** しゃしんを ならべる（ふやす・はずす・1まいめに する） */
export function PhotoListEditor({ photos, onChange, onBusy, firstLabel = '1まいめ' }: { photos: PhotoSlot[]; onChange: (f: (p: PhotoSlot[]) => PhotoSlot[]) => void; onBusy?: (n: number) => void; firstLabel?: string }) {
  const { toast } = useVillage();
  const [processing, setProcessing] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    let n = files.length;
    setProcessing(n);
    onBusy?.(n);
    for (const f of Array.from(files)) {
      try {
        const m = await processPhoto(f);
        onChange((ps) => [...ps, { id: m.id, pending: m }]);
      } catch (e) {
        toast(friendlyError(e), 'error');
      }
      n--;
      setProcessing(n);
      onBusy?.(n);
    }
    if (fileRef.current) fileRef.current.value = '';
  };
  return (
    <div className="photo-edit">
      {photos.map((ph, i) => (
        <div key={ph.id} className={`photo-slot ${i === 0 ? 'main' : ''}`}>
          <SlotImage slot={ph} />
          {i === 0 ? <span className="slot-tag">{firstLabel}</span> : (
            <button type="button" className="slot-btn" onClick={() => onChange((ps) => [ps[i], ...ps.filter((_, j) => j !== i)])}>{firstLabel}に</button>
          )}
          <button type="button" className="slot-del" onClick={() => onChange((ps) => ps.filter((_, j) => j !== i))} aria-label="しゃしんを はずす">×</button>
        </div>
      ))}
      <label className="photo-add">
        <input ref={fileRef} type="file" accept="image/*" multiple onChange={(e) => addFiles(e.target.files)} data-testid="memory-photo-input" />
        <Paw />
        <span>{processing > 0 ? 'じゅんび中…' : photos.length ? 'しゃしんを ふやす' : 'しゃしんを えらぶ'}</span>
      </label>
    </div>
  );
}

export function SlotImage({ slot }: { slot: PhotoSlot }) {
  const saved = usePhotoUrl(slot.pending ? null : slot.id, true);
  const fresh = useBlobUrl(slot.pending?.thumb ?? slot.pending?.blob);
  const url = fresh ?? saved;
  return <span className="photo">{url ? <img src={url} alt="" /> : <Paw />}</span>;
}

/** 小さい まるの ならび（○○・△△ たち） */
export function Faces({ ids, max = 5, size = 34 }: { ids: string[]; max?: number; size?: number }) {
  const { byId } = useVillage();
  const list = ids.map((id) => byId.get(id)).filter((p): p is Plush => !!p);
  return (
    <span className="faces">
      {list.slice(0, max).map((p) => (
        <PlushPhoto key={p.id} plush={p} round size={size} />
      ))}
      {list.length > max && <span className="faces-more">+{list.length - max}</span>}
    </span>
  );
}
