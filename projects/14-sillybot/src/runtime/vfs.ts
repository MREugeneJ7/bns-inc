// In-memory Virtual File System rooted at /workspace and a separate per-run
// file descriptor table implementing the Linux x86-64 ABI subset required by
// sillyc-stage5 imports and the Stage 4/5 File class.

export const VFS_ROOT = "/workspace";
export const AT_FDCWD = -100;
export const VFS_DEV_ID = 1n;

// Linux x86-64 negative errno codes
export const ENOENT = -2;
export const EBADF = -9;
export const EEXIST = -17;
export const ENOTDIR = -20;
export const EISDIR = -21;
export const EINVAL = -22;
export const ENOSYS = -38;

// Linux x86-64 open(2) / openat(2) flags
export const O_ACCMODE = 0x3;
export const O_RDONLY = 0x0;
export const O_WRONLY = 0x1;
export const O_RDWR = 0x2;
export const O_CREAT = 0x40;
export const O_EXCL = 0x80;
export const O_TRUNC = 0x200;
export const O_APPEND = 0x400;
export const O_NONBLOCK = 0x800;
export const O_DIRECTORY = 0x10000;
export const O_CLOEXEC = 0x80000;

// lseek(2) whence values
export const SEEK_SET = 0;
export const SEEK_CUR = 1;
export const SEEK_END = 2;

// File type bits in st_mode (Linux x86-64)
export const S_IFREG = 0o100000;
export const S_IFDIR = 0o040000;
export const STAT_STRUCT_SIZE = 144;

export interface VfsEntry {
  kind: "file" | "dir";
  ino: number;
  data: Uint8Array;
  mode: number;
  mtimeSec: number;
}

export interface VfsFileSnapshot {
  /** Normalized path relative to /workspace (e.g. "demo.silly" or "sub/a.silly"). */
  path: string;
  data: Uint8Array;
  ino?: number;
}

export type PathResult =
  | { ok: true; path: string; trailingSlash: boolean }
  | { ok: false; errno: number };

/**
 * Resolves a raw path against `baseDir` (default `/workspace`), normalizing `.`
 * and `..` and strictly preventing escapes outside `/workspace`.
 */
export function resolveVfsPath(raw: string, baseDir: string = VFS_ROOT): PathResult {
  if (raw.length === 0) return { ok: false, errno: ENOENT };
  if (raw.includes("\0")) return { ok: false, errno: EINVAL };
  if (raw.length > 4095) return { ok: false, errno: EINVAL };

  const trailingSlash = raw.length > 1 && raw.endsWith("/");
  const combined = raw.startsWith("/") ? raw : `${baseDir}/${raw}`;
  const parts = combined.split("/");
  const stack: string[] = [];

  for (const part of parts) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (stack.length === 0) return { ok: false, errno: ENOENT };
      stack.pop();
    } else {
      stack.push(part);
    }
  }

  const normalized = "/" + stack.join("/");
  if (normalized !== VFS_ROOT && !normalized.startsWith(VFS_ROOT + "/")) {
    return { ok: false, errno: ENOENT };
  }
  return { ok: true, path: normalized, trailingSlash };
}

/** Converts a canonical `/workspace/...` path to a relative path (e.g. `"sub/a.silly"`). */
export function toRelativeVfsPath(absPath: string): string {
  if (absPath === VFS_ROOT) return "";
  return absPath.startsWith(VFS_ROOT + "/") ? absPath.slice(VFS_ROOT.length + 1) : absPath;
}

function parentDir(absPath: string): string {
  if (absPath === VFS_ROOT) return VFS_ROOT;
  const idx = absPath.lastIndexOf("/");
  return idx <= 0 ? "/" : absPath.slice(0, idx);
}

