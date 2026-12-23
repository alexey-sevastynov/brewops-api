import * as crypto from "crypto";
import { getRequiredEnv } from "./infra/env-functions";
import { envKeys } from "../enums/infra/env-key";

const algorithm = "aes-256-gcm";
const keyLength = 32; // 256 bits
const ivLength = 12; // 96 bits — recommended for GCM
const authTagLength = 16; // 128 bits

function getEncryptionKey(): Buffer {
    const secret = getRequiredEnv(envKeys.encryptionSecret);

    if (!/^[0-9a-f]+$/i.test(secret)) {
        throw new Error("ENCRYPTION_SECRET must be a 64-character hex string");
    }

    const key = Buffer.from(secret, "hex");

    if (key.length !== keyLength) {
        throw new Error("ENCRYPTION_SECRET must decode to 32 bytes (64 hex characters)");
    }

    return key;
}

/**
 * Encrypts a plain-text string using AES-256-GCM.
 * Returns a hex string in the format: iv:authTag:ciphertext
 */
export function encrypt(text: string): string {
    const key = getEncryptionKey();

    const iv = crypto.randomBytes(ivLength);
    const cipher = crypto.createCipheriv(algorithm, key, iv);

    const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();

    return [iv.toString("hex"), tag.toString("hex"), encrypted.toString("hex")].join(":");
}

/**
 * Decrypts a string previously encrypted by `encrypt()`.
 * Returns the original plain-text string.
 */
export function decrypt(encryptedText: string): string {
    const key = getEncryptionKey();

    const parts = encryptedText.split(":");

    if (parts.length !== 3) {
        throw new Error("Invalid encrypted format");
    }

    const [ivHex, tagHex, dataHex] = parts;

    if (!ivHex || !tagHex || !dataHex || !parts.every((p) => /^[0-9a-f]+$/i.test(p))) {
        throw new Error("Invalid encrypted format");
    }

    const iv = Buffer.from(ivHex, "hex");
    const tag = Buffer.from(tagHex, "hex");
    const data = Buffer.from(dataHex, "hex");

    if (iv.length !== ivLength || tag.length !== authTagLength) {
        throw new Error("Invalid encrypted format");
    }

    const decipher = crypto.createDecipheriv(algorithm, key, iv);
    decipher.setAuthTag(tag);

    return decipher.update(data).toString("utf8") + decipher.final("utf8");
}

/**
 * Returns true if the string looks like an AES-256-GCM encrypted value (iv:tag:data).
 * Used to handle already-encrypted vs plain-text values gracefully.
 */
export function isEncrypted(value: string): boolean {
    const parts = value.split(":");
    return parts.length === 3 && parts.every((p) => /^[0-9a-f]+$/i.test(p));
}

/**
 * Decrypts a stored secret that may still be plain text (legacy values).
 * Returns undefined for empty input.
 */
export function decryptStoredSecret(raw?: string | null): string | undefined {
    if (!raw) return undefined;

    return isEncrypted(raw) ? decrypt(raw) : raw;
}
