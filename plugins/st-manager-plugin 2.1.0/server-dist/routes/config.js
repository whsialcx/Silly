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
// GET /config
router.get("/", async (_req, res) => {
    try {
        const dataPath = (0, data_path_1.getDataRoot)();
        res.json({ success: true, data: { dataPath } });
    }
    catch {
        res.json({ success: true, data: { dataPath: "" } });
    }
});
// POST /config
router.post("/", async (req, res) => {
    try {
        const { dataPath } = req.body;
        if (dataPath)
            (0, data_path_1.setDataRoot)(dataPath);
        (0, data_path_1.clearDataPathCache)();
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// POST /config/test
router.post("/test", async (req, res) => {
    try {
        const { dataPath } = req.body;
        if (!dataPath)
            return res.status(400).json({ success: false, error: "路径不能为空" });
        const normalizedPath = path_1.default.resolve(dataPath);
        try {
            await (0, promises_1.access)(normalizedPath);
        }
        catch {
            return res.status(400).json({ success: false, error: "路径不存在或无法访问" });
        }
        const requiredDirs = ["characters", "worlds", "chats"];
        const missingDirs = [];
        for (const dir of requiredDirs) {
            try {
                await (0, promises_1.access)(path_1.default.join(normalizedPath, dir));
            }
            catch {
                missingDirs.push(dir);
            }
        }
        if (missingDirs.length > 0) {
            return res.status(400).json({ success: false, error: `缺少必要目录: ${missingDirs.join(", ")}` });
        }
        let characterCount = 0;
        try {
            const entries = await (0, promises_1.readdir)(path_1.default.join(normalizedPath, "characters"));
            characterCount = entries.filter((e) => e.endsWith(".png")).length;
        }
        catch { }
        res.json({ success: true, data: { path: normalizedPath, characterCount } });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
exports.default = router;
//# sourceMappingURL=config.js.map