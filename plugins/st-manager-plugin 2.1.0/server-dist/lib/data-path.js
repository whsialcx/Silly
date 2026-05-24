"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.setPluginDir = setPluginDir;
exports.getDataRoot = getDataRoot;
exports.clearDataPathCache = clearDataPathCache;
exports.setDataRoot = setDataRoot;
exports.getDataPath = getDataPath;
exports.isPathSafe = isPathSafe;
exports.getConfig = getConfig;
exports.saveConfig = saveConfig;
const fs_1 = require("fs");
const promises_1 = require("fs/promises");
const path_1 = __importDefault(require("path"));
let cachedDataPath = null;
let pluginDir = __dirname;
const CONFIG_FILE_NAME = "plugin-config.json";
/** Set the plugin directory (called from index.ts during init) */
function setPluginDir(dir) {
    pluginDir = dir;
}
function getConfigFilePath() {
    // pluginDir = server-dist/, so .. = plugin root (st-manager-plugin/)
    return path_1.default.join(pluginDir, "..", CONFIG_FILE_NAME);
}
/** Synchronously resolve the data root */
function resolveDataRootSync() {
    if (cachedDataPath)
        return cachedDataPath;
    // 1. Try plugin config file
    try {
        const configPath = getConfigFilePath();
        const raw = (0, fs_1.readFileSync)(configPath, "utf-8");
        const config = JSON.parse(raw);
        if (config.dataPath) {
            cachedDataPath = config.dataPath;
            return cachedDataPath;
        }
    }
    catch {
        // config doesn't exist
    }
    // 2. Auto-detect: plugin installed at {ST_ROOT}/plugins/st-manager-plugin/
    //    pluginDir = {ST_ROOT}/plugins/st-manager-plugin/server-dist/
    //    ST data  = {ST_ROOT}/data/default-user/
    try {
        const stRoot = path_1.default.resolve(pluginDir, "..", "..", "..");
        // Try common user directory names
        for (const userDir of ["default-user", "user"]) {
            const candidate = path_1.default.join(stRoot, "data", userDir);
            const testDir = path_1.default.join(candidate, "characters");
            try {
                require("fs").accessSync(testDir);
                cachedDataPath = candidate;
                console.log(`[ST Manager] Auto-detected data path: ${candidate}`);
                return cachedDataPath;
            }
            catch {
                // this user dir doesn't exist, try next
            }
        }
    }
    catch {
        // auto-detect failed
    }
    // 2b. Fallback: scan {ST_ROOT}/data/ for any directory containing "characters"
    try {
        const stRoot = path_1.default.resolve(pluginDir, "..", "..", "..");
        const dataDir = path_1.default.join(stRoot, "data");
        const entries = require("fs").readdirSync(dataDir, { withFileTypes: true });
        for (const entry of entries) {
            if (!entry.isDirectory() || entry.name.startsWith("."))
                continue;
            const candidate = path_1.default.join(dataDir, entry.name);
            const testDir = path_1.default.join(candidate, "characters");
            try {
                require("fs").accessSync(testDir);
                cachedDataPath = candidate;
                console.log(`[ST Manager] Auto-detected data path (scan): ${candidate}`);
                return cachedDataPath;
            }
            catch {
                // no characters folder here
            }
        }
    }
    catch {
        // data directory scan failed
    }
    // 3. Fall back to env variable
    const root = process.env.DATA_ROOT;
    if (root) {
        cachedDataPath = root;
        return root;
    }
    throw new Error("DATA_ROOT not configured. Please set it in Settings page.");
}
function getDataRoot() {
    return resolveDataRootSync();
}
function clearDataPathCache() {
    cachedDataPath = null;
}
function setDataRoot(newPath) {
    cachedDataPath = newPath;
    const configPath = getConfigFilePath();
    const config = { dataPath: newPath };
    require("fs").writeFileSync(configPath, JSON.stringify(config, null, 2), "utf-8");
}
function getDataPath(...segments) {
    const root = resolveDataRootSync();
    return path_1.default.join(root, ...segments);
}
function isPathSafe(targetPath) {
    try {
        const root = resolveDataRootSync();
        const resolved = path_1.default.resolve(targetPath);
        const resolvedRoot = path_1.default.resolve(root);
        return resolved.startsWith(resolvedRoot);
    }
    catch {
        return false;
    }
}
async function getConfig() {
    const defaultConfig = {
        dataPath: process.env.DATA_ROOT || "",
    };
    try {
        const configPath = getConfigFilePath();
        await (0, promises_1.access)(configPath);
        const content = await (0, promises_1.readFile)(configPath, "utf-8");
        const config = JSON.parse(content);
        return { ...defaultConfig, ...config };
    }
    catch {
        return defaultConfig;
    }
}
async function saveConfig(config) {
    const currentConfig = await getConfig();
    const newConfig = { ...currentConfig, ...config };
    const configPath = getConfigFilePath();
    await (0, promises_1.writeFile)(configPath, JSON.stringify(newConfig, null, 2), "utf-8");
}
//# sourceMappingURL=data-path.js.map