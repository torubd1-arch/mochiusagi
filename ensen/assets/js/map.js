/* 戦国時代の勢力図（年代切り替え） */
(function () {
  "use strict";
  var el = document.getElementById("big-map");
  if (!el) return;
  var root = window.SITE_ROOT || "";
  var info = document.getElementById("year-info");
  var state = { year: null, layers: { station: true, castle: true, spot: true, territory: true, visited: false } };
  var data, map, L, groups = {};

  function holderAt(c, year) {
    for (var i = 0; i < c.holders.length; i++) { var h = c.holders[i]; if (h.from <= year && year <= h.to) return h; }
    return null;
  }
  function faction(id) { for (var i = 0; i < data.factions.length; i++) if (data.factions[i].id === id) return data.factions[i]; return null; }
  function text(tag, s, cls) { var e = document.createElement(tag); e.textContent = s; if (cls) e.className = cls; return e; }
  function link(name, url) { var a = document.createElement("a"); a.href = root + url; a.textContent = name; return a; }

  function render() {
    Object.keys(groups).forEach(function (k) { groups[k].clearLayers(); });
    var y = state.year;
    var visits = window.VisitStore ? window.VisitStore.all() : {};
    var onlyVisited = state.layers.visited;
    var present = {};
    if (state.layers.territory) {
      data.territories.filter(function (t) { return t.year === y; }).forEach(function (t) {
        var f = faction(t.faction) || { name: t.faction, color: "#888" };
        present[t.faction] = true;
        var style = { color: f.color, weight: 2, fillColor: f.color, fillOpacity: 0.28 };
        if (t.certainty === "estimated") { style.dashArray = "6 6"; style.fillOpacity = 0.1; }
        if (t.certainty === "disputed") { style.dashArray = "2 6"; style.fillOpacity = 0.18; }
        var layer = L.geoJSON({ type: "Feature", geometry: t.geometry, properties: {} }, { style: function () { return style; } });
        var d = document.createElement("div");
        d.appendChild(text("strong", f.name + "（" + y + "年）"));
        d.appendChild(text("div", t.certainty === "sourced" ? "出典のある範囲" : t.certainty === "estimated" ? "推定の範囲" : "係争中の範囲"));
        if (t.label) d.appendChild(text("div", t.label));
        if (t.sources.length) d.appendChild(text("div", "出典：" + t.sources.join("／")));
        layer.bindPopup(d);
        layer.on("click", function () { showFaction(t.faction); });
        groups.territory.addLayer(layer);
      });
    }
    if (state.layers.castle) {
      data.castles.forEach(function (c) {
        if (onlyVisited && !(visits["castle:" + c.id] && visits["castle:" + c.id].visited)) return;
        var h = holderAt(c, y);
        var f = h ? faction(h.faction) : null;
        if (h) present[h.faction] = true;
        var color = f ? f.color : "#8a8478";
        var m = L.circleMarker([c.lat, c.lng], { radius: 9, color: "#fff", weight: 2, fillColor: color, fillOpacity: 1 });
        var d = document.createElement("div");
        d.appendChild(link(c.name, c.url));
        d.appendChild(text("div", c.type + (h ? "・" + y + "年の城主：" + (h.name || "") + "（" + (f ? f.name : h.faction) + "）" : "・" + y + "年の城主：調査中／不明")));
        m.bindPopup(d);
        if (h) m.on("click", function () { showFaction(h.faction); });
        groups.castle.addLayer(m);
      });
    }
    if (state.layers.spot) {
      data.spots.forEach(function (s) {
        if (onlyVisited && !(visits["spot:" + s.id] && visits["spot:" + s.id].visited)) return;
        var m = L.marker([s.lat, s.lng], { icon: window.pinIcon(L, "spot"), title: s.name });
        var d = document.createElement("div"); d.appendChild(link(s.name, s.url)); d.appendChild(text("div", s.kind));
        m.bindPopup(d);
        groups.spot.addLayer(m);
      });
    }
    if (state.layers.station) {
      data.stations.forEach(function (s) {
        var m = L.marker([s.lat, s.lng], { icon: window.pinIcon(L, "station"), title: s.name + "駅", opacity: s.done ? 1 : 0.55 });
        var d = document.createElement("div"); d.appendChild(link(s.name + "駅の戦国史", s.url)); d.appendChild(text("div", s.done ? "収録済み" : "未調査"));
        m.bindPopup(d);
        groups.station.addLayer(m);
      });
    }
    // 年代の説明
    info.textContent = "";
    var ids = Object.keys(present);
    info.appendChild(text("strong", y + "年の勢力"));
    if (!ids.length) {
      info.appendChild(text("p", "この年代の勢力（城主・勢力範囲）は、出典を確認した情報がまだありません。調査済みの地域・年代から順に表示します。"));
    } else {
      var ul = document.createElement("ul");
      ids.forEach(function (id) {
        var f = faction(id) || { name: id, color: "#888" };
        var li = document.createElement("li");
        var b = document.createElement("button"); b.type = "button"; b.textContent = f.name; b.className = "linklike";
        b.style.borderLeft = "10px solid " + f.color; b.style.paddingLeft = "6px"; b.style.background = "none"; b.style.border = "0"; b.style.borderLeft = "10px solid " + f.color; b.style.cursor = "pointer";
        b.addEventListener("click", function () { showFaction(id); });
        li.appendChild(b); ul.appendChild(li);
      });
      info.appendChild(ul);
    }
  }

  function showFaction(id) {
    var f = faction(id);
    if (!f) return;
    var y = state.year;
    info.textContent = "";
    info.appendChild(text("strong", f.name + "（" + y + "年）"));
    if (f.description) info.appendChild(text("p", f.description));
    var held = data.castles.filter(function (c) { var h = holderAt(c, y); return h && h.faction === id; });
    if (held.length) {
      info.appendChild(text("p", "この年に属していた城："));
      var ul = document.createElement("ul");
      held.forEach(function (c) { var li = document.createElement("li"); li.appendChild(link(c.name, c.url)); ul.appendChild(li); });
      info.appendChild(ul);
    }
  }

  function setYear(y) {
    state.year = y;
    Array.prototype.forEach.call(document.querySelectorAll(".year-switch button"), function (b) {
      b.setAttribute("aria-pressed", Number(b.getAttribute("data-year")) === y ? "true" : "false");
    });
    render();
  }

  fetch(root + el.getAttribute("data-src")).then(function (r) { return r.json(); }).then(function (d) {
    data = d;
    return window.loadLeaflet();
  }).then(function (leaflet) {
    L = leaflet;
    map = window.makeBaseMap(L, el, { scrollWheelZoom: true });
    ["territory", "station", "spot", "castle"].forEach(function (k) { groups[k] = L.layerGroup().addTo(map); });
    var pts = data.stations.map(function (s) { return [s.lat, s.lng]; });
    if (pts.length) map.fitBounds(pts, { padding: [20, 20] }); else map.setView([34.8, 135.4], 11);
    Array.prototype.forEach.call(document.querySelectorAll(".year-switch button"), function (b) {
      b.addEventListener("click", function () { setYear(Number(b.getAttribute("data-year"))); window.track("map_year", { year: b.getAttribute("data-year") }); });
    });
    Array.prototype.forEach.call(document.querySelectorAll(".map-layers input"), function (c) {
      c.addEventListener("change", function () { state.layers[c.getAttribute("data-layer")] = c.checked; render(); });
    });
    setYear(data.years[0]);
  }).catch(function () {
    el.innerHTML = '<p class="map-fallback">地図を読み込めませんでした。通信環境を確認してください。</p>';
  });
})();
