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
// GET /stats
router.get("/", async (_req, res) => {
    try {
        const dataRoot = (0, data_path_1.getDataPath)();
        const charEntries = await (0, promises_1.readdir)(path_1.default.join(dataRoot, "characters")).catch(() => []);
        const totalCharacters = charEntries.filter((e) => e.endsWith(".png")).length;
        const worldEntries = await (0, promises_1.readdir)(path_1.default.join(dataRoot, "worlds")).catch(() => []);
        const totalWorlds = worldEntries.filter((e) => e.endsWith(".json")).length;
        const chatDirs = await (0, promises_1.readdir)(path_1.default.join(dataRoot, "chats"), { withFileTypes: true }).catch(() => []);
        let totalChats = 0;
        for (const dir of chatDirs) {
            if (typeof dir === "object" && dir.isDirectory()) {
                const chatFiles = await (0, promises_1.readdir)(path_1.default.join(dataRoot, "chats", dir.name)).catch(() => []);
                totalChats += chatFiles.filter((f) => f.endsWith(".jsonl")).length;
            }
        }
        const personaEntries = await (0, promises_1.readdir)(path_1.default.join(dataRoot, "User Avatars")).catch(() => []);
        const totalPersonas = personaEntries.filter((e) => /\.(png|jpg|jpeg)$/i.test(e)).length;
        const backupEntries = await (0, promises_1.readdir)(path_1.default.join(dataRoot, "_manager_backups")).catch(() => []);
        const totalBackups = backupEntries.length;
        let username = "", activeCharacter = "", mainApi = "", theme = "", currentVersion = "";
        try {
            const settings = JSON.parse(await (0, promises_1.readFile)(path_1.default.join(dataRoot, "settings.json"), "utf-8"));
            username = settings.username || "";
            activeCharacter = (settings.active_character || "").replace(/\.png$/, "");
            mainApi = settings.main_api || "";
            currentVersion = settings.currentVersion || "";
            theme = settings.power_user?.theme || "";
        }
        catch { }
        res.json({
            success: true,
            data: {
                totalCharacters, totalWorlds, totalChats,
                totalChatMessages: 0, totalPersonas, totalBackups,
                username, activeCharacter, mainApi, theme, currentVersion,
            },
        });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
exports.default = router;
//# sourceMappingURL=stats.js.map