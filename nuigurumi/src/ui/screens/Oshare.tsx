// おしゃれやさん：ようふく・こものの きろく。きせかえの しゃしんを プロフィールや アルバムに のせる
import { useMemo, useRef, useState } from 'react';
import { usePhotoUrl, useBlobUrl, useVillage, friendlyError } from '../store';
import { go } from '../router';
import { Confirm, Empty, MediaImage, OnePicker, PlushPhoto, Sheet, TextField, TopBar } from '../parts/common';
import { Faces, PhotoListEditor, PlushMultiPicker, type PhotoSlot } from '../parts/pickers';
import { CLOTH_TYPES, canWear, clothIcon, filterClothes } from '../../logic/closet';
import { todayFuzzy } from '../../logic/memories';
import { processPhoto } from '../../data/media';
import { newId, type Clothing, type Memory } from '../../data/types';

export function OshareScreen({ who }: { who?: string }) {
  const { clothes, plushies, byId } = useVillage();
  const [type, setType] = useState('');
  const [plushId, setPlushId] = useState(who ?? '');
  const list = useMemo(() => filterClothes(clothes, { type: type || undefined, plushId: plushId || undefined }, byId), [clothes, type, plushId, byId]);
  const types = useMemo(() => CLOTH_TYPES.filter((t) => clothes.some((c) => c.type === t)), [clothes]);
  return (
    <div className="screen oshare">
      <TopBar
        title="おしゃれやさん"
        parent=""
        right={
          <button className="iconbtn plus" onClick={() => go(`oshare/new${plushId ? `?who=${plushId}` : ''}`)} aria-label="ようふくを ふやす" data-testid="cloth-new">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        }
      />
      {clothes.length > 0 && (
        <div className="filters">
          <select value={plushId} onChange={(e) => setPlushId(e.target.value)} aria-label="だれの">
            <option value="">みんなの ようふく</option>
            {[...plushies].sort((a, b) => a.residentNo - b.residentNo).map((p) => (
              <option key={p.id} value={p.id}>{p.name}が きられる もの</option>
            ))}
          </select>
          {types.length > 1 && (
            <select value={type} onChange={(e) => setType(e.target.value)} aria-label="しゅるい">
              <option value="">しゅるい：ぜんぶ</option>
              {types.map((t) => (
                <option key={t} value={t}>{clothIcon(t)} {t}</option>
              ))}
            </select>
          )}
        </div>
      )}
      {!clothes.length ? (
        <Empty>
          <p>ぬいぐるみの ようふくや こものを きろく しよう。</p>
          <button className="btn primary" onClick={() => go('oshare/new')}>はじめの 1まいを とうろく</button>
        </Empty>
      ) : list.length ? (
        <div className="cloth-grid">
          {list.map((c) => (
            <ClothCard key={c.id} c={c} />
          ))}
        </div>
      ) : (
        <Empty>あてはまる ものは ないよ</Empty>
      )}
    </div>
  );
}

function ClothCard({ c }: { c: Clothing }) {
  const { byId } = useVillage();
  const url = usePhotoUrl(c.photoIds[0], true);
  const owner = c.ownerId ? byId.get(c.ownerId) : undefined;
  return (
    <button className="cloth-card" onClick={() => go(`oshare/${c.id}`)} data-testid="cloth-card">
      <span className="cloth-photo">{url ? <MediaImage url={url} alt="" /> : <span className="cloth-icon">{clothIcon(c.type)}</span>}</span>
      <strong>{c.name}</strong>
      <small className="muted">
        {clothIcon(c.type)} {c.type || 'こもの'}・{owner ? `${owner.name}の` : 'みんなの'}
      </small>
    </button>
  );
}

