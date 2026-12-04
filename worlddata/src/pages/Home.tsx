import type { ReactNode } from 'react';
import { useApp, useSwitchLang } from '../app/context';
import { href } from '../app/router';
import { Flag } from '../components/Card';
import { getLang, t } from '../i18n/lang';

/** 対戦モード（同じ地球データバトルの対戦方式の違い）。上から優先順位順 */
const battleModes = () => [
  { to: '/online', icon: '🌐', title: t('オンライン対戦', 'Online Battle'), sub: t('離れた友達と、別々の端末で対戦！', 'Battle friends far away, each on their own device!'), cls: 'mode-online', id: 'online', badge: t('イチオシ', 'Top pick') },
  { to: '/battle/new?kind=pvp', icon: '🃏', title: t('ローカル対戦', 'Local Battle'), sub: t('1台の端末で2人対戦', 'Two players on one device'), cls: 'mode-std mode-local', id: 'local' },
  { to: '/battle/new?kind=cpu', icon: '🤖', title: t('CPU対戦', 'VS CPU'), sub: t('1人で挑戦、腕をみがこう！', 'Play solo and sharpen your skills!'), cls: 'mode-std mode-cpu', id: 'cpu' },
];

const SHOWCASE = ['BRA', 'JPN', 'CIV', 'SAU', 'NZL', 'IND', 'FRA', 'MDG'];

export function Home() {
  const { data, save } = useApp();
  const switchLang = useSwitchLang();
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
          {getLang() === 'ja' ? (
            <>
              <span className="logo-ja">地球データバトル</span>
              <span className="logo-en">WORLD DATA BATTLE</span>
            </>
          ) : <span className="logo-ja">WORLD DATA BATTLE</span>}
        </h1>
        <p className="catch">{t('知れば知るほど、世界は面白い。', 'The more you know, the more fascinating the world gets.')}</p>
        <p className="hero-stats">
          {getLang() === 'ja'
            ? <><b>{countryCount}</b>か国 × <b>{statCount}</b>種類の実データ</>
            : <><b>{countryCount}</b> countries × <b>{statCount}</b> real-world stats</>}
        </p>
        <p className="hero-cta">
          <span className="hero-cta-line">{t('世界を知り尽くせ。カードを操れ。', 'Master the world. Command your cards.')}</span>
          <strong className="hero-cta-strong">{t('戦略で勝ち抜け！', 'Win with strategy!')}</strong>
        </p>
      </div>

      {inProgress && (
        <a className="resume" href={href('/battle')}>
          <span>{t('⏸ 対戦の続きがあります', '⏸ Battle in progress')}{t('（', ' (')}{inProgress.players[0].name} vs {inProgress.players[1].name}{t('・ラウンド', ', round ')}{Math.min(inProgress.round + 1, 7)}{t('）', ')')}</span>
          <b>{t('続ける ›', 'Resume ›')}</b>
        </a>
      )}

      {/* メインゲーム：3つの対戦方式を一つのグループとして配置 */}
      <nav className="mode-group" aria-label={t('対戦モード', 'Battle modes')}>
        {battleModes().map((m) => (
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
      <Section title={t('ミニゲーム', 'Mini game')}>
        <a href={href('/quiz')} className="mini-btn" data-testid="mini-quiz">
          <span className="mini-icon" aria-hidden="true">⚖️</span>
          <span className="mini-text">
            <span className="mini-title">{t('どっちが上？', 'Which Is Higher?')}</span>
            <span className="mini-sub">{t('二択クイズ・連続正解に挑戦', 'Two-choice quiz. How long can your streak go?')}</span>
          </span>
        </a>
      </Section>

      <Divider />

      {/* 世界を知る：ゲームモードとは別の、調べて知識を深めるコンテンツ */}
      <Section title={t('世界を知る', 'Explore the world')}>
        <a href={href('/zukan')} className="zukan-btn" data-testid="zukan">
          <span className="zukan-icon" aria-hidden="true">📖</span>
          <span className="zukan-text">
            <span className="zukan-title">{t('世界データ図鑑', 'World Data Encyclopedia')}</span>
            <span className="zukan-sub">{t(`${countryCount}か国の個性と意外な強みを発見！`, `Discover what makes ${countryCount} countries unique!`)}</span>
          </span>
        </a>
        <div className="pair-grid">
          <a href={href('/ranking')} className="pair-btn" data-testid="ranking">
            <span className="pair-icon" aria-hidden="true">🏆</span>
            <span className="pair-title">{t('世界ランキング', 'World Rankings')}</span>
            <span className="pair-sub">{t('統計ごとの順位と比較', 'Rankings & comparisons by stat')}</span>
          </a>
          <a href={href('/collection')} className="pair-btn" data-testid="collection">
            <span className="pair-icon" aria-hidden="true">🗂️</span>
            <span className="pair-title">{t('コレクション', 'Collection')}</span>
            <span className="pair-sub">{t('出会った国カード', 'Country cards you have met')}</span>
            <span className="pair-count">{collected} / {countryCount}</span>
          </a>
        </div>
      </Section>

      <Divider />

      {/* 補助機能：控えめに最下部へ */}
      <nav className="util-row" aria-label={t('補助機能', 'Other')}>
        <a href={href('/records')} className="util-btn" data-testid="records">
          <span aria-hidden="true">📊</span> {t('プレイ記録', 'Records')}
        </a>
        <a href={href('/settings')} className="util-btn" data-testid="settings">
          <span aria-hidden="true">⚙️</span> {t('設定', 'Settings')}
        </a>
        <button type="button" className="util-btn" data-testid="lang-toggle" onClick={() => switchLang(getLang() === 'ja' ? 'en' : 'ja')}>
          <span aria-hidden="true">🌐</span> {getLang() === 'ja' ? 'English' : '日本語'}
        </button>
      </nav>
      <footer className="home-foot">
        <a href={href('/sources')}>{t('データ出典・利用条件', 'Data sources & terms')}</a>
        <span>{t('データ版', 'Data version')} {data.meta.dataVersion}</span>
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
