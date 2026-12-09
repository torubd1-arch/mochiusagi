// 画面の切りかえ
import { lazy, Suspense, useEffect } from 'react';
import { useRoute } from './router';
import { useVillage } from './store';
import { SketchFilter } from './parts/facilities';
import { Toasts } from './parts/common';
import { VillageScreen } from './screens/Village';
import { ZukanScreen } from './screens/Zukan';
import { PlushDetail } from './screens/PlushDetail';
import { PlushEdit } from './screens/PlushEdit';
import { MapScreen } from './screens/MapScreen';
import { SuggestScreen } from './screens/Suggest';
import { SettingsScreen } from './screens/Settings';
import { ComingSoon } from './screens/ComingSoon';
import { IdCardScreen } from './screens/IdCard';
import { OiwaiScreen } from './screens/Oiwai';
import { AlbumScreen, MemoryDetail, MemoryEdit } from './screens/Album';
import { RekishiScreen } from './screens/Rekishi';
import { AsobiScreen, RouletteScreen } from './screens/Asobi';
import { QuizScreen } from './screens/Quiz';

import { DailyPress } from './parts/DailyPress';

// 地図・フェーズ3の しせつは ひらいたときに 読む（さいしょの 読みこみを かるく）
const OdekakeScreen = lazy(() => import('./map/Odekake'));
const ShinbunScreen = lazy(() => import('./screens/Shinbun').then((m) => ({ default: m.ShinbunScreen })));
const MonogatariScreen = lazy(() => import('./screens/Monogatari').then((m) => ({ default: m.MonogatariScreen })));
const StoryMaker = lazy(() => import('./screens/Monogatari').then((m) => ({ default: m.StoryMaker })));
const StoryView = lazy(() => import('./screens/Monogatari').then((m) => ({ default: m.StoryView })));
const StoryEdit = lazy(() => import('./screens/Monogatari').then((m) => ({ default: m.StoryEdit })));
const OuchiScreen = lazy(() => import('./screens/Ouchi').then((m) => ({ default: m.OuchiScreen })));
const RoomScreen = lazy(() => import('./screens/Ouchi').then((m) => ({ default: m.RoomScreen })));
const OshareScreen = lazy(() => import('./screens/Oshare').then((m) => ({ default: m.OshareScreen })));
const ClothDetail = lazy(() => import('./screens/Oshare').then((m) => ({ default: m.ClothDetail })));
const ClothEdit = lazy(() => import('./screens/Oshare').then((m) => ({ default: m.ClothEdit })));
const ByouinScreen = lazy(() => import('./screens/Byouin').then((m) => ({ default: m.ByouinScreen })));
const CareEdit = lazy(() => import('./screens/Byouin').then((m) => ({ default: m.CareEdit })));
const BookScreen = lazy(() => import('./screens/Book').then((m) => ({ default: m.BookScreen })));

export function App() {
  const { ready, fatal } = useVillage();
  const { parts, query } = useRoute();
  const key = parts.join('/');

  useEffect(() => {
    document.body.dataset.screen = parts[0] ?? 'village';
  }, [parts]);

  if (fatal) {
    return (
      <div className="fatal">
        <h1>ぬいぐるみ村</h1>
        <p>{fatal}</p>
      </div>
    );
  }
  if (!ready) {
    return (
      <div className="loading" aria-busy="true">
        <span className="loading-dot" />
        <p>村へ むかっています…</p>
      </div>
    );
  }

  let screen;
  const [a, b, c] = parts;
  if (!a) screen = <VillageScreen />;
  else if (a === 'zukan' && !b) screen = <ZukanScreen />;
  else if (a === 'zukan' && b === 'new') screen = <PlushEdit key="new" />;
  else if (a === 'zukan' && c === 'edit') screen = <PlushEdit key={b} id={b} />;
  else if (a === 'zukan' && c === 'card') screen = <IdCardScreen id={b} />;
  else if (a === 'zukan') screen = <PlushDetail id={b} />;
  else if (a === 'map' && b === 'suggest') screen = <SuggestScreen />;
  else if (a === 'map') screen = <MapScreen key={query.toString()} focus={query.get('focus') ?? undefined} connect={query.get('connect') ?? undefined} />;
  else if (a === 'settings') screen = <SettingsScreen />;
  else if (a === 'oiwai') screen = <OiwaiScreen cardFor={query.get('card') ?? undefined} cardKind={query.get('kind') ?? undefined} />;
  else if (a === 'album' && !b) screen = <AlbumScreen plushId={query.get('who') ?? undefined} />;
  else if (a === 'album' && b === 'new') screen = <MemoryEdit key="new" withIds={query.get('with')?.split(',')} />;
  else if (a === 'album' && c === 'edit') screen = <MemoryEdit key={b} id={b} />;
  else if (a === 'album') screen = <MemoryDetail id={b} />;
  else if (a === 'odekake') screen = <OdekakeScreen focus={query.get('focus') ?? undefined} />;
  else if (a === 'rekishi') screen = <RekishiScreen />;
  else if (a === 'asobi' && b === 'roulette') screen = <RouletteScreen />;
  else if (a === 'asobi' && b === 'quiz') screen = <QuizScreen />;
  else if (a === 'asobi') screen = <AsobiScreen />;
  else if (a === 'shinbun') screen = <ShinbunScreen id={b} />;
  else if (a === 'monogatari' && !b) screen = <MonogatariScreen />;
  else if (a === 'monogatari' && b === 'new') screen = <StoryMaker heroId={query.get('hero') ?? undefined} />;
  else if (a === 'monogatari' && c === 'edit') screen = <StoryEdit key={b} id={b} />;
  else if (a === 'monogatari') screen = <StoryView id={b} />;
  else if (a === 'ouchi' && !b) screen = <OuchiScreen />;
  else if (a === 'ouchi') screen = <RoomScreen key={b} id={b} />;
  else if (a === 'oshare' && !b) screen = <OshareScreen who={query.get('who') ?? undefined} />;
  else if (a === 'oshare' && b === 'new') screen = <ClothEdit key="new" who={query.get('who') ?? undefined} />;
  else if (a === 'oshare' && c === 'edit') screen = <ClothEdit key={b} id={b} />;
  else if (a === 'oshare') screen = <ClothDetail id={b} />;
  else if (a === 'byouin' && !b) screen = <ByouinScreen who={query.get('who') ?? undefined} />;
  else if (a === 'byouin' && b === 'new') screen = <CareEdit key="new" who={query.get('who') ?? undefined} kind={query.get('kind') ?? undefined} />;
  else if (a === 'byouin' && c === 'edit') screen = <CareEdit key={b} id={b} />;
  else if (a === 'book') screen = <BookScreen />;
  else if (a === 'f') screen = <ComingSoon k={b ?? ''} />;
  else screen = <VillageScreen />;

  return (
    <>
      <SketchFilter />
      <main key={key + '?' + query.toString()} className="page">
        <Suspense fallback={<div className="loading"><span className="loading-dot" /><p>じゅんび中…</p></div>}>{screen}</Suspense>
      </main>
      <DailyPress />
      <Toasts />
    </>
  );
}
