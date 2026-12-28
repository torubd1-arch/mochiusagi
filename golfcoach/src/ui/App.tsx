import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppData } from '../core/types';
import { loadData, saveData } from '../core/store';
import type { Ctx, Screen } from './common';
import { Home } from './Home';
import { Ask } from './Ask';
import { Result } from './Result';
import { History } from './History';
import { Coaches } from './Coaches';
import { CoachDetail } from './CoachDetail';
import { DataScreen } from './DataScreen';

export function App() {
  const [data, setData] = useState<AppData | null>(null);
  const [error, setError] = useState('');
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [message, setMessage] = useState('');
  const latest = useRef<AppData | null>(null);
  const timer = useRef(0);

  useEffect(() => {
    loadData().then((d) => { latest.current = d; setData(d); }, (e: Error) => setError(e.message));
  }, []);

  const toast = useCallback((m: string) => {
    setMessage(m);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(''), 5000);
  }, []);

  const change: Ctx['change'] = useCallback(async (f) => {
    try {
      const prev = latest.current!;
      const next = f(prev);
      latest.current = next;
      setData(next);
      await saveData(next).catch((e) => { latest.current = prev; setData(prev); throw new Error(`保存できませんでした（${(e as Error).message}）`); });
      return true;
    } catch (e) {
      toast((e as Error).message);
      return false;
    }
  }, [toast]);

  const go = useCallback((s: Screen) => { setScreen(s); window.scrollTo(0, 0); }, []);

  if (error) return <main><p className="warn">{error}。データは消していません。ページを読みこみ直してください。</p></main>;
  if (!data) return <main><p>読みこみ中…</p></main>;
  const ctx: Ctx = { data, go, change, toast };
  return (
    <>
      {screen.name === 'home' && <Home {...ctx} />}
      {screen.name === 'ask' && <Ask key={screen.coachId} {...ctx} coachId={screen.coachId} prefill={screen.prefill} />}
      {screen.name === 'result' && <Result {...ctx} id={screen.consultationId} />}
      {screen.name === 'history' && <History {...ctx} />}
      {screen.name === 'coaches' && <Coaches {...ctx} />}
      {screen.name === 'coach' && <CoachDetail key={screen.coachId} {...ctx} coachId={screen.coachId} />}
      {screen.name === 'data' && <DataScreen {...ctx} />}
      {message && <div className="toast" role="status">{message}</div>}
      <footer className="disclaimer">公開資料などを根拠にする個人用の AI 補助ツールです。コーチ本人の診断・公認サービスではありません。</footer>
    </>
  );
}
