"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.actions = exports.getErrorInfo = void 0;

const axios = require("axios");

const ENDPOINTS = {
    "deepseek-flash": "https://api.deepseek.com/chat/completions",
    "glm-5.3-flash": "https://open.bigmodel.cn/api/paas/v4/chat/completions",
    "gpt-6.2-sol": "https://api.openai.com/v1/chat/completions",
    "kimi-k3.1-pro-highspeed": "https://api.moonshot.cn/v1/chat/completions",
};

function makeMessage(input, options) {
    const messages = [];
    const originContent = input.text;
    const language = options.language;
    const tone = options.tone;
    messages.push({ role: "system", content: `You are a professional translator. Translate the user's text into ${language} using a ${tone} tone and style. Rules:\n1. Translate each line independently, preserving the original line-by-line structure.\n2. Fix any grammatical or spelling errors.\n3. Do not merge, deduplicate, or omit any lines, even if they have similar meanings.\n4. Preserve Markdown formatting (bold, italic, code, links, etc.).\n5. Do not translate proper nouns, brand names, variable names, function names, or code snippets.\n6. Preserve numbers, units, dates, currencies, and measurements exactly as they appear (e.g. 3.14 km, $100, 2026-04-23).\n7. If the text contains embedded JSON objects or arrays, do not translate them. Instead, format them with 2-space indentation and decode any Unicode escape sequences (e.g. \\u4e2d → 中) into readable characters.\n8. Output only the result. No explanations.` });
    messages.push({ role: "user", content: originContent });
    return messages
}

const chat = async (input, options) => {
    const model = options.modelName;
    const url = ENDPOINTS[model];
    if (typeof url !== "string") {
        popclip.showText("请选择支持的模型");
        return null;
    }
    const key = options.apikey?.trim();
    if (!key) {
        popclip.showText("请填写所选模型的 API-Key");
        return null;
    }

    const headers = {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${key}`,
    };
    const body = { model, messages: makeMessage(input, options), reasoning_effort: "low" };
    let response;
    try {
        response = await axios.post(url, body, { headers, timeout: 60000 });
    } catch (error) {
        popclip.showText(getErrorInfo(error));
        return null;
    }

    const data = response?.data;
    const choice = Array.isArray(data?.choices) ? data.choices[0] : undefined;
    const content = choice?.message?.content;
    if (data?.error || choice?.finish_reason !== "stop" || choice.message?.refusal ||
        typeof content !== "string" || !content.trim()) {
        popclip.showText("未收到完整有效的译文，已保留原文");
        return null;
    }

    const result = content.trim();
    if (options.afterAction === "replace") {
        await popclip.pasteText(result);
    } else if (options.afterAction === "append") {
        await popclip.pasteText(input.text.trim() + '\n' + result);
    } else {
        await popclip.copyText(result);
    }
    return null;
};

function getErrorInfo(error) {
    // Provider and transport messages may echo the selection or API key.
    const status = error?.response?.status;
    if (status === 401 || status === 403) return "请检查模型访问权限和 API Key";
    if (Number.isInteger(status) && status >= 400 && status <= 599) return `翻译请求失败 (HTTP ${status})`;
    return "翻译请求失败，请检查网络或接口地址";
}
exports.getErrorInfo = getErrorInfo;
// export the actions
exports.actions = [{
    code: chat,
}];
