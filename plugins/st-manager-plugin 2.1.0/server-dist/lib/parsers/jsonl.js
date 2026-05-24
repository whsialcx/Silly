"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseChatFile = parseChatFile;
exports.getChatQuickInfo = getChatQuickInfo;
const promises_1 = require("fs/promises");
async function parseChatFile(filePath) {
    const content = await (0, promises_1.readFile)(filePath, "utf-8");
    const lines = content.split("\n").filter((line) => line.trim());
    if (lines.length === 0)
        return null;
    try {
        const metadata = JSON.parse(lines[0]);
        const messages = [];
        for (let i = 1; i < lines.length; i++) {
            try {
                messages.push(JSON.parse(lines[i]));
            }
            catch {
                // Skip malformed lines
            }
        }
        return { metadata, messages };
    }
    catch {
        return null;
    }
}
async function getChatQuickInfo(filePath) {
    const content = await (0, promises_1.readFile)(filePath, "utf-8");
    const lines = content.split("\n").filter((line) => line.trim());
    if (lines.length === 0)
        return null;
    try {
        const metadata = JSON.parse(lines[0]);
        let preview = "";
        let firstMessage = "";
        // Helper: strip <think>/<thinking> blocks then HTML tags
        const cleanMsg = (html) => html
            .replace(/<think(?:ing)?[\s\S]*?<\/think(?:ing)?>/gi, "")
            .replace(/<[^>]*>/g, "")
            .trim();
        // Get first message (usually the greeting)
        if (lines.length > 1) {
            try {
                const msg = JSON.parse(lines[1]);
                if (msg.mes) {
                    firstMessage = cleanMsg(msg.mes).slice(0, 100);
                }
            }
            catch { }
        }
        // Get last message - pick the shorter of the last two messages
        const lastTwo = [];
        for (let i = lines.length - 1; i >= 1 && lastTwo.length < 2; i--) {
            try {
                const msg = JSON.parse(lines[i]);
                if (msg.mes) {
                    const clean = cleanMsg(msg.mes);
                    if (clean)
                        lastTwo.push(clean);
                }
            }
            catch {
                continue;
            }
        }
        if (lastTwo.length >= 2) {
            const shorter = lastTwo[0].length <= lastTwo[1].length ? lastTwo[0] : lastTwo[1];
            preview = shorter.slice(0, 100);
        }
        else if (lastTwo.length === 1) {
            preview = lastTwo[0].slice(0, 100);
        }
        return {
            messageCount: lines.length - 1,
            characterName: metadata.character_name || metadata.name,
            userName: metadata.user_name,
            createDate: metadata.create_date,
            preview,
            firstMessage,
        };
    }
    catch {
        return null;
    }
}
//# sourceMappingURL=jsonl.js.map