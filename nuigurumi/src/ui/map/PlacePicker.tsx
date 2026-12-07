// 地図で 場所を えらぶ（タップで しるし。GPS は ボタンを おして ゆるしたときだけ）
import { useEffect, useRef, useState } from 'react';
import { Confirm, Sheet } from '../parts/common';
import { createMap, plainPin, L } from './leaflet';
import { validLatLng } from '../../logic/memories';
import type { Place } from '../../data/types';

export default function PlacePicker({ initial, onPick, onClose }: { initial: Place | null; onPick: (lat: number, lng: number) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const [pos, setPos] = useState<[number, number] | null>(initial?.lat !== undefined && initial.lng !== undefined ? [initial.lat, initial.lng] : null);
  const [askGps, setAskGps] = useState(false);
  const [gpsMsg, setGpsMsg] = useState('');

  const place = (lat: number, lng: number, pan = false) => {
    if (!validLatLng(lat, lng)) return;
    setPos([lat, lng]);
    const map = mapRef.current;
    if (!map) return;
    if (markerRef.current) markerRef.current.setLatLng([lat, lng]);
    else markerRef.current = L.marker([lat, lng], { icon: plainPin(), draggable: true }).addTo(map).on('dragend', (e) => {
      const ll = (e.target as L.Marker).getLatLng();
      setPos([ll.lat, ll.lng]);
    });
    if (pan) map.setView([lat, lng], Math.max(map.getZoom(), 15));
  };

  useEffect(() => {
    if (!box.current) return;
    const map = createMap(box.current, pos ? { center: pos, zoom: 14 } : {});
    mapRef.current = map;
    if (pos) place(pos[0], pos[1]);
    map.on('click', (e: L.LeafletMouseEvent) => place(e.latlng.lat, e.latlng.lng));
    // シートが ひらききってから 大きさを はかりなおす
    const t = setTimeout(() => map.invalidateSize(), 250);
    return () => {
      clearTimeout(t);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // 最初の 1 回だけ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const useGps = () => {
    setAskGps(false);
    if (!navigator.geolocation) {
      setGpsMsg('この たんまつでは いまの ばしょを しらべられないよ');
      return;
    }
    setGpsMsg('しらべています…');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGpsMsg('');
        place(p.coords.latitude, p.coords.longitude, true);
      },
      () => setGpsMsg('ばしょを しらべられなかったよ。地図を タップして えらんでね'),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 },
    );
  };

  return (
    <Sheet open onClose={onClose} title="地図で ばしょを えらぶ" wide>
      <p className="hint">地図を うごかして、行った ところを タップしてね。しるしは ゆびで うごかせるよ。</p>
      <div ref={box} className="picker-map" data-testid="picker-map" />
      <p className="muted small">地図の 絵は OpenStreetMap から とどきます。しゃしんや 名前は おくりません。</p>
      {gpsMsg && <p className="hint">{gpsMsg}</p>}
      <div className="btnrow wrap">
        <button className="btn" onClick={() => setAskGps(true)}>いまいる ばしょ</button>
        <button className="btn primary" disabled={!pos} onClick={() => pos && onPick(pos[0], pos[1])} data-testid="place-ok">
          ここに する
        </button>
      </div>
      <Confirm open={askGps} title="いまいる ばしょを しらべる？" okText="しらべる" onCancel={() => setAskGps(false)} onOk={useGps}>
        <p>この たんまつの ばしょ（GPS）を つかって、地図に しるしを つけます。</p>
        <p className="muted">ばしょは この 思い出に だけ ほぞんされ、ほかへは おくりません。このあと ブラウザが「ゆるしますか？」と きいてきます。</p>
      </Confirm>
    </Sheet>
  );
}