export function ClothDetail({ id }: { id: string }) {
  const { clothes, byId, deleteRecord, toast } = useVillage();
  const c = clothes.find((x) => x.id === id);
  const [idx, setIdx] = useState(0);
  const [del, setDel] = useState(false);
  const [dress, setDress] = useState(false);
  const url = usePhotoUrl(c?.photoIds[idx], false);
  if (!c) {
    return (
      <div className="screen">
        <TopBar title="おしゃれやさん" parent="oshare" />
        <Empty>見つからなかったよ</Empty>
      </div>
    );
  }
  const owner = c.ownerId ? byId.get(c.ownerId) : undefined;
  return (
    <div className="screen oshare">
      <TopBar title={c.name} parent="oshare" />
      <div className="hero">
        {c.photoIds.length ? <MediaImage url={url} alt={c.name} className="big" /> : <div className="cloth-hero-icon">{clothIcon(c.type)}</div>}
        {c.photoIds.length > 1 && (
          <div className="thumbs">
            {c.photoIds.map((ph, i) => (
              <button key={ph} className={i === idx ? 'on' : ''} onClick={() => setIdx(i)} aria-label={`しゃしん ${i + 1}`}>
                <Thumb id={ph} />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="namecard felt pink">
        <p className="mem-date">{clothIcon(c.type)} {c.type || 'こもの'}</p>
        <h2 className="pname" data-testid="cloth-name">{c.name}</h2>
        <p>
          もちぬし：
          {owner ? (
            <button className="btn link" onClick={() => go(`zukan/${owner.id}`)}>
              {owner.name}
            </button>
          ) : (
            'みんなの もの'
          )}
        </p>
      </div>
      <section className="felt mint panel">
        <h2>きられる子</h2>
        {c.wearableIds.length ? <Faces ids={c.wearableIds} max={12} size={44} /> : <p>だれでも きられるよ</p>}
      </section>
      {c.memo && (
        <section className="felt lilac panel">
          <h2>メモ</h2>
          <p className="memo">{c.memo}</p>
        </section>
      )}
      <button className="btn primary big wide" onClick={() => setDress(true)} data-testid="dress-up">📸 きせかえ しゃしんを とる</button>
      <div className="btnrow bottom">
        <button className="btn danger ghost" onClick={() => setDel(true)}>けす</button>
        <button className="btn big" onClick={() => go(`oshare/${c.id}/edit`)}>なおす</button>
      </div>
      {dress && <DressUpSheet c={c} onClose={() => setDress(false)} />}
      <Confirm
        open={del}
        title={`「${c.name}」を けしますか？`}
        okText="けす"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false);
          try {
            await deleteRecord('clothes', c.id, c.photoIds);
            toast('けしました');
            go('oshare');
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      >
        <p>しゃしん {c.photoIds.length}まいも きえます。きせかえで プロフィールや アルバムに のせた しゃしんは のこるよ。</p>
      </Confirm>
    </div>
  );
}

function Thumb({ id }: { id: string }) {
  const url = usePhotoUrl(id, true);
  return <MediaImage url={url} alt="" />;
}

/** きせかえの しゃしんを とって、プロフィール・アルバムに のせる */
function DressUpSheet({ c, onClose }: { c: Clothing; onClose: () => void }) {
  const { plushies, byId, savePlush, saveRecord, toast } = useVillage();
  const can = useMemo(() => [...plushies].filter((p) => canWear(c, p.id)).sort((a, b) => a.residentNo - b.residentNo), [plushies, c]);
  const [who, setWho] = useState(can[0]?.id ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [toProfile, setToProfile] = useState(true);
  const [toAlbum, setToAlbum] = useState(true);
  const [busy, setBusy] = useState(false);
  const preview = useBlobUrl(file);
  const ref = useRef<HTMLInputElement>(null);
  const save = async () => {
    const p = byId.get(who);
    if (!p || !file || busy || (!toProfile && !toAlbum)) return;
    setBusy(true);
    try {
      // それぞれに べつの しゃしんを 保存する（かたほうを けしても もうかたほうが のこるように）
      if (toProfile) {
        const m = await processPhoto(file);
        await savePlush({ ...p, photoIds: [...p.photoIds, m.id] }, [m]);
      }
      if (toAlbum) {
        const m = await processPhoto(file);
        const now = new Date().toISOString();
        const mem: Memory = { id: newId(), date: todayFuzzy(), title: `${p.name}の きせかえ（${c.name}）`, photoIds: [m.id], plushIds: [p.id], place: null, comment: '', eventType: 'おうちあそび', createdAt: now, updatedAt: now };
        await saveRecord('memories', mem, [m]);
      }
      toast(`${p.name}の きせかえ しゃしんを のせたよ`);
      onClose();
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open onClose={onClose} title="きせかえ しゃしん" wide>
      {can.length ? (
        <>
          <div className="hero-pick">
            {can.map((p) => (
              <button key={p.id} className={`hero-opt ${who === p.id ? 'on' : ''}`} onClick={() => setWho(p.id)} aria-pressed={who === p.id}>
                <PlushPhoto plush={p} round size={52} />
                <small>{p.name}</small>
              </button>
            ))}
          </div>
          <label className="photo-add wide">
            <input ref={ref} type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} data-testid="dress-photo" />
            {preview ? <img src={preview} alt="" className="dress-preview" /> : <span>📷 しゃしんを えらぶ・とる</span>}
          </label>
          <label className="check">
            <input type="checkbox" checked={toProfile} onChange={(e) => setToProfile(e.target.checked)} /> プロフィールの しゃしんに 足す
          </label>
          <label className="check">
            <input type="checkbox" checked={toAlbum} onChange={(e) => setToAlbum(e.target.checked)} /> 思い出アルバムに のせる
          </label>
        </>
      ) : (
        <p className="muted">きられる子が いないよ。「なおす」で きられる子を えらんでね</p>
      )}
      <div className="btnrow">
        <button className="btn" onClick={onClose}>やめる</button>
        <button className="btn primary" onClick={save} disabled={!file || !who || busy || (!toProfile && !toAlbum)} data-testid="dress-save">
          {busy ? 'ほぞん中…' : 'のせる'}
        </button>
      </div>
    </Sheet>
  );
}

export function ClothEdit({ id, who }: { id?: string; who?: string }) {
  const { clothes, plushies, byId, saveRecord, toast } = useVillage();
  const original = id ? clothes.find((c) => c.id === id) : undefined;
  const [draft, setDraft] = useState<Clothing>(
    () =>
      original ?? {
        id: newId(),
        name: '',
        type: '',
        photoIds: [],
        ownerId: who && byId.has(who) ? who : null,
        wearableIds: [],
        memo: '',
        createdAt: new Date().toISOString(),
        updatedAt: '',
      },
  );
  const [photos, setPhotos] = useState<PhotoSlot[]>(() => (original?.photoIds ?? []).map((x) => ({ id: x })));
  const [processing, setProcessing] = useState(0);
  const [busy, setBusy] = useState(false);
  if (id && !original) {
    return (
      <div className="screen">
        <TopBar title="おしゃれやさん" parent="oshare" />
        <Empty>見つからなかったよ</Empty>
      </div>
    );
  }
  const set = <K extends keyof Clothing>(k: K, v: Clothing[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const ok = draft.name.trim().length > 0;
  const save = async () => {
    if (!ok || busy) return;
    setBusy(true);
    try {
      const ids = photos.map((p) => p.id);
      const removed = (original?.photoIds ?? []).filter((x) => !ids.includes(x));
      const rec: Clothing = { ...draft, name: draft.name.trim(), memo: draft.memo.trim(), photoIds: ids, updatedAt: new Date().toISOString() };
      await saveRecord('clothes', rec, photos.filter((p) => p.pending).map((p) => p.pending!), removed);
      toast(original ? 'ほぞん しました' : 'おしゃれやさんに ならんだよ！');
      go(`oshare/${rec.id}`);
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="screen edit">
      <TopBar title={original ? 'ようふくを なおす' : 'ようふくを とうろく'} parent={original ? `oshare/${original.id}` : 'oshare'} />
      <section className="felt butter panel">
        <h2>しゃしん</h2>
        <PhotoListEditor photos={photos} onChange={setPhotos} onBusy={setProcessing} firstLabel="ひょうし" />
      </section>
      <section className="felt pink panel">
        <TextField label="名前" value={draft.name} onChange={(v) => set('name', v)} placeholder="れい：あかい ベスト" required />
        <OnePicker label="しゅるい" options={CLOTH_TYPES} value={draft.type} onChange={(v) => set('type', v)} />
      </section>
      <section className="felt mint panel">
        <div className="field">
          <label htmlFor="owner">もちぬし</label>
          <select id="owner" value={draft.ownerId ?? ''} onChange={(e) => set('ownerId', e.target.value || null)} data-testid="cloth-owner">
            <option value="">みんなの もの（かしっこ できる）</option>
            {[...plushies].sort((a, b) => a.residentNo - b.residentNo).map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
        <PlushMultiPicker label="きられる子（えらばないと だれでも）" value={draft.wearableIds} onChange={(v) => set('wearableIds', v)} />
      </section>
      <section className="felt lilac panel">
        <TextField label="メモ" value={draft.memo} onChange={(v) => set('memo', v)} multiline placeholder="どこで 手に入れた？ どんな ときに きる？" />
      </section>
      <div className="savebar">
        <button className="btn primary big" disabled={!ok || busy || processing > 0} onClick={save} data-testid="save-cloth">
          {busy ? 'ほぞん中…' : 'ほぞんする'}
        </button>
      </div>
    </div>
  );
}
