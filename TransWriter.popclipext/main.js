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

function requestInfo(options, messages) {
    const model = options.modelName;
    const url = ENDPOINTS[model];
    if (typeof url !== "string") throw new Error("请选择支持的模型");
    const key = options.apikey?.trim();
    if (!key) throw new Error("请填写所选模型的 API-Key");

    const headers = {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${key}`,
    };
    const body = { model, messages, reasoning_effort: "low" };
    return axios.post(url, body, { headers, timeout: 60000 });
}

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
    const messages = makeMessage(input, options);
    try {
        const { data } = await requestInfo(options, messages);
        const originContent = input.text;
        const result = data.choices[0].message.content.trim();
        if (options.afterAction === "replace") {
            popclip.pasteText(result);
        } else if (options.afterAction === "append") {
            popclip.pasteText(originContent.trim() + '\n' + result);
        } else {
            popclip.copyText(result);
        }
    } catch (e) {
        popclip.showText(getErrorInfo(e));
    }
    return null;
};

function getErrorInfo(error) {
    if (typeof error === "object" && error !== null && "response" in error) {
        const response = error.response;
        const data = response && response.data;
        const message = (data && data.error && data.error.message) || (data && data.message) || JSON.stringify(data);
        return `Message from API (code ${response && response.status}): ${message}`;
    } else {
        return String(error);
    }
}
exports.getErrorInfo = getErrorInfo;
// export the actions
exports.actions = [{
    code: chat,
}];
