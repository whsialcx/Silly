"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerRoutes = registerRoutes;
const data_path_1 = require("./lib/data-path");
const characters_1 = __importDefault(require("./routes/characters"));
const worlds_1 = __importDefault(require("./routes/worlds"));
const chats_1 = __importDefault(require("./routes/chats"));
const personas_1 = __importDefault(require("./routes/personas"));
const stats_1 = __importDefault(require("./routes/stats"));
const config_1 = __importDefault(require("./routes/config"));
const images_1 = __importDefault(require("./routes/images"));
const trash_1 = __importDefault(require("./routes/trash"));
/**
 * Register all API routes on the given Express router.
 * Called from the plugin entry point (index.js).
 *
 * The router is already mounted at /api/plugins/st-manager/ by SillyTavern.
 */
function registerRoutes(router) {
    // Set plugin directory for data-path resolution
    (0, data_path_1.setPluginDir)(__dirname);
    // JSON body parsing
    const express = require("express");
    router.use(express.json({ limit: "50mb" }));
    // Mount API routes
    router.use("/characters", characters_1.default);
    router.use("/worlds", worlds_1.default);
    router.use("/chats", chats_1.default);
    router.use("/personas", personas_1.default);
    router.use("/stats", stats_1.default);
    router.use("/config", config_1.default);
    router.use("/images", images_1.default);
    router.use("/trash", trash_1.default);
}
//# sourceMappingURL=index.js.map