import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { useAnimScale, useApp } from '../app/context';
import { go, href } from '../app/router';
import { sound } from '../audio/sound';
import { CardBack, CountryCard, Flag } from '../components/Card';
import { CompareBars, Modal, TimerBadge, TopBar, TopicList, useCountdown } from '../components/Common';
import { conditionText, formatRank, formatValue } from '../data/format';
import type { Country } from '../data/types';
import { battleWinner, isDecided, matchPointPlayers, scores, skippedRounds, WIN_TARGET } from '../game/battle/engine';
import { summarize } from '../game/battle/summary';
import { modeDef } from '../game/battle/topics';
import { PICK_SIZE, ROUNDS, type BattleState, type PlayerIndex } from '../game/battle/types';
import { cpuPlayCard, cpuSelectCards } from '../game/cpu/cpu';
import { Rng } from '../game/rng';
import { recordBattle, type OnlineRecordOptions } from '../storage/save';
import { LocalTransport, type BattleTransport } from '../transport/transport';
import { BattleOpening } from '../fx/BattleFx';
import { strongCards } from '../fx/strongCards';
import { Burst, Confetti, CutIn, useDocFx, useFx, type CutInTone } from '../fx/Fx';
import {
  currentStreak, finalKind, isOverturnAt, mainFx, overwhelmRatioText, roundTags, streakTier,
  type Lookup, type MainFx, type RoundFacts,
} from '../fx/verdict';
import { getLang, ordinal, plural, t } from '../i18n/lang';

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
        <TopBar title={t('対戦', 'Battle')} />
        <div className="empty">
          <p>{t('進行中の対戦はありません。', 'No battle in progress.')}</p>
          <a className="btn primary" href={href('/battle/new?kind=pvp')}>{t('2人対戦を始める', 'Start a 2-player battle')}</a>
          <a className="btn" href={href('/battle/new?kind=cpu')}>{t('CPUと対戦する', 'Battle the CPU')}</a>
        </div>
      </div>
    );
  }
  const missing = initial.topics.filter((t) => !data.statMap.has(t.statId));
  if (missing.length) {
    return (
      <div className="page">
        <TopBar title={t('対戦', 'Battle')} />
        <div className="empty">
          <p>{t('統計データが更新され、この対戦のお題の一部が見つかりません。新しい対戦を始めてください。', 'The statistics were updated and some topics of this battle no longer exist. Please start a new battle.')}</p>
          <button type="button" className="btn primary" onClick={() => { update((d) => ({ ...d, inProgress: { ...d.inProgress, battle: null } })); go('/'); }}>{t('対戦を終了する', 'End battle')}</button>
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
  const fx = useFx();
  useDocFx(fx.scale);
  const s = useBattleState(transport);
  // 端末受け渡しの確認済みキー（画面上の状態のみ。再読み込み・戻る操作では必ずリセットされる）
  const [gateKey, setGateKey] = useState<string | null>(null);
  // 対戦開始演出を見終えたか／ラウンド開始のカットインを出したラウンド（画面上の状態のみ）
  const [opened, setOpened] = useState(false);
  const onOpened = useCallback(() => setOpened(true), []);
  const [introRound, setIntroRound] = useState(-1);
  const onIntroStart = useCallback(() => setIntroRound(s.round), [s.round]);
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

  if (s.phase === 'intro') {
    return (
      <>
        {!opened && <BattleOpening s={s} scale={fx.scale} onDone={onOpened} />}
        <IntroScreen s={s} onStart={() => { sound.play('confirm'); transport.dispatch({ type: 'start' }); }} title={title} />
      </>
    );
  }

  if (privatePhase) {
    const p = s.activePlayer;
    if (isCpu(p)) return <CpuThinking s={s} />;
    if (s.kind === 'pvp' && gateKey !== key) {
      return <Handoff s={s} player={p} onReady={() => { sound.play('tap'); setGateKey(key); }} />;
    }
    if (s.phase === 'select') {
      return <SelectScreen s={s} player={p} transport={transport} />;
    }
    return <PlayScreen s={s} player={p} transport={transport} intro={introRound !== s.round} onIntroStart={onIntroStart} />;
  }

  if (s.phase === 'reveal') {
    const rkey = `reveal:${s.round}`;
    if (s.kind === 'pvp' && gateKey !== rkey) {
      return (
        <div className="handoff reveal-gate" data-testid="reveal-gate">
          <div className="handoff-icon">🃏🃏</div>
          <h2>{t('両者のカードが決まりました！', 'Both cards are locked in!')}</h2>
          <p>{t('2人で画面を見ながら公開しましょう。', 'Reveal them together while you both watch the screen.')}</p>
          <button type="button" className="btn primary big" data-testid="reveal-go" onClick={() => setGateKey(rkey)}>{t('カードを公開！', 'Reveal cards!')}</button>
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
      {/* 勝ち数が変わったときに key が変わり、加算の演出が再生される */}
      <span key={`${wins[0]}-${wins[1]}-${draws}`} className={`sb-score ${s.results.length > 0 ? 'pop' : ''}`}><b>{wins[0]}</b> − <b>{wins[1]}</b>{draws > 0 && <small>{t(`（分${draws}）`, ` (${draws} D)`)}</small>}</span>
      <span className="sb-name p1">{s.players[1].name}</span>
    </div>
  );
}

export function IntroScreen({ s, onStart, title, back = '/', deadline }: { s: BattleState; onStart: () => void; title: string; back?: string; deadline?: number | null }) {
  const left = useCountdown(deadline);
  return (
    <div className="page battle-intro">
      <TopBar title={title} back={back} />
      <TimerRow left={left} />
      <div className="vs-title">
        <span className="p0">{s.players[0].name}</span><span className="vs">VS</span><span className="p1">{s.players[1].name}</span>
      </div>
      <section className="panel">
        <h2>{t('全7ラウンドのお題', 'All 7 round topics')}</h2>
        <p className="small">{t('お題と勝利条件は対戦中に変わりません。これを見て10枚から7枚を選びましょう。', 'Topics and win conditions never change during the battle. Use them to pick 7 of your 10 cards.')}</p>
        <TopicList topics={s.topics} />
      </section>
      <div className="sticky-bar">
        <button type="button" className="btn primary big" onClick={onStart} data-testid="to-select">
          {s.kind === 'pvp' ? t(`${s.players[0].name}からカード選抜へ`, `Card selection: ${s.players[0].name} first`) : t('カード選抜へ', 'Go to card selection')}
        </button>
      </div>
    </div>
  );
}

function Handoff({ s, player, onReady }: { s: BattleState; player: PlayerIndex; onReady: () => void }) {
  const name = s.players[player].name;
  const what = s.phase === 'select' ? t('10枚から7枚を選抜します', 'Pick 7 of your 10 cards') : t(`ラウンド${s.round + 1}のカードを選びます`, `Choose your card for round ${s.round + 1}`);
  return (
    <div className="handoff" data-testid="handoff">
      <div className="handoff-icon">📱</div>
      <p className="handoff-to">{t('端末を渡してください', 'Pass the device')}</p>
      <h2>{getLang() === 'ja' ? <><span className={`p${player}`}>{name}</span> さんの番です</> : <>It's <span className={`p${player}`}>{name}</span>'s turn</>}</h2>
      <p>{what}{t('。', '.')}<br />{t(`${s.players[1 - player].name} さんは画面を見ないでください。`, `${s.players[1 - player].name}, please don't look at the screen.`)}</p>
      <button type="button" className="btn primary big" data-testid="handoff-ready" onClick={onReady}>{t(`${name} です。準備OK`, `I'm ${name}. Ready!`)}</button>
      <Scoreboard s={s} />
    </div>
  );
}

function CpuThinking({ s }: { s: BattleState }) {
  return (
    <div className="handoff cpu-thinking" data-testid="cpu-thinking">
      <div className="handoff-icon spin">🤖</div>
      <h2>{t(`${s.players[1].name} が考えています…`, `${s.players[1].name} is thinking…`)}</h2>
      <Scoreboard s={s} />
    </div>
  );
}

/** 制限時間の行（オンライン対戦のみ。トップバーの直下に固定表示） */
function TimerRow({ left }: { left: number | null }) {
  if (left === null) return null;
  return <div className="timer-row"><TimerBadge left={left} label={t('残り時間', 'Time left')} /></div>;
}

export function TopicsButton({ s }: { s: BattleState }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn small" onClick={() => setOpen(true)} data-testid="show-topics">📋 {t('全お題', 'Topics')}</button>
      <Modal open={open} onClose={() => setOpen(false)} title={t('全7ラウンドのお題', 'All 7 round topics')}>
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
          <p className="small">{country.continent}{t('・', ' · ')}{country.region}{t('／首都 ', ' / Capital: ')}{country.capital ?? '—'}</p>
          <p className="small note">{t('レーダーチャートは複数の統計から合成したゲーム用の指標です。勝敗はお題の実際の統計で決まります。', 'The radar chart is a game score combining several statistics. Rounds are decided by the actual statistic of each topic.')}</p>
        </div>
      )}
    </Modal>
  );
}

