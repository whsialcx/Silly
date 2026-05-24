"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const promises_1 = require("fs/promises");
const promises_2 = require("fs/promises");
const path_1 = __importDefault(require("path"));
const data_path_1 = require("../lib/data-path");
const backup_1 = require("../lib/backup");
const png_metadata_1 = require("../lib/parsers/png-metadata");
const png_writer_1 = require("../lib/parsers/png-writer");
const png_writer_2 = require("../lib/parsers/png-writer");
const router = (0, express_1.Router)();
async function getChatStats(charName) {
    const chatsDir = (0, data_path_1.getDataPath)("chats");
    let totalSize = 0;
    let count = 0;
    try {
        const chatDirs = await (0, promises_1.readdir)(chatsDir);
        for (const dir of chatDirs) {
            const dirLower = dir.toLowerCase();
            const nameLower = charName.toLowerCase();
            if (dirLower === nameLower || dirLower === `default_${nameLower}` || dirLower.startsWith(`${nameLower}/`)) {
                const chatDirPath = path_1.default.join(chatsDir, dir);
                const dirStat = await (0, promises_1.stat)(chatDirPath);
                if (!dirStat.isDirectory())
                    continue;
                const files = await (0, promises_1.readdir)(chatDirPath);
                for (const file of files) {
                    if (file.endsWith(".jsonl")) {
                        const fileStat = await (0, promises_1.stat)(path_1.default.join(chatDirPath, file));
                        totalSize += fileStat.size;
                        count++;
                    }
                }
            }
        }
    }
    catch {
        // chats dir may not exist
    }
    return { chatSize: totalSize, chatCount: count };
}
// GET /characters
router.get("/", async (_req, res) => {
    try {
        const charsDir = (0, data_path_1.getDataPath)("characters");
        const entries = await (0, promises_1.readdir)(charsDir, { withFileTypes: true });
        const subdirs = new Set();
        for (const entry of entries) {
            if (entry.isDirectory())
                subdirs.add(entry.name);
        }
        const pngEntries = entries.filter((e) => e.isFile() && e.name.toLowerCase().endsWith(".png"));
        const characters = await Promise.all(pngEntries.map(async (entry) => {
            const filePath = path_1.default.join(charsDir, entry.name);
            const [stats, chatStats] = await Promise.all([
                (0, promises_1.stat)(filePath),
                getChatStats(entry.name.replace(/\.png$/i, "")),
            ]);
            return {
                name: entry.name.replace(/\.png$/i, ""),
                filename: entry.name,
                size: stats.size,
                modified: stats.mtime.toISOString(),
                hasExpressions: subdirs.has(entry.name.replace(/\.png$/i, "")),
                chatSize: chatStats.chatSize,
                chatCount: chatStats.chatCount,
            };
        }));
        characters.sort((a, b) => new Date(b.modified).getTime() - new Date(a.modified).getTime());
        res.json({ success: true, data: characters });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// DELETE /characters?name=xxx
router.delete("/", async (req, res) => {
    try {
        const name = req.query.name;
        if (!name)
            return res.status(400).json({ success: false, error: "Name is required" });
        const filename = name.endsWith(".png") ? name : `${name}.png`;
        const charsDir = (0, data_path_1.getDataPath)("characters");
        await (0, backup_1.createFileBackup)(path_1.default.join("characters", filename));
        const expressionsDir = path_1.default.join(charsDir, name.replace(/\.png$/i, ""));
        try {
            await (0, promises_1.stat)(expressionsDir);
            await (0, backup_1.createDirBackup)(path_1.default.join("characters", name.replace(/\.png$/i, "")));
            await (0, promises_1.rm)(expressionsDir, { recursive: true });
        }
        catch {
            // No expressions folder
        }
        await (0, promises_1.unlink)(path_1.default.join(charsDir, filename));
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// GET /characters/:name
router.get("/:name", async (req, res) => {
    try {
        const decodedName = decodeURIComponent(req.params.name);
        const filename = decodedName.endsWith(".png") ? decodedName : `${decodedName}.png`;
        const filePath = (0, data_path_1.getDataPath)("characters", filename);
        const cardData = await (0, png_metadata_1.extractCharacterData)(filePath);
        let expressions = [];
        try {
            const charName = decodedName.replace(/\.png$/i, "");
            const exprDir = (0, data_path_1.getDataPath)("characters", charName);
            const exprEntries = await (0, promises_1.readdir)(exprDir);
            expressions = exprEntries.filter((e) => e.endsWith(".png")).map((e) => e.replace(".png", ""));
        }
        catch { }
        let chatCount = 0;
        try {
            const charName = decodedName.replace(/\.png$/i, "");
            const chatsDir = (0, data_path_1.getDataPath)("chats", charName);
            const chatFiles = await (0, promises_1.readdir)(chatsDir);
            chatCount = chatFiles.filter((f) => f.endsWith(".jsonl")).length;
        }
        catch { }
        const boundWorlds = [];
        try {
            const cd = cardData;
            if (cd?.data?.extensions?.world)
                boundWorlds.push(cd.data.extensions.world);
            const charName = decodedName.replace(/\.png$/i, "");
            const settingsPath = (0, data_path_1.getDataPath)("settings.json");
            const settingsRaw = await (0, promises_2.readFile)(settingsPath, "utf-8");
            const settings = JSON.parse(settingsRaw);
            if (Array.isArray(settings.world_info_character_strategy)) {
                for (const entry of settings.world_info_character_strategy) {
                    if (entry.character === charName && entry.world_info) {
                        if (!boundWorlds.includes(entry.world_info)) {
                            boundWorlds.push(entry.world_info);
                        }
                    }
                }
            }
        }
        catch { }
        res.json({
            success: true,
            data: { card: cardData, expressions, chatCount, boundWorlds },
        });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// PUT /characters/:name - Update tags
router.put("/:name", async (req, res) => {
    try {
        const decodedName = decodeURIComponent(req.params.name);
        const filename = decodedName.endsWith(".png") ? decodedName : `${decodedName}.png`;
        const filePath = (0, data_path_1.getDataPath)("characters", filename);
        const { tags } = req.body;
        if (!tags || !Array.isArray(tags)) {
            return res.status(400).json({ success: false, error: "tags must be an array of strings" });
        }
        await (0, backup_1.createFileBackup)(path_1.default.join("characters", filename));
        const cardData = await (0, png_metadata_1.extractCharacterData)(filePath);
        if (!cardData)
            return res.status(500).json({ success: false, error: "Could not read character card data" });
        if (cardData.data && typeof cardData.data === "object") {
            cardData.data.tags = tags;
        }
        else {
            cardData.tags = tags;
        }
        await (0, png_writer_1.writeCharacterData)(filePath, cardData);
        res.json({ success: true, data: { tags } });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// POST /characters/:name/cover - Replace character card cover image
router.post("/:name/cover", async (req, res) => {
    try {
        const decodedName = decodeURIComponent(req.params.name);
        const filename = decodedName.endsWith(".png") ? decodedName : `${decodedName}.png`;
        const filePath = (0, data_path_1.getDataPath)("characters", filename);
        const { image } = req.body;
        if (!image || typeof image !== "string") {
            return res.status(400).json({ success: false, error: "image (base64 data URL) is required" });
        }
        // Parse data URL: data:image/png;base64,xxxxx
        const match = image.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
        if (!match) {
            return res.status(400).json({ success: false, error: "Invalid image format. Must be a base64 data URL (png/jpeg/webp)" });
        }
        const imageBuffer = Buffer.from(match[2], "base64");
        // Extract existing character data from the current file
        const cardData = await (0, png_metadata_1.extractCharacterData)(filePath);
        if (!cardData) {
            return res.status(500).json({ success: false, error: "Could not read existing character card data" });
        }
        // Backup the original file
        await (0, backup_1.createFileBackup)(path_1.default.join("characters", filename));
        // Check if the uploaded image is a valid PNG
        const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
        const isPng = imageBuffer.length >= 8 && imageBuffer.subarray(0, 8).equals(pngSignature);
        if (isPng) {
            // Inject character data into the new PNG
            const newPng = (0, png_writer_2.injectCharacterDataIntoPng)(imageBuffer, cardData);
            await (0, promises_2.writeFile)(filePath, newPng);
        }
        else {
            // For JPEG/WebP: we need to convert to PNG first
            // Since we can't easily convert without sharp/canvas, we'll write the image
            // as-is with a PNG wrapper approach: save the original, then use writeCharacterData
            // Actually, the simplest approach: write the raw buffer as the file, then
            // use writeCharacterData to re-inject. But writeCharacterData requires a valid PNG.
            // So for non-PNG, we return an error asking for PNG format.
            return res.status(400).json({
                success: false,
                error: "Only PNG images are supported for character cards. Please convert your image to PNG first.",
            });
        }
        res.json({ success: true, data: { message: "Cover image updated" } });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// POST /characters/batch-delete
router.post("/batch-delete", async (req, res) => {
    try {
        const names = req.body.names;
        if (!names || !Array.isArray(names) || names.length === 0) {
            return res.status(400).json({ success: false, error: "names array is required" });
        }
        const results = [];
        const charsDir = (0, data_path_1.getDataPath)("characters");
        for (const name of names) {
            try {
                const filename = name.endsWith(".png") ? name : `${name}.png`;
                await (0, backup_1.createFileBackup)(path_1.default.join("characters", filename));
                const expressionsDir = path_1.default.join(charsDir, name.replace(/\.png$/i, ""));
                try {
                    await (0, promises_1.stat)(expressionsDir);
                    await (0, backup_1.createDirBackup)(path_1.default.join("characters", name.replace(/\.png$/i, "")));
                    await (0, promises_1.rm)(expressionsDir, { recursive: true });
                }
                catch { }
                await (0, promises_1.unlink)(path_1.default.join(charsDir, filename));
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
exports.default = router;
//# sourceMappingURL=characters.js.map