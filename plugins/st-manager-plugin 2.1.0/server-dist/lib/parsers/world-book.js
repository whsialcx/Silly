"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseWorldBook = parseWorldBook;
exports.saveWorldBook = saveWorldBook;
exports.updateWorldBookEntry = updateWorldBookEntry;
exports.deleteWorldBookEntry = deleteWorldBookEntry;
exports.getWorldBookEntryCount = getWorldBookEntryCount;
const promises_1 = require("fs/promises");
async function parseWorldBook(filePath) {
    const content = await (0, promises_1.readFile)(filePath, "utf-8");
    return JSON.parse(content);
}
async function saveWorldBook(filePath, worldBook) {
    const content = JSON.stringify(worldBook, null, 2);
    await (0, promises_1.writeFile)(filePath, content, "utf-8");
}
async function updateWorldBookEntry(filePath, uid, updates) {
    const worldBook = await parseWorldBook(filePath);
    for (const key of Object.keys(worldBook.entries)) {
        if (worldBook.entries[key].uid === uid) {
            worldBook.entries[key] = { ...worldBook.entries[key], ...updates };
            break;
        }
    }
    await saveWorldBook(filePath, worldBook);
    return worldBook;
}
async function deleteWorldBookEntry(filePath, uid) {
    const worldBook = await parseWorldBook(filePath);
    for (const key of Object.keys(worldBook.entries)) {
        if (worldBook.entries[key].uid === uid) {
            delete worldBook.entries[key];
            break;
        }
    }
    await saveWorldBook(filePath, worldBook);
    return worldBook;
}
async function getWorldBookEntryCount(filePath) {
    try {
        const worldBook = await parseWorldBook(filePath);
        return Object.keys(worldBook.entries).length;
    }
    catch {
        return 0;
    }
}
//# sourceMappingURL=world-book.js.map