import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { getLang, subscribeLang, t } from './i18n/lang';
import { AppProvider } from './app/context';
import { useRoute } from './app/router';
import { Loading } from './components/Common';
import { loadDataSet, type DataSet } from './data/dataset';
import { BattlePage } from './pages/Battle';
import { BattleSetup } from './pages/BattleSetup';
import { Home } from './pages/Home';
import { CollectionPage, RecordsPage, SettingsPage, SourcesPage } from './pages/Misc';
import { OnlinePage } from './pages/Online';
import { QuizPage } from './pages/Quiz';
import { ComparePage, RankingDetail, RankingList } from './pages/Ranking';
import { CountryDetail, ZukanList } from './pages/Zukan';
import { FxPreview } from './pages/FxPreview';

export function App() {
  const [data, setData] = useState<DataSet | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    loadDataSet().then(setData, (e) => setErr(String(e?.message ?? e)));
  }, []);
  const lang = useSyncExternalStore(subscribeLang, getLang);
  // 表示名を言語に合わせた DataSet（言語を変えたら画面全体を作り直す）
  const shown = useMemo(() => data?.localized(lang) ?? null, [data, lang]);
  if (err) return <div className="page empty"><p>{t('データを読み込めませんでした。', 'Could not load the data.')}</p><p className="small">{err}</p><button type="button" className="btn" onClick={() => location.reload()}>{t('再読み込み', 'Reload')}</button></div>;
  if (!shown) return <Loading text={t('世界のデータを読み込み中…', 'Loading world data…')} />;
  return (
    <AppProvider key={lang} data={shown}>
      <Routes />
    </AppProvider>
  );
}

function Routes() {
  const r = useRoute();
  const [a, b] = r.path;
  switch (a) {
    case undefined: return <Home />;
    case 'quiz': return <QuizPage />;
    case 'battle': return b === 'new' ? <BattleSetup key={r.query.toString()} route={r} /> : <BattlePage />;
    case 'online': return <OnlinePage route={r} />;
    case 'zukan': return b ? <CountryDetail key={b} iso={b} /> : <ZukanList />;
    case 'ranking': return b ? <RankingDetail key={b} statId={b} /> : <RankingList />;
    case 'compare': return <ComparePage />;
    case 'collection': return <CollectionPage />;
    case 'records': return <RecordsPage />;
    case 'settings': return <SettingsPage />;
    case 'sources': return <SourcesPage />;
    case 'fx-preview': return <FxPreview />;
    default: return <Home />;
  }
}
