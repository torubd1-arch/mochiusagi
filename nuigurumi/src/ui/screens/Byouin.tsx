// びょういん・びよういん：おふろ・ブラッシング・しゅうりなどの おせわを カルテに きろく
import { useMemo, useState } from 'react';
import { usePhotoUrl, useVillage, friendlyError } from '../store';
import { go } from '../router';
import { Confirm, Empty, FuzzyDateInput, MediaImage, OnePicker, PlushPhoto, TextField, TopBar } from '../parts/common';
import { Faces, PhotoListEditor, PlushMultiPicker, type PhotoSlot } from '../parts/pickers';
import { CARE_KINDS, careIcon, sortCare, suggestNext, upcomingCare } from '../../logic/care';
import { formatFuzzy, isValidFuzzy } from '../../logic/fuzzyDate';
import { todayFuzzy } from '../../logic/memories';
import { newId, type CareLog } from '../../data/types';

function whenText(days: number): string {
  if (days < 0) return `${-days}日 すぎてるよ`;
  if (days === 0) return '今日！';
  if (days === 1) return 'あした';
  return `あと${days}日`;
}

export function ByouinScreen({ who }: { who?: string }) {
  const { careLogs, plushies, byId } = useVillage();
  const [plushId, setPlushId] = useState(who ?? '');
  const today = useMemo(() => new Date(), []);
  const next = useMemo(() => upcomingCare(careLogs, today).filter((n) => !plushId || n.log.plushIds.includes(plushId)).slice(0, 6), [careLogs, today, plushId]);
  const list = useMemo(() => sortCare(careLogs.filter((c) => !plushId || c.plushIds.includes(plushId))), [careLogs, plushId]);
  const patient = plushId ? byId.get(plushId) : undefined;
  return (
    <div className="screen byouin">
      <TopBar
        title="びょういん"
        parent=""
        right={
          <button className="iconbtn plus" onClick={() => go(`byouin/new${plushId ? `?who=${plushId}` : ''}`)} aria-label="おせわを 書く" data-testid="care-new">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        }
      />
      <div className="patient-row" role="group" aria-label="だれの カルテ">
        <button className={`hero-opt ${!plushId ? 'on' : ''}`} onClick={() => setPlushId('')} aria-pressed={!plushId}>
          <span className="dice">🏥</span>
          <small>みんな</small>
        </button>
        {[...plushies].sort((a, b) => a.residentNo - b.residentNo).map((p) => (
          <button key={p.id} className={`hero-opt ${plushId === p.id ? 'on' : ''}`} onClick={() => setPlushId(p.id)} aria-pressed={plushId === p.id} data-testid="patient">
            <PlushPhoto plush={p} round size={48} />
            <small>{p.name}</small>
          </button>
        ))}
      </div>

      {next.length > 0 && (
        <section className="felt peach panel">
          <h2>📅 つぎの おせわ</h2>
          <ul className="mini-list">
            {next.map((n) => (
              <li key={n.log.id}>
                <button onClick={() => go(`byouin/new?who=${n.log.plushIds.join(',')}&kind=${encodeURIComponent(n.log.kind)}`)}>
                  <Faces ids={n.log.plushIds} max={3} size={36} />
                  <span>{careIcon(n.log.kind)} {n.log.kind}</span>
                  <b className={`days ${n.days < 0 ? 'late' : ''}`}>{whenText(n.days)}</b>
                </button>
              </li>
            ))}
          </ul>
          <p className="muted small">タップすると、おせわした きろくを 書けるよ</p>
        </section>
      )}

      <section className="karte">
        <header className="karte-head">
          <span className="karte-cross">✚</span>
          <h2>{patient ? `${patient.name}の カルテ` : 'みんなの カルテ'}</h2>
          {patient && <PlushPhoto plush={patient} round size={54} />}
        </header>
        {list.length ? (
          <ol className="karte-list">
            {list.map((c) => (
              <CareRow key={c.id} c={c} />
            ))}
          </ol>
        ) : (
          <Empty>
            <p>おふろ・ブラッシング・しゅうり… おせわを きろく しよう</p>
            <button className="btn primary" onClick={() => go(`byouin/new${plushId ? `?who=${plushId}` : ''}`)}>はじめの きろくを 書く</button>
          </Empty>
        )}
      </section>
    </div>
  );
}

