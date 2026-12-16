// End-to-end host tests running the real sillyc-stage5 ELF64 compiler and
// generated ELF64 binaries inside Unicorn (no interpreter, no mocks).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

const b = spawnSync(
  "node_modules/.bin/esbuild",
  [
    "src/runtime/engine.ts",
    "--bundle",
    "--format=esm",
    "--platform=node",
    "--external:@alexaltea/unicorn-js/x86",
    "--outfile=/tmp/engine-test-bundle.mjs",
    "--log-level=warning",
  ],
  { stdio: "inherit" },
);
assert.equal(b.status, 0, "esbuild failed for engine.ts");

const be = spawnSync(
  "node_modules/.bin/esbuild",
  [
    "src/data/examples.ts",
    "--bundle",
    "--format=esm",
    "--platform=node",
    "--outfile=/tmp/examples-test-bundle.mjs",
    "--log-level=warning",
  ],
  { stdio: "inherit" },
);
assert.equal(be.status, 0, "esbuild failed for examples.ts");

// Re-export node_modules resolution from workspace by importing via createRequire shim?
// Actually esbuild leaves `@alexaltea/unicorn-js/x86` as bare specifier; place bundle inside node_modules/.cache or workspace tmp.
import { copyFileSync, mkdirSync, unlinkSync } from "node:fs";
mkdirSync("node_modules/.cache", { recursive: true });
copyFileSync("/tmp/engine-test-bundle.mjs", "node_modules/.cache/engine-test.mjs");

const { runSilly, usesFilesOrImports } = await import("../node_modules/.cache/engine-test.mjs");
const { examples } = await import("/tmp/examples-test-bundle.mjs");

const enc = (s) => new TextEncoder().encode(s);
const dec = (b) => new TextDecoder().decode(b);
const noop = (p) => console.log(`    [phase] ${p}`);

const results = [];
async function runTest(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    const dt = ((Date.now() - t0) / 1000).toFixed(2);
    console.log(`PASS  ${name} (${dt}s)`);
    results.push({ name, status: "PASS", dt });
  } catch (err) {
    const dt = ((Date.now() - t0) / 1000).toFixed(2);
    console.error(`FAIL  ${name} (${dt}s):`, err?.message || err);
    results.push({ name, status: "FAIL", dt, error: err?.message || String(err) });
  }
}

await runTest("usesFilesOrImports detection", async () => {
  assert.equal(usesFilesOrImports('Silly bot shouts "hi"'), false);
  assert.equal(usesFilesOrImports('# Silly bot declares X from "x.silly" is needed here\nSilly bot shouts "hi"'), false);
  assert.equal(usesFilesOrImports('Silly bot declares Demo from "demo.silly" is needed here'), true);
  assert.equal(usesFilesOrImports('Silly bot creates File with "a.bin" calls it f'), true);
  assert.equal(usesFilesOrImports('Silly bot creates FileSync calls it s'), true);
});

await runTest("1a. Baseline hello (prebuilt)", async () => {
  const ex = examples.find((e) => e.id === "hello");
  const r = await runSilly(ex.code, "", [], noop);
  assert.equal(r.ok, true);
  assert.equal(r.source, "precompilado");
  assert.equal(r.exitCode, 0);
  assert.equal(r.stdout, "Hola mundo\n");
  assert.equal(r.stderr, "");
  assert.ok(r.elfSize > 0);
  assert.deepEqual(r.unsupportedSyscalls, []);
});

await runTest("1b. Baseline error (prebuilt)", async () => {
  const ex = examples.find((e) => e.id === "error");
  const r = await runSilly(ex.code, "", [], noop);
  assert.equal(r.ok, false);
  assert.equal(r.source, "precompilado");
  assert.equal(r.exitCode, 1);
  assert.match(r.stderr, /visibility violation/);
  assert.equal(r.line, 4);
});

await runTest("6a. Baseline stdin (input example)", async () => {
  const ex = examples.find((e) => e.id === "input");
  const r = await runSilly(ex.code, "A", [], noop);
  assert.equal(r.ok, true);
  assert.equal(r.stdout, "65\n-1");
  assert.equal(r.stderr, "");
});

