const express = require("express");
const db = require("../../db");
const { sendSuccess, sendError } = require("../../utils/apiV1");

const router = express.Router();

/** GET /content/articles */
router.get("/articles", (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 30));
    const offset = (page - 1) * pageSize;
    const category = req.query.category ? String(req.query.category) : null;
    let where = "published = 1";
    const args = [];
    if (category) {
      where += " AND category = ?";
      args.push(category);
    }
    const total = db.prepare(`SELECT COUNT(*) AS c FROM articles WHERE ${where}`).get(...args).c;
    const rows = db
      .prepare(
        `SELECT id, title, category, excerpt, substr(body,1,400) AS excerptBody,
                created_at AS createdAt, updated_at AS updatedAt
         FROM articles WHERE ${where} ORDER BY id DESC LIMIT ? OFFSET ?`
      )
      .all(...args, pageSize, offset);
    return sendSuccess(res, { total, page, pageSize, list: rows });
  } catch (e) {
    return sendError(res, 500, 500, e.message || "查询失败", null);
  }
});

/** GET /content/cases */
router.get("/cases", (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 30));
    const offset = (page - 1) * pageSize;
    const total = db.prepare("SELECT COUNT(*) AS c FROM layout_cases WHERE published = 1").get().c;
    const rows = db
      .prepare(
        `SELECT id, title, summary, substr(body,1,400) AS excerptBody,
                created_at AS createdAt, updated_at AS updatedAt
         FROM layout_cases WHERE published = 1 ORDER BY id DESC LIMIT ? OFFSET ?`
      )
      .all(pageSize, offset);
    return sendSuccess(res, { total, page, pageSize, list: rows });
  } catch (e) {
    return sendError(res, 500, 500, e.message || "查询失败", null);
  }
});

/** POST /content/publish */
router.post("/publish", express.json({ limit: "1mb" }), (req, res) => {
  try {
    const b = req.body || {};
    const kind = String(b.type || b.kind || "article").toLowerCase();
    if (kind === "article" || kind === "articles") {
      const title = String(b.title || "").trim();
      const body = String(b.body || "").trim();
      if (!title || !body) {
        return sendError(res, 400, 400, "文章发布需 title、body", null);
      }
      const category = String(b.category || "guoxue").trim() || "guoxue";
      const excerpt = b.excerpt != null ? String(b.excerpt) : body.slice(0, 200);
      const published = b.published !== undefined ? (b.published ? 1 : 0) : 1;
      const info = db
        .prepare(
          `INSERT INTO articles (title, category, excerpt, body, published) VALUES (?,?,?,?,?)`
        )
        .run(title, category, excerpt, body, published);
      return sendSuccess(res, { id: info.lastInsertRowid, type: "article" });
    }
    if (kind === "case" || kind === "cases") {
      const title = String(b.title || "").trim();
      const body = String(b.body || "").trim();
      if (!title || !body) {
        return sendError(res, 400, 400, "案例发布需 title、body", null);
      }
      const summary = b.summary != null ? String(b.summary) : "";
      const published = b.published !== undefined ? (b.published ? 1 : 0) : 1;
      const info = db
        .prepare(
          `INSERT INTO layout_cases (title, summary, body, published) VALUES (?,?,?,?)`
        )
        .run(title, summary, body, published);
      return sendSuccess(res, { id: info.lastInsertRowid, type: "case" });
    }
    return sendError(res, 400, 400, "type 须为 article 或 case", null);
  } catch (e) {
    return sendError(res, 500, 500, e.message || "发布失败", null);
  }
});

module.exports = router;
