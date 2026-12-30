/* 勢力図の決まり。勢力図のページ（map.js）と、トップの小さな図（scripts/lib/home.mjs）が同じものを使う */
(function (g) {
  "use strict";
  var OTHER = { id: "", name: "そのほかの城主", color: "#6b5a8a" };
  // 城のまわりの「色の広がり」。勢力図（aura.js）とトップの小さな図の両方に効く
  var AURA = {
    km: 30,                                          // 半径（地図の上のきょり。どの城も同じ）
    opacity: 0.55,                                   // いちばん濃い所の濃さ（0〜1）
    stops: [[0, 1], [0.35, 0.75], [0.7, 0.28], [1, 0]], // 中心(0)から外(1)への、うすくなり方
    fadeMs: 450,                                     // 年を変えたとき、替わるのにかける時間（1000分の1秒）
    resolution: 0.5,                                 // 描く細かさ。小さいほど軽い
    note: "色の広がりは、収録されている城の位置と所属勢力をもとにしたイメージです。実際の領地や支配範囲を示すものではありません。",
  };
  // 同じ年に2人いるときは、その年に入った城主を先に出す
  function holderAt(c, y) {
    return c.holders.filter(function (h) { return h.from <= y && y <= h.to; }).sort(function (a, b) { return b.from - a.from; })[0] || null;
  }
  function faction(data, id) { return data.factions.find(function (f) { return f.id === id; }) || OTHER; }
  // 開いたときの年：城主の分かる城がいちばん多い年
  function startYear(data) {
    return data.years.map(function (y) { return [data.castles.filter(function (c) { return holderAt(c, y); }).length, y]; }).sort(function (a, b) { return b[0] - a[0]; })[0][1];
  }
  g.FactionRules = { OTHER: OTHER, AURA: AURA, holderAt: holderAt, faction: faction, startYear: startYear };
})(globalThis);
