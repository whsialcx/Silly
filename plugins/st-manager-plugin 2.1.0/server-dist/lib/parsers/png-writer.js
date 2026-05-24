"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.writeCharacterData = writeCharacterData;
exports.injectCharacterDataIntoPng = injectCharacterDataIntoPng;
const promises_1 = require("fs/promises");
/**
 * Update the character card JSON data inside a PNG file's tEXt chunk.
 */
async function writeCharacterData(pngPath, cardData) {
    const buffer = await (0, promises_1.readFile)(pngPath);
    const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    if (buffer.length < 8 || !buffer.subarray(0, 8).equals(pngSignature)) {
        throw new Error("Not a valid PNG file");
    }
    const jsonString = JSON.stringify(cardData);
    const base64Data = Buffer.from(jsonString, "utf-8").toString("base64");
    const keyword = Buffer.from("chara", "ascii");
    const nullByte = Buffer.from([0]);
    const textData = Buffer.from(base64Data, "ascii");
    const chunkData = Buffer.concat([keyword, nullByte, textData]);
    const chunkLength = Buffer.alloc(4);
    chunkLength.writeUInt32BE(chunkData.length, 0);
    const chunkType = Buffer.from("tEXt", "ascii");
    const crcInput = Buffer.concat([chunkType, chunkData]);
    const crc = crc32(crcInput);
    const crcBuffer = Buffer.alloc(4);
    crcBuffer.writeUInt32BE(crc, 0);
    const newChunk = Buffer.concat([chunkLength, chunkType, chunkData, crcBuffer]);
    const chunks = [];
    let offset = 8;
    let charaReplaced = false;
    while (offset < buffer.length) {
        if (offset + 8 > buffer.length)
            break;
        const length = buffer.readUInt32BE(offset);
        const type = buffer.subarray(offset + 4, offset + 8).toString("ascii");
        const chunkEnd = offset + 12 + length;
        if (chunkEnd > buffer.length)
            break;
        if (type === "tEXt") {
            const data = buffer.subarray(offset + 8, offset + 8 + length);
            const nullIndex = data.indexOf(0);
            if (nullIndex !== -1) {
                const kw = data.subarray(0, nullIndex).toString("ascii");
                if (kw === "chara") {
                    chunks.push(newChunk);
                    charaReplaced = true;
                    offset = chunkEnd;
                    continue;
                }
            }
        }
        if (type === "IEND" && !charaReplaced) {
            chunks.push(newChunk);
            charaReplaced = true;
        }
        chunks.push(buffer.subarray(offset, chunkEnd));
        offset = chunkEnd;
        if (type === "IEND")
            break;
    }
    const result = Buffer.concat([pngSignature, ...chunks]);
    await (0, promises_1.writeFile)(pngPath, result);
}
function crc32(buf) {
    const table = new Array(256);
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let j = 0; j < 8; j++) {
            if (c & 1) {
                c = 0xedb88320 ^ (c >>> 1);
            }
            else {
                c = c >>> 1;
            }
        }
        table[i] = c;
    }
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
        crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
}
/**
 * Inject character card JSON data into a PNG buffer as a tEXt chunk.
 * Replaces any existing "chara" tEXt chunk, or inserts one before IEND.
 * Returns the new PNG buffer.
 */
function injectCharacterDataIntoPng(pngBuffer, cardData) {
    const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    if (pngBuffer.length < 8 || !pngBuffer.subarray(0, 8).equals(pngSignature)) {
        throw new Error("Not a valid PNG file");
    }
    const jsonString = JSON.stringify(cardData);
    const base64Data = Buffer.from(jsonString, "utf-8").toString("base64");
    const keyword = Buffer.from("chara", "ascii");
    const nullByte = Buffer.from([0]);
    const textData = Buffer.from(base64Data, "ascii");
    const chunkData = Buffer.concat([keyword, nullByte, textData]);
    const chunkLength = Buffer.alloc(4);
    chunkLength.writeUInt32BE(chunkData.length, 0);
    const chunkType = Buffer.from("tEXt", "ascii");
    const crcInput = Buffer.concat([chunkType, chunkData]);
    const crc = crc32(crcInput);
    const crcBuffer = Buffer.alloc(4);
    crcBuffer.writeUInt32BE(crc, 0);
    const newChunk = Buffer.concat([chunkLength, chunkType, chunkData, crcBuffer]);
    const chunks = [];
    let offset = 8;
    let charaInserted = false;
    while (offset < pngBuffer.length) {
        if (offset + 8 > pngBuffer.length)
            break;
        const length = pngBuffer.readUInt32BE(offset);
        const type = pngBuffer.subarray(offset + 4, offset + 8).toString("ascii");
        const chunkEnd = offset + 12 + length;
        if (chunkEnd > pngBuffer.length)
            break;
        // Skip existing chara tEXt chunk
        if (type === "tEXt") {
            const data = pngBuffer.subarray(offset + 8, offset + 8 + length);
            const nullIndex = data.indexOf(0);
            if (nullIndex !== -1) {
                const kw = data.subarray(0, nullIndex).toString("ascii");
                if (kw === "chara") {
                    offset = chunkEnd;
                    continue;
                }
            }
        }
        // Insert new chara chunk before IEND
        if (type === "IEND" && !charaInserted) {
            chunks.push(newChunk);
            charaInserted = true;
        }
        chunks.push(pngBuffer.subarray(offset, chunkEnd));
        offset = chunkEnd;
        if (type === "IEND")
            break;
    }
    return Buffer.concat([pngSignature, ...chunks]);
}
//# sourceMappingURL=png-writer.js.map