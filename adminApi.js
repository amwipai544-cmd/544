const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const db = require("../db");
const { requireAuth } = require("../middleware/requireAuth");

const router = express.Router();
router.use(requireAuth);

function maskKey(key) {
  if (!key) return "";
  if (key.length <= 8) return "********";
  return key.slice(0, 4) + "…" + key.slice(-4);
}

/* ---------- 大模型管理 ---------- */
router.get("/llm", (req, res) => {
  const rows = db.prepare("SELECT * FROM llm_configs ORDER BY id").all();
  res.json({
    ok: true,
    items: rows.map((r) => ({
      ...r,
      api_key_masked: maskKey(r.api_key),
      api_key: undefined
    }))
  });
});

router.post("/llm", express.json(), (req, res) => {
  const { name, base_url, api_key, model_name, enabled, is_default } = req.body || {};
  if (!name || !base_url || !model_name) {
    return res.status(400).json({ ok: false, error: "名称、Base URL、模型名称为必填" });
  }
  const key = api_key && String(api_key).trim() ? String(api_key).trim() : "";
  const info = db
    .prepare(
      `INSERT INTO llm_configs (name, base_url, api_key, model_name, enabled, is_default, temperature, max_output_tokens)
       VALUES (?, ?, ?, ?, ?, ?, 0.5, NULL)`
    )
    .run(
      name.trim(),
      base_url.trim().replace(/\/$/, ""),
      key,
      model_name.trim(),
      enabled ? 1 : 0,
      is_default ? 1 : 0
    );
  if (is_default) {
    db.prepare("UPDATE llm_configs SET is_default = 0 WHERE id != ?").run(info.lastInsertRowid);
    db.prepare("UPDATE llm_configs SET is_default = 1 WHERE id = ?").run(info.lastInsertRowid);
  }
  res.json({ ok: true, id: info.lastInsertRowid });
});

router.put("/llm/:id", express.json(), (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare("SELECT * FROM llm_configs WHERE id = ?").get(id);
  if (!row) return res.status(404).json({ ok: false, error: "记录不存在" });
  const b = req.body || {};
  const name = b.name != null ? b.name : row.name;
  const base_url = (b.base_url != null ? b.base_url : row.base_url).replace(/\/$/, "");
  let api_key = row.api_key;
  if (b.api_key != null && String(b.api_key).trim() !== "") {
    api_key = String(b.api_key).trim();
  }
  const model_name = b.model_name != null ? b.model_name : row.model_name;
  const enabled = b.enabled != null ? (b.enabled ? 1 : 0) : row.enabled;
  let is_default = b.is_default != null ? (b.is_default ? 1 : 0) : row.is_default;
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

  db.prepare(
    `UPDATE llm_configs SET name=?, base_url=?, api_key=?, model_name=?, enabled=?, is_default=?, temperature=?, max_output_tokens=?, updated_at=datetime('now') WHERE id=?`
  ).run(name, base_url, api_key, model_name, enabled, is_default, temperature, max_output_tokens, id);

  if (is_default) {
    db.prepare("UPDATE llm_configs SET is_default = 0 WHERE id != ?").run(id);
    db.prepare("UPDATE llm_configs SET is_default = 1 WHERE id = ?").run(id);
  }

  res.json({ ok: true });
});

router.delete("/llm/:id", (req, res) => {
  const id = Number(req.params.id);
  db.prepare("DELETE FROM llm_configs WHERE id = ?").run(id);
  res.json({ ok: true });
});

/* ---------- 应用版本管理 ---------- */
const uploadDir = path.join(__dirname, "..", "..", "uploads", "apps");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const safe = String(file.originalname || "app.bin").replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, Date.now() + "_" + safe);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 200 * 1024 * 1024 }
});

router.get("/apps", (req, res) => {
  const rows = db
    .prepare(
      `SELECT id, platform, version, changelog, download_url, file_path, icon_url, published, updated_at
       FROM app_versions ORDER BY platform, id DESC`
    )
    .all();
  res.json({ ok: true, items: rows });
});