function CareRow({ c }: { c: CareLog }) {
  const url = usePhotoUrl(c.photoIds[0], true);
  return (
    <li>
      <button className="karte-row" onClick={() => go(`byouin/${c.id}/edit`)} data-testid="care-row">
        <span className="karte-date">{formatFuzzy(c.date)}</span>
        <span className="karte-kind">{careIcon(c.kind)} {c.kind || 'おせわ'}</span>
        <Faces ids={c.plushIds} max={4} size={28} />
        {c.comment && <span className="karte-note">{c.comment}</span>}
        {url && <MediaImage url={url} alt="" className="karte-photo" />}
        {c.nextDate && <span className="karte-next">つぎ：{c.nextDate.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$2月$3日')}</span>}
      </button>
    </li>
  );
}

export function CareEdit({ id, who, kind }: { id?: string; who?: string; kind?: string }) {
  const { careLogs, byId, saveRecord, deleteRecord, toast } = useVillage();
  const original = id ? careLogs.find((c) => c.id === id) : undefined;
  const [draft, setDraft] = useState<CareLog>(
    () =>
      original ?? {
        id: newId(),
        date: todayFuzzy(),
        kind: kind ?? '',
        plushIds: (who ?? '').split(',').filter((x) => byId.has(x)),
        photoIds: [],
        comment: '',
        nextDate: kind ? suggestNext(kind, new Date()) : null,
        createdAt: new Date().toISOString(),
        updatedAt: '',
      },
  );
  const [photos, setPhotos] = useState<PhotoSlot[]>(() => (original?.photoIds ?? []).map((x) => ({ id: x })));
  const [processing, setProcessing] = useState(0);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(false);
  if (id && !original) {
    return (
      <div className="screen">
        <TopBar title="びょういん" parent="byouin" />
        <Empty>見つからなかったよ</Empty>
      </div>
    );
  }
  const set = <K extends keyof CareLog>(k: K, v: CareLog[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const ok = draft.plushIds.length > 0 && isValidFuzzy(draft.date) && !!draft.kind;
  const save = async () => {
    if (!ok || busy) return;
    setBusy(true);
    try {
      const ids = photos.map((p) => p.id);
      const removed = (original?.photoIds ?? []).filter((x) => !ids.includes(x));
      await saveRecord('careLogs', { ...draft, comment: draft.comment.trim(), photoIds: ids, updatedAt: new Date().toISOString() }, photos.filter((p) => p.pending).map((p) => p.pending!), removed);
      toast(original ? 'ほぞん しました' : 'カルテに 書いたよ');
      go(`byouin${draft.plushIds.length === 1 ? `?who=${draft.plushIds[0]}` : ''}`);
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  const sug = draft.kind ? suggestNext(draft.kind, new Date()) : null;
  return (
    <div className="screen edit">
      <TopBar title={original ? 'カルテを なおす' : 'おせわを 書く'} parent="byouin" />
      <section className="felt peach panel">
        <OnePicker label="なにを した？" options={CARE_KINDS.map((k) => k.name)} value={draft.kind} onChange={(v) => setDraft((d) => ({ ...d, kind: v, nextDate: d.nextDate ?? suggestNext(v, new Date()) }))} />
        <FuzzyDateInput label="いつ？" value={draft.date} onChange={(v) => set('date', v)} />
      </section>
      <section className="felt mint panel">
        <PlushMultiPicker label="おせわ した子" value={draft.plushIds} onChange={(v) => set('plushIds', v)} />
      </section>
      <section className="felt butter panel">
        <h2>しゃしん</h2>
        <PhotoListEditor photos={photos} onChange={setPhotos} onBusy={setProcessing} />
      </section>
      <section className="felt lilac panel">
        <TextField label="ようす・メモ" value={draft.comment} onChange={(v) => set('comment', v)} multiline placeholder="れい：うでの ほつれを ぬった。がまん できて えらかった" />
      </section>
      <section className="felt sky panel">
        <div className="field">
          <label htmlFor="next">つぎの おせわの 日（なくても いいよ）</label>
          <input id="next" type="date" value={draft.nextDate ?? ''} onChange={(e) => set('nextDate', e.target.value || null)} data-testid="care-next" />
        </div>
        <div className="btnrow">
          {sug && sug !== draft.nextDate && (
            <button className="btn small" onClick={() => set('nextDate', sug)}>
              おすすめの 日に する
            </button>
          )}
          {draft.nextDate && (
            <button className="btn small ghost" onClick={() => set('nextDate', null)}>
              よていを なしに
            </button>
          )}
        </div>
      </section>
      <div className="savebar">
        {original && (
          <button className="btn danger ghost" onClick={() => setDel(true)}>
            けす
          </button>
        )}
        <button className="btn primary big" disabled={!ok || busy || processing > 0} onClick={save} data-testid="save-care">
          {busy ? 'ほぞん中…' : 'ほぞんする'}
        </button>
      </div>
      {!ok && <p className="hint center">「なにを した？」と「おせわ した子」を えらんでね</p>}
      <Confirm
        open={del}
        title="この きろくを けしますか？"
        okText="けす"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false);
          try {
            await deleteRecord('careLogs', draft.id, original?.photoIds ?? []);
            toast('けしました');
            go('byouin');
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      >
        <p>しゃしんも いっしょに きえます。</p>
      </Confirm>
    </div>
  );
}
