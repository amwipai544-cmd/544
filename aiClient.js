/**
 * 统一 OpenAI 兼容 Chat Completions 调用封装
 * 便于切换不同厂商（只要兼容 /v1/chat/completions）
 */

async function chatCompletion({
  baseUrl,
  apiKey,
  model,
  messages,
  temperature = 0.5,
  max_tokens,
  timeoutMs = 120000
}) {
  const url = `${baseUrl.replace(/\/$/, "")}/chat/completions`;
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        ...(max_tokens != null && max_tokens > 0 ? { max_tokens } : {})
      }),
      signal: controller.signal
    });
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error("模型接口返回非 JSON：" + text.slice(0, 200));
    }
    if (!res.ok) {
      const errMsg = json.error?.message || json.message || text.slice(0, 300);
      throw new Error(errMsg || "HTTP " + res.status);
    }
    const content = json.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("模型返回缺少 choices[0].message.content");
    }
    return String(content).trim();
  } finally {
    clearTimeout(t);
  }
}

function buildConsultMessages(consultType, userPayload) {
  const system = `你是「乾元文境」文化顾问团队的 AI 辅助分析助手。请用简体中文输出，语气专业、沉稳、正统。
严禁宣扬封建迷信、不做吉凶断言、不承诺改运效果。
请结合环境心理学、空间美学与国学文化常识，给出可操作的理性建议。
输出结构建议：一、需求理解；二、分析与建议（可分点）；三、小结与后续可沟通方向。
用户咨询类型：${consultType || "综合"}。`;

  const userText = [
    `称呼：${userPayload.name}`,
    `电话：${userPayload.phone}`,
    `类型：${userPayload.typeLabel || ""}`,
    `详细描述：\n${userPayload.message || "（未填写）"}`
  ].join("\n");

  return [
    { role: "system", content: system },
    { role: "user", content: userText }
  ];
}

module.exports = { chatCompletion, buildConsultMessages };
