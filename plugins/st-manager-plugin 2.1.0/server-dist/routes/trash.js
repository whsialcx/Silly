"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const promises_1 = require("fs/promises");
const path_1 = __importDefault(require("path"));
const data_path_1 = require("../lib/data-path");
const router = (0, express_1.Router)();
const BACKUP_DIR = "_manager_backups";
async function getDirSize(dirPath) {
    let total = 0;
    try {
        const entries = await (0, promises_1.readdir)(dirPath, { withFileTypes: true });
        for (const entry of entries) {
            const fullPath = path_1.default.join(dirPath, entry.name);
            if (entry.isFile()) {
                const s = await (0, promises_1.stat)(fullPath);
                total += s.size;
            }
            else if (entry.isDirectory()) {
                total += await getDirSize(fullPath);
            }
        }
    }
    catch { }
    return total;
}
// GET /trash - list all items in recycle bin
router.get("/", async (_req, res) => {
    try {
        const backupDir = path_1.default.join((0, data_path_1.getDataPath)(), BACKUP_DIR);
        await (0, promises_1.mkdir)(backupDir, { recursive: true });
        const entries = await (0, promises_1.readdir)(backupDir, { withFileTypes: true });
        const items = [];
        for (const entry of entries) {
            const fullPath = path_1.default.join(backupDir, entry.name);
            const s = await (0, promises_1.stat)(fullPath);
            let size = s.size;
            if (entry.isDirectory()) {
                size = await getDirSize(fullPath);
            }
            items.push({
                name: entry.name,
                size,
                modified: s.mtime.toISOString(),
                isDirectory: entry.isDirectory(),
            });
        }
        items.sort((a, b) => new Date(b.modified).getTime() - new Date(a.modified).getTime());
        res.json({ success: true, data: items });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// POST /trash/restore - restore items back to their original location
router.post("/restore", async (req, res) => {
    try {
        const { names } = req.body;
        if (!names || !names.length) {
            return res.status(400).json({ success: false, error: "No items specified" });
        }
        const dataRoot = (0, data_path_1.getDataPath)();
        const backupDir = path_1.default.join(dataRoot, BACKUP_DIR);
        const restored = [];
        const errors = [];
        for (const name of names) {
            try {
                const srcPath = path_1.default.join(backupDir, name);
                const s = await (0, promises_1.stat)(srcPath);
                // Try to guess the original location from the name
                // Backup names are like: characterName_2024-01-01_12-00-00.png
                // or directoryName_2024-01-01_12-00-00 (for directories)
                // We strip the timestamp suffix to get the original name
                const timestampPattern = /_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/;
                const ext = path_1.default.extname(name);
                const baseName = path_1.default.basename(name, ext);
                let originalName;
                if (timestampPattern.test(baseName)) {
                    originalName = baseName.replace(timestampPattern, "") + ext;
                }
                else {
                    originalName = name;
                }
                // Determine destination based on file extension
                let destDir;
                if (ext === ".png") {
                    destDir = path_1.default.join(dataRoot, "characters");
                }
                else if (ext === ".json") {
                    destDir = path_1.default.join(dataRoot, "worlds");
                }
                else if (ext === ".jsonl") {
                    destDir = path_1.default.join(dataRoot, "chats");
                }
                else if (s.isDirectory()) {
                    // Could be expression folder or chat directory
                    destDir = path_1.default.join(dataRoot, "characters");
                }
                else {
                    destDir = dataRoot;
                }
                await (0, promises_1.mkdir)(destDir, { recursive: true });
                const destPath = path_1.default.join(destDir, originalName);
                if (s.isDirectory()) {
                    await (0, promises_1.cp)(srcPath, destPath, { recursive: true });
                    await (0, promises_1.rm)(srcPath, { recursive: true });
                }
                else {
                    await (0, promises_1.copyFile)(srcPath, destPath);
                    await (0, promises_1.rm)(srcPath);
                }
                restored.push(name);
            }
            catch (e) {
                errors.push(`${name}: ${String(e)}`);
            }
        }
        res.json({ success: true, data: { restored, errors } });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// POST /trash/delete - permanently delete specific items
router.post("/delete", async (req, res) => {
    try {
        const { names } = req.body;
        if (!names || !names.length) {
            return res.status(400).json({ success: false, error: "No items specified" });
        }
        const backupDir = path_1.default.join((0, data_path_1.getDataPath)(), BACKUP_DIR);
        const deleted = [];
        const errors = [];
        for (const name of names) {
            try {
                const fullPath = path_1.default.join(backupDir, name);
                const s = await (0, promises_1.stat)(fullPath);
                if (s.isDirectory()) {
                    await (0, promises_1.rm)(fullPath, { recursive: true });
                }
                else {
                    await (0, promises_1.rm)(fullPath);
                }
                deleted.push(name);
            }
            catch (e) {
                errors.push(`${name}: ${String(e)}`);
            }
        }
        res.json({ success: true, data: { deleted, errors } });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// POST /trash/clear - clear all items in recycle bin
router.post("/clear", async (_req, res) => {
    try {
        const backupDir = path_1.default.join((0, data_path_1.getDataPath)(), BACKUP_DIR);
        const entries = await (0, promises_1.readdir)(backupDir).catch(() => []);
        let deletedCount = 0;
        const errors = [];
        for (const entry of entries) {
            try {
                await (0, promises_1.rm)(path_1.default.join(backupDir, entry), { recursive: true, force: true });
                deletedCount++;
            }
            catch (e) {
                errors.push(`${entry}: ${String(e)}`);
            }
        }
        res.json({ success: true, data: { deletedCount, errors } });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
exports.default = router;
//# sourceMappingURL=trash.js.map