// おでかけマップ：思い出の 場所を 地図に ならべる
import { useEffect, useMemo, useRef, useState } from 'react';
import { loadPhotoUrl, useVillage } from '../store';
import { go } from '../router';
import { Empty, TopBar } from '../parts/common';
import { MemoryCard } from '../screens/Album';
import { createMap, photoPin, L } from './leaflet';
import { groupByPlace, hasLocation, sortMemories } from '../../logic/memories';

export default function OdekakeScreen({ focus }: { focus?: string }) {
  const { memories, plushies, getMedia } = useVillage();
  const [who, setWho] = useState('');
  const located = useMemo(() => memories.filter(hasLocation).filter((m) => !who || m.plushIds.includes(who)), [memories, who]);
  const groups = useMemo(() => groupByPlace(located), [located]);
  const [sel, setSel] = useState<string | null>(() => {
    const m = focus ? memories.find((x) => x.id === focus) : undefined;
    return m && hasLocation(m) ? `${m.place.lat.toFixed(3)},${m.place.lng.toFixed(3)}` : null;
  });
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const fitted = useRef(false);

  useEffect(() => {
    if (!box.current) return;
    const map = createMap(box.current);
    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);
    map.on('click', () => setSel(null));
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // ピンを おきなおす
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    let alive = true;
    layer.clearLayers();
    for (const g of groups) {
      const cover = g.items.find((m) => m.photoIds.length)?.photoIds[0];
      const marker = L.marker([g.lat, g.lng], { icon: photoPin(null, g.items.length, g.key === sel), title: g.name || 'ばしょ', keyboard: true })
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          setSel(g.key);
        })
        .addTo(layer);
      if (cover) void loadPhotoUrl(getMedia, cover).then((u) => alive && marker.setIcon(photoPin(u, g.items.length, g.key === sel)));
    }
    if (!fitted.current && groups.length) {
      fitted.current = true;
      const focusG = sel ? groups.find((g) => g.key === sel) : undefined;
      if (focusG) map.setView([focusG.lat, focusG.lng], 13);
      else if (groups.length === 1) map.setView([groups[0].lat, groups[0].lng], 12);
      else map.fitBounds(L.latLngBounds(groups.map((g) => [g.lat, g.lng] as [number, number])), { padding: [40, 40], maxZoom: 13 });
    }
    return () => {
      alive = false;
    };
  }, [groups, sel, getMedia]);

  const selected = groups.find((g) => g.key === sel);
  const others = sortMemories(memories.filter((m) => !hasLocation(m) && m.place?.name && (!who || m.plushIds.includes(who))));

  return (
    <div className="screen odekake">
      <TopBar
        title="おでかけマップ"
        parent=""
        right={
          <button className="iconbtn plus" onClick={() => go('album/new')} aria-label="思い出を 書く">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        }
      />
      <div className="filters">
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="ぬいぐるみ" data-testid="odekake-who">
          <option value="">みんなの おでかけ</option>
          {[...plushies].sort((a, b) => a.residentNo - b.residentNo).map((p) => (
            <option key={p.id} value={p.id}>{p.name}の おでかけ</option>
          ))}
        </select>
        <span className="muted small">{groups.length}かしょ</span>
      </div>
      <div className="odekake-map-wrap">
        <div ref={box} className="odekake-map" data-testid="odekake-map" />
        {!groups.length && <div className="map-empty">まだ 地図に のった 思い出は ないよ。<br />思い出を 書くときに「地図で えらぶ」を つかってね</div>}
      </div>
      <p className="muted small center">地図の 絵は OpenStreetMap から とどきます。しゃしん・名前は おくりません。</p>

      {selected && (
        <section className="felt butter panel">
          <h2>📍 {selected.name || 'この ばしょ'}</h2>
          <div className="mem-grid">
            {selected.items.map((m) => (
              <MemoryCard key={m.id} m={m} />
            ))}
          </div>
        </section>
      )}

      <section className="felt mint panel">
        <h2>{who ? 'この子の おでかけ' : 'おでかけ した ところ'}</h2>
        {groups.length ? (
          <ul className="mini-list">
            {groups.map((g) => (
              <li key={g.key}>
                <button
                  onClick={() => {
                    setSel(g.key);
                    mapRef.current?.setView([g.lat, g.lng], 13);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  <span className="pin-mini">📍</span>
                  <span>{g.name || 'ばしょ'}</span>
                  <b className="days">{g.items.length}かい</b>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>おでかけの 思い出を 書くと ここに ならぶよ</Empty>
        )}
        {others.length > 0 && (
          <>
            <h3 className="sub">地図に しるしが ない おでかけ</h3>
            <ul className="mini-list">
              {others.map((m) => (
                <li key={m.id}>
                  <button onClick={() => go(`album/${m.id}`)}>
                    <span className="pin-mini">🏷️</span>
                    <span>{m.place!.name}（{m.title}）</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
