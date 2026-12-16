import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

mkdirSync("artifacts", { recursive: true });
const base = process.env.BASE_URL || "http://127.0.0.1:4173";
const runOptionalCompile = process.env.SKIP_COMPILE !== "1";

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
  console.log(`PASS  [sillyos] ${name} (${((Date.now() - t0) / 1000).toFixed(2)}s)`);
}

const guestSerial = () =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-origin="guest-serial"]'))
      .map((el) => el.textContent || "")
      .join(""),
  );

const waitGuestEndsWith = (suffix, timeout = 120_000) =>
  page.waitForFunction(
    (s) => {
      const text = Array.from(document.querySelectorAll('[data-origin="guest-serial"]'))
        .map((el) => el.textContent || "")
        .join("");
      return text.endsWith(s);
    },
    suffix,
    { timeout },
  );

const waitGuestGrowsAndEndsWith = (prevLen, suffix, timeout = 180_000) =>
  page.waitForFunction(
    ({ n, s }) => {
      const text = Array.from(document.querySelectorAll('[data-origin="guest-serial"]'))
        .map((el) => el.textContent || "")
        .join("");
      return text.length > n && text.endsWith(s);
    },
    { n: prevLen, s: suffix },
    { timeout },
  );

async function sendCmd(cmd, timeout = 60_000) {
  const before = (await guestSerial()).length;
  const input = page.getByRole("textbox", { name: "Enviar línea al puerto serie de SillyOS" });
  await input.fill(cmd);
  await input.press("Enter");
  await waitGuestGrowsAndEndsWith(before, "sillysh> ", timeout);
  return (await guestSerial()).slice(before);
}

await step("load page and check overflow (320..1440)", async () => {
  await page.goto(base, { waitUntil: "networkidle" });
  await page.evaluate(() => { window.__noReloadSentinel = "alive"; });
  for (const width of [320, 360, 390, 768, 950, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(60);
    const sizes = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    assert.ok(sizes.scroll <= sizes.client + 1, `overflow at ${width}: ${JSON.stringify(sizes)}`);
  }
});

await step("existing Playground hello still works", async () => {
  await page.getByRole("combobox", { name: "Seleccionar ejemplo" }).selectOption("hello");
  await page.locator("#playground .run-button").click();
  await page.waitForSelector("#playground .success-line", { timeout: 30_000 });
  assert.equal(await page.locator("#playground .stdout").textContent(), "Hola mundo\n");
});

await step("boot real SillyOS in v64 to sillysh> prompt", async () => {
  await page.locator("#sillyos").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Arrancar SillyOS" }).click();
  await page.waitForSelector(".sillyos-boot-bar", { timeout: 10_000 });
  await waitGuestEndsWith("sillysh> ", 120_000);
  await page.waitForSelector(".sillyos-dot.ready", { timeout: 5_000 });
  const banner = await guestSerial();
  assert.match(banner, /SillyOS v0\.5 \(x86-64 Bare-Metal Unikernel\)/);
  assert.match(banner, /\[SillyOS\] initrd mounted into writable ramfs\./);
  assert.match(banner, /Welcome to Sillysh/);
});

await step("help returns real guest output", async () => {
  const out = await sendCmd("help");
  assert.match(out, /Commands: help, ls \[dir\], cat <file>/);
});

await step("ls returns real initrd directories", async () => {
  const out = await sendCmd("ls");
  assert.match(out, /\bbin\b/);
  assert.match(out, /\bexamples\b/);
  assert.match(out, /\bstage5\b/);
  assert.match(out, /\btmp\b/);
});

await step("cat examples/hello.silly returns real file contents", async () => {
  const out = await sendCmd("cat examples/hello.silly");
  assert.match(out, /Hello from SillyOS bare-metal!/);
  assert.match(out, /a getsMultiplied b/);
});

if (runOptionalCompile) {
  await step("optional: compile /examples/hello.silly /tmp/hello.elf inside SillyOS", async () => {
    const out = await sendCmd("compile /examples/hello.silly /tmp/hello.elf", 240_000);
    assert.match(out, /compile rc=0/);
  });

  await step("optional: run /tmp/hello.elf inside SillyOS", async () => {
    const out = await sendCmd("run /tmp/hello.elf", 120_000);
    assert.match(out, /Hello from SillyOS bare-metal!/);
    assert.match(out, /6 \* 7 = 42/);
    assert.match(out, /run rc=0/);
  });
}

// Capture full guest serial transcript and desktop screenshot before restart.
const fullTranscript = await guestSerial();
const fullVisible = await page.locator(".sillyos-serial-log").textContent();
await page.locator("#sillyos .sillyos-frame").scrollIntoViewIfNeeded();
await page.screenshot({ path: "artifacts/sillyos-desktop.png", fullPage: false });

await step("restart returns to sillysh> without reloading page", async () => {
  await page.locator("#sillyos").getByRole("button", { name: "Reiniciar" }).click();
  await page.waitForSelector(".sillyos-boot-bar", { timeout: 10_000 });
  await waitGuestEndsWith("sillysh> ", 120_000);
  await page.waitForSelector(".sillyos-dot.ready", { timeout: 5_000 });
  const sentinel = await page.evaluate(() => window.__noReloadSentinel);
  assert.equal(sentinel, "alive", "page was reloaded during restart!");
  const after = await guestSerial();
  assert.match(after, /Welcome to Sillysh/);
  // Confirm fresh RAMfs (volatile): /tmp/hello.elf is gone after reboot
  if (runOptionalCompile) {
    const lsTmp = await sendCmd("ls /tmp");
    assert.doesNotMatch(lsTmp, /hello\.elf/);
  }
});

await step("halt exits cleanly via port 0xF4 with code 0x00", async () => {
  const input = page.getByRole("textbox", { name: "Enviar línea al puerto serie de SillyOS" });
  await input.fill("halt");
  await input.press("Enter");
  await page.waitForSelector(".sillyos-dot.halted", { timeout: 30_000 });
  const after = await guestSerial();
  assert.match(after, /Halting system\. Pip pip!/);
  const st = await page.locator(".sillyos-status").textContent();
  assert.match(st, /exit 0x00/);
});

await step("mobile screenshot at 390px (no overflow)", async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#sillyos").scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  const sizes = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  assert.ok(sizes.scroll <= sizes.client + 1, `mobile overflow: ${JSON.stringify(sizes)}`);
  await page.screenshot({ path: "artifacts/sillyos-mobile.png", fullPage: false });
});

assert.deepEqual(externalRequests, [], `unexpected external requests: ${externalRequests.join(", ")}`);
assert.deepEqual(pageErrors, [], `unexpected page errors: ${pageErrors.join(", ")}`);
assert.deepEqual(consoleErrors, [], `unexpected console errors: ${consoleErrors.join(", ")}`);

console.log("\n=== RAW GUEST SERIAL TRANSCRIPT (COM1 RX ONLY) ===");
console.log(fullTranscript);
console.log("=== VISIBLE TERMINAL (WITH LOCAL ECHO) ===");
console.log(fullVisible?.replace(/█$/, ""));
console.log("\nALL SILLYOS BROWSER CHECKS PASSED (0 external requests, 0 page errors, 0 console errors)");
await browser.close();
