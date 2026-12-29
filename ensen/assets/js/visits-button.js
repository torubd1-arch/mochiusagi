/* 「訪問済みにする」ボタン */
(function () {
  "use strict";
  function paint(b) {
    var v = window.VisitStore.get(b.getAttribute("data-visit-id"));
    var on = !!(v && v.visited);
    b.classList.toggle("is-visited", on);
    b.textContent = on ? "訪問済み" + (v.date ? "（" + v.date + "）" : "") : "訪問済みにする";
    b.setAttribute("aria-pressed", on ? "true" : "false");
  }
  var buttons = document.querySelectorAll(".visit-btn");
  Array.prototype.forEach.call(buttons, function (b) {
    paint(b);
    b.addEventListener("click", function () { var r = window.VisitStore.toggleVisited(b.getAttribute("data-visit-id")); paint(b); window.track(r.visited ? "visit_mark" : "visit_unmark"); });
  });
})();
