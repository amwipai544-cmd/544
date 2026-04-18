/**
 * SQLite 数据库初始化与查询封装
 */
const path = require("path");
const fs = require("fs");
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");
const { hashToken } = require("./utils/tokenHash");

const dataDir = path.join(__dirname, "..", "data");
const dbPath = path.join(dataDir, "app.db");

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");

function migrate() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS llm_configs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      base_url TEXT NOT NULL,
      api_key TEXT NOT NULL,
      model_name TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1,
      call_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS app_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      platform TEXT NOT NULL,
      version TEXT NOT NULL,
      changelog TEXT,
      download_url TEXT,
      file_path TEXT,
      icon_url TEXT,
      published INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS content_entries (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS consult_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      consult_type TEXT,
      message TEXT,
      ai_response TEXT,
      model_used TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      error_message TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_call_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      consult_id INTEGER,
      prompt TEXT NOT NULL,
      response TEXT,
      model TEXT,
      duration_ms INTEGER,
      success INTEGER NOT NULL DEFAULT 1,
      error_message TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (consult_id) REFERENCES consult_orders(id)
    );

    CREATE TABLE IF NOT EXISTS api_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      token_sha256 TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_used_at TEXT
    );

    CREATE TABLE IF NOT EXISTS api_v1_access_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      method TEXT NOT NULL,
      path TEXT NOT NULL,
      ip TEXT,
      token_id INTEGER,
      status_code INTEGER,
      duration_ms INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (token_id) REFERENCES api_tokens(id)
    );

    CREATE TABLE IF NOT EXISTS articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'guoxue',
      excerpt TEXT,
      body TEXT NOT NULL,
      published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS layout_cases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      summary TEXT,
      body TEXT NOT NULL,
      published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

/** 增量列与兼容旧库 */
function migrateV1Columns() {
  const addCol = (table, col, sqlFragment) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all();
    const names = cols.map((c) => c.name);
    if (!names.includes(col)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${sqlFragment}`);
    }
  };
  addCol("llm_configs", "temperature", "temperature REAL DEFAULT 0.5");
  addCol("llm_configs", "max_output_tokens", "max_output_tokens INTEGER");
  addCol("app_versions", "display_name", "display_name TEXT DEFAULT ''");
  try {
    db.exec("ALTER TABLE ai_call_logs ADD COLUMN source TEXT DEFAULT 'site'");
  } catch {
    /* 已存在 */
  }
}

function seed() {
  const row = db.prepare("SELECT COUNT(*) AS c FROM admin_users").get();
  if (row.c === 0) {
    const user = process.env.ADMIN_USER || "admin";
    const pass = process.env.ADMIN_PASS || "admin123456";
    const hash = bcrypt.hashSync(pass, 10);
    db.prepare(
      "INSERT INTO admin_users (username, password_hash) VALUES (?, ?)"
    ).run(user, hash);
    console.log("[db] 已创建默认管理员:", user, "（请在生产环境立即修改密码）");
  }

  const apps = db.prepare("SELECT COUNT(*) AS c FROM app_versions").get();
  if (apps.c === 0) {
    const ins = db.prepare(
      `INSERT INTO app_versions (platform, version, changelog, download_url, icon_url, published)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    ins.run("android", "1.0.0", "首发版本", "#", "/api/public/app-icon.svg", 1);
    ins.run("ios", "1.0.0", "TestFlight 公测", "#", "/api/public/app-icon.svg", 1);
    ins.run("pc", "1.0.0", "Windows 安装包", "#", "/api/public/app-icon.svg", 1);
  }

  const llm = db.prepare("SELECT COUNT(*) AS c FROM llm_configs").get();
  if (llm.c === 0) {
    db.prepare(
      `INSERT INTO llm_configs (name, base_url, api_key, model_name, is_default, enabled)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run("OpenAI 兼容示例", "https://api.openai.com/v1", "", "gpt-4o-mini", 1, 0);
  }

  const home = db.prepare("SELECT 1 FROM content_entries WHERE key = 'home'").get();
  if (!home) {
    const homeJson = JSON.stringify({
      heroBadge: "正统 · 文化 · 人居",
      heroTitle: "传承国学智慧\n布局人居风水",
      heroSub: "以经典为根，以空间为媒，探讨环境美学与人居和谐",
      servicesDesc:
        "立足传统文化文本与现代空间科学，提供文化阐释、环境评估与布局建议，倡导理性阅读与审美提升。"
    });
    db.prepare(
      "INSERT INTO content_entries (key, value) VALUES ('home', ?)"
    ).run(homeJson);
  }
}

function seedOpenclawApiToken() {
  const tok = process.env.OPENCLAW_API_TOKEN;
  if (!tok || !String(tok).trim()) {
    console.warn(
      "[api v1] 未设置 OPENCLAW_API_TOKEN：除 GET /api/v1/system/status 外，其余接口需 Bearer 令牌（请配置环境变量后重启）"
    );
    return;
  }
  const h = hashToken(String(tok).trim());
  const ex = db.prepare("SELECT id FROM api_tokens WHERE token_sha256 = ?").get(h);
  if (!ex) {
    db.prepare("INSERT INTO api_tokens (name, token_sha256) VALUES (?, ?)").run(
      "openclaw-env",
      h
    );
    console.log("[api v1] 已从 OPENCLAW_API_TOKEN 同步鉴权令牌（仅存 SHA256）");
  }
}

migrate();
migrateV1Columns();
seed();
seedOpenclawApiToken();

module.exports = db;
