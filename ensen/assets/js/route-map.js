/* 路線図から探す：指やマウスで動かせる路線図（外部の地図は使わない） */
(function () {
  "use strict";
  var box = document.getElementById("route-map");
  if (!box) return;
  var root = window.SITE_ROOT || "";
  var canvas = box.querySelector("canvas"), g = canvas.getContext("2d");
  var panel = document.getElementById("rm-panel"), select = document.getElementById("rm-line");
  var input = document.getElementById("rm-q"), list = document.getElementById("rm-list");
  var FONT = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP",Meiryo,sans-serif';
  var data, W = 0, H = 0, k = 1, tx = 0, ty = 0, kMin = 0.05, kMax = 12;
  var line = -1, picked = -1, labels = [], labelKey = "", queued = false;

  function el(tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }
  function link(text, url, cls) { var a = el("a", text, cls); a.href = root + url; return a; }
  function hira(s) { return s.normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 96); }).replace(/\s|駅$/g, ""); }
  function draw() { if (!queued) { queued = true; requestAnimationFrame(paint); } }
  function onLine(s) { return line < 0 || s.l.indexOf(line) >= 0; }

  // 名前が重ならないように、乗りかえ駅・端の駅・記事のある駅から順に置く
  function layoutLabels(size) {
    var key = k.toFixed(4) + "/" + line + "/" + picked;
    if (key === labelKey) return;
    labelKey = key; labels = [];
    g.font = size + "px " + FONT;
    var cell = 160, grid = {}, seen = {};
    function hit(b, put) {
      for (var x = Math.floor(b[0] / cell); x <= Math.floor(b[2] / cell); x++) for (var y = Math.floor(b[1] / cell); y <= Math.floor(b[3] / cell); y++) {
        var c = grid[x + "," + y] || (grid[x + "," + y] = []);
        if (put) { c.push(b); continue; }
        for (var i = 0; i < c.length; i++) if (b[0] < c[i][2] && b[2] > c[i][0] && b[1] < c[i][3] && b[3] > c[i][1]) return true;
      }
      return false;
    }
    var order = data.order.filter(function (i) { return onLine(data.stations[i]); });
    if (picked >= 0) order = [picked].concat(order.filter(function (i) { return i !== picked; }));
    order.forEach(function (i) {
      var s = data.stations[i], x = s.x * k, y = s.y * k, w = s.w * size, d = 7 + size * 0.1;
      var near = seen[s.n];
      if (near && Math.hypot(near[0] - x, near[1] - y) < 60) return; // 会社ちがいの同じ名前は1つだけ
      var spots = [[x + d, y - size / 2], [x - d - w, y - size / 2], [x - w / 2, y + d], [x - w / 2, y - d - size]];
      for (var n = 0; n < 4; n++) {
        var p = spots[n], b = [p[0] - 2, p[1] - 2, p[0] + w + 2, p[1] + size + 2];
        if (hit(b)) continue;
        hit(b, true); seen[s.n] = [x, y];
        labels.push([i, p[0], p[1]]);
        return;
      }
    });
  }

  function paint() {
    queued = false;
    if (!data) return;
    var dpr = window.devicePixelRatio || 1;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineJoin = g.lineCap = "round";
    var lw = Math.max(2.2, Math.min(7, 2 + k * 1.3)), r = Math.max(1.6, Math.min(6.5, 1.2 + k * 2)), size = k < 0.6 ? 12 : 13;
    function stroke(l, alpha, width) {
      g.globalAlpha = alpha; g.strokeStyle = l.c; g.lineWidth = width;
      l.paths.forEach(function (p) {
        g.beginPath();
        p.forEach(function (i, n) { var s = data.stations[i]; g[n ? "lineTo" : "moveTo"](s.x * k + tx, s.y * k + ty); });
        g.stroke();
      });
      g.globalAlpha = 1;
    }
    data.lines.forEach(function (l, i) { if (i !== line) stroke(l, line < 0 ? 1 : 0.18, lw); });
    if (line >= 0) stroke(data.lines[line], 1, lw + 1.5);
    data.stations.forEach(function (s) {
      var x = s.x * k + tx, y = s.y * k + ty;
      if (x < -10 || y < -10 || x > W + 10 || y > H + 10) return;
      g.globalAlpha = onLine(s) ? 1 : 0.15;
      g.beginPath(); g.arc(x, y, s.l.length > 1 ? r + 1 : r, 0, 7);
      g.fillStyle = s.d ? "#9b2226" : "#fffaf0"; g.fill();
      g.lineWidth = Math.min(2, r * 0.4); g.strokeStyle = "#2b2622"; g.stroke();
    });
    g.globalAlpha = 1;
    layoutLabels(size);
    g.font = size + "px " + FONT; g.textBaseline = "top"; g.lineWidth = 3.5; g.strokeStyle = "rgba(255,250,240,.92)";
    labels.forEach(function (b) {
      var x = b[1] + tx, y = b[2] + ty, s = data.stations[b[0]];
      if (x < -140 || y < -20 || x > W + 10 || y > H + 10) return;
      g.strokeText(s.n, x, y); g.fillStyle = s.d ? "#2b2622" : "#6b6058"; g.fillText(s.n, x, y);
    });
    if (picked >= 0) {
      var p = data.stations[picked];
      g.beginPath(); g.arc(p.x * k + tx, p.y * k + ty, r + 6, 0, 7); g.lineWidth = 3; g.strokeStyle = "#a8842f"; g.stroke();
    }
  }

  function zoomAt(f, x, y) {
    var n = Math.max(kMin, Math.min(kMax, k * f));
    tx = x - (x - tx) * n / k; ty = y - (y - ty) * n / k; k = n; draw();
  }
  function fit(idx) {
    var xs = idx.map(function (i) { return data.stations[i].x; }), ys = idx.map(function (i) { return data.stations[i].y; });
    var x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys);
    var h = H - (panel.offsetHeight ? panel.offsetHeight + 12 : 0);
    k = Math.min(kMax, (W - 70) / Math.max(1, x1 - x0), (h - 70) / Math.max(1, y1 - y0));
    tx = W / 2 - (x0 + x1) / 2 * k; ty = h / 2 - (y0 + y1) / 2 * k; draw();
  }
  function all() { return data.stations.map(function (_, i) { return i; }); }
  function where(f) { return all().filter(function (i) { return f(data.stations[i]); }); }

  function showStation(i, move) {
    var s = data.stations[i];
    if (line >= 0 && s.l.indexOf(line) < 0) setLine(-1, true);
    picked = i;
    panel.textContent = ""; closer();
    var h = el("p", "", "rm-name"); h.appendChild(link(s.n + "駅", "station/" + s.id + ".html"));
    h.appendChild(el("span", s.d ? "収録済み" : "未調査", "badge " + (s.d ? "badge-ok" : "badge-none")));
    panel.appendChild(h);
    if (s.c) panel.appendChild(el("p", s.c, "catch"));
    var p = el("p", "", "rm-lines");
    s.l.forEach(function (n) { var l = data.lines[n], a = link(l.co + " " + l.n, "line/" + l.id + ".html"); a.style.setProperty("--lc", l.c); p.appendChild(a); });
    panel.appendChild(p);
    panel.appendChild(s.d ? link("この駅の戦国史を読む", "station/" + s.id + ".html", "btn") : el("p", "この駅の記事は、まだありません。赤い丸の駅に記事があります。", "note"));
    if (move) k = Math.max(k, 2.5);
    // 紹介の下に駅がかくれないようにする
    var free = H - panel.offsetHeight - 12;
    if (move || s.y * k + ty > free - 20) ty = free / 2 - s.y * k;
    if (move) tx = W / 2 - s.x * k;
    draw();
  }
  function closer() {
    var b = el("button", "×", "rm-close"); b.type = "button"; b.setAttribute("aria-label", "閉じる");
    b.addEventListener("click", function () { panel.textContent = ""; picked = -1; draw(); });
    panel.appendChild(b);
  }
  function setLine(i, keep) {
    line = i; select.value = i < 0 ? "" : data.lines[i].id;
    if (keep) { draw(); return; }
    picked = -1; panel.textContent = "";
    if (i < 0) { fit(all()); return; }
    closer();
    var l = data.lines[i], n = where(function (s) { return s.l.indexOf(i) >= 0; });
    var h = el("p", "", "rm-name"); h.appendChild(link(l.co + " " + l.n, "line/" + l.id + ".html")); panel.appendChild(h);
    panel.appendChild(el("p", n.length + "駅のうち、" + n.filter(function (x) { return data.stations[x].d; }).length + "駅に記事があります。", "note"));
    panel.appendChild(link("駅の順に読む", "line/" + l.id + ".html", "btn"));
    fit(n);
  }

  // 指・マウスの操作
  var touch = {}, moved = 0, gap = 0;
  function at(e) { var b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
  function ids() { return Object.keys(touch); }
  function spread() { var i = ids(), a = touch[i[0]], b = touch[i[1]]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  canvas.addEventListener("pointerdown", function (e) {
    canvas.setPointerCapture(e.pointerId);
    if (!ids().length) moved = 0;
    touch[e.pointerId] = at(e);
    if (ids().length === 2) { gap = spread(); moved = 99; }
  });
  canvas.addEventListener("pointermove", function (e) {
    var o = touch[e.pointerId];
    if (!o) return;
    var p = at(e), n = ids().length;
    moved += Math.abs(p[0] - o[0]) + Math.abs(p[1] - o[1]);
    touch[e.pointerId] = p;
    tx += (p[0] - o[0]) / n; ty += (p[1] - o[1]) / n;
    if (n === 2) { var i = ids(), a = touch[i[0]], b = touch[i[1]], d = spread(); if (gap) zoomAt(d / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = d; }
    draw();
  });
  function up(e) {
    if (!touch[e.pointerId]) return;
    var p = at(e);
    delete touch[e.pointerId]; gap = 0;
    if (e.type !== "pointerup" || moved > 10) return;
    var best = -1, bd = 26;
    data.stations.forEach(function (s, i) {
      if (!onLine(s)) return;
      var d = Math.hypot(s.x * k + tx - p[0], s.y * k + ty - p[1]);
      if (d < bd) { bd = d; best = i; }
    });
    labels.forEach(function (b) { // 名前を押しても選べる
      var s = data.stations[b[0]], x = b[1] + tx, y = b[2] + ty;
      if (bd > 8 && p[0] >= x && p[0] <= x + s.w * 13 && p[1] >= y - 4 && p[1] <= y + 17) best = b[0];
    });
    if (best >= 0) showStation(best);
  }
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("wheel", function (e) { e.preventDefault(); var p = at(e); zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.002)), p[0], p[1]); }, { passive: false });
  canvas.addEventListener("keydown", function (e) {
    var m = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
    if (m) { tx += m[0]; ty += m[1]; draw(); } else if (e.key === "+" || e.key === "=") zoomAt(1.5, W / 2, H / 2); else if (e.key === "-") zoomAt(1 / 1.5, W / 2, H / 2); else return;
    e.preventDefault();
  });

  function resize() {
    var b = box.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, first = !W;
    tx += (b.width - W) / 2; ty += (b.height - H) / 2;
    W = b.width; H = b.height; canvas.width = W * dpr; canvas.height = H * dpr;
    if (first) { tx = ty = 0; }
    draw();
  }

  function suggest() {
    var q = hira(input.value); list.textContent = "";
    if (!q) return [];
    var hits = all().filter(function (i) { var s = data.stations[i]; return hira(s.n).indexOf(q) >= 0 || s.k.indexOf(q) >= 0; });
    function rank(i) { var s = data.stations[i]; return hira(s.n) === q || s.k === q ? 0 : hira(s.n).indexOf(q) === 0 || s.k.indexOf(q) === 0 ? 1 : 2; }
    hits.sort(function (a, b) { return rank(a) - rank(b); });
    hits.slice(0, 8).forEach(function (i) {
      var s = data.stations[i], li = el("li"), b = el("button", s.n);
      b.type = "button"; b.appendChild(el("span", data.lines[s.l[0]].co + (s.d ? "・記事あり" : "")));
      b.addEventListener("click", function () { choose(i); });
      li.appendChild(b); list.appendChild(li);
    });
    if (!hits.length) list.appendChild(el("li", "見つかりません", "note"));
    return hits;
  }
  function choose(i) { input.value = data.stations[i].n; list.textContent = ""; input.blur(); showStation(i, true); }

  fetch(root + box.getAttribute("data-src")).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (d) {
    data = d;
    g.font = "100px " + FONT;
    var end = {};
    d.lines.forEach(function (l) { l.paths.forEach(function (p) { end[p[0]] = end[p[p.length - 1]] = 1; }); });
    d.stations.forEach(function (s, i) { s.w = g.measureText(s.n).width / 100; s.p = s.l.length * 10 + (end[i] ? 8 : 0) + (s.d ? 5 : 0); });
    d.order = all().sort(function (a, b) { return d.stations[b].p - d.stations[a].p || a - b; });
    box.querySelector(".map-fallback").remove();
    resize(); fit(all()); kMin = k * 0.7;
    window.addEventListener("resize", resize);
    select.addEventListener("change", function () { setLine(d.lines.findIndex(function (l) { return l.id === select.value; })); });
    input.addEventListener("input", suggest);
    document.getElementById("rm-form").addEventListener("submit", function (e) { e.preventDefault(); var h = suggest(); if (h.length) choose(h[0]); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-zoom]"), function (b) { b.addEventListener("click", function () { zoomAt(Number(b.getAttribute("data-zoom")), W / 2, H / 2); }); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-area]"), function (b) {
      b.addEventListener("click", function () {
        var a = b.getAttribute("data-area");
        setLine(-1);
        fit(!a ? all() : a === "loop" ? where(function (s) { return s.l.some(function (n) { return d.lines[n].loop; }); }) : where(function (s) { return s.a === a; }));
      });
    });
    var q = new URLSearchParams(location.search), st = q.get("station"), ln = q.get("line");
    var i = d.lines.findIndex(function (l) { return l.id === ln; }), j = d.stations.findIndex(function (s) { return s.id === st; });
    if (i >= 0) setLine(i); else if (j >= 0) showStation(j, true);
  }).catch(function () {
    var f = box.querySelector(".map-fallback") || box.appendChild(el("p", "", "map-fallback"));
    f.textContent = "路線図を読み込めませんでした。下の路線の一覧から探せます。";
  });
})();
