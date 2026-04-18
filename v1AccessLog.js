const db = require("../db");

/**
 * 记录 /api/v1 访问（响应结束后写入）
 */
function v1AccessLog(req, res, next) {
  const start = Date.now();
  const ip =
    (req.headers["x-forwarded-for"] && String(req.headers["x-forwarded-for"]).split(",")[0].trim()) ||
    req.socket.remoteAddress ||
    "";
  const path = req.originalUrl.split("?")[0];

  res.on("finish", () => {
    try {
      const duration = Date.now() - start;
      db.prepare(
        `INSERT INTO api_v1_access_logs (method, path, ip, token_id, status_code, duration_ms)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        req.method,
        path,
        ip,
        req.v1Token ? req.v1Token.id : null,
        res.statusCode,
        duration
      );
    } catch {
      /* ignore */
    }
  });

  next();
}

module.exports = { v1AccessLog };
