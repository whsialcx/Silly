"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createFileBackup = createFileBackup;
exports.createDirBackup = createDirBackup;
const promises_1 = require("fs/promises");
const path_1 = __importDefault(require("path"));
const data_path_1 = require("./data-path");
const BACKUP_DIR = "_manager_backups";
function getTimestamp() {
    return new Date().toISOString().replace(/[:.]/g, "-").replace("T", "_").slice(0, 19);
}
async function createFileBackup(relativePath) {
    const dataRoot = (0, data_path_1.getDataPath)();
    const sourcePath = path_1.default.join(dataRoot, relativePath);
    const backupDir = path_1.default.join(dataRoot, BACKUP_DIR);
    await (0, promises_1.mkdir)(backupDir, { recursive: true });
    const timestamp = getTimestamp();
    const ext = path_1.default.extname(relativePath);
    const base = path_1.default.basename(relativePath, ext);
    const backupName = `${base}_${timestamp}${ext}`;
    const backupPath = path_1.default.join(backupDir, backupName);
    await (0, promises_1.copyFile)(sourcePath, backupPath);
    return backupPath;
}
async function createDirBackup(relativePath) {
    const dataRoot = (0, data_path_1.getDataPath)();
    const sourcePath = path_1.default.join(dataRoot, relativePath);
    const backupDir = path_1.default.join(dataRoot, BACKUP_DIR);
    await (0, promises_1.mkdir)(backupDir, { recursive: true });
    const timestamp = getTimestamp();
    const dirName = path_1.default.basename(relativePath);
    const backupName = `${dirName}_${timestamp}`;
    const backupPath = path_1.default.join(backupDir, backupName);
    await (0, promises_1.cp)(sourcePath, backupPath, { recursive: true });
    return backupPath;
}
//# sourceMappingURL=backup.js.map