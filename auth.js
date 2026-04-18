const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("../db");

const router = express.Router();

router.post("/login", express.json(), (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ ok: false, error: "请输入账号与密码" });
  }
  const user = db
    .prepare("SELECT * FROM admin_users WHERE username = ?")
    .get(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ ok: false, error: "账号或密码错误" });
  }
  req.session.adminId = user.id;
  req.session.adminUsername = user.username;
  return res.json({ ok: true, user: { id: user.id, username: user.username } });
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

router.get("/me", (req, res) => {
  if (!req.session || !req.session.adminId) {
    return res.status(401).json({ ok: false, loggedIn: false });
  }
  res.json({
    ok: true,
    loggedIn: true,
    user: { id: req.session.adminId, username: req.session.adminUsername }
  });
});

module.exports = router;
