import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { DataSet } from '../data/dataset';
import { loadSave, writeSave, type SaveData } from '../storage/save';
import { sound } from '../audio/sound';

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

/** 演出の長さ（設定に応じて短縮・省略） */
export function useAnimScale(): number {
  const { save } = useApp();
  return save.settings.animation === 'off' ? 0 : save.settings.animation === 'fast' ? 0.4 : 1;
}
