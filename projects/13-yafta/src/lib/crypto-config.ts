function envInt(name: string, fallback: number) {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : fallback;
}

/**
 * Deliberately absurd password hashing parameters:
 * every single password costs 1 GiB of RAM and ~5 seconds of CPU.
 * On purpose. For fun. For "security".
 */
export const ARGON2_CONFIG = {
  /** 1 GiB expressed in KiB (argon2 memoryCost unit). */
  memoryKiB: envInt("YAFTA_ARGON2_MEMORY_KIB", 1_048_576),
  /** Passes over memory. Benchmarked: t=6 ≈ 4.7 s at 1 GiB on this box. */
  timeCost: envInt("YAFTA_ARGON2_TIME_COST", 6),
  parallelism: envInt("YAFTA_ARGON2_PARALLELISM", 1),
  /** Every auth request takes at least this long, no matter what. */
  minMs: envInt("YAFTA_AUTH_MIN_MS", 5_000),
};

export type CryptoReceipt = {
  kdf: "argon2id";
  memoryKiB: number;
  timeCost: number;
  parallelism: number;
  cipher: "ChaCha20-Poly1305";
  kdfMs: number;
  totalMs: number;
  queued: number;
};
