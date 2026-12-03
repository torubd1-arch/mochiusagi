/* 訪問記録ページ：一覧・日付・メモ・お気に入り・達成率・書き出し/読み込み */
(function () {
  "use strict";
  var root = window.SITE_ROOT || "";
  var S = window.VisitStore;
  var listEl = document.getElementById("visit-list");
  var filter = "all";
  var data = null;

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function rateRow(label, done, total) {
    var w = el("div", "rate");
    var p = el("p"); p.appendChild(el("span", "", label)); p.appendChild(el("span", "", done + " / " + total + "（" + (total ? Math.round(done / total * 100) : 0) + "%）"));
    var bar = el("div", "bar"); var s = el("span"); s.style.width = (total ? done / total * 100 : 0) + "%"; bar.appendChild(s);
    w.appendChild(p); w.appendChild(bar);
    return w;
  }

  function summary() {
    var items = S.all();
    var t = data.targets;
    var visited = t.filter(function (x) { return items[x.id] && items[x.id].visited; });
    var box = document.getElementById("visit-summary"); box.textContent = "";
    [["訪問済み", visited.length + " / " + t.length], ["城の訪問", visited.filter(function (x) { return x.kind === "城"; }).length],
      ["寺社の訪問", visited.filter(function (x) { return x.kind === "寺院" || x.kind === "神社"; }).length]].forEach(function (r) {
      var d = el("div", "vs"); d.appendChild(el("span", "num", String(r[1]))); d.appendChild(el("span", "lbl", r[0])); box.appendChild(d);
    });
    var lines = document.getElementById("visit-lines"); lines.textContent = "";
    data.lines.forEach(function (l) {
      var all = t.filter(function (x) { return x.lines.indexOf(l.id) >= 0; });
      if (!all.length) { lines.appendChild(rateRow(l.name + "（訪問できるスポットを調査中）", 0, 0)); return; }
      lines.appendChild(rateRow(l.name, all.filter(function (x) { return items[x.id] && items[x.id].visited; }).length, all.length));
    });
    var prefs = document.getElementById("visit-prefs"); prefs.textContent = "";
    var names = {};
    t.forEach(function (x) { if (x.pref) names[x.pref] = true; });
    var keys = Object.keys(names);
    if (!keys.length) prefs.appendChild(el("p", "empty", "訪問できるスポットを調査中です。"));
    keys.forEach(function (n) {
      var all = t.filter(function (x) { return x.pref === n; });
      prefs.appendChild(rateRow(n, all.filter(function (x) { return items[x.id] && items[x.id].visited; }).length, all.length));
    });
  }

  function renderList() {
    var items = S.all();
    listEl.textContent = "";
    var shown = data.targets.filter(function (x) {
      var v = items[x.id] || {};
      if (filter === "visited") return v.visited;
      if (filter === "todo") return !v.visited;
      if (filter === "fav") return v.fav;
      return true;
    });
    if (!shown.length) { listEl.appendChild(el("li", "empty", data.targets.length ? "該当するスポットはありません。" : "訪問できる城・史跡は、出典を確認したものから順に追加します。")); return; }
    shown.forEach(function (x) {
      var v = items[x.id] || {};
      var li = el("li", "visit-item" + (v.visited ? " is-visited" : ""));
      var head = el("div", "vi-head");
      var a = el("a", "vi-name", x.name); a.href = root + x.url; head.appendChild(a);
      head.appendChild(el("span", "tag", x.kind));
      li.appendChild(head);
      var c = el("div", "vi-controls");
      var vb = el("button", "visit-btn" + (v.visited ? " is-visited" : ""), v.visited ? "訪問済み" : "訪問済みにする"); vb.type = "button";
      vb.addEventListener("click", function () { S.toggleVisited(x.id); refresh(); });
      var fb = el("button", "fav-btn" + (v.fav ? " is-fav" : ""), v.fav ? "★ 行きたい" : "☆ 行きたい"); fb.type = "button";
      fb.addEventListener("click", function () { S.set(x.id, { fav: !v.fav }); refresh(); });
      var btns = el("div"); btns.appendChild(vb); btns.appendChild(document.createTextNode(" ")); btns.appendChild(fb);
      c.appendChild(btns);
      var date = el("input"); date.type = "date"; date.value = v.date || ""; date.setAttribute("aria-label", x.name + "の訪問日");
      date.addEventListener("change", function () { S.set(x.id, { date: date.value, visited: date.value ? true : !!v.visited }); refresh(); });
      c.appendChild(date);
      var memo = el("textarea"); memo.value = v.memo || ""; memo.placeholder = "メモ（この端末にだけ保存）"; memo.setAttribute("aria-label", x.name + "のメモ");
      memo.addEventListener("change", function () { S.set(x.id, { memo: memo.value }); });
      c.appendChild(memo);
      li.appendChild(c);
      listEl.appendChild(li);
    });
  }

  function refresh() { summary(); renderList(); }

  Array.prototype.forEach.call(document.querySelectorAll(".filter button"), function (b) {
    b.addEventListener("click", function () {
      filter = b.getAttribute("data-filter");
      Array.prototype.forEach.call(document.querySelectorAll(".filter button"), function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      renderList();
    });
  });
  var msg = document.getElementById("io-msg");
  document.getElementById("export-btn").addEventListener("click", function () {
    var blob = new Blob([S.exportJson()], { type: "application/json" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "burari-ensen-visits-" + S.today() + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    msg.textContent = "書き出しました。ファイルを大切に保管してください。";
  });
  document.getElementById("import-file").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var merge = window.confirm("今の記録に追加しますか？\n［OK］追加する　［キャンセル］読み込んだ記録で置きかえる");
        var n = S.importJson(String(r.result), merge);
        msg.textContent = n + " 件の記録を読み込みました。";
        refresh();
      } catch (err) { msg.textContent = "読み込めませんでした：" + err.message; }
      e.target.value = "";
    };
    r.readAsText(f);
  });

  fetch(root + "data/visit-targets.json").then(function (r) { return r.json(); }).then(function (d) { data = d; refresh(); })
    .catch(function () { listEl.textContent = "データを読み込めませんでした。"; });
})();
