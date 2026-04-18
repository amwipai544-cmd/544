const express = require("express");
const db = require("../db");
const { chatCompletion, buildConsultMessages } = require("../services/aiClient");
const { getDefaultLlm, incrementLlmCount } = require("../services/llmStore");

const router = express.Router();

const TYPE_LABELS = {
  culture: "国学文化 / 讲座",
  home: "家居布局 / 户型",
  floorplan: "户型分析",
  fortune: "流年运势 / 节律规划",
  naming: "起名 / 字号文化",
  office: "办公空间",
  enterprise: "企业顾问",
  other: "其他"
};

/**
 * POST /api/consult
 * 提交咨询并同步调用默认大模型生成解读
 */
router.post("/", express.json({ limit: "512kb" }), async (req, res) => {
  const { name, phone, type, message } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ ok: false, error: "请填写姓名" });
  }
  if (!phone || !String(phone).trim()) {
    return res.status(400).json({ ok: false, error: "请填写电话" });
  }

  const consultType = type || "other";
  const typeLabel = TYPE_LABELS[consultType] || consultType;

  const info = db
    .prepare(
      `INSERT INTO consult_orders (name, phone, consult_type, message, status)
       VALUES (?, ?, ?, ?, 'processing')`
    )
    .run(name.trim(), phone.trim(), consultType, (message || "").trim());

  const orderId = info.lastInsertRowid;
  const llm = getDefaultLlm();

  if (!llm || !llm.api_key || !String(llm.api_key).trim()) {
    const msg =
      "后台尚未配置可用的大模型密钥，已保存您的留言，人工将尽快与您联系。";
    db.prepare(
      `UPDATE consult_orders SET status = ?, ai_response = ?, model_used = ?, error_message = ?
       WHERE id = ?`
    ).run("no_ai", msg, "", "未配置", orderId);
    return res.json({
      ok: true,
      orderId,
      usedAi: false,
      analysis: msg,
      analysisHtml: simpleFormat(msg)
    });
  }

  const messages = buildConsultMessages(typeLabel, {
    name: name.trim(),
    phone: phone.trim(),
    typeLabel,
    message: (message || "").trim()
  });
  const promptText = messages.map((m) => m.role + ": " + m.content).join("\n\n");

  const started = Date.now();
  try {
    const temp =
      llm.temperature != null && !Number.isNaN(Number(llm.temperature))
        ? Number(llm.temperature)
        : 0.5;
    const maxTok =
      llm.max_output_tokens != null && llm.max_output_tokens > 0
        ? Math.min(Number(llm.max_output_tokens), 16000)
        : undefined;
    const text = await chatCompletion({
      baseUrl: llm.base_url,
      apiKey: llm.api_key,
      model: llm.model_name,
      messages,
      temperature: temp,
      max_tokens: maxTok
    });
    const duration = Date.now() - started;
    incrementLlmCount(llm.id);

    db.prepare(
      `UPDATE consult_orders SET status = ?, ai_response = ?, model_used = ?, error_message = NULL WHERE id = ?`
    ).run("done", text, llm.model_name, orderId);

    db.prepare(
      `INSERT INTO ai_call_logs (consult_id, prompt, response, model, duration_ms, success)
       VALUES (?, ?, ?, ?, ?, 1)`
    ).run(orderId, promptText, text, llm.model_name, duration);

    return res.json({
      ok: true,
      orderId,
      usedAi: true,
      model: llm.model_name,
      analysis: text,
      analysisHtml: simpleFormat(text)
    });
  } catch (e) {
    const duration = Date.now() - started;
    const errMsg = e.message || String(e);
    const fallback =
      "智能分析暂时不可用，已为您记录诉求，顾问将在工作日内与您联系。技术信息：" +
      errMsg.slice(0, 200);

    db.prepare(
      `UPDATE consult_orders SET status = ?, ai_response = ?, model_used = ?, error_message = ? WHERE id = ?`
    ).run("ai_error", fallback, llm.model_name, errMsg, orderId);

    db.prepare(
      `INSERT INTO ai_call_logs (consult_id, prompt, response, model, duration_ms, success, error_message)
       VALUES (?, ?, ?, ?, ?, 0, ?)`
    ).run(orderId, promptText, null, llm.model_name, duration, errMsg);

    return res.json({
      ok: true,
      orderId,
      usedAi: false,
      model: llm.model_name,
      analysis: fallback,
      analysisHtml: simpleFormat(fallback)
    });
  }
});

/** 将 **粗体** 与换行转为安全 HTML */
function simpleFormat(text) {
  const esc = (s) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  let t = esc(text || "");
  t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  t = t.replace(/\n{2,}/g, "</p><p>");
  t = t.replace(/\n/g, "<br/>");
  return "<p>" + t + "</p>";
}

module.exports = router;