router.post("/apps", express.json(), (req, res) => {
  const { platform, version, changelog, download_url, icon_url, published } = req.body || {};
  if (!platform || !version) {
    return res.status(400).json({ ok: false, error: "平台与版本必填" });
  }
  const info = db
    .prepare(
      `INSERT INTO app_versions (platform, version, changelog, download_url, icon_url, published)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      platform,
      version,
      changelog || "",
      download_url || "",
      icon_url || "/api/public/app-icon.svg",
      published ? 1 : 0
    );
  res.json({ ok: true, id: info.lastInsertRowid });
});

router.put("/apps/:id", express.json(), (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare("SELECT * FROM app_versions WHERE id = ?").get(id);
  if (!row) return res.status(404).json({ ok: false, error: "不存在" });
  const b = req.body || {};
  db.prepare(
    `UPDATE app_versions SET platform=?, version=?, changelog=?, download_url=?, icon_url=?, published=?, updated_at=datetime('now') WHERE id=?`
  ).run(
    b.platform != null ? b.platform : row.platform,
    b.version != null ? b.version : row.version,
    b.changelog != null ? b.changelog : row.changelog,
    b.download_url != null ? b.download_url : row.download_url,
    b.icon_url != null ? b.icon_url : row.icon_url,
    b.published != null ? (b.published ? 1 : 0) : row.published,
    id
  );
  res.json({ ok: true });
});

router.post("/apps/:id/upload", upload.single("file"), (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare("SELECT * FROM app_versions WHERE id = ?").get(id);
  if (!row) return res.status(404).json({ ok: false, error: "不存在" });
  if (!req.file) return res.status(400).json({ ok: false, error: "未收到文件" });
  const rel = path.join("apps", req.file.filename).replace(/\\/g, "/");
  db.prepare(
    `UPDATE app_versions SET file_path = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(rel, id);
  res.json({ ok: true, filePath: rel, url: "/uploads/" + rel });
});

router.delete("/apps/:id", (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare("SELECT * FROM app_versions WHERE id = ?").get(id);
  if (row && row.file_path) {
    const fp = path.join(__dirname, "..", "..", "uploads", row.file_path);
    try {
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    } catch {
      /* ignore */
    }
  }
  db.prepare("DELETE FROM app_versions WHERE id = ?").run(id);
  res.json({ ok: true });
});

/* ---------- 内容管理 ---------- */
router.get("/content", (req, res) => {
  const rows = db.prepare("SELECT key, value, updated_at FROM content_entries").all();
  res.json({ ok: true, items: rows });
});

router.put("/content/:key", express.json({ limit: "1mb" }), (req, res) => {
  const key = req.params.key;
  const val =
    typeof req.body.value === "string"
      ? req.body.value
      : JSON.stringify(req.body.value ?? {});
  db.prepare(
    `INSERT INTO content_entries (key, value, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(key, val);
  res.json({ ok: true });
});

/* ---------- 咨询与日志 ---------- */
router.get("/consults", (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(50, Math.max(5, Number(req.query.pageSize) || 15));
  const offset = (page - 1) * pageSize;
  const total = db.prepare("SELECT COUNT(*) AS c FROM consult_orders").get().c;
  const rows = db
    .prepare(
      `SELECT * FROM consult_orders ORDER BY id DESC LIMIT ? OFFSET ?`
    )
    .all(pageSize, offset);
  res.json({ ok: true, total, page, pageSize, items: rows });
});

router.get("/consults/:id", (req, res) => {
  const id = Number(req.params.id);
  const order = db.prepare("SELECT * FROM consult_orders WHERE id = ?").get(id);
  if (!order) return res.status(404).json({ ok: false, error: "无此订单" });
  const logs = db
    .prepare(
      `SELECT * FROM ai_call_logs WHERE consult_id = ? ORDER BY id DESC`
    )
    .all(id);
  res.json({ ok: true, order, logs });
});

router.get("/ai-logs", (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(50, Math.max(5, Number(req.query.pageSize) || 20));
  const offset = (page - 1) * pageSize;
  const total = db.prepare("SELECT COUNT(*) AS c FROM ai_call_logs").get().c;
  const rows = db
    .prepare(
      `SELECT l.*, c.name AS consult_name FROM ai_call_logs l
       LEFT JOIN consult_orders c ON c.id = l.consult_id
       ORDER BY l.id DESC LIMIT ? OFFSET ?`
    )
    .all(pageSize, offset);
  res.json({ ok: true, total, page, pageSize, items: rows });
});

module.exports = router;
