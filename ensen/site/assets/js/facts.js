/* トップページ：意外な事実をランダムに1つ表示 */
(function () {
  "use strict";
  var slot = document.querySelector(".fact-slot");
  if (!slot) return;
  fetch(window.SITE_ROOT + slot.getAttribute("data-src")).then(function (r) { return r.json(); }).then(function (list) {
    if (!list.length) return;
    var f = list[Math.floor(Math.random() * list.length)];
    var art = document.createElement("article");
    art.className = "fact";
    var h = document.createElement("h3"); h.textContent = f.title;
    var p = document.createElement("p"); p.textContent = f.body;
    var a = document.createElement("a"); a.href = window.SITE_ROOT + f.url; a.textContent = "出典と関連する駅を見る";
    art.appendChild(h); art.appendChild(p); art.appendChild(a);
    slot.textContent = "";
    slot.appendChild(art);
  }).catch(function () {});
})();
