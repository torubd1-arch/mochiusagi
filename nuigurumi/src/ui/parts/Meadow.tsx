// 村の 野原：しせつの あいだに 木・花・草・ちょうちょ、あいている マスに 池。かざりなので さわれない
import type { CSSProperties, ReactElement } from 'react';

const PETAL = ['#f7a8b8', '#c6b2ec', '#ffb98a', '#9ec9f2'];

function Flower({ color }: { color: string }) {
  return (
    <svg viewBox="-9 -9 18 18" width="22" height="22">
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 4.2} cy={Math.sin((a * Math.PI) / 180) * 4.2} r="3.4" fill={color} />
      ))}
      <circle r="2.6" fill="#ffd66b" />
    </svg>
  );
}

function Grass() {
  return (
    <svg viewBox="0 0 16 10" width="18" height="11">
      <path d="M1 10q2-8 4 0q2-10 4 0q2-8 4 0" fill="none" stroke="#7fb877" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function Tree() {
  return (
    <svg viewBox="-16 -20 32 36" width="34" height="38">
      <rect x="-3" y="2" width="6" height="13" rx="2" fill="#b88a5c" />
      <circle cx="0" cy="-7" r="11" fill="#8fc98a" />
      <circle cx="-7" cy="0" r="8" fill="#9fd39a" />
      <circle cx="7" cy="0" r="8" fill="#86c081" />
    </svg>
  );
}

function Butterfly() {
  return (
    <svg viewBox="-10 -8 20 16" width="22" height="18">
      <ellipse cx="-4.5" cy="0" rx="4.5" ry="5.5" fill="#f7b7cf" />
      <ellipse cx="4.5" cy="0" rx="4.5" ry="5.5" fill="#f7b7cf" />
      <rect x="-1" y="-6" width="2" height="12" rx="1" fill="#6b4a3c" />
    </svg>
  );
}

type Piece = { el: ReactElement; left: string; top: string; cls?: string };

/** 行の さかいめの たて位置（.town の padding 26/26・row-gap 22・行の 高さは 同じ） */
const rowLine = (k: number, rows: number) => `calc(26px + (100% - 52px + 22px) * ${k} / ${rows} - 11px)`;

export function Meadow({ count }: { count: number }) {
  const rows = Math.ceil(count / 3);
  const pieces: Piece[] = [
    { el: <Tree />, left: '7%', top: '26px' },
    { el: <Tree />, left: '93%', top: '30px' },
  ];
  for (let k = 1; k < rows; k++) {
    const top = rowLine(k, rows);
    pieces.push(
      { el: <Grass />, left: '4%', top },
      { el: <Flower color={PETAL[k % 4]} />, left: k % 2 ? '32%' : '35%', top },
      { el: <Grass />, left: '67%', top },
      { el: <Flower color={PETAL[(k + 1) % 4]} />, left: '96%', top },
    );
  }
  pieces.push(
    { el: <Butterfly />, left: '76%', top: rowLine(1, rows), cls: 'flutter' },
    { el: <Flower color={PETAL[1]} />, left: '12%', top: 'calc(100% - 14px)' },
    { el: <Grass />, left: '40%', top: 'calc(100% - 12px)' },
    { el: <Flower color={PETAL[0]} />, left: '52%', top: 'calc(100% - 14px)' },
  );
  const empty = (3 - (count % 3)) % 3;
  return (
    <>
      <div className="meadow" aria-hidden="true">
        {pieces.map((p, i) => (
          <span key={i} className={`meadow-piece ${p.cls ?? ''}`} style={{ left: p.left, top: p.top } as CSSProperties}>
            {p.el}
          </span>
        ))}
      </div>
      {empty > 0 && (
        <div className="meadow-pond" style={{ gridColumn: `span ${empty}` }} aria-hidden="true">
          <svg viewBox="-50 -32 100 64" width="96" height="62">
            <ellipse rx="44" ry="26" fill="#bfe3f2" stroke="#a6d3e6" strokeWidth="3" />
            <ellipse cx="-12" cy="-8" rx="12" ry="4" fill="#e4f5fb" />
            <circle cx="18" cy="9" r="6" fill="#8fc98a" />
          </svg>
          <span className="meadow-piece flutter" style={{ left: '72%', top: '14%' }}>
            <Butterfly />
          </span>
          <span className="meadow-piece" style={{ left: '86%', top: '88%' }}>
            <Tree />
          </span>
        </div>
      )}
    </>
  );
}
