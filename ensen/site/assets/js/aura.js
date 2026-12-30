/* 勢力図の「色の広がり」。城のまわりに、勢力の色の丸いぼかしを描く。
   大きさ・濃さ・替わる速さは faction-rules.js の AURA で変える。
   使い方: var aura = makeAura(L, map); aura.set([{ id, lat, lng, faction, color }]); aura.show(true) */
(function () {
  "use strict";
  window.makeAura = function (L, map) {
    var A = window.FactionRules.AURA, PAD = 0.5; // PAD: 画面の外にも描いておく割合（動かしたときに切れないように）
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var canvas = document.createElement("canvas"), g = canvas.getContext("2d");
    var work = document.createElement("canvas"), w = work.getContext("2d");
    var items = {}, on = true, timer = 0, last = 0, origin, zoom;

    // 地図の画像と、城の印・名前の間に置く
    map.createPane("aura").style.zIndex = 250;
    var layer = L.svgOverlay(canvas, map.getBounds(), { pane: "aura", interactive: false }).addTo(map);
    canvas.setAttribute("aria-hidden", "true");

    // ぼかしなので粗く描いて引きのばす（スマホでも軽い）
    function place() {
      var size = map.getSize(), pad = size.multiplyBy(PAD), full = size.add(pad.multiplyBy(2));
      zoom = map.getZoom();
      origin = map.containerPointToLayerPoint(pad.multiplyBy(-1)).round();
      layer.setBounds(L.latLngBounds(map.layerPointToLatLng(origin), map.layerPointToLatLng(origin.add(full))));
      canvas.width = work.width = Math.max(1, Math.round(full.x * A.resolution));
      canvas.height = work.height = Math.max(1, Math.round(full.y * A.resolution));
      paint();
    }

    function paint() {
      var W = canvas.width, H = canvas.height, groups = {};
      g.clearRect(0, 0, W, H);
      Object.keys(items).forEach(function (k) {
        var s = items[k];
        if (s.v <= 0) return;
        // 地図の上のきょり（km）を、いまの拡大率での点の数に直す
        var r = A.km * 1000 / (40075016.686 * Math.cos(s.lat * Math.PI / 180) / (256 * Math.pow(2, zoom))) * A.resolution;
        var p = map.latLngToLayerPoint([s.lat, s.lng]).subtract(origin).multiplyBy(A.resolution);
        if (p.x < -r || p.y < -r || p.x > W + r || p.y > H + r) return;
        (groups[s.faction] = groups[s.faction] || []).push([p.x, p.y, r, s]);
      });
      // 勢力ごとにまとめてから重ねる。同じ勢力はつながって見え、何城重なっても決めた濃さより濃くならない。
      // 城の少ない勢力をあとに描き、大きな勢力にかくれないようにする
      Object.keys(groups).sort(function (a, b) { return groups[b].length - groups[a].length; }).forEach(function (f) {
        w.clearRect(0, 0, W, H);
        groups[f].forEach(function (c) {
          var grad = w.createRadialGradient(c[0], c[1], 0, c[0], c[1], c[2]), rgb = parseInt(c[3].color.slice(1), 16);
          A.stops.forEach(function (s) { grad.addColorStop(s[0], "rgba(" + (rgb >> 16) + "," + (rgb >> 8 & 255) + "," + (rgb & 255) + "," + s[1] * c[3].v + ")"); });
          w.fillStyle = grad;
          w.beginPath(); w.arc(c[0], c[1], c[2], 0, 7); w.fill();
        });
        g.globalAlpha = A.opacity;
        g.drawImage(work, 0, 0);
        g.globalAlpha = 1;
      });
    }

    // 少しずつ、出す・消す
    function step(now) {
      var d = still ? 1 : Math.min(1, (now - last) / A.fadeMs), moving = false;
      last = now;
      Object.keys(items).forEach(function (k) {
        var s = items[k], goal = on && s.want ? 1 : 0;
        s.v = goal > s.v ? Math.min(goal, s.v + d) : Math.max(goal, s.v - d);
        if (s.v !== goal) moving = true;
        else if (!s.want) delete items[k];
      });
      paint();
      timer = moving ? requestAnimationFrame(step) : 0;
    }
    function start() { if (!timer) { last = performance.now(); timer = requestAnimationFrame(step); } }

    map.on("moveend resize", place);
    place();
    return {
      set: function (list) {
        Object.keys(items).forEach(function (k) { items[k].want = false; });
        list.forEach(function (c) {
          var k = c.id + "/" + c.faction; // 城主が替わっても、勢力が同じなら、ちらつかせない
          if (!items[k]) items[k] = { lat: c.lat, lng: c.lng, faction: c.faction, color: c.color, v: 0 };
          items[k].want = true;
        });
        start();
      },
      show: function (yes) { on = yes; start(); },
    };
  };
})();
