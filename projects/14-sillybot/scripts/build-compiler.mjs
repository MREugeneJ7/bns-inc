// Embeds the real Silly Bot compiler (sillyc-stage5, the gen3 fixed point built
// from rad:z6TA5VYjHtofdcrtWTFWFya9fYeD) into the web bundle, and precompiles the
// catalogue examples with that same binary so they open instantly.
//
// Usage: node scripts/build-compiler.mjs <path-to-sillyc-stage5>
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const compilerPath = process.argv[2];
if (!compilerPath) {
  console.error("usage: node scripts/build-compiler.mjs <path-to-sillyc-stage5>");
  process.exit(2);
}

const bin = readFileSync(compilerPath);
writeFileSync(
  "src/runtime/compiler.ts",
  `// sillyc-stage5 (gen3 fixed point). Regenerate with: node scripts/build-compiler.mjs <path>\nexport const compilerBase64 = "${bin.toString("base64")}";\n`,
);

const bundle = spawnSync(
  "node_modules/.bin/esbuild",
  ["src/data/examples.ts", "--bundle", "--format=esm", "--platform=node", "--outfile=/tmp/silly-examples.mjs", "--log-level=warning"],
  { stdio: "inherit" },
);
if (bundle.status !== 0) process.exit(bundle.status ?? 1);
const { examples } = await import("/tmp/silly-examples.mjs");

const prebuilt = examples.filter((ex) => !ex.liveOnly).map((ex) => {
  const r = spawnSync(compilerPath, [], { input: ex.code, maxBuffer: 1 << 28 });
  if (r.status === 0) return { id: ex.id, code: ex.code, ok: true, elf: r.stdout.toString("base64") };
  return { id: ex.id, code: ex.code, ok: false, error: r.stderr.toString().trim() || `código ${r.status}` };
});
writeFileSync(
  "src/runtime/prebuilt.ts",
  `// Examples compiled at build time with sillyc-stage5 (same binary as compiler.ts).\nexport interface Prebuilt { id: string; code: string; ok: boolean; elf?: string; error?: string }\nexport const prebuilt: Prebuilt[] = ${JSON.stringify(prebuilt)};\n`,
);

for (const p of prebuilt) console.log(`${p.ok ? "ok  " : "err "} ${p.id}${p.ok ? ` (${Buffer.from(p.elf, "base64").length} bytes)` : `: ${p.error}`}`);
console.log(`compiler embedded: ${bin.length} bytes`);
