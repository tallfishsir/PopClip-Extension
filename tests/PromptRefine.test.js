"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const refine = require("../PromptRefine.popclipext/Config.json");
const translate = require("../TransWriter.popclipext/Config.json");
const hosts = {
    "deepseek-flash": "api.deepseek.com",
    "glm-5.3-flash": "open.bigmodel.cn",
    "gpt-6.2-sol": "api.openai.com",
    "kimi-k3.1-pro-highspeed": "api.moonshot.cn",
};
const draft = "  先查一下原因，别改\n";
const result = "请先排查原因，不要修改。";
const complete = { message: { content: result }, finish_reason: "stop" };

function setup({ config = refine, choice = complete, data = { choices: [choice] }, error, canPaste = true } = {}) {
    const script = fs.readFileSync(path.join(__dirname, "..", config.name + ".popclipext", config.module), "utf8");
    const defaults = Object.fromEntries(config.options.map(o => [o.identifier, o.defaultValue ?? o.values?.[0] ?? ""]));
    const requests = [];
    const outputs = [];
    const popclip = {
        context: { canPaste },
        modifiers: { option: true, shift: true },
        pasteText: text => outputs.push(["paste", text]),
        copyText: text => outputs.push(["copy", text]),
        showSuccess: () => outputs.push(["success"]),
        showText: text => outputs.push(["notice", text]),
        settingsRequiredError: message => new Error("settings: " + message),
    };
    const axios = { async post(url, body, options) {
        requests.push({ url, body, options });
        if (error) throw error;
        return { data };
    } };
    const exports = {};
    vm.runInNewContext(script, { exports, popclip, URL, require: name => {
        assert.equal(name, "axios");
        return axios;
    } });
    assert.equal(exports.actions.length, 1);
    const run = (options = {}, text = draft) =>
        exports.actions[0].code({ text }, { ...defaults, apikey: "test-key", ...options });
    return { run, requests, outputs };
}

test("both extensions use the same preset list, single API-Key and actions in the same order", () => {
    const [model, key, action] = refine.options;
    assert.deepEqual(refine.options.map(o => o.identifier), ["modelName", "apikey", "afterAction"]);
    assert.deepEqual(translate.options.map(o => o.identifier), ["modelName", "apikey", "language", "tone", "afterAction"]);
    assert.deepEqual(model, translate.options[0]);
    assert.deepEqual(model.values, Object.keys(hosts));
    assert.deepEqual(key, translate.options[1]);
    assert.ok(translate.popclipVersion >= 4508);
    assert.equal(key.type, "secret");
    assert.equal(key.keychain, "local");
    assert.deepEqual(action, translate.options.at(-1));
    assert.deepEqual(action.values, ["replace", "append", "copy"]);
});

