const crypto = require("crypto");

function hashToken(plain) {
  return crypto.createHash("sha256").update(plain, "utf8").digest("hex");
}

module.exports = { hashToken };
