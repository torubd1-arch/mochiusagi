import type { ReactNode } from 'react';
import { useApp } from '../app/context';
import { href } from '../app/router';
import { Flag } from '../components/Card';

/** 対戦モード（同じ地球データバトルの対戦方式の違い）。上から優先順位順 */
const BATTLE_MODES = [
  { to: '/online', icon: '🌐', title: 'オンライン対戦', sub: '離れた友達と、別々の端末で対戦！', cls: 'mode-online', id: 'online', badge: 'イチオシ' },
  { to: '/battle/new?kind=pvp', icon: '🃏', title: 'ローカル対戦', sub: '1台の端末で2人対戦', cls: 'mode-std mode-local', id: 'local' },
  { to: '/battle/new?kind=cpu', icon: '🤖', title: 'CPU対戦', sub: '1人で挑戦、腕をみがこう！', cls: 'mode-std mode-cpu', id: 'cpu' },
];

const SHOWCASE = ['BRA', 'JPN', 'CIV', 'SAU', 'NZL', 'IND', 'FRA', 'MDG'];

export function Home() {
  const { data, save } = useApp();
  const inProgress = save.inProgress.battle && save.inProgress.battle.phase !== 'finished' ? save.inProgress.battle : null;
  const collected = Object.keys(save.collection).length;
  const { countryCount, statCount } = data.meta;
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
          <b>{countryCount}</b>か国 × <b>{statCount}</b>種類の実データ
        </p>
        <p className="hero-cta">
          <span className="hero-cta-line">世界を知り尽くせ。カードを操れ。</span>
          <strong className="hero-cta-strong">戦略で勝ち抜け！</strong>
        </p>
      </div>

      {inProgress && (
        <a className="resume" href={href('/battle')}>
          <span>⏸ 対戦の続きがあります（{inProgress.players[0].name} vs {inProgress.players[1].name}・ラウンド{Math.min(inProgress.round + 1, 7)}）</span>
          <b>続ける ›</b>
        </a>
      )}

      {/* メインゲーム：3つの対戦方式を一つのグループとして配置 */}
      <nav className="mode-group" aria-label="対戦モード">
        {BATTLE_MODES.map((m) => (
          <a key={m.id} href={href(m.to)} className={`mode-btn ${m.cls}`} data-testid={`mode-${m.id}`}>
            {m.badge && <span className="mode-badge">{m.badge}</span>}
            <span className="mode-icon" aria-hidden="true">{m.icon}</span>
            <span className="mode-text">
              <span className="mode-title">{m.title}</span>
              <span className="mode-sub">{m.sub}</span>
            </span>
          </a>
        ))}
      </nav>

      <Divider />

      {/* ミニゲーム */}
      <Section title="ミニゲーム">
        <a href={href('/quiz')} className="mini-btn" data-testid="mini-quiz">
          <span className="mini-icon" aria-hidden="true">⚖️</span>
          <span className="mini-text">
            <span className="mini-title">どっちが上？</span>
            <span className="mini-sub">二択クイズ・連続正解に挑戦</span>
          </span>
        </a>
      </Section>

      <Divider />

      {/* 世界を知る：ゲームモードとは別の、調べて知識を深めるコンテンツ */}
      <Section title="世界を知る">
        <a href={href('/zukan')} className="zukan-btn" data-testid="zukan">
          <span className="zukan-icon" aria-hidden="true">📖</span>
          <span className="zukan-text">
            <span className="zukan-title">世界データ図鑑</span>
            <span className="zukan-sub">{countryCount}か国の個性と意外な強みを発見！</span>
          </span>
        </a>
        <div className="pair-grid">
          <a href={href('/ranking')} className="pair-btn" data-testid="ranking">
            <span className="pair-icon" aria-hidden="true">🏆</span>
            <span className="pair-title">世界ランキング</span>
            <span className="pair-sub">統計ごとの順位と比較</span>
          </a>
          <a href={href('/collection')} className="pair-btn" data-testid="collection">
            <span className="pair-icon" aria-hidden="true">🗂️</span>
            <span className="pair-title">コレクション</span>
            <span className="pair-sub">出会った国カード</span>
            <span className="pair-count">{collected} / {countryCount}</span>
          </a>
        </div>
      </Section>

      <Divider />

      {/* 補助機能：控えめに最下部へ */}
      <nav className="util-row" aria-label="補助機能">
        <a href={href('/records')} className="util-btn" data-testid="records">
          <span aria-hidden="true">📊</span> プレイ記録
        </a>
        <a href={href('/settings')} className="util-btn" data-testid="settings">
          <span aria-hidden="true">⚙️</span> 設定
        </a>
      </nav>
      <footer className="home-foot">
        <a href={href('/sources')}>データ出典・利用条件</a>
        <span>データ版 {data.meta.dataVersion}</span>
      </footer>
    </div>
  );
}

function Divider() {
  return <div className="top-divider" role="separator" />;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="top-section">
      <h2 className="top-section-title">{title}</h2>
      {children}
    </section>
  );
}
