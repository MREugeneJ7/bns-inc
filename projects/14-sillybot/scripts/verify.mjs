import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

mkdirSync("artifacts", { recursive: true });
const base = process.env.BASE_URL || "http://127.0.0.1:4173";

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const pageErrors = [];
const externalRequests = [];
page.on("pageerror", (e) => pageErrors.push(e.message));
page.on("request", (req) => {
  const url = req.url();
  if (!url.startsWith(base) && !url.startsWith("data:") && !url.startsWith("blob:")) {
    externalRequests.push(url);
  }
});

const waitDone = (timeout = 240_000) =>
  page.waitForFunction(
    () => Boolean(document.querySelector(".success-line") || document.querySelector(".diagnostic")),
    null,
    { timeout },
  );

const clickRun = () => page.locator(".run-button").click();
const statusText = () => page.locator(".playground-status").textContent();

async function step(name, fn) {
  const t0 = Date.now();
  await fn();
  console.log(`PASS  [browser] ${name} (${((Date.now() - t0) / 1000).toFixed(2)}s)`);
}

await step("load page and verify no horizontal overflow (320..1440)", async () => {
  await page.goto(base, { waitUntil: "networkidle" });
  assert.equal(await page.title(), "Silly Bot — Referencia de clases y especificación del lenguaje");
  for (const width of [320, 360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(80);
    const sizes = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    assert.ok(sizes.scroll <= sizes.client + 1, `overflow at ${width}: ${JSON.stringify(sizes)}`);
  }
});

await step("mobile menu and class reference navigation", async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Abrir menú" }).click();
  await page.locator("#mobile-nav").getByRole("link", { name: "Clases" }).click();
  assert.equal(await page.locator("#mobile-nav").count(), 0);
  await page.getByRole("button", { name: "Recursos", exact: true }).click();
  assert.equal(await page.locator(".class-title-row h3").textContent(), "File");
  await page.getByRole("button", { name: "Todas", exact: true }).click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator("#playground").scrollIntoViewIfNeeded();
});

await step("baseline hello (prebuilt)", async () => {
  await page.getByRole("combobox", { name: "Seleccionar ejemplo" }).selectOption("hello");
  await clickRun();
  await waitDone(30_000);
  assert.equal(await page.locator(".stdout").textContent(), "Hola mundo\n");
  assert.equal(await page.locator(".stderr").count(), 0);
  const st = await statusText();
  assert.match(st, /exit 0/);
  assert.match(st, /precompilado/);
  assert.match(st, /ELF \d+ B/);
});

await step("baseline error (prebuilt, stderr separated)", async () => {
  await page.getByRole("combobox", { name: "Seleccionar ejemplo" }).selectOption("error");
  await clickRun();
  await waitDone(30_000);
  assert.equal(await page.locator(".stdout").count(), 0);
  assert.match(await page.locator(".stderr").textContent(), /visibility violation/);
  assert.match(await page.locator(".diagnostic").textContent(), /visibility violation/);
  assert.match(await statusText(), /exit 1/);
});

await step("baseline stdin (input example)", async () => {
  await page.getByRole("combobox", { name: "Seleccionar ejemplo" }).selectOption("input");
  await clickRun();
  await waitDone(30_000);
  assert.equal(await page.locator(".stdout").textContent(), "65\n-1");
});

await step("VFS UI validation, create, edit, delete", async () => {
  const nameInput = page.getByRole("textbox", { name: "Nombre del archivo virtual" });
  const createBtn = page.getByRole("button", { name: "Crear" });
  // Escape attempt rejected
  await nameInput.fill("../secret.txt");
  await createBtn.click();
  assert.match(await page.locator(".vfs-error").textContent(), /fuera de \/workspace/);
  // Create & delete temp file
  await nameInput.fill("temp.txt");
  await createBtn.click();
  assert.equal(await page.locator(".vfs-list li").count(), 1);
  await page.getByRole("button", { name: "Borrar temp.txt" }).click();
  assert.equal(await page.locator(".vfs-list li").count(), 0);
  // Create demo.silly and edit
  await nameInput.fill("demo.silly");
  await createBtn.click();
  await page.getByRole("textbox", { name: "Contenido de demo.silly" }).fill("Silly bot learns class Demo\nthat is all\n");
});

await step("live import from VFS (cold compile)", async () => {
  await page.getByRole("textbox", { name: "Código Silly Bot" }).fill(
    'Silly bot declares Demo from "demo.silly" is needed here\nSilly bot creates Demo calls it d\nSilly bot shouts "import ok\\n"',
  );
  await clickRun();
  await waitDone(240_000);
  assert.equal(await page.locator(".stdout").textContent(), "import ok\n");
  const st = await statusText();
  assert.match(st, /exit 0/);
  assert.match(st, /en vivo/);
  assert.doesNotMatch(st, /snapshot/);
});

await step("missing import (real compiler error + snapshot reused)", async () => {
  await page.getByRole("textbox", { name: "Código Silly Bot" }).fill(
    'Silly bot declares Ghost from "missing.silly" is needed here\nSilly bot shouts "no\\n"',
  );
  await clickRun();
  await waitDone(120_000);
  assert.equal((await page.locator(".stderr").textContent()).trim(), "import error");
  const st = await statusText();
  assert.match(st, /exit 1/);
  assert.match(st, /en vivo \(snapshot\)/);
});

