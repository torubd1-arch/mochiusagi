import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sound } from './audio/sound';
import { CONFIG } from './config';
import { Ctx, type Screen } from './app/ctx';
import type { SaveData } from './store/data';
import { localDate } from './store/progress';
import { load, save } from './store/storage';
import { Home } from './screens/Home';
import { Worlds } from './screens/Worlds';
import { Game } from './screens/Game';
import { Result, CheckDone } from './screens/Result';
import { Practice } from './screens/Practice';
import { Records } from './screens/Records';
import { Parent } from './screens/Parent';
import { Settings } from './screens/Settings';
import { Collection } from './screens/Collection';
import { Zukan } from './screens/Zukan';
import { Learn } from './screens/Learn';
import { furiState } from './furi/furi';

export function App() {
  const [initial] = useState(load);
  const [data, setData] = useState<SaveData>(initial.data);
  // ふりがなの せってい（子の 画面が 描かれる 前に きりかえる）
  furiState.on = data.settings.furigana;
  const dataRef = useRef(data);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [notice, setNotice] = useState<string | null>(initial.error);
  const [today, setToday] = useState(localDate());

  // 状態をすぐに 反映し（結果を同じ処理の中で使えるように）、保存する
  const update = useCallback((fn: (d: SaveData) => SaveData) => {
    const next = fn(dataRef.current);
    dataRef.current = next;
    setData(next);
    if (!save(next)) setNotice('きろくを ほぞん できませんでした。おうちの人に 「せってい」の バックアップを たのんでね。');
  }, []);

  const go = useCallback((s: Screen) => {
    setScreen(s);
    window.scrollTo(0, 0);
  }, []);

  // 日付が かわったら 更新
  useEffect(() => {
    const id = window.setInterval(() => setToday(localDate()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const st = data.settings;
  useEffect(() => {
    sound.setVolume(st.bgm, st.se, st.mute);
  }, [st.bgm, st.se, st.mute]);

  useEffect(() => {
    document.documentElement.classList.toggle('reduced', st.reduced);
  }, [st.reduced]);

  // BGM は ゲーム中だけ
  useEffect(() => {
    sound.bgm(screen.name === 'game' && screen.setup.mode !== 'check');
  }, [screen]);

  useEffect(() => {
    const onVis = () => (document.visibilityState === 'hidden' ? sound.suspend() : sound.resume());
    document.addEventListener('visibilitychange', onVis);
    const first = () => sound.unlock();
    window.addEventListener('pointerdown', first, { once: true });
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const fx = useCallback((ms: number) => (st.reduced ? Math.round(ms * CONFIG.FX.reducedFactor) : ms), [st.reduced]);
  const ctx = useMemo(() => ({ data, update, go, today, fx }), [data, update, go, today, fx]);

  let body: React.ReactNode;
  switch (screen.name) {
    case 'home': body = <Home />; break;
    case 'worlds': body = <Worlds />; break;
    case 'game': body = <Game key={JSON.stringify(screen.setup.questions.map((q) => q.id)) + screen.setup.courseId} setup={screen.setup} />; break;
    case 'result': body = <Result result={screen.result} setup={screen.setup} />; break;
    case 'checkDone': body = <CheckDone correct={screen.correct} total={screen.total} back={screen.back} />; break;
    case 'practice': body = <Practice tab={screen.tab} />; break;
    case 'records': body = <Records />; break;
    case 'parent': body = <Parent />; break;
    case 'settings': body = <Settings />; break;
    case 'collection': body = <Collection />; break;
    case 'zukan': body = <Zukan />; break;
    case 'learn': body = <Learn lesson={screen.lesson} />; break;
  }

  return (
    <Ctx.Provider value={ctx}>
      <div className="app">{body}</div>
      {notice && (
        <div className="notice" role="alert">
          <span>{notice}</span>
          <button type="button" className="btn small" onClick={() => setNotice(null)}>とじる</button>
        </div>
      )}
    </Ctx.Provider>
  );
}
