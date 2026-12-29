/* 共通：メニュー開閉・訪問記録の保存（端末内の localStorage だけ） */
(function () {
  "use strict";
  var btn = document.querySelector(".menu-btn");
  var nav = document.getElementById("site-nav");
  if (btn && nav) {
    btn.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  // アクセス解析（site.json に ga4_id があるときだけ動く）。訪問記録の中身やメモは送らない
  window.track = function (name, params) { if (typeof window.gtag === "function") window.gtag("event", name, params || {}); };

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href^='https://maps.gsi.go.jp/#']");
    if (a) window.track("map_link");
  });

  // ===== 訪問記録の保存 =====
  // 形式: { version: 1, items: { "spot:xxx": { visited: bool, date: "YYYY-MM-DD", memo: "", fav: bool, updated: "..." } } }
  var KEY = "burari-ensen-sengoku.visits.v1";
  var memory = null; // localStorage が使えない環境用
  function read() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (raw) { var d = JSON.parse(raw); if (d && d.items) return d; }
    } catch (e) { if (memory) return memory; }
    return memory || { version: 1, items: {} };
  }
  function write(d) {
    memory = d;
    try { window.localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; }
  }
  function today() {
    var t = new Date();
    return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
  }
  window.VisitStore = {
    all: function () { return read().items; },
    get: function (id) { return read().items[id] || null; },
    set: function (id, patch) {
      var d = read();
      var cur = d.items[id] || { visited: false, date: "", memo: "", fav: false };
      for (var k in patch) cur[k] = patch[k];
      cur.updated = new Date().toISOString();
      if (!cur.visited && !cur.fav && !cur.memo) delete d.items[id]; else d.items[id] = cur;
      write(d);
      return cur;
    },
    toggleVisited: function (id) {
      var cur = this.get(id) || {};
      return this.set(id, { visited: !cur.visited, date: !cur.visited ? (cur.date || today()) : cur.date });
    },
    exportJson: function () { var d = read(); d.exported = new Date().toISOString(); return JSON.stringify(d, null, 2); },
    importJson: function (text, merge) {
      var d = JSON.parse(text);
      if (!d || typeof d.items !== "object") throw new Error("形式が正しくありません");
      var clean = {};
      for (var id in d.items) {
        if (!/^(spot|castle):[a-z0-9-]+$/.test(id)) continue;
        var v = d.items[id] || {};
        clean[id] = { visited: !!v.visited, date: /^\d{4}-\d{2}-\d{2}$/.test(v.date || "") ? v.date : "", memo: String(v.memo || "").slice(0, 2000), fav: !!v.fav, updated: String(v.updated || "") };
      }
      var cur = read();
      cur.items = merge ? Object.assign({}, cur.items, clean) : clean;
      write(cur);
      return Object.keys(clean).length;
    },
    today: today,
  };
  window.SITE_ROOT = document.body.getAttribute("data-root") || "";
})();