await runTest("2. Real live import from VFS (cold compile + snapshot capture)", async () => {
  const files = [{ path: "demo.silly", data: enc("Silly bot learns class Demo\nthat is all\n") }];
  const code = [
    'Silly bot declares Demo from "demo.silly" is needed here',
    "Silly bot creates Demo calls it d",
    'Silly bot shouts "import ok\\n"',
  ].join("\n");
  const r = await runSilly(code, "", files, noop);
  assert.equal(r.source, "en vivo");
  assert.equal(r.snapshotReused, false);
  assert.equal(r.error, null, `unexpected error: ${r.error} stderr=${r.stderr}`);
  assert.equal(r.exitCode, 0);
  assert.equal(r.stdout, "import ok\n");
  assert.equal(r.stderr, "");
  assert.ok(r.elfSize > 1000);
  assert.deepEqual(r.unsupportedSyscalls, []);
});

await runTest("2b. Nested import with relative path + snapshot reuse", async () => {
  const files = [
    { path: "sub/b.silly", data: enc("Silly bot learns class B\nthat is all\n") },
    { path: "sub/a.silly", data: enc('Silly bot declares B from "b.silly" is needed here\nSilly bot learns class A\nthat is all\n') },
  ];
  const code = [
    'Silly bot declares A from "sub/a.silly" is needed here',
    "Silly bot creates A calls it a",
    "Silly bot creates B calls it b",
    'Silly bot shouts "nested ok\\n"',
  ].join("\n");
  const r = await runSilly(code, "", files, noop);
  assert.equal(r.source, "en vivo");
  assert.equal(r.snapshotReused, true);
  assert.equal(r.exitCode, 0, `err=${r.error} stderr=${r.stderr}`);
  assert.equal(r.stdout, "nested ok\n");
  assert.deepEqual(r.unsupportedSyscalls, []);
});

await runTest("3. Missing import returns real compiler error", async () => {
  const code = [
    'Silly bot declares Ghost from "missing.silly" is needed here',
    'Silly bot shouts "no\\n"',
  ].join("\n");
  const r = await runSilly(code, "", [], noop);
  assert.equal(r.source, "en vivo");
  assert.equal(r.snapshotReused, true);
  assert.equal(r.ok, false);
  assert.equal(r.exitCode, 1);
  assert.equal(r.stderr.trim(), "import error");
  assert.doesNotMatch(r.error || "", /fallo del emulador/);
});

await runTest("4. Real File read from VFS (data.bin -> 65\\n)", async () => {
  const files = [{ path: "data.bin", data: enc("A") }];
  const code = [
    'Silly bot creates File with "data.bin" calls it f',
    "f opens",
    "f readsByte",
    "Silly bot shouts f says value",
    'Silly bot shouts "\\n"',
    "f closes",
  ].join("\n");
  const r = await runSilly(code, "", files, noop);
  assert.equal(r.source, "en vivo");
  assert.equal(r.exitCode, 0, `err=${r.error} stderr=${r.stderr}`);
  assert.equal(r.stdout, "65\n");
  assert.equal(r.stderr, "");
  assert.deepEqual(r.unsupportedSyscalls, []);
});

await runTest("5. File write, persistence across runs, EOF, missing, closed fd, EEXIST, seek", async () => {
  const writeCode = [
    'Silly bot creates File with "out.bin" calls it f',
    "f setsMode 1",
    "f creates",
    "f writesByte 72",
    "f writesByte 105",
    "f seeks 1",
    "f tells",
    'Silly bot shouts "pos="',
    "Silly bot shouts f says position",
    'Silly bot shouts "\\n"',
    "f closes",
  ].join("\n");
  const r1 = await runSilly(writeCode, "", [], noop);
  assert.equal(r1.exitCode, 0, `err=${r1.error}`);
  assert.equal(r1.stdout, "pos=1\n");
  const outFile = r1.files.find((f) => f.path === "out.bin");
  assert.ok(outFile, "out.bin should appear in returned VFS snapshot");
  assert.equal(dec(outFile.data), "Hi");

  // Second run: read back, check EOF, closed fd, missing file, EEXIST on creates
  const readCode = [
    'Silly bot creates File with "out.bin" calls it f',
    "f opens",
    "f readsByte",
    "Silly bot shouts f says value",
    'Silly bot shouts ","',
    "f readsByte",
    "Silly bot shouts f says value",
    'Silly bot shouts ","',
    "f readsByte",
    'Silly bot shouts "eof="',
    "Silly bot shouts f says status",
    'Silly bot shouts ","',
    "f closes",
    "f readsByte",
    'Silly bot shouts "closed="',
    "Silly bot shouts f says status",
    'Silly bot shouts ","',
    'Silly bot creates File with "nope.bin" calls it m',
    "m opens",
    'Silly bot shouts "miss="',
    "Silly bot shouts m says status",
    'Silly bot shouts ","',
    'Silly bot creates File with "out.bin" calls it dup',
    "dup setsMode 1",
    "dup creates",
    'Silly bot shouts "dup="',
    "Silly bot shouts dup says status",
    'Silly bot shouts "\\n"',
  ].join("\n");
  const r2 = await runSilly(readCode, "", r1.files, noop);
  assert.equal(r2.exitCode, 0, `err=${r2.error}`);
  assert.equal(r2.stdout, "72,105,eof=1,closed=-9,miss=-2,dup=-17\n");
});

