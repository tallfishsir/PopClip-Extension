# PopClip-Extension

NOTE: Installing this extension will trigger a warning as it is not an officially [signed extension](https://github.com/pilotmoon/PopClip-Extensions#extension-signing) from Pilotmoon Software. If you have any doubts, please take the time to review the source code.

## FormatJson

This extension is used to quickly format selected JSON data. When the modifiers key is pressed, the formatted JSON data can be compressed into a single line.

The Modifier key can be selected from the following three options:

- Command (⌘)
- Control (⌃)
- Option (⌥)

After completing the operation, you can choose from the following three actions to modify the original data:

- Replace original text
- Append with newline
- Save to Clipboard

## TransWriter

Choose a model from DeepSeek, GLM, OpenAI or Kimi, enter its **API-Key**, and set the target language and translation style. TransWriter stores its key in the local Keychain. If the field is empty after upgrading, re-enter the key. When switching providers, update the key as well.

After completing the operation, you can choose from the following three actions to modify the original data:

- Replace original text
- Append with newline
- Save to Clipboard

## PromptRefine

Select a draft instruction and click PromptRefine to rewrite it for an AI agent. The extension keeps short questions brief and adds relevant detail to rough requests across coding, configuration, research, product analysis, writing and everyday conversation.

1. Double-click [PromptRefine.popclipext](PromptRefine.popclipext) in Finder to install it in PopClip 2026.7 or later.
2. Select a **Model** from DeepSeek, GLM, OpenAI or Kimi. Enter the matching **API-Key** and update it whenever you switch providers. PromptRefine stores one key in the local Keychain, independently of TransWriter.
3. Set **Action** to replace the selection (default), append the result on a new line or copy it to the clipboard. If pasting is unavailable, PromptRefine copies the result. Review the text before sending it.

Each click sends the selection with the built-in instructions to the selected provider. The extension does not read chat history or send the resulting draft to your agent. Empty, refused or incomplete responses leave the selection unchanged.

Run the offline checks with `node --test tests/PromptRefine.test.js`.

## ChatGPTs

This extension allows users to set their own custom prompt to achieve more flexible functionality.Currently, it supports API calls for both OpenAI and Azure OpenAI.

After completing the operation, you can choose from the following three actions to modify the original data:

- Replace original text
- Append with newline
- Save to Clipboard


## Thanks

These extensions are inspired by  [ChatGPTx](https://github.com/damnever/ChatGPTx.popclipext) and [ChatGPT.popclipext](https://github.com/pilotmoon/PopClip-Extensions/tree/master/source/ChatGPT.popclipext).