/** Encodes a Linux x86-64 `struct stat` (144 bytes, little-endian). */
export function encodeLinuxStat(entry: VfsEntry): Uint8Array {
  const buf = new Uint8Array(STAT_STRUCT_SIZE);
  const dv = new DataView(buf.buffer);
  const size = entry.kind === "file" ? entry.data.length : 0;
  const blocks = Math.ceil(size / 512);
  const mode = (entry.kind === "dir" ? S_IFDIR : S_IFREG) | (entry.mode & 0o777);
  const nlink = entry.kind === "dir" ? 2n : 1n;
  const mtime = BigInt(entry.mtimeSec);

  dv.setBigUint64(0, VFS_DEV_ID, true);          // st_dev
  dv.setBigUint64(8, BigInt(entry.ino), true);   // st_ino
  dv.setBigUint64(16, nlink, true);              // st_nlink
  dv.setUint32(24, mode, true);                  // st_mode
  dv.setUint32(28, 1000, true);                  // st_uid
  dv.setUint32(32, 1000, true);                  // st_gid
  // offset 36: 4 bytes padding
  dv.setBigUint64(40, 0n, true);                 // st_rdev
  dv.setBigInt64(48, BigInt(size), true);        // st_size
  dv.setBigInt64(56, 4096n, true);               // st_blksize
  dv.setBigInt64(64, BigInt(blocks), true);      // st_blocks
  dv.setBigInt64(72, mtime, true);               // st_atim.tv_sec
  dv.setBigInt64(80, 0n, true);                  // st_atim.tv_nsec
  dv.setBigInt64(88, mtime, true);               // st_mtim.tv_sec
  dv.setBigInt64(96, 0n, true);                  // st_mtim.tv_nsec
  dv.setBigInt64(104, mtime, true);              // st_ctim.tv_sec
  dv.setBigInt64(112, 0n, true);                 // st_ctim.tv_nsec
  // offsets 120..143: __glibc_reserved[3] (zeros)
  return buf;
}

/**
 * Persistent (in-session) file storage. Independent from open file descriptors.
 */
export class VfsStore {
  private entries = new Map<string, VfsEntry>();
  private nextIno = 2;

  constructor(initial: VfsFileSnapshot[] = []) {
    const now = Math.floor(Date.now() / 1000);
    this.entries.set(VFS_ROOT, { kind: "dir", ino: 1, data: new Uint8Array(0), mode: 0o700, mtimeSec: now });

    // Advance nextIno past any preserved inodes so new files never collide.
    for (const f of initial) {
      if (typeof f.ino === "number" && f.ino >= this.nextIno) {
        this.nextIno = f.ino + 1;
      }
    }
    for (const f of initial) {
      this.putFile(f.path, f.data, f.ino);
    }
  }

  private allocIno(): number {
    return this.nextIno++;
  }

  private ensureParentDirs(absPath: string): number {
    const rel = toRelativeVfsPath(absPath);
    if (!rel) return 0;
    const parts = rel.split("/");
    let cur = VFS_ROOT;
    const now = Math.floor(Date.now() / 1000);
    for (let i = 0; i < parts.length - 1; i++) {
      cur = `${cur}/${parts[i]}`;
      const existing = this.entries.get(cur);
      if (existing) {
        if (existing.kind !== "dir") return ENOTDIR;
      } else {
        this.entries.set(cur, { kind: "dir", ino: this.allocIno(), data: new Uint8Array(0), mode: 0o700, mtimeSec: now });
      }
    }
    return 0;
  }

  /**
   * Validates that every ancestor directory of `absPath` exists and is a directory.
   * Returns 0 on success, ENOENT if missing, or ENOTDIR if a file blocks traversal.
   */
  checkAncestors(absPath: string): number {
    const rel = toRelativeVfsPath(absPath);
    if (!rel) return 0;
    const parts = rel.split("/");
    let cur = VFS_ROOT;
    for (let i = 0; i < parts.length - 1; i++) {
      cur = `${cur}/${parts[i]}`;
      const existing = this.entries.get(cur);
      if (!existing) return ENOENT;
      if (existing.kind !== "dir") return ENOTDIR;
    }
    return 0;
  }

  get(absPath: string): VfsEntry | undefined {
    return this.entries.get(absPath);
  }

