// 開発用：バトル演出の個別プレビュー（#/fx-preview）。通常のメニューからは開けない。
// 演出の強さ（豪華／標準／高速／なし）は設定画面で変えると、ここにも反映される。
import { useState } from 'react';
import { useFx } from '../fx/Fx';
import { BattleOpening } from '../fx/BattleFx';
import { Burst, Confetti, CutIn, type CutInTone } from '../fx/Fx';
import { TopBar } from '../components/Common';
import { type BattleState } from '../game/battle/types';

const SAMPLES: { id: string; title: string; sub: string; tone: CutInTone }[] = [
  { id: 'round', title: 'ROUND 03', sub: 'サトウキビの生産量｜多い方が勝利！　MATCH POINT', tone: 'blue' },
  { id: 'final', title: 'FINAL ROUND', sub: '最終ラウンド', tone: 'gold' },
  { id: 'world1', title: 'WORLD No.1', sub: 'JPN：収録国中1位', tone: 'gold' },
  { id: 'giant', title: 'GIANT KILLING', sub: 'NZL の大金星！', tone: 'rainbow' },
  { id: 'overwhelm', title: 'OVERWHELMING WIN', sub: '圧勝！ 約12倍の差', tone: 'red' },
  { id: 'close', title: 'CLOSE BATTLE', sub: '僅差の勝負！', tone: 'blue' },
  { id: 'comeback', title: 'COMEBACK', sub: 'あおい の逆転！', tone: 'blue' },
  { id: 'win', title: 'WIN', sub: 'あおい の勝ち', tone: 'plain' },
  { id: 'draw', title: 'DRAW', sub: '両者の値が同じ！', tone: 'draw' },
  // 負けた側（オンライン・CPU対戦で自分が負けたとき）
  { id: 'lose', title: 'LOSE', sub: 'はると の勝ち', tone: 'lose' },
  { id: 'crushing', title: 'CRUSHING DEFEAT', sub: '完敗… 約12倍の差', tone: 'lose' },
  { id: 'narrow', title: 'NARROW DEFEAT', sub: '惜敗… わずかな差', tone: 'lose' },
  { id: 'beatenNo1', title: 'BEATEN BY No.1', sub: '相手のJPNは収録国中1位…', tone: 'lose' },
  { id: 'upset', title: 'UPSET', sub: 'NZL に大金星を許した…', tone: 'lose' },
  { id: 'reversed', title: 'REVERSED', sub: 'はると に逆転された…', tone: 'lose' },
  { id: 'perfect', title: 'PERFECT WIN', sub: 'あおい の4戦全勝！完全勝利！', tone: 'rainbow' },
  { id: 'victory', title: 'VICTORY', sub: 'あおい の勝利！', tone: 'gold' },
];

const DEMO_STATE = {
  players: [{ name: 'あおい', isCpu: false }, { name: 'はると', isCpu: false }],
  mode: 'standard',
  kind: 'pvp',
} as unknown as BattleState;

export function FxPreview() {
  const fx = useFx();
  const [cut, setCut] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const [burst, setBurst] = useState(0);
  const [confetti, setConfetti] = useState(0);
  const sample = SAMPLES.find((x) => x.id === cut);
  return (
    <div className="page fx-preview" data-testid="fx-preview">
      <TopBar title="演出プレビュー（開発用）" />
      <p className="small">各演出を個別に再生します。強さは設定画面の「バトル演出」で変えられます（現在の倍率：時間 {fx.scale}／量 {fx.mul}）。</p>
      <section className="panel">
        <h2>カットイン</h2>
        <div className="row">
          {SAMPLES.map((x) => (
            <button key={x.id} type="button" className="btn small" onClick={() => setCut(x.id)} data-testid={`fx-${x.id}`}>{x.title}</button>
          ))}
        </div>
      </section>
      <section className="panel">
        <h2>その他</h2>
        <div className="row">
          <button type="button" className="btn small" onClick={() => setOpening(true)} data-testid="fx-opening">対戦開始</button>
          <button type="button" className="btn small" onClick={() => setBurst((n) => n + 1)} data-testid="fx-burst">パーティクル</button>
          <button type="button" className="btn small" onClick={() => setConfetti((n) => n + 1)} data-testid="fx-confetti">紙吹雪</button>
        </div>
      </section>
      {sample && (
        <CutIn key={`${sample.id}-${cut}`} testId="fx-cutin" title={sample.title} sub={sample.sub} tone={sample.tone} ms={2000 * fx.scale} onDone={() => setCut(null)} />
      )}
      {opening && <BattleOpening s={DEMO_STATE} scale={fx.scale} onDone={() => setOpening(false)} />}
      {burst > 0 && <Burst key={burst} count={Math.round(90 * fx.mul)} spread={300} />}
      {confetti > 0 && <Confetti key={confetti} count={Math.round(120 * fx.mul)} />}
    </div>
  );
}
