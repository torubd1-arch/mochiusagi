/* 共通：メニュー開閉・アクセス解析の呼び出し */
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

  // アクセス解析（site.json に ga4_id があるときだけ動く）
  window.track = function (name, params) { if (typeof window.gtag === "function") window.gtag("event", name, params || {}); };

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href^='https://maps.gsi.go.jp/#']");
    if (a) window.track("map_link");
  });

  window.SITE_ROOT = document.body.getAttribute("data-root") || "";
})();
