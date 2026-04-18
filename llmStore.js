/**
 * 大模型配置：与前台咨询、管理后台、API v1 共用
 */
const db = require("../db");

function getDefaultLlm() {
  let row = db
    .prepare(
      "SELECT * FROM llm_configs WHERE enabled = 1 AND is_default = 1 LIMIT 1"
    )
    .get();
  if (!row) {
    row = db
      .prepare("SELECT * FROM llm_configs WHERE enabled = 1 ORDER BY id LIMIT 1")
      .get();
  }
  return row || null;
}

function getAllLlm() {
  return db.prepare("SELECT * FROM llm_configs ORDER BY id").all();
}

function getLlmById(id) {
  return db.prepare("SELECT * FROM llm_configs WHERE id = ?").get(id);
}

function incrementLlmCount(id) {
  db.prepare(
    "UPDATE llm_configs SET call_count = call_count + 1, updated_at = datetime('now') WHERE id = ?"
  ).run(id);
}

function setDefaultModel(id) {
  const row = db.prepare("SELECT * FROM llm_configs WHERE id = ?").get(id);
  if (!row) return false;
  db.prepare("UPDATE llm_configs SET is_default = 0").run();
  db.prepare("UPDATE llm_configs SET is_default = 1, updated_at = datetime('now') WHERE id = ?").run(
    id
  );
  return true;
}

module.exports = {
  getDefaultLlm,
  getAllLlm,
  getLlmById,
  incrementLlmCount,
  setDefaultModel
};
