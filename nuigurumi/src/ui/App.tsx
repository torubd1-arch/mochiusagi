// 画面の切りかえ
import { useEffect } from 'react';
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
  else if (a === 'zukan') screen = <PlushDetail id={b} />;
  else if (a === 'map' && b === 'suggest') screen = <SuggestScreen />;
  else if (a === 'map') screen = <MapScreen key={query.toString()} focus={query.get('focus') ?? undefined} connect={query.get('connect') ?? undefined} />;
  else if (a === 'settings') screen = <SettingsScreen />;
  else if (a === 'f') screen = <ComingSoon k={b ?? ''} />;
  else screen = <VillageScreen />;

  return (
    <>
      <SketchFilter />
      <main key={key} className="page">{screen}</main>
      <Toasts />
    </>
  );
}
