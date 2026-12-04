import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { DataSet } from '../data/dataset';
import { defaultPlayerNames, loadSave, writeSave, type SaveData } from '../storage/save';
import { sound } from '../audio/sound';
import { getLang, setLang, type Lang } from '../i18n/lang';

interface AppCtx {
  data: DataSet;
  save: SaveData;
  update: (fn: (d: SaveData) => SaveData) => void;
  replaceSave: (d: SaveData) => void;
}

const Ctx = createContext<AppCtx | null>(null);

export function AppProvider({ data, children }: { data: DataSet; children: ReactNode }) {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const update = useCallback((fn: (d: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = fn(prev);
      writeSave(next);
      return next;
    });
  }, []);
  const replaceSave = useCallback((d: SaveData) => {
    writeSave(d);
    setSave(d);
  }, []);
  useEffect(() => {
    sound.configure(save.settings.sound, save.settings.volume);
  }, [save.settings.sound, save.settings.volume]);
  const v = useMemo(() => ({ data, save, update, replaceSave }), [data, save, update, replaceSave]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

export function useApp(): AppCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('AppProvider がありません');
  return c;
}

/** 表示言語を切り替える。プレイヤー名が既定値のままなら、新しい言語の既定値に置き換える */
export function useSwitchLang(): (l: Lang) => void {
  const { update } = useApp();
  return useCallback((l: Lang) => {
    update((d) => {
      const old = defaultPlayerNames(getLang());
      const next = defaultPlayerNames(l);
      const names = d.settings.playerNames.map((n, i) => (n === old[i] ? next[i] : n)) as [string, string];
      return { ...d, settings: { ...d.settings, playerNames: names } };
    });
    setLang(l);
  }, [update]);
}

/** 演出の強さ：scale は演出時間の倍率、mul はパーティクル数などの量の倍率 */
export function useFxLevel(): { scale: number; mul: number } {
  const { save } = useApp();
  switch (save.settings.animation) {
    case 'off': return { scale: 0, mul: 0 };
    case 'fast': return { scale: 0.4, mul: 0.25 };
    case 'standard': return { scale: 0.7, mul: 0.5 };
    default: return { scale: 1, mul: 1 };
  }
}

/** 演出の長さ（設定に応じて短縮・省略） */
export function useAnimScale(): number {
  return useFxLevel().scale;
}
