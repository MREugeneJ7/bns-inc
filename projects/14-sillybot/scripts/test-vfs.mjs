import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

const b = spawnSync(
  "node_modules/.bin/esbuild",
  [
    "src/runtime/vfs.ts",
    "--bundle",
    "--format=esm",
    "--platform=node",
    "--outfile=/tmp/vfs-test-bundle.mjs",
    "--log-level=warning",
  ],
  { stdio: "inherit" },
);
assert.equal(b.status, 0, "esbuild failed for vfs.ts");

const vfs = await import("/tmp/vfs-test-bundle.mjs");
const {
  VFS_ROOT,
  AT_FDCWD,
  ENOENT,
  EBADF,
  EEXIST,
  ENOTDIR,
  EISDIR,
  EINVAL,
  O_RDONLY,
  O_WRONLY,
  O_RDWR,
  O_CREAT,
  O_EXCL,
  O_TRUNC,
  O_APPEND,
  O_DIRECTORY,
  SEEK_SET,
  SEEK_CUR,
  SEEK_END,
  S_IFREG,
  S_IFDIR,
  STAT_STRUCT_SIZE,
  resolveVfsPath,
  encodeLinuxStat,
  VfsStore,
  FdTable,
} = vfs;

const enc = (s) => new TextEncoder().encode(s);
const dec = (b) => new TextDecoder().decode(b);
let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS  ${name}`);
}

test("resolveVfsPath: relative, dot, dotdot inside root", () => {
  assert.deepEqual(resolveVfsPath("demo.silly"), { ok: true, path: "/workspace/demo.silly", trailingSlash: false });
  assert.deepEqual(resolveVfsPath("./demo.silly"), { ok: true, path: "/workspace/demo.silly", trailingSlash: false });
  assert.deepEqual(resolveVfsPath("sub/../demo.silly"), { ok: true, path: "/workspace/demo.silly", trailingSlash: false });
  assert.deepEqual(resolveVfsPath("sub/./a.silly"), { ok: true, path: "/workspace/sub/a.silly", trailingSlash: false });
  assert.deepEqual(resolveVfsPath("/workspace/demo.silly"), { ok: true, path: "/workspace/demo.silly", trailingSlash: false });
  assert.deepEqual(resolveVfsPath("/workspace"), { ok: true, path: "/workspace", trailingSlash: false });
  assert.deepEqual(resolveVfsPath("."), { ok: true, path: "/workspace", trailingSlash: false });
  assert.deepEqual(resolveVfsPath("sub/"), { ok: true, path: "/workspace/sub", trailingSlash: true });
  assert.deepEqual(resolveVfsPath("b.silly", "/workspace/sub"), { ok: true, path: "/workspace/sub/b.silly", trailingSlash: false });
  assert.deepEqual(resolveVfsPath("../top.silly", "/workspace/sub"), { ok: true, path: "/workspace/top.silly", trailingSlash: false });
});

test("resolveVfsPath: blocks escapes outside /workspace and invalid paths", () => {
  assert.deepEqual(resolveVfsPath(""), { ok: false, errno: ENOENT });
  assert.deepEqual(resolveVfsPath(".."), { ok: false, errno: ENOENT });
  assert.deepEqual(resolveVfsPath("../etc/passwd"), { ok: false, errno: ENOENT });
  assert.deepEqual(resolveVfsPath("sub/../../etc/passwd"), { ok: false, errno: ENOENT });
  assert.deepEqual(resolveVfsPath("/etc/passwd"), { ok: false, errno: ENOENT });
  assert.deepEqual(resolveVfsPath("/"), { ok: false, errno: ENOENT });
  assert.deepEqual(resolveVfsPath("/workspace2/a"), { ok: false, errno: ENOENT });
  assert.deepEqual(resolveVfsPath("/workspace/../secret"), { ok: false, errno: ENOENT });
  assert.deepEqual(resolveVfsPath("bad\0name"), { ok: false, errno: EINVAL });
  assert.deepEqual(resolveVfsPath("a".repeat(4096)), { ok: false, errno: EINVAL });
});

test("VfsStore: stable unique inodes across edits and snapshots", () => {
  const s1 = new VfsStore();
  const r1 = s1.putFile("a.silly", enc("one"));
  const r2 = s1.putFile("sub/b.silly", enc("two"));
  assert.ok(r1.ok && r2.ok);
  assert.notEqual(r1.entry.ino, r2.entry.ino);
  assert.ok(r1.entry.ino >= 2 && r2.entry.ino >= 2);
  const inoA = r1.entry.ino;
  // Updating preserves inode
  const r1b = s1.putFile("a.silly", enc("one-updated"));
  assert.equal(r1b.entry.ino, inoA);
  // Snapshot -> new store preserves inodes and allocates higher for new files
  const snap = s1.snapshot();
  const s2 = new VfsStore([{ path: "new.silly", data: enc("n") }, ...snap]);
  assert.equal(s2.get("/workspace/a.silly").ino, inoA);
  assert.equal(s2.get("/workspace/sub/b.silly").ino, r2.entry.ino);
  const inoNew = s2.get("/workspace/new.silly").ino;
  assert.ok(inoNew > Math.max(inoA, r2.entry.ino));
});

test("VfsStore: file blocking directory and deleteFile", () => {
  const s = new VfsStore();
  assert.ok(s.putFile("plain", enc("x")).ok);
  assert.deepEqual(s.putFile("plain/child", enc("y")), { ok: false, errno: ENOTDIR });
  assert.deepEqual(s.putFile("/", enc("y")), { ok: false, errno: ENOENT });
  assert.deepEqual(s.putFile("/workspace", enc("y")), { ok: false, errno: EISDIR });
  assert.deepEqual(s.putFile("dir/", enc("y")), { ok: false, errno: EISDIR });
  assert.equal(s.deleteFile("missing"), ENOENT);
  assert.equal(s.deleteFile("plain"), 0);
  assert.equal(s.get("/workspace/plain"), undefined);
});

test("encodeLinuxStat: exact 144-byte Linux x86-64 layout", () => {
  const s = new VfsStore([{ path: "hello.bin", data: enc("ABCDE") }]);
  const fileEntry = s.get("/workspace/hello.bin");
  const buf = encodeLinuxStat(fileEntry);
  assert.equal(buf.length, STAT_STRUCT_SIZE);
  assert.equal(buf.length, 144);
  const dv = new DataView(buf.buffer);
  assert.equal(dv.getBigUint64(0, true), 1n); // st_dev
  assert.equal(dv.getBigUint64(8, true), BigInt(fileEntry.ino)); // st_ino
  assert.equal(dv.getBigUint64(16, true), 1n); // st_nlink
  assert.equal(dv.getUint32(24, true) & 0xf000, S_IFREG); // st_mode type
  assert.equal(dv.getBigInt64(48, true), 5n); // st_size
  assert.equal(dv.getBigInt64(56, true), 4096n); // st_blksize
  assert.equal(dv.getBigInt64(64, true), 1n); // st_blocks

  const dirBuf = encodeLinuxStat(s.get(VFS_ROOT));
  const ddv = new DataView(dirBuf.buffer);
  assert.equal(ddv.getUint32(24, true) & 0xf000, S_IFDIR);
  assert.equal(ddv.getBigUint64(8, true), 1n);
});

test("FdTable: openat flags (O_CREAT, O_EXCL, O_TRUNC, O_APPEND, O_DIRECTORY)", () => {
  const s = new VfsStore([{ path: "exist.txt", data: enc("hello") }, { path: "sub/x.txt", data: enc("z") }]);
  const fds = new FdTable(s);

  // Missing without O_CREAT -> ENOENT
  assert.equal(fds.openat(AT_FDCWD, "nope.txt", O_RDONLY), ENOENT);
  // Existing with O_CREAT | O_EXCL -> EEXIST
  assert.equal(fds.openat(AT_FDCWD, "exist.txt", O_RDWR | O_CREAT | O_EXCL), EEXIST);
  // Invalid accmode (3) -> EINVAL
  assert.equal(fds.openat(AT_FDCWD, "exist.txt", 3), EINVAL);
  // O_CREAT in nonexistent subdir -> ENOENT
  assert.equal(fds.openat(AT_FDCWD, "nodir/f.txt", O_WRONLY | O_CREAT), ENOENT);
  // Path through regular file -> ENOTDIR
  assert.equal(fds.openat(AT_FDCWD, "exist.txt/child", O_RDONLY), ENOTDIR);
  // O_DIRECTORY on regular file -> ENOTDIR
  assert.equal(fds.openat(AT_FDCWD, "exist.txt", O_RDONLY | O_DIRECTORY), ENOTDIR);
  // Trailing slash on regular file -> ENOTDIR
  assert.equal(fds.openat(AT_FDCWD, "exist.txt/", O_RDONLY), ENOTDIR);
  // Write to directory -> EISDIR
  assert.equal(fds.openat(AT_FDCWD, "sub", O_RDWR), EISDIR);
  assert.equal(fds.openat(AT_FDCWD, "sub", O_WRONLY), EISDIR);
  assert.equal(fds.openat(AT_FDCWD, "sub", O_RDONLY | O_TRUNC), EISDIR);

  // Relative open via directory fd, and ENOTDIR via regular file fd, EBADF via bad fd
  const dfd = fds.openat(AT_FDCWD, "sub", O_RDONLY | O_DIRECTORY);
  assert.ok(dfd >= 3);
  const xfd = fds.openat(dfd, "x.txt", O_RDONLY);
  assert.ok(xfd >= 3);
  assert.equal(dec(fds.read(xfd, 10)), "z");
  assert.equal(fds.openat(xfd, "y.txt", O_RDONLY), ENOTDIR);
  assert.equal(fds.openat(999, "y.txt", O_RDONLY), EBADF);
  // Absolute path ignores invalid dirfd
  const afd = fds.openat(999, "/workspace/exist.txt", O_RDONLY);
  assert.ok(afd >= 3);

  // O_TRUNC truncates when writable
  const tfd = fds.openat(AT_FDCWD, "exist.txt", O_WRONLY | O_TRUNC);
  assert.ok(tfd >= 3);
  assert.equal(s.get("/workspace/exist.txt").data.length, 0);
  assert.equal(fds.write(tfd, enc("AB")), 2);
  assert.equal(fds.read(tfd, 1), EBADF); // write-only

  // O_APPEND always appends regardless of cursor
  const apfd = fds.openat(AT_FDCWD, "exist.txt", O_RDWR | O_APPEND);
  assert.equal(fds.lseek(apfd, 0n, SEEK_SET), 0n);
  assert.equal(fds.write(apfd, enc("CD")), 2);
  assert.equal(dec(s.get("/workspace/exist.txt").data), "ABCD");

  // Read-only fd rejects write with EBADF
  const rfd = fds.openat(AT_FDCWD, "exist.txt", O_RDONLY);
  assert.equal(fds.write(rfd, enc("X")), EBADF);

  // Read on directory fd -> EISDIR
  assert.equal(fds.read(dfd, 1), EISDIR);
});

test("FdTable: lseek (SET/CUR/END), sparse write, EOF, close, closeAll keeps store", () => {
  const s = new VfsStore();
  const fds = new FdTable(s);
  const fd = fds.openat(AT_FDCWD, "bin.dat", O_RDWR | O_CREAT | O_EXCL);
  assert.ok(fd >= 3);
  assert.equal(fds.write(fd, enc("01234")), 5);
  assert.equal(fds.lseek(fd, 0n, SEEK_SET), 0n);
  assert.equal(dec(fds.read(fd, 2)), "01");
  assert.equal(fds.lseek(fd, 1n, SEEK_CUR), 3n);
  assert.equal(dec(fds.read(fd, 10)), "34");
  // EOF returns empty Uint8Array
  assert.equal(fds.read(fd, 10).length, 0);
  assert.equal(fds.lseek(fd, -2n, SEEK_END), 3n);
  assert.equal(dec(fds.read(fd, 2)), "34");
  // Negative target or invalid whence -> EINVAL
  assert.equal(fds.lseek(fd, -1n, SEEK_SET), BigInt(EINVAL));
  assert.equal(fds.lseek(fd, -100n, SEEK_END), BigInt(EINVAL));
  assert.equal(fds.lseek(fd, 0n, 99), BigInt(EINVAL));
  // Sparse seek past EOF + write zero-fills gap
  assert.equal(fds.lseek(fd, 7n, SEEK_SET), 7n);
  assert.equal(fds.write(fd, enc("Z")), 1);
  const raw = s.get("/workspace/bin.dat").data;
  assert.deepEqual(Array.from(raw), [48, 49, 50, 51, 52, 0, 0, 90]);

  // fstat reflects updated size
  const st = fds.fstat(fd);
  assert.equal(new DataView(st.buffer).getBigInt64(48, true), 8n);

  // close & double close
  assert.equal(fds.close(fd), 0);
  assert.equal(fds.close(fd), EBADF);
  assert.equal(fds.read(fd, 1), EBADF);
  assert.equal(fds.write(fd, enc("x")), EBADF);
  assert.equal(fds.lseek(fd, 0n, SEEK_SET), BigInt(EBADF));
  assert.equal(fds.fstat(fd), EBADF);

  // closeAll clears FDs without deleting files
  const fd2 = fds.openat(AT_FDCWD, "bin.dat", O_RDONLY);
  assert.equal(fds.openCount(), 1);
  fds.closeAll();
  assert.equal(fds.openCount(), 0);
  assert.equal(fds.read(fd2, 1), EBADF);
  assert.equal(s.get("/workspace/bin.dat").data.length, 8);
});

test("AT_FDCWD signed 32-bit conversion matches 0xffffff9c and -100n", () => {
  const asI32 = (v) => Number(BigInt.asIntN(32, v));
  assert.equal(asI32(0xffffff9cn), AT_FDCWD);
  assert.equal(asI32(0xffffffffffffff9cn), AT_FDCWD);
  assert.equal(asI32(-100n), AT_FDCWD);
});

const ba = spawnSync(
  "node_modules/.bin/esbuild",
  ["src/runtime/argv.ts", "--bundle", "--format=esm", "--platform=node", "--outfile=/tmp/argv-test-bundle.mjs", "--log-level=warning"],
  { stdio: "inherit" },
);
assert.equal(ba.status, 0);
const { parseArgv } = await import("/tmp/argv-test-bundle.mjs");

test("parseArgv: quotes, escapes and empty strings", () => {
  assert.deepEqual(parseArgv(""), []);
  assert.deepEqual(parseArgv("   "), []);
  assert.deepEqual(parseArgv('alpha "hello world"'), ["alpha", "hello world"]);
  assert.deepEqual(parseArgv("one 'two three' four\\ five"), ["one", "two three", "four five"]);
  assert.deepEqual(parseArgv('"" a'), ["", "a"]);
  assert.deepEqual(parseArgv('"a\\"b"'), ['a"b']);
});

console.log(`\nALL ${passed} VFS/ARGV UNIT TESTS PASSED`);
