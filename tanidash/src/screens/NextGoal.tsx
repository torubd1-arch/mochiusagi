// つぎに ひらく きせかえと、あと いくつ
import { DEFAULT_LOOK, nextCosmetic, withItem, type Look } from '../store/cosmetics';
import { Robot } from '../ui/Robot';
import { useApp } from '../app/ctx';

export function NextGoal({ crystals }: { crystals: number }) {
  const { data } = useApp();
  const n = nextCosmetic(crystals);
  if (!n) return <p className="next-goal done">🎉 きせかえ ぜんぶ そろった！</p>;
  const look: Look = withItem(data.robot ?? DEFAULT_LOOK, n.slot, n.id);
  const pct = Math.min(100, Math.round((crystals / n.need) * 100));
  return (
    <div className="next-goal" aria-label={`つぎの きせかえ ${n.name} まで あと クリスタル ${n.need - crystals}こ`}>
      <span className="ng-pic"><Robot look={look} size={64} mood="happy" label={n.name} /></span>
      <div className="ng-body">
        <span className="ng-text">つぎは <b>{n.name}</b>！ あと 💎<b>{n.need - crystals}</b></span>
        <span className="ng-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
      </div>
    </div>
  );
}
