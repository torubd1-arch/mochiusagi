// 思い出アルバム（一覧・くわしく・書く）
import { lazy, Suspense, useMemo, useState } from 'react';
import { usePhotoUrl, useVillage, friendlyError } from '../store';
import { go } from '../router';
import { Confirm, Empty, FuzzyDateInput, MediaImage, OnePicker, TextField, TopBar } from '../parts/common';
import { Faces, PhotoListEditor, PlushMultiPicker, type PhotoSlot } from '../parts/pickers';
import { EVENT_TYPES, eventIcon, filterMemories, hasLocation, memoryYears, sortMemories, todayFuzzy } from '../../logic/memories';
import { formatFuzzy, isValidFuzzy, precisionOf } from '../../logic/fuzzyDate';
import { newId, type Memory, type Place } from '../../data/types';

const PlacePicker = lazy(() => import('../map/PlacePicker'));

/** アルバムと れきしの 切りかえ */
export function AlbumTabs({ on }: { on: 'album' | 'rekishi' }) {
  return (
    <div className="seg tabs" role="tablist">
      <button role="tab" aria-selected={on === 'album'} className={on === 'album' ? 'on' : ''} onClick={() => go('album')}>📷 アルバム</button>
      <button role="tab" aria-selected={on === 'rekishi'} className={on === 'rekishi' ? 'on' : ''} onClick={() => go('rekishi')}>📜 村の れきし</button>
    </div>
  );
}

