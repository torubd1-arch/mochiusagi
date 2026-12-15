// れんしゅう：時間なし。さわって たしかめてから、みじかい たしかめ問題
import { useState } from 'react';
import { useApp } from '../app/ctx';
import { sound } from '../audio/sound';
import { buildCheck } from '../gen';
import type { Level } from '../core/question';
import type { ClockTime } from '../core/units';
import { Beakers, ClockSetter, Ruler, VisualView } from '../ui/Visuals';

const TABS = [
  { id: 'cards', label: '🃏 たんいカード' },
  { id: 'cup', label: '🥛 カップで くむ' },
  { id: 'clock', label: '⏰ とけいの はり' },
  { id: 'ruler', label: '📏 ものさし' },
] as const;

const CHECK: Record<string, { skills: string[]; level: Level }> = {
  cards: { skills: ['volume.base.L_dL', 'length.base.cm_mm', 'clock.dur.h_to_m'], level: 2 },
  cup: { skills: ['volume.base.count', 'volume.base.dL_mL', 'volume.compare.base'], level: 1 },
  clock: { skills: ['clock.read.five', 'clock.set', 'clock.read.minute'], level: 1 },
  ruler: { skills: ['length.ruler.cmmm', 'length.ruler.mm', 'length.ruler.offset'], level: 2 },
};

export function Practice({ tab = 'cards' }: { tab?: string }) {
  const { go } = useApp();
  const [cur, setCur] = useState(tab);
  const check = () => {
    sound.unlock();
    const c = CHECK[cur];
    go({ name: 'game', setup: { mode: 'check', courseId: `check-${cur}`, questions: buildCheck(c.skills, c.level, Date.now() % 2147483647), back: { name: 'practice', tab: cur } } });
  };
  return (
    <div className="page practice">
      <header className="page-top">
        <button type="button" className="btn small ghost" onClick={() => go({ name: 'home' })}>◀ もどる</button>
        <h1>れんしゅう</h1>
      </header>
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={cur === t.id} className={`btn tab ${cur === t.id ? 'on' : ''}`} onClick={() => setCur(t.id)}>{t.label}</button>
        ))}
      </div>
      <section className="practice-body">
        {cur === 'cards' && <UnitCards />}
        {cur === 'cup' && <CupPour />}
        {cur === 'clock' && <ClockPlay />}
        {cur === 'ruler' && <RulerPlay />}
      </section>
      <button type="button" className="btn primary big" onClick={check}>✅ たしかめ 3もん（じかん なし）</button>
    </div>
  );
}

const CARDS = [
  { front: '1 L', back: '10 dL ＝ 1000 mL' },
  { front: '1 dL', back: '100 mL' },
  { front: '1 m', back: '100 cm ＝ 1000 mm' },
  { front: '1 cm', back: '10 mm' },
  { front: '1日', back: '24時間' },
  { front: '1時間', back: '60分' },
  { front: '午前', back: 'よる 12時 から おひる 12時（正午）まで' },
  { front: '午後', back: '正午 から よる 12時まで' },
];

function UnitCards() {
  const [open, setOpen] = useState<number[]>([]);
  return (
    <div>
      <p className="hint">カードを タップすると うらが みえるよ</p>
      <div className="cards">
        {CARDS.map((c, i) => {
          const o = open.includes(i);
          return (
            <button key={i} type="button" className={`btn card ${o ? 'open' : ''}`} aria-pressed={o}
              onClick={() => { sound.se('tap'); setOpen(o ? open.filter((x) => x !== i) : [...open, i]); }}>
              <span className="card-front">{c.front}</span>
              {o && <span className="card-back">＝ {c.back}</span>}
            </button>
          );
        })}
      </div>
      <VisualView v={{ type: 'ladder', dim: 'volume' }} />
      <VisualView v={{ type: 'ladder', dim: 'length' }} />
      <VisualView v={{ type: 'ladder', dim: 'time' }} />
    </div>
  );
}

function CupPour() {
  const [cup, setCup] = useState<100 | 10>(100);
  const [mL, setML] = useState(0);
  const max = 1000;
  const add = () => {
    sound.se('tap');
    setML((x) => Math.min(max, x + cup));
  };
  const dL = Math.floor(mL / 100);
  return (
    <div className="cup-play">
      <div className="row">
        <button type="button" className={`btn ${cup === 100 ? 'on' : ''}`} aria-pressed={cup === 100} onClick={() => setCup(100)}>1 dL（100 mL）の コップ</button>
        <button type="button" className={`btn ${cup === 10 ? 'on' : ''}`} aria-pressed={cup === 10} onClick={() => setCup(10)}>10 mL の スプーン</button>
      </div>
      <Beakers items={[{ label: `いま ${mL} mL`, mL: Math.max(mL, 1) }, { label: '1 L（いっぱい）', mL: max }]} />
      <p className="big-read" aria-live="polite">
        {mL} mL ＝ {dL} dL {mL % 100 ? `${mL % 100} mL` : ''} {mL === 1000 && '＝ 1 L！'}
      </p>
      <div className="row">
        <button type="button" className="btn primary" onClick={add} disabled={mL >= max}>くむ ＋{cup} mL</button>
        <button type="button" className="btn ghost" onClick={() => setML(0)}>からに する</button>
      </div>
    </div>
  );
}

function ClockPlay() {
  const [t, setT] = useState<ClockTime>({ h: 3, m: 0 });
  return (
    <div className="clock-play">
      <p className="hint">ながい はりを ゆびで まわしてみよう。12を こえると みじかい はりも うごくよ</p>
      <ClockSetter value={t} onChange={setT} step={1} showDigital />
      <p className="big-read">ながい はり：{t.m}分 ／ みじかい はり：{t.h}と{(t.h % 12) + 1}の あいだ{t.m === 0 ? `（ちょうど ${t.h}）` : ''}</p>
    </div>
  );
}

function RulerPlay() {
  const [mm, setMm] = useState(43);
  return (
    <div className="ruler-play">
      <Ruler fromMm={0} toMm={150} startMm={0} endMm={mm} item="テープ" />
      <label className="slider">
        ながさを かえる
        <input type="range" min={1} max={150} value={mm} onChange={(e) => setMm(Number(e.target.value))} />
      </label>
      <div className="row">
        <button type="button" className="btn small" onClick={() => setMm((x) => Math.max(1, x - 1))}>−1 mm</button>
        <button type="button" className="btn small" onClick={() => setMm((x) => Math.min(150, x + 1))}>＋1 mm</button>
        <button type="button" className="btn small" onClick={() => setMm((x) => Math.min(150, x + 10))}>＋1 cm</button>
      </div>
      <p className="big-read" aria-live="polite">{Math.floor(mm / 10)} cm {mm % 10} mm ＝ {mm} mm</p>
    </div>
  );
}
