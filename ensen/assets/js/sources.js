/* もとの資料の一覧：入力した文字で絞りこむ（入力した内容はどこにも送らない・残さない） */
(function () {
  "use strict";
  var box = document.querySelector(".src-filter"), q = document.getElementById("src-q"), count = document.getElementById("src-count");
  if (!box || !q) return;
  box.hidden = false;
  var norm = function (s) { return s.normalize("NFKC").toLowerCase().replace(/\s+/g, ""); };
  var pubs = [].map.call(document.querySelectorAll(".src-pubs"), function (d) {
    return { el: d, name: norm(d.querySelector("summary").textContent), items: [].map.call(d.querySelectorAll("li"), function (li) { return { el: li, text: norm(li.textContent) }; }) };
  });
  q.addEventListener("input", function () {
    var words = q.value.trim().split(/\s+/).map(norm).filter(Boolean), total = 0;
    pubs.forEach(function (p) {
      var hit = 0;
      p.items.forEach(function (i) {
        var ok = words.every(function (w) { return p.name.indexOf(w) >= 0 || i.text.indexOf(w) >= 0; });
        i.el.hidden = !ok;
        if (ok) hit += 1;
      });
      p.el.hidden = !hit;
      p.el.open = words.length > 0 && hit > 0;
      total += hit;
    });
    [].forEach.call(document.querySelectorAll("main section.block"), function (s) { s.hidden = !s.querySelector(".src-pubs:not([hidden])"); });
    count.textContent = words.length ? (total ? total + "件見つかりました" : "見つかりませんでした。別の言葉で試してください。") : "";
  });
})();
