import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";

mkdirSync("artifacts", { recursive: true });
const base = process.env.BASE_URL || "http://127.0.0.1:4173";

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const pageErrors = [];
const consoleErrors = [];
const externalRequests = [];
page.on("pageerror", (e) => pageErrors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") consoleErrors.push(m.text());
});
page.on("request", (req) => {
  const url = req.url();
  if (!url.startsWith(base) && !url.startsWith("data:") && !url.startsWith("blob:")) {
    externalRequests.push(url);
  }
});

async function step(name, fn) {
  const t0 = Date.now();
  await fn();
  console.log(`PASS  [wasm-ui] ${name} (${((Date.now() - t0) / 1000).toFixed(2)}s)`);
}

await step("load page and check overflow (320..1440)", async () => {
  await page.goto(base, { waitUntil: "networkidle" });
  for (const width of [320, 360, 390, 768, 920, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(50);
    const sizes = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    assert.ok(sizes.scroll <= sizes.client + 1, `overflow at ${width}: ${JSON.stringify(sizes)}`);
  }
});

await step("Anexo B.2 includes 'Wasm is coming' and no new-version claim", async () => {
  const b2 = await page.locator("#b-2").textContent();
  assert.match(b2, /Wasm is coming/i);
  assert.match(b2, /no una nueva versión/i);
  assert.doesNotMatch(b2, /Stage 5\.1|sillyc v6/i);
  const poc = await page.locator("#wasm-poc").textContent();
  assert.match(poc, /no es una nueva versión/i);
  assert.match(poc, /No está hecho/i);
  assert.doesNotMatch(poc, /Stage 5\.1/i);
});

await step("run hola.wasm directly via WebAssembly.instantiate (no Unicorn)", async () => {
  await page.locator("#wasm-poc").scrollIntoViewIfNeeded();
  await page.locator("#wasm-poc").getByRole("tab", { name: /hola\.wasm/ }).click();
  const shaHola = await page.locator("#wasm-poc .wasm-sha").textContent();
  await page.locator("#wasm-poc .wasm-run-btn").click();
  await page.waitForSelector("#wasm-poc .wasm-ok", { timeout: 5000 });
  assert.equal(await page.locator("#wasm-poc .wasm-stdout").textContent(), "hola\n");
  assert.match(await page.locator("#wasm-poc .wasm-abi-grid dd.ok").textContent(), /true/);
  assert.match(await page.locator("#wasm-poc .wasm-imports").textContent(), /env\.write \(function\)/);
  assert.match(await page.locator("#wasm-poc .wasm-exports").textContent(), /memory \(memory\)/);
  assert.match(await page.locator("#wasm-poc .wasm-exports").textContent(), /_start \(function\)/);
  page.__shaHola = shaHola;
});

await step("run adios.wasm -> distinct binary and distinct output", async () => {
  await page.locator("#wasm-poc").getByRole("tab", { name: /adios\.wasm/ }).click();
  const shaAdios = await page.locator("#wasm-poc .wasm-sha").textContent();
  assert.notEqual(shaAdios, page.__shaHola);
  await page.locator("#wasm-poc .wasm-run-btn").click();
  await page.waitForSelector("#wasm-poc .wasm-ok", { timeout: 5000 });
  assert.equal(await page.locator("#wasm-poc .wasm-stdout").textContent(), "adios\n");
  await page.screenshot({ path: "artifacts/wasm-poc-desktop.png", fullPage: false });
});

await step("run multi.wasm and adios_utf8.wasm", async () => {
  await page.locator("#wasm-poc").getByRole("tab", { name: /multi\.wasm/ }).click();
  await page.locator("#wasm-poc .wasm-run-btn").click();
  await page.waitForSelector("#wasm-poc .wasm-ok", { timeout: 5000 });
  assert.equal(await page.locator("#wasm-poc .wasm-stdout").textContent(), 'uno\ndos\t"tres"\n');

  await page.locator("#wasm-poc").getByRole("tab", { name: /adios_utf8\.wasm/ }).click();
  await page.locator("#wasm-poc .wasm-run-btn").click();
  await page.waitForSelector("#wasm-poc .wasm-ok", { timeout: 5000 });
  assert.equal(await page.locator("#wasm-poc .wasm-stdout").textContent(), "adiós\n");
});

await step("upload invalid .wasm rejected by WebAssembly.validate", async () => {
  await page.locator("#wasm-poc .wasm-file-input").setInputFiles({
    name: "bad.wasm",
    mimeType: "application/wasm",
    buffer: Buffer.from([1, 2, 3, 4]),
  });
  await page.locator("#wasm-poc .wasm-run-btn").click();
  await page.waitForSelector("#wasm-poc .wasm-error", { timeout: 5000 });
  assert.match(await page.locator("#wasm-poc .wasm-abi-grid dd.bad").textContent(), /false/);
});

await step("upload real compiled hola.wasm runs cleanly", async () => {
  await page.locator("#wasm-poc .wasm-file-input").setInputFiles({
    name: "uploaded-hola.wasm",
    mimeType: "application/wasm",
    buffer: readFileSync("wasm-target/examples/hola.wasm"),
  });
  await page.locator("#wasm-poc .wasm-run-btn").click();
  await page.waitForSelector("#wasm-poc .wasm-ok", { timeout: 5000 });
  assert.equal(await page.locator("#wasm-poc .wasm-stdout").textContent(), "hola\n");
});

await step("existing Playground hello still works", async () => {
  await page.getByRole("combobox", { name: "Seleccionar ejemplo" }).selectOption("hello");
  await page.locator("#playground .run-button").click();
  await page.waitForSelector("#playground .success-line", { timeout: 30_000 });
  assert.equal(await page.locator("#playground .stdout").textContent(), "Hola mundo\n");
});

await step("mobile screenshot at 390px (no overflow)", async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#wasm-poc").getByRole("tab", { name: /^hola\.wasm/ }).click();
  await page.locator("#wasm-poc .wasm-run-btn").click();
  await page.waitForSelector("#wasm-poc .wasm-ok", { timeout: 5000 });
  await page.locator("#wasm-poc").scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  const sizes = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  assert.ok(sizes.scroll <= sizes.client + 1, `mobile overflow: ${JSON.stringify(sizes)}`);
  await page.screenshot({ path: "artifacts/wasm-poc-mobile.png", fullPage: false });
});

assert.deepEqual(externalRequests, [], `unexpected external requests: ${externalRequests.join(", ")}`);
assert.deepEqual(pageErrors, [], `unexpected page errors: ${pageErrors.join(", ")}`);
assert.deepEqual(consoleErrors, [], `unexpected console errors: ${consoleErrors.join(", ")}`);

console.log("\nALL WASM-POC BROWSER CHECKS PASSED (0 external requests, 0 page errors, 0 console errors)");
await browser.close();
