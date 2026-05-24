"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const promises_1 = require("fs/promises");
const path_1 = __importDefault(require("path"));
const data_path_1 = require("../lib/data-path");
const jsonl_1 = require("../lib/parsers/jsonl");
const backup_1 = require("../lib/backup");
const router = (0, express_1.Router)();
// GET /chats - List all characters with chat counts
router.get("/", async (_req, res) => {
    try {
        const chatsDir = (0, data_path_1.getDataPath)("chats");
        const entries = await (0, promises_1.readdir)(chatsDir, { withFileTypes: true });
        const groups = [];
        for (const entry of entries) {
            if (entry.isDirectory()) {
                const charChatDir = path_1.default.join(chatsDir, entry.name);
                const chatFiles = await (0, promises_1.readdir)(charChatDir).catch(() => []);
                const jsonlFiles = chatFiles.filter((f) => f.endsWith(".jsonl"));
                if (jsonlFiles.length === 0)
                    continue;
                let totalSize = 0;
                let latestMod = new Date(0);
                for (const file of jsonlFiles) {
                    try {
                        const s = await (0, promises_1.stat)(path_1.default.join(charChatDir, file));
                        totalSize += s.size;
                        if (s.mtime > latestMod)
                            latestMod = s.mtime;
                    }
                    catch {
                        // skip
                    }
                }
                groups.push({
                    character: entry.name,
                    chatCount: jsonlFiles.length,
                    totalSize,
                    latestChat: latestMod.toISOString(),
                });
            }
        }
        groups.sort((a, b) => new Date(b.latestChat).getTime() - new Date(a.latestChat).getTime());
        res.json({ success: true, data: groups });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// GET /chats/all - List ALL chat files flat
router.get("/all", async (_req, res) => {
    try {
        const chatsDir = (0, data_path_1.getDataPath)("chats");
        const entries = await (0, promises_1.readdir)(chatsDir, { withFileTypes: true });
        const allChats = [];
        for (const entry of entries) {
            if (!entry.isDirectory())
                continue;
            const charChatDir = path_1.default.join(chatsDir, entry.name);
            let chatFiles;
            try {
                chatFiles = await (0, promises_1.readdir)(charChatDir);
            }
            catch {
                continue;
            }
            for (const file of chatFiles) {
                if (!file.endsWith(".jsonl"))
                    continue;
                const filePath = path_1.default.join(charChatDir, file);
                try {
                    const stats = await (0, promises_1.stat)(filePath);
                    let quickInfo = null;
                    try {
                        quickInfo = await (0, jsonl_1.getChatQuickInfo)(filePath);
                    }
                    catch {
                        // skip
                    }
                    allChats.push({
                        character: entry.name,
                        filename: file,
                        size: stats.size,
                        modified: stats.mtime.toISOString(),
                        messageCount: quickInfo?.messageCount || 0,
                        userName: quickInfo?.userName,
                        createDate: quickInfo?.createDate,
                        preview: quickInfo?.preview,
                        firstMessage: quickInfo?.firstMessage,
                    });
                }
                catch {
                    // skip
                }
            }
        }
        allChats.sort((a, b) => new Date(b.modified).getTime() - new Date(a.modified).getTime());
        res.json({ success: true, data: allChats });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// POST /chats/batch-delete
router.post("/batch-delete", async (req, res) => {
    try {
        const items = req.body.items;
        if (!items || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ success: false, error: "items array is required" });
        }
        const results = [];
        for (const item of items) {
            try {
                if (item.filename) {
                    const relPath = path_1.default.join("chats", item.character, item.filename);
                    await (0, backup_1.createFileBackup)(relPath);
                    await (0, promises_1.unlink)((0, data_path_1.getDataPath)("chats", item.character, item.filename));
                }
                else {
                    await (0, backup_1.createDirBackup)(path_1.default.join("chats", item.character));
                    await (0, promises_1.rm)((0, data_path_1.getDataPath)("chats", item.character), { recursive: true });
                }
                results.push({ character: item.character, filename: item.filename, success: true });
            }
            catch (e) {
                results.push({ character: item.character, filename: item.filename, success: false, error: String(e) });
            }
        }
        const successCount = results.filter((r) => r.success).length;
        const failCount = results.filter((r) => !r.success).length;
        res.json({ success: true, data: { results, successCount, failCount } });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// GET /chats/:character - List chat files for a character
router.get("/:character", async (req, res) => {
    try {
        const decodedChar = decodeURIComponent(req.params.character);
        const chatDir = (0, data_path_1.getDataPath)("chats", decodedChar);
        const entries = await (0, promises_1.readdir)(chatDir);
        const files = [];
        for (const entry of entries) {
            if (entry.endsWith(".jsonl")) {
                const filePath = path_1.default.join(chatDir, entry);
                const stats = await (0, promises_1.stat)(filePath);
                let quickInfo = null;
                try {
                    quickInfo = await (0, jsonl_1.getChatQuickInfo)(filePath);
                }
                catch {
                    // Skip if can't parse
                }
                files.push({
                    filename: entry,
                    size: stats.size,
                    modified: stats.mtime.toISOString(),
                    messageCount: quickInfo?.messageCount || 0,
                    characterName: quickInfo?.characterName || decodedChar,
                    userName: quickInfo?.userName,
                    createDate: quickInfo?.createDate,
                    preview: quickInfo?.preview,
                    firstMessage: quickInfo?.firstMessage,
                });
            }
        }
        files.sort((a, b) => new Date(b.modified).getTime() - new Date(a.modified).getTime());
        res.json({ success: true, data: files });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// DELETE /chats/:character?file=xxx or all
router.delete("/:character", async (req, res) => {
    try {
        const decodedChar = decodeURIComponent(req.params.character);
        const file = req.query.file;
        if (file) {
            const relPath = path_1.default.join("chats", decodedChar, file);
            await (0, backup_1.createFileBackup)(relPath);
            await (0, promises_1.unlink)((0, data_path_1.getDataPath)("chats", decodedChar, file));
        }
        else {
            await (0, backup_1.createDirBackup)(path_1.default.join("chats", decodedChar));
            await (0, promises_1.rm)((0, data_path_1.getDataPath)("chats", decodedChar), { recursive: true });
        }
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// GET /chats/:character/:file - Get chat messages
router.get("/:character/:file", async (req, res) => {
    try {
        const decodedChar = decodeURIComponent(req.params.character);
        const decodedFile = decodeURIComponent(req.params.file);
        const filePath = (0, data_path_1.getDataPath)("chats", decodedChar, decodedFile);
        const page = parseInt(req.query.page || "1");
        const pageSize = parseInt(req.query.pageSize || "50");
        const chatData = await (0, jsonl_1.parseChatFile)(filePath);
        if (!chatData) {
            return res.status(400).json({ success: false, error: "Failed to parse chat" });
        }
        const totalMessages = chatData.messages.length;
        const totalPages = Math.ceil(totalMessages / pageSize);
        const start = (page - 1) * pageSize;
        const paginatedMessages = chatData.messages.slice(start, start + pageSize);
        res.json({
            success: true,
            data: {
                metadata: chatData.metadata,
                messages: paginatedMessages,
                pagination: { page, pageSize, totalMessages, totalPages },
            },
        });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// GET /chats/:character/:file/export?format=html|md
router.get("/:character/:file/export", async (req, res) => {
    try {
        const decodedChar = decodeURIComponent(req.params.character);
        const decodedFile = decodeURIComponent(req.params.file);
        const filePath = (0, data_path_1.getDataPath)("chats", decodedChar, decodedFile);
        const format = req.query.format || "html";
        const chatData = await (0, jsonl_1.parseChatFile)(filePath);
        if (!chatData) {
            return res.status(400).json({ success: false, error: "Failed to parse chat" });
        }
        const chatName = decodedFile.replace(".jsonl", "");
        const charName = chatData.metadata.character_name || decodedChar;
        const userName = chatData.metadata.user_name || "User";
        if (format === "md") {
            const md = generateMarkdown(chatName, charName, userName, chatData);
            res.set({
                "Content-Type": "text/markdown; charset=utf-8",
                "Content-Disposition": `attachment; filename="${encodeURIComponent(chatName)}.md"`,
            }).send(md);
            return;
        }
        const html = generateHtml(chatName, charName, userName, chatData);
        res.set({
            "Content-Type": "text/html; charset=utf-8",
            "Content-Disposition": `attachment; filename="${encodeURIComponent(chatName)}.html"`,
        }).send(html);
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
function stripHtml(html) {
    return html.replace(/<[^>]*>/g, "").trim();
}
function escapeHtml(str) {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
function generateMarkdown(chatName, charName, userName, chatData) {
    let md = `# ${chatName}\n\n`;
    md += `> **角色**: ${charName} | **用户**: ${userName} | **创建时间**: ${chatData.metadata.create_date || "未知"} | **消息数**: ${chatData.messages.length}\n\n`;
    md += `---\n\n`;
    for (const msg of chatData.messages) {
        const icon = msg.is_user ? "👤" : msg.is_system ? "⚙️" : "🤖";
        const name = msg.name || (msg.is_user ? userName : charName);
        const time = msg.send_date || "";
        const model = msg.extra?.model || "";
        const tokens = msg.extra?.token_count ? ` (${msg.extra.token_count} tokens)` : "";
        md += `### ${icon} ${name}`;
        if (time)
            md += ` — ${time}`;
        if (model)
            md += ` \`${model}\``;
        if (tokens)
            md += tokens;
        md += `\n\n`;
        if (msg.extra?.reasoning) {
            md += `<details><summary>💭 思考过程</summary>\n\n${msg.extra.reasoning}\n\n</details>\n\n`;
        }
        const content = stripHtml(msg.mes || "");
        md += `${content}\n\n---\n\n`;
    }
    return md;
}
function generateHtml(chatName, charName, userName, chatData) {
    const messages = chatData.messages
        .map((msg, i) => {
        const isUser = msg.is_user;
        const isSystem = msg.is_system;
        const name = msg.name || (isUser ? userName : charName);
        const time = msg.send_date || "";
        const model = msg.extra?.model || "";
        const tokens = msg.extra?.token_count || "";
        const reasoning = msg.extra?.reasoning || "";
        const roleClass = isUser ? "user" : isSystem ? "system" : "assistant";
        const icon = isUser ? "👤" : isSystem ? "⚙️" : "🤖";
        let metaHtml = "";
        if (time)
            metaHtml += `<span class="time">${escapeHtml(time)}</span>`;
        if (model)
            metaHtml += `<span class="model">${escapeHtml(model)}</span>`;
        if (tokens)
            metaHtml += `<span class="tokens">${tokens} tokens</span>`;
        let reasoningHtml = "";
        if (reasoning) {
            reasoningHtml = `
          <details class="reasoning">
            <summary>💭 思考过程</summary>
            <pre>${escapeHtml(reasoning)}</pre>
          </details>`;
        }
        const content = msg.mes || "";
        return `
      <div class="message ${roleClass}">
        <div class="message-header">
          <span class="avatar">${icon}</span>
          <span class="name">${escapeHtml(name)}</span>
          <span class="floor">#${i + 1}</span>
          ${metaHtml}
        </div>
        ${reasoningHtml}
        <div class="message-content">${content}</div>
      </div>`;
    })
        .join("\n");
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(chatName)}</title>
<style>
  :root { --bg: #1a1a2e; --surface: #16213e; --text: #e0e0e0; --text-muted: #8b8fa3; --accent-user: #3b82f6; --accent-assistant: #a855f7; --accent-system: #f59e0b; --border: #2d3555; --radius: 12px; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans SC', sans-serif; background: var(--bg); color: var(--text); line-height: 1.7; padding: 24px; }
  .container { max-width: 800px; margin: 0 auto; }
  .chat-header { text-align: center; padding: 32px 0; border-bottom: 1px solid var(--border); margin-bottom: 32px; }
  .chat-header h1 { font-size: 1.8em; font-weight: 700; margin-bottom: 12px; background: linear-gradient(135deg, var(--accent-user), var(--accent-assistant)); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }
  .chat-meta { display: flex; justify-content: center; gap: 16px; flex-wrap: wrap; font-size: 0.85em; color: var(--text-muted); }
  .message { margin-bottom: 16px; border-radius: var(--radius); border: 1px solid var(--border); overflow: hidden; }
  .message.user { border-left: 3px solid var(--accent-user); background: rgba(59, 130, 246, 0.05); }
  .message.assistant { border-left: 3px solid var(--accent-assistant); background: rgba(168, 85, 247, 0.05); }
  .message.system { border-left: 3px solid var(--accent-system); background: rgba(245, 158, 11, 0.05); }
  .message-header { display: flex; align-items: center; gap: 8px; padding: 10px 16px; border-bottom: 1px solid var(--border); font-size: 0.85em; flex-wrap: wrap; }
  .message-header .name { font-weight: 600; }
  .message-header .floor { color: var(--text-muted); font-family: monospace; }
  .message-header .time { color: var(--text-muted); margin-left: auto; }
  .message-header .model { background: var(--surface); color: var(--text-muted); padding: 1px 8px; border-radius: 4px; font-family: monospace; font-size: 0.8em; }
  .message-header .tokens { background: var(--surface); color: var(--text-muted); padding: 1px 8px; border-radius: 4px; font-size: 0.8em; }
  .message-content { padding: 16px; font-size: 0.95em; white-space: pre-wrap; word-break: break-word; }
  .reasoning { margin: 0 16px; padding: 8px 0; border-bottom: 1px dashed var(--border); }
  .reasoning summary { cursor: pointer; font-size: 0.85em; color: var(--text-muted); }
  .reasoning pre { margin-top: 8px; padding: 12px; background: var(--surface); border-radius: 8px; font-size: 0.82em; white-space: pre-wrap; max-height: 300px; overflow-y: auto; }
  .footer { text-align: center; padding: 32px 0; margin-top: 32px; border-top: 1px solid var(--border); color: var(--text-muted); font-size: 0.8em; }
</style>
</head>
<body>
<div class="container">
  <div class="chat-header">
    <h1>${escapeHtml(chatName)}</h1>
    <div class="chat-meta">
      <span>🤖 ${escapeHtml(charName)}</span>
      <span>👤 ${escapeHtml(userName)}</span>
      <span>📅 ${escapeHtml(chatData.metadata.create_date || "未知")}</span>
      <span>💬 ${chatData.messages.length} 条消息</span>
    </div>
  </div>
  ${messages}
  <div class="footer">导出自 ST Manager · ${new Date().toLocaleString("zh-CN")}</div>
</div>
</body>
</html>`;
}
exports.default = router;
//# sourceMappingURL=chats.js.map