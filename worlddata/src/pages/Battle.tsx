import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useAnimScale, useApp } from '../app/context';
import { go, href } from '../app/router';
import { sound } from '../audio/sound';
import { CardBack, CountryCard, Flag } from '../components/Card';
import { CompareBars, Modal, TopBar, TopicList } from '../components/Common';
import { conditionText, formatRank, formatValue } from '../data/format';
import type { Country } from '../data/types';
import { battleWinner, scores } from '../game/battle/engine';
import { summarize } from '../game/battle/summary';
import { modeDef } from '../game/battle/topics';
import { PICK_SIZE, ROUNDS, type BattleState, type PlayerIndex } from '../game/battle/types';
import { cpuPlayCard, cpuSelectCards } from '../game/cpu/cpu';
import { Rng } from '../game/rng';
import { recordBattle, type OnlineRecordOptions } from '../storage/save';
import { LocalTransport, type BattleTransport } from '../transport/transport';

export function BattlePage() {
  const { data, save, update } = useApp();
  const initial = save.inProgress.battle;
  const transport = useMemo(
    () => (initial ? new LocalTransport(initial, (s) => update((d) => ({ ...d, inProgress: { ...d.inProgress, battle: s } }))) : null),
    // 対戦の開始時刻が変わったときだけ作り直す
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [initial?.startedAt, initial?.seed],
  );
  if (!transport || !initial) {
    return (
      <div className="page">
        <TopBar title="国カードバトル" />
        <div className="empty">
          <p>進行中の対戦はありません。</p>
          <a className="btn primary" href={href('/battle/new?kind=pvp')}>2人対戦を始める</a>
          <a className="btn" href={href('/battle/new?kind=cpu')}>CPUと対戦する</a>
        </div>
      </div>
    );
  }
  const missing = initial.topics.filter((t) => !data.statMap.has(t.statId));
  if (missing.length) {
    return (
      <div className="page">
        <TopBar title="国カードバトル" />
        <div className="empty">
          <p>統計データが更新され、この対戦のお題の一部が見つかりません。新しい対戦を始めてください。</p>
          <button type="button" className="btn primary" onClick={() => { update((d) => ({ ...d, inProgress: { ...d.inProgress, battle: null } })); go('/'); }}>対戦を終了する</button>
        </div>
      </div>
    );
  }
  return <BattleRunner transport={transport} />;
}

function useBattleState(t: LocalTransport): BattleState {
  return useSyncExternalStore(useCallback((f) => t.subscribe(f), [t]), () => t.publicState());
}

