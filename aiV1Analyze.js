/**
 * OpenClaw / API v1 通用国学风水分析（结构化输出）
 */
const db = require("../db");
const { chatCompletion } = require("./aiClient");
const { getDefaultLlm, incrementLlmCount } = require("./llmStore");

const TYPE_MAP = {
  运势: "fortune",
  fortune: "fortune",
  流年: "fortune",
  户型: "house",
  house: "house",
  户型风水: "house",
  起名: "naming",
  naming: "naming",
  布局: "layout",
  layout: "layout",
  家居: "layout",
  综合: "general",
  general: "general"
};

function normalizeType(t) {
  const s = String(t || "").trim();
  return TYPE_MAP[s] || "general";
}

function buildSystemPrompt(kind) {
  const base = `你是「乾元文境」专业顾问助手，用简体中文回答。语气正统、沉稳、可信。
严禁封建迷信表述，不做宿命论断言，不承诺改运、治病、诉讼结果。
请结合环境心理学、空间美学与传统国学文化常识，给出可复核、可操作的理性建议。`;
  const extra = {
    fortune:
      "本任务侧重：节气节律、年度生活规划、作息与空间节奏，不做「吉凶」断言。",
    house:
      "本任务侧重：户型动线、采光通风、功能分区、心理感受与建筑常识，可附改造优先级思路。",
    naming:
      "本任务侧重：字义出处、音韵、文化寓意与使用场景，避免生僻字堆砌；不提供「改命」类说法。",
    layout:
      "本任务侧重：室内陈设秩序、色彩材质、收纳与氛围营造，强调审美与居住舒适度。",
    general: "请根据用户问题做结构化分析。"
  }[kind] || "";
  return (
    base +
    "\n" +
    extra +
    "\n请严格只输出一个 JSON 对象（不要 Markdown 围栏），键为：summary（string 摘要）, interpretation（string 解读）, suggestions（string[] 建议列表）, disclaimer（string 免责声明）。"
  );
}

function tryParseJsonObject(text) {
  const raw = String(text || "").trim();
  let s = raw;
  const fence = /^```(?:json)?\s*([\s\S]*?)```$/im.exec(s);
  if (fence) s = fence[1].trim();
  try {
    const o = JSON.parse(s);
    if (o && typeof o === "object" && !Array.isArray(o)) return o;
  } catch {
    /* fallthrough */
  }
  return null;
}

/**
 * @returns {Promise<{ model: string, duration_ms: number, structured: object, raw: string, logId?: number }>}
 */
async function runAnalyze({ type, content, params }) {
  const kind = normalizeType(type);
  const llm = getDefaultLlm();
  if (!llm || !String(llm.api_key || "").trim()) {
    const err = new Error("NO_LLM");
    err.code = "NO_LLM";
    throw err;
  }

  const userBlock =
    `用户原始问题/内容：\n${String(content || "").trim()}\n\n扩展参数（JSON）：\n` +
    JSON.stringify(params && typeof params === "object" ? params : {}, null, 2);

  const messages = [
    { role: "system", content: buildSystemPrompt(kind) },
    { role: "user", content: userBlock }
  ];

  const temp =
    llm.temperature != null && !Number.isNaN(Number(llm.temperature))
      ? Number(llm.temperature)
      : 0.5;
  const maxTok =
    llm.max_output_tokens != null && llm.max_output_tokens > 0
      ? Math.min(Number(llm.max_output_tokens), 16000)
      : undefined;

  const started = Date.now();
  const text = await chatCompletion({
    baseUrl: llm.base_url,
    apiKey: llm.api_key,
    model: llm.model_name,
    messages,
    temperature: temp,
    max_tokens: maxTok
  });
  const duration_ms = Date.now() - started;

  incrementLlmCount(llm.id);

  let structured = tryParseJsonObject(text);
  if (!structured) {
    structured = {
      summary: text.slice(0, 200) + (text.length > 200 ? "…" : ""),
      interpretation: text,
      suggestions: [],
      disclaimer: "模型未返回标准 JSON，以上为原文整理。"
    };
  }

  const promptText = messages.map((m) => m.role + ": " + m.content).join("\n\n");
  const log = db
    .prepare(
      `INSERT INTO ai_call_logs (consult_id, prompt, response, model, duration_ms, success, source)
       VALUES (NULL, ?, ?, ?, ?, 1, 'v1')`
    )
    .run(promptText, text, llm.model_name, duration_ms);

  return {
    model: llm.model_name,
    duration_ms,
    structured,
    raw: text,
    logId: log.lastInsertRowid,
    kind
  };
}

module.exports = { runAnalyze, normalizeType };
