import "server-only";

import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

const PREFIX = "enc:v1:";
const KEY_LEN = 32;

export class TokenCrypto {
  private static keyCache: Buffer | null | undefined;

  private static key(): Buffer | null {
    if (this.keyCache !== undefined) return this.keyCache;
    const secret = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
    if (!secret) {
      this.keyCache = null;
      return null;
    }
    this.keyCache = scryptSync(secret, "discord-self-bot-tokens", KEY_LEN);
    return this.keyCache;
  }

  static isEncrypted(value: string) {
    return value.startsWith(PREFIX);
  }

  /** Encrypt when TOKEN_ENCRYPTION_KEY set; otherwise store plaintext (dev). */
  static seal(plain: string): string {
    const trimmed = plain.trim();
    if (!trimmed) return trimmed;
    const key = this.key();
    if (!key) return trimmed;
    if (this.isEncrypted(trimmed)) return trimmed;

    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const ciphertext = Buffer.concat([
      cipher.update(trimmed, "utf8"),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return (
      PREFIX +
      Buffer.concat([iv, tag, ciphertext]).toString("base64url")
    );
  }

  /** Decrypt sealed values; pass through legacy plaintext. */
  static open(value: string | null | undefined): string {
    if (!value) return "";
    if (!this.isEncrypted(value)) return value;

    const key = this.key();
    if (!key) {
      throw new Error("TOKEN_ENCRYPTION_KEY required to decrypt sealed token");
    }

    const raw = Buffer.from(value.slice(PREFIX.length), "base64url");
    if (raw.length < 28) throw new Error("Invalid sealed token");
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");
  }

  static mask(value: string | null | undefined): string | null {
    if (value == null) return null;
    try {
      const plain = this.isEncrypted(value) ? this.open(value) : value;
      if (!plain) return null;
      if (plain.length <= 4) return "••••";
      return `••••${plain.slice(-4)}`;
    } catch {
      return "••••";
    }
  }
}