  /** UI/host helper: creates or replaces a regular file, creating intermediate dirs. */
  putFile(rawPath: string, data: Uint8Array, preserveIno?: number): { ok: true; path: string; entry: VfsEntry } | { ok: false; errno: number } {
    const resolved = resolveVfsPath(rawPath, VFS_ROOT);
    if (!resolved.ok) return resolved;
    if (resolved.path === VFS_ROOT || resolved.trailingSlash) return { ok: false, errno: EISDIR };

    const parentErr = this.ensureParentDirs(resolved.path);
    if (parentErr !== 0) return { ok: false, errno: parentErr };

    const existing = this.entries.get(resolved.path);
    if (existing && existing.kind === "dir") return { ok: false, errno: EISDIR };

    const now = Math.floor(Date.now() / 1000);
    if (existing) {
      existing.data = data.slice();
      existing.mtimeSec = now;
      return { ok: true, path: resolved.path, entry: existing };
    }
    const ino = typeof preserveIno === "number" && preserveIno >= 2 ? preserveIno : this.allocIno();
    if (ino >= this.nextIno) this.nextIno = ino + 1;
    const entry: VfsEntry = { kind: "file", ino, data: data.slice(), mode: 0o600, mtimeSec: now };
    this.entries.set(resolved.path, entry);
    return { ok: true, path: resolved.path, entry };
  }

  /** Creates a new regular file strictly requiring its parent directory to exist. */
  createFile(absPath: string, mode = 0o600): VfsEntry | number {
    const anc = this.checkAncestors(absPath);
    if (anc !== 0) return anc;
    const parent = this.entries.get(parentDir(absPath));
    if (!parent || parent.kind !== "dir") return ENOENT;
    if (this.entries.has(absPath)) return EEXIST;
    const entry: VfsEntry = {
      kind: "file",
      ino: this.allocIno(),
      data: new Uint8Array(0),
      mode: mode & 0o777,
      mtimeSec: Math.floor(Date.now() / 1000),
    };
    this.entries.set(absPath, entry);
    return entry;
  }

  deleteFile(rawPath: string): number {
    const resolved = resolveVfsPath(rawPath, VFS_ROOT);
    if (!resolved.ok) return resolved.errno;
    const entry = this.entries.get(resolved.path);
    if (!entry) return ENOENT;
    if (entry.kind === "dir") return EISDIR;
    this.entries.delete(resolved.path);
    return 0;
  }

  /** Returns a sorted snapshot of all regular files (cloning byte buffers). */
  snapshot(): VfsFileSnapshot[] {
    const out: VfsFileSnapshot[] = [];
    for (const [absPath, entry] of this.entries) {
      if (entry.kind === "file") {
        out.push({ path: toRelativeVfsPath(absPath), data: entry.data.slice(), ino: entry.ino });
      }
    }
    out.sort((a, b) => a.path.localeCompare(b.path));
    return out;
  }
}

interface OpenFd {
  path: string;
  entry: VfsEntry;
  flags: number;
  offset: number;
  readable: boolean;
  writable: boolean;
  append: boolean;
}

/**
 * Per-emulation file descriptor table. FDs 0, 1, 2 are reserved for stdio and
 * handled by the syscall host. Call `closeAll()` at the end of each emulation.
 */
export class FdTable {
  private fds = new Map<number, OpenFd>();
  private nextFd = 3;

  constructor(private readonly store: VfsStore) {}

  private resolveBase(dirfd: number, rawPath: string): { ok: true; base: string } | { ok: false; errno: number } {
    if (rawPath.startsWith("/")) return { ok: true, base: VFS_ROOT };
    if (dirfd === AT_FDCWD) return { ok: true, base: VFS_ROOT };
    const open = this.fds.get(dirfd);
    if (!open) return { ok: false, errno: EBADF };
    if (open.entry.kind !== "dir") return { ok: false, errno: ENOTDIR };
    return { ok: true, base: open.path };
  }

