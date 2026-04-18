const express = require("express");
const db = require("../../db");
const { sendSuccess, sendError } = require("../../utils/apiV1");
const { getAllLlm, getLlmById, setDefaultModel } = require("../../services/llmStore");

const router = express.Router();

function maskKey(key) {
  if (!key) return "";
  if (key.length <= 8) return "********";
  return key.slice(0, 4) + "…" + key.slice(-4);
}

/** GET /llm/models */
router.get("/models", (req, res) => {
  try {
    const rows = getAllLlm();
    const list = rows.map((r) => ({
      id: r.id,
      name: r.name,
      baseUrl: r.base_url,
      modelName: r.model_name,
      enabled: !!r.enabled,
      isDefault: !!r.is_default,
      callCount: r.call_count,
      apiKeyMasked: maskKey(r.api_key),
      temperature:
        r.temperature != null && !Number.isNaN(Number(r.temperature))
          ? Number(r.temperature)
          : 0.5,
      maxOutputTokens: r.max_output_tokens != null ? Number(r.max_output_tokens) : null,
      updatedAt: r.updated_at
    }));
    return sendSuccess(res, { list });
  } catch (e) {
    return sendError(res, 500, 500, e.message || "查询失败", null);
  }
});

/** POST /llm/switch */
router.post("/switch", express.json(), (req, res) => {
  try {
    const id = Number((req.body || {}).modelId ?? (req.body || {}).id);
    if (!id) {
      return sendError(res, 400, 400, "缺少 modelId", null);
    }
    const row = getLlmById(id);
    if (!row) {
      return sendError(res, 404, 404, "模型不存在", null);
    }
    if (!row.enabled) {
      return sendError(res, 400, 400, "该模型未启用，无法设为默认", null);
    }
    setDefaultModel(id);
    return sendSuccess(res, { defaultModelId: id });
  } catch (e) {
    return sendError(res, 500, 500, e.message || "切换失败", null);
  }
});

/** POST /llm/config */
router.post("/config", express.json(), (req, res) => {
  try {
    const b = req.body || {};
    const id = Number(b.id);
    if (!id) {
      return sendError(res, 400, 400, "缺少 id", null);
    }
    const row = getLlmById(id);
    if (!row) {
      return sendError(res, 404, 404, "模型不存在", null);
    }
    const base_url =
      b.base_url !== undefined ? String(b.base_url).trim().replace(/\/$/, "") : row.base_url;
    let api_key = row.api_key;
    if (b.api_key !== undefined && String(b.api_key).trim() !== "") {
      api_key = String(b.api_key).trim();
    }
    const model_name = b.model_name !== undefined ? String(b.model_name).trim() : row.model_name;
    const name = b.name !== undefined ? String(b.name).trim() : row.name;
    const enabled = b.enabled !== undefined ? (b.enabled ? 1 : 0) : row.enabled;
    const temperature =
      b.temperature !== undefined && b.temperature !== null && !Number.isNaN(Number(b.temperature))
        ? Number(b.temperature)
        : row.temperature != null
          ? Number(row.temperature)
          : 0.5;
    let max_output_tokens = row.max_output_tokens;
    if (b.max_output_tokens !== undefined) {
      max_output_tokens =
        b.max_output_tokens === null || b.max_output_tokens === ""
          ? null
          : Math.min(32000, Math.max(1, Number(b.max_output_tokens)));
    }
    if (b.max_context_tokens !== undefined && b.max_output_tokens === undefined) {
      max_output_tokens =
        b.max_context_tokens === null || b.max_context_tokens === ""
          ? null
          : Math.min(32000, Math.max(1, Number(b.max_context_tokens)));
    }

    db.prepare(
      `UPDATE llm_configs SET name=?, base_url=?, api_key=?, model_name=?, enabled=?, temperature=?, max_output_tokens=?, updated_at=datetime('now') WHERE id=?`
    ).run(name, base_url, api_key, model_name, enabled, temperature, max_output_tokens, id);

    const updated = getLlmById(id);
    return sendSuccess(res, {
      item: {
        id: updated.id,
        name: updated.name,
        baseUrl: updated.base_url,
        modelName: updated.model_name,
        enabled: !!updated.enabled,
        isDefault: !!updated.is_default,
        apiKeyMasked: maskKey(updated.api_key),
        temperature: Number(updated.temperature) || 0.5,
        maxOutputTokens: updated.max_output_tokens
      }
    });
  } catch (e) {
    return sendError(res, 500, 500, e.message || "保存失败", null);
  }
});

/** GET /llm/status */
router.get("/status", (req, res) => {
  try {
    const models = getAllLlm();
    const stats = db
      .prepare(
        `SELECT model,
                COUNT(*) AS calls,
                SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) AS success_calls,
                AVG(duration_ms) AS avg_duration_ms
         FROM ai_call_logs WHERE model IS NOT NULL AND model != ''
         GROUP BY model`
      )
      .all();
    const statMap = {};
    stats.forEach((s) => {
      statMap[s.model] = {
        calls: s.calls,
        successCalls: s.success_calls,
        avgDurationMs: Math.round(s.avg_duration_ms || 0)
      };
    });
    const list = models.map((m) => ({
      id: m.id,
      name: m.name,
      modelName: m.model_name,
      enabled: !!m.enabled,
      isDefault: !!m.is_default,
      callCountStored: m.call_count,
      logStats: statMap[m.model_name] || { calls: 0, successCalls: 0, avgDurationMs: 0 }
    }));
    const lastLog = db
      .prepare(
        `SELECT id, model, duration_ms, success, created_at FROM ai_call_logs ORDER BY id DESC LIMIT 1`
      )
      .get();
    return sendSuccess(res, { models: list, lastCall: lastLog || null });
  } catch (e) {
    return sendError(res, 500, 500, e.message || "查询失败", null);
  }
});

module.exports = router;
