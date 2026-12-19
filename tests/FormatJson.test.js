"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const config = require("../FormatJson.popclipext/Config.json");
const script = fs.readFileSync(path.join(__dirname, "..", "FormatJson.popclipext", config.module), "utf8");

function run(text, { afterAction = "replace", compressWith = "command", modifiers = {} } = {}) {
    const outputs = [];
    const popclip = {
        modifiers,
        pasteText: value => outputs.push(["paste", value]),
        copyText: value => outputs.push(["copy", value]),
        showText: value => outputs.push(["notice", value]),
    };
    const exports = {};
    vm.runInNewContext(script, { exports, popclip });
    exports.actions[0].code({ text }, { afterAction, compressWith });
    return outputs;
}

const examples = [
    ["Unicode keys and surrogate pairs", '{"\\u4e2d":"\\ud83d\\ude00"}', { 中: "😀" }],
    ["escaped quotes and control characters", '["\\u0022","\\u000a","\\u0000"]', ['"', "\n", "\0"]],
    ["literal Unicode escape text", '{"literal":"\\\\u0061"}', { literal: "\\u0061" }],
    ["a backslash followed by n", '["\\u005cn"]', ["\\n"]],
];

for (const [name, input, expected] of examples) {
    test("FormatJson preserves " + name + " in formatted and compressed output", () => {
        assert.deepEqual(run(input), [["paste", JSON.stringify(expected, null, 4)]]);
        assert.deepEqual(run(input, { modifiers: { command: true } }), [["paste", JSON.stringify(expected)]]);
    });
}

test("FormatJson honors the configured modifier, append and copy actions", () => {
    const input = '{"text":"\\u4e2d"}';
    const output = { text: "中" };
    const append = { afterAction: "append", compressWith: "control", modifiers: { option: true } };
    assert.deepEqual(run(input, append), [["paste", input + "\n" + JSON.stringify(output, null, 4)]]);
    for (const key of ["control", "option"]) {
        const copy = { afterAction: "copy", compressWith: key, modifiers: { [key]: true } };
        assert.deepEqual(run(input, copy), [["copy", JSON.stringify(output)]]);
    }
});

test("FormatJson rejects invalid JSON without changing the selection or clipboard", () => {
    for (const input of ['{"bad":"\\u00zz"}', '{"bad":}', '[\\u0031]']) {
        for (const afterAction of ["replace", "append", "copy"]) {
            assert.deepEqual(run(input, { afterAction }), [["notice", "json format error"]]);
        }
    }
});