await runTest("6b. Real stdout/stderr separation (runtime panic)", async () => {
  const code = [
    'Silly bot shouts "before\\n"',
    "Silly bot creates box calls it b",
    "Silly bot creates number calls it x",
    "b getsAt 5 into x",
  ].join("\n");
  const r = await runSilly(code, "", [], noop);
  assert.equal(r.ok, false);
  assert.equal(r.exitCode, 1);
  assert.equal(r.stdout, "before\n");
  assert.match(r.stderr, /index out of bounds/);
  assert.doesNotMatch(r.stdout, /index out of bounds/);
});

await runTest("7. Unsupported syscalls recorded (fsync/flock/ftruncate) returning -38 without aborting", async () => {
  const code = [
    'Silly bot creates File with "u.bin" calls it f',
    "f setsMode 1",
    "f creates",
    "f writesByte 65",
    "f truncates 0",
    'Silly bot shouts "trunc="',
    "Silly bot shouts f says status",
    'Silly bot shouts ","',
    "Silly bot creates FileSync calls it s",
    "s syncs f",
    'Silly bot shouts "sync="',
    "Silly bot shouts s says status",
    'Silly bot shouts ","',
    "Silly bot creates FileLock calls it l",
    "l locks f",
    'Silly bot shouts "lock="',
    "Silly bot shouts l says status",
    'Silly bot shouts "\\n"',
    "f closes",
  ].join("\n");
  const r = await runSilly(code, "", [], noop);
  assert.equal(r.exitCode, 0, `err=${r.error} stderr=${r.stderr}`);
  assert.equal(r.stdout, "trunc=-38,sync=-38,lock=-38\n");
  const names = r.unsupportedSyscalls.map((u) => `${u.nr}:${u.name}:${u.phase}`);
  assert.deepEqual(names, ["77:ftruncate:ejecución", "74:fsync:ejecución", "73:flock:ejecución"]);
});

await runTest("8. Optional argv preserves argv[0], alpha and 'hello world'", async () => {
  const code = [
    "Silly bot creates box calls it args",
    "Silly bot receives from the one above into args",
    "Silly bot creates number calls it n",
    "n getsSet args says size",
    'Silly bot shouts "argc="',
    "Silly bot shouts n",
    'Silly bot shouts "\\n"',
    "Silly bot creates number with 0 calls it i",
    "Silly bot creates number calls it cont",
    "cont getsSet i",
    "cont getsLessThan n",
    "Silly bot creates string calls it item",
    "Silly bot learns showArg",
    "    args getsAt i into item",
    '    Silly bot shouts "["',
    "    Silly bot shouts item",
    '    Silly bot shouts "]\\n"',
    "    i getsAdded 1",
    "    cont getsSet i",
    "    cont getsLessThan n",
    "that is all",
    "Silly bot does showArg while cont",
  ].join("\n");
  const r = await runSilly(code, "", [], noop, ["/workspace/programa", "alpha", "hello world"]);
  assert.equal(r.exitCode, 0, `err=${r.error} stderr=${r.stderr}`);
  assert.equal(r.stdout, "argc=3\n[/workspace/programa]\n[alpha]\n[hello world]\n");
});

try { unlinkSync("node_modules/.cache/engine-test.mjs"); } catch { /* ignore */ }

const failed = results.filter((r) => r.status === "FAIL");
console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} PASSED`);
if (failed.length > 0) process.exit(1);
