/* 横断検索。ビルド時に作った索引（data/search-index.json）をブラウザで検索する */
(function () {
  "use strict";
  var root = window.SITE_ROOT || "";
  var input = document.getElementById("q");
  var out = document.getElementById("results");
  if (!input || !out) return;
  var LABEL = { station: "駅", line: "路線", pref: "都道府県", warlord: "武将", castle: "城・城跡", battle: "合戦", spot: "寺社・史跡", fact: "意外な事実", feature: "特集" };
  var ORDER = ["station", "line", "feature", "pref", "warlord", "castle", "battle", "spot", "fact"];
  function norm(s) {
    return String(s || "").normalize("NFKC").toLowerCase()
      .replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); })
      .replace(/[\s　・、。「」（）()]/g, "");
  }
  var index = null;
  function load() {
    if (index) return Promise.resolve(index);
    return fetch(root + "data/search-index.json").then(function (r) { return r.json(); }).then(function (d) { index = d; return d; });
  }
  function highlight(el, text, q) {
    var i = text.indexOf(q);
    if (!q || i < 0) { el.textContent = text; return; }
    el.appendChild(document.createTextNode(text.slice(0, i)));
    var m = document.createElement("mark"); m.textContent = text.slice(i, i + q.length); el.appendChild(m);
    el.appendChild(document.createTextNode(text.slice(i + q.length)));
  }
  function run(raw) {
    var q = norm(raw);
    out.textContent = "";
    if (!q) return;
    load().then(function (items) {
      var terms = raw.trim().split(/[\s　]+/).map(norm).filter(Boolean);
      var groups = {};
      items.forEach(function (it) {
        var score = 0;
        for (var i = 0; i < terms.length; i++) {
          var t = terms[i];
          if (it.k.indexOf(t) >= 0) score += it.k.indexOf(t) === 0 ? 3 : 2;
          else if (it.b.indexOf(t) >= 0) score += 1;
          else return;
        }
        (groups[it.t] = groups[it.t] || []).push({ it: it, score: score });
      });
      var total = 0;
      ORDER.forEach(function (t) {
        var list = groups[t];
        if (!list) return;
        list.sort(function (a, b) { return b.score - a.score; });
        total += list.length;
        var sec = document.createElement("section"); sec.className = "result-group";
        var h = document.createElement("h2"); h.textContent = (LABEL[t] || t) + "（" + list.length + "）"; sec.appendChild(h);
        var ul = document.createElement("ul"); ul.className = "result-list";
        list.slice(0, 50).forEach(function (x) {
          var li = document.createElement("li");
          var a = document.createElement("a"); a.href = root + x.it.u;
          highlight(a, x.it.n, raw.trim().split(/[\s　]+/)[0]);
          li.appendChild(a);
          if (x.it.s) { var s = document.createElement("span"); s.className = "sub"; s.textContent = x.it.s; li.appendChild(s); }
          if (x.score === terms.length) { var s2 = document.createElement("span"); s2.className = "sub"; s2.textContent = "本文に一致"; li.appendChild(s2); }
          ul.appendChild(li);
        });
        sec.appendChild(ul);
        out.appendChild(sec);
      });
      if (!total) {
        var p = document.createElement("p"); p.className = "empty";
        p.textContent = "「" + raw + "」に一致する情報は見つかりませんでした。まだ収録していない地域かもしれません。";
        out.appendChild(p);
      }
    }).catch(function () { out.textContent = "検索データを読み込めませんでした。"; });
  }
  var params = new URLSearchParams(location.search);
  var q0 = params.get("q") || "";
  input.value = q0;
  run(q0);
  var timer;
  input.addEventListener("input", function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      var u = new URL(location.href); u.searchParams.set("q", input.value); history.replaceState(null, "", u);
      run(input.value);
    }, 200);
  });
})();
