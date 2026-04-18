/**
 * 全站挂件：头部【APP下载】按钮 + 中式弹窗 + 右下角后台入口
 * 数据来自 GET /api/public/downloads，失败时使用本地占位
 */
(function () {
  "use strict";

  var API = "";

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function ensureModal() {
    if (document.getElementById("app-download-modal")) return;

    var overlay = el("div", "modal-overlay", "");
    overlay.id = "app-download-modal";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-hidden", "true");

    var box = el("div", "modal-app-dialog", "");
    box.innerHTML =
      '<div class="modal-app-hd">' +
      '<div class="modal-app-title">应用下载</div>' +
      '<button type="button" class="modal-app-close" aria-label="关闭">×</button>' +
      "</div>" +
      '<div class="modal-app-bd" id="app-download-body"></div>';

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    function close() {
      overlay.classList.remove("is-open");
      overlay.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
    }

    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) close();
    });
    box.querySelector(".modal-app-close").addEventListener("click", close);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && overlay.classList.contains("is-open")) close();
    });

    overlay._open = function () {
      overlay.classList.add("is-open");
      overlay.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
    };
    overlay._close = close;
  }

  function platformLabel(p) {
    if (p === "android") return "安卓版";
    if (p === "ios") return "iOS 版";
    if (p === "pc") return "PC 版";
    return p || "应用";
  }

  function renderBody(items) {
    var body = document.getElementById("app-download-body");
    if (!body) return;
    if (!items || !items.length) {
      body.innerHTML =
        '<p class="modal-app-empty">暂无发布中的客户端，请稍后在后台「应用管理」中配置。</p>';
      return;
    }
    var html = "";
    items.forEach(function (it) {
      var icon = it.iconUrl || "/api/public/app-icon.svg";
      html +=
        '<div class="modal-app-row">' +
        '<div class="modal-app-icon-wrap"><img src="' +
        escAttr(icon) +
        '" alt="" width="56" height="56" loading="lazy"/></div>' +
        '<div class="modal-app-meta">' +
        "<h3>" +
        escHtml(platformLabel(it.platform)) +
        "</h3>" +
        "<p>版本 <strong>" +
        escHtml(it.version || "-") +
        "</strong> · 更新 <span>" +
        escHtml(it.updatedAt || "-") +
        "</span></p>" +
        "<p class=\"modal-app-changelog\">" +
        escHtml(it.changelog || "") +
        "</p>" +
        '<a class="btn btn-primary modal-app-dl" href="' +
        escAttr(it.downloadUrl || "#") +
        '" target="_blank" rel="noopener">立即下载</a>' +
        "</div></div>";
    });
    body.innerHTML = html;
  }

  function escHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function escAttr(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;");
  }

  function injectHeaderButton() {
    var inner = document.querySelector(".header-inner");
    if (!inner || inner.querySelector(".btn-app-download")) return;

    var wrap = el("div", "header-actions", "");
    var btn = el("button", "btn btn-app-download", "APP下载");
    btn.type = "button";
    wrap.appendChild(btn);
    var toggle = inner.querySelector(".nav-toggle");
    if (toggle) inner.insertBefore(wrap, toggle);
    else inner.appendChild(wrap);

    btn.addEventListener("click", function () {
      ensureModal();
      var overlay = document.getElementById("app-download-modal");
      fetch(API + "/api/public/downloads")
        .then(function (r) {
          return r.json();
        })
        .then(function (j) {
          renderBody((j && j.items) || []);
        })
        .catch(function () {
          renderBody([
            {
              platform: "android",
              version: "—",
              updatedAt: "—",
              changelog: "无法连接服务器，请确认已执行 npm start。",
              downloadUrl: "#",
              iconUrl: "/api/public/app-icon.svg"
            }
          ]);
        })
        .finally(function () {
          overlay._open();
        });
    });
  }

  /** 固定右下角：后台登录（不放在主导航，避免访客误点） */
  function injectAdminEntry() {
    if (document.getElementById("site-admin-entry")) return;
    var a = document.createElement("a");
    a.id = "site-admin-entry";
    a.className = "site-admin-entry";
    a.href = "/admin/login.html";
    a.textContent = "后台登录";
    a.setAttribute("aria-label", "管理后台登录");
    document.body.appendChild(a);
  }

  function boot() {
    injectHeaderButton();
    injectAdminEntry();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
