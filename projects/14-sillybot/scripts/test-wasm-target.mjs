// Standalone Node harness for the experimental `sillyc-stage5 --target wasm32`
// proof-of-concept. Zero dependency on Unicorn or any Silly interpreter.
// The host implements ONLY the minimal ABI import: env.write(fd, ptr, len) -> i32.
//
// Usage:
//   node scripts/test-wasm-target.mjs                     # validate & run checked-in .wasm fixtures
//   node scripts/test-wasm-target.mjs path/to/mod.wasm    # run a single .wasm module
//   node scripts/test-wasm-target.mjs --compiler <bin> [--orig-compiler <bin>] [--repo <dir>]
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const EBADF = -9;

export async function runWasmModule(bytes) {
  const valid = WebAssembly.validate(bytes);
  if (!valid) throw new Error("WebAssembly.validate returned false");

  let memory = null;
  const stdoutChunks = [];
  const stderrChunks = [];

  const { instance, module } = await WebAssembly.instantiate(bytes, {
    env: {
      write(fd, ptr, len) {
        if (!memory) throw new Error("env.write called before memory export bound");
        if (len < 0 || ptr < 0 || ptr + len > memory.buffer.byteLength) return -14; // EFAULT
        const copy = new Uint8Array(memory.buffer, ptr, len).slice();
        if (fd === 1) stdoutChunks.push(copy);
        else if (fd === 2) stderrChunks.push(copy);
        else return EBADF;
        return len;
      },
    },
  });

  memory = instance.exports.memory;
  assert.ok(memory instanceof WebAssembly.Memory, "module must export `memory`");
  assert.equal(typeof instance.exports._start, "function", "module must export `_start`");

  instance.exports._start();

  const concat = (arr) => Buffer.concat(arr).toString("utf8");
  return {
    valid,
    size: bytes.length,
    imports: WebAssembly.Module.imports(module),
    exports: WebAssembly.Module.exports(module),
    stdout: concat(stdoutChunks),
    stderr: concat(stderrChunks),
  };
}

function parseArgs(argv) {
  const opts = { compiler: null, origCompiler: null, repo: null, file: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--compiler") opts.compiler = argv[++i];
    else if (a === "--orig-compiler") opts.origCompiler = argv[++i];
    else if (a === "--repo") opts.repo = argv[++i];
    else if (!opts.file) opts.file = a;
    else throw new Error(`unexpected argument: ${a}`);
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));

if (opts.file) {
  const res = await runWasmModule(new Uint8Array(readFileSync(opts.file)));
  process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  process.exit(0);
}

let passed = 0;
async function check(name, fn) {
  await fn();
  passed++;
  console.log(`PASS  ${name}`);
}

// 1. Always verify checked-in fixtures in wasm-target/examples/
const fixtureCases = [
  ["hola.wasm", "hola\n"],
  ["adios.wasm", "adios\n"],
  ["multi.wasm", 'uno\ndos\t"tres"\n'],
  ["adios_utf8.wasm", "adiós\n"],
];

for (const [file, expected] of fixtureCases) {
  const p = join("wasm-target/examples", file);
  if (!existsSync(p)) {
    if (!opts.compiler) throw new Error(`missing fixture ${p}; run scripts/build-wasm-fixtures.mjs first`);
    continue;
  }
  await check(`fixture ${file} -> ${JSON.stringify(expected)}`, async () => {
    const r = await runWasmModule(new Uint8Array(readFileSync(p)));
    assert.equal(r.stdout, expected);
    assert.equal(r.stderr, "");
    assert.deepEqual(r.imports, [{ module: "env", name: "write", kind: "function" }]);
    assert.deepEqual(r.exports, [
      { name: "memory", kind: "memory" },
      { name: "_start", kind: "function" },
    ]);
  });
}

if (existsSync("wasm-target/examples/hola.wasm") && existsSync("wasm-target/examples/adios.wasm")) {
  await check("fixture hola.wasm and adios.wasm are distinct binaries", async () => {
    const h = readFileSync("wasm-target/examples/hola.wasm");
    const a = readFileSync("wasm-target/examples/adios.wasm");
    assert.notEqual(Buffer.compare(h, a), 0);
  });
}

