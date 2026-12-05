import {
  createCipheriv,
  createDecipheriv,
  createHash,
  hkdfSync,
  randomBytes,
} from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { appSecrets } from "../db/schema";

/** IETF ChaCha20-Poly1305 (RFC 8439): 256-bit key, 96-bit nonce, 128-bit tag. */
export const CIPHER = "chacha20-poly1305";
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const TOKEN_PREFIX = "v1.";

/* ------------------------------- key management ------------------------------ */

let masterKeyPromise: Promise<Buffer> | null = null;

async function loadMasterKey(): Promise<Buffer> {
  const fromEnv = process.env.YAFTA_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 32) {
    return createHash("sha256").update(fromEnv).digest();
  }

  // Fallback: a random 256-bit key generated once and persisted.
  const read = async () => {
    const found = await db
      .select()
      .from(appSecrets)
      .where(eq(appSecrets.name, "master_key"))
      .limit(1);
    return found[0]?.value ?? null;
  };
  let value = await read();
  if (!value) {
    await db
      .insert(appSecrets)
      .values({ name: "master_key", value: randomBytes(32).toString("base64url") })
      .onConflictDoNothing();
    value = await read();
  }
  if (!value) throw new Error("Could not initialise the yafta master key");
  return Buffer.from(value, "base64url");
}

function masterKey() {
  if (!masterKeyPromise) {
    masterKeyPromise = loadMasterKey().catch((error) => {
      masterKeyPromise = null;
      throw error;
    });
  }
  return masterKeyPromise;
}

const subKeys = new Map<string, Promise<Buffer>>();

/** Domain-separated 256-bit keys derived with HKDF-SHA256. */
export function subKey(purpose: "session" | "password") {
  let existing = subKeys.get(purpose);
  if (!existing) {
    existing = masterKey().then((master) =>
      Buffer.from(
        hkdfSync(
          "sha256",
          master,
          Buffer.from("yafta/hkdf-salt/v1"),
          Buffer.from(`yafta/${purpose}/v1`),
          32,
        ),
      ),
    );
    existing.catch(() => subKeys.delete(purpose));
    subKeys.set(purpose, existing);
  }
  return existing;
}

/* ---------------------------- ChaCha20-Poly1305 ---------------------------- */

export function seal(key: Buffer, plaintext: string, aad: string) {
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv(CIPHER, key, nonce, { authTagLength: TAG_BYTES });
  cipher.setAAD(Buffer.from(aad, "utf8"), {
    plaintextLength: Buffer.byteLength(plaintext),
  });
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return TOKEN_PREFIX + Buffer.concat([nonce, body, cipher.getAuthTag()]).toString("base64url");
}

export function open(key: Buffer, token: string, aad: string): string | null {
  if (!token.startsWith(TOKEN_PREFIX)) return null;
  const raw = Buffer.from(token.slice(TOKEN_PREFIX.length), "base64url");
  if (raw.length < NONCE_BYTES + TAG_BYTES) return null;
  const nonce = raw.subarray(0, NONCE_BYTES);
  const tag = raw.subarray(raw.length - TAG_BYTES);
  const body = raw.subarray(NONCE_BYTES, raw.length - TAG_BYTES);
  try {
    const decipher = createDecipheriv(CIPHER, key, nonce, { authTagLength: TAG_BYTES });
    decipher.setAAD(Buffer.from(aad, "utf8"), { plaintextLength: body.length });
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/* Session handling moved to src/lib/oauth.ts (RFC-6749-style bearer tokens). */
