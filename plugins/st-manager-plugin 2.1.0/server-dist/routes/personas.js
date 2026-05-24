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
const router = (0, express_1.Router)();
// GET /personas
router.get("/", async (_req, res) => {
    try {
        const avatarsDir = (0, data_path_1.getDataPath)("User Avatars");
        const entries = await (0, promises_1.readdir)(avatarsDir);
        const settingsPath = (0, data_path_1.getDataPath)("settings.json");
        let settings = {};
        try {
            settings = JSON.parse(await (0, promises_1.readFile)(settingsPath, "utf-8"));
        }
        catch { }
        const userAvatar = settings.user_avatar || "";
        const powerUser = settings.power_user || {};
        const personasMap = powerUser.personas || {};
        const defaultPersona = powerUser.default_persona || "";
        const personaDescriptions = powerUser.persona_descriptions || {};
        const personas = [];
        for (const entry of entries) {
            if (/\.(png|jpg|jpeg|gif|webp)$/i.test(entry)) {
                const filePath = path_1.default.join(avatarsDir, entry);
                const stats = await (0, promises_1.stat)(filePath);
                const desc = personaDescriptions[entry];
                personas.push({
                    name: personasMap[entry] || entry.replace(/\.[^.]+$/, ""),
                    filename: entry,
                    size: stats.size,
                    modified: stats.mtime.toISOString(),
                    isActive: entry === userAvatar,
                    isDefault: entry === defaultPersona,
                    title: desc?.title || "",
                    description: desc?.description || "",
                    position: desc?.position ?? 0,
                    depth: desc?.depth ?? 2,
                    role: desc?.role ?? 0,
                    lorebook: desc?.lorebook || "",
                    connections: desc?.connections || [],
                });
            }
        }
        personas.sort((a, b) => {
            if (a.isActive !== b.isActive)
                return a.isActive ? -1 : 1;
            if (a.isDefault !== b.isDefault)
                return a.isDefault ? -1 : 1;
            return a.name.localeCompare(b.name);
        });
        res.json({ success: true, data: personas });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
// DELETE /personas?name=xxx
router.delete("/", async (req, res) => {
    try {
        const name = req.query.name;
        if (!name)
            return res.status(400).json({ success: false, error: "Name is required" });
        await (0, backup_1.createFileBackup)(path_1.default.join("User Avatars", name));
        await (0, promises_1.unlink)((0, data_path_1.getDataPath)("User Avatars", name));
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});
exports.default = router;
//# sourceMappingURL=personas.js.map