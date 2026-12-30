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

  // トップページのメニューの小さな一覧（路線・地域など）
  var groups = Array.prototype.slice.call(document.querySelectorAll(".nav-group > button"));
  function closeGroups(except) { groups.forEach(function (b) { if (b !== except) b.setAttribute("aria-expanded", "false"); }); }
  groups.forEach(function (b) {
    b.addEventListener("click", function () { closeGroups(b); b.setAttribute("aria-expanded", b.getAttribute("aria-expanded") === "true" ? "false" : "true"); });
  });
  if (groups.length) {
    document.addEventListener("click", function (e) { if (!e.target.closest(".nav-group")) closeGroups(); });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      var open = groups.filter(function (b) { return b.getAttribute("aria-expanded") === "true"; })[0];
      closeGroups(); if (open) open.focus();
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
