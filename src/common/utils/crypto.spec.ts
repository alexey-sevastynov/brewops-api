import { decrypt, encrypt, isEncrypted } from "./crypto";

const validKeyHex = "00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff";

describe("crypto (AES-256-GCM)", () => {
    const originalSecret = process.env.ENCRYPTION_SECRET;

    beforeEach(() => {
        process.env.ENCRYPTION_SECRET = validKeyHex;
    });

    afterAll(() => {
        process.env.ENCRYPTION_SECRET = originalSecret;
    });

    it("encrypts and decrypts a secret round-trip", () => {
        const plain = "privat24-super-secret-token";
        const cipher = encrypt(plain);

        expect(cipher).not.toBe(plain);
        expect(isEncrypted(cipher)).toBe(true);
        expect(decrypt(cipher)).toBe(plain);
    });

    it("produces different ciphertexts for the same plaintext (random IV)", () => {
        const first = encrypt("same-secret");
        const second = encrypt("same-secret");

        expect(first).not.toBe(second);
        expect(decrypt(first)).toBe("same-secret");
        expect(decrypt(second)).toBe("same-secret");
    });

    it("fails authentication when ciphertext is tampered with", () => {
        const [iv, tag, data] = encrypt("sensitive-data").split(":");
        const tamperedData = data.slice(0, -1) + (data.endsWith("a") ? "b" : "a");

        expect(() => decrypt(`${iv}:${tag}:${tamperedData}`)).toThrow();
    });

    it("rejects invalid encryption key length", () => {
        process.env.ENCRYPTION_SECRET = "abcd1234";

        expect(() => encrypt("secret")).toThrow("32 bytes");
        expect(() => decrypt("a".repeat(24) + ":" + "b".repeat(32) + ":cc")).toThrow("32 bytes");
    });

    it("rejects malformed encrypted format", () => {
        expect(() => decrypt("not-encrypted")).toThrow("Invalid encrypted format");
        expect(() => decrypt("aa:bb:cc")).toThrow("Invalid encrypted format");
    });
});
