// ぬいぐるみの 声（ろくおん・きく・とりなおす・けす）。音声は この たんまつの 中だけに 保存する
import { useEffect, useRef, useState } from 'react';
import { loadPhotoUrl, useBlobUrl, useVillage, friendlyError } from '../store';
import { Confirm, Sheet } from './common';
import { VOICE_LABELS, formatDuration } from '../../logic/memories';
import { newId, type Plush, type Voice } from '../../data/types';

const MAX_MS = 60_000;

/** つかえる 録音の 形（iPhone は mp4、Chrome は webm） */
function pickMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  for (const t of ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']) {
    if (MediaRecorder.isTypeSupported?.(t)) return t;
  }
  return '';
}

export function canRecord(): boolean {
  return typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

export function VoicePanel({ plush }: { plush: Plush }) {
  const { voices, deleteRecord, toast } = useVillage();
  const mine = voices.filter((v) => v.plushId === plush.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const [rec, setRec] = useState(false);
  const [del, setDel] = useState<Voice | null>(null);
  return (
    <section className="felt peach panel">
      <h2>こえ</h2>
      {mine.length ? (
        <ul className="voice-list">
          {mine.map((v) => (
            <li key={v.id}>
              <PlayButton mediaId={v.mediaId} />
              <span className="voice-label">{v.label}</span>
              <span className="muted small">{formatDuration(v.durationMs)}</span>
              <button className="iconbtn small" onClick={() => setDel(v)} aria-label={`${v.label}を けす`}>×</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{plush.name}に なりきって、こえを ろくおん してみよう</p>
      )}
      <div className="btnrow">
        <button className="btn" onClick={() => setRec(true)} data-testid="voice-rec">🎙️ ろくおんする</button>
      </div>
      {rec && <RecorderSheet plush={plush} onClose={() => setRec(false)} />}
      <Confirm
        open={!!del}
        title="この こえを けしますか？"
        okText="けす"
        danger
        onCancel={() => setDel(null)}
        onOk={async () => {
          const v = del!;
          setDel(null);
          try {
            await deleteRecord('voices', v.id, [v.mediaId]);
            toast('こえを けしました');
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      >
        <p>「{del?.label}」の こえが きえます。もとに もどせません。</p>
      </Confirm>
    </section>
  );
}

export function PlayButton({ mediaId, label = '▶' }: { mediaId: string; label?: string }) {
  const { getMedia } = useVillage();
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => audio.current?.pause(), []);
  const toggle = async () => {
    if (playing) {
      audio.current?.pause();
      setPlaying(false);
      return;
    }
    const url = await loadPhotoUrl(getMedia, mediaId, false);
    if (!url) return;
    const a = new Audio(url);
    audio.current = a;
    a.onended = () => setPlaying(false);
    setPlaying(true);
    a.play().catch(() => setPlaying(false));
  };
  return (
    <button className={`iconbtn play ${playing ? 'on' : ''}`} onClick={toggle} aria-label={playing ? 'とめる' : 'きく'}>
      {playing ? '■' : label}
    </button>
  );
}

type RecState = 'idle' | 'asking' | 'recording' | 'done' | 'error';

function RecorderSheet({ plush, onClose }: { plush: Plush; onClose: () => void }) {
  const { saveRecord, toast } = useVillage();
  const [label, setLabel] = useState(VOICE_LABELS[0]);
  const [custom, setCustom] = useState('');
  const [state, setState] = useState<RecState>(canRecord() ? 'idle' : 'error');
  const [err, setErr] = useState(canRecord() ? '' : 'この ブラウザでは ろくおん できないよ。iPhone は Safari の さいしんばんで ためしてね');
  const [ms, setMs] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const recRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const startAt = useRef(0);
  const tickRef = useRef<number | null>(null);
  const url = useBlobUrl(blob);

  const cleanup = () => {
    if (tickRef.current) window.clearInterval(tickRef.current);
    tickRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };
  useEffect(() => () => {
    if (recRef.current?.state === 'recording') recRef.current.stop();
    cleanup();
  }, []);

  const start = async () => {
    setErr('');
    setBlob(null);
    setState('asking');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      streamRef.current = stream;
      const mime = pickMime();
      const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.onstop = () => {
        const b = new Blob(chunks, { type: mr.mimeType || mime || 'audio/mp4' });
        setMs(Date.now() - startAt.current);
        cleanup();
        if (b.size) {
          setBlob(b);
          setState('done');
        } else {
          setErr('うまく ろくおん できなかったよ。もういちど ためしてね');
          setState('error');
        }
      };
      recRef.current = mr;
      startAt.current = Date.now();
      mr.start(250);
      setMs(0);
      setState('recording');
      tickRef.current = window.setInterval(() => {
        const t = Date.now() - startAt.current;
        setMs(t);
        if (t >= MAX_MS && mr.state === 'recording') mr.stop();
      }, 200);
    } catch (e) {
      cleanup();
      const name = (e as Error)?.name;
      setErr(
        name === 'NotAllowedError' || name === 'SecurityError'
          ? 'マイクが つかえないよ。せっていで このページの マイクを「ゆるす」に してね'
          : name === 'NotFoundError'
            ? 'マイクが 見つからないよ'
            : 'ろくおんを はじめられなかったよ',
      );
      setState('error');
    }
  };
  const stop = () => {
    if (recRef.current?.state === 'recording') recRef.current.stop();
  };

  const save = async () => {
    if (!blob || busy) return;
    setBusy(true);
    try {
      const mediaId = newId();
      const now = new Date().toISOString();
      const v: Voice = { id: newId(), plushId: plush.id, label: (label === 'じゆうメッセージ' && custom.trim()) || label, mediaId, durationMs: ms, createdAt: now };
      await saveRecord('voices', v, [{ id: mediaId, kind: 'audio', mime: blob.type || 'audio/mp4', blob, createdAt: now }]);
      toast(`${plush.name}の こえを ほぞん したよ`);
      onClose();
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={() => state !== 'recording' && onClose()} title={`${plush.name}の こえ`}>
      <div className="chips">
        {VOICE_LABELS.map((l) => (
          <button key={l} className={`chip ${label === l ? 'on' : ''}`} aria-pressed={label === l} onClick={() => setLabel(l)} disabled={state === 'recording'}>
            {l}
          </button>
        ))}
      </div>
      {label === 'じゆうメッセージ' && <input className="wide-input" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="なまえ（れい：おうえんの ことば）" maxLength={20} />}
      <div className={`rec-box ${state}`}>
        {state === 'recording' ? (
          <>
            <span className="rec-dot" aria-hidden="true" />
            <b className="rec-time">{formatDuration(ms)}</b>
            <span className="muted small">さいだい 1ぷん</span>
            <button className="btn danger big" onClick={stop} data-testid="voice-stop">■ とめる</button>
          </>
        ) : state === 'done' && url ? (
          <>
            <audio src={url} controls preload="auto" />
            <span className="muted small">{formatDuration(ms)}</span>
            <div className="btnrow">
              <button className="btn" onClick={start}>とりなおす</button>
              <button className="btn primary" onClick={save} disabled={busy} data-testid="voice-save">ほぞんする</button>
            </div>
          </>
        ) : (
          <>
            <button className="btn primary big rec-btn" onClick={start} disabled={state === 'asking' || (state === 'error' && !canRecord())} data-testid="voice-start">
              🎙️ {state === 'asking' ? 'じゅんび中…' : 'ろくおん スタート'}
            </button>
            <p className="muted small">はじめての ときは マイクを つかって いいか きかれるよ。こえは この たんまつの 中だけに ほぞんされます。</p>
          </>
        )}
        {err && <p className="warn">{err}</p>}
      </div>
    </Sheet>
  );
}
