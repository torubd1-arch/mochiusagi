// 関係のおまかせ提案（承認・なおす・ちがう）
import { useMemo, useState } from 'react';
import { useVillage, friendlyError, newRelation } from '../store';
import { go } from '../router';
import { Empty, PlushPhoto, TopBar } from '../parts/common';
import { HeartOverlay } from '../parts/celebrate';
import { suggestRelations, type Suggestion } from '../../logic/suggest';
import { CATEGORY_STYLE, RELATION_TYPES, pairKey, relationInfo } from '../../logic/relations';
import type { RelationType } from '../../data/types';

export function SuggestScreen() {
  const { plushies, relations, settings, byId, saveRelations, patchSettings, toast, nameOf } = useVillage();
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const [overrides, setOverrides] = useState<Record<string, RelationType>>({});
  const [handled, setHandled] = useState<Set<string>>(new Set());
  const [hearts, setHearts] = useState<[string, string] | null>(null);
  const [busy, setBusy] = useState(false);

  // 提案は「この画面をひらいた時点の関係」から作る（承認したものが消えても並びが変わらないように）
  const [base] = useState(() => ({ relations, rejected: settings.rejectedPairs }));
  const list = useMemo(
    () => suggestRelations(plushies, base.relations, { seed, max: 8, rejectedPairs: base.rejected }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seed, plushies.length],
  );
  const pending = list.filter((s) => !handled.has(s.key));

  const accept = async (items: Suggestion[]) => {
    if (busy || !items.length) return;
    setBusy(true);
    try {
      // 念のため、今は関係がある組（ほかの画面で作った）は飛ばす。確定した関係は変えない
      const taken = new Set(relations.map((r) => pairKey(r.from, r.to)));
      const ok = items.filter((s) => !taken.has(pairKey(s.from, s.to)));
      const rels = ok.map((s) => newRelation(s.from, s.to, overrides[s.key] ?? s.type, 'suggest'));
      await saveRelations(rels);
      setHandled((h) => new Set([...h, ...items.map((s) => s.key)]));
      const bf = rels.find((r) => r.type === 'bestFriend');
      if (bf) setHearts([bf.from, bf.to]);
      else toast(`${rels.length}この かんけいを 作ったよ`);
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  const reject = async (s: Suggestion) => {
    setHandled((h) => new Set([...h, s.key]));
    await patchSettings({ rejectedPairs: [...new Set([...settings.rejectedPairs, pairKey(s.from, s.to)])] });
  };

  return (
    <div className="screen suggest">
      <TopBar title="おまかせ ていあん" parent="map" />
      <p className="intro felt butter">
        プロフィールを 見て、なかよく なれそうな 2人を さがしたよ。<br />
        「OK」で かんけいに なるよ。いまの かんけいは かわらないから あんしんしてね。
      </p>
      {plushies.length < 2 ? (
        <Empty>2人 いじょう いると ていあん できるよ</Empty>
      ) : pending.length === 0 ? (
        <Empty>
          <p>{list.length ? 'ぜんぶ きめたよ！' : 'いまは ていあんが ないよ。プロフィールを くわしく 書くと ふえるよ'}</p>
          <div className="btnrow">
            <button className="btn" onClick={() => go('map')}>マップを 見る</button>
            <button className="btn primary" onClick={() => { setSeed(seed + 1); setHandled(new Set()); setOverrides({}); }}>もういちど さがす</button>
          </div>
        </Empty>
      ) : (
        <>
          <ul className="suggest-list">
            {pending.map((s) => {
              const t = overrides[s.key] ?? s.type;
              const cat = relationInfo(t).category;
              return (
                <li key={s.key} className="suggest-card" data-testid="suggestion">
                  <div className="pair">
                    <PlushPhoto plush={byId.get(s.from)} round size={60} />
                    <span className="pair-mark" style={{ color: CATEGORY_STYLE[cat].color }}>{CATEGORY_STYLE[cat].mark}</span>
                    <PlushPhoto plush={byId.get(s.to)} round size={60} />
                  </div>
                  <p className="sentence">
                    <b>{nameOf(s.from)}</b> は <b>{nameOf(s.to)}</b> の
                    <select value={t} onChange={(e) => setOverrides({ ...overrides, [s.key]: e.target.value as RelationType })} aria-label="かんけいの しゅるい" style={{ borderColor: CATEGORY_STYLE[cat].color }}>
                      {RELATION_TYPES.filter((x) => x.type !== 'other').map((x) => (
                        <option key={x.type} value={x.type}>{x.label}</option>
                      ))}
                    </select>
                    ？
                  </p>
                  <p className="reason">💡 {s.reason}</p>
                  <div className="btnrow">
                    <button className="btn ghost" onClick={() => reject(s)}>ちがう</button>
                    <button className="btn primary" disabled={busy} onClick={() => accept([s])}>OK</button>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="btnrow bottom">
            <button className="btn" onClick={() => { setSeed(seed + 1); setHandled(new Set()); setOverrides({}); }}>ほかの ていあん</button>
            <button className="btn primary" disabled={busy} onClick={() => accept(pending)}>ぜんぶ OK</button>
          </div>
        </>
      )}
      {settings.rejectedPairs.length > 0 && (
        <p className="center">
          <button className="btn link" onClick={() => patchSettings({ rejectedPairs: [] })}>「ちがう」に した {settings.rejectedPairs.length}くみを もういちど ていあんに 入れる</button>
        </p>
      )}
      {hearts && <HeartOverlay a={byId.get(hearts[0])} b={byId.get(hearts[1])} label={`${nameOf(hearts[0])} と ${nameOf(hearts[1])} が 親友に なったよ！`} onClose={() => setHearts(null)} />}
    </div>
  );
}
