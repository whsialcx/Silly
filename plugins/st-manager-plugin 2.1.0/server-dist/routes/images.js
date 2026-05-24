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
// GET /images/* - Serve images from data directory
router.get("/*", async (req, res) => {
    try {
        const segments = (req.params[0] || "").split("/").map((s) => decodeURIComponent(s));
        const imagePath = (0, data_path_1.getDataPath)(...segments);
        if (!(0, data_path_1.isPathSafe)(imagePath))
            return res.status(403).send("Forbidden");
        let fileStat;
        try {
            fileStat = await (0, promises_1.stat)(imagePath);
        }
        catch {
            return res.status(404).send("Not Found");
        }
        const etag = `"${fileStat.size}-${fileStat.mtimeMs}"`;
        if (req.headers["if-none-match"] === etag)
            return res.status(304).end();
        const buffer = await (0, promises_1.readFile)(imagePath);
        const ext = path_1.default.extname(imagePath).toLowerCase();
        const contentTypeMap = {
            ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
            ".gif": "image/gif", ".webp": "image/webp", ".svg": "image/svg+xml",
        };
        res.set({
            "Content-Type": contentTypeMap[ext] || "application/octet-stream",
            "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
            "Content-Length": buffer.length.toString(),
            "ETag": etag,
        }).send(buffer);
    }
    catch {
        res.status(500).send("Internal Server Error");
    }
});
exports.default = router;
//# sourceMappingURL=images.js.map