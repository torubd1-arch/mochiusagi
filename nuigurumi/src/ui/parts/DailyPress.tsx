// まい日の 新聞を 作る（アプリを ひらいた 日だけ。ひらいて いない 日は 作らない）
import { useEffect, useRef, useState } from 'react';
import { useVillage } from '../store';
import { makePaper, needsDailyPaper, nextPaperNo } from '../../logic/newspaper';
import { dayString } from '../../logic/random';

/** アプリを ひらいた 日に 1ごう 作る（ひらかなかった 日の ぶんは 作らない） */
export function DailyPress() {
  const { ready, plushies, relations, memories, careLogs, clothes, stories, papers, settings, saveRecord } = useVillage();
  const [day, setDay] = useState(() => dayString(new Date()));
  const busy = useRef(false);
  useEffect(() => {
    // 日づけが かわったら（よるに ひらきっぱなし など）
    const on = () => document.visibilityState === 'visible' && setDay(dayString(new Date()));
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  useEffect(() => {
    if (!ready || busy.current || !plushies.length || !needsDailyPaper(papers, day)) return;
    busy.current = true;
    const paper = makePaper({ plushies, relations, memories, careLogs, clothes, stories }, { day, no: nextPaperNo(papers), name: settings.paperName, special: false });
    saveRecord('papers', paper)
      .catch(() => undefined)
      .finally(() => {
        busy.current = false;
      });
  }, [ready, day, plushies, relations, memories, careLogs, clothes, stories, papers, settings.paperName, saveRecord]);
  return null;
}
