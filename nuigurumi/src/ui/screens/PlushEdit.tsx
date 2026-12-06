// ぬいぐるみの とうろく・へんしゅう
import { useMemo, useRef, useState } from 'react';
import { useBlobUrl, usePhotoUrl, useVillage, friendlyError } from '../store';
import { go } from '../router';
import { ChipPicker, Confirm, FuzzyDateInput, OnePicker, Paw, TextField, TopBar } from '../parts/common';
import { WelcomeOverlay } from '../parts/celebrate';
import { blankPlush, newId, type MediaRecord, type Plush } from '../../data/types';
import { processPhoto } from '../../data/media';
import { isValidFuzzy } from '../../logic/fuzzyDate';
import { DISLIKES, FOODS, GENDERS, GROUP_SUGGESTIONS, HOBBIES, JOBS, LIKES, PERSONALITIES, SKILLS, SPECIES, WELCOME_METHODS } from '../../logic/options';
import { allGroups } from '../../logic/zukan';

interface PhotoSlot {
  id: string;
  /** まだ保存していない写真 */
  pending?: MediaRecord;
}

export function PlushEdit({ id }: { id?: string }) {
  const { byId, plushies, savePlush, settings, toast } = useVillage();
  const original = id ? byId.get(id) : undefined;
  const [draft, setDraft] = useState<Plush>(
    () => original ?? { ...blankPlush(), id: newId(), residentNo: 0, createdAt: new Date().toISOString(), updatedAt: '' },
  );
  const [photos, setPhotos] = useState<PhotoSlot[]>(() => (original ? [original.mainPhotoId, ...original.photoIds].filter((x): x is string => !!x).map((x) => ({ id: x })) : []));
  const [busy, setBusy] = useState(false);
  const [processing, setProcessing] = useState(0);
  const [welcome, setWelcome] = useState<Plush | null>(null);
  const [leave, setLeave] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({ basic: !!original, character: !!original });
  const fileRef = useRef<HTMLInputElement>(null);
  const groupOptions = useMemo(() => [...new Set([...allGroups(plushies), ...GROUP_SUGGESTIONS])], [plushies]);

  if (id && !original) {
    return (
      <div className="screen">
        <TopBar title="なおす" parent="zukan" />
        <p className="empty">この子は 見つからなかったよ</p>
      </div>
    );
  }

  const set = <K extends keyof Plush>(k: K, v: Plush[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const setCh = <K extends keyof Plush['character']>(k: K, v: Plush['character'][K]) => setDraft((d) => ({ ...d, character: { ...d.character, [k]: v } }));

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setProcessing(files.length);
    for (const f of Array.from(files)) {
      try {
        const m = await processPhoto(f);
        setPhotos((ps) => [...ps, { id: m.id, pending: m }]);
      } catch (e) {
        toast(friendlyError(e), 'error');
      }
      setProcessing((n) => n - 1);
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const dirty = JSON.stringify(draft) !== JSON.stringify(original ?? null) || photos.some((p) => p.pending);
  const nameOk = draft.name.trim().length > 0;
  const datesOk = isValidFuzzy(draft.birthday) && isValidFuzzy(draft.welcomeDate);

  const save = async () => {
    if (!nameOk || !datesOk || busy) return;
    setBusy(true);
    try {
      const ids = photos.map((p) => p.id);
      const before = original ? [original.mainPhotoId, ...original.photoIds].filter((x): x is string => !!x) : [];
      const removed = before.filter((x) => !ids.includes(x));
      const toSave: Plush = {
        ...draft,
        name: draft.name.trim(),
        nickname: draft.nickname.trim(),
        mainPhotoId: ids[0] ?? null,
        photoIds: ids.slice(1),
        customFields: draft.customFields.filter((f) => f.label.trim() || f.value.trim()),
      };
      const saved = await savePlush(
        toSave,
        photos.filter((p) => p.pending).map((p) => p.pending!),
        removed,
      );
      if (!original) setWelcome(saved);
      else {
        toast('ほぞん しました');
        go(`zukan/${saved.id}`);
      }
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggle = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const parent = original ? `zukan/${original.id}` : 'zukan';

  return (
    <div className="screen edit">
      <TopBar title={original ? 'なおす' : 'なかまを むかえる'} onBack={() => (dirty ? setLeave(true) : go(parent))} />

      <section className="felt butter panel">
        <h2>しゃしん</h2>
        <div className="photo-edit">
          {photos.map((ph, i) => (
            <div key={ph.id} className={`photo-slot ${i === 0 ? 'main' : ''}`}>
              <SlotImage slot={ph} />
              {i === 0 ? <span className="slot-tag">メイン</span> : (
                <button className="slot-btn" onClick={() => setPhotos((ps) => [ps[i], ...ps.filter((_, j) => j !== i)])}>メインに</button>
              )}
              <button className="slot-del" onClick={() => setPhotos((ps) => ps.filter((_, j) => j !== i))} aria-label="しゃしんを はずす">×</button>
            </div>
          ))}
          <label className="photo-add">
            <input ref={fileRef} type="file" accept="image/*" multiple onChange={(e) => addFiles(e.target.files)} data-testid="photo-input" />
            <Paw />
            <span>{processing > 0 ? 'じゅんび中…' : photos.length ? 'しゃしんを ふやす' : 'しゃしんを えらぶ'}</span>
          </label>
        </div>
        <p className="hint">1まいめが メインの しゃしんに なるよ</p>
      </section>

      <section className="felt pink panel">
        <TextField label="名前" value={draft.name} onChange={(v) => set('name', v)} placeholder="れい：くまきち" required />
        <TextField label="ニックネーム" value={draft.nickname} onChange={(v) => set('nickname', v)} placeholder="れい：くまっち" />
        <OnePicker label="しゅるい" options={SPECIES.slice(0, 12)} value={draft.species} onChange={(v) => set('species', v)} />
        {!nameOk && <p className="hint">名前だけ 入れれば むかえられるよ</p>}
      </section>

      <Fold title="もっと くわしく（おむかえ・たんじょう日）" open={!!open.basic} onToggle={() => toggle('basic')} color="mint">
        <FuzzyDateInput label="たんじょう日（せっていの たんじょう日）" value={draft.birthday} onChange={(v) => set('birthday', v)} allowNoYear />
        <FuzzyDateInput label="おむかえした日（おうちに 来た日）" value={draft.welcomeDate} onChange={(v) => set('welcomeDate', v)} />
        <TextField label="おむかえした ばしょ" value={draft.welcomePlace} onChange={(v) => set('welcomePlace', v)} placeholder="お店・りょこう先 など" />
        <OnePicker label="おむかえの しかた" options={WELCOME_METHODS} value={draft.welcomeMethod} onChange={(v) => set('welcomeMethod', v)} />
        <TextField label="メーカー" value={draft.maker} onChange={(v) => set('maker', v)} />
        <TextField label="大きさ" value={draft.size} onChange={(v) => set('size', v)} placeholder="れい：30cm・手のひら" />
        <ChipPicker label="グループ" options={groupOptions} value={draft.groups} onChange={(v) => set('groups', v)} />
        <TextField label="メモ" value={draft.memo} onChange={(v) => set('memo', v)} multiline />
      </Fold>

      <Fold title="キャラクター（せいかく・すきなもの）" open={!!open.character} onToggle={() => toggle('character')} color="sky">
        <OnePicker label="せいべつ" options={GENDERS} value={draft.character.gender} onChange={(v) => setCh('gender', v)} />
        <TextField label="年れい" value={draft.character.age} onChange={(v) => setCh('age', v)} placeholder="れい：5さい・ひみつ" />
        <ChipPicker label="せいかく" options={PERSONALITIES} value={draft.character.personality} onChange={(v) => setCh('personality', v)} />
        <ChipPicker label="すきな 食べもの" options={FOODS} value={draft.character.likeFoods} onChange={(v) => setCh('likeFoods', v)} />
        <ChipPicker label="にがてな 食べもの" options={FOODS} value={draft.character.dislikeFoods} onChange={(v) => setCh('dislikeFoods', v)} />
        <ChipPicker label="すきなこと" options={LIKES} value={draft.character.likes} onChange={(v) => setCh('likes', v)} />
        <ChipPicker label="にがてなこと" options={DISLIKES} value={draft.character.dislikes} onChange={(v) => setCh('dislikes', v)} />
        <ChipPicker label="とくいなこと" options={SKILLS} value={draft.character.skills} onChange={(v) => setCh('skills', v)} />
        <ChipPicker label="しゅみ" options={HOBBIES} value={draft.character.hobbies} onChange={(v) => setCh('hobbies', v)} />
        <TextField label="口ぐせ" value={draft.character.catchphrase} onChange={(v) => setCh('catchphrase', v)} placeholder="れい：おなか すいたクマ！" />
        <TextField label="しょうらいの ゆめ" value={draft.character.dream} onChange={(v) => setCh('dream', v)} />
        <OnePicker label="おしごと・やくわり" options={JOBS.slice(0, 10)} value={draft.character.job} onChange={(v) => setCh('job', v)} />
        <TextField label="チャームポイント" value={draft.character.charmPoint} onChange={(v) => setCh('charmPoint', v)} />
        <TextField label="ひみつ" value={draft.character.secret} onChange={(v) => setCh('secret', v)} />
        <TextField label="じゆうせってい" value={draft.character.free} onChange={(v) => setCh('free', v)} multiline />
      </Fold>

      <Fold title="じぶんで 作る こうもく" open={!!open.custom} onToggle={() => toggle('custom')} color="lilac">
        {draft.customFields.map((f, i) => (
          <div key={i} className="custom-row">
            <input value={f.label} placeholder="こうもくの 名前" aria-label="こうもくの 名前" onChange={(e) => set('customFields', draft.customFields.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
            <input value={f.value} placeholder="なかみ" aria-label="なかみ" onChange={(e) => set('customFields', draft.customFields.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
            <button className="iconbtn small" onClick={() => set('customFields', draft.customFields.filter((_, j) => j !== i))} aria-label="けす">×</button>
          </div>
        ))}
        <button className="btn small" onClick={() => set('customFields', [...draft.customFields, { label: '', value: '' }])}>＋ こうもくを ふやす</button>
      </Fold>

      <div className="savebar">
        <button className="btn primary big" disabled={!nameOk || !datesOk || busy || processing > 0} onClick={save} data-testid="save-plush">
          {busy ? 'ほぞん中…' : original ? 'ほぞんする' : `${settings.villageName}に むかえる`}
        </button>
      </div>

      <Confirm open={leave} title="書いたことを すてますか？" okText="すてる" danger onCancel={() => setLeave(false)} onOk={() => go(parent)}>
        <p>まだ ほぞん していないよ。</p>
      </Confirm>
      {welcome && (
        <WelcomeOverlay
          plush={welcome}
          villageName={settings.villageName}
          onClose={() => {
            const w = welcome;
            setWelcome(null);
            go(`zukan/${w.id}`);
          }}
        />
      )}
    </div>
  );
}

function Fold({ title, open, onToggle, color, children }: { title: string; open: boolean; onToggle: () => void; color: string; children: React.ReactNode }) {
  return (
    <section className={`felt ${color} panel fold ${open ? 'open' : ''}`}>
      <button className="fold-head" onClick={onToggle} aria-expanded={open}>
        <span>{title}</span>
        <span className="fold-mark" aria-hidden="true">{open ? '－' : '＋'}</span>
      </button>
      {open && <div className="fold-body">{children}</div>}
    </section>
  );
}

function SlotImage({ slot }: { slot: PhotoSlot }) {
  const saved = usePhotoUrl(slot.pending ? null : slot.id, true);
  const fresh = useBlobUrl(slot.pending?.thumb ?? slot.pending?.blob);
  const url = fresh ?? saved;
  return <span className="photo">{url ? <img src={url} alt="" /> : <Paw />}</span>;
}