for (const config of [refine, translate]) {
    test(config.name + " routes each model to its fixed endpoint with one API-Key", async () => {
        assert.deepEqual(config.entitlements, ["network"]);
        for (const [modelName, host] of Object.entries(hosts)) {
            const { run, requests, outputs } = setup({ config });
            await run({ modelName, url: "https://unused.example.org", apikey: " selected-key " });
            assert.equal(requests.length, 1);
            const { url, body, options } = requests[0];
            assert.equal(new URL(url).hostname, host);
            assert.match(url, /^https:\/\/[^/]+\/.*chat\/completions$/);
            assert.equal(options.headers.Authorization, "Bearer selected-key");
            assert.equal(body.model, modelName);
            assert.equal(body.reasoning_effort, "low");
            assert.equal(body.messages.length, 2);
            assert.equal(body.messages[0].role, "system");
            assert.match(body.messages[0].content, config === refine ? /适度优化/ : /professional translator/);
            assert.equal(body.messages[1].role, "user");
            assert.equal(body.messages[1].content, draft);
            assert.deepEqual(outputs, [["paste", config === refine ? "  " + result + "\n" : result]]);
        }
    });

    test(config.name + " rejects missing keys, unsupported models and stale custom settings offline", async () => {
        const { run, requests, outputs } = setup({ config });
        for (const settings of [{ apikey: " ", openaiKey: "old" }, { modelName: "gpt-unknown" },
            { modelName: "custom", url: "https://example.org/api", customModel: "test", customKey: "old" }]) {
            if (config === refine) await assert.rejects(run(settings), /settings:/);
            else await run(settings);
        }
        assert.equal(requests.length, 0);
        if (config === translate) {
            assert.deepEqual(outputs.map(row => row[0]), ["notice", "notice", "notice"]);
            assert.match(outputs[0][1], /API-Key/);
            assert.match(outputs[1][1], /模型/);
        } else {
            assert.deepEqual(outputs, []);
        }
    });

    test(config.name + " appends or copies only when selected in Action", async () => {
        const { run, outputs } = setup({ config });
        await run({ afterAction: "append" }, "原文");
        await run({ afterAction: "copy" });
        assert.deepEqual(outputs, [["paste", "原文\n" + result], ["copy", result]]);
    });

    test(config.name + " leaves the selection and clipboard intact on invalid or refused replies", async () => {
        const invalid = [
            null, {}, { ...complete, message: { content: " \n" } }, { ...complete, message: { content: [] } },
            { ...complete, finish_reason: "length" }, { ...complete, finish_reason: "content_filter" },
            { ...complete, finish_reason: null }, { message: complete.message },
            { ...complete, message: { content: result, refusal: "declined" } },
        ];
        for (const choice of invalid) {
            const { run, outputs } = setup({ config, choice });
            for (const afterAction of ["replace", "append", "copy"]) {
                await run({ afterAction });
            }
            assert.deepEqual(outputs.map(row => row[0]), ["notice", "notice", "notice"]);
        }
    });
}

test("blank prompts are ignored and append preserves the original line break", async () => {
    const { run, requests, outputs } = setup();
    await run({}, " \t\n");
    assert.equal(requests.length, 0);
    await run({ afterAction: "append" });
    assert.deepEqual(outputs, [["paste", draft + result]]);
});

test("read-only contexts copy, unchanged selections are left in place", async () => {
    const readOnly = setup({ canPaste: false });
    await readOnly.run();
    assert.deepEqual(readOnly.outputs, [["copy", result]]);
    const same = setup();
    await same.run({}, result);
    assert.deepEqual(same.outputs, [["success"]]);
});

test("TransWriter rejects malformed envelopes and conflicting error responses", async () => {
    for (const data of [null, {}, { choices: [] }, { choices: { 0: complete } },
        { choices: [complete], error: { message: "test-key" } }]) {
        const { run, outputs } = setup({ config: translate, data });
        await run();
        assert.deepEqual(outputs.map(row => row[0]), ["notice"]);
        assert.doesNotMatch(outputs[0][1], /test-key/);
    }
});

test("TransWriter never displays raw provider, HTTP status text or transport errors", async () => {
    for (const error of [
        { response: { status: 401, data: { error: { message: "test-key" } } } },
        { response: { status: 403, data: { message: "test-key" } } },
        { response: { status: 429, data: { message: "test-key" } } },
        { response: { status: 500, data: { debug: "test-key" } } },
        { response: { status: "500 test-key", data: "test-key" } },
        new Error("test-key"),
    ]) {
        const { run, requests, outputs } = setup({ config: translate, error });
        await run();
        assert.equal(requests.length, 1);
        assert.deepEqual(outputs.map(row => row[0]), ["notice"]);
        assert.doesNotMatch(outputs[0][1], /test-key/);
        if (error.response?.status === 429) assert.match(outputs[0][1], /429/);
    }
});

test("PromptRefine API failures do not reveal server details or change the selection", async () => {
    for (const status of [401, 403, 429, 500, undefined]) {
        const error = status ? { response: { status, data: { message: "test-key" } } } : new Error("test-key");
        const { run, outputs, requests } = setup({ error });
        if (status === 401 || status === 403) {
            await assert.rejects(run(), /settings:/);
            assert.deepEqual(outputs, []);
        } else {
            await run();
            assert.equal(outputs[0][0], "notice");
            assert.doesNotMatch(outputs[0][1], /test-key/);
        }
        assert.equal(requests.length, 1);
    }
});
