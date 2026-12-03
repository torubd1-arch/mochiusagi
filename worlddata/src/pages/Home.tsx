import { useApp } from '../app/context';
import { href } from '../app/router';
import { Flag } from '../components/Card';

const MENU = [
  { to: '/quiz', icon: '⚖️', title: 'どっちが上？', sub: '二択クイズ・連続正解に挑戦', cls: 'm-quiz' },
  { to: '/battle/new?kind=pvp', icon: '🃏', title: '国カードバトル', sub: '2人対戦（1台で交互に）', cls: 'm-battle' },
  { to: '/battle/new?kind=cpu', icon: '🤖', title: 'CPUバトル', sub: '1人でCPUと対戦', cls: 'm-cpu' },
  { to: '/online', icon: '🌐', title: 'オンライン対戦', sub: '別々の端末で2人対戦', cls: 'm-online' },
  { to: '/zukan', icon: '📖', title: '世界データ図鑑', sub: '195か国のプロフィール', cls: 'm-zukan' },
  { to: '/ranking', icon: '🏆', title: '世界ランキング', sub: '統計ごとの順位と比較', cls: 'm-rank' },
  { to: '/collection', icon: '🗂️', title: 'コレクション', sub: '出会った国カード', cls: 'm-col' },
  { to: '/records', icon: '📊', title: 'プレイ記録', sub: 'ハイスコア・戦績', cls: 'm-rec' },
  { to: '/settings', icon: '⚙️', title: '設定', sub: '音・演出・データ管理', cls: 'm-set' },
];

const SHOWCASE = ['BRA', 'JPN', 'CIV', 'SAU', 'NZL', 'IND', 'FRA', 'MDG'];

export function Home() {
  const { data, save } = useApp();
  const inProgress = save.inProgress.battle && save.inProgress.battle.phase !== 'finished' ? save.inProgress.battle : null;
  const collected = Object.keys(save.collection).length;
  return (
    <div className="home">
      <div className="hero">
        <div className="flag-belt" aria-hidden="true">
          {[...SHOWCASE, ...SHOWCASE].map((iso, i) => <Flag key={i} iso={iso} className="belt-flag" />)}
        </div>
        <div className="globe" aria-hidden="true">🌏</div>
        <h1 className="logo">
          <span className="logo-ja">地球データバトル</span>
          <span className="logo-en">WORLD DATA BATTLE</span>
        </h1>
        <p className="catch">知れば知るほど、世界は面白い。</p>
        <p className="hero-stats">
          <b>{data.meta.countryCount}</b>か国 × <b>{data.meta.statCount}</b>種類の実データ
        </p>
      </div>
      {inProgress && (
        <a className="resume" href={href('/battle')}>
          <span>⏸ 対戦の続きがあります（{inProgress.players[0].name} vs {inProgress.players[1].name}・ラウンド{Math.min(inProgress.round + 1, 7)}）</span>
          <b>続ける ›</b>
        </a>
      )}
      <nav className="menu" aria-label="メインメニュー">
        {MENU.map((m, i) => (
          <a key={m.to} href={href(m.to)} className={`menu-item ${m.cls}`} data-testid={`menu-${i + 1}`}>
            <span className="menu-icon" aria-hidden="true">{m.icon}</span>
            <span className="menu-title">{m.title}</span>
            <span className="menu-sub">{m.sub}</span>
          </a>
        ))}
      </nav>
      <footer className="home-foot">
        <span>コレクション {collected} / {data.meta.countryCount}</span>
        <a href={href('/sources')}>データ出典・利用条件</a>
        <span>データ版 {data.meta.dataVersion}</span>
      </footer>
    </div>
  );
}
