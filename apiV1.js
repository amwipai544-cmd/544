/**
 * OpenClaw / 对外 API v1 统一 JSON 响应
 */

function sendSuccess(res, data) {
  return res.json({
    code: 200,
    msg: "success",
    data: data !== undefined ? data : {}
  });
}

/**
 * @param {import('express').Response} res
 * @param {number} httpStatus HTTP 状态码
 * @param {number} code 业务码（与 HTTP 对齐或自定义 4xx/5xx）
 * @param {string} msg
 * @param {object|null} [data]
 */
function sendError(res, httpStatus, code, msg, data) {
  return res.status(httpStatus).json({
    code,
    msg: msg || "error",
    data: data !== undefined && data !== null ? data : null
  });
}

module.exports = { sendSuccess, sendError };
