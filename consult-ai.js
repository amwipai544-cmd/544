/**
 * 咨询表单：提交至 /api/consult，展示 AI 解读与加载态
 */
(function () {
  "use strict";

  var form = document.getElementById("consult-form");
  if (!form || form.getAttribute("data-ai") !== "1") return;

  var overlay = document.getElementById("consult-ai-overlay");
  var resultBox = document.getElementById("consult-ai-result");
  var resultInner = document.getElementById("consult-ai-result-inner");
  var successBox = document.querySelector(".form-success");

  function setLoading(on) {
    if (!overlay) return;
    overlay.hidden = !on;
    overlay.setAttribute("aria-busy", on ? "true" : "false");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    e.stopPropagation();

    var name = form.querySelector('[name="name"]');
    var phone = form.querySelector('[name="phone"]');
    var type = form.querySelector('[name="type"]');
    var message = form.querySelector('[name="message"]');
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

    if (successBox) successBox.classList.remove("is-visible");
    if (resultBox) resultBox.hidden = true;

    setLoading(true);

    var payload = {
      name: name.value.trim(),
      phone: phone.value.trim(),
      type: type ? type.value : "",
      message: message ? message.value.trim() : ""
    };

    fetch("/api/consult", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(function (r) {
        return r.json().then(function (j) {
          return { ok: r.ok, j: j };
        });
      })
      .then(function (x) {
        setLoading(false);
        if (!x.ok || !x.j.ok) {
          alert((x.j && x.j.error) || "提交失败");
          return;
        }
        if (resultBox && resultInner) {
          resultBox.hidden = false;
          resultInner.innerHTML = x.j.analysisHtml || "";
          resultBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        if (successBox) {
          successBox.textContent =
            "已生成智能解读（订单号 " + (x.j.orderId || "") + "），顾问亦可后续与您电话沟通。";
          successBox.classList.add("is-visible");
        }
      })
      .catch(function () {
        setLoading(false);
        alert("网络异常，请确认站点已通过 Node 服务启动 (npm start)。");
      });
  });
})();
