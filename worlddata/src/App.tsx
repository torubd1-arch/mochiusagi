import { useEffect, useState } from 'react';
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
  if (err) return <div className="page empty"><p>データを読み込めませんでした。</p><p className="small">{err}</p><button type="button" className="btn" onClick={() => location.reload()}>再読み込み</button></div>;
  if (!data) return <Loading text="世界のデータを読み込み中…" />;
  return (
    <AppProvider data={data}>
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
