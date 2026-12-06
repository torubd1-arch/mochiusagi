// まだ作っていないしせつ（じゅんびちゅうの看板）
import { FACILITIES, FacilityArt } from '../parts/facilities';
import { TopBar } from '../parts/common';
import { go } from '../router';

export function ComingSoon({ k }: { k: string }) {
  const f = FACILITIES.find((x) => x.key === k);
  if (!f) {
    return (
      <div className="screen">
        <TopBar title="？" parent="" />
        <p className="empty">この ばしょは 見つからなかったよ</p>
      </div>
    );
  }
  return (
    <div className="screen soon-screen">
      <TopBar title={f.name} parent="" />
      <div className="soon-body felt butter">
        <FacilityArt f={f} size={180} />
        <h2>{f.name}</h2>
        <p>{f.desc}</p>
        <div className="soon-sign">ただいま じゅんびちゅう</div>
        <p className="muted">村の 大工さんが いっしょうけんめい 作っているよ。もうすこし まってね。</p>
        <button className="btn primary" onClick={() => go('')}>村に もどる</button>
      </div>
    </div>
  );
}
