/**
 * 国学风水主题站 - 交互脚本
 * 导航折叠、滚动动画、卷轴区块、表单校验
 */

(function () {
  "use strict";

  var header = document.querySelector(".site-header");
  var navToggle = document.querySelector(".nav-toggle");
  var navMain = document.querySelector(".nav-main");

  /* 页头滚动阴影 */
  function onScrollHeader() {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 40);
  }

  window.addEventListener("scroll", onScrollHeader, { passive: true });
  onScrollHeader();

  /* 移动端菜单 */
  if (navToggle && navMain) {
    navToggle.addEventListener("click", function () {
      var open = navMain.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });

    navMain.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        navMain.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* 渐入：IntersectionObserver */
  var revealEls = document.querySelectorAll(".js-reveal");
  if (revealEls.length && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -60px 0px", threshold: 0.08 }
    );
    revealEls.forEach(function (el) {
      io.observe(el);
    });
  } else {
    revealEls.forEach(function (el) {
      el.classList.add("is-visible");
    });
  }

  /* 首页卷轴区块：进入视口展开 */
  var scrollReveal = document.querySelector(".scroll-reveal");
  if (scrollReveal && "IntersectionObserver" in window) {
    var sio = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            scrollReveal.classList.add("is-open");
            sio.disconnect();
          }
        });
      },
      { threshold: 0.15 }
    );
    sio.observe(scrollReveal);
  } else if (scrollReveal) {
    scrollReveal.classList.add("is-open");
  }

  /* 咨询表单（未启用 AI 接口时由本段处理） */
  var form = document.getElementById("consult-form");
  var successBox = document.querySelector(".form-success");

  if (form && form.getAttribute("data-ai") === "1") {
    form = null;
  }

  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = form.querySelector('[name="name"]');
      var phone = form.querySelector('[name="phone"]');
      var ok = true;

      [name, phone].forEach(function (field) {
        if (!field) return;
        field.style.borderColor = "";
        if (!field.value.trim()) {
          field.style.borderColor = "#9b2335";
          ok = false;
        }
      });

      if (!ok) return;

      if (successBox) {
        successBox.classList.add("is-visible");
      }
      form.reset();
    });
  }

  /* 微信客服：占位链接，部署时替换为真实客服地址 */
  var wechatLinks = document.querySelectorAll('[data-wechat-placeholder="true"]');
  wechatLinks.forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (a.getAttribute("href") === "#wechat") {
        e.preventDefault();
        alert("请将链接替换为您的企业微信或微信客服二维码落地页。");
      }
    });
  });
})();