// 2. If --compiler is given, compile fresh from .silly sources and run full suite.
if (opts.compiler) {
  const tmp = mkdtempSync(join(tmpdir(), "silly-wasm-"));
  try {
    const compileWasm = (name, src) => {
      const sp = join(tmp, `${name}.silly`);
      const wp = join(tmp, `${name}.wasm`);
      writeFileSync(sp, src);
      const r = spawnSync(opts.compiler, ["--target", "wasm32", sp, wp], { encoding: "utf8" });
      assert.equal(r.status, 0, `${name} failed to compile: ${r.stderr}`);
      return new Uint8Array(readFileSync(wp));
    };

    const positive = [
      ["hola", 'Silly bot shouts "hola\\n"\n', "hola\n"],
      ["adios", 'Silly bot shouts "adios\\n"\n', "adios\n"],
      ["multi", 'Silly bot shouts "uno\\n"\nSilly bot shouts "dos\\t\\"tres\\"\\n"\n', 'uno\ndos\t"tres"\n'],
      ["sleb64_boundary", `Silly bot shouts "${"A".repeat(100)}\\n"\n`, "A".repeat(100) + "\n"],
      ["uleb128_boundary", `Silly bot shouts "${"B".repeat(200)}\\n"\n`, "B".repeat(200) + "\n"],
      ["empty_str", 'Silly bot shouts ""\n', ""],
      ["empty_prog", "# empty\n", ""],
      ["dedup", 'Silly bot shouts "dup\\n"\nSilly bot shouts "dup\\n"\n', "dup\ndup\n"],
      ["utf8", 'Silly bot shouts "adiós\\n"\n', "adiós\n"],
    ];

    const compiled = {};
    for (const [name, src, expected] of positive) {
      await check(`compile+run ${name}`, async () => {
        const bytes = compileWasm(name, src);
        compiled[name] = bytes;
        const r = await runWasmModule(bytes);
        assert.equal(r.stdout, expected);
        assert.equal(r.stderr, "");
      });
    }

    await check("hola and adios compile to distinct .wasm modules", async () => {
      assert.notEqual(Buffer.compare(compiled.hola, compiled.adios), 0);
    });

    await check("stdin/stdout pipe mode matches file mode", async () => {
      const r = spawnSync(opts.compiler, ["--target", "wasm32"], { input: 'Silly bot shouts "hola\\n"\n' });
      assert.equal(r.status, 0);
      assert.equal(Buffer.compare(r.stdout, compiled.hola), 0);
    });

    // Negative CLI cases
    const negCli = [
      ["unknown target", ["--target", "riscv64"], /unknown or missing --target/],
      ["missing target value", ["--target"], /unknown or missing --target/],
      ["freestanding + wasm32", ["--freestanding", "--target", "wasm32"], /incompatible with --target wasm32/],
    ];
    for (const [name, args, re] of negCli) {
      await check(`reject CLI: ${name}`, async () => {
        const r = spawnSync(opts.compiler, args, { input: "", encoding: "utf8" });
        assert.equal(r.status, 1);
        assert.match(r.stderr, re);
      });
    }

    // Negative language subset cases
    const negSrc = [
      ["creates statement", "Silly bot creates number with 1 calls it x\n", /unsupported statement/],
      ["shouts non-string", "Silly bot shouts 42\n", /only string literals/],
      ["user class", "Silly bot learns class Foo\nthat is all\n", /not implemented: `Foo`/],
      ["user global method", "Silly bot learns greet\nthat is all\n", /not implemented: `greet`/],
      ["unterminated string", 'Silly bot shouts "oops\n', /unterminated string literal/],
    ];
    for (const [name, src, re] of negSrc) {
      await check(`reject subset: ${name}`, async () => {
        const r = spawnSync(opts.compiler, ["--target", "wasm32"], { input: src, encoding: "utf8" });
        assert.equal(r.status, 1);
        assert.match(r.stderr, re);
      });
    }

    // x86-64 baseline parity
    if (opts.origCompiler && opts.repo) {
      for (const rel of ["examples/hello.silly", "examples/passive.silly", "examples/stage3/idiomatic/hello.silly"]) {
        await check(`x86_64 baseline parity: ${rel}`, async () => {
          const srcPath = join(opts.repo, rel);
          const o = join(tmp, "orig.elf");
          const d = join(tmp, "def.elf");
          const e = join(tmp, "exp.elf");
          assert.equal(spawnSync(opts.origCompiler, [srcPath, o]).status, 0);
          assert.equal(spawnSync(opts.compiler, [srcPath, d]).status, 0);
          assert.equal(spawnSync(opts.compiler, ["--target", "x86_64", srcPath, e]).status, 0);
          const ob = readFileSync(o);
          assert.equal(Buffer.compare(ob, readFileSync(d)), 0, "default target diverged");
          assert.equal(Buffer.compare(ob, readFileSync(e)), 0, "explicit --target x86_64 diverged");
        });
      }
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

console.log(`\nALL ${passed} WASM32 TARGET CHECKS PASSED (0 Unicorn dependencies)`);
