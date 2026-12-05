import * as argon2 from "argon2";
import { ARGON2_CONFIG, type CryptoReceipt } from "./crypto-config";
import { open, seal, subKey } from "./crypto";

/*
 * Only one 1 GiB Argon2id derivation runs at a time, so a burst of logins
 * queues up politely instead of eating all the RAM on the box.
 */
let queueTail: Promise<unknown> = Promise.resolve();
let inFlight = 0;

function exclusive<T>(task: () => Promise<T>): Promise<T> {
  inFlight += 1;
  const run = queueTail.then(task, task);
  queueTail = run.then(
    () => undefined,
    () => undefined,
  );
  return run.finally(() => {
    inFlight -= 1;
  });
}

export function cryptoQueueDepth() {
  return inFlight;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function argonHash(password: string) {
  const options: argon2.HashOptions = {
    type: argon2.argon2id,
    memoryCost: ARGON2_CONFIG.memoryKiB,
    timeCost: ARGON2_CONFIG.timeCost,
    parallelism: ARGON2_CONFIG.parallelism,
  };
  try {
    return await argon2.hash(password, options);
  } catch (error) {
    if (!/memory|alloc/i.test(String(error))) throw error;
    console.warn(
      "[yafta] Could not allocate the absurd amount of RAM for argon2id, retrying with 256 MiB.",
    );
    return argon2.hash(password, {
      ...options,
      memoryCost: 262_144,
      timeCost: ARGON2_CONFIG.timeCost * 2,
    });
  }
}

function receiptFor(
  phc: string | null,
  kdfMs: number,
  totalMs: number,
  queued: number,
): CryptoReceipt {
  const match = phc?.match(/m=(\d+),t=(\d+),p=(\d+)/);
  return {
    kdf: "argon2id",
    memoryKiB: match ? Number(match[1]) : ARGON2_CONFIG.memoryKiB,
    timeCost: match ? Number(match[2]) : ARGON2_CONFIG.timeCost,
    parallelism: match ? Number(match[3]) : ARGON2_CONFIG.parallelism,
    cipher: "ChaCha20-Poly1305",
    kdfMs,
    totalMs,
    queued,
  };
}

async function padTo(started: number) {
  const wait = ARGON2_CONFIG.minMs - (Date.now() - started);
  if (wait > 0) await sleep(wait);
}

/** Binds a sealed hash to its owner so blobs cannot be swapped between users. */
const passwordAad = (username: string) => `yafta:password:${username}`;

/**
 * password ──Argon2id(1 GiB, t=6)──▶ PHC hash ──ChaCha20-Poly1305(server key)──▶ DB
 */
export async function hashPassword(password: string, username: string) {
  const started = Date.now();
  const queued = inFlight;
  const { phc, kdfMs } = await exclusive(async () => {
    const t0 = Date.now();
    const digest = await argonHash(password);
    return { phc: digest, kdfMs: Date.now() - t0 };
  });
  const sealed = seal(await subKey("password"), phc, passwordAad(username));
  await padTo(started);
  return { sealed, receipt: receiptFor(phc, kdfMs, Date.now() - started, queued) };
}

export async function verifyPassword(
  sealed: string | null,
  password: string,
  username: string,
) {
  const started = Date.now();
  const queued = inFlight;
  const phc = sealed ? open(await subKey("password"), sealed, passwordAad(username)) : null;
  const { ok, kdfMs } = await exclusive(async () => {
    const t0 = Date.now();
    let valid = false;
    if (phc) {
      valid = await argon2.verify(phc, password).catch(() => false);
    } else {
      // Unknown user: burn exactly the same 1 GiB / 5 s so timing reveals nothing.
      await argonHash(password);
    }
    return { ok: valid, kdfMs: Date.now() - t0 };
  });
  await padTo(started);
  return { ok, receipt: receiptFor(phc, kdfMs, Date.now() - started, queued) };
}