/** 強いカードが光り始めるまでの時間（配り終わってから、1枚ずつ順に） */
function starDelayMs(i: number, k: number): number {
  return i * 70 + 700 + k * 450;
}

export function SelectScreen({ s, player, transport, back = '/', deadline }: { s: BattleState; player: PlayerIndex; transport: BattleTransport; back?: string; deadline?: number | null }) {
  const { data } = useApp();
  const view = transport.view(player);
  const [picked, setPicked] = useState<string[]>([]);
  const [zoom, setZoom] = useState<Country | null>(null);
  const fx = useFx();
  // 強いカードの登場演出（豪華・標準のときだけ。最大2枚。どのお題で強いかは見せない）
  const [stars] = useState<string[]>(() => (fx.scale >= 0.7 ? strongCards(data, s.topics, view.myHand) : []));
  // 配布の効果音（画面を開いた時に一度）と、強いカードが光るときの効果音
  useEffect(() => {
    if (fx.scale > 0) sound.play('deal');
    const timers = stars.map((iso, k) => {
      const i = view.myHand.indexOf(iso);
      return window.setTimeout(() => sound.play('shine'), starDelayMs(i, k));
    });
    return () => timers.forEach((x) => window.clearTimeout(x));
    // 画面を開いた時に一度だけ鳴らす
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const toggle = (iso: string) => {
    const on = picked.includes(iso);
    if (!on && picked.length >= PICK_SIZE) return;
    if (!on && picked.length + 1 === PICK_SIZE) sound.play('confirm');
    else sound.play(on ? 'deselect' : 'select');
    setPicked((p) => (p.includes(iso) ? p.filter((x) => x !== iso) : [...p, iso]));
  };
  const confirm = () => {
    if (picked.length !== PICK_SIZE) return;
    sound.play('confirm');
    transport.dispatch({ type: 'confirmSelection', player, cards: picked });
  };
  // 時間切れ：選んだ分はそのまま、足りない分を残りのカードからランダムに補って決定する
  const left = useCountdown(deadline);
  const timedOut = useRef(false);
  useEffect(() => {
    if (left !== 0 || timedOut.current) return;
    timedOut.current = true;
    const rest = view.myHand.filter((c) => !picked.includes(c)).sort(() => Math.random() - 0.5);
    const cards = [...picked, ...rest].slice(0, PICK_SIZE);
    sound.play('confirm');
    transport.dispatch({ type: 'confirmSelection', player, cards });
  }, [left, picked, view.myHand, transport, player]);
  return (
    <div className="page select-screen" data-testid="select-screen">
      <TopBar title={t(`${s.players[player].name} のカード選抜`, `${s.players[player].name}: pick your cards`)} back={back} right={<TopicsButton s={s} />} />
      <TimerRow left={left} />
      <div className="topic-chips" aria-label={t('全7ラウンドのお題', 'All 7 round topics')}>
        {s.topics.map((tp, i) => {
          const st = data.stat(tp.statId);
          return <span key={i} className={`chip ${tp.reverse ? 'rev' : ''}`}><b>R{i + 1}</b> {st.ja} {tp.reverse ? t('▼少', '▼Low') : t('▲多', '▲High')}</span>;
        })}
      </div>
      <p className="small center">{getLang() === 'ja' ? <>お題を見ながら、10枚から<b>7枚</b>を選んでください。🔍で拡大できます。</> : <>Check the topics and pick <b>7</b> of your 10 cards. Tap 🔍 to zoom in.</>}</p>
      {stars.length > 0 && <p className="small center star-note" data-testid="star-note">{t('✨ 光ったカードは、どれかのお題でとても強い国です', '✨ Glowing cards are very strong in one of the topics')}</p>}
      {picked.length === PICK_SIZE && <p className="deck-complete" data-testid="deck-complete">{t('編成完了', 'Deck complete')}</p>}
      <div className="card-grid">
        {view.myHand.map((iso, i) => {
          const idx = picked.indexOf(iso);
          const k = stars.indexOf(iso);
          const star = k >= 0;
          return (
            <div key={iso} className={`deal-slot${star ? ' deal-star' : ''}`} style={{ '--i': i, ...(star ? { '--star-delay': `${starDelayMs(i, k)}ms` } : {}) } as CSSProperties} data-star={star ? 'true' : undefined}>
              <CountryCard
                country={data.country(iso)}
                selected={idx >= 0}
                selectedLabel={idx >= 0 ? `✓${idx + 1}` : undefined}
                onClick={() => toggle(iso)}
                onZoom={() => setZoom(data.country(iso))}
                disabled={idx < 0 && picked.length >= PICK_SIZE}
                testId="hand-card"
              />
            </div>
          );
        })}
      </div>
      <div className="sticky-bar">
        <span className={`counter ${picked.length === PICK_SIZE ? 'full' : ''}`} data-testid="pick-counter" aria-live="polite">{picked.length} / {PICK_SIZE}</span>
        <button type="button" className="btn primary big" disabled={picked.length !== PICK_SIZE} onClick={confirm} data-testid="confirm-selection">
          {picked.length === PICK_SIZE ? t('この7枚で決定', 'Lock in these 7') : t(`あと${PICK_SIZE - picked.length}枚選んでください`, `Pick ${plural(PICK_SIZE - picked.length, 'more card', 'more cards')}`)}
        </button>
      </div>
      <ZoomModal country={zoom} onClose={() => setZoom(null)} />
    </div>
  );
}

export function PlayScreen({ s, player, transport, back = '/', intro = false, onIntroStart, deadline }: { s: BattleState; player: PlayerIndex; transport: BattleTransport; back?: string; intro?: boolean; onIntroStart?: () => void; deadline?: number | null }) {
  const { data } = useApp();
  const fx = useFx();
  const view = transport.view(player);
  const [choice, setChoice] = useState<string | null>(null);
  const [zoom, setZoom] = useState<Country | null>(null);
  const [oppOpen, setOppOpen] = useState(false);
  // ラウンド開始のカットイン（画面を開いた時に一度だけ。操作は妨げない）
  const [introOn, setIntroOn] = useState(intro && fx.scale > 0);
  useEffect(() => {
    if (!intro) return;
    onIntroStart?.();
    if (fx.scale > 0) sound.play('roundIn');
    if (fx.scale > 0 && matchPointPlayers(s.results).length > 0) window.setTimeout(() => sound.play('tension'), 350);
    // 同じラウンドでは一度だけ出す
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const topic = s.topics[s.round];
  const stat = data.stat(topic.statId);
  const opp = (1 - player) as PlayerIndex;
  const isFinal = s.round === ROUNDS - 1;
  // MATCH POINT：このラウンドに勝てば勝利が確定するプレイヤー（最終ラウンドで同点なら両者）
  const mp = matchPointPlayers(s.results);
  const mpText = mp.length === 2
    ? t('このラウンドに勝ったほうが勝利！', 'Whoever wins this round wins the battle!')
    : mp[0] === player
      ? t('このラウンドに勝てば勝利決定！', 'Win this round to win the battle!')
      : t(`${s.players[opp].name} はこのラウンドに勝つと勝利決定`, `${s.players[opp].name} wins the battle by taking this round`);
  const confirm = () => {
    if (!choice) return;
    sound.play('confirm');
    transport.dispatch({ type: 'playCard', player, card: choice });
  };
  // 時間切れ：選びかけのカードがあればそれを、なければ残りからランダムに出す
  const left = useCountdown(deadline);
  const timedOut = useRef(false);
  useEffect(() => {
    if (left !== 0 || timedOut.current || view.myRemaining.length === 0) return;
    timedOut.current = true;
    const card = choice ?? view.myRemaining[Math.floor(Math.random() * view.myRemaining.length)];
    sound.play('confirm');
    transport.dispatch({ type: 'playCard', player, card });
  }, [left, choice, view.myRemaining, transport, player]);
  return (
    <div className="page play-screen" data-testid="play-screen">
      <TopBar title={t(`ラウンド ${s.round + 1} / ${ROUNDS}`, `Round ${s.round + 1} / ${ROUNDS}`)} back={back} right={<TopicsButton s={s} />} />
      <TimerRow left={left} />
      {introOn && (
        <CutIn
          testId="round-intro"
          title={isFinal ? 'FINAL ROUND' : mp.length > 0 ? 'MATCH POINT' : `ROUND ${String(s.round + 1).padStart(2, '0')}`}
          sub={`${!isFinal && mp.length > 0 ? `ROUND ${s.round + 1}｜` : ''}${stat.ja}｜${t(topic.reverse ? '少ない方が勝利！' : '多い方が勝利！', `${conditionText(stat, topic.reverse)}!`)}${isFinal && mp.length > 0 ? '　MATCH POINT' : ''}`}
          tone={isFinal || mp.length > 0 ? 'gold' : topic.reverse ? 'red' : 'blue'}
          ms={(mp.length > 0 ? 1800 : 1500) * fx.scale}
          onDone={() => setIntroOn(false)}
        />
      )}
      <Scoreboard s={s} />
      {mp.length > 0 && (
        <div className="match-point-banner" data-testid="match-point" aria-live="polite">
          <b>MATCH POINT</b>
          <span>{mpText}</span>
        </div>
      )}
      <div className={`topic-banner ${topic.reverse ? 'rev' : ''}`} data-testid="topic-banner">
        <div className="tb-round">ROUND {s.round + 1}</div>
        <div className="tb-stat">{stat.ja}</div>
        <div className="tb-cond">{topic.reverse ? '▼' : '▲'} {conditionText(stat, topic.reverse)}</div>
        <div className="tb-meta">{data.categoryJa(stat.cat)}{t('・', ' · ')}{data.yearLabel(stat)}</div>
      </div>
      <p className="small center">
        <b className={`p${player}`}>{s.players[player].name}</b>{t(' さん、出すカードを1枚選んでください', ', choose one card to play')}
        {view.opponentReady && <span className="ready-tag">{t(`（${s.players[opp].name} は決定済み）`, ` (${s.players[opp].name} is ready)`)}</span>}
      </p>
      <div className="card-grid">
        {view.myRemaining.map((iso) => (
          <CountryCard key={iso} country={data.country(iso)} selected={choice === iso} selectedLabel={t('出す', 'Play')} onClick={() => { setChoice(iso); sound.play('select'); }} onZoom={() => setZoom(data.country(iso))} testId="play-card" />
        ))}
      </div>
      <div className="row center">
        <button type="button" className="btn small" onClick={() => setOppOpen(true)} data-testid="opp-used">{t(`相手の使用済みカード（${view.opponentUsed.length}）`, `Opponent's used cards (${view.opponentUsed.length})`)}</button>
      </div>
      <div className="sticky-bar">
        <button type="button" className="btn primary big" disabled={!choice} onClick={confirm} data-testid="confirm-play">
          {choice ? t(`${data.country(choice).ja}で勝負！`, `Play ${data.country(choice).ja}!`) : t('カードを選んでください', 'Choose a card')}
        </button>
      </div>
      <ZoomModal country={zoom} onClose={() => setZoom(null)} />
      <Modal open={oppOpen} onClose={() => setOppOpen(false)} title={t(`${s.players[opp].name} の使用済みカード`, `${s.players[opp].name}'s used cards`)}>
        {view.results.length === 0 ? <p>{t('まだありません。', 'None yet.')}</p> : (
          <ul className="used-list">
            {view.results.map((r) => {
              const st = data.stat(r.topic.statId);
              return (
                <li key={r.round}>
                  <span>R{r.round + 1} {st.ja}</span>
                  <span><Flag iso={r.cards[opp]} className="flag-xs" /> {data.country(r.cards[opp]).ja}{t('：', ': ')}{formatValue(r.values[opp], st.unit)}</span>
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
  const fx = useFx();
  const r = s.results[s.round];
  const stat = data.stat(r.topic.statId);
  const facts: RoundFacts = { statId: r.topic.statId, reverse: r.topic.reverse, cards: r.cards, values: r.values, winner: r.winner };
  const look: Lookup = { value: (sid, iso) => data.value(sid, iso), allIsos: data.countries.map((c) => c.iso3) };
  const tags = roundTags(facts, look);
  const overturn = isOverturnAt(s.results, s.round);
  const main: MainFx = mainFx(tags, overturn);
  const close = tags.includes('close');
  const streak = currentStreak(s.results.slice(0, s.round + 1));
  const streakCount = r.winner !== null && streak.player === r.winner ? streak.count : 0;
  const tier = streakTier(streakCount);
  const winnerName = r.winner === null ? '' : s.players[r.winner].name;
  // 勝った側の演出を見せる視点（オンラインは自分、CPU は自分＝プレイヤー1、ローカルは両方）
  const viewerWon = r.winner === null ? false : me !== undefined ? r.winner === me : s.kind === 'cpu' ? r.winner === 0 : true;

  // 0:裏向き 1:表 2:数値（激突後） 3:判定
  const [stage, setStage] = useState(fx.scale === 0 ? 3 : 0);
  const [shaking, setShaking] = useState(false);
  const [cutInOn, setCutInOn] = useState(false);
  const timers = useRef<number[]>([]);
  const clearTimers = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };

  // 演出の流れ（時間は演出レベルで伸び縮みする）
  useEffect(() => {
    if (fx.scale === 0) return;
    const at = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, ms * fx.scale)); };
    at(650, () => { setStage(1); sound.play('flip'); });
    at(1250, () => {
      setStage(2);
      sound.play('clash');
      if (fx.mul > 0) { setShaking(true); window.setTimeout(() => setShaking(false), 450 * fx.scale); }
      if (close) sound.play('tension');
    });
    if (close) {
      at(1950, () => sound.play('heart'));
      at(2250, () => sound.play('heart'));
      at(2550, () => sound.play('heart'));
    } else {
      at(1500, () => sound.play('count'));
      at(1750, () => sound.play('count'));
    }
    at(close ? 3000 : 2500, () => setStage(3));
    return clearTimers;
    // 1回の公開につき一度だけ流す
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 判定の瞬間：効果音とカットイン（最も重要な1つだけをメインに出す）
  useEffect(() => {
    if (stage !== 3) return;
    if (r.winner === null) {
      sound.play('draw');
      return;
    }
    const special = main === 'worldNo1' || main === 'giant' || main === 'overwhelm' || main === 'comeback';
    if (!viewerWon) sound.play('lose');
    else if (special) sound.play(main);
    else sound.play('win');
    setCutInOn(fx.scale > 0);
    // 判定は1回だけ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const skip = () => { clearTimers(); setShaking(false); setStage(3); };
  // このラウンドで勝敗が確定したら、次は最終結果へ（残りのラウンドは行わない）
  const shown = s.results.slice(0, s.round + 1);
  const last = isDecided(shown);
  const matchWinner = last ? battleWinner({ ...s, results: shown }) : null;
  const skipped = skippedRounds(shown);
  const showRank = s.dataVersion === data.meta.dataVersion;
  const viewerLost = r.winner !== null && !viewerWon;
  const cutInSpec = cutInFor(main, r.winner, winnerName, facts, data.country(r.cards[r.winner ?? 0]).ja, viewerLost);
  return (
    <div className={`page reveal-screen ${stage >= 3 ? 'done' : ''} ${close ? 'close-call' : ''} ${main === 'overwhelm' && stage >= 3 ? 'rout' : ''} ${shaking ? 'fx-shake' : ''}`} data-testid="reveal-screen">
      <TopBar title={t(`ラウンド ${s.round + 1} 結果`, `Round ${s.round + 1} result`)} back={null} right={<TopicsButton s={s} />} />
      <Scoreboard s={s} />
      <div className={`topic-banner ${r.topic.reverse ? 'rev' : ''}`}>
        <div className="tb-stat">{stat.ja}</div>
        <div className="tb-cond">{r.topic.reverse ? '▼' : '▲'} {conditionText(stat, r.topic.reverse)}</div>
      </div>
      <div className={`duel ${stage >= 2 ? 'clash' : ''}`}>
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
            {stage >= 3 && r.winner === p && main === 'worldNo1' && <div className="crown" aria-hidden="true">👑</div>}
            {stage >= 3 && r.winner === p && main === 'worldNo1' && fx.mul > 0 && <div className="fx-pillar" aria-hidden="true" />}
            {stage >= 3 && r.winner === p && fx.mul > 0 && <Burst count={Math.round(60 * fx.mul)} colors={p === 0 ? ['#4cc3ff', '#d9f2ff', '#ffffff'] : ['#ff8a65', '#ffe0d2', '#ffffff']} spread={130} />}
          </div>
        ))}
        {stage >= 2 && fx.mul > 0 && <Burst count={Math.round(70 * fx.mul)} spread={180} />}
        <div className={`impact-ring ${stage >= 2 ? 'go' : ''}`} aria-hidden="true" />
        <div className={`vs-mark ${stage >= 1 ? 'show' : ''}`}>VS</div>
      </div>
      {stage >= 2 && (
        <CompareBars
          unit={stat.unit}
          reverse={r.topic.reverse}
          animate={(close ? 1600 : 1000) * fx.scale}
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
          {r.winner === null ? t('引き分け！（同じ値）', 'Draw! (same value)') : (
            <>
              {/* 負けた側の画面では、負けた側から見た言葉にする */}
              {main === 'overwhelm' && <span className="tag rout-tag">{viewerLost ? t('完敗…', 'Crushed…') : t('圧勝！', 'Crushing win!')}</span>}
              {main === 'close' && <span className="tag close-tag">{viewerLost ? t('惜敗…', 'So close…') : t('僅差！', 'Close call!')}</span>}
              {main === 'worldNo1' && <span className="tag world1-tag">{viewerLost ? t('相手が収録国中1位', 'Opponent is world No.1') : t('収録国中1位', 'World No.1')}</span>}
              {main === 'giant' && <span className="tag giant-tag">{viewerLost ? t('大金星を許す', 'Upset by underdog') : t('大金星', 'Giant killing')}</span>}
              {overturn && <span className="tag comeback-tag">{viewerLost ? t('逆転負け', 'Overtaken') : t('逆転', 'Comeback')}</span>}
              <b className={`p${r.winner}`}>{winnerName}</b>{t(' の勝ち', ' wins')}
              {tier > 0 && <div className="streak-line" data-testid="streak">{viewerLost ? t(`🔥 相手 ${streakCount}連勝中`, `🔥 Opponent on a ${streakCount}-win streak`) : `🔥 ${streakCount} WIN STREAK`}</div>}
            </>
          )}
          <div className="src-line">{data.yearLabel(stat)}{t('・出典：', ' · Source: ')}{data.sourceLabel(stat)}</div>
        </div>
      )}
      {cutInOn && cutInSpec && (
        <CutIn testId="verdict-cutin" title={cutInSpec.title} sub={cutInSpec.sub} tone={cutInSpec.tone} ms={1600 * fx.scale} onDone={() => setCutInOn(false)} />
      )}
      <div className={`sticky-bar ${last && stage >= 3 ? 'game-set-bar' : ''}`}>
        {/* 勝敗が確定したラウンド：ボタンの上に GAME SET を出す（スマホでも隠れないように） */}
        {last && stage >= 3 && (
          <div className="game-set-line" data-testid="game-set" aria-live="polite">
            {matchWinner === null
              ? t('🏁 全ラウンド終了', '🏁 All rounds complete')
              : <>🏁 GAME SET　{t(`${s.players[matchWinner].name} の勝利が決定！`, `${s.players[matchWinner].name} wins the battle!`)}</>}
            {skipped > 0 && <small>{t(`残り${skipped}ラウンドは行いません`, `The remaining ${plural(skipped, 'round')} will not be played`)}</small>}
          </div>
        )}
        {stage < 3 ? (
          <button type="button" className="btn big" onClick={skip} data-testid="skip">{t('スキップ ››', 'Skip ››')}</button>
        ) : (
          <button type="button" className="btn primary big" onClick={onNext} data-testid="next-round">{last ? t('最終結果へ', 'See final result') : t('次のラウンドへ', 'Next round')}</button>
        )}
      </div>
    </div>
  );
}

/**
 * 判定時に大きく見せる文言（メインの演出の種類ごと）。
 * viewerLost が true（オンライン・CPU対戦で見ている人が負けた）なら、負けた側から見た言葉にする。
 * 1台で2人対戦するときは両者が同じ画面を見るので、勝者の名前を添えた勝者側の言葉のまま。
 */
function cutInFor(main: MainFx, winner: PlayerIndex | null, winnerName: string, f: RoundFacts, winnerCountry: string, viewerLost: boolean): { title: string; sub: string; tone: CutInTone } | null {
  if (winner === null) return { title: 'DRAW', sub: t('両者の値が同じ！', 'Both values are equal!'), tone: 'draw' };
  if (viewerLost) {
    switch (main) {
      case 'giant': return { title: 'UPSET', sub: t(`${winnerCountry} に大金星を許した…`, `Upset by ${winnerCountry}…`), tone: 'lose' };
      case 'worldNo1': return { title: 'BEATEN BY No.1', sub: t(`相手の${winnerCountry}は収録国中1位…`, `Their ${winnerCountry} is world No.1…`), tone: 'lose' };
      case 'comeback': return { title: 'REVERSED', sub: t(`${winnerName} に逆転された…`, `${winnerName} took the lead…`), tone: 'lose' };
      case 'overwhelm': return { title: 'CRUSHING DEFEAT', sub: t(`完敗… ${overwhelmRatioText(f) ?? ''}の差`, `Crushed… a ${overwhelmRatioText(f) ?? ''} gap`), tone: 'lose' };
      case 'close': return { title: 'NARROW DEFEAT', sub: t('惜敗… わずかな差', 'So close… by a hair'), tone: 'lose' };
      default: return { title: 'LOSE', sub: t(`${winnerName} の勝ち`, `${winnerName} wins`), tone: 'lose' };
    }
  }
  switch (main) {
    case 'giant': return { title: 'GIANT KILLING', sub: t(`${winnerCountry} の大金星！`, `${winnerCountry} pulls off an upset!`), tone: 'rainbow' };
    case 'worldNo1': return { title: 'WORLD No.1', sub: t(`${winnerCountry}：収録国中1位`, `${winnerCountry}: No.1 in the world`), tone: 'gold' };
    case 'comeback': return { title: 'COMEBACK', sub: t(`${winnerName} の逆転！`, `${winnerName} takes the lead!`), tone: 'blue' };
    case 'overwhelm': return { title: 'OVERWHELMING WIN', sub: t(`圧勝！ ${overwhelmRatioText(f) ?? ''}の差`, `Crushing win! A ${overwhelmRatioText(f) ?? ''} gap`), tone: 'red' };
    case 'close': return { title: 'CLOSE BATTLE', sub: t('僅差の勝負！', 'A close fight!'), tone: 'blue' };
    default: return { title: 'WIN', sub: t(`${winnerName} の勝ち`, `${winnerName} wins`), tone: 'plain' };
  }
}

export interface OnlineResultOptions extends OnlineRecordOptions {
  /** 降参・切断で終わったときの勝者（勝敗確定で終わったときは undefined でスコアから決める） */
  forcedWinner?: PlayerIndex;
  /** 勝敗の見出しの下に出す説明（降参・切断など） */
  note?: string;
  /** 結果の下に出す追加の内容（再戦の案内など） */
  extra?: ReactNode;
  /** 下部のボタン */
  actions: ReactNode;
  back: string;
}

/** 最終勝利の効果音（種類ごと） */
function finaleSound(kind: ReturnType<typeof finalKind>): 'perfect' | 'comeback' | 'victory' | 'draw' {
  return kind === 'perfect' ? 'perfect' : kind === 'comeback' ? 'comeback' : kind === 'draw' ? 'draw' : 'victory';
}

export function ResultScreen({ s, transport, online }: { s: BattleState; transport: BattleTransport; online?: OnlineResultOptions }) {
  const { data, update } = useApp();
  const fx = useFx();
  const base = useMemo(() => summarize(data, s), [data, s]);
  const sum = online?.forcedWinner !== undefined ? { ...base, winner: online.forcedWinner } : base;
  const fk = sum.winner === null ? 'draw' : finalKind(s.results, sum.winner, scores(s).wins, WIN_TARGET);
  // 見ている人から見た勝ち（オンラインは自分、CPU は自分＝プレイヤー1、ローカルは両方とも勝者として祝う）
  const viewerWon = sum.winner !== null && (online ? sum.winner === online.me : s.kind === 'cpu' ? sum.winner === 0 : true);
  const [finaleOn, setFinaleOn] = useState(fx.scale > 0);
  const recordedRef = useRef(false);
  const onlineKey = online?.key;
  useEffect(() => {
    if (s.recorded || recordedRef.current) return;
    recordedRef.current = true;
    const { wins } = scores(s);
    if (online) {
      update((d) => recordBattle(d, s, wins, sum.winner, { me: online.me, key: online.key, end: online.end }));
      sound.play(sum.winner === null ? 'draw' : viewerWon ? finaleSound(fk) : 'lose');
      return;
    }
    update((d) => recordBattle(d, s, wins, battleWinner(s)));
    transport.dispatch({ type: 'markRecorded' });
    sound.play(sum.winner === null ? 'draw' : viewerWon ? finaleSound(fk) : 'lose');
    // オンライン対戦は対戦ごと（onlineKey）に1回だけ記録する
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.recorded, onlineKey, transport, update, sum.winner]);
  const showRank = s.dataVersion === data.meta.dataVersion;
  // 勝敗が確定して残りのラウンドを行わずに終わったか（降参・切断は除く）
  const earlyEnd = online?.forcedWinner === undefined && s.results.length < ROUNDS && isDecided(s.results);
  const again = () => go(`/battle/new?kind=${s.kind}`);
  const headline = sum.winner === null ? t('引き分け！', 'Draw!') : t(`${s.players[sum.winner].name} の勝利！`, `${s.players[sum.winner].name} wins!`);
  const winnerName = sum.winner === null ? '' : s.players[sum.winner].name;
  const finale = sum.winner === null
    ? { title: 'DRAW', sub: t('引き分け！', 'Draw!'), tone: 'draw' as const, ms: 1600 }
    : !viewerWon
      ? { title: 'GAME SET', sub: t(`${winnerName} の勝利。次こそリベンジ！`, `${winnerName} wins. Get your revenge next time!`), tone: 'plain' as const, ms: 2200 }
      : fk === 'perfect'
        ? { title: 'PERFECT WIN', sub: t(`${winnerName} の${WIN_TARGET}戦全勝！完全勝利！`, `${winnerName} wins ${WIN_TARGET} straight. A flawless victory!`), tone: 'rainbow' as const, ms: 4200 }
        : fk === 'comeback'
          ? { title: 'COMEBACK VICTORY', sub: t(`${winnerName} の逆転勝利！`, `${winnerName} wins from behind!`), tone: 'gold' as const, ms: 3200 }
          : { title: 'VICTORY', sub: t(`${winnerName} の勝利！`, `${winnerName} wins!`), tone: 'gold' as const, ms: 3000 };
  return (
    <div className="page result-screen" data-testid="result-screen">
      {finaleOn && (
        <>
          {viewerWon && fx.mul > 0 && <div className={`fx-rays ${fk === 'perfect' ? 'perfect' : ''}`} aria-hidden="true" />}
          {viewerWon && fx.mul > 0 && <Confetti count={Math.round((fk === 'perfect' ? 200 : 90) * fx.mul)} ms={finale.ms * fx.scale} />}
          {viewerWon && fk === 'perfect' && fx.mul > 0 && <Burst count={Math.round(120 * fx.mul)} spread={260} colors={['#ffcf4a', '#fff4c2', '#ffffff', '#c79bff', '#4cc3ff']} />}
          <CutIn testId="finale-cutin" title={finale.title} sub={finale.sub} tone={finale.tone} ms={finale.ms * fx.scale} blocking onDone={() => setFinaleOn(false)} />
        </>
      )}
      <TopBar title={t('対戦結果', 'Battle result')} back={online ? online.back : '/'} />
      <div className={`result-hero ${sum.winner === null ? 'draw' : `w${sum.winner}`} ${fk === 'perfect' ? 'perfect' : fk === 'comeback' ? 'comeback' : ''}`}>
        {fk === 'perfect' && <div className="perfect-badge" data-testid="perfect-badge">PERFECT WIN</div>}
        <div className="trophy">{sum.winner === null ? '🤝' : fk === 'perfect' ? '👑' : '🏆'}</div>
        <h2 data-testid="winner">{headline}</h2>
        {online?.note && <p className="result-note" data-testid="end-note">{online.note}</p>}
        <div className="final-score"><span className="p0">{s.players[0].name}</span> <b>{sum.wins[0]}</b> − <b>{sum.wins[1]}</b> <span className="p1">{s.players[1].name}</span>{sum.draws > 0 && <small>{t(`（引き分け${sum.draws}）`, ` (${sum.draws} drawn)`)}</small>}</div>
        {earlyEnd && <p className="small early-note" data-testid="early-finish">{t(`${s.results.length}ラウンドで勝敗が決まりました（残り${skippedRounds(s.results)}ラウンドは行っていません）`, `Decided in ${plural(s.results.length, 'round')} (the remaining ${plural(skippedRounds(s.results), 'round')} were not played)`)}</p>}
      </div>

      {online?.extra}

      <section className="panel">
        <h2>{s.results.length >= ROUNDS ? t('全7ラウンドの結果', 'All 7 round results') : earlyEnd ? t(`ラウンドの結果（${s.results.length}ラウンドで決着）`, `Round results (decided in ${s.results.length})`) : t(`ラウンドの結果（${s.results.length} / ${ROUNDS}）`, `Round results (${s.results.length} / ${ROUNDS})`)}</h2>
        <div className="result-table">
          {s.topics.map((tp, i) => {
            const r = s.results.find((x) => x.round === i);
            if (!r) {
              // 勝敗が決まったため（または降参・切断で）行わなかったラウンド
              const st = data.stat(tp.statId);
              return (
                <div key={i} className="rt-row skipped" data-testid="rt-skipped">
                  <div className="rt-topic">R{i + 1} {st.ja} <span className={`cond ${tp.reverse ? 'rev' : ''}`}>{tp.reverse ? t('▼少', '▼Low') : t('▲多', '▲High')}</span> <span className="rt-skip-tag">{t('未実施', 'Not played')}</span></div>
                  {[0, 1].map((p) => (
                    <div key={p} className="rt-card">
                      <span className="rt-none">{s.players[p].name}</span>
                      <span className="rt-val">―</span>
                    </div>
                  ))}
                </div>
              );
            }
            const st = data.stat(r.topic.statId);
            return (
              <div key={r.round} className="rt-row">
                <div className="rt-topic">R{r.round + 1} <a href={href(`/ranking/${st.id}`)}>{st.ja}</a> <span className={`cond ${r.topic.reverse ? 'rev' : ''}`}>{r.topic.reverse ? t('▼少', '▼Low') : t('▲多', '▲High')}</span></div>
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
        <h2>{t('ハイライト', 'Highlights')}</h2>
        {sum.biggest && <p>💥 <b>{t('最も大差', 'Biggest gap')}</b>{t('：', ': ')}R{sum.biggest.round + 1} {data.stat(sum.biggest.topic.statId).ja}{t('（', ' (')}{data.country(sum.biggest.cards[sum.biggest.winner!]).ja}{t('）', ')')}</p>}
        {sum.closest && sum.closest !== sum.biggest && <p>⚡ <b>{t('最も僅差', 'Closest call')}</b>{t('：', ': ')}R{sum.closest.round + 1} {data.stat(sum.closest.topic.statId).ja}{t('（', ' (')}{data.country(sum.closest.cards[0]).ja} vs {data.country(sum.closest.cards[1]).ja}{t('）', ')')}</p>}
        {sum.mvp.length > 0 && (
          <div className="mvp">
            <b>{t('勝利に貢献したカード', 'Winning cards')}</b>
            <div className="mvp-list">
              {sum.mvp.slice(0, 4).map((m, i) => (
                <a key={i} href={href(`/zukan/${m.iso}`)} className="mvp-item">
                  {i === 0 && <span className="mvp-crown">MVP</span>}
                  <Flag iso={m.iso} className="flag-sm" />
                  <span>{data.country(m.iso).ja}</span>
                  <small>R{m.round + 1}{t('・', ' · ')}{s.players[m.player].name}</small>
                </a>
              ))}
            </div>
          </div>
        )}
      </section>

      {sum.discoveries.length > 0 && (
        <section className="panel">
          <h2>{t('今回発見した意外な国の特徴', 'Surprising facts you discovered')}</h2>
          <ul className="discover">
            {sum.discoveries.map((d) => (
              <li key={d.iso}>
                {getLang() === 'ja' ? (
                  <>
                    <a href={href(`/zukan/${d.iso}`)}><Flag iso={d.iso} className="flag-xs" /> <b>{data.country(d.iso).ja}</b></a> は
                    「<a href={href(`/ranking/${d.statId}`)}>{data.stat(d.statId).ja}</a>」が世界 <b>{d.rank}</b> 位
                  </>
                ) : (
                  <>
                    <a href={href(`/zukan/${d.iso}`)}><Flag iso={d.iso} className="flag-xs" /> <b>{data.country(d.iso).ja}</b></a> ranks <b>{ordinal(d.rank)}</b> in the world in
                    {' '}<a href={href(`/ranking/${d.statId}`)}>{data.stat(d.statId).ja}</a>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="sticky-bar">
        {online ? online.actions : (
          <>
            <button type="button" className="btn primary big" onClick={again} data-testid="play-again">{t('もう一度対戦', 'Play again')}</button>
            <a className="btn big" href={href('/')}>{t('メニューへ', 'Main menu')}</a>
          </>
        )}
      </div>
    </div>
  );
}