export function AlbumScreen({ plushId }: { plushId?: string }) {
  const { memories, plushies } = useVillage();
  const [who, setWho] = useState(plushId ?? '');
  const [type, setType] = useState('');
  const [year, setYear] = useState(0);
  const years = useMemo(() => memoryYears(memories), [memories]);
  const types = useMemo(() => [...new Set(memories.map((m) => m.eventType).filter(Boolean))], [memories]);
  const list = useMemo(() => sortMemories(filterMemories(memories, { plushId: who || undefined, eventType: type || undefined, year: year || undefined })), [memories, who, type, year]);

  return (
    <div className="screen album">
      <TopBar
        title="思い出アルバム"
        parent=""
        right={
          <button className="iconbtn plus" onClick={() => go(`album/new${who ? `?with=${who}` : ''}`)} aria-label="思い出を 書く" data-testid="memory-new">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        }
      />
      <AlbumTabs on="album" />
      {memories.length > 0 && (
        <div className="filters">
          <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="ぬいぐるみ">
            <option value="">だれでも</option>
            {[...plushies].sort((a, b) => a.residentNo - b.residentNo).map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          {types.length > 1 && (
            <select value={type} onChange={(e) => setType(e.target.value)} aria-label="しゅるい">
              <option value="">しゅるい：ぜんぶ</option>
              {types.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          )}
          {years.length > 1 && (
            <select value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="年">
              <option value={0}>いつでも</option>
              {years.map((y) => (
                <option key={y} value={y}>{y}年</option>
              ))}
            </select>
          )}
        </div>
      )}
      {!memories.length ? (
        <Empty>
          <p>ぬいぐるみとの 思い出を のこそう。</p>
          <p className="muted">おでかけ・おたんじょう日・おうちあそび… しゃしんが なくても 書けるよ</p>
          <button className="btn primary" onClick={() => go('album/new')}>はじめての 思い出を 書く</button>
        </Empty>
      ) : list.length ? (
        <div className="mem-grid">
          {list.map((m) => (
            <MemoryCard key={m.id} m={m} />
          ))}
        </div>
      ) : (
        <Empty>あてはまる 思い出は ないよ</Empty>
      )}
    </div>
  );
}

export function MemoryCard({ m }: { m: Memory }) {
  const url = usePhotoUrl(m.photoIds[0], true);
  return (
    <button className="mem-card" onClick={() => go(`album/${m.id}`)} data-testid="memory-card">
      <MediaImage url={url} alt="" className="mem-photo" />
      {m.photoIds.length > 1 && <span className="mem-count">{m.photoIds.length}まい</span>}
      <span className="mem-body">
        <span className="mem-date">{eventIcon(m.eventType)} {formatFuzzy(m.date)}</span>
        <strong className="mem-title">{m.title}</strong>
        {hasLocation(m) && <span className="mem-place">📍 {m.place.name || 'ばしょ'}</span>}
        <Faces ids={m.plushIds} max={4} size={26} />
      </span>
    </button>
  );
}

export function MemoryDetail({ id }: { id: string }) {
  const { memories, byId, deleteRecord, toast } = useVillage();
  const m = memories.find((x) => x.id === id);
  const [idx, setIdx] = useState(0);
  const [del, setDel] = useState(false);
  const url = usePhotoUrl(m?.photoIds[idx], false);
  if (!m) {
    return (
      <div className="screen">
        <TopBar title="思い出" parent="album" />
        <Empty>この 思い出は 見つからなかったよ</Empty>
      </div>
    );
  }
  return (
    <div className="screen memory">
      <TopBar title="思い出" parent="album" />
      {m.photoIds.length > 0 && (
        <div className="hero">
          <MediaImage url={url} alt={m.title} className="big" />
          {m.photoIds.length > 1 && (
            <div className="thumbs">
              {m.photoIds.map((ph, i) => (
                <button key={ph} className={i === idx ? 'on' : ''} onClick={() => setIdx(i)} aria-label={`しゃしん ${i + 1}`}>
                  <Thumb id={ph} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="namecard felt butter">
        <p className="mem-date">
          {eventIcon(m.eventType)} {m.eventType || '思い出'}・{formatFuzzy(m.date)}
          {precisionOf(m.date) !== 'day' && precisionOf(m.date) !== 'unknown' && <span className="muted small">（日にちは だいたい）</span>}
        </p>
        <h2 className="pname" data-testid="memory-title">{m.title}</h2>
        {m.place?.name && (
          <p className="mem-place">
            📍 {m.place.name}
            {hasLocation(m) && (
              <button className="btn small link" onClick={() => go(`odekake?focus=${m.id}`)}>
                地図で 見る
              </button>
            )}
          </p>
        )}
      </div>
      {m.comment && (
        <section className="felt lilac panel">
          <h2>ひとこと</h2>
          <p className="memo">{m.comment}</p>
        </section>
      )}
      <section className="felt pink panel">
        <h2>いっしょに いた子</h2>
        {m.plushIds.length ? (
          <div className="recent-row">
            {m.plushIds.map((pid) => {
              const p = byId.get(pid);
              return p ? (
                <button key={pid} onClick={() => go(`zukan/${pid}`)}>
                  <Faces ids={[pid]} size={60} />
                  <span>{p.name}</span>
                </button>
              ) : null;
            })}
          </div>
        ) : (
          <p className="muted">まだ えらんでいないよ</p>
        )}
      </section>
      <div className="btnrow bottom">
        <button className="btn danger ghost" onClick={() => setDel(true)}>けす</button>
        <button className="btn primary big" onClick={() => go(`album/${id}/edit`)}>なおす</button>
      </div>
      <Confirm
        open={del}
        title="この 思い出を けしますか？"
        okText="けす"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false);
          try {
            await deleteRecord('memories', m.id, m.photoIds);
            toast('思い出を けしました');
            go('album');
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      >
        <p>しゃしん {m.photoIds.length}まいも いっしょに きえます。もとに もどせません。</p>
        <p className="muted">ぬいぐるみの プロフィールは そのまま のこります。</p>
      </Confirm>
    </div>
  );
}

function Thumb({ id }: { id: string }) {
  const url = usePhotoUrl(id, true);
  return <MediaImage url={url} alt="" />;
}

export function MemoryEdit({ id, withIds }: { id?: string; withIds?: string[] }) {
  const { memories, byId, saveRecord, toast } = useVillage();
  const original = id ? memories.find((m) => m.id === id) : undefined;
  const [draft, setDraft] = useState<Memory>(
    () =>
      original ?? {
        id: newId(),
        date: todayFuzzy(),
        title: '',
        photoIds: [],
        plushIds: (withIds ?? []).filter((x) => byId.has(x)),
        place: null,
        comment: '',
        eventType: '',
        createdAt: new Date().toISOString(),
        updatedAt: '',
      },
  );
  const [photos, setPhotos] = useState<PhotoSlot[]>(() => (original?.photoIds ?? []).map((x) => ({ id: x })));
  const [processing, setProcessing] = useState(0);
  const [busy, setBusy] = useState(false);
  const [leave, setLeave] = useState(false);
  const [picker, setPicker] = useState(false);

  if (id && !original) {
    return (
      <div className="screen">
        <TopBar title="思い出" parent="album" />
        <Empty>この 思い出は 見つからなかったよ</Empty>
      </div>
    );
  }
  const set = <K extends keyof Memory>(k: K, v: Memory[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const parent = original ? `album/${original.id}` : 'album';
  const dirty = JSON.stringify(draft) !== JSON.stringify(original ?? null) && (!!original || !!draft.title || photos.length > 0 || !!draft.comment);
  const ok = draft.title.trim().length > 0 && isValidFuzzy(draft.date);
  const setPlace = (p: Place | null) => set('place', p && (p.name.trim() || p.lat !== undefined) ? p : null);

  const save = async () => {
    if (!ok || busy) return;
    setBusy(true);
    try {
      const ids = photos.map((p) => p.id);
      const removed = (original?.photoIds ?? []).filter((x) => !ids.includes(x));
      const rec: Memory = { ...draft, title: draft.title.trim(), comment: draft.comment.trim(), photoIds: ids, updatedAt: new Date().toISOString() };
      await saveRecord('memories', rec, photos.filter((p) => p.pending).map((p) => p.pending!), removed);
      toast(original ? 'ほぞん しました' : '思い出が ふえたよ！');
      go(`album/${rec.id}`);
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen edit">
      <TopBar title={original ? '思い出を なおす' : '思い出を 書く'} onBack={() => (dirty ? setLeave(true) : go(parent))} />
      <section className="felt pink panel">
        <TextField label="タイトル" value={draft.title} onChange={(v) => set('title', v)} placeholder="れい：うみに 行ったよ" required />
        <FuzzyDateInput label="いつ？" value={draft.date} onChange={(v) => set('date', v)} />
        <OnePicker label="しゅるい" options={EVENT_TYPES} value={draft.eventType} onChange={(v) => set('eventType', v)} />
      </section>
      <section className="felt butter panel">
        <h2>しゃしん</h2>
        <PhotoListEditor photos={photos} onChange={setPhotos} onBusy={setProcessing} firstLabel="ひょうし" />
      </section>
      <section className="felt mint panel">
        <PlushMultiPicker value={draft.plushIds} onChange={(v) => set('plushIds', v)} />
      </section>
      <section className="felt sky panel">
        <TextField label="ばしょ" value={draft.place?.name ?? ''} onChange={(v) => setPlace({ ...(draft.place ?? {}), name: v })} placeholder="れい：どうぶつえん・おばあちゃんの家" />
        <div className="place-row">
          {draft.place?.lat !== undefined ? <span className="pin-set">📍 地図に しるしを つけたよ</span> : <span className="muted small">地図に しるしを つけると、おでかけマップに のるよ</span>}
          <button type="button" className="btn small" onClick={() => setPicker(true)} data-testid="pick-place">
            {draft.place?.lat !== undefined ? 'しるしを なおす' : '地図で えらぶ'}
          </button>
          {draft.place?.lat !== undefined && (
            <button type="button" className="btn small ghost" onClick={() => setPlace({ name: draft.place?.name ?? '' })}>
              はずす
            </button>
          )}
        </div>
      </section>
      <section className="felt lilac panel">
        <TextField label="ひとこと" value={draft.comment} onChange={(v) => set('comment', v)} multiline placeholder="どんな ことが あった？" />
      </section>
      <div className="savebar">
        <button className="btn primary big" disabled={!ok || busy || processing > 0} onClick={save} data-testid="save-memory">
          {busy ? 'ほぞん中…' : 'ほぞんする'}
        </button>
      </div>
      {picker && (
        <Suspense fallback={null}>
          <PlacePicker
            initial={draft.place}
            onClose={() => setPicker(false)}
            onPick={(lat, lng) => {
              setPlace({ name: draft.place?.name ?? '', lat, lng });
              setPicker(false);
            }}
          />
        </Suspense>
      )}
      <Confirm open={leave} title="書いたことを すてますか？" okText="すてる" danger onCancel={() => setLeave(false)} onOk={() => go(parent)}>
        <p>まだ ほぞん していないよ。</p>
      </Confirm>
    </div>
  );
}
