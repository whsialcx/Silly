"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const promises_1 = require("fs/promises");
const path_1 = __importDefault(require("path"));
const data_path_1 = require("../lib/data-path");
const backup_1 = require("../lib/backup");
const png_metadata_1 = require("../lib/parsers/png-metadata");
const png_writer_1 = require("../lib/parsers/png-writer");
const world_book_1 = require("../lib/parsers/world-book");
const router = (0, express_1.Router)();
// GET /worlds
router.get("/", async (_req, res) => {
    try {
        const worldsDir = (0, data_path_1.getDataPath)("worlds");
        const entries = await (0, promises_1.readdir)(worldsDir);
        const worlds = [];
        for (const entry of entries) {
            if (entry.endsWith(".json")) {
                const filePath = path_1.default.join(worldsDir, entry);
                const stats = await (0, promises_1.stat)(filePath);
                const entryCount = await (0, world_book_1.getWorldBookEntryCount)(filePath);
                worlds.push({
                    name: entry.replace(/\.json$/, ""),
                    filename: entry,
                    size: stats.size,
                    modified: stats.mtime.toISOString(),
                    entryCount,
                });
            }
        }
        worlds.sort((a, b) => new Date(b.modified).getTime() - new Date(a.modified).getTime());
        res.json({ success: true, data: worlds });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// DELETE /worlds?name=xxx
router.delete("/", async (req, res) => {
    try {
        const name = req.query.name;
        if (!name)
            return res.status(400).json({ success: false, error: "Name is required" });
        const filename = name.endsWith(".json") ? name : `${name}.json`;
        await (0, backup_1.createFileBackup)(path_1.default.join("worlds", filename));
        await (0, promises_1.unlink)((0, data_path_1.getDataPath)("worlds", filename));
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// GET /worlds/bindings
router.get("/bindings", async (_req, res) => {
    const result = {};
    const ensureWorld = (name) => {
        if (!result[name])
            result[name] = { boundCharacters: [], chatCount: 0, isGlobal: false, isCharLore: false };
    };
    // 1. Scan character PNGs
    try {
        const charsDir = (0, data_path_1.getDataPath)("characters");
        const entries = await (0, promises_1.readdir)(charsDir);
        await Promise.allSettled(entries.filter((f) => f.toLowerCase().endsWith(".png")).map(async (filename) => {
            const charName = filename.replace(/\.png$/i, "");
            try {
                const card = await (0, png_metadata_1.extractCharacterData)(path_1.default.join(charsDir, filename));
                if (!card)
                    return;
                const data = card.data;
                if (!data)
                    return;
                const ext = data.extensions;
                const worldViaExt = ext?.world;
                if (worldViaExt) {
                    ensureWorld(worldViaExt);
                    result[worldViaExt].boundCharacters.push(charName);
                    return;
                }
                const charBook = data.character_book;
                const worldViaBook = charBook?.name;
                if (worldViaBook) {
                    ensureWorld(worldViaBook);
                    if (!result[worldViaBook].boundCharacters.includes(charName)) {
                        result[worldViaBook].boundCharacters.push(charName);
                    }
                }
            }
            catch { }
        }));
    }
    catch { }
    // 2. Scan chat JSONL files
    try {
        const chatsDir = (0, data_path_1.getDataPath)("chats");
        const charDirs = await (0, promises_1.readdir)(chatsDir, { withFileTypes: true });
        await Promise.allSettled(charDirs.filter((d) => d.isDirectory()).map(async (charDir) => {
            const chatDirPath = path_1.default.join(chatsDir, charDir.name);
            try {
                const files = await (0, promises_1.readdir)(chatDirPath);
                await Promise.allSettled(files.filter((f) => f.endsWith(".jsonl")).map(async (file) => {
                    try {
                        const content = await (0, promises_1.readFile)(path_1.default.join(chatDirPath, file), "utf-8");
                        const firstLine = content.split("\n")[0];
                        if (!firstLine)
                            return;
                        const meta = JSON.parse(firstLine);
                        const worldInfo = meta?.chat_metadata?.world_info;
                        if (worldInfo) {
                            ensureWorld(worldInfo);
                            result[worldInfo].chatCount++;
                        }
                    }
                    catch { }
                }));
            }
            catch { }
        }));
    }
    catch { }
    // 3. Check settings.json
    try {
        const settingsPath = (0, data_path_1.getDataPath)("settings.json");
        const raw = await (0, promises_1.readFile)(settingsPath, "utf-8");
        const settings = JSON.parse(raw);
        const wi = settings?.world_info_settings?.world_info;
        if (Array.isArray(wi?.globalSelect)) {
            for (const name of wi.globalSelect) {
                if (name) {
                    ensureWorld(name);
                    result[name].isGlobal = true;
                }
            }
        }
        if (Array.isArray(wi?.charLore)) {
            for (const lore of wi.charLore) {
                if (Array.isArray(lore?.extraBooks)) {
                    for (const name of lore.extraBooks) {
                        if (name) {
                            ensureWorld(name);
                            result[name].isCharLore = true;
                        }
                    }
                }
            }
        }
    }
    catch { }
    res.json({ success: true, data: result });
});
// POST /worlds/batch-delete
router.post("/batch-delete", async (req, res) => {
    try {
        const names = req.body.names;
        if (!names || !Array.isArray(names) || names.length === 0) {
            return res.status(400).json({ success: false, error: "names array is required" });
        }
        const results = [];
        for (const name of names) {
            try {
                const filename = name.endsWith(".json") ? name : `${name}.json`;
                await (0, backup_1.createFileBackup)(path_1.default.join("worlds", filename));
                await (0, promises_1.unlink)((0, data_path_1.getDataPath)("worlds", filename));
                results.push({ name, success: true });
            }
            catch (e) {
                results.push({ name, success: false, error: String(e) });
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
// POST /worlds/rename
router.post("/rename", async (req, res) => {
    try {
        const { oldName, newName } = req.body;
        if (!oldName || !newName)
            return res.status(400).json({ success: false, error: "oldName 和 newName 不能为空" });
        if (oldName === newName)
            return res.status(400).json({ success: false, error: "新旧名称相同" });
        const newFilePath = (0, data_path_1.getDataPath)("worlds", `${newName}.json`);
        try {
            await (0, promises_1.access)(newFilePath);
            return res.status(400).json({ success: false, error: `世界书 "${newName}" 已存在` });
        }
        catch { /* Good */ }
        const result = { worldRenamed: false, updatedCharacters: [], updatedSettings: [], updatedChats: [], errors: [] };
        // Step 1: Rename the world book file
        const oldFilePath = (0, data_path_1.getDataPath)("worlds", `${oldName}.json`);
        try {
            await (0, backup_1.createFileBackup)(path_1.default.join("worlds", `${oldName}.json`));
            await (0, promises_1.rename)(oldFilePath, newFilePath);
            result.worldRenamed = true;
        }
        catch (e) {
            return res.status(500).json({ success: false, error: `无法重命名世界书文件: ${e}` });
        }
        // Step 2: Update character card PNGs
        try {
            const charsDir = (0, data_path_1.getDataPath)("characters");
            const charEntries = await (0, promises_1.readdir)(charsDir);
            for (const entry of charEntries) {
                if (!entry.endsWith(".png"))
                    continue;
                const charPath = path_1.default.join(charsDir, entry);
                try {
                    const cardData = await (0, png_metadata_1.extractCharacterData)(charPath);
                    if (!cardData)
                        continue;
                    let modified = false;
                    const data = cardData.data;
                    if (data) {
                        const ext = data.extensions;
                        if (ext && ext.world === oldName) {
                            ext.world = newName;
                            modified = true;
                        }
                        const charBook = data.character_book;
                        if (charBook && charBook.name === oldName) {
                            charBook.name = newName;
                            modified = true;
                        }
                    }
                    if (cardData.extensions) {
                        const topExt = cardData.extensions;
                        if (topExt.world === oldName) {
                            topExt.world = newName;
                            modified = true;
                        }
                    }
                    if (modified) {
                        await (0, backup_1.createFileBackup)(path_1.default.join("characters", entry));
                        await (0, png_writer_1.writeCharacterData)(charPath, cardData);
                        result.updatedCharacters.push(entry.replace(/\.png$/, ""));
                    }
                }
                catch (e) {
                    result.errors.push(`角色卡 ${entry}: ${e}`);
                }
            }
        }
        catch (e) {
            result.errors.push(`扫描角色卡目录失败: ${e}`);
        }
        // Step 3: Update settings.json
        try {
            const settingsPath = (0, data_path_1.getDataPath)("settings.json");
            const settingsRaw = await (0, promises_1.readFile)(settingsPath, "utf-8");
            const settings = JSON.parse(settingsRaw);
            let settingsModified = false;
            const wi = settings.world_info_settings?.world_info;
            if (wi?.globalSelect && Array.isArray(wi.globalSelect)) {
                const idx = wi.globalSelect.indexOf(oldName);
                if (idx !== -1) {
                    wi.globalSelect[idx] = newName;
                    settingsModified = true;
                    result.updatedSettings.push("globalSelect");
                }
            }
            if (wi?.charLore && Array.isArray(wi.charLore)) {
                for (const lore of wi.charLore) {
                    if (lore.extraBooks && Array.isArray(lore.extraBooks)) {
                        const idx = lore.extraBooks.indexOf(oldName);
                        if (idx !== -1) {
                            lore.extraBooks[idx] = newName;
                            settingsModified = true;
                            result.updatedSettings.push(`charLore[${lore.name}].extraBooks`);
                        }
                    }
                }
            }
            if (settingsModified || settingsRaw.includes(oldName)) {
                let newSettingsRaw = settingsModified ? JSON.stringify(settings, null, 4) : settingsRaw;
                const oldNameEscaped = JSON.stringify(oldName).slice(1, -1);
                const newNameEscaped = JSON.stringify(newName).slice(1, -1);
                if (newSettingsRaw.includes(oldNameEscaped)) {
                    const before = newSettingsRaw;
                    newSettingsRaw = newSettingsRaw.split(`"${oldNameEscaped}"`).join(`"${newNameEscaped}"`);
                    if (newSettingsRaw !== before) {
                        settingsModified = true;
                        result.updatedSettings.push("deep-nested-references");
                    }
                }
                if (settingsModified) {
                    await (0, backup_1.createFileBackup)("settings.json");
                    await (0, promises_1.writeFile)(settingsPath, newSettingsRaw, "utf-8");
                }
            }
        }
        catch (e) {
            result.errors.push(`更新 settings.json 失败: ${e}`);
        }
        // Step 4: Update chat JSONL metadata
        try {
            const chatsDir = (0, data_path_1.getDataPath)("chats");
            const charDirs = await (0, promises_1.readdir)(chatsDir, { withFileTypes: true });
            for (const charDir of charDirs) {
                if (!charDir.isDirectory())
                    continue;
                const chatDirPath = path_1.default.join(chatsDir, charDir.name);
                const chatFiles = await (0, promises_1.readdir)(chatDirPath);
                for (const chatFile of chatFiles) {
                    if (!chatFile.endsWith(".jsonl"))
                        continue;
                    try {
                        const chatPath = path_1.default.join(chatDirPath, chatFile);
                        const content = await (0, promises_1.readFile)(chatPath, "utf-8");
                        const lines = content.split("\n");
                        if (lines.length === 0)
                            continue;
                        let firstLine;
                        try {
                            firstLine = JSON.parse(lines[0]);
                        }
                        catch {
                            continue;
                        }
                        const metadata = firstLine.chat_metadata;
                        if (metadata && metadata.world_info === oldName) {
                            metadata.world_info = newName;
                            lines[0] = JSON.stringify(firstLine);
                            await (0, backup_1.createFileBackup)(path_1.default.join("chats", charDir.name, chatFile));
                            await (0, promises_1.writeFile)(chatPath, lines.join("\n"), "utf-8");
                            result.updatedChats.push(`${charDir.name}/${chatFile}`);
                        }
                    }
                    catch (e) {
                        result.errors.push(`聊天文件 ${charDir.name}/${chatFile}: ${e}`);
                    }
                }
            }
        }
        catch (e) {
            result.errors.push(`扫描聊天目录失败: ${e}`);
        }
        res.json({ success: true, data: result });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// GET /worlds/:name
router.get("/:name", async (req, res) => {
    try {
        const decodedName = decodeURIComponent(req.params.name);
        const filename = decodedName.endsWith(".json") ? decodedName : `${decodedName}.json`;
        const filePath = (0, data_path_1.getDataPath)("worlds", filename);
        const worldBook = await (0, world_book_1.parseWorldBook)(filePath);
        res.json({ success: true, data: worldBook });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// PUT /worlds/:name
router.put("/:name", async (req, res) => {
    try {
        const decodedName = decodeURIComponent(req.params.name);
        const filename = decodedName.endsWith(".json") ? decodedName : `${decodedName}.json`;
        const filePath = (0, data_path_1.getDataPath)("worlds", filename);
        const body = req.body;
        await (0, backup_1.createFileBackup)(`worlds/${filename}`);
        if (body.action === "updateEntry" && body.uid !== undefined) {
            const updated = await (0, world_book_1.updateWorldBookEntry)(filePath, body.uid, body.updates);
            return res.json({ success: true, data: updated });
        }
        if (body.action === "deleteEntry" && body.uid !== undefined) {
            const updated = await (0, world_book_1.deleteWorldBookEntry)(filePath, body.uid);
            return res.json({ success: true, data: updated });
        }
        if (body.entries) {
            await (0, world_book_1.saveWorldBook)(filePath, body);
            return res.json({ success: true });
        }
        res.status(400).json({ success: false, error: "Invalid request" });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
exports.default = router;
//# sourceMappingURL=worlds.js.map