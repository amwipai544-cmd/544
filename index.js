/**
 * 站点 + API + 后台 一体化服务 - Vercel适配版
 * 启动：npm install && npm start
 */
require("dotenv").config();
const path = require("path");
const express = require("express");
const session = require("express-session");
const MemoryStore = require("memorystore")(session);

const authRouter = require("./routes/auth");
const publicRouter = require("./routes/public");
const consultPublicRouter = require("./routes/consultPublic");
const adminRouter = require("./routes/adminApi");
const apiV1Router = require("./routes/v1");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const rootDir = path.join(__dirname, "..");
const isVercel = process.env.VERCEL === "1";

// Vercel环境特殊处理
if (isVercel) {
  // 使用内存存储会话（Vercel无持久化存储）
  console.log("[server] Running on Vercel environment");
}

app.use(express.json({ limit: "2mb" }));
app.use(
  session({
    name: "qy_sid",
    secret: process.env.SESSION_SECRET || "dev-change-me-in-production",
    resave: false,
    saveUninitialized: false,
    store: isVercel ? new MemoryStore({
      checkPeriod: 86400000 // 清理过期会话，24小时
    }) : null,
    cookie: {
      httpOnly: true,
      maxAge: 7 * 24 * 3600 * 1000,
      sameSite: "lax",
      secure: isVercel // Vercel强制HTTPS
    }
  })
);

// 允许跨域（Vercel可能需要）
if (isVercel) {
  app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }
    next();
  });
}

/* 上传文件静态访问 - Vercel环境禁用或使用外部存储 */
if (!isVercel) {
  app.use("/uploads", express.static(path.join(rootDir, "uploads")));
} else {
  app.use("/uploads", (req, res) => {
    res.status(403).json({ error: "文件上传功能在Vercel环境中不可用，请使用外部存储服务" });
  });
}

/* API */
app.use("/api/v1", apiV1Router);
app.use("/api/auth", authRouter);
app.use("/api/public", publicRouter);
app.use("/api/consult", consultPublicRouter);
app.use("/api/admin", adminRouter);

/* 前台静态站点 */
app.use(express.static(rootDir, { extensions: ["html"], index: "index.html" }));

/* /admin 管理界面 */
app.use("/admin", express.static(path.join(rootDir, "admin")));

app.get("/admin", (req, res) => {
  res.redirect("/admin/index.html");
});

// 健康检查端点（Vercel需要）
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    environment: isVercel ? "vercel" : "local",
    nodeVersion: process.version
  });
});

app.use((req, res) => {
  if (req.path.startsWith("/api")) {
    if (req.path.startsWith("/api/v1")) {
      return res.status(404).json({ code: 404, msg: "接口不存在", data: null });
    }
    return res.status(404).json({ ok: false, error: "接口不存在" });
  }
  res.status(404).type("text/plain; charset=utf-8").send("404 Not Found");
});

// Vercel需要导出app而不是监听端口
if (isVercel) {
  module.exports = app;
} else {
  app.listen(PORT, () => {
    console.log(`[server] http://localhost:${PORT}`);
    console.log(`[admin]  http://localhost:${PORT}/admin`);
    console.log(`[api v1] http://localhost:${PORT}/api/v1/system/status`);
  });
}
