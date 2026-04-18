/**
 * 校验管理后台登录态
 */
function requireAuth(req, res, next) {
  if (req.session && req.session.adminId) {
    return next();
  }
  return res.status(401).json({ ok: false, error: "未登录或会话已过期" });
}

module.exports = { requireAuth };
