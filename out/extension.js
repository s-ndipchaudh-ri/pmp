"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deactivate = exports.activate = void 0;
const vscode = require("vscode");
const PMPPanel_1 = require("./PMPPanel");
function activate(context) {
    console.log('PMP Assistant extension is now active!');
    // Register commands - prioritize main editor panel
    const openChatCommand = vscode.commands.registerCommand('pmp-assistant.openChat', () => {
        // Always open in main editor panel, not sidebar
        PMPPanel_1.PMPPanel.createOrShow(context.extensionUri);
    });
    const newChatCommand = vscode.commands.registerCommand('pmp-assistant.newChat', () => {
        // Prioritize main editor panel over sidebar
        if (PMPPanel_1.PMPPanel.currentPanel) {
            PMPPanel_1.PMPPanel.currentPanel.newChat();
        }
        else {
            // If no main panel, open one instead of using sidebar
            PMPPanel_1.PMPPanel.createOrShow(context.extensionUri);
        }
    });
    const clearChatCommand = vscode.commands.registerCommand('pmp-assistant.clearChat', () => {
        // Prioritize main editor panel over sidebar
        if (PMPPanel_1.PMPPanel.currentPanel) {
            PMPPanel_1.PMPPanel.currentPanel.clearChat();
        }
        else {
            // If no main panel, open one instead of using sidebar
            PMPPanel_1.PMPPanel.createOrShow(context.extensionUri);
        }
    });
    const setMessageLimitCommand = vscode.commands.registerCommand('pmp-assistant.setMessageLimit', async () => {
        // Ensure we have a main panel open
        if (!PMPPanel_1.PMPPanel.currentPanel) {
            PMPPanel_1.PMPPanel.createOrShow(context.extensionUri);
        }
        const limit = await vscode.window.showInputBox({
            prompt: 'Enter maximum number of messages to display (10-50)',
            value: '20',
            validateInput: (value) => {
                const num = parseInt(value);
                if (isNaN(num) || num < 10 || num > 50) {
                    return 'Please enter a number between 10 and 50';
                }
                return null;
            }
        });
        if (limit && PMPPanel_1.PMPPanel.currentPanel) {
            PMPPanel_1.PMPPanel.currentPanel.setMaxMessages(parseInt(limit));
            vscode.window.showInformationMessage(`Message limit set to ${limit}`);
        }
    });
    const setContentLengthLimitCommand = vscode.commands.registerCommand('pmp-assistant.setContentLengthLimit', async () => {
        // Ensure we have a main panel open
        if (!PMPPanel_1.PMPPanel.currentPanel) {
            PMPPanel_1.PMPPanel.createOrShow(context.extensionUri);
        }
        const limit = await vscode.window.showInputBox({
            prompt: 'Enter maximum content length per message (1000-10000 characters)',
            value: '5000',
            validateInput: (value) => {
                const num = parseInt(value);
                if (isNaN(num) || num < 1000 || num > 10000) {
                    return 'Please enter a number between 1000 and 10000';
                }
                return null;
            }
        });
        if (limit && PMPPanel_1.PMPPanel.currentPanel) {
            PMPPanel_1.PMPPanel.currentPanel.setMaxContentLength(parseInt(limit));
            vscode.window.showInformationMessage(`Content length limit set to ${limit} characters`);
        }
    });
    const configureLLMCommand = vscode.commands.registerCommand('pmp-assistant.configureLLM', async () => {
        // Ensure we have a main panel open
        if (!PMPPanel_1.PMPPanel.currentPanel) {
            PMPPanel_1.PMPPanel.createOrShow(context.extensionUri);
        }
        // Select LLM model
        const llmModel = await vscode.window.showQuickPick(['ChatGPT (OpenAI)', 'DeepSeek', 'Claude (Anthropic)', 'Gemini (Google)'], {
            placeHolder: 'Select your preferred LLM model',
            canPickMany: false
        });
        if (llmModel) {
            let modelKey = 'chatgpt';
            switch (llmModel) {
                case 'ChatGPT (OpenAI)':
                    modelKey = 'chatgpt';
                    break;
                case 'DeepSeek':
                    modelKey = 'deepseek';
                    break;
                case 'Claude (Anthropic)':
                    modelKey = 'claude';
                    break;
                case 'Gemini (Google)':
                    modelKey = 'gemini';
                    break;
            }
            if (PMPPanel_1.PMPPanel.currentPanel) {
                PMPPanel_1.PMPPanel.currentPanel.setLLMModel(modelKey);
                // Get API key
                const apiKey = await vscode.window.showInputBox({
                    prompt: `Enter your ${llmModel} API key`,
                    password: true,
                    validateInput: (value) => {
                        if (!value || value.trim().length < 10) {
                            return 'Please enter a valid API key (minimum 10 characters)';
                        }
                        return null;
                    }
                });
                if (apiKey) {
                    PMPPanel_1.PMPPanel.currentPanel.setAPIKey(apiKey.trim());
                    vscode.window.showInformationMessage(`${llmModel} configured successfully!`);
                }
            }
        }
    });
    context.subscriptions.push(openChatCommand, newChatCommand, clearChatCommand, setMessageLimitCommand, setContentLengthLimitCommand, configureLLMCommand);
}
exports.activate = activate;
function deactivate() { }
exports.deactivate = deactivate;
//# sourceMappingURL=extension.js.map