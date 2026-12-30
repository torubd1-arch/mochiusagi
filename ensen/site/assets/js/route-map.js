/* 路線図から探す：指やマウスで動かせる古地図風の路線図（外部の地図は使わない）
   見本は design/rail-b/。下じき（海・川・城など）は data/route-map-base.json、史跡の説明と駅との関係は data/route-map-spots.json。読めなくても、駅と路線だけで動く */
(function () {
  "use strict";
  var box = document.getElementById("route-map");
  if (!box) return;
  var root = window.SITE_ROOT || "";
  var canvas = box.querySelector("canvas"), g = canvas.getContext("2d");
  var panel = document.getElementById("rm-panel"), select = document.getElementById("rm-line");
  var area = document.getElementById("rm-area");
  var input = document.getElementById("rm-q"), list = document.getElementById("rm-list");
  var FONT = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP",Meiryo,sans-serif';
  var MINCHO = '"Site Mincho Map","Site Mincho","Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif';
  var INK = "#302920", RED = "#90271d", PAPER = "#fffaf0", BROWN = "#6b3318", GOLD = "#b07c12", WATER = "#8fbcc0";
  // 大きさの区切り（1km が画面で何ドットか ÷ 約9）。広い／中くらい／くわしい
  var MID = 0.45, NEAR = 1.5;
  var data, base = null, W = 0, H = 0, k = 1, tx = 0, ty = 0, kMin = 0.05, kMax = 12;
  var only = null, picked = -1, site = null, keys = false, queued = false, idle = 0;
  var app = document.getElementById("rm-app"), fullBtn = document.getElementById("rm-full"), setBox = document.getElementById("rm-set");
  // spots＝史跡の説明と駅、rel＝駅ごとの「記事で取り上げている史跡」、off＝表示を切っている種類、full＝全画面
  var spots = null, rel = {}, off = {}, full = false, backTo = 0, asleep = [];
  var L = { st: [], city: [], chips: [], sites: [], prov: [], tag: null };
  // 描いた図は、画面より少し広い1枚の絵としてとっておき、動かしている間はそれをずらす・のばすだけにする（スマホで軽くするため）
  var screenCtx = g, shot = document.createElement("canvas"), sg = shot.getContext("2d"), snap = null, EDGE = 0.22;

  function el(tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }
  function link(text, url, cls) { var a = el("a", text, cls); a.href = root + url; return a; }
  function hira(s) { return s.normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 96); }).replace(/\s|駅$/g, ""); }
  function draw() { snap = null; move(); } // 中身が変わったとき
  function move() { // 動かした・広げただけのとき
    if (!queued) { queued = true; requestAnimationFrame(show); }
  }
  function onLine(s) { return !only || s.l.some(function (n) { return only[n]; }); }
  function seen(i) { var s = data.stations[i]; return i === picked || (onLine(s) && (k >= MID || (only && k >= MID / 2) || s.hub || (s.l.length > 1 && k >= MID * 0.4))); } // 広い図では、主な駅だけ
  function shown(s) { return s === site || !off[s.t]; }
  function relSites(i) { return base && i >= 0 ? (rel[i] || []).map(function (n) { return base.sites[n]; }).filter(shown) : []; } // 駅の記事に出てくる史跡（近い順）
  function relStations(s) { return spots && s ? s.more.st.filter(function (v) { return v[2]; }).map(function (v) { return v[0]; }) : []; }
  function onLineSite(s) { return only && relStations(s).some(function (i) { return onLine(data.stations[i]); }); }
  function DPR() { return Math.min(2, window.devicePixelRatio || 1); } // 3倍の画面でも2倍で描く（塗る量が半分以下になる）
  function wide() { return W >= 700; }
  // 紹介のカードにかくれない広さ
  function free() {
    var h = panel.offsetHeight;
    if (!h) return { w: W, h: H };
    return wide() ? { w: W - panel.offsetWidth - 24, h: H } : { w: W, h: H - h };
  }

  // 名前や印の場所を決める。選んだ駅や史跡→それにかかわる史跡や駅→主な町→駅名→路線名→城や史跡→旧国名の順に置き、重なるものは出さない
  function arrange() {
    L = { st: [], city: [], chips: [], sites: [], prov: [], tag: null };
    var cell = 160, grid = {}, same = {}, size = 13;
    function hit(b, put) {
      for (var x = Math.floor(b[0] / cell); x <= Math.floor(b[2] / cell); x++) for (var y = Math.floor(b[1] / cell); y <= Math.floor(b[3] / cell); y++) {
        var c = grid[x + "," + y] || (grid[x + "," + y] = []);
        if (put) { c.push(b); continue; }
        for (var i = 0; i < c.length; i++) if (b[0] < c[i][2] && b[2] > c[i][0] && b[1] < c[i][3] && b[3] > c[i][1]) return true;
      }
      return false;
    }
    // 点 (x,y) のまわりの4か所をためして、空いている所に置く
    function place(x, y, w, h, d, left) {
      var s = [[d, -h / 2], [-d - w, -h / 2], [-w / 2, d], [-w / 2, -d - h]];
      if (left) s.unshift(s.splice(1, 1)[0]);
      for (var n = 0; n < 4; n++) {
        var b = [x + s[n][0] - 2, y + s[n][1] - 1, x + s[n][0] + w + 2, y + s[n][1] + h + 1];
        if (!hit(b)) { hit(b, true); return s[n]; }
      }
      return null;
    }
    // 城や史跡の印を置く。重なるときは少し横へずらし、もとの場所と線で結ぶ（far＝ずらしてさがす回数。must＝空きがなくても印だけは出す）
    function put(s, far, must) {
      var x = s.x * k, y = s.y * k, b = [x - 11, y - 11, x + 11, y + 11], open = !hit(b), o = open && place(x, y, s.w * 13, 14, 14);
      if (o || (open && !must)) { hit(b, true); L.sites.push([s, o || null, 0, 0]); return; }
      for (var n = 0; n < far; n++) {
        var a = n * Math.PI / 4, d = 26 + Math.floor(n / 8) * 12, dx = Math.cos(a) * d, dy = Math.sin(a) * d;
        b = [x + dx - 11, y + dy - 11, x + dx + 11, y + dy + 11];
        if (hit(b)) continue;
        o = place(x + dx, y + dy, s.w * 13, 14, 14);
        if (!o) continue;
        hit(b, true); L.sites.push([s, o, dx, dy]);
        return;
      }
      if (must) L.sites.push([s, null, 0, 0]);
    }
    if (picked >= 0) {
      var p = data.stations[picked], pw = p.w * 18 + 32;
      L.tag = pw;
      hit([p.x * k - pw / 2 - 3, p.y * k - 66, p.x * k + pw / 2 + 3, p.y * k + 20], true);
      same[p.n] = [p.x * k, p.y * k];
    }
    // 主な町は、駅の点より先に場所をとる（駅のこみ合う大阪などでも、かならず名前が出るように）
    if (k < MID && !only) data.cities.forEach(function (c) {
      var s = data.stations[c.i], o = place(s.x * k, s.y * k, c.w * 16, 17, 9, s.x > data.right);
      if (c.i === picked || !o) return;
      L.city.push([c, o[0], o[1]]); same[c.n] = same[s.n] = [s.x * k, s.y * k];
    });
    var order = data.order.filter(function (i) { return i !== picked && seen(i); });
    order.forEach(function (i) { var s = data.stations[i], r = k >= MID || s.big ? 4 : 2; hit([s.x * k - r, s.y * k - r, s.x * k + r, s.y * k + r], true); });
    var first = relSites(picked), kin = relStations(site);
    if (site) put(site, 48, true);
    first.forEach(function (s) { put(s, 48, true); });
    if (kin.length) order = kin.concat(order.filter(function (i) { return kin.indexOf(i) < 0; }));
    order.forEach(function (i) {
      var s = data.stations[i], x = s.x * k, y = s.y * k, near = same[s.n];
      if (near && Math.hypot(near[0] - x, near[1] - y) < 60) return; // 会社ちがいの同じ名前は1つだけ
      var o = place(x, y, s.w * size, size + 1, s.l.length > 1 ? 12 : 10);
      if (o) { same[s.n] = [x, y]; L.st.push([i, o[0], o[1]]); }
    });
    // 路線名。線のそばに、間をあけて置く
    if (k >= MID || only) data.lines.forEach(function (l, n) {
      if (only && !only[n]) return;
      var put = [], w = l.w * 12 + 16;
      l.mids.forEach(function (m) {
        var x = m[0] * k, y = m[1] * k;
        if (put.some(function (q) { return Math.hypot(q[0] - x, q[1] - y) < 380; })) return;
        var o = place(x, y, w, 22, 9);
        if (o) { put.push([x, y]); L.chips.push([l, m[0], m[1], o[0], o[1], w]); }
      });
    });
    if (!base) return;
    // 城と、よく出てくる史跡は中くらいから。ほかの寺社・古戦場・史跡はくわしい図で。路線をえらんでいるときは、その沿線の史跡を先に
    var rest = base.sites.filter(function (s) {
      if (s === site || first.indexOf(s) >= 0 || !shown(s)) return false;
      if (onLineSite(s)) return k >= MID / 2 && (k >= MID || s.r >= 4);
      return k >= NEAR || (k >= MID && s.r >= (s.t === "c" ? 4 : 6));
    });
    if (only) rest = rest.filter(onLineSite).concat(rest.filter(function (s) { return !onLineSite(s); }));
    rest.forEach(function (s) { put(s, s.t !== "c" && !onLineSite(s) ? 0 : s.r < 10 ? 24 : 48); });
    if (off.p) return;
    var gs = Math.max(26, Math.min(46, 24 + k * 14));
    base.provinces.forEach(function (v) {
      var w = v.n.length * gs * 1.25, put = [];
      for (var i = 0; i < v.p.length && put.length < 12; i += 2) {
        var x = v.p[i] * k, y = v.p[i + 1] * k;
        if (put.some(function (q) { return Math.hypot(q[0] - x, q[1] - y) < 620; })) continue;
        for (var n = 0; n < 5; n++) { // 駅のすぐそばだけ。はなれた所には置かない
          var ox = [0, 0, 0, w * 0.6, -w * 0.6][n] - w / 2, oy = [0, gs, -gs, 0, 0][n] - gs / 2, b = [x + ox, y + oy, x + ox + w, y + oy + gs];
          if (hit(b)) continue;
          hit(b, true); put.push([x, y]); L.prov.push([v, v.p[i], v.p[i + 1], ox, oy, gs]);
          break;
        }
      }
    });
  }

  function text(s, x, y, color, halo) {
    g.lineWidth = halo || 4; g.strokeStyle = "rgba(255,250,240,.94)"; g.strokeText(s, x, y);
    g.fillStyle = color; g.fillText(s, x, y);
  }
  function glow(x, y, r) {
    var c = g.createRadialGradient(x, y, r * 0.3, x, y, r); c.addColorStop(0, "rgba(226,170,40,.75)"); c.addColorStop(1, "rgba(226,170,40,0)");
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill();
  }
  function round(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  // 城・寺・神社・古戦場の小さな印（形で見分けられる）
  var ICON = {
    c: "M0-10 3-6.5H1.8V-5H5L7-2.6H4.6V.2H7.6L9.6 3H6.6V4.6H8L10 9H-10L-8 4.6H-6.6V3H-9.6L-7.6 .2H-4.6V-2.6H-7L-5-5H-1.8V-6.5H-3Z",
    t: "M0-9 2-6 9-1.5 8 .5H6.5V7H9V9H-9V7H-6.5V.5H-8L-9-1.5-2-6ZM-3.5 1V7H3.5V1Z",
    s: "M-10-8C-5-6.5 5-6.5 10-8V-5H7V-1.5H8.5V1H6.5V9H3.8V1H-3.8V9H-6.5V1H-8.5V-1.5H-7V-5H-10ZM-4-5V-1.5H4V-5Z",
    o: "M-4.5-9.5-2.5-10.5H2.5L4.5-9.5V4H7.5V9H-7.5V4H-4.5ZM-1-7V1H1V-7Z",
    b: "M-8.5-9-5.5-8.5 0-2 5.5-8.5 8.5-9 8-6 2 .5 6 5 7.5 3.5 9 5 5 9 3.5 7.5 5 6 0 2.5-5 6-3.5 7.5-5 9-9 5-7.5 3.5-6 5-2 .5-8-6Z",
  };
  Object.keys(ICON).forEach(function (n) { ICON[n] = new Path2D(ICON[n]); });

  function world() { var d = DPR(); g.setTransform(d * k, 0, 0, d * k, d * tx, d * ty); }
  function screen() { var d = DPR(); g.setTransform(d, 0, 0, d, 0, 0); }
  function inView(b) { return b[0] * k + tx < W && b[2] * k + tx > 0 && b[1] * k + ty < H && b[3] * k + ty > 0; }
  // 下じきのある範囲から、はみ出さないようにする
  function clamp() {
    if (!base || !base.bounds) return;
    var b = base.bounds, w = (b[2] - b[0]) * k, h = (b[3] - b[1]) * k;
    tx = w < W ? W / 2 - (b[0] + b[2]) / 2 * k : Math.min(-b[0] * k, Math.max(W - b[2] * k, tx));
    ty = h < H ? H / 2 - (b[1] + b[3]) / 2 * k : Math.min(-b[1] * k, Math.max(H - b[3] * k, ty));
  }

  function show() {
    queued = false;
    if (!data || !W) return;
    clamp();
    var d = DPR(), f = snap ? k / snap.k : 0, x = 0, y = 0, mx = Math.round(W * EDGE), my = Math.round(H * EDGE);
    function at() { x = tx - snap.tx * f; y = ty - snap.ty * f; } // とっておいた絵の左上が、いま画面のどこに来るか
    if (snap) at();
    if (!snap || f > 1.45 || f < 0.7 || x > 0 || y > 0 || x + snap.w * f < W || y + snap.h * f < H) {
      // 画面の外まで少し広く描く
      var keep = [W, H, tx, ty], sw = W + mx * 2, sh = H + my * 2;
      if (shot.width !== Math.round(sw * d) || shot.height !== Math.round(sh * d)) { shot.width = Math.round(sw * d); shot.height = Math.round(sh * d); }
      g = sg; W = sw; H = sh; tx += mx; ty += my;
      paint();
      snap = { k: k, tx: tx, ty: ty, w: sw, h: sh };
      g = screenCtx; W = keep[0]; H = keep[1]; tx = keep[2]; ty = keep[3]; f = 1; at();
    }
    screen(); g.clearRect(0, 0, W, H); g.drawImage(shot, x, y, snap.w * f, snap.h * f);
    clearTimeout(idle);
    if (f !== 1) idle = setTimeout(draw, 110); // 止まったら、くっきり描き直す
    if (keys) { // キーボードで動かしているときの、まん中の目印
      g.strokeStyle = RED; g.lineWidth = 2; g.beginPath();
      g.moveTo(W / 2 - 12, H / 2); g.lineTo(W / 2 + 12, H / 2); g.moveTo(W / 2, H / 2 - 12); g.lineTo(W / 2, H / 2 + 12); g.stroke();
    }
  }

  function paint() {
    arrange(); screen();
    g.clearRect(0, 0, W, H);
    g.lineJoin = g.lineCap = "round"; g.textBaseline = "top";
    if (base && base.land) {
      world();
      g.fillStyle = "rgba(143,188,192,.36)"; g.fill(base.sea, "evenodd");
      g.fillStyle = "rgba(143,188,192,.6)"; g.fill(base.lake, "evenodd");
      g.strokeStyle = WATER; g.lineWidth = 1.2 / k;
      base.shore.forEach(function (s) { if (inView(s.b)) g.stroke(s.p); });
      base.rivers.forEach(function (r) {
        if (!inView(r.b) || (k < MID / 2 && r.w < 0.2)) return;
        g.lineWidth = Math.max(k < MID ? 0.9 : 1.8, Math.min(9, r.w * 9 * k)) / k; g.stroke(r.p);
      });
      screen();
    }
    g.fillStyle = "rgba(112,86,48,.3)";
    L.prov.forEach(function (v) {
      var x = v[1] * k + tx + v[3], y = v[2] * k + ty + v[4];
      if (x > W || y > H || x < -200 || y < -60) return;
      g.font = "700 " + v[5] + "px " + MINCHO;
      v[0].n.split("").forEach(function (c, i) { g.fillText(c, x + i * v[5] * 1.25, y); });
    });
    var lw = Math.max(1.8, Math.min(7, 1.8 + k * 1.6));
    function stroke(l, alpha, w) {
      if (!inView(l.b)) return;
      g.globalAlpha = alpha; g.strokeStyle = PAPER; g.lineWidth = (w + Math.min(4, 1 + w * 0.6)) / k; g.stroke(l.p);
      g.strokeStyle = l.c; g.lineWidth = w / k; g.stroke(l.p);
    }
    world();
    if (only) data.lines.forEach(function (l, i) { if (!only[i]) stroke(l, 0.2, lw * 0.8); });
    // 広い図では、短い路線を細くして、遠くまで行く路線を見やすくする
    data.lines.forEach(function (l, i) { if (!only && k < MID && !l.far) stroke(l, 0.85, lw * 0.6); });
    data.lines.forEach(function (l, i) { if (only ? only[i] : k >= MID || l.far) stroke(l, 1, only ? lw + 1 : lw); });
    screen(); g.globalAlpha = 1;
    // 選んだ駅と史跡のつながり。道のりではないので、点線で直接結ぶ
    var me = picked >= 0 ? data.stations[picked] : site, gold = picked >= 0 ? relSites(picked) : [];
    if (me) {
      g.save(); g.setLineDash([2, 5]); g.lineWidth = 2; g.strokeStyle = GOLD;
      (site ? relStations(site).map(function (i) { return data.stations[i]; }) : gold).forEach(function (o) {
        var far = Math.hypot(o.x - me.x, o.y - me.y);
        if (far > 90 || far * k < 34) return; // 約10kmより遠い所と、すぐそばは結ばない
        g.beginPath(); g.moveTo(me.x * k + tx, me.y * k + ty); g.lineTo(o.x * k + tx, o.y * k + ty); g.stroke();
      });
      g.restore();
      relStations(site).forEach(function (i) { var s = data.stations[i]; glow(s.x * k + tx, s.y * k + ty, 17); });
    }
    // 城・史跡
    g.font = "700 13px " + MINCHO;
    L.sites.forEach(function (v) {
      var s = v[0], x = s.x * k + tx + v[2], y = s.y * k + ty + v[3];
      if (x < -140 || y < -20 || x > W + 140 || y > H + 20) return;
      var hot = gold.indexOf(s) >= 0, dim = only && !hot && s !== site && !onLineSite(s);
      if (hot) glow(x, y, 23);
      if (hot || (only && !dim && s !== site)) { g.beginPath(); g.arc(x, y, 13.5, 0, 7); g.fillStyle = "#fff6d8"; g.fill(); g.lineWidth = hot ? 2.4 : 1.4; g.strokeStyle = GOLD; g.stroke(); }
      g.globalAlpha = dim ? 0.4 : 1;
      if (s === site) { g.beginPath(); g.arc(x, y, 17, 0, 7); g.fillStyle = "rgba(144,39,29,.2)"; g.fill(); }
      if (v[2] || v[3]) {
        g.beginPath(); g.moveTo(x - v[2], y - v[3]); g.lineTo(x, y); g.lineWidth = 1.2; g.strokeStyle = "#40362a"; g.stroke();
        g.beginPath(); g.arc(x - v[2], y - v[3], 2, 0, 7); g.fillStyle = "#40362a"; g.fill();
      }
      g.save(); g.translate(x, y); g.scale(0.95, 0.95); g.lineWidth = 3; g.strokeStyle = PAPER; g.stroke(ICON[s.t]); g.fillStyle = s === site ? RED : "#40362a"; g.fill(ICON[s.t], "evenodd"); g.restore();
      if (v[1]) {
        if (hot) { round(x + v[1][0] - 4, y + v[1][1] - 3, s.w * 13 + 8, 20, 4); g.fillStyle = "rgba(255,244,208,.95)"; g.fill(); g.lineWidth = 1; g.strokeStyle = GOLD; g.stroke(); }
        text(s.m, x + v[1][0], y + v[1][1], s === site ? RED : BROWN, hot ? 0.01 : 4);
      }
      g.globalAlpha = 1;
    });
    // 駅
    data.stations.forEach(function (s, i) {
      if (i === picked) return;
      var x = s.x * k + tx, y = s.y * k + ty;
      if (x < -10 || y < -10 || x > W + 10 || y > H + 10) return;
      var on = seen(i);
      if (!on && (k < MID || !only)) return;
      var r = Math.max(2, Math.min(6, 1.6 + k * 2)) + (s.l.length > 1 ? Math.min(2.5, 0.8 + k) : 0);
      g.globalAlpha = on ? 1 : 0.25;
      g.beginPath(); g.arc(x, y, s.d ? r : r * 0.85, 0, 7);
      g.fillStyle = PAPER; g.fill(); g.lineWidth = s.d ? Math.min(3, r * 0.5) : Math.min(1.5, r * 0.3); g.strokeStyle = s.d ? INK : "#8d8374"; g.stroke();
    });
    g.globalAlpha = 1;
    L.st.forEach(function (b) {
      var s = data.stations[b[0]], x = s.x * k + tx + b[1], y = s.y * k + ty + b[2];
      if (x < -140 || y < -20 || x > W + 10 || y > H + 10) return;
      g.font = (s.d ? "700 " : "400 ") + "13px " + FONT;
      text(s.n, x, y, s.d ? INK : "#5f564b");
    });
    g.font = "700 16px " + FONT; // 広い図の、主な町
    L.city.forEach(function (c) { var s = data.stations[c[0].i]; text(c[0].n, s.x * k + tx + c[1], s.y * k + ty + c[2], INK, 5); });
    g.font = "700 12px " + FONT;
    L.chips.forEach(function (c) {
      var x = c[1] * k + tx + c[3], y = c[2] * k + ty + c[4];
      if (x < -140 || y < -30 || x > W + 10 || y > H + 10) return;
      round(x, y, c[5], 22, 4); g.lineWidth = 2; g.strokeStyle = PAPER; g.stroke(); g.fillStyle = c[0].c; g.fill();
      g.fillStyle = c[0].dark ? "#fff" : INK; g.fillText(c[0].n, x + 8, y + 5.5);
    });
    if (picked >= 0) { // 朱の二重丸と、駅名の札
      var p = data.stations[picked], px = p.x * k + tx, py = p.y * k + ty, w = L.tag;
      [[18, "rgba(144,39,29,.22)"], [11.5, RED], [8, PAPER], [5, RED]].forEach(function (c) { g.beginPath(); g.arc(px, py, c[0], 0, 7); g.fillStyle = c[1]; g.fill(); });
      g.fillStyle = RED; round(px - w / 2, py - 62, w, 34, 6); g.fill();
      g.beginPath(); g.moveTo(px - 8, py - 29); g.lineTo(px + 8, py - 29); g.lineTo(px, py - 20); g.fill();
      g.font = "700 18px " + FONT; g.fillStyle = "#fff"; g.fillText(p.n, px - w / 2 + 16, py - 54);
    }
  }

  function zoomAt(f, x, y) {
    var n = Math.max(kMin, Math.min(kMax, k * f));
    tx = x - (x - tx) * n / k; ty = y - (y - ty) * n / k; k = n; move();
  }
  function fit(idx) {
    var xs = idx.map(function (i) { return data.stations[i].x; }), ys = idx.map(function (i) { return data.stations[i].y; });
    var x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys), f = free();
    k = Math.min(kMax, (f.w - 70) / Math.max(1, x1 - x0), (f.h - 70) / Math.max(1, y1 - y0));
    tx = f.w / 2 - (x0 + x1) / 2 * k; ty = f.h / 2 - (y0 + y1) / 2 * k; draw();
  }
  function all() { return data.stations.map(function (_, i) { return i; }); }
  function where(f) { return all().filter(function (i) { return f(data.stations[i]); }); }

  // 紹介のカード
  function open(fill) {
    var was = panel.contains(document.activeElement);
    panel.textContent = ""; panel.scrollTop = 0;
    var b = el("button", "×", "rm-close"); b.type = "button"; b.setAttribute("aria-label", "閉じる");
    b.addEventListener("click", close);
    panel.appendChild(b); fill(); measure();
    if (was) b.focus({ preventScroll: true }); // カードの中のボタンで切りかえたとき
  }
  function close() {
    var back = panel.contains(document.activeElement);
    panel.textContent = ""; picked = -1; site = null; measure(); draw();
    if (back) canvas.focus({ preventScroll: true });
  }
  function measure() { box.style.setProperty("--card-h", (panel.offsetHeight && !wide() ? panel.offsetHeight : 0) + "px"); }
  // 選んだ場所と、かかわりのある場所（pts。近い順）が、カードにかくれずに入るように動かす。大きさを変えるのは zoom のときだけ
  function reveal(o, pts, zoom) {
    var f = free(), top = 78, foot = 30, side = Math.min(70, f.w * 0.16), w = f.w - side * 2, h = Math.max(20, f.h - top - foot), min = zoom ? 1.6 : k, b = [o.x, o.y, o.x, o.y], n = 0;
    pts.forEach(function (q) {
      var c = [Math.min(b[0], q.x), Math.min(b[1], q.y), Math.max(b[2], q.x), Math.max(b[3], q.y)];
      if ((c[2] - c[0]) * min <= w && (c[3] - c[1]) * min <= h && Math.hypot(q.x - o.x, q.y - o.y) < 60) { b = c; n++; } // 遠い所（約6kmより先）のために小さくはしない
    });
    if (zoom) k = Math.max(min, Math.min(n ? 6 : 2.5, w / Math.max(1, b[2] - b[0]), h / Math.max(1, b[3] - b[1])));
    var x0 = b[0] * k + tx, x1 = b[2] * k + tx, y0 = b[1] * k + ty, y1 = b[3] * k + ty;
    if (zoom) { tx += side + w / 2 - (x0 + x1) / 2; ty += top + h / 2 - (y0 + y1) / 2; }
    else {
      tx += x0 < side ? side - x0 : x1 > side + w ? side + w - x1 : 0;
      ty += y0 < top ? top - y0 : y1 > top + h ? top + h - y1 : 0;
    }
    draw();
  }
  // カードの中の、史跡や駅をえらぶボタン。横にならべて、指で送れる
  function pills(title, list) {
    if (!list.length) return;
    var d = el("div", "", "rm-pills");
    d.appendChild(el("p", title, "rm-sub"));
    list.forEach(function (v) { var b = el("button", v[0]); b.type = "button"; if (v[2]) b.appendChild(el("span", v[2])); b.addEventListener("click", v[1]); d.appendChild(b); });
    panel.appendChild(d);
  }
  function km(n) { return n < 0.1 ? "0.1km未満" : "約" + n + "km"; }

  function showStation(i, move) {
    var s = data.stations[i];
    if (!onLine(s)) setLine("", true);
    picked = i; site = null;
    open(function () {
      var h = el("h2", s.n + "駅", "rm-name"); h.appendChild(el("span", s.d ? "収録済み" : "未調査", "badge " + (s.d ? "badge-ok" : "badge-none")));
      panel.appendChild(h);
      var p = el("p", "", "rm-lines");
      s.l.forEach(function (n) { var l = data.lines[n], a = link(l.co + " " + l.n, "line/" + l.id + ".html"); a.style.setProperty("--lc", l.c); p.appendChild(a); });
      panel.appendChild(p);
      if (s.d && s.c) panel.appendChild(el("p", s.c, "rm-catch"));
      pills("記事の史跡", relSites(i).map(function (o) { return [o.n, function () { showSite(o); }]; }));
      panel.appendChild(s.d ? link("この駅の戦国史を読む", "station/" + s.id + ".html", "rm-go") : el("p", "この駅の記事は、まだありません。ふちの太い丸の駅に記事があります。", "note"));
      var no = spots && spots.hide[i];
      if (no) {
        var q = el("p", "位置がはっきりせず、図に出していない史跡：", "note");
        no.forEach(function (v, n) { if (n) q.appendChild(document.createTextNode("、")); q.appendChild(link(v[0], v[1])); q.appendChild(document.createTextNode("（" + v[2] + "）")); });
        panel.appendChild(q);
      }
    });
    reveal(s, relSites(i), move);
  }
  function showSite(s) {
    picked = -1; site = s;
    open(function () {
      var m = s.more, told = m ? m.st.filter(function (v) { return v[2]; }) : [];
      panel.appendChild(el("h2", s.n, "rm-name")); panel.appendChild(el("p", s.s + (m && m.q ? "・位置の根拠は記録なし" : ""), "rm-kind"));
      if (m) {
        if (m.d) panel.appendChild(el("p", m.d, "rm-text"));
        if (m.w.length) {
          var p = el("p", "かかわりのある武将：", "rm-who");
          m.w.forEach(function (v, n) { if (n) p.appendChild(document.createTextNode("、")); p.appendChild(link(v[0], v[1])); });
          panel.appendChild(p);
        }
        pills((told.length ? "記事に出る駅" : "近くの駅") + "（直線距離）", (told.length ? told : m.st).slice(0, 6).map(function (v) { var o = data.stations[v[0]], twin = m.st.some(function (q) { return q[0] !== v[0] && data.stations[q[0]].n === o.n; }); // 会社ちがいの同じ名前
          return [o.n + "駅" + (twin ? "（" + data.lines[o.l[0]].co + "）" : ""), function () { showStation(v[0]); }, km(v[1])]; }));
      }
      panel.appendChild(link(s.t === "c" ? "この城のことを読む" : "この場所のことを読む", s.u, "rm-go"));
    });
    reveal(s, relStations(s).map(function (i) { return data.stations[i]; }), k < MID);
  }
  // 駅がこみ合う所では、どの駅かを選んでもらう
  function askStation(c) {
    picked = -1; site = null;
    open(function () {
      panel.appendChild(el("h2", "どの駅ですか？", "rm-name"));
      var d = el("div", "", "rm-ask");
      c.slice(0, 8).forEach(function (i) {
        var s = data.stations[i], b = el("button", s.n + "駅"); b.type = "button"; b.appendChild(el("span", data.lines[s.l[0]].co + (s.d ? "・記事あり" : "")));
        b.addEventListener("click", function () { showStation(i); }); d.appendChild(b);
      });
      panel.appendChild(d);
    });
    draw();
  }

  // 路線でしぼる。値は「路線のid」か「co:会社名」
  function setLine(v, keep) {
    var hits = data.lines.map(function (l, i) { return i; }).filter(function (i) { return v && (data.lines[i].id === v || "co:" + data.lines[i].co === v); });
    only = hits.length ? {} : null; hits.forEach(function (i) { only[i] = 1; });
    select.value = hits.length ? v : "";
    if (keep) { draw(); return; }
    area.value = ""; close();
    if (!only) { fit(all()); return; }
    var l = data.lines[hits[0]], n = where(onLine);
    open(function () {
      panel.appendChild(el("h2", hits.length > 1 || v !== l.id ? l.co : l.co + " " + l.n, "rm-name"));
      panel.appendChild(el("p", n.length + "駅のうち、" + n.filter(function (x) { return data.stations[x].d; }).length + "駅に記事があります。", "note"));
      if (v === l.id) panel.appendChild(link("駅の順に読む", "line/" + l.id + ".html", "rm-go"));
    });
    fit(n);
  }

  // 指・マウスの操作
  var touch = {}, moved = 0, gap = 0;
  function at(e) { var b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
  function ids() { return Object.keys(touch); }
  function spread() { var i = ids(), a = touch[i[0]], b = touch[i[1]]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  canvas.addEventListener("pointerdown", function (e) {
    canvas.setPointerCapture(e.pointerId); keys = false;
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
    move();
  });
  function up(e) {
    if (!touch[e.pointerId]) return;
    var p = at(e);
    delete touch[e.pointerId]; gap = 0;
    if (e.type !== "pointerup" || moved > 10) return;
    pick(p[0], p[1], 24);
  }
  // 押した所の駅を選ぶ。近くに同じくらいの駅がいくつもあるときは、広げるか、選んでもらう
  function pick(x, y, reach) {
    var d = {}, c = all().filter(function (i) {
      var s = data.stations[i];
      d[i] = Math.hypot(s.x * k + tx - x, s.y * k + ty - y);
      return d[i] <= reach && seen(i);
    }).sort(function (a, b) { return d[a] - d[b]; });
    var near = c.filter(function (i) { return d[i] < d[c[0]] + 11; });
    var name = L.st.find(function (b) { var s = data.stations[b[0]], l = s.x * k + tx + b[1], t = s.y * k + ty + b[2]; return x >= l && x <= l + s.w * 13 && y >= t - 5 && y <= t + 19; });
    if (name && (!c.length || d[c[0]] > 9)) return showStation(name[0]); // 名前を押しても選べる
    var s = L.sites.map(function (v) {
      var a = v[0], l = a.x * k + tx + v[2], t = a.y * k + ty + v[3], o = v[1];
      return [Math.hypot(l - x, t - y), a, o && x >= l + o[0] && x <= l + o[0] + a.w * 13 && y >= t + o[1] - 5 && y <= t + o[1] + 19];
    }).filter(function (v) { return v[0] < 22 || v[2]; }).sort(function (a, b) { return a[0] - b[0]; })[0];
    if (s && (!c.length || s[2] || s[0] < d[c[0]])) return showSite(s[1]);
    var town = L.city.find(function (v) { var o = data.stations[v[0].i], l = o.x * k + tx + v[1], t = o.y * k + ty + v[2]; return x >= l && x <= l + v[0].w * 16 && y >= t - 5 && y <= t + 22; });
    if (town) { var o = data.stations[town[0].i]; return zoomAt(MID * 2 / k, o.x * k + tx, o.y * k + ty); } // 町の名前を押すと、そこを広げる
    if (near.length > 4 && k < kMax * 0.6) return zoomAt(2.4, x, y);
    if (near.length > 1) return askStation(near);
    if (c.length) showStation(c[0]);
  }
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("wheel", function (e) { e.preventDefault(); var p = at(e); zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.002)), p[0], p[1]); }, { passive: false });
  canvas.addEventListener("keydown", function (e) {
    var m = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
    var f = { w: W, h: H };
    keys = true;
    if (e.key === "Escape") { if (panel.firstChild) { close(); e.preventDefault(); } return; }
    if (e.key === "Enter" || e.key === " ") { pick(f.w / 2, f.h / 2, 60); e.preventDefault(); return; }
    if (m) { tx += m[0]; ty += m[1]; move(); } else if (e.key === "+" || e.key === "=") zoomAt(1.5, f.w / 2, f.h / 2); else if (e.key === "-") zoomAt(1 / 1.5, f.w / 2, f.h / 2); else return;
    e.preventDefault();
  });

  canvas.addEventListener("blur", function () { keys = false; move(); });
  panel.addEventListener("keydown", function (e) { if (e.key === "Escape") { close(); e.preventDefault(); } });

  // 全画面。ブラウザの機能が使えないとき（iPhone の Safari など）も、CSS で画面いっぱいに広げる
  function setFull(on) {
    if (on === full) return;
    full = on;
    if (on) backTo = window.scrollY;
    app.classList.toggle("is-full", on); document.documentElement.classList.toggle("rm-lock", on);
    fullBtn.setAttribute("aria-pressed", on); fullBtn.setAttribute("aria-label", on ? "全画面をやめる" : "全画面で見る");
    if (on) for (var n = app; n && n !== document.body; n = n.parentElement) Array.prototype.forEach.call(n.parentElement.children, function (e) { if (e !== n && !e.inert && e.tagName !== "SCRIPT") { e.inert = true; asleep.push(e); } });
    else { asleep.forEach(function (e) { e.inert = false; }); asleep = []; window.scrollTo(0, backTo); }
    if (on && app.requestFullscreen) { var w = app.requestFullscreen(); if (w && w.catch) w.catch(function () {}); }
    if (!on && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
    resize();
  }

  function resize() {
    var b = box.getBoundingClientRect(), dpr = DPR(), first = !W;
    if (!b.width || !b.height || (b.width === W && b.height === H && canvas.width === Math.floor(W * dpr))) return;
    tx += (b.width - W) / 2; ty += (b.height - H) / 2;
    W = b.width; H = b.height; canvas.width = W * dpr; canvas.height = H * dpr;
    if (first) { tx = ty = 0; }
    measure();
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

  // 駅の点をなめらかに結ぶ線。どの駅もかならず通る
  function curve(p) {
    var path = new Path2D(), n = p.length, loop = n > 3 && p[0] === p[n - 1];
    function pt(i) { return p[loop ? (i + n - 1) % (n - 1) : Math.max(0, Math.min(n - 1, i))]; }
    function pull(a, b, c, len) { var x = (c.x - a.x) / 6, y = (c.y - a.y) / 6, m = Math.hypot(x, y) || 1, s = Math.min(1, len / 3 / m); return [x * s, y * s]; }
    if (!n) return path;
    path.moveTo(p[0].x, p[0].y);
    for (var i = 0; i < n - 1; i++) {
      var a = p[i], b = p[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y), u = pull(pt(i - 1), a, b, len), v = pull(a, b, pt(i + 2), len);
      path.bezierCurveTo(a.x + u[0], a.y + u[1], b.x - v[0], b.y - v[1], b.x, b.y);
    }
    return path;
  }
  function bounds(p) { var xs = p.map(function (s) { return s.x; }), ys = p.map(function (s) { return s.y; }); return [Math.min.apply(0, xs), Math.min.apply(0, ys), Math.max.apply(0, xs), Math.max.apply(0, ys)]; }
  function undelta(f, shut) { // 差で書いた点を、もとにもどす
    var x = 0, y = 0, p = [];
    for (var i = 0; i < f.length; i += 2) p.push({ x: x += f[i], y: y += f[i + 1] });
    var path = new Path2D(); p.forEach(function (q, i) { path[i ? "lineTo" : "moveTo"](q.x, q.y); }); if (shut) path.closePath();
    return { p: path, b: bounds(p) };
  }
  function dark(c) { var n = parseInt(c.slice(1), 16); return (n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11 < 150; }
  function get(url) { return fetch(root + url).then(function (r) { if (!r.ok) throw r.status; return r.json(); }); }

  function useBase(d) {
    g.font = "700 100px " + MINCHO;
    d.sites.forEach(function (s) { s.m = s.n.replace(/（[^（）]*）$/, ""); s.w = g.measureText(s.m).width / 100; }); // m＝図の中の短い名前
    if (d.land) {
      var b = d.bounds; d.sea = new Path2D(); d.lake = new Path2D(); d.shore = [];
      d.sea.rect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
      d.land.forEach(function (f) { var q = undelta(f, true); d.sea.addPath(q.p); d.shore.push(q); });
      d.lakes.forEach(function (f) { var q = undelta(f, true); d.lake.addPath(q.p); d.shore.push(q); });
      d.rivers.forEach(function (r) { var q = undelta(r.p); r.p = q.p; r.b = q.b; });
    }
    base = d; draw();
  }

  function useSpots(d) {
    if (d.s.length !== base.sites.length) return; // 新しい図と古いデータがまざったとき
    spots = d;
    d.s.forEach(function (m, n) { base.sites[n].more = m; m.st.forEach(function (v) { if (v[2]) (rel[v[0]] || (rel[v[0]] = [])).push([n, v[1]]); }); });
    Object.keys(rel).forEach(function (i) { rel[i] = rel[i].sort(function (a, b) { return a[1] - b[1]; }).map(function (v) { return v[0]; }); });
    if (picked >= 0) showStation(picked, start); else if (site) showSite(site); else draw();
    start = false;
  }

  var start = false; // 駅を指定して開いたとき。史跡のデータが届いたら、もう一度ちょうどよく合わせる
  get(box.getAttribute("data-src")).then(function (d) {
    data = d;
    var end = {};
    d.lines.forEach(function (l) {
      var mids = [], pts = [];
      l.p = new Path2D(); l.dark = dark(l.c);
      l.paths.forEach(function (p) {
        end[p[0]] = end[p[p.length - 1]] = 1;
        var q = p.map(function (i) { return d.stations[i]; });
        l.p.addPath(curve(q)); pts = pts.concat(q);
        for (var i = 1; i < q.length; i++) mids.push([(q[i - 1].x + q[i].x) / 2, (q[i - 1].y + q[i].y) / 2, Math.abs(i - q.length / 2)]);
      });
      // far＝端から端まで約30kmより長い路線
      l.b = bounds(pts); l.far = Math.hypot(l.b[2] - l.b[0], l.b[3] - l.b[1]) > 270; l.mids = mids.sort(function (a, b) { return a[2] - b[2]; });
      g.font = "700 100px " + FONT; l.w = g.measureText(l.n).width / 100;
    });
    d.stations.forEach(function (s, i) {
      s.w = g.measureText(s.n).width / 100;
      s.big = s.l.length > 1 || !!end[i];
      s.hub = s.l.length > 2 || (!!end[i] && s.l.some(function (n) { return d.lines[n].far; }));
      s.p = s.l.length * 10 + (end[i] ? 8 : 0) + (s.d ? 5 : 0);
    });
    d.right = Math.max.apply(0, d.stations.map(function (s) { return s.x; })) * 0.93; // これより右の町は、名前を左に出す
    d.cities.forEach(function (c) { c.w = g.measureText(c.n).width / 100; d.stations[c.i].hub = true; });
    d.order = all().sort(function (a, b) { return d.stations[b].p - d.stations[a].p || a - b; });
    box.querySelector(".map-fallback").remove();
    resize(); fit(all()); kMin = k * 0.8;
    get(box.getAttribute("data-base")).then(useBase).then(function () { return get(box.getAttribute("data-spots")); }).then(useSpots).catch(function () {}); // なくても、駅と路線は使える
    if (document.fonts && document.fonts.load) document.fonts.load('700 13px "Site Mincho Map"', "城").then(draw, function () {});
    window.addEventListener("resize", resize);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(box);
    fullBtn.addEventListener("click", function () { setFull(!full); });
    document.addEventListener("fullscreenchange", function () { if (!document.fullscreenElement) setFull(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (setBox.open) setBox.open = false; else if (full) setFull(false);
    });
    setBox.addEventListener("change", function (e) { e.target.value.split("").forEach(function (t) { off[t] = !e.target.checked; }); draw(); });
    canvas.addEventListener("pointerdown", function () { setBox.open = false; });
    select.addEventListener("change", function () { setLine(select.value); });
    input.addEventListener("input", suggest);
    document.getElementById("rm-form").addEventListener("submit", function (e) { e.preventDefault(); var h = suggest(); if (h.length) choose(h[0]); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-zoom]"), function (b) { b.addEventListener("click", function () { var f = free(); zoomAt(Number(b.getAttribute("data-zoom")), f.w / 2, f.h / 2); }); });
    area.addEventListener("change", function () {
      var a = area.value;
      setLine(""); area.value = a;
      if (a) fit(a === "loop" ? where(function (s) { return s.l.some(function (n) { return d.lines[n].loop; }); }) : where(function (s) { return s.a === a; }));
    });
    var q = new URLSearchParams(location.search), st = q.get("station"), ln = q.get("line");
    var j = d.stations.findIndex(function (s) { return s.id === st; });
    if (d.lines.some(function (l) { return l.id === ln; })) setLine(ln); else if (j >= 0) { start = true; showStation(j, true); }
  }).catch(function () {
    var f = box.querySelector(".map-fallback") || box.appendChild(el("p", "", "map-fallback"));
    f.textContent = "路線図を読み込めませんでした。下の路線の一覧から探せます。";
  });
})();
