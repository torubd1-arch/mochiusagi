/* ページ内の小さな地図（駅・城・史跡・武将の足跡） */
(function () {
  "use strict";
  var boxes = document.querySelectorAll(".map-box[data-points]");
  if (!boxes.length) return;
  var s = document.createElement("script");
  s.src = (window.SITE_ROOT || "") + "assets/js/leaflet-loader.js";
  s.onload = function () {
    window.loadLeaflet().then(function (L) {
      Array.prototype.forEach.call(boxes, function (el) {
        var pts = JSON.parse(el.getAttribute("data-points"));
        var numbered = el.getAttribute("data-numbered") === "1";
        var map = window.makeBaseMap(L, el);
        var latlngs = [];
        pts.forEach(function (p) {
          var m = L.marker([p.lat, p.lng], { icon: window.pinIcon(L, p.kind, numbered ? p.n : null), title: p.name }).addTo(map);
          var d = document.createElement("div");
          var t = document.createElement(p.url ? "a" : "strong");
          if (p.url) t.href = p.url; // ページから見た相対パス
          t.textContent = p.name;
          d.appendChild(t);
          m.bindPopup(d);
          latlngs.push([p.lat, p.lng]);
        });
        if (latlngs.length === 1) map.setView(latlngs[0], 15);
        else map.fitBounds(latlngs, { padding: [28, 28], maxZoom: 16 });
      });
    }).catch(function () {
      Array.prototype.forEach.call(boxes, function (el) { el.innerHTML = '<p class="map-fallback">地図を読み込めませんでした。「地図で見る」のリンクをご利用ください。</p>'; });
    });
  };
  document.head.appendChild(s);
})();