  openat(dirfd: number, rawPath: string, flags: number, mode = 0o600): number {
    const acc = flags & O_ACCMODE;
    if (acc !== O_RDONLY && acc !== O_WRONLY && acc !== O_RDWR) return EINVAL;

    const baseRes = this.resolveBase(dirfd, rawPath);
    if (!baseRes.ok) return baseRes.errno;

    const resolved = resolveVfsPath(rawPath, baseRes.base);
    if (!resolved.ok) return resolved.errno;

    const anc = this.store.checkAncestors(resolved.path);
    if (anc !== 0) return anc;

    const wantCreate = (flags & O_CREAT) !== 0;
    const wantExcl = (flags & O_EXCL) !== 0;
    const wantTrunc = (flags & O_TRUNC) !== 0;
    const wantAppend = (flags & O_APPEND) !== 0;
    const wantDir = (flags & O_DIRECTORY) !== 0;
    const readable = acc === O_RDONLY || acc === O_RDWR;
    const writable = acc === O_WRONLY || acc === O_RDWR;

    let entry = this.store.get(resolved.path);

    if (entry) {
      if (wantCreate && wantExcl) return EEXIST;
      if (entry.kind === "dir") {
        if (writable || wantTrunc) return EISDIR;
      } else {
        if (wantDir || resolved.trailingSlash) return ENOTDIR;
        if (wantTrunc && writable) {
          entry.data = new Uint8Array(0);
          entry.mtimeSec = Math.floor(Date.now() / 1000);
        }
      }
    } else {
      if (!wantCreate) return ENOENT;
      if (wantDir || resolved.trailingSlash) return EISDIR;
      const created = this.store.createFile(resolved.path, mode);
      if (typeof created === "number") return created;
      entry = created;
    }

    const fd = this.nextFd++;
    this.fds.set(fd, {
      path: resolved.path,
      entry,
      flags,
      offset: 0,
      readable,
      writable,
      append: wantAppend,
    });
    return fd;
  }

  read(fd: number, count: number): Uint8Array | number {
    if (count < 0) return EINVAL;
    const open = this.fds.get(fd);
    if (!open) return EBADF;
    if (open.entry.kind === "dir") return EISDIR;
    if (!open.readable) return EBADF;
    if (count === 0 || open.offset >= open.entry.data.length) return new Uint8Array(0);
    const end = Math.min(open.entry.data.length, open.offset + count);
    const slice = open.entry.data.slice(open.offset, end);
    open.offset = end;
    return slice;
  }

  write(fd: number, bytes: Uint8Array): number {
    const open = this.fds.get(fd);
    if (!open) return EBADF;
    if (open.entry.kind === "dir") return EISDIR;
    if (!open.writable) return EBADF;

    const start = open.append ? open.entry.data.length : open.offset;
    const end = start + bytes.length;
    if (end > open.entry.data.length) {
      const grown = new Uint8Array(end);
      grown.set(open.entry.data, 0);
      open.entry.data = grown;
    }
    open.entry.data.set(bytes, start);
    open.offset = end;
    open.entry.mtimeSec = Math.floor(Date.now() / 1000);
    return bytes.length;
  }

  lseek(fd: number, offset: bigint, whence: number): bigint {
    const open = this.fds.get(fd);
    if (!open) return BigInt(EBADF);
    let target: bigint;
    if (whence === SEEK_SET) target = offset;
    else if (whence === SEEK_CUR) target = BigInt(open.offset) + offset;
    else if (whence === SEEK_END) target = BigInt(open.entry.data.length) + offset;
    else return BigInt(EINVAL);

    if (target < 0n || target > BigInt(Number.MAX_SAFE_INTEGER)) return BigInt(EINVAL);
    open.offset = Number(target);
    return target;
  }

  fstat(fd: number): Uint8Array | number {
    const open = this.fds.get(fd);
    if (!open) return EBADF;
    return encodeLinuxStat(open.entry);
  }

  close(fd: number): number {
    if (!this.fds.has(fd)) return EBADF;
    this.fds.delete(fd);
    return 0;
  }

  openCount(): number {
    return this.fds.size;
  }

  closeAll(): void {
    this.fds.clear();
  }
}
