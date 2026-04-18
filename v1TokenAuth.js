const db = require("../db");
const { hashToken } = require("../utils/tokenHash");
const { sendError } = require("../utils/apiV1");

/**
 * Bearer Token 鉴权，成功后 req.v1Token = { id, name }
 */
function v1TokenAuth(req, res, next) {
  const h = req.headers.authorization || "";
  const m = /^Bearer\s+(.+)$/i.exec(h);
  if (!m || !m[1].trim()) {
    return sendError(res, 401, 401, "缺少或无效的 Authorization: Bearer {token}");
  }
  const plain = m[1].trim();
  const sha = hashToken(plain);
  const row = db.prepare("SELECT id, name FROM api_tokens WHERE token_sha256 = ?").get(sha);
  if (!row) {
    return sendError(res, 401, 401, "Token 无效或已吊销");
  }
  req.v1Token = row;
  try {
    db.prepare("UPDATE api_tokens SET last_used_at = datetime('now') WHERE id = ?").run(row.id);
  } catch {
    /* ignore */
  }
  next();
}

module.exports = { v1TokenAuth };
