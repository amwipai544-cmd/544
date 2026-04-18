const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const db = require("../../db");
const { sendSuccess, sendError } = require("../../utils/apiV1");

const router = express.Router();

const uploadDir = path.join(__dirname, "..", "..", "..", "uploads", "apps");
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
const upload = multer({ storage, limits: { fileSize: 200 * 1024 * 1024 } });

function rowToApp(r) {
  let downloadUrl = r.download_url || "#";
  if (r.file_path && String(r.file_path).trim()) {
    downloadUrl = "/uploads/" + String(r.file_path).replace(/^\/+/, "");
  }
  const name =
    (r.display_name && String(r.display_name).trim()) ||
    ({ android: "安卓客户端", ios: "iOS 客户端", pc: "PC 客户端" }[r.platform] || r.platform);
  return {
    id: r.id,
    name,
    platform: r.platform,
    version: r.version,
    changelog: r.changelog || "",
    downloadUrl,
    iconUrl: r.icon_url || "/api/public/app-icon.svg",
    updatedAt: r.updated_at,
    status: r.published ? "published" : "offline"
  };
}

/** GET /app/list */
router.get("/list", (req, res) => {
  try {
    const rows = db
      .prepare(
        `SELECT id, platform, version, changelog, download_url, file_path, icon_url, published, updated_at, display_name
         FROM app_versions ORDER BY platform, id DESC`
      )
      .all();
    return sendSuccess(res, { list: rows.map(rowToApp) });
  } catch (e) {
    return sendError(res, 500, 500, e.message || "查询失败", null);
  }
});

/** GET /app/latest */
router.get("/latest", (req, res) => {
  try {
    const platforms = ["android", "ios", "pc"];
    const byPlatform = {};
    for (const p of platforms) {
      const r = db
        .prepare(
          `SELECT * FROM app_versions WHERE platform = ? AND published = 1
           ORDER BY datetime(updated_at) DESC, id DESC LIMIT 1`
        )
        .get(p);
      byPlatform[p] = r ? rowToApp(r) : null;
    }
    return sendSuccess(res, { byPlatform });
  } catch (e) {
    return sendError(res, 500, 500, e.message || "查询失败", null);
  }
});

/** POST /app/upload — multipart: file + platform, version, changelog?, display_name? */
router.post("/upload", upload.single("file"), (req, res) => {
  try {
    if (!req.file) {
      return sendError(res, 400, 400, "缺少文件字段 file", null);
    }
    const platform = (req.body.platform || "").trim().toLowerCase();
    const version = (req.body.version || "").trim();
    if (!platform || !version) {
      try {
        fs.unlinkSync(req.file.path);
      } catch {
        /* */
      }
      return sendError(res, 400, 400, "platform 与 version 为必填", null);
    }
    const rel = path.join("apps", req.file.filename).replace(/\\/g, "/");
    const changelog = (req.body.changelog || "").trim();
    const display_name = (req.body.display_name || "").trim();
    const info = db
      .prepare(
        `INSERT INTO app_versions (platform, version, changelog, download_url, file_path, icon_url, published, display_name)
         VALUES (?, ?, ?, '', ?, '/api/public/app-icon.svg', 1, ?)`
      )
      .run(platform, version, changelog, rel, display_name);
    return sendSuccess(res, {
      id: info.lastInsertRowid,
      filePath: rel,
      downloadUrl: "/uploads/" + rel
    });
  } catch (e) {
    return sendError(res, 500, 500, e.message || "上传失败", null);
  }
});

/** POST /app/update */
router.post("/update", express.json(), (req, res) => {
  try {
    const b = req.body || {};
    const id = Number(b.id);
    if (!id) {
      return sendError(res, 400, 400, "缺少 id", null);
    }
    const row = db.prepare("SELECT * FROM app_versions WHERE id = ?").get(id);
    if (!row) {
      return sendError(res, 404, 404, "应用版本不存在", null);
    }
    const platform = b.platform !== undefined ? String(b.platform).trim() : row.platform;
    const version = b.version !== undefined ? String(b.version).trim() : row.version;
    const changelog = b.changelog !== undefined ? String(b.changelog) : row.changelog;
    const download_url =
      b.download_url !== undefined ? String(b.download_url) : row.download_url;
    const icon_url = b.icon_url !== undefined ? String(b.icon_url) : row.icon_url;
    const published = b.published !== undefined ? (b.published ? 1 : 0) : row.published;
    const display_name =
      b.display_name !== undefined ? String(b.display_name) : row.display_name || "";
    db.prepare(
      `UPDATE app_versions SET platform=?, version=?, changelog=?, download_url=?, icon_url=?, published=?, display_name=?, updated_at=datetime('now') WHERE id=?`
    ).run(platform, version, changelog, download_url, icon_url, published, display_name, id);
    const updated = db.prepare("SELECT * FROM app_versions WHERE id = ?").get(id);
    return sendSuccess(res, { item: rowToApp(updated) });
  } catch (e) {
    return sendError(res, 500, 500, e.message || "更新失败", null);
  }
});

module.exports = router;
