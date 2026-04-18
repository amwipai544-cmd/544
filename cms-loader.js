/**
 * 从 /api/public/content 拉取 CMS 内容并填充页面占位
 */
(function () {
  "use strict";

  var page = document.body.getAttribute("data-page");
  if (!page) return;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  fetch("/api/public/content")
    .then(function (r) {
      return r.json();
    })
    .then(function (res) {
      if (!res.ok || !res.data) return;
      var d = res.data;

      if (page === "home" && d.home && typeof d.home === "object") {
        var h = d.home;
        var badge = document.querySelector(".cms-hero-badge");
        var title = document.querySelector(".cms-hero-title");
        var sub = document.querySelector(".cms-hero-sub");
        var svc = document.querySelector(".cms-services-desc");
        if (badge && h.heroBadge) badge.textContent = h.heroBadge;
        if (title && h.heroTitle) {
          title.innerHTML = esc(h.heroTitle).replace(/\n/g, "<br/>");
        }
        if (sub && h.heroSub) sub.textContent = h.heroSub;
        if (svc && h.servicesDesc) svc.textContent = h.servicesDesc;
        if (d.banner_image_url && typeof d.banner_image_url === "string") {
          var hb = document.querySelector(".hero-bg");
          if (hb) {
            hb.style.backgroundImage =
              "radial-gradient(ellipse 80% 50% at 50% 100%, rgba(155, 35, 53, 0.15) 0%, transparent 55%)," +
              "linear-gradient(180deg, rgba(13,13,13,0.88) 0%, rgba(20,20,20,0.92) 100%),url(" +
              d.banner_image_url +
              ")";
            hb.style.backgroundSize = "cover,cover,cover";
            hb.style.backgroundPosition = "center,center,center";
          }
        }
      }

      var key =
        page === "culture"
          ? "culture_html"
          : page === "fengshui"
            ? "fengshui_html"
            : page === "cases"
              ? "cases_html"
              : null;
      if (key && d[key] && typeof d[key] === "string" && d[key].trim()) {
        var mount = document.getElementById("cms-page-html");
        if (mount) mount.innerHTML = d[key];
      }
    })
    .catch(function () {
      /* 静态打开文件时无接口，静默 */
    });
})();