await step("File write reflected in VFS UI + second run read back", async () => {
  await page.getByRole("textbox", { name: "Código Silly Bot" }).fill(
    'Silly bot creates File with "out.bin" calls it f\nf setsMode 1\nf creates\nf writesByte 72\nf writesByte 105\nf closes\nSilly bot shouts "wrote\\n"',
  );
  await clickRun();
  await waitDone(120_000);
  assert.equal(await page.locator(".stdout").textContent(), "wrote\n");
  // Verify out.bin appeared in UI with 'nuevo' badge
  const outRow = page.locator(".vfs-list li").filter({ hasText: "out.bin" });
  assert.equal(await outRow.count(), 1);
  assert.match(await outRow.textContent(), /nuevo/);
  await outRow.locator(".vfs-file-btn").click();
  assert.equal(await page.getByRole("textbox", { name: "Contenido de out.bin" }).inputValue(), "Hi");

  // Second run reads it back
  await page.getByRole("textbox", { name: "Código Silly Bot" }).fill(
    'Silly bot creates File with "out.bin" calls it f\nf opens\nf readsByte\nSilly bot shouts f says value\nSilly bot shouts ","\nf readsByte\nSilly bot shouts f says value\nSilly bot shouts "\\n"\nf closes',
  );
  await clickRun();
  await waitDone(120_000);
  assert.equal(await page.locator(".stdout").textContent(), "72,105\n");
});

await step("stdout/stderr separation on runtime panic", async () => {
  await page.getByRole("textbox", { name: "Código Silly Bot" }).fill(
    'Silly bot shouts "before\\n"\nSilly bot creates box calls it b\nSilly bot creates number calls it x\nb getsAt 5 into x',
  );
  await clickRun();
  await waitDone(120_000);
  assert.equal(await page.locator(".stdout").textContent(), "before\n");
  assert.match(await page.locator(".stderr").textContent(), /index out of bounds/);
  assert.match(await statusText(), /exit 1/);
});

await step("unsupported syscall trace (fsync -> -38 ENOSYS)", async () => {
  await page.getByRole("textbox", { name: "Código Silly Bot" }).fill(
    'Silly bot creates File with "out.bin" calls it f\nf setsMode 1\nf opens\nSilly bot creates FileSync calls it s\ns syncs f\nSilly bot shouts s says status\nSilly bot shouts "\\n"\nf closes',
  );
  await clickRun();
  await waitDone(120_000);
  assert.equal(await page.locator(".stdout").textContent(), "-38\n");
  assert.equal(await page.locator(".tab-badge").textContent(), "1");
  await page.getByRole("button", { name: /Syscalls/ }).click();
  const tableText = await page.locator(".syscalls-table").textContent();
  assert.match(tableText, /74/);
  assert.match(tableText, /fsync/);
  assert.match(tableText, /ejecución/);
  await page.getByRole("button", { name: "Salida", exact: true }).click();
  await page.screenshot({ path: "artifacts/playground-vfs-desktop.png", fullPage: false });
});

await step("optional argv field in UI (argv[0], alpha, 'hello world')", async () => {
  await page.getByRole("button", { name: "Entrada (stdin)" }).click();
  await page.getByRole("textbox", { name: "Argumentos de línea de comandos" }).fill('alpha "hello world"');
  await page.getByRole("textbox", { name: "Código Silly Bot" }).fill(
    [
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
    ].join("\n"),
  );
  await clickRun();
  await waitDone(120_000);
  assert.equal(await page.locator(".stdout").textContent(), "argc=3\n[/workspace/programa]\n[alpha]\n[hello world]\n");
});

await step("cancel invalidates worker/snapshot cleanly", async () => {
  await page.getByRole("textbox", { name: "Código Silly Bot" }).fill('Silly bot shouts "cancel-test\\n"');
  await clickRun();
  await page.waitForSelector(".run-button.stop", { timeout: 5000 });
  await page.locator(".run-button.stop").click();
  assert.match(await page.locator(".diagnostic").textContent(), /snapshot del compilador invalidado/);
});

await step("reload resets VFS (in-memory only) and preserves editor code", async () => {
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.locator(".vfs-list li").count(), 0);
  assert.equal(await page.getByRole("textbox", { name: "Código Silly Bot" }).inputValue(), 'Silly bot shouts "cancel-test\\n"');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#playground").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "artifacts/playground-vfs-mobile.png", fullPage: false });
});

await step("capability matrix mentions munmap no-op honestly", async () => {
  const mat = await page.locator(".capability-matrix").textContent();
  assert.match(mat, /munmap \(11\)/);
  assert.match(mat, /No libera memoria/);
  assert.match(mat, /verificado/);
  assert.match(mat, /no probado/);
  assert.match(mat, /no soportado/);
});

assert.deepEqual(externalRequests, [], `unexpected external requests: ${externalRequests.join(", ")}`);
assert.deepEqual(pageErrors, [], `unexpected page errors: ${pageErrors.join(", ")}`);

console.log("\nALL BROWSER VERIFICATION CHECKS PASSED (0 external requests, 0 page errors)");
await browser.close();
