/* トップページ：「今日の一駅」を日本の日付で1日ごとに替える（読めないときは、はじめの内容のまま） */
(function () {
  "use strict";
  var card = document.querySelector(".today-card");
  if (!card) return;
  fetch(window.SITE_ROOT + card.getAttribute("data-src")).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (list) {
    if (!list.length) return;
    var s = list[Math.floor((Date.now() + 9 * 3600e3) / 864e5) % list.length];
    Array.prototype.forEach.call(card.querySelectorAll("[data-k]"), function (e) { e.textContent = s[e.getAttribute("data-k")]; });
    card.querySelector("a").href = window.SITE_ROOT + s.u;
  }).catch(function () {});
})();
