/* 勢力図の決まり。勢力図のページ（map.js）と、トップの小さな図（scripts/lib/home.mjs）が同じものを使う */
(function (g) {
  "use strict";
  var OTHER = { id: "", name: "そのほかの城主", color: "#6b5a8a" };
  // 同じ年に2人いるときは、その年に入った城主を先に出す
  function holderAt(c, y) {
    return c.holders.filter(function (h) { return h.from <= y && y <= h.to; }).sort(function (a, b) { return b.from - a.from; })[0] || null;
  }
  function faction(data, id) { return data.factions.find(function (f) { return f.id === id; }) || OTHER; }
  // 開いたときの年：城主の分かる城がいちばん多い年
  function startYear(data) {
    return data.years.map(function (y) { return [data.castles.filter(function (c) { return holderAt(c, y); }).length, y]; }).sort(function (a, b) { return b[0] - a[0]; })[0][1];
  }
  g.FactionRules = { OTHER: OTHER, holderAt: holderAt, faction: faction, startYear: startYear };
})(globalThis);