function BattleRunner({ transport }: { transport: LocalTransport }) {
  const { data } = useApp();
  const anim = useAnimScale();
  const s = useBattleState(transport);
  // 端末受け渡しの確認済みキー（画面上の状態のみ。再読み込み・戻る操作では必ずリセットされる）
  const [gateKey, setGateKey] = useState<string | null>(null);
  const cpuRng = useRef(new Rng(s.seed ^ 0x5bd1e995));

  const isCpu = (p: PlayerIndex) => s.players[p].isCpu;
  const privatePhase = s.phase === 'select' || s.phase === 'play';
  const key = `${s.phase}:${s.round}:${s.activePlayer}`;

  // CPU の手番は自動で進める
  useEffect(() => {
    if (!privatePhase || !isCpu(s.activePlayer)) return;
    const id = window.setTimeout(() => {
      const v = transport.view(s.activePlayer);
      const lv = s.cpuLevel ?? 'normal';
      if (s.phase === 'select') transport.dispatch({ type: 'confirmSelection', player: s.activePlayer, cards: cpuSelectCards(lv, data, v, cpuRng.current) });
      else transport.dispatch({ type: 'playCard', player: s.activePlayer, card: cpuPlayCard(lv, data, v, cpuRng.current) });
    }, 500 * anim + 150);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const title = `${modeDef(s.mode).ja}`;

  if (s.phase === 'intro') return <IntroScreen s={s} onStart={() => { sound.play('confirm'); transport.dispatch({ type: 'start' }); }} title={title} />;

  if (privatePhase) {
    const p = s.activePlayer;
    if (isCpu(p)) return <CpuThinking s={s} />;
    if (s.kind === 'pvp' && gateKey !== key) {
      return <Handoff s={s} player={p} onReady={() => { sound.play('tap'); setGateKey(key); }} />;
    }
    if (s.phase === 'select') {
      return <SelectScreen s={s} player={p} transport={transport} />;
    }
    return <PlayScreen s={s} player={p} transport={transport} />;
  }

  if (s.phase === 'reveal') {
    const rkey = `reveal:${s.round}`;
    if (s.kind === 'pvp' && gateKey !== rkey) {
      return (
        <div className="handoff reveal-gate" data-testid="reveal-gate">
          <div className="handoff-icon">🃏🃏</div>
          <h2>両者のカードが決まりました！</h2>
          <p>2人で画面を見ながら公開しましょう。</p>
          <button type="button" className="btn primary big" data-testid="reveal-go" onClick={() => setGateKey(rkey)}>カードを公開！</button>
        </div>
      );
    }
    return <RevealScreen key={rkey} s={s} onNext={() => { sound.play('tap'); transport.dispatch({ type: 'nextRound' }); }} />;
  }

  return <ResultScreen s={s} transport={transport} />;
}

// ---------------------------------------------------------------- 各画面

export function Scoreboard({ s }: { s: BattleState }) {
  const { wins, draws } = scores(s);
  return (
    <div className="scoreboard" data-testid="scoreboard">
      <span className="sb-name p0">{s.players[0].name}</span>
      <span className="sb-score"><b>{wins[0]}</b> − <b>{wins[1]}</b>{draws > 0 && <small>（分{draws}）</small>}</span>
      <span className="sb-name p1">{s.players[1].name}</span>
    </div>
  );
}

export function IntroScreen({ s, onStart, title, back = '/' }: { s: BattleState; onStart: () => void; title: string; back?: string }) {
  return (
    <div className="page battle-intro">
      <TopBar title={title} back={back} />
      <div className="vs-title">
        <span className="p0">{s.players[0].name}</span><span className="vs">VS</span><span className="p1">{s.players[1].name}</span>
      </div>
      <section className="panel">
        <h2>全7ラウンドのお題</h2>
        <p className="small">お題と勝利条件は対戦中に変わりません。これを見て10枚から7枚を選びましょう。</p>
        <TopicList topics={s.topics} />
      </section>
      <div className="sticky-bar">
        <button type="button" className="btn primary big" onClick={onStart} data-testid="to-select">
          {s.kind === 'pvp' ? `${s.players[0].name}からカード選抜へ` : 'カード選抜へ'}
        </button>
      </div>
    </div>
  );
}

function Handoff({ s, player, onReady }: { s: BattleState; player: PlayerIndex; onReady: () => void }) {
  const name = s.players[player].name;
  const what = s.phase === 'select' ? '10枚から7枚を選抜します' : `ラウンド${s.round + 1}のカードを選びます`;
  return (
    <div className="handoff" data-testid="handoff">
      <div className="handoff-icon">📱</div>
      <p className="handoff-to">端末を渡してください</p>
      <h2><span className={`p${player}`}>{name}</span> さんの番です</h2>
      <p>{what}。<br />{s.players[1 - player].name} さんは画面を見ないでください。</p>
      <button type="button" className="btn primary big" data-testid="handoff-ready" onClick={onReady}>{name} です。準備OK</button>
      <Scoreboard s={s} />
    </div>
  );
}

function CpuThinking({ s }: { s: BattleState }) {
  return (
    <div className="handoff cpu-thinking" data-testid="cpu-thinking">
      <div className="handoff-icon spin">🤖</div>
      <h2>{s.players[1].name} が考えています…</h2>
      <Scoreboard s={s} />
    </div>
  );
}

export function TopicsButton({ s }: { s: BattleState }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn small" onClick={() => setOpen(true)} data-testid="show-topics">📋 全お題</button>
      <Modal open={open} onClose={() => setOpen(false)} title="全7ラウンドのお題">
        <TopicList topics={s.topics} current={s.phase === 'play' || s.phase === 'reveal' ? s.round : undefined} results={s.results} names={[s.players[0].name, s.players[1].name]} />
      </Modal>
    </>
  );
}

function ZoomModal({ country, onClose }: { country: Country | null; onClose: () => void }) {
  return (
    <Modal open={!!country} onClose={onClose} title={country?.ja ?? ''}>
      {country && (
        <div className="zoom">
          <CountryCard country={country} size="lg" />
          <p className="small">{country.continent}・{country.region}／首都 {country.capital ?? '—'}</p>
          <p className="small note">レーダーチャートは複数の統計から合成したゲーム用の指標です。勝敗はお題の実際の統計で決まります。</p>
        </div>
      )}
    </Modal>
  );
}

export function SelectScreen({ s, player, transport, back = '/' }: { s: BattleState; player: PlayerIndex; transport: BattleTransport; back?: string }) {
  const { data } = useApp();
  const view = transport.view(player);
  const [picked, setPicked] = useState<string[]>([]);
  const [zoom, setZoom] = useState<Country | null>(null);
  const toggle = (iso: string) => {
    setPicked((p) => (p.includes(iso) ? p.filter((x) => x !== iso) : p.length >= PICK_SIZE ? p : [...p, iso]));
    sound.play('select');
  };
  const confirm = () => {
    if (picked.length !== PICK_SIZE) return;
    sound.play('confirm');
    transport.dispatch({ type: 'confirmSelection', player, cards: picked });
  };
  return (
    <div className="page select-screen" data-testid="select-screen">
      <TopBar title={`${s.players[player].name} のカード選抜`} back={back} right={<TopicsButton s={s} />} />
      <div className="topic-chips" aria-label="全7ラウンドのお題">
        {s.topics.map((t, i) => {
          const st = data.stat(t.statId);
          return <span key={i} className={`chip ${t.reverse ? 'rev' : ''}`}><b>R{i + 1}</b> {st.ja} {t.reverse ? '▼少' : '▲多'}</span>;
        })}
      </div>
      <p className="small center">お題を見ながら、10枚から<b>7枚</b>を選んでください。🔍で拡大できます。</p>
      <div className="card-grid">
        {view.myHand.map((iso) => {
          const idx = picked.indexOf(iso);
          return (
            <CountryCard
              key={iso}
              country={data.country(iso)}
              selected={idx >= 0}
              selectedLabel={idx >= 0 ? `✓${idx + 1}` : undefined}
              onClick={() => toggle(iso)}
              onZoom={() => setZoom(data.country(iso))}
              disabled={idx < 0 && picked.length >= PICK_SIZE}
              testId="hand-card"
            />
          );
        })}
      </div>
      <div className="sticky-bar">
        <span className={`counter ${picked.length === PICK_SIZE ? 'full' : ''}`} data-testid="pick-counter" aria-live="polite">{picked.length} / {PICK_SIZE}</span>
        <button type="button" className="btn primary big" disabled={picked.length !== PICK_SIZE} onClick={confirm} data-testid="confirm-selection">
          {picked.length === PICK_SIZE ? 'この7枚で決定' : `あと${PICK_SIZE - picked.length}枚選んでください`}
        </button>
      </div>
      <ZoomModal country={zoom} onClose={() => setZoom(null)} />
    </div>
  );
}

export function PlayScreen({ s, player, transport, back = '/' }: { s: BattleState; player: PlayerIndex; transport: BattleTransport; back?: string }) {
  const { data } = useApp();
  const view = transport.view(player);
  const [choice, setChoice] = useState<string | null>(null);
  const [zoom, setZoom] = useState<Country | null>(null);
  const [oppOpen, setOppOpen] = useState(false);
  const topic = s.topics[s.round];
  const stat = data.stat(topic.statId);
  const opp = (1 - player) as PlayerIndex;
  const confirm = () => {
    if (!choice) return;
    sound.play('confirm');
    transport.dispatch({ type: 'playCard', player, card: choice });
  };
  return (
    <div className="page play-screen" data-testid="play-screen">
      <TopBar title={`ラウンド ${s.round + 1} / ${ROUNDS}`} back={back} right={<TopicsButton s={s} />} />
      <Scoreboard s={s} />
      <div className={`topic-banner ${topic.reverse ? 'rev' : ''}`} data-testid="topic-banner">
        <div className="tb-round">ROUND {s.round + 1}</div>
        <div className="tb-stat">{stat.ja}</div>
        <div className="tb-cond">{topic.reverse ? '▼' : '▲'} {conditionText(stat, topic.reverse)}</div>
        <div className="tb-meta">{data.categoryJa(stat.cat)}・{data.yearLabel(stat)}</div>
      </div>
      <p className="small center">
        <b className={`p${player}`}>{s.players[player].name}</b> さん、出すカードを1枚選んでください
        {view.opponentReady && <span className="ready-tag">（{s.players[opp].name} は決定済み）</span>}
      </p>
      <div className="card-grid">
        {view.myRemaining.map((iso) => (
          <CountryCard key={iso} country={data.country(iso)} selected={choice === iso} selectedLabel="出す" onClick={() => { setChoice(iso); sound.play('select'); }} onZoom={() => setZoom(data.country(iso))} testId="play-card" />
        ))}
      </div>
      <div className="row center">
        <button type="button" className="btn small" onClick={() => setOppOpen(true)} data-testid="opp-used">相手の使用済みカード（{view.opponentUsed.length}）</button>
      </div>
      <div className="sticky-bar">
        <button type="button" className="btn primary big" disabled={!choice} onClick={confirm} data-testid="confirm-play">
          {choice ? `${data.country(choice).ja}で勝負！` : 'カードを選んでください'}
        </button>
      </div>
      <ZoomModal country={zoom} onClose={() => setZoom(null)} />
      <Modal open={oppOpen} onClose={() => setOppOpen(false)} title={`${s.players[opp].name} の使用済みカード`}>
        {view.results.length === 0 ? <p>まだありません。</p> : (
          <ul className="used-list">
            {view.results.map((r) => {
              const st = data.stat(r.topic.statId);
              return (
                <li key={r.round}>
                  <span>R{r.round + 1} {st.ja}</span>
                  <span><Flag iso={r.cards[opp]} className="flag-xs" /> {data.country(r.cards[opp]).ja}：{formatValue(r.values[opp], st.unit)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Modal>
    </div>
  );
}

/** me を渡すと（オンライン対戦）、自分の勝ち負けで効果音を変える */
export function RevealScreen({ s, onNext, me }: { s: BattleState; onNext: () => void; me?: PlayerIndex }) {
  const { data } = useApp();
  const anim = useAnimScale();
  const r = s.results[s.round];
  const stat = data.stat(r.topic.statId);
  const close = r.winner !== null && r.gap <= 8;
  const rout = r.winner !== null && r.gap >= 60;
  // 0:裏向き 1:表 2:数値 3:判定
  const [stage, setStage] = useState(anim === 0 ? 3 : 0);
  useEffect(() => {
    if (anim === 0) return;
    const t = [
      window.setTimeout(() => { setStage(1); sound.play('flip'); }, 450 * anim),
      window.setTimeout(() => { setStage(2); if (close) sound.play('tension'); }, 1150 * anim),
      window.setTimeout(() => setStage(3), (close ? 3000 : 2300) * anim),
    ];
    return () => t.forEach((x) => window.clearTimeout(x));
  }, [anim, close]);
  useEffect(() => {
    if (stage !== 3) return;
    if (r.winner === null) sound.play('draw');
    else if (s.kind === 'cpu') sound.play(r.winner === 0 ? 'win' : 'lose');
    else if (me !== undefined) sound.play(r.winner === me ? 'win' : 'lose');
    else sound.play('win');
  }, [stage, r.winner, s.kind, me]);
  const last = s.round === ROUNDS - 1;
  const showRank = s.dataVersion === data.meta.dataVersion;
  return (
    <div className={`page reveal-screen ${stage >= 3 ? 'done' : ''} ${close ? 'close-call' : ''} ${rout && stage >= 3 ? 'rout' : ''}`} data-testid="reveal-screen">
      <TopBar title={`ラウンド ${s.round + 1} 結果`} back={null} right={<TopicsButton s={s} />} />
      <Scoreboard s={s} />
      <div className={`topic-banner ${r.topic.reverse ? 'rev' : ''}`}>
        <div className="tb-stat">{stat.ja}</div>
        <div className="tb-cond">{r.topic.reverse ? '▼' : '▲'} {conditionText(stat, r.topic.reverse)}</div>
      </div>
      <div className="duel">
        {[0, 1].map((p) => (
          <div key={p} className={`duel-side p${p} ${stage >= 3 && r.winner === p ? 'winner' : ''} ${stage >= 3 && r.winner !== null && r.winner !== p ? 'loser' : ''}`}>
            <div className="duel-name">{s.players[p].name}</div>
            <div className={`flip ${stage >= 1 ? 'flipped' : ''}`}>
              <div className="flip-inner">
                <div className="flip-back"><CardBack /></div>
                <div className="flip-front"><CountryCard country={data.country(r.cards[p])} size="md" /></div>
              </div>
            </div>
            {stage >= 3 && r.winner === p && <div className="win-badge">WIN!</div>}
          </div>
        ))}
        <div className={`vs-mark ${stage >= 1 ? 'show' : ''}`}>VS</div>
      </div>
      {stage >= 2 && (
        <CompareBars
          unit={stat.unit}
          reverse={r.topic.reverse}
          animate={(close ? 1600 : 1000) * anim}
          winner={stage >= 3 ? r.winner : undefined}
          items={[0, 1].map((p) => ({
            iso: r.cards[p],
            value: r.values[p],
            label: <>{data.country(r.cards[p]).ja} {showRank && <small>{formatRank(data.rank(stat.id, r.cards[p]))}</small>}</>,
          }))}
        />
      )}
      {stage >= 3 && (
        <div className="verdict-line" data-testid="round-verdict" aria-live="polite">
          {r.winner === null ? '引き分け！（同じ値）' : (
            <>
              {rout && <span className="tag rout-tag">圧勝！</span>}
              {close && <span className="tag close-tag">僅差！</span>}
              <b className={`p${r.winner}`}>{s.players[r.winner].name}</b> の勝ち
            </>
          )}
          <div className="src-line">{data.yearLabel(stat)}・出典：{data.sourceLabel(stat)}</div>
        </div>
      )}
      <div className="sticky-bar">
        {stage < 3 ? (
          <button type="button" className="btn big" onClick={() => setStage(3)} data-testid="skip">スキップ ››</button>
        ) : (
          <button type="button" className="btn primary big" onClick={onNext} data-testid="next-round">{last ? '最終結果へ' : '次のラウンドへ'}</button>
        )}
      </div>
    </div>
  );
}

export interface OnlineResultOptions extends OnlineRecordOptions {
  /** 降参・切断で終わったときの勝者（7ラウンド完了時は undefined でスコアから決める） */
  forcedWinner?: PlayerIndex;
  /** 勝敗の見出しの下に出す説明（降参・切断など） */
  note?: string;
  /** 結果の下に出す追加の内容（再戦の案内など） */
  extra?: ReactNode;
  /** 下部のボタン */
  actions: ReactNode;
  back: string;
}

export function ResultScreen({ s, transport, online }: { s: BattleState; transport: BattleTransport; online?: OnlineResultOptions }) {
  const { data, update } = useApp();
  const base = useMemo(() => summarize(data, s), [data, s]);
  const sum = online?.forcedWinner !== undefined ? { ...base, winner: online.forcedWinner } : base;
  const recordedRef = useRef(false);
  const onlineKey = online?.key;
  useEffect(() => {
    if (s.recorded || recordedRef.current) return;
    recordedRef.current = true;
    const { wins } = scores(s);
    if (online) {
      update((d) => recordBattle(d, s, wins, sum.winner, { me: online.me, key: online.key, end: online.end }));
      sound.play(sum.winner === null ? 'draw' : sum.winner === online.me ? 'fanfare' : 'lose');
      return;
    }
    update((d) => recordBattle(d, s, wins, battleWinner(s)));
    transport.dispatch({ type: 'markRecorded' });
    sound.play(sum.winner === null ? 'draw' : s.kind === 'cpu' && sum.winner === 1 ? 'lose' : 'fanfare');
    // オンライン対戦は対戦ごと（onlineKey）に1回だけ記録する
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.recorded, onlineKey, transport, update, sum.winner]);
  const showRank = s.dataVersion === data.meta.dataVersion;
  const again = () => go(`/battle/new?kind=${s.kind}`);
  const headline = sum.winner === null ? '引き分け！' : `${s.players[sum.winner].name} の勝利！`;
  return (
    <div className="page result-screen" data-testid="result-screen">
      <TopBar title="対戦結果" back={online ? online.back : '/'} />
      <div className={`result-hero ${sum.winner === null ? 'draw' : `w${sum.winner}`}`}>
        <div className="trophy">{sum.winner === null ? '🤝' : '🏆'}</div>
        <h2 data-testid="winner">{headline}</h2>
        {online?.note && <p className="result-note" data-testid="end-note">{online.note}</p>}
        <div className="final-score"><span className="p0">{s.players[0].name}</span> <b>{sum.wins[0]}</b> − <b>{sum.wins[1]}</b> <span className="p1">{s.players[1].name}</span>{sum.draws > 0 && <small>（引き分け{sum.draws}）</small>}</div>
      </div>

      {online?.extra}

      <section className="panel">
        <h2>{s.results.length < ROUNDS ? `ラウンドの結果（${s.results.length} / ${ROUNDS}）` : '全7ラウンドの結果'}</h2>
        <div className="result-table">
          {s.results.map((r) => {
            const st = data.stat(r.topic.statId);
            return (
              <div key={r.round} className="rt-row">
                <div className="rt-topic">R{r.round + 1} <a href={href(`/ranking/${st.id}`)}>{st.ja}</a> <span className={`cond ${r.topic.reverse ? 'rev' : ''}`}>{r.topic.reverse ? '▼少' : '▲多'}</span></div>
                {[0, 1].map((p) => (
                  <div key={p} className={`rt-card ${r.winner === p ? 'win' : ''}`}>
                    <a href={href(`/zukan/${r.cards[p]}`)}><Flag iso={r.cards[p]} className="flag-xs" /> {data.country(r.cards[p]).ja}</a>
                    <span className="rt-val">{formatValue(r.values[p], st.unit)}</span>
                    {showRank && <span className="rt-rank">{formatRank(data.rank(st.id, r.cards[p]))}</span>}
                    <span className="rt-mark">{r.winner === null ? '△' : r.winner === p ? '○' : '●'}</span>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel highlights">
        <h2>ハイライト</h2>
        {sum.biggest && <p>💥 <b>最も大差</b>：R{sum.biggest.round + 1} {data.stat(sum.biggest.topic.statId).ja}（{data.country(sum.biggest.cards[sum.biggest.winner!]).ja}）</p>}
        {sum.closest && sum.closest !== sum.biggest && <p>⚡ <b>最も僅差</b>：R{sum.closest.round + 1} {data.stat(sum.closest.topic.statId).ja}（{data.country(sum.closest.cards[0]).ja} vs {data.country(sum.closest.cards[1]).ja}）</p>}
        {sum.mvp.length > 0 && (
          <div className="mvp">
            <b>勝利に貢献したカード</b>
            <div className="mvp-list">
              {sum.mvp.slice(0, 4).map((m, i) => (
                <a key={i} href={href(`/zukan/${m.iso}`)} className="mvp-item">
                  {i === 0 && <span className="mvp-crown">MVP</span>}
                  <Flag iso={m.iso} className="flag-sm" />
                  <span>{data.country(m.iso).ja}</span>
                  <small>R{m.round + 1}・{s.players[m.player].name}</small>
                </a>
              ))}
            </div>
          </div>
        )}
      </section>

      {sum.discoveries.length > 0 && (
        <section className="panel">
          <h2>今回発見した意外な国の特徴</h2>
          <ul className="discover">
            {sum.discoveries.map((d) => (
              <li key={d.iso}>
                <a href={href(`/zukan/${d.iso}`)}><Flag iso={d.iso} className="flag-xs" /> <b>{data.country(d.iso).ja}</b></a> は
                「<a href={href(`/ranking/${d.statId}`)}>{data.stat(d.statId).ja}</a>」が世界 <b>{d.rank}</b> 位
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="sticky-bar">
        {online ? online.actions : (
          <>
            <button type="button" className="btn primary big" onClick={again} data-testid="play-again">もう一度対戦</button>
            <a className="btn big" href={href('/')}>メニューへ</a>
          </>
        )}
      </div>
    </div>
  );
}
