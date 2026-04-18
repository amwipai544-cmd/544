# OpenClaw 对外 REST API v1

- **Base URL**：`http(s)://{host}/api/v1`
- **统一响应**：

```json
{ "code": 200, "msg": "success", "data": { } }
```

失败时 `code` 与 HTTP 状态码一般一致（如 400/401/404/500/503），`data` 可为 `null`。

- **鉴权**：除 `GET /system/status` 外，均需在请求头携带：

```http
Authorization: Bearer {token}
```

令牌配置：在环境变量 `OPENCLAW_API_TOKEN` 中设置明文，**重启服务**后自动写入数据库（仅存 SHA256）。也可在表 `api_tokens` 中手动插入 `token_sha256`（对明文 token 做 SHA256 十六进制）。

- **CORS**：已允许任意 `Origin`（`credentials: true`），便于浏览器与 OpenClaw 脚本跨域调用。

---

## 应用 `/app`

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/app/list` | 全部应用版本（含名称、版本、日志、下载链、状态） |
| GET | `/app/latest` | 各平台（android/ios/pc）当前最新已发布版本 |
| POST | `/app/upload` | `multipart/form-data`：`file`（必填）、`platform`、`version`；可选 `changelog`、`display_name` |
| POST | `/app/update` | JSON：`id` 必填；可选 `platform`、`version`、`changelog`、`download_url`、`icon_url`、`published`、`display_name` |

---

## 大模型 `/llm`

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/llm/models` | 全部模型配置（密钥脱敏） |
| POST | `/llm/switch` | JSON：`{ "modelId": 1 }` 设为默认（须已启用） |
| POST | `/llm/config` | JSON：`id` 必填；可选 `api_key`、`base_url`、`model_name`、`name`、`enabled`、`temperature`、`max_output_tokens`；兼容字段名 `max_context_tokens`（写入 `max_output_tokens`，表示补全 max_tokens 上限） |
| GET | `/llm/status` | 各模型调用次数、日志聚合统计、最近一次调用 |

---

## AI 分析 `/ai`

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/ai/analyze` | JSON：`type`（运势/户型/起名/布局 或英文枚举）、`content`（必填）、`params`（对象，可选） |
| POST | `/ai/fortune` | JSON：`content`、`params?` — 等价运势类分析 |
| POST | `/ai/house` | JSON：`content`、`params?` — 等价户型/空间类分析 |
| GET | `/ai/history` | 查询参数：`page`、`pageSize`、`source`（如 `v1`） |

成功时 `data.structured` 含模型按约定输出的 JSON：`summary`、`interpretation`、`suggestions[]`、`disclaimer`；`data.raw` 为模型原文。

---

## 内容 `/content`

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/content/articles` | `page`、`pageSize`、`category?` |
| GET | `/content/cases` | `page`、`pageSize` |
| POST | `/content/publish` | JSON：`type: "article"` 时 `title`、`body` 必填，`category?`、`excerpt?`、`published?`；`type: "case"` 时 `title`、`body`，`summary?` |

---

## 系统 `/system`

| 方法 | 路径 | 鉴权 | 说明 |
|------|------|------|------|
| GET | `/system/status` | **否** | 进程运行时间、数据库连通、基础计数 |
| GET | `/system/logs` | 是 | API v1 访问审计（`api_v1_access_logs`） |
| POST | `/system/restart-service` | 是 | 需 `ENABLE_SERVICE_RESTART=1`，约 500ms 后 `process.exit(0)`（由 PM2 等拉起） |

---

## 错误码约定

| code | 含义 |
|------|------|
| 200 | 成功 |
| 400 | 参数错误 |
| 401 | Token 缺失或无效 |
| 403 | 禁止（如未启用重启） |
| 404 | 路径不存在 |
| 500 | 服务器内部错误 |
| 503 | 依赖不可用（如未配置大模型） |

---

## OpenClaw 调用示例（curl）

```bash
export TOKEN='你的 OPENCLAW_API_TOKEN 明文'

curl -s -H "Authorization: Bearer $TOKEN" http://localhost:3000/api/v1/llm/models
curl -s -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"type":"布局","content":"客厅朝南，沙发靠窗","params":{"city":"上海"}}' \
  http://localhost:3000/api/v1/ai/analyze
```

健康检查（无需 Token）：

```bash
curl -s http://localhost:3000/api/v1/system/status
```
