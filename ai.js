const express = require("express");
const db = require("../../db");
const { sendSuccess, sendError } = require("../../utils/apiV1");
const { runAnalyze } = require("../../services/aiV1Analyze");

const router = express.Router();

/** POST /ai/analyze */
router.post("/analyze", express.json({ limit: "512kb" }), async (req, res) => {
  try {
    const b = req.body || {};
    const type = b.type;
    const content = b.content;
    if (content === undefined || String(content).trim() === "") {
      return sendError(res, 400, 400, "缺少 content", null);
    }
    if (type === undefined || String(type).trim() === "") {
      return sendError(res, 400, 400, "缺少 type（如：运势、户型、起名、布局）", null);
    }
    const params = b.params && typeof b.params === "object" ? b.params : {};
    const result = await runAnalyze({ type, content, params });
    return sendSuccess(res, {
      type: result.kind,
      model: result.model,
      durationMs: result.duration_ms,
      logId: result.logId,
      structured: result.structured,
      raw: result.raw
    });
  } catch (e) {
    if (e.code === "NO_LLM") {
      return sendError(res, 503, 503, "未配置可用的大模型或密钥", null);
    }
    return sendError(res, 500, 500, e.message || "分析失败", null);
  }
});

/** POST /ai/fortune */
router.post("/fortune", express.json({ limit: "512kb" }), async (req, res) => {
  try {
    const content = (req.body || {}).content;
    if (!content || !String(content).trim()) {
      return sendError(res, 400, 400, "缺少 content", null);
    }
    const params = (req.body || {}).params && typeof req.body.params === "object" ? req.body.params : {};
    const result = await runAnalyze({ type: "运势", content, params });
    return sendSuccess(res, {
      model: result.model,
      durationMs: result.duration_ms,
      logId: result.logId,
      structured: result.structured,
      raw: result.raw
    });
  } catch (e) {
    if (e.code === "NO_LLM") {
      return sendError(res, 503, 503, "未配置可用的大模型或密钥", null);
    }
    return sendError(res, 500, 500, e.message || "分析失败", null);
  }
});

/** POST /ai/house */
router.post("/house", express.json({ limit: "512kb" }), async (req, res) => {
  try {
    const content = (req.body || {}).content;
    if (!content || !String(content).trim()) {
      return sendError(res, 400, 400, "缺少 content", null);
    }
    const params = (req.body || {}).params && typeof req.body.params === "object" ? req.body.params : {};
    const result = await runAnalyze({ type: "户型", content, params });
    return sendSuccess(res, {
      model: result.model,
      durationMs: result.duration_ms,
      logId: result.logId,
      structured: result.structured,
      raw: result.raw
    });
  } catch (e) {
    if (e.code === "NO_LLM") {
      return sendError(res, 503, 503, "未配置可用的大模型或密钥", null);
    }
    return sendError(res, 500, 500, e.message || "分析失败", null);
  }
});

/** GET /ai/history */
router.get("/history", (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 20));
    const offset = (page - 1) * pageSize;
    const source = req.query.source ? String(req.query.source) : null;
    let where = "1=1";
    const args = [];
    if (source) {
      where += " AND IFNULL(source,'site') = ?";
      args.push(source);
    }
    const total = db.prepare(`SELECT COUNT(*) AS c FROM ai_call_logs WHERE ${where}`).get(...args).c;
    const rows = db
      .prepare(
        `SELECT id, consult_id AS consultId, model, duration_ms AS durationMs, success,
                substr(prompt,1,500) AS promptPreview,
                substr(response,1,2000) AS responsePreview,
                error_message AS errorMessage,
                IFNULL(source,'site') AS source,
                created_at AS createdAt
         FROM ai_call_logs WHERE ${where} ORDER BY id DESC LIMIT ? OFFSET ?`
      )
      .all(...args, pageSize, offset);
    return sendSuccess(res, { total, page, pageSize, list: rows });
  } catch (e) {
    return sendError(res, 500, 500, e.message || "查询失败", null);
  }
});

module.exports = router;
