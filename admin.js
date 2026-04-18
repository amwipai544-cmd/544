/**
 * 管理后台主脚本：视图切换与各模块 CRUD
 */
(function () {
  "use strict";

  function api(path, opts) {
    var o = opts || {};
    o.credentials = "include";
    o.headers = o.headers || {};
    if (o.body && typeof o.body === "object" && !(o.body instanceof FormData)) {
      o.headers["Content-Type"] = "application/json";
      o.body = JSON.stringify(o.body);
    }
    return fetch(path, o).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok || j.ok === false) {
          var err = (j && j.error) || r.statusText || "请求失败";
          throw new Error(err);
        }
        return j;
      });
    });
  }

  var layout = document.querySelector(".layout");
  var sidebar = document.querySelector(".sidebar");
  var menuToggle = document.getElementById("menu-toggle");
  var btnLogout = document.getElementById("btn-logout");
  var viewTitle = document.getElementById("view-title");
  var viewRoot = document.getElementById("view-root");
  var userLabel = document.getElementById("user-label");
  var sideNav = document.getElementById("side-nav");

  function toggleSidebar() {
    sidebar.classList.toggle("is-open");
    layout.classList.toggle("sidebar-open");
  }

  if (menuToggle) {
    menuToggle.addEventListener("click", toggleSidebar);
  }
  layout.addEventListener("click", function (e) {
    if (e.target === layout && layout.classList.contains("sidebar-open")) {
      toggleSidebar();
    }
  });

  api("/api/auth/me")
    .then(function (j) {
      userLabel.textContent = j.user.username;
    })
    .catch(function () {
      location.href = "/admin/login.html";
    });

  btnLogout.addEventListener("click", function () {
    api("/api/auth/logout", { method: "POST" }).finally(function () {
      location.href = "/admin/login.html";
    });
  });

  var titles = {
    llm: "大模型管理",
    apps: "应用管理",
    content: "内容管理",
    consults: "咨询订单",
    logs: "AI 调用日志"
  };

  function setActive(view) {
    sideNav.querySelectorAll(".nav-item").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-view") === view);
    });
    viewTitle.textContent = titles[view] || "";
  }

  function renderLLm() {
    return api("/api/admin/llm").then(function (j) {
      var rows = j.items || [];
      var html =
        '<div class="panel"><h2>模型列表</h2>' +
        '<p style="color:#5c6370;font-size:0.88rem;margin-top:0">调用次数在每次前台咨询成功调用后累加。密钥仅在保存时完整提交，列表中脱敏显示。</p>' +
        '<table><thead><tr><th>ID</th><th>名称</th><th>Base URL</th><th>模型</th><th>启用</th><th>默认</th><th>调用</th><th>密钥</th><th>操作</th></tr></thead><tbody>';
      rows.forEach(function (r) {
        html +=
          "<tr><td>" +
          r.id +
          "</td><td>" +
          esc(r.name) +
          "</td><td style='word-break:break-all'>" +
          esc(r.base_url) +
          "</td><td>" +
          esc(r.model_name) +
          "</td><td>" +
          (r.enabled ? "是" : "否") +
          "</td><td>" +
          (r.is_default ? "是" : "否") +
          "</td><td>" +
          r.call_count +
          "</td><td>" +
          esc(r.api_key_masked || "") +
          "</td><td>" +
          '<button type="button" class="btn small" data-llm-edit="' +
          r.id +
          '">编辑</button> ' +
          '<button type="button" class="btn small danger" data-llm-del="' +
          r.id +
          '">删</button></td></tr>';
      });
      html += "</tbody></table></div>";
      html +=
        '<div class="panel" id="llm-form-panel"><h2>新增模型</h2><form id="llm-form">' +
        '<div class="field"><span>显示名称</span><input name="name" required /></div>' +
        '<div class="field"><span>Base URL（如 https://api.openai.com/v1）</span><input name="base_url" required placeholder="https://api.openai.com/v1" /></div>' +
        '<div class="field"><span>API Key（留空表示暂不配置）</span><input name="api_key" type="password" autocomplete="new-password" /></div>' +
        '<div class="field"><span>模型名称</span><input name="model_name" required placeholder="gpt-4o-mini" /></div>' +
        '<label style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><input type="checkbox" name="enabled" checked /> 启用</label>' +
        '<label style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><input type="checkbox" name="is_default" /> 设为默认</label>' +
        '<button type="submit" class="btn primary">保存</button> <span id="llm-msg"></span></form></div>';
      viewRoot.innerHTML = html;

      viewRoot.querySelector("#llm-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var f = e.target;
        var msg = viewRoot.querySelector("#llm-msg");
        msg.textContent = "";
        var body = {
          name: f.name.value.trim(),
          base_url: f.base_url.value.trim(),
          api_key: f.api_key.value,
          model_name: f.model_name.value.trim(),
          enabled: f.enabled.checked,
          is_default: f.is_default.checked
        };
        api("/api/admin/llm", { method: "POST", body: body })
          .then(function () {
            msg.textContent = "已保存";
            msg.className = "success";
            showView("llm");
          })
          .catch(function (err) {
            msg.textContent = err.message;
            msg.className = "error";
          });
      });

      viewRoot.querySelectorAll("[data-llm-del]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          if (!confirm("确定删除？")) return;
          api("/api/admin/llm/" + btn.getAttribute("data-llm-del"), { method: "DELETE" })
            .then(function () {
              showView("llm");
            })
            .catch(alertErr);
        });
      });

      viewRoot.querySelectorAll("[data-llm-edit]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-llm-edit");
          var row = rows.find(function (x) {
            return String(x.id) === String(id);
          });
          if (!row) return;
          var nk = prompt("名称", row.name);
          if (nk === null) return;
          var bu = prompt("Base URL", row.base_url);
          if (bu === null) return;
          var mk = prompt("模型名称", row.model_name);
          if (mk === null) return;
          var key = prompt("API Key（不修改请直接留空回车）", "");
          if (key === null) return;
          var en = confirm("是否启用？");
          var df = confirm("是否设为默认模型？");
          var body = {
            name: nk,
            base_url: bu,
            model_name: mk,
            api_key: key,
            enabled: en,
            is_default: df
          };
          api("/api/admin/llm/" + id, { method: "PUT", body: body })
            .then(function () {
              showView("llm");
            })
            .catch(alertErr);
        });
      });
    });
  }

  function renderApps() {
    return api("/api/admin/apps").then(function (j) {
      var rows = j.items || [];
      var html =
        '<div class="panel"><h2>应用版本</h2><table><thead><tr><th>ID</th><th>平台</th><th>版本</th><th>发布</th><th>下载</th><th>文件</th><th>更新</th><th>操作</th></tr></thead><tbody>';
      rows.forEach(function (r) {
        var dl = r.download_url || "";
        if (r.file_path) dl = "/uploads/" + r.file_path;
        html +=
          "<tr><td>" +
          r.id +
          "</td><td>" +
          esc(r.platform) +
          "</td><td>" +
          esc(r.version) +
          "</td><td>" +
          (r.published ? "上线" : "下线") +
          "</td><td style='word-break:break-all'>" +
          esc(dl) +
          "</td><td>" +
          esc(r.file_path || "-") +
          "</td><td>" +
          esc(r.updated_at || "") +
          "</td><td>" +
          '<button type="button" class="btn small" data-app-toggle="' +
          r.id +
          '">' +
          (r.published ? "下线" : "上线") +
          "</button> " +
          '<form style="display:inline" data-app-upload="' +
          r.id +
          '"><input type="file" name="file" /> <button type="submit" class="btn small">上传包</button></form> ' +
          '<button type="button" class="btn small danger" data-app-del="' +
          r.id +
          '">删</button></td></tr>';
      });
      html += "</tbody></table></div>";
      html +=
        '<div class="panel"><h2>新增版本记录</h2><form id="app-form">' +
        '<div class="field"><span>平台 android / ios / pc</span><input name="platform" required /></div>' +
        '<div class="field"><span>版本号</span><input name="version" required /></div>' +
        '<div class="field"><span>更新说明</span><textarea name="changelog"></textarea></div>' +
        '<div class="field"><span>外链下载 URL（可选，与上传二选一）</span><input name="download_url" placeholder="https://..." /></div>' +
        '<div class="field"><span>图标 URL（可选）</span><input name="icon_url" placeholder="/api/public/app-icon.svg" /></div>' +
        '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="published" checked /> 立即发布</label><br/><br/>' +
        '<button type="submit" class="btn primary">创建</button> <span id="app-msg"></span></form></div>';
      viewRoot.innerHTML = html;

      viewRoot.querySelector("#app-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var f = e.target;
        var msg = viewRoot.querySelector("#app-msg");
        msg.textContent = "";
        api("/api/admin/apps", {
          method: "POST",
          body: {
            platform: f.platform.value.trim(),
            version: f.version.value.trim(),
            changelog: f.changelog.value,
            download_url: f.download_url.value.trim(),
            icon_url: f.icon_url.value.trim() || "/api/public/app-icon.svg",
            published: f.published.checked
          }
        })
          .then(function () {
            msg.textContent = "已创建";
            msg.className = "success";
            showView("apps");
          })
          .catch(function (err) {
            msg.textContent = err.message;
            msg.className = "error";
          });
      });

      viewRoot.querySelectorAll("[data-app-toggle]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-app-toggle");
          var row = rows.find(function (x) {
            return String(x.id) === String(id);
          });
          if (!row) return;
          api("/api/admin/apps/" + id, {
            method: "PUT",
            body: { published: !row.published }
          })
            .then(function () {
              showView("apps");
            })
            .catch(alertErr);
        });
      });

      viewRoot.querySelectorAll("[data-app-del]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          if (!confirm("确定删除该版本？")) return;
          api("/api/admin/apps/" + btn.getAttribute("data-app-del"), { method: "DELETE" })
            .then(function () {
              showView("apps");
            })
            .catch(alertErr);
        });
      });

      viewRoot.querySelectorAll("[data-app-upload]").forEach(function (form) {
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var id = form.getAttribute("data-app-upload");
          var fd = new FormData(form);
          fetch("/api/admin/apps/" + id + "/upload", {
            method: "POST",
            body: fd,
            credentials: "include"
          })
            .then(function (r) {
              return r.json();
            })
            .then(function (j) {
              if (!j.ok) throw new Error(j.error || "上传失败");
              showView("apps");
            })
            .catch(alertErr);
        });
      });
    });
  }

  function renderContent() {
    return api("/api/admin/content").then(function (j) {
      var items = j.items || [];
      var keys = {};
      items.forEach(function (x) {
        keys[x.key] = x.value;
      });
      var currentKey = "home";
      var html =
        '<div class="panel"><h2>站点内容 JSON</h2><p style="color:#5c6370;font-size:0.88rem">键名示例：<code>home</code>（首页文案 JSON）、<code>culture_html</code>、<code>fengshui_html</code>、<code>cases_html</code>（可为 HTML 片段，仅可信管理员编辑）。</p>' +
        '<div class="field"><span>内容键 key</span><select id="content-key">' +
        ["home", "culture_html", "fengshui_html", "cases_html", "banner_image_url"]
          .map(function (k) {
            return "<option value='" + k + "'>" + k + "</option>";
          })
          .join("") +
        '</select></div>' +
        '<div class="field"><span>内容（JSON 对象或 HTML 字符串）</span><textarea id="content-body"></textarea></div>' +
        '<button type="button" class="btn primary" id="btn-save-content">保存</button> <span id="content-msg"></span></div>';
      viewRoot.innerHTML = html;
      var sel = viewRoot.querySelector("#content-key");
      var ta = viewRoot.querySelector("#content-body");
      function loadKey() {
        currentKey = sel.value;
        var raw = keys[currentKey];
        if (raw == null) {
          ta.value = currentKey === "home" ? "{}" : "";
          return;
        }
        try {
          var parsed = JSON.parse(raw);
          ta.value = JSON.stringify(parsed, null, 2);
        } catch {
          ta.value = raw;
        }
      }
      sel.addEventListener("change", loadKey);
      loadKey();
      viewRoot.querySelector("#btn-save-content").addEventListener("click", function () {
        var msg = viewRoot.querySelector("#content-msg");
        msg.textContent = "";
        var val = ta.value;
        if (currentKey === "home") {
          try {
            val = JSON.stringify(JSON.parse(val));
          } catch {
            msg.textContent = "home 需为合法 JSON";
            msg.className = "error";
            return;
          }
        }
        api("/api/admin/content/" + encodeURIComponent(currentKey), {
          method: "PUT",
          body: { value: currentKey === "home" ? JSON.parse(val) : val }
        })
          .then(function () {
            msg.textContent = "已保存";
            msg.className = "success";
          })
          .catch(function (e) {
            msg.textContent = e.message;
            msg.className = "error";
          });
      });
    });
  }

  var consultPage = 1;
  var logPage = 1;

  function renderConsults() {
    return api("/api/admin/consults?page=" + consultPage).then(function (j) {
      var rows = j.items || [];
      var html =
        '<div class="panel"><h2>咨询订单</h2><table><thead><tr><th>ID</th><th>姓名</th><th>电话</th><th>类型</th><th>状态</th><th>模型</th><th>时间</th><th>详情</th></tr></thead><tbody>';
      rows.forEach(function (r) {
        html +=
          "<tr><td>" +
          r.id +
          "</td><td>" +
          esc(r.name) +
          "</td><td>" +
          esc(r.phone) +
          "</td><td>" +
          esc(r.consult_type || "") +
          "</td><td>" +
          esc(r.status) +
          "</td><td>" +
          esc(r.model_used || "") +
          "</td><td>" +
          esc(r.created_at) +
          "</td><td><button type='button' class='btn small' data-cid='" +
          r.id +
          "'>查看</button></td></tr>";
      });
      html += "</tbody></table>";
      html +=
        '<div class="pager"><button type="button" class="btn" id="cp-prev">上一页</button><span>第 ' +
        j.page +
        " 页 / 共 " +
        Math.max(1, Math.ceil(j.total / j.pageSize)) +
        ' 页</span><button type="button" class="btn" id="cp-next">下一页</button></div></div>';
      html += '<div class="panel" id="consult-detail" style="display:none"><h2>订单详情</h2><pre id="consult-pre" style="white-space:pre-wrap;font-size:0.85rem"></pre></div>';
      viewRoot.innerHTML = html;
      viewRoot.querySelector("#cp-prev").addEventListener("click", function () {
        if (consultPage > 1) {
          consultPage--;
          showView("consults");
        }
      });
      viewRoot.querySelector("#cp-next").addEventListener("click", function () {
        if (j.page * j.pageSize < j.total) {
          consultPage++;
          showView("consults");
        }
      });
      viewRoot.querySelectorAll("[data-cid]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-cid");
          api("/api/admin/consults/" + id).then(function (x) {
            var box = viewRoot.querySelector("#consult-detail");
            var pre = viewRoot.querySelector("#consult-pre");
            box.style.display = "block";
            pre.textContent =
              JSON.stringify(
                { order: x.order, logs: x.logs },
                null,
                2
              );
            box.scrollIntoView({ behavior: "smooth", block: "nearest" });
          });
        });
      });
    });
  }

  function renderLogs() {
    return api("/api/admin/ai-logs?page=" + logPage).then(function (j) {
      var rows = j.items || [];
      var html =
        '<div class="panel"><h2>AI 调用日志</h2><table><thead><tr><th>ID</th><th>咨询ID</th><th>用户</th><th>模型</th><th>耗时ms</th><th>成功</th><th>时间</th><th>摘要</th></tr></thead><tbody>';
      rows.forEach(function (r) {
        var sum = (r.prompt || "").slice(0, 80) + (r.prompt && r.prompt.length > 80 ? "…" : "");
        html +=
          "<tr><td>" +
          r.id +
          "</td><td>" +
          (r.consult_id || "") +
          "</td><td>" +
          esc(r.consult_name || "") +
          "</td><td>" +
          esc(r.model || "") +
          "</td><td>" +
          (r.duration_ms || "") +
          "</td><td>" +
          (r.success ? "是" : "否") +
          "</td><td>" +
          esc(r.created_at) +
          "</td><td style='word-break:break-all'>" +
          esc(sum) +
          "</td></tr>";
      });
      html += "</tbody></table>";
      html +=
        '<div class="pager"><button type="button" class="btn" id="lp-prev">上一页</button><span>第 ' +
        j.page +
        " 页</span><button type='button' class='btn' id='lp-next'>下一页</button></div></div>";
      viewRoot.innerHTML = html;
      viewRoot.querySelector("#lp-prev").addEventListener("click", function () {
        if (logPage > 1) {
          logPage--;
          showView("logs");
        }
      });
      viewRoot.querySelector("#lp-next").addEventListener("click", function () {
        if (j.page * j.pageSize < j.total) {
          logPage++;
          showView("logs");
        }
      });
    });
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function alertErr(e) {
    alert(e.message || String(e));
  }

  function showView(view) {
    setActive(view);
    viewRoot.innerHTML = '<div class="panel">加载中…</div>';
    var p = Promise.resolve();
    if (view === "llm") p = renderLLm();
    else if (view === "apps") p = renderApps();
    else if (view === "content") p = renderContent();
    else if (view === "consults") p = renderConsults();
    else if (view === "logs") p = renderLogs();
    p.catch(function (e) {
      viewRoot.innerHTML =
        '<div class="panel error">加载失败：' + esc(e.message) + "</div>";
    });
  }

  sideNav.addEventListener("click", function (e) {
    var btn = e.target.closest(".nav-item");
    if (!btn) return;
    var v = btn.getAttribute("data-view");
    if (v === "consults") consultPage = 1;
    if (v === "logs") logPage = 1;
    showView(v);
    if (layout.classList.contains("sidebar-open")) toggleSidebar();
  });

  showView("llm");
})();
