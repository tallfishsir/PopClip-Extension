"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.actions = exports.getErrorInfo = void 0;

const axios = require("axios");

const KIMI_DEFAULT_URL = 'https://api.moonshot.cn/v1/chat/completions';
const AZURE_DEFAULT_URL = 'https://azureoai-otter-3.openai.azure.com/openai/deployments/gpt-5.4/chat/completions?api-version=2025-04-01-preview';
const MINIMAX_DEFAULT_URL = 'https://api.minimaxi.com/v1/chat/completions';

function isKimiModel(modelName) {
    return modelName.startsWith('kimi-') || modelName.startsWith('moonshot-');
}

function isMiniMaxModel(modelName) {
    return modelName.startsWith('MiniMax-');
}

function getRequestUrl(options) {
    const modelName = options.modelName;
    if (modelName === 'custom') {
        if (!options.url) throw new Error('Custom API Endpoint is required when using Custom Model');
        return options.url;
    }
    if (isKimiModel(modelName)) return KIMI_DEFAULT_URL;
    if (isMiniMaxModel(modelName)) return MINIMAX_DEFAULT_URL;
    return AZURE_DEFAULT_URL;
}

function requestInfo(options, messages) {
    const headers = { 'Content-Type': 'application/json' };
    const body = { messages };
    const modelName = options.modelName;
    if (modelName === 'custom' || isKimiModel(modelName) || isMiniMaxModel(modelName)) {
        headers['Authorization'] = `Bearer ${options.apikey}`;
        if (modelName !== 'custom') body.model = modelName;
    } else {
        headers['api-key'] = options.apikey;
    }
    const url = getRequestUrl(options);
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
        return `Message from OpenAI (code ${response.status}): ${response.data.error.message}`;
    } else {
        return String(error);
    }
}
exports.getErrorInfo = getErrorInfo;
// export the actions
exports.actions = [{
    code: chat,
}];
