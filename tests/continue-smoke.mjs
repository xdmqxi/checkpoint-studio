import { _electron as electron } from "playwright";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
const ffmpeg = createRequire(import.meta.url)("ffmpeg-static");
const dir = await mkdtemp(path.join(os.tmpdir(), "checkpoint-continue-"));
const videos = path.join(dir, "Videos");
await mkdir(videos);
const source = path.join(videos, "Kurs.mp4");
const made = spawnSync(ffmpeg, [
  "-f",
  "lavfi",
  "-i",
  "color=blue:size=320x180:rate=30",
  "-t",
  "1",
  "-c:v",
  "libx264",
  source,
]);
assert.equal(made.status, 0);
const before = await readFile(source);
const app = await electron.launch({
  args: [".", "--user-data-dir=" + path.join(dir, "profile")],
  cwd: process.cwd(),
});
const page = await app.firstWindow();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(20000);
const click = (name) => page.getByRole("button", { name, exact: true }).click();
try {
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [file],
    });
  }, source);
  await click("Einstellungen");
  await click("Aufnahme starten / stoppen ändern");
  await page.keyboard.press("F8");
  await click("Teilen ändern");
  await page.keyboard.press("m");
  await page.getByText(/Bereits belegt/).waitFor();
  await page.keyboard.press("Escape");
  await page.reload();
  await page
    .getByRole("button", { name: "Video oder Projekt öffnen", exact: true })
    .waitFor();
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.studioKeys).record),
    "F8",
  );
  await click("Video oder Projekt öffnen");
  await page.getByTestId("program-video").waitFor();
  await click("Weiter aufnehmen");
  await click("Checkpoint Studio");
  await page.getByRole("combobox", { name: "Auflösung" }).selectOption("720");
  await page.getByRole("combobox", { name: "Bildrate" }).selectOption("24");
  await page.getByRole("checkbox").uncheck();
  await page.locator("h1").click();
  await page.keyboard.press("F8");
  await page.getByText("Aufnahme läuft", { exact: true }).waitFor();
  await page.waitForTimeout(1400);
  assert.ok(
    await app.evaluate(({ globalShortcut }) =>
      globalShortcut.isRegistered("F8"),
    ),
  );
  await click("Stoppen");
  await page.getByTestId("program-video").waitFor();
  assert.equal(
    await app.evaluate(({ globalShortcut }) =>
      globalShortcut.isRegistered("F8"),
    ),
    false,
  );
  assert.deepEqual(await readdir(videos), ["Kurs.mp4"]);
  await click("Video exportieren");
  assert.equal(await page.getByLabel("Dateiname").inputValue(), "Kurs");
  assert.equal(await page.getByLabel("Videoformat").inputValue(), "mp4");
  await page.getByLabel("Export Auflösung").selectOption("720");
  await page.evaluate(() => {
    window.meter = [];
    new MutationObserver(() => {
      const progress = document.querySelector(".export-meter progress");
      if (
        progress &&
        document.querySelector(".export-meter b").innerText ===
          progress.value + " %"
      )
        window.meter.push(progress.value);
    }).observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true,
    });
  });
  await click("Export starten");
  await page.getByText(/Export abgeschlossen:/).waitFor({ timeout: 60000 });
  const progress = await page.evaluate(() => window.meter);
  assert.ok(
    progress.includes(0) &&
      progress.includes(100) &&
      progress.some((p) => p > 0 && p < 100),
    JSON.stringify(progress),
  );
  assert.deepEqual((await readdir(videos)).sort(), [
    "Kurs (2).mp4",
    "Kurs.mp4",
  ]);
  assert.deepEqual(await readFile(source), before);
  const output = path.join(videos, "Kurs (2).mp4");
  const decoded = spawnSync(ffmpeg, ["-i", output, "-f", "null", "-"], {
    encoding: "utf8",
  });
  assert.equal(decoded.status, 0);
  const duration = decoded.stderr.match(/Duration: (\d+):(\d+):([\d.]+)/);
  assert.ok(
    duration && +duration[1] * 3600 + +duration[2] * 60 + +duration[3] >= 2,
    "Must include the original second and at least one recorded second",
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS: persisted hotkey, conflict notice, open existing MP4, append real recording, progress, unique output and original intact",
    progress,
  );
} finally {
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().forEach((w) => w.removeAllListeners("close")),
  );
  await app.close();
  await rm(dir, { recursive: true, force: true });
}
