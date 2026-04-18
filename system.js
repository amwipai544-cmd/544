const express = require("express");
const db = require("../../db");
const { sendSuccess, sendError } = require("../../utils/apiV1");

function getStatus(req, res) {
  try {
    db.prepare("SELECT 1").get();
    const appVersions = db.prepare("SELECT COUNT(*) AS c FROM app_versions").get().c;
    const llm = db.prepare("SELECT COUNT(*) AS c FROM llm_configs WHERE enabled=1").get().c;
    const articles = db.prepare("SELECT COUNT(*) AS c FROM articles").get().c;
    return sendSuccess(res, {
      ok: true,
      uptimeSec: Math.floor(process.uptime()),
      database: "connected",
      stats: { appVersions, llmEnabled: llm, articles },
      version: "1.2.0"
    });
  } catch (e) {
    return sendError(res, 503, 503, "数据库不可用: " + (e.message || ""), {
      ok: false
    });
  }
}

const router = express.Router();

/** GET /system/logs（需鉴权，由 v1/index 挂载在 /system） */
router.get("/logs", (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(200, Math.max(1, Number(req.query.pageSize) || 50));
    const offset = (page - 1) * pageSize;
    const total = db.prepare("SELECT COUNT(*) AS c FROM api_v1_access_logs").get().c;
    const rows = db
      .prepare(
        `SELECT id, method, path, ip, token_id AS tokenId, status_code AS statusCode, duration_ms AS durationMs, created_at AS createdAt
         FROM api_v1_access_logs ORDER BY id DESC LIMIT ? OFFSET ?`
      )
      .all(pageSize, offset);
    return sendSuccess(res, { total, page, pageSize, list: rows });
  } catch (e) {
    return sendError(res, 500, 500, e.message || "查询失败", null);
  }
});

/** POST /system/restart-service */
router.post("/restart-service", express.json(), (req, res) => {
  if (process.env.ENABLE_SERVICE_RESTART !== "1" && process.env.ENABLE_SERVICE_RESTART !== "true") {
    return sendError(
      res,
      403,
      403,
      "重启未启用：请在环境变量 ENABLE_SERVICE_RESTART=1 且由进程管理器（如 PM2）托管后使用",
      null
    );
  }
  sendSuccess(res, { scheduled: true, message: "进程将在约 500ms 后退出，由外部守护拉起" });
  setTimeout(() => process.exit(0), 500);
});

module.exports = { getStatus, protectedRouter: router };
