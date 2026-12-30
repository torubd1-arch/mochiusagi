/* 戦国時代の勢力図：年を動かすと、城の色（その年の城主の勢力）が変わる */
(function () {
  "use strict";
  var el = document.getElementById("big-map");
  if (!el) return;
  var root = window.SITE_ROOT || "";
  var $ = function (id) { return document.getElementById(id); };
  var range = $("map-year"), out = $("map-year-text"), legend = $("map-factions"), panel = $("map-panel"), events = $("map-events");
  var rules = window.FactionRules, OTHER = rules.OTHER, holderAt = rules.holderAt; // 決まりは faction-rules.js
  var data, map, aura, L, year, only = null, picked = null, layers = {}, castles = [];

  function make(tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }
  function link(name, url, cls) { var a = make("a", name, cls); a.href = root + url; return a; }
  function button(cls, fn) { var b = make("button", "", cls); b.type = "button"; b.addEventListener("click", fn); return b; }
  function faction(id) { return rules.faction(data, id); }
  function short(f) { return f.name.replace(/（.*/, ""); }
  function small() { return map.getZoom() < 9.5; }
  function km(a, b) { var r = Math.PI / 180; return Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 111 * Math.cos(a.lat * r)); }

  function icon(c, h) {
    if (!h) return L.divIcon({ className: "", html: '<span class="fm fm-none"></span>', iconSize: [28, 28], iconAnchor: [14, 14] });
    var f = faction(h.faction), s = make("span", f === OTHER ? "他" : f.name.charAt(0), "fm" + (picked === c ? " is-picked" : "") + (small() ? " is-small" : ""));
    s.style.background = f.color;
    return L.divIcon({ className: "", html: s.outerHTML, iconSize: [30, 30], iconAnchor: [15, 15] });
  }

  var render = function () {
    out.textContent = year + "年";
    range.value = year;
    var count = {};
    layers.castle.clearLayers(); layers.none.clearLayers();
    castles = [];
    data.castles.forEach(function (c) {
      var h = holderAt(c, year), id = h ? faction(h.faction).id : null;
      if (h) count[id] = (count[id] || 0) + 1;
      if (only !== null && id !== only) return;
      if (!h && !$("map-unknown").checked) return;
      var m = L.marker([c.lat, c.lng], { icon: icon(c, h), title: c.name, zIndexOffset: h ? 500 : 0 });
      m.on("click", function () { showCastle(c); });
      (h ? layers.castle : layers.none).addLayer(m);
      castles.push({ c: c, h: h, m: m });
    });
    // 色の広がりは、所属勢力が分かる城だけ
    aura.set(castles.filter(function (x) { return x.h && faction(x.h.faction) !== OTHER; }).map(function (x) {
      return { id: x.c.id, lat: x.c.lat, lng: x.c.lng, faction: x.h.faction, color: faction(x.h.faction).color };
    }));
    legend.textContent = "";
    Object.keys(count).sort(function (a, b) { return (a === "") - (b === "") || count[b] - count[a]; }).forEach(function (id) {
      var b = button("", function () { only = only === id ? null : id; render(); if (only !== null) fitKnown(); });
      var sw = make("span", "", "sw"); sw.style.background = faction(id).color;
      b.appendChild(sw); b.appendChild(document.createTextNode(short(faction(id)) + " " + count[id]));
      b.setAttribute("aria-pressed", only === id ? "true" : "false");
      legend.appendChild(b);
    });
    if (only !== null && !count[only]) { only = null; return render(); }
    if (!legend.children.length) legend.appendChild(make("span", "この年は、城主を資料で確かめられた城がまだありません。", "note"));
    names();
    showEvents();
    if (picked) showCastle(picked, true);
  };

  // 城の名前を、重ならない分だけ出す
  function names() {
    var used = [], size = map.getSize(), z = map.getZoom();
    castles.forEach(function (x) { if (x.h) { var p = map.latLngToContainerPoint(x.m.getLatLng()); used.push([p.x - 13, p.y - 13, p.x + 13, p.y + 13]); } });
    castles.slice().sort(function (a, b) { return (b.c === picked) - (a.c === picked) || !!b.h - !!a.h; }).forEach(function (x) {
      x.m.unbindTooltip();
      if (!x.h && z < 11 && x.c !== picked) return;
      var p = map.latLngToContainerPoint(x.m.getLatLng()), w = x.c.name.length * 13 + 10;
      if (p.x < 0 || p.y < 0 || p.x > size.x || p.y > size.y) return;
      var side = [["right", p.x + 16, p.y - 9], ["left", p.x - 16 - w, p.y - 9], ["bottom", p.x - w / 2, p.y + 16], ["top", p.x - w / 2, p.y - 34]].find(function (s) {
        return s[1] > 2 && s[1] + w < size.x - 2 && !used.some(function (u) { return s[1] < u[2] && s[1] + w > u[0] && s[2] < u[3] && s[2] + 18 > u[1]; });
      });
      if (!side) return;
      used.push([side[1], side[2], side[1] + w, side[2] + 18]);
      var d = { right: [14, 0], left: [-14, 0], bottom: [0, 14], top: [0, -14] }[side[0]];
      x.m.bindTooltip(x.c.name, { permanent: true, direction: side[0], offset: d, className: "fm-name" });
    });
  }

  function showCastle(c, keep) {
    picked = c;
    if (!keep) { render(); return; }
    var h = holderAt(c, year);
    panel.textContent = "";
    var x = button("rm-close", function () { picked = null; panel.textContent = ""; render(); }); x.textContent = "×"; x.setAttribute("aria-label", "閉じる");
    panel.appendChild(x);
    var n = make("p", "", "rm-name"); n.appendChild(link(c.name, c.url)); panel.appendChild(n);
    panel.appendChild(make("p", year + "年の城主：" + (h ? (h.name || "") + (h.faction ? "（" + short(faction(h.faction)) + "）" : "") : "資料で確かめられていません")));
    if (c.lords.length) {
      var d = make("details"), ul = make("ul"); d.appendChild(make("summary", "城主のうつりかわり（" + c.lords.length + "）"));
      c.lords.forEach(function (l) { ul.appendChild(make("li", l)); }); d.appendChild(ul); panel.appendChild(d);
    }
    var near = data.stations.filter(function (s) { return s.done; }).map(function (s) { return [km(c, s), s]; }).sort(function (a, b) { return a[0] - b[0]; })[0];
    var p = make("p", "", "map-go"); p.appendChild(link("城のページ", c.url, "btn"));
    if (near && near[0] < 5) p.appendChild(link("近くの駅：" + near[1].name, near[1].url));
    panel.appendChild(p);
    // 選んだ城が紹介の下にかくれたら、上へずらす
    var over = map.latLngToContainerPoint([c.lat, c.lng]).y - (map.getSize().y - panel.offsetHeight - 40);
    if (over > 0) map.panBy([0, over]);
  }

  // このころのできごと（選んだ年に近い順に5件まで、年の順に並べる）
  function showEvents() {
    var list = data.events.filter(function (e) { return Math.abs(e.y - year) <= 3; })
      .sort(function (a, b) { return Math.abs(a.y - year) - Math.abs(b.y - year); }).slice(0, 5).sort(function (a, b) { return a.y - b.y; });
    events.textContent = "";
    if (!list.length) { events.appendChild(make("p", "この年の前後3年のできごとは、まだ収録していません。", "note")); return; }
    var ul = make("ul", "", "list");
    list.forEach(function (e) { var li = make("li"); li.appendChild(make("span", e.d + " ", "date")); li.appendChild(e.u ? link(e.t, e.u) : document.createTextNode(e.t)); ul.appendChild(li); });
    events.appendChild(ul);
  }

  function fitKnown() {
    var p = castles.filter(function (x) { return x.h; }).map(function (x) { return x.m.getLatLng(); });
    if (p.length) map.fitBounds(p, { padding: [30, 30], maxZoom: 12 });
  }
  function setYear(y) { year = Math.max(Number(range.min), Math.min(Number(range.max), y)); render(); }

  function toggleLayer(id, name, kind) {
    var box = $(id), group = L.layerGroup();
    data[name].forEach(function (s) {
      var m = L.marker([s.lat, s.lng], { icon: window.pinIcon(L, kind), title: s.name });
      var d = make("div"); d.appendChild(link(kind === "station" ? s.name + "駅の戦国史" : s.name, s.url)); m.bindPopup(d); group.addLayer(m);
    });
    function apply() { if (box.checked) group.addTo(map); else group.remove(); }
    box.addEventListener("change", apply); apply();
  }

  fetch(root + el.getAttribute("data-src")).then(function (r) { return r.json(); }).then(function (d) { data = d; return window.loadLeaflet(); }).then(function (leaflet) {
    L = leaflet;
    map = window.makeBaseMap(L, el, { scrollWheelZoom: true, zoomSnap: 0.25 });
    map.setView([34.8, 135.4], 9);
    aura = window.makeAura(L, map);
    $("map-aura").addEventListener("change", function () { aura.show(this.checked); });
    if (!$("map-aura").checked) aura.show(false);
    layers.none = L.layerGroup().addTo(map); layers.castle = L.layerGroup().addTo(map);
    data.territories.forEach(function (t) { t.layer = L.geoJSON({ type: "Feature", geometry: t.geometry, properties: {} }, { interactive: false, style: { color: faction(t.faction).color, weight: 2, fillOpacity: t.certainty === "sourced" ? 0.28 : 0.1, dashArray: t.certainty === "sourced" ? null : t.certainty === "estimated" ? "6 6" : "2 6" } }); });
    var draw = render;
    render = function () { data.territories.forEach(function (t) { if (t.year === year) t.layer.addTo(map); else t.layer.remove(); }); draw(); };
    // 開いたときは、城主の分かる城がいちばん多い年にする
    setYear(rules.startYear(data));
    fitKnown();
    toggleLayer("map-stations", "stations", "station"); toggleLayer("map-spots", "spots", "spot");
    $("map-unknown").addEventListener("change", render);
    map.on("moveend", names);
    var was = small(); map.on("zoomend", function () { if (small() !== was) { was = small(); render(); } });
    range.addEventListener("input", function () { setYear(Number(range.value)); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-step]"), function (b) { b.addEventListener("click", function () { setYear(year + Number(b.getAttribute("data-step"))); }); });
  }).catch(function () {
    el.innerHTML = '<p class="map-fallback">地図を読み込めませんでした。通信環境を確認してください。</p>';
  });
})();
