/* Leaflet（同梱）を必要なときだけ読み込み、地理院タイルの地図を作る共通部品 */
(function () {
  "use strict";
  var loading = null;
  window.loadLeaflet = function () {
    if (window.L) return Promise.resolve(window.L);
    if (loading) return loading;
    var root = window.SITE_ROOT || "";
    loading = new Promise(function (resolve, reject) {
      var css = document.createElement("link");
      css.rel = "stylesheet"; css.href = root + "assets/vendor/leaflet/leaflet.css";
      document.head.appendChild(css);
      var s = document.createElement("script");
      s.src = root + "assets/vendor/leaflet/leaflet.js";
      s.onload = function () { resolve(window.L); };
      s.onerror = reject;
      document.head.appendChild(s);
    });
    return loading;
  };
  window.makeBaseMap = function (L, el, opts) {
    el.innerHTML = "";
    var map = L.map(el, Object.assign({ scrollWheelZoom: false, tap: true }, opts || {}));
    L.tileLayer("https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png", {
      attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">地理院タイル</a>',
      maxZoom: 18, minZoom: 5,
    }).addTo(map);
    return map;
  };
  window.pinIcon = function (L, kind, n) {
    if (n) return L.divIcon({ className: "", html: '<div class="pin-num">' + n + "</div>", iconSize: [24, 24], iconAnchor: [12, 12] });
    var cls = kind === "station" ? "pin-station" : kind === "castle" ? "pin-castle" : "pin-spot";
    return L.divIcon({ className: "", html: '<div class="pin ' + cls + '"></div>', iconSize: [14, 14], iconAnchor: [7, 7] });
  };
})();
