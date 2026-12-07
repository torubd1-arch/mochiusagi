// 地図の じゅんび（Leaflet ＋ OpenStreetMap の 地図の 絵）
// 地図の 絵を もらうとき、OpenStreetMap には 見ている 場所と 大きさ だけが つたわる。
// しゃしん・名前・プロフィールは おくらない（ピンの しゃしんは この たんまつの 中で かさねている）。
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export const JAPAN: [number, number] = [36.2, 138.25];

export function createMap(el: HTMLElement, opts: { center?: [number, number]; zoom?: number } = {}): L.Map {
  const map = L.map(el, {
    center: opts.center ?? JAPAN,
    zoom: opts.zoom ?? 5,
    zoomControl: true,
    attributionControl: true,
    tapTolerance: 20,
  });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    minZoom: 3,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    crossOrigin: false,
  }).addTo(map);
  map.attributionControl.setPrefix(false);
  return map;
}

/** 写真の まるい ピン */
export function photoPin(url: string | null, count = 1, selected = false): L.DivIcon {
  const img = url ? `<img src="${url}" alt="" />` : '<span class="pin-paw">🧸</span>';
  return L.divIcon({
    className: `photo-pin ${selected ? 'sel' : ''}`,
    html: `<span class="pin-ring">${img}</span>${count > 1 ? `<b class="pin-count">${count}</b>` : ''}<span class="pin-tail"></span>`,
    iconSize: [56, 66],
    iconAnchor: [28, 64],
  });
}

/** えらんだ 場所の しるし */
export function plainPin(): L.DivIcon {
  return L.divIcon({ className: 'plain-pin', html: '<span>📍</span>', iconSize: [40, 40], iconAnchor: [20, 38] });
}

export { L };
