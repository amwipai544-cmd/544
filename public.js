const express = require("express");
const db = require("../db");

const router = express.Router();

/** 简易 SVG 应用图标（无需外部资源） */
router.get("/app-icon.svg", (req, res) => {
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
  <rect width="128" height="128" rx="16" fill="#141414"/>
  <rect x="12" y="12" width="104" height="104" rx="8" fill="none" stroke="#c9a962" stroke-width="3"/>
  <text x="64" y="78" text-anchor="middle" fill="#c9a962" font-size="42" font-family="serif">乾</text>
</svg>`;
  res.type("image/svg+xml").send(svg);
});

/** APP 各端下载信息（仅已发布） */
router.get("/downloads", (req, res) => {
  const rows = db
    .prepare(
      `SELECT id, platform, version, changelog, download_url AS downloadUrl,
              file_path AS filePath, icon_url AS iconUrl, updated_at AS updatedAt
       FROM app_versions WHERE published = 1 ORDER BY platform`
    )
    .all();
  const list = rows.map((r) => {
    const fp = r.filePath || r.file_path;
    let dl = r.downloadUrl || r.download_url || "#";
    if (fp && String(fp).trim()) {
      dl = "/uploads/" + String(fp).replace(/^\/+/, "");
    } else if (dl && !/^https?:\/\//i.test(dl) && dl !== "#") {
      dl = dl.startsWith("/") ? dl : "/" + dl;
    }
    return {
      id: r.id,
      platform: r.platform,
      version: r.version,
      changelog: r.changelog || "",
      updatedAt: r.updatedAt,
      iconUrl: r.iconUrl || "/api/public/app-icon.svg",
      downloadUrl: dl
    };
  });
  res.json({ ok: true, items: list });
});

/** 站点内容（前台 CMS） */
router.get("/content", (req, res) => {
  const rows = db.prepare("SELECT key, value FROM content_entries").all();
  const obj = {};
  rows.forEach((r) => {
    try {
      obj[r.key] = JSON.parse(r.value);
    } catch {
      obj[r.key] = r.value;
    }
  });
  res.json({ ok: true, data: obj });
});

router.get("/content/:key", (req, res) => {
  const row = db
    .prepare("SELECT value FROM content_entries WHERE key = ?")
    .get(req.params.key);
  if (!row) {
    return res.status(404).json({ ok: false, error: "无此内容键" });
  }
  let parsed = row.value;
  try {
    parsed = JSON.parse(row.value);
  } catch {
    /* 保持字符串 */
  }
  res.json({ ok: true, key: req.params.key, value: parsed });
});

module.exports = router;
