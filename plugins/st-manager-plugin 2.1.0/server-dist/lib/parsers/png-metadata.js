"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractCharacterData = extractCharacterData;
exports.hasCharacterData = hasCharacterData;
const promises_1 = require("fs/promises");
/**
 * Extract character card data from a SillyTavern PNG character card.
 * The data is stored in a tEXt chunk with keyword "chara" as base64-encoded JSON.
 */
async function extractCharacterData(pngPath) {
    const buffer = await (0, promises_1.readFile)(pngPath);
    const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    if (buffer.length < 8 || !buffer.subarray(0, 8).equals(pngSignature)) {
        throw new Error("Not a valid PNG file");
    }
    let offset = 8;
    while (offset < buffer.length) {
        if (offset + 8 > buffer.length)
            break;
        const length = buffer.readUInt32BE(offset);
        const type = buffer.subarray(offset + 4, offset + 8).toString("ascii");
        if (type === "tEXt") {
            const data = buffer.subarray(offset + 8, offset + 8 + length);
            const nullIndex = data.indexOf(0);
            if (nullIndex === -1) {
                offset += 12 + length;
                continue;
            }
            const keyword = data.subarray(0, nullIndex).toString("ascii");
            const text = data.subarray(nullIndex + 1).toString("ascii");
            if (keyword === "chara") {
                try {
                    const json = Buffer.from(text, "base64").toString("utf-8");
                    return JSON.parse(json);
                }
                catch (e) {
                    console.error("Failed to parse character data:", e);
                    return null;
                }
            }
        }
        offset += 12 + length;
        if (type === "IEND")
            break;
    }
    return null;
}
async function hasCharacterData(pngPath) {
    try {
        const { createReadStream } = await Promise.resolve().then(() => __importStar(require("fs")));
        return new Promise((resolve) => {
            const chunks = [];
            const stream = createReadStream(pngPath, { start: 0, end: 102400 });
            stream.on("data", (chunk) => chunks.push(chunk));
            stream.on("end", () => {
                const buffer = Buffer.concat(chunks);
                resolve(buffer.includes(Buffer.from("chara\0")));
            });
            stream.on("error", () => resolve(false));
        });
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=png-metadata.js.